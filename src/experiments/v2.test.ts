import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPERIMENTS, getDefaultParams, getExperimentPlugin } from './index';
import { computeDopplerMetrics, dopplerPlugin } from './builtins/doppler';
import { resolveGasSphereCollisions, type GasParticle } from './builtins/gas';
import { acGeneratorPlugin } from './builtins/acGenerator';
import { newtonsCradlePlugin } from './builtins/newtonsCradle';
import { prismPlugin, solvePrismOptics } from './builtins/prism';
import { computePulleyMetrics } from './builtins/pulley';
import { computeQuantumMetrics } from './builtins/quantumWell';
import { analyticalRutherfordDeg, rutherfordPlugin } from './builtins/rutherford';

test('prism optics obeys Cauchy dispersion n(red) < n(violet), minimum deviation formula, and TIR', () => {
  const red = solvePrismOptics({ angleInc: 48, apexAngle: 60, baseIndex: 1.5, dispersion: 0.018, wavelength: 680 });
  const violet = solvePrismOptics({ angleInc: 48, apexAngle: 60, baseIndex: 1.5, dispersion: 0.018, wavelength: 415 });
  assert.ok(red.n < violet.n, `Expected n(red)=${red.n} < n(violet)=${violet.n}`);
  assert.ok(red.deviationDeg < violet.deviationDeg, 'Violet ray should deviate more than red ray');

  // Minimum deviation formula: delta_m = 2*asin(n*sin(A/2)) - A
  const radA = (60 * Math.PI) / 180;
  const expectedMinDev = ((2 * Math.asin(red.n * Math.sin(radA / 2)) - radA) * 180) / Math.PI;
  assert.ok(Math.abs(red.minDevDeg - expectedMinDev) < 1e-4);

  // Small incidence angle with high refractive index triggers total internal reflection
  const tir = solvePrismOptics({ angleInc: 18, apexAngle: 60, baseIndex: 1.62, dispersion: 0.02, wavelength: 550 });
  assert.equal(tir.isTir, true);

  // Plugin state reflects TIR status
  const s = prismPlugin.createInitialState({ angleInc: 18, apexAngle: 60, baseIndex: 1.62, dispersion: 0.02, wavelength: 550 });
  assert.equal(s.statusLevel, 'caution');
});

test('ac-generator scales peak EMF linearly with N, B, A, omega and keeps 90-deg flux/emf quadrature', () => {
  const baseParams = { turns: 100, B: 0.8, area: 0.08, omega: 4.0, resistance: 8.0, manualAngle: 0 };
  const s0 = acGeneratorPlugin.createInitialState(baseParams);
  const m0 = acGeneratorPlugin.extractMetrics(s0, baseParams);

  // At theta = 0: flux is maximal (B*A*1000 mWb), emf = 0
  assert.ok(Math.abs(m0.emf) < 1e-9);
  assert.ok(Math.abs(m0.flux - 0.8 * 0.08 * 1000) < 1e-6);

  // Peak EMF scales linearly: doubling turns and B quadruples rmsEmf
  const scaledParams = { ...baseParams, turns: 200, B: 1.6 };
  const mScaled = acGeneratorPlugin.extractMetrics(acGeneratorPlugin.createInitialState(scaledParams), scaledParams);
  assert.ok(Math.abs(mScaled.rmsEmf - m0.rmsEmf * 4) < 1e-6);

  // At theta = 90 deg (t = pi / (2*omega)): flux ≈ 0, emf = N*B*A*omega
  const dtQuarter = Math.PI / (2 * baseParams.omega);
  const s90 = acGeneratorPlugin.step(s0, baseParams, dtQuarter);
  const m90 = acGeneratorPlugin.extractMetrics(s90, baseParams);
  const expectedPeak = baseParams.turns * baseParams.B * baseParams.area * baseParams.omega;
  assert.ok(Math.abs(m90.flux) < 1e-4, `Expected flux ≈ 0 at 90 deg, got ${m90.flux}`);
  assert.ok(Math.abs(m90.emf - expectedPeak) < 1e-4, `Expected emf=${expectedPeak}, got ${m90.emf}`);
});

