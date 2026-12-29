import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildAcGeneratorApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

interface AcGenExtras extends Record<string, unknown> {
  theta: number;
  flux: number;
  emf: number;
  peakEmf: number;
}

const definition: ExperimentDefinition = {
  id: 'ac-generator',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 选择性必修二',
  branch: '电磁学',
  title: '交流发电机与磁场可视化',
  subtitle: '旋转电枢切割磁感线、滑环电刷与正弦交流示波器',
  formula: 'Φ = BA cos(ωt),   ε = NBAω sin(ωt),   Erms = Em / √2',
  summary:
    '模拟 U 形永磁体气隙中铜质矩形电枢匀速转动产生正弦交流电的过程，配备流动磁感线着色器、实时示波屏与发光负载灯泡，并支持直接拖动 3D 摇柄手动旋转。',
  learningObjectives: [
    '推导交变电动势瞬时表达式 ε = NBAω sin(ωt) 及峰值 Em = NBAω',
    '理解磁通量 Φ 与感应电动势 ε 之间严格的 90°（π/2）相位差',
    '区分交流电峰值 Em 与有效值 Erms = Em / √2 的物理意义',
  ],
  procedureSteps: [
    '默认 4 rad/s 转动，观察线圈经过中性面（垂直磁感线）时磁通量最大而电动势为零。',
    '将转速 ω 或匝数 N 翻倍，观察示波屏振幅与峰值电动势 Em 同步成倍提升。',
    '直接在 3D 视口中拖动线圈转子进入手摇模式，观察任意转角对应的磁通量变化。',
  ],
  inquiryQuestions: [
    '为什么线圈平面平行于磁感线时磁通量为零，感应电动势却恰好达到最大值？',
    '交流发电机为何需要两个铜质滑环和电刷而不是直接接死导线？',
  ],
  parameters: [
    { key: 'turns', label: '线圈匝数', symbol: 'N', unit: '匝', min: 20, max: 400, step: 10, defaultValue: 100, decimals: 0 },
    { key: 'B', label: '磁感应强度', symbol: 'B', unit: 'T', min: 0.2, max: 2.0, step: 0.1, defaultValue: 0.8, decimals: 1 },
    { key: 'area', label: '电枢面积', symbol: 'A', unit: 'm²', min: 0.02, max: 0.2, step: 0.01, defaultValue: 0.08, decimals: 2 },
    { key: 'omega', label: '角速度 (0=手动)', symbol: 'ω', unit: 'rad/s', min: 0, max: 12, step: 0.5, defaultValue: 4.0, decimals: 1 },
    { key: 'resistance', label: '负载电阻', symbol: 'R', unit: 'Ω', min: 1, max: 30, step: 0.5, defaultValue: 8.0, decimals: 1 },
    { key: 'manualAngle', label: '手动转角', symbol: 'θ', unit: '°', min: 0, max: 360, step: 5, defaultValue: 0, decimals: 0 },
  ],
  presets: [
    { id: 'standard-ac', name: '标准工频演示', description: '稳定输出正弦交变电压，灯泡周期明暗', values: { turns: 100, B: 0.8, area: 0.08, omega: 4.0, resistance: 8.0, manualAngle: 0 } },
    { id: 'high-speed', name: '高速强磁高输出', description: '高转速高匝数输出高有效值电动势', values: { turns: 260, B: 1.5, area: 0.12, omega: 8.5, resistance: 8.0, manualAngle: 0 } },
    { id: 'manual-crank', name: '手动角度检验 (ω=0)', description: '手动拨动电枢检验中性面磁通量极值', values: { turns: 100, B: 1.0, area: 0.1, omega: 0, resistance: 8.0, manualAngle: 90 } },
  ],
  metrics: [
    { key: 'emf', label: '瞬时电动势', symbol: 'ε', unit: 'V', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'flux', label: '单匝磁通量', symbol: 'Φ', unit: 'mWb', color: '#059669', decimals: 2, chartable: true },
    { key: 'current', label: '交流电流', symbol: 'I', unit: 'A', color: '#D97706', decimals: 2, chartable: true },
    { key: 'rmsEmf', label: '有效值', symbol: 'Erms', unit: 'V', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [1.2, 5.2, 11.4], target: [0, 1.7, 0] },
  sampleInterval: 0.04,
  instantUpdateOnParamChange: true,
};

function computeGen(theta: number, params: ParamValues): AcGenExtras {
  const N = params.turns ?? 100;
  const B = params.B ?? 0.8;
  const A = params.area ?? 0.08;
  const omega = params.omega ?? 4.0;
  const peakEmf = N * B * A * omega;
  const flux = B * A * Math.cos(theta);
  const emf = peakEmf * Math.sin(theta);
  return { theta, flux, emf, peakEmf };
}

export const acGeneratorPlugin: ExperimentPlugin = {
  id: 'ac-generator',
  definition,
  createInitialState: (params) => {
    const base = createBaseSimState();
    const omega = params.omega ?? 4.0;
    const th = omega < 0.01 ? ((params.manualAngle ?? 0) * Math.PI) / 180 : 0;
    const ext = computeGen(th, params);
    base.extras = ext;
    base.statusText = omega < 0.01 ? '手动转角检验' : '正弦交流发电中';
    return base;
  },
  step: (prev, params, dt) => {
    const omega = params.omega ?? 4.0;
    const prevExt = (prev.extras ?? { theta: 0 }) as AcGenExtras;
    const theta = omega < 0.01 ? ((params.manualAngle ?? 0) * Math.PI) / 180 : prevExt.theta + omega * dt;
    const ext = computeGen(theta, params);
    return {
      ...prev,
      t: prev.t + dt,
      extras: ext,
      statusText: omega < 0.01 ? `手动转角 (${((theta * 180) / Math.PI).toFixed(0)}°)` : `交变输出 (Em=${ext.peakEmf.toFixed(1)}V)`,
      statusLevel: 'nominal',
    };
  },
  extractMetrics: (state, params) => {
    const ext = (state.extras ?? computeGen(0, params)) as AcGenExtras;
    const R = Math.max(0.5, params.resistance ?? 8.0);
    return {
      emf: ext.emf,
      flux: ext.flux * 1000, // mWb
      current: ext.emf / R,
      rmsEmf: ext.peakEmf / Math.SQRT2,
    };
  },
  buildApparatus: buildAcGeneratorApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <rect x="26" y="24" width="24" height="48" rx="3" fill="#DC2626" />
      <rect x="170" y="24" width="24" height="48" rx="3" fill="#2563EB" />
      <rect x="74" y="30" width="72" height="36" fill="none" stroke="#C86D42" strokeWidth="3.5" />
      <path d="M56,48 Q84,22 110,48 T164,48" fill="none" stroke="#10B981" strokeWidth="2" />
    </svg>
  ),
};
