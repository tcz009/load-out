/**
 * Handover GLB templates for Blueprint Studio. Loaded once, after the lazy
 * Truss Master chunk opens; the procedural scene remains the fallback if a
 * file is missing, so building can never be blocked by kit art.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KIT_MODEL_URLS, type KitModelId } from './kit-bench';
import { FESTIVAL_MODEL_URLS } from '../festival/festival-kit';

const templates = new Map<KitModelId, THREE.Group>();
// Shared read-only lookup for the game's equipment renderer (no GLTFLoader import there).
(globalThis as any).__loadoutKitModels = templates;
let pending: Promise<void> | null = null;
let ready = false;

/** Normalize every handover model to a bottom-centre footprint origin in metres. */
const NORMALIZE: Partial<Record<KitModelId, { scale: number; anchor: 'center' }>> = {
  'base-plate': { scale: 0.82, anchor: 'center' },
  'low-deck-top': { scale: 1, anchor: 'center' },
  'short-deck-leg': { scale: 1, anchor: 'center' },
  'boom-mic-stand': { scale: 1, anchor: 'center' },
  'mojo-front-barrier': { scale: 1, anchor: 'center' },
  'stage-hazer': { scale: 1, anchor: 'center' },
};

/** Nozzle centre in the normalized hazer template's local space (metres). */
export const HAZER_NOZZLE_LOCAL: readonly [number, number, number] = [-0.219, 0.176, 0.006];

export function kitModel(id: KitModelId): THREE.Group | undefined {
  return templates.get(id);
}

export function kitModelsReady(): boolean {
  return ready;
}

export function kitModelIds(): KitModelId[] {
  return Object.keys(KIT_MODEL_URLS) as KitModelId[];
}

export function loadKitModels(): Promise<void> {
  if (pending) return pending;
  pending = (async () => {
    const loader = new GLTFLoader();
    const entries = [...Object.entries(KIT_MODEL_URLS), ...Object.entries(FESTIVAL_MODEL_URLS)] as Array<[KitModelId, string]>;
    await Promise.all(entries.map(async ([id, url]) => {
      try {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene;
        root.name = `kit:${id}`;
        const dims = (NORMALIZE as Record<string, { scale: number; anchor: 'center' } | undefined>)[id];
        if (dims) {
          root.scale.multiplyScalar(dims.scale);
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          if (!box.isEmpty()) {
            const centre = box.getCenter(new THREE.Vector3());
            root.position.x -= centre.x;
            root.position.z -= centre.z;
            root.position.y -= box.min.y;
          }
        }
        root.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = false;
          mesh.frustumCulled = false;
        });
        templates.set(id, root);
      } catch (error) {
        console.warn(`Blueprint kit model unavailable: ${id}`, error);
      }
    }));
    ready = true;
  })();
  return pending;
}

export function resetKitModelsForTests(): void {
  templates.clear();
  pending = null;
  ready = false;
}
