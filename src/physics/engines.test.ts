import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, extractMetrics, stepSimulation } from './engines';

test('projectile without drag matches analytical range and max height', () => {
  const params = { v0: 20, angle: 45, h0: 0, g: 10, drag: 0 };
  let state = createInitialState('projectile', params);
  for (let i = 0; i < 400 && !state.landed; i++) {
    state = stepSimulation('projectile', state, params, 0.01);
  }
  assert.equal(state.landed, true);
  // Analytical: R = v0^2 * sin(2theta) / g = 400 / 10 = 40m; H = (v0*sin45)^2 / (2g) = 200/20 = 10m
  assert.ok(Math.abs(state.pos.x - 40) < 0.05, `Expected range ~40, got ${state.pos.x}`);
  assert.ok(Math.abs(state.maxHeight - 10) < 0.05, `Expected maxHeight ~10, got ${state.maxHeight}`);
});

test('projectile with air drag travels shorter range than vacuum', () => {
  const vacParams = { v0: 20, angle: 45, h0: 0, g: 9.8, drag: 0 };
  const dragParams = { v0: 20, angle: 45, h0: 0, g: 9.8, drag: 0.04 };

  let sVac = createInitialState('projectile', vacParams);
  let sDrag = createInitialState('projectile', dragParams);
  for (let i = 0; i < 500; i++) {
    if (!sVac.landed) sVac = stepSimulation('projectile', sVac, vacParams, 0.01);
    if (!sDrag.landed) sDrag = stepSimulation('projectile', sDrag, dragParams, 0.01);
  }
  assert.ok(sDrag.pos.x < sVac.pos.x * 0.75, 'Drag range should be significantly less than vacuum range');
});

test('lever balances at zero angle when torques match', () => {
  const params = { m1: 4.0, l1: 1.5, m2: 1.5, l2: 4.0, g: 9.8 };
  let state = createInitialState('lever', params);
  for (let i = 0; i < 300; i++) {
    state = stepSimulation('lever', state, params, 0.02);
  }
  const metrics = extractMetrics('lever', state, params);
  assert.ok(Math.abs(metrics.netTorque) < 1e-6);
  assert.ok(Math.abs(metrics.angleDeg) < 0.2, `Expected angle ~0, got ${metrics.angleDeg}`);
});

test('buoyancy floats wood at density ratio submerged fraction', () => {
  const params = { rhoObj: 600, rhoFluid: 1000, volume: 2.0, g: 9.8 };
  let state = createInitialState('buoyancy', params);
  for (let i = 0; i < 500; i++) {
    state = stepSimulation('buoyancy', state, params, 0.02);
  }
  const metrics = extractMetrics('buoyancy', state, params);
  assert.ok(
    Math.abs(metrics.submergedPct - 60) < 2.0,
    `Expected ~60% submerged, got ${metrics.submergedPct}%`,
  );
  assert.ok(Math.abs(metrics.buoyancy - metrics.weight) < 0.4);
});

test('thin lens equation computes exact real and virtual images', () => {
  const realParams = { u: 6.0, f: 2.0, h: 1.2 };
  const sReal = createInitialState('optics', realParams);
  // 1/v = 1/2 - 1/6 = 1/3 => v = 3.0, m = -0.5
  assert.ok(Math.abs(sReal.imageDistance - 3.0) < 1e-6);
  assert.equal(sReal.isVirtual, false);
  assert.ok(Math.abs(sReal.magnification + 0.5) < 1e-6);

  const virtParams = { u: 1.0, f: 2.0, h: 1.2 };
  const sVirt = createInitialState('optics', virtParams);
  // 1/v = 1/2 - 1/1 = -1/2 => v = -2.0, m = +2.0
  assert.ok(Math.abs(sVirt.imageDistance + 2.0) < 1e-6);
  assert.equal(sVirt.isVirtual, true);
  assert.ok(Math.abs(sVirt.magnification - 2.0) < 1e-6);
});

test('ohm law circuit computes current, voltage, power, and accumulates Joule heat', () => {
  const params = { emf: 12, rLoad: 4, rInternal: 2, switchOn: 1 };
  let state = createInitialState('circuit', params);
  for (let i = 0; i < 100; i++) {
    state = stepSimulation('circuit', state, params, 0.02); // total 2.0 s
  }
  const m = extractMetrics('circuit', state, params);
  // I = 12 / (4 + 2) = 2 A, U = 8 V, P = 16 W, Q(2s) = 32 J
  assert.ok(Math.abs(m.current - 2.0) < 1e-6);
  assert.ok(Math.abs(m.vTerm - 8.0) < 1e-6);
  assert.ok(Math.abs(m.power - 16.0) < 1e-6);
  assert.ok(Math.abs(m.heat - 32.0) < 0.05);
});

test('lorentz force conserves particle speed and computes cyclotron radius', () => {
  const params = { B: 2.0, qOverM: 1.5, v0: 6.0, pitch: 0 };
  let state = createInitialState('lorentz', params);
  for (let i = 0; i < 200; i++) {
    state = stepSimulation('lorentz', state, params, 0.02);
  }
  const m = extractMetrics('lorentz', state, params);
  // Speed strictly conserved: 6.0 m/s; R = v / (|q/m| * B) = 6 / 3 = 2.0 m
  assert.ok(Math.abs(m.speed - 6.0) < 1e-4, `Speed drifted: ${m.speed}`);
  assert.ok(Math.abs(m.radius - 2.0) < 1e-4, `Radius mismatch: ${m.radius}`);
});

test('damped oscillator loses mechanical energy when undriven', () => {
  const params = { mass: 1.0, k: 16, c: 1.2, f0: 0, wd: 2.0 };
  let state = createInitialState('oscillator', params);
  const e0 = extractMetrics('oscillator', state, params).energy;
  for (let i = 0; i < 250; i++) {
    state = stepSimulation('oscillator', state, params, 0.02);
  }
  const e1 = extractMetrics('oscillator', state, params).energy;
  assert.ok(e1 < e0 * 0.25, `Expected damped energy decay, e0=${e0}, e1=${e1}`);
});

test('kepler symplectic integrator conserves angular momentum and energy', () => {
  const params = { gm: 32, r0: 3.4, v0: 3.6 };
  let state = createInitialState('kepler', params);
  const m0 = extractMetrics('kepler', state, params);
  for (let i = 0; i < 400; i++) {
    state = stepSimulation('kepler', state, params, 0.02);
  }
  const m1 = extractMetrics('kepler', state, params);
  assert.ok(Math.abs(m1.angMom - m0.angMom) < 1e-4, `Angular momentum drifted: ${m0.angMom} -> ${m1.angMom}`);
  assert.ok(Math.abs(m1.specEnergy - m0.specEnergy) < 1e-3, `Specific energy drifted: ${m0.specEnergy} -> ${m1.specEnergy}`);
});
