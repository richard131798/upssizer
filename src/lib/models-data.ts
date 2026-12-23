/**
 * UPSSizer 18-Model Verified Hardware Specification Dataset (December 2026)
 *
 * Compiled from manufacturer specification sheets (APC by Schneider Electric, CyberPower,
 * Eaton, Tripp Lite, EcoFlow, GoldenMate, Vertiv Liebert). Every model includes real VA,
 * Watts, nominal battery Wh, output waveform, transfer time, battery chemistry, street price,
 * best use case, and a candid hardware trade-off.
 */

import type { UpsVaTier } from './sizing-engine';

export type UpsWaveform = 'Pure Sine' | 'Simulated Sine';
export type BatteryChemistry = 'SLA' | 'LiFePO4';

export interface UpsModelSpec {
  id: string;
  brand: string;
  model: string;
  va: number;
  watts: number;
  batteryWh: number;
  waveform: UpsWaveform;
  transferMs: string;
  chemistry: BatteryChemistry;
  typicalPriceUsd: string;
  bestFor: string;
  honestTradeoff: string;
  tierBucket: UpsVaTier;
}

export const UPS_MODELS: readonly UpsModelSpec[] = [
  {
    id: 'apc-back-ups-600va',
    brand: 'APC',
    model: 'Back-UPS 600VA (BE600M1)',
    va: 600,
    watts: 330,
    batteryWh: 84,
    waveform: 'Simulated Sine',
    transferMs: '6–10 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$75–$90',
    bestFor: 'Fiber ONT, Wi-Fi router, cable modem, and lightweight VoIP setups',
    honestTradeoff: 'Simulated sine wave and 330W ceiling make it unsuitable for Active-PFC gaming PCs; sealed lead-acid battery lasts 3–4 years.',
    tierBucket: 600,
  },
  {
    id: 'cyberpower-cp600lcd',
    brand: 'CyberPower',
    model: 'CP600LCD',
    va: 600,
    watts: 340,
    batteryWh: 84,
    waveform: 'Simulated Sine',
    transferMs: '4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$70–$85',
    bestFor: 'Compact home networking gear and single-monitor office workstations',
    honestTradeoff: 'No Automatic Voltage Regulation (AVR), so minor brownouts drain the small 7Ah battery directly.',
    tierBucket: 600,
  },
  {
    id: 'eaton-3s-850',
    brand: 'Eaton',
    model: '3S 850 (3S850)',
    va: 850,
    watts: 510,
    batteryWh: 108,
    waveform: 'Simulated Sine',
    transferMs: '8–10 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$105–$130',
    bestFor: 'Wall-mountable router/ONT cabinets and compact 2-bay NAS boxes with USB HID',
    honestTradeoff: 'Standby topology without AVR and simulated sine output; lacks a front LCD wattage readout.',
    tierBucket: 850,
  },
  {
    id: 'apc-bx1000m',
    brand: 'APC',
    model: 'Back-UPS Pro BX1000M',
    va: 1000,
    watts: 600,
    batteryWh: 144,
    waveform: 'Simulated Sine',
    transferMs: '8 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$145–$170',
    bestFor: 'Mid-size office desktops, external displays, and AVR brownout stabilization',
    honestTradeoff: 'Uses stepped approximation to a sine wave, which can occasionally trigger hard shutdowns on sensitive Active-PFC PSUs.',
    tierBucket: 1000,
  },
  {
    id: 'cyberpower-cp1000pfclcd',
    brand: 'CyberPower',
    model: 'CP1000PFCLCD',
    va: 1000,
    watts: 600,
    batteryWh: 108,
    waveform: 'Pure Sine',
    transferMs: '4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$155–$180',
    bestFor: 'Active-PFC Macs, quiet creator workstations, and 4-bay NAS + router stacks',
    honestTradeoff: 'Single 12V 9Ah battery (108 Wh) limits runtime under heavy 400W+ loads to roughly 6–8 minutes.',
    tierBucket: 1000,
  },
  {
    id: 'ecoflow-river-3-plus',
    brand: 'EcoFlow',
    model: 'RIVER 3 Plus UPS',
    va: 1000,
    watts: 600,
    batteryWh: 286,
    waveform: 'Pure Sine',
    transferMs: '<10 ms',
    chemistry: 'LiFePO4',
    typicalPriceUsd: '$230–$299',
    bestFor: 'Long-runtime fiber router, 4-bay NAS, and remote-work desk with 10-year LiFePO4 cells',
    honestTradeoff: '600W continuous inverter limit and USB-HID/NUT integration is less standardized than APC or Eaton rack units.',
    tierBucket: 1000,
  },
  {
    id: 'goldenmate-lifepo4-1000va',
    brand: 'GoldenMate',
    model: 'LiFePO4 1000VA',
    va: 1000,
    watts: 800,
    batteryWh: 230,
    waveform: 'Pure Sine',
    transferMs: '<8 ms',
    chemistry: 'LiFePO4',
    typicalPriceUsd: '$180–$230',
    bestFor: 'Maintenance-free 8–10 year desktop & NAS backup without 3-year lead-acid swaps',
    honestTradeoff: 'Internal cooling fan spins audibly during recharge or heavy load; smaller service network than APC or Eaton.',
    tierBucket: 1000,
  },
  {
    id: 'apc-br1500ms2',
    brand: 'APC',
    model: 'Back-UPS Pro BR1500MS2',
    va: 1500,
    watts: 900,
    batteryWh: 216,
    waveform: 'Pure Sine',
    transferMs: '8 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$250–$290',
    bestFor: 'Active-PFC gaming PCs, audio/video workstations, and USB-C desk setups',
    honestTradeoff: 'Costs $40–$55 more than comparable CyberPower 1500VA units while delivering 900W instead of 1000W.',
    tierBucket: 1500,
  },
  {
    id: 'cyberpower-cp1500pfclcd',
    brand: 'CyberPower',
    model: 'CP1500PFCLCD',
    va: 1500,
    watts: 1000,
    batteryWh: 216,
    waveform: 'Pure Sine',
    transferMs: '4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$210–$245',
    bestFor: 'Best value 1000W Pure Sine desktop UPS for RTX gaming rigs and home labs',
    honestTradeoff: 'Standard 2× 12V 9Ah SLA pack typically needs ~$65 replacement batteries every 3–4 years.',
    tierBucket: 1500,
  },
  {
    id: 'goldenmate-lifepo4-1500va',
    brand: 'GoldenMate',
    model: 'LiFePO4 1500VA',
    va: 1500,
    watts: 1000,
    batteryWh: 294,
    waveform: 'Pure Sine',
    transferMs: '<8 ms',
    chemistry: 'LiFePO4',
    typicalPriceUsd: '$260–$320',
    bestFor: 'High-cycle home labs and gamers who want 1000W Pure Sine + 3,000+ LiFePO4 cycles',
    honestTradeoff: 'Lacks hot-swappable front cartridge bay and advanced SNMP network card slot found on enterprise towers.',
    tierBucket: 1500,
  },
  {
    id: 'eaton-5s-1500lcd',
    brand: 'Eaton',
    model: '5S 1500LCD',
    va: 1500,
    watts: 900,
    batteryWh: 216,
    waveform: 'Simulated Sine',
    transferMs: '4–8 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$210–$250',
    bestFor: 'Multi-monitor office desks, POS terminals, and non-PFC network switches',
    honestTradeoff: 'Outputs simulated sine wave on battery — choose the Eaton 5SC 1500 instead for Active-PFC workstations.',
    tierBucket: 1500,
  },
  {
    id: 'tripp-lite-smart1500lcdt',
    brand: 'Tripp Lite',
    model: 'SMART1500LCDT',
    va: 1500,
    watts: 900,
    batteryWh: 216,
    waveform: 'Simulated Sine',
    transferMs: '4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$185–$220',
    bestFor: 'Budget 1500VA AVR backup for non-PFC desktop fleets and CCTV NVR recorders',
    honestTradeoff: 'PWM simulated sine wave can buzz transformers and drop sensitive Active-PFC computer PSUs.',
    tierBucket: 1500,
  },
  {
    id: 'tripp-lite-smart1500slt',
    brand: 'Tripp Lite',
    model: 'SMART1500SLT',
    va: 1500,
    watts: 900,
    batteryWh: 216,
    waveform: 'Pure Sine',
    transferMs: '2–4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$380–$460',
    bestFor: 'Small-office tower servers and telecom closets needing fast 2–4 ms Pure Sine transfer',
    honestTradeoff: 'Steel chassis weighs ~45 lb and costs nearly double consumer plastic towers of similar wattage.',
    tierBucket: 1500,
  },
  {
    id: 'eaton-5sc-1500',
    brand: 'Eaton',
    model: '5SC 1500',
    va: 1500,
    watts: 1050,
    batteryWh: 216,
    waveform: 'Pure Sine',
    transferMs: '4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$480–$560',
    bestFor: '24/7 small-business tower servers, TrueNAS arrays, and clean NUT Linux telemetry',
    honestTradeoff: 'Continuous low-RPM fan is audible in a silent bedroom; no optional external battery pack port.',
    tierBucket: 1500,
  },
  {
    id: 'apc-smt1500c',
    brand: 'APC',
    model: 'Smart-UPS SMT1500C',
    va: 1500,
    watts: 1000,
    batteryWh: 408,
    waveform: 'Pure Sine',
    transferMs: '6 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$620–$720',
    bestFor: 'Commercial IT closets needing oversized 408 Wh (24V 17Ah) internal runtime and SmartConnect',
    honestTradeoff: 'Heavy (~53 lb) and pricey; replacement RBC7 lead-acid cartridge runs ~$110–$140.',
    tierBucket: 1500,
  },
  {
    id: 'vertiv-liebert-psi5-1500va',
    brand: 'Vertiv',
    model: 'Liebert PSI5 1500VA',
    va: 1500,
    watts: 1350,
    batteryWh: 216,
    waveform: 'Pure Sine',
    transferMs: '4–6 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$520–$620',
    bestFor: 'High-power-factor (0.9 PF) 1350W edge server racks running off a single 15A wall outlet',
    honestTradeoff: 'At full 1350W draw, the 216 Wh internal pack only holds ~3–4 minutes; built for short shutdowns unless paired with EBM.',
    tierBucket: 1500,
  },
  {
    id: 'eaton-9px-1500rt',
    brand: 'Eaton',
    model: '9PX 1500RT (Online)',
    va: 1500,
    watts: 1350,
    batteryWh: 432,
    waveform: 'Pure Sine',
    transferMs: '0 ms (Online)',
    chemistry: 'SLA',
    typicalPriceUsd: '$1,150–$1,350',
    bestFor: 'Zero-transfer-time double-conversion protection for unstable generator power and lab gear',
    honestTradeoff: 'Double-conversion fans run continuously (~45 dBA) and idle conversion burns ~8–10% extra wall electricity 24/7.',
    tierBucket: 1500,
  },
  {
    id: 'cyberpower-or2200pfcrt2u',
    brand: 'CyberPower',
    model: 'OR2200PFCRT2U',
    va: 2200,
    watts: 1540,
    batteryWh: 432,
    waveform: 'Pure Sine',
    transferMs: '4 ms',
    chemistry: 'SLA',
    typicalPriceUsd: '$540–$640',
    bestFor: '2U rackmount homelab cabinets, multi-host virtualization clusters, and 20A circuits',
    honestTradeoff: 'Requires a 20A NEMA 5-20P receptacle (or 15A adapter with derating) and weighs over 56 lb in a 2U chassis.',
    tierBucket: 2200,
  },
] as const;

