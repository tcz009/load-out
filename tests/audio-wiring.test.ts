import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALWAYS_BANTER,
  BANTER_OPTIONS,
  BANTER_CHATTY_GAP_MS,
  BANTER_NORMAL_GAP_MS,
  BALANCE_CLOSE_MARGIN,
  GENERAL_BANTER,
  ONCE_PER_RUN_CUES,
  TIGHT_LOAD_PCT,
  YARD_FALLBACK_SFX,
  ambienceForForkliftEnvironment,
  ambienceForLocation,
  ambienceForTrussTheme,
  analyseTrussTarget,
  banterAttemptAt,
  banterCueForIndex,
  banterGapMs,
  banterPoolForContext,
  classifyTrussPlacement,
  blueprintPlacementSound,
  dispatchAudioTiming,
  doorOneShotForVehicle,
  doorSoundForVehicle,
  engineKindForForklift,
  filterRecentOptional,
  firstBanterDelayMs,
  freshCues,
  hornForForkliftKind,
  hornForVehicle,
  impactBaseForEquipment,
  impactSoundForEquipment,
  impactVolume,
  isBanterOption,
  isLongKit,
  isNearBalanceMiss,
  isOptionalCueEvent,
  isWheeledKit,
  longestFilledRow,
  musicCueForForklift,
  musicCueForMode,
  musicCueForTrussMode,
  nextBanterAttemptMs,
  nextImpactVariant,
  pauseCueForCount,
  reactionForCue,
  recentOptionalEvents,
  secretCueForContext,
  tightLoadSecretCue,
  truckIdleForVehicle,
  truckPullForVehicle,
  trussCompletionCue,
  forkliftCompletionCues,
  retryCueForFailures,
  yardFallback,
} from '../src/ui/audio-mapping';
import { normaliseSave, createDefaultSave } from '../src/game/save';
import { GAFFER_CUES, createGafferDirector } from '../src/game/audio';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { NIGHTMARE_LEVELS } from '../src/game/levels/nightmare';
import { SCENIC_SHIFT } from '../src/game/levels/scenic-shift';
import { LIGHTING_RIG } from '../src/game/levels/lighting-rig';
import { FESTIVAL_SCENARIOS, scenarioJobs } from '../src/game/levels/festival';
import { equipmentDef } from '../src/game/equipment';
import { vehicleDef } from '../src/game/vehicles';
import { CargoState } from '../src/game/board';
import { CUE_AUDIT, TRIGGERED_CUE_EVENTS, UNUSED_CUE_EVENTS } from '../src/ui/cue-audit';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WIRING_FILES = ['src/ui/app.ts', 'src/ui/audio-mapping.ts', 'src/forklift/forklift-frenzy.ts', 'src/truss/truss-master.ts'];

const target = (componentId: string, anchor: [number, number, number], orientation = 0) => ({ componentId, anchor, orientation });

describe('music policy', () => {
  it('maps standard loading modes to loading and countdown modes to timed', () => {
    expect(musicCueForMode('career')).toBe('loading');
    expect(musicCueForMode('tea')).toBe('loading');
    expect(musicCueForMode('perfect')).toBe('loading');
    expect(musicCueForMode('festival')).toBe('loading');
    expect(musicCueForMode('daily')).toBe('loading');
    expect(musicCueForMode('nightmare')).toBe('loading');
    expect(musicCueForMode('tetris')).toBe('loading');
    expect(musicCueForMode('getout')).toBe('timed');
  });

  it('uses menu in hub/studio, timed for clock/getout truss runs, loading for untimed builds', () => {
    expect(musicCueForTrussMode('build', false, 'hub')).toBe('menu');
    expect(musicCueForTrussMode('build', false, 'studio')).toBe('menu');
    expect(musicCueForTrussMode('clock', true, 'play')).toBe('timed');
    expect(musicCueForTrussMode('getout', true, 'play')).toBe('timed');
    expect(musicCueForTrussMode('build', false, 'play')).toBe('loading');
    expect(musicCueForTrussMode('memory', false, 'play')).toBe('loading');
    expect(musicCueForTrussMode('free', false, 'play')).toBe('loading');
    // A mode flagged timed is enough even if the id is not one of the known timed ones.
    expect(musicCueForTrussMode('limited', true, 'play')).toBe('timed');
    // Result keeps the run's bed rather than jumping back to menu.
    expect(musicCueForTrussMode('clock', true, 'result')).toBe('timed');
  });

  it('uses the menu bed in the forklift garage and the loading bed during a shift', () => {
    expect(musicCueForForklift('hub')).toBe('menu');
    expect(musicCueForForklift('play')).toBe('loading');
    expect(musicCueForForklift('result')).toBe('loading');
  });
});

