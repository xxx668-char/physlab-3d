import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildPulleyApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'pulley',
  stage: 'middle',
  stageLabel: '初中物理',
  gradeRange: '八年级 · 简单机械',
  branch: '力学',
  title: '滑轮组与机械效率',
  subtitle: '动滑轮省力股数、动态绕绳与机械效率定量测定',
  formula: 'F = (G + G动) / (n·ηf),   s = n·h,   η = W有用 / W总',
  summary:
    '构建可切换 1–4 股绕绳的 3D 滑轮组实验架，支持直接上下拖动测力计拉环提升重物，定量对比定滑轮改向、动滑轮省力及动滑轮自重/摩擦对机械效率的影响。',
  learningObjectives: [
    '掌握滑轮组承载绳股数 n 与省力倍数、绳端移动距离 s = nh 的关系',
    '理解动滑轮自重与轴摩擦如何降低机械效率 η = Gh / (Fs)',
    '发现增大被提升重物重力 G 可显著提高同一滑轮组的机械效率',
  ],
  procedureSteps: [
    '将绳股数设为 n = 1（单定滑轮），验证拉力 F 近似等于物重 G、不省力但可改变施力方向。',
    '增加绳股数至 n = 2 和 n = 4，直接拖动 3D 测力计拉环体验省力但多拉距离。',
    '保持滑轮自重 1.0 kg，对比物重 2 kg 与 16 kg 时的机械效率 η 变化。',
  ],
  inquiryQuestions: [
    '为什么同一套滑轮组提起的重物越重，它的机械效率反而越高？',
    '是否存在机械效率大于 100% 的滑轮组？为什么？',
  ],
  parameters: [
    { key: 'strands', label: '承载绳股数', symbol: 'n', unit: '股', min: 1, max: 4, step: 1, defaultValue: 2, decimals: 0 },
    { key: 'loadMass', label: '重物质量', symbol: 'm', unit: 'kg', min: 1, max: 20, step: 0.5, defaultValue: 8.0, decimals: 1 },
    { key: 'pulleyMass', label: '动滑轮质量', symbol: 'm动', unit: 'kg', min: 0, max: 4, step: 0.2, defaultValue: 0.5, decimals: 1 },
    { key: 'frictionEff', label: '传动效率因子', symbol: 'ηf', unit: '', min: 0.7, max: 1.0, step: 0.02, defaultValue: 0.95, decimals: 2 },
    { key: 'liftHeight', label: '提升高度', symbol: 'h', unit: 'm', min: 0, max: 3.0, step: 0.05, defaultValue: 1.2, decimals: 2 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 15, step: 0.2, defaultValue: 9.8, decimals: 1 },
  ],
  presets: [
    { id: 'ideal-2', name: '理想 2 股省力一半', description: '无自重无摩擦，F = G/2 且 η = 100%', values: { strands: 2, loadMass: 10, pulleyMass: 0, frictionEff: 1.0, liftHeight: 1.2, g: 9.8 } },
    { id: 'fixed-1', name: '单定滑轮改向 (n=1)', description: '不省力仅改变拉力方向', values: { strands: 1, loadMass: 8, pulleyMass: 0.5, frictionEff: 0.96, liftHeight: 1.0, g: 9.8 } },
    { id: 'heavy-4', name: '四股重型滑轮组 (n=4)', description: '极高省力比提升 18 kg 重物', values: { strands: 4, loadMass: 18, pulleyMass: 1.0, frictionEff: 0.92, liftHeight: 1.5, g: 9.8 } },
  ],
  metrics: [
    { key: 'effort', label: '绳端拉力', symbol: 'F', unit: 'N', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'efficiency', label: '机械效率', symbol: 'η', unit: '%', color: '#059669', decimals: 1, chartable: true },
    { key: 'ropePull', label: '绳端位移', symbol: 's', unit: 'm', color: '#D97706', decimals: 2, chartable: true },
    { key: 'usefulWork', label: '有用功', symbol: 'W有', unit: 'J', color: '#7C3AED', decimals: 1, chartable: false },
  ],
  defaultCamera: { position: [0.8, 4.6, 11.2], target: [0, 3.2, 0] },
  sampleInterval: 0.1,
  instantUpdateOnParamChange: true,
};

export function computePulleyMetrics(params: ParamValues) {
  const n = Math.max(1, Math.min(4, Math.round(params.strands ?? 2)));
  const m = Math.max(0.5, params.loadMass ?? 8.0);
  const mp = n > 1 ? Math.max(0, params.pulleyMass ?? 0.5) : 0;
  const effF = Math.max(0.5, Math.min(1.0, params.frictionEff ?? 0.95));
  const h = Math.max(0, params.liftHeight ?? 1.2);
  const g = params.g ?? 9.8;

  const G = m * g;
  const Gp = mp * g;
  const effort = (G + Gp) / (n * effF);
  const ropePull = n * h;
  const usefulWork = G * h;
  const efficiency = ((G * effF) / (G + Gp)) * 100;
  return { effort, efficiency, ropePull, usefulWork };
}

export const pulleyPlugin: ExperimentPlugin = {
  id: 'pulley',
  definition,
  createInitialState: (params) => {
    const base = createBaseSimState();
    const res = computePulleyMetrics(params);
    base.statusText = `机械效率 η = ${res.efficiency.toFixed(1)}%`;
    return base;
  },
  step: (prev, params, dt) => {
    const res = computePulleyMetrics(params);
    return {
      ...prev,
      t: prev.t + dt,
      statusText: `拉力 F = ${res.effort.toFixed(1)} N (η=${res.efficiency.toFixed(1)}%)`,
      statusLevel: 'nominal',
    };
  },
  extractMetrics: (_state, params) => computePulleyMetrics(params),
  buildApparatus: (mats) => buildPulleyApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="60" y1="14" x2="160" y2="14" stroke="#334155" strokeWidth="4" />
      <circle cx="100" cy="30" r="10" fill="#D4A44A" stroke="#78350F" strokeWidth="1.5" />
      <circle cx="100" cy="56" r="9" fill="#D4A44A" stroke="#78350F" strokeWidth="1.5" />
      <line x1="92" y1="30" x2="92" y2="56" stroke="#64748B" strokeWidth="1.8" />
      <line x1="108" y1="30" x2="108" y2="56" stroke="#64748B" strokeWidth="1.8" />
      <line x1="108" y1="30" x2="144" y2="62" stroke="#10B981" strokeWidth="2" />
      <rect x="86" y="68" width="28" height="16" rx="2" fill="#2563EB" />
    </svg>
  ),
};
