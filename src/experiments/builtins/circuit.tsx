import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildCircuitApparatus } from '../../scene/apparatusFields';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'circuit',
  stage: 'middle',
  stageLabel: '初中物理',
  gradeRange: '九年级 · 电学',
  branch: '电磁学',
  title: '欧姆定律与串并联直流电路',
  subtitle: '3D电路实验板、串并联拓扑、电子漂移与热功率可视化',
  formula: 'I = E / (R等 + r),   R串 = R₁ + R₂,   R并 = R₁R₂/(R₁+R₂)',
  summary:
    '在桌面级铜排实验板上搭建单路、串联与并联直流回路，通过点击3D刀闸开关或调节电源、负载电阻与内阻实时驱动载流子漂移，同步观察双电表指针偏转与电阻发热发光效应。',
  learningObjectives: [
    '验证控制变量法下的欧姆定律：电阻一定时电流与电压成正比',
    '掌握串联等效电阻 R₁+R₂ 与并联等效电阻 R₁R₂/(R₁+R₂) 的规律及分压分流特点',
    '认识电源内阻 r 引起的路端电压降与最大输出功率条件 R等 = r',
  ],
  procedureSteps: [
    '闭合开关（开关=1或直接点击3D刀闸），在单路模式下改变电动势 E 为 6V、9V、12V 记录电流变化。',
    '切换至“串联分压”或“并联分流”预设，对比总电流、路端电压及等效外阻变化。',
    '观察两个电阻丝随实际耗散功率不同的红热亮度差异，导出数据验证焦耳定律。',
  ],
  inquiryQuestions: [
    '为什么并联电阻越多，总等效电阻越小、干路电流越大？',
    '当外电路等效电阻等于电源内阻 r 时，输出功率有何特殊性质？',
  ],
  parameters: [
    { key: 'mode', label: '电路拓扑 (0单路/1串联/2并联)', symbol: '模式', unit: '', min: 0, max: 2, step: 1, defaultValue: 0, decimals: 0 },
    { key: 'emf', label: '电源电动势', symbol: 'E', unit: 'V', min: 1.5, max: 24, step: 0.5, defaultValue: 12, decimals: 1 },
    { key: 'rLoad', label: '负载电阻 R₁', symbol: 'R₁', unit: 'Ω', min: 1, max: 30, step: 0.5, defaultValue: 6, decimals: 1 },
    { key: 'r2', label: '第二电阻 R₂', symbol: 'R₂', unit: 'Ω', min: 1, max: 30, step: 0.5, defaultValue: 6, decimals: 1 },
    { key: 'rInternal', label: '电源内阻', symbol: 'r', unit: 'Ω', min: 0, max: 5, step: 0.1, defaultValue: 0.5, decimals: 1 },
    { key: 'switchOn', label: '电路开关 (0断/1合)', symbol: 'S', unit: '', min: 0, max: 1, step: 1, defaultValue: 1, decimals: 0 },
  ],
  presets: [
    { id: 'standard', name: '标准单路直流回路', description: '12V 电源驱动 6Ω 单负载', values: { mode: 0, emf: 12, rLoad: 6, r2: 6, rInternal: 0.5, switchOn: 1 } },
    { id: 'series', name: '串联分压 (R₁ + R₂)', description: 'R₁=4Ω 与 R₂=8Ω 串联，等效 12Ω', values: { mode: 1, emf: 12, rLoad: 4, r2: 8, rInternal: 0.5, switchOn: 1 } },
    { id: 'parallel', name: '并联分流 (R₁ ∥ R₂)', description: '双 6Ω 电阻并联，等效 3Ω，干路电流倍增', values: { mode: 2, emf: 12, rLoad: 6, r2: 6, rInternal: 0.5, switchOn: 1 } },
    { id: 'max-power', name: '阻抗匹配最大功率', description: 'R等 = r = 3.0Ω，输出功率达到极值', values: { mode: 0, emf: 12, rLoad: 3, r2: 6, rInternal: 3, switchOn: 1 } },
    { id: 'high-current', name: '低阻大电流警戒', description: '高电流导致电阻丝剧烈升温发红', values: { mode: 0, emf: 18, rLoad: 1.5, r2: 6, rInternal: 0.3, switchOn: 1 } },
  ],
  metrics: [
    { key: 'current', label: '干路电流', symbol: 'I', unit: 'A', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'vTerm', label: '路端电压', symbol: 'U', unit: 'V', color: '#059669', decimals: 2, chartable: true },
    { key: 'power', label: '总负载功率', symbol: 'P', unit: 'W', color: '#DC2626', decimals: 2, chartable: true },
    { key: 'heat', label: '累计焦耳热', symbol: 'Q', unit: 'J', color: '#D97706', decimals: 1, chartable: false },
    { key: 'rEq', label: '等效外阻', symbol: 'R等', unit: 'Ω', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0, 7.8, 9.2], target: [0, 0.4, 0] },
  sampleInterval: 0.1,
};