describe('venue ambience', () => {
  it('maps every career location to a real venue bed', () => {
    const known = new Set([
      'venue.warehouse',
      'venue.loading_bay',
      'venue.arena',
      'venue.festival',
      'venue.london_street',
      'venue.backstage',
      'venue.night_yard',
      'venue.rain_on_roof',
    ]);
    for (const id of ['warehouse', 'london_street', 'exhibition', 'arena', 'stadium', 'festival', 'backstage', 'night_shift', 'muddy_field', 'christmas']) {
      const plan = ambienceForLocation(id);
      expect(plan.primary, id).toBeTruthy();
      expect(known.has(plan.primary as string), `${id} -> ${plan.primary}`).toBe(true);
    }
  });

  it('uses the rain second layer only for rainy locations', () => {
    expect(ambienceForLocation('muddy_field')).toEqual({ primary: 'venue.festival', rain: true });
    expect(ambienceForLocation('warehouse')).toEqual({ primary: 'venue.warehouse', rain: false });
    expect(ambienceForLocation('warehouse', 'rain').rain).toBe(true);
    expect(ambienceForLocation('does-not-exist').primary).toBe('venue.warehouse');
  });

  it('maps every forklift environment and truss theme to a bed', () => {
    expect(ambienceForForkliftEnvironment('sunny_warehouse').primary).toBe('venue.warehouse');
    expect(ambienceForForkliftEnvironment('equipment_yard').primary).toBe('venue.night_yard');
    expect(ambienceForForkliftEnvironment('festival_field').primary).toBe('venue.festival');
    expect(ambienceForForkliftEnvironment('stadium').primary).toBe('venue.arena');
    expect(ambienceForForkliftEnvironment('exhibition').primary).toBe('venue.loading_bay');
    expect(ambienceForForkliftEnvironment('london_backstage').primary).toBe('venue.backstage');
    expect(ambienceForForkliftEnvironment('night_floodlights').primary).toBe('venue.night_yard');
    expect(ambienceForTrussTheme('warehouse').primary).toBe('venue.warehouse');
    expect(ambienceForTrussTheme('festival').primary).toBe('venue.festival');
    expect(ambienceForTrussTheme('outdoor').primary).toBe('venue.festival');
    expect(ambienceForTrussTheme('night').primary).toBe('venue.night_yard');
    expect(ambienceForTrussTheme('arena').primary).toBe('venue.arena');
    expect(ambienceForTrussTheme('expo').primary).toBe('venue.loading_bay');
  });
});

describe('yard sound mapping', () => {
  it('maps equipment to the right impact family with _1/_2 alternation', () => {
    expect(impactSoundForEquipment('flight_large', 1)).toBe('kit.flight_case_1');
    expect(impactSoundForEquipment('steeldeck_8x4', 2)).toBe('kit.steeldeck_2');
    expect(impactSoundForEquipment('truss_long', 1)).toBe('kit.truss_1');
    expect(impactSoundForEquipment('pa_speaker', 2)).toBe('kit.speaker_2');
    expect(impactSoundForEquipment('subwoofer', 1)).toBe('kit.speaker_1');
    expect(impactSoundForEquipment('cable_trunk', 1)).toBe('kit.cable_trunk_1');
    expect(impactSoundForEquipment('cable_ramp', 2)).toBe('kit.rubber_ramp_2');
    expect(impactSoundForEquipment('pedestrian_barrier', 1)).toBe('kit.barrier_1');
    expect(impactSoundForEquipment('pallet', 2)).toBe('kit.pallet_2');
    expect(impactSoundForEquipment('unknown-kit', 1)).toBeNull();
    expect(impactBaseForEquipment('flight_medium')).toBe('kit.flight_case');
    expect(nextImpactVariant(0)).toBe(1);
    expect(nextImpactVariant(1)).toBe(2);
    expect(nextImpactVariant(2)).toBe(1);
  });

  it('scales impact volume with strength and clamps it', () => {
    const soft = impactVolume(0, 5);
    const hard = impactVolume(1, 80);
    expect(soft).toBeGreaterThanOrEqual(0.25);
    expect(hard).toBeGreaterThan(soft);
    expect(impactVolume(99, 999)).toBeLessThanOrEqual(1.15);
    expect(impactVolume(Number.NaN)).toBeGreaterThanOrEqual(0.25);
    expect(impactVolume(0.6, 20, true)).toBeLessThan(impactVolume(0.6, 20, false));
  });

  it('identifies wheeled and lengthways kit for loop/rotation hints', () => {
    expect(isWheeledKit('flight_wheeled')).toBe(true);
    expect(isWheeledKit('cable_trunk')).toBe(true);
    expect(isWheeledKit('flight_large')).toBe(false);
    expect(isLongKit('truss_long')).toBe(true);
    expect(isLongKit('steeldeck_8x4')).toBe(true);
    expect(isLongKit('flight_small')).toBe(false);
  });

  it('finds the longest straight filled run in a load grid', () => {
    const cells = new Set(['0,0,0', '1,0,0', '2,0,0', '3,0,0', '1,1,2']);
    const grid = {
      W: 5,
      H: 3,
      D: 4,
      getCell: (x: number, y: number, z: number) => (cells.has(`${x},${y},${z}`) ? 'piece' : null),
    };
    expect(longestFilledRow(grid)).toBe(4);
    expect(longestFilledRow({ W: 2, H: 1, D: 2, getCell: () => null })).toBe(0);
  });

  it('maps vehicles to engines, horns and door mechanisms', () => {
    expect(truckIdleForVehicle('artic44')).toBe('machine.artic_idle');
    expect(truckIdleForVehicle('transit')).toBe('machine.diesel_idle');
    expect(truckPullForVehicle('artic44')).toBe('machine.artic_pull');
    expect(hornForVehicle('transit')).toBe('machine.van_horn');
    expect(hornForVehicle('luton')).toBe('machine.van_horn');
    expect(hornForVehicle('rigid18')).toBe('machine.artic_horn');
    expect(hornForVehicle('artic44')).toBe('machine.artic_horn');
    expect(doorSoundForVehicle('transit')).toBe('barn');
    expect(doorSoundForVehicle('luton')).toBe('sliding');
    expect(doorSoundForVehicle('rigid7_5')).toBe('roller');
    expect(doorSoundForVehicle('rigid18')).toBe('roller');
    expect(doorSoundForVehicle('artic44')).toBe('curtain');
    expect(doorOneShotForVehicle('transit')).toBe('kit.barn_doors');
    expect(doorOneShotForVehicle('luton')).toBe('kit.sliding_door');
    expect(doorOneShotForVehicle('artic44')).toBe('kit.curtain_slide');
    expect(doorOneShotForVehicle('rigid18')).toBeNull();
    expect(hornForForkliftKind('electric')).toBe('machine.van_horn');
    expect(hornForForkliftKind('heavy')).toBe('machine.artic_horn');
    expect(engineKindForForklift('electric')).toBe('electric');
    expect(engineKindForForklift('heavy')).toBe('diesel');
    expect(engineKindForForklift('rough')).toBe('diesel');
  });
});

