import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildWavesApparatus } from '../../scene/apparatusExtended';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'waves',
  stage: 'university',
  stageLabel: '大学物理',
  gradeRange: '大学一年级 · 波动光学',
  branch: '振动与波',
  title: '双缝干涉与驻波',
  subtitle: '杨氏双缝实时 3D 波纹干涉条纹与弦驻波谐波',
  formula: 'Δx = λL / d   (双缝干涉),   L = n · λ/2   (弦驻波)',
  summary:
    '在同一 3D 波动光学平台上自由切换杨氏双缝干涉与两端固定弦驻波模式，按真实可见光波长 (380–700 nm) 实时渲染 3D 水面波叠加波纹与接收屏明暗条纹。',
  learningObjectives: [
    '定量验证杨氏双缝相邻亮纹间距 Δx = λL/d 与波长、屏距、缝距的依赖关系',
    '理解波的相干叠加原理及光程差为波长整数倍/半整数倍时的明暗条件',
    '识别弦驻波的波节与波腹分布及各次谐波的本征振动模式',
  ],
  procedureSteps: [
    '保持双缝干涉模式 (模式=0)，将波长从 430 nm（蓝紫）调至 650 nm（红），观察条纹间距明显展宽。',
    '增大双缝间距 d 从 0.3 mm 到 1.2 mm，记录接收屏条纹间距 Δx 的反比例收缩。',
    '切换至“三次谐波驻波 (n=3)”预设，数清红色波节与绿色波腹数量关系。',
  ],
  inquiryQuestions: [
    '为什么用白光照射双缝时，中央亮纹为白色而两侧出现彩色光谱条纹？',
    '在弦驻波实验中，波节处的质点为什么始终保持静止不动？',
  ],
  parameters: [
    { key: 'mode', label: '模式 (0双缝/1驻波)', symbol: '模式', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, decimals: 0 },
    { key: 'wavelength', label: '入射光波长', symbol: 'λ', unit: 'nm', min: 380, max: 700, step: 10, defaultValue: 530, decimals: 0 },
    { key: 'slitSep', label: '双缝间距', symbol: 'd', unit: 'mm', min: 0.2, max: 1.5, step: 0.05, defaultValue: 0.5, decimals: 2 },
    { key: 'screenDist', label: '缝屏距离', symbol: 'L', unit: 'm', min: 1.0, max: 4.0, step: 0.1, defaultValue: 2.0, decimals: 1 },
    { key: 'harmonic', label: '驻波谐波次数', symbol: 'n', unit: '', min: 1, max: 6, step: 1, defaultValue: 3, decimals: 0 },
  ],
  presets: [
    { id: 'green-ds', name: '绿光经典杨氏双缝 (530nm)', description: '标准可见绿光，对比度清晰', values: { mode: 0, wavelength: 530, slitSep: 0.5, screenDist: 2.0, harmonic: 3 } },
    { id: 'red-wide', name: '红光宽条纹 (650nm)', description: '长波长形成更宽的相邻明暗条纹间距', values: { mode: 0, wavelength: 650, slitSep: 0.4, screenDist: 2.6, harmonic: 3 } },
    { id: 'blue-narrow', name: '蓝紫光密条纹 (430nm)', description: '短波长导致条纹分布更加紧凑', values: { mode: 0, wavelength: 430, slitSep: 0.75, screenDist: 2.0, harmonic: 3 } },
    { id: 'standing-3', name: '三次谐波驻波 (n=3)', description: '4 个波节与 3 个波腹反相振荡', values: { mode: 1, wavelength: 500, slitSep: 0.5, screenDist: 2.0, harmonic: 3 } },
  ],
  metrics: [
    { key: 'fringeSpacing', label: '条纹间距', symbol: 'Δx', unit: 'mm', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'centralIntensity', label: '中心光强/振幅', symbol: 'I/I₀', unit: '', color: '#059669', decimals: 2, chartable: true },
    { key: 'phaseVal', label: '相位振荡量', symbol: 'ψ', unit: 'rad', color: '#D97706', decimals: 2, chartable: true },
    { key: 'waveColorNm', label: '波长', symbol: 'λ', unit: 'nm', color: '#7C3AED', decimals: 0, chartable: false },
  ],
  defaultCamera: { position: [1.5, 6.2, 11.4], target: [0.3, 1.4, 0] },
  sampleInterval: 0.06,
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const mode = Math.round(params.mode ?? 0);
  base.statusText = mode === 0 ? '杨氏双缝相干叠加中' : '弦驻波共振模式';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const mode = Math.round(params.mode ?? 0);
  const harmonic = Math.max(1, Math.min(6, Math.round(params.harmonic ?? 3)));
  return {
    ...prev,
    t: prev.t + dt,
    statusText: mode === 0 ? '杨氏双缝相干干涉' : `${harmonic} 次谐波驻波稳定`,
    statusLevel: 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const mode = Math.round(params.mode ?? 0);
  const wl = params.wavelength ?? 530;
  const d = Math.max(0.05, params.slitSep ?? 0.5);
  const L = params.screenDist ?? 2.0;
  const harmonic = Math.max(1, Math.min(6, Math.round(params.harmonic ?? 3)));
  // Δx (mm) = λ(nm) * L(m) / d(mm) * 1e-3
  const fringeSpacing = (wl * L) / (d * 1000);
  const phaseVal = (state.t * (2.6 + harmonic * 0.55)) % (Math.PI * 2);
  const centralIntensity = mode === 0 ? 4.0 : 2.0 * Math.cos(phaseVal);
  return {
    fringeSpacing,
    centralIntensity,
    phaseVal,
    waveColorNm: wl,
  };
}

export const wavesPlugin: ExperimentPlugin = {
  id: 'waves',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: (mats) => buildWavesApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="48" y1="16" x2="48" y2="34" stroke="#475569" strokeWidth="4" />
      <line x1="48" y1="44" x2="48" y2="52" stroke="#475569" strokeWidth="4" />
      <line x1="48" y1="62" x2="48" y2="80" stroke="#475569" strokeWidth="4" />
      <path d="M48,39 Q92,22 162,24" fill="none" stroke="#10B981" strokeWidth="1.4" opacity="0.7" />
      <path d="M48,57 Q92,74 162,72" fill="none" stroke="#10B981" strokeWidth="1.4" opacity="0.7" />
      <rect x="172" y="18" width="10" height="60" fill="#0F172A" />
      <rect x="173" y="24" width="8" height="8" fill="#22C55E" />
      <rect x="173" y="44" width="8" height="10" fill="#4ADE80" />
      <rect x="173" y="64" width="8" height="8" fill="#22C55E" />
    </svg>
  ),
};
