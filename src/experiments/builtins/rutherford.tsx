import { createBaseSimState, MAX_TRAIL } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildRutherfordApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

const COULOMB_SCALE = 0.05;
const START_X = -20;

interface CompanionAlpha {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

interface RutherfordExtras extends Record<string, unknown> {
  companions: CompanionAlpha[];
  scatteredDeg: number;
  minDist: number;
  finished: boolean;
}

const definition: ExperimentDefinition = {
  id: 'rutherford',
  stage: 'university',
  stageLabel: '大学物理',
  gradeRange: '大学二年级 · 近代物理',
  branch: '近代物理',
  title: '卢瑟福 α 粒子散射',
  subtitle: '库仑斥力双曲轨道、大角背散射与核式原子模型',
  formula: 'tan(θ/2) = K / (2 E b),   a = (K / r³) r',
  summary:
    '采用 Velocity-Verlet 保能辛积分模拟 α 粒子束轰击金箔原子核的库仑双曲散射，同时追踪主粒子及 4 束伴随瞄准距粒子，直观再现少数粒子发生大角度反冲的历史性发现。',
  learningObjectives: [
    '验证卢瑟福散射角解析关系 tan(θ/2) = K / (2Eb)',
    '理解为何绝大多数 α 粒子几乎直穿金箔而极少数发生大角度背散射',
    '掌握中心平方反比斥力场的双曲线轨道动力学与最近距离估算',
  ],
  procedureSteps: [
    '运行默认金核 (Z=79) 瞄准距 b=1.2 fm 预设，对比数值散射角与理论解析散射角。',
    '将瞄准距 b 降至 0.3 fm（近正碰），观察 α 粒子剧烈大角度反冲。',
    '点击右上角“留影”保留轨迹后，依次改变入射动能 E 叠影对比轨道偏折程度。',
  ],
  inquiryQuestions: [
    '卢瑟福大角度散射实验如何直接否定了汤姆孙的“枣糕原子模型”？',
    '当 α 粒子正对原子核 (b=0) 射入时，最近距离 d_min 与动能 E 有何关系？',
  ],
  parameters: [
    { key: 'energyMev', label: 'α 粒子动能', symbol: 'E', unit: 'MeV', min: 2.0, max: 12.0, step: 0.5, defaultValue: 5.5, decimals: 1 },
    { key: 'impactB', label: '瞄准距', symbol: 'b', unit: 'fm', min: 0.2, max: 3.5, step: 0.1, defaultValue: 1.2, decimals: 1 },
    { key: 'atomicZ', label: '靶核电荷数', symbol: 'Z', unit: '', min: 20, max: 92, step: 1, defaultValue: 79, decimals: 0 },
  ],
  presets: [
    { id: 'gold-std', name: '经典金箔散射 (Au, Z=79)', description: '中等瞄准距产生显著双曲线偏折', values: { energyMev: 5.5, impactB: 1.2, atomicZ: 79 } },
    { id: 'backscatter', name: '近正碰大角反冲 (b=0.25)', description: 'α 粒子受强库仑斥力大角度反弹', values: { energyMev: 4.0, impactB: 0.25, atomicZ: 79 } },
    { id: 'high-energy', name: '高能穿透小偏角 (11 MeV)', description: '高动能粒子几乎直线掠过原子核', values: { energyMev: 11.0, impactB: 1.8, atomicZ: 79 } },
  ],
  metrics: [
    { key: 'scatterDeg', label: '实时偏转角', symbol: 'θ', unit: '°', color: '#2563EB', decimals: 1, chartable: true },
    { key: 'analyticalDeg', label: '理论解析角', symbol: 'θ理', unit: '°', color: '#059669', decimals: 1, chartable: true },
    { key: 'dist', label: '核间距', symbol: 'r', unit: 'fm', color: '#D97706', decimals: 2, chartable: true },
    { key: 'closestDist', label: '最近核距', symbol: 'rmin', unit: 'fm', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0, 11.2, 11.8], target: [0, 1.2, 0] },
  sampleInterval: 0.05,
  autoResetParams: 'all',
};

export function analyticalRutherfordDeg(params: ParamValues): number {
  const E = Math.max(0.5, params.energyMev ?? 5.5);
  const b = Math.max(0.05, params.impactB ?? 1.2);
  const K = COULOMB_SCALE * (params.atomicZ ?? 79);
  return ((2 * Math.atan(K / (2 * E * b))) * 180) / Math.PI;
}

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const E = Math.max(0.5, params.energyMev ?? 5.5);
  const b = params.impactB ?? 1.2;
  const v0 = Math.sqrt(2 * E);
  base.pos = { x: START_X, y: 0, z: b };
  base.vel = { x: v0, y: 0, z: 0 };
  base.trail = [{ x: START_X, y: 0, z: b }];

