/**
 * Handover 3D kit — art references shipped with the Blueprint Studio build.
 *
 * The supplied ZIP is the only handover source for these files. The square
 * joiner models are deliberately absent here: their approved art is rendered
 * by the procedural scene builder, so there is one rendering path.
 */

/** Public-relative URL for one handover asset. */
import { HANDOVER_EQUIPMENT_THUMBNAILS, HANDOVER_NEW_BLUEPRINT_IDS, HANDOVER_NEW_CARGO_IDS } from './equipment-handover';
import { FESTIVAL_BLUEPRINTS, FESTIVAL_MODEL_URLS, FESTIVAL_THUMBNAILS, FESTIVAL_TRANSPORT } from '../festival/festival-kit';

export function blueprintKitAsset(relativePath: string): string {
  return `${import.meta.env.BASE_URL}assets/blueprint-kit/${relativePath}`;
}

/** Thumbnails shown on the Blueprint build-bench part buttons. */
export const KIT_COMPONENT_THUMBNAILS: Readonly<Record<string, string>> = {
  'control-radio-receiver': blueprintKitAsset('images/control-radio-receiver.png'),
  'control-iem-transmitter': blueprintKitAsset('images/control-iem-transmitter.png'),
  'control-audio-dsp': blueprintKitAsset('images/control-audio-dsp.png'),
  'control-power-amplifier': blueprintKitAsset('images/control-power-amplifier.png'),
  'control-digital-stagebox': blueprintKitAsset('images/control-digital-stagebox.png'),
  'control-dmx-splitter': blueprintKitAsset('images/control-dmx-splitter.png'),
  'control-lighting-node': blueprintKitAsset('images/control-lighting-node.png'),
  'control-dimmer-rack-unit': blueprintKitAsset('images/control-dimmer-rack-unit.png'),
  'control-motor-controller': blueprintKitAsset('images/control-motor-controller.png'),
  'control-led-processor': blueprintKitAsset('images/control-led-processor.png'),
  'control-media-server': blueprintKitAsset('images/control-media-server.png'),
  'control-vision-switcher': blueprintKitAsset('images/control-vision-switcher.png'),
  'control-fibre-converter': blueprintKitAsset('images/control-fibre-converter.png'),
  'control-audio-rack': blueprintKitAsset('images/control-audio-rack.png'),
  'control-lighting-rack': blueprintKitAsset('images/control-lighting-rack.png'),
  'control-video-rack': blueprintKitAsset('images/control-video-rack.png'),
  'control-audio-rack-open': blueprintKitAsset('images/control-audio-rack-open.png'),
  'control-lighting-rack-open': blueprintKitAsset('images/control-lighting-rack-open.png'),
  'control-video-rack-open': blueprintKitAsset('images/control-video-rack-open.png'),

  'audio-handheld-mic': blueprintKitAsset('images/audio-handheld-mic.png'),
  'audio-microphone-case': blueprintKitAsset('images/audio-microphone-case.png'),
  'audio-microphone-case-open': blueprintKitAsset('images/audio-microphone-case-open.png'),

  'truss-spigot-pin': blueprintKitAsset('images/truss-spigot-pin.png'),
  'truss-hammer': blueprintKitAsset('images/truss-hammer.png'),
  'rig-truss-hardware-case': blueprintKitAsset('images/rig-truss-hardware-case.png'),
  'rig-truss-hardware-case-open': blueprintKitAsset('images/rig-truss-hardware-case-open.png'),

  'led-stack-base-bar': blueprintKitAsset('images/led-stack-base-bar.png'),
  'led-stack-foot': blueprintKitAsset('images/led-stack-foot.png'),
  'led-stack-rear-truss': blueprintKitAsset('images/led-stack-rear-truss.png'),
  'led-stack-diagonal-brace': blueprintKitAsset('images/led-stack-diagonal-brace.png'),
  'led-stack-rear-connector': blueprintKitAsset('images/led-stack-rear-connector.png'),
  'led-flying-bar-500': blueprintKitAsset('images/led-flying-bar-500.png'),
  'led-flying-bar-1000': blueprintKitAsset('images/led-flying-bar-1000.png'),
  'led-lifting-eye': blueprintKitAsset('images/led-lifting-eye.png'),
  'led-curve-connector': blueprintKitAsset('images/led-curve-connector.png'),
  'rig-chain-motor-compact': blueprintKitAsset('images/rig-chain-motor-compact.png'),
  'rig-chain-motor-heavy': blueprintKitAsset('images/rig-chain-motor-heavy.png'),
  'led-stack-hardware-stillage': blueprintKitAsset('images/led-stack-hardware-stillage.png'),
  'led-flying-hardware-case': blueprintKitAsset('images/led-flying-hardware-case.png'),
  'rig-motor-compact-case': blueprintKitAsset('images/rig-motor-compact-case.png'),
  'rig-motor-standard-case': blueprintKitAsset('images/rig-motor-standard-case.png'),
  'rig-motor-heavy-case': blueprintKitAsset('images/rig-motor-heavy-case.png'),

  'review-ped-barrier': blueprintKitAsset('images/review-ped-barrier.png'),
  'review-chapter-8': blueprintKitAsset('images/review-chapter-8.png'),
  'review-met-barrier': blueprintKitAsset('images/review-met-barrier.png'),
  'review-ped-stack': blueprintKitAsset('images/review-ped-stack.png'),
  'review-met-stillage': blueprintKitAsset('images/review-met-stillage.png'),
  'base-plate': blueprintKitAsset('images/base-plate.png'),
  'box-corner-2way': blueprintKitAsset('images/box-corner-2way.png'),
  'box-corner-3way': blueprintKitAsset('images/box-corner-3way.png'),
  'low-deck-top': blueprintKitAsset('images/low-deck-top.png'),
  'short-deck-leg': blueprintKitAsset('images/audit/short-deck-leg.png'),
  'boom-mic-stand': blueprintKitAsset('images/boom-mic-stand.png'),
  'mojo-front-barrier': blueprintKitAsset('images/mojo-barrier.png'),
  'stage-hazer': blueprintKitAsset('images/stage-hazer.png'),
  'pipe-drape-base': blueprintKitAsset('images/pipe-drape-base.png'),
  'pipe-drape-upright': blueprintKitAsset('images/pipe-drape-upright.png'),
  'pipe-drape-crossbar': blueprintKitAsset('images/pipe-drape-crossbar.png'),
  'pipe-drape-black': blueprintKitAsset('images/pipe-drape-black.png'),
};