describe('truss blueprint helpers', () => {
  it('detects arch, square and cross blueprints', () => {
    expect(analyseTrussTarget([target('box-curve-90', [0, 0, 0]), target('tri-curve-90', [2, 0, 0])]).hasArch).toBe(true);
    expect(analyseTrussTarget([target('box-curve-90', [0, 0, 0])]).hasArch).toBe(false);
    const corners = [0, 1, 2, 3].map((i) => target('box-corner-2way', [i * 4, 0, 0]));
    expect(analyseTrussTarget(corners).hasSquare).toBe(true);
    expect(analyseTrussTarget([target('box-cross', [2, 2, 2])]).hasCross).toBe(true);
    expect(analyseTrussTarget([target('box-2', [0, 2, 0])]).hasSquare).toBe(false);
  });

  it('classifies placements as match, turn, mirror, wrong, short or long', () => {
    const plan = [target('box-2', [0, 2, 0], 0), target('box-corner-2way', [2, 2, 0], 1)];
    expect(classifyTrussPlacement(target('box-2', [0, 2, 0], 0), plan)).toBe('match');
    expect(classifyTrussPlacement(target('box-2', [0, 2, 0], 2), plan)).toBe('turn');
    expect(classifyTrussPlacement(target('tri-2', [0, 2, 0], 0), plan)).toBe('wrong');

    // Mirrored about the blueprint's X span: same part at the far edge instead of near.
    const mirroredPlan = [target('box-corner-2way', [0, 2, 0], 1), target('box-2', [6, 2, 0], 0)];
    expect(classifyTrussPlacement(target('box-corner-2way', [6, 2, 0], 1), mirroredPlan)).toBe('mirror');

    // Length hints: too long -> try the short one; too short -> use the long one.
    const longPlan = [target('box-4', [0, 2, 0], 0)];
    expect(classifyTrussPlacement(target('box-2', [0, 2, 0], 0), longPlan)).toBe('long');
    const shortPlan = [target('box-2', [0, 2, 0], 0)];
    expect(classifyTrussPlacement(target('box-4', [0, 2, 0], 0), shortPlan)).toBe('short');
  });
});

describe('cue eligibility + banter gating', () => {
  it('filters one-off cues already delivered in this run but keeps repeatable banter', () => {
    expect(ONCE_PER_RUN_CUES.has('shift.start')).toBe(true);
    expect(ONCE_PER_RUN_CUES.has('banter.tea')).toBe(false);
    expect(freshCues(['shift.start', 'banter.tea'], new Set(['shift.start']))).toEqual(['banter.tea']);
    expect(freshCues(['tutorial.open', 'shift.start'], new Set(['tutorial.open']))).toEqual(['shift.start']);
    expect(freshCues(['banter.tea', 'banter.tea'], new Set())).toEqual(['banter.tea']);
    expect(freshCues(['reward.finish', 'level.threeStars'], new Set(['level.threeStars']))).toEqual(['reward.finish']);
  });

  it('gates pause/tea secrets on the third pause and only in the right contexts', () => {
    expect(pauseCueForCount(1, 1)).toEqual(['pause.open', 'banter.tea']);
    expect(pauseCueForCount(3, 3)).toEqual(['pause.open', 'banter.tea', 'secret.tea']);
    expect(secretCueForContext({ screen: 'crew', hour: 14 })).toEqual(['secret.gaffer']);
    expect(secretCueForContext({ screen: 'home', hour: 2 })).toEqual(['secret.midnight']);
    expect(secretCueForContext({ screen: 'home', hour: 14 })).toEqual([]);
    expect(secretCueForContext({ screen: 'game', hour: 14, pauseCount: 3, teaCount: 3 })).toEqual(['secret.tea']);
    expect(secretCueForContext({ screen: 'crew', hour: 14, hasGafferModel: false })).toEqual([]);
  });

  it('exposes four banter options with explanations, and cycles general banter', () => {
    expect(BANTER_OPTIONS.map((o) => o.value)).toEqual(['off', 'quiet', 'normal', 'chatty']);
    expect(BANTER_OPTIONS.map((o) => o.label)).toEqual(['Off', 'Quiet', 'Normal', 'Chatty']);
    for (const option of BANTER_OPTIONS) {
      expect(option.hint.length).toBeGreaterThan(10);
      expect(isBanterOption(option.value)).toBe(true);
    }
    expect(isBanterOption('loud')).toBe(false);
    expect(GENERAL_BANTER).toHaveLength(9);
    expect(banterCueForIndex(0)).toBe(GENERAL_BANTER[0]);
    expect(banterCueForIndex(GENERAL_BANTER.length)).toBe(GENERAL_BANTER[0]);
    expect(banterCueForIndex(-1)).toBe(GENERAL_BANTER[GENERAL_BANTER.length - 1]);
    expect(isOptionalCueEvent('banter.tea')).toBe(true);
    expect(isOptionalCueEvent('secret.gaffer')).toBe(true);
    expect(isOptionalCueEvent('shift.start')).toBe(false);
  });

  it('chooses a 3D reaction from the cue category/event', () => {
    expect(reactionForCue('level.threeStars', 'reward')).toBe('cheer');
    expect(reactionForCue('tutorial.open', 'tutorial')).toBe('wave');
    expect(reactionForCue('shift.start', 'tutorial')).toBe('wave');
    expect(reactionForCue('truss.hint', 'truss')).toBe('point');
    expect(reactionForCue('mistake.bump', 'mistake')).toBe('shrug');
    expect(reactionForCue('forklift.pickup', 'forklift')).toBe('nod');
    expect(reactionForCue('banter.tea', 'banter')).toBe('nod');
    expect(reactionForCue('some.unknown', 'reward')).toBe('cheer');
    expect(reactionForCue('some.unknown')).toBe('nod');
  });
});

