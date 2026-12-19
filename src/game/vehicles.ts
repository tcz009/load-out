import type { VehicleDef } from './types';

export const VEHICLES: VehicleDef[] = [
  {
    id: 'transit',
    name: 'Transit Panel Van',
    short: 'Transit',
    jobTitle: 'Little Legend',
    tagline: 'Nimble, bright and ready for a first day on the crew.',
    grid: [4, 4, 5],
    payloadKg: 900,
    unlockLevel: 1,
    cabColor: '#eff7ff',
    stripeColor: '#ffd42e',
    cabStyle: 'van',
    hasTailLift: false,
    decal: 'LOAD OUT · CREW 01',
  },
  {
    id: 'luton',
    name: '3.5 Tonne Luton Van',
    short: 'Luton',
    jobTitle: 'The Workhorse',
    tagline: 'A tall box over the cab and a tail lift that goes brrr.',
    grid: [4, 4, 7],
    payloadKg: 1000,
    unlockLevel: 9,
    cabColor: '#f8fbff',
    stripeColor: '#ff8a1e',
    cabStyle: 'luton',
    hasTailLift: true,
    decal: 'LOAD OUT · CREW 02',
  },
  {
    id: 'rigid7_5',
    name: '7.5 Tonne Rigid Truck',
    short: '7.5 Tonne',
    jobTitle: 'The Big Friendly Rigid',
    tagline: 'More deck, more cases, more room for the Gaffer to say “one more trip”.',
    grid: [4, 5, 9],
    payloadKg: 3000,
    unlockLevel: 21,
    cabColor: '#ffc42e',
    stripeColor: '#1462f0',
    cabStyle: 'rigid',
    hasTailLift: true,
    decal: 'LOAD OUT · CREW 07',
  },
  {
    id: 'rigid18',
    name: '18 Tonne Rigid Truck',
    short: '18 Tonne',
    jobTitle: 'The Heavy Mover',
    tagline: 'A proper arena-sized load bed. Bring the whole production.',
    grid: [5, 5, 11],
    payloadKg: 8000,
    unlockLevel: 41,
    cabColor: '#f45b9d',
    stripeColor: '#ffe14a',
    cabStyle: 'rigid',
    hasTailLift: true,
    decal: 'LOAD OUT · CREW 18',
  },
  {
    id: 'artic44',
    name: '44 Tonne Articulated Lorry',
    short: '44 Tonne',
    jobTitle: 'The Festival Flagship',
    tagline: 'Tractor unit, long trailer, maximum deck. This is the big one.',
    grid: [5, 6, 15],
    payloadKg: 24000,
    unlockLevel: 61,
    cabColor: '#7a54ff',
    stripeColor: '#46e07d',
    cabStyle: 'artic',
    hasTailLift: true,
    decal: 'LOAD OUT · CREW 44',
  },
];

export const VEHICLE_BY_ID: Record<string, VehicleDef> = Object.fromEntries(VEHICLES.map((vehicle) => [vehicle.id, vehicle]));

export function vehicleDef(vehicleId: string): VehicleDef {
  const def = VEHICLE_BY_ID[vehicleId];
  if (!def) throw new Error(`Unknown vehicle: ${vehicleId}`);
  return def;
}

export function vehicleCells(vehicle: VehicleDef): number {
  return vehicle.grid[0] * vehicle.grid[1] * vehicle.grid[2];
}

export function unlockedVehicleIds(reachedLevel: number): string[] {
  return VEHICLES.filter((vehicle) => vehicle.unlockLevel <= reachedLevel).map((vehicle) => vehicle.id);
}
