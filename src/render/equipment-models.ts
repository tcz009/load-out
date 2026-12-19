import * as THREE from 'three';
import { equipmentDef } from '../game/equipment';
import type { EquipmentDef } from '../game/types';
import { ModelBuilder } from './model-builder';

const SKY_METAL = '#dbe5f1';
const DEEP_METAL = '#8994a6';
const RUBBER = '#252637';
const WOOD = '#d99a4f';
const WOOD_DARK = '#a86a30';

const prototypes = new Map<string, THREE.Group>();

function flightCase(
  b: ModelBuilder,
  w: number,
  h: number,
  d: number,
  color: string,
  accent: string,
  options: { wheels?: boolean; lid?: boolean; badge?: string; band?: string } = {},
): void {
  const wheelSpace = options.wheels ? 0.18 : 0;
  const bodyBottom = -h / 2 + wheelSpace + 0.025;
  const bodyTop = h / 2 - 0.025;
  const bodyH = bodyTop - bodyBottom;
  const bodyY = (bodyTop + bodyBottom) / 2;
  const bw = w - 0.09;
  const bd = d - 0.09;

  b.box([bw, bodyH, bd], [0, bodyY, 0], color, 0.1);
  // Lid seam and protective bands.
  const seamY = bodyTop - Math.min(0.28, bodyH * 0.25);
  b.box([bw + 0.015, 0.055, bd + 0.015], [0, seamY, 0], accent, 0.025);
  b.box([bw + 0.012, 0.06, 0.06], [0, bodyBottom + 0.09, bd / 2 + 0.005], DEEP_METAL, 0.025);
  b.box([bw + 0.012, 0.06, 0.06], [0, bodyBottom + 0.09, -bd / 2 - 0.005], DEEP_METAL, 0.025);

  // Bright metal corners.
  const cornerX = bw / 2 - 0.075;
  const cornerZ = bd / 2 - 0.075;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const sy of [bodyBottom + 0.07, bodyTop - 0.07]) {
        b.box([0.17, 0.17, 0.17], [sx * cornerX, sy, sz * cornerZ], SKY_METAL, 0.045);
      }
    }
  }

  // Recessed side handles.
  for (const sx of [-1, 1]) {
    b.box([0.07, 0.17, Math.min(0.48, d * 0.45)], [sx * (bw / 2 + 0.015), bodyY + 0.12, 0], RUBBER, 0.025);
  }

  // Front latches.
  for (const sx of [-0.28, 0.28]) {
    b.box([0.15, 0.17, 0.07], [sx * Math.min(1, w * 0.65), seamY - 0.02, bd / 2 + 0.025], '#f6c735', 0.03);
  }

  if (options.wheels) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.cylinder(0.14, 0.11, [sx * (w / 2 - 0.23), -h / 2 + 0.14, sz * (d / 2 - 0.25)], RUBBER, [0, 0, Math.PI / 2], 14);
        b.cylinder(0.07, 0.12, [sx * (w / 2 - 0.23), -h / 2 + 0.14, sz * (d / 2 - 0.25)], SKY_METAL, [0, 0, Math.PI / 2], 12);
      }
    }
  }

  if (options.band && bodyH > 0.7) {
    b.box([0.15, bodyH * 0.75, bd * 0.94], [-bw * 0.29, bodyY, 0], options.band, 0.035);
    b.box([0.15, bodyH * 0.75, bd * 0.94], [bw * 0.29, bodyY, 0], options.band, 0.035);
  }

  if (options.badge) {
    b.badge(options.badge, '#f7f4e9', '#1c2140', Math.min(bw * 0.58, 1.25), Math.min(0.32, bodyH * 0.34), [0, bodyY - 0.03, bd / 2 + 0.012]);
  }
}