describe('saved audio preferences migration', () => {
  it('fills new audio fields on an old save while keeping its legacy volumes', () => {
    const old = createDefaultSave() as unknown as Record<string, unknown>;
    old.settings = {
      musicVolume: 0.2,
      sfxVolume: 0.3,
      voiceVolume: 0.4,
      voiceEnabled: false,
      familyFriendly: false,
      haptics: false,
      quality: 'medium',
      reducedMotion: true,
      selectedLivery: 'lime',
      selectedCrewKit: 'lime',
    };
    const save = normaliseSave(old);
    expect(save.settings.musicVolume).toBe(0.2);
    expect(save.settings.sfxVolume).toBe(0.3);
    expect(save.settings.voiceVolume).toBe(0.4);
    expect(save.settings.voiceEnabled).toBe(false);
    expect(save.settings.familyFriendly).toBe(false);
    expect(save.settings.masterVolume).toBe(1);
    expect(save.settings.ambienceVolume).toBe(0.65);
    expect(save.settings.banterFrequency).toBe('normal');
    expect(save.settings.subtitles).toBe(true);
    expect(save.settings.muteAll).toBe(false);
    expect(save.settings.haptics).toBe(false);
    expect(save.settings.quality).toBe('medium');
  });

  it('normalises new audio fields and rejects bad values', () => {
    const base = createDefaultSave();
    base.settings.masterVolume = 0.5;
    base.settings.ambienceVolume = 0.25;
    base.settings.banterFrequency = 'chatty';
    base.settings.subtitles = false;
    base.settings.muteAll = true;
    const save = normaliseSave(JSON.parse(JSON.stringify(base)));
    expect(save.settings.masterVolume).toBe(0.5);
    expect(save.settings.ambienceVolume).toBe(0.25);
    expect(save.settings.banterFrequency).toBe('chatty');
    expect(save.settings.subtitles).toBe(false);
    expect(save.settings.muteAll).toBe(true);

    const bad = normaliseSave({ settings: { masterVolume: 9, ambienceVolume: -3, banterFrequency: 'loud', subtitles: 'yes', muteAll: 1 } });
    expect(bad.settings.masterVolume).toBe(1);
    expect(bad.settings.ambienceVolume).toBe(0);
    expect(bad.settings.banterFrequency).toBe('normal');
    expect(bad.settings.subtitles).toBe(true);
    expect(bad.settings.muteAll).toBe(false);
  });
});

describe('result and retry cue arbitration', () => {
  it('keeps shape-specific truss completions reachable instead of burying them under reward.finish', () => {
    expect(trussCompletionCue({ hasArch: true, hasSquare: false })).toBe('truss.arch');
    expect(trussCompletionCue({ hasArch: false, hasSquare: true })).toBe('truss.square');
    expect(trussCompletionCue({ hasArch: false, hasSquare: false })).toBe('truss.done');
  });

  it('gives a clean Forklift run its machine-specific clean line and other runs a real reward', () => {
    expect(forkliftCompletionCues({ clean: true, stars: 3, first: true, newBest: true, fast: true })).toEqual(['forklift.clean']);
    expect(forkliftCompletionCues({ clean: false, stars: 3, first: false, newBest: false, fast: false })).toContain('level.threeStars');
    expect(forkliftCompletionCues({ clean: false, stars: 1, first: false, newBest: false, fast: false })).toEqual(['reward.finish']);
  });

  it('alternates retry lines by failure count so mistake.retry is reachable', () => {
    expect(retryCueForFailures(0)).toBe('level.retry');
    expect(retryCueForFailures(1)).toBe('level.retry');
    expect(retryCueForFailures(2)).toBe('mistake.retry');
    expect(retryCueForFailures(3)).toBe('mistake.retry');
  });

  it('lists Off as no Gaffer dialogue at all, matching the director', () => {
    const off = BANTER_OPTIONS.find((option) => option.value === 'off')!;
    expect(off.hint).toMatch(/No Gaffer dialogue at all/i);
    expect(off.hint).toMatch(/silent/i);
  });
});

