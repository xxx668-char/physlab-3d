# PhysLab 3D · 云端 AI 并行研发任务书（聚焦 3D 物理模型与仿真）

本文档专为在云端 AI 编程助手（如 Codex / Claude Code / Gemini Jules / Cursor Cloud 等）上**按任务独立开 PR 协作开发**而编写。得益于本项目已落地的 `src/experiments/builtins/` 插件化注册架构，下面 **8 个任务彼此高度解耦**，可并行分发给不同云端 Agent。

---

## 一、所有云端 AI 必须遵守的架构约束（Guardrails）

> 复制任意单个任务给云端 AI 时，请一并附上本节约束：

1. **零循环依赖与插件规范**
   - 每个新实验必须实现 `ExperimentPlugin`（定义见 `src/experiments/types.ts`），并在 `src/experiments/builtins/<id>.tsx` 自包含实现元数据、物理引擎（`createInitialState` / `step` / `extractMetrics`）、3D 装置挂载与 SVG 简图 `renderDiagram`。
   - 新 3D 装置可放在新建文件 `src/scene/apparatus<Domain>.ts`（避免多个 PR 同时冲突修改同一个文件）。
   - 注册入口为 `src/experiments/builtins/index.ts`；类型联合在 `src/physics/types.ts`（`BuiltinExperimentId`）。
   - 依赖方向严禁回环：`physics/types` → `physics/helpers` & `scene/materials` → `experiments/types` & `experiments/registry` → `scene/apparatus*` → `experiments/builtins/*` → `experiments/index` → `components/*` & `App.tsx`。
2. **纯前端静态约束 & 零密钥**
   - 不新增后端服务、不引入 WASM 大型刚体引擎、不提交 `.env` 或任何 API 密钥。
   - 全部物理求解使用纯 TypeScript 编写，保证数值稳定性与能量/动量守恒可测。
3. **资源释放与 WebGL 兼容性**
   - 所有动态创建的 `BufferGeometry` / `Material` / `CanvasTexture` 必须能被 `disposeObject3D` 正常释放；共享材质放在 `SharedLabMaterials` 并受保护。
   - 在无 GPU 的软件 WebGL 环境下需保持可用（参考 `detectSoftwareWebGL()` 的 `transmission` 降级写法）。
4. **PR 合并前必跑验证命令**
   - `npm run lint`（`tsc --noEmit` 必须零报错）
   - `npm test`（原有 29 项测试全部通过 + 为新实验新增守恒律/解析解单测）
   - `npm run build`（生产构建退出码 0，不新增构建错误）
5. **可选同步更新清单**
   - `src/i18n/index.tsx`（补充英文 `EXP_EN_MAP`）
   - `src/physics/challenges.ts`（补充 2 项探究挑战）
   - `src/physics/catalog.ts`（将新实验 ID 挂载至 `FULL_SYLLABUS`）
   - `src/experiments/registry.test.ts`（更新 `EXPECTED_ORDER`）

---

## 二、10 个独立云端任务（按优先级推荐）

### 任务 1：3D 三棱镜色散与全反射光学台（`prism`）
- **适用学段**：高中物理 · 光学
- **新增文件**：`src/scene/apparatusOpticsExtra.ts`、`src/experiments/builtins/prism.tsx`
- **3D 模型与视觉**：
  - 精密旋转光学载物台 + 刻有角度分度环的黄铜底座 + 高透射光学玻璃等边三棱镜（支持顶角 `A` 变化实时更新棱镜截面 `ExtrudeGeometry`）。
  - 白光入射激光束进入三棱镜后分解为 7 色光谱射线（400–700 nm 精确 RGB），射出至远端接收屏显示连续色散带。
  - 在临界角附近渲染反射光束强度渐增与**全内反射（TIR）**内部折返光路。
