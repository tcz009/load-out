import { describe, expect, it } from 'vitest';
import {
  BANTER_OPTIONS,
  GENERAL_BANTER,
  ONCE_PER_RUN_CUES,
  ambienceForForkliftEnvironment,
  ambienceForLocation,
  ambienceForTrussTheme,
  analyseTrussTarget,
  banterCueForIndex,
  classifyTrussPlacement,
  doorOneShotForVehicle,
  doorSoundForVehicle,
  engineKindForForklift,
  freshCues,
  hornForForkliftKind,
  hornForVehicle,
  impactBaseForEquipment,
  impactSoundForEquipment,
  impactVolume,
  isBanterOption,
  isLongKit,
  isOptionalCueEvent,
  isWheeledKit,
  longestFilledRow,
  musicCueForForklift,
  musicCueForMode,
  musicCueForTrussMode,
  nextImpactVariant,
  pauseCueForCount,
  reactionForCue,
  secretCueForContext,
  truckIdleForVehicle,
  truckPullForVehicle,
  trussCompletionCue,
  forkliftCompletionCues,
  retryCueForFailures,
} from '../src/ui/audio-mapping';
import { normaliseSave, createDefaultSave } from '../src/game/save';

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
