import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialState, extractMetrics, stepSimulation } from '../physics/engines';

test('circuit supports series and parallel topologies accurately', () => {
  const seriesParams = { mode: 1, emf: 12, rLoad: 4, r2: 8, rInternal: 0, switchOn: 1 };
  const sSer = createInitialState('circuit', seriesParams);
  const mSer = extractMetrics('circuit', sSer, seriesParams);
  assert.ok(Math.abs(mSer.rEq - 12) < 1e-6);
  assert.ok(Math.abs(mSer.current - 1.0) < 1e-6);
  assert.ok(Math.abs(mSer.power - 12.0) < 1e-6);

  const parallelParams = { mode: 2, emf: 12, rLoad: 6, r2: 6, rInternal: 0, switchOn: 1 };
  const sPar = createInitialState('circuit', parallelParams);
  const mPar = extractMetrics('circuit', sPar, parallelParams);
  assert.ok(Math.abs(mPar.rEq - 3) < 1e-6);
  assert.ok(Math.abs(mPar.current - 4.0) < 1e-6);
  assert.ok(Math.abs(mPar.power - 48.0) < 1e-6);
});

test('concave lens produces exact upright reduced virtual image', () => {
  const params = { lensType: 1, u: 6.0, f: 3.0, h: 1.5 };
  const state = createInitialState('optics', params);
  // f_eff = -3, 1/v = -1/3 - 1/6 = -1/2 => v = -2.0, m = +1/3
  assert.equal(state.isVirtual, true);
  assert.ok(Math.abs(state.imageDistance + 2.0) < 1e-6);
  assert.ok(Math.abs(state.magnification - 1 / 3) < 1e-6);
  const m = extractMetrics('optics', state, params);
  assert.ok(Math.abs(m.imgHeight - 0.5) < 1e-6);
});

test('single and double pendulum conserve total mechanical energy under RK4', () => {
  const singleParams = { mode: 0, l1: 2.0, l2: 1.8, m1: 1.5, m2: 1.5, theta1Deg: 45, g: 9.8 };
  let s1 = createInitialState('pendulum', singleParams);
  const e1Start = extractMetrics('pendulum', s1, singleParams).energy;
  for (let i = 0; i < 200; i++) {
    s1 = stepSimulation('pendulum', s1, singleParams, 0.02);
  }
  const e1End = extractMetrics('pendulum', s1, singleParams).energy;
  assert.ok(Math.abs(e1End - e1Start) < 1e-3, `Single pendulum drifted: ${e1Start} -> ${e1End}`);

  const doubleParams = { mode: 1, l1: 2.0, l2: 1.8, m1: 1.5, m2: 1.5, theta1Deg: 95, g: 9.8 };
  let s2 = createInitialState('pendulum', doubleParams);
  const e2Start = extractMetrics('pendulum', s2, doubleParams).energy;
  for (let i = 0; i < 200; i++) {
    s2 = stepSimulation('pendulum', s2, doubleParams, 0.02);
  }
  const e2End = extractMetrics('pendulum', s2, doubleParams).energy;
  assert.ok(Math.abs(e2End - e2Start) < 0.08, `Double pendulum drifted: ${e2Start} -> ${e2End}`);
});

test('collision conserves momentum and elastic kinetic energy in 1D and 2D', () => {
  // 1D Elastic
  const elParams = { m1: 2.0, v1: 6.0, m2: 3.0, v2: -2.0, restitution: 1.0, impactOffset: 0 };
  let sEl = createInitialState('collision', elParams);
  const mEl0 = extractMetrics('collision', sEl, elParams);
  for (let i = 0; i < 120; i++) {
    sEl = stepSimulation('collision', sEl, elParams, 0.02);
  }
  const mEl1 = extractMetrics('collision', sEl, elParams);
  assert.equal((sEl.extras as { collided: boolean }).collided, true);
  assert.ok(Math.abs(mEl1.pTotal - mEl0.pTotal) < 1e-4);
  assert.ok(Math.abs(mEl1.ekTotal - mEl0.ekTotal) < 1e-3);

  // 1D Completely Inelastic
  const inParams = { m1: 2.0, v1: 6.0, m2: 3.0, v2: 0, restitution: 0, impactOffset: 0 };
  let sIn = createInitialState('collision', inParams);
  const mIn0 = extractMetrics('collision', sIn, inParams);
  for (let i = 0; i < 140; i++) {
    sIn = stepSimulation('collision', sIn, inParams, 0.02);
  }
  const mIn1 = extractMetrics('collision', sIn, inParams);
  assert.ok(Math.abs(mIn1.pTotal - mIn0.pTotal) < 1e-4);
  assert.ok(Math.abs(mIn1.v1Speed - mIn1.v2Speed) < 1e-4);
  assert.ok(mIn1.ekTotal < mIn0.ekTotal * 0.5);

  // 2D Oblique Scattering
  const oblParams = { m1: 2.0, v1: 6.5, m2: 2.0, v2: 0, restitution: 1.0, impactOffset: 0.45 };
  let sObl = createInitialState('collision', oblParams);
  const mObl0 = extractMetrics('collision', sObl, oblParams);
  for (let i = 0; i < 120; i++) {
    sObl = stepSimulation('collision', sObl, oblParams, 0.02);
  }
  const mObl1 = extractMetrics('collision', sObl, oblParams);
  const extObl = sObl.extras as { vz1: number; vz2: number };
  assert.ok(Math.abs(extObl.vz1) > 0.2, '2D scattering should deflect velocity in Z');
  assert.ok(Math.abs(mObl1.pTotal - mObl0.pTotal) < 1e-4);
  assert.ok(Math.abs(mObl1.ekTotal - mObl0.ekTotal) < 1e-3);
});

