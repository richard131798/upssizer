/**
 * UPSSizer Physics & Electrical Sizing Engine
 *
 * Implements standard UPS VA/Watts apparent-power sizing with 25% engineering headroom,
 * Peukert's law nonlinear battery discharge modeling (k = 1.15 for VRLA/SLA, k = 1.05 for LiFePO4)
 * with 85% DC-to-AC inverter efficiency, Active-PFC Pure Sine Wave flags, reverse sizing
 * ("Check My Existing UPS"), VA/Watts/Amps conversion, and NAS/Home Lab graceful shutdown runtime.
 */

export type WaveformNeed = 'pure_sine' | 'simulated_ok' | 'active_pfc' | 'nas_server';

export const UPS_VA_TIERS = [600, 850, 1000, 1500, 2200, 3000] as const;
export type UpsVaTier = (typeof UPS_VA_TIERS)[number];

export interface UpsTierSpec {
  va: UpsVaTier;
  typicalWatts: number;
  typicalBatteryWh: number;
  slaReplacementUsd3Yr: number;
  label: string;
}

export const UPS_TIER_SPECS: readonly UpsTierSpec[] = [
  { va: 600, typicalWatts: 340, typicalBatteryWh: 84, slaReplacementUsd3Yr: 28, label: 'Compact Desktop / Router (600 VA)' },
  { va: 850, typicalWatts: 510, typicalBatteryWh: 108, slaReplacementUsd3Yr: 34, label: 'Office Workstation / Modem (850 VA)' },
  { va: 1000, typicalWatts: 600, typicalBatteryWh: 144, slaReplacementUsd3Yr: 52, label: 'Mid-Range PC / Small NAS (1000 VA)' },
  { va: 1500, typicalWatts: 900, typicalBatteryWh: 216, slaReplacementUsd3Yr: 68, label: 'Gaming Rig / Home Lab Standard (1500 VA)' },
  { va: 2200, typicalWatts: 1540, typicalBatteryWh: 432, slaReplacementUsd3Yr: 135, label: 'Multi-Server Rack / Heavy Load (2200 VA)' },
  { va: 3000, typicalWatts: 2400, typicalBatteryWh: 576, slaReplacementUsd3Yr: 195, label: 'High-Density Rack / 20A Circuit (3000 VA)' },
] as const;

export const INVERTER_EFFICIENCY_DEFAULT = 0.85;
export const PEUKERT_SLA = 1.15;
export const PEUKERT_LIFEPO4 = 1.05;
const PEUKERT_REF_HOURS = 20; // Standard C20 battery rating reference

export interface UpsSizeInput {
  loadWatts: number;
  powerFactor?: number;
  targetMinutes?: number;
  waveformNeed?: WaveformNeed;
  voltageV?: number;
}

export interface UpsSizeResult {
  loadWatts: number;
  powerFactor: number;
  targetMinutes: number;
  voltageV: number;
  apparentVa: number;
  minWatts: number;
  minVa: number;
  recommendedVaTier: UpsVaTier;
  recommendedTierLabel: string;
  tierTypicalWatts: number;
  tierBatteryWh: number;
  requiredBatteryWh: number;
  estimatedRuntimeMin: number;
  ampsAtVoltage: number;
  pureSineRequired: boolean;
  exceedsSingle15ACircuit: boolean;
  externalBatteryNeeded: boolean;
  leadAcidReplacementCost3Yr: number;
  statusNote: string;
}

export interface BatteryRuntimeResult {
  batteryWh: number;
  loadWatts: number;
  inverterEff: number;
  dcWatts: number;
  linearRuntimeMin: number;
  estimatedRuntimeMin: number;
  lifepo4RuntimeMin: number;
  peukertLossPct: number;
  batteryAmps12V: number;
  batteryAmps24V: number;
}

export interface ExistingUpsEvaluation {
  status: 'overloaded' | 'marginal' | 'adequate';
  verdictTitle: string;
  verdictDetail: string;
  wattUtilizationPct: number;
  vaUtilizationPct: number;
  headroomWatts: number;
  estimatedRuntimeMin: number;
}

