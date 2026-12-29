import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildNewtonsCradleApparatus } from '../../scene/apparatusV2';
import type { ExperimentPlugin } from '../types';

interface CradleExtras extends Record<string, unknown> {
  angles: number[];
  omegas: number[];
}

const BALL_MASS = 1.0;

const definition: ExperimentDefinition = {
  id: 'newtons-cradle',
  stage: 'high',
  stageLabel: '高中物理',
  gradeRange: '高二 · 动量守恒',
  branch: '力学',
  title: '牛顿摆动量传递',
  subtitle: '五球对称弹性冲量链传递与机械能守恒演示',
  formula: '∑mᵢvᵢ = const,   ∑(½mᵢvᵢ² + mᵢghᵢ) = const (e = 1)',
  summary:
    '经典胡桃木底座与五颗镜面不锈钢摆球组成的牛顿摆，采用高频子步辛积分与多球连锁弹性冲量传递求解，拉起 1–3 颗球释放后另一端严格对称弹起同等数量钢球。',
  learningObjectives: [
    '从动量守恒与动能守恒联立解释为何拉起 k 颗球只会有 k 颗球从对侧弹起',
    '观察恢复系数 e < 1 时每次碰撞造成的机械能衰减与群球同摆现象',
    '直接拖动 3D 最外侧钢球直观调整初始势能与释放角度',
  ],
  procedureSteps: [
    '运行默认单球释放预设 (e=1)，观察动量瞬间穿过中间三颗静止钢球传递至最右侧摆球。',
    '切换“双球对称碰撞 (k=2)”与“三球联振 (k=3)”预设，确认对侧始终弹起相同数量的摆球。',
    '将恢复系数 e 降至 0.85，观察实时曲线中总机械能阶梯式衰减。',
  ],
  inquiryQuestions: [
    '拉起 2 颗球碰撞后，为什么不会出现只弹起 1 颗速度加倍的球？（提示：同时检验动量与动能）',
    '为什么现实中的牛顿摆最终会让所有 5 颗球一起缓慢同相摆动？',
  ],
  parameters: [
    { key: 'pullCount', label: '拉起球数', symbol: 'k', unit: '颗', min: 1, max: 3, step: 1, defaultValue: 1, decimals: 0 },
    { key: 'pullAngle', label: '初始拉角', symbol: 'θ₀', unit: '°', min: 15, max: 65, step: 1, defaultValue: 42, decimals: 0 },
    { key: 'restitution', label: '恢复系数', symbol: 'e', unit: '', min: 0.7, max: 1.0, step: 0.02, defaultValue: 1.0, decimals: 2 },
    { key: 'length', label: '悬线摆长', symbol: 'L', unit: 'm', min: 1.5, max: 3.4, step: 0.1, defaultValue: 2.4, decimals: 1 },
    { key: 'g', label: '重力加速度', symbol: 'g', unit: 'm/s²', min: 1.6, max: 20, step: 0.2, defaultValue: 9.8, decimals: 1 },
  ],
  presets: [
    { id: 'one-ball', name: '经典单球传递 (k=1)', description: '弹性碰撞 e=1，精准单球交替摆动', values: { pullCount: 1, pullAngle: 42, restitution: 1.0, length: 2.4, g: 9.8 } },
    { id: 'two-balls', name: '双球对称传递 (k=2)', description: '两侧交替弹起 2 颗钢球', values: { pullCount: 2, pullAngle: 40, restitution: 1.0, length: 2.4, g: 9.8 } },
    { id: 'three-balls', name: '三球越中传递 (k=3)', description: '中间球随动，始终保持 3 球同步弹起', values: { pullCount: 3, pullAngle: 36, restitution: 1.0, length: 2.4, g: 9.8 } },
    { id: 'damped', name: '非完全弹性衰减 (e=0.86)', description: '每次撞击损失部分机械能', values: { pullCount: 1, pullAngle: 50, restitution: 0.86, length: 2.4, g: 9.8 } },
  ],
  metrics: [
    { key: 'leftAngle', label: '左端摆角', symbol: 'θ₁', unit: '°', color: '#2563EB', decimals: 1, chartable: true },
    { key: 'rightAngle', label: '右端摆角', symbol: 'θ₅', unit: '°', color: '#059669', decimals: 1, chartable: true },
    { key: 'energy', label: '总机械能', symbol: 'E', unit: 'J', color: '#D97706', decimals: 3, chartable: true },
    { key: 'momentumX', label: '水平总动量', symbol: 'px', unit: 'kg·m/s', color: '#7C3AED', decimals: 2, chartable: false },
  ],
  defaultCamera: { position: [0.4, 3.6, 10.6], target: [0, 2.2, 0] },
  sampleInterval: 0.04,
  autoResetParams: ['pullCount', 'pullAngle', 'length'],
};

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const k = Math.max(1, Math.min(3, Math.round(params.pullCount ?? 1)));
  const rad = -((params.pullAngle ?? 42) * Math.PI) / 180;
  const angles = [0, 0, 0, 0, 0];
  for (let i = 0; i < k; i++) {
    angles[i] = rad;
  }
  base.extras = { angles, omegas: [0, 0, 0, 0, 0] } satisfies CradleExtras;
  base.statusText = `拉起 ${k} 球准备释放`;
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const L = Math.max(1.0, params.length ?? 2.4);
  const g = params.g ?? 9.8;
  const e = Math.max(0.5, Math.min(1.0, params.restitution ?? 1.0));
  const prevExt = (prev.extras ?? createInitialState(params).extras) as CradleExtras;
  const angles = [...prevExt.angles];
  const omegas = [...prevExt.omegas];

  const subSteps = 16;
  const h = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    // Symplectic Velocity-Verlet for all 5 pendulums
    for (let i = 0; i < 5; i++) {
      const a0 = -(g / L) * Math.sin(angles[i]);
      const wHalf = omegas[i] + 0.5 * a0 * h;
      angles[i] += wHalf * h;
      const a1 = -(g / L) * Math.sin(angles[i]);
      omegas[i] = wHalf + 0.5 * a1 * h;
    }

    // Iterative pairwise elastic impulse resolution along the 5-ball chain
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < 4; i++) {
        if (angles[i] > angles[i + 1]) {
          if (omegas[i] > omegas[i + 1]) {
            const avg = 0.5 * (omegas[i] + omegas[i + 1]);
            const diff = 0.5 * (omegas[i] - omegas[i + 1]);
            omegas[i] = avg - e * diff;
            omegas[i + 1] = avg + e * diff;
          }
          const mid = 0.5 * (angles[i] + angles[i + 1]);
          angles[i] = mid;
          angles[i + 1] = mid;
        }
      }
    }
  }

  return {
    ...prev,
    t: prev.t + dt,
    extras: { angles, omegas } satisfies CradleExtras,
    statusText: e >= 0.99 ? '完全弹性冲量传递中' : `阻尼碰撞衰减 (e=${e.toFixed(2)})`,
    statusLevel: 'nominal',
  };
}

