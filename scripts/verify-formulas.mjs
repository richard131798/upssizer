#!/usr/bin/env node
/**
 * UPSSizer Automated Formula Verification Suite (14 deterministic cases)
 * Verifies UPS VA/Watts sizing with 25% headroom, Peukert runtime physics (k=1.15, eff=0.85),
 * Pure Sine Wave Active-PFC rules, reverse UPS evaluation, VA<->Watts conversion,
 * NAS graceful shutdown modeling, and 18-model dataset integrity.
 *
 * Run: node projects/upssizer/scripts/verify-formulas.mjs
 */
import assert from 'node:assert/strict';
import * as engine from '../src/lib/sizing-engine.ts';
import * as modelsMod from '../src/lib/models-data.ts';

const cases = [
  ['1. Light router/ONT load (60W, PF 0.7, 15 min, simulated_ok) -> 600 VA tier', () => {
    const r = engine.calculateUpsSize({ loadWatts: 60, powerFactor: 0.7, targetMinutes: 15, waveformNeed: 'simulated_ok', voltageV: 120 });
    assert.equal(r.minWatts, 75);
    assert.equal(r.minVa, 108);
    assert.equal(r.recommendedVaTier, 600);
    assert.equal(r.pureSineRequired, false);
    assert.ok(r.estimatedRuntimeMin >= 45 && r.estimatedRuntimeMin <= 50, `Expected 45-50 min on 84Wh, got ${r.estimatedRuntimeMin}`);
  }],
  ['2. Mid-range PC + monitor (300W, PF 0.7, 15 min, pure_sine) -> 1500 VA tier & ~21.8 min', () => {
    const r = engine.calculateUpsSize({ loadWatts: 300, powerFactor: 0.7, targetMinutes: 15, waveformNeed: 'pure_sine', voltageV: 120 });
    assert.equal(r.minWatts, 375);
    assert.equal(r.minVa, 536);
    assert.equal(r.requiredBatteryWh, 157);
    assert.equal(r.recommendedVaTier, 1500);
    assert.equal(r.pureSineRequired, true);
    assert.ok(r.estimatedRuntimeMin >= 20 && r.estimatedRuntimeMin <= 24, `Expected 20-24 min, got ${r.estimatedRuntimeMin}`);
  }],
  ['3. High-end gaming PC (650W, PF 0.85, 8 min, active_pfc) -> 1500 VA tier (Pure Sine forced)', () => {
    const r = engine.calculateUpsSize({ loadWatts: 650, powerFactor: 0.85, targetMinutes: 8, waveformNeed: 'active_pfc', voltageV: 120 });
    assert.equal(r.minWatts, 813);
    assert.equal(r.recommendedVaTier, 1500);
    assert.equal(r.pureSineRequired, true);
    assert.ok(r.estimatedRuntimeMin >= 8 && r.estimatedRuntimeMin <= 10.5, `Expected ~8.9 min, got ${r.estimatedRuntimeMin}`);
  }],
  ['4. Heavy workstation / homelab rack (1100W, PF 0.8, 10 min, 120V) -> 2200 VA & 20A circuit flag', () => {
    const r = engine.calculateUpsSize({ loadWatts: 1100, powerFactor: 0.8, targetMinutes: 10, waveformNeed: 'pure_sine', voltageV: 120 });
    assert.equal(r.minWatts, 1375);
    assert.equal(r.recommendedVaTier, 2200);
    assert.equal(r.exceedsSingle15ACircuit, true);
    assert.equal(r.leadAcidReplacementCost3Yr, 135);
  }],
  ['5. Extended runtime request (400W, 90 min) -> flags external battery needed beyond 3000VA internal pack', () => {
    const r = engine.calculateUpsSize({ loadWatts: 400, powerFactor: 0.75, targetMinutes: 90, waveformNeed: 'pure_sine', voltageV: 120 });
    assert.equal(r.recommendedVaTier, 3000);
    assert.equal(r.externalBatteryNeeded, true);
    assert.ok(r.requiredBatteryWh > 576);
  }],
  ['6. 500W+ load forces Pure Sine recommendation even if waveformNeed=simulated_ok', () => {
    const r = engine.calculateUpsSize({ loadWatts: 550, powerFactor: 0.75, targetMinutes: 10, waveformNeed: 'simulated_ok', voltageV: 230 });
    assert.equal(r.pureSineRequired, true);
    assert.equal(r.exceedsSingle15ACircuit, false);
  }],
  ['7. Peukert runtime physics: 216 Wh @ 450W (eff=0.85) -> ~13.7 min SLA, faster drop than linear 24.5 min', () => {
    const rt = engine.calculateBatteryRuntime(216, 450, 0.85);
    assert.ok(rt.estimatedRuntimeMin >= 13 && rt.estimatedRuntimeMin <= 14.5, `Expected ~13.7 min, got ${rt.estimatedRuntimeMin}`);
    assert.ok(rt.linearRuntimeMin > rt.estimatedRuntimeMin);
    assert.ok(rt.lifepo4RuntimeMin > rt.estimatedRuntimeMin, 'LiFePO4 (k=1.05) should outlast SLA (k=1.15) at high discharge');
    assert.ok(rt.peukertLossPct >= 40 && rt.peukertLossPct <= 50);
  }],
  ['8. Peukert runtime at light load: 216 Wh @ 100W -> ~77 min SLA', () => {
    const rt = engine.calculateBatteryRuntime(216, 100, 0.85);
    assert.ok(rt.estimatedRuntimeMin >= 74 && rt.estimatedRuntimeMin <= 80, `Expected ~77 min, got ${rt.estimatedRuntimeMin}`);
  }],
  ['9. Reverse check: overloaded 600VA/330W UPS carrying 420W -> overloaded, 0 min', () => {
    const ev = engine.evaluateExistingUps(600, 330, 84, 420, true);
    assert.equal(ev.status, 'overloaded');
    assert.equal(ev.estimatedRuntimeMin, 0);
    assert.ok(ev.headroomWatts < 0);
  }],
  ['10. Reverse check: 1500VA/900W UPS carrying 810W (90% load) -> marginal warning', () => {
    const ev = engine.evaluateExistingUps(1500, 900, 216, 810, true);
    assert.equal(ev.status, 'marginal');
    assert.equal(ev.wattUtilizationPct, 90);
    assert.ok(ev.estimatedRuntimeMin > 5 && ev.estimatedRuntimeMin < 9);
  }],
  ['11. Reverse check: 1500VA/1000W UPS carrying 350W -> adequate with 650W headroom', () => {
    const ev = engine.evaluateExistingUps(1500, 1000, 216, 350, true);
    assert.equal(ev.status, 'adequate');
    assert.equal(ev.headroomWatts, 650);
    assert.ok(ev.estimatedRuntimeMin >= 17 && ev.estimatedRuntimeMin <= 20);
  }],
  ['12. VA <-> Watts converter: 1500 VA @ PF 0.7 -> 1050 W, 12.5 A @ 120V, 6.5 A @ 230V', () => {
    const cv = engine.convertVaWatts(1500, null, 0.7);
    assert.equal(cv.watts, 1050);
    assert.equal(cv.amps120V, 12.5);
    assert.equal(cv.amps230V, 6.5);
    const rev = engine.convertVaWatts(null, 600, 0.8);
    assert.equal(rev.va, 750);
    assert.equal(rev.recommendedVaTier, 1000);
  }],
  ['13. NAS UPS calculator: 4-bay NAS (30W idle + 28W HDD) + 22W router/ONT on 144 Wh -> 80W load, safe shutdown', () => {
    const nas = engine.calculateNasUpsRuntime(4, 30, 22, 144);
    assert.equal(nas.totalLoadWatts, 80);
    assert.equal(nas.peakSpinupWatts, 112);
    assert.equal(nas.canGracefulShutdown, true);
    assert.ok(nas.estimatedRuntimeMin >= 55 && nas.estimatedRuntimeMin <= 70, `Expected 55-70 min, got ${nas.estimatedRuntimeMin}`);
    assert.ok(nas.safeShutdownMarginMin >= 50);
  }],
  ['14. Model dataset integrity: exactly 18 models, unique slugs, Pure Sine matcher filters out Simulated Sine', () => {
    assert.equal(modelsMod.UPS_MODELS.length, 18, `Expected 18 models, got ${modelsMod.UPS_MODELS.length}`);
    const ids = new Set(modelsMod.UPS_MODELS.map((m) => m.id));
    assert.equal(ids.size, 18, 'Duplicate model IDs found');
    const pfc1500 = modelsMod.matchModelsForUps(1500, true);
    assert.equal(pfc1500.models.length, 3);
    assert.ok(pfc1500.models.every((m) => m.waveform === 'Pure Sine'), 'Expected strictly Pure Sine models for Active-PFC match');
    const router600 = modelsMod.matchModelsForUps(600, false);
    assert.ok(router600.models.length >= 2);
  }],
];

let passed = 0;
for (const [label, fn] of cases) {
  try {
    fn();
    console.log(`✅ ${label}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${label}`);
    console.error('   ', err.message);
    process.exitCode = 1;
  }
}
console.log(`\nFormula Verification Summary: ${passed}/${cases.length} PASSED`);
