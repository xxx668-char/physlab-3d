import React, { createContext, useContext, useMemo, useState } from 'react';
import type { ExperimentDefinition } from '../physics/types';

export type Locale = 'zh' | 'en';

const LOCALE_KEY = 'physlab_locale_v1';

const EXP_EN_MAP: Record<
  string,
  { title: string; subtitle: string; stageLabel: string; branch: string }
> = {
  projectile: {
    title: 'Projectile Motion & Drag',
    subtitle: '3D ballistic trajectory and energy conservation',
    stageLabel: 'High School',
    branch: 'Mechanics',
  },
  lever: {
    title: 'Lever & Torque Balance',
    subtitle: 'Fulcrum torque equilibrium in 3D',
    stageLabel: 'Elementary',
    branch: 'Mechanics',
  },
  buoyancy: {
    title: 'Archimedes Buoyancy Tank',
    subtitle: 'Fluid immersion dynamics and density float/sink',
    stageLabel: 'Elementary',
    branch: 'Mechanics',
  },
  optics: {
    title: 'Convex / Concave Lens Optics',
    subtitle: '3D optical bench principal ray tracing',
    stageLabel: 'Middle School',
    branch: 'Optics',
  },
  circuit: {
    title: "Ohm's Law & Series/Parallel DC",
    subtitle: '3D breadboard, charge drift & Joule heating',
    stageLabel: 'Middle School',
    branch: 'E&M',
  },
  lorentz: {
    title: 'Lorentz Force Helical Orbit',
    subtitle: 'Uniform B-field cyclotron radius & period',
    stageLabel: 'High School',
    branch: 'E&M',
  },
  oscillator: {
    title: 'Damped Driven Oscillator',
    subtitle: 'RK4 harmonic resonance & oil dashpot',
    stageLabel: 'University',
    branch: 'Waves',
  },
  kepler: {
    title: 'Kepler Orbital Mechanics',
    subtitle: 'Symplectic orrery, angular momentum & escape',
    stageLabel: 'University',
    branch: 'Astrophysics',
  },
  pendulum: {
    title: 'Single & Chaotic Double Pendulum',
    subtitle: 'Nonlinear Lagrangian pendulum chaos',
    stageLabel: 'High School',
    branch: 'Mechanics',
  },
  collision: {
    title: 'Collision & Momentum Lab',
    subtitle: '1D/2D elastic & inelastic air-track sandbox',
    stageLabel: 'High School',
    branch: 'Mechanics',
  },
  incline: {
    title: 'Inclined Plane & Friction',
    subtitle: 'Force decomposition & static friction lock',
    stageLabel: 'Middle School',
    branch: 'Mechanics',
  },
  induction: {
    title: 'Faraday EM Induction',
    subtitle: 'Solenoid flux change & bidirectional galvanometer',
    stageLabel: 'High School',
    branch: 'E&M',
  },
  waves: {
    title: 'Double-Slit & Standing Waves',
    subtitle: 'Real-time 3D wave interference & harmonics',
    stageLabel: 'University',
    branch: 'Waves',
  },
  gas: {
    title: 'Ideal Gas Kinetic Theory',
    subtitle: '3D elastic molecules & PV=nRT state equation',
    stageLabel: 'University',
    branch: 'Thermodynamics',
  },
  prism: {
    title: 'Optical Prism Dispersion & TIR',
    subtitle: 'Snell refraction, Cauchy 7-color spectrum & critical angle',
    stageLabel: 'High School',
    branch: 'Optics',
  },
  'ac-generator': {
    title: 'AC Generator & Magnetic Flux',
    subtitle: 'Rotating armature, slip rings & live sine oscilloscope',
    stageLabel: 'High School',
    branch: 'E&M',
  },
  pulley: {
    title: 'Pulley System & Efficiency',
    subtitle: 'Multi-strand mechanical advantage & dynamic rope tension',
    stageLabel: 'Middle School',
    branch: 'Mechanics',
  },
  'newtons-cradle': {
    title: "Newton's Cradle Momentum Chain",
    subtitle: '5-sphere symmetric elastic impulse & energy conservation',
    stageLabel: 'High School',
    branch: 'Mechanics',
  },
  doppler: {
    title: 'Doppler Effect & Mach Cone',
    subtitle: 'Moving acoustic wavefronts, frequency shift & shock cone',
    stageLabel: 'High School',
    branch: 'Waves',
  },
  rutherford: {
    title: 'Rutherford Alpha Scattering',
    subtitle: 'Coulomb hyperbolic orbits & large-angle backscattering',
    stageLabel: 'University',
    branch: 'Modern Physics',
  },
  'quantum-well': {
    title: '1D Infinite Quantum Well',
    subtitle: 'Complex stationary wavefunction helix & quantized levels',
    stageLabel: 'University',
    branch: 'Modern Physics',
  },
};

