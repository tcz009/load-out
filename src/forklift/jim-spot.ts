import { FLEET_CELL } from '../render/fleet-fit';

export interface Spot { x: number; z: number }

/** Where the one or two lorries park, by how many a shift has. Two leave a lane between them that a truck can turn in. */
export const FRENZY_TRUCK_X: Record<1 | 2, readonly number[]> = { 1: [6.4], 2: [0.9, 12.1] };
export const CELL_M = FLEET_CELL;

/** How far behind the tail he stands. His tool case is on the ground beside him, on the side of the lane, and a load for the very end of the bed still has to get past it. */
const TAIL_ROOM = 1.75;
/** Where the case is from where he stands, once he has turned to whoever has just started. */
export const JIM_CASE: Spot = { x: -0.504, z: 0.422 };

/** Jim guides from the first lorry's tail corner, clear of the loading side, the loads and the opening drive. */
export function frenzyJimSpot(beds: readonly (readonly [number, number, number])[]): Spot {
  const lorryX = FRENZY_TRUCK_X[beds.length === 1 ? 1 : 2][0];
  const tail = Math.max(...beds.map((grid) => grid[2])) * FLEET_CELL / 2;
  // Beside the longer beds there is no room between the last load on the bed and the opening drive: there he stands
  // behind the tailboard, past the end of that drive, where the job panel on a phone cannot cover him.
  if (tail > 3.5) return { x: lorryX - 0.7, z: -tail - TAIL_ROOM };
  return { x: lorryX - beds[0][0] * FLEET_CELL / 2 - 2.1, z: Math.min(-4.8, -tail - TAIL_ROOM) };
}

const REAR = 0.9;
const CLEARANCE = 0.85;

/** Would this move bring any part of the truck, from counterweight to fork tips, onto Jim? Backing away is always free. */
export function drivesIntoJim(jim: Spot, from: Spot, to: Spot, heading: number, front: number): boolean {
  const gap = (at: Spot) => {
    const dx = jim.x - at.x, dz = jim.z - at.z, sin = Math.sin(heading), cos = Math.cos(heading);
    const along = Math.max(-REAR, Math.min(front, dx * sin + dz * cos));
    return Math.hypot(dx - along * sin, dz - along * cos);
  };
  const next = gap(to);
  // Going straight past him keeps the same distance; that is not driving into him.
  return next < CLEARANCE && next < gap(from) - 1e-6;
}
