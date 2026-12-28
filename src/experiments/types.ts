import type * as THREE from 'three';
import type React from 'react';
import type { ExperimentDefinition, ParamValues, SimState } from '../physics/types';
import type { SharedLabMaterials } from '../scene/materials';

export interface ViewportOverlayOptions {
  showVectors?: boolean;
  showRuler?: boolean;
}

export interface DragHandleSpec {
  object: THREE.Object3D;
  cursor?: 'grab' | 'pointer';
  hint: string;
  dragPlaneNormal?: THREE.Vector3;
  dragPlanePoint?: THREE.Vector3;
  onClick?: (params: ParamValues) => Partial<ParamValues> | void;
  onDrag?: (worldPoint: THREE.Vector3, params: ParamValues) => Partial<ParamValues> | void;
  onDragState?: (worldPoint: THREE.Vector3, state: SimState, params: ParamValues) => SimState | void;
}

export interface ApparatusHandle {
  group: THREE.Group;
  update: (state: SimState, params: ParamValues) => void;
  setOverlayOptions?: (options: ViewportOverlayOptions) => void;
  captureGhostTrail?: () => boolean;
  clearGhostTrails?: () => void;
  getDragHandles?: () => DragHandleSpec[];
}

export interface ExperimentPlugin {
  id: string;
  definition: ExperimentDefinition;
  createInitialState: (params: ParamValues) => SimState;
  step: (prev: SimState, params: ParamValues, dt: number) => SimState;
  extractMetrics: (state: SimState, params: ParamValues) => Record<string, number>;
  buildApparatus: (mats: SharedLabMaterials, maxAnisotropy: number) => ApparatusHandle;
  renderDiagram?: () => React.ReactNode;
}