describe('Gaffer 100 cue audit — every event accounted for', () => {
  const manifestEvents = GAFFER_CUES.map((cue) => cue.event);
  const sources = WIRING_FILES.map((file) => ({ file, text: fs.readFileSync(path.join(ROOT, file), 'utf8') }));

  it('has exactly one audit row per manifest event and no extra rows', () => {
    expect(GAFFER_CUES).toHaveLength(100);
    expect(manifestEvents).toHaveLength(100);
    const auditEvents = Object.keys(CUE_AUDIT);
    expect(auditEvents).toHaveLength(100);
    expect([...auditEvents].sort()).toEqual([...manifestEvents].sort());
    for (const event of manifestEvents) {
      const row = CUE_AUDIT[event]!;
      expect(row.status, event).toMatch(/^(triggered|unused)$/);
      if (row.status === 'triggered') expect(row.trigger?.length ?? 0, event).toBeGreaterThan(20);
      else expect(row.reason?.length ?? 0, event).toBeGreaterThan(20);
    }
    expect(Object.keys(UNUSED_CUE_EVENTS)).toHaveLength(6);
    expect(Object.keys(TRIGGERED_CUE_EVENTS)).toHaveLength(94);
  });

  it('maps every triggered cue to a real trigger literal in the wiring sources', () => {
    for (const [event, row] of Object.entries(CUE_AUDIT)) {
      if (row.status !== 'triggered') continue;
      const found = sources.filter(({ text }) => text.includes(`'${event}'`) || text.includes(`"${event}"`)).map(({ file }) => file);
      expect(found.length, `trigger literal for ${event}`).toBeGreaterThan(0);
    }
  });

  it('keeps unused cues out of the wiring, with a reasoned unused list', () => {
    const expectedUnused = [
      'truck.curtain',
      'truck.wheels',
      'mistake.overhang',
      'mistake.overweight',
      'tutorial.weight',
      'secret.vince',
    ].sort();
    expect(Object.keys(UNUSED_CUE_EVENTS).sort()).toEqual(expectedUnused);
    for (const [event, reason] of Object.entries(UNUSED_CUE_EVENTS)) {
      // None of these may masquerade as a live cue literal in the wiring.
      const found = sources.filter(({ text }) => text.includes(`'${event}'`) || text.includes(`"${event}"`)).map(({ file }) => file);
      expect(found, `unused ${event} should not be wired in ${found.join(', ')}`).toEqual([]);
      expect(reason).not.toMatch(/todo|tbd|unknown/i);
    }
  });
});

describe('banter scheduling and repetition guard (v2.3)', () => {
  it('schedules around the real mode gap after the last optional ends, not a fixed tick', () => {
    expect(BANTER_NORMAL_GAP_MS).toBe(35_000);
    expect(BANTER_CHATTY_GAP_MS).toBe(12_000);
    expect(banterGapMs('normal')).toBe(35_000);
    expect(banterGapMs('chatty')).toBe(12_000);
    expect(firstBanterDelayMs('normal')).toBe(20_000);
    expect(firstBanterDelayMs('chatty')).toBe(8_000);
    // End + gap + safety (0.45 s covers the director's 0.35 s take guard).
    expect(banterAttemptAt(10_000, 'normal')).toBe(45_450);
    expect(banterAttemptAt(10_000, 'chatty')).toBe(22_450);
    expect(banterAttemptAt(0, 'normal')).toBe(0);
    // First attempt is paced, not before the shift has settled.
    expect(nextBanterAttemptMs({ now: 5_000, firstAttemptAt: 20_000, lastOptionalEndedAt: 0, mode: 'normal' })).toBe(20_000);
    // Director's nextJokeAt wins when it is later than our end+gap estimate.
    expect(
      nextBanterAttemptMs({ now: 20_000, firstAttemptAt: 20_000, lastOptionalEndedAt: 10_000, mode: 'normal', directorNextJokeAtMs: 46_200 }),
    ).toBe(46_240);
    expect(
      nextBanterAttemptMs({ now: 20_000, firstAttemptAt: 20_000, lastOptionalEndedAt: 10_000, mode: 'chatty', directorNextJokeAtMs: 0 }),
    ).toBe(22_450);
  });

  it('prunes recent optional history by time window and count', () => {
    const now = 500_000;
    const history = [
      { event: 'banter.radio', at: now - 400_000 }, // too old
      { event: 'banter.tea', at: now - 3_000 },
      { event: 'pause.open', at: now - 2_000 },
      { event: 'secret.gaffer', at: now - 1_000 },
    ];
    expect(recentOptionalEvents(history, now)).toEqual(['banter.tea', 'pause.open', 'secret.gaffer']);
    expect(recentOptionalEvents(history, now, 5 * 60_000, 2)).toEqual(['pause.open', 'secret.gaffer']);
    expect(recentOptionalEvents([], now)).toEqual([]);
    // filterRecentOptional drops exactly the recent events, deduping the pool.
    expect(filterRecentOptional(['pause.open', 'banter.tea', 'banter.tea', 'banter.radio'], ['pause.open'])).toEqual(['banter.tea', 'banter.radio']);
    expect(filterRecentOptional(['pause.open', 'banter.tea', 'secret.tea'], ['pause.open', 'banter.tea'])).toEqual(['secret.tea']);
    expect(filterRecentOptional(['pause.open'], ['pause.open'])).toEqual([]);
  });

  it('gates the banter pool on context and drops recent lines', () => {
    const base = {
      locationId: 'warehouse',
      weather: 'clear',
      timeOfDay: 'day',
      hour: 10,
      manifestTypes: ['flight_small'],
      recent: [] as string[],
    };
    const day = banterPoolForContext(base);
    expect(day).toEqual(expect.arrayContaining([...ALWAYS_BANTER]));
    expect(day).not.toContain('banter.lunch');
    expect(day).not.toContain('banter.weather');
    expect(day).not.toContain('banter.cable');
    expect(day).not.toContain('banter.curry');
    expect(new Set(day).size).toBe(day.length);

    expect(banterPoolForContext({ ...base, hour: 12 })).toContain('banter.lunch');
    expect(banterPoolForContext({ ...base, hour: 15 })).not.toContain('banter.lunch');
    expect(banterPoolForContext({ ...base, weather: 'rain' })).toContain('banter.weather');
    expect(banterPoolForContext({ ...base, locationId: 'festival' })).toContain('banter.weather');
    expect(banterPoolForContext({ ...base, manifestTypes: ['cable_trunk', 'flight_small'] })).toContain('banter.cable');
    expect(banterPoolForContext({ ...base, hour: 21 })).toContain('banter.curry');
    expect(banterPoolForContext({ ...base, timeOfDay: 'night' })).toContain('banter.curry');

    const withRecent = banterPoolForContext({ ...base, hour: 12, recent: ['banter.tea', 'banter.tape', 'banter.lunch'] });
    expect(withRecent).not.toContain('banter.tea');
    expect(withRecent).not.toContain('banter.tape');
    expect(withRecent).not.toContain('banter.lunch');
    expect(withRecent).toContain('banter.radio');
    // All 9 general banter lines can still be reached across contexts (lunch and
    // curry never share a clock hour), and a full recent set leaves nothing to repeat.
    const midday = banterPoolForContext({ ...base, hour: 12, locationId: 'festival', weather: 'rain', manifestTypes: ['cable_trunk'], recent: [] });
    const evening = banterPoolForContext({ ...base, hour: 21, locationId: 'festival', manifestTypes: ['cable_trunk'], recent: [] });
    expect([...new Set([...midday, ...evening])].sort()).toEqual([...GENERAL_BANTER].sort());
    // Strong recent-history pressure must never starve the pool: when every
    // context-valid line is recent, relax to excluding only the newest 2.
    const allRecent = banterPoolForContext({ ...base, hour: 12, locationId: 'festival', manifestTypes: ['cable_trunk'], recent: [...GENERAL_BANTER] });
    expect(allRecent.length).toBeGreaterThan(0);
    expect(allRecent).not.toContain(GENERAL_BANTER[GENERAL_BANTER.length - 1]);
    expect(allRecent).not.toContain(GENERAL_BANTER[GENERAL_BANTER.length - 2]);
    expect(allRecent).toContain('banter.radio');
    // Small indoor/day pool (5 ALWAYS lines): after all 5 were said, the relaxed
    // pool is the 3 oldest lines, not an empty list / 4-minute silence.
    const tinyPoolRecent = banterPoolForContext({ ...base, recent: [...ALWAYS_BANTER] });
    expect(tinyPoolRecent).toEqual(ALWAYS_BANTER.slice(0, ALWAYS_BANTER.length - 2));
  });

  it('describes the actual mode gaps in the settings hints', () => {
    expect(BANTER_OPTIONS.find((option) => option.value === 'normal')!.hint).toMatch(/35 seconds after/i);
    expect(BANTER_OPTIONS.find((option) => option.value === 'chatty')!.hint).toMatch(/12 seconds after/i);
    expect(BANTER_OPTIONS.find((option) => option.value === 'quiet')!.hint).toMatch(/No jokes/i);
    expect(BANTER_OPTIONS.find((option) => option.value === 'off')!.hint).toMatch(/No Gaffer dialogue at all/i);
  });
});

