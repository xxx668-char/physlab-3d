import { createBaseSimState, MAX_TRAIL } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildLorentzApparatus } from '../../scene/apparatusFields';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'lorentz',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 选择性必修二',
  branch: '电磁学',
  title: '带电粒子在磁场中的洛伦兹运动',
  subtitle: '匀强磁场三维螺旋轨迹与回旋半径测量',
  formula: 'F = q(v × B),   R = mv⊥ / (|q|B),   T = 2πm / (|q|B)',
  summary:
    '在亥姆霍兹电磁腔体内发射带电粒子，调节磁感应强度 B、荷质比 q/m、入射速率及俯仰角，观察粒子受始终垂直于速度的洛伦兹力作圆周或三维等距螺旋运动。',
  learningObjectives: [
    '应用左手定则判断正负带电粒子在匀强磁场中的偏转方向',
    '验证洛伦兹力不做功：粒子运动速率与动能全程保持严格守恒',
    '推导并测量回旋半径 R 与运动周期 T 对磁感应强度 B 的依赖关系',
  ],
  procedureSteps: [
    '先将入射仰角 α 设为 0°，使速度完全垂直于竖直磁场 B，观察粒子做标准水平匀速圆周运动。',
    '增大磁感应强度 B 从 1.0 T 至 2.5 T，观察回旋轨道半径按反比例收缩。',
    '将入射仰角 α 调至 25°，粒子获得沿磁场方向的分速度，形成三维螺旋线轨迹并导出坐标数据。',
  ],
  inquiryQuestions: [
    '为什么回旋加速器中带电粒子的回旋周期 T 与粒子速率无关？',
    '地球极光现象与带电粒子沿地磁场线的螺旋运动有什么联系？',
  ],
  parameters: [
    { key: 'B', label: '磁感应强度', symbol: 'B', unit: 'T', min: 0.4, max: 3.5, step: 0.1, defaultValue: 1.4, decimals: 1 },
    { key: 'qOverM', label: '粒子荷质比', symbol: 'q/m', unit: 'C/kg', min: -3.0, max: 3.0, step: 0.2, defaultValue: 1.6, decimals: 1 },
    { key: 'v0', label: '入射速率', symbol: 'v₀', unit: 'm/s', min: 2.0, max: 12.0, step: 0.5, defaultValue: 6.5, decimals: 1 },
    { key: 'pitch', label: '磁场俯仰角', symbol: 'α', unit: '°', min: -40, max: 40, step: 2, defaultValue: 14, decimals: 0 },
  ],
  presets: [
    { id: 'helix', name: '三维等距螺旋', description: '正电荷斜向射入竖直匀强磁场', values: { B: 1.4, qOverM: 1.6, v0: 6.5, pitch: 14 } },
    { id: 'circle', name: '平面回旋圆周', description: '俯仰角 0°，纯洛伦兹向心力匀速圆周', values: { B: 1.5, qOverM: 1.8, v0: 6.0, pitch: 0 } },
    { id: 'negative', name: '负电荷反向偏转', description: '荷质比为负，旋向与正电荷完全相反', values: { B: 1.6, qOverM: -1.8, v0: 7.0, pitch: 12 } },
  ],
  metrics: [
    { key: 'radius', label: '回旋半径', symbol: 'R', unit: 'm', color: '#2563EB', decimals: 2, chartable: true },
    { key: 'speed', label: '粒子速率', symbol: 'v', unit: 'm/s', color: '#059669', decimals: 2, chartable: true },
    { key: 'y', label: '轴向位移', symbol: 'y', unit: 'm', color: '#D97706', decimals: 2, chartable: true },
    { key: 'period', label: '回旋周期', symbol: 'T', unit: 's', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [8.8, 7.2, 11.5], target: [0, 2.2, 0] },
  sampleInterval: 0.05,
  autoResetParams: ['v0', 'pitch'],
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const v0 = params.v0 ?? 6.5;
  const pitchRad = ((params.pitch ?? 14) * Math.PI) / 180;
  const vx = v0 * Math.cos(pitchRad);
  const vy = v0 * Math.sin(pitchRad);
  base.pos = { x: 0, y: 0.4, z: 0 };
  base.vel = { x: vx, y: vy, z: 0 };
  base.trail = [{ x: 0, y: 0.4, z: 0 }];
  base.statusText = Math.abs(pitchRad) < 0.02 ? '平面匀速圆周' : '三维等距螺旋';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const B = params.B ?? 1.4;
  const qm = params.qOverM ?? 1.6;
  // Uniform B along +Y axis: a = qm * (v x B) = qm * (-vz*B, 0, vx*B)
  const omega = qm * B;

  // Exact analytical rotation in XZ plane preserves |v| to machine precision!
  const { x, y, z } = prev.pos;
  const { x: vx, y: vy, z: vz } = prev.vel;

  const subSteps = 4;
  const h = dt / subSteps;
  let px = x;
  let py = y;
  let pz = z;
  let nvx = vx;
  const nvy = vy;
  let nvz = vz;

  for (let i = 0; i < subSteps; i++) {
    const theta = omega * h;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    // v x B = (vy*0 - vz*B, vz*0 - vx*0, vx*B - vy*0) = (-vz*B, 0, vx*B)
    const nextVx = nvx * cosT - nvz * sinT;
    const nextVz = nvx * sinT + nvz * cosT;
    px += 0.5 * (nvx + nextVx) * h;
    pz += 0.5 * (nvz + nextVz) * h;
    py += nvy * h;
    nvx = nextVx;
    nvz = nextVz;
  }

  // Keep inside vertical chamber softly by wrapping only if excessively high/low
  if (py > 8.5 || py < -3.5) {
    py = 0.4;
  }

  const nextTrail =
    prev.trail.length < MAX_TRAIL
      ? [...prev.trail, { x: px, y: py, z: pz }]
      : [...prev.trail.slice(1), { x: px, y: py, z: pz }];

  return {
    ...prev,
    t: prev.t + dt,
    pos: { x: px, y: py, z: pz },
    vel: { x: nvx, y: nvy, z: nvz },
    acc: { x: -nvz * omega, y: 0, z: nvx * omega },
    trail: nextTrail,
    statusText: Math.abs(nvy) < 0.05 ? '平面匀速圆周运动' : '三维等距螺旋运动',
    statusLevel: 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const B = params.B ?? 1.4;
  const qm = Math.abs(params.qOverM ?? 1.6);
  const vPerp = Math.hypot(state.vel.x, state.vel.z);
  const speed = Math.hypot(state.vel.x, state.vel.y, state.vel.z);
  const denom = Math.max(0.05, qm * B);
  return {
    radius: vPerp / denom,
    speed,
    y: state.pos.y,
    period: (2 * Math.PI) / denom,
  };
}

export const lorentzPlugin: ExperimentPlugin = {
  id: 'lorentz',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: (mats) => buildLorentzApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <ellipse cx="110" cy="76" rx="58" ry="12" fill="none" stroke="#C86D42" strokeWidth="2.5" />
      <ellipse cx="110" cy="20" rx="58" ry="12" fill="none" stroke="#C86D42" strokeWidth="2.5" />
      <path
        d="M78,70 C145,68 145,50 82,48 C142,46 142,30 92,26"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="2.2"
      />
      <circle cx="92" cy="26" r="4.5" fill="#1D4ED8" />
    </svg>
  ),
};