- **物理内核**：
  - 严格斯涅尔定律 $n_1 \sin\theta_1 = n_2 \sin\theta_2$ 与柯西色散公式 $n(\lambda) = A_c + B_c / \lambda^2$。
  - 输出指标：偏向角 $\delta$、最小偏向角 $\delta_m$、当前折射率 $n(\lambda)$、全反射临界角 $\theta_c$。
- **3D 交互**：通过 `getDragHandles()` 支持直接拖动入射光源改变入射角 $\theta_i$，拖动棱镜台旋转棱镜方位。
- **验收测试**：单色光垂直/最小偏向角数值解误差 `< 1e-4`；红光折射率严格小于紫光；超过临界角时触发全反射标记。

---

### 任务 2：3D 交流发电机与通电螺线管磁场可视化（`ac-generator`）
- **适用学段**：高中物理 · 电磁学
- **新增文件**：`src/scene/apparatusElectromag.ts`、`src/experiments/builtins/acGenerator.tsx`
- **3D 模型与视觉**：
  - U 形永磁体（红 N / 蓝 S 极靴）、可高速旋转的矩形铜质线圈电枢、双铜滑环 + 石墨电刷接触组件、外接模拟示波屏（实时 `CanvasTexture` 绘制正弦波形）与发光负载灯泡。
  - 磁感线采用半透明蓝绿色 `TubeGeometry` 均匀贯穿 N→S 极间气隙，并在电枢上附着实时电流方向箭头。
- **物理内核**：
  - 法拉第交流电动势解析解 $\varepsilon(t) = N B A \omega \sin(\omega t)$，磁通量 $\Phi(t) = B A \cos(\omega t)$，实时输出有效值 $E_{\text{rms}} = E_m / \sqrt{2}$ 与瞬时电功率 $P(t) = \varepsilon^2 / R$。
  - 支持手摇模式（$\omega = 0$ 时拖动 3D 摇柄驱动转子角度）。
- **3D 交互**：支持 `getDragHandles()` 拖动摇柄旋转线圈；`captureGhostTrail()` 留存波形对比（可选）。
- **验收测试**：验证 $N, B, A, \omega$ 任一参数翻倍时峰值电动势严格翻倍；$\Phi$ 与 $\varepsilon$ 满足严格 $90^\circ$ 相位差。

---

### 任务 3：3D 滑轮组与牛顿摆（`pulley` + `newtons-cradle`）
- **适用学段**：小学科学 / 初中物理 · 力学
- **新增文件**：`src/scene/apparatusMachines.ts`、`src/experiments/builtins/pulley.tsx`、`src/experiments/builtins/newtonsCradle.tsx`
- **3D 模型与视觉**：
  - **滑轮组（`pulley`）**：金属门架 + 动/定滑轮（按承载股数 `n = 1..4` 动态生成绕绳路径与真实转动轮缘）+ 弹簧测力计拉杆 + 悬挂砝码组 + 实时拉力/重力矢量箭头。
  - **牛顿摆（`newtons-cradle`）**：胡桃木底座 + 双排镀铬弓形挂架 + 5 颗镜面不锈钢摆球与双 V 形细钢丝悬线（杜绝穿模与偏移）。
- **物理内核**：
  - 滑轮组：省力关系 $F = (G + G_{\text{动}}) / (n \cdot \eta_{\text{f}})$，机械效率 $\eta = \frac{W_{\text{有用}}}{W_{\text{总}}}$，绳端移动距离 $s = n h$。
  - 牛顿摆：多球 1D 耦合摆 + 高频子步弹性冲量传递（拉起 1/2/3 颗球释放后另一端严格对称弹起相同数量钢球，支持可调恢复系数 $e$ 演示能量衰减）。
- **3D 交互**：拖动滑轮绳端下拉提升重物；直接拖动牛顿摆最外侧 1–3 颗摆球拉高释放。
- **验收测试**：滑轮组机械效率 $\eta \in (0, 1]$ 且无额外摩擦/轻动滑轮时 $F = G / n$；牛顿摆 $e = 1$ 时总机械能与碰撞动量守恒。

