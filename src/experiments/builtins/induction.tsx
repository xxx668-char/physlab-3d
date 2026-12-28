import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildInductionApparatus } from '../../scene/apparatusExtended';
import type { ExperimentPlugin } from '../types';

interface InductionExtras extends Record<string, unknown> {
  x: number;
  v: number;
  flux: number;
  emf: number;
  current: number;
  lastManualX: number;
}

const COIL_AREA = 0.02; // m^2 effective cross section
const COIL_SCALE = 1.35; // m axial falloff scale

const definition: ExperimentDefinition = {
  id: 'induction',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 选择性必修二',
  branch: '电磁学',
  title: '法拉第电磁感应',
  subtitle: '螺线管磁通量变化、感应电动势与双向灵敏电流计',
  formula: 'ε = −N · dΦ/dt,   Φ(x) = B₀A / [1 + (x/a)²]^(3/2)',
  summary:
    '模拟条形磁铁穿插铜质螺线管产生感应电流的全过程，支持自动往复交流感应与直接拖动 3D 磁铁手摇切割两种模式，同步驱动中心零点电流计左右偏转与指示灯亮度变化。',
  learningObjectives: [
    '定性与定量理解法拉第电磁感应定律 ε = −N dΦ/dt',
    '应用楞次定律判断磁铁靠近与远离线圈时感应电流的方向反转',
    '验证磁铁静止在线圈内 (dΦ/dt = 0) 时不产生感应电动势',
  ],
  procedureSteps: [
    '在自动往复模式下运行，观察磁铁经过线圈两端斜率最大处时灵敏电流计指针达到正负峰值。',
    '将匝数 N 从 200 增加到 400，对比感应电动势 ε 峰值是否严格翻倍。',
    '切换“手动拖拽磁铁模式 (f=0)”，直接在 3D 视口中左右拖动条形磁铁体验快推强流、静止归零。',
  ],
  inquiryQuestions: [
    '为什么条形磁铁停在螺线管正中心（磁通量最大）时，电流计读数反而是零？',
    '磁铁 N 极从左侧插入与从右侧穿出时，感应电流的方向有何关系？',
  ],
  parameters: [
    { key: 'turns', label: '线圈匝数', symbol: 'N', unit: '匝', min: 50, max: 500, step: 10, defaultValue: 200, decimals: 0 },
    { key: 'magnetStrength', label: '磁铁强度', symbol: 'B₀', unit: 'T', min: 0.5, max: 3.0, step: 0.1, defaultValue: 1.5, decimals: 1 },
    { key: 'freq', label: '往复频率 (0=手动)', symbol: 'f', unit: 'Hz', min: 0, max: 2.0, step: 0.1, defaultValue: 0.6, decimals: 1 },
    { key: 'resistance', label: '回路总阻', symbol: 'R', unit: 'Ω', min: 1, max: 20, step: 0.5, defaultValue: 4.0, decimals: 1 },
    { key: 'magnetPos', label: '手动磁铁位置', symbol: 'x', unit: 'm', min: -4.2, max: 4.2, step: 0.1, defaultValue: -3.0, decimals: 1 },
  ],
  presets: [
    { id: 'ac-auto', name: '往复穿插交流感应', description: 'f=0.6Hz 正弦往复切割磁感线', values: { turns: 200, magnetStrength: 1.5, freq: 0.6, resistance: 4.0, magnetPos: 0 } },
    { id: 'high-speed', name: '高速切割峰值电动势', description: '高匝数强磁场高速穿越，灯泡爆亮', values: { turns: 420, magnetStrength: 2.6, freq: 1.5, resistance: 3.0, magnetPos: 0 } },
    { id: 'manual', name: '手动拖拽磁铁模式 (f=0)', description: '直接在 3D 中拖动磁铁穿插线圈', values: { turns: 280, magnetStrength: 2.0, freq: 0, resistance: 4.0, magnetPos: -3.0 } },
  ],
  metrics: [
    { key: 'flux', label: '磁通量', symbol: 'Φ', unit: 'mWb', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'emf', label: '感应电动势', symbol: 'ε', unit: 'V', color: '#059669', decimals: 2, chartable: true },
    { key: 'current', label: '感应电流', symbol: 'I', unit: 'A', color: '#D97706', decimals: 2, chartable: true },
    { key: 'power', label: '瞬时功率', symbol: 'P', unit: 'W', color: '#DC2626', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0.6, 5.2, 11.4], target: [0, 1.4, 0] },
  sampleInterval: 0.05,
  instantUpdateOnParamChange: true,
};

