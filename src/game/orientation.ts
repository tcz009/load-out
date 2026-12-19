import type { EquipmentDef, UpAxis, Vec3, Yaw } from './types';

export interface Orientation {
  up: UpAxis;
  yaw: Yaw;
  dims: Vec3;
}

export interface OrientationOption extends Orientation {
  key: string;
}

export function allowedUps(def: EquipmentDef): UpAxis[] {
  if (def.rotation === 'tip') return [1, 0, 2];
  // Flip poses: wheels-up (top), on its side (loose floor), wheels-down locked (base).
  if (def.rotation === 'flip') return [3, 0, 1];
  return [1];
}

export function allowedYaws(def: EquipmentDef): Yaw[] {
  return def.rotation === 'none' ? [0] : [0, 1, 2, 3];
}

export function dimsFor(up: UpAxis, yaw: Yaw, base: Vec3): Vec3 {
  // Which local axis is vertical, before the yaw turn.
  let ex: number;
  let ey: number;
  let ez: number;
  if (up === 1 || up === 3) {
    // Inverted upright has the same footprint; only the rendering changes.
    [ex, ey, ez] = base;
  } else if (up === 0) {
    // Roll the long/local-x axis upright.
    ex = base[1];
    ey = base[0];
    ez = base[2];
  } else {
    // Stand the local-z axis upright.
    ex = base[0];
    ey = base[2];
    ez = base[1];
  }
  return yaw % 2 === 0 ? [ex, ey, ez] : [ez, ey, ex];
}

export function pieceDims(def: EquipmentDef, up: UpAxis, yaw: Yaw): Vec3 {
  return dimsFor(up, yaw, def.dims);
}

export function orientationAllowed(def: EquipmentDef, up: UpAxis, yaw: Yaw): boolean {
  return allowedUps(def).includes(up) && allowedYaws(def).includes(yaw);
}

export function orientationKey(up: UpAxis, yaw: Yaw): string {
  return `${up}:${yaw}`;
}

export function parseOrientationKey(key: string): { up: UpAxis; yaw: Yaw } {
  const [upRaw, yawRaw] = key.split(':');
  return { up: Number(upRaw) as UpAxis, yaw: Number(yawRaw) as Yaw };
}

/** Distinct dimensions only — ideal for a placement search. */
export function orientationOptions(def: EquipmentDef): OrientationOption[] {
  const seen = new Set<string>();
  const result: OrientationOption[] = [];
  for (const up of allowedUps(def)) {
    for (const yaw of allowedYaws(def)) {
      const dims = pieceDims(def, up, yaw);
      const dimKey = def.rotation === 'flip' ? `${up}:${yaw}:${dims.join('x')}` : dims.join('x');
      if (seen.has(dimKey)) continue;
      seen.add(dimKey);
      result.push({ up, yaw, dims, key: orientationKey(up, yaw) });
    }
  }
  return result;
}

export function nextYaw(def: EquipmentDef, yaw: Yaw): Yaw {
  return def.rotation === 'none' ? 0 : (((yaw + 1) % 4) as Yaw);
}

/** Cycles to the next upright axis, keeping a sensible yaw. */
export function nextUp(def: EquipmentDef, up: UpAxis, yaw: Yaw): { up: UpAxis; yaw: Yaw } {
  const ups = allowedUps(def);
  if (ups.length === 1) return { up, yaw };
  const next = ups[(ups.indexOf(up) + 1) % ups.length];
  return { up: next, yaw };
}

export function describeOrientation(up: UpAxis, yaw: Yaw): string {
  const upWord = up === 1 ? 'flat' : up === 0 ? 'on its side' : up === 2 ? 'stood up' : 'upside down';
  return `${upWord}, ${yaw * 90} degrees`;
}

type Quat = [number, number, number, number];

function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/**
 * Axis-aligned rotation for rendering: first stand the chosen local axis upright,
 * then spin about world Y. Returned as [x, y, z, w] for a Three.js quaternion.
 */
export function orientationQuaternion(up: UpAxis, yaw: Yaw): Quat {
  const h = Math.SQRT1_2;
  const yawQ: Quat = [0, Math.sin((yaw * Math.PI) / 4), 0, Math.cos((yaw * Math.PI) / 4)];
  const base: Quat = up === 0 ? [0, 0, h, h] : up === 2 ? [-h, 0, 0, h] : up === 3 ? [1, 0, 0, 0] : [0, 0, 0, 1];
  return multiply(yawQ, base);
}