// The Equipment & Truss Handover supersedes pictures for every component ID it covers.
Object.assign(KIT_COMPONENT_THUMBNAILS as Record<string, string>, HANDOVER_EQUIPMENT_THUMBNAILS);
Object.assign(KIT_COMPONENT_THUMBNAILS as Record<string, string>, FESTIVAL_THUMBNAILS);
// Accurate pictures rendered from the existing runtime models.
Object.assign(KIT_COMPONENT_THUMBNAILS as Record<string, string>, {
  'ballast': blueprintKitAsset('images/audit/ballast.png'),
  'short-deck-leg': blueprintKitAsset('images/audit/short-deck-leg.png'),
  'box-coupler': blueprintKitAsset('images/audit/box-coupler.png'),
  'brace-30': blueprintKitAsset('images/audit/brace-30.png'),
  'brace-45': blueprintKitAsset('images/audit/brace-45.png'),
  'brace-90': blueprintKitAsset('images/audit/brace-90.png'),
  'clamp': blueprintKitAsset('images/audit/clamp.png'),
  'ladder-coupler': blueprintKitAsset('images/audit/ladder-coupler.png'),
  'led-cabinet-1000': blueprintKitAsset('images/audit/led-cabinet-1000.png'),
  'led-cabinet-500': blueprintKitAsset('images/audit/led-cabinet-500.png'),
  'led-panel': blueprintKitAsset('images/audit/led-panel.png'),
  'light-deck-4x4': blueprintKitAsset('images/audit/light-deck-4x4.png'),
  'outrigger': blueprintKitAsset('images/audit/outrigger.png'),
  'pa-stack-adapter': blueprintKitAsset('images/audit/pa-stack-adapter.png'),
  'rig-chain-motor': blueprintKitAsset('images/audit/rig-chain-motor.png'),
  'ring-hoop': blueprintKitAsset('images/audit/ring-hoop.png'),
  'safety-clip': blueprintKitAsset('images/safety-clip.png'),
  'stage-handrail': blueprintKitAsset('images/audit/stage-handrail.png'),
  'stage-leg-low': blueprintKitAsset('images/audit/stage-leg-low.png'),
  'stage-steps': blueprintKitAsset('images/audit/stage-steps.png'),
  'steel-deck-8x4': blueprintKitAsset('images/audit/steel-deck-8x4.png'),
  'tower-mast': blueprintKitAsset('images/audit/tower-mast.png'),
  'tri-coupler': blueprintKitAsset('images/audit/tri-coupler.png'),
});