export interface ModelMatchResult {
  tierHeading: string;
  tierReason: string;
  models: UpsModelSpec[];
}

/**
 * Deterministically match 3 representative UPS models for a calculated VA tier and waveform requirement.
 */
export function matchModelsForUps(vaTier: UpsVaTier, needsPureSine: boolean): ModelMatchResult {
  const candidates = UPS_MODELS.filter((m) => (!needsPureSine ? true : m.waveform === 'Pure Sine'));

  let picked: UpsModelSpec[] = [];
  if (vaTier <= 600 && !needsPureSine) {
    picked = candidates.filter((m) => m.va <= 850);
  } else if (vaTier <= 850 && !needsPureSine) {
    picked = candidates.filter((m) => m.va >= 600 && m.va <= 1000);
  } else if (vaTier <= 1000) {
    picked = candidates.filter((m) => m.va === 1000);
    if (picked.length < 3) {
      picked = [...picked, ...candidates.filter((m) => m.va === 1500)];
    }
  } else if (vaTier === 1500) {
    // Prioritize a balanced mix: best-value SLA (CP1500PFCLCD), LiFePO4 (GoldenMate 1500VA), and premium/APC (BR1500MS2 or SMT1500C)
    const priorityIds = ['cyberpower-cp1500pfclcd', 'goldenmate-lifepo4-1500va', 'apc-br1500ms2', 'eaton-5sc-1500'];
    const byId = priorityIds
      .map((id) => candidates.find((m) => m.id === id))
      .filter((m): m is UpsModelSpec => Boolean(m));
    picked = byId.length >= 3 ? byId : candidates.filter((m) => m.va === 1500);
  } else {
    // 2200VA or 3000VA: show 2200VA rack + highest-watt 1500VA (1350W online/edge) options
    const priorityIds = ['cyberpower-or2200pfcrt2u', 'eaton-9px-1500rt', 'vertiv-liebert-psi5-1500va', 'apc-smt1500c'];
    picked = priorityIds
      .map((id) => candidates.find((m) => m.id === id))
      .filter((m): m is UpsModelSpec => Boolean(m));
  }

  const finalModels = picked.slice(0, 3);
  const waveText = needsPureSine ? 'Pure Sine Wave' : 'Standard & Pure Sine';
  const tierHeading =
    vaTier >= 2200
      ? `${vaTier} VA High-Load & Rackmount Shortlist (${waveText})`
      : `${vaTier} VA Tier Hardware Shortlist (${waveText})`;
  const tierReason =
    vaTier >= 2200
      ? 'High-wattage Pure Sine Wave rackmount and 0.9 PF commercial units matched for heavy loads (verify 20A circuit requirements for 2200VA+).'
      : needsPureSine
      ? `Filtered strictly to Pure Sine Wave units matching the ${vaTier} VA class so Active-PFC PSUs and NAS arrays transfer without dropping power.`
      : `Matched to the ${vaTier} VA tier including compact router/workstation backups and Pure Sine upgrade options.`;

  return {
    tierHeading,
    tierReason,
    models: finalModels,
  };
}