function computeEquivalentResistance(params: ParamValues): number {
  const mode = Math.round(params.mode ?? 0);
  const r1 = Math.max(0.1, params.rLoad ?? 6);
  const r2 = Math.max(0.1, params.r2 ?? 6);
  if (mode === 1) return r1 + r2;
  if (mode === 2) return (r1 * r2) / (r1 + r2);
  return r1;
}

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const sw = (params.switchOn ?? 1) >= 0.5;
  const emf = params.emf ?? 12;
  const rEq = computeEquivalentResistance(params);
  const rTotal = Math.max(0.1, rEq + (params.rInternal ?? 0.5));
  const I = sw ? emf / rTotal : 0;
  base.statusText = !sw ? '开关断开' : I > 6 ? '大电流高热警示' : '回路导通正常';
  base.statusLevel = !sw ? 'caution' : I > 6 ? 'alert' : 'nominal';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const sw = (params.switchOn ?? 1) >= 0.5;
  const emf = params.emf ?? 12;
  const rEq = computeEquivalentResistance(params);
  const rInt = Math.max(0, params.rInternal ?? 0.5);
  const current = sw ? emf / (rEq + rInt) : 0;
  const power = current * current * rEq;
  const mode = Math.round(params.mode ?? 0);
  const modeLabel = mode === 1 ? '串联' : mode === 2 ? '并联' : '单路';

  let statusText = `${modeLabel}导通正常`;
  let statusLevel: 'nominal' | 'caution' | 'alert' = 'nominal';
  if (!sw) {
    statusText = '开关断开 (无电流)';
    statusLevel = 'caution';
  } else if (current > 6) {
    statusText = '大电流高热警示';
    statusLevel = 'alert';
  }

  return {
    ...prev,
    t: prev.t + dt,
    electronPhase: (prev.electronPhase + current * dt * 0.45) % 1,
    totalHeat: prev.totalHeat + power * dt,
    statusText,
    statusLevel,
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const sw = (params.switchOn ?? 1) >= 0.5;
  const emf = params.emf ?? 12;
  const rEq = computeEquivalentResistance(params);
  const rInt = Math.max(0, params.rInternal ?? 0.5);
  const I = sw ? emf / (rEq + rInt) : 0;
  return {
    current: I,
    vTerm: sw ? I * rEq : emf,
    power: I * I * rEq,
    heat: state.totalHeat,
    rEq,
  };
}

export const circuitPlugin: ExperimentPlugin = {
  id: 'circuit',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildCircuitApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <rect x="38" y="20" width="144" height="56" rx="4" fill="none" stroke="#C86D42" strokeWidth="2.5" />
      <rect x="70" y="12" width="36" height="16" rx="3" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
      <rect x="114" y="12" width="36" height="16" rx="3" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
      <circle cx="182" cy="48" r="12" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.8" />
      <text x="182" y="52" textAnchor="middle" fontSize="11" fontWeight="600" fill="#0F172A">A</text>
      <circle cx="62" cy="20" r="3.5" fill="#0284C7" />
      <circle cx="158" cy="20" r="3.5" fill="#0284C7" />
      <circle cx="110" cy="76" r="3.5" fill="#0284C7" />
    </svg>
  ),
};
