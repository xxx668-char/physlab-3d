import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildInclineApparatus } from '../../scene/apparatusExtended';
import type { ExperimentPlugin } from '../types';

const RAMP_LENGTH = 8.0;

interface InclineExtras extends Record<string, unknown> {
  s: number;
  v: number;
  accel: number;
  friction: number;
  normal: number;
  sliding: boolean;
  reachedBottom: boolean;
}

const definition: ExperimentDefinition = {
  id: 'incline',
  stage: 'middle',
  stageLabel: '初中物理',
  gradeRange: '八年级 · 力学',
  branch: '力学',
  title: '斜面滑块与摩擦力',
  subtitle: '受力正交分解、静摩擦自锁与匀加速下滑',
  formula: 'N = mg cosθ,   f静 ≤ μₛN,   a = g(sinθ − μₖ cosθ)',
  summary:
    '在可调倾角的 3D 胡桃木斜面上演示物块受重力、支持力、摩擦力及下滑分力的动态矢量分解，精确判断 tanθ 与静摩擦因数 μₛ 的临界启动条件。',
  learningObjectives: [
    '掌握斜面坐标系下重力的正交分解：mg sinθ 与 mg cosθ',
    '区分静摩擦力的被动平衡特性与滑动摩擦力 f = μₖN',
    '验证斜面临界下滑角满足 tanθc = μₛ',
  ],
  procedureSteps: [
    '选择“静摩擦平衡锁止”预设，观察滑块保持静止且静摩擦力恰好等于重力下滑分力。',
    '缓慢增大倾角 θ 直至 tanθ > μₛ，观察滑块突破静摩擦开始匀加速下滑。',
    '切换“光滑无摩擦斜面”，导出速率-时间曲线验证加速度 a = g sinθ。',
  ],
  inquiryQuestions: [
    '为什么滑块质量 m 增加一倍，光滑斜面上的下滑加速度却保持不变？',
    '如果物体恰好能沿斜面匀速下滑，动摩擦因数 μₖ 与倾角 θ 满足什么关系？',
  ],
  parameters: [
    { key: 'angle', label: '斜面倾角', symbol: 'θ', unit: '°', min: 5, max: 60, step: 1, defaultValue: 30, decimals: 0 },
    { key: 'mass', label: '滑块质量', symbol: 'm', unit: 'kg', min: 0.5, max: 10, step: 0.5, defaultValue: 2.0, decimals: 1 },
    { key: 'muS', label: '静摩擦因数', symbol: 'μₛ', unit: '', min: 0, max: 1.0, step: 0.05, defaultValue: 0.4, decimals: 2 },
    { key: 'muK', label: '动摩擦因数', symbol: 'μₖ', unit: '', min: 0, max: 0.9, step: 0.05, defaultValue: 0.3, decimals: 2 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 20, step: 0.2, defaultValue: 9.8, decimals: 1 },
  ],
  presets: [
    { id: 'slide', name: '临界滑落加速', description: 'tan30°=0.58 > μₛ=0.40，滑块匀加速下滑', values: { angle: 30, mass: 2.0, muS: 0.4, muK: 0.3, g: 9.8 } },
    { id: 'locked', name: '静摩擦平衡锁止', description: 'tan20°=0.36 < μₛ=0.50，物块静止受力平衡', values: { angle: 20, mass: 2.0, muS: 0.5, muK: 0.35, g: 9.8 } },
    { id: 'smooth', name: '光滑无摩擦斜面', description: 'μₛ=μₖ=0，纯重力分力加速下滑', values: { angle: 30, mass: 2.0, muS: 0, muK: 0, g: 9.8 } },
  ],
  metrics: [
    { key: 'dist', label: '沿斜位移', symbol: 's', unit: 'm', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'speed', label: '下滑速率', symbol: 'v', unit: 'm/s', color: '#059669', decimals: 2, chartable: true },
    { key: 'friction', label: '摩擦力', symbol: 'f', unit: 'N', color: '#D97706', decimals: 2, chartable: true },
    { key: 'accel', label: '加速度', symbol: 'a', unit: 'm/s²', color: '#DC2626', decimals: 2, chartable: false },
    { key: 'normal', label: '支持力', symbol: 'N', unit: 'N', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0.5, 5.2, 12.6], target: [0, 1.8, 0] },
  sampleInterval: 0.05,
  autoResetParams: 'all',
};