describe('synth fallback map for dedicated Yard calls (v2.3)', () => {
  it('maps engine/tail/lift/door/latch calls to meaningful SfxName fallbacks', () => {
    expect(yardFallback('machine.tail_lift')).toBe('tailLift');
    expect(yardFallback('machine.lift_stop')).toBe('drop');
    expect(yardFallback('machine.mast_down')).toBe('drop');
    expect(yardFallback('machine.hydraulic_release')).toBe('tip');
    expect(yardFallback('machine.air_brake')).toBe('tip');
    expect(yardFallback('machine.tyre_squeak')).toBe('invalid');
    expect(yardFallback('machine.reverse_beep')).toBe('tick');
    expect(yardFallback('machine.forks_in')).toBe('pickup');
    expect(yardFallback('machine.forks_out')).toBe('place');
    expect(yardFallback('kit.butterfly_latch')).toBe('click');
    expect(yardFallback('kit.truss_pin')).toBe('click');
    expect(yardFallback('kit.spigot')).toBe('tip');
    expect(yardFallback('kit.velcro')).toBe('tip');
    expect(yardFallback('kit.roller_shutter')).toBe('doors');
    expect(yardFallback('does.not.exist')).toBeNull();
  });

  it('only references real SfxName synth fallbacks', () => {
    const valid = new Set([
      'click', 'select', 'place', 'invalid', 'rotate', 'tip', 'undo', 'pickup', 'strap', 'horn', 'doors', 'tailLift', 'wheels', 'complete', 'star', 'rankUp', 'tick', 'drop',
    ]);
    for (const [id, sfx] of Object.entries(YARD_FALLBACK_SFX)) {
      expect(valid.has(sfx as string), `${id} -> ${sfx}`).toBe(true);
    }
    expect(Object.keys(YARD_FALLBACK_SFX).length).toBeGreaterThanOrEqual(18);
  });
});

