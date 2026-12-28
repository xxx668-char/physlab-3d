import type { ExperimentRegistry } from '../registry';
import type { ExperimentPlugin } from '../types';
import { buoyancyPlugin } from './buoyancy';
import { circuitPlugin } from './circuit';
import { collisionPlugin } from './collision';
import { gasPlugin } from './gas';
import { inclinePlugin } from './incline';
import { inductionPlugin } from './induction';
import { keplerPlugin } from './kepler';
import { leverPlugin } from './lever';
import { lorentzPlugin } from './lorentz';
import { opticsPlugin } from './optics';
import { oscillatorPlugin } from './oscillator';
import { pendulumPlugin } from './pendulum';
import { projectilePlugin } from './projectile';
import { wavesPlugin } from './waves';

export const BUILTIN_PLUGINS: ExperimentPlugin[] = [
  projectilePlugin,
  leverPlugin,
  buoyancyPlugin,
  opticsPlugin,
  circuitPlugin,
  lorentzPlugin,
  oscillatorPlugin,
  keplerPlugin,
  pendulumPlugin,
  collisionPlugin,
  inclinePlugin,
  inductionPlugin,
  wavesPlugin,
  gasPlugin,
];

export function registerBuiltinExperiments(registry: ExperimentRegistry): void {
  for (const plugin of BUILTIN_PLUGINS) {
    if (!registry.has(plugin.id)) {
      registry.register(plugin);
    }
  }
}
