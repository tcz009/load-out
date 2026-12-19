import * as THREE from 'three';

export const EQUIPMENT_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.58,
  metalness: 0.08,
});

export const GHOST_OK_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x54e36a,
  transparent: true,
  opacity: 0.48,
  roughness: 0.35,
  metalness: 0,
  depthWrite: false,
  emissive: 0x1e9d43,
  emissiveIntensity: 0.4,
});

export const GHOST_BAD_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xff4d61,
  transparent: true,
  opacity: 0.52,
  roughness: 0.35,
  metalness: 0,
  depthWrite: false,
  emissive: 0xc11828,
  emissiveIntensity: 0.45,
});

/** Placement outlines: solid lime for a legal drop, dashed red for a blocked one. */
export const GHOST_OK_OUTLINE = new THREE.LineBasicMaterial({
  color: 0xc9ff32,
  transparent: true,
  opacity: 1,
  depthWrite: false,
  depthTest: false,
  toneMapped: false,
});

export const GHOST_BAD_OUTLINE = new THREE.LineDashedMaterial({
  color: 0xff7080,
  transparent: true,
  opacity: 1,
  depthWrite: false,
  depthTest: false,
  toneMapped: false,
  dashSize: 0.22,
  gapSize: 0.12,
});

export const LABEL_MATERIAL_CACHE = new Map<string, THREE.MeshBasicMaterial>();

export function hexToRgb(hex: string): [number, number, number] {
  const color = new THREE.Color(hex);
  return [color.r, color.g, color.b];
}

export function vary(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, THREE.MathUtils.clamp(hsl.s, 0, 1), THREE.MathUtils.clamp(hsl.l + amount, 0, 1));
  return `#${c.getHexString()}`;
}

export function labelMaterial(text: string, background: string, foreground: string): THREE.MeshBasicMaterial {
  const key = `${text}|${background}|${foreground}`;
  const existing = LABEL_MATERIAL_CACHE.get(key);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallback = new THREE.MeshBasicMaterial({ color: foreground });
    LABEL_MATERIAL_CACHE.set(key, fallback);
    return fallback;
  }
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(8, 16, 240, 96, 18);
  ctx.fill();
  ctx.strokeStyle = foreground;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(14, 22, 228, 84, 14);
  ctx.stroke();
  ctx.fillStyle = foreground;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = text.length > 10 ? 34 : text.length > 7 ? 42 : 54;
  ctx.font = `900 ${fontSize}px "Arial Rounded MT Bold", "Arial Black", Arial, sans-serif`;
  ctx.fillText(text, 128, 67, 212);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  LABEL_MATERIAL_CACHE.set(key, mat);
  return mat;
}

export const VEHICLE_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.48,
  metalness: 0.08,
  side: THREE.DoubleSide,
});
