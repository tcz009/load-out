import type { LevelDef, SolutionPiece } from '../types';

const solution: SolutionPiece[] = [
  { typeId: 'truss_long', pos: [0, 0, 0], up: 1, yaw: 0 },
  { typeId: 'truss_3m', pos: [0, 0, 4], up: 1, yaw: 0 },
  { typeId: 'ladder_extension', pos: [3, 0, 0], up: 1, yaw: 0 },
  { typeId: 'truss_corner', pos: [2, 0, 5], up: 1, yaw: 0 },
  { typeId: 'truss_short', pos: [1, 0, 0], up: 1, yaw: 0 },
  { typeId: 'ladder_step', pos: [2, 0, 0], up: 1, yaw: 0 },
  { typeId: 'cdj_case', pos: [1, 0, 2], up: 1, yaw: 0 },
  { typeId: 'lighting_case', pos: [1, 0, 3], up: 1, yaw: 0 },
  { typeId: 'laptop_case', pos: [1, 0, 5], up: 1, yaw: 0 },
  { typeId: 'truss_1m', pos: [1, 0, 6], up: 1, yaw: 0 },
  { typeId: 'speaker_stand_bag', pos: [0, 1, 0], up: 1, yaw: 0 },
];

export const LIGHTING_RIG: LevelDef = {
  id: 'bonus-lighting-rig',
  number: 0,
  title: 'After Hours: Lighting Rig',
  client: 'Warehouse Sessions',
  brief: 'Get the whole rig in the Luton before doors. Save a long lane for the extension ladder and a square for the truss corner tray. The little DJ cases and soft stand bag go in last.',
  vehicleId: 'luton',
  location: 'night_shift',
  manifest: solution.map(({typeId}) => ({typeId, count: 1})),
  parTime: 240,
  timeLimit: 360,
  balanceMin: 75,
  solution,
};