  const offsets = [-b * 1.6, -b * 0.65, b * 0.55, b * 2.1];
  const companions: CompanionAlpha[] = offsets.map((oz) => ({
    x: START_X,
    z: Math.abs(oz) < 0.2 ? 0.25 : oz,
    vx: v0,
    vz: 0,
  }));

  base.extras = {
    companions,
    scatteredDeg: 0,
    minDist: Math.hypot(START_X, b),
    finished: false,
  } satisfies RutherfordExtras;
  base.statusText = 'α 粒子束入射中';
  return base;
}

function stepParticle(
  x: number,
  z: number,
  vx: number,
  vz: number,
  K: number,
  dt: number,
  subSteps: number,
) {
  const h = dt / subSteps;
  const calcAcc = (px: number, pz: number) => {
    const r2 = px * px + pz * pz;
    const r = Math.max(0.12, Math.sqrt(r2));
    const f = K / (r * r * r);
    return { ax: f * px, az: f * pz };
  };
  let a = calcAcc(x, z);
  let minR = Math.hypot(x, z);
  for (let i = 0; i < subSteps; i++) {
    const vxH = vx + 0.5 * a.ax * h;
    const vzH = vz + 0.5 * a.az * h;
    x += vxH * h;
    z += vzH * h;
    a = calcAcc(x, z);
    vx = vxH + 0.5 * a.ax * h;
    vz = vzH + 0.5 * a.az * h;
    const r = Math.hypot(x, z);
    if (r < minR) minR = r;
  }
  return { x, z, vx, vz, minR };
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const K = COULOMB_SCALE * (params.atomicZ ?? 79);
  const prevExt = (prev.extras ?? createInitialState(params).extras) as RutherfordExtras;
  if (prevExt.finished) {
    return { ...prev, t: prev.t + dt };
  }

  // Advance faster in physics time units so flight across x=[-20, +20] takes ~3s
  const simDt = dt * 3.5;
  const res = stepParticle(prev.pos.x, prev.pos.z, prev.vel.x, prev.vel.z, K, simDt, 12);
  const companions = prevExt.companions.map((c) => {
    const r = stepParticle(c.x, c.z, c.vx, c.vz, K, simDt, 8);
    return { x: r.x, z: r.z, vx: r.vx, vz: r.vz };
  });

  const scatteredDeg = (Math.atan2(Math.abs(res.vz), res.vx) * 180) / Math.PI;
  const dist = Math.hypot(res.x, res.z);
  const finished = dist > 22 && prev.t > 0.3;

  const nextTrail =
    prev.trail.length < MAX_TRAIL
      ? [...prev.trail, { x: res.x, y: 0, z: res.z }]
      : [...prev.trail.slice(1), { x: res.x, y: 0, z: res.z }];

  return {
    ...prev,
    t: prev.t + dt,
    pos: { x: res.x, y: 0, z: res.z },
    vel: { x: res.vx, y: 0, z: res.vz },
    trail: nextTrail,
    extras: {
      companions,
      scatteredDeg,
      minDist: Math.min(prevExt.minDist, res.minR),
      finished,
    } satisfies RutherfordExtras,
    statusText: finished
      ? `散射完成 (θ=${scatteredDeg.toFixed(1)}°)`
      : scatteredDeg > 90
        ? '发生大角度背散射！'
        : '库仑斥力偏折中',
    statusLevel: scatteredDeg > 90 ? 'alert' : 'nominal',
  };
}

export const rutherfordPlugin: ExperimentPlugin = {
  id: 'rutherford',
  definition,
  createInitialState,
  step,
  extractMetrics: (state, params) => {
    const ext = (state.extras ?? createInitialState(params).extras) as RutherfordExtras;
    return {
      scatterDeg: ext.scatteredDeg,
      analyticalDeg: analyticalRutherfordDeg(params),
      dist: Math.hypot(state.pos.x, state.pos.z),
      closestDist: ext.minDist,
    };
  },
  buildApparatus: (mats) => buildRutherfordApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <circle cx="132" cy="48" r="9" fill="#F59E0B" />
      <path d="M24,36 Q116,36 168,14" fill="none" stroke="#EF4444" strokeWidth="2" />
      <path d="M24,44 Q106,44 92,76" fill="none" stroke="#3B82F6" strokeWidth="1.8" />
      <path d="M24,64 Q124,64 190,74" fill="none" stroke="#06B6D4" strokeWidth="1.5" />
    </svg>
  ),
};