function steelDeck(b: ModelBuilder, w: number, h: number, d: number, accent: string): void {
  const top = h / 2;
  const slabH = Math.min(0.3, h * 0.34);
  const slabY = top - slabH / 2;
  b.box([w - 0.09, slabH, d - 0.09], [0, slabY, 0], '#24263d', 0.06);
  b.box([w - 0.26, 0.035, d - 0.26], [0, top - 0.005, 0], '#343855', 0.035);
  // The top panels are raised strips: a subtle but recognisable Steeldeck look.
  const strips = Math.max(2, Math.round(w * 1.2));
  for (let i = 0; i < strips; i += 1) {
    const x = -w / 2 + 0.22 + (i * (w - 0.44)) / Math.max(1, strips - 1);
    b.box([0.055, 0.02, d - 0.28], [x, top + 0.018, 0], '#1d1f32', 0.018);
  }
  // Aluminium frame rails.
  for (const sz of [-1, 1]) {
    b.box([w - 0.13, 0.11, 0.11], [0, slabY - 0.005, sz * (d / 2 - 0.1)], SKY_METAL, 0.035);
  }
  for (const sx of [-1, 1]) {
    b.box([0.11, 0.11, d - 0.13], [sx * (w / 2 - 0.1), slabY - 0.005, 0], SKY_METAL, 0.035);
  }
  // Chunky corner bumpers.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box([0.17, 0.18, 0.17], [sx * (w / 2 - 0.11), slabY, sz * (d / 2 - 0.11)], accent, 0.04);
    }
  }
  // Under-frame bars.
  b.box([w - 0.34, 0.1, 0.1], [0, top - slabH - 0.13, d * 0.27], '#1c1d2e', 0.03);
  b.box([w - 0.34, 0.1, 0.1], [0, top - slabH - 0.13, -d * 0.27], '#1c1d2e', 0.03);
  for (const sx of [-1, 1]) {
    b.box([0.1, Math.max(0.1, h * 0.25), d - 0.4], [sx * (w / 2 - 0.2), -h / 2 + h * 0.12, 0], DEEP_METAL, 0.03);
  }
}

function deckLegs(b: ModelBuilder, w: number, h: number, accent: string): void {
  const xs = [-w * 0.25, w * 0.25];
  const zs = [-w * 0.25, w * 0.25];
  for (const x of xs) {
    for (const z of zs) {
      const legH = h - 0.28;
      b.cylinder(0.085, legH, [x, 0, z], SKY_METAL, [0, 0, 0], 10);
      b.box([0.2, 0.08, 0.2], [x, -h / 2 + 0.08, z], '#22243a', 0.035);
      b.cylinder(0.11, 0.1, [x, h / 2 - 0.1, z], accent, [0, 0, 0], 12);
      b.box([0.11, 0.07, 0.11], [x, h / 2 - 0.045, z], '#f1c63a', 0.025);
    }
  }
  // A little yellow bracing so four identical grey legs read as a kit.
  b.box([w * 0.46, 0.07, 0.07], [0, 0.08, w * 0.25], accent, 0.025);
  b.box([0.07, 0.07, w * 0.46], [w * 0.25, 0.08, 0], accent, 0.025);
}

function truss(b: ModelBuilder, w: number, h: number, d: number, accent: string): void {
  const rx = w * 0.32;
  const ry = h * 0.32;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      b.box([0.095, 0.095, d - 0.04], [sx * rx, sy * ry, 0], SKY_METAL, 0.025);
    }
  }
  const step = 0.58;
  let flip = 1;
  for (let z = -d / 2 + 0.22; z < d / 2 - 0.12; z += step) {
    const nextZ = Math.min(d / 2 - 0.08, z + step);
    const dz = nextZ - z;
    const length = Math.hypot(ry * 2, dz);
    const angle = Math.atan2(dz, ry * 2);
    b.box([0.055, length, 0.055], [-rx, 0, (z + nextZ) / 2], '#c8d3e4', 0.025, [angle, 0, 0]);
    b.box([0.055, length, 0.055], [rx, 0, (z + nextZ) / 2], '#c8d3e4', 0.025, [-angle, 0, 0]);
    b.box([rx * 2, 0.055, 0.055], [0, ry * flip, (z + nextZ) / 2], '#b9c5d9', 0.025);
    b.box([rx * 2, 0.055, 0.055], [0, -ry * flip, (z + nextZ) / 2], '#b9c5d9', 0.025);
    flip *= -1;
  }
  for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) {
    b.box([w - 0.02, h - 0.02, 0.095], [0, 0, z], accent, 0.03);
  }
}

