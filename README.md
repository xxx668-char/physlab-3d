# 格物实验室 · PhysLab 3D

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.188-000000.svg)](https://threejs.org/)
[![Pure Frontend](https://img.shields.io/badge/Backend-Zero%20Required-10B981.svg)](#)

覆盖**小学科学、初中物理、高中物理与大学物理**的开源全学段交互式 3D 物理教学仿真平台。纯前端静态运行，**无需后端或 API 密钥**，开箱支持 GitHub Pages / Vercel / Cloudflare Pages 部署与 PWA 离线安装。

An open-source, interactive **3D Physics Simulation Platform** spanning Elementary Science to University Physics. 100% client-side with zero backend required, ready for static hosting and offline PWA installation.

---

## 核心特性 / Highlights

- **21 个全学段 3D 实验（插件化架构）**
  - **小学科学**：杠杆与天平平衡、阿基米德浮力与沉浮
  - **初中物理**：凸/凹透镜成像与光路追踪、欧姆定律与串/并联直流电路、斜面滑块与摩擦力、滑轮组与机械效率
  - **高中物理**：斜抛运动与空气阻力、洛伦兹力三维螺旋轨道、单摆与双摆混沌、碰撞与动量守恒、法拉第电磁感应、三棱镜色散与全反射、交流发电机与磁场可视化、牛顿摆动量传递、多普勒效应与马赫锥
  - **大学物理**：阻尼受迫振动与共振、开普勒天体轨道与万有引力、双缝干涉与驻波、理想气体分子三维弹性碰撞、卢瑟福 α 粒子散射、一维无限深势阱量子态
- **升级 3D 视觉底座、GLSL 着色器与 Blender GLB 管线**
  - 程序化 PBR 凹凸与粗糙度贴图（胡桃木纹、拉丝钢、铸铁），重调三点摄影棚布光与全实验 3D 黄铜实验铭牌
  - 4 套自定义 GLSL 着色器（双缝水波动态干涉曲面、体积光学光束、流动磁通脉冲、太阳动态日冕）及软件 WebGL 安全降级
  - 抛体/洛伦兹/开普勒/摆/卢瑟福辉光丝带轨迹、空间哈希理想气体三维球-球弹性碰撞，以及可选 `GLTFLoader` + 可复现 Blender `bpy` 精密器材导出脚本（`scripts/blender/export_lab_models.py`）
- **3D 视口全交互拖拽与虚拟量具**
  - 全实验 Raycasting 指针直接拖拽（炮管仰角、杠杆力臂、浮力物块、光具座物体、刀闸开关、振子、摆球、碰撞偏心距、斜面倾角、磁铁、双缝接收屏、气室活塞、激光源、发电机手摇柄、滑轮拉环、牛顿摆钢球）
  - 矢量箭头开关、坐标网格/标尺/铭牌开关、**虚拟 3D 量角器与可拖拽三维坐标探针（量具）**、多色轨迹叠影对比（Ghost Mode）
  - 一键导出 **高清 PNG 截图**、**WebM 仿真录像** 与 **全屏课堂演示模式**
- **科研级数据分析与分享**
  - 时序多波形图 + 任意 **X-Y 相图 / 伏安特性图**
  - 最小二乘在线拟合（线性、二次多项式、指数、正弦，实时显示方程、$R^2$ 与 RMSE）
  - 数据中心多组历史记录叠加对比（最多 4 组），支持 CSV / JSON / Markdown 实验报告导出及 **URL 参数一键分享**
- **教学工具、国际化与可选 AI 助教**
  - 全部 21 个实验内置 **42 项探究挑战任务**（自动判定进度，`localStorage` 持久化）
  - 内置物理常量表、7 大类 SI 单位换算与常用公式速算工具箱
  - **中/英双语切换**、**深/浅主题切换**、**PWA 离线安装**
  - 可选 **BYOK / 本地 Ollama AI 物理助教**（配置仅存于浏览器本地，默认完全离线可用）

---

## 本地运行 / Quick Start

```bash
# 1. Install dependencies (Bun or npm)
bun install

# 2. Start local dev server (http://localhost:3000)
npm run dev

# 3. Type-check, run all unit tests, and build production bundle
npm run lint
npm test
npm run build
```

> **Optional subpath deploy**: set `VITE_BASE_PATH="/your-repo/"` when deploying under a GitHub Pages repository subpath.

---

## 项目结构 / Architecture

```text
src/
├── experiments/
│   ├── types.ts              # ExperimentPlugin, ApparatusHandle, DragHandleSpec
│   ├── registry.ts           # Zero-switch-case plugin registry
│   ├── index.ts              # Registers built-ins & exposes lookup helpers
│   └── builtins/             # 21 self-contained 3D experiment plugins
├── physics/
│   ├── types.ts              # Shared simulation & catalog types
│   ├── helpers.ts            # Shared state/constants helpers
│   ├── catalog.ts            # Stage metadata & full progression syllabus
│   ├── challenges.ts         # 42 interactive inquiry challenges
│   └── engines.ts            # Registry facade for simulation engines
├── scene/
│   ├── materials.ts          # Procedural PBR maps, nameplates, ribbon trails, protractor
│   ├── shaders/              # 4 custom GLSL shaders with Software WebGL fallback
│   ├── gltfLoader.ts         # Optional cached GLTFLoader with graceful fallback
│   ├── apparatusMechanics.ts # Projectile, Lever, Buoyancy, Oscillator
│   ├── apparatusFields.ts    # Optics, Circuit, Lorentz, Kepler
│   ├── apparatusExtended.ts  # Pendulum, Collision, Incline, Induction, Waves, Gas
│   └── apparatusV2.ts        # Prism, AC Generator, Pulley, Cradle, Doppler, Rutherford, Quantum Well
├── components/               # 3D viewport (+ virtual instruments), Workbench deck, XY fit, Toolbox, AI drawer
├── i18n/                     # Bilingual zh/en dictionary & context
└── utils/                    # Curve fitting, URL share, storage, export, theme, AI tutor
scripts/blender/              # Reproducible headless Blender bpy script for optional GLB assets
```

---

## 贡献与开源协议 / Contributing & License

欢迎提交 PR 新增 3D 物理实验或改进数值模型！详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

本项目基于 [MIT License](./LICENSE) 开源。
