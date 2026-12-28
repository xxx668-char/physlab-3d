import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildOpticsApparatus } from '../../scene/apparatusFields';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'optics',
  stage: 'middle',
  stageLabel: '初中物理',
  gradeRange: '八年级 · 光学',
  branch: '光学',
  title: '凸/凹透镜成像与光路追踪',
  subtitle: '三维光具座三条特殊光线与虚实像演化',
  formula: '1/f = 1/u + 1/v,   m = −v / u   (凹透镜取 f < 0)',
  summary:
    '在精密铝合金3D光具座上直接拖动发光物体或调节焦距与透镜类型（凸透镜/凹透镜），实时追踪三条主光线与虚像反向延长线，动态演示照相机、投影仪、放大镜与近视镜成像原理。',
  learningObjectives: [
    '掌握凸透镜与凹透镜三条特殊光线的折射路径作图规则',
    '总结 u > 2f、u = 2f、f < u < 2f 及 u < f 四种凸透镜成像区间性质',
    '理解凹透镜对光线的发散作用及其恒成正立缩小虚像的规律',
  ],
  procedureSteps: [
    '保持凸透镜模式 (镜型=0)，设置焦距 f = 2.0 dm，直接在 3D 视口左右拖动发光物体观察实像与虚像翻转。',
    '将镜型切换为凹透镜 (镜型=1)，观察出射光线发散及反向延长线交汇形成的正立缩小同侧虚像。',
    '导出不同物距 u 对应的像距 v 数据，验证薄透镜高斯成像公式。',
  ],
  inquiryQuestions: [
    '为什么近视眼镜片必须选用凹透镜而不是凸透镜？',
    '当物体从远处向凸透镜焦点移动时，实像的大小和像距是如何变化的？',
  ],
  parameters: [
    { key: 'lensType', label: '透镜类型 (0凸/1凹)', symbol: '镜型', unit: '', min: 0, max: 1, step: 1, defaultValue: 0, decimals: 0 },
    { key: 'u', label: '物距', symbol: 'u', unit: 'dm', min: 0.8, max: 7.5, step: 0.1, defaultValue: 4.8, decimals: 1 },
    { key: 'f', label: '透镜焦距 |f|', symbol: 'f', unit: 'dm', min: 1.0, max: 3.5, step: 0.1, defaultValue: 2.0, decimals: 1 },
    { key: 'h', label: '物体高度', symbol: 'h', unit: 'dm', min: 0.6, max: 2.2, step: 0.1, defaultValue: 1.4, decimals: 1 },
  ],
  presets: [
    { id: 'camera', name: '照相机 (u > 2f)', description: '凸透镜倒立、缩小的实像', values: { lensType: 0, u: 5.6, f: 2.0, h: 1.4 } },
    { id: 'equal', name: '等大成像 (u = 2f)', description: 'v = 2f，倒立等大实像', values: { lensType: 0, u: 4.0, f: 2.0, h: 1.4 } },
    { id: 'projector', name: '投影仪 (f < u < 2f)', description: '凸透镜倒立、放大的实像', values: { lensType: 0, u: 2.9, f: 2.0, h: 1.2 } },
    { id: 'magnifier', name: '放大镜 (u < f)', description: '凸透镜正立、放大的同侧虚像', values: { lensType: 0, u: 1.2, f: 2.2, h: 1.1 } },
    { id: 'concave', name: '凹透镜发散 (近视镜)', description: '恒成正立、缩小的同侧虚像', values: { lensType: 1, u: 4.5, f: 2.0, h: 1.4 } },
  ],
  metrics: [
    { key: 'u', label: '物距', symbol: 'u', unit: 'dm', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'v', label: '像距', symbol: 'v', unit: 'dm', color: '#059669', decimals: 2, chartable: true },
    { key: 'mag', label: '放大率', symbol: '|m|', unit: '×', color: '#D97706', decimals: 2, chartable: true },
    { key: 'imgHeight', label: '像高', symbol: "h'", unit: 'dm', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0.5, 4.6, 13.5], target: [0, 1.4, 0] },
  sampleInterval: 0.12,
  instantUpdateOnParamChange: true,
};

function computeOpticsState(state: SimState, params: ParamValues): SimState {
  const u = params.u ?? 4.8;
  const f = params.f ?? 2.0;
  const isConcave = (params.lensType ?? 0) >= 0.5;
  const fEff = isConcave ? -f : f;
  const diff = u - fEff;
  let v: number;
  let m: number;
  let isVirtual = false;
  let statusText = '';
  let statusLevel: 'nominal' | 'caution' | 'alert' = 'nominal';

  if (Math.abs(diff) < 0.04) {
    v = 999;
    m = 99;
    isVirtual = false;
    statusText = '焦点处不成像 (平行光出射)';
    statusLevel = 'caution';
  } else {
    v = (u * fEff) / diff;
    m = -v / u;
    isVirtual = v < 0;
    if (isConcave) {
      statusText = '正立缩小虚像 (凹透镜/近视镜)';
      statusLevel = 'caution';
    } else if (isVirtual) {
      statusText = '正立放大虚像 (放大镜)';
      statusLevel = 'caution';
    } else if (Math.abs(u - 2 * f) < 0.12) {
      statusText = '倒立等大实像 (u = 2f)';
      statusLevel = 'nominal';
    } else if (u > 2 * f) {
      statusText = '倒立缩小实像 (照相机)';
      statusLevel = 'nominal';
    } else {
      statusText = '倒立放大实像 (投影仪)';
      statusLevel = 'nominal';
    }
  }

  return {
    ...state,
    imageDistance: v,
    magnification: m,
    isVirtual,
    statusText,
    statusLevel,
  };
}

function createInitialState(params: ParamValues): SimState {
  return computeOpticsState(createBaseSimState(), params);
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  return computeOpticsState({ ...prev, t: prev.t + dt }, params);
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const u = params.u ?? 4.8;
  const h = params.h ?? 1.4;
  const v = Math.abs(state.imageDistance) > 50 ? 0 : state.imageDistance;
  const mag = Math.abs(state.magnification) > 50 ? 0 : Math.abs(state.magnification);
  return {
    u,
    v,
    mag,
    imgHeight: h * mag,
  };
}

export const opticsPlugin: ExperimentPlugin = {
  id: 'optics',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildOpticsApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="16" y1="52" x2="204" y2="52" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="3 3" />
      <ellipse cx="110" cy="52" rx="7" ry="30" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.8" />
      <line x1="44" y1="52" x2="44" y2="26" stroke="#D97706" strokeWidth="2.5" />
      <line x1="172" y1="52" x2="172" y2="74" stroke="#1D4ED8" strokeWidth="2.5" />
      <polyline points="44,26 110,26 172,74" fill="none" stroke="#F59E0B" strokeWidth="1.5" />
      <line x1="44" y1="26" x2="172" y2="74" stroke="#0EA5E9" strokeWidth="1.5" />
    </svg>
  ),
};
