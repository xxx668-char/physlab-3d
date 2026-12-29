import type { DataSample, ParamValues } from './types';

export interface ChallengeEvalContext {
  params: ParamValues;
  metrics: Record<string, number>;
  samples: DataSample[];
}

export interface ExperimentChallenge {
  id: string;
  experimentId: string;
  titleZh: string;
  titleEn: string;
  goalZh: string;
  goalEn: string;
  hintZh: string;
  hintEn: string;
  evaluate: (ctx: ChallengeEvalContext) => {
    passed: boolean;
    statusZh: string;
    statusEn: string;
  };
}

const COMPLETED_KEY = 'physlab_completed_challenges_v1';

export const EXPERIMENT_CHALLENGES: ExperimentChallenge[] = [
  // 1. Projectile
  {
    id: 'proj-target-30m',
    experimentId: 'projectile',
    titleZh: '精准命中 30m 标靶',
    titleEn: 'Hit the 30m Target',
    goalZh: '在任意参数下令抛体水平射程落在 29–31 m 区间',
    goalEn: 'Achieve a horizontal range between 29 m and 31 m',
    hintZh: '无阻力且 h₀=0 时，射程 R = v₀²sin(2θ)/g；试着令 v₀≈17.2 m/s、θ=45°',
    hintEn: 'In vacuum at h₀=0, R = v₀²sin(2θ)/g; try v₀≈17.2 m/s and θ=45°',
    evaluate: ({ metrics }) => {
      const x = metrics.x ?? 0;
      const passed = x >= 29 && x <= 31;
      return {
        passed,
        statusZh: `当前水平位移 x = ${x.toFixed(1)} m`,
        statusEn: `Current x = ${x.toFixed(1)} m`,
      };
    },
  },
  {
    id: 'proj-drag-test',
    experimentId: 'projectile',
    titleZh: '开启空气阻力对比',
    titleEn: 'Explore Air Drag',
    goalZh: '设置空气阻力系数 c ≥ 0.03 并采样至少 15 组数据',
    goalEn: 'Set drag coefficient c ≥ 0.03 and collect ≥ 15 samples',
    hintZh: '调高阻力滑块并运行仿真观察不对称下降轨迹',
    hintEn: 'Increase the drag slider and run to observe asymmetric fall',
    evaluate: ({ params, samples }) => {
      const c = params.drag ?? 0;
      const passed = c >= 0.03 && samples.length >= 15;
      return {
        passed,
        statusZh: `c = ${c.toFixed(3)}, 采样 ${samples.length}/15`,
        statusEn: `c = ${c.toFixed(3)}, samples ${samples.length}/15`,
      };
    },
  },
  // 2. Lever
  {
    id: 'lever-exact-balance',
    experimentId: 'lever',
    titleZh: '达成零净力矩平衡',
    titleEn: 'Exact Torque Balance',
    goalZh: '令左右力矩差 |Δτ| < 0.2 N·m 且 L₁ ≠ L₂（非对称省力平衡）',
    goalEn: 'Reach |Δτ| < 0.2 N·m with asymmetric lever arms L₁ ≠ L₂',
    hintZh: '让 m₁L₁ = m₂L₂，例如 m₁=4kg, L₁=1.5m, m₂=1.5kg, L₂=4.0m',
    hintEn: 'Match m₁L₁ = m₂L₂, e.g. m₁=4kg, L₁=1.5m, m₂=1.5kg, L₂=4.0m',
    evaluate: ({ params, metrics }) => {
      const diff = Math.abs(metrics.netTorque ?? 99);
      const asym = Math.abs((params.l1 ?? 0) - (params.l2 ?? 0)) >= 0.5;
      const passed = diff < 0.2 && asym;
      return {
        passed,
        statusZh: `|Δτ| = ${diff.toFixed(2)} N·m, |L₁-L₂| = ${Math.abs((params.l1 ?? 0) - (params.l2 ?? 0)).toFixed(1)} m`,
        statusEn: `|Δτ| = ${diff.toFixed(2)} N·m`,
      };
    },
  },
  {
    id: 'lever-heavy-lift',
    experimentId: 'lever',
    titleZh: '以小博大省力撬重',
    titleEn: 'Effort-Saving Lift',
    goalZh: '左侧质量 ≥ 2× 右侧质量，同时右侧力矩 τ₂ 大于左侧力矩 τ₁',
    goalEn: 'Make m₁ ≥ 2·m₂ while right torque τ₂ exceeds left torque τ₁',
    hintZh: '直接拖动 3D 右侧砝码挂钩到最外侧长力臂刻度处',
    hintEn: 'Drag the right hanger outward on the beam to increase L₂',
    evaluate: ({ params, metrics }) => {
      const m1 = params.m1 ?? 1;
      const m2 = params.m2 ?? 1;
      const passed = m1 >= 2 * m2 && (metrics.tau2 ?? 0) > (metrics.tau1 ?? 0);
      return {
        passed,
        statusZh: `质量比 ${(m1 / Math.max(0.1, m2)).toFixed(1)}×, τ₂−τ₁ = ${((metrics.tau2 ?? 0) - (metrics.tau1 ?? 0)).toFixed(1)}`,
        statusEn: `Ratio ${(m1 / Math.max(0.1, m2)).toFixed(1)}×`,
      };
    },
  },
  // 3. Buoyancy
  {
    id: 'buoy-half-submerged',
    experimentId: 'buoyancy',
    titleZh: '半浮半沉黄金线',
    titleEn: 'Half-Submerged Float',
    goalZh: '调整物体或液体密度，使浸入体积比 η 稳定在 45%–55%',
    goalEn: 'Tune densities so submerged fraction η lies in 45%–55%',
    hintZh: '漂浮时浸入比例约等于 ρ物 / ρ液',
    hintEn: 'When floating, submerged fraction equals ρ_obj / ρ_fluid',
    evaluate: ({ metrics }) => {
      const eta = metrics.submergedPct ?? 0;
      const passed = eta >= 45 && eta <= 55;
      return {
        passed,
        statusZh: `当前浸入比例 η = ${eta.toFixed(1)}%`,
        statusEn: `Submerged η = ${eta.toFixed(1)}%`,
      };
    },
  },
  {
    id: 'buoy-float-iron',
    experimentId: 'buoyancy',
    titleZh: '让铁块浮起来',
    titleEn: 'Float Solid Iron',
    goalZh: '保持物体密度 ρ物 ≥ 7000 kg/m³ 并成功漂浮 (η < 80%)',
    goalEn: 'Keep ρ_obj ≥ 7000 kg/m³ and float it with η < 80%',
    hintZh: '提高液体密度至水银范围 (13600 kg/m³)',
    hintEn: 'Increase fluid density to mercury (~13600 kg/m³)',
    evaluate: ({ params, metrics }) => {
      const rho = params.rhoObj ?? 0;
      const eta = metrics.submergedPct ?? 100;
      const passed = rho >= 7000 && eta < 80;
      return {
        passed,
        statusZh: `ρ物 = ${rho} kg/m³, η = ${eta.toFixed(1)}%`,
        statusEn: `ρ_obj = ${rho}, η = ${eta.toFixed(1)}%`,
      };
    },
  },
  // 4. Optics
  {
    id: 'optics-equal-size',
    experimentId: 'optics',
    titleZh: '倒立等大实像 (u = 2f)',
    titleEn: '1:1 Real Image (u = 2f)',
    goalZh: '在凸透镜模式下调节物距与焦距，令放大率 |m| 落在 0.95–1.05',
    goalEn: 'In convex mode, tune u and f so |m| is between 0.95 and 1.05',
    hintZh: '当物距恰好等于二倍焦距 (u = 2f) 时成等大实像',
    hintEn: 'Set object distance u = 2f for unit magnification',
    evaluate: ({ params, metrics }) => {
      const convex = (params.lensType ?? 0) < 0.5;
      const mag = metrics.mag ?? 0;
      const passed = convex && mag >= 0.95 && mag <= 1.05;
      return {
        passed,
        statusZh: `当前 |m| = ${mag.toFixed(2)}× (${convex ? '凸透镜' : '凹透镜'})`,
        statusEn: `Current |m| = ${mag.toFixed(2)}×`,
      };
    },
  },
  {
    id: 'optics-concave-virtual',
    experimentId: 'optics',
    titleZh: '近视镜发散虚像',
    titleEn: 'Concave Virtual Image',
    goalZh: '切换至凹透镜模式并令像距 |v| 小于 1.5 dm',
    goalEn: 'Switch to concave lens mode and obtain |v| < 1.5 dm',
    hintZh: '将镜型设为 1 并把物体拖动靠近透镜',
    hintEn: 'Set lensType = 1 and drag the object closer to the lens',
    evaluate: ({ params, metrics }) => {
      const concave = (params.lensType ?? 0) >= 0.5;
      const v = metrics.v ?? 0;
      const passed = concave && v < 0 && Math.abs(v) < 1.5;
      return {
        passed,
        statusZh: concave ? `v = ${v.toFixed(2)} dm` : '尚未切换为凹透镜',
        statusEn: concave ? `v = ${v.toFixed(2)} dm` : 'Switch to concave mode',
      };
    },
  },
  // 5. Circuit
  {
    id: 'circuit-max-power',
    experimentId: 'circuit',
    titleZh: '阻抗匹配极限功率',
    titleEn: 'Maximum Power Transfer',
    goalZh: '保持开关闭合且内阻 r ≥ 1 Ω，调节电阻使 |R等 − r| ≤ 0.2 Ω',
    goalEn: 'Close switch with r ≥ 1 Ω and match |R_eq − r| ≤ 0.2 Ω',
    hintZh: '外电阻等于电源内阻时外电路输出功率达到最大',
    hintEn: 'Output power peaks when external R_eq equals internal r',
    evaluate: ({ params, metrics }) => {
      const sw = (params.switchOn ?? 0) >= 0.5;
      const rInt = params.rInternal ?? 0;
      const rEq = metrics.rEq ?? 0;
      const passed = sw && rInt >= 1 && Math.abs(rEq - rInt) <= 0.2;
      return {
        passed,
        statusZh: `R等 = ${rEq.toFixed(2)} Ω, r = ${rInt.toFixed(1)} Ω`,
        statusEn: `R_eq = ${rEq.toFixed(2)} Ω, r = ${rInt.toFixed(1)} Ω`,
      };
    },
  },
  {
    id: 'circuit-parallel-boost',
    experimentId: 'circuit',
    titleZh: '并联减阻大电流',
    titleEn: 'Parallel Current Boost',
    goalZh: '使用并联模式 (mode=2) 实现等效电阻 R等 ≤ 3.5 Ω',
    goalEn: 'Use parallel mode (mode=2) to achieve R_eq ≤ 3.5 Ω',
    hintZh: '选择“并联分流”预设或调小 R₁、R₂',
    hintEn: 'Pick the parallel preset or lower R₁ / R₂',
    evaluate: ({ params, metrics }) => {
      const isPar = Math.round(params.mode ?? 0) === 2;
      const rEq = metrics.rEq ?? 99;
      const passed = isPar && rEq <= 3.5;
      return {
        passed,
        statusZh: `${isPar ? '并联模式' : '非并联'}, R等 = ${rEq.toFixed(2)} Ω`,
        statusEn: `${isPar ? 'Parallel' : 'Not parallel'}, R_eq = ${rEq.toFixed(2)} Ω`,
      };
    },
  },
  // 6. Lorentz
  {
    id: 'lorentz-tight-circle',
    experimentId: 'lorentz',
    titleZh: '高场强紧密回旋',
    titleEn: 'Tight Cyclotron Orbit',
    goalZh: '俯仰角 α = 0° 且回旋半径 R ≤ 1.8 m',
    goalEn: 'Set pitch α = 0° and achieve cyclotron radius R ≤ 1.8 m',
    hintZh: '增大磁感应强度 B 或降低粒子入射速率 v₀',
    hintEn: 'Increase B or lower initial speed v₀',
    evaluate: ({ params, metrics }) => {
      const flat = Math.abs(params.pitch ?? 0) < 0.5;
      const r = metrics.radius ?? 99;
      const passed = flat && r > 0 && r <= 1.8;
      return {
        passed,
        statusZh: `α = ${(params.pitch ?? 0).toFixed(0)}°, R = ${r.toFixed(2)} m`,
        statusEn: `α = ${(params.pitch ?? 0).toFixed(0)}°, R = ${r.toFixed(2)} m`,
      };
    },
  },
  {
    id: 'lorentz-negative-helix',
    experimentId: 'lorentz',
    titleZh: '反物质反向螺旋',
    titleEn: 'Negative Charge Helix',
    goalZh: '将荷质比调为负值 (q/m < 0) 且俯仰角 |α| ≥ 10°',
    goalEn: 'Set negative q/m < 0 with helix pitch |α| ≥ 10°',
    hintZh: '点击“负电荷反向偏转”预设观察左手定则反转',
    hintEn: 'Choose the negative charge preset to see reversed chirality',
    evaluate: ({ params }) => {
      const qm = params.qOverM ?? 0;
      const alpha = Math.abs(params.pitch ?? 0);
      const passed = qm < 0 && alpha >= 10;
      return {
        passed,
        statusZh: `q/m = ${qm.toFixed(1)}, |α| = ${alpha.toFixed(0)}°`,
        statusEn: `q/m = ${qm.toFixed(1)}, |α| = ${alpha.toFixed(0)}°`,
      };
    },
  },
  // 7. Oscillator
  {
    id: 'osc-resonance-hit',
    experimentId: 'oscillator',
    titleZh: '触发机械共振峰',
    titleEn: 'Trigger Resonance Peak',
    goalZh: '开启驱动力 (F₀ ≥ 2 N) 并使 |ωd − ω₀| < 0.2 rad/s',
    goalEn: 'Enable drive F₀ ≥ 2 N and match |ωd − ω₀| < 0.2 rad/s',
    hintZh: '观察读数中的固有频率 ω₀，把驱动圆频率 ωd 滑到接近数值',
    hintEn: 'Check natural frequency ω₀ and match ωd closely',
    evaluate: ({ params, metrics }) => {
      const f0 = params.f0 ?? 0;
      const wd = params.wd ?? 0;
      const w0 = metrics.omega0 ?? 0;
      const passed = f0 >= 2 && Math.abs(wd - w0) < 0.2;
      return {
        passed,
        statusZh: `ωd = ${wd.toFixed(2)}, ω₀ = ${w0.toFixed(2)} rad/s`,
        statusEn: `ωd = ${wd.toFixed(2)}, ω₀ = ${w0.toFixed(2)}`,
      };
    },
  },
  {
    id: 'osc-critical-damp',
    experimentId: 'oscillator',
    titleZh: '临界阻尼精准止振',
    titleEn: 'Critical Damping',
    goalZh: '关闭外驱动 (F₀ = 0) 并将阻尼调至 c ≥ 7.5 N·s/m',
    goalEn: 'Turn off drive (F₀ = 0) and set damping c ≥ 7.5 N·s/m',
    hintZh: '选择“临界阻尼回稳”预设',
    hintEn: 'Try the critical damping preset',
    evaluate: ({ params }) => {
      const f0 = params.f0 ?? 1;
      const c = params.c ?? 0;
      const passed = f0 < 0.05 && c >= 7.5;
      return {
        passed,
        statusZh: `F₀ = ${f0.toFixed(1)} N, c = ${c.toFixed(1)}`,
        statusEn: `F₀ = ${f0.toFixed(1)} N, c = ${c.toFixed(1)}`,
      };
    },
  },
  // 8. Kepler
  {
    id: 'kepler-circle',
    experimentId: 'kepler',
    titleZh: '第一宇宙速度正圆',
    titleEn: 'Circular Orbit',
    goalZh: '调节初始速度与轨道半径使离心率 e < 0.05',
    goalEn: 'Tune v₀ and r₀ so orbital eccentricity e < 0.05',
    hintZh: '正圆速度满足 v₀ = √(GM / r₀)',
    hintEn: 'Circular velocity satisfies v₀ = √(GM / r₀)',
    evaluate: ({ metrics }) => {
      const e = metrics.ecc ?? 1;
      const passed = e < 0.05;
      return {
        passed,
        statusZh: `当前离心率 e = ${e.toFixed(3)}`,
        statusEn: `Eccentricity e = ${e.toFixed(3)}`,
      };
    },
  },
  {
    id: 'kepler-escape',
    experimentId: 'kepler',
    titleZh: '冲破引力双曲逃逸',
    titleEn: 'Hyperbolic Escape',
    goalZh: '使行星比总能量 ε > 0 进入双曲线逃逸轨道',
    goalEn: 'Raise specific energy ε > 0 for an escape trajectory',
    hintZh: '将切向速率提升至 √(2GM / r₀) 以上',
    hintEn: 'Raise v₀ above √(2GM / r₀)',
    evaluate: ({ metrics }) => {
      const eps = metrics.specEnergy ?? -1;
      const passed = eps > 0;
      return {
        passed,
        statusZh: `比总能量 ε = ${eps.toFixed(2)}`,
        statusEn: `Specific energy ε = ${eps.toFixed(2)}`,
      };
    },
  },
  // 9. Pendulum
  {
    id: 'pend-chaos-run',
    experimentId: 'pendulum',
    titleZh: '大角双摆混沌观测',
    titleEn: 'Chaotic Double Pendulum',
    goalZh: '双摆模式下初始角 |θ₁| ≥ 110° 并连续采样 ≥ 25 组',
    goalEn: 'Run double pendulum with |θ₁| ≥ 110° for ≥ 25 samples',
    hintZh: '可直接拖动 3D 上摆球到高处释放',
    hintEn: 'Drag the upper bob above horizontal to launch',
    evaluate: ({ params, samples }) => {
      const isDouble = Math.round(params.mode ?? 1) === 1;
      const ang = Math.abs(params.theta1Deg ?? 0);
      const passed = isDouble && ang >= 110 && samples.length >= 25;
      return {
        passed,
        statusZh: `|θ₁| = ${ang.toFixed(0)}°, 采样 ${samples.length}/25`,
        statusEn: `|θ₁| = ${ang.toFixed(0)}°, samples ${samples.length}/25`,
      };
    },
  },
  {
    id: 'pend-single-small',
    experimentId: 'pendulum',
    titleZh: '单摆小角等时验证',
    titleEn: 'Small-Angle Pendulum',
    goalZh: '切换单摆模式 (mode=0) 且初始释放角 |θ₁| ≤ 20°',
    goalEn: 'Switch to single pendulum (mode=0) with |θ₁| ≤ 20°',
    hintZh: '小角度下 sinθ ≈ θ，运动近似简谐振动',
    hintEn: 'Small angles approximate simple harmonic motion',
    evaluate: ({ params }) => {
      const isSingle = Math.round(params.mode ?? 1) === 0;
      const ang = Math.abs(params.theta1Deg ?? 90);
      const passed = isSingle && ang <= 20;
      return {
        passed,
        statusZh: `${isSingle ? '单摆模式' : '双摆模式'}, |θ₁| = ${ang.toFixed(0)}°`,
        statusEn: `${isSingle ? 'Single' : 'Double'}, |θ₁| = ${ang.toFixed(0)}°`,
      };
    },
  },
  // 10. Collision
  {
    id: 'col-inelastic',
    experimentId: 'collision',
    titleZh: '完全非弹性粘合',
    titleEn: 'Perfectly Inelastic Merge',
    goalZh: '设置恢复系数 e = 0 并完成采样 ≥ 20 组观察动量守恒',
    goalEn: 'Set restitution e = 0 and collect ≥ 20 samples',
    hintZh: '选择“完全非弹性粘合”预设',
    hintEn: 'Try the perfectly inelastic preset',
    evaluate: ({ params, samples }) => {
      const e = params.restitution ?? 1;
      const passed = e === 0 && samples.length >= 20;
      return {
        passed,
        statusZh: `e = ${e.toFixed(2)}, 采样 ${samples.length}/20`,
        statusEn: `e = ${e.toFixed(2)}, samples ${samples.length}/20`,
      };
    },
  },
  {
    id: 'col-2d-scatter',
    experimentId: 'collision',
    titleZh: '二维斜碰散射实验',
    titleEn: '2D Oblique Scattering',
    goalZh: '设置偏心距 b ≥ 0.30 m 且恢复系数 e ≥ 0.8',
    goalEn: 'Set impact offset b ≥ 0.30 m with e ≥ 0.8',
    hintZh: '调节偏心距滑块让两球非对心碰撞',
    hintEn: 'Increase impact offset b for a glancing blow',
    evaluate: ({ params }) => {
      const b = params.impactOffset ?? 0;
      const e = params.restitution ?? 0;
      const passed = b >= 0.3 && e >= 0.8;
      return {
        passed,
        statusZh: `b = ${b.toFixed(2)} m, e = ${e.toFixed(2)}`,
        statusEn: `b = ${b.toFixed(2)} m, e = ${e.toFixed(2)}`,
      };
    },
  },
  // 11. Incline
  {
    id: 'inc-lock',
    experimentId: 'incline',
    titleZh: '静摩擦自锁临界',
    titleEn: 'Static Friction Lock',
    goalZh: '让倾角 θ ≥ 15° 且滑块保持静止 (a = 0, v = 0)',
    goalEn: 'Keep the block locked at rest with slope angle θ ≥ 15°',
    hintZh: '增大静摩擦因数 μₛ 直至 μₛ ≥ tanθ',
    hintEn: 'Raise μₛ until μₛ ≥ tanθ',
    evaluate: ({ params, metrics }) => {
      const ang = params.angle ?? 0;
      const a = Math.abs(metrics.accel ?? 1);
      const v = Math.abs(metrics.speed ?? 1);
      const passed = ang >= 15 && a < 1e-4 && v < 1e-4;
      return {
        passed,
        statusZh: `θ = ${ang.toFixed(0)}°, a = ${a.toFixed(2)} m/s²`,
        statusEn: `θ = ${ang.toFixed(0)}°, a = ${a.toFixed(2)}`,
      };
    },
  },
  {
    id: 'inc-fast-slide',
    experimentId: 'incline',
    titleZh: '高速下滑加速度',
    titleEn: 'High-Acceleration Slide',
    goalZh: '达到下滑加速度 a ≥ 6.0 m/s²',
    goalEn: 'Achieve down-ramp acceleration a ≥ 6.0 m/s²',
    hintZh: '增大倾角 θ 并降低动摩擦因数 μₖ',
    hintEn: 'Steepen θ and reduce kinetic friction μₖ',
    evaluate: ({ metrics }) => {
      const a = metrics.accel ?? 0;
      const passed = a >= 6.0;
      return {
        passed,
        statusZh: `当前加速度 a = ${a.toFixed(2)} m/s²`,
        statusEn: `Acceleration a = ${a.toFixed(2)} m/s²`,
      };
    },
  },
  // 12. Induction
  {
    id: 'ind-peak-emf',
    experimentId: 'induction',
    titleZh: '点亮强感应峰值',
    titleEn: 'High Peak EMF',
    goalZh: '在感应过程中使电动势幅值 |ε| ≥ 6.0 V',
    goalEn: 'Generate induced EMF magnitude |ε| ≥ 6.0 V',
    hintZh: '提高线圈匝数 N、磁铁强度 B₀ 或往复频率 f',
    hintEn: 'Raise turns N, magnet strength B₀, or frequency f',
    evaluate: ({ metrics }) => {
      const emf = Math.abs(metrics.emf ?? 0);
      const passed = emf >= 6.0;
      return {
        passed,
        statusZh: `当前 |ε| = ${emf.toFixed(2)} V`,
        statusEn: `Current |ε| = ${emf.toFixed(2)} V`,
      };
    },
  },
  {
    id: 'ind-manual-drag',
    experimentId: 'induction',
    titleZh: '手动穿插磁铁模式',
    titleEn: 'Manual Magnet Drag',
    goalZh: '将频率设为 f = 0 并将磁铁移入线圈核心区域 (|x| ≤ 0.6 m)',
    goalEn: 'Set f = 0 and move the magnet into the coil center (|x| ≤ 0.6 m)',
    hintZh: '直接在 3D 视口中拖动条形磁铁进入螺线管',
    hintEn: 'Drag the 3D bar magnet directly inside the solenoid',
    evaluate: ({ params }) => {
      const manual = (params.freq ?? 1) < 0.05;
      const x = Math.abs(params.magnetPos ?? 9);
      const passed = manual && x <= 0.6;
      return {
        passed,
        statusZh: `f = ${(params.freq ?? 0).toFixed(1)} Hz, x = ${(params.magnetPos ?? 0).toFixed(1)} m`,
        statusEn: `f = ${(params.freq ?? 0).toFixed(1)} Hz, x = ${(params.magnetPos ?? 0).toFixed(1)} m`,
      };
    },
  },
  // 13. Waves
  {
    id: 'waves-wide-fringe',
    experimentId: 'waves',
    titleZh: '展宽干涉亮纹间距',
    titleEn: 'Wide Interference Fringes',
    goalZh: '双缝模式下使条纹间距 Δx ≥ 4.0 mm',
    goalEn: 'In double-slit mode, achieve fringe spacing Δx ≥ 4.0 mm',
    hintZh: '使用红光大波长、增大屏距 L 或减小双缝间距 d',
    hintEn: 'Use red wavelength, larger L, or smaller slit separation d',
    evaluate: ({ params, metrics }) => {
      const isDs = Math.round(params.mode ?? 0) === 0;
      const dx = metrics.fringeSpacing ?? 0;
      const passed = isDs && dx >= 4.0;
      return {
        passed,
        statusZh: `Δx = ${dx.toFixed(2)} mm`,
        statusEn: `Δx = ${dx.toFixed(2)} mm`,
      };
    },
  },
  {
    id: 'waves-harmonic-5',
    experimentId: 'waves',
    titleZh: '五次高次谐波驻波',
    titleEn: '5th Harmonic Standing Wave',
    goalZh: '切换至弦驻波模式 (mode=1) 并设置谐波次数 n ≥ 5',
    goalEn: 'Switch to standing wave mode (mode=1) with harmonic n ≥ 5',
    hintZh: '数一数此时红色波节与绿色波腹的数量',
    hintEn: 'Count the stationary red nodes and green antinodes',
    evaluate: ({ params }) => {
      const isSw = Math.round(params.mode ?? 0) === 1;
      const n = Math.round(params.harmonic ?? 1);
      const passed = isSw && n >= 5;
      return {
        passed,
        statusZh: `${isSw ? '驻波模式' : '双缝模式'}, n = ${n}`,
        statusEn: `${isSw ? 'Standing' : 'Double-slit'}, n = ${n}`,
      };
    },
  },
  // 14. Gas
  {
    id: 'gas-high-pressure',
    experimentId: 'gas',
    titleZh: '等温压缩突破高压',
    titleEn: 'High Pressure Compression',
    goalZh: '令气体压强 P ≥ 350 kPa 触发高压警戒',
    goalEn: 'Reach gas pressure P ≥ 350 kPa',
    hintZh: '缩小气室容积 V 或升高温度 T',
    hintEn: 'Compress volume V or heat up temperature T',
    evaluate: ({ metrics }) => {
      const p = metrics.pressure ?? 0;
      const passed = p >= 350;
      return {
        passed,
        statusZh: `当前压强 P = ${p.toFixed(1)} kPa`,
        statusEn: `Pressure P = ${p.toFixed(1)} kPa`,
      };
    },
  },
  {
    id: 'gas-fast-helium',
    experimentId: 'gas',
    titleZh: '轻气体超高速热运动',
    titleEn: 'Supersonic Helium RMS Speed',
    goalZh: '调节摩尔质量与温度使方均根速率 vrms ≥ 1500 m/s',
    goalEn: 'Tune M and T so vrms ≥ 1500 m/s',
    hintZh: '选择氦气 (M = 4 g/mol) 并升温至 400K 以上',
    hintEn: 'Use helium (M = 4 g/mol) and heat above 400 K',
    evaluate: ({ metrics }) => {
      const v = metrics.vRms ?? 0;
      const passed = v >= 1500;
      return {
        passed,
        statusZh: `当前 vrms = ${v.toFixed(0)} m/s`,
        statusEn: `Current vrms = ${v.toFixed(0)} m/s`,
      };
    },
  },
  // 15. Prism
  {
    id: 'prism-min-dev',
    experimentId: 'prism',
    titleZh: '寻获最小偏向角对称光路',
    titleEn: 'Minimum Deviation Alignment',
    goalZh: '调节入射角 θi 使总偏向角 δ 与最小偏向角 δm 之差 |δ − δm| ≤ 0.8°',
    goalEn: 'Tune θi so |δ − δm| ≤ 0.8° without triggering TIR',
    hintZh: '在默认 60° 玻璃三棱镜下将入射角滑至约 49°–51°',
    hintEn: 'For a 60° glass prism, try θi around 49°–51°',
    evaluate: ({ params, metrics }) => {
      const n = Math.max(1.01, metrics.nIndex ?? 1.5);
      const crit = metrics.critDeg ?? 41.8;
      const radI = ((params.angleInc ?? 48) * Math.PI) / 180;
      const r1Deg = (Math.asin(Math.min(0.9999, Math.sin(radI) / n)) * 180) / Math.PI;
      const r2Deg = (params.apexAngle ?? 60) - r1Deg;
      const isTir = r2Deg >= crit;
      const diff = Math.abs((metrics.deviationDeg ?? 99) - (metrics.minDevDeg ?? 0));
      const passed = !isTir && diff <= 0.8;
      return {
        passed,
        statusZh: isTir ? '当前处于全反射状态' : `|δ − δm| = ${diff.toFixed(2)}°`,
        statusEn: isTir ? 'Currently in TIR' : `|δ − δm| = ${diff.toFixed(2)}°`,
      };
    },
  },
  {
    id: 'prism-tir',
    experimentId: 'prism',
    titleZh: '触发全内反射临界角',
    titleEn: 'Trigger Total Internal Reflection',
    goalZh: '减小入射角或提高折射率，令棱镜第二面内部入射角 r₂ ≥ θc 发生全反射',
    goalEn: 'Lower θi or raise n₀ so internal angle r₂ ≥ θc triggers TIR',
    hintZh: '选择“小入射角全内反射 (TIR)”预设或调低入射角至 22° 以下',
    hintEn: 'Try the TIR preset or reduce θi below 22°',
    evaluate: ({ params, metrics }) => {
      const n = Math.max(1.01, metrics.nIndex ?? 1.5);
      const crit = metrics.critDeg ?? 41.8;
      const radI = ((params.angleInc ?? 48) * Math.PI) / 180;
      const r1Deg = (Math.asin(Math.min(0.9999, Math.sin(radI) / n)) * 180) / Math.PI;
      const r2Deg = (params.apexAngle ?? 60) - r1Deg;
      const passed = r2Deg >= crit;
      return {
        passed,
        statusZh: `r₂ = ${r2Deg.toFixed(1)}°, θc = ${crit.toFixed(1)}°`,
        statusEn: `r₂ = ${r2Deg.toFixed(1)}°, θc = ${crit.toFixed(1)}°`,
      };
    },
  },
  // 16. AC Generator
  {
    id: 'acgen-high-rms',
    experimentId: 'ac-generator',
    titleZh: '高有效值交流输出',
    titleEn: 'High RMS AC Output',
    goalZh: '提高匝数、磁感应强度或角速度，使有效电动势 Erms ≥ 80 V',
    goalEn: 'Tune N, B, A, or ω to achieve Erms ≥ 80 V',
    hintZh: '峰值电动势 Em = NBAω，有效值 Erms = Em / √2',
    hintEn: 'Peak Em = NBAω and Erms = Em / √2',
    evaluate: ({ metrics }) => {
      const rms = metrics.rmsEmf ?? 0;
      const passed = rms >= 80;
      return {
        passed,
        statusZh: `当前 Erms = ${rms.toFixed(1)} V`,
        statusEn: `Current Erms = ${rms.toFixed(1)} V`,
      };
    },
  },
  {
    id: 'acgen-quadrature-check',
    experimentId: 'ac-generator',
    titleZh: '手摇检验零磁通平面',
    titleEn: 'Manual Zero-Flux Position',
    goalZh: '进入手动模式 (ω = 0) 并将线圈旋至平行磁感线位置 (|Φ| ≤ 5 mWb)',
    goalEn: 'Set ω = 0 and rotate armature parallel to B-field (|Φ| ≤ 5 mWb)',
    hintZh: '在 3D 视口直接拖动转子至 90° 或 270° 位置',
    hintEn: 'Drag the 3D rotor to 90° or 270°',
    evaluate: ({ params, metrics }) => {
      const manual = (params.omega ?? 1) < 0.05;
      const flux = Math.abs(metrics.flux ?? 999);
      const passed = manual && flux <= 5;
      return {
        passed,
        statusZh: `${manual ? '手动模式' : '自动旋转'}, |Φ| = ${flux.toFixed(1)} mWb`,
        statusEn: `${manual ? 'Manual' : 'Auto'}, |Φ| = ${flux.toFixed(1)} mWb`,
      };
    },
  },
  // 17. Pulley
  {
    id: 'pulley-ideal-4',
    experimentId: 'pulley',
    titleZh: '四股重型高效率起吊',
    titleEn: '4-Strand Heavy Lift',
    goalZh: '使用 4 股绕绳 (n = 4) 吊起 ≥ 12 kg 重物，且机械效率 η ≥ 85%',
    goalEn: 'Use n = 4 strands to lift m ≥ 12 kg with efficiency η ≥ 85%',
    hintZh: '增大物重可提高机械效率，或选择“四股重型滑轮组”预设',
    hintEn: 'Heavier loads raise efficiency; try the 4-strand heavy preset',
    evaluate: ({ params, metrics }) => {
      const n = Math.round(params.strands ?? 1);
      const m = params.loadMass ?? 0;
      const eff = metrics.efficiency ?? 0;
      const passed = n === 4 && m >= 12 && eff >= 85;
      return {
        passed,
        statusZh: `n = ${n}, m = ${m.toFixed(1)} kg, η = ${eff.toFixed(1)}%`,
        statusEn: `n = ${n}, m = ${m.toFixed(1)} kg, η = ${eff.toFixed(1)}%`,
      };
    },
  },
  {
    id: 'pulley-ideal-100',
    experimentId: 'pulley',
    titleZh: '理想无损 100% 滑轮组',
    titleEn: 'Ideal 100% Efficiency Rig',
    goalZh: '在动滑轮模式 (n ≥ 2) 下消除自重与摩擦，令 η ≥ 99.5%',
    goalEn: 'With n ≥ 2 strands, eliminate mass and friction so η ≥ 99.5%',
    hintZh: '将动滑轮质量 m动 调为 0 kg，传动效率因子 ηf 调为 1.00',
    hintEn: 'Set pulleyMass = 0 kg and frictionEff = 1.00',
    evaluate: ({ params, metrics }) => {
      const n = Math.round(params.strands ?? 1);
      const eff = metrics.efficiency ?? 0;
      const passed = n >= 2 && eff >= 99.5;
      return {
        passed,
        statusZh: `n = ${n} 股, η = ${eff.toFixed(1)}%`,
        statusEn: `n = ${n} strands, η = ${eff.toFixed(1)}%`,
      };
    },
  },
  // 18. Newton's Cradle
  {
    id: 'cradle-two-balls',
    experimentId: 'newtons-cradle',
    titleZh: '双球弹性冲量链传递',
    titleEn: 'Two-Ball Elastic Transfer',
    goalZh: '拉起 ≥ 2 颗钢球、保持完全弹性 (e ≥ 0.98) 并运行采集 ≥ 20 组数据',
    goalEn: 'Pull ≥ 2 balls with e ≥ 0.98 and collect ≥ 20 samples',
    hintZh: '切换“双球对称传递”预设并点击运行观察右侧弹起两球',
    hintEn: 'Select the 2-ball preset and run to watch symmetric rebound',
    evaluate: ({ params, samples }) => {
      const k = Math.round(params.pullCount ?? 1);
      const e = params.restitution ?? 0;
      const passed = k >= 2 && e >= 0.98 && samples.length >= 20;
      return {
        passed,
        statusZh: `k = ${k}, e = ${e.toFixed(2)}, 采样 ${samples.length}/20`,
        statusEn: `k = ${k}, e = ${e.toFixed(2)}, samples ${samples.length}/20`,
      };
    },
  },
  {
    id: 'cradle-inelastic-decay',
    experimentId: 'newtons-cradle',
    titleZh: '观测非弹性机械能衰减',
    titleEn: 'Inelastic Energy Decay',
    goalZh: '将恢复系数调至 e ≤ 0.88 并运行采样 ≥ 20 组',
    goalEn: 'Lower restitution to e ≤ 0.88 and collect ≥ 20 samples',
    hintZh: '观察“图表”页中总机械能 E 随每次撞击阶梯下降',
    hintEn: 'Watch total energy E step down in the chart tab',
    evaluate: ({ params, samples }) => {
      const e = params.restitution ?? 1;
      const passed = e <= 0.88 && samples.length >= 20;
      return {
        passed,
        statusZh: `e = ${e.toFixed(2)}, 采样 ${samples.length}/20`,
        statusEn: `e = ${e.toFixed(2)}, samples ${samples.length}/20`,
      };
    },
  },
  // 19. Doppler
  {
    id: 'doppler-double-freq',
    experimentId: 'doppler',
    titleZh: '亚音速频率翻倍 (0.5 Mach)',
    titleEn: 'Subsonic Frequency Doubling',
    goalZh: '保持亚音速 (M < 1) 并调节声源速率，使接近频率 f+ ≥ 2·f₀',
    goalEn: 'In subsonic mode (M < 1), achieve approaching frequency f+ ≥ 2·f₀',
    hintZh: '当 vs = 0.5c 时，f+ = f₀·c/(c − 0.5c) = 2f₀',
    hintEn: 'When vs = 0.5c, approaching frequency doubles to 2f₀',
    evaluate: ({ params, metrics }) => {
      const f0 = params.emitFreq ?? 440;
      const mach = metrics.mach ?? 0;
      const fPlus = metrics.freqApproach ?? 0;
      const passed = mach < 1 && fPlus >= 2 * f0 - 0.5;
      return {
        passed,
        statusZh: `M = ${mach.toFixed(2)}, f+ = ${fPlus.toFixed(0)} Hz (目标 ≥ ${2 * f0})`,
        statusEn: `M = ${mach.toFixed(2)}, f+ = ${fPlus.toFixed(0)} Hz`,
      };
    },
  },
  {
    id: 'doppler-mach-cone',
    experimentId: 'doppler',
    titleZh: '突破音障生成 3D 马赫锥',
    titleEn: 'Supersonic 3D Mach Cone',
    goalZh: '将声源加速至 M ≥ 1.50，使马赫半锥角 α ≤ 42°',
    goalEn: 'Accelerate source to M ≥ 1.50 so Mach half-angle α ≤ 42°',
    hintZh: '选择“2倍超音速马赫锥”预设或把声源速率调至 520 m/s 以上',
    hintEn: 'Pick the 2.0 Mach preset or raise sourceSpeed above 520 m/s',
    evaluate: ({ metrics }) => {
      const mach = metrics.mach ?? 0;
      const ang = metrics.machAngleDeg ?? 90;
      const passed = mach >= 1.5 && ang <= 42;
      return {
        passed,
        statusZh: `M = ${mach.toFixed(2)}, α = ${ang.toFixed(1)}°`,
        statusEn: `M = ${mach.toFixed(2)}, α = ${ang.toFixed(1)}°`,
      };
    },
  },
  // 20. Rutherford
  {
    id: 'ruth-backscatter',
    experimentId: 'rutherford',
    titleZh: '观测 α 粒子大角背散射',
    titleEn: 'Large-Angle Backscattering',
    goalZh: '减小瞄准距 b 并运行仿真，观测到偏转角 θ ≥ 90° 的反冲轨迹',
    goalEn: 'Lower impact parameter b and observe scattering angle θ ≥ 90°',
    hintZh: '选择“近正碰大角反冲 (b=0.25)”预设并点击运行',
    hintEn: 'Select the backscatter preset (b=0.25) and run',
    evaluate: ({ metrics }) => {
      const deg = metrics.scatterDeg ?? 0;
      const passed = deg >= 90;
      return {
        passed,
        statusZh: `当前偏转角 θ = ${deg.toFixed(1)}°`,
        statusEn: `Scattering angle θ = ${deg.toFixed(1)}°`,
      };
    },
  },
  {
    id: 'ruth-match-theory',
    experimentId: 'rutherford',
    titleZh: '数值轨道校验卢瑟福公式',
    titleEn: 'Verify Rutherford Formula',
    goalZh: '完成散射飞行 (采样 ≥ 15 组) 且数值角与解析角误差 |θ − θ理| ≤ 3.0°',
    goalEn: 'Run ≥ 15 samples and match analytical angle within |θ − θ_theory| ≤ 3.0°',
    hintZh: '让默认金箔散射运行约 3 秒直至 α 粒子飞离金核区域',
    hintEn: 'Let the default gold-foil run proceed until the particle exits',
    evaluate: ({ metrics, samples }) => {
      const diff = Math.abs((metrics.scatterDeg ?? 0) - (metrics.analyticalDeg ?? 99));
      const passed = samples.length >= 15 && diff <= 3.0;
      return {
        passed,
        statusZh: `误差 |θ−θ理| = ${diff.toFixed(1)}°, 采样 ${samples.length}/15`,
        statusEn: `Error = ${diff.toFixed(1)}°, samples ${samples.length}/15`,
      };
    },
  },
  // 21. Quantum Well
  {
    id: 'qwell-high-level',
    experimentId: 'quantum-well',
    titleZh: '跃迁至高能级量子态',
    titleEn: 'High-Energy Excited State',
    goalZh: '调节主量子数 n ≥ 4 与势阱宽度 L，令本征能量 En ≥ 6.0 eV',
    goalEn: 'Set n ≥ 4 and tune well width L so eigenenergy En ≥ 6.0 eV',
    hintZh: '本征能级满足 En ∝ n² / L²，增大 n 或收窄 L 均会大幅提升能量',
    hintEn: 'Since En ∝ n² / L², increase n or narrow well width L',
    evaluate: ({ params, metrics }) => {
      const n = Math.round(params.quantumN ?? 1);
      const en = metrics.energyEv ?? 0;
      const passed = n >= 4 && en >= 6.0;
      return {
        passed,
        statusZh: `n = ${n}, En = ${en.toFixed(2)} eV`,
        statusEn: `n = ${n}, En = ${en.toFixed(2)} eV`,
      };
    },
  },
  {
    id: 'qwell-three-peaks',
    experimentId: 'quantum-well',
    titleZh: '宽势阱三波峰归一化验证',
    titleEn: 'Wide-Well n=3 Normalization',
    goalZh: '设置 n = 3（2 个内部节点）且势阱宽度 L ≥ 1.5 nm，验证 ∫|ψ|²dx = 1',
    goalEn: 'Set n = 3 (2 internal nodes) with L ≥ 1.5 nm and verify normalization',
    hintZh: '调节主量子数滑块至 3 并拉宽势阱 L ≥ 1.5 nm',
    hintEn: 'Set quantumN = 3 and widen wellWidth to at least 1.5 nm',
    evaluate: ({ params, metrics }) => {
      const n = Math.round(params.quantumN ?? 1);
      const L = params.wellWidth ?? 1.0;
      const norm = metrics.normIntegral ?? 0;
      const passed = n === 3 && L >= 1.5 && Math.abs(norm - 1) < 0.01;
      return {
        passed,
        statusZh: `n = ${n}, L = ${L.toFixed(1)} nm, ∫|ψ|² = ${norm.toFixed(4)}`,
        statusEn: `n = ${n}, L = ${L.toFixed(1)} nm, ∫|ψ|² = ${norm.toFixed(4)}`,
      };
    },
  },
];

export function getChallengesForExperiment(experimentId: string): ExperimentChallenge[] {
  return EXPERIMENT_CHALLENGES.filter((c) => c.experimentId === experimentId);
}

export function loadCompletedChallenges(): string[] {
  try {
    const raw = window.localStorage.getItem(COMPLETED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCompletedChallenges(ids: string[]): void {
  try {
    window.localStorage.setItem(COMPLETED_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}