function barrier(b: ModelBuilder, w: number, h: number, d: number, accent: string): void {
  const top = h / 2 - 0.12;
  const bottom = -h / 2 + 0.42;
  const bar = 0.075;
  for (const y of [top, bottom, -0.05]) {
    b.box([w - 0.12, bar, bar], [0, y, 0], SKY_METAL, 0.03);
  }
  for (const sx of [-1, 1]) {
    b.box([bar, top - bottom + 0.1, bar], [sx * (w / 2 - 0.1), (top + bottom) / 2, 0], SKY_METAL, 0.03);
  }
  const bars = Math.max(4, Math.round(w * 2.5));
  for (let i = 1; i < bars; i += 1) {
    const x = -w / 2 + 0.1 + (i * (w - 0.2)) / bars;
    b.box([0.052, top - bottom - 0.08, 0.052], [x, (top + bottom) / 2, 0], '#c9d4e2', 0.02);
  }
  b.box([w * 0.72, 0.07, 0.025], [0, top + 0.01, 0.065], accent, 0.02);
  for (const sx of [-1, 1]) {
    b.box([0.16, 0.12, d - 0.08], [sx * (w / 2 - 0.25), -h / 2 + 0.1, 0], DEEP_METAL, 0.04);
  }
}

function herasFence(b: ModelBuilder, w: number, h: number, accent: string): void {
  const top = h / 2 - 0.06;
  const bottom = -h / 2 + 0.24;
  const frame = 0.085;
  for (const y of [top, bottom]) b.box([w - 0.08, frame, frame], [0, y, 0], '#c7d1df', 0.025);
  for (const sx of [-1, 1]) b.box([frame, top - bottom, frame], [sx * (w / 2 - 0.07), (top + bottom) / 2, 0], '#c7d1df', 0.025);
  const cols = Math.max(5, Math.round(w * 2.2));
  for (let i = 1; i < cols; i += 1) {
    const x = -w / 2 + 0.08 + (i * (w - 0.16)) / cols;
    b.box([0.042, top - bottom, 0.042], [x, (top + bottom) / 2, 0], '#aeb9ca', 0.015);
  }
  const rows = Math.max(3, Math.round(h * 1.3));
  for (let j = 1; j < rows; j += 1) {
    const y = bottom + (j * (top - bottom)) / rows;
    b.box([w - 0.16, 0.04, 0.04], [0, y, 0], '#aeb9ca', 0.015);
  }
  for (const sx of [-1, 1]) b.box([0.17, 0.16, 0.58], [sx * (w / 2 - 0.28), -h / 2 + 0.1, 0], accent, 0.045);
}

function pallet(b: ModelBuilder, w: number, h: number, d: number): void {
  const slats = 5;
  for (let i = 0; i < slats; i += 1) {
    const z = -d / 2 + 0.22 + (i * (d - 0.44)) / (slats - 1);
    b.box([w - 0.12, 0.16, 0.24], [0, h / 2 - 0.1, z], WOOD, 0.03);
  }
  for (const x of [-w / 2 + 0.26, 0, w / 2 - 0.26]) {
    b.box([0.23, 0.26, d - 0.12], [x, -0.02, 0], WOOD_DARK, 0.035);
    b.box([0.25, 0.36, 0.28], [x, -h / 2 + 0.2, -d / 2 + 0.3], '#c18a48', 0.025);
    b.box([0.25, 0.36, 0.28], [x, -h / 2 + 0.2, d / 2 - 0.3], '#c18a48', 0.025);
  }
  b.box([w - 0.2, 0.14, 0.25], [0, -h / 2 + 0.17, d / 2 - 0.18], '#b57a38', 0.025);
  b.box([w - 0.2, 0.14, 0.25], [0, -h / 2 + 0.17, -d / 2 + 0.18], '#b57a38', 0.025);
}

