import type { ExperimentRegistry } from '../registry';
import type { ExperimentPlugin } from '../types';
import { acGeneratorPlugin } from './acGenerator';
import { buoyancyPlugin } from './buoyancy';
import { circuitPlugin } from './circuit';
import { collisionPlugin } from './collision';
import { dopplerPlugin } from './doppler';
import { gasPlugin } from './gas';
import { inclinePlugin } from './incline';
import { inductionPlugin } from './induction';
import { keplerPlugin } from './kepler';
import { leverPlugin } from './lever';
import { lorentzPlugin } from './lorentz';
import { newtonsCradlePlugin } from './newtonsCradle';
import { opticsPlugin } from './optics';
import { oscillatorPlugin } from './oscillator';
import { pendulumPlugin } from './pendulum';
import { prismPlugin } from './prism';
import { projectilePlugin } from './projectile';
import { pulleyPlugin } from './pulley';
import { quantumWellPlugin } from './quantumWell';
import { rutherfordPlugin } from './rutherford';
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
  prismPlugin,
  acGeneratorPlugin,
  pulleyPlugin,
  newtonsCradlePlugin,
  dopplerPlugin,
  rutherfordPlugin,
  quantumWellPlugin,
];

export function registerBuiltinExperiments(registry: ExperimentRegistry): void {
  for (const plugin of BUILTIN_PLUGINS) {
    if (!registry.has(plugin.id)) {
      registry.register(plugin);
    }
  }
}
