import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildQuantumWellApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

// h^2 / (8 * m_e * (1 nm)^2) in eV
const E1_ELECTRON_1NM_EV = 0.37603;

const definition: ExperimentDefinition = {
  id: 'quantum-well',
  stage: 'university',
  stageLabel: '大学物理',
  gradeRange: '大学二年级 · 量子力学',
  branch: '近代物理',
  title: '一维无限深势阱量子态',
  subtitle: '薛定谔定态波函数三维复相位、概率密度与能级量子化',
  formula: 'ψn(x) = √(2/L) sin(nπx/L),   En = n²h² / (8mL²)',
  summary:
    '在 3D 透明势垒阱中可视化一维无限深势阱本征定态波函数 Ψn(x,t) = ψn(x)e^(−iEnt/ℏ) 的实部/虚部三维螺旋演化与静止概率密度分布 |ψn(x)|²，直观呈现能量量子化 E_n ∝ n²/L²。',
  learningObjectives: [
    '理解驻波边界条件如何自然导出量子数 n 与分立能级 En = n²E₁',
    '区分波函数复相位随时间的旋转演化与定态概率密度 |ψn(x)|² 的不随时间变化特性',
    '通过数值积分验证概率归一化条件 ∫|ψn(x)|² dx = 1',
  ],
  procedureSteps: [
    '将主量子数 n 从 1 依次增大至 4，数清概率密度峰（波腹）个数与内部零概率节点数 n−1。',
    '将势阱宽度 L 扩大一倍（1.0 nm → 2.0 nm），验证本征能量 En 精确降为原来的 1/4。',
    '观察蓝色三维复波函数螺旋旋转时，下方琥珀色概率密度曲面始终保持稳定不变。',
  ],
  inquiryQuestions: [
    '为什么处于 n=2 态的粒子在势阱正中心 x=L/2 处的发现概率严格为零？',
    '从能级公式 En = n²h²/(8mL²) 看，为什么宏观箱子里的物体观察不到能量量子化？',
  ],
  parameters: [
    { key: 'quantumN', label: '主量子数', symbol: 'n', unit: '', min: 1, max: 6, step: 1, defaultValue: 2, decimals: 0 },
    { key: 'wellWidth', label: '势阱宽度', symbol: 'L', unit: 'nm', min: 0.5, max: 3.0, step: 0.1, defaultValue: 1.0, decimals: 1 },
    { key: 'massRatio', label: '相对有效质量', symbol: 'm/me', unit: '', min: 0.5, max: 4.0, step: 0.1, defaultValue: 1.0, decimals: 1 },
  ],
  presets: [
    { id: 'ground', name: '基态 (n=1, 零点能)', description: '单波峰、零内部节点，具有非零最低能量', values: { quantumN: 1, wellWidth: 1.0, massRatio: 1.0 } },
    { id: 'first-excited', name: '第一激发态 (n=2)', description: '势阱中心出现概率节点，能量为 4E₁', values: { quantumN: 2, wellWidth: 1.0, massRatio: 1.0 } },
    { id: 'high-n', name: '高量子数态 (n=5, 对应原理)', description: '密集概率波峰趋近经典均匀分布', values: { quantumN: 5, wellWidth: 1.5, massRatio: 1.0 } },
  ],
  metrics: [
    { key: 'energyEv', label: '本征能量', symbol: 'En', unit: 'eV', color: '#2563EB', decimals: 3, chartable: true },
    { key: 'normIntegral', label: '归一化积分', symbol: '∫|ψ|²', unit: '', color: '#059669', decimals: 4, chartable: true },
    { key: 'phaseRad', label: '复相位角', symbol: 'φ', unit: 'rad', color: '#D97706', decimals: 2, chartable: true },
    { key: 'nodes', label: '内部节点数', symbol: '节数', unit: '', color: '#7C3AED', decimals: 0, chartable: false },
  ],
  defaultCamera: { position: [0.4, 4.4, 10.6], target: [0, 2.0, 0] },
  sampleInterval: 0.05,
};

export function computeQuantumMetrics(t: number, params: ParamValues) {
  const n = Math.max(1, Math.min(6, Math.round(params.quantumN ?? 2)));
  const L = Math.max(0.2, params.wellWidth ?? 1.0);
  const mRatio = Math.max(0.2, params.massRatio ?? 1.0);
  const energyEv = (E1_ELECTRON_1NM_EV * n * n) / (mRatio * L * L);

  // Simpson's rule numerical check of normalization integral ∫_0^L (2/L) sin²(nπx/L) dx
  const steps = 100;
  const dx = L / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const x = i * dx;
    const psi = Math.sqrt(2 / L) * Math.sin((n * Math.PI * x) / L);
    const w = i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2;
    sum += w * psi * psi;
  }
  const normIntegral = (dx / 3) * sum;
  const omega = 1.6 + n * n * 0.38;
  const phaseRad = (omega * t) % (Math.PI * 2);

  return {
    energyEv,
    normIntegral,
    phaseRad,
    nodes: n - 1,
  };
}

export const quantumWellPlugin: ExperimentPlugin = {
  id: 'quantum-well',
  definition,
  createInitialState: (params) => {
    const base = createBaseSimState();
    const n = Math.round(params.quantumN ?? 2);
    base.statusText = `定态本征波函数 (n=${n})`;
    return base;
  },
  step: (prev, params, dt) => {
    const m = computeQuantumMetrics(prev.t + dt, params);
    const n = Math.round(params.quantumN ?? 2);
    return {
      ...prev,
      t: prev.t + dt,
      statusText: `n=${n} 量子定态 (E=${m.energyEv.toFixed(2)} eV)`,
      statusLevel: 'nominal',
    };
  },
  extractMetrics: (state, params) => computeQuantumMetrics(state.t, params),
  buildApparatus: (mats) => buildQuantumWellApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="38" y1="16" x2="38" y2="80" stroke="#475569" strokeWidth="3.5" />
      <line x1="182" y1="16" x2="182" y2="80" stroke="#475569" strokeWidth="3.5" />
      <line x1="38" y1="80" x2="182" y2="80" stroke="#94A3B8" strokeWidth="1.5" />
      <path d="M38,48 Q74,10 110,48 T182,48" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
      <path d="M38,78 Q74,42 110,78 Q146,42 182,78" fill="#F59E0B" fillOpacity="0.25" stroke="#F59E0B" strokeWidth="1.6" />
    </svg>
  ),
};
