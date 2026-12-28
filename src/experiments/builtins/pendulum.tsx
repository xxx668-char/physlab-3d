import { createBaseSimState, MAX_TRAIL } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildPendulumApparatus } from '../../scene/apparatusExtended';
import type { ExperimentPlugin } from '../types';

interface PendulumExtras extends Record<string, unknown> {
  theta1: number;
  omega1: number;
  theta2: number;
  omega2: number;
}

const definition: ExperimentDefinition = {
  id: 'pendulum',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 机械振动',
  branch: '力学',
  title: '单摆与双摆混沌',
  subtitle: '非线性摆动力学与双摆混沌相轨追踪',
  formula: 'T = 2π√(L/g)   (小角单摆),   L = T − V   (双摆拉格朗日)',
  summary:
    '支持单摆等时性与双摆混沌双模式切换，采用四阶龙格-库塔法 (RK4) 子步积分精确求解拉格朗日耦合方程，并可在 3D 视口内直接拖动上摆球设定初始释放角。',
  learningObjectives: [
    '验证单摆在小角度下周期仅与摆长 L 和重力加速度 g 有关',
    '观察大角度双摆对初始条件极其敏感的确定性混沌现象',
    '检验无阻尼摆动系统中动能与重力势能的总机械能守恒',
  ],
  procedureSteps: [
    '先选择“单摆小角等时性”预设，对比不同质量 m₁ 下摆动周期是否变化。',
    '切换“双摆混沌大角”预设并点击右上角“留影”，微调释放角 1° 重跑对比轨迹分叉。',
    '在右侧“实时曲线”观察末端速率与机械能变化，验证 RK4 数值积分稳定性。',
  ],
  inquiryQuestions: [
    '为什么双摆系统在微小初始角度差异下，几秒后的轨迹就完全不同？',
    '单摆振幅从 10° 增至 90° 时，实际摆动周期比 2π√(L/g) 变大还是变小？',
  ],
  parameters: [
    { key: 'mode', label: '模式 (0单摆/1双摆)', symbol: '模式', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, decimals: 0 },
    { key: 'l1', label: '上摆臂长', symbol: 'L₁', unit: 'm', min: 1.0, max: 3.5, step: 0.1, defaultValue: 2.0, decimals: 1 },
    { key: 'l2', label: '下摆臂长', symbol: 'L₂', unit: 'm', min: 1.0, max: 3.5, step: 0.1, defaultValue: 1.8, decimals: 1 },
    { key: 'm1', label: '上摆球质量', symbol: 'm₁', unit: 'kg', min: 0.5, max: 4.0, step: 0.1, defaultValue: 1.5, decimals: 1 },
    { key: 'm2', label: '下摆球质量', symbol: 'm₂', unit: 'kg', min: 0.5, max: 4.0, step: 0.1, defaultValue: 1.5, decimals: 1 },
    { key: 'theta1Deg', label: '初始释放角', symbol: 'θ₁', unit: '°', min: -150, max: 150, step: 1, defaultValue: 115, decimals: 0 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 20, step: 0.2, defaultValue: 9.8, decimals: 1 },
  ],
  presets: [
    { id: 'chaos', name: '双摆混沌大角', description: '大初始倾角引发不可预测的翻滚轨迹', values: { mode: 1, l1: 2.0, l2: 1.8, m1: 1.5, m2: 1.5, theta1Deg: 120, g: 9.8 } },
    { id: 'single-iso', name: '单摆小角等时性', description: '近似简谐运动，周期 T ≈ 2π√(L₁/g)', values: { mode: 0, l1: 2.5, l2: 1.8, m1: 1.5, m2: 1.5, theta1Deg: 18, g: 9.8 } },
    { id: 'moon-double', name: '月球慢速双摆', description: '低重力环境下缓慢清晰的能量传递', values: { mode: 1, l1: 2.0, l2: 2.0, m1: 2.0, m2: 1.2, theta1Deg: 95, g: 1.6 } },
  ],
  metrics: [
    { key: 'theta1Deg', label: '上摆倾角', symbol: 'θ₁', unit: '°', color: '#2563EB', decimals: 1, chartable: true },
    { key: 'theta2Deg', label: '下摆倾角', symbol: 'θ₂', unit: '°', color: '#059669', decimals: 1, chartable: true },
    { key: 'speed', label: '末端速率', symbol: 'v', unit: 'm/s', color: '#D97706', decimals: 2, chartable: true },
    { key: 'energy', label: '总机械能', symbol: 'E', unit: 'J', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0, 4.4, 13.8], target: [0, 3.2, 0] },
  sampleInterval: 0.05,
  autoResetParams: ['mode', 'l1', 'l2', 'theta1Deg'],
};

