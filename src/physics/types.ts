export type EducationStage = 'elementary' | 'middle' | 'high' | 'university';

export type BuiltinExperimentId =
  | 'lever'
  | 'buoyancy'
  | 'optics'
  | 'circuit'
  | 'projectile'
  | 'lorentz'
  | 'oscillator'
  | 'kepler'
  | 'pendulum'
  | 'collision'
  | 'incline'
  | 'induction'
  | 'waves'
  | 'gas'
  | 'prism'
  | 'ac-generator'
  | 'pulley'
  | 'newtons-cradle'
  | 'doppler'
  | 'rutherford'
  | 'quantum-well';

export type ExperimentId = BuiltinExperimentId | (string & {});

export interface ParamDef {
  key: string;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  decimals?: number;
}

export interface ExperimentPreset {
  id: string;
  name: string;
  description: string;
  values: Record<string, number>;
}

export interface MetricDef {
  key: string;
  label: string;
  symbol: string;
  unit: string;
  color: string;
  decimals: number;
  chartable?: boolean;
}

export interface ExperimentDefinition {
  id: ExperimentId;
  stage: EducationStage;
  stageLabel: string;
  gradeRange: string;
  branch: string;
  title: string;
  subtitle: string;
  formula: string;
  summary: string;
  learningObjectives: string[];
  procedureSteps: string[];
  inquiryQuestions: string[];
  parameters: ParamDef[];
  presets: ExperimentPreset[];
  metrics: MetricDef[];
  defaultCamera: {
    position: [number, number, number];
    target: [number, number, number];
  };
  sampleInterval: number;
  autoResetParams?: 'all' | string[];
  instantUpdateOnParamChange?: boolean;
}

export type ParamValues = Record<string, number>;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SimState {
  t: number;
  // Lever
  angle: number;
  angularVelocity: number;
  // Buoyancy
  blockY: number;
  blockVy: number;
  // Optics
  imageDistance: number;
  magnification: number;
  isVirtual: boolean;
  // Circuit
  electronPhase: number;
  totalHeat: number;
  // Projectile & Lorentz & Kepler
  pos: Vec3;
  vel: Vec3;
  acc: Vec3;
  trail: Vec3[];
  landed: boolean;
  maxHeight: number;
  // Oscillator
  disp: number;
  oscVel: number;
  drivePhase: number;
  // Kepler swept sectors
  sectorPoints: Vec3[];
  // Common status string
  statusText: string;
  statusLevel: 'nominal' | 'caution' | 'alert';
  // Plugin-specific custom state
  extras?: Record<string, unknown>;
}

export interface DataSample {
  t: number;
  values: Record<string, number>;
}

export interface SavedExperimentRun {
  id: string;
  experimentId: ExperimentId;
  experimentTitle: string;
  stageLabel: string;
  createdAt: string;
  params: ParamValues;
  samples: DataSample[];
  note: string;
}

export interface SyllabusRow {
  stage: EducationStage;
  stageLabel: string;
  gradeRange: string;
  coreTopics: string;
  mathTools: string;
  linkedExperimentIds: ExperimentId[];
}
