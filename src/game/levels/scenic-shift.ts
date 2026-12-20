import type { LevelDef } from '../types';

export const SCENIC_SHIFT: LevelDef = {
  id: 'bonus-scenic-shift',
  number: 0,
  title: 'Scenic Shift: The Get-In',
  client: 'East End Players',
  brief: 'Set and sound are sharing the Luton. Find room for two tall flats and their square returns, keep the weight skate low, balance it against the touring subs, and keep the TV case upright.',
  vehicleId: 'luton',
  location: 'backstage',
  manifest: [
    {typeId: 'scenic_flat_tall', count: 2},
    {typeId: 'scenic_flat_half', count: 2},
    {typeId: 'weight_skate', count: 1},
    {typeId: 'subwoofer', count: 2},
    {typeId: 'lighting_case', count: 1},
    {typeId: 'tv_case', count: 1},
  ],
  parTime: 180,
  timeLimit: 300,
  balanceMin: 75,
  solution: [
    {typeId: 'scenic_flat_tall', pos: [0,0,0], up: 1, yaw: 0},
    {typeId: 'scenic_flat_tall', pos: [2,0,0], up: 1, yaw: 0},
    {typeId: 'scenic_flat_half', pos: [0,0,6], up: 1, yaw: 0},
    {typeId: 'scenic_flat_half', pos: [2,0,6], up: 1, yaw: 0},
    {typeId: 'weight_skate', pos: [1,0,3], up: 1, yaw: 0},
    {typeId: 'subwoofer', pos: [2,0,2], up: 1, yaw: 0},
    {typeId: 'subwoofer', pos: [2,0,4], up: 1, yaw: 0},
    {typeId: 'lighting_case', pos: [0,0,4], up: 1, yaw: 0},
    {typeId: 'tv_case', pos: [0,0,1], up: 1, yaw: 1},
  ],
};
