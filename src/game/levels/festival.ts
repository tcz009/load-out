import { CAREER_LEVELS } from './career';
import type { LevelDef } from '../types';

export interface FestivalScenario {
  id: string;
  name: string;
  tagline: string;
  levelIds: string[];
}

export const FESTIVAL_SCENARIOS: FestivalScenario[] = [
  {
    id: 'weekender',
    name: 'Weekender Warm-Up',
    tagline: 'Three festival motors to get the weekend started.',
    levelIds: ['L051', 'L053', 'L055'],
  },
  {
    id: 'main-stage',
    name: 'Main Stage Marathon',
    tagline: 'A tight run of festival loads with no room for a bad stack.',
    levelIds: ['L054', 'L057', 'L059'],
  },
  {
    id: 'last-dance',
    name: 'The Last Dance',
    tagline: 'Four trucks, the full festival kit and one very long shift.',
    levelIds: ['L052', 'L056', 'L058', 'L060'],
  },
];

export function scenarioJobs(scenario: FestivalScenario): LevelDef[] {
  return scenario.levelIds.map((id) => {
    const level = CAREER_LEVELS.find((candidate) => candidate.id === id);
    if (!level) throw new Error(`Festival scenario ${scenario.id} references missing level ${id}`);
    return level;
  });
}
