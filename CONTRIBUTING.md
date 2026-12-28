# Contributing to PhysLab 3D / 格物实验室

Thank you for contributing! PhysLab 3D uses a **plugin-based experiment registry** so adding a new 3D physics lab requires **zero edits to core UI `switch-case` blocks**.

## How to Add a New 3D Experiment Plugin

1. **Create a 3D apparatus builder** (or add to `src/scene/apparatusExtended.ts`) returning an `ApparatusHandle`:
   - `group`: root `THREE.Group`
   - `update(state, params)`: updates meshes from `SimState`
   - Optional: `setOverlayOptions`, `captureGhostTrail`, `clearGhostTrails`, `getDragHandles`
2. **Create a self-contained plugin file** at `src/experiments/builtins/<id>.tsx` implementing `ExperimentPlugin`:
   - `id`: unique slug matching `definition.id`
   - `definition`: metadata, parameters, presets, metrics, camera, `sampleInterval`, optional `autoResetParams` / `instantUpdateOnParamChange`
   - `createInitialState(params)`: initializes `SimState` using `createBaseSimState()`
   - `step(prev, params, dt)`: advances physics accurately (prefer RK4, Velocity-Verlet, or exact analytical rotation)
   - `extractMetrics(state, params)`: emits finite numeric metrics
   - `buildApparatus(mats, maxAnisotropy)`: constructs the 3D scene handle
   - `renderDiagram()`: compact SVG preview card
3. **Register the plugin** in `src/experiments/builtins/index.ts` (add it to `BUILTIN_PLUGINS`).
4. **Optional enhancements**:
   - Add English labels in `src/i18n/index.tsx` (`EXP_EN_MAP`).
   - Add 2 inquiry challenges in `src/physics/challenges.ts`.
   - Link the experiment ID in `FULL_SYLLABUS` inside `src/physics/catalog.ts`.
5. **Add conservation/accuracy tests** in `src/experiments/extended.test.ts` and update `EXPECTED_ORDER` in `src/experiments/registry.test.ts`.

## Verification Checklist

Run these commands before opening a Pull Request:

```bash
npm run lint
npm test
npm run build
```

All tests must pass and no secrets or `.env` files may be committed.