function computeTipKinematics(ext: PendulumExtras, params: ParamValues) {
  const mode = Math.round(params.mode ?? 1);
  const l1 = params.l1 ?? 2.0;
  const l2 = params.l2 ?? 1.8;
  const m1 = params.m1 ?? 1.5;
  const m2 = params.m2 ?? 1.5;
  const g = params.g ?? 9.8;

  const x1 = l1 * Math.sin(ext.theta1);
  const y1 = -l1 * Math.cos(ext.theta1);
  const vx1 = l1 * Math.cos(ext.theta1) * ext.omega1;
  const vy1 = l1 * Math.sin(ext.theta1) * ext.omega1;

  if (mode === 0) {
    const energy = 0.5 * m1 * (vx1 * vx1 + vy1 * vy1) + m1 * g * (y1 + l1);
    return { x: x1, y: y1, vx: vx1, vy: vy1, energy };
  }

  const x2 = x1 + l2 * Math.sin(ext.theta2);
  const y2 = y1 - l2 * Math.cos(ext.theta2);
  const vx2 = vx1 + l2 * Math.cos(ext.theta2) * ext.omega2;
  const vy2 = vy1 + l2 * Math.sin(ext.theta2) * ext.omega2;
  const k = 0.5 * m1 * (vx1 * vx1 + vy1 * vy1) + 0.5 * m2 * (vx2 * vx2 + vy2 * vy2);
  const v = m1 * g * (y1 + l1 + l2) + m2 * g * (y2 + l1 + l2);
  return { x: x2, y: y2, vx: vx2, vy: vy2, energy: k + v };
}

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const mode = Math.round(params.mode ?? 1);
  const t1 = ((params.theta1Deg ?? 115) * Math.PI) / 180;
  const t2 = mode === 1 ? t1 * 0.65 : 0;
  const ext: PendulumExtras = { theta1: t1, omega1: 0, theta2: t2, omega2: 0 };
  const tip = computeTipKinematics(ext, params);
  base.extras = ext;
  base.pos = { x: tip.x, y: tip.y, z: 0 };
  base.vel = { x: tip.vx, y: tip.vy, z: 0 };
  base.trail = [{ x: tip.x, y: tip.y, z: 0 }];
  base.statusText = mode === 1 ? '双摆混沌耦合中' : '单摆简谐摆动';
  return base;
}

