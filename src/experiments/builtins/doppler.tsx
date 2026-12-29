import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildDopplerApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

interface DopplerExtras extends Record<string, unknown> {
  sourceX: number;
  emitAccum: number;
  waves: Array<{ cx: number; r: number }>;
}

const definition: ExperimentDefinition = {
  id: 'doppler',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 选择性必修一',
  branch: '振动与波',
  title: '多普勒效应与马赫锥',
  subtitle: '移动声源波阵面压缩、频移测定与超音速激波马赫锥',
  formula: 'f观 = f₀ · c / (c ∓ vs),   M = vs / c,   sinα = c / vs',
  summary:
    '模拟移动声源周期性向外发射 3D 球面波阵面的完整过程，清晰展示亚音速运动时的前方波长压缩与后方拉伸，以及超越声速 (M > 1) 时形成的 3D 圆锥形马赫激波锥。',
  learningObjectives: [
    '理解多普勒效应的物理本质：波源运动改变空间波长分布从而引起接收频率偏移',
    '应用频移公式定量计算波源接近与远离时的观测频率',
    '推导超音速飞行器马赫数 M = vs/c 与马赫激波半锥角 sinα = 1/M 的几何关系',
  ],
  procedureSteps: [
    '运行默认 0.5 马赫亚音速预设，观察声源前方波阵面间距缩小、接收频率变为 2f₀。',
    '将声源速度调至 340 m/s（1.0 马赫），观察所有波阵面在声源正前方叠加形成音障。',
    '提高声源速度至 680 m/s（2.0 马赫），观察 30° 半锥角的 3D 金色马赫激波锥。',
  ],
  inquiryQuestions: [
    '为什么超音速飞机飞过头顶几秒后，地面人员才会突然听到一声巨响（音爆）？',
    '天文学家如何利用光的“多普勒红移”判断遥远星系正在远离地球？',
  ],
  parameters: [
    { key: 'sourceSpeed', label: '声源速率', symbol: 'vs', unit: 'm/s', min: 0, max: 680, step: 10, defaultValue: 170, decimals: 0 },
    { key: 'waveSpeed', label: '介质波速', symbol: 'c', unit: 'm/s', min: 200, max: 500, step: 10, defaultValue: 340, decimals: 0 },
    { key: 'emitFreq', label: '发射基频', symbol: 'f₀', unit: 'Hz', min: 100, max: 1000, step: 20, defaultValue: 440, decimals: 0 },
  ],
  presets: [
    { id: 'subsonic', name: '亚音速频移 (0.5 Mach)', description: '前方频率翻倍至 2f₀，波长压缩一半', values: { sourceSpeed: 170, waveSpeed: 340, emitFreq: 440 } },
    { id: 'sonic-boom', name: '音障临界 (1.0 Mach)', description: '波源追上自身声波形成强压缩波面', values: { sourceSpeed: 340, waveSpeed: 340, emitFreq: 440 } },
    { id: 'supersonic', name: '2倍超音速马赫锥 (2.0 Mach)', description: '形成清晰 30° 半锥角 3D 马赫激波锥', values: { sourceSpeed: 680, waveSpeed: 340, emitFreq: 440 } },
  ],
  metrics: [
    { key: 'freqApproach', label: '接近接收频率', symbol: 'f+', unit: 'Hz', color: '#2563EB', decimals: 1, chartable: true },
    { key: 'freqRecede', label: '远离接收频率', symbol: 'f−', unit: 'Hz', color: '#059669', decimals: 1, chartable: true },
    { key: 'mach', label: '马赫数', symbol: 'M', unit: '', color: '#D97706', decimals: 2, chartable: true },
    { key: 'machAngleDeg', label: '马赫半锥角', symbol: 'α', unit: '°', color: '#DC2626', decimals: 1, chartable: false },
  ],
  defaultCamera: { position: [0.5, 9.6, 11.4], target: [0.5, 0.8, 0] },
  sampleInterval: 0.06,
};

export function computeDopplerMetrics(params: ParamValues) {
  const vs = Math.max(0, params.sourceSpeed ?? 170);
  const c = Math.max(100, params.waveSpeed ?? 340);
  const f0 = params.emitFreq ?? 440;
  const mach = vs / c;
  const freqApproach = vs < c - 1 ? (f0 * c) / (c - vs) : 0;
  const freqRecede = (f0 * c) / (c + vs);
  const machAngleDeg = mach > 1 ? (Math.asin(1 / mach) * 180) / Math.PI : 90;
  return { freqApproach, freqRecede, mach, machAngleDeg };
}

function createInitialState(): SimState {
  const base = createBaseSimState();
  base.extras = {
    sourceX: -7.5,
    emitAccum: 0,
    waves: [{ cx: -7.5, r: 0.2 }],
  } satisfies DopplerExtras;
  base.statusText = '声波阵面发射中';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const vs = params.sourceSpeed ?? 170;
  const c = Math.max(100, params.waveSpeed ?? 340);
  const mach = vs / c;
  const visC = 2.6;
  const visVs = visC * mach;

  const prevExt = (prev.extras ?? createInitialState().extras) as DopplerExtras;
  let sx = prevExt.sourceX + visVs * dt;
  let waves = prevExt.waves
    .map((w) => ({ cx: w.cx, r: w.r + visC * dt }))
    .filter((w) => w.r < 9.5);

  if (sx > 8.0) {
    sx = -8.0;
    waves = [];
  }

  let emitAccum = prevExt.emitAccum + dt;
  const emitPeriod = 0.28;
  if (emitAccum >= emitPeriod) {
    emitAccum -= emitPeriod;
    waves.push({ cx: sx, r: 0.08 });
    if (waves.length > 18) waves = waves.slice(waves.length - 18);
  }

  return {
    ...prev,
    t: prev.t + dt,
    extras: { sourceX: sx, emitAccum, waves } satisfies DopplerExtras,
    statusText:
      mach > 1.02
        ? `超音速马赫锥 (M=${mach.toFixed(2)})`
        : Math.abs(mach - 1) <= 0.02
          ? '音障临界叠加 (M=1.0)'
          : `亚音速多普勒频移 (M=${mach.toFixed(2)})`,
    statusLevel: mach >= 1 ? 'alert' : 'nominal',
  };
}

export const dopplerPlugin: ExperimentPlugin = {
  id: 'doppler',
  definition,
  createInitialState,
  step,
  extractMetrics: (_state, params) => computeDopplerMetrics(params),
  buildApparatus: (mats) => buildDopplerApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <circle cx="84" cy="48" r="34" fill="none" stroke="#38BDF8" strokeWidth="1.5" opacity="0.45" />
      <circle cx="104" cy="48" r="24" fill="none" stroke="#38BDF8" strokeWidth="1.6" opacity="0.7" />
      <circle cx="122" cy="48" r="14" fill="none" stroke="#0284C7" strokeWidth="1.8" />
      <polygon points="146,48 134,42 134,54" fill="#DC2626" />
    </svg>
  ),
};