/** GLB templates used by the live Blueprint scene and the Power On demo. */
export const KIT_MODEL_URLS = {
  'control-radio-receiver': blueprintKitAsset('models/control-radio-receiver.glb'),
  'control-iem-transmitter': blueprintKitAsset('models/control-iem-transmitter.glb'),
  'control-audio-dsp': blueprintKitAsset('models/control-audio-dsp.glb'),
  'control-power-amplifier': blueprintKitAsset('models/control-power-amplifier.glb'),
  'control-digital-stagebox': blueprintKitAsset('models/control-digital-stagebox.glb'),
  'control-dmx-splitter': blueprintKitAsset('models/control-dmx-splitter.glb'),
  'control-lighting-node': blueprintKitAsset('models/control-lighting-node.glb'),
  'control-dimmer-rack-unit': blueprintKitAsset('models/control-dimmer-rack-unit.glb'),
  'control-motor-controller': blueprintKitAsset('models/control-motor-controller.glb'),
  'control-led-processor': blueprintKitAsset('models/control-led-processor.glb'),
  'control-media-server': blueprintKitAsset('models/control-media-server.glb'),
  'control-vision-switcher': blueprintKitAsset('models/control-vision-switcher.glb'),
  'control-fibre-converter': blueprintKitAsset('models/control-fibre-converter.glb'),
  'control-audio-rack': blueprintKitAsset('models/control-audio-rack.glb'),
  'control-lighting-rack': blueprintKitAsset('models/control-lighting-rack.glb'),
  'control-video-rack': blueprintKitAsset('models/control-video-rack.glb'),
  'control-audio-rack-open': blueprintKitAsset('models/control-audio-rack-open.glb'),
  'control-lighting-rack-open': blueprintKitAsset('models/control-lighting-rack-open.glb'),
  'control-video-rack-open': blueprintKitAsset('models/control-video-rack-open.glb'),

  'audio-handheld-mic': blueprintKitAsset('models/audio-handheld-mic.glb'),
  'audio-microphone-case': blueprintKitAsset('models/audio-microphone-case.glb'),
  'audio-microphone-case-open': blueprintKitAsset('models/audio-microphone-case-open.glb'),

  'truss-spigot-pin': blueprintKitAsset('models/truss-spigot-pin.glb'),
  'safety-clip': blueprintKitAsset('models/safety-clip.glb'),
  'truss-hammer': blueprintKitAsset('models/truss-hammer.glb'),
  'rig-truss-hardware-case': blueprintKitAsset('models/rig-truss-hardware-case.glb'),
  'rig-truss-hardware-case-open': blueprintKitAsset('models/rig-truss-hardware-case-open.glb'),

  'led-stack-base-bar': blueprintKitAsset('models/led-stack-base-bar.glb'),
  'led-stack-foot': blueprintKitAsset('models/led-stack-foot.glb'),
  'led-stack-rear-truss': blueprintKitAsset('models/led-stack-rear-truss.glb'),
  'led-stack-diagonal-brace': blueprintKitAsset('models/led-stack-diagonal-brace.glb'),
  'led-stack-rear-connector': blueprintKitAsset('models/led-stack-rear-connector.glb'),
  'led-flying-bar-500': blueprintKitAsset('models/led-flying-bar-500.glb'),
  'led-flying-bar-1000': blueprintKitAsset('models/led-flying-bar-1000.glb'),
  'led-lifting-eye': blueprintKitAsset('models/led-lifting-eye.glb'),
  'led-curve-connector': blueprintKitAsset('models/led-curve-connector.glb'),
  'rig-chain-motor-compact': blueprintKitAsset('models/rig-chain-motor-compact.glb'),
  'rig-chain-motor-heavy': blueprintKitAsset('models/rig-chain-motor-heavy.glb'),
  'led-stack-hardware-stillage': blueprintKitAsset('models/led-stack-hardware-stillage.glb'),
  'led-flying-hardware-case': blueprintKitAsset('models/led-flying-hardware-case.glb'),
  'rig-motor-compact-case': blueprintKitAsset('models/rig-motor-compact-case.glb'),
  'rig-motor-standard-case': blueprintKitAsset('models/rig-motor-standard-case.glb'),
  'rig-motor-heavy-case': blueprintKitAsset('models/rig-motor-heavy-case.glb'),

  'pa-flown-array-box': blueprintKitAsset('models/pa-flown-array-box.glb'),
  'pa-flying-frame': blueprintKitAsset('models/pa-flying-frame.glb'),
  'pa-front-fill': blueprintKitAsset('models/pa-front-fill.glb'),
  'pa-ground-sub': blueprintKitAsset('models/pa-ground-sub.glb'),
  'pa-stack-adapter': blueprintKitAsset('models/pa-stack-adapter.glb'),
  'led-cabinet-500': blueprintKitAsset('models/led-cabinet-500.glb'),
  'led-cabinet-1000': blueprintKitAsset('models/led-cabinet-1000.glb'),
  'rig-chain-motor': blueprintKitAsset('models/rig-chain-motor.glb'),
  'light-par': blueprintKitAsset('models/light-par.glb'),
  'light-beam': blueprintKitAsset('models/light-beam.glb'),
  'light-moving-wash': blueprintKitAsset('models/light-moving-wash.glb'),
  'light-moving-profile': blueprintKitAsset('models/light-moving-profile.glb'),
  'light-led-batten': blueprintKitAsset('models/light-led-batten.glb'),
  'light-audience-blinder': blueprintKitAsset('models/light-audience-blinder.glb'),
  'review-ped-barrier': blueprintKitAsset('models/review-ped-barrier.glb'),
  'review-chapter-8': blueprintKitAsset('models/review-chapter-8.glb'),
  'review-met-barrier': blueprintKitAsset('models/review-met-barrier.glb'),
  'review-ped-stack': blueprintKitAsset('models/review-ped-stack.glb'),
  'review-met-stillage': blueprintKitAsset('models/review-met-stillage.glb'),
  'base-plate': blueprintKitAsset('models/base-plate.glb'),
  'low-deck-top': blueprintKitAsset('models/low-deck-top.glb'),
  'short-deck-leg': blueprintKitAsset('models/short-deck-leg.glb'),
  'boom-mic-stand': blueprintKitAsset('models/boom-mic-stand.glb'),
  'mojo-front-barrier': blueprintKitAsset('models/mojo-barrier.glb'),
  'stage-hazer': blueprintKitAsset('models/stage-hazer.glb'),
  'low-mic-deck-reference': blueprintKitAsset('models/low-mic-deck-reference.glb'),
  'base-plate-dolly': blueprintKitAsset('models/base-plate-dolly.glb'),
  'pipe-drape-base': blueprintKitAsset('models/pipe-drape-base.glb'),
  'pipe-drape-upright': blueprintKitAsset('models/pipe-drape-upright.glb'),
  'pipe-drape-crossbar': blueprintKitAsset('models/pipe-drape-crossbar.glb'),
  'pipe-drape-black': blueprintKitAsset('models/pipe-drape-black.glb'),
  'cargo-pipe-drape-pole-case': blueprintKitAsset('models/cargo-pipe-drape-pole-case.glb'),
  'cargo-pipe-drape-bag': blueprintKitAsset('models/cargo-pipe-drape-bag.glb'),
  'cargo-pipe-drape-base-trolley': blueprintKitAsset('models/cargo-pipe-drape-base-trolley.glb'),
  'foh-lighting-desk': blueprintKitAsset('models/foh-lighting-desk.glb'),
  'foh-sound-desk': blueprintKitAsset('models/foh-sound-desk.glb'),
  'stand-speaker-tripod': blueprintKitAsset('models/stand-speaker-tripod.glb'),
  'stand-tv-floor': blueprintKitAsset('models/stand-tv-floor.glb'),
  'screen-tv-43': blueprintKitAsset('models/screen-tv-43.glb'),
  'screen-tv-55': blueprintKitAsset('models/screen-tv-55.glb'),
  'screen-tv-65': blueprintKitAsset('models/screen-tv-65.glb'),
  'screen-tv-75': blueprintKitAsset('models/screen-tv-75.glb'),
  'light-profile-static': blueprintKitAsset('models/light-profile-static.glb'),
  'light-followspot': blueprintKitAsset('models/light-followspot.glb'),
  'light-led-strobe': blueprintKitAsset('models/light-led-strobe.glb'),
  'light-led-uplight-bar': blueprintKitAsset('models/light-led-uplight-bar.glb'),
  'dj-turntable-1210': blueprintKitAsset('models/dj-turntable-1210.glb'),
  'dj-cdj-player': blueprintKitAsset('models/dj-cdj-player.glb'),
  'dj-mixer': blueprintKitAsset('models/dj-mixer.glb'),
  'pedestrian-barrier-stillage': blueprintKitAsset('models/pedestrian-barrier-stillage.glb'),
  'heras-stillage': blueprintKitAsset('models/heras-stillage.glb'),
  'foh-lighting-desk-case': blueprintKitAsset('models/foh-lighting-desk-case.glb'),
  'foh-sound-desk-case': blueprintKitAsset('models/foh-sound-desk-case.glb'),
  'dj-turntable-case': blueprintKitAsset('models/dj-turntable-case.glb'),
  'dj-mixer-case': blueprintKitAsset('models/dj-mixer-case.glb'),
} as const;