function doubleDeriv(
  t1: number,
  w1: number,
  t2: number,
  w2: number,
  l1: number,
  l2: number,
  m1: number,
  m2: number,
  g: number,
) {
  const delta = t1 - t2;
  const sinD = Math.sin(delta);
  const cosD = Math.cos(delta);
  const denomBase = 2 * m1 + m2 - m2 * Math.cos(2 * delta);
  const safeDenom1 = Math.max(0.05, l1 * denomBase);
  const safeDenom2 = Math.max(0.05, l2 * denomBase);

  const a1 =
    (-g * (2 * m1 + m2) * Math.sin(t1) -
      m2 * g * Math.sin(t1 - 2 * t2) -
      2 * sinD * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cosD)) /
    safeDenom1;

  const a2 =
    (2 *
      sinD *
      (w1 * w1 * l1 * (m1 + m2) +
        g * (m1 + m2) * Math.cos(t1) +
        w2 * w2 * l2 * m2 * cosD)) /
    safeDenom2;

  return { dt1: w1, dw1: a1, dt2: w2, dw2: a2 };
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const mode = Math.round(params.mode ?? 1);
  const l1 = Math.max(0.5, params.l1 ?? 2.0);
  const l2 = Math.max(0.5, params.l2 ?? 1.8);
  const m1 = Math.max(0.2, params.m1 ?? 1.5);
  const m2 = Math.max(0.2, params.m2 ?? 1.5);
  const g = params.g ?? 9.8;

  const prevExt = (prev.extras ?? { theta1: 1.5, omega1: 0, theta2: 0.8, omega2: 0 }) as PendulumExtras;
  let { theta1: t1, omega1: w1, theta2: t2, omega2: w2 } = prevExt;

  const subSteps = 4;
  const h = dt / subSteps;

  if (mode === 0) {
    for (let i = 0; i < subSteps; i++) {
      const k1t = w1;
      const k1w = -(g / l1) * Math.sin(t1);
      const k2t = w1 + 0.5 * h * k1w;
      const k2w = -(g / l1) * Math.sin(t1 + 0.5 * h * k1t);
      const k3t = w1 + 0.5 * h * k2w;
      const k3w = -(g / l1) * Math.sin(t1 + 0.5 * h * k2t);
      const k4t = w1 + h * k3w;
      const k4w = -(g / l1) * Math.sin(t1 + h * k3t);
      t1 += (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
      w1 += (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
    }
    t2 = 0;
    w2 = 0;
  } else {
    for (let i = 0; i < subSteps; i++) {
      const k1 = doubleDeriv(t1, w1, t2, w2, l1, l2, m1, m2, g);
      const k2 = doubleDeriv(
        t1 + 0.5 * h * k1.dt1,
        w1 + 0.5 * h * k1.dw1,
        t2 + 0.5 * h * k1.dt2,
        w2 + 0.5 * h * k1.dw2,
        l1,
        l2,
        m1,
        m2,
        g,
      );
      const k3 = doubleDeriv(
        t1 + 0.5 * h * k2.dt1,
        w1 + 0.5 * h * k2.dw1,
        t2 + 0.5 * h * k2.dt2,
        w2 + 0.5 * h * k2.dw2,
        l1,
        l2,
        m1,
        m2,
        g,
      );
      const k4 = doubleDeriv(
        t1 + h * k3.dt1,
        w1 + h * k3.dw1,
        t2 + h * k3.dt2,
        w2 + h * k3.dw2,
        l1,
        l2,
        m1,
        m2,
        g,
      );
      t1 += (h / 6) * (k1.dt1 + 2 * k2.dt1 + 2 * k3.dt1 + k4.dt1);
      w1 += (h / 6) * (k1.dw1 + 2 * k2.dw1 + 2 * k3.dw1 + k4.dw1);
      t2 += (h / 6) * (k1.dt2 + 2 * k2.dt2 + 2 * k3.dt2 + k4.dt2);
      w2 += (h / 6) * (k1.dw2 + 2 * k2.dw2 + 2 * k3.dw2 + k4.dw2);
    }
  }

  const nextExt: PendulumExtras = { theta1: t1, omega1: w1, theta2: t2, omega2: w2 };
  const tip = computeTipKinematics(nextExt, params);
  const nextTrail =
    prev.trail.length < MAX_TRAIL
      ? [...prev.trail, { x: tip.x, y: tip.y, z: 0 }]
      : [...prev.trail.slice(1), { x: tip.x, y: tip.y, z: 0 }];

  return {
    ...prev,
    t: prev.t + dt,
    pos: { x: tip.x, y: tip.y, z: 0 },
    vel: { x: tip.vx, y: tip.vy, z: 0 },
    trail: nextTrail,
    extras: nextExt,
    statusText: mode === 1 ? '双摆混沌耦合中' : '单摆周期摆动',
    statusLevel: 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const ext = (state.extras ?? { theta1: 0, omega1: 0, theta2: 0, omega2: 0 }) as PendulumExtras;
  const tip = computeTipKinematics(ext, params);
  return {
    theta1Deg: (ext.theta1 * 180) / Math.PI,
    theta2Deg: (ext.theta2 * 180) / Math.PI,
    speed: Math.hypot(tip.vx, tip.vy),
    energy: tip.energy,
  };
}

export const pendulumPlugin: ExperimentPlugin = {
  id: 'pendulum',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: (mats) => buildPendulumApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="65" y1="14" x2="155" y2="14" stroke="#334155" strokeWidth="4" />
      <line x1="110" y1="14" x2="142" y2="46" stroke="#64748B" strokeWidth="2.5" />
      <line x1="142" y1="46" x2="122" y2="76" stroke="#475569" strokeWidth="2.5" />
      <path d="M122,76 Q168,62 158,34 T98,52" fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="142" cy="46" r="7" fill="#D4A44A" />
      <circle cx="122" cy="76" r="6.5" fill="#1D4ED8" />
    </svg>
  ),
};
