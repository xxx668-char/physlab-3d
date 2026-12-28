import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildLeverApparatus } from '../../scene/apparatusMechanics';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'lever',
  stage: 'elementary',
  stageLabel: '小学科学',
  gradeRange: '六年级 · 简单机械',
  branch: '力学',
  title: '杠杆与天平平衡',
  subtitle: '力矩平衡与省力/费力杠杆3D实验台',
  formula: 'F₁ · L₁ = F₂ · L₂   (τ = m · g · L)',
  summary:
    '利用精雕黄铜与胡桃木实验室杠杆尺，自由调节左右砝码质量与力臂刻度，直观感受支点两侧力矩大小如何决定杠杆偏转与平衡。',
  learningObjectives: [
    '认识杠杆三要素：支点、动力臂与阻力臂',
    '通过多组砝码配重数据归纳杠杆平衡条件 F₁L₁ = F₂L₂',
    '区分省力杠杆、等臂天平与费力杠杆的实际应用场景',
  ],
  procedureSteps: [
    '将左侧砝码设为 2.0 kg、力臂 2.0 m，调节右侧力臂至 4.0 m 并设置右侧质量为 1.0 kg，观察杠杆自动趋于水平平衡。',
    '增加右侧砝码至 1.8 kg，观察横梁向右侧倾斜的过程及净力矩变化。',
    '记录不同配重下的平衡角度与力矩，导出数据验证力矩乘积守恒。',
  ],
  inquiryQuestions: [
    '为什么用较小的力在较长的力臂上就能撬动重物？',
    '如果将实验搬到月球上进行，原本平衡的杠杆还会保持平衡吗？',
  ],
  parameters: [
    { key: 'm1', label: '左侧砝码质量', symbol: 'm₁', unit: 'kg', min: 0.5, max: 5, step: 0.1, defaultValue: 2.0, decimals: 1 },
    { key: 'l1', label: '左侧力臂长度', symbol: 'L₁', unit: 'm', min: 0.5, max: 4.5, step: 0.1, defaultValue: 2.5, decimals: 1 },
    { key: 'm2', label: '右侧砝码质量', symbol: 'm₂', unit: 'kg', min: 0.5, max: 5, step: 0.1, defaultValue: 1.5, decimals: 1 },
    { key: 'l2', label: '右侧力臂长度', symbol: 'L₂', unit: 'm', min: 0.5, max: 4.5, step: 0.1, defaultValue: 3.3, decimals: 1 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 15, step: 0.2, defaultValue: 9.8, decimals: 1 },
  ],
  presets: [
    { id: 'balanced', name: '精确等臂平衡', description: '左右质量与力臂对称，净力矩为零', values: { m1: 2.0, l1: 2.5, m2: 2.0, l2: 2.5, g: 9.8 } },
    { id: 'effort-saving', name: '省力杠杆平衡', description: '右侧小质量配合长力臂撬起左侧重物', values: { m1: 4.0, l1: 1.5, m2: 1.5, l2: 4.0, g: 9.8 } },
    { id: 'unbalanced', name: '失衡偏转测试', description: '观察净力矩驱动的阻尼摆动倾斜', values: { m1: 3.2, l1: 3.0, m2: 1.2, l2: 2.5, g: 9.8 } },
  ],
  metrics: [
    { key: 'tau1', label: '左侧力矩', symbol: 'τ₁', unit: 'N·m', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'tau2', label: '右侧力矩', symbol: 'τ₂', unit: 'N·m', color: '#059669', decimals: 2, chartable: true },
    { key: 'angleDeg', label: '横梁倾角', symbol: 'θ', unit: '°', color: '#D97706', decimals: 2, chartable: true },
    { key: 'netTorque', label: '净力矩', symbol: 'Δτ', unit: 'N·m', color: '#DC2626', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0, 4.2, 12.5], target: [0, 1.5, 0] },
  sampleInterval: 0.08,
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const m1 = params.m1 ?? 2.0;
  const l1 = params.l1 ?? 2.5;
  const m2 = params.m2 ?? 1.5;
  const l2 = params.l2 ?? 3.3;
  const diff = m1 * l1 - m2 * l2;
  base.angle = Math.abs(diff) < 0.05 ? 0 : 0.06 * Math.sign(diff);
  base.angularVelocity = 0;
  base.statusText = Math.abs(diff) < 0.08 ? '力矩平衡' : diff > 0 ? '左侧力矩较大' : '右侧力矩较大';
  base.statusLevel = Math.abs(diff) < 0.08 ? 'nominal' : 'caution';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const m1 = params.m1 ?? 2.0;
  const l1 = params.l1 ?? 2.5;
  const m2 = params.m2 ?? 1.5;
  const l2 = params.l2 ?? 3.3;
  const g = params.g ?? 9.8;

  // Moment of inertia of beam + two point masses
  const Ibeam = 3.5;
  const I = Ibeam + m1 * l1 * l1 + m2 * l2 * l2;
  // Positive angle tilts left side down (CCW around +Z)
  const netTorque = (m1 * l1 - m2 * l2) * g * Math.cos(prev.angle);
  const restoring = -4.5 * Math.sin(prev.angle); // subtle center-of-mass stability below pivot
  const damping = -18.0 * prev.angularVelocity;

  const alpha = (netTorque + restoring + damping) / I;
  let omega = prev.angularVelocity + alpha * dt;
  let theta = prev.angle + omega * dt;
  const maxAngle = (24 * Math.PI) / 180;
  if (theta > maxAngle) {
    theta = maxAngle;
    omega = Math.min(0, omega * -0.2);
  } else if (theta < -maxAngle) {
    theta = -maxAngle;
    omega = Math.max(0, omega * -0.2);
  }

  const rawDiff = (m1 * l1 - m2 * l2) * g;
  let statusText = '力矩平衡';
  let statusLevel: 'nominal' | 'caution' | 'alert' = 'nominal';
  if (Math.abs(rawDiff) > 0.6) {
    statusText = rawDiff > 0 ? '左侧力矩偏大' : '右侧力矩偏大';
    statusLevel = 'caution';
  }

  return {
    ...prev,
    t: prev.t + dt,
    angle: theta,
    angularVelocity: omega,
    statusText,
    statusLevel,
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const g = params.g ?? 9.8;
  const tau1 = (params.m1 ?? 2.0) * (params.l1 ?? 2.5) * g;
  const tau2 = (params.m2 ?? 1.5) * (params.l2 ?? 3.3) * g;
  return {
    tau1,
    tau2,
    angleDeg: (state.angle * 180) / Math.PI,
    netTorque: tau1 - tau2,
  };
}

export const leverPlugin: ExperimentPlugin = {
  id: 'lever',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildLeverApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="20" y1="82" x2="200" y2="82" stroke="#CBD5E1" strokeWidth="1.5" />
      <polygon points="110,48 98,82 122,82" fill="#475569" />
      <line x1="36" y1="48" x2="184" y2="48" stroke="#9A6B46" strokeWidth="5" strokeLinecap="round" />
      <line x1="62" y1="48" x2="62" y2="66" stroke="#64748B" strokeWidth="1.5" />
      <rect x="52" y="64" width="20" height="14" rx="2" fill="#1D4ED8" />
      <line x1="166" y1="48" x2="166" y2="66" stroke="#64748B" strokeWidth="1.5" />
      <rect x="159" y="66" width="14" height="12" rx="2" fill="#059669" />
    </svg>
  ),
};