describe('banter scheduler simulation — multi-minute chatty/normal play never starves (v2.3 review fix)', () => {
  type Sim = { starts: { event: string; at: number; seconds: number }[]; attempts: number; gaps: number[] };

  /** Mirrors the app tick: first slot paced by mode, then end + gap + safety; refused attempts retry after 2.5 s. */
  function simulate(minutes: number, mode: 'chatty' | 'normal'): Sim {
    const director = createGafferDirector(GAFFER_CUES, () => 0.37);
    const history: { event: string; at: number }[] = [];
    const starts: { event: string; at: number; seconds: number }[] = [];
    let t = firstBanterDelayMs(mode);
    let attempts = 0;
    while (t < minutes * 60_000 && attempts < 600) {
      attempts += 1;
      const pool = banterPoolForContext({
        locationId: 'warehouse',
        weather: 'clear',
        timeOfDay: 'day',
        hour: 10,
        manifestTypes: ['flight_small'],
        recent: recentOptionalEvents(history, t),
      });
      const choice = director.choose(pool, t / 1000, mode);
      if (choice) {
        starts.push({ event: choice.event, at: t, seconds: choice.seconds });
        history.push({ event: choice.event, at: t });
        t = t + choice.seconds * 1000 + banterGapMs(mode) + 450;
      } else {
        t += 2500;
      }
    }
    const gaps = starts.slice(1).map((s, i) => s.at - starts[i]!.at);
    return { starts, attempts, gaps };
  }

  it('3 min chatty in a plain indoor/day warehouse keeps talking: no 4-minute silence, no back-to-back', () => {
    const sim = simulate(3, 'chatty');
    expect(sim.starts.length).toBeGreaterThanOrEqual(9);
    // Only 5 always-lines fit indoors at 10:00; wrapping waits for the director's
    // 90 s per-cue cooldown (one ~33 s wrap per 5 cues, everything else ~15 s).
    // Before the fix the 6th cue never came for ~4 minutes.
    expect(Math.max(...sim.gaps)).toBeLessThanOrEqual(36_000);
    expect(Math.min(...sim.gaps)).toBeGreaterThanOrEqual(13_000);
    for (let i = 1; i < sim.starts.length; i += 1) {
      expect(sim.starts[i]!.event, `back-to-back at cue ${i}`).not.toBe(sim.starts[i - 1]!.event);
    }
    for (let i = 0; i < sim.starts.length; i += 1) {
      for (let j = i + 1; j < sim.starts.length; j += 1) {
        if (sim.starts[i]!.event !== sim.starts[j]!.event) continue;
        expect(sim.starts[j]!.at - sim.starts[i]!.at, `${sim.starts[i]!.event} repeated inside 90 s`).toBeGreaterThanOrEqual(90_000);
      }
    }
    // The 6th+ cues exist (the old guard emptied the pool after 5) and all come from the real banter list.
    expect(sim.starts.slice(5).length).toBeGreaterThanOrEqual(4);
    for (const start of sim.starts) expect(GENERAL_BANTER).toContain(start.event);
  });

  it('normal mode 3 min never starves and keeps the ~35 s gap', () => {
    const sim = simulate(3, 'normal');
    expect(sim.starts.length).toBeGreaterThanOrEqual(4);
    expect(sim.starts.length).toBeLessThanOrEqual(6);
    expect(Math.max(...sim.gaps)).toBeLessThanOrEqual(42_000);
    expect(Math.min(...sim.gaps)).toBeGreaterThanOrEqual(34_000);
    for (let i = 1; i < sim.starts.length; i += 1) expect(sim.starts[i]!.event).not.toBe(sim.starts[i - 1]!.event);
  });
});