---

### 任务 4：3D 多普勒效应与马赫锥声波阵面（`doppler`）
- **适用学段**：高中 / 大学物理 · 振动与波
- **新增文件**：`src/scene/apparatusWavesExtra.ts`、`src/experiments/builtins/doppler.tsx`
- **3D 模型与视觉**：
  - 移动发射源（流线型测试小车/飞行器模型）沿长导轨或自由空间运动，周期性释放半透明扩展 3D 球面/圆环波阵面（`InstancedMesh` 或环形 `TorusGeometry` 对象池，避免频繁 GC）。
  - 静止观察者麦克风探头（带实时频率变化颜色指示灯）放在轨旁。
  - 当声源速度超过波速（马赫数 $M = v_s / c > 1$）时，高亮渲染半透明圆锥形**马赫激波锥**（半锥角 $\sin\alpha = c / v_s$）。
- **物理内核**：
  - 严格多普勒频移公式 $f_{\text{obs}} = f_0 \cdot \frac{c}{c \mp v_s \cos\theta}$。
  - 实时计算接近频移、远离频移、马赫数 $M$ 与激波半锥角 $\alpha$。
- **验收测试**：$v_s = 0$ 时 $f_{\text{obs}} = f_0$；$v_s = 0.5c$ 正向接近时 $f_{\text{obs}} = 2 f_0$；超音速 $v_s = 2c$ 时 $\alpha = 30^\circ$。

---

### 任务 5：近代物理 3D 仿真 — 卢瑟福 α 散射 & 一维量子势阱（`rutherford` + `quantum-well`）
- **适用学段**：大学物理 · 近代物理
- **新增文件**：`src/scene/apparatusModern.ts`、`src/experiments/builtins/rutherford.tsx`、`src/experiments/builtins/quantumWell.tsx`
- **3D 模型与视觉**：
  - **卢瑟福 α 散射（`rutherford`）**：中心发光金原子核 + 多束不同瞄准距 `b` 的 α 粒子束同步沿双曲线轨道飞入散射，呈现少数大角度反冲奇观，外围配环形荧光探测屏高亮闪烁计数。
  - **一维无限深势阱（`quantum-well`）**：玻璃势垒夹壁 + 实时振荡的三维复波函数螺旋实/虚部丝带 $\operatorname{Re}\psi_n, \operatorname{Im}\psi_n$ + 发光概率密度曲面 $|\psi_n(x)|^2$ + 能级阶梯图 $E_n = n^2 E_1$ 与跃迁发射光子动画。
- **物理内核**：
  - 卢瑟福：Velocity-Verlet 积分库仑斥力 $\vec{a} = \frac{k q_1 q_2}{m r^3}\vec{r}$，验证解析散射角 $\tan(\theta/2) = \frac{k q_1 q_2}{2 E b}$。
  - 量子势阱：精确本征态 $\psi_n(x) = \sqrt{\frac{2}{L}}\sin\left(\frac{n\pi x}{L}\right)$，验证归一化 $\int_0^L |\psi_n(x)|^2 dx = 1$ 与能级比 $E_n / E_1 = n^2$。
- **验收测试**：卢瑟福数值散射角与解析公式误差 `< 0.5°`；量子势阱归一化积分数值误差 `< 1e-3`。

---

### 任务 6：实验室级 3D PBR 材质、光照与视觉精修
- **范围**：`src/scene/materials.ts`、`src/scene/apparatusMechanics.ts`、`src/scene/apparatusFields.ts`、`src/scene/apparatusExtended.ts`
- **目标（不修改任何物理计算逻辑）**：
  - 为木纹（`walnutWood`）、拉丝钢（`brushedSteel`）、铸铁（`darkCastIron`）生成程序化 `CanvasTexture` `bumpMap` / `roughnessMap`，提升金属高光与材质层次。
  - 为关键 3D 装置添加精致的刻度铭牌/参数标签（使用 `CanvasTexture` + `Sprite` 或贴片），受 `setOverlayOptions({ showRuler })` 控制显隐。
  - 将重点实验（抛体、双摆、洛伦兹、开普勒）的细线轨迹升级为粗细清晰、带渐变色的 `TubeGeometry` 或 `Line2` 辉光丝带（兼顾 Software WebGL 性能降级）。
  - 细调三点布光阴影与 `ACESFilmicToneMapping` 曝光度，让桌面端与移动端截屏具有博物馆级器材质感。
