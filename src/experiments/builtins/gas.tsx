import { createBaseSimState } from '../../physics/helpers';
import type { ExperimentDefinition, ParamValues, SimState } from '../../physics/types';
import { buildGasApparatus, MAX_GAS_PARTICLES } from '../../scene/apparatusExtended';
import type { ExperimentPlugin } from '../types';

const R_GAS = 8.314; // J/(mol·K)
const K_B = 1.380649e-23; // J/K

interface GasParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

interface GasExtras extends Record<string, unknown> {
  particles: GasParticle[];
  pressure: number;
}

const definition: ExperimentDefinition = {
  id: 'gas',
  stage: 'university',
  stageLabel: '大学物理',
  gradeRange: '大学一年级 · 热力学',
  branch: '热力学',
  title: '理想气体分子热运动',
  subtitle: '三维弹性气室分子碰撞、速率染色与 PV=nRT 状态方程',
  formula: 'PV = nRT,   vrms = √(3RT / M),   Ēk = (3/2) kBT',
  summary:
    '在可压缩活塞 3D 玻璃气室中模拟最多 120 颗理想气体分子的弹性热运动，粒子颜色随速率从冷蓝渐变为炽红，实时校验 PV/T 守恒量与方均根速率关系。',
  learningObjectives: [
    '从微观分子碰撞视角理解温度与平均平动动能的统计本质 Ēk = (3/2)kBT',
    '定量验证玻意耳定律（等温压缩）、查理定律（等容升温）及 PV/T = nR',
    '比较轻气体（如氦气）与重气体（如氮气、二氧化碳）在同温下的方均根速率差异',
  ],
  procedureSteps: [
    '运行默认常温氮气 (300K) 预设，观察模拟压力表读数与 PV/T 守恒值。',
    '将温度 T 升至 750K 或将摩尔质量降至 4 g/mol（氦气），观察分子整体偏红且速率剧增。',
    '保持温度不变，缩小容器体积 V 从 6.0L 压缩至 2.4L，记录压强 P 的反比例升高。',
  ],
  inquiryQuestions: [
    '在相同温度下，氢气和氧气的平均分子平动动能相同吗？它们的方均根速率呢？',
    '为什么绝热快速压缩活塞会使容器内气体温度显著升高？',
  ],
  parameters: [
    { key: 'tempK', label: '热力学温度', symbol: 'T', unit: 'K', min: 100, max: 900, step: 10, defaultValue: 300, decimals: 0 },
    { key: 'volumeBox', label: '气室容积', symbol: 'V', unit: 'L', min: 2.0, max: 8.0, step: 0.2, defaultValue: 4.5, decimals: 1 },
    { key: 'particleCount', label: '分子数样本', symbol: 'N', unit: '颗', min: 20, max: 120, step: 5, defaultValue: 60, decimals: 0 },
    { key: 'molarMass', label: '摩尔质量', symbol: 'M', unit: 'g/mol', min: 4, max: 44, step: 2, defaultValue: 28, decimals: 0 },
  ],
  presets: [
    { id: 'n2-room', name: '常温氮气 (300K, N₂)', description: '标准室温气体热运动与压力平衡', values: { tempK: 300, volumeBox: 4.5, particleCount: 60, molarMass: 28 } },
    { id: 'he-hot', name: '高温氦气高速运动 (750K)', description: '高温低分子量引发剧烈高速碰撞', values: { tempK: 750, volumeBox: 4.5, particleCount: 60, molarMass: 4 } },
    { id: 'compressed', name: '等温压缩高压测试 (V=2.2L)', description: '减小容积使压强 P 成倍攀升', values: { tempK: 300, volumeBox: 2.2, particleCount: 60, molarMass: 28 } },
  ],
  metrics: [
    { key: 'pressure', label: '气体压强', symbol: 'P', unit: 'kPa', color: '#2563EB', decimals: 1, chartable: true },
    { key: 'vRms', label: '方均根速率', symbol: 'vrms', unit: 'm/s', color: '#059669', decimals: 1, chartable: true },
    { key: 'avgEk', label: '平均平动动能', symbol: 'Ēk', unit: '10⁻²¹J', color: '#D97706', decimals: 2, chartable: true },
    { key: 'pvOverT', label: 'PV/T 守恒量', symbol: 'PV/T', unit: 'J/K', color: '#7C3AED', decimals: 3, chartable: false },
  ],
  defaultCamera: { position: [0.5, 4.6, 10.6], target: [0, 1.8, 0] },
  sampleInterval: 0.08,
  autoResetParams: ['particleCount'],
};

function computeThermo(params: ParamValues) {
  const T = Math.max(50, params.tempK ?? 300);
  const V = Math.max(0.5, params.volumeBox ?? 4.5); // L
  const count = Math.max(10, Math.min(MAX_GAS_PARTICLES, Math.round(params.particleCount ?? 60)));
  const M = Math.max(1, params.molarMass ?? 28) * 1e-3; // kg/mol
  const n = (count / 60) * 0.2; // mol scaled linearly with sample count
  // Since V is in L (1e-3 m^3), n*R*T / V gives kPa directly
  const pressure = (n * R_GAS * T) / V;
  const vRms = Math.sqrt((3 * R_GAS * T) / M);
  const avgEk = 1.5 * K_B * T * 1e21;
  const pvOverT = (pressure * V) / T;
  return { T, V, count, vRms, pressure, avgEk, pvOverT };
}