function extractMetrics(state: SimState, params: ParamValues): Record<string, number> {
  const L = Math.max(1.0, params.length ?? 2.4);
  const g = params.g ?? 9.8;
  const ext = (state.extras ?? createInitialState(params).extras) as CradleExtras;
  let energy = 0;
  let px = 0;
  for (let i = 0; i < 5; i++) {
    const th = ext.angles[i] ?? 0;
    const w = ext.omegas[i] ?? 0;
    energy += 0.5 * BALL_MASS * L * L * w * w + BALL_MASS * g * L * (1 - Math.cos(th));
    px += BALL_MASS * L * Math.cos(th) * w;
  }
  return {
    leftAngle: ((ext.angles[0] ?? 0) * 180) / Math.PI,
    rightAngle: ((ext.angles[4] ?? 0) * 180) / Math.PI,
    energy,
    momentumX: px,
  };
}

export const newtonsCradlePlugin: ExperimentPlugin = {
  id: 'newtons-cradle',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: (mats) => buildNewtonsCradleApparatus(mats),
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <line x1="48" y1="18" x2="172" y2="18" stroke="#334155" strokeWidth="3.5" />
      <line x1="78" y1="18" x2="48" y2="54" stroke="#64748B" strokeWidth="1.5" />
      <circle cx="48" cy="58" r="8" fill="#94A3B8" stroke="#334155" strokeWidth="1.2" />
      {[96, 112, 128, 144].map((x) => (
        <g key={x}>
          <line x1={x} y1="18" x2={x} y2="66" stroke="#64748B" strokeWidth="1.5" />
          <circle cx={x} cy="68" r="8" fill="#CBD5E1" stroke="#334155" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  ),
};