test('pulley computes ideal mechanical advantage F = G/n at 100% efficiency and realistic efficiency losses', () => {
  const ideal = computePulleyMetrics({ strands: 4, loadMass: 10, pulleyMass: 0, frictionEff: 1.0, liftHeight: 1.5, g: 9.8 });
  assert.ok(Math.abs(ideal.effort - (10 * 9.8) / 4) < 1e-6);
  assert.ok(Math.abs(ideal.efficiency - 100) < 1e-6);
  assert.ok(Math.abs(ideal.ropePull - 6.0) < 1e-6);

  const real = computePulleyMetrics({ strands: 4, loadMass: 10, pulleyMass: 1.2, frictionEff: 0.9, liftHeight: 1.5, g: 9.8 });
  assert.ok(real.efficiency > 0 && real.efficiency < 100);
  assert.ok(real.effort > ideal.effort);
});

test("newton's cradle conserves energy for e = 1 and transfers impulse from left end to right end", () => {
  const params = { pullCount: 1, pullAngle: 42, restitution: 1.0, length: 2.4, g: 9.8 };
  let state = newtonsCradlePlugin.createInitialState(params);
  const e0 = newtonsCradlePlugin.extractMetrics(state, params).energy;
  let maxRightAngle = 0;

  for (let i = 0; i < 120; i++) {
    state = newtonsCradlePlugin.step(state, params, 0.02);
    const m = newtonsCradlePlugin.extractMetrics(state, params);
    if (m.rightAngle > maxRightAngle) maxRightAngle = m.rightAngle;
    assert.ok(Math.abs(m.energy - e0) / Math.max(1e-6, e0) < 0.02, `Energy drift too large: ${m.energy} vs ${e0}`);
  }
  assert.ok(maxRightAngle > 25, `Expected right-end ball to rebound > 25 deg, got ${maxRightAngle}`);
});

test('doppler effect matches acoustic shift and supersonic Mach cone angle formulas', () => {
  const stationary = computeDopplerMetrics({ sourceSpeed: 0, waveSpeed: 340, emitFreq: 440 });
  assert.ok(Math.abs(stationary.freqApproach - 440) < 1e-6);
  assert.ok(Math.abs(stationary.freqRecede - 440) < 1e-6);

  const halfMach = computeDopplerMetrics({ sourceSpeed: 170, waveSpeed: 340, emitFreq: 440 });
  assert.ok(Math.abs(halfMach.freqApproach - 880) < 1e-6);
  assert.ok(Math.abs(halfMach.mach - 0.5) < 1e-6);

  const mach2 = computeDopplerMetrics({ sourceSpeed: 680, waveSpeed: 340, emitFreq: 440 });
  assert.ok(Math.abs(mach2.mach - 2.0) < 1e-6);
  assert.ok(Math.abs(mach2.machAngleDeg - 30) < 1e-4);

  // Confirm step runs cleanly in supersonic mode
  let s = dopplerPlugin.createInitialState({ sourceSpeed: 680, waveSpeed: 340, emitFreq: 440 });
  s = dopplerPlugin.step(s, { sourceSpeed: 680, waveSpeed: 340, emitFreq: 440 }, 0.05);
  assert.equal(s.statusLevel, 'alert');
});

test('rutherford numerical symplectic scattering angle agrees with analytical formula within 1.2 deg', () => {
  const params = { energyMev: 5.5, impactB: 1.2, atomicZ: 79 };
  const expectedDeg = analyticalRutherfordDeg(params);
  let state = rutherfordPlugin.createInitialState(params);
  for (let i = 0; i < 400; i++) {
    state = rutherfordPlugin.step(state, params, 0.02);
  }
  const m = rutherfordPlugin.extractMetrics(state, params);
  assert.ok(
    Math.abs(m.scatterDeg - expectedDeg) < 1.2,
    `Numerical ${m.scatterDeg.toFixed(2)} deg vs analytical ${expectedDeg.toFixed(2)} deg`,
  );
});