export type KitModelId = keyof typeof KIT_MODEL_URLS;

/** Blueprint component ID -> handover GLB template. */
export const KIT_COMPONENT_MODELS: Readonly<Record<string, KitModelId>> = {
  'control-radio-receiver': 'control-radio-receiver',
  'control-iem-transmitter': 'control-iem-transmitter',
  'control-audio-dsp': 'control-audio-dsp',
  'control-power-amplifier': 'control-power-amplifier',
  'control-digital-stagebox': 'control-digital-stagebox',
  'control-dmx-splitter': 'control-dmx-splitter',
  'control-lighting-node': 'control-lighting-node',
  'control-dimmer-rack-unit': 'control-dimmer-rack-unit',
  'control-motor-controller': 'control-motor-controller',
  'control-led-processor': 'control-led-processor',
  'control-media-server': 'control-media-server',
  'control-vision-switcher': 'control-vision-switcher',
  'control-fibre-converter': 'control-fibre-converter',

  'audio-handheld-mic': 'audio-handheld-mic',
  'truss-spigot-pin': 'truss-spigot-pin',
  'safety-clip': 'safety-clip',
  'truss-hammer': 'truss-hammer',

  'led-stack-base-bar': 'led-stack-base-bar',
  'led-stack-foot': 'led-stack-foot',
  'led-stack-rear-truss': 'led-stack-rear-truss',
  'led-stack-diagonal-brace': 'led-stack-diagonal-brace',
  'led-stack-rear-connector': 'led-stack-rear-connector',
  'led-flying-bar-500': 'led-flying-bar-500',
  'led-flying-bar-1000': 'led-flying-bar-1000',
  'led-lifting-eye': 'led-lifting-eye',
  'led-curve-connector': 'led-curve-connector',
  'rig-chain-motor-compact': 'rig-chain-motor-compact',
  'rig-chain-motor-heavy': 'rig-chain-motor-heavy',

  'pa-flown-array-box': 'pa-flown-array-box',
  'pa-flying-frame': 'pa-flying-frame',
  'pa-front-fill': 'pa-front-fill',
  'pa-ground-sub': 'pa-ground-sub',
  'pa-stack-adapter': 'pa-stack-adapter',
  'led-cabinet-500': 'led-cabinet-500',
  'led-cabinet-1000': 'led-cabinet-1000',
  'rig-chain-motor': 'rig-chain-motor',
  'light-par': 'light-par',
  'light-beam': 'light-beam',
  'light-moving-wash': 'light-moving-wash',
  'light-moving-profile': 'light-moving-profile',
  'light-led-batten': 'light-led-batten',
  'light-audience-blinder': 'light-audience-blinder',
  'review-ped-barrier': 'review-ped-barrier',
  'review-chapter-8': 'review-chapter-8',
  'review-met-barrier': 'review-met-barrier',
  'review-ped-stack': 'review-ped-stack',
  'review-met-stillage': 'review-met-stillage',
  'base-plate': 'base-plate',
  'low-deck-top': 'low-deck-top',
  'short-deck-leg': 'short-deck-leg',
  'boom-mic-stand': 'boom-mic-stand',
  'mojo-front-barrier': 'mojo-front-barrier',
  'stage-hazer': 'stage-hazer',
  'pipe-drape-base': 'pipe-drape-base',
  'pipe-drape-upright': 'pipe-drape-upright',
  'pipe-drape-crossbar': 'pipe-drape-crossbar',
  'pipe-drape-black': 'pipe-drape-black',
  'foh-lighting-desk': 'foh-lighting-desk',
  'foh-sound-desk': 'foh-sound-desk',
  'stand-speaker-tripod': 'stand-speaker-tripod',
  'stand-tv-floor': 'stand-tv-floor',
  'screen-tv-43': 'screen-tv-43',
  'screen-tv-55': 'screen-tv-55',
  'screen-tv-65': 'screen-tv-65',
  'screen-tv-75': 'screen-tv-75',
  'light-profile-static': 'light-profile-static',
  'light-followspot': 'light-followspot',
  'light-led-strobe': 'light-led-strobe',
  'light-led-uplight-bar': 'light-led-uplight-bar',
  'dj-turntable-1210': 'dj-turntable-1210',
  'dj-cdj-player': 'dj-cdj-player',
  'dj-mixer': 'dj-mixer',
};
Object.assign(KIT_COMPONENT_MODELS as Record<string, KitModelId>, Object.fromEntries(FESTIVAL_BLUEPRINTS.map((a) => [a.id, a.id])));

