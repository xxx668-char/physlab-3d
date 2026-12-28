# 格物实验室 · PhysLab 3D

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.188-000000.svg)](https://threejs.org/)
[![Pure Frontend](https://img.shields.io/badge/Backend-Zero%20Required-10B981.svg)](#)

覆盖**小学科学、初中物理、高中物理与大学物理**的开源全学段交互式 3D 物理教学仿真平台。纯前端静态运行，**无需后端或 API 密钥**，开箱支持 GitHub Pages / Vercel / Cloudflare Pages 部署与 PWA 离线安装。

An open-source, interactive **3D Physics Simulation Platform** spanning Elementary Science to University Physics. 100% client-side with zero backend required, ready for static hosting and offline PWA installation.

---

## 核心特性 / Highlights

- **14 个全学段 3D 实验（插件化架构）**
  - **小学科学**：杠杆与天平平衡、阿基米德浮力与沉浮
  - **初中物理**：凸/凹透镜成像与光路追踪、欧姆定律与串/并联直流电路、斜面滑块与摩擦力
  - **高中物理**：斜抛运动与空气阻力、洛伦兹力三维螺旋轨道、单摆与双摆混沌、碰撞与动量守恒、法拉第电磁感应
  - **大学物理**：阻尼受迫振动与共振、开普勒天体轨道与万有引力、双缝干涉与驻波、理想气体分子热运动
- **3D 视口直接交互与工具箱**
  - Raycasting 指针直接拖拽（炮管仰角、杠杆力臂挂钩、振子位移、光具座物体、刀闸开关、摆球释放角、条形磁铁）
  - 矢量箭头开关、坐标网格/标尺开关、多色轨迹叠影对比（Ghost Mode）
  - 一键导出 **高清 PNG 截图**、**WebM 仿真录像** 与 **全屏课堂演示模式**
- **科研级数据分析与分享**
  - 时序多波形图 + 任意 **X-Y 相图 / 伏安特性图**
  - 最小二乘在线拟合（线性、二次多项式、指数、正弦，实时显示方程、$R^2$ 与 RMSE）
  - 数据中心多组历史记录叠加对比（最多 4 组），支持 CSV / JSON / Markdown 实验报告导出及 **URL 参数一键分享**
- **教学工具、国际化与可选 AI 助教**
  - 全部 14 个实验内置 **28 项探究挑战任务**（自动判定进度，`localStorage` 持久化）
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
│   └── builtins/             # 14 self-contained 3D experiment plugins
├── physics/
│   ├── types.ts              # Shared simulation & catalog types
│   ├── helpers.ts            # Shared state/constants helpers
│   ├── catalog.ts            # Stage metadata & full progression syllabus
│   ├── challenges.ts         # 28 interactive inquiry challenges
│   └── engines.ts            # Registry facade for simulation engines
├── scene/
│   ├── materials.ts          # Shared PBR materials, textures, GhostTrailManager
│   ├── apparatusMechanics.ts # Projectile, Lever, Buoyancy, Oscillator
│   ├── apparatusFields.ts    # Optics, Circuit, Lorentz, Kepler
│   └── apparatusExtended.ts  # Pendulum, Collision, Incline, Induction, Waves, Gas
├── components/               # 3D viewport, Workbench deck, XY fit chart, Toolbox, AI drawer
├── i18n/                     # Bilingual zh/en dictionary & context
└── utils/                    # Curve fitting, URL share, storage, export, theme, AI tutor
```

---

## 贡献与开源协议 / Contributing & License

欢迎提交 PR 新增 3D 物理实验或改进数值模型！详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

本项目基于 [MIT License](./LICENSE) 开源。
