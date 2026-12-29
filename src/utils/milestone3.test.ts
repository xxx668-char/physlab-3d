import assert from 'node:assert/strict';
import test from 'node:test';
import { EXPERIMENTS, EXPERIMENT_MAP, getDefaultParams } from '../physics/catalog';
import { getChallengesForExperiment } from '../physics/challenges';
import { buildExperimentContextPrompt } from './aiTutor';
import { fitCurve } from './curveFit';
import { formatLabReportMarkdown } from './exportData';
import { decodeShareParams, encodeShareUrl } from './urlShare';

test('fitCurve solves linear, quadratic, exponential, and sine regressions with R^2 > 0.99', () => {
  // Linear: y = 3x - 2
  const linPts = Array.from({ length: 10 }, (_, i) => ({ x: i, y: 3 * i - 2 }));
  const lin = fitCurve(linPts, 'linear');
  assert.ok(lin);
  assert.ok(lin.rSquared > 0.9999);
  assert.ok(Math.abs(lin.coefficients[0] - 3) < 1e-6);
  assert.ok(Math.abs(lin.coefficients[1] + 2) < 1e-6);

  // Quadratic: y = 2x^2 - 4x + 1
  const quadPts = Array.from({ length: 11 }, (_, i) => {
    const x = i - 5;
    return { x, y: 2 * x * x - 4 * x + 1 };
  });
  const quad = fitCurve(quadPts, 'quadratic');
  assert.ok(quad);
  assert.ok(quad.rSquared > 0.9999);
  assert.ok(Math.abs(quad.coefficients[0] - 2) < 1e-5);
  assert.ok(Math.abs(quad.coefficients[1] + 4) < 1e-5);
  assert.ok(Math.abs(quad.coefficients[2] - 1) < 1e-5);

  // Exponential: y = 5 * exp(-0.4x)
  const expPts = Array.from({ length: 12 }, (_, i) => ({ x: i * 0.5, y: 5 * Math.exp(-0.4 * i * 0.5) }));
  const expFit = fitCurve(expPts, 'exponential');
  assert.ok(expFit);
  assert.ok(expFit.rSquared > 0.9999);
  assert.ok(Math.abs(expFit.coefficients[0] - 5) < 1e-5);
  assert.ok(Math.abs(expFit.coefficients[1] + 0.4) < 1e-5);

  // Sine: y = 4 * sin(2x + 0.5) + 1
  const sinPts = Array.from({ length: 40 }, (_, i) => {
    const x = i * 0.15;
    return { x, y: 4 * Math.sin(2 * x + 0.5) + 1 };
  });
  const sinFit = fitCurve(sinPts, 'sine');
  assert.ok(sinFit);
  assert.ok(sinFit.rSquared > 0.99, `Expected sine R^2 > 0.99, got ${sinFit.rSquared}`);
});

test('URL share encodes, decodes, clamps bounds, and rejects unknown experiments', () => {
  const url = encodeShareUrl('projectile', { v0: 21.5, angle: 37, h0: 2, g: 9.8, drag: 0.02 }, 'https://physlab.dev/');
  const decoded = decodeShareParams(new URL(url).search);
  assert.equal(decoded.experimentId, 'projectile');
  assert.equal(decoded.params?.v0, 21.5);
  assert.equal(decoded.params?.angle, 37);

  // Out-of-bounds clamping
  const clamped = decodeShareParams('?exp=projectile&p=v0:999,angle:-50');
  assert.equal(clamped.experimentId, 'projectile');
  assert.equal(clamped.params?.v0, 30);
  assert.equal(clamped.params?.angle, 10);

  // Unknown experiment rejected
  const invalid = decodeShareParams('?exp=does-not-exist&p=v0:10');
  assert.equal(invalid.experimentId, undefined);
});

test('all 21 experiments provide at least 2 challenges and evaluators work correctly', () => {
  assert.equal(EXPERIMENTS.length, 21);
  for (const exp of EXPERIMENTS) {
    const list = getChallengesForExperiment(exp.id);
    assert.ok(list.length >= 2, `${exp.id} should have at least 2 challenges`);
  }

  // Verify lever balance evaluator
  const leverCh = getChallengesForExperiment('lever')[0];
  assert.equal(
    leverCh.evaluate({ params: { m1: 4, l1: 1.5, m2: 1.5, l2: 4 }, metrics: { netTorque: 0 }, samples: [] }).passed,
    true,
  );
  assert.equal(
    leverCh.evaluate({ params: { m1: 2, l1: 2, m2: 2, l2: 2 }, metrics: { netTorque: 0 }, samples: [] }).passed,
    false,
  );

  // Verify optics concave evaluator
  const optCh = getChallengesForExperiment('optics')[1];
  assert.equal(
    optCh.evaluate({ params: { lensType: 1 }, metrics: { v: -1.1 }, samples: [] }).passed,
    true,
  );

  // Verify circuit parallel evaluator
  const cirCh = getChallengesForExperiment('circuit')[1];
  assert.equal(
    cirCh.evaluate({ params: { mode: 2 }, metrics: { rEq: 3.0 }, samples: [] }).passed,
    true,
  );

  // Verify incline static lock evaluator
  const incCh = getChallengesForExperiment('incline')[0];
  assert.equal(
    incCh.evaluate({ params: { angle: 20 }, metrics: { accel: 0, speed: 0 }, samples: [] }).passed,
    true,
  );
});

test('formatLabReportMarkdown appends optional curve fit section and AI prompt formats cleanly', () => {
  const exp = EXPERIMENT_MAP.projectile;
  const params = getDefaultParams('projectile');
  const md = formatLabReportMarkdown(exp, params, [{ t: 0, values: { x: 0, y: 1.5, speed: 18, ek: 162, ep: 14.7 } }], 'fit test', {
    xLabel: 't',
    yLabel: 'y',
    equation: 'y = -4.9x² + 13.4x + 1.5',
    rSquared: 0.9998,
    rmse: 0.012,
  });
  assert.ok(md.includes('## 四、在线曲线拟合结果'));
  assert.ok(md.includes('0.99980'));

  const promptZh = buildExperimentContextPrompt(exp, params, { x: 10 }, 5, 'zh');
  const promptEn = buildExperimentContextPrompt(exp, params, { x: 10 }, 5, 'en');
  assert.ok(promptZh.includes(exp.formula));
  assert.ok(promptEn.includes(exp.formula));
  assert.ok(!promptZh.includes('AIza'));
  assert.ok(!promptEn.includes('sk-'));
});