function getBoxBounds(vol: number) {
  const boxW = 2.0 + ((Math.max(2.0, Math.min(8.0, vol)) - 2.0) / 6.0) * 4.4;
  return { halfX: boxW / 2 - 0.14, minY: 0.4, maxY: 3.1, halfZ: 1.35 };
}

// Deterministic seeded LCG so tests and initial state are reproducible
function createSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createInitialState(params: ParamValues): SimState {
  const base = createBaseSimState();
  const thermo = computeThermo(params);
  const bounds = getBoxBounds(thermo.V);
  const rand = createSeededRand(20261228 + thermo.count);
  const visSpeedBase = Math.max(0.8, Math.min(6.8, thermo.vRms / 150));

  const particles: GasParticle[] = [];
  for (let i = 0; i < thermo.count; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const sp = visSpeedBase * (0.55 + rand() * 0.9);
    particles.push({
      x: (rand() * 2 - 1) * bounds.halfX,
      y: bounds.minY + rand() * (bounds.maxY - bounds.minY),
      z: (rand() * 2 - 1) * bounds.halfZ,
      vx: sp * Math.sin(phi) * Math.cos(theta),
      vy: sp * Math.cos(phi),
      vz: sp * Math.sin(phi) * Math.sin(theta),
    });
  }

  base.extras = { particles, pressure: thermo.pressure } satisfies GasExtras;
  base.statusText = `理想气体平衡 (${thermo.T}K)`;
  return base;
}

function step(prev: SimState, params: ParamValues, dt: number): SimState {
  const thermo = computeThermo(params);
  const bounds = getBoxBounds(thermo.V);
  const prevExt = (prev.extras ?? createInitialState(params).extras) as GasExtras;
  const targetVisSpeed = Math.max(0.8, Math.min(6.8, thermo.vRms / 150));

  // Measure current RMS visual speed to gently rescale when T or M changes
  let sumSq = 0;
  for (const p of prevExt.particles) {
    sumSq += p.vx * p.vx + p.vy * p.vy + p.vz * p.vz;
  }
  const curRms = Math.sqrt(sumSq / Math.max(1, prevExt.particles.length));
  const rescale = curRms > 0.05 ? targetVisSpeed / curRms : 1;

  const nextParticles: GasParticle[] = prevExt.particles.map((p) => {
    let vx = p.vx * rescale;
    let vy = p.vy * rescale;
    let vz = p.vz * rescale;
    let x = p.x + vx * dt;
    let y = p.y + vy * dt;
    let z = p.z + vz * dt;

    if (x > bounds.halfX) {
      x = bounds.halfX;
      vx = -Math.abs(vx);
    } else if (x < -bounds.halfX) {
      x = -bounds.halfX;
      vx = Math.abs(vx);
    }
    if (y > bounds.maxY) {
      y = bounds.maxY;
      vy = -Math.abs(vy);
    } else if (y < bounds.minY) {
      y = bounds.minY;
      vy = Math.abs(vy);
    }
    if (z > bounds.halfZ) {
      z = bounds.halfZ;
      vz = -Math.abs(vz);
    } else if (z < -bounds.halfZ) {
      z = -bounds.halfZ;
      vz = Math.abs(vz);
    }

    return { x, y, z, vx, vy, vz };
  });

  return {
    ...prev,
    t: prev.t + dt,
    extras: { particles: nextParticles, pressure: thermo.pressure } satisfies GasExtras,
    statusText:
      thermo.pressure > 350
        ? '高压警戒状态'
        : `热平衡 (P=${thermo.pressure.toFixed(0)} kPa)`,
    statusLevel: thermo.pressure > 350 ? 'alert' : 'nominal',
  };
}

function extractMetrics(_state: SimState, params: ParamValues): Record<string, number> {
  const thermo = computeThermo(params);
  return {
    pressure: thermo.pressure,
    vRms: thermo.vRms,
    avgEk: thermo.avgEk,
    pvOverT: thermo.pvOverT,
  };
}

export const gasPlugin: ExperimentPlugin = {
  id: 'gas',
  definition,
  createInitialState,
  step,
  extractMetrics,
  buildApparatus: buildGasApparatus,
  renderDiagram: () => (
    <svg viewBox="0 0 220 96" className="w-full h-24" aria-hidden="true">
      <rect x="44" y="20" width="114" height="56" rx="2" fill="#F8FAFC" stroke="#475569" strokeWidth="2" />
      <rect x="158" y="20" width="12" height="56" fill="#D4A44A" />
      <line x1="170" y1="48" x2="198" y2="48" stroke="#64748B" strokeWidth="4" />
      <circle cx="72" cy="36" r="4.5" fill="#2563EB" />
      <circle cx="104" cy="54" r="4.5" fill="#EF4444" />
      <circle cx="128" cy="34" r="4.5" fill="#F59E0B" />
      <circle cx="84" cy="64" r="4.5" fill="#06B6D4" />
      <circle cx="138" cy="62" r="4.5" fill="#3B82F6" />
    </svg>
  ),
};
