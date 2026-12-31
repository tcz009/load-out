/**
 * Read-only catalogs for the diagnostics panel: the 100 supplied Gaffer cues,
 * the 77 Yard sounds, the 3 music loops and the 25 showroom vehicles / 23 GLBs.
 *
 * The panel lists these even before any audio or studio code has run; playback
 * still goes through the real `AudioEngine` and `VehicleShowroom` at runtime.
 */

import cuesJson from '../game/audio-data/cues.json';
import soundsJson from '../game/audio-data/sounds.json';
import tracksJson from '../game/audio-data/tracks.json';
import {
  SHOWROOM_GROUPS,
  SHOWROOM_VEHICLES,
  statusLabel,
  statusShortLabel,
} from '../showroom/vehicle-catalog';
import { FLEET_MODELS } from '../render/fleet-glb';
import type { VehicleReportRow } from './report';

export type YardGroup = 'machine' | 'kit' | 'venue' | 'animal';

export interface GafferTakeInfo {
  file: string;
  seconds: number;
}

export interface GafferCueInfo {
  event: string;
  category: string;
  caption: string;
  optional: boolean;
  cooldownSec: number;
  priority: number;
  takes: GafferTakeInfo[];
}

export interface YardSoundInfo {
  id: string;
  file: string;
  loop: boolean;
  seconds: number;
  gain: number;
  group: YardGroup;
  /** Short human label derived from the id, e.g. "diesel idle". */
  label: string;
}

export interface MusicTrackInfo {
  id: 'menu' | 'loading' | 'timed';
  title: string;
  bpm: number;
  genre: string;
  bars: number;
  loopStart: number;
  loopEnd: number;
  loopSeconds: number;
  sampleRate: number;
  frames: number;
  file: string;
}

export const GAFFER_CUES: readonly GafferCueInfo[] = cuesJson as unknown as GafferCueInfo[];
export const YARD_SOUNDS: readonly YardSoundInfo[] = (soundsJson as unknown as Omit<YardSoundInfo, 'group' | 'label'>[]).map(
  (row) => ({
    ...row,
    group: yardGroupOf(row.id),
    label: yardLabel(row.id),
  }),
);
export const MUSIC_TRACKS: readonly MusicTrackInfo[] = (tracksJson as unknown as Omit<MusicTrackInfo, 'loopSeconds'>[]).map(
  (row) => ({ ...row, loopSeconds: row.loopEnd - row.loopStart }),
);

export const YARD_GROUP_ORDER: readonly YardGroup[] = ['machine', 'kit', 'venue', 'animal'];
export const YARD_GROUPS_FOR_UI: readonly YardGroup[] = YARD_GROUP_ORDER;
export const YARD_GROUP_LABELS: Record<YardGroup, string> = {
  machine: 'Machine',
  kit: 'Kit',
  venue: 'Venue',
  animal: 'Animals',
};
export const YARD_GROUP_NOTES: Record<YardGroup, string> = {
  machine: 'Forklift engines, hydraulics, trucks and site machinery.',
  kit: 'Cases, decks, straps, shutters, chains and hand tools.',
  venue: 'Warehouse, yard, roof and fictional event ambience.',
  animal: 'The gate dog and the pigeons.',
};

export function yardGroupOf(id: string): YardGroup {
  const prefix = id.split('.')[0];
  if (prefix === 'machine' || prefix === 'kit' || prefix === 'venue' || prefix === 'animal') return prefix;
  return 'kit';
}

/** "machine.diesel_idle" → "diesel idle". */
export function yardLabel(id: string): string {
  const dot = id.indexOf('.');
  const rest = dot >= 0 ? id.slice(dot + 1) : id;
  return rest.replace(/_/g, ' ');
}

export function yardSoundsByGroup(group: YardGroup): readonly YardSoundInfo[] {
  return YARD_SOUNDS.filter((sound) => sound.group === group);
}

export function gafferCategories(): string[] {
  const seen: string[] = [];
  for (const cue of GAFFER_CUES) if (!seen.includes(cue.category)) seen.push(cue.category);
  return seen;
}

/** Counts used by the UI header and unit tests. */
export const CATALOG_COUNTS = {
  gafferCues: GAFFER_CUES.length,
  gafferTakes: GAFFER_CUES.reduce((sum, cue) => sum + cue.takes.length, 0),
  yardSounds: YARD_SOUNDS.length,
  yardLoopRows: YARD_SOUNDS.filter((sound) => sound.loop).length,
  musicTracks: MUSIC_TRACKS.length,
  showroomVehicles: SHOWROOM_VEHICLES.length,
  glbVehicles: SHOWROOM_VEHICLES.filter((vehicle) => vehicle.fleet !== null).length,
  fleetModels: Object.keys(FLEET_MODELS).length,
};

export const VEHICLE_GROUP_LABELS: Record<string, string> = Object.fromEntries(
  SHOWROOM_GROUPS.map((group) => [group.id, group.label]),
);

export function showroomFleetCodes(): string[] {
  return SHOWROOM_VEHICLES.map((vehicle) => vehicle.fleet).filter((code): code is NonNullable<typeof code> => Boolean(code));
}

/**
 * Build the vehicle inspection rows.
 *
 * `activeShowroomId` is the showroom's current vehicle; `fleetStates` maps a
 * vehicle id to its live fleet state string ("glb", "loading", "fallback",
 * "procedural") when the studio/session has reported one.
 */
export function buildVehicleRows(
  activeShowroomId: string | null = null,
  fleetStates: Record<string, string | null | undefined> = {},
  careerVehicleId: string | null = null,
): VehicleReportRow[] {
  return SHOWROOM_VEHICLES.map((vehicle) => {
    const model = vehicle.fleet ? FLEET_MODELS[vehicle.fleet] : null;
    let fleetState: string | null = fleetStates[vehicle.id] ?? null;
    if (fleetState === null && vehicle.fleet === null) fleetState = 'procedural-only';
    if (fleetState === null && careerVehicleId === vehicle.id) fleetState = 'career-active';
    return {
      id: vehicle.id,
      badge: vehicle.badge,
      name: vehicle.name,
      group: vehicle.group,
      fleet: vehicle.fleet,
      assetId: model?.assetId ?? null,
      status: vehicle.status,
      statusLabel: statusLabel(vehicle.status),
      triangles: model?.triangles ?? null,
      assetKind: vehicle.assetKind,
      activeShowroom: activeShowroomId === vehicle.id,
      fleetState,
    };
  });
}

/** Career LOAD OUT vehicle -> showroom vehicle id (for highlighting the active career truck). */
export const CAREER_VEHICLE_TO_SHOWROOM: Record<string, string> = {
  transit: 'transit-panel',
  luton: 'luton',
  rigid7_5: 'box75',
  rigid18: 'box18',
  artic44: 'box44',
};

export function careerShowroomVehicleId(careerVehicleId: string | null | undefined): string | null {
  if (!careerVehicleId) return null;
  return CAREER_VEHICLE_TO_SHOWROOM[careerVehicleId] ?? null;
}

export function vehicleStatusShort(status: string): string {
  return statusShortLabel(status as Parameters<typeof statusShortLabel>[0]);
}

export { SHOWROOM_GROUPS };
