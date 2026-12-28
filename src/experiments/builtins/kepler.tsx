import { createBaseSimState, MAX_TRAIL } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildKeplerApparatus } from '../../scene/apparatusFields';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'kepler',
  stage: 'university',
  stageLabel: '大学物理',
  gradeRange: '大学一年级 · 经典力学',
  branch: '天体物理',
  title: '开普勒天体轨道与万有引力',
  subtitle: '辛算法天体运行仪、角动量守恒与双曲逃逸',
  formula: 'r̈ = −(GM / r³) r,   L = r × v = const,   ε = ½v² − GM/r',
  summary:
    '基于保能辛积分 (Velocity-Verlet) 求解中心有心力场运动方程，在3D天文仪中观测行星的椭圆、正圆与逃逸轨道，实时监测比角动量守恒与开普勒第二定律掠面速率。',
  learningObjectives: [
    '验证中心力场中角动量 L = r × v 严格守恒与开普勒第二定律（等面积定律）',
    '依据总比机械能 ε 的正负号判定椭圆 (ε < 0)、抛物线 (ε = 0) 与双曲线逃逸 (ε > 0) 轨道',
    '通过轨道半长轴与运行周期数据检验开普勒第三定律 T² ∝ a³',
  ],
  procedureSteps: [
    '使用默认椭圆轨道参数运行，观察行星在近日点加速、远日点减速，并核对角动量 L 曲线保持水平直线。',
    '切换“第一宇宙速度正圆”预设，确认离心率 e ≈ 0 且轨道半径 r 恒定。',
    '提升初始切向速度至逃逸阈值以上 (v₀ ≥ √(2GM/r₀))，观察比总能量 ε 转为正值，行星沿双曲线飞离恒星。',
  ],
  inquiryQuestions: [
    '航天器在近地点瞬间向前点火加速，它的远地点高度会如何变化？',
    '为什么辛积分算法（如 Velocity-Verlet）比普通欧拉法更适合长时间天体轨道仿真？',
  ],
  parameters: [
    { key: 'gm', label: '引力常数乘积', symbol: 'GM', unit: 'AU³/yr²', min: 10, max: 60, step: 1, defaultValue: 32, decimals: 0 },
    { key: 'r0', label: '初始近日距', symbol: 'r₀', unit: 'AU', min: 2.0, max: 6.5, step: 0.2, defaultValue: 3.4, decimals: 1 },
    { key: 'v0', label: '初始切向速率', symbol: 'v₀', unit: 'AU/yr', min: 1.5, max: 6.0, step: 0.1, defaultValue: 3.6, decimals: 1 },
  ],
  presets: [
    { id: 'ellipse', name: '经典椭圆轨道', description: '离心率 e ≈ 0.38，清晰呈现近日加速与远日减速', values: { gm: 32, r0: 3.4, v0: 3.6 } },
    { id: 'circle', name: '标准正圆轨道', description: 'v₀ = √(GM/r₀)，离心率趋近于 0', values: { gm: 32, r0: 4.0, v0: 2.83 } },
    { id: 'comet', name: '高偏心率彗星', description: '近似哈雷彗星的狭长轨道', values: { gm: 32, r0: 2.4, v0: 4.5 } },
    { id: 'escape', name: '第二宇宙速度逃逸', description: '总能量 ε > 0，沿双曲线逃逸引力束缚', values: { gm: 25, r0: 3.0, v0: 4.6 } },
  ],
  metrics: [
    { key: 'r', label: '日心距离', symbol: 'r', unit: 'AU', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'speed', label: '轨道速率', symbol: 'v', unit: 'AU/yr', color: '#059669', decimals: 2, chartable: true },
    { key: 'angMom', label: '比角动量', symbol: 'L', unit: 'AU²/yr', color: '#D97706', decimals: 2, chartable: true },
    { key: 'ecc', label: '轨道离心率', symbol: 'e', unit: '', color: '#7C3AED', decimals: 3, chartable: false },
    { key: 'specEnergy', label: '比总能量', symbol: 'ε', unit: 'E/m', color: '#DC2626', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0, 12.5, 13.5], target: [0, 0, 0] },
  sampleInterval: 0.06,
  autoResetParams: 'all',
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const r0 = params.r0 ?? 3.4;
  const v0 = params.v0 ?? 3.6;
  const gm = params.gm ?? 32;
  base.pos = { x: r0, y: 0, z: 0 };
  base.vel = { x: 0, y: 0, z: v0 };
  base.acc = { x: -gm / (r0 * r0), y: 0, z: 0 };
  base.trail = [{ x: r0, y: 0, z: 0 }];
  base.sectorPoints = [{ x: r0, y: 0, z: 0 }];
  const eps = 0.5 * v0 * v0 - gm / r0;
  base.statusText = eps >= 0 ? '双曲线逃逸轨道' : '束缚椭圆轨道';
  base.statusLevel = eps >= 0 ? 'caution' : 'nominal';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const gm = params.gm ?? 32;
  let { x, z } = prev.pos;
  let { x: vx, z: vz } = prev.vel;

  // Symplectic Velocity-Verlet with 6 substeps for accurate conservation of E & L
  const subSteps = 6;
  const h = dt / subSteps;

  const calcAcc = (px: number, pz: number) => {
    const r2 = px * px + pz * pz;
    const r = Math.max(0.7, Math.sqrt(r2));
    const factor = -gm / (r * r * r);
    return { ax: factor * px, az: factor * pz };
  };

  let a = calcAcc(x, z);
  for (let i = 0; i < subSteps; i++) {
    const vxHalf = vx + 0.5 * a.ax * h;
    const vzHalf = vz + 0.5 * a.az * h;
    x += vxHalf * h;
    z += vzHalf * h;
    a = calcAcc(x, z);
    vx = vxHalf + 0.5 * a.ax * h;
    vz = vzHalf + 0.5 * a.az * h;
  }

  const r = Math.hypot(x, z);
  const v2 = vx * vx + vz * vz;
  const specEnergy = 0.5 * v2 - gm / Math.max(0.7, r);

  const nextTrail =
    prev.trail.length < MAX_TRAIL
      ? [...prev.trail, { x, y: 0, z }]
      : [...prev.trail.slice(1), { x, y: 0, z }];

  const nextSector =
    prev.sectorPoints.length < 28
      ? [...prev.sectorPoints, { x, y: 0, z }]
      : [...prev.sectorPoints.slice(1), { x, y: 0, z }];

  return {
    ...prev,
    t: prev.t + dt,
    pos: { x, y: 0, z },
    vel: { x: vx, y: 0, z: vz },
    acc: { x: a.ax, y: 0, z: a.az },
    trail: nextTrail,
    sectorPoints: nextSector,
    statusText: specEnergy >= 0 ? '逃逸双曲线轨道 (ε ≥ 0)' : '开普勒束缚椭圆轨道',
    statusLevel: specEnergy >= 0 ? 'caution' : 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const gm = params.gm ?? 32;
  const r = Math.hypot(state.pos.x, state.pos.z);
  const speed = Math.hypot(state.vel.x, state.vel.z);
  const angMom = Math.abs(state.pos.x * state.vel.z - state.pos.z * state.vel.x);
  const specEnergy = 0.5 * speed * speed - gm / Math.max(0.7, r);
  const eccSq = Math.max(0, 1 + (2 * specEnergy * angMom * angMom) / (gm * gm));
  return {
    r,
    speed,
    angMom,
    ecc: Math.sqrt(eccSq),
    specEnergy,
  };
}

export const keplerPlugin: ExperimentPlugin = {
  id: 'kepler',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: (mats) => buildKeplerApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <ellipse cx="114" cy="48" rx="74" ry="34" fill="none" stroke="#3B82F6" strokeWidth="1.8" />
      <circle cx="78" cy="48" r="10" fill="#F59E0B" />
      <path d="M78,48 L178,34 A74,34 0 0,1 182,58 Z" fill="#38BDF8" opacity="0.28" />
      <circle cx="178" cy="34" r="5.5" fill="#1D4ED8" />
    </svg>
  ),
};