describe('cue reachability + arbitration audit (v2.3 review fix)', () => {
  const allLevels = [
    ...CAREER_LEVELS,
    ...NIGHTMARE_LEVELS,
    SCENIC_SHIFT,
    LIGHTING_RIG,
    ...FESTIVAL_SCENARIOS.flatMap((scenario) => scenarioJobs(scenario)),
  ];
  const source = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8');

  it('over-payload rows are unused: no level can exceed its vehicle payload', () => {
    const rows = allLevels.map((level) => {
      const allowed = [...level.manifest, ...(level.optionalManifest ?? [])];
      const totalKg = allowed.reduce((sum, entry) => sum + equipmentDef(entry.typeId).weightKg * entry.count, 0);
      const payload = vehicleDef(level.vehicleId).payloadKg;
      return { id: level.id, pct: (totalKg / payload) * 100 };
    });
    expect(rows.filter((row) => row.pct > 100).map((row) => row.id)).toEqual([]);
    expect(Math.max(...rows.map((row) => row.pct))).toBeLessThan(60); // measured max 53.3%
    // The audit must tell the truth: these two rows are intentionally unused, with reasons.
    expect(CUE_AUDIT['mistake.overweight']!.status).toBe('unused');
    expect(CUE_AUDIT['tutorial.weight']!.status).toBe('unused');
    expect(CUE_AUDIT['mistake.overweight']!.reason).toMatch(/payload/i);
    expect(CUE_AUDIT['tutorial.weight']!.reason).toMatch(/L001|tutorial/i);
    // The tutorial job itself: tiny kit on a 900 kg Transit.
    const l001 = CAREER_LEVELS[0]!;
    const kg = l001.manifest.reduce((sum, entry) => sum + equipmentDef(entry.typeId).weightKg * entry.count, 0);
    expect(kg).toBeLessThan(100);
    expect(vehicleDef(l001.vehicleId).payloadKg).toBe(900);
    // And the wiring must not carry literals for them any more.
    expect(source('src/ui/app.ts')).not.toContain("'mistake.overweight'");
    expect(source('src/ui/app.ts')).not.toContain("'tutorial.weight'");
  });

  it('mistake.close is reachable: the relative near-miss window sits below every real balanceMin', () => {
    expect(BALANCE_CLOSE_MARGIN).toBe(8);
    expect(isNearBalanceMiss(60, 65)).toBe(true);
    expect(isNearBalanceMiss(64.9, 65)).toBe(true);
    expect(isNearBalanceMiss(65, 65)).toBe(false); // at/above the floor is not a balance refusal
    expect(isNearBalanceMiss(57, 65)).toBe(true); // exactly at the margin
    expect(isNearBalanceMiss(56.9, 65)).toBe(false); // too far off -> generic truck.balance line
    expect(isNearBalanceMiss(Number.NaN, 65)).toBe(false);
    const mins = allLevels.map((level) => level.balanceMin);
    expect(Math.min(...mins)).toBeGreaterThan(BALANCE_CLOSE_MARGIN); // window is non-empty on every level
    expect(mins.filter((value) => value < 70).length).toBeGreaterThan(100); // old fixed >=70 only reached 2 bonus levels
    expect(mins.filter((value) => value >= 70).length).toBeLessThanOrEqual(2);
    // e.g. the most common floor (65) now has a real 57..65 near-miss window.
    expect(mins.filter((value) => value === 65).length).toBeGreaterThan(0);
    expect(CUE_AUDIT['mistake.close']!.status).toBe('triggered');
    expect(source('src/ui/app.ts')).toContain('isNearBalanceMiss(');
    expect(source('src/ui/audio-mapping.ts')).toContain('BALANCE_CLOSE_MARGIN');
  });

  it('secret.spurs is measured-reachable at 70% volume and offered exclusively (not buried under reward.finish)', () => {
    // Measure the real achievable utilisation from the stored solutions.
    let maxRequired = 0;
    let reachRequired = 0;
    let maxOptional = 0;
    let reachOptional = 0;
    for (const level of CAREER_LEVELS) {
      const req = new CargoState(vehicleDef(level.vehicleId));
      level.solution.forEach((piece, i) => req.place({ ...piece, uid: `r${i}` }));
      const rv = req.metrics().volumePct;
      maxRequired = Math.max(maxRequired, rv);
      if (rv >= TIGHT_LOAD_PCT) reachRequired += 1;
      const all = new CargoState(vehicleDef(level.vehicleId));
      [...level.solution, ...(level.optionalSolution ?? [])].forEach((piece, i) => all.place({ ...piece, uid: `o${i}` }));
      const av = all.metrics().volumePct;
      maxOptional = Math.max(maxOptional, av);
      if (av >= TIGHT_LOAD_PCT) reachOptional += 1;
    }
    expect(TIGHT_LOAD_PCT).toBe(70);
    expect(maxRequired).toBeGreaterThanOrEqual(TIGHT_LOAD_PCT); // 73% measured
    expect(reachRequired).toBeGreaterThan(0); // 8 career levels required-only
    expect(maxOptional).toBeGreaterThan(maxRequired); // 82% with bonus kit
    expect(reachOptional).toBeGreaterThanOrEqual(29);
    expect(TIGHT_LOAD_PCT).toBeLessThan(85); // the old 85% gate was unreachable
    // Bonus-kit / perfect load reaches the old 85%? no: the maximum is 82%.
    expect(maxOptional).toBeLessThan(85);

    // Pure gate: exclusive single-cue list, never a reward list; family-friendly always filters.
    expect(tightLoadSecretCue(70, false)).toEqual(['secret.spurs']);
    expect(tightLoadSecretCue(82, false)).toEqual(['secret.spurs']);
    expect(tightLoadSecretCue(69.9, false)).toEqual([]);
    expect(tightLoadSecretCue(90, true)).toEqual([]);
    expect(CUE_AUDIT['secret.spurs']!.status).toBe('triggered');
    expect(CUE_AUDIT['secret.spurs']!.trigger).toMatch(/exclusive/i);

    // Arbitration audit: app offers it alone at the tight-load moment and no longer
    // pushes it into the result pool beside tier-4 reward cues.
    const app = source('src/ui/app.ts');
    expect(app).toContain('tightLoadSecretCue(');
    expect(app).not.toMatch(/cueEligible\.push\(['"]secret\.spurs['"]\)/);
    expect(app).not.toMatch(/result\.volumePct[^\n]*secret\.spurs|secret\.spurs[^\n]*result\.volumePct/);
    // The literal lives only in the mapping helper, so the wiring cannot bypass the exclusive gate.
    expect(app).not.toContain("'secret.spurs'");
  });
});

describe('recorded Foley wiring', () => {
  it('shares metal placement sound between truss and pipe hardware but keeps fabric separate', () => {
    expect(blueprintPlacementSound('box-2', 'truss', 1)).toBe('kit.truss_1');
    expect(blueprintPlacementSound('pipe-drape-base', 'support', 1)).toBe('kit.truss_1');
    expect(blueprintPlacementSound('pipe-drape-upright', 'rigging', 2)).toBe('kit.truss_2');
    expect(blueprintPlacementSound('pipe-drape-crossbar', 'rigging', 2)).toBe('kit.truss_2');
    expect(blueprintPlacementSound('pipe-drape-black', 'stage', 1)).toBe('kit.drape_drop');
    expect(blueprintPlacementSound('base-plate', 'base', 2)).toBe('kit.steeldeck_2');
    expect(blueprintPlacementSound('festival-led-outdoor', undefined, 1)).toBe('kit.speaker_1');
    expect(blueprintPlacementSound('site-cable-ramp', undefined, 2)).toBe('kit.rubber_ramp_2');
    expect(blueprintPlacementSound('marquee-roof-skin', undefined, 1)).toBe('kit.drape_drop');
    expect(blueprintPlacementSound('festival-crew-cabin', undefined, 2)).toBe('kit.pallet_2');
  });
  it('gives the recorded van closure room before horn and suppresses duplicate latch', () => {
    for (const [vehicle, length] of [['transit', 1520], ['luton', 1350]] as const) {
      const t = dispatchAudioTiming(vehicle);
      expect(t.doorMs + length).toBeLessThan(t.hornMs);
      expect(t.hornMs).toBeLessThan(t.completeMs);
      expect(t.separateLatch).toBe(false);
    }
    for(const vehicle of ['transit','luton','rigid7_5','rigid18','artic44']){const t=dispatchAudioTiming(vehicle);expect(t.doorMs).toBeGreaterThan(500);expect(t.hornMs).toBeLessThan(t.completeMs);}
    expect(dispatchAudioTiming('rigid18').separateLatch).toBe(true);
    expect(dispatchAudioTiming('artic44').completeMs-dispatchAudioTiming('artic44').hornMs).toBeGreaterThanOrEqual(870);
  });
});
