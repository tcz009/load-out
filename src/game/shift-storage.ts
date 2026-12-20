import type { StorageLike } from './save';

export const SHIFT_SAVE_KEY = 'loadout.active-shift.v1';

export function readShift(storage: StorageLike | null): unknown {
  try {
    const raw = storage?.getItem(SHIFT_SAVE_KEY);
    return raw && raw.length <= 1_500_000 ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeShift(storage: StorageLike | null, shift: unknown): boolean {
  if (!storage) return false;
  try {
    if (shift === null) storage.removeItem(SHIFT_SAVE_KEY);
    else storage.setItem(SHIFT_SAVE_KEY, JSON.stringify(shift));
    return true;
  } catch {
    return false;
  }
}