function buildFor(def: EquipmentDef): THREE.Group {
  const [w, h, d] = def.dims;
  const b = new ModelBuilder();
  const id = def.id;

  if (id.startsWith('steeldeck_')) {
    steelDeck(b, w, h, d, def.accent);
  } else if (id.startsWith('deck_legs_')) {
    deckLegs(b, w, h, def.accent);
  } else if (id === 'flight_small' || id === 'flight_medium' || id === 'flight_large') {
    const badge = id === 'flight_large' ? 'FLIGHT' : id === 'flight_medium' ? 'KIT' : 'FX';
    flightCase(b, w, h, d, def.color, def.accent, { badge });
  } else if (id === 'flight_wheeled') {
    flightCase(b, w, h, d, def.color, def.accent, { wheels: true, badge: 'FLIGHT' });
  } else if (id === 'cable_trunk') {
    flightCase(b, w, h, d, def.color, def.accent, { wheels: true, badge: 'CABLE', band: '#59d2ff' });
  } else if (id === 'lighting_case') {
    flightCase(b, w, h, d, def.color, def.accent, { badge: 'LIGHT', band: '#ffd645' });
    // A little bulb symbol on the lid: immediately says "this box is full of lighting".
    b.cylinder(0.15, 0.08, [0, h / 2 + 0.025, 0], '#fff5ad', [Math.PI / 2, 0, 0], 12);
    b.box([0.12, 0.08, 0.08], [0, h / 2 + 0.06, 0], '#383848', 0.025);
  } else if (id === 'moving_head_case') {
    flightCase(b, w, h, d, def.color, def.accent, { badge: 'MH', band: '#b8a1ff' });
    // Diagonal hazard bar.
    b.box([w * 0.55, 0.085, 0.035], [0, -h * 0.14, d / 2 + 0.03], '#ffd644', 0.02, [0, 0, -0.55]);
  } else if (id === 'pa_speaker') {
    b.box([w - 0.12, h - 0.1, d - 0.12], [0, 0, 0], def.color, 0.1);
    b.box([w * 0.7, 0.05, d * 0.7], [0, h / 2 - 0.015, 0], '#f0a71a', 0.03);
    for (const y of [0.32, -0.32]) {
      b.box([w * 0.7, 0.15, 0.045], [0, y, d / 2 - 0.045], '#27283e', 0.055);
      b.cylinder(0.13, 0.06, [0, y, d / 2 + 0.005], '#161826', [Math.PI / 2, 0, 0], 14);
    }
    b.box([0.4, 0.18, 0.08], [0, h * 0.17, d / 2 + 0.005], '#292b3b', 0.045);
    b.cylinder(0.075, 0.14, [0, h / 2 - 0.02, 0], '#ffdf42', [0, 0, 0], 12);
    for (const sx of [-1, 1]) b.box([0.07, 0.22, 0.32], [sx * (w / 2 - 0.04), 0.2, 0], '#2e2f42', 0.04);
  } else if (id === 'subwoofer') {
    b.box([w - 0.1, h - 0.08, d - 0.1], [0, 0, 0], def.color, 0.09);
    for (const x of [-0.48, 0.48]) {
      b.cylinder(0.43, 0.07, [x, -0.04, d / 2 - 0.03], '#a88bff', [Math.PI / 2, 0, 0], 20);
      b.cylinder(0.34, 0.08, [x, -0.04, d / 2 + 0.01], '#101220', [Math.PI / 2, 0, 0], 20);
      b.cylinder(0.13, 0.09, [x, -0.04, d / 2 + 0.045], '#8157ff', [Math.PI / 2, 0, 0], 16);
    }
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) b.box([0.15, 0.15, 0.15], [sx * (w / 2 - 0.08), sy * (h / 2 - 0.08), d / 2 - 0.08], '#ffd63f', 0.035);
    }
  } else if (id === 'line_array_dolly') {
    b.box([w - 0.15, 0.22, d - 0.15], [0, -h / 2 + 0.27, 0], '#303248', 0.06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cylinder(0.2, 0.13, [sx * (w / 2 - 0.26), -h / 2 + 0.2, sz * (d / 2 - 0.27)], '#171926', [0, 0, Math.PI / 2], 14);
      b.cylinder(0.09, 0.14, [sx * (w / 2 - 0.26), -h / 2 + 0.2, sz * (d / 2 - 0.27)], '#ffcc3c', [0, 0, Math.PI / 2], 12);
    }
    for (let i = 0; i < 3; i += 1) {
      const cy = -0.72 + i * 0.72;
      const zOff = 0.08 - i * 0.06;
      b.box([w - 0.28, 0.65, d - 0.42], [0, cy, zOff], '#282a40', 0.07);
      b.box([w - 0.42, 0.37, 0.045], [0, cy - 0.05, zOff + (d - 0.42) / 2 + 0.01], '#12131f', 0.06);
      for (const x of [-0.32, 0.32]) b.cylinder(0.12, 0.055, [x, cy - 0.05, zOff + (d - 0.42) / 2 + 0.035], '#3d4160', [Math.PI / 2, 0, 0], 14);
    }
    for (const x of [-w * 0.34, w * 0.34]) {
      b.box([0.08, h - 0.45, 0.045], [x, 0.03, d / 2 - 0.12], '#ffd13b', 0.025);
    }
    b.box([w - 0.16, 0.08, d - 0.16], [0, h / 2 - 0.04, 0], '#ffd13b', 0.03);
  } else if (id === 'truss_short' || id === 'truss_long') {
    truss(b, w, h, d, def.accent);
  } else if (id === 'pedestrian_barrier') {
    barrier(b, w, h, d, def.accent);
  } else if (id === 'heras_fence') {
    herasFence(b, w, h, def.accent);
  } else if (id === 'fence_foot') {
    b.box([w - 0.22, h * 0.56, d - 0.18], [0, -0.15, 0], '#4b5262', 0.1);
    b.box([w - 0.34, 0.07, d - 0.3], [0, h / 2 - 0.035, 0], def.accent, 0.035);
    for (const x of [-0.4, 0.4]) b.box([0.2, 0.09, d * 0.58], [x, 0.06, 0], '#242834', 0.045);
    for (const x of [-0.4, 0.4]) b.box([0.3, 0.06, d * 0.6], [x, h / 2 - 0.06, 0], '#f6c837', 0.03, [0, 0, 0.35]);
  } else if (id === 'cable_ramp') {
    b.box([w * 0.9, h * 0.86, d * 0.96], [0, 0, 0], def.color, 0.24);
    b.box([w * 0.63, 0.09, d * 0.84], [0, h * 0.31, 0], '#242534', 0.09);
    for (const z of [-d * 0.32, 0, d * 0.32]) {
      b.box([w * 0.98, 0.045, 0.17], [0, h * 0.431, z], '#1f2131', 0.03);
    }
    for (const sx of [-1, 1]) b.box([0.06, 0.22, d * 0.78], [sx * (w * 0.43), -0.02, 0], '#ffe547', 0.025);
  } else if (id === 'stillage') {
    pallet(b, w, 0.5, d);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) b.box([0.1, h * 0.72, 0.1], [sx * (w / 2 - 0.09), 0.03, sz * (d / 2 - 0.09)], def.color, 0.035);
    }
    for (const y of [0.14, 0.82]) {
      b.box([w - 0.14, 0.07, 0.07], [0, y, d / 2 - 0.07], def.color, 0.03);
      b.box([w - 0.14, 0.07, 0.07], [0, y, -d / 2 + 0.07], def.color, 0.03);
      b.box([0.07, 0.07, d - 0.14], [w / 2 - 0.07, y, 0], def.color, 0.03);
      b.box([0.07, 0.07, d - 0.14], [-w / 2 + 0.07, y, 0], def.color, 0.03);
    }
    for (let x = -0.68; x <= 0.68; x += 0.34) {
      b.box([0.055, 0.7, 0.055], [x, 0.47, d / 2 - 0.07], '#a7d2ff', 0.02);
      b.box([0.055, 0.7, 0.055], [x, 0.47, -d / 2 + 0.07], '#a7d2ff', 0.02);
    }
    b.badge('SITE', '#fff5d7', '#24335d', 0.9, 0.34, [0, 0.54, d / 2 + 0.012]);
  } else if (id === 'pallet') {
    pallet(b, w, h, d);
  } else if (id === 'pipe_drape') {
    b.box([w * 0.88, h * 0.35, d * 0.72], [0, -0.3, 0], def.color, 0.16);
    for (const y of [-0.13, 0.15, 0.42]) {
      b.cylinder(0.075, w * 0.9, [0, y, -0.05], SKY_METAL, [0, 0, Math.PI / 2], 12);
    }
    for (const x of [-w * 0.28, 0, w * 0.28]) {
      b.box([0.08, h * 0.68, d * 0.78], [x, 0.12, 0], def.accent, 0.025);
    }
    b.box([w * 0.7, 0.12, 0.05], [0, -0.3, d * 0.37], '#e4c7ff', 0.03);
    b.badge('DRAPE', '#f1ecff', '#5132b7', 1.0, 0.32, [0, -0.05, d / 2 + 0.013]);
  } else if (id === 'scaffold_tubes') {
    for (const y of [-0.28, 0.14]) {
      for (const z of [-0.25, 0.25]) {
        b.cylinder(0.135, w * 0.96, [0, y, z], SKY_METAL, [0, 0, Math.PI / 2], 12);
        b.cylinder(0.08, 0.035, [-w * 0.49, y, z], '#9ba7b8', [0, 0, Math.PI / 2], 12);
      }
    }
    for (const x of [-w * 0.28, w * 0.28]) {
      b.box([0.09, h * 0.9, d * 0.86], [x, 0, 0], def.accent, 0.03);
    }
    b.box([w * 0.46, 0.07, 0.07], [0, 0.06, 0], '#ffcc37', 0.025);
  } else if (id === 'furniture_stack') {
    const colors = ['#ff5b7c', '#ff6b8c', '#ff7890'];
    // Four legs run down to the bottom of the stack; the seats nest like real event chairs.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box([0.075, 0.94, 0.075], [sx * (w / 2 - 0.19), -h / 2 + 0.48, sz * (d / 2 - 0.22)], '#40455c', 0.025);
    }
    for (let i = 0; i < 3; i += 1) {
      const baseY = -0.62 + i * 0.5;
      b.box([w - 0.22, 0.13, d - 0.24], [0, baseY, 0.06], colors[i], 0.06);
      b.box([w - 0.29, 0.5, 0.1], [0, baseY + 0.26, -d / 2 + 0.17], colors[i], 0.06);
    }
    for (const sx of [-1, 1]) b.box([0.2, 0.13, 0.05], [sx * (w * 0.28), 0.74, -d / 2 + 0.145], '#fff6df', 0.025);
  } else if (id === 'equipment_crate') {
    b.box([w - 0.08, h - 0.08, d - 0.08], [0, 0, 0], def.color, 0.08);
    for (const x of [-w * 0.33, 0, w * 0.33]) {
      b.box([0.14, h - 0.06, 0.06], [x, 0, d / 2 - 0.02], WOOD_DARK, 0.025);
      b.box([0.14, h - 0.06, 0.06], [x, 0, -d / 2 + 0.02], WOOD_DARK, 0.025);
    }
    for (const y of [-h * 0.34, h * 0.34]) {
      b.box([w - 0.07, 0.13, 0.065], [0, y, d / 2 - 0.02], WOOD_DARK, 0.025);
      b.box([w - 0.07, 0.13, 0.065], [0, y, -d / 2 + 0.02], WOOD_DARK, 0.025);
    }
    b.box([w * 0.68, 0.075, 0.04], [0, 0.02, d / 2 + 0.025], WOOD_DARK, 0.02, [0, 0, 0.62]);
    b.box([w * 0.68, 0.075, 0.04], [0, 0.02, d / 2 + 0.03], WOOD_DARK, 0.02, [0, 0, -0.62]);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.box([0.19, 0.19, 0.19], [sx * (w / 2 - 0.08), sy * (h / 2 - 0.08), d / 2 - 0.08], SKY_METAL, 0.045);
    b.badge('CREW', '#f5edd8', '#3c4d30', 0.95, 0.36, [0, -h * 0.03, d / 2 + 0.061]);
  } else if (id === 'ratchet_strap') {
    b.box([w - 0.14, h - 0.16, d - 0.18], [0, -0.02, 0], def.color, 0.11);
    b.box([w * 0.82, 0.07, 0.24], [0, h / 2 - 0.05, 0], '#25263a', 0.035);
    b.box([0.24, 0.2, 0.16], [w * 0.2, 0.07, 0], '#e4ebf6', 0.05);
    b.box([0.1, 0.2, 0.22], [w * 0.2, 0.08, 0], '#25263a', 0.035, [0, 0, 0.55]);
    b.box([0.31, 0.13, 0.7], [-w * 0.15, h / 2 - 0.05, 0], '#ff8e1f', 0.055);
    b.badge('STRAP', '#fff8e7', '#5f3008', 0.76, 0.28, [0, -0.12, d / 2 - 0.075]);
  } else {
    // Unknown equipment should still look like a bright labelled case rather than a grey cube.
    flightCase(b, w, h, d, def.color, def.accent, { badge: def.short.slice(0, 8).toUpperCase() });
  }

  // Subtle top rim for most solid items makes stacking look intentional.
  if (!id.startsWith('steeldeck_') && !id.startsWith('deck_legs_') && !['pa_speaker', 'subwoofer', 'line_array_dolly', 'pipe_drape', 'furniture_stack', 'cable_ramp'].includes(id)) {
    b.box([w * 0.52, 0.035, 0.045], [0, h / 2 + 0.006, 0], '#f4f3ea', 0.02);
  }

  return b.build(`equipment-${def.id}`);
}

export function buildEquipmentModel(typeId: string): THREE.Group {
  const cached = prototypes.get(typeId);
  if (cached) return cached;
  const def = equipmentDef(typeId);
  const group = buildFor(def);
  group.userData.typeId = typeId;
  group.userData.isEquipmentPrototype = true;
  prototypes.set(typeId, group);
  return group;
}

export function instantiateEquipment(typeId: string): THREE.Group {
  const clone = buildEquipmentModel(typeId).clone(true);
  clone.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return clone;
}

export function disposeEquipmentPrototypes(): void {
  for (const group of prototypes.values()) {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry?.dispose();
    });
  }
  prototypes.clear();
}

/** Small side-on render source for menu cards and manifest chips. */
export function equipmentSnapshotGroup(typeId: string): THREE.Group {
  return instantiateEquipment(typeId);
}
