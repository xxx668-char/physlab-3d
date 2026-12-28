import { EXPERIMENT_MAP, getDefaultParams } from '../physics/catalog';
import { createDataSample, createInitialState, stepSimulation } from '../physics/engines';
import { ExperimentId, SavedExperimentRun } from '../physics/types';

const STORAGE_KEY = 'gewu_physics_saved_runs_v1';

function generateSeedRun(
  id: string,
  expId: ExperimentId,
  note: string,
  steps: number,
  dt: number,
): SavedExperimentRun {
  const exp = EXPERIMENT_MAP[expId];
  const params = getDefaultParams(expId);
  let state = createInitialState(expId, params);
  const samples = [createDataSample(expId, state, params)];
  for (let i = 1; i <= steps; i++) {
    state = stepSimulation(expId, state, params, dt);
    if (i % 4 === 0) {
      samples.push(createDataSample(expId, state, params));
    }
  }
  return {
    id,
    experimentId: expId,
    experimentTitle: exp.title,
    stageLabel: exp.stageLabel,
    createdAt: '2026-12-20 14:30',
    params,
    samples,
    note,
  };
}

export function loadSavedRuns(): SavedExperimentRun[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // fallback to deterministic classroom seed runs
  }
  const seeds: SavedExperimentRun[] = [
    generateSeedRun('seed-projectile', 'projectile', '示范记录：真空 48° 抛体完整弹道', 120, 0.025),
    generateSeedRun('seed-kepler', 'kepler', '示范记录：开普勒椭圆轨道角动量守恒', 100, 0.03),
  ];
  saveRuns(seeds);
  return seeds;
}

export function saveRuns(runs: SavedExperimentRun[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // ignore storage quota errors gracefully
  }
}
