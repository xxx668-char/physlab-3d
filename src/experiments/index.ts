import type { ExperimentDefinition, ParamValues } from '../physics/types';
import { BUILTIN_PLUGINS, registerBuiltinExperiments } from './builtins';
import { createExperimentRegistry, experimentRegistry } from './registry';
import type { ExperimentRegistry } from './registry';
import type {
  ApparatusHandle,
  DragHandleSpec,
  ExperimentPlugin,
  ViewportOverlayOptions,
} from './types';

registerBuiltinExperiments(experimentRegistry);

export function getExperimentPlugin(id: string): ExperimentPlugin {
  return experimentRegistry.getOrThrow(id);
}

export const EXPERIMENTS: ExperimentDefinition[] = experimentRegistry.listDefinitions();

export const EXPERIMENT_MAP: Record<string, ExperimentDefinition> =
  experimentRegistry.getDefinitionMap();

export function getDefaultParams(id: string): ParamValues {
  return experimentRegistry.getDefaultParams(id);
}

export { BUILTIN_PLUGINS, createExperimentRegistry, experimentRegistry };
export type {
  ApparatusHandle,
  DragHandleSpec,
  ExperimentPlugin,
  ExperimentRegistry,
  ViewportOverlayOptions,
};
