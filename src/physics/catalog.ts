import type { EducationStage, SyllabusRow } from './types';

export { EXPERIMENTS, EXPERIMENT_MAP, getDefaultParams } from '../experiments';

export const STAGE_META: Record<
  EducationStage,
  { label: string; gradeRange: string; order: number; description: string }
> = {
  elementary: {
    label: '小学科学',
    gradeRange: '1–6年级',
    order: 1,
    description: '建立质量、重力、杠杆与浮力的直观物理感知',
  },
  middle: {
    label: '初中物理',
    gradeRange: '7–9年级',
    order: 2,
    description: '掌握几何光学成像规律与经典直流电路定量分析',
  },
  high: {
    label: '高中物理',
    gradeRange: '10–12年级',
    order: 3,
    description: '深入牛顿抛体动力学与带电粒子电磁场运动建模',
  },
  university: {
    label: '大学物理',
    gradeRange: '本科理工',
    order: 4,
    description: '微积分驱动的受迫阻尼微分方程与开普勒天体力学',
  },
};

export const FULL_SYLLABUS: SyllabusRow[] = [
  {
    stage: 'elementary',
    stageLabel: '小学科学',
    gradeRange: '1–6年级',
    coreTopics: '简单机械（杠杆/滑轮）、物体沉浮与浮力、热胀冷缩、光沿直线传播、磁铁南北极',
    mathTools: '比例直觉、乘法平衡关系、基础数据表格记录',
    linkedExperimentIds: ['lever', 'buoyancy'],
  },
  {
    stage: 'middle',
    stageLabel: '初中物理',
    gradeRange: '7–9年级',
    coreTopics: '凸/凹透镜成像规律、斜面摩擦与滑轮组机械效率、欧姆定律与串并联电路、电功率与焦耳定律',
    mathTools: '一元一次方程、反比例与正比例函数图像、控制变量法实验设计',
    linkedExperimentIds: ['optics', 'circuit', 'incline', 'pulley'],
  },
  {
    stage: 'high',
    stageLabel: '高中物理',
    gradeRange: '10–12年级',
    coreTopics: '抛体与圆周运动、单摆/双摆与牛顿摆、动量守恒碰撞、三棱镜色散、多普勒效应、洛伦兹力与交流发电',
    mathTools: '矢量正交分解、三角函数、守恒律建模、数值拟合误差分析',
    linkedExperimentIds: [
      'projectile',
      'lorentz',
      'pendulum',
      'collision',
      'induction',
      'prism',
      'ac-generator',
      'newtons-cradle',
      'doppler',
    ],
  },
  {
    stage: 'university',
    stageLabel: '大学物理',
    gradeRange: '本科理工',
    coreTopics: '阻尼与受迫共振、天体开普勒力学、双缝干涉与驻波、理想气体分子碰撞、卢瑟福散射与一维量子势阱',
    mathTools: '常微分方程 (ODE)、矢量叉积、辛数值积分、统计热力学与薛定谔定态波函数',
    linkedExperimentIds: ['oscillator', 'kepler', 'waves', 'gas', 'rutherford', 'quantum-well'],
  },
];
