import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildPrismApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'prism',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 选择性必修一',
  branch: '光学',
  title: '三棱镜色散与全反射',
  subtitle: '斯涅尔折射、柯西色散七色光谱与临界角全内反射',
  formula: 'n(λ) = n₀ + B/λ²,   δ = θi + θe − A,   sinθc = 1/n',
  summary:
    '在精密旋转黄铜光学台上放置等边玻璃三棱镜，观察白光色散为七色光谱，拖动激光入射角验证最小偏向角与全内反射临界角。',
  learningObjectives: [
    '应用斯涅尔折射定律追踪光线经三棱镜两次折射后的总偏向角 δ',
    '理解柯西色散公式：紫光折射率大于红光，因此偏折角更大',
    '观测内部入射角超过临界角 θc 时发生的全内反射现象',
  ],
  procedureSteps: [
    '在默认白光色散模式下拖动激光源调整入射角 θi，观察接收屏上七色光谱的移动与最窄拐点（最小偏向角）。',
    '调小入射角至 25° 以下，观察短波紫光与蓝光率先在第二折射面触发全内反射。',
    '切换单色光模式并记录不同波长 λ 下的折射率 n(λ) 与偏向角 δ。',
  ],
  inquiryQuestions: [
    '为什么白光通过三棱镜后，红光偏折最小而紫光偏折最大？',
    '什么条件下光线在三棱镜第二界面会发生全内反射而无法从右侧射出？',
  ],
  parameters: [
    { key: 'angleInc', label: '入射角', symbol: 'θi', unit: '°', min: 10, max: 80, step: 1, defaultValue: 48, decimals: 0 },
    { key: 'apexAngle', label: '棱镜顶角', symbol: 'A', unit: '°', min: 30, max: 75, step: 1, defaultValue: 60, decimals: 0 },
    { key: 'baseIndex', label: '基底折射率', symbol: 'n₀', unit: '', min: 1.35, max: 1.75, step: 0.02, defaultValue: 1.5, decimals: 2 },
    { key: 'dispersion', label: '柯西色散系数', symbol: 'B', unit: 'μm²', min: 0, max: 0.04, step: 0.002, defaultValue: 0.018, decimals: 3 },
    { key: 'wavelength', label: '测光波长', symbol: 'λ', unit: 'nm', min: 400, max: 700, step: 10, defaultValue: 550, decimals: 0 },
    { key: 'whiteLight', label: '白光色散 (0单/1白)', symbol: '光谱', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, decimals: 0 },
  ],
  presets: [
    { id: 'white-spectrum', name: '经典白光七色色散', description: '60° 冕牌玻璃棱镜展示完整可见光谱', values: { angleInc: 48, apexAngle: 60, baseIndex: 1.5, dispersion: 0.018, wavelength: 550, whiteLight: 1 } },
    { id: 'tir', name: '小入射角全内反射 (TIR)', description: '内部折射角超过临界角，光线全反射折返', values: { angleInc: 18, apexAngle: 60, baseIndex: 1.62, dispersion: 0.02, wavelength: 550, whiteLight: 1 } },
    { id: 'min-dev', name: '单色绿光最小偏向角', description: '对称光路下偏向角取得极小值', values: { angleInc: 50, apexAngle: 60, baseIndex: 1.5, dispersion: 0.018, wavelength: 535, whiteLight: 0 } },
  ],
  metrics: [
    { key: 'deviationDeg', label: '总偏向角', symbol: 'δ', unit: '°', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'minDevDeg', label: '最小偏向角', symbol: 'δm', unit: '°', color: '#059669', decimals: 2, chartable: true },
    { key: 'nIndex', label: '当前折射率', symbol: 'n', unit: '', color: '#D97706', decimals: 4, chartable: true },
    { key: 'critDeg', label: '全反射临界角', symbol: 'θc', unit: '°', color: '#DC2626', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0.6, 6.2, 10.8], target: [0.8, 1.4, 0] },
  sampleInterval: 0.1,
  instantUpdateOnParamChange: true,
};

export function solvePrismOptics(params: ParamValues) {
  const incDeg = params.angleInc ?? 48;
  const apexDeg = params.apexAngle ?? 60;
  const n0 = params.baseIndex ?? 1.5;
  const B = params.dispersion ?? 0.018;
  const wlUm = (params.wavelength ?? 550) / 1000;
  const n = n0 + B / (wlUm * wlUm);

  const radI = (incDeg * Math.PI) / 180;
  const radA = (apexDeg * Math.PI) / 180;
  const r1 = Math.asin(Math.max(-0.9999, Math.min(0.9999, Math.sin(radI) / n)));
  const r2 = radA - r1;
  const critRad = Math.asin(Math.min(1, 1 / n));
  const isTir = r2 >= critRad;
  const sinMinDev = Math.min(1, n * Math.sin(radA / 2));
  const minDevDeg = ((2 * Math.asin(sinMinDev) - radA) * 180) / Math.PI;

  let deviationDeg = 0;
  if (!isTir) {
    const thetaE = Math.asin(Math.max(-0.9999, Math.min(0.9999, n * Math.sin(r2))));
    deviationDeg = ((radI + thetaE - radA) * 180) / Math.PI;
  } else {
    deviationDeg = 180 - 2 * ((r2 * 180) / Math.PI);
  }

  return {
    n,
    isTir,
    deviationDeg,
    minDevDeg,
    critDeg: (critRad * 180) / Math.PI,
  };
}

function updatePrismState(state: SimState, params: ParamValues): SimState {
  const res = solvePrismOptics(params);
  return {
    ...state,
    extras: res,
    statusText: res.isTir ? '触发全内反射 (TIR)' : `色散折射 (δ=${res.deviationDeg.toFixed(1)}°)`,
    statusLevel: res.isTir ? 'caution' : 'nominal',
  };
}

export const prismPlugin: ExperimentPlugin = {
  id: 'prism',
  definition,
  createInitialState: (params) => updatePrismState(createBaseSimState(), params),
  step: (prev, params, dt) => updatePrismState({ ...prev, t: prev.t + dt }, params),
  extractMetrics: (_state, params) => {
    const res = solvePrismOptics(params);
    return {
      deviationDeg: res.deviationDeg,
      minDevDeg: res.minDevDeg,
      nIndex: res.n,
      critDeg: res.critDeg,
    };
  },
  buildApparatus: (mats) => buildPrismApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <polygon points="108,18 68,78 148,78" fill="#BAE6FD" fillOpacity="0.65" stroke="#0284C7" strokeWidth="2" />
      <line x1="20" y1="62" x2="88" y2="50" stroke="#475569" strokeWidth="2.4" />
      <line x1="128" y1="50" x2="196" y2="42" stroke="#EF4444" strokeWidth="2" />
      <line x1="128" y1="52" x2="196" y2="56" stroke="#22C55E" strokeWidth="2" />
      <line x1="128" y1="54" x2="196" y2="70" stroke="#7C3AED" strokeWidth="2" />
    </svg>
  ),
};