const DICT: Record<Locale, Record<string, string>> = {
  zh: {
    brand: '格物实验室',
    navWorkbench: '实验台',
    navCurriculum: '课程体系',
    navData: '数据中心',
    navTheory: '实验指南',
    toolboxBtn: '工具箱',
    aiTutorBtn: 'AI助教',
    exportBtn: '导出数据',
    filterByStage: '按学段筛选实验',
    stageAll: '全部',
    stageElem: '小学',
    stageMid: '初中',
    stageHigh: '高中',
    stageUni: '大学',
    totalLabsPrefix: '共',
    totalLabsSuffix: '个3D实验',
    allSyllabusLink: '全部课纲 →',
    switchLab: '切换实验',
    collapseDir: '收起目录',
    tabParams: '参数',
    tabChart: '图表',
    tabChallenges: '挑战',
    tabExport: '导出',
    chartTime: '时序波形',
    chartXY: 'X-Y 拟合',
    copyShareLink: '复制分享链接',
    shareCopied: '已复制带参数的实验分享链接',
    shareFallback: '复制受限，请从地址栏复制链接',
    presetsTitle: '典型教学预设工况',
    labNoteTitle: '实验说明',
    labHint: '提示：左键旋转、滚轮缩放、右键平移；部分器材支持 3D 直接拖拽。',
    liveMonitorTitle: '实时物理量监测表',
    challengePassed: '已达成',
    challengePending: '进行中',
    challengeHintToggle: '提示',
    challengeProgress: '已完成',
    compareOverlay: '叠加对比',
    compareLimitHint: '最多同时勾选 4 条同实验记录叠加对比',
    dataCenterTitle: '历史实验记录与多格式报告导出',
    curriculumTitle: '小学科学至大学物理 3D 交互实验体系',
    theoryBackBtn: '返回 3D 实验台',
  },
  en: {
    brand: 'PhysLab 3D',
    navWorkbench: 'Workbench',
    navCurriculum: 'Curriculum',
    navData: 'Data Center',
    navTheory: 'Lab Guide',
    toolboxBtn: 'Toolbox',
    aiTutorBtn: 'AI Tutor',
    exportBtn: 'Export',
    filterByStage: 'Filter by Stage',
    stageAll: 'All',
    stageElem: 'Elem',
    stageMid: 'Mid',
    stageHigh: 'High',
    stageUni: 'Uni',
    totalLabsPrefix: '',
    totalLabsSuffix: '3D Labs',
    allSyllabusLink: 'Syllabus →',
    switchLab: 'Labs',
    collapseDir: 'Hide',
    tabParams: 'Params',
    tabChart: 'Charts',
    tabChallenges: 'Goals',
    tabExport: 'Export',
    chartTime: 'Time Series',
    chartXY: 'X-Y Fit',
    copyShareLink: 'Share Link',
    shareCopied: 'Copied experiment share URL to clipboard',
    shareFallback: 'Clipboard unavailable; copy URL from address bar',
    presetsTitle: 'Presets',
    labNoteTitle: 'Overview',
    labHint: 'Tip: drag to orbit, scroll to zoom, right-drag to pan. Key parts support direct 3D drag.',
    liveMonitorTitle: 'Live Telemetry',
    challengePassed: 'Passed',
    challengePending: 'In Progress',
    challengeHintToggle: 'Hint',
    challengeProgress: 'Completed',
    compareOverlay: 'Compare',
    compareLimitHint: 'Select up to 4 runs from the same experiment to overlay',
    dataCenterTitle: 'Experiment Archive & Analysis Center',
    curriculumTitle: 'K–12 to University 3D Physics Curriculum',
    theoryBackBtn: 'Back to 3D Lab',
  },
};

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: string) => string;
  getExpText: (exp: ExperimentDefinition) => {
    title: string;
    subtitle: string;
    stageLabel: string;
    branch: string;
  };
}

const I18nContext = createContext<I18nContextValue | null>(null);

function loadLocale(): Locale {
  try {
    const raw = window.localStorage.getItem(LOCALE_KEY);
    return raw === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => loadLocale());

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale: () => setLocale(locale === 'zh' ? 'en' : 'zh'),
      t: (key: string) => DICT[locale][key] ?? key,
      getExpText: (exp: ExperimentDefinition) => {
        if (locale === 'en') {
          const en = EXP_EN_MAP[exp.id];
          if (en) return en;
        }
        return {
          title: exp.title,
          subtitle: exp.subtitle,
          stageLabel: exp.stageLabel,
          branch: exp.branch,
        };
      },
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