test('quantum well eigenenergy scales as n^2 / L^2 and wavefunction normalization integral equals 1', () => {
  const n1L1 = computeQuantumMetrics(0, { quantumN: 1, wellWidth: 1.0, massRatio: 1.0 });
  const n3L1 = computeQuantumMetrics(0, { quantumN: 3, wellWidth: 1.0, massRatio: 1.0 });
  const n3L2 = computeQuantumMetrics(0, { quantumN: 3, wellWidth: 2.0, massRatio: 1.0 });

  assert.ok(Math.abs(n3L1.energyEv / n1L1.energyEv - 9) < 1e-6);
  assert.ok(Math.abs(n3L2.energyEv / n3L1.energyEv - 0.25) < 1e-6);
  assert.ok(Math.abs(n1L1.normIntegral - 1.0) < 1e-3);
  assert.ok(Math.abs(n3L2.normIntegral - 1.0) < 1e-3);
  assert.equal(n3L1.nodes, 2);
});

test('gas spatial hash 3D elastic sphere-sphere solver strictly conserves vector momentum and kinetic energy', () => {
  // Direct head-on & oblique 3D collisions
  const particles: GasParticle[] = [
    { x: 0, y: 1, z: 0, vx: 3.2, vy: 0.4, vz: -0.6 },
    { x: 0.16, y: 1.04, z: 0.03, vx: -1.8, vy: -0.9, vz: 1.1 },
    { x: 1.0, y: 1.0, z: 1.0, vx: 1.5, vy: -2.0, vz: 0.5 },
    { x: 1.12, y: 0.92, z: 1.05, vx: -0.7, vy: 1.3, vz: -1.4 },
  ];

  const sumState = (list: GasParticle[]) => {
    let px = 0;
    let py = 0;
    let pz = 0;
    let ke = 0;
    for (const p of list) {
      px += p.vx;
      py += p.vy;
      pz += p.vz;
      ke += 0.5 * (p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
    }
    return { px, py, pz, ke };
  };

  const before = sumState(particles);
  const count = resolveGasSphereCollisions(particles, 0.11);
  const after = sumState(particles);

  assert.ok(count >= 2, `Expected at least 2 collisions, got ${count}`);
  assert.ok(Math.abs(after.px - before.px) < 1e-10);
  assert.ok(Math.abs(after.py - before.py) < 1e-10);
  assert.ok(Math.abs(after.pz - before.pz) < 1e-10);
  assert.ok(Math.abs(after.ke - before.ke) < 1e-10);
});

test('stress & boundary suite: all 21 labs stay finite across min/max bounds and long horizons', () => {
  for (const exp of EXPERIMENTS) {
    const plugin = getExperimentPlugin(exp.id);
    const defaults = getDefaultParams(exp.id);
    const minParams: Record<string, number> = {};
    const maxParams: Record<string, number> = {};
    for (const p of exp.parameters) {
      minParams[p.key] = p.min;
      maxParams[p.key] = p.max;
    }

    for (const [label, paramSet] of [
      ['default', defaults],
      ['min', minParams],
      ['max', maxParams],
    ] as const) {
      let state = plugin.createInitialState(paramSet);
      for (let step = 0; step < 200; step++) {
        state = plugin.step(state, paramSet, 0.02);
      }
      const metrics = plugin.extractMetrics(state, paramSet);
      for (const mDef of exp.metrics) {
        const v = metrics[mDef.key];
        assert.ok(
          typeof v === 'number' && Number.isFinite(v),
          `${exp.id} (${label}) metric ${mDef.key} non-finite: ${v}`,
        );
      }
    }
  }

  // 5,000-step long-horizon stability on kepler and pendulum
  for (const longId of ['kepler', 'pendulum'] as const) {
    const plugin = getExperimentPlugin(longId);
    const params = getDefaultParams(longId);
    let state = plugin.createInitialState(params);
    for (let i = 0; i < 5000; i++) {
      state = plugin.step(state, params, 0.02);
    }
    const metrics = plugin.extractMetrics(state, params);
    for (const [k, v] of Object.entries(metrics)) {
      assert.ok(Number.isFinite(v), `${longId} 5000-step metric ${k} non-finite: ${v}`);
    }
  }
});
