import {
  createBaseSimState,
  getBuoyancyBlockSize,
  TANK_BOTTOM_Y,
  WATER_SURFACE_Y,
} from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildBuoyancyApparatus } from '../../scene/apparatusMechanics';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'buoyancy',
  stage: 'elementary',
  stageLabel: '小学科学',
  gradeRange: '五年级 · 沉与浮',
  branch: '力学',
  title: '阿基米德浮力与沉浮',
  subtitle: '玻璃水槽浸没动力学与密度沉浮判断',
  formula: 'F浮 = ρ液 · g · V排,   G = ρ物 · g · V物',
  summary:
    '将不同材质与体积的实验物块放入透明刻度玻璃水槽，实时观察物块在水中的沉浮振荡、排开水体积引起的水位上升以及弹簧测力计视重读数。',
  learningObjectives: [
    '探究物体沉浮与物体密度、液体密度之间的定量关系',
    '理解阿基米德原理：浮力大小等于排开液体所受的重力',
    '认识悬浮、漂浮与沉底三种状态的受力平衡特征',
  ],
  procedureSteps: [
    '选择“木块漂浮”预设，观察物块在液面上下阻尼振荡并最终稳定漂浮，记录浸入比例。',
    '将物体密度逐步增至 1000 kg/m³（悬浮）及 2700 kg/m³（铝块沉底），比较浮力与重力大小。',
    '切换液体为“水银 (13600 kg/m³)”，观察原本沉底的铁块如何在高密度液体中漂浮。',
  ],
  inquiryQuestions: [
    '为什么同样一块铁，做成实心球会沉底，而做成空心轮船却能漂浮？',
    '往清水中不断加盐提高液体密度，漂浮物块的吃水深度会怎样变化？',
  ],
  parameters: [
    { key: 'rhoObj', label: '物块密度', symbol: 'ρ物', unit: 'kg/m³', min: 200, max: 8000, step: 50, defaultValue: 650, decimals: 0 },
    { key: 'rhoFluid', label: '液体密度', symbol: 'ρ液', unit: 'kg/m³', min: 700, max: 13600, step: 50, defaultValue: 1000, decimals: 0 },
    { key: 'volume', label: '物块体积', symbol: 'V', unit: 'L', min: 0.5, max: 4.0, step: 0.1, defaultValue: 1.5, decimals: 1 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 15, step: 0.2, defaultValue: 9.8, decimals: 1 },
  ],
  presets: [
    { id: 'wood-water', name: '木块清水漂浮', description: 'ρ物 = 600 kg/m³，浸没约 60%', values: { rhoObj: 600, rhoFluid: 1000, volume: 1.5, g: 9.8 } },
    { id: 'ice-water', name: '冰块九分沉水', description: 'ρ物 = 900 kg/m³，水面仅露出 10%', values: { rhoObj: 900, rhoFluid: 1000, volume: 2.0, g: 9.8 } },
    { id: 'iron-water', name: '铁块沉底测浮力', description: 'ρ物 = 7800 kg/m³，完全浸没沉入缸底', values: { rhoObj: 7800, rhoFluid: 1000, volume: 1.2, g: 9.8 } },
    { id: 'iron-mercury', name: '铁块浮于水银', description: '液体密度大于铁块密度，铁块上浮漂浮', values: { rhoObj: 7800, rhoFluid: 13600, volume: 1.2, g: 9.8 } },
  ],
  metrics: [
    { key: 'buoyancy', label: '瞬时浮力', symbol: 'F浮', unit: 'N', color: '#0284C7', decimals: 2, chartable: true },
    { key: 'weight', label: '物块重力', symbol: 'G', unit: 'N', color: '#DC2626', decimals: 2, chartable: true },
    { key: 'submergedPct', label: '浸入体积比', symbol: 'η', unit: '%', color: '#059669', decimals: 1, chartable: true },
    { key: 'depth', label: '质心高度', symbol: 'y', unit: 'm', color: '#D97706', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [5.5, 4.4, 8.8], target: [0, 1.8, 0] },
  sampleInterval: 0.08,
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  // Water tank spans y = 0 (bottom) to y = 3.2 (water surface), block side ~ 0.8..1.3
  base.blockY = 3.1;
  base.blockVy = 0;
  const rhoObj = params.rhoObj ?? 650;
  const rhoFluid = params.rhoFluid ?? 1000;
  base.statusText =
    rhoObj < rhoFluid ? '上浮 / 漂浮' : rhoObj > rhoFluid ? '下沉至缸底' : '悬浮平衡';
  base.statusLevel = rhoObj <= rhoFluid ? 'nominal' : 'caution';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const rhoObj = params.rhoObj ?? 650;
  const rhoFluid = params.rhoFluid ?? 1000;
  const volumeL = params.volume ?? 1.5;
  const volM3 = volumeL / 1000;
  const g = params.g ?? 9.8;

  const mass = rhoObj * volM3;
  const side = getBuoyancyBlockSize(volumeL);
  const half = side / 2;

  // Sub-step for stable fluid damping
  let y = prev.blockY;
  let vy = prev.blockVy;
  const subSteps = 4;
  const h = dt / subSteps;

  for (let i = 0; i < subSteps; i++) {
    const bottom = y - half;
    const submergedHeight = Math.max(0, Math.min(side, WATER_SURFACE_Y - bottom));
    const subRatio = submergedHeight / side;
    const fBuoy = rhoFluid * g * volM3 * subRatio;
    const weight = mass * g;
    const dragCoeff = 2.8 * (0.2 + subRatio * 3.8);
    const fDrag = -dragCoeff * mass * vy;
    const ay = (fBuoy - weight + fDrag) / Math.max(0.05, mass);
    vy += ay * h;
    y += vy * h;

    const minY = TANK_BOTTOM_Y + half;
    if (y < minY) {
      y = minY;
      vy = Math.max(0, vy * -0.15);
    }
    if (y > 4.4) {
      y = 4.4;
      vy = Math.min(0, vy);
    }
  }

  const bottom = y - half;
  const subRatio = Math.max(0, Math.min(1, (WATER_SURFACE_Y - bottom) / side));
  let statusText = '漂浮平衡';
  let statusLevel: 'nominal' | 'caution' | 'alert' = 'nominal';
  if (rhoObj > rhoFluid + 5) {
    statusText = y <= TANK_BOTTOM_Y + half + 0.03 ? '已沉底 (G > F浮)' : '下沉中 (G > F浮)';
    statusLevel = 'caution';
  } else if (Math.abs(rhoObj - rhoFluid) <= 5) {
    statusText = '液体中悬浮平衡';
  } else {
    statusText = `漂浮 (浸入 ${(subRatio * 100).toFixed(0)}%)`;
  }

  return {
    ...prev,
    t: prev.t + dt,
    blockY: y,
    blockVy: vy,
    statusText,
    statusLevel,
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const rhoObj = params.rhoObj ?? 650;
  const rhoFluid = params.rhoFluid ?? 1000;
  const volL = params.volume ?? 1.5;
  const volM3 = volL / 1000;
  const g = params.g ?? 9.8;
  const side = getBuoyancyBlockSize(volL);
  const bottom = state.blockY - side / 2;
  const subRatio = Math.max(0, Math.min(1, (WATER_SURFACE_Y - bottom) / side));
  return {
    buoyancy: rhoFluid * g * volM3 * subRatio,
    weight: rhoObj * g * volM3,
    submergedPct: subRatio * 100,
    depth: state.blockY,
  };
}

export const buoyancyPlugin: ExperimentPlugin = {
  id: 'buoyancy',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildBuoyancyApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <rect x="64" y="18" width="92" height="66" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" />
      <rect x="66" y="42" width="88" height="40" fill="#BAE6FD" opacity="0.7" />
      <rect x="94" y="34" width="32" height="28" fill="#B47B47" stroke="#78350F" strokeWidth="1.2" />
      <line x1="138" y1="54" x2="138" y2="26" stroke="#0284C7" strokeWidth="2" />
      <polygon points="138,22 134,30 142,30" fill="#0284C7" />
    </svg>
  ),
};