/** Truck cargo GLB templates (metres, supplied ground-centre pivots). */
export const KIT_CARGO_MODEL_IDS: readonly KitModelId[] = [
  'control-audio-rack',
  'control-lighting-rack',
  'control-video-rack',

  'audio-microphone-case',
  'rig-truss-hardware-case',
  'led-stack-hardware-stillage',
  'led-flying-hardware-case',
  'rig-motor-compact-case',
  'rig-motor-standard-case',
  'rig-motor-heavy-case',

  'cargo-pipe-drape-pole-case', 'cargo-pipe-drape-bag', 'cargo-pipe-drape-base-trolley',
  'pedestrian-barrier-stillage',
  'heras-stillage',
  'foh-lighting-desk-case',
  'foh-sound-desk-case',
  'dj-turntable-case',
  'dj-mixer-case',
];
(FESTIVAL_TRANSPORT as readonly { id: string }[]).forEach((a) => (KIT_CARGO_MODEL_IDS as unknown as string[]).push(a.id));

export interface KitBenchItem {
  id: string;
  name: string;
  status: 'new' | 'corrected' | 'reference';
  thumbnail: string;
  model?: KitModelId;
  note: string;
}

/** The review shelf shown in Blueprint Studio's Kit bench. */
export const KIT_BENCH_ITEMS: readonly KitBenchItem[] = [
  {
    id: 'dolly', name: 'Base Plate Dolly — Four Loaded', status: 'new',
    thumbnail: blueprintKitAsset('images/base-plate-dolly.png'), model: 'base-plate-dolly',
    note: 'One truck cargo item: galvanised frame, four blue castors and four separately named removable plates.',
  },
  {
    id: 'plate', name: 'Flat Black Base Plate', status: 'new',
    thumbnail: blueprintKitAsset('images/base-plate.png'), model: 'base-plate',
    note: 'Fitted to the existing base-plate piece, socket and footprint — one plate is one Blueprint piece.',
  },
  {
    id: 'corner-2way', name: 'Square 2-way box-truss corner', status: 'corrected',
    thumbnail: blueprintKitAsset('images/box-corner-2way.png'),
    note: 'Square four-chord cage; corrected procedural art matches the handover joiner without changing sockets.',
  },
  {
    id: 'corner-3way', name: 'Square 3-way box-truss corner', status: 'corrected',
    thumbnail: blueprintKitAsset('images/box-corner-3way.png'),
    note: 'Square four-chord cage; corrected procedural art matches the handover joiner without changing sockets.',
  },
  {
    id: 'deck', name: 'Low mic deck top', status: 'new',
    thumbnail: blueprintKitAsset('images/low-deck-top.png'), model: 'low-deck-top',
    note: 'Separate low deck top — cosmetic set dressing. The official light-deck art is unchanged.',
  },
  {
    id: 'leg', name: 'Short deck leg', status: 'new',
    thumbnail: blueprintKitAsset('images/audit/short-deck-leg.png'), model: 'short-deck-leg',
    note: 'Separate short leg, four per low deck — cosmetic set dressing. The official stage leg is unchanged.',
  },
  {
    id: 'assembled', name: 'Low mic deck — assembled fit reference', status: 'reference',
    thumbnail: blueprintKitAsset('images/low-mic-deck-reference.png'), model: 'low-mic-deck-reference',
    note: 'Fit reference only: the four short legs and the top remain separate pieces in the demo build.',
  },
  {
    id: 'mic', name: 'Boom mic stand', status: 'new',
    thumbnail: blueprintKitAsset('images/boom-mic-stand.png'), model: 'boom-mic-stand',
    note: 'Reversed boom mic in front of the centre of the screen. Cosmetic — no placement or inventory rule.',
  },
  {
    id: 'barrier', name: 'Front-of-stage barrier', status: 'new',
    thumbnail: blueprintKitAsset('images/mojo-barrier.png'), model: 'mojo-front-barrier',
    note: 'The approved three-bay front-of-stage barrier, not the generic pedestrian barrier. Cosmetic.',
  },
  {
    id: 'hazer', name: 'Stage hazer', status: 'new',
    thumbnail: blueprintKitAsset('images/stage-hazer.png'), model: 'stage-hazer',
    note: 'Front-facing hazer with a visible nozzle; Power On emits mist from the nozzle and drifts it low.',
  },
  {
    id: 'drape-base', name: 'Weighted pipe-drape base', status: 'new',
    thumbnail: blueprintKitAsset('images/pipe-drape-base.png'), model: 'pipe-drape-base',
    note: 'Pipe & Drape v2: one upright socket and ground support. Two bases make one bay. Not the truss base plate or a Heras fence foot.',
  },
  {
    id: 'drape-upright', name: 'Pipe-drape telescopic upright', status: 'new',
    thumbnail: blueprintKitAsset('images/pipe-drape-upright.png'), model: 'pipe-drape-upright',
    note: 'Pipe & Drape v2: 2 m upright, foot into a weighted base; socketed for a crossbar end. Two per bay.',
  },
  {
    id: 'drape-crossbar', name: '2 m pipe-drape crossbar', status: 'new',
    thumbnail: blueprintKitAsset('images/pipe-drape-crossbar.png'), model: 'pipe-drape-crossbar',
    note: 'Pipe & Drape v2: joins two uprights; the centre eye carries the drape. One per bay.',
  },
  {
    id: 'drape-black', name: 'Pleated black drape', status: 'new',
    thumbnail: blueprintKitAsset('images/pipe-drape-black.png'), model: 'pipe-drape-black',
    note: 'Pipe & Drape v2: hangs from the crossbar eye only. Freestanding behind the truss, never socketed to truss. One per bay.',
  },
];
