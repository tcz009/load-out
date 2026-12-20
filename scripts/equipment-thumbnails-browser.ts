import * as THREE from 'three';
import { EQUIPMENT } from '../src/game/equipment';
import { instantiateEquipment } from '../src/render/equipment-models';

export type ThumbnailMap = Record<string, string>;

/**
 * Bake isometric thumbnails for the manifest chips in a developer browser. The temporary
 * WebGL context never runs in the player's game.
 */
export function renderEquipmentThumbnails(size = 160): ThumbnailMap {
  const result: ThumbnailMap = {};
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x7a93c4, 1.8);
    const key = new THREE.DirectionalLight(0xfff5df, 2.6);
    key.position.set(4, 8, 6);
    const fill = new THREE.DirectionalLight(0x68b8ff, 0.7);
    fill.position.set(-5, 2, -3);
    scene.add(hemi, key, fill);

    const dir = new THREE.Vector3(1.15, 0.95, 1.65).normalize();
    for (const def of EQUIPMENT) {
      const object = instantiateEquipment(def.id, true);
      scene.add(object);
      const box = new THREE.Box3().setFromObject(object);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(28 / 2))) * 1.1;
      camera.position.copy(sphere.center).addScaledVector(dir, distance);
      camera.lookAt(sphere.center);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      result[def.id] = canvas.toDataURL('image/png');
      scene.remove(object);
    }
  } catch {
    // Cards fall back to a bright initial badge when WebGL is unavailable.
  } finally {
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }
  return result;
}
