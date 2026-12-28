import { createBaseSimState, MAX_TRAIL } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildProjectileApparatus } from '../../scene/apparatusMechanics';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'projectile',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高一 · 必修二',
  branch: '力学',
  title: '斜抛运动与空气阻力',
  subtitle: '三维弹道轨迹与能量守恒动态追踪',
  formula: 'x(t) = v₀ cosθ · t,   y(t) = h₀ + v₀ sinθ · t − ½gt²',
  summary:
    '通过精密气动发射炮调节初速度、仰角、重力加速度与空气阻力系数，在3D靶场中实时观测速度矢量分解、抛物线轨迹及动能势能转化。',
  learningObjectives: [
    '理解运动的合成与分解：水平匀速直线运动与竖直匀变速运动的独立性',
    '定量验证空气阻力对最大射高、飞行时间与水平射程的非线性衰减',
    '对比地球、月球与火星重力环境下的抛体轨迹差异',
  ],
  procedureSteps: [
    '保持空气阻力系数 c = 0，设置初速度 v₀ = 18 m/s，分别以 30°、45°、60° 发射并记录水平射程。',
    '点击“重置并记录”，将空气阻力系数调至 0.04，观察弹道前倾与落地速度变化。',
    '在右侧“实时曲线”面板对比动能 Ek 与势能 Ep 的此消彼长关系，并导出 CSV 数据进行拟合。',
  ],
  inquiryQuestions: [
    '无空气阻力且 h₀ = 0 时，为什么 45° 发射能获得最大水平射程？',
    '引入空气阻力后，最大射程对应的最佳发射角是大于 45° 还是小于 45°？',
  ],
  parameters: [
    { key: 'v0', label: '发射初速度', symbol: 'v₀', unit: 'm/s', min: 5, max: 30, step: 0.5, defaultValue: 18, decimals: 1 },
    { key: 'angle', label: '发射仰角', symbol: 'θ', unit: '°', min: 10, max: 85, step: 1, defaultValue: 48, decimals: 0 },
    { key: 'h0', label: '初始高度', symbol: 'h₀', unit: 'm', min: 0, max: 12, step: 0.5, defaultValue: 1.5, decimals: 1 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 20, step: 0.2, defaultValue: 9.8, decimals: 1 },
    { key: 'drag', label: '空气阻力系数', symbol: 'c', unit: 'kg/m', min: 0, max: 0.08, step: 0.005, defaultValue: 0, decimals: 3 },
  ],
  presets: [
    { id: 'ideal-45', name: '理想45°最大射程', description: '真空地球环境，经典对称抛物线', values: { v0: 18, angle: 45, h0: 0, g: 9.8, drag: 0 } },
    { id: 'air-drag', name: '真实空气阻力弹道', description: '二次方风阻导致不对称下降轨迹', values: { v0: 22, angle: 45, h0: 1.5, g: 9.8, drag: 0.035 } },
    { id: 'moon-launch', name: '月球低重力发射', description: 'g = 1.6 m/s²，超大射程与滞空时间', values: { v0: 12, angle: 50, h0: 1, g: 1.6, drag: 0 } },
  ],
  metrics: [
    { key: 'x', label: '水平位移', symbol: 'x', unit: 'm', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'y', label: '瞬时高度', symbol: 'y', unit: 'm', color: '#059669', decimals: 2, chartable: true },
    { key: 'speed', label: '合速度', symbol: 'v', unit: 'm/s', color: '#D97706', decimals: 2, chartable: true },
    { key: 'ek', label: '动能 (1kg)', symbol: 'Ek', unit: 'J', color: '#DC2626', decimals: 1, chartable: false },
    { key: 'ep', label: '重力势能', symbol: 'Ep', unit: 'J', color: '#7C3AED', decimals: 1, chartable: false },
  ],
  defaultCamera: { position: [14, 9.5, 22], target: [8, 3.5, 0] },
  sampleInterval: 0.06,
  autoResetParams: 'all',
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const v0 = params.v0 ?? 18;
  const rad = ((params.angle ?? 48) * Math.PI) / 180;
  const h0 = params.h0 ?? 1.5;
  const vx = v0 * Math.cos(rad);
  const vy = v0 * Math.sin(rad);
  base.pos = { x: 0, y: h0, z: 0 };
  base.vel = { x: vx, y: vy, z: 0 };
  base.acc = { x: 0, y: -(params.g ?? 9.8), z: 0 };
  base.maxHeight = h0;
  base.trail = [{ x: 0, y: h0, z: 0 }];
  base.statusText = '飞行中';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  if (prev.landed) {
    return prev;
  }
  const g = params.g ?? 9.8;
  const c = params.drag ?? 0;
  const mass = 1.0;

  const deriv = (vx: number, vy: number) => {
    const speed = Math.hypot(vx, vy);
    const ax = -(c / mass) * speed * vx;
    const ay = -g - (c / mass) * speed * vy;
    return { ax, ay };
  };

  // RK4 step
  const { x, y } = prev.pos;
  const { x: vx, y: vy } = prev.vel;

  const k1a = deriv(vx, vy);
  const k2vx = vx + 0.5 * dt * k1a.ax;
  const k2vy = vy + 0.5 * dt * k1a.ay;
  const k2a = deriv(k2vx, k2vy);

  const k3vx = vx + 0.5 * dt * k2a.ax;
  const k3vy = vy + 0.5 * dt * k2a.ay;
  const k3a = deriv(k3vx, k3vy);

  const k4vx = vx + dt * k3a.ax;
  const k4vy = vy + dt * k3a.ay;
  const k4a = deriv(k4vx, k4vy);

  let nx = x + (dt / 6) * (vx + 2 * k2vx + 2 * k3vx + k4vx);
  let ny = y + (dt / 6) * (vy + 2 * k2vy + 2 * k3vy + k4vy);
  let nvx = vx + (dt / 6) * (k1a.ax + 2 * k2a.ax + 2 * k3a.ax + k4a.ax);
  let nvy = vy + (dt / 6) * (k1a.ay + 2 * k2a.ay + 2 * k3a.ay + k4a.ay);
  let nt = prev.t + dt;
  let landed = false;

  if (ny <= 0 && prev.pos.y >= 0 && nt > 0.02) {
    const frac = prev.pos.y / Math.max(1e-6, prev.pos.y - ny);
    nx = x + (nx - x) * frac;
    ny = 0;
    nt = prev.t + dt * frac;
    landed = true;
  }

  const nextTrail =
    prev.trail.length < MAX_TRAIL
      ? [...prev.trail, { x: nx, y: ny, z: 0 }]
      : [...prev.trail.slice(1), { x: nx, y: ny, z: 0 }];

  const nextA = deriv(nvx, nvy);
  return {
    ...prev,
    t: nt,
    pos: { x: nx, y: ny, z: 0 },
    vel: { x: nvx, y: nvy, z: 0 },
    acc: { x: nextA.ax, y: nextA.ay, z: 0 },
    maxHeight: Math.max(prev.maxHeight, ny),
    trail: nextTrail,
    landed,
    statusText: landed ? `已落地 (射程 ${nx.toFixed(2)} m)` : '抛体飞行中',
    statusLevel: landed ? 'nominal' : 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const speed = Math.hypot(state.vel.x, state.vel.y);
  const g = params.g ?? 9.8;
  return {
    x: state.pos.x,
    y: state.pos.y,
    speed,
    ek: 0.5 * speed * speed,
    ep: g * state.pos.y,
  };
}

export const projectilePlugin: ExperimentPlugin = {
  id: 'projectile',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildProjectileApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24 text-slate-700" aria-hidden="true">
      <line x1="16" y1="80" x2="204" y2="80" stroke="#CBD5E1" strokeWidth="1.5" />
      <path d="M24,78 Q106,4 192,78" fill="none" stroke="#1D4ED8" strokeWidth="2" strokeDasharray="4 3" />
      <circle cx="118" cy="42" r="5.5" fill="#DC2626" />
      <line x1="118" y1="42" x2="146" y2="34" stroke="#0284C7" strokeWidth="1.8" />
      <rect x="18" y="70" width="14" height="10" rx="1" fill="#475569" />
      <line x1="25" y1="73" x2="42" y2="58" stroke="#B45309" strokeWidth="4" strokeLinecap="round" />
    </svg>
  ),
};