test('incline handles static equilibrium locking and kinetic acceleration accurately', () => {
  const staticParams = { angle: 20, mass: 2.0, muS: 0.5, muK: 0.35, g: 9.8 };
  let sStat = createInitialState('incline', staticParams);
  for (let i = 0; i < 60; i++) {
    sStat = stepSimulation('incline', sStat, staticParams, 0.02);
  }
  const mStat = extractMetrics('incline', sStat, staticParams);
  assert.equal(mStat.dist, 0);
  assert.equal(mStat.speed, 0);
  assert.equal(mStat.accel, 0);

  const kinParams = { angle: 30, mass: 2.0, muS: 0.2, muK: 0.25, g: 10 };
  let sKin = createInitialState('incline', kinParams);
  for (let i = 0; i < 20; i++) {
    sKin = stepSimulation('incline', sKin, kinParams, 0.02); // t = 0.4s
  }
  const mKin = extractMetrics('incline', sKin, kinParams);
  const expectedA = 10 * (Math.sin(Math.PI / 6) - 0.25 * Math.cos(Math.PI / 6));
  assert.ok(Math.abs(mKin.accel - expectedA) < 1e-5);
  assert.ok(Math.abs(mKin.speed - expectedA * 0.4) < 1e-4);
});

test('induction EMF scales with turns, reverses with velocity, and vanishes when stationary', () => {
  const baseParams = { turns: 200, magnetStrength: 1.5, freq: 0, resistance: 4.0, magnetPos: -1.5 };
  const s0 = createInitialState('induction', baseParams);
  // Stationary => zero EMF
  const sStat = stepSimulation('induction', s0, baseParams, 0.05);
  assert.equal(extractMetrics('induction', sStat, baseParams).emf, 0);

  // Move forward toward coil center
  const moveFwd = { ...baseParams, magnetPos: -1.0 };
  const emfFwd = extractMetrics('induction', stepSimulation('induction', sStat, moveFwd, 0.05), moveFwd).emf;
  assert.ok(Math.abs(emfFwd) > 0.1);

  // Double turns => double EMF
  const doubleTurns = { ...moveFwd, turns: 400 };
  const emfDouble = extractMetrics('induction', stepSimulation('induction', sStat, doubleTurns, 0.05), doubleTurns).emf;
  assert.ok(Math.abs(emfDouble - emfFwd * 2) < 1e-5);

  // Reverse motion from same point
  const moveBack = { ...baseParams, magnetPos: -2.0 };
  const emfBack = extractMetrics('induction', stepSimulation('induction', sStat, moveBack, 0.05), moveBack).emf;
  assert.ok(emfFwd * emfBack < 0, 'Opposite velocity must reverse induced EMF polarity');
});

test('waves double-slit fringe spacing matches lambda * L / d and standing wave stays finite', () => {
  const dsParams = { mode: 0, wavelength: 530, slitSep: 0.5, screenDist: 2.0, harmonic: 3 };
  const sDs = createInitialState('waves', dsParams);
  const mDs = extractMetrics('waves', sDs, dsParams);
  // 530 nm * 2.0 m / 0.5 mm * 1e-3 = 2.12 mm
  assert.ok(Math.abs(mDs.fringeSpacing - 2.12) < 1e-6);

  const swParams = { mode: 1, wavelength: 500, slitSep: 0.5, screenDist: 2.0, harmonic: 3 };
  let sSw = createInitialState('waves', swParams);
  for (let i = 0; i < 40; i++) {
    sSw = stepSimulation('waves', sSw, swParams, 0.02);
  }
  const mSw = extractMetrics('waves', sSw, swParams);
  assert.ok(Number.isFinite(mSw.centralIntensity));
  assert.ok(Math.abs(mSw.centralIntensity) <= 2.01);
});

test('ideal gas keeps PV/T invariant and scales vRms as sqrt(T/M)', () => {
  const p1 = { tempK: 300, volumeBox: 4.5, particleCount: 60, molarMass: 28 };
  const p2 = { tempK: 600, volumeBox: 2.25, particleCount: 60, molarMass: 28 };
  const p3 = { tempK: 300, volumeBox: 4.5, particleCount: 60, molarMass: 7 };

  const m1 = extractMetrics('gas', createInitialState('gas', p1), p1);
  const m2 = extractMetrics('gas', createInitialState('gas', p2), p2);
  const m3 = extractMetrics('gas', createInitialState('gas', p3), p3);

  assert.ok(Math.abs(m1.pvOverT - m2.pvOverT) < 1e-6);
  assert.ok(Math.abs(m2.pressure - m1.pressure * 4) < 1e-5);
  assert.ok(Math.abs(m3.vRms - m1.vRms * 2) < 1e-4, `Expected vRms doubled for M/4: ${m1.vRms} -> ${m3.vRms}`);
});