function computeFluxAndGrad(x: number, b0: number) {
  const s = x / COIL_SCALE;
  const base = 1 + s * s;
  const flux = b0 * COIL_AREA * Math.pow(base, -1.5);
  const dPhiDx = -3 * b0 * COIL_AREA * (x / (COIL_SCALE * COIL_SCALE)) * Math.pow(base, -2.5);
  return { flux, dPhiDx };
}

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const freq = params.freq ?? 0.6;
  const x = freq > 0.01 ? 0 : (params.magnetPos ?? -3.0);
  const b0 = params.magnetStrength ?? 1.5;
  const { flux } = computeFluxAndGrad(x, b0);
  base.extras = {
    x,
    v: 0,
    flux,
    emf: 0,
    current: 0,
    lastManualX: x,
  } satisfies InductionExtras;
  base.statusText = freq > 0.01 ? '自动往复交流感应' : '手动拖拽磁铁就绪';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const N = params.turns ?? 200;
  const b0 = params.magnetStrength ?? 1.5;
  const freq = params.freq ?? 0.6;
  const R = Math.max(0.5, params.resistance ?? 4.0);
  const prevExt = (prev.extras ?? createInitialState(params).extras) as InductionExtras;

  const nextT = prev.t + dt;
  let x: number;
  let v: number;
  let lastManualX = prevExt.lastManualX;

  if (freq > 0.01) {
    const omega = 2 * Math.PI * freq;
    x = 3.4 * Math.sin(omega * nextT);
    v = 3.4 * omega * Math.cos(omega * nextT);
  } else {
    x = params.magnetPos ?? -3.0;
    const dx = x - lastManualX;
    // Clamp denominator so instant drag updates produce smooth realistic needle kicks
    v = Math.abs(dx) > 1e-5 ? dx / Math.max(dt, 0.025) : 0;
    lastManualX = x;
  }

  const { flux, dPhiDx } = computeFluxAndGrad(x, b0);
  const rawEmf = -N * dPhiDx * v;
  const emf = rawEmf === 0 ? 0 : rawEmf;
  const current = emf / R;

  let statusText = '磁通恒定 (无感应电流)';
  let statusLevel: 'nominal' | 'caution' | 'alert' = 'nominal';
  if (Math.abs(emf) > 8) {
    statusText = '强感应电动势峰值';
    statusLevel = 'alert';
  } else if (Math.abs(current) > 0.08) {
    statusText = current > 0 ? '正向感应电流导通' : '反向感应电流导通';
  }

  return {
    ...prev,
    t: nextT,
    extras: {
      x,
      v,
      flux,
      emf,
      current,
      lastManualX,
    } satisfies InductionExtras,
    statusText,
    statusLevel,
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const ext = (state.extras ?? createInitialState(params).extras) as InductionExtras;
  const R = Math.max(0.5, params.resistance ?? 4.0);
  return {
    flux: ext.flux * 1000, // mWb
    emf: ext.emf,
    current: ext.current,
    power: ext.current * ext.current * R,
  };
}

export const inductionPlugin: ExperimentPlugin = {
  id: 'induction',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildInductionApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <rect x="86" y="24" width="54" height="44" rx="4" fill="#F8FAFC" stroke="#C86D42" strokeWidth="3" strokeDasharray="6 3" />
      <rect x="26" y="38" width="26" height="16" fill="#2563EB" />
      <rect x="52" y="38" width="26" height="16" fill="#DC2626" />
      <circle cx="176" cy="46" r="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.8" />
      <line x1="176" y1="46" x2="184" y2="36" stroke="#DC2626" strokeWidth="2" />
      <text x="176" y="69" textAnchor="middle" fontSize="10" fill="#475569">G</text>
    </svg>
  ),
};
