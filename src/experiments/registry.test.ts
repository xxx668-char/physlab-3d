import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createBaseSimState } from '../physics/helpers';
import type { ExperimentDefinition } from '../physics/types';
import {
  createExperimentRegistry,
  EXPERIMENT_MAP,
  experimentRegistry,
  EXPERIMENTS,
  getDefaultParams,
  getExperimentPlugin,
} from './index';
import type { ExperimentPlugin } from './types';

const EXPECTED_ORDER = [
  'projectile',
  'lever',
  'buoyancy',
  'optics',
  'circuit',
  'lorentz',
  'oscillator',
  'kepler',
  'pendulum',
  'collision',
  'incline',
  'induction',
  'waves',
  'gas',
  'prism',
  'ac-generator',
  'pulley',
  'newtons-cradle',
  'doppler',
  'rutherford',
  'quantum-well',
];

function createMockPlugin(id: string, definitionId = id): ExperimentPlugin {
  const definition: ExperimentDefinition = {
    id: definitionId,
    stage: 'high',
    stageLabel: '高中物理',
    gradeRange: '测试年级',
    branch: '测试分支',
    title: `Mock Experiment ${id}`,
    subtitle: '用于测试注册中心',
    formula: 'y = k · x',
    summary: '测试用自定义插件',
    learningObjectives: ['验证动态注册'],
    procedureSteps: ['步骤 1'],
    inquiryQuestions: ['问题 1'],
    parameters: [
      { key: 'k', label: '系数', symbol: 'k', unit: '', min: 0, max: 10, step: 1, defaultValue: 2 },
    ],
    presets: [],
    metrics: [
      { key: 'y', label: '输出', symbol: 'y', unit: '', color: '#000000', decimals: 2, chartable: true },
    ],
    defaultCamera: { position: [0, 5, 10], target: [0, 0, 0] },
    sampleInterval: 0.1,
  };

  return {
    id,
    definition,
    createInitialState: () => createBaseSimState(),
    step: (prev, _params, dt) => ({ ...prev, t: prev.t + dt }),
    extractMetrics: (state, params) => ({ y: (params.k ?? 2) * state.t }),
    buildApparatus: () => ({
      group: new THREE.Group(),
      update: () => {},
    }),
  };
}

test('all 21 built-in experiments are registered in exact order with complete definitions', () => {
  const ids = EXPERIMENTS.map((e) => e.id);
  assert.deepEqual(ids, EXPECTED_ORDER);
  assert.equal(experimentRegistry.list().length, 21);

  for (const id of EXPECTED_ORDER) {
    assert.equal(experimentRegistry.has(id), true);
    const plugin = getExperimentPlugin(id);
    assert.equal(plugin.id, id);
    assert.equal(plugin.definition.id, id);
    assert.equal(EXPERIMENT_MAP[id], plugin.definition);
    assert.ok(plugin.definition.parameters.length > 0, `${id} should have parameters`);
    assert.ok(plugin.definition.metrics.length > 0, `${id} should have metrics`);
    assert.ok(plugin.definition.presets.length > 0, `${id} should have presets`);
    assert.equal(typeof plugin.renderDiagram, 'function', `${id} should define renderDiagram`);
    assert.ok(plugin.renderDiagram!(), `${id} renderDiagram should return a node`);
  }
});

test('every built-in plugin steps cleanly and emits only finite metrics', () => {
  for (const id of EXPECTED_ORDER) {
    const plugin = getExperimentPlugin(id);
    const params = getDefaultParams(id);
    let state = plugin.createInitialState(params);

    for (let i = 0; i < 20; i++) {
      state = plugin.step(state, params, 0.02);
    }

    const metrics = plugin.extractMetrics(state, params);
    for (const metricDef of plugin.definition.metrics) {
      const val = metrics[metricDef.key];
      assert.equal(typeof val, 'number', `${id}.${metricDef.key} should be a number`);
      assert.ok(Number.isFinite(val), `${id}.${metricDef.key} should be finite, got ${val}`);
    }
  }
});

test('metadata flags for auto-reset and instant updates match expected experiments', () => {
  assert.equal(EXPERIMENT_MAP.projectile.autoResetParams, 'all');
  assert.equal(EXPERIMENT_MAP.kepler.autoResetParams, 'all');
  assert.deepEqual(EXPERIMENT_MAP.lorentz.autoResetParams, ['v0', 'pitch']);
  assert.equal(EXPERIMENT_MAP.optics.instantUpdateOnParamChange, true);
  assert.equal(EXPERIMENT_MAP.lever.autoResetParams, undefined);
  assert.equal(EXPERIMENT_MAP.buoyancy.autoResetParams, undefined);
  assert.equal(EXPERIMENT_MAP.circuit.autoResetParams, undefined);
  assert.equal(EXPERIMENT_MAP.oscillator.autoResetParams, undefined);
});

test('createExperimentRegistry supports custom plugin registration and guards invalid entries', () => {
  const customRegistry = createExperimentRegistry();
  const mock = createMockPlugin('custom-test');
  customRegistry.register(mock);

  assert.equal(customRegistry.has('custom-test'), true);
  assert.equal(customRegistry.get('custom-test'), mock);
  assert.equal(customRegistry.getOrThrow('custom-test'), mock);
  assert.deepEqual(customRegistry.getDefaultParams('custom-test'), { k: 2 });
  assert.equal(customRegistry.listDefinitions().length, 1);
  assert.equal(customRegistry.getDefinitionMap()['custom-test'], mock.definition);

  assert.throws(
    () => customRegistry.register(createMockPlugin('custom-test')),
    /Duplicate experiment plugin registration/,
  );
  assert.throws(
    () => customRegistry.register(createMockPlugin('plugin-a', 'plugin-b')),
    /Experiment plugin id mismatch/,
  );
  assert.throws(
    () => customRegistry.getOrThrow('non-existent'),
    /Unknown experiment plugin/,
  );
});
