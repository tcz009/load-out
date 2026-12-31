/** Who the player has worked beside, for the crew wall. Its own key: no other save is read or changed. */
export const CREW_MET_KEY = 'loadout.crew-met.v1';

export function crewMet(): ReadonlySet<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CREW_MET_KEY) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set(); }
}

export function meetCrew(id: string): void {
  const met = crewMet();
  if (met.has(id)) return;
  try { localStorage.setItem(CREW_MET_KEY, JSON.stringify([...met, id])); } catch { /* A full or blocked store only means they stay an outline. */ }
}
