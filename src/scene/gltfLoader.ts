import type * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const modelCache = new Map<string, Promise<THREE.Group | null>>();

/**
 * Loads an optional lightweight GLB laboratory apparatus asset from `public/models/`.
 * Returns `null` gracefully if absent or offline so procedural Three.js geometry renders seamlessly.
 */
export function loadOptionalLabModel(filename: string): Promise<THREE.Group | null> {
  const existing = modelCache.get(filename);
  if (existing) {
    return existing.then((scene) => (scene ? scene.clone(true) : null));
  }

  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const url = `${base}models/${filename}`;

  const req = new Promise<THREE.Group | null>((resolve) => {
    if (typeof fetch === 'undefined') {
      resolve(null);
      return;
    }
    fetch(url, { method: 'HEAD' })
      .then((res) => {
        if (!res.ok) {
          resolve(null);
          return;
        }
        loader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          () => resolve(null),
        );
      })
      .catch(() => resolve(null));
  });

  modelCache.set(filename, req);
  return req.then((scene) => (scene ? scene.clone(true) : null));
}