- **验收**：全部 29 项单元测试零改动直接通过，检查 `disposeObject3D` 无纹理/几何体内存泄漏。

---

### 任务 7：全实验 3D 直接操控与虚拟测量仪器工具箱
- **范围**：`src/scene/apparatusExtended.ts`、`src/components/PhysicsViewport3D.tsx`、`src/experiments/types.ts`
- **目标**：
  - 为尚未接入 `getDragHandles()` 的实验补齐直观 3D 拖拽：
    - `incline`：直接拖动斜面顶端调整倾角 $\theta$，或拖动滑块改变起始位置；
    - `buoyancy`：直接拖动水槽物块按入水中再松手释放观察回浮；
    - `collision`：直接拖动 A/B 两球调整初位置或偏心距 `b`；
    - `waves`：拖动接收屏调整缝屏距 `L`；
    - `gas`：直接拖动黄铜活塞实时压缩/膨胀气室容积 `V`。
  - 在 3D 视口新增可开关的 **虚拟测量工具（Virtual Instruments）**：
    - 3D 可拖动量角器（测量斜角/仰角/散射角）；
    - 3D 坐标探针（点击或拖到场景任意点读取实时 `(x, y, z)` 距离与场强估算）。
- **验收**：所有拖拽均保证在 `pointerup` / `pointercancel` / 切换实验 / 卸载时安全恢复 `OrbitControls.enabled = true`。

---

### 任务 8：理想气体真实球-球弹性碰撞与数值精度压测
- **范围**：`src/experiments/builtins/gas.tsx`、`src/experiments/stress.test.ts`
- **目标**：
  - 将 `gas` 从目前的“仅盒壁弹性反弹”升级为**基于空间哈希网格（Spatial Hash Grid）的真实三维分子-分子弹性碰撞**，保持 60 FPS 流畅度（支持 120–200 颗分子）。
  - 在 `gas` 的指标/图表中补充**瞬时速率分布统计直方图**接口（对比理论麦克斯韦-玻尔兹曼分布曲线 $f(v)$）。
  - 新增 `src/experiments/stress.test.ts` 长时稳定性压测：对全部物理引擎执行 5,000 步以上积分、参数极端上下界（`min`/`max`）和零除边界测试，确保无 `NaN`、无发散、守恒量漂移在容忍阈值内。
- **验收**：分子碰撞总动量与总平动动能严格守恒；`stress.test.ts` 全部通过。

---

### 任务 9：Blender (`bpy`) → 轻量化 GLB 精密实验室 3D 仪器管线（专为 Flowith Cloud Mac + GPT-6.3 Astra 定制）
- **背景**：Flowith 云端 Mac 原生自带 Blender 环境，结合 GPT-6.3 Astra 在 `blender` + `threejs` 组合上的强项，可用脚本程序化生成博物馆级精密实验器材。
- **范围**：`scripts/blender/*.py`、`public/models/*.glb`、`src/scene/gltfLoader.ts`、`src/scene/apparatus*.ts`
- **目标**：
  - 在 `scripts/blender/` 中编写无头 Blender Python 构建脚本（支持 `blender --background --python scripts/blender/build_<name>.py` 复现导出），输出带倒角、滚花、螺钉与干净 UV 展开的高精度仪器模型：
    - 精密游标光具座滑块与镜架（`optics` / `prism`）
    - 黄铜等臂天平底座与刀口棱镜支架（`lever`）
    - 亥姆霍兹双线圈骨架与接线柱（`lorentz` / `induction`）
    - U 形永磁体交流发电机机身与示波器外壳（`ac-generator`）
    - 光学玻璃三棱镜精密旋转载物台（`prism`）
  - 导出至 `public/models/<id>.glb`（单模型控制 `< 1.5 MB`，可启用 Draco/meshopt 压缩），并在 `src/scene/gltfLoader.ts` 封装带缓存的 `GLTFLoader` 加载器，**加载失败或离线缺失时自动回退至现有程序化 Three.js 几何体**。