export interface VaWattsConversionResult {
  va: number;
  watts: number;
  powerFactor: number;
  amps100V: number;
  amps120V: number;
  amps230V: number;
  recommendedVaWithHeadroom: number;
  recommendedVaTier: UpsVaTier;
  pfNote: string;
}

export interface NasUpsResult {
  bays: number;
  nasIdleW: number;
  hddActiveW: number;
  routerOntW: number;
  totalLoadWatts: number;
  peakSpinupWatts: number;
  batteryWh: number;
  estimatedRuntimeMin: number;
  lifepo4RuntimeMin: number;
  safeShutdownMarginMin: number;
  canGracefulShutdown: boolean;
  recommendedVaTier: UpsVaTier;
  nutShutdownTriggerPct: number;
  statusNote: string;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function peukertRuntimeHours(batteryWh: number, dcWatts: number, k: number): number {
  if (batteryWh <= 0 || dcWatts <= 0) return 0;
  const linearHours = batteryWh / dcWatts;
  if (linearHours >= PEUKERT_REF_HOURS) {
    return linearHours;
  }
  return PEUKERT_REF_HOURS * Math.pow(batteryWh / (dcWatts * PEUKERT_REF_HOURS), k);
}

function requiredWhForMinutes(dcWatts: number, targetMinutes: number, k: number): number {
  const targetHours = targetMinutes / 60;
  if (targetHours <= 0 || dcWatts <= 0) return 0;
  if (targetHours >= PEUKERT_REF_HOURS) {
    return dcWatts * targetHours;
  }
  return PEUKERT_REF_HOURS * dcWatts * Math.pow(targetHours / PEUKERT_REF_HOURS, 1 / k);
}

/**
 * Calculate realistic UPS runtime in minutes from battery Wh and AC load Watts,
 * accounting for DC-to-AC inverter efficiency (default 0.85) and Peukert's law (k = 1.15 for SLA).
 */
export function calculateBatteryRuntime(
  batteryWh: number,
  loadWatts: number,
  inverterEff: number = INVERTER_EFFICIENCY_DEFAULT
): BatteryRuntimeResult {
  const wh = clamp(Number(batteryWh) || 100, 10, 20000);
  const watts = clamp(Number(loadWatts) || 100, 5, 10000);
  const eff = clamp(Number(inverterEff) || INVERTER_EFFICIENCY_DEFAULT, 0.65, 0.98);

  const dcWatts = watts / eff;
  const linearHours = wh / dcWatts;
  const slaHours = peukertRuntimeHours(wh, dcWatts, PEUKERT_SLA);
  const lfpHours = peukertRuntimeHours(wh, dcWatts, PEUKERT_LIFEPO4);

  const linearRuntimeMin = round1(linearHours * 60);
  const estimatedRuntimeMin = round1(slaHours * 60);
  const lifepo4RuntimeMin = round1(lfpHours * 60);
  const peukertLossPct = linearHours > 0 ? Math.max(0, Math.round((1 - slaHours / linearHours) * 100)) : 0;

  return {
    batteryWh: round1(wh),
    loadWatts: round1(watts),
    inverterEff: eff,
    dcWatts: round1(dcWatts),
    linearRuntimeMin,
    estimatedRuntimeMin,
    lifepo4RuntimeMin,
    peukertLossPct,
    batteryAmps12V: round1(dcWatts / 12),
    batteryAmps24V: round1(dcWatts / 24),
  };
}

/**
 * Primary UPS VA, Watts & Battery Wh sizing engine with 25% headroom and Peukert runtime physics.
 */
export function calculateUpsSize(input: UpsSizeInput): UpsSizeResult {
  const loadWatts = clamp(Number(input.loadWatts) || 300, 10, 5000);
  const powerFactor = clamp(Number(input.powerFactor ?? 0.7), 0.5, 1.0);
  const targetMinutes = clamp(Number(input.targetMinutes ?? 15), 1, 240);
  const waveformNeed: WaveformNeed = input.waveformNeed || 'pure_sine';
  const voltageV = clamp(Number(input.voltageV ?? 120), 100, 240);

  const rawApparentVa = loadWatts / powerFactor;
  const apparentVa = Math.ceil(rawApparentVa);
  const minWatts = Math.ceil(loadWatts * 1.25);
  const minVa = Math.ceil(rawApparentVa * 1.25);

  const dcWatts = loadWatts / INVERTER_EFFICIENCY_DEFAULT;
  const requiredBatteryWh = Math.ceil(requiredWhForMinutes(dcWatts, targetMinutes, PEUKERT_SLA));

  // Choose smallest standard UPS VA tier satisfying watts, VA, and target battery Wh
  let selectedTier = UPS_TIER_SPECS[UPS_TIER_SPECS.length - 1];
  for (const tier of UPS_TIER_SPECS) {
    if (tier.va >= minVa && tier.typicalWatts >= minWatts && tier.typicalBatteryWh >= requiredBatteryWh) {
      selectedTier = tier;
      break;
    }
  }

  const rt = calculateBatteryRuntime(selectedTier.typicalBatteryWh, loadWatts, INVERTER_EFFICIENCY_DEFAULT);
  const pureSineRequired =
    waveformNeed === 'pure_sine' ||
    waveformNeed === 'active_pfc' ||
    waveformNeed === 'nas_server' ||
    loadWatts >= 500;

  const ampsAtVoltage = round1(apparentVa / voltageV);
  // NEC 80% continuous rule on a standard 15A 120V branch circuit = 12A (1440VA)
  const exceedsSingle15ACircuit = voltageV <= 125 && selectedTier.va >= 2200;
  const externalBatteryNeeded = requiredBatteryWh > selectedTier.typicalBatteryWh || minWatts > selectedTier.typicalWatts;

  let statusNote = '';
  if (minWatts > selectedTier.typicalWatts) {
    statusNote = `Load (${loadWatts}W, ${minWatts}W with 25% headroom) exceeds a single 3000VA desktop/rack UPS. Split loads across two 1500VA–2200VA circuits or specify a hardwired 5kVA+ online UPS.`;
  } else if (externalBatteryNeeded) {
    statusNote = `Target runtime of ${targetMinutes} min at ${loadWatts}W needs ~${requiredBatteryWh} Wh of SLA capacity, exceeding built-in 3000VA batteries (${selectedTier.typicalBatteryWh} Wh). Add an Extended Battery Module (EBM) or step to a LiFePO4 UPS/power station.`;
  } else if (exceedsSingle15ACircuit) {
    statusNote = `At ${voltageV}V, a ${selectedTier.va}VA UPS typically requires a dedicated 20A (NEMA 5-20P) or 30A (L5-30P) circuit — verify your wall receptacle before ordering.`;
  } else if (pureSineRequired) {
    statusNote = `Pure Sine Wave output strongly advised: modern Active-PFC PC power supplies, Macs, and NAS bricks can trip off instantaneously when switched onto stepped/simulated sine waves.`;
  } else {
    statusNote = `Standard simulated sine wave is acceptable for simple DC wall-wart routers, switches, and basic office monitors, though Pure Sine Wave gives wider future compatibility.`;
  }

  return {
    loadWatts: Math.round(loadWatts),
    powerFactor,
    targetMinutes: Math.round(targetMinutes),
    voltageV: Math.round(voltageV),
    apparentVa,
    minWatts,
    minVa,
    recommendedVaTier: selectedTier.va,
    recommendedTierLabel: selectedTier.label,
    tierTypicalWatts: selectedTier.typicalWatts,
    tierBatteryWh: selectedTier.typicalBatteryWh,
    requiredBatteryWh,
    estimatedRuntimeMin: rt.estimatedRuntimeMin,
    ampsAtVoltage,
    pureSineRequired,
    exceedsSingle15ACircuit,
    externalBatteryNeeded,
    leadAcidReplacementCost3Yr: selectedTier.slaReplacementUsd3Yr,
    statusNote,
  };
}

/**
 * Reverse Mode: Check whether an existing UPS can safely carry a given load.
 */
export function evaluateExistingUps(
  existingVa: number,
  existingWatts: number,
  batteryWh: number,
  loadWatts: number,
  needsPureSine: boolean
): ExistingUpsEvaluation {
  const va = clamp(Number(existingVa) || 1000, 300, 10000);
  const wattsCap = clamp(Number(existingWatts) || 600, 150, 10000);
  const wh = clamp(Number(batteryWh) || 144, 20, 10000);
  const load = clamp(Number(loadWatts) || 300, 10, 10000);

  const wattUtilizationPct = Math.round((load / wattsCap) * 100);
  const apparentLoadVa = load / 0.7;
  const vaUtilizationPct = Math.round((apparentLoadVa / va) * 100);
  const headroomWatts = Math.round(wattsCap - load);
  const rt = calculateBatteryRuntime(wh, load, INVERTER_EFFICIENCY_DEFAULT);
  const sineReminder = needsPureSine
    ? ' Also verify its label lists Pure Sine Wave — Active-PFC PSUs often drop out on simulated sine transfer.'
    : '';

  if (load > wattsCap) {
    return {
      status: 'overloaded',
      verdictTitle: `Overloaded (${wattUtilizationPct}% of ${wattsCap}W limit) — Immediate Trip Risk`,
      verdictDetail: `Your ${load}W load exceeds this UPS's ${wattsCap}W inverter ceiling by ${Math.abs(headroomWatts)}W. On a blackout, the UPS will beep continuously and cut power instantly rather than sustaining battery mode.`,
      wattUtilizationPct,
      vaUtilizationPct,
      headroomWatts,
      estimatedRuntimeMin: 0,
    };
  }

  if (wattUtilizationPct > 80) {
    return {
      status: 'marginal',
      verdictTitle: `Tight Headroom (${wattUtilizationPct}% Load) — ~${rt.estimatedRuntimeMin} min Runtime`,
      verdictDetail: `Only ${headroomWatts}W of headroom remains before overload. High-current discharge triggers severe Peukert losses (~${rt.peukertLossPct}%) and ages SLA batteries quickly; shed non-essential peripherals or move up one VA tier.${sineReminder}`,
      wattUtilizationPct,
      vaUtilizationPct,
      headroomWatts,
      estimatedRuntimeMin: rt.estimatedRuntimeMin,
    };
  }

  return {
    status: 'adequate',
    verdictTitle: `Safe Load (${wattUtilizationPct}% Utilization) — ~${rt.estimatedRuntimeMin} min Estimated`,
    verdictDetail: `You have ${headroomWatts}W of inverter headroom on your ${va}VA / ${wattsCap}W unit with ~${rt.estimatedRuntimeMin} minutes of SLA runtime (fresh battery; expect 25–35% less after year 3).${sineReminder}`,
    wattUtilizationPct,
    vaUtilizationPct,
    headroomWatts,
    estimatedRuntimeMin: rt.estimatedRuntimeMin,
  };
}

/**
 * Bidirectional VA <-> Watts <-> Amps converter with Power Factor selector.
 */
export function convertVaWatts(
  va: number | null,
  watts: number | null,
  pf: number = 0.7
): VaWattsConversionResult {
  const powerFactor = clamp(Number(pf) || 0.7, 0.5, 1.0);
  let resolvedVa = 0;
  let resolvedWatts = 0;

  if (watts !== null && Number.isFinite(watts) && watts > 0) {
    resolvedWatts = round1(clamp(watts, 1, 50000));
    resolvedVa = Math.ceil(resolvedWatts / powerFactor);
  } else {
    resolvedVa = Math.round(clamp(Number(va) || 1000, 10, 50000));
    resolvedWatts = round1(resolvedVa * powerFactor);
  }

  const recommendedVaWithHeadroom = Math.ceil(resolvedVa * 1.25);
  let recommendedVaTier: UpsVaTier = 3000;
  for (const tier of UPS_VA_TIERS) {
    if (tier >= recommendedVaWithHeadroom) {
      recommendedVaTier = tier;
      break;
    }
  }

  const pfNote =
    powerFactor >= 0.9
      ? 'PF 0.90–0.95 matches modern enterprise Active-PFC server PSUs and double-conversion online UPS ratings.'
      : powerFactor >= 0.7
      ? 'PF 0.70–0.80 is the safe baseline for mixed desktop PCs, monitors, and line-interactive UPS loads.'
      : 'PF 0.60 matches legacy consumer standby UPS units (e.g. 600VA rated for 330–360W real power).';

  return {
    va: resolvedVa,
    watts: resolvedWatts,
    powerFactor,
    amps100V: round1(resolvedVa / 100),
    amps120V: round1(resolvedVa / 120),
    amps230V: round1(resolvedVa / 230),
    recommendedVaWithHeadroom,
    recommendedVaTier,
    pfNote,
  };
}

/**
 * Home Lab, NAS (2–8 bay), Fiber ONT & Router UPS runtime & safe-shutdown calculator.
 */
export function calculateNasUpsRuntime(
  bays: number,
  nasIdleW: number,
  routerOntW: number,
  batteryWh: number
): NasUpsResult {
  const clampedBays = Math.round(clamp(Number(bays) || 4, 1, 16));
  const clampedIdle = clamp(Number(nasIdleW) || 28, 5, 500);
  const clampedNet = clamp(Number(routerOntW) || 22, 0, 300);
  const clampedWh = clamp(Number(batteryWh) || 108, 24, 5000);

  // Typical 3.5" NAS HDD draws ~7W active read/write and ~15W during cold spin-up
  const hddActiveW = clampedBays * 7;
  const totalLoadWatts = Math.round(clampedIdle + hddActiveW + clampedNet);
  const peakSpinupWatts = Math.round(clampedIdle + clampedBays * 15 + clampedNet);

  const rt = calculateBatteryRuntime(clampedWh, totalLoadWatts, INVERTER_EFFICIENCY_DEFAULT);
  // Reserve 5 minutes for graceful RAID flush + Synology/TrueNAS NUT unmount
  const safeShutdownMarginMin = round1(Math.max(0, rt.estimatedRuntimeMin - 5));
  const canGracefulShutdown = rt.estimatedRuntimeMin >= 8;

  const minSpinupVa = Math.ceil((peakSpinupWatts / 0.75) * 1.25);
  let recommendedVaTier: UpsVaTier = 3000;
  for (const tier of UPS_TIER_SPECS) {
    if (tier.va >= minSpinupVa && tier.typicalWatts >= Math.ceil(peakSpinupWatts * 1.15)) {
      recommendedVaTier = tier.va;
      break;
    }
  }

  const nutShutdownTriggerPct = rt.estimatedRuntimeMin >= 35 ? 30 : rt.estimatedRuntimeMin >= 15 ? 40 : 60;

  let statusNote = '';
  if (!canGracefulShutdown) {
    statusNote = `Under 8 minutes of SLA runtime (${rt.estimatedRuntimeMin} min) leaves insufficient margin for a safe ZFS/Btrfs RAID flush during battery aging. Step up to at least 144–216 Wh (1000VA–1500VA) with USB HID support.`;
  } else if (rt.estimatedRuntimeMin < 20) {
    statusNote = `Adequate for automated USB/NUT shutdown (trigger safe mode after 3–5 minutes on battery so the array flushes cleanly before 40% battery).`;
  } else {
    statusNote = `Strong ride-through margin (${rt.estimatedRuntimeMin} min SLA / ${rt.lifepo4RuntimeMin} min LiFePO4): keeps fiber internet + Wi-Fi online through brief grid flickers and triggers clean NAS shutdown at ${nutShutdownTriggerPct}% charge.`;
  }

  return {
    bays: clampedBays,
    nasIdleW: Math.round(clampedIdle),
    hddActiveW,
    routerOntW: Math.round(clampedNet),
    totalLoadWatts,
    peakSpinupWatts,
    batteryWh: Math.round(clampedWh),
    estimatedRuntimeMin: rt.estimatedRuntimeMin,
    lifepo4RuntimeMin: rt.lifepo4RuntimeMin,
    safeShutdownMarginMin,
    canGracefulShutdown,
    recommendedVaTier,
    nutShutdownTriggerPct,
    statusNote,
  };
}

/**
 * Structured reference matrix for /chart/ (Watts load -> Recommended VA, Battery Wh, Runtime)
 */
export const UPS_SIZING_MATRIX_ROWS = [
  { loadLabel: '100 W', typicalSetup: 'Fiber ONT + Wi-Fi 6E router + 2-bay NAS', minVa: '179 VA', recommendedTier: '600 VA (84 Wh)', runtime100: '~34 min', runtime1500: '~92 min', waveform: 'Simulated or Pure Sine' },
  { loadLabel: '200 W', typicalSetup: 'Office desktop + 27" monitor + dock + router', minVa: '358 VA', recommendedTier: '850 VA (108 Wh)', runtime100: '~19 min', runtime1500: '~42 min', waveform: 'Pure Sine recommended' },
  { loadLabel: '300 W', typicalSetup: '4-bay NAS + mini-PC homelab + PoE switch', minVa: '536 VA', recommendedTier: '1000–1500 VA', runtime100: '~13 min (1000VA)', runtime1500: '~22 min', waveform: 'Pure Sine required (PFC)' },
  { loadLabel: '450 W', typicalSetup: 'Mid-range gaming PC (RTX 4070) + OLED monitor', minVa: '804 VA', recommendedTier: '1500 VA (216 Wh)', runtime100: '~13.7 min', runtime1500: '~13.7 min', waveform: 'Pure Sine required (PFC)' },
  { loadLabel: '650 W', typicalSetup: 'High-end gaming PC (RTX 4090) + dual monitors', minVa: '1,161 VA', recommendedTier: '1500 VA (1000W+)', runtime100: '~8.9 min', runtime1500: '~8.9 min', waveform: 'Pure Sine mandatory' },
  { loadLabel: '900 W', typicalSetup: 'Workstation + 8-bay NAS + managed PoE rack', minVa: '1,608 VA', recommendedTier: '2200 VA (432 Wh)', runtime100: '~14.0 min (2200VA)', runtime1500: '~6.1 min (maxed)', waveform: 'Pure Sine mandatory' },
  { loadLabel: '1,400 W', typicalSetup: 'Small business server rack (2× 1U servers + SAN)', minVa: '2,500 VA', recommendedTier: '3000 VA (576 Wh)', runtime100: '~11.8 min (3000VA)', runtime1500: 'Overloaded', waveform: 'Pure Sine / Online' },
] as const;

export const VA_PF_REFERENCE_ROWS = [
  { vaTier: '600 VA', pf06: '360 W', pf07: '420 W', pf08: '480 W', pf09: '540 W', amps120: '5.0 A', amps230: '2.6 A' },
  { vaTier: '850 VA', pf06: '510 W', pf07: '595 W', pf08: '680 W', pf09: '765 W', amps120: '7.1 A', amps230: '3.7 A' },
  { vaTier: '1000 VA', pf06: '600 W', pf07: '700 W', pf08: '800 W', pf09: '900 W', amps120: '8.3 A', amps230: '4.3 A' },
  { vaTier: '1500 VA', pf06: '900 W', pf07: '1,050 W', pf08: '1,200 W', pf09: '1,350 W', amps120: '12.5 A', amps230: '6.5 A' },
  { vaTier: '2200 VA', pf06: '1,320 W', pf07: '1,540 W', pf08: '1,760 W', pf09: '1,980 W', amps120: '18.3 A (20A)', amps230: '9.6 A' },
  { vaTier: '3000 VA', pf06: '1,800 W', pf07: '2,100 W', pf08: '2,400 W', pf09: '2,700 W', amps120: '25.0 A (30A)', amps230: '13.0 A' },
] as const;
