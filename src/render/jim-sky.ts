import * as THREE from 'three';

/**
 * The soft studio light Jim is painted with on the app icon: a big warm window high in front of him, a cool one behind
 * each shoulder, and light bounced up off the ground under his brim. Only his own materials see it, so the job around
 * him keeps its light. `rough` softens the windows the way a duller surface would.
 */
export function jimSky(x: number, y: number, z: number, rough = 0): [number, number, number] {
  const up = 0.5 + 0.5 * y, out: [number, number, number] = [0.15 + 0.12 * up, 0.13 + 0.15 * up, 0.12 + 0.2 * up];
  const pane = (px: number, py: number, pz: number, size: number, r: number, g: number, b: number) => {
    const away = 1 - (x * px + y * py + z * pz), soft = size * 0.25 + rough * 0.7;
    const t = Math.min(1, Math.max(0, (size + soft - away) / (2 * soft))), glow = t * t * (3 - 2 * t) * (size / (size + soft * 0.8));
    out[0] += r * glow; out[1] += g * glow; out[2] += b * glow;
  };
  pane(0.42, 0.62, 0.66, 0.1, 5.2, 4.9, 4.4);
  pane(-0.86, 0.36, -0.36, 0.13, 2.2, 2.6, 3.4);
  pane(0.88, 0.3, -0.37, 0.12, 2.6, 2.5, 2.6);
  pane(0, -0.6, 0.8, 0.22, 0.5, 0.42, 0.34);
  return out;
}

let sky: THREE.DataTexture | null = null;

/** Drawn once in memory, small, and shared by every Jim; the renderer softens it for each surface itself. */
export function jimSkyTexture(): THREE.DataTexture {
  if (sky) return sky;
  const W = 128, H = 64, data = new Uint16Array(W * H * 4);
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    const lat = ((j + 0.5) / H - 0.5) * Math.PI, lon = ((i + 0.5) / W - 0.5) * 2 * Math.PI, k = (j * W + i) * 4;
    const c = jimSky(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    for (let n = 0; n < 3; n += 1) data[k + n] = THREE.DataUtils.toHalfFloat(c[n]);
    data[k + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  sky = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.magFilter = sky.minFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  return sky;
}
