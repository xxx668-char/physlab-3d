import type { ExperimentDefinition, ParamValues } from '../physics/types';
import type { ExperimentPlugin } from './types';

export interface ExperimentRegistry {
  register: (plugin: ExperimentPlugin) => void;
  get: (id: string) => ExperimentPlugin | undefined;
  getOrThrow: (id: string) => ExperimentPlugin;
  has: (id: string) => boolean;
  list: () => ExperimentPlugin[];
  listDefinitions: () => ExperimentDefinition[];
  getDefinitionMap: () => Record<string, ExperimentDefinition>;
  getDefaultParams: (id: string) => ParamValues;
}

export function createExperimentRegistry(): ExperimentRegistry {
  const plugins = new Map<string, ExperimentPlugin>();

  const register = (plugin: ExperimentPlugin): void => {
    if (plugin.id !== plugin.definition.id) {
      throw new Error(
        `Experiment plugin id mismatch: plugin.id="${plugin.id}" vs definition.id="${plugin.definition.id}"`,
      );
    }
    if (plugins.has(plugin.id)) {
      throw new Error(`Duplicate experiment plugin registration: "${plugin.id}"`);
    }
    plugins.set(plugin.id, plugin);
  };

  const get = (id: string): ExperimentPlugin | undefined => plugins.get(id);

  const getOrThrow = (id: string): ExperimentPlugin => {
    const plugin = plugins.get(id);
    if (!plugin) {
      throw new Error(`Unknown experiment plugin: "${id}"`);
    }
    return plugin;
  };

  const has = (id: string): boolean => plugins.has(id);

  const list = (): ExperimentPlugin[] => Array.from(plugins.values());

  const listDefinitions = (): ExperimentDefinition[] => list().map((p) => p.definition);

  const getDefinitionMap = (): Record<string, ExperimentDefinition> => {
    const map: Record<string, ExperimentDefinition> = {};
    for (const plugin of plugins.values()) {
      map[plugin.id] = plugin.definition;
    }
    return map;
  };

  const getDefaultParams = (id: string): ParamValues => {
    const plugin = getOrThrow(id);
    const out: ParamValues = {};
    for (const param of plugin.definition.parameters) {
      out[param.key] = param.defaultValue;
    }
    return out;
  };

  return {
    register,
    get,
    getOrThrow,
    has,
    list,
    listDefinitions,
    getDefinitionMap,
    getDefaultParams,
  };
}

export const experimentRegistry = createExperimentRegistry();
