import { getExperimentPlugin } from '../experiments';
import { clampDt } from './helpers';
import type { DataSample, ExperimentId, ParamValues, SimState } from './types';

export { getBuoyancyBlockSize, TANK_BOTTOM_Y, WATER_SURFACE_Y } from './helpers';

export function createInitialState(expId: ExperimentId, params: ParamValues): SimState {
  return getExperimentPlugin(expId).createInitialState(params);
}

export function stepSimulation(
  expId: ExperimentId,
  prev: SimState,
  params: ParamValues,
  dtRaw: number,
): SimState {
  const dt = clampDt(dtRaw);
  if (dt <= 0) return prev;
  return getExperimentPlugin(expId).step(prev, params, dt);
}

export function extractMetrics(
  expId: ExperimentId,
  state: SimState,
  params: ParamValues,
): Record<string, number> {
  return getExperimentPlugin(expId).extractMetrics(state, params);
}

export function createDataSample(
  expId: ExperimentId,
  state: SimState,
  params: ParamValues,
): DataSample {
  return {
    t: Number(state.t.toFixed(3)),
    values: extractMetrics(expId, state, params),
  };
}