- **验收**：`scripts/blender/` 脚本可重复生成 `.glb`；缺失 `.glb` 时应用零报错回退；`npm run lint`、`npm test`、`npm run build` 全部通过。

---

### 任务 10：GLSL 物理场与波动光学 Shader 视觉升级（专为 GPT-6.3 Astra Shader 强项定制）
- **范围**：`src/scene/shaders/`（新建）、`src/scene/apparatusFields.ts`、`src/scene/apparatusExtended.ts`
- **目标（不改变任何物理数值方程）**：
  - 编写轻量、无外部纹理依赖的自定义 `ShaderMaterial`：
    - **`waves` 干涉水面波纹 Shader**：用片元/顶点着色器替代 CPU 逐顶点循环，实时呈现更细腻的双缝相干涟漪、菲涅耳高光与真实波长着色。
    - **`optics` / `prism` 体积激光束 Shader**：软边缘高斯光束衰减与空气微粒发光感，在交点处呈现真实光斑辉光。
    - **`lorentz` / `induction` 流动磁感线 Shader**：沿磁感线方向平滑滚动的虚线光脉冲（流速与磁场强度 `B` / 磁通变化率挂钩）。
    - **`kepler` 恒星日冕 Fresnel Shader**：径向等离子体扰动与柔和日冕晕环。
  - 严格兼容 `detectSoftwareWebGL()`：在软件 WebGL 下自动切换低复杂度渲染路径或回退基础材质。
- **验收**：桌面 WebGL 下视觉显著提升且帧率稳定 60 FPS；软件 WebGL 降级正常；原有 29 项单元测试零改动通过。

---

## 三、可直接复制给云端 AI 的通用任务 Prompt 模板

### 模板 A：通用单任务 PR 模板

```text
请在本仓库中完成 docs/CLOUD_AI_3D_TASKS.md 中的【任务 X：<任务名>】。
要求：
1. 严格遵守文档第一节的架构约束（插件化注册、零循环依赖、纯前端无密钥、资源正确释放）。
2. 优先新建独立文件，尽量减少对已有无关文件的修改，便于多 PR 并行合并。
3. 为新增或修改的物理模型补充严格的解析解/守恒律单元测试（node:test + node:assert/strict）。
4. 完成后必须运行并确保以下三条命令全部通过：
   - npm run lint
   - npm test
   - npm run build
5. 汇报变更文件清单、物理验证误差指标及交互演示方式。
```

### 模板 B：Flowith + GPT-6.3 Astra（挂载 `gpt-6-3-astra-cases` Skill）专用启动 Prompt

```text
目标仓库：https://github.com/xxx668-char/physlab-3d
请先调用 gpt-6-3-astra-cases Skill，检索 category=3d / education 且 stack 含 threejs 或 blender 的高赞案例作为视觉、构图与材质质感参考（仅借鉴实现思路与审美，不复制他人版权素材）。
然后克隆本仓库并读取 docs/CLOUD_AI_3D_TASKS.md，按第一节架构约束完成【任务 9：Blender bpy -> GLB 精密实验室仪器管线】或【任务 10：GLSL 物理场与波动光学 Shader 升级】（或任务 1~8 中指定的一个新实验插件）。
要求：保持纯前端零密钥、缺失 GLB 时自动回退程序化几何体、兼容 detectSoftwareWebGL() 软件降级，并确保 npm run lint && npm test && npm run build 全部通过后提交 PR。
```
