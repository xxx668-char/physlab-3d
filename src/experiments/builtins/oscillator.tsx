import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildOscillatorApparatus } from '../../scene/apparatusMechanics';
import type { ExperimentPlugin } from '../types';

const definition: ExperimentDefinition = {
  id: 'oscillator',
  stage: 'university',
  stageLabel: '大学物理',
  gradeRange: '大学一年级 · 振动与波',
  branch: '振动与波',
  title: '阻尼受迫振动与共振',
  subtitle: '二阶常微分方程数值求解与机械共振实验机',
  formula: 'm·ẍ + c·ẋ + k·x = F₀ cos(ωd·t),   ω₀ = √(k/m)',
  summary:
    '构建精密机械弹簧—质量—油液阻尼器—偏心电机受迫振动系统，通过四阶龙格-库塔法 (RK4) 实时积分位移与相空间速度，直观呈现欠阻尼衰减、拍频与驱动共振峰。',
  learningObjectives: [
    '求解二阶线性非齐次微分方程，区分暂态解与稳态受迫振动解',
    '辨析欠阻尼、临界阻尼与过阻尼三种阻尼状态的动力学响应',
    '调节驱动圆频率 ωd 逼近固有频率 ω₀，定量测绘幅频共振现象',
  ],
  procedureSteps: [
    '先选择“自由欠阻尼衰减”预设 (F₀ = 0)，观察振幅按指数包络 e^(−γt) 逐步衰减。',
    '切换“机械共振峰”预设，令驱动频率 ωd ≈ √(k/m)，观察振幅持续放大直至与阻尼耗散平衡。',
    '将阻尼系数 c 提高至 2√(km)（临界阻尼），导出位移时间序列验证无过冲最快回稳特性。',
  ],
  inquiryQuestions: [
    '在实际工程（如桥梁、高楼调谐质量阻尼器）中，如何利用阻尼比抑制共振破坏？',
    '当驱动频率远大于固有频率时，受迫振动的相位滞后趋近于多少弧度？',
  ],
  parameters: [
    { key: 'mass', label: '振子质量', symbol: 'm', unit: 'kg', min: 0.5, max: 5.0, step: 0.1, defaultValue: 1.5, decimals: 1 },
    { key: 'k', label: '劲度系数', symbol: 'k', unit: 'N/m', min: 4, max: 40, step: 1, defaultValue: 18, decimals: 0 },
    { key: 'c', label: '粘滞阻尼系数', symbol: 'c', unit: 'N·s/m', min: 0, max: 12, step: 0.1, defaultValue: 0.4, decimals: 1 },
    { key: 'f0', label: '周期驱动力幅', symbol: 'F₀', unit: 'N', min: 0, max: 15, step: 0.5, defaultValue: 5.0, decimals: 1 },
    { key: 'wd', label: '驱动圆频率', symbol: 'ωd', unit: 'rad/s', min: 0.5, max: 8.0, step: 0.1, defaultValue: 3.4, decimals: 1 },
  ],
  presets: [
    { id: 'resonance', name: '机械共振峰 (ωd ≈ ω₀)', description: '驱动频率匹配固有频率，振幅急剧攀升', values: { mass: 1.5, k: 18, c: 0.4, f0: 5.0, wd: 3.46 } },
    { id: 'underdamped', name: '自由欠阻尼衰减', description: '无外力驱动，振幅呈指数衰减振荡', values: { mass: 1.5, k: 20, c: 0.6, f0: 0, wd: 3.0 } },
    { id: 'critical', name: '临界阻尼回稳', description: 'c ≈ 2√(km)，最快无振荡归位', values: { mass: 1.0, k: 16, c: 8.0, f0: 0, wd: 2.0 } },
  ],
  metrics: [
    { key: 'disp', label: '瞬时位移', symbol: 'x', unit: 'm', color: '#2563EB', decimals: 3, chartable: true },
    { key: 'vel', label: '瞬时速度', symbol: 'v', unit: 'm/s', color: '#059669', decimals: 3, chartable: true },
    { key: 'energy', label: '机械能', symbol: 'E', unit: 'J', color: '#D97706', decimals: 2, chartable: true },
    { key: 'omega0', label: '固有频率', symbol: 'ω₀', unit: 'rad/s', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [5.5, 3.8, 9.6], target: [0, 2.2, 0] },
  sampleInterval: 0.05,
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const f0 = params.f0 ?? 5.0;
  base.disp = f0 > 0.1 ? 0.3 : 1.4;
  base.oscVel = 0;
  base.drivePhase = 0;
  base.statusText = f0 > 0.1 ? '受迫振动运行' : '自由阻尼振动';
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const m = Math.max(0.2, params.mass ?? 1.5);
  const k = params.k ?? 18;
  const c = params.c ?? 0.4;
  const f0 = params.f0 ?? 5.0;
  const wd = params.wd ?? 3.4;

  const accel = (x: number, v: number, t: number) => (f0 * Math.cos(wd * t) - c * v - k * x) / m;

  // RK4 integration
  const x = prev.disp;
  const v = prev.oscVel;
  const t = prev.t;

  const k1x = v;
  const k1v = accel(x, v, t);

  const k2x = v + 0.5 * dt * k1v;
  const k2v = accel(x + 0.5 * dt * k1x, k2x, t + 0.5 * dt);

  const k3x = v + 0.5 * dt * k2v;
  const k3v = accel(x + 0.5 * dt * k2x, k3x, t + 0.5 * dt);

  const k4x = v + dt * k3v;
  const k4v = accel(x + dt * k3x, k4x, t + dt);

  let nx = x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
  const nv = v + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  // Prevent unrealistic mechanical overflow beyond spring frame limits
  nx = Math.max(-2.4, Math.min(2.4, nx));

  const omega0 = Math.sqrt(k / m);
  const isResonance = f0 > 0.5 && Math.abs(wd - omega0) / omega0 < 0.12 && c < 1.2;
  const cCrit = 2 * Math.sqrt(k * m);

  let statusText = '稳态受迫振动';
  let statusLevel: 'nominal' | 'caution' | 'alert' = 'nominal';
  if (isResonance) {
    statusText = '机械共振放大区';
    statusLevel = 'alert';
  } else if (f0 < 0.05) {
    statusText = c >= cCrit * 0.95 ? '过阻尼 / 临界阻尼' : '自由欠阻尼衰减';
  }

  return {
    ...prev,
    t: t + dt,
    disp: nx,
    oscVel: nv,
    drivePhase: (wd * (t + dt)) % (Math.PI * 2),
    statusText,
    statusLevel,
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const m = Math.max(0.2, params.mass ?? 1.5);
  const k = params.k ?? 18;
  const energy = 0.5 * m * state.oscVel * state.oscVel + 0.5 * k * state.disp * state.disp;
  return {
    disp: state.disp,
    vel: state.oscVel,
    energy,
    omega0: Math.sqrt(k / m),
  };
}

export const oscillatorPlugin: ExperimentPlugin = {
  id: 'oscillator',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildOscillatorApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="72" y1="14" x2="148" y2="14" stroke="#334155" strokeWidth="4" />
      <polyline
        points="110,14 110,22 98,28 122,34 98,40 122,46 98,52 110,58"
        fill="none"
        stroke="#475569"
        strokeWidth="2"
      />
      <rect x="92" y="58" width="36" height="22" rx="3" fill="#D4A44A" stroke="#92400E" strokeWidth="1.2" />
      <path d="M148,68 Q166,46 184,68 T210,68" fill="none" stroke="#059669" strokeWidth="1.8" />
    </svg>
  ),
};
