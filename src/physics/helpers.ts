import type { SimState } from './types';

export const MAX_TRAIL = 260;
export const WATER_SURFACE_Y = 3.0;
export const TANK_BOTTOM_Y = 0.08;

export function getBuoyancyBlockSize(volumeLiters: number): number {
  // Visual block side length in meters scaled for clarity inside a 3.2m tall glass tank
  return Math.cbrt(volumeLiters) * 0.68;
}

export function clampDt(dtRaw: number): number {
  return Math.min(Math.max(dtRaw, 0), 0.05);
}

export function createBaseSimState(): SimState {
  return {
    t: 0,
    angle: 0,
    angularVelocity: 0,
    blockY: 2.6,
    blockVy: 0,
    imageDistance: 0,
    magnification: 0,
    isVirtual: false,
    electronPhase: 0,
    totalHeat: 0,
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    acc: { x: 0, y: 0, z: 0 },
    trail: [],
    landed: false,
    maxHeight: 0,
    disp: 1.4,
    oscVel: 0,
    drivePhase: 0,
    sectorPoints: [],
    statusText: '就绪',
    statusLevel: 'nominal',
  };
}