function computeStaticOrKinetic(params: ParamValues, v: number) {
  const rad = ((params.angle ?? 30) * Math.PI) / 180;
  const m = params.mass ?? 2.0;
  const muS = params.muS ?? 0.4;
  const muK = params.muK ?? 0.3;
  const g = params.g ?? 9.8;
  const normal = m * g * Math.cos(rad);
  const fParallel = m * g * Math.sin(rad);

  if (v <= 1e-6 && Math.tan(rad) <= muS + 1e-6) {
    return { accel: 0, friction: fParallel, normal, sliding: false };
  }
  const fKin = muK * normal;
  const net = fParallel - fKin;
  const accel = net / m;
  return { accel, friction: fKin, normal, sliding: true };
}

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const res = computeStaticOrKinetic(params, 0);
  const ext: InclineExtras = {
    s: 0,
    v: 0,
    accel: res.accel,
    friction: res.friction,
    normal: res.normal,
    sliding: res.sliding,
    reachedBottom: false,
  };
  base.extras = ext;
  base.statusText = res.sliding ? '突破静摩擦准备下滑' : '静摩擦平衡锁止';
  base.statusLevel = res.sliding ? 'nominal' : 'caution';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const prevExt = (prev.extras ?? createInitialState(params).extras) as InclineExtras;
  if (prevExt.reachedBottom) {
    return { ...prev, t: prev.t + dt };
  }
  const res = computeStaticOrKinetic(params, prevExt.v);
  if (!res.sliding) {
    return {
      ...prev,
      t: prev.t + dt,
      extras: { ...prevExt, accel: 0, friction: res.friction, normal: res.normal, sliding: false },
      statusText: '静摩擦自锁静止 (tanθ ≤ μₛ)',
      statusLevel: 'caution',
    };
  }

  let nextV = Math.max(0, prevExt.v + res.accel * dt);
  let nextS = prevExt.s + 0.5 * (prevExt.v + nextV) * dt;
  let reachedBottom = false;
  if (nextS >= RAMP_LENGTH - 0.9) {
    nextS = RAMP_LENGTH - 0.9;
    nextV = 0;
    reachedBottom = true;
  }

  return {
    ...prev,
    t: prev.t + dt,
    extras: {
      s: nextS,
      v: nextV,
      accel: reachedBottom ? 0 : res.accel,
      friction: res.friction,
      normal: res.normal,
      sliding: !reachedBottom,
      reachedBottom,
    } satisfies InclineExtras,
    statusText: reachedBottom ? '已滑至斜面底端挡板' : `匀加速下滑 (a = ${res.accel.toFixed(2)} m/s²)`,
    statusLevel: 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const ext = (state.extras ?? createInitialState(params).extras) as InclineExtras;
  return {
    dist: ext.s,
    speed: ext.v,
    friction: ext.friction,
    accel: ext.accel,
    normal: ext.normal,
  };
}

export const inclinePlugin: ExperimentPlugin = {
  id: 'incline',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildInclineApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <polygon points="32,20 32,78 188,78" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
      <g transform="translate(88, 38) rotate(20)">
        <rect x="-14" y="-18" width="28" height="18" rx="2" fill="#D4A44A" stroke="#78350F" strokeWidth="1.2" />
      </g>
      <line x1="88" y1="32" x2="88" y2="66" stroke="#DC2626" strokeWidth="2" />
      <line x1="88" y1="32" x2="64" y2="23" stroke="#F59E0B" strokeWidth="2" />
    </svg>
  ),
};
