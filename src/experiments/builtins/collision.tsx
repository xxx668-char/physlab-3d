import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildCollisionApparatus } from '../../scene/apparatusExtended';
import type { ExperimentPlugin } from '../types';

interface CollisionExtras extends Record<string, unknown> {
  x1: number;
  z1: number;
  vx1: number;
  vz1: number;
  x2: number;
  z2: number;
  vx2: number;
  vz2: number;
  collided: boolean;
  trail1: Array<{ x: number; z: number }>;
  trail2: Array<{ x: number; z: number }>;
}

const definition: ExperimentDefinition = {
  id: 'collision',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 动量守恒',
  branch: '力学',
  title: '碰撞与动量守恒',
  subtitle: '气垫台一维/二维弹性与非弹性碰撞沙盒',
  formula: 'm₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′,   e = |v₂′ − v₁′| / |v₁ − v₂|',
  summary:
    '在低摩擦 3D 气垫导轨实验台上调节双球质量、初速度、恢复系数 e 与瞄准偏置距，直观验证所有碰撞下总动量矢量严格守恒以及弹性碰撞下的总动能守恒。',
  learningObjectives: [
    '区分完全弹性碰撞 (e=1)、非弹性碰撞 (0<e<1) 与完全非弹性碰撞 (e=0)',
    '验证无论恢复系数为何值，孤立系统的总动量矢量始终守恒',
    '理解等质量对心弹性碰撞的速度交换现象及二维斜碰散射规律',
  ],
  procedureSteps: [
    '运行“完全弹性对心碰撞”预设，观察碰撞前后总动量 |p总| 与总动能 Ek 曲线是否均保持水平。',
    '切换“完全非弹性粘合 (e=0)”预设，观察两球碰后共速移动且总动能明显下降。',
    '选择“二维斜碰散射”预设并调整瞄准偏置距，观察两球散射轨迹与质心匀速直线运动。',
  ],
  inquiryQuestions: [
    '完全非弹性碰撞中“损失”的动能转化为了什么形式的能量？',
    '等质量两球发生二维完全弹性斜碰（一球静止）时，碰后两球速度夹角是多少度？',
  ],
  parameters: [
    { key: 'm1', label: 'A球质量', symbol: 'm₁', unit: 'kg', min: 0.5, max: 6.0, step: 0.1, defaultValue: 2.0, decimals: 1 },
    { key: 'v1', label: 'A球初速', symbol: 'v₁', unit: 'm/s', min: -10, max: 10, step: 0.5, defaultValue: 6.0, decimals: 1 },
    { key: 'm2', label: 'B球质量', symbol: 'm₂', unit: 'kg', min: 0.5, max: 6.0, step: 0.1, defaultValue: 3.0, decimals: 1 },
    { key: 'v2', label: 'B球初速', symbol: 'v₂', unit: 'm/s', min: -10, max: 10, step: 0.5, defaultValue: -2.0, decimals: 1 },
    { key: 'restitution', label: '恢复系数', symbol: 'e', unit: '', min: 0, max: 1, step: 0.05, defaultValue: 1.0, decimals: 2 },
    { key: 'impactOffset', label: '偏心距', symbol: 'b', unit: 'm', min: 0, max: 0.75, step: 0.05, defaultValue: 0, decimals: 2 },
  ],
  presets: [
    { id: 'elastic-1d', name: '完全弹性对心碰撞 (e=1)', description: '动量与总动能严格守恒', values: { m1: 2.0, v1: 6.0, m2: 3.0, v2: -2.0, restitution: 1.0, impactOffset: 0 } },
    { id: 'inelastic', name: '完全非弹性粘合 (e=0)', description: '碰撞后两球以共同速度并排前进', values: { m1: 2.0, v1: 6.0, m2: 3.0, v2: 0, restitution: 0, impactOffset: 0 } },
    { id: 'swap', name: '等质量速度交换', description: 'm₁=m₂ 且 e=1，完全交换速度', values: { m1: 2.5, v1: 7.0, m2: 2.5, v2: 0, restitution: 1.0, impactOffset: 0 } },
    { id: 'oblique-2d', name: '二维斜碰散射', description: '引入偏心距 b=0.45m 观察双球斜向弹开', values: { m1: 2.0, v1: 6.5, m2: 2.0, v2: 0, restitution: 1.0, impactOffset: 0.45 } },
  ],
  metrics: [
    { key: 'pTotal', label: '总动量大小', symbol: '|p总|', unit: 'kg·m/s', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'ekTotal', label: '总动能', symbol: 'Ek', unit: 'J', color: '#059669', decimals: 2, chartable: true },
    { key: 'v1Speed', label: 'A球速率', symbol: 'v₁', unit: 'm/s', color: '#D97706', decimals: 2, chartable: true },
    { key: 'v2Speed', label: 'B球速率', symbol: 'v₂', unit: 'm/s', color: '#DC2626', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0, 8.8, 11.2], target: [0, 0.4, 0] },
  sampleInterval: 0.05,
  autoResetParams: 'all',
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const offset = params.impactOffset ?? 0;
  const ext: CollisionExtras = {
    x1: -4.2,
    z1: 0,
    vx1: params.v1 ?? 6.0,
    vz1: 0,
    x2: 4.2,
    z2: offset,
    vx2: params.v2 ?? -2.0,
    vz2: 0,
    collided: false,
    trail1: [{ x: -4.2, z: 0 }],
    trail2: [{ x: 4.2, z: offset }],
  };
  base.extras = ext;
  base.statusText = '相向运动等待碰撞';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const m1 = Math.max(0.2, params.m1 ?? 2.0);
  const m2 = Math.max(0.2, params.m2 ?? 3.0);
  const e = Math.max(0, Math.min(1, params.restitution ?? 1.0));
  const r1 = 0.35 * Math.cbrt(m1);
  const r2 = 0.35 * Math.cbrt(m2);
  const minDist = r1 + r2;

  const prevExt = (prev.extras ?? createInitialState(params).extras) as CollisionExtras;
  let { x1, z1, vx1, vz1, x2, z2, vx2, vz2, collided } = prevExt;

  const subSteps = 8;
  const h = dt / subSteps;

  for (let i = 0; i < subSteps; i++) {
    x1 += vx1 * h;
    z1 += vz1 * h;
    x2 += vx2 * h;
    z2 += vz2 * h;

    const dx = x1 - x2;
    const dz = z1 - z2;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-6 && dist <= minDist) {
      const nx = dx / dist;
      const nz = dz / dist;
      const rvx = vx1 - vx2;
      const rvz = vz1 - vz2;
      const vn = rvx * nx + rvz * nz;

      if (vn < 0) {
        const j = (-(1 + e) * vn) / (1 / m1 + 1 / m2);
        vx1 += (j / m1) * nx;
        vz1 += (j / m1) * nz;
        vx2 -= (j / m2) * nx;
        vz2 -= (j / m2) * nz;
        collided = true;
      }

      // Positional separation to prevent overlap
      const overlap = minDist - dist;
      const totalM = m1 + m2;
      x1 += (overlap * m2 * nx) / totalM;
      z1 += (overlap * m2 * nz) / totalM;
      x2 -= (overlap * m1 * nx) / totalM;
      z2 -= (overlap * m1 * nz) / totalM;
    }

    // Gentle wall clamp inside air table visual range without changing momentum prematurely
    x1 = Math.max(-5.5, Math.min(5.5, x1));
    x2 = Math.max(-5.5, Math.min(5.5, x2));
    z1 = Math.max(-2.5, Math.min(2.5, z1));
    z2 = Math.max(-2.5, Math.min(2.5, z2));
  }

  const nextTrail1 =
    prevExt.trail1.length < 220
      ? [...prevExt.trail1, { x: x1, z: z1 }]
      : [...prevExt.trail1.slice(1), { x: x1, z: z1 }];
  const nextTrail2 =
    prevExt.trail2.length < 220
      ? [...prevExt.trail2, { x: x2, z: z2 }]
      : [...prevExt.trail2.slice(1), { x: x2, z: z2 }];

  return {
    ...prev,
    t: prev.t + dt,
    extras: {
      x1,
      z1,
      vx1,
      vz1,
      x2,
      z2,
      vx2,
      vz2,
      collided,
      trail1: nextTrail1,
      trail2: nextTrail2,
    } satisfies CollisionExtras,
    statusText: collided
      ? e >= 0.99
        ? '弹性碰撞完成 (p与Ek守恒)'
        : '非弹性碰撞完成 (p守恒)'
      : '等待两球接触',
    statusLevel: 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const m1 = Math.max(0.2, params.m1 ?? 2.0);
  const m2 = Math.max(0.2, params.m2 ?? 3.0);
  const ext = (state.extras ?? createInitialState(params).extras) as CollisionExtras;
  const px = m1 * ext.vx1 + m2 * ext.vx2;
  const pz = m1 * ext.vz1 + m2 * ext.vz2;
  const v1Sq = ext.vx1 * ext.vx1 + ext.vz1 * ext.vz1;
  const v2Sq = ext.vx2 * ext.vx2 + ext.vz2 * ext.vz2;
  return {
    pTotal: Math.hypot(px, pz),
    ekTotal: 0.5 * m1 * v1Sq + 0.5 * m2 * v2Sq,
    v1Speed: Math.sqrt(v1Sq),
    v2Speed: Math.sqrt(v2Sq),
  };
}

export const collisionPlugin: ExperimentPlugin = {
  id: 'collision',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildCollisionApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <rect x="20" y="20" width="180" height="56" rx="4" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
      <circle cx="72" cy="48" r="14" fill="#2563EB" />
      <circle cx="144" cy="48" r="17" fill="#DC2626" />
      <line x1="88" y1="48" x2="112" y2="48" stroke="#2563EB" strokeWidth="2.5" />
      <line x1="125" y1="48" x2="104" y2="48" stroke="#DC2626" strokeWidth="2.5" />
    </svg>
  ),
};
