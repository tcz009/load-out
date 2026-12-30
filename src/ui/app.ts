import type {DesignDef} from '../truss/studio';
import type {WaterRoundShift} from '../site-service/water-round-shift';
import type {SignalRoundShift} from '../site-service/signal-round-shift';
import type {SortCageRoundShift} from '../site-service/sort-cage-round-shift';
import type {YellowFoldingShift} from '../site-service/yellow-folding-shift';
import type {RedCanShift} from '../site-service/red-can-shift';
import type {RestockShift} from '../site-service/restock-shift';
import type {CarParkShift} from '../site-service/car-park-shift';
import {isSupportJob,readSupportCompletions,recordSupportCompletion} from '../site-service/support-completions';
import type {StadiumChangeoverJob} from '../stadium/stadium-changeover-job';
import type {OperationsIndex} from '../ops-index/operations-index';
import type {PontoonJob} from '../pontoon/pontoon-job';
import type {DroneJob} from '../drone/drone-job';
import type {NyeJob} from '../nye/nye-job';
import type {RiversideJob} from '../nye/riverside-job';
import type {StadiumPyroJob} from '../nye/stadium-pyro-job';
import type {ToiletJob} from '../toilets/toilet-job';
import type {RefuseJob} from '../refuse/refuse-job';
import type {TourDayJob} from '../touring/tour-day-job';
import { HELP_VIDEOS, helpVideoLibraryHtml, helpVideoUrl } from './help-videos';
import './help-videos.css';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {WORKSHOP_GROUPS,LED_JOBS,groupForAction,jobSections,menuIcon,type WorkshopGroupId,type MenuJob} from './workshop-menu';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {FESTIVAL_THUMBNAILS} from '../festival/festival-kit';
import {FIELD_TASK_COUNT,readFieldRun} from '../festival/festival-progress';
import {flagshipCardHtml, newYearCardHtml} from './flagship-card';
import {completedShowFamilies,credits,readEventLedger} from '../venues/creative-results';
import {creativeCareer,careerPathText,readTraining,DEPARTMENTS} from '../venues/creative-career';
import {TICKETS,readPlantProgress,type TicketId,type Stage} from '../plant/training';
import {readProgress as readCrewContractProgress} from '../crew-contracts/contracts';
import {careerAwardCredits,readCareerAwards} from '../game/career-rewards';
import {careerDispatchHtml,careerAwardLedgerHtml} from './career-path';
import type {CreativeEvent} from '../venues/creative-event';
import type {VenueTakeover} from '../venues/venue-job';
import type {VenueFamily} from '../venues/venue-plan';
import { DISPATCH_JOBS,dispatchJob } from '../game/levels/dispatch-jobs';
import { readDelivery,writeDelivery,deliveryBatches,type DeliveryReceipt } from '../game/dispatch-receiving';
import type { DeliveryReceiving } from '../dispatch/receiving';
import type { SiteAccess } from '../site-access/site-access';
import type { PowerCrew } from '../power/power-crew';
import type { FieldToFestivalJob } from '../festival/field-to-festival';
import type { FlooringCrew } from '../flooring/flooring-crew';
import type { ExteriorJob } from '../stadium-exterior/exterior-job';
import type { EmptiesJob } from '../empties/empties-job';
import type { PlantDropShift } from '../site-service/plant-drop-shift';
import type { LampFocusShift } from '../scissor/lamp-focus-shift';
import type { ChangeoverShift } from '../changeover/changeover-shift';
import type { TrussHoistsShift } from '../hoists/truss-shift';
import type { ChairClearUpShift } from '../chairs/chair-clear-up-shift';
import type { RoofLampsShift } from '../boom/roof-lamps-shift';
import type { CrewContracts } from '../crew-contracts/crew-contracts';
import type { PlantYard } from '../plant/plant-yard';
import type { SeatingCrew } from '../seating/seating-crew';
import type { RigPrep } from '../rig-prep/rig-prep';
import type { PatchCrew } from '../patch-crew/patch-crew';
import type { Soundcheck } from '../soundcheck/soundcheck';
import type { ShowControl } from '../show-control/show-control';
import type { LedTechnician } from '../led/led-technician';
import type { CableShift } from '../cable/cable-shift';
import type { CableCrew } from '../cable/cable-crew';
import type { BarrierShift } from '../barrier/barrier-shift';
import type { TelehandlerSideJob } from '../telehandler/side-job';
import type { FollowspotJob } from '../followspot/followspot-job';
import { CrewChat } from '../game/crew-chat';
import { crewLabel } from '../game/crew-speakers';
import { AudioEngine, ALL_GAFFER_CUES, type SfxName } from '../game/audio';
import { isBanterFrequency, type AudioPreferences, type BanterFrequency } from '../game/audio-preferences';
import {
  BANTER_OPTIONS,
  ONCE_PER_RUN_CUES,
  ambienceForLocation,
  bedForJob,
  JOB_BED,
  banterAttemptAt,
  banterGapMs,
  banterPoolForContext,
  clamp01,
  dispatchAudioTiming,
  doorOneShotForVehicle,
  doorSoundForVehicle,
  filterRecentOptional,
  firstBanterDelayMs,
  freshCues,
  hornForVehicle,
  impactSoundForEquipment,
  impactVolume,
  isLongKit,
  isNearBalanceMiss,
  isOptionalCueEvent,
  isWheeledKit,
  longestFilledRow,
  musicCueForMode,
  nextBanterAttemptMs,
  nextImpactVariant,
  pauseCueForCount,
  reactionForCue,
  recentOptionalEvents,
  retryCueForFailures,
  secretCueForContext,
  tightLoadSecretCue,
  truckIdleForVehicle,
  yardFallback,
  type GafferReactionName,
  type OptionalHistoryEntry,
} from './audio-mapping';
import { SubtitleLayer } from './subtitles';
import { PUBLIC_DEMO,DEMO_LEVELS,demoAllows,demoHasLevel,demoJobsHtml,demoNextLevel,demoStorage } from './public-demo';
import { PHONE_BANTER, PHONE_BANTER_EVENT, PHONE_BANTER_DURATION_MS, shouldShowPhoneBanter } from '../game/written-banter';
import { pieceAtCursor } from '../game/board';
import { pieceDims } from '../game/orientation';
import { gafferLine, type GafferKey } from '../game/dialogue';
import { EQUIPMENT, EQUIPMENT_BY_ID, equipmentDef } from '../game/equipment';
import { CAREER_LEVELS, CAREER_CHAPTERS } from '../game/levels/career';
import { isChapterBoss, starBalanceTarget } from '../game/levels/chapter-bosses';
import { getDailyLevel, utcDateKey } from '../game/levels/daily';
import { SCENIC_SHIFT } from '../game/levels/scenic-shift';
import { LIGHTING_RIG } from '../game/levels/lighting-rig';
import { SPLIT_LOAD_LEVELS } from '../game/levels/split-load';
import { FESTIVAL_SCENARIOS, scenarioJobs, type FestivalScenario } from '../game/levels/festival';
import { NIGHTMARE_LEVELS } from '../game/levels/nightmare';
import { locationDef, LOCATIONS } from '../game/locations';
import {
  ACHIEVEMENTS,
  CREW_KITS,
  LIVERIES,
  RANKS,
  activeCrewKit,
  activeLivery,
  currentRank,
  isLevelUnlocked,
  isVehicleUnlocked,
  nextRank,
  recordFestivalClear,
  recordRun,
  recordTetrisRun,
  totalStars,
  unlockedCrewKits,
  unlockedLevelNumber,
  unlockedLiveries,
  type AchievementDef,
  type CrewKitDef,
  type RecordOutcome,
} from '../game/progression';
import {
  browserStorage,
  readSave,
  resetSave,
  writeSave,
  type QualitySetting,
  type SaveData,
  type Settings,
  type StorageLike,
} from '../game/save';
import { LevelSession, totalManifestItems, type GhostInfo, type ManifestRow } from '../game/session';
import { readShift, writeShift } from '../game/shift-storage';
import { AdaptiveQualityMonitor } from '../game/adaptive-quality';
import { setJobQuality } from '../render/job-quality';
import { setFxQuality } from '../fx/fx-core';
import { TetrisSession } from '../game/tetris';
import type { GameMode, LevelDef, PlacedPiece, UpAxis, Vec3, Yaw } from '../game/types';
import { VEHICLES, VEHICLE_BY_ID, vehicleDef } from '../game/vehicles';
import { SceneController, QUALITY_PROFILES, type GhostSpec, type QualityLevel } from '../render/scene-controller';
import { speechClockFromVoicePlayback, type GafferVoicePlaybackLike } from '../render/gaffer-model';
import { loadJimV3 } from '../render/jim-v3';
import { renderEquipmentThumbnails, type ThumbnailMap } from '../render/thumbnails';
import { assetUrl, hasAsset } from '../assets';
import { ForkliftFrenzy, forkliftStars, forkliftLevelsDone, forkliftLevelCount } from '../forklift/forklift-frenzy';
import type { TrussMaster as TrussMasterInstance } from '../truss';
import type { KitShowroom as KitShowroomInstance } from '../showroom/kit-showroom';
import type { VehicleShowroom as VehicleShowroomInstance } from '../showroom/vehicle-showroom';
import { V2_META } from '../v2-meta';

type MenuScreen = 'home' | 'career' | 'workshop' | 'crew' | 'settings';
type Screen = MenuScreen | 'game';
type ModalKind =
  | 'brief'
  | 'mode-picker'
  | 'festival-picker'
  | 'pause'
  | 'result'
  | 'failed'
  | 'confirm-reset'
  | 'help'
  | 'tetris-brief'
  | 'stage-complete';
type PlaySession = LevelSession | TetrisSession;
interface ParkedShift {
  session: PlaySession;
  festival: FestivalState | null;
}
type DismissBehavior = 'close' | 'resume' | 'home' | 'pause';

interface ModeMeta {
  label: string;
  cardText: string;
  icon: string;
  color: string;
  ink: string;
  description: string;
}

const MODE_ORDER: GameMode[] = ['career', 'tea', 'getout', 'tetris', 'perfect', 'festival', 'daily', 'nightmare'];

const MODE_META: Record<GameMode, ModeMeta> = {
  career: {
    label: 'Career',
    cardText: '100 jobs. Seven ranks. One Gaffer.',
    icon: '★',
    color: '#ffd43b',
    ink: '#172044',
    description: 'Work your way from Newbie to The Gaffer through 100 hand-built, verified jobs.',
  },
  tea: {
    label: 'Tea Break',
    cardText: 'Any unlocked job. No countdown. Par still counts for ★★★.',
    icon: '☕',
    color: '#ff8b45',
    ink: '#1b2448',
    description: 'Replay any unlocked job without a countdown. The elapsed clock only matters for the third star.',
  },
  getout: {
    label: 'Get Out',
    cardText: 'Beat the clock and shut those doors.',
    icon: '⏱',
    color: '#ff536f',
    ink: '#ffffff',
    description: 'A countdown shift. Load it, balance it and strap it before the clock runs out.',
  },
  tetris: {
    label: 'Load of Blocks',
    cardText: 'Endless incoming kit. How far can you go?',
    icon: '▦',
    color: '#30bdf5',
    ink: '#10224c',
    description: 'A three-slot queue with no end. Load each piece as it arrives. The run ends when none of the incoming kit fits.',
  },
  perfect: {
    label: 'Perfect Load',
    cardText: 'Squeeze in the bonus kit. Chase the target.',
    icon: '◆',
    color: '#8a5cff',
    ink: '#ffffff',
    description: 'Load the required job, then pack optional bonus kit to hit the space-utilisation target.',
  },
  festival: {
    label: 'Festival Chaos',
    cardText: 'Load a run of trucks. Keep the crew moving.',
    icon: '♫',
    color: '#36cb81',
    ink: '#102a22',
    description: 'A sequence of jobs. Complete one truck, then roll straight into the next.',
  },
  daily: {
    label: 'Daily Shift',
    cardText: 'A fresh seeded job every UTC day.',
    icon: '☀',
    color: '#ffb220',
    ink: '#31210b',
    description: 'The same seeded puzzle for every crew, every day. Play it as many times as you like.',
  },
  nightmare: {
    label: 'Nightmare Shift',
    cardText: 'Extra kit, fragile loads, wrong motors.',
    icon: '☾',
    color: '#32226b',
    ink: '#ffffff',
    description: 'The hardest jobs in the yard, with deliberate surprises. Solvable, but not kind.',
  },
};

interface PendingBrief {
  level: LevelDef;
  mode: GameMode;
  festival?: FestivalState | null;
  dateKey?: string;
}

interface FestivalState {
  scenarioId: string;
  name: string;
  jobs: LevelDef[];
  index: number;
  results: RunResultLike[];
}

interface RunResultLike {
  stars: number;
  score: number;
  timeSec: number;
}

interface ResultContext {
  mode: GameMode;
  level: LevelDef;
  result: RunResultLike & { balance?: number; volumePct?: number; stackSense?: number; tidyBonus?: number; hints?: number; items?: number; tetrisItems?: number; waves?: number };
  outcome: RecordOutcome | null;
  newAchievements: AchievementDef[];
  rankUp: ReturnType<typeof currentRank> | null;
  festival?: FestivalState | null;
  festivalFinal?: boolean;
  festivalStage?: boolean;
  tetrisItems?: number;
  tetrisWaves?: number;
}

const WALLET_ICON = '<span class="wallet-icon" aria-hidden="true">★</span>';

type VoiceDelivery = NonNullable<ReturnType<AudioEngine['requestVoice']>>;
type YardLoopHandle = ReturnType<AudioEngine['startYardLoop']>;

/** Manifest captions, used only for the text fallback when a new cue cannot be delivered. */
const CUE_CAPTIONS: ReadonlyMap<string, string> = new Map(ALL_GAFFER_CUES.map((cue) => [cue.event, cue.caption]));

function esc(value: unknown): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmtClock(seconds: number, roundUp = false): string {
  const safe = Math.max(0, roundUp ? Math.ceil(seconds) : Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function starRow(count: number, label = true): string {
  const stars = [0, 1, 2].map((i) => `<span class="${i < count ? 'star-on' : 'star-off'}" aria-hidden="true">★</span>`).join('');
  return `<span class="star-row"${label ? ` aria-label="${count} out of 3 stars"` : ''}>${stars}</span>`;
}

function itemsIn(level: LevelDef): number {
  return totalManifestItems(level.manifest);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function manifestText(level: LevelDef): string {
  return `${itemsIn(level)} item${itemsIn(level) === 1 ? '' : 's'}`;
}

type ManifestGroup = 'all' | 'cases' | 'staging' | 'audio' | 'rigging' | 'loose';

const MANIFEST_GROUPS: readonly { key: Exclude<ManifestGroup, 'all'>; label: string }[] = [
  { key: 'cases', label: 'Cases' },
  { key: 'staging', label: 'Decks' },
  { key: 'audio', label: 'Audio' },
  { key: 'rigging', label: 'Rigging' },
  { key: 'loose', label: 'Loose' },
];

function manifestGroupOf(typeId: string): Exclude<ManifestGroup, 'all'> {
  const category = equipmentDef(typeId).category;
  return category === 'site' || category === 'accessories' ? 'loose' : category;
}

function bossTwistLabel(twist: LevelDef['twist']): string {
  switch (twist) {
    case 'surprise': return 'Surprise kit';
    case 'tight_balance': return 'Tight balance';
    case 'fragile_run': return 'Fragile run';
    case 'wrong_truck': return 'Wrong truck';
    default: return 'Chapter boss';
  }
}

function findCareerLevel(id: string): LevelDef | undefined {
  return CAREER_LEVELS.find((candidate) => candidate.id === id)
    ?? SPLIT_LOAD_LEVELS.find((candidate) => candidate.id === id);
}

function splitLoadUnlocked(save: SaveData): boolean {
  return unlockedLevelNumber(save) > 60;
}

function splitLevelUnlocked(save: SaveData, level: LevelDef): boolean {
  const index = SPLIT_LOAD_LEVELS.findIndex((candidate) => candidate.id === level.id);
  if (index < 0 || !splitLoadUnlocked(save)) return false;
  return index === 0 || (save.stars[SPLIT_LOAD_LEVELS[index - 1].id] ?? 0) > 0;
}

function levelVehicleLabel(level: LevelDef): string {
  return (level.vehicleIds ?? [level.vehicleId]).map((id) => vehicleDef(id).short).join(' + ');
}

function chapterFor(level: LevelDef): { index: number; name: string } {
  const index = Math.max(0, Math.min(9, Math.floor((level.number - 1) / 10)));
  return { index, name: CAREER_CHAPTERS[index] ?? 'Bonus shift' };
}

function achievementCount(): number {
  return ACHIEVEMENTS.length;
}

function levelIconBadge(level: LevelDef): string {
  return `JOB ${String(level.number).padStart(3, '0')}`;
}

/** Longest the results wait for Jim's last line; the longest recording is 3.6 s. */
const RESULT_LINE_MAX_MS = 5000;
/** Longest the last line waits for Jim to arrive, on a device too slow to walk him there in time. */
const JIM_ARRIVES_MAX_MS = 12000;

export class LoadOutApp {
  private dispatchLineDone: Promise<void> = Promise.resolve();
  private dispatchLineEnded: (() => void) | null = null;
  private readonly appEl: HTMLElement;
  private readonly storage: StorageLike | null;
  private save: SaveData;
  private scene!: SceneController;
  private readonly audio = new AudioEngine();
  private readonly subtitles: SubtitleLayer;
  /** Last voice cue delivered by the core engine (drives mouth + debug state). */
  private voiceDelivery: VoiceDelivery | null = null;
  /** A crew member's line. Kept apart from Jim's, so nothing of his reacts to it. */
  private crewDelivery: VoiceDelivery | null = null;
  private readonly crewChat = new CrewChat(this.audio, 'loading');
  /** Cue one-offs already delivered in the current shift. */
  private saidCues = new Set<string>();
  /** Cues waiting for the current voice line / result moment to finish. */
  private pendingCues: { events: string[]; attempts: number } | null = null;
  private lastCueRequest: { event: string; caption: string; at: number } | null = null;
  private lastCueFallback: { event: string; caption: string; at: number } | null = null;
  private lastCueRejection: { event: string; at: number; busy: boolean } | null = null;
  private voiceHistory: { event: string; caption: string; at: number; seconds: number }[] = [];
  private pauseCount = 0;
  private teaCount = 0;
  private runMistakes = 0;
  private runStreak = 0;
  private failuresThisLevel = 0;
  private lastFailedLevelId: string | null = null;
  private tutorialTimer = 0;
  private tutorialSaid = new Set<string>();
  private tutorialIdleAt = 0;
  private pendingRetryCue: string[] = [];
  private jimEntrySession: LevelSession|null=null;
  private jimIntroPending=false;
  private jimIdleSeconds=0;
  private jimIdleMoves=0;
  private jimVisitSpent=false;
  private jimVisitSpoken=false;
  private nextBanterAt = 0;
  private lastPhoneBanterAt: number | null = null;
  /** Recent optional deliveries (banter/pause/secret) for repetition prevention. */
  private optionalHistory: OptionalHistoryEntry[] = [];
  private optionalInFlight: string | null = null;
  private lastOptionalEndedAt = 0;
  private lastOptionalStartDeadline = 0;
  private lastBanterPool: string[] = [];
  private lastBanterAttemptAt = 0;
  private castorMoveAt = 0;
  private castorSpeed = 0;
  private castorLastPointer: { x: number; y: number; t: number } | null = null;
  private rotateStreak = 0;
  private lastPlacementAt = 0;
  private lastImpactAt = 0;
  private impactVariant: 1 | 2 | 0 = 0;
  private lastKitImpact: { base: string; at: number } | null = null;
  private ambienceLocation: string | null = null;
  private truckIdleLoop: YardLoopHandle | null = null;
  private tailLiftLoop: YardLoopHandle | null = null;
  private castorLoop: YardLoopHandle | null = null;
  private resultCueEvents: string[] = [];
  private audioLog: { kind: string; id: string; at: number }[] = [];
  private thumbs: ThumbnailMap = {};
  private forklift: ForkliftFrenzy | null = null;
  private truss: TrussMasterInstance | null = null;
  private showroom: VehicleShowroomInstance | null = null;
  private kitShowroom: KitShowroomInstance | null = null;
  private telehandler: TelehandlerSideJob | null = null;
  private barrierShift: Pick<BarrierShift, 'root' | 'update' | 'destroy'> | null = null;
  private restockShift:RestockShift|null=null;
  private carParkShift:CarParkShift|null=null;
  private waterRoundShift:WaterRoundShift|null=null;
  private signalRoundShift:SignalRoundShift|null=null;
  private sortCageRoundShift:SortCageRoundShift|null=null;
  private yellowFoldingShift:YellowFoldingShift|null=null;
  private redCanShift:RedCanShift|null=null;
  private cableCrew: CableCrew | CableShift | null = null;
  private receivingJob: DeliveryReceiving | null = null;
  private siteAccessJob: SiteAccess | null = null;
  private rigPrepJob: RigPrep | null = null;
  private patchCrewJob: PatchCrew | null = null;
  private soundcheckJob: Soundcheck | null = null;
  private showControlJob: ShowControl | null = null;
  private ledTechnician: LedTechnician | null = null;
  private seatingCrew: SeatingCrew | null = null;
  private flooringCrew: FlooringCrew | import('../flooring/mat-shift').MatShift | null = null;
  private powerCrew: PowerCrew | null = null;
  private venueJob: VenueTakeover | CreativeEvent | null = null;
  private festivalJob: FieldToFestivalJob | null = null;
  private tourDayJob: TourDayJob | null = null;
  private stadiumJob: StadiumChangeoverJob | null = null;
  private nyeJob: NyeJob | RiversideJob | StadiumPyroJob | ToiletJob | RefuseJob | null = null;
  private droneJob: DroneJob | null = null;
  private pontoonJob: PontoonJob | null = null;
  private followspot: FollowspotJob | null = null;
  private crewContracts: CrewContracts | null = null;
  private emptiesJob: EmptiesJob | null = null;
  private plantDrop: PlantDropShift | null = null;
  private lampFocus: LampFocusShift | null = null;
  private changeover: ChangeoverShift | null = null;
  private trussHoists: TrussHoistsShift | null = null;
  private chairClearUp: ChairClearUpShift | null = null;
  private roofLamps: RoofLampsShift | null = null;
  private exteriorJob: ExteriorJob | null = null;
  private plantYard: PlantYard | null = null;
  private operationsIndex:OperationsIndex|null=null;
  private overlayOpening: 'stadium-exterior' | 'ops-index' | 'empties' | 'advanced-contracts' | 'plant-yard' | 'plant-drop' | 'lamp-focus' | 'truss-hoists' | 'chair-clear-up' | 'changeover' | 'roof-lamps' | 'kit-showroom' | 'truss' | 'showroom' | 'telehandler' | 'followspot' | 'barrier' | 'cable' | 'led' | 'seating' | 'flooring' | 'power' | 'festival' | 'show-control' | 'soundcheck' | 'patch-crew' | 'rig-prep' | 'site-access' | 'receiving' | 'venue' | 'restock' | 'car-park' | 'water-round' | 'yellow-folding' | 'red-can-round' | 'sort-cage-round' | 'signal-round' | null = null;
  private inertShell: HTMLElement[] = [];
  private overlayReturnAction: string | null = null;
  private overlayReturnScreen: MenuScreen = 'home';
  private workshopGroup: WorkshopGroupId | null = null;
  private workshopLed = false;

  private screen: Screen = 'home';
  private parked: ParkedShift | null = null;
  private lastShiftSaveAt = 0;
  private play: PlaySession | null = null;
  private playMode: GameMode | null = null;
  private playLevel: LevelDef | null = null;
  private festival: FestivalState | null = null;
  private pendingBrief: PendingBrief | null = null;
  private resultContext: ResultContext | null = null;
  private modalKind: ModalKind | null = null;
  private modalDismissible = true;
  private modalDismissBehavior: DismissBehavior = 'close';
  private modalBeforeFocus: HTMLElement | null = null;
  private helpVideoAudioMuted = false;
  /** Moves count at which the last free nudge was shown; a second press reveals a placement. */
  private hintNudgeMoves: number | null = null;
  /** Non-voice hint guidance stays in the dock coach after a caption bubble disappears. */
  private hintNotice: string | null = null;
  /** Active department filter for the late-game kit tray. */
  private manifestGroup: ManifestGroup = 'all';
  /** Non-null while an open modal has temporarily hidden the dialogue caption layer. */
  private modalSuppressedSubtitles: boolean | null = null;

  private isTetrisMode = false;
  private autoQuality: QualityLevel = 'high';
  private readonly adaptiveQuality = new AdaptiveQualityMonitor();

  private rafHandle = 0;
  private lastFrame = 0;
  private timeSec = 0;
  private hudClockAccum = 0;
  private lastHudSecond = -1;
  private timeWarned = false;
  private lastTickSecond = -1;
  private readyAnnounced = false;
  private timeoutPending = false;
  private tetrisFinishScheduled = false;
  private completionScheduled = false;
  private scheduledTimers: number[] = [];
  private tutorial: { active: boolean; selectedOnce: boolean; placedOnce: boolean; readyOnce: boolean } = {
    active: false,
    selectedOnce: false,
    placedOnce: false,
    readyOnce: false,
  };

  private activePointers = new Map<number, { x: number; y: number }>();
  private gesture: 'orbit' | 'item' | 'pinch' | null = null;
  private primaryPointerId: number | null = null;
  private pointerStart = { x: 0, y: 0 };
  private lastOrbit = { x: 0, y: 0 };
  private orbitMoved = false;
  private pinchDistance = 0;

  private bubbleHideAt = 0;
  private installPrompt: { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> } | null = null;

  constructor(appEl: HTMLElement) {
    this.appEl = appEl;
    this.appEl.classList.add('app');
    this.storage = PUBLIC_DEMO ? demoStorage(browserStorage()) : browserStorage();
    this.save = readSave(this.storage);
    try {
      this.parked = this.restoreParkedShift();
    } catch {
      // A malformed or obsolete checkpoint must not block the title screen.
      this.parked = null;
    }
    this.thumbs = renderEquipmentThumbnails();
    this.buildShell();
    this.subtitles = new SubtitleLayer(this.appEl);
    this.audio.setSpeechListener((delivery) => this.onVoiceDelivery(delivery));
    // The app plays equipment-specific yard samples itself (impacts, horn, doors,
    // tail lift, castors, reverse beep). Disable those legacy sample mappings so
    // only the synth fallback remains if a pack file is ever missing.
    this.audio.setLegacySfxMapping({
      place: null,
      drop: null,
      horn: null,
      doors: null,
      tailLift: null,
      wheels: null,
      tick: null,
    });
    this.scene = new SceneController(this.byId<HTMLCanvasElement>('game-canvas'));
    this.autoQuality = window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
    this.adaptiveQuality.configureAuto(this.autoQuality, performance.now());
    this.applyAudioAndMotion();
    this.applyQualityFromSettings();
    this.bindEvents();
    this.updateNav('home');
    this.showScreen('home');
    this.startLoop();


  }

  // ----- DOM shell -------------------------------------------------------------

  private buildShell(): void {
    this.appEl.innerHTML = `
      <div class="canvas-wrap" id="canvas-wrap">
        <canvas id="game-canvas" aria-label="3D truck loading bay" aria-describedby="ghost-readout" tabindex="0"></canvas>
        <div class="ghost-tools" id="ghost-tools" hidden>
          <span class="ghost-readout" id="ghost-readout" role="status" aria-live="polite" aria-atomic="true">Drag to move</span>
          <span class="ghost-layer" id="ghost-layer" aria-live="polite">Layer 1</span>
          <button type="button" class="mini-button" id="layer-up" data-action="layer-up" aria-label="Move preview up one layer" title="Raise preview">↑</button>
          <button type="button" class="mini-button" id="layer-down" data-action="layer-down" aria-label="Move preview down one layer" title="Lower preview">↓</button>
        </div>
        <div class="stage-tools" id="stage-tools" aria-label="Camera controls" hidden>
          <span class="stage-tools-title" aria-hidden="true">View</span>
          <button type="button" class="tool-button" data-action="cam-left" aria-label="Rotate camera left" title="Rotate camera left">⟲</button>
          <button type="button" class="tool-button" data-action="cam-right" aria-label="Rotate camera right" title="Rotate camera right">⟳</button>
          <button type="button" class="tool-button" data-action="cam-plus" aria-label="Zoom in" title="Zoom in">＋</button>
          <button type="button" class="tool-button" data-action="cam-minus" aria-label="Zoom out" title="Zoom out">－</button>
          <button type="button" class="tool-button" data-action="cam-reset" aria-label="Reset camera" title="Reset camera">◎</button>
        </div>
      </div>

      <div class="menu-layer" id="menu-layer">
        <div class="menu-chrome">
          <header class="menu-top">
            <div class="menu-brand"><img class="studio-mark" src="${assetUrl('brand.studio.cockney-lockup')}" alt="" width="44" height="39" decoding="async"><span>COCKNEY ENTERTAINMENT</span></div>
            <div class="menu-header-actions"><button type="button" class="menu-help-button" data-action="menu-help" aria-label="Help and video guides" title="Help and video guides">? Help</button><span class="build-status"><span class="version-pill" id="version-pill">v${esc(__APP_VERSION__)} · ${PUBLIC_DEMO?'DEMO':esc(__APP_BUILD_ID__==='unverified'?'local':__APP_BUILD_ID__.slice(0,7))}</span><span class="beta-tag" aria-label="Beta release">BETA</span></span></div>
          </header>
          <nav class="menu-nav" aria-label="Main navigation"${PUBLIC_DEMO ? ' style="grid-template-columns:repeat(2,minmax(0,1fr))"' : ''}>
            <button type="button" class="nav-item" data-action="nav-home" data-nav="home">${menuIcon('home')}<span>Home</span></button>
            ${PUBLIC_DEMO ? '' : `<button type="button" class="nav-item" data-action="nav-career" data-nav="career">${menuIcon('career')}<span>Career</span></button>`}
            ${PUBLIC_DEMO ? '' : `<button type="button" class="nav-item" data-action="nav-workshop" data-nav="workshop">${menuIcon('workshop')}<span>Workshop</span></button>`}
            ${PUBLIC_DEMO ? '' : `<button type="button" class="nav-item" data-action="nav-crew" data-nav="crew">${menuIcon('crew')}<span>Crew</span></button>`}
            <button type="button" class="nav-item" data-action="nav-settings" data-nav="settings">${menuIcon('settings')}<span>Settings</span></button>
          </nav>
        </div>
        <main class="menu-content" id="menu-content" aria-label="Game menu">
          <section class="screen screen-home" id="screen-home" aria-label="Home"></section>
          <section class="screen" id="screen-career" aria-label="Career" hidden></section>
          <section class="screen screen-workshop" id="screen-workshop" aria-label="Crew workshop" hidden></section>
          <section class="screen" id="screen-crew" aria-label="Crew locker" hidden></section>
          <section class="screen" id="screen-settings" aria-label="Settings" hidden></section>
        </main>
      </div>

      <header class="hud" id="hud" hidden>
        <button type="button" class="icon-button hud-pause" data-action="pause" aria-label="Pause shift" title="Pause">Ⅱ</button>
        <div class="hud-title">
          <span class="hud-mode" id="hud-mode">Career</span>
          <h1 id="hud-title">Loading…</h1>
          <div class="hud-progress" aria-hidden="true"><i id="hud-progress-fill"></i></div>
        </div>
        <div class="hud-stats">
          <div class="hud-time">
            <span id="hud-time-label">Time</span>
            <strong id="hud-time-value">0:00</strong>
          </div>
          <button type="button" class="icon-button" data-action="open-help" aria-label="How to play" title="How to play">?</button>
        </div>
      </header>

      <footer class="dock" id="dock" hidden>
        <div class="gaffer-slot" id="gaffer-slot">
          <div class="gaffer-idle" id="gaffer-idle" aria-hidden="true">

            <span class="gaffer-idle-copy"><strong>THE GAFFER</strong> · watching the load</span>
          </div>
          <div class="gaffer-bubble" id="gaffer-bubble" role="status" aria-live="polite" hidden>

            <span class="gaffer-copy"><span class="gaffer-name">THE GAFFER</span> <span id="gaffer-text"></span></span>
          </div>
        </div>
        <div class="fleet-tabs" id="fleet-tabs" role="group" aria-label="Vehicles" hidden></div>
        <div class="dock-topline">
          <span id="dock-title">MANIFEST</span>
          <span id="dock-progress">0 / 0 loaded</span>
        </div>
        <div class="manifest-tray" id="manifest-tray" hidden></div>
        <div class="manifest-chips" id="manifest-chips" role="group" aria-label="Equipment manifest"></div>
        <div class="dock-meters">
          <div class="meter">
            <span class="meter-label">Balance</span>
            <span class="meter-track"><i id="balance-fill" class="meter-fill"></i></span>
            <b id="balance-value">0</b>
          </div>
          <div class="meter" id="space-meter">
            <span class="meter-label" id="space-label">Space</span>
            <span class="meter-track"><i id="space-fill" class="meter-fill meter-fill-alt"></i><em id="space-target-mark" class="meter-target" hidden aria-hidden="true"></em></span>
            <b id="space-value">0%</b>
          </div>
        </div>
        <div class="dock-actions">
          <button type="button" class="action-button" data-action="rotate" id="rotate-btn" aria-label="Rotate selected kit 90 degrees" title="Rotate (R)"><span class="action-icon" aria-hidden="true">↻</span><small>Rotate</small></button>
          <button type="button" class="action-button" data-action="tip" id="tip-btn" aria-label="Tip or stand selected kit" title="Tip / stand (T)"><span class="action-icon" aria-hidden="true">↕</span><small id="tip-label">Tip</small></button>
          <button type="button" class="action-button" data-action="undo" id="undo-btn" aria-label="Undo last action" title="Undo (U)"><span class="action-icon" aria-hidden="true">↶</span><small>Undo</small></button>
          <button type="button" class="action-button" data-action="hint" id="hint-btn" aria-label="Show a hint" title="Hint (H) — nudge first, then reveal a placement"><span class="action-icon" aria-hidden="true">?</span><small>Hint</small></button>
          <button type="button" class="send-button" data-action="send" id="send-btn"><span id="send-label">Strap &amp; Send</span><small id="send-sub">Load it all first</small></button>
        </div>
        <p class="dock-coach" id="dock-coach">Tap a kit box, then drag it into the van.</p>
      </footer>

      <div class="modal-root" id="modal-root" hidden></div>
      <div class="toast-root" id="toast-root" role="status" aria-live="polite" aria-atomic="true"></div>
    `;
  }

  private byId<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing element #${id}`);
    return element as T;
  }

  private query<T extends Element = Element>(selector: string, root: ParentNode = document): T | null {
    return root.querySelector(selector) as T | null;
  }

  // ----- Persistence / sound ---------------------------------------------------

  private persist(): void {
    if (!writeSave(this.save, this.storage)) {
      this.toast('Could not save progress on this device. Storage may be full or blocked.', 4200);
    }
  }

  private restoreParkedShift(): ParkedShift | null {
    const value = readShift(this.storage);
    if (!value || typeof value !== 'object') return null;
    const entry = value as { mode?: GameMode; levelId?: string; dateKey?: string; festival?: { scenarioId?: string; index?: number; results?: FestivalState['results'] }; payload?: unknown };
    const mode = entry.mode;
    if (!mode || !MODE_ORDER.includes(mode)) return null;
    if (PUBLIC_DEMO && !demoHasLevel(entry.levelId, mode)) return null;
    if (mode === 'tetris') {
      const session = TetrisSession.fromCheckpoint(entry.payload);
      return session ? { session, festival: null } : null;
    }
    let festival: FestivalState | null = null;
    let level: LevelDef | undefined;
    if (mode === 'festival') {
      const f = entry.festival;
      const scenario = FESTIVAL_SCENARIOS.find((candidate) => candidate.id === f?.scenarioId);
      if (!scenario || !f || typeof f.index !== 'number' || !Number.isInteger(f.index)) return null;
      const jobs = scenarioJobs(scenario);
      level = jobs[f.index];
      if (!Array.isArray(f.results) || f.results.length !== f.index || f.results.some((r) => !r || ![r.stars, r.score, r.timeSec].every((x) => Number.isFinite(x) && x >= 0))) return null;
      festival = { scenarioId: scenario.id, name: scenario.name, jobs, index: f.index, results: f.results };
    } else if (mode === 'daily') {
      if (typeof entry.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.dateKey)) return null;
      const date = new Date(`${entry.dateKey}T00:00:00Z`);
      if (!Number.isFinite(date.getTime()) || utcDateKey(date) !== entry.dateKey) return null;
      level = getDailyLevel(entry.dateKey);
    } else {
      level = [SCENIC_SHIFT, LIGHTING_RIG, ...DISPATCH_JOBS, ...(mode === 'nightmare' ? NIGHTMARE_LEVELS : CAREER_LEVELS)].find((candidate) => candidate.id === entry.levelId);
    }
    if (!level || level.id !== entry.levelId) return null;
    const session = LevelSession.fromCheckpoint({
      level, mode, includeOptional: mode === 'perfect', timeLimitSec: mode === 'getout' ? level.timeLimit : null,
      dateKey: mode === 'daily' ? entry.dateKey : undefined,
      stageIndex: festival?.index, stageTotal: festival?.jobs.length,
    }, entry.payload);
    return session ? { session, festival } : null;
  }

  private saveParkedShift(session: PlaySession, festival: FestivalState | null): boolean {
    const payload = session.checkpoint();
    if (!payload) return false;
    this.parked = { session, festival };
    this.lastShiftSaveAt = Date.now();
    return writeShift(this.storage, {
      mode: session.mode, levelId: session.level.id,
      dateKey: session instanceof LevelSession ? session.dateKey : undefined,
      festival: festival ? { scenarioId: festival.scenarioId, index: festival.index, results: festival.results } : undefined,
      payload,
    });
  }

  private parkShift(): boolean {
    return this.play?.status === 'playing' ? this.saveParkedShift(this.play, this.festival) : false;
  }

  private forgetShift(): void {
    this.parked = null;
    writeShift(this.storage, null);
  }

  private async resumeParkedShift(): Promise<void> {
    const parked = this.parked;
    if (!parked) return;
    const { session, festival } = parked;
    if (session instanceof TetrisSession) this.startTetris(session);
    else {
      if (dispatchJob(session.level.id)) {
        const origin = this.screen;
        const button = this.appEl.querySelector<HTMLButtonElement>('[data-action="resume-shift"]');
        if (button?.disabled) return;
        if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
        try { const kit = await import('../truss/kit-models'); await kit.loadKitModels(session.level.manifest.map(row => row.typeId)); }
        catch (error) { console.warn('Cargo art could not be prepared', error); }
        finally { if (button) { button.disabled = false; button.removeAttribute('aria-busy'); } }
        if (this.parked !== parked || this.screen !== origin) return;
      }
      this.startLevel(session.level, session.mode, { festival, dateKey: session.dateKey, restored: session });
    }
  }

  private audioPreferences(): AudioPreferences {
    const s = this.save.settings;
    return {
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      ambienceVolume: s.ambienceVolume,
      voiceVolume: s.voiceVolume,
      voiceEnabled: s.voiceEnabled,
      familyFriendly: s.familyFriendly,
      banterFrequency: s.banterFrequency,
      subtitles: s.subtitles,
      muteAll: s.muteAll,
    };
  }

  private applyAudioAndMotion(): void {
    const prefs = this.audioPreferences();
    this.audio.setSettings(prefs);
    this.subtitles.setEnabled(prefs.subtitles);
    this.appEl.classList.toggle('audio-muted', prefs.muteAll);
    const muteNote = this.appEl.querySelector<HTMLElement>('#mute-note');
    if (muteNote) muteNote.hidden = !prefs.muteAll;
    this.appEl.classList.toggle('reduce-motion', this.save.settings.reducedMotion);
    this.scene.setReducedMotion(this.save.settings.reducedMotion);
    this.scene.setAutoOrbit(this.screen !== 'game');
  }

  // ----- Voice cue delivery (Gaffer 100) --------------------------------------

  /** Small rolling log of audio triggers for debug / QA. */
  private logAudio(kind: string, id: string): void {
    this.audioLog.push({ kind, id, at: Date.now() });
    if (this.audioLog.length > 60) this.audioLog.shift();
  }

  private setMusic(cue: 'menu' | 'loading' | 'timed'): void {
    this.audio.setMusicCue(cue);
    this.logAudio('music', cue);
  }

  /** Core engine callback: a cue started, or speech ended / failed / was interrupted. */
  private onVoiceDelivery(delivery: VoiceDelivery | null): void {
    if (delivery && delivery.speaker !== 'gaffer') {
      this.crewDelivery = delivery;
      this.subtitles.show({
        speaker: crewLabel(delivery.speaker),
        crew: delivery.speaker,
        caption: delivery.caption,
        event: delivery.event,
        seconds: delivery.seconds,
        audible: delivery.audible,
        stillActive: () => this.crewDelivery === delivery,
      });
      this.logAudio('crew-voice', delivery.event);
      return;
    }
    if (!delivery && this.crewDelivery) {
      this.crewDelivery = null;
      this.subtitles.hide();
      // Later, because Jim may be taking the floor in this very call.
      queueMicrotask(() => this.flushPendingCues());
      return;
    }
    this.voiceDelivery = delivery;
    if (delivery?.event !== 'truck.dispatch') {
      this.dispatchLineEnded?.();
      this.dispatchLineEnded = null;
    }
    if (!delivery) {
      const endedOptional = this.optionalInFlight;
      this.optionalInFlight = null;
      this.subtitles.hide();
      this.scene.gafferStopSay();
      if (endedOptional) {
        // Optional banter/pause ended: the next optional attempt waits the real
        // mode gap (normal 35 s / chatty 12 s) after this end, not a fixed tick.
        const now = performance.now();
        this.lastOptionalEndedAt = now;
        const mode = this.save.settings.banterFrequency;
        if (mode === 'normal' || mode === 'chatty') {
          this.nextBanterAt = Math.max(this.nextBanterAt, banterAttemptAt(now, mode));
        }
      }
      this.flushPendingCues();
      return;
    }
    // New dialogue captions go only through the subtitle layer. The old speech
    // bubble is for non-voice guidance; hide it so two captions never overlap.
    this.hideBubble();
    const reaction: GafferReactionName = reactionForCue(delivery.event, delivery.category);
    const portrait = delivery.event.endsWith('.tea') || delivery.event === 'pause.open'
      ? 'tea'
      : delivery.category === 'mistake'
        ? 'grumpy'
        : ({ wave: 'welcome', point: 'thinking', shrug: 'grumpy', cheer: 'victory', nod: 'cheeky' } as const)[reaction];
    this.subtitles.show({
      portrait,
      speaker: 'THE GAFFER',
      caption: delivery.caption,
      event: delivery.event,
      seconds: delivery.seconds,
      audible: delivery.audible,
      // Fallback auto-hide only; the listener null below is the real end signal.
      stillActive: () => this.voiceDelivery === delivery,
    });
    // Caption drives the viseme lip sync. When the engine exposes a live playback
    // clock (currentTime + analyser RMS) the rig follows the real voice position and
    // amplitude; the helper rejects a stale event/token, and a null/closed read closes
    // the mouth. Without the accessor the rig falls back to its own elapsed clock.
    const readPlayback = (this.audio as unknown as { getVoicePlaybackState?: () => GafferVoicePlaybackLike | null }).getVoicePlaybackState;
    const clock =
      typeof readPlayback === 'function'
        ? speechClockFromVoicePlayback(() => readPlayback.call(this.audio) as GafferVoicePlaybackLike, { event: delivery.event })
        : null;
    this.scene.gafferSay(delivery.seconds, delivery.caption, clock);
    this.scene.gafferReact(reaction, Math.max(1.2, Math.min(2.4, delivery.seconds * 0.65)));
    this.lastCueRequest = { event: delivery.event, caption: delivery.caption, at: performance.now() };
    this.voiceHistory.push({ event: delivery.event, caption: delivery.caption, at: Date.now(), seconds: delivery.seconds });
    if (this.voiceHistory.length > 12) this.voiceHistory.shift();
    this.logAudio('voice', delivery.event);
    if (delivery.optional) {
      this.optionalInFlight = delivery.event;
      this.optionalHistory.push({ event: delivery.event, at: Date.now() });
      if (this.optionalHistory.length > 40) this.optionalHistory.shift();
      const mode = this.save.settings.banterFrequency;
      if (mode === 'normal' || mode === 'chatty') {
        // The director sets nextJokeAt = start + seconds + 0.35 s guard + gap.
        this.nextBanterAt = Math.max(
          this.nextBanterAt,
          performance.now() + (delivery.seconds + 0.35) * 1000 + banterGapMs(mode) + 450,
        );
        this.lastOptionalStartDeadline = this.nextBanterAt;
      }
    }
  }

  /**
   * Ask the core director for the best eligible cue for this game event.
   * `eligible` must contain only cues that are true for the current state.
   */
  private knowsCue(event: string): boolean {
    try {
      return typeof this.audio.hasVoiceCue === 'function' ? this.audio.hasVoiceCue(event) : CUE_CAPTIONS.has(event);
    } catch {
      return CUE_CAPTIONS.has(event);
    }
  }

  /** Last-resort non-voice content fallback when a new cue is invalid or cannot start. */
  private showCueFallback(event: string | undefined, seconds = 4.2): void {
    if (!event) return;
    const caption = CUE_CAPTIONS.get(event);
    if (!caption) return;
    if (this.screen !== 'game') return;
    if (this.save.settings.banterFrequency === 'off') return;
    if (!this.save.settings.voiceEnabled && !this.save.settings.subtitles) return;
    this.lastCueFallback = { event, caption, at: Date.now() };
    this.logAudio('cue-fallback', event);
    this.showBubble(caption, Math.round(seconds * 1000));
  }

  private requestCues(
    events: readonly string[],
    options: { force?: boolean; queueIfBusy?: boolean; contentFallback?: boolean } = {},
  ): VoiceDelivery | null {
    const raw = [...new Set(events)];
    // Never pass an unknown cue id to the engine: drop it and record it for QA.
    const known = raw.filter((event) => this.knowsCue(event));
    for (const event of raw) if (!known.includes(event)) this.logAudio('cue-invalid', event);
    const eligible = freshCues(known, this.saidCues);
    if (eligible.length === 0) {
      if (options.contentFallback && raw.length > 0 && known.length === 0) this.showCueFallback(raw[0]);
      return null;
    }
    // Never let the legacy clip pack and a new pack cue speak over each other.
    let delivery: VoiceDelivery | null = null;
    let threw = false;
    try {
      delivery = this.audio.requestVoice(eligible, options.force ? { force: true } : undefined);
    } catch (error) {
      threw = true;
      this.logAudio('cue-error', eligible[0] ?? 'unknown');
      console.warn('Gaffer cue request failed; using the content fallback.', error);
    }
    if (delivery) {
      this.saidCues.add(delivery.event);
      this.lastCueRejection = null;
      return delivery;
    }
    const busy = Boolean(this.audio.getAudioDebugState().voice.busy);
    this.lastCueRejection = { event: eligible[0] ?? 'unknown', at: Date.now(), busy };
    if (options.queueIfBusy && busy) {
      this.pendingCues = { events: [...eligible], attempts: 0 };
      this.schedulePendingCueFlush();
      return null;
    }
    // A required cue that could not even be attempted (invalid id / API error /
    // empty manifest) falls back to its caption as plain guidance. Normal
    // busy/cooldown/quiet/off outcomes do not duplicate dialogue.
    if (options.contentFallback && (threw || (!busy && !this.voiceDelivery && !options.force))) {
      this.showCueFallback(eligible[0]);
    }
    return null;
  }

  private pendingCueTimer = 0;

  private schedulePendingCueFlush(): void {
    if (this.pendingCueTimer) return;
    this.pendingCueTimer = window.setTimeout(() => {
      this.pendingCueTimer = 0;
      this.flushPendingCues();
    }, 140);
  }

  /** Deliver a queued result/reward cue as soon as the current voice line ends. */
  private flushPendingCues(): void {
    const pending = this.pendingCues;
    if (!pending) return;
    pending.attempts += 1;
    const eligible = freshCues(pending.events, this.saidCues);
    if (eligible.length === 0) {
      this.pendingCues = null;
      return;
    }
    let delivery: VoiceDelivery | null = null;
    try {
      delivery = this.audio.requestVoice(eligible);
    } catch {
      this.logAudio('cue-error', eligible[0] ?? 'unknown');
    }
    if (delivery) {
      this.saidCues.add(delivery.event);
      this.pendingCues = null;
      return;
    }
    const busy = Boolean(this.audio.getAudioDebugState().voice.busy);
    if (!busy || pending.attempts >= 14) this.pendingCues = null;
    else this.schedulePendingCueFlush();
  }

  private clearPendingCues(): void {
    this.pendingCues = null;
    if (this.pendingCueTimer) {
      window.clearTimeout(this.pendingCueTimer);
      this.pendingCueTimer = 0;
    }
  }

  private resolvedQuality(): QualityLevel {
    const setting = this.save.settings.quality;
    if (setting === 'auto') return this.autoQuality;
    return setting;
  }

  private applyQualityFromSettings(): void {
    const quality = this.resolvedQuality();
    // Keep the adaptive monitor's manual/auto mode in sync even outside gameplay.
    // Deliberately no ceiling argument: after Auto steps down, `autoQuality` is the
    // current level, not a new ceiling (only configureAuto / an explicit Auto pick
    // sets the ceiling). Passing it here would make recovery impossible.
    this.adaptiveQuality.setSetting(this.save.settings.quality, performance.now());
    setJobQuality(this.save.settings.quality);
    this.scene.setQuality(quality, window.devicePixelRatio || 1);
    setFxQuality(quality);
    this.scene.setAutoOrbit(this.screen !== 'game');
  }

  // ----- World audio: ambience, vehicle brakes, doors, impacts ------------------

  private startAmbience(locationId: string, weather?: string): void {
    const plan = ambienceForLocation(locationId, weather);
    this.audio.setAmbience(plan.primary, { rain: plan.rain });
    this.ambienceLocation = locationId;
    this.logAudio('ambience', plan.primary ?? 'none');
    const ids = [plan.primary, ...(plan.rain ? ['venue.rain_on_roof'] : [])].filter((id): id is string => Boolean(id));
    void this.audio.preloadYard(ids);
  }

  private stopCastorLoop(fade = 0.1): void {
    if (!this.castorLoop) return;
    this.castorLoop.stop(fade);
    this.castorLoop = null;
    this.castorSpeed = 0;
  }

  /**
   * Castors roll only while a wheeled case is actually moving across the bed
   * (pointer drag or arrow-key ghost move). Merely selecting a wheeled case does
   * NOT start the loop; call this only when the ghost anchor really changed.
   */
  private rollWheeledKit(speedPxPerMs = 0.5): void {
    if (this.screen !== 'game' || this.modalKind) return;
    const play = this.play;
    if (!(play instanceof LevelSession) || play.status !== 'playing' || !play.selected || !isWheeledKit(play.selected.typeId)) return;
    this.castorMoveAt = performance.now();
    this.castorSpeed = Math.max(0, Math.min(1.4, Number.isFinite(speedPxPerMs) ? speedPxPerMs : 0.4));
    if (!this.castorLoop) {
      this.castorLoop = this.audio.startYardLoop('kit.castors_smooth', {
        volume: 0.85,
        fadeIn: 0.05,
        rate: 0.8,
      });
      this.logAudio('loop', 'kit.castors_smooth');
    }
    // Gentle speed tracking while rolling (clamped by the core's 0.65..1.5 range).
    this.castorLoop?.setRate(0.72 + Math.min(0.62, this.castorSpeed * 0.45));
  }

  /** Per-frame: stop the roll as soon as the pointer has been still for 220 ms. */
  private tickCastorLoop(): void {
    if (!this.castorLoop) return;
    if (performance.now() - this.castorMoveAt > 220) this.stopCastorLoop(0.08);
  }

  /** Selection/placement changed: a loop must never survive a non-wheeled or empty hand. */
  private settleCastorLoop(): void {
    const play = this.play;
    if (!(play instanceof LevelSession) || play.status !== 'playing' || !play.selected || !isWheeledKit(play.selected.typeId)) {
      this.stopCastorLoop(0.07);
    }
  }

  private stopTruckAudio(fade = 0.14): void {
    if (this.tailLiftLoop) {
      this.tailLiftLoop.stop(fade);
      this.tailLiftLoop = null;
    }
    if (this.truckIdleLoop) {
      this.truckIdleLoop.stop(fade);
      this.truckIdleLoop = null;
    }
  }

  /** Career vehicle idle + optional tail-lift cycle when entering a shift. */
  private startTruckAudio(vehicleId: string): void {
    this.stopTruckAudio(0.08);
    const vehicle = vehicleDef(vehicleId);
    // Warm only this vehicle's dispatch Foley so a cold decode cannot reorder cues.
    const closure = doorOneShotForVehicle(vehicleId) ?? 'kit.roller_shutter';
    void this.audio.preloadYard(['kit.ratchet',closure,hornForVehicle(vehicleId),...(dispatchAudioTiming(vehicleId).separateLatch?['kit.butterfly_latch']:[]),...(doorSoundForVehicle(vehicleId)==='curtain'?['kit.velcro']:[])]);
    this.truckIdleLoop = this.audio.startYardLoop(truckIdleForVehicle(vehicleId), { volume: 0.5, fadeIn: 0.5 });
    this.logAudio('loop', truckIdleForVehicle(vehicleId));
    if (vehicle.hasTailLift) {
      this.later(() => {
        if (this.play?.status !== 'playing' || this.modalKind === 'pause') return;
        // No explicit fallback: the core substitutes its procedural synth loop if the sample fails.
        this.tailLiftLoop = this.audio.startYardLoop('machine.tail_lift', { volume: 0.85, fadeIn: 0.08 });
      }, 180);
      this.later(() => {
        if (!this.tailLiftLoop) return;
        this.tailLiftLoop.stop(0.12);
        this.tailLiftLoop = null;
        void this.audio.playYard('machine.lift_stop', { volume: 0.85, fallback: yardFallback('machine.lift_stop') });
      }, 2350);
    }
    if (vehicle.cabStyle === 'rigid' || vehicle.cabStyle === 'artic') {
      // Air brakes release as the wagon settles on the bay.
      this.later(() => {
        if (this.play?.status === 'playing' && this.modalKind !== 'pause') {
          void this.audio.playYard('machine.air_brake', { volume: 0.7, fallback: yardFallback('machine.air_brake') });
        }
      }, 1250);
    }
  }

  /** Stop every non-music loop owned by the loading bay (pause, exit, completion). */
  private stopWorldAudio(options: { keepAmbience?: boolean } = {}): void {
    this.stopCastorLoop(0.05);
    this.stopTruckAudio(0.12);
    if (!options.keepAmbience) {
      this.audio.setAmbience(null, { fade: 0.4 });
      this.ambienceLocation = null;
    }
  }

  /** Resume the loading bay beds after a pause or help overlay. */
  private resumeWorldAudio(): void {
    const level = this.playLevel ?? this.play?.level;
    if (!level || !this.play || this.play.status !== 'playing') return;
    if (this.ambienceLocation !== level.location) this.startAmbience(level.location, locationDef(level.location).weather);
    this.startTruckAudio(level.vehicleId);
    // Returning from pause/background: no drag is in flight, so no castor loop starts.
    this.stopCastorLoop(0.05);
  }

  /** Equipment impact: `_1`/`_2` alternation, strength-scaled volume, 150 ms duplicate guard. */
  private playImpact(typeId: string, strength = 0.6, forceDropFallback = false): void {
    const now = performance.now();
    if (now - this.lastImpactAt < 150) return;
    this.lastImpactAt = now;
    this.impactVariant = nextImpactVariant(this.impactVariant);
    const def = equipmentDef(typeId);
    const id = impactSoundForEquipment(typeId, this.impactVariant);
    const volume = impactVolume(strength, def.weightKg, def.fragile);
    const fallback: SfxName = forceDropFallback || def.fragile ? 'drop' : 'place';
    if (id) {
      this.lastKitImpact = { base: id.replace(/_[12]$/, ''), at: now };
      this.logAudio('impact', id);
      void this.audio.playYard(id, { volume, fallback });
    } else {
      this.lastKitImpact = { base: 'kit.flight_case', at: now };
      this.playSound(fallback);
    }
  }

  /** Vehicle-specific door close + latch, just after the ratchet. */
  private playDoorClose(vehicleId: string): void {
    const kind = doorSoundForVehicle(vehicleId);
    if (kind === 'roller') {
      // No explicit fallback so the core's synth loop can substitute the shutter.
      const loop = this.audio.startYardLoop('kit.roller_shutter', { volume: 0.9, fadeIn: 0.04 });
      this.doorShutterLoop = loop;
      this.later(() => {
        loop.stop(0.16);
        if (this.doorShutterLoop === loop) this.doorShutterLoop = null;
      }, 1050);
      this.later(() => void this.audio.playYard('kit.butterfly_latch', { volume: 0.9, fallback: yardFallback('kit.butterfly_latch') }), 1000);
      return;
    }
    const oneShot = doorOneShotForVehicle(vehicleId);
    if (oneShot) {
      this.logAudio('doors', oneShot);
      void this.audio.playYard(oneShot, { volume: 0.95, fallback: 'doors', ...(kind==='curtain'?{maxDuration:1.1}:{}) });
    }
    else this.playSound('doors');
    if (kind === 'curtain') {
      this.later(() => void this.audio.playYard('kit.velcro', { volume: 0.75, fallback: yardFallback('kit.velcro') }), 720);
      this.later(() => void this.audio.playYard('kit.butterfly_latch', { volume: 0.85, fallback: yardFallback('kit.butterfly_latch') }), 980);
    } else if (dispatchAudioTiming(vehicleId).separateLatch) {
      this.later(() => void this.audio.playYard('kit.butterfly_latch', { volume: 0.85, fallback: yardFallback('kit.butterfly_latch') }), 440);
    }
  }

  private doorShutterLoop: YardLoopHandle | null = null;

  private playSound(name: SfxName): void {
    this.audio.play(name);
  }

  private haptic(pattern: number | number[]): void {
    if (!this.save.settings.haptics) return;
    const vibrate = navigator.vibrate?.bind(navigator);
    if (vibrate) vibrate(pattern);
  }

  private say(key: GafferKey, options: { duration?: number } = {}): void {
    const text = gafferLine(key, this.save.settings.familyFriendly);
    this.showBubble(text, options.duration ?? 5200);
    const reactionByKey: Partial<Record<GafferKey, 'wave' | 'cheer' | 'point' | 'nod' | 'shrug'>> = {
      success: 'cheer',
      perfectSuccess: 'cheer',
      threeStar: 'cheer',
      rankUp: 'cheer',
      festivalDone: 'cheer',
      invalid: 'shrug',
      fragile: 'point',
      hint: 'point',
      ready: 'point',
      select: 'nod',
      place: 'nod',
    };
    const reaction = reactionByKey[key];
    if (reaction) this.scene.gafferReact(reaction, 1.3);
  }

  private showBubble(text: string, durationMs = 4800): void {
    // Written guidance has the caption space to itself.
    this.audio.hushCrew();
    const bubble = this.byId('gaffer-bubble');
    this.byId('gaffer-text').textContent = text;
    bubble.hidden = false;
    this.byId('gaffer-slot').classList.add('is-speaking');
    this.bubbleHideAt = performance.now() + durationMs;
  }

  private queueBubble(text: string): void {
    // Used before the first level for a welcome line. It is presented as a normal toast because
    // the home screen does not show the in-level speech bubble.
    this.toast(text, 5200);
  }

  private hideBubble(): void {
    this.byId('gaffer-bubble').hidden = true;
    this.byId('gaffer-slot').classList.remove('is-speaking');
    this.bubbleHideAt = 0;
  }

  private positionGafferBubble(): void {
    // The Gaffer speaks from the compact dock strip above the manifest on every screen size.
    // It is laid out by CSS, so there is no projection or overlap with the cargo area.
  }

  private toast(message: string, duration = 2600): void {
    const root = this.byId('toast-root');
    const item = document.createElement('div');
    item.className = 'toast';
    item.textContent = message;
    root.appendChild(item);
    while (root.children.length > 3) root.firstElementChild?.remove();
    window.setTimeout(() => {
      item.classList.add('toast-out');
      window.setTimeout(() => item.remove(), 280);
    }, duration);
  }

  // ----- Menu screens ----------------------------------------------------------

  private updateNav(active: MenuScreen | 'game'): void {
    for (const button of this.appEl.querySelectorAll<HTMLButtonElement>('.nav-item')) {
      const isActive = button.dataset.nav === active;
      button.classList.toggle('is-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }

  private showScreen(screen: MenuScreen): void {
    if (this.screen === 'game') this.endRunForMenu();
    this.screen = screen;
    this.setMusic('menu');
    this.appEl.classList.remove('is-game', 'layout-landscape');
    this.appEl.classList.add('is-menu');
    this.appEl.dataset.screen = screen;
    this.byId('menu-layer').hidden = false;
    this.byId('canvas-wrap').inert = true;
    this.byId('hud').hidden = true;
    this.byId('dock').hidden = true;
    this.byId('stage-tools').hidden = true;
    this.byId('ghost-tools').hidden = true;
    this.hideBubble();
    this.closeModalInternal();
    this.updateNav(screen);
    this.byId('menu-layer').classList.toggle('subpage', screen !== 'home');
    for (const name of ['home', 'career', 'workshop', 'crew', 'settings'] as MenuScreen[]) {
      this.byId(`screen-${name}`).hidden = name !== screen;
    }
    if (screen === 'home') {
      this.renderHomeScreen();
      this.scene.showHome(this.previewLevel(), activeLivery(this.save), activeCrewKit(this.save));
    } else if (screen === 'career') {
      this.renderCareerScreen();
    } else if (screen === 'workshop') {
      this.renderWorkshopScreen();
    } else if (screen === 'crew') {
      this.renderCrewScreen();
    } else {
      this.renderSettingsScreen();
    }
    // Secret gaffer line: only in the Crew locker, where the little Gaffer model is on show.
    if (screen === 'crew') this.requestCues(['secret.gaffer']);
    window.scrollTo({ top: 0, behavior: 'instant' });
    this.requestLayout();
  }

  private previewLevel(): LevelDef {
    if (PUBLIC_DEMO) return DEMO_LEVELS[this.save.stars[DEMO_LEVELS[0].id] ? 1 : 0];
    const number = unlockedLevelNumber(this.save);
    return CAREER_LEVELS[clamp(number, 1, 100) - 1];
  }

  private rankStripHtml(): string {
    const stars = totalStars(this.save);
    const rank = currentRank(this.save);
    const next = nextRank(this.save);
    const from = rank.minStars;
    const to = next?.minStars ?? Math.max(stars, 300);
    const pct = clamp(((stars - from) / Math.max(1, to - from)) * 100, 4, 100);
    return `<div class="rank-strip">
      <div class="rank-symbol"><span>${rank.index + 1}</span></div>
      <div class="rank-copy">
        <span class="eyebrow">YOUR RANK</span>
        <strong>${esc(rank.name)}</strong>
        <div class="rank-track"><i style="width:${pct.toFixed(1)}%"></i></div>
        <small>${next ? `${Math.max(0, next.minStars - stars)} more stars to ${esc(next.name)}` : 'Top of the tree. The Gaffer nods.'}</small>
      </div>
      <div class="rank-total"><strong>${stars}</strong><small>stars</small></div>
    </div>`;
  }

  private modeCardsHtml(): string {
    const today = utcDateKey();
    const dailyDone = this.save.daily[today];
    return MODE_ORDER.map((id) => {
      const meta = MODE_META[id];
      let metaLabel = '';
      if (id === 'career') metaLabel = `${unlockedLevelNumber(this.save)} / 100`;
      else if (id === 'daily') metaLabel = dailyDone ? `Done ${'★'.repeat(dailyDone.stars)}` : 'Today';
      else if (id === 'tetris') metaLabel = `Best ${this.save.stats.tetrisBest} · ${this.save.stars.TETRIS??0}★`;
      else if (id === 'nightmare') metaLabel = `${NIGHTMARE_LEVELS.length} shifts`;
      else if (id === 'festival') metaLabel = this.festivalUnlocked() ? 'Play' : 'Job 060';
      else metaLabel = 'Play';
      return `<button type="button" class="mode-card" data-action="open-mode" data-mode="${id}" style="--mode-color:${meta.color};--mode-ink:${meta.ink}">
        <span class="mode-icon" aria-hidden="true">${meta.icon}</span>
        <span class="mode-copy"><strong>${esc(meta.label)}</strong><small>${esc(meta.cardText)}</small></span>
        <span class="mode-side">${esc(metaLabel)}</span>
      </button>`;
    }).join('');
  }

  /** Read only the two numbers the Home card needs, without importing the whole truss module. */
  private readTrussHomeSummary(): { done: number; stars: number } {
    try {
      const raw = JSON.parse(window.localStorage.getItem('loadout.truss.v1') ?? 'null') as { stars?: Record<string, unknown> } | null;
      const values = Object.values(raw?.stars ?? {}).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
      return {
        done: values.filter((value) => value > 0).length,
        stars: values.reduce((sum, value) => sum + value, 0),
      };
    } catch {
      return { done: 0, stars: 0 };
    }
  }

  private renderHomeScreen(): void {
    const screen = this.byId('screen-home');
    if (PUBLIC_DEMO) {
      screen.innerHTML = `
      <div class="home-hero">
        <div class="home-hero-copy">
          <h1 class="hero-logo-art"><img src="${assetUrl('brand.logo.wordmark')}" alt="Load Out – Event Crew Simulator" width="960" height="300" decoding="async" /></h1>
          <p class="hero-tagline">LOAD IT. STACK IT. STRAP IT. SEND IT.</p>
        </div>
        <div class="home-scene-gap" aria-hidden="true"></div>
      </div>
      <div class="home-sheet"><div class="sheet-grip" aria-hidden="true"></div>
        ${demoJobsHtml(this.save.stars, this.parked ? esc(this.parked.session.level.title) : null, (level) => ({ title: esc(level.title), note: `${esc(vehicleDef(level.vehicleId).short)} · ${manifestText(level)}` }))}
      </div>`;
      return;
    }
    const nextNumber = unlockedLevelNumber(this.save);
    const nextLevel = CAREER_LEVELS[clamp(nextNumber, 1, 100) - 1];
    const allDone = CAREER_LEVELS.every((level) => (this.save.stars[level.id] ?? 0) > 0);
    const vehicle = vehicleDef(nextLevel.vehicleId);
    const location = locationDef(nextLevel.location);
    const field=readFieldRun();const feature=newYearCardHtml(new Date())+flagshipCardHtml(field.step,FIELD_TASK_COUNT);
    // Somebody who has never finished a job gets one clear place to start.
    const newcomer=!this.parked&&this.save.stats.jobsCompleted===0&&nextNumber===1;
    const nextJob=`<button type="button" class="next-job${!this.parked&&!newcomer?' home-loading-secondary':''}" data-action="open-next">
          <span class="next-job-copy">
            <span class="eyebrow">${allDone ? 'CAREER COMPLETE' : newcomer ? 'START HERE · JOB 001' : `NEXT JOB · ${String(nextNumber).padStart(3, '0')}`}</span>
            <strong>${esc(nextLevel.title)}</strong>
            <small>${esc(vehicle.short)} · ${esc(location.name)} · ${manifestText(nextLevel)}</small>
          </span>
          <span class="next-job-go">${allDone ? 'Replay' : 'Open brief'} <span aria-hidden="true">→</span></span>
        </button>`;
    const mainStage=`<button type="button" class="next-job home-loading-secondary" data-action="open-main-stage-build">
          <span class="next-job-copy"><span class="eyebrow">FINAL STAGE BARRIERS · WORKING FESTIVAL</span><strong>Main Stage Full Barrier Build</strong><small data-main-stage-note>Drive or Full Auto · 93 barriers · two forklifts</small></span><span class="next-job-go" data-main-stage-go>Open →</span>
        </button>`;
    screen.innerHTML = `
      <div class="home-hero">
        <div class="home-hero-copy">
          <h1 class="hero-logo-art"><img src="${assetUrl('brand.logo.wordmark')}" alt="Load Out – Event Crew Simulator" width="960" height="300" decoding="async" /></h1>
          <p class="hero-tagline">LOAD IT. STACK IT. STRAP IT. SEND IT.</p>
        </div>
        <div class="home-scene-gap" aria-hidden="true"></div>
      </div>
      <div class="home-sheet">
        <div class="sheet-grip" aria-hidden="true"></div>
        ${this.parked ? `<button type="button" class="next-job home-resume" data-action="resume-shift">
          <span class="next-job-copy"><span class="eyebrow">SHIFT IN PROGRESS</span><strong>Resume shift</strong>
          <small>${esc(this.parked.session.level.title)} · ${esc(MODE_META[this.parked.session.mode].label)}</small></span>
          <span class="next-job-go">Back to the load <span aria-hidden="true">→</span></span>
        </button>` : ''}
        ${this.parked||newcomer?nextJob+feature:feature+nextJob}
        ${this.rankStripHtml()}
        ${newcomer?'':mainStage}
        ${readDelivery()?'<button type="button" class="next-job home-resume delivery-resume" data-action="resume-delivery"><span class="next-job-copy"><span class="eyebrow">VENUE RECEIVING</span><strong>Resume delivery</strong><small>Continue checking your delivered kit</small></span><span class="next-job-go">Continue →</span></button>':''}
        <div class="section-heading home-more-heading"><div><span class="eyebrow">EXPLORE THE GAME</span><h2>Crew departments</h2></div><span class="tiny-note">Six departments</span></div>
        <div class="department-grid home-department-grid">${this.departmentCardsHtml()}</div>
        ${newcomer?mainStage:''}
        <div class="section-heading home-mode-heading"><div><span class="eyebrow">LOADING CHALLENGES</span><h2>Ways to load</h2></div><span class="tiny-note">${MODE_ORDER.length} modes</span></div>
        <div class="mode-grid home-mode-grid">${this.modeCardsHtml()}</div>
        <p class="home-footnote">No compulsory ads. No pay-to-win. Just trucks, tea and very serious stacking.</p>
      </div>`;
    void this.showMainStageProgress();
  }

  /** Home opens before the Barrier Crew career is loaded, so the card starts
   * neutral and is then told whether Main Stage is earned yet. */
  private async showMainStageProgress(): Promise<void> {
    try {
      const { readBarrierCareer } = await import('../barrier/barrier-career-state');
      const { status } = readBarrierCareer(), missing = status.missing['working-site']?.length ?? 0;
      const card = this.byId('screen-home').querySelector<HTMLElement>('[data-action="open-main-stage-build"]');
      const note = card?.querySelector('[data-main-stage-note]'), go = card?.querySelector('[data-main-stage-go]');
      if (!card || !note || !go) return;
      const ready = status.available.includes('working-site');
      card.dataset.mainStage = ready ? 'ready' : 'locked';
      if (!ready) note.textContent = `Unlocks after ${missing} more Barrier Crew shift${missing === 1 ? '' : 's'}`;
      go.textContent = ready ? 'Start →' : 'Next shift →';
    } catch (error) {
      console.warn('Main Stage progress is unavailable', error);
    }
  }

  private departmentCardsHtml(): string {
    return WORKSHOP_GROUPS.map(g=>`<button type="button" class="department-card" data-action="workshop-group" data-group="${g.id}" style="--department-accent:${g.accent}"><span class="department-icon">${menuIcon(g.icon)}</span><span class="department-copy"><strong>${esc(g.title)}</strong><small>${esc(g.caption)}</small></span><span class="department-count" aria-hidden="true">${g.jobs.length+(g.id==='production'?LED_JOBS.length:0)} ›</span></button>`).join('');
  }

  private workshopJobHtml(j:MenuJob,accent:string):string {
    let description=j.description;
    if(j.action==='open-forklift-frenzy')description=`${forkliftLevelsDone()} / ${forkliftLevelCount()} shifts done · ${forkliftStars()} ★`;
    if(j.action==='open-truss-master'){const truss=this.readTrussHomeSummary();description=`${truss.done} / ${V2_META.trussLevels} builds done · ${truss.stars} ★ · Blueprint Studio`;}
    if(j.action==='open-vehicle-showroom')description=`${V2_META.showroomVehicles} vehicles · liveries, mast & boom`;
    const completed=isSupportJob(j.action)?readSupportCompletions(this.storage)[j.action]??0:0;
    // A photograph of the job itself first, then its kit, then the plain icon.
    const scene=`ui.job.${j.action.replace('open-','')}`,photo=hasAsset(scene);
    const picture=photo?assetUrl(scene):j.image?(KIT_COMPONENT_THUMBNAILS[j.image]??FESTIVAL_THUMBNAILS[j.image]):undefined;
    return `<button type="button" class="workshop-job-card" data-action="${esc(j.action)}" style="--department-accent:${accent}"><span class="workshop-job-art${photo?' is-scene':''}">${picture?`<img src="${esc(picture)}" width="80" height="64" alt="" loading="lazy" decoding="async">`:menuIcon(j.icon)}</span><span class="workshop-job-copy"><span class="eyebrow">${esc(j.eyebrow)}</span><strong>${esc(j.title)}</strong><small>${esc(description)}</small>${completed?`<small class="workshop-completion" data-support-completed="${completed}">✓ Completed · ${completed} ${completed===1?'clear':'clears'}</small>`:''}</span><span class="workshop-arrow" aria-hidden="true">›</span></button>`;
  }

  private renderWorkshopScreen(): void {
    const screen=this.byId('screen-workshop');
    const group=WORKSHOP_GROUPS.find(g=>g.id===this.workshopGroup);
    if(!group){screen.innerHTML=`<div class="page-head"><p class="eyebrow">CREW WORKSHOP</p><h1>Choose your department.</h1><p>Learn the trade, take on a full event or browse the equipment. Everything in its place.</p></div><button type="button" class="ops-index-entry secondary-button" data-action="open-operations-index"><span><strong>Operations Manual</strong><small>Game inventory, jobs, earnings, voices, sound effects, films and connections</small></span><span aria-hidden="true">›</span></button><div class="department-grid workshop-department-grid">${this.departmentCardsHtml()}</div><p class="page-footnote">Each department uses the same kit and game progress.</p>`;return;}
    const led=this.workshopLed&&group.id==='production';
    screen.innerHTML=`<div class="workshop-breadcrumb"><button type="button" data-action="${led?'workshop-group':'workshop-overview'}"${led?' data-group="production"':''} class="workshop-back">‹ ${led?'Show production':'All departments'}</button><span>${esc(group.title)}${led?' / LED':''}</span></div><div class="page-head workshop-heading"><span class="department-icon" style="--department-accent:${group.accent}">${menuIcon(led?'led':group.icon)}</span><div><p class="eyebrow">${led?'LED WALL CREW':'CREW WORKSHOP'}</p><h1>${led?'LED Technician':esc(group.title)}</h1><p>${led?'Three build shifts and three advanced LED contracts.':esc(group.caption)}</p></div></div><div class="workshop-jobs-grid">${(led?[{title:'',jobs:LED_JOBS}]:jobSections(group)).map(s=>(s.title?`<h2 class="workshop-section">${esc(s.title)}</h2>`:'')+s.jobs.map(j=>this.workshopJobHtml(j,group.accent)).join('')).join('')}${!led&&group.id==='production'?'<button type="button" class="workshop-job-card led-menu-card" data-action="open-led-menu" style="--department-accent:#7dcaff"><span class="workshop-job-art">'+menuIcon('led')+'</span><span class="workshop-job-copy"><span class="eyebrow">6 LED CHALLENGES</span><strong>LED Technician</strong><small>Panel build · ground stack · flown wall · advanced jobs</small></span><span class="workshop-arrow" aria-hidden="true">›</span></button>':''}</div>${group.id==='logistics'&&readDelivery()?'<button type="button" class="secondary-button workshop-resume" data-action="resume-delivery-workshop">Resume delivery →</button>':''}`;
  }

  private renderCareerScreen(): void {
    const screen = this.byId('screen-career');
    const nextNumber = unlockedLevelNumber(this.save);
    const plantProgress=readPlantProgress();
    const chapters = CAREER_CHAPTERS.map((name, chapterIndex) => {
      const levels = CAREER_LEVELS.slice(chapterIndex * 10, chapterIndex * 10 + 10);
      const unlockedHere = levels.filter((level) => isLevelUnlocked(this.save, level)).length;
      const chapterStars = levels.reduce((sum, level) => sum + (this.save.stars[level.id] ?? 0), 0);
      const currentChapter = nextNumber > chapterIndex * 10 && nextNumber <= (chapterIndex + 1) * 10;
      const rows = levels.map((level) => {
        const unlocked = isLevelUnlocked(this.save, level);
        const stars = this.save.stars[level.id] ?? 0;
        const isNext = level.number === nextNumber && !CAREER_LEVELS.every((candidate) => (this.save.stars[candidate.id] ?? 0) > 0);
        const boss = isChapterBoss(level);
        const record=this.save.records[level.id];
        return `<button type="button" class="level-row${unlocked ? '' : ' is-locked'}${isNext ? ' is-next' : ''}${boss ? ' is-boss' : ''}" data-action="open-level" data-level="${level.id}" ${unlocked ? '' : 'data-locked="1"'}>
          <span class="level-num">${String(level.number).padStart(3, '0')}</span>
          <span class="level-main"><strong>${esc(level.title)}${boss ? ' <em class="boss-tag">BOSS</em>' : ''}</strong><small>${esc(vehicleDef(level.vehicleId).short)} · ${esc(locationDef(level.location).short)} · ${itemsIn(level)} items${boss ? ` · ${esc(bossTwistLabel(level.twist))}` : ''}</small>${record?`<small class="level-history">Best ${record.bestScore.toLocaleString('en-GB')} pts · ${record.bestTimeSec===null?'—':fmtClock(record.bestTimeSec)} · ${record.plays} plays</small>`:''}</span>
          <span class="level-right">${unlocked ? starRow(stars) : '<span class="lock-mark" aria-label="Locked">🔒</span>'}</span>
        </button>`;
      }).join('');
      const loc = locationDef(levels[0].location);
      return `<details class="chapter" ${currentChapter ? 'open' : ''}>
        <summary>
          <span class="chapter-num">${String(chapterIndex + 1).padStart(2, '0')}</span>
          <span class="chapter-copy"><strong>${esc(name)}</strong><small>${esc(loc.name)} · ${chapterStars} / 30★</small></span>
          <span class="chapter-count">${unlockedHere} / 10</span>
        </summary>
        <div class="level-list">${rows}</div>
      </details>`;
    }).join('');
    const splitBaseUnlocked = splitLoadUnlocked(this.save);
    const splitRows = SPLIT_LOAD_LEVELS.map((level, index) => {
      const unlocked = splitLevelUnlocked(this.save, level);
      const stars = this.save.stars[level.id] ?? 0;const record=this.save.records[level.id];
      return `<button type="button" class="level-row split-load-row${unlocked ? '' : ' is-locked'}" data-action="open-level" data-level="${level.id}" ${unlocked ? '' : 'data-locked="1"'}>
        <span class="level-num split-num">${esc(level.id)}</span>
        <span class="level-main"><strong>${esc(level.title)}</strong><small>${esc(levelVehicleLabel(level))} · ${esc(locationDef(level.location).short)} · ${itemsIn(level)} items · ${index + 1} of ${SPLIT_LOAD_LEVELS.length}</small>${record?`<small class="level-history">Best ${record.bestScore.toLocaleString('en-GB')} pts · ${record.bestTimeSec===null?'—':fmtClock(record.bestTimeSec)} · ${record.plays} plays</small>`:''}</span>
        <span class="level-right">${unlocked ? starRow(stars) : '<span class="lock-mark" aria-label="Locked">🔒</span>'}</span>
      </button>`;
    }).join('');
    const splitSection = `<section class="split-load-section" aria-label="Split Load jobs">
      <div class="section-heading"><div><span class="eyebrow">LATE-GAME FLEET</span><h2>Split Load</h2></div><span class="tiny-note">${splitBaseUnlocked ? 'Two vehicles · one manifest' : 'Clear Job 060 to open'}</span></div>
      <p class="split-load-intro">One manifest, two vehicles. Switch tabs, split the kit and make both loads pass.</p>
      <div class="level-list split-load-list">${splitRows}</div>
    </section>`;
    screen.innerHTML = `
      <div class="page-head">
        <p class="eyebrow">CAREER MODE</p>
        <h1>Shift by shift.<br>Up the ladder.</h1>
        <p>Ten venues, one hundred jobs and seven ranks between you and the big chair. New kit turns up as you go.</p>
      </div>
      ${this.rankStripHtml()}
      ${this.careerDispatch()}
      <button type="button" class="next-job" data-action="open-plant-yard"><span class="next-job-copy"><span class="eyebrow">CAREER TICKETS · ${TICKETS.filter(t=>plantProgress[t.id]?.assessment).length} / 6</span><strong>Plant training yard</strong><small>Practical assessments · unlock advanced crew shifts</small></span><span class="next-job-go">Train →</span></button>
      <div class="chapter-list">${chapters}</div>
      ${splitSection}
      <p class="page-footnote">Every career job has a stored solution that is replayed through the live rules before release.</p>`;
  }

  private careerDispatch(){
    const ledger=readEventLedger(),awards=readCareerAwards();
    const career=creativeCareer(totalStars(this.save),readTraining(),credits(ledger)+careerAwardCredits(awards),completedShowFamilies(ledger));
    return careerDispatchHtml(career,readCrewContractProgress(),readPlantProgress(),awards);
  }

  private statCard(label: string, value: string, accent: string): string {
    return `<div class="stat-card" style="--stat-accent:${accent}"><strong>${esc(value)}</strong><small>${esc(label)}</small></div>`;
  }

  private renderCrewScreen(): void {
    const screen = this.byId('screen-crew');
    const livery = activeLivery(this.save);
    const kit = activeCrewKit(this.save);
    const ledger=readEventLedger(),careerAwards=readCareerAwards();const qualification=creativeCareer(totalStars(this.save),readTraining(),credits(ledger)+careerAwardCredits(careerAwards),completedShowFamilies(ledger));
    const plantProgress=readPlantProgress();
    const unlockedVehicles = VEHICLES.filter((v) => isVehicleUnlocked(this.save, v.unlockLevel)).length;
    const vehicles = VEHICLES.map((vehicle) => {
      const unlocked = isVehicleUnlocked(this.save, vehicle.unlockLevel);
      return `<article class="vehicle-card${unlocked ? '' : ' is-locked'}">
        <div class="vehicle-preview">
          <img src="${PUBLIC_BASE_URL}assets/fleet-previews/${esc(vehicle.id)}.webp" alt="" width="352" height="216" loading="lazy" decoding="async" />
        </div>
        <div class="vehicle-card-copy">
          <span class="eyebrow">${unlocked ? (vehicle.unlockLevel === 1 ? 'STARTER MOTOR' : 'UNLOCKED') : `UNLOCK AT JOB ${vehicle.unlockLevel}`}</span>
          <h3>${esc(vehicle.name)}</h3>
          <p>${esc(vehicle.tagline)}</p>
          <span class="vehicle-specs">Cargo ${vehicle.grid[0]} × ${vehicle.grid[1]} × ${vehicle.grid[2]} · ${vehicle.payloadKg.toLocaleString('en-GB')} kg</span>
        </div>
      </article>`;
    }).join('');
    const liveries = LIVERIES.map((item) => {
      const unlocked = item.unlockStars <= totalStars(this.save);
      const selected = item.id === this.save.settings.selectedLivery;
      return `<button type="button" class="livery-card${unlocked ? '' : ' is-locked'}${selected ? ' is-selected' : ''}" data-action="pick-livery" data-livery="${item.id}" aria-pressed="${selected}" ${unlocked ? '' : 'data-locked="1"'}>
        <span class="livery-swatch" style="--swatch-a:${item.primary};--swatch-b:${item.stripe}"></span>
        <span class="livery-copy"><strong>${esc(item.name)}</strong><small>${unlocked ? 'Unlocked' : `Unlock at ${item.unlockStars}★`}</small></span>
        <span class="select-mark" aria-hidden="true">${selected ? '✓' : ''}</span>
      </button>`;
    }).join('');
    const kits = CREW_KITS.map((item) => {
      const unlocked = item.unlockStars <= totalStars(this.save);
      const selected = item.id === this.save.settings.selectedCrewKit;
      return `<button type="button" class="kit-card${unlocked ? '' : ' is-locked'}${selected ? ' is-selected' : ''}" data-action="pick-kit" data-kit="${item.id}" aria-pressed="${selected}" ${unlocked ? '' : 'data-locked="1"'} style="--kit-a:${item.hiVis};--kit-b:${item.hat}">
        <span class="kit-swatch" aria-hidden="true"></span>
        <span class="kit-copy"><strong>${esc(item.name)}</strong><small>${unlocked ? 'Gaffer gear' : `Unlock at ${item.unlockStars}★`}</small></span>
      </button>`;
    }).join('');
    const achievements = [...ACHIEVEMENTS].sort((a, b) => Number(this.save.achievements[a.id] !== undefined) - Number(this.save.achievements[b.id] !== undefined)).map((item) => {
      const unlocked = this.save.achievements[item.id] !== undefined;
      return `<div class="achievement${unlocked ? ' is-unlocked' : ''}">
        <span class="achievement-icon" aria-hidden="true">${esc(item.icon)}</span>
        <span class="achievement-copy"><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small></span>
      </div>`;
    }).join('');
    screen.innerHTML = `
      <div class="page-head crew-page-head">
        <p class="eyebrow">COCKNEY ENTERTAINMENT</p>
        <h1>Crew locker</h1>
        <p>Track your rank, unlock motors and kit out the Gaffer.</p>
      </div>
      ${this.rankStripHtml()}
      <div class="stats-grid">
        ${this.statCard('Jobs completed', String(this.save.stats.jobsCompleted), '#ffd43b')}
        ${this.statCard('Items loaded', String(this.save.stats.itemsLoaded), '#43cdf5')}
        ${this.statCard('Load of Blocks best', String(this.save.stats.tetrisBest), '#8d66ff')}
        ${this.statCard('Daily streak', `${this.save.stats.dailyStreak} day${this.save.stats.dailyStreak === 1 ? '' : 's'}`, '#ff7d48')}
      </div>
      <section class="locker-section crew-qualification"><div class="section-heading"><div><span class="eyebrow">EVENT BUILDER CAREER</span><h2>Crew qualifications</h2></div><span class="tiny-note">${qualification.trained.length} / ${DEPARTMENTS.length}</span></div><div class="crew-training-grid">${DEPARTMENTS.map(d=>`<span class="training-chip${qualification.trained.includes(d)?' done':''}">${qualification.trained.includes(d)?'✓':'○'} ${esc(d)}</span>`).join('')}</div><p class="page-footnote">${esc(careerPathText(qualification))}</p><button type="button" class="secondary-button" data-action="workshop-overview">Go to Workshop →</button></section>
      <section class="locker-section crew-qualification"><div class="section-heading"><div><span class="eyebrow">PLANT TRAINING YARD</span><h2>Game tickets</h2></div><span class="tiny-note">${TICKETS.filter(t=>plantProgress[t.id]?.assessment).length} / 6</span></div><div class="crew-training-grid">${TICKETS.map(t=>`<span class="plant-ticket-chip ${plantProgress[t.id]?.assessment?' done':''}">${plantProgress[t.id]?.assessment?'✓':'○'} ${esc(t.name)}</span>`).join('')}</div><p class="page-footnote">Training, practical assessment and a harder shift for every game-only ticket. These are not real operator qualifications.</p><button type="button" class="secondary-button" data-action="open-plant-yard">Go to Plant Training Yard →</button></section>
      ${careerAwardLedgerHtml(careerAwards)}
      <section class="locker-section event-ledger"><div class="section-heading"><div><span class="eyebrow">EVENT COMPLETIONS</span><h2>Your event ledger</h2></div><span class="tiny-note">${credits(ledger).toLocaleString('en-GB')} bonus cr</span></div>${ledger.results.length?ledger.results.map(r=>`<div class="event-ledger-line"><strong>${esc(r.name)} · ${esc(r.family)}</strong><small>${r.career?'Career':'Practice'} · ${r.pieces} pieces · ${r.cost.toLocaleString('en-GB')} cr · ${r.plays} show(s)${r.festivalHost?' · 🏅 Festival Host':''}${(()=>{const receipt=ledger.settlements?.find(s=>s.projectId===r.projectId)?.receipt;return receipt?' · '+receipt.score+'/100 · '+(receipt.net>=0?'Profit ':'Loss ')+Math.abs(receipt.net).toLocaleString('en-GB')+' cr'+(receipt.metBrief?'':' · Brief missed'):r.rating?' · '+r.rating.score+'/100':'';})()}</small></div>`).join(''):'<p class="page-footnote">Finish your first show and return all hire kit to record the result. Career projects settle once; successful profitable briefs earn hire credits.</p>'}</section>
      <section class="locker-section">
        <div class="section-heading"><div><span class="eyebrow">THE FLEET</span><h2>Five British motors</h2></div><span class="tiny-note">${unlockedVehicles} / ${VEHICLES.length} unlocked</span></div>
        <div class="vehicle-grid">${vehicles}</div>
        <button type="button" class="secondary-button locker-showroom-link" data-action="workshop-group" data-group="showrooms">Open fleet &amp; kit showrooms →</button>
      </section>
      <section class="locker-section">
        <div class="section-heading"><div><span class="eyebrow">PAINT SHOP</span><h2>Liveries</h2></div><span class="tiny-note">${unlockedLiveries(this.save).length} / ${LIVERIES.length} unlocked</span></div>
        <div class="livery-grid">${liveries}</div>
      </section>
      <section class="locker-section">
        <div class="section-heading"><div><span class="eyebrow">THE GAFFER'S WARDROBE</span><h2>Crew kit</h2></div><span class="tiny-note">${unlockedCrewKits(this.save).length} / ${CREW_KITS.length} unlocked</span></div>
        <div class="kit-grid">${kits}</div>
      </section>
      <section class="locker-section">
        <div class="section-heading"><div><span class="eyebrow">CREW LEGENDS</span><h2>Achievements</h2></div><span class="tiny-note">${Object.keys(this.save.achievements).length} / ${achievementCount()} unlocked</span></div>
        <div class="achievement-grid">${achievements}</div>
      </section>
      <p class="page-footnote">Selected livery: <strong>${esc(livery.name)}</strong> · Gaffer gear: <strong>${esc(kit.name)}</strong></p>`;
  }

  private rangeRow(setting: keyof Settings, label: string, hint: string, value: number): string {
    const percent = Math.round(value * 100);
    return `<label class="setting-row range-row">
      <span class="setting-copy"><strong>${esc(label)}</strong><small>${esc(hint)}</small></span>
      <span class="range-wrap"><input type="range" min="0" max="100" step="1" value="${percent}" data-setting="${setting}" aria-label="${esc(label)}" /><output data-output="${setting}">${percent}%</output></span>
    </label>`;
  }

  private switchRow(setting: keyof Settings, label: string, hint: string): string {
    const on = Boolean(this.save.settings[setting]);
    return `<label class="setting-row switch-row">
      <span class="setting-copy"><strong>${esc(label)}</strong><small>${esc(hint)}</small></span>
      <span class="switch"><input type="checkbox" data-setting="${setting}" ${on ? 'checked' : ''} aria-label="${esc(label)}" /><span class="switch-track" aria-hidden="true"></span></span>
    </label>`;
  }

  private selectRow(
    setting: keyof Settings,
    label: string,
    hint: string,
    options: readonly { value: string; label: string; hint: string }[],
    value: string,
  ): string {
    const current = options.find((option) => option.value === value) ?? options[0];
    return `<label class="setting-row select-row">
      <span class="setting-copy"><strong>${esc(label)}</strong><small id="banter-frequency-hint" data-banter-hint>${esc(current?.hint ?? hint)}</small></span>
      <span class="select-wrap"><select class="setting-select" data-setting="${setting}" aria-label="${esc(label)}" aria-describedby="banter-frequency-hint">
        ${options.map((option) => `<option value="${esc(option.value)}"${option.value === value ? ' selected' : ''}>${esc(option.label)}</option>`).join('')}
      </select></span>
    </label>`;
  }

  private renderSettingsScreen(): void {
    const screen = this.byId('screen-settings');
    const quality = this.save.settings.quality;
    const qualityOptions: { value: QualitySetting; label: string }[] = [
      { value: 'auto', label: 'Auto' },
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' },
    ];
    const qualityButtons = qualityOptions.map((option) => `<button type="button" class="quality-button${quality === option.value ? ' is-selected' : ''}" data-action="set-quality" data-quality="${option.value}" aria-pressed="${quality === option.value}">${option.label}</button>`).join('');
    const installCard = this.installPrompt
      ? `<button type="button" class="primary-button" data-action="install-app">Install LOAD OUT</button><p>Adds the full game to your home screen for quick, full-screen access.</p>`
      : `<p><strong>On iPhone:</strong> tap Share, then <em>Add to Home Screen</em>.</p><p><strong>On Android/desktop:</strong> use your browser’s Install app button.</p>`;
    screen.innerHTML = `
      <div class="page-head">
        <p class="eyebrow">SETTINGS</p>
        <h1>Your shift,<br>your way.</h1>
        <p>Audio, comfort and performance. Every change is saved automatically on this device.</p>
      </div>
      <section class="settings-card">
        <h2>Sound</h2>
        <p class="card-note">Mix the shift: music, machinery, venue and the Gaffer. <strong>Mute all</strong> silences everything without losing your slider positions.</p>
        <p class="card-note mute-note" id="mute-note"${this.save.settings.muteAll ? '' : ' hidden'}>All sound is muted. Your volume sliders keep their values for when you switch it back off.</p>
        ${this.switchRow('muteAll', 'Mute all', 'Silence the whole game. Your sliders stay where you left them.')}
        ${this.rangeRow('masterVolume', 'Master volume', 'One control over every sound in the game.', this.save.settings.masterVolume)}
        ${this.rangeRow('musicVolume', 'Music', 'UK Garage for menus, Funky Breaks for standard loads, Drum & Bass for timed shifts.', this.save.settings.musicVolume)}
        ${this.rangeRow('sfxVolume', 'Machinery & effects', 'Engines, forks, impacts, ratchets, doors and horns.', this.save.settings.sfxVolume)}
        ${this.rangeRow('ambienceVolume', 'Environmental volume', 'Venue atmosphere: warehouse, arena, festival field and rain.', this.save.settings.ambienceVolume)}
        </section>
      <section class="settings-card"><h2>The Gaffer &amp; captions</h2>
        ${this.rangeRow('voiceVolume', 'Gaffer voice', 'Spoken cues and banter from the Gaffer 100 pack.', this.save.settings.voiceVolume)}
        ${this.selectRow('banterFrequency', 'Banter frequency', 'Choose how much optional Gaffer chatter you want.', BANTER_OPTIONS, this.save.settings.banterFrequency)}
        ${this.switchRow('subtitles', 'Subtitles', 'Show captions for the Gaffer’s spoken lines. Off hides dialogue captions, not game instructions.')}
        ${this.switchRow('voiceEnabled', 'Voiceovers', 'Play the Gaffer’s bundled voice cues. Captions follow the Subtitles switch.')}
        ${this.switchRow('familyFriendly', 'Family-friendly language', 'Keeps the Gaffer’s cheekiest secret lines in the cupboard.')}
      </section>
      <section class="settings-card">
        <h2>Comfort</h2>
        ${this.switchRow('haptics', 'Haptic feedback', 'Short vibrations on phones that support them.')}
        ${this.switchRow('reducedMotion', 'Reduce motion', 'Turns off UI movement and camera drift. Gameplay stays the same.')}
      </section>
      <section class="settings-card">
        <h2>Graphics quality</h2>
        <p class="card-note">Auto keeps the frame rate smooth by stepping resolution and shadows down when needed.</p>
        <div class="quality-group">${qualityButtons}</div>
      </section>
      ${PUBLIC_DEMO ? '' : `<section class="settings-card">
        <h2>Add to home screen</h2>
        <div class="install-copy">${installCard}</div>
        <p class="tiny-note">LOAD OUT works offline after the first successful load. Your progress stays on this device.</p>
      </section>`}
      <section class="settings-card">
        <h2>About</h2>
        <p><strong>LOAD OUT – Event Crew Simulator</strong> <span class="version-pill">v${esc(__APP_VERSION__)} · ${PUBLIC_DEMO?'DEMO':esc(__APP_BUILD_ID__==='unverified'?'local':__APP_BUILD_ID__.slice(0,7))}</span> <span class="beta-tag">BETA</span></p>
        <p class="tiny-note">Beta build: game mechanics and 3D presentation are still being developed. Expect further visual improvements.</p>
        <p>A Cockney Entertainment Game. LOAD IT. STACK IT. STRAP IT. SEND IT.</p>
        <p class="tiny-note">© 2026 Cockney Entertainment. All rights reserved.</p>
        <p class="tiny-note motion-credit">Jim and the crew walk with movement data from <a href="https://www.ianxmason.com/100style/" target="_blank" rel="noopener noreferrer">The 100STYLE Dataset - Ian Mason</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Modified: strides averaged and fitted to Jim, then to each of the crew.</p>
        <p class="tiny-note voice-credit">The crew’s voices are computer-made with <a href="https://huggingface.co/kyutai/pocket-tts" target="_blank" rel="noopener noreferrer">Kyutai Pocket TTS</a>. Most are based on the <a href="https://datashare.ed.ac.uk/handle/10283/3443" target="_blank" rel="noopener noreferrer">CSTR VCTK Corpus</a> by Junichi Yamagishi, Christophe Veaux and Kirsten MacDonald, University of Edinburgh. Both are licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Modified: new lines spoken, levelled and trimmed. None of the people recorded endorse this game.</p>
        <p class="safety-note">Weight, stacking and load-securing are simplified puzzle rules for fun. They are not professional load-planning or safety guidance.</p>
        <p class="tiny-note">Artwork and models are procedural or supplied studio assets. The LOAD OUT theme “Doors, Horn, Lovely” and the Night Shift score were made for the game with Suno. The Gaffer 100 voice pack and Yard effects library are original recordings made for LOAD OUT. No adverts. No pay-to-win.</p>
      </section>
      <section class="settings-card danger-card">
        <h2>Save data</h2>
        <p>Progress, stars, achievements and settings live in this browser. Resetting the loading career does not erase separate Workshop or Own Your Event saves. Clearing site data removes all local saves.</p>
        <button type="button" class="secondary-button danger-button" data-action="ask-reset">Reset loading career progress</button>
      </section>`;
  }

  // ----- Modals ----------------------------------------------------------------

  private showModal(html: string, kind: ModalKind, options: { dismissible?: boolean; dismissBehavior?: DismissBehavior; className?: string } = {}): void {
    if (this.modalKind === null) {
      this.modalSuppressedSubtitles = this.subtitles.isEnabled();
      if (this.modalSuppressedSubtitles) this.subtitles.setEnabled(false);
    }
    this.modalBeforeFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.modalKind = kind;
    this.modalDismissible = options.dismissible ?? true;
    this.modalDismissBehavior = options.dismissBehavior ?? 'close';
    const root = this.byId('modal-root');
    root.innerHTML = `<div class="modal-backdrop" ${this.modalDismissible ? 'data-action="close-modal"' : ''}><div class="modal-card ${options.className ?? ''}" role="dialog" aria-modal="true">${html}</div></div>`;
    const title = root.querySelector<HTMLElement>('.modal-title');
    if (title) { title.id = 'active-dialog-title'; root.querySelector('[role="dialog"]')?.setAttribute('aria-labelledby', title.id); }
    root.hidden = false;
    const target = root.querySelector<HTMLElement>('[data-autofocus]') ?? root.querySelector<HTMLElement>('button, [href], input, select, textarea');
    window.setTimeout(() => target?.focus({ preventScroll: true }), 0);
  }

  private closeModalInternal(): void {
    this.stopHelpVideo();
    const root = this.byId('modal-root');
    root.hidden = true;
    root.innerHTML = '';
    this.modalKind = null;
    this.modalDismissible = true;
    this.modalDismissBehavior = 'close';
    if (this.modalSuppressedSubtitles !== null) {
      const restoreSubtitles = this.modalSuppressedSubtitles;
      this.modalSuppressedSubtitles = null;
      if (restoreSubtitles) this.subtitles.setEnabled(true);
    }
    this.clearPendingCues();
  }

  private dismissModal(): void {
    if (!this.modalKind) return;
    if (!this.modalDismissible) return;
    const behavior = this.modalDismissBehavior;
    const closingKind = this.modalKind;
    this.closeModalInternal();
    if (closingKind === 'brief' || closingKind === 'mode-picker' || closingKind === 'festival-picker') {
      this.pendingBrief = null;
    }
    if (behavior === 'resume') {
      this.resumePlay();
      if (this.screen === 'game') this.byId<HTMLCanvasElement>('game-canvas').focus({ preventScroll: true });
    } else if (behavior === 'home') this.goHome();
    else if (behavior === 'pause') this.openPause();
    if (behavior !== 'resume' && this.modalBeforeFocus?.isConnected) this.modalBeforeFocus.focus({ preventScroll: true });
  }

  private openModalFromPendingBriefError(): void {
    this.closeModalInternal();
  }

  private closeButtonHtml(): string {
    return `<button type="button" class="modal-x" data-action="close-modal" aria-label="Close dialog">×</button>`;
  }

  private manifestPreviewHtml(entries: LevelDef['manifest'], label = 'REQUIRED KIT'): string {
    if (entries.length === 0) return `<p class="empty-note">Nothing to show.</p>`;
    const rows = entries.map((entry) => {
      const def = equipmentDef(entry.typeId);
      return `<div class="brief-kit">
        <span class="brief-thumb">${this.thumbHtml(entry.typeId)}</span>
        <span class="brief-kit-copy"><strong>${esc(def.name)}</strong><small>${entry.count} × ${def.weightKg} kg${def.fragile ? (def.topLoadKg > 0 ? ' · stacks wheels down' : ' · fragile, top only') : ''}${def.rotation === 'tip' ? ' · can tip' : ''}${def.rotation === 'flip' ? ' · flip' : ''}</small></span>
        <b class="brief-kit-count">×${entry.count}</b>
      </div>`;
    }).join('');
    return `<div class="brief-manifest" aria-label="${esc(label)}">${rows}</div>`;
  }

  private thumbHtml(typeId: string, extraClass = ''): string {
    const def = equipmentDef(typeId);
    const src = this.thumbs[typeId];
    if (src) return `<img class="equipment-thumb ${extraClass}" src="${src}" alt="" draggable="false" />`;
    return `<span class="equipment-thumb thumb-fallback ${extraClass}" style="--fallback:${def.color};--fallback-ink:${def.accent}" aria-hidden="true">${esc(def.short.slice(0, 2).toUpperCase())}</span>`;
  }

  private twistCopy(level: LevelDef): string {
    if (!level.twist) return '';
    switch (level.twist) {
      case 'surprise':
        return 'Unexpected delivery: one extra kit item is already in the solution but appears halfway through this shift.';
      case 'wrong_truck':
        return 'Wrong motor: the truck that turned up is smaller than the job expected. It is still solvable.';
      case 'tight_balance':
        return 'Tight balance: this shift asks for a more precise centre of gravity than usual.';
      case 'fragile_run':
        return 'Fragile run: lighting cases can stack on their wheels if there’s room. Never stack on a case that’s tipped or upside down.';
      default:
        return '';
    }
  }

  private openLevelBrief(level: LevelDef, mode: GameMode, festival?: FestivalState | null, dateKey?: string): void {
    this.pendingBrief = { level, mode, festival: festival ?? null, dateKey };
    void loadJimV3(); // On site before his first line, not part-way through it.
    const meta = MODE_META[mode];
    const vehicleLabel = levelVehicleLabel(level);
    const loc = locationDef(level.location);
    const newKit = level.id.startsWith('bonus-')
      ? level.manifest.map(({typeId}) => equipmentDef(typeId)).filter((def) => def.unlockAt === 101)
      : level.number > 0 && level.id.startsWith('L') ? EQUIPMENT.filter((def) => def.unlockAt === level.number) : [];
    const optional = mode === 'perfect' ? level.optionalManifest ?? [] : [];
    const isGetOut = mode === 'getout';
    const balanceTarget = starBalanceTarget(level);
    const goalThree =
      mode === 'perfect'
        ? `Pack the bonus kit and reach ${level.perfectTarget ?? 0}% space`
        : isGetOut
          ? `Beat ${fmtClock(level.parTime)} with a ${balanceTarget}+ balance`
          : `Beat the ${fmtClock(level.parTime)} par time with a ${balanceTarget}+ balance`;
    const festivalNote = festival ? `<p class="festival-note"><strong>Truck ${festival.index + 1} of ${festival.jobs.length}</strong> · ${esc(festival.name)}</p>` : '';
    const footerButtons = mode === 'festival' ? 'Load this truck' : 'Start shift';
    const primaryAction = 'confirm-start';
    const twist = this.twistCopy(level);
    const timeMeta = isGetOut ? `<span class="meta-pill"><span aria-hidden="true">⏱</span>${fmtClock(level.timeLimit)} limit</span>` : `<span class="meta-pill"><span aria-hidden="true">⏱</span>Par ${fmtClock(level.parTime)}</span>`;
    const kitHtml = newKit.length
      ? `<div class="brief-new"><span class="new-label">NEW KIT</span>${newKit.map((def) => `<span class="new-kit-pill">${this.thumbHtml(def.id, 'mini-thumb')}${esc(def.short)}</span>`).join('')}</div>`
      : '';
    const message = level.twist ? `<div class="twist-note"><strong>GAFFER WARNING</strong><span>${esc(twist)}</span></div>` : '';
    const splitNote = level.vehicleIds
      ? `<div class="split-brief-note"><strong>SPLIT LOAD</strong><span>Two vehicles, one manifest. Pick a vehicle tab, split the kit and send both when their meters are happy.</span></div>`
      : '';
    const html = `
      ${this.closeButtonHtml()}
      <p class="modal-kicker">${esc(meta.label)}${level.number > 0 && level.id.startsWith('L') ? ` · JOB ${String(level.number).padStart(3, '0')}` : ''}${level.id.startsWith('S') ? ` · SPLIT LOAD ${level.id.slice(1)}` : ''}${isChapterBoss(level) ? ' · CHAPTER BOSS' : ''}</p>
      <h2 class="modal-title">${esc(level.title)}</h2>
      <p class="modal-client">${esc(level.client)}</p>
      ${festivalNote}
      <p class="modal-brief">${esc(level.brief)}</p>
      <div class="meta-pills">
        <span class="meta-pill"><span aria-hidden="true">⌖</span>${esc(loc.name)}</span>
        <span class="meta-pill"><span aria-hidden="true">🚚</span>${esc(vehicleLabel)}</span>
        <span class="meta-pill"><span aria-hidden="true">▣</span>${manifestText(level)}</span>
        ${timeMeta}
      </div>
      ${message}
      ${splitNote}
      ${kitHtml}
      <div class="brief-section-head"><span>${optional.length ? 'REQUIRED KIT' : 'MANIFEST'}</span><span>${level.manifest.reduce((sum, entry) => sum + entry.count, 0)} items</span></div>
      ${this.manifestPreviewHtml(level.manifest, 'Required kit')}
      ${optional.length ? `<div class="brief-section-head brief-optional-head"><span>BONUS KIT</span><span>Optional · raises space utilisation</span></div>${this.manifestPreviewHtml(optional, 'Bonus kit')}` : ''}
      <div class="brief-goals">
        <span><b>★</b> Load all the kit</span>
        <span><b>★★</b> Finish with balance ${balanceTarget}+</span>
        <span><b>★★★</b> ${esc(goalThree)} · no placement hints</span>
      </div>
      <p class="brief-hint-note">First Hint press gives a free nudge. A second press shows a placement, marks the run Assisted, and caps it at two stars.</p>
      <div class="modal-actions">
        <button type="button" class="secondary-button" data-action="close-modal">Not yet</button>
        <button type="button" class="primary-button" data-action="${primaryAction}" data-autofocus>${footerButtons} <span aria-hidden="true">→</span></button>
      </div>`;
    this.showModal(html, 'brief', { dismissible: true, dismissBehavior: 'close', className: 'sheet-modal' });
  }

  private openLevelPicker(mode: GameMode): void {
    const meta = MODE_META[mode];
    let levels: LevelDef[];
    if (mode === 'nightmare') levels = NIGHTMARE_LEVELS;
    else {
      const unlocked = CAREER_LEVELS.filter((level) => isLevelUnlocked(this.save, level));
      levels = mode === 'perfect' ? unlocked.filter((level) => (level.optionalManifest?.length ?? 0) > 0) : unlocked;
    }
    let emptyText = 'Finish a few more career jobs to open more shifts.';
    if (mode === 'perfect') emptyText = 'No Perfect Load jobs are unlocked yet. Finish a couple of career jobs first.';
    if (mode === 'nightmare') emptyText = 'The nightmare cupboard is empty. That is probably for the best.';
    const rows = levels.map((level) => {
      const isNightmare = mode === 'nightmare';
      const stars = this.save.stars[level.id] ?? 0;
      const starsText = stars > 0 ? starRow(stars) : '';
      const metaLine = isNightmare
        ? this.twistCopy(level).split(':')[0]
        : `${vehicleDef(level.vehicleId).short} · ${locationDef(level.location).short} · ${manifestText(level)}${mode === 'perfect' ? ` · target ${level.perfectTarget ?? 0}%` : ''}`;
      return `<button type="button" class="picker-row" data-action="pick-level" data-mode="${mode}" data-level-id="${level.id}">
        <span class="picker-num">${isNightmare ? String(level.number).padStart(2, '0') : String(level.number).padStart(3, '0')}</span>
        <span class="picker-copy"><strong>${esc(level.title)}</strong><small>${esc(metaLine)}</small></span>
        <span class="picker-right">${starsText}</span>
      </button>`;
    }).join('');
    const content = rows || `<div class="empty-state"><span class="empty-state-icon" aria-hidden="true">${esc(meta.icon)}</span><p>${esc(emptyText)}</p></div>`;
    const rules = mode === 'tea'
      ? 'Relaxed: any unlocked job, no countdown. Take as long as you like; par time only controls the third star.'
      : mode === 'getout'
        ? 'Countdown: finish before the clock hits zero.'
        : mode === 'perfect'
          ? 'Required kit gets the doors shut. Optional bonus kit pushes your space utilisation toward the target.'
          : mode === 'nightmare'
            ? 'Unforgiving puzzles with extra twists. Switch on the Gaffer’s warnings.'
            : meta.description;
    this.showModal(`
      ${this.closeButtonHtml()}
      <p class="modal-kicker">${esc(meta.label)}</p>
      <h2 class="modal-title">Pick a shift</h2>
      <p class="modal-brief">${esc(rules)}</p>
      <div class="picker-list">${content}</div>`, 'mode-picker', { dismissible: true, dismissBehavior: 'close', className: 'picker-modal' });
  }

  private festivalUnlocked(): boolean {
    return unlockedLevelNumber(this.save) >= 60;
  }

  private openFestivalPicker(): void {
    if (!this.festivalUnlocked()) {
      this.playSound('invalid');
      this.toast('Festival Chaos opens after job 059. Keep loading.', 3000);
      return;
    }
    const rows = FESTIVAL_SCENARIOS.map((scenario) => {
      const jobs = scenarioJobs(scenario);
      const vehicles = [...new Set(jobs.map((level) => vehicleDef(level.vehicleId).short))].join(' + ');
      const starCount = jobs.reduce((sum, level) => sum + (this.save.stars[level.id] ?? 0), 0);
      return `<button type="button" class="festival-card" data-action="pick-festival" data-scenario="${scenario.id}">
        <span class="festival-icon" aria-hidden="true">♫</span>
        <span class="festival-copy"><span class="eyebrow">${jobs.length} TRUCKS · ${vehicles}</span><strong>${esc(scenario.name)}</strong><small>${esc(scenario.tagline)}</small></span>
        <span class="festival-stars">${starCount}★</span>
      </button>`;
    }).join('');
    this.showModal(`
      ${this.closeButtonHtml()}
      <p class="modal-kicker">FESTIVAL CHAOS</p>
      <h2 class="modal-title">One shift. Several motors.</h2>
      <p class="modal-brief">Finish each truck and the next one rolls straight in. Complete the run to clear the scenario.</p>
      <div class="festival-list">${rows}</div>`, 'festival-picker', { dismissible: true, dismissBehavior: 'close', className: 'picker-modal' });
  }

  private openTetrisBrief(): void {
    this.showModal(`
      ${this.closeButtonHtml()}
      <p class="modal-kicker">LOAD OF BLOCKS</p>
      <h2 class="modal-title">Endless incoming kit.</h2>
      <p class="modal-brief">A three-slot queue keeps refilling. Load any piece from the queue, then another rolls in. The truck never leaves and the kit keeps coming.</p>
      <div class="brief-goals">
        <span><b>▦</b> No manifest, no countdown. Just the queue.</span>
        <span><b>★</b> 12+ items for two stars, 24+ for three.</span>
        <span><b>◆</b> The shift ends when none of the queue fits.</span>
      </div>
      <div class="modal-actions">
        <button type="button" class="secondary-button" data-action="close-modal">Back</button>
        <p class="modal-brief">Milestone stars: 5 pieces ★ · 10 pieces ★★ · 20 pieces ★★★. Only your best counts.</p><button type="button" class="primary-button" data-action="confirm-tetris" data-autofocus>Start Load of Blocks <span aria-hidden="true">→</span></button>
      </div>`, 'tetris-brief', { dismissible: true, dismissBehavior: 'close' });
  }

  private openDailyBrief(): void {
    const dateKey = utcDateKey();
    const level = getDailyLevel(dateKey);
    this.openLevelBrief(level, 'daily', null, dateKey);
  }

  private openHelp(returnToPause = false): void {
    if (!returnToPause && this.screen === 'game' && this.play?.status === 'playing') this.play.pause();
    if (this.tutorial.active && !returnToPause && this.screen === 'game') this.requestCues(['tutorial.plan']);
    const html = `
      ${this.closeButtonHtml()}
      <p class="modal-kicker">HOW TO LOAD</p>
      <h2 class="modal-title">Four moves. One lovely load.</h2>
      ${PUBLIC_DEMO ? '' : `<div class="help-view-switch" aria-label="Help format">
        <button type="button" class="secondary-button" data-action="help-mode" data-help-mode="written" aria-pressed="true">Written guide</button>
        <button type="button" class="secondary-button" data-action="help-mode" data-help-mode="videos" aria-pressed="false">▶ Video guides</button>
      </div>`}
      ${!PUBLIC_DEMO&&this.screen!=='game'?'<button type="button" class="secondary-button" data-action="open-operations-index">Open Operations Manual · complete game index →</button>':''}
      <div data-help-written>
      <ol class="help-steps">
        <li><b>1</b><span><strong>Pick a kit box.</strong> Tap a card in the manifest. The ghost preview shows where the auto-assist thinks it fits.</span></li>
        <li><b>2</b><span><strong>Drop it in place.</strong> Drag on the truck to move the preview. Green is good. Tap DROP HERE (or the truck) to drop it. Tap the selected kit card again to cancel.</span></li>
        <li><b>3</b><span><strong>Rotate, tip, flip.</strong> Use Rotate and Tip for awkward shapes. Wheeled cases and decks get Flip: cases cycle side, wheels-down locked and wheels-up; decks cycle flat, upside down and on edge. The Layer ↑ and ↓ buttons move the preview up or down one level. Tap a placed item to pick it back up.</span></li>
        <li><b>4</b><span><strong>Strap &amp; Send.</strong> When the manifest is empty and the balance meter is happy, hit the big button. Doors shut, horn goes, stars appear.</span></li>
      </ol>
      <p class="help-hint-rule"><b>Hints:</b> your first press gives a free nudge about which kit is next. Press again to show a placement — that marks the run <b>Assisted</b> and caps it at two stars. Three stars needs no placement hints.</p>
      <section class="crew-notes" aria-label="Crew know-how">
        <h3>Crew know-how</h3>
        <ul>
          <li><b>Heavy low, light high.</b> Heavy flippers make the base; lighter stackers and handbags (the small cases) go on top.</li>
          <li><b>Pose wheeled cases.</b> On top: wheels up. As a base: flat, wheels down and locked. Loose on the floor: on its side, long edge up, castors facing the rear doors. Use Flip (T).</li>
          <li><b>Crew tags.</b> Handbags are the small cases, stackers are lighter top cases, flippers are heavy wheeled bases, and padded speakers travel in their bags.</li>
          <li><b>Decks travel bare.</b> Steeldeck and Alideck have no legs attached — the legs are packed separately. Flip decks flat, upside down or on edge. Steel is a lot heavier than aluminium: use steel low, Ali high.</li>
          <li><b>Truss goes by length.</b> Turn or stand each section to make the gap.</li>
          <li><b>Tidy stack.</b> Heavy low, stackers high. The TIDY % above the manifest counts how often the kit on top is no heavier than what is below — and it adds to your score.</li>
          <li><b>Chapter bosses.</b> Every tenth job has a twist. Tight-balance bosses ask for a 90+ balance for their top rating; surprise bosses hold one item back until halfway through the load.</li>
        </ul>
      </section>
      <p class="card-note">Camera: drag the empty truck floor to orbit, pinch to zoom, or use the VIEW buttons on the right. Keyboard: R rotate, T tip or flip, U undo, H hint, Enter drop, [ and ] change layer.</p>
      </div>
      ${PUBLIC_DEMO ? '' : helpVideoLibraryHtml()}
      <div class="modal-actions"><button type="button" class="primary-button" data-action="close-modal" data-autofocus>Got it</button></div>`;
    this.showModal(html, 'help', { dismissible: true, dismissBehavior: returnToPause ? 'pause' : this.screen === 'game' ? 'resume' : 'close' });
  }

  /** Native video owns playback; keep all game audio quiet while watching. */
  private stopHelpVideo(): void {
    const player = this.appEl.querySelector<HTMLElement>('[data-help-video-player]');
    const video = player?.querySelector('video');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    if (player) { player.hidden = true; player.replaceChildren(); }
    if (this.helpVideoAudioMuted) {
      this.helpVideoAudioMuted = false;
      this.audio.setSettings(this.audioPreferences());
    }
  }

  private switchHelpMode(mode: string): void {
    if (this.modalKind !== 'help' || (mode !== 'written' && mode !== 'videos')) return;
    const root = this.byId('modal-root');
    const written = root.querySelector<HTMLElement>('[data-help-written]');
    const videos = root.querySelector<HTMLElement>('[data-help-videos]');
    if (!written || !videos) return;
    const showVideos = mode === 'videos';
    written.hidden = showVideos;
    videos.hidden = !showVideos;
    root.querySelectorAll<HTMLButtonElement>('[data-help-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.helpMode === mode)));
    if (showVideos) {
      videos.querySelectorAll<HTMLImageElement>('img[data-help-poster]').forEach(img => {
        if (!img.hasAttribute('src') && img.dataset.helpPoster) img.src = img.dataset.helpPoster;
      });
    } else {
      this.stopHelpVideo();
      videos.querySelectorAll('[data-video]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    }
  }

  private selectHelpVideo(id: string): void {
    if (this.modalKind !== 'help') return;
    const entry = HELP_VIDEOS.find(video => video.id === id);
    const root = this.byId('modal-root');
    const library = root.querySelector<HTMLElement>('[data-help-videos]');
    const panel = root.querySelector<HTMLElement>('[data-help-video-player]');
    if (!entry || !panel || !library || library.hidden) return;
    this.stopHelpVideo();
    this.helpVideoAudioMuted = true;
    this.clearPendingCues();
    this.audio.stopVoice();
    this.audio.setSettings({ ...this.audioPreferences(), muteAll: true });
    const heading = document.createElement('h3');
    heading.textContent = entry.title;
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.tabIndex = 0;
    video.poster = helpVideoUrl(entry.id, 'webp');
    video.setAttribute('aria-label', entry.title);
    video.muted = this.save.settings.muteAll || this.save.settings.masterVolume === 0;
    video.volume = this.save.settings.masterVolume;
    const status = document.createElement('p');
    status.className = 'card-note help-video-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Press play to watch.';
    video.addEventListener('error', () => {
      status.textContent = 'Video unavailable right now. Check your connection or choose another guide.';
    });
    video.addEventListener('loadedmetadata', () => {
      status.textContent = 'Press play to watch. Use the player controls for sound and fullscreen.';
    });
    panel.replaceChildren(heading, video, status);
    panel.hidden = false;
    video.src = helpVideoUrl(entry.id, 'mp4');
    library.querySelectorAll<HTMLButtonElement>('[data-video]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.video === id)));
    const scroller = root.querySelector<HTMLElement>('.modal-card');
    if (scroller) scroller.scrollTop = Math.max(0, panel.offsetTop - 12);
    video.focus({ preventScroll: true });
  }

  private openPause(): void {
    if (this.screen !== 'game' || !this.play || this.play.status !== 'playing' || this.modalKind) return;
    this.play.pause();
    this.parkShift();
    this.audio.play('click');
    this.stopWorldAudio();
    this.pauseCount += 1;
    this.teaCount += 1;
    // Pause chatter is optional: drop lines delivered recently so the Gaffer does
    // not repeat pause.open / banter.tea back-to-back; the 3rd pause leaves secret.tea.
    const recent = recentOptionalEvents(this.optionalHistory, Date.now());
    const pauseEligible = filterRecentOptional(pauseCueForCount(this.pauseCount, this.teaCount), recent);
    this.requestCues(pauseEligible);
    this.showModal(`
      ${this.closeButtonHtml()}
      <p class="modal-kicker">SHIFT PAUSED</p>
      <h2 class="modal-title">Brew’s up.</h2>
      <p class="modal-brief">Take a breath. The truck isn’t going anywhere.</p>
      <div class="modal-actions modal-actions-stack">
        <button type="button" class="primary-button" data-action="close-modal" data-autofocus>Back to the load</button>
        <button type="button" class="secondary-button" data-action="pause-help">How to play</button>
        <button type="button" class="secondary-button" data-action="pause-restart">Restart shift</button>
        <button type="button" class="secondary-button" data-action="pause-home">Save &amp; go home</button>
      </div>`, 'pause', { dismissible: true, dismissBehavior: 'resume' });
  }

  private resumePlay(): void {
    if (this.play && this.play.status === 'playing') {
      this.play.resume();
      this.resumeWorldAudio();
    }
  }

  private openTimeoutModal(): void {
    this.forgetShift();
    if (!this.play || !this.playLevel) return;
    const html = `
      <p class="modal-kicker">TIME’S UP</p>
      <h2 class="modal-title">The clock got you.</h2>
      <p class="modal-brief">${esc(gafferLine('timeUp', this.save.settings.familyFriendly))}</p>
      <div class="modal-actions modal-actions-stack">
        <button type="button" class="primary-button" data-action="failed-retry" data-autofocus>Have another go</button>
        <button type="button" class="secondary-button" data-action="failed-home">Back to home</button>
      </div>`;
    this.showModal(html, 'failed', { dismissible: false });
  }

  private openResetConfirm(): void {
    this.showModal(`
      ${this.closeButtonHtml()}
      <p class="modal-kicker">RESET SAVE</p>
      <h2 class="modal-title">Start from Newbie again?</h2>
      <p class="modal-brief">This clears your active shift, stars, records, achievements, daily results, unlocked cosmetics and loading settings on this device. Workshop and Own Your Event saves are kept. This cannot be undone.</p>
      <div class="modal-actions">
        <button type="button" class="secondary-button" data-action="close-modal" data-autofocus>Keep my progress</button>
        <button type="button" class="primary-button danger-button" data-action="confirm-reset">Reset loading career</button>
      </div>`, 'confirm-reset', { dismissible: true, dismissBehavior: 'close' });
  }

  // ----- Game flow -------------------------------------------------------------

  private endRunForMenu(): void {
    this.parkShift();
    this.clearPlay();
  }

  private clearPlay(): void {
    this.dispatchLineEnded = null;
    this.dispatchLineDone = Promise.resolve();
    this.jimEntrySession=null;this.jimIntroPending=false;this.jimIdleSeconds=0;this.jimVisitSpent=false;this.jimVisitSpoken=false;
    this.cancelTimers();
    if (this.doorShutterLoop) {
      this.doorShutterLoop.stop(0.08);
      this.doorShutterLoop = null;
    }
    this.stopWorldAudio();
    // Release scene buffers (and clear the transient-failure set) on leaving a shift so a
    // dropped sample retries on the next scene instead of staying silent for the session.
    this.audio.stopAllYard({ fade: 0.15, release: true });
    this.clearPendingCues();
    this.resultCueEvents = [];
    // Clear the queue BEFORE stopping speech: the listener's null callback flushes
    // pending cues, and none from the old run may leak into the next shift.
    this.audio.stopVoice();
    this.saidCues.clear();
    this.tutorialSaid.clear();
    this.tutorialTimer = 0;
    this.tutorialIdleAt = 0;
    this.rotateStreak = 0;
    this.runMistakes = 0;
    this.voiceDelivery = null;
    this.crewChat.reset();
    this.hintNudgeMoves = null;
    this.hintNotice = null;
    this.play = null;
    this.playMode = null;
    this.playLevel = null;
    this.isTetrisMode = false;
    this.readyAnnounced = false;
    this.timeoutPending = false;
    this.tetrisFinishScheduled = false;
    this.completionScheduled = false;
    this.tutorial = { active: false, selectedOnce: false, placedOnce: false, readyOnce: false };
    this.hideBubble();
    this.scene.clearGhost();
    document.body.classList.remove('is-gaming');
  }

  private cancelTimers(): void {
    for (const timer of this.scheduledTimers) window.clearTimeout(timer);
    this.scheduledTimers = [];
  }

  private later(fn: () => void, delay: number): void {
    const timer = window.setTimeout(() => {
      this.scheduledTimers = this.scheduledTimers.filter((candidate) => candidate !== timer);
      fn();
    }, delay);
    this.scheduledTimers.push(timer);
  }

  private setSky(locationId: LevelDef['location']): void {
    const loc = locationDef(locationId);
    this.appEl.style.setProperty('--sky-top', loc.skyTop);
    this.appEl.style.setProperty('--sky-bottom', loc.skyBottom);
    this.appEl.style.setProperty('--sky-ground', loc.ground);
    this.appEl.style.setProperty('--sky-accent', loc.accent);
  }

  private enterGameShell(level: LevelDef): void {
    // Standard loading challenges use the Funky Breaks bed; countdown shifts
    // (Get Out) use the Drum & Bass timed bed.
    this.setMusic(musicCueForMode(this.playMode ?? 'career'));
    this.screen = 'game';
    this.appEl.classList.replace('is-menu', 'is-game');
    this.appEl.classList.add('is-game');
    window.scrollTo({ top: 0, behavior: 'instant' });
    this.appEl.dataset.screen = 'game';
    this.setSky(level.location);
    this.byId('menu-layer').hidden = true;
    this.byId('canvas-wrap').inert = false;
    this.byId('hud').hidden = false;
    this.byId('dock').hidden = false;
    this.byId('stage-tools').hidden = false;
    this.byId('ghost-tools').hidden = true;
    this.updateNav('game');
    document.body.classList.add('is-gaming');
    this.applyResponsiveMode();
    this.requestLayout();
  }

  private startLevel(level: LevelDef, mode: GameMode, options: { festival?: FestivalState | null; dateKey?: string; restored?: LevelSession } = {}): void {
    if (PUBLIC_DEMO && !demoHasLevel(level.id, mode)) return;
    if (this.overlayOwnsShell()) return;
    this.byId('toast-root').replaceChildren();
    this.cancelTimers();
    this.clearPlay();
    this.festival = options.festival ?? null;
    const stageIndex = this.festival && mode === 'festival' ? this.festival.index : undefined;
    const stageTotal = this.festival && mode === 'festival' ? this.festival.jobs.length : undefined;
    const session = options.restored ?? new LevelSession({
      mode,
      level,
      includeOptional: mode === 'perfect',
      timeLimitSec: mode === 'getout' ? level.timeLimit : null,
      dateKey: options.dateKey,
      stageIndex,
      stageTotal,
    });
    if (options.restored) session.resume();
    this.play = session;
    this.playMode = mode;
    this.playLevel = level;
    this.isTetrisMode = false;
    this.readyAnnounced = false;
    this.timeoutPending = false;
    this.tetrisFinishScheduled = false;
    this.completionScheduled = false;
    this.timeWarned = false;
    this.lastTickSecond = -1;
    this.hudClockAccum = 0;
    this.lastHudSecond = -1;
    this.gesture = null;
    this.primaryPointerId = null;
    this.activePointers.clear();
    this.tutorial = {
      active: mode === 'career' && level.id === 'L001' && (this.save.stars[level.id] ?? 0) === 0,
      selectedOnce: false,
      placedOnce: false,
      readyOnce: false,
    };
    if (level.id !== this.lastFailedLevelId) this.failuresThisLevel = 0;
    this.nextBanterAt = performance.now() + firstBanterDelayMs(this.save.settings.banterFrequency);
    const sceneLevel = session.vehicleId === level.vehicleId ? level : { ...level, vehicleId: session.vehicleId };
    const naturalEntry=mode==='career'&&!options.restored&&level.location==='warehouse'&&!this.save.settings.reducedMotion&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.scene.showLevel(sceneLevel, activeLivery(this.save), activeCrewKit(this.save),true,naturalEntry);
    if(naturalEntry&&this.scene.jimEntry==='pending'){this.jimEntrySession=session;this.jimIntroPending=true;this.jimIdleMoves=session.moves;}
    this.enterGameShell(level);
    this.updateHudStatic();
    const loc = locationDef(level.location);
    this.startAmbience(level.location, loc.weather);
    this.startTruckAudio(sceneLevel.vehicleId);
    if (options.restored) {
      this.tutorial.active = this.tutorial.active && session.state.pieces.length === 0;
      this.showBubble('Back on the job. Your load’s right where you left it.', 3000);
    } else if(this.jimIntroPending){
      // Written instruction is immediate and controls remain live while Jim walks.
      this.showBubble(this.tutorial.active?'Grab a flight case. You’re with me.':'Doors open. Let’s shift it!',4500);
    }else this.applyInitialGafferLine(mode, level);
    this.afterStateChange({ resetChips: true });
  }

  private applyInitialGafferLine(mode: GameMode, level: LevelDef): void {
    const retryCues = this.pendingRetryCue;
    this.pendingRetryCue = [];
    if (this.tutorial.active) {
      // Tutorial-only line: state-gated on the real first-shift tutorial (career L001, no stars).
      this.requestCues(['tutorial.open'], { contentFallback: true });
      return;
    }
    // A retry gets its retry line instead of the generic shift greeting so the
    // priority-3 shift.start cue cannot bury level.retry / mistake.retry. A
    // first attempt still gets the vehicle-specific opener (truck.start only Transit).
    const opening = retryCues.length ? [...retryCues] : ['shift.start'];
    if (retryCues.length === 0 && level.vehicleId === 'transit') opening.push('truck.start');
    this.requestCues(opening, { contentFallback: true });
    const truckCue = level.vehicleId === 'luton' ? 'truck.luton' : level.vehicleId === 'artic44' ? 'truck.artic' : null;
    if (truckCue) {
      this.later(() => {
        if (this.screen === 'game' && this.play?.status === 'playing' && !this.modalKind) this.requestCues([truckCue], { queueIfBusy: true, contentFallback: true });
      }, 4300);
    }
    if (mode === 'career' && level.twist === 'wrong_truck') {
      // Keep the important twist warning as clear on-screen guidance; the voice cue
      // above still announces the shift in the Gaffer's own words.
      this.showBubble('Wrong motor! Driver’s brought the smaller truck. Same job, less room. Make it fit.', 6500);
    }
    const loc = locationDef(level.location);
    const hour = new Date().getHours();
    if (hour < 5 || loc.timeOfDay === 'night') {
      // Late shift secret: only when the clock or the location really is after dark.
      this.later(() => {
        if (this.screen === 'game' && this.play?.status === 'playing' && !this.modalKind) this.requestCues(['secret.midnight'], { queueIfBusy: true });
      }, 5000);
    }
  }

  private startDaily(): void {
    const dateKey = utcDateKey();
    this.startLevel(getDailyLevel(dateKey), 'daily', { dateKey });
  }

  private startTetris(restored?: TetrisSession): void {
    if (this.overlayOwnsShell()) return;
    this.byId('toast-root').replaceChildren();
    this.cancelTimers();
    this.clearPlay();
    const unlocked = unlockedLevelNumber(this.save);
    const vehicle = [...VEHICLES].filter((candidate) => candidate.unlockLevel <= unlocked).at(-1) ?? VEHICLES[0];
    const seed = `tetris-${Date.now()}`;
    const poolLevel = Math.max(10, unlocked);
    const location = LOCATIONS[Math.abs(parseInt(seed.slice(-5), 10) || 0) % LOCATIONS.length];
    const session = restored ?? new TetrisSession({ vehicleId: vehicle.id, locationId: location.id, unlockLevel: poolLevel, seed }, Date.now());
    if (restored) session.resume();
    this.play = session;
    this.playMode = 'tetris';
    this.playLevel = session.level;
    this.isTetrisMode = true;
    this.festival = null;
    this.readyAnnounced = false;
    this.timeoutPending = false;
    this.tetrisFinishScheduled = false;
    this.completionScheduled = false;
    this.timeWarned = false;
    this.hudClockAccum = 0;
    this.lastHudSecond = -1;
    this.gesture = null;
    this.primaryPointerId = null;
    this.activePointers.clear();
    this.tutorial = { active: false, selectedOnce: false, placedOnce: false, readyOnce: false };
    this.nextBanterAt = performance.now() + firstBanterDelayMs(this.save.settings.banterFrequency);
    this.scene.showLevel(session.level, activeLivery(this.save), activeCrewKit(this.save));
    this.enterGameShell(session.level);
    this.updateHudStatic();
    this.startAmbience(session.level.location, locationDef(session.level.location).weather);
    this.startTruckAudio(session.level.vehicleId);
    if (!restored) {
      const cheeky = !this.save.settings.familyFriendly && Math.random() < 0.5;
      this.requestCues([cheeky ? 'gaffer.blocks.cheeky' : 'gaffer.blocks.start'], { contentFallback: true });
    }
    this.afterStateChange({ resetChips: true });
  }

  private restartCurrent(): void {
    const mode = this.playMode;
    const level = this.playLevel;
    if (!mode || !level) return;
    if (this.isTetrisMode) {
      this.startTetris();
      return;
    }
    const festival = this.festival;
    if (mode === 'festival' && festival) {
      this.startLevel(level, mode, { festival });
    } else {
      const dateKey = mode === 'daily' && this.play instanceof LevelSession ? this.play.dateKey : undefined;
      this.startLevel(level, mode, { dateKey });
    }
  }

  /** A pending lazy open reserves the shell; an active overlay owns it. */
  private overlayOwnsShell(): boolean {
    return this.overlayOpening !== null || this.appEl.classList.contains('has-overlay');
  }

  /** Modal overlays own the screen: make the shell inert and move focus inside. */
  private activateOverlay(root: HTMLElement | null, label: string, returnAction: string): void {
    this.inertShell = Array.from(this.appEl.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== root && !el.matches('.ff-root, .vs-root, .tm-root, .tele-job, .fs-job, .bc-shift, .bc-hub, .audio-subtitle-layer'),
    );
    for (const el of this.inertShell) el.inert = true;
    this.appEl.classList.add('has-overlay');
    // Subtitle placement differs per overlay: expose which one is on top.
    this.appEl.classList.remove('overlay-forklift', 'overlay-truss', 'overlay-showroom', 'overlay-telehandler', 'overlay-followspot');
    if (root?.matches('.ff-root')) this.appEl.classList.add('overlay-forklift');
    else if (root?.matches('.tm-root')) this.appEl.classList.add('overlay-truss');
    else if (root?.matches('.vs-root')) this.appEl.classList.add('overlay-showroom');
    else if (root?.matches('.tele-job')) this.appEl.classList.add('overlay-telehandler');
    else if (root?.matches('.fs-job')) this.appEl.classList.add('overlay-followspot');
    this.subtitles?.settle();
    this.overlayReturnAction = returnAction;
    this.overlayReturnScreen=this.screen==='game'?'workshop':this.screen;
    if(this.overlayReturnScreen==='workshop'){this.workshopGroup=groupForAction(returnAction)??this.workshopGroup;this.workshopLed=LED_JOBS.some(j=>j.action===returnAction);}
    const bed = bedForJob(returnAction);
    if (bed) this.audio.setAmbience(bed, JOB_BED);
    if (!root) return;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', label);
    if (!root.hasAttribute('tabindex')) root.tabIndex = -1;
    root.focus({ preventScroll: true });
  }

  private deactivateOverlay(): void {
    for (const el of this.inertShell) el.inert = false;
    this.inertShell = [];
    this.appEl.classList.remove('has-overlay', 'overlay-forklift', 'overlay-truss', 'overlay-showroom', 'overlay-telehandler', 'overlay-followspot');
    const action = this.overlayReturnAction;
    this.overlayReturnAction = null;
    if (!action) return;
    this.audio.setAmbience(null, { fade: 0.4 });
    this.showScreen(this.overlayReturnScreen);
    window.requestAnimationFrame(() => {
      const target=[...this.appEl.querySelectorAll<HTMLElement>(`[data-action="${action}"]`)].find(el=>el.offsetParent!==null)??this.appEl.querySelector<HTMLElement>('.nav-item.is-active');target?.focus({preventScroll:false});
    });
  }

  private async openOperationsIndex():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    const origin=this.screen;
    const returnAction=this.modalKind==='help'?'menu-help':'open-operations-index';
    this.closeModalInternal();this.overlayOpening='ops-index';this.clearPendingCues();this.audio.stopVoice();
    try{
      const {OperationsIndex,allowedOpsAction}=await import('../ops-index/operations-index');
      if(this.screen!==origin||this.appEl.classList.contains('has-overlay'))return;
      const close=()=>{this.operationsIndex?.destroy();this.operationsIndex=null;this.deactivateOverlay();};
      const navigate=(action:string)=>{if(!allowedOpsAction(action))return;close();window.requestAnimationFrame(()=>this.handleAction(action,document.createElement('button'),new MouseEvent('click')));};
      this.operationsIndex=new OperationsIndex(this.appEl,{onExit:close,onAction:navigate,onGuide:id=>{close();window.requestAnimationFrame(()=>{this.openHelp();this.switchHelpMode('videos');if(id)this.selectHelpVideo(id);});},
        onAudio:active=>{if(active){this.clearPendingCues();this.audio.stopVoice();this.audio.setSettings({...this.audioPreferences(),muteAll:true});}else this.audio.setSettings(this.audioPreferences());},
        audioVolume:kind=>{const p=this.audioPreferences();return p.muteAll?0:p.masterVolume*(kind==='voice'?p.voiceVolume:p.sfxVolume);}
      });
      this.activateOverlay(this.operationsIndex.root,'Operations Manual',returnAction);
    }catch(error){console.error('Operations Manual could not open',error);this.toast('Operations Manual could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openStadiumExterior(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='stadium-exterior';this.audio.stopVoice();
    try{
      const {ExteriorJob}=await import('../stadium-exterior/exterior-job');
      const job=new ExteriorJob(this.appEl,this.audio,()=>{job.destroy();this.exteriorJob=null;this.deactivateOverlay();});
      this.exteriorJob=job;this.activateOverlay(job.root,'Station to Stadium exterior crew','open-stadium-exterior');
    }catch(error){console.error('Stadium exterior could not open',error);this.toast('Exterior crew could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openEmpties(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='empties';this.audio.stopVoice();
    try{
      const {EmptiesJob}=await import('../empties/empties-job');
      const job=new EmptiesJob(this.appEl,this.audio,()=>{job.destroy();this.emptiesJob=null;this.deactivateOverlay();});
      this.emptiesJob=job;this.activateOverlay(job.root,'Empties backstage storage','open-empties');
    }catch(error){console.error('Empties could not open',error);this.toast('Empties could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openLampFocus(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='lamp-focus';this.audio.stopVoice();
    try{
      const {LampFocusShift}=await import('../scissor/lamp-focus-shift');
      this.lampFocus=await LampFocusShift.create(this.appEl,this.audio,()=>{this.lampFocus?.destroy();this.lampFocus=null;this.deactivateOverlay();});
      this.activateOverlay(this.lampFocus.root,'Lamp Focus: Scissor Lift','open-lamp-focus');
    }catch(error){console.error('Lamp Focus could not open',error);this.toast('Lamp Focus could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openChairClearUp(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='chair-clear-up';this.audio.stopVoice();
    try{
      const {ChairClearUpShift}=await import('../chairs/chair-clear-up-shift');
      this.chairClearUp=await ChairClearUpShift.create(this.appEl,this.audio,()=>{this.chairClearUp?.destroy();this.chairClearUp=null;this.deactivateOverlay();});
      this.activateOverlay(this.chairClearUp.root,'Chair Clear-up','open-chair-clear-up');
    }catch(error){console.error('Chair Clear-up could not open',error);this.toast('Chair Clear-up could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openTrussHoists(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='truss-hoists';this.audio.stopVoice();
    try{
      const {TrussHoistsShift}=await import('../hoists/truss-shift');
      this.trussHoists=await TrussHoistsShift.create(this.appEl,this.audio,()=>{this.trussHoists?.destroy();this.trussHoists=null;this.deactivateOverlay();});
      this.activateOverlay(this.trussHoists.root,'Truss and Hoists','open-truss-hoists');
    }catch(error){console.error('Truss and Hoists could not open',error);this.toast('Truss and Hoists could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openRoofLamps(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='roof-lamps';this.audio.stopVoice();
    try{
      const {RoofLampsShift}=await import('../boom/roof-lamps-shift');
      this.roofLamps=await RoofLampsShift.create(this.appEl,this.audio,()=>{this.roofLamps?.destroy();this.roofLamps=null;this.deactivateOverlay();});
      this.activateOverlay(this.roofLamps.root,'Roof Lamps: Cherry Picker','open-roof-lamps');
    }catch(error){console.error('Roof Lamps could not open',error);this.toast('Roof Lamps could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openChangeover(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='changeover';this.audio.stopVoice();
    try{
      const {ChangeoverShift}=await import('../changeover/changeover-shift');
      this.changeover=await ChangeoverShift.create(this.appEl,this.audio,()=>{this.changeover?.destroy();this.changeover=null;this.deactivateOverlay();});
      this.activateOverlay(this.changeover.root,'Band Changeover: Stage Crew','open-changeover');
    }catch(error){console.error('Band Changeover could not open',error);this.toast('Band Changeover could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openPlantDrop(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='plant-drop';this.audio.stopVoice();
    try{
      const {PlantDropShift}=await import('../site-service/plant-drop-shift');
      const job=await PlantDropShift.create(this.appEl,this.audio,()=>{this.plantDrop?.destroy();this.plantDrop=null;this.deactivateOverlay();});
      if(job){this.plantDrop=job;this.activateOverlay(job.root,'Plant Drop: Forklift Pair','open-plant-drop');}
    }catch(error){console.error('Plant Drop could not open',error);this.toast('Plant Drop could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openAdvancedContracts(group:'site'|'rigging'|'production',contractId?:string): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='advanced-contracts';this.audio.stopVoice();
    try{
      const {CrewContracts}=await import('../crew-contracts/crew-contracts');
      const board=new CrewContracts(this.appEl,group,this.audio,()=>{board.destroy();this.crewContracts=null;this.deactivateOverlay();},contractId);this.crewContracts=board;
      this.activateOverlay(board.root,'Advanced crew contracts',`open-advanced-${group}`);
    }catch(error){console.error('Advanced contracts could not open',error);this.toast('Advanced contracts could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openPlantYard(ticket?:TicketId,stage?:Stage): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='plant-yard';this.audio.stopVoice();
    try{
      const {PlantYard}=await import('../plant/plant-yard');
      const close=()=>{yard.destroy();this.plantYard=null;this.deactivateOverlay();};
      const yard=new PlantYard(this.appEl,{audio:this.audio,reducedMotion:this.save.settings.reducedMotion,onExit:close,onPractice:id=>{close();if(id==='forklift')this.openForkliftFrenzy();else void this.openTelehandler();},initialCourse:ticket&&stage?{id:ticket,stage}:undefined});
      this.plantYard=yard;
      this.activateOverlay(yard.root,'Plant Training Yard',ticket&&stage?'career-plant-course':'open-plant-yard');
    }catch(error){console.error('Plant Training Yard could not open',error);this.toast('Plant Training Yard could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openTelehandler(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.telehandler || this.followspot || this.barrierShift || this.cableCrew || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.truss || this.forklift || this.showroom || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    this.overlayOpening = 'telehandler';
    this.audio.stopVoice();
    try {
      const { TelehandlerSideJob } = await import('../telehandler/side-job');
      this.telehandler = new TelehandlerSideJob(this.appEl, {
        voice: cue => {
          const event = {
            start: 'telehandler.start',
            reach: 'telehandler.reach',
            target: 'telehandler.target',
            return: 'telehandler.return',
            'foh-brief': 'gaffer.v3.ops.foh.brief',
            'foh-complete': 'gaffer.v3.ops.foh.complete',
          } as const;
          this.requestCues([event[cue]], { force: true });
        },
        audio: this.audio,
        stopVoice: () => this.audio.stopVoice(),
        optionalVoice: events => {try{return this.audio.requestVoice(events);}catch{return null;}},
        onExit: () => {
          this.telehandler?.destroy();
          this.telehandler = null;
          this.deactivateOverlay();
        },
      });
      this.activateOverlay(this.telehandler.root, 'Telehandler side job: Over the barrier', 'open-telehandler');
    } catch (error) {
      console.error('Telehandler could not open', error);
      this.toast('Telehandler could not open. Try again.');
    } finally {
      this.overlayOpening = null;
    }
  }

  private async openSignalRound():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='signal-round';this.audio.stopVoice();
    try{const {SignalRoundShift}=await import('../site-service/signal-round-shift');
      this.signalRoundShift=await SignalRoundShift.create(this.appEl,this.audio,()=>{this.signalRoundShift?.destroy();this.signalRoundShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-signal-round',this.storage);});
      this.activateOverlay(this.signalRoundShift.root,'Signal Check','open-signal-round');
    }catch(error){console.error('Signal Check could not open',error);this.toast('Signal Check could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openSortCageRound():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='sort-cage-round';this.audio.stopVoice();
    try{const {SortCageRoundShift}=await import('../site-service/sort-cage-round-shift');
      this.sortCageRoundShift=await SortCageRoundShift.create(this.appEl,this.audio,()=>{this.sortCageRoundShift?.destroy();this.sortCageRoundShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-sort-cage-round',this.storage);});
      this.activateOverlay(this.sortCageRoundShift.root,'Sort It Out','open-sort-cage-round');
    }catch(error){console.error('Sort It Out could not open',error);this.toast('Sort It Out could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openYellowFolding():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='yellow-folding';this.audio.stopVoice();
    try{const {YellowFoldingShift}=await import('../site-service/yellow-folding-shift');
      this.yellowFoldingShift=await YellowFoldingShift.create(this.appEl,this.audio,()=>{this.yellowFoldingShift?.destroy();this.yellowFoldingShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-yellow-folding',this.storage);});
      this.activateOverlay(this.yellowFoldingShift.root,'Folding Kit','open-yellow-folding');
    }catch(error){console.error('Folding Kit could not open',error);this.toast('Folding Kit could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openRedCan():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='red-can-round';this.audio.stopVoice();
    try{const {RedCanShift}=await import('../site-service/red-can-shift');this.redCanShift=await RedCanShift.create(this.appEl,this.audio,()=>{this.redCanShift?.destroy();this.redCanShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-red-can-round',this.storage);});this.activateOverlay(this.redCanShift.root,'Red Can Round','open-red-can-round');}
    catch(error){console.error('Red Can Round could not open',error);this.toast('Red Can Round could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openWaterRound():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='water-round';this.audio.stopVoice();
    try{const {WaterRoundShift}=await import('../site-service/water-round-shift');
      this.waterRoundShift=await WaterRoundShift.create(this.appEl,this.audio,()=>{this.waterRoundShift?.destroy();this.waterRoundShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-water-round',this.storage);});
      this.activateOverlay(this.waterRoundShift.root,'Water Round','open-water-round');
    }catch(error){console.error('Water Round could not open',error);this.toast('Water Round could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openRestock():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='restock';this.audio.stopVoice();
    try{
      const {RestockShift}=await import('../site-service/restock-shift');
      this.restockShift=await RestockShift.create(this.appEl,this.audio,()=>{this.restockShift?.destroy();this.restockShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-fizzy-pop-run',this.storage);});
      this.activateOverlay(this.restockShift.root,'Fizzy Pop Run','open-fizzy-pop-run');
    }catch(error){console.error('Fizzy Pop Run could not open',error);this.toast('Fizzy Pop Run could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openCarPark():Promise<void>{
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='car-park';this.audio.stopVoice();
    try{
      const {CarParkShift}=await import('../site-service/car-park-shift');
      this.carParkShift=await CarParkShift.create(this.appEl,this.audio,()=>{this.carParkShift?.destroy();this.carParkShift=null;this.deactivateOverlay();},()=>{recordSupportCompletion('open-car-park',this.storage);});
      this.activateOverlay(this.carParkShift.root,'Car Park Open','open-car-park');
    }catch(error){console.error('Car Park Open could not open',error);this.toast('Car Park Open could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openBarrierCrew(direct=false): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    this.overlayOpening = 'barrier';
    this.audio.stopVoice();
    try {
      const close = () => {
        this.barrierShift?.destroy();
        this.barrierShift = null;
        this.deactivateOverlay();
      };
      if (PUBLIC_DEMO) {
        const { openPitTeamOnly } = await import('../barrier/pit-team-only');
        this.barrierShift = await openPitTeamOnly(this.appEl, this.audio, close);
        this.activateOverlay(this.barrierShift.root, 'Pit Barriers', 'open-barrier-shift');
        return;
      }
      const { openBarrierShift } = await import('../barrier/barrier-shift');
      const hub = this.barrierShift = openBarrierShift(this.appEl, this.audio, close);
      this.activateOverlay(hub.root, 'Barrier Crew side job', direct?'open-main-stage-build':'open-barrier-shift');
      if(direct)void hub.startWorkingSite();
    } catch (error) {
      console.error('Barrier Crew could not open', error);
      this.toast('Barrier Crew could not open. Try again.');
    } finally {
      this.overlayOpening = null;
    }
  }

  private async openCableCrew(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening = 'cable';this.audio.stopVoice();
    try {
      const { CableShift } = await import('../cable/cable-shift');
      const leave=()=>{this.cableCrew?.destroy();this.cableCrew=null;this.deactivateOverlay();};
      this.cableCrew = await CableShift.create(this.appEl, this.audio, leave, () => {leave();void this.openFirstCableCrew();});
      this.activateOverlay(this.cableCrew.root, 'Cable Crew', 'open-cable-crew');
    } catch (error) {
      console.error('Cable Crew could not open',error);this.toast('Cable Crew could not open. Try again.');
    } finally {this.overlayOpening = null;}
  }
  /** The first Cable Crew job. Kept, behind the new one's card, until the new one is accepted. */
  private async openFirstCableCrew(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening = 'cable';this.audio.stopVoice();
    try {
      const { openCableCrew } = await import('../cable/cable-crew');
      this.cableCrew = await openCableCrew(this.appEl, this.audio, () => {
        this.cableCrew?.destroy();this.cableCrew = null;this.deactivateOverlay();
      });
      this.activateOverlay(this.cableCrew.root, 'Cable Crew side job', 'open-cable-crew');
    } catch (error) {
      console.error('Cable Crew could not open',error);this.toast('Cable Crew could not open. Try again.');
    } finally {this.overlayOpening = null;}
  }
  private openDispatchPicker():void{
    const rows=DISPATCH_JOBS.map(j=>`<button type="button" class="festival-card" data-action="open-dispatch" data-dispatch="${esc(j.id)}"><span class="festival-icon" aria-hidden="true">▣</span><span class="festival-copy"><span class="eyebrow">${j.manifest.length} CARGO ITEMS · ${esc(vehicleDef(j.vehicleId).short)}</span><strong>${esc(j.title)}</strong><small>${esc(j.client)}</small></span></button>`).join('');
    this.showModal(`${this.closeButtonHtml()}<p class="modal-kicker">LOAD OUT / TOURING</p><h2 class="modal-title">Touring Deliveries</h2><p class="modal-brief">Load, send and check the exact packed stock. Use received parts in Blueprint Studio.</p><div class="festival-list">${rows}</div>`,'mode-picker',{dismissible:true,dismissBehavior:'close',className:'picker-modal'});
  }
  private async openDispatchBrief(id:string):Promise<void>{
    const level=dispatchJob(id);if(!level)return;
    // Ensure the supplied closed cases are available before entering the real cargo scene.
    this.openLevelBrief(level,'tea');
  }
  private async openDelivery(receipt:DeliveryReceipt):Promise<void>{
    if(this.receivingJob||this.overlayOpening)return;
    const origin=this.screen;this.overlayOpening='receiving';this.audio.stopVoice();
    if(origin==='game'){this.goHome();this.workshopGroup='logistics';this.workshopLed=false;this.showScreen('workshop');}else this.closeModalInternal();
    try{const {DeliveryReceiving}=await import('../dispatch/receiving');
      const close=()=>{this.receivingJob?.destroy();this.receivingJob=null;this.deactivateOverlay();};
      this.receivingJob=new DeliveryReceiving(this.appEl,receipt,this.audio,close,(stock,name)=>{close();void this.openTrussMaster({stock,name});});
      this.activateOverlay(this.receivingJob.root,'Venue Receiving',this.screen==='home'?'resume-delivery':origin==='workshop'?'resume-delivery-workshop':'open-dispatch-picker');
    }catch(err){console.error(err);this.toast('Could not open delivery. Resume from Home.');}finally{this.overlayOpening=null;}
  }
  private async openSiteAccess(mode:'site'|'chippy'='site'):Promise<void>{
    if(this.kitShowroom||this.venueJob||this.festivalJob||this.powerCrew||this.flooringCrew||this.seatingCrew||this.receivingJob||this.siteAccessJob||this.rigPrepJob||this.patchCrewJob||this.soundcheckJob||this.showControlJob||this.ledTechnician||this.cableCrew||this.barrierShift||this.forklift||this.truss||this.showroom||this.telehandler||this.followspot||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='site-access';this.audio.stopVoice();
    try{const {openSiteAccess}=await import('../site-access/site-access');
      this.siteAccessJob=await openSiteAccess(this.appEl,this.audio,()=>{this.siteAccessJob?.destroy();this.siteAccessJob=null;this.deactivateOverlay();},mode);
      this.activateOverlay(this.siteAccessJob.root,mode==='chippy'?'Chippy Crew':'Site Access Crew side job',mode==='chippy'?'open-chippy-crew':'open-site-access');
    }catch(error){console.error('Site Access Crew could not open',error);this.toast('Site Access Crew could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openRigPrep():Promise<void>{
    if(this.kitShowroom||this.venueJob||this.festivalJob||this.powerCrew||this.flooringCrew||this.seatingCrew||this.receivingJob||this.siteAccessJob||this.rigPrepJob||this.patchCrewJob||this.soundcheckJob||this.showControlJob||this.ledTechnician||this.cableCrew||this.barrierShift||this.forklift||this.truss||this.showroom||this.telehandler||this.followspot||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='rig-prep';this.audio.stopVoice();
    try{const {openRigPrep}=await import('../rig-prep/rig-prep');
      this.rigPrepJob=await openRigPrep(this.appEl,this.audio,()=>{this.rigPrepJob?.destroy();this.rigPrepJob=null;this.deactivateOverlay();});
      this.activateOverlay(this.rigPrepJob.root,'Rigging Prep side job','open-rig-prep');
    }catch(error){console.error('Rigging Prep could not open',error);this.toast('Rigging Prep could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openPatchCrew():Promise<void>{
    if(this.kitShowroom||this.venueJob||this.festivalJob||this.powerCrew||this.flooringCrew||this.seatingCrew||this.receivingJob||this.siteAccessJob||this.rigPrepJob||this.patchCrewJob||this.soundcheckJob||this.showControlJob||this.ledTechnician||this.cableCrew||this.barrierShift||this.forklift||this.truss||this.showroom||this.telehandler||this.followspot||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='patch-crew';this.audio.stopVoice();
    try{const {openPatchCrew}=await import('../patch-crew/patch-crew');
      this.patchCrewJob=await openPatchCrew(this.appEl,this.audio,()=>{this.patchCrewJob?.destroy();this.patchCrewJob=null;this.deactivateOverlay();});
      this.activateOverlay(this.patchCrewJob.root,'Patch Crew side job','open-patch-crew');
    }catch(error){console.error('Patch Crew could not open',error);this.toast('Patch Crew could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openSoundcheck():Promise<void>{
    if(this.kitShowroom||this.venueJob||this.festivalJob||this.powerCrew||this.flooringCrew||this.seatingCrew||this.receivingJob||this.siteAccessJob||this.rigPrepJob||this.patchCrewJob||this.soundcheckJob||this.showControlJob||this.ledTechnician||this.cableCrew||this.barrierShift||this.forklift||this.truss||this.showroom||this.telehandler||this.followspot||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='soundcheck';this.audio.stopVoice();
    try{const {openSoundcheck}=await import('../soundcheck/soundcheck');
      this.soundcheckJob=await openSoundcheck(this.appEl,this.audio,()=>{this.soundcheckJob?.destroy();this.soundcheckJob=null;this.deactivateOverlay();});
      this.activateOverlay(this.soundcheckJob.root,'Soundcheck and Comms side job','open-soundcheck');
    }catch(error){console.error('Soundcheck could not open',error);this.toast('Soundcheck could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openShowControl():Promise<void>{
    if(this.kitShowroom||this.venueJob||this.festivalJob||this.powerCrew||this.flooringCrew||this.seatingCrew||this.receivingJob||this.siteAccessJob||this.rigPrepJob||this.patchCrewJob||this.soundcheckJob||this.showControlJob||this.ledTechnician||this.cableCrew||this.barrierShift||this.forklift||this.truss||this.showroom||this.telehandler||this.followspot||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='show-control';this.audio.stopVoice();
    try{const {openShowControl}=await import('../show-control/show-control');
      this.showControlJob=await openShowControl(this.appEl,this.audio,()=>{this.showControlJob?.destroy();this.showControlJob=null;this.deactivateOverlay();});
      this.activateOverlay(this.showControlJob.root,'Show Control side job','open-show-control');
    }catch(error){console.error('Show Control could not open',error);this.toast('Show Control could not open. Try again.');}finally{this.overlayOpening=null;}
  }
  private async openLedTechnician(rigMode:import('../led/led-rigging-kit').LedRigMode='classic'): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening = 'led';this.audio.stopVoice();
    try{
      const { openLedTechnician } = await import('../led/led-technician');
      this.ledTechnician = await openLedTechnician(this.appEl,this.audio,()=>{
        this.ledTechnician?.destroy();this.ledTechnician=null;this.deactivateOverlay();
      },rigMode);
      this.activateOverlay(this.ledTechnician.root,'LED Technician side job',rigMode==='ground'?'open-led-ground-stack':rigMode==='flown'?'open-led-flown':'open-led-technician');
    }catch(error){console.error('LED Technician could not open',error);this.toast('LED Technician could not open. Try again.');}
    finally {this.overlayOpening=null;}
  }
  private async openSeatingCrew(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening='seating';this.audio.stopVoice();
    try {
      const {openSeatingCrew}=await import('../seating/seating-crew');
      this.seatingCrew=await openSeatingCrew(this.appEl,this.audio,()=>{
        this.seatingCrew?.destroy();this.seatingCrew=null;this.deactivateOverlay();
      });
      this.activateOverlay(this.seatingCrew.root,'Seating Crew side job','open-seating-crew');
    }catch(error){console.error('Seating Crew could not open',error);this.toast('Seating Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }
  private async openFlooringCrew(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening='flooring';this.audio.stopVoice();
    try {
      const {MatShift}=await import('../flooring/mat-shift');
      const leave=()=>{this.flooringCrew?.destroy();this.flooringCrew=null;this.deactivateOverlay();};
      this.flooringCrew=await MatShift.create(this.appEl,this.audio,leave,()=>{leave();void this.openFirstFlooringCrew();});
      this.activateOverlay(this.flooringCrew.root,'Flooring Crew','open-flooring-crew');
    }catch(error){console.error('Flooring Crew could not open',error);this.toast('Flooring Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }
  /** The first Flooring Crew job. Kept, behind the new one's card, until the new one is accepted. */
  private async openFirstFlooringCrew(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening='flooring';this.audio.stopVoice();
    try {
      const {openFlooringCrew}=await import('../flooring/flooring-crew');
      this.flooringCrew=await openFlooringCrew(this.appEl,this.audio,()=>{
        this.flooringCrew?.destroy();this.flooringCrew=null;this.deactivateOverlay();
      });
      this.activateOverlay(this.flooringCrew.root,'Flooring Crew side job','open-flooring-crew');
    }catch(error){console.error('Flooring Crew could not open',error);this.toast('Flooring Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }
  private async openPowerCrew(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();this.overlayOpening='power';this.audio.stopVoice();
    try {
      const {openPowerCrew}=await import('../power/power-crew');
      this.powerCrew=await openPowerCrew(this.appEl,this.audio,()=>{
        this.powerCrew?.destroy();this.powerCrew=null;this.deactivateOverlay();
      });
      this.activateOverlay(this.powerCrew.root,'Power Crew side job','open-power-crew');
    }catch(error){console.error('Power Crew could not open',error);this.toast('Power Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }
  private async openVenueTakeover(seed?:number,family?:VenueFamily,creative=false,originAction?:string,blueprint?:DesignDef):Promise<void>{
    if(this.venueJob||this.kitShowroom||this.festivalJob||this.telehandler||this.followspot||this.barrierShift||this.cableCrew||this.powerCrew||this.flooringCrew||this.seatingCrew||this.receivingJob||this.siteAccessJob||this.rigPrepJob||this.patchCrewJob||this.soundcheckJob||this.showControlJob||this.ledTechnician||this.truss||this.forklift||this.showroom||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='venue';this.audio.stopVoice();
    try{const {VenueTakeover}=await import('../venues/venue-job');const close=()=>{this.venueJob?.destroy();this.venueJob=null;this.audio.stopVoice();this.setMusic('menu');this.deactivateOverlay();};
      if(creative){const {CreativeEvent}=await import('../venues/creative-event');this.venueJob=new CreativeEvent(this.appEl,this.audio,{onExit:close,onShow:live=>this.setMusic(live?'timed':'menu'),exhibitionContracts:originAction==='open-exhibition-contracts',blueprint});}else this.venueJob=new VenueTakeover(this.appEl,this.audio,{onExit:close,onChange:(s,f)=>{close();void this.openVenueTakeover(s,f,false,originAction);},onFollowspot:()=>{close();void this.openFollowspot();},onShow:()=>this.setMusic('timed')},seed,family);
      this.activateOverlay(this.venueJob.root,creative?'Own Your Event creative builder':'Generated event venue build',originAction??(creative?'open-own-event':'open-venue-takeover'));
    }catch(error){console.error('Venue takeover could not open',error);this.toast('Venue takeover could not open. Try again.');}finally{this.overlayOpening=null;}
  }

  private async openPontoonCrew(): Promise<void> {
    if(this.pontoonJob||this.droneJob||this.nyeJob||this.tourDayJob||this.venueJob||this.festivalJob||this.kitShowroom||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='venue';this.audio.stopVoice();
    try {
      const {PontoonJob}=await import('../pontoon/pontoon-job');
      this.pontoonJob=new PontoonJob(this.appEl,this.audio,{onExit:()=>{this.pontoonJob?.destroy();this.pontoonJob=null;this.audio.stopVoice();this.setMusic('menu');this.deactivateOverlay();},onShow:live=>this.setMusic(live?'timed':'menu')});
      this.activateOverlay(this.pontoonJob.root,'Pontoon Crew career preview','open-pontoon-crew');
    }catch(error){console.error('Pontoon Crew could not open',error);this.toast('Pontoon Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }

  private async openDroneCrew(): Promise<void> {
    if(this.droneJob||this.tourDayJob||this.venueJob||this.festivalJob||this.kitShowroom||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='venue';this.audio.stopVoice();
    try {
      const {DroneJob}=await import('../drone/drone-job');
      this.droneJob=new DroneJob(this.appEl,this.audio,{onExit:()=>{this.droneJob?.destroy();this.droneJob=null;this.audio.stopVoice();this.setMusic('menu');this.deactivateOverlay();},onShow:live=>this.setMusic(live?'timed':'menu')});
      this.activateOverlay(this.droneJob.root,'Drone Show Crew career preview','open-drone-crew');
    }catch(error){console.error('Drone Show Crew could not open',error);this.toast('Drone Show Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }

  private async openNyeCrew(shift:'pods'|'riverside'|'stadium'|'toilets'|'rubbish'='pods'): Promise<void> {
    if(this.nyeJob||this.tourDayJob||this.venueJob||this.festivalJob||this.kitShowroom||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='venue';this.audio.stopVoice();
    try {
      const Job=shift==='rubbish'?(await import('../refuse/refuse-job')).RefuseJob:shift==='toilets'?(await import('../toilets/toilet-job')).ToiletJob:shift==='stadium'?(await import('../nye/stadium-pyro-job')).StadiumPyroJob:shift==='riverside'?(await import('../nye/riverside-job')).RiversideJob:(await import('../nye/nye-job')).NyeJob;
      this.nyeJob=new Job(this.appEl,this.audio,{crewKit:activeCrewKit(this.save),onExit:()=>{this.nyeJob?.destroy();this.nyeJob=null;this.audio.stopVoice();this.setMusic('menu');this.deactivateOverlay();},onShow:live=>this.setMusic(live?'timed':'menu')});
      const [title,action]=({pods:['Big Wheelie NYE career preview','open-nye-crew'],riverside:['New Year’s Eve Pyro Crew and riverside lights','open-nye-riverside'],stadium:['Stadium Pyro Crew on match night','open-stadium-pyro'],toilets:['Toilet Compound','open-toilet-compound'],rubbish:['Rubbish Round','open-rubbish-round']} as const)[shift];this.activateOverlay(this.nyeJob.root,title,action);
    }catch(error){console.error('NYE Crew could not open',error);this.toast('NYE Crew could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }

  private async openStadiumChangeover(): Promise<void> {
    if(this.appEl.classList.contains('has-overlay')||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='venue';this.audio.stopVoice();
    try {
      const {StadiumChangeoverJob}=await import('../stadium/stadium-changeover-job');
      this.stadiumJob=new StadiumChangeoverJob(this.appEl,this.audio,()=>{this.stadiumJob?.destroy();this.stadiumJob=null;this.deactivateOverlay();});
      this.activateOverlay(this.stadiumJob.root,'Stadium Summer Changeover career preview','open-stadium-changeover');
    }catch(error){console.error('Stadium Changeover could not open',error);this.toast('Stadium Changeover could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }

  private async openTourDay(): Promise<void> {
    if(this.tourDayJob||this.venueJob||this.festivalJob||this.kitShowroom||this.overlayOpening||this.screen==='game')return;
    this.closeModalInternal();this.overlayOpening='venue';this.audio.stopVoice();
    try {
      const {TourDayJob}=await import('../touring/tour-day-job');
      this.tourDayJob=new TourDayJob(this.appEl,this.audio,{crewKit:activeCrewKit(this.save),onExit:()=>{this.tourDayJob?.destroy();this.tourDayJob=null;this.audio.stopVoice();this.setMusic('menu');this.deactivateOverlay();},onShow:live=>this.setMusic(live?'timed':'menu'),reducedMotion:this.save.settings.reducedMotion});
      this.activateOverlay(this.tourDayJob.root,'The Full Shift career preview','open-tour-day');
    }catch(error){console.error('Full Shift could not open',error);this.toast('Full Shift could not open. Try again.');}
    finally{this.overlayOpening=null;}
  }

  private async openFieldToFestival(mode:'guided'|'manual'='manual',originAction='open-field-to-festival'): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.cableCrew || this.barrierShift || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.overlayOpening || this.screen === 'game') return;
    if (this.overlayOwnsShell()) return;
    const origin=this.screen;
    this.closeModalInternal(); this.overlayOpening = 'festival'; this.audio.stopVoice();
    try {
      const { FieldToFestivalJob } = await import('../festival/field-to-festival');
      if(this.screen!==origin||this.appEl.classList.contains('has-overlay'))return;
      const close=()=>{this.festivalJob?.destroy();this.festivalJob=null;this.audio.stopVoice();this.deactivateOverlay();};
      this.festivalJob = new FieldToFestivalJob(this.appEl, this.audio, {
        mode,onExit:close,onNext:()=>{close();window.requestAnimationFrame(()=>void this.openTourDay());},
      });
      this.activateOverlay(this.festivalJob.root, 'Field to Festival flagship job', originAction);
    } catch (error) { console.error('Field to Festival could not open', error); this.toast('Field to Festival could not open. Try again.'); }
    finally { this.overlayOpening = null; }
  }

  private async openFollowspot(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.telehandler || this.followspot || this.barrierShift || this.cableCrew || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.truss || this.forklift || this.showroom || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    this.overlayOpening = 'followspot';
    this.audio.stopVoice();
    try {
      const { FollowspotJob } = await import('../followspot/followspot-job');
      this.followspot = new FollowspotJob(this.appEl, {
        preferences:()=>this.save.settings,
        onVoiceActive:(active)=>this.audio.setVoiceActive(active),
        onShowStart:()=>this.setMusic('timed'),
        onExit: () => {
          this.followspot?.destroy();
          this.followspot = null;
          this.setMusic('menu');
          this.deactivateOverlay();
        },
      });
      this.activateOverlay(this.followspot.root, 'Followspot Operator side job', 'open-followspot');
    } catch (error) {
      console.error('Followspot Operator could not open', error);
      this.toast('Followspot Operator could not open. Try again.');
    } finally {
      this.overlayOpening = null;
    }
  }

  private openForkliftFrenzy(): void {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.forklift || this.truss || this.showroom || this.telehandler || this.followspot || this.barrierShift || this.cableCrew || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    // The garage/hub is a menu space; Forklift Frenzy switches to the loading
    // bed when a shift starts and back to menu when it returns to the hub.
    this.setMusic('menu');
    void loadJimV3();
    this.forklift = new ForkliftFrenzy(this.appEl, {
      audio: this.audio,
      reducedMotion: this.save.settings.reducedMotion,
      crewKit: activeCrewKit(this.save),
      onExit: () => this.closeForkliftFrenzy(),
      onTelehandler:()=>{this.closeForkliftFrenzy();void this.openTelehandler();},
    });
    this.activateOverlay(this.appEl.querySelector<HTMLElement>('.ff-root'), 'Forklift Frenzy: Flatbed Challenge', 'open-forklift-frenzy');
  }

  private closeForkliftFrenzy(): void {
    if (!this.forklift) return;
    this.forklift.destroy();
    this.forklift = null;
    this.deactivateOverlay();
  }

  private async openTrussMaster(delivery?:{stock:Record<string,number>;name:string}): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.truss || this.showroom || this.forklift || this.telehandler || this.followspot || this.barrierShift || this.cableCrew || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    this.setMusic('menu');
    this.overlayOpening = 'truss';
    try {
      const { TrussMaster } = await import('../truss');
      this.truss = new TrussMaster(this.appEl, {
        audio: this.audio,
        onExit: () => this.closeTrussMaster(),
        onEvent: design => { this.closeTrussMaster(); void this.openVenueTakeover(undefined, undefined, true, undefined, design); },
      });
      this.activateOverlay(this.appEl.querySelector<HTMLElement>('.tm-root'), 'Truss Master and Blueprint Studio', 'open-truss-master');
      if(delivery)this.truss.openDeliveredStudio(delivery.name,delivery.stock);
    } catch (error) {
      console.error('Truss Master could not open', error);
      this.toast('Truss Master could not open. Try again.');
    } finally {
      this.overlayOpening = null;
    }
  }

  private closeTrussMaster(): void {
    if (!this.truss) return;
    this.truss.destroy();
    this.truss = null;
    this.deactivateOverlay();
  }

  private async openKitShowroom(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.showroom || this.truss || this.forklift || this.telehandler || this.followspot || this.barrierShift || this.cableCrew || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    this.setMusic('menu');
    this.overlayOpening = 'kit-showroom';
    try {
      const { KitShowroom } = await import('../showroom/kit-showroom');
      this.kitShowroom = new KitShowroom(this.appEl, { onExit: () => {
        this.kitShowroom?.destroy(); this.kitShowroom = null; this.deactivateOverlay();
      }});
      this.activateOverlay(this.kitShowroom.root, 'Kit Showroom', 'open-kit-showroom');
    } catch (error) {
      console.error('Kit Showroom could not open', error);
      this.toast('Kit Showroom could not open. Try again.');
    } finally { this.overlayOpening = null; }
  }

  private async openVehicleShowroom(): Promise<void> {
    if (this.kitShowroom || this.venueJob || this.festivalJob || this.showroom || this.truss || this.forklift || this.telehandler || this.followspot || this.barrierShift || this.cableCrew || this.powerCrew || this.flooringCrew || this.seatingCrew || this.receivingJob || this.siteAccessJob || this.rigPrepJob || this.patchCrewJob || this.soundcheckJob || this.showControlJob || this.ledTechnician || this.overlayOpening || this.screen === 'game') return;
    this.closeModalInternal();
    this.setMusic('menu');
    this.overlayOpening = 'showroom';
    try {
      const { VehicleShowroom } = await import('../showroom/vehicle-showroom');
      this.showroom = new VehicleShowroom(this.appEl, {
        audio: this.audio,
        onExit: () => this.closeVehicleShowroom(),
      });
      this.activateOverlay(this.appEl.querySelector<HTMLElement>('.vs-root'), 'Fleet Showroom', 'open-vehicle-showroom');
    } catch (error) {
      console.error('Fleet Showroom could not open', error);
      this.toast('Fleet Showroom could not open. Try again.');
    } finally {
      this.overlayOpening = null;
    }
  }

  private closeVehicleShowroom(): void {
    if (!this.showroom) return;
    this.showroom.destroy();
    this.showroom = null;
    this.deactivateOverlay();
  }

  private goHome(): void {
    this.setMusic('menu');
    this.parkShift();
    this.closeModalInternal();
    this.clearPlay();
    this.festival = null;
    this.resultContext = null;
    this.screen = 'home';
    this.appEl.classList.remove('is-game', 'layout-landscape');
    this.appEl.classList.add('is-menu');
    this.byId('menu-layer').hidden = false;
    this.byId('canvas-wrap').inert = true;
    this.byId('hud').hidden = true;
    this.byId('dock').hidden = true;
    this.byId('stage-tools').hidden = true;
    this.byId('ghost-tools').hidden = true;
    this.screen = 'home';
    this.appEl.dataset.screen = 'home';
    this.byId('menu-layer').classList.remove('subpage');
    for (const name of ['home', 'career', 'workshop', 'crew', 'settings'] as MenuScreen[]) this.byId(`screen-${name}`).hidden = name !== 'home';
    this.renderHomeScreen();
    this.updateNav('home');
    this.scene.showHome(this.previewLevel(), activeLivery(this.save), activeCrewKit(this.save));
    this.scene.setAutoOrbit(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
    this.requestLayout();
  }

  // ----- Game HUD + dock --------------------------------------------------------

  private updateHudStatic(): void {
    const level = this.playLevel;
    if (!level || !this.playMode) return;
    const meta = MODE_META[this.playMode];
    let label = meta.label;
    if (this.festival && this.playMode === 'festival') {
      label = `${meta.label} · ${this.festival.index + 1}/${this.festival.jobs.length}`;
    }
    this.byId('hud-mode').textContent = label;
    this.byId('hud-title').textContent = level.title;
    this.byId('dock-title').textContent = this.isTetrisMode ? 'INCOMING QUEUE' : 'MANIFEST';
    this.updateHudClock(true);
  }

  private updateHudClock(force = false): void {
    const play = this.play;
    if (!play) return;
    const now = Date.now();
    if (!this.isTetrisMode) {
      const level = this.playLevel!;
      const timed = this.playMode === 'getout';
      const elapsed = play.getElapsedSec(now);
      const left = timed ? Math.max(0, level.timeLimit - elapsed) : elapsed;
      const sec = timed ? Math.ceil(left) : Math.floor(left);
      if (force || sec !== this.lastHudSecond) {
        this.lastHudSecond = sec;
        this.byId('hud-time-label').textContent = timed ? 'LEFT' : 'TIME';
        this.byId('hud-time-value').textContent = fmtClock(Math.max(0, sec));
        this.byId('hud-time-value').classList.toggle('is-urgent', timed && left <= 20);
      }
    } else {
      const elapsed = play.getElapsedSec(now);
      const sec = Math.floor(elapsed);
      if (force || sec !== this.lastHudSecond) {
        this.lastHudSecond = sec;
        this.byId('hud-time-label').textContent = 'TIME';
        this.byId('hud-time-value').textContent = fmtClock(sec);
        this.byId('hud-time-value').classList.remove('is-urgent');
      }
    }
  }

  private dockChipHtml(row: ManifestRow, selectedType: string | null): string {
    const def = equipmentDef(row.typeId);
    const selected = selectedType === row.typeId;
    const disabled = row.pending <= 0;
    const optional = row.optional > 0 && row.required === 0;
    return `<button type="button" class="manifest-chip${selected ? ' is-selected' : ''}${disabled ? ' is-empty' : ''}" data-action="select-kit" data-type-id="${row.typeId}" aria-pressed="${selected}" aria-label="${esc(def.name)}${row.optional ? `, bonus kit, ${row.optional} available` : ''}${row.pending <= 1 ? '' : `, ${row.pending} remaining`}${selected ? ', selected. Tap again to cancel' : ''}" ${disabled ? 'disabled' : ''} style="--chip-color:${def.color};--chip-accent:${def.accent}">
      <span class="chip-thumb">${this.thumbHtml(row.typeId)}</span>
      <span class="chip-copy"><strong>${esc(def.short)}</strong><small>${optional ? 'BONUS ' : ''}${row.pending > 1 ? `× ${row.pending}` : ''}${def.fragile ? (def.topLoadKg > 0 ? ' · stacks wheels down' : ' · fragile') : ''}</small></span>
      <span class="chip-count">${row.pending}</span>
    </button>`;
  }

  private renderDock(force = false): void {
    const play = this.play;
    if (!play) return;
    const container = this.byId('manifest-chips');
    const tray = this.byId('manifest-tray');
    const previousScroll = container.scrollLeft;
    const previousTop = container.scrollTop;
    const rows = play.manifestRows();
    const visibleRows = rows.filter((row) => row.pending > 0 || (row.hidden ?? 0) > 0);
    const hiddenCount = visibleRows.reduce((sum, row) => sum + (row.hidden ?? 0), 0);
    const remainingItems = visibleRows.reduce((sum, row) => sum + row.pending, 0);
    const trayMode = visibleRows.length > 8;
    container.classList.toggle('is-tray', trayMode);
    let shownRows = visibleRows;
    if (trayMode) {
      const groups = new Set(visibleRows.map((row) => manifestGroupOf(row.typeId)));
      if (this.manifestGroup !== 'all' && !groups.has(this.manifestGroup)) this.manifestGroup = 'all';
      const active = this.manifestGroup;
      const buttons = [
        `<button type="button" class="manifest-filter${active === 'all' ? ' is-active' : ''}" data-action="filter-manifest" data-group="all" aria-pressed="${active === 'all'}">All</button>`,
        ...MANIFEST_GROUPS.filter((group) => groups.has(group.key)).map((group) =>
          `<button type="button" class="manifest-filter${active === group.key ? ' is-active' : ''}" data-action="filter-manifest" data-group="${group.key}" aria-pressed="${active === group.key}">${group.label}</button>`),
      ].join('');
      tray.hidden = false;
      tray.innerHTML = `<div class="manifest-tray-bar"><span class="manifest-tray-summary"><b>${visibleRows.length} kit types</b> · ${remainingItems} items left</span><div class="manifest-filters" role="group" aria-label="Filter kit by department">${buttons}</div></div>`;
      shownRows = active === 'all' ? visibleRows : visibleRows.filter((row) => manifestGroupOf(row.typeId) === active);
    } else {
      this.manifestGroup = 'all';
      tray.hidden = true;
      tray.innerHTML = '';
    }
    const chips = shownRows
      .filter((row) => row.pending > 0 || false)
      .map((row) => this.dockChipHtml(row, play.selected?.typeId ?? null))
      .join('');
    const mystery = hiddenCount > 0
      ? `<div class="manifest-chip is-mystery" aria-label="One mystery case is on its way"><span class="chip-thumb mystery-thumb" aria-hidden="true">?</span><span class="chip-copy"><strong>Mystery case</strong><small>On its way</small></span></div>`
      : '';
    container.innerHTML = `${chips}${mystery}` || `<div class="manifest-empty">All kit loaded. Lovely jubbly.</div>`;
    container.scrollLeft = previousScroll;
    container.scrollTop = previousTop;
    const selectedType = play.selected?.typeId ?? null;
    for (const chip of container.querySelectorAll<HTMLButtonElement>('.manifest-chip[data-type-id]')) {
      chip.classList.toggle('is-selected', chip.dataset.typeId === selectedType);
      chip.setAttribute('aria-pressed', String(chip.dataset.typeId === selectedType));
    }

    const metrics = play.metrics();
    const isTetris = play instanceof TetrisSession;
    const session = isTetris ? null : (play as LevelSession);
    const fleetTabs = this.byId('fleet-tabs');
    if (session?.isSplit) {
      const duplicateNames = session.vehicleIds[0] === session.vehicleIds[1];
      fleetTabs.hidden = false;
      fleetTabs.innerHTML = session.vehicleIds.map((id, index) => {
        const vehicle = vehicleDef(id);
        const vehicleMetrics = session.vehicleState(index)?.metrics();
        const active = index === session.activeVehicle;
        const name = duplicateNames ? `${vehicle.short} ${index === 0 ? 'A' : 'B'}` : vehicle.short;
        return `<button type="button" class="fleet-tab${active ? ' is-active' : ''}" data-action="switch-vehicle" data-vehicle-index="${index}" aria-pressed="${active}">
          <span class="fleet-tab-name">${esc(name)}</span>
          <small>${Math.round(vehicleMetrics?.totalWeightKg ?? 0)} / ${vehicle.payloadKg.toLocaleString('en-GB')} kg · bal ${vehicleMetrics?.balance ?? 0}</small>
        </button>`;
      }).join('');
    } else {
      fleetTabs.hidden = true;
      fleetTabs.innerHTML = '';
    }
    if (session && this.tutorial.active && !this.tutorial.selectedOnce && session.moves === 0) {
      container.querySelector<HTMLElement>('.manifest-chip[data-type-id="flight_small"]')?.classList.add('is-tutorial-target');
    }
    let progressText: string;
    let progressPct: number;
    if (isTetris) {
      progressText = `${play.itemsPlaced} loaded · ${play.score.toLocaleString('en-GB')} pts`;
      progressPct = Math.min(100, (play.metrics().volumePct ?? 0));
    } else if (session) {
      const required = session.requiredTotal;
      const placed = session.placedRequiredCount();
      const bonusPlaced = session.includeOptional ? Math.max(0, play.metrics().itemCount - placed) : 0;
      const extra = bonusPlaced > 0 ? ` · bonus ${bonusPlaced}` : '';
      progressText = `${placed} / ${required} required${extra}`;
      progressPct = Math.round((placed / Math.max(1, required)) * 100);
    } else {
      progressText = '';
      progressPct = 0;
    }
    if (session) progressText += ` · Tidy ${metrics.stackSense}%`;
    this.byId('dock-progress').textContent = progressText;
    this.byId('dock-progress').title = session
      ? 'Stack sense: share of stacked kit that is no heavier than the kit below. Heavy low, stackers high.'
      : '';
    this.byId('hud-progress-fill').style.width = `${clamp(progressPct, 0, 100)}%`;
    this.byId('balance-fill').style.width = `${clamp(metrics.balance, 0, 100)}%`;
    this.byId('space-fill').style.width = `${clamp(metrics.volumePct, 0, 100)}%`;
    this.byId('balance-value').textContent = String(metrics.balance);
    this.byId('space-value').textContent = `${metrics.volumePct}%`;
    const spaceMeter = this.byId('space-meter');
    const fullTarget = session && session.includeOptional ? session.level.perfectTarget : undefined;
    this.byId('space-label').textContent = fullTarget === undefined ? 'Space' : `Full ${fullTarget}%`;
    const targetMark = this.byId('space-target-mark');
    targetMark.hidden = fullTarget === undefined;
    if (fullTarget !== undefined) targetMark.style.left = `${clamp(fullTarget, 0, 100)}%`;
    if (fullTarget === undefined) spaceMeter.removeAttribute('aria-label');
    else spaceMeter.setAttribute('aria-label', `Space used ${metrics.volumePct}%. Full-load target ${fullTarget}%.`);
    const balanceEnough = isTetris || metrics.balance >= (session ? starBalanceTarget(session.level) : 80);
    this.byId('balance-fill').classList.toggle('is-good', balanceEnough);
    this.byId('balance-fill').classList.toggle('is-bad', !balanceEnough);
    this.byId('balance-value').classList.toggle('is-bad-text', !balanceEnough);

    const hasSelection = Boolean(play.selected);
    const def = hasSelection ? equipmentDef(play.selected!.typeId) : null;
    this.byId<HTMLButtonElement>('rotate-btn').disabled = !hasSelection || def?.rotation === 'none';
    const tipBtn = this.byId<HTMLButtonElement>('tip-btn');
    const isFlipCase = def?.rotation === 'flip';
    const isFlipDeck = isFlipCase && def?.flipStyle === 'deck';
    tipBtn.disabled = !hasSelection || (def?.rotation !== 'tip' && !isFlipCase);
    tipBtn.title = isFlipDeck ? 'Flip deck: flat, upside down or on its side (T)' : isFlipCase ? 'Flip: side, wheels-down locked, wheels-up (T)' : 'Tip / stand (T)';
    tipBtn.setAttribute('aria-label', isFlipDeck ? 'Flip selected deck through flat, upside-down and on-edge poses' : isFlipCase ? 'Flip selected case through side, wheels-down and wheels-up poses' : 'Tip or stand selected kit');
    this.byId('tip-label').textContent = isFlipCase ? 'Flip' : 'Tip';
    this.byId<HTMLButtonElement>('undo-btn').disabled = !play.canUndo();
    this.byId<HTMLButtonElement>('hint-btn').disabled = play.status !== 'playing';

    this.updatePrimaryAction();

    if (this.hintNotice) {
      this.byId('dock-coach').textContent = this.hintNotice;
    } else if (isTetris) {
      this.byId('dock-coach').textContent = 'Incoming kit fills the left. Pick one and keep that queue moving.';
    } else if (session) {
      const blocked = Boolean(session.selected?.pos && !session.getGhost()?.ok);
      if (blocked) {
        this.byId('dock-coach').textContent = 'Red means it won’t fit there. Try another spot, rotate it, or change layer.';
      } else if (session.selected) {
        this.byId('dock-coach').textContent = this.tutorial.active
          ? 'Drag to a green spot, then tap DROP HERE.'
          : 'Drag to move · DROP HERE to place · tap kit again to cancel.';
      } else if (this.tutorial.active && (!this.tutorial.selectedOnce || !this.tutorial.placedOnce)) {
        this.byId('dock-coach').textContent = 'Tap a kit box, then drag it into the van.';
      } else if (this.tutorial.active && !session.requiredComplete()) {
        this.byId('dock-coach').textContent = 'Tap a kit to keep loading. Rotate or tip when needed.';
      } else if (this.tutorial.active) {
        this.byId('dock-coach').textContent = 'Tap Strap & Send when the load is complete and balanced.';
      } else {
        this.byId('dock-coach').textContent = 'Tap kit to preview · drag to move · tap truck to drop · tap placed kit to move it.';
      }
    }
    this.syncGhostFromSession(false);
    this.requestLayout();
  }

  /** The large right-hand button always offers the next useful action. */
  private updatePrimaryAction(): void {
    const play = this.play;
    if (!play) return;
    const sendBtn = this.byId<HTMLButtonElement>('send-btn');
    const sendLabel = this.byId('send-label');
    const sendSub = this.byId('send-sub');
    sendBtn.classList.remove('is-drop', 'is-blocked');
    sendBtn.removeAttribute('aria-label');

    if (play instanceof TetrisSession) {
      sendLabel.textContent = 'Clock Off';
      sendSub.textContent = play.status === 'playing' ? 'Finish this run' : 'Counting the score';
      sendBtn.classList.toggle('is-ready', play.status === 'playing');
      sendBtn.setAttribute('aria-disabled', String(play.status !== 'playing'));
      return;
    }

    const session = play as LevelSession;
    if (session.selected) {
      const def = equipmentDef(session.selected.typeId);
      const canDrop = Boolean(session.getGhost()?.ok);
      sendBtn.classList.add('is-drop');
      sendLabel.textContent = canDrop ? 'DROP HERE' : 'BLOCKED HERE';
      sendSub.textContent = canDrop ? 'Tap to place' : 'Try another spot.';
      sendBtn.classList.toggle('is-ready', canDrop);
      sendBtn.classList.toggle('is-blocked', !canDrop);
      sendBtn.setAttribute('aria-disabled', String(!canDrop));
      sendBtn.setAttribute('aria-label', canDrop ? `Place ${def.name} here` : `Cannot place ${def.name} here. Move, rotate or change layer.`);
      return;
    }

    const check = session.sendCheck(Date.now());
    const ready = check.ok;
    sendLabel.textContent = 'Strap & Send';
    sendSub.textContent = ready ? 'Doors, horn, lovely' : check.reason;
    sendBtn.classList.toggle('is-ready', ready);
    sendBtn.setAttribute('aria-disabled', String(!ready));
  }

  private syncGhostFromSession(updateTools = true): void {
    const play = this.play;
    if (!play) return;
    const selected = play.selected;
    const ghost = play.getGhost();
    if (selected && ghost) {
      this.scene.setGhost({ typeId: selected.typeId, pos: ghost.pos, up: ghost.up, yaw: ghost.yaw, ok: ghost.ok });
    } else {
      this.scene.clearGhost();
    }
    if (updateTools) this.updateGhostTools();
  }

  private updateGhostTools(): void {
    const play = this.play;
    const tools = this.byId('ghost-tools');
    if (!play || !play.selected || play.status !== 'playing') {
      tools.hidden = true;
      return;
    }
    tools.hidden = false;
    const def = equipmentDef(play.selected.typeId);
    const ghost = play.getGhost();
    const readout = this.byId('ghost-readout');
    let text = def.short;
    if (ghost) text += ghost.ok ? ' · ready' : ' · blocked';
    else text += ' · find a spot';
    readout.textContent = text;
    readout.classList.toggle('is-bad', Boolean(ghost && !ghost.ok));
    this.byId('ghost-layer').textContent = ghost ? `Layer ${ghost.pos[1] + 1}/${play.state.H}` : 'Layer —';
    const layerButtons = tools.querySelectorAll<HTMLButtonElement>('.mini-button');
    const hasPos = Boolean(play.selected.pos);
    for (const button of layerButtons) button.disabled = !hasPos;
    this.updatePrimaryAction();
  }

  private afterStateChange(options: { resetChips?: boolean } = {}): void {
    this.parkShift();
    const play = this.play;
    if (!play) return;
    const isTetris = play instanceof TetrisSession;
    if (!isTetris) {
      const revealed = (play as LevelSession).takeRevealedEvent();
      if (revealed) {
        const def = equipmentDef(revealed);
        this.playSound('drop');
        this.toast(`Surprise kit: ${def.name}!`, 3200);
        this.say('surprise');
        this.haptic([15, 35, 15]);
      }
    }
    if (isTetris) {
      this.scene.syncPieces(play.state.pieces);
      this.renderDock(options.resetChips ?? false);
      this.syncGhostFromSession();
      this.updateHudClock(true);
      this.settleCastorLoop();
      if (play.status === 'complete' && play.result && !this.tetrisFinishScheduled) {
        this.scheduleTetrisResult(play as TetrisSession);
      }
      return;
    }

    const session = play as LevelSession;
    // The first real kit action can happen between animation frames. Reserve
    // Jim's required opener BEFORE a same-priority tutorial drag/fit prompt
    // claims the director. Controls and the written coach still advance.
    if (this.jimIntroPending && (session.selected || session.moves > 0)) this.tryDeliverJimIntro(session);
    // Advance the tutorial before rendering so the control coach never lags one action behind.
    if (session.status === 'playing' && this.tutorial.active) {
      if (session.selected && !this.tutorial.selectedOnce) {
        this.tutorial.selectedOnce = true;
        if (!this.jimIntroPending) this.requestCues(['tutorial.drag', 'tutorial.snap']);
      }
      if (session.moves > 0 && !this.tutorial.placedOnce) {
        this.tutorial.placedOnce = true;
        if (!this.jimIntroPending) this.requestCues(['tutorial.firstFit']);
      }
    }
    this.scene.syncPieces(play.state.pieces);
    this.renderDock(options.resetChips ?? false);
    this.syncGhostFromSession();
    this.settleCastorLoop();
    this.updateHudClock(true);

    // Tight-load secret: exclusive moment as soon as the required kit is complete
    // and the load is packed tight (>= TIGHT_LOAD_PCT). Offering it beside the
    // tier-4 reward cues starved it, and the old 85% gate was unreachable
    // (measured max is 82% with bonus kit, 73% required-only).
    if (session.status === 'playing' && session.moves > 0 && session.requiredComplete()) {
      const tightMetrics = session.metrics();
      const tightSecret = tightLoadSecretCue(tightMetrics.volumePct, this.save.settings.familyFriendly);
      if (tightSecret.length > 0 && this.requestCues(tightSecret)) this.logAudio('tight-load', `vol=${tightMetrics.volumePct}`);
    }
    if (session.status === 'playing' && session.requiredComplete() && !this.readyAnnounced) {
      this.readyAnnounced = true;
      if (this.tutorial.active) this.requestCues(['tutorial.finish']);
      else this.requestCues(['shift.straps', 'truck.door']);
    }
    if (session.status === 'playing' && session.requiredComplete() && session.includeOptional && !session.allAllowedPlaced()) {
      this.requestCues(['truck.space']);
    }
    if (session.status === 'playing' && session.moves > 0) {
      const metrics = session.metrics();
      if (metrics.balance < 80) this.requestCues(['truck.balance']);
      if (longestFilledRow(session.state) >= 4) this.requestCues(['truck.row']);
    }
  }

  private syncSelectionToolState(): void {
    const play = this.play;
    if (!play) return;
    this.renderDock();
    this.syncGhostFromSession();
  }

  // ----- Actions ---------------------------------------------------------------

  private onClick = (event: MouseEvent): void => { if (this.appEl.inert) return;
    const target = event.target instanceof Element ? event.target : null;
    const actionEl = target?.closest<HTMLElement>('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (!action) return;
    // A click inside the dialog is not a backdrop click (including native video controls).
    if (action === 'close-modal' && actionEl.classList.contains('modal-backdrop') && target !== actionEl) return;
    if (actionEl instanceof HTMLButtonElement && actionEl.disabled) return;
    if (this.overlayOwnsShell()) { event.preventDefault(); return; }
    if (action !== 'close-modal') event.preventDefault();
    void this.audio.unlock();
    if (action !== 'close-modal') {
      this.playSound('click');
    }
    this.handleAction(action, actionEl, event);
  };

  private handleAction(action: string, el: HTMLElement, event: MouseEvent): void {
    if (this.overlayOwnsShell()) return;
    if (PUBLIC_DEMO && !demoAllows(action)) return;
    const dataset = el.dataset;
    switch (action) {
      case 'nav-home':
        this.goHome();
        return;
      case 'nav-career':
        this.showScreen('career');
        return;
      case 'nav-workshop':
      case 'workshop-overview':
        this.workshopGroup=null;this.workshopLed=false;this.showScreen('workshop');return;
      case 'workshop-group':
        if(WORKSHOP_GROUPS.some(g=>g.id===dataset.group)){this.workshopGroup=dataset.group as WorkshopGroupId;this.workshopLed=false;this.showScreen('workshop');}return;
      case 'open-led-menu':
        this.workshopGroup='production';this.workshopLed=true;this.showScreen('workshop');return;
      case 'nav-crew':
        this.showScreen('crew');
        return;
      case 'nav-settings':
        this.showScreen('settings');
        return;
      case 'open-demo-load': {
        const level = DEMO_LEVELS.find((load) => load.id === dataset.level);
        if (PUBLIC_DEMO && level) this.openLevelBrief(level, 'career');
        return;
      }
      case 'open-next':
        this.openLevelBrief(this.previewLevel(), 'career');
        return;
      case 'open-dispatch-picker':
        this.openDispatchPicker();return;
      case 'open-dispatch':
        void this.openDispatchBrief(dataset.dispatch??'');return;
      case 'resume-delivery-workshop':
      case 'resume-delivery': {
        const receipt=readDelivery();if(receipt)void this.openDelivery(receipt);return;
      }
      case 'receive-dispatch': {
        const ctx=this.resultContext;if(!ctx||!dispatchJob(ctx.level.id))return;
        const receipt={jobId:ctx.level.id,checked:0};writeDelivery(receipt);void this.openDelivery(receipt);return;
      }
      case 'open-lighting-rig':
        this.openLevelBrief(LIGHTING_RIG, 'tea');
        return;
      case 'open-scenic-shift':
        this.openLevelBrief(SCENIC_SHIFT, 'tea');
        return;
      case 'open-advanced-site':
        void this.openAdvancedContracts('site',dataset.contract);return;
      case 'open-advanced-rigging':
        void this.openAdvancedContracts('rigging',dataset.contract);return;
      case 'open-advanced-production':
        void this.openAdvancedContracts('production',dataset.contract);return;
      case 'open-chair-clear-up':
        void this.openChairClearUp();
        break;
      case 'open-changeover':
        void this.openChangeover();
        return;
      case 'open-truss-hoists':
        void this.openTrussHoists();
        break;
      case 'open-roof-lamps':
        void this.openRoofLamps();
        break;
      case 'open-lamp-focus':
        void this.openLampFocus();
        return;
      case 'open-plant-drop':
        void this.openPlantDrop();return;
      case 'open-plant-yard':
        void this.openPlantYard();return;
      case 'career-plant-course':
        void this.openPlantYard(dataset.ticket as TicketId|undefined,dataset.stage as Stage|undefined);return;
      case 'open-telehandler':
        void this.openTelehandler();
        return;
      case 'open-power-crew':
        void this.openPowerCrew();
        break;
      case 'open-flooring-crew':
        void this.openFlooringCrew();
        break;
      case 'open-seating-crew':
        void this.openSeatingCrew();
        break;
      case 'open-led-ground-stack':
        void this.openLedTechnician('ground');return;
      case 'open-led-flown':
        void this.openLedTechnician('flown');return;
      case 'open-chippy-crew':
        void this.openSiteAccess('chippy');return;
      case 'open-site-access':
        void this.openSiteAccess();return;
      case 'open-rig-prep':
        void this.openRigPrep();return;
      case 'open-patch-crew':
        void this.openPatchCrew();return;
      case 'open-soundcheck':
        void this.openSoundcheck();return;
      case 'open-show-control':
        void this.openShowControl();return;
      case 'open-stadium-exterior':
        void this.openStadiumExterior();return;
      case 'open-empties':
        void this.openEmpties();return;
      case 'open-led-technician':
        void this.openLedTechnician();
        return;
      case 'open-cable-crew':
        void this.openCableCrew();
        return;
      case 'open-signal-round':
        void this.openSignalRound();return;
      case 'open-sort-cage-round':
        void this.openSortCageRound();return;
      case 'open-yellow-folding':
        void this.openYellowFolding();return;
      case 'open-red-can-round':
        void this.openRedCan();return;
      case 'open-water-round':
        void this.openWaterRound();return;
      case 'open-fizzy-pop-run':
        void this.openRestock();return;
      case 'open-car-park':
        void this.openCarPark();return;
      case 'open-main-stage-build':
        void this.openBarrierCrew(true);return;
      case 'open-barrier-shift':
        void this.openBarrierCrew();
        return;
      case 'open-followspot':
        void this.openFollowspot();
        return;
      case 'open-own-event':
        void this.openVenueTakeover(undefined,undefined,true);return;
      case 'open-exhibition-contracts':
        void this.openVenueTakeover(undefined,'expo',true,'open-exhibition-contracts');return;
      case 'open-exhibition-crew':
        void this.openVenueTakeover(42,'expo',false,'open-exhibition-crew');return;
      case 'open-venue-takeover':
        void this.openVenueTakeover();return;
      case 'open-pontoon-crew':
        void this.openPontoonCrew();return;
      case 'open-drone-crew':
        void this.openDroneCrew();return;
      case 'open-nye-riverside':
        void this.openNyeCrew('riverside');return;
      case 'open-stadium-pyro':
        void this.openNyeCrew('stadium');return;
      case 'open-toilet-compound':
        void this.openNyeCrew('toilets');return;
      case 'open-rubbish-round':
        void this.openNyeCrew('rubbish');return;
      case 'open-nye-crew':
        void this.openNyeCrew();
        return;
      case 'open-stadium-changeover':
        void this.openStadiumChangeover();return;
      case 'open-tour-day':
        void loadJimV3();
        void this.openTourDay();
        return;
      case 'open-flagship': {
        const field=readFieldRun();void this.openFieldToFestival(field.step>0?field.mode:'guided','open-flagship');
        return;
      }
      case 'open-field-to-festival':
        void this.openFieldToFestival('manual');
        return;
      case 'open-forklift-frenzy':
        this.openForkliftFrenzy();
        return;
      case 'open-truss-master':
        void this.openTrussMaster();
        return;
      case 'open-operations-index':
        void this.openOperationsIndex();
        return;
      case 'open-kit-showroom':
        void this.openKitShowroom();
        return;
      case 'open-vehicle-showroom':
        void this.openVehicleShowroom();
        return;
      case 'open-mode': {
        const mode = dataset.mode as GameMode;
        if (mode === 'career') this.showScreen('career');
        else if (mode === 'tetris') this.openTetrisBrief();
        else if (mode === 'festival') this.openFestivalPicker();
        else if (mode === 'daily') this.openDailyBrief();
        else this.openLevelPicker(mode);
        return;
      }
      case 'open-level': {
        const level = findCareerLevel(dataset.level ?? '');
        if (!level) return;
        const split = level.id.startsWith('S');
        if (!(split ? splitLevelUnlocked(this.save, level) : isLevelUnlocked(this.save, level))) {
          this.toast(split
            ? (splitLoadUnlocked(this.save) ? 'Locked. Finish the previous Split Load job to open this one.' : 'Locked. Clear Job 060 to open Split Load.')
            : `Locked. Finish job ${String(level.number - 1).padStart(3, '0')} to unlock this one.`, 3000);
          this.playSound('invalid');
          return;
        }
        this.openLevelBrief(level, 'career');
        return;
      }
      case 'pick-level': {
        const mode = dataset.mode as GameMode;
        const pool = mode === 'nightmare' ? NIGHTMARE_LEVELS : CAREER_LEVELS;
        const level = pool.find((candidate) => candidate.id === dataset.levelId);
        if (!level) return;
        this.openLevelBrief(level, mode);
        return;
      }
      case 'pick-festival': {
        if (!this.festivalUnlocked()) {
          this.playSound('invalid');
          this.toast('Festival Chaos opens after job 059. Keep loading.', 3000);
          return;
        }
        const scenario = FESTIVAL_SCENARIOS.find((candidate) => candidate.id === dataset.scenario);
        if (!scenario) return;
        const jobs = scenarioJobs(scenario);
        const festival: FestivalState = { scenarioId: scenario.id, name: scenario.name, jobs, index: 0, results: [] };
        this.openLevelBrief(jobs[0], 'festival', festival);
        return;
      }
      case 'resume-shift':
        void this.resumeParkedShift();
        return;
      case 'confirm-start':
        this.confirmPendingBrief();
        return;
      case 'confirm-tetris':
        this.closeModalInternal();
        this.replaceParked(() => this.startTetris());
        return;
      case 'replace-shift': {
        const start = this.replacementStart;
        this.replacementStart = null;
        this.closeModalInternal();
        start?.();
        return;
      }
      case 'close-modal':
        this.dismissModal();
        return;
      case 'pause':
        this.openPause();
        return;
      case 'menu-help':
      case 'open-help':
        this.openHelp();
        return;
      case 'pause-help':
        this.openHelp(true);
        return;
      case 'help-mode':
        this.switchHelpMode(dataset.helpMode ?? 'written');
        return;
      case 'help-video-select':
        this.selectHelpVideo(dataset.video ?? '');
        return;
      case 'pause-restart':
        this.closeModalInternal();
        this.restartCurrent();
        return;
      case 'pause-home': {
        const saved = this.parkShift();
        this.goHome();
        if (!saved) this.toast('Could not save to this device. You can resume until you close this tab.', 4500);
        return;
      }
      case 'failed-retry':
        this.closeModalInternal();
        this.pendingRetryCue = [retryCueForFailures(this.failuresThisLevel)];
        this.restartCurrent();
        return;
      case 'failed-home':
        this.closeModalInternal();
        this.goHome();
        return;
      case 'ask-reset':
        this.openResetConfirm();
        return;
      case 'confirm-reset':
        this.resetEverything();
        return;
      case 'select-kit':
        this.selectKit(dataset.typeId ?? '');
        return;
      case 'filter-manifest': {
        const group = dataset.group ?? 'all';
        this.manifestGroup = group === 'all' || MANIFEST_GROUPS.some((item) => item.key === group)
          ? (group as ManifestGroup)
          : 'all';
        this.byId('manifest-chips').scrollTop = 0;
        this.renderDock();
        return;
      }
      case 'switch-vehicle':
        this.switchActiveVehicle(Number(dataset.vehicleIndex));
        return;
      case 'rotate':
        this.rotateSelected();
        return;
      case 'tip':
        this.tipSelected();
        return;
      case 'layer-up':
        this.shiftLayer(1);
        return;
      case 'layer-down':
        this.shiftLayer(-1);
        return;
      case 'undo':
        this.undo();
        return;
      case 'hint':
        this.useHint();
        return;
      case 'send':
        this.onSend();
        return;
      case 'cam-left':
        this.scene.orbitBy(-0.22, 0);
        this.positionGafferBubble();
        return;
      case 'cam-right':
        this.scene.orbitBy(0.22, 0);
        this.positionGafferBubble();
        return;
      case 'cam-plus':
        this.scene.zoomBy(1.12);
        this.positionGafferBubble();
        return;
      case 'cam-minus':
        this.scene.zoomBy(0.9);
        this.positionGafferBubble();
        return;
      case 'cam-reset':
        this.scene.resetCamera();
        this.positionGafferBubble();
        return;
      case 'pick-livery':
        this.pickLivery(dataset.livery ?? '');
        return;
      case 'pick-kit':
        this.pickCrewKit(dataset.kit ?? '');
        return;
      case 'set-quality': {
        const value = dataset.quality as QualitySetting;
        if (['auto', 'high', 'medium', 'low'].includes(value)) {
          this.save.settings.quality = value;
          if (value === 'auto') {
            // Picking Auto (again) is an explicit reset to the device-appropriate ceiling.
            this.autoQuality = window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
            this.adaptiveQuality.configureAuto(this.autoQuality, performance.now());
          } else {
            // Manual high/medium/low suspends adaptive changes until Auto is selected again.
            this.adaptiveQuality.setSetting(value, performance.now());
          }
          this.persist();
          this.applyQualityFromSettings();
          this.renderSettingsScreen();
          this.toast(value === 'auto' ? 'Graphics quality set to Auto.' : `Graphics quality set to ${value[0].toUpperCase()}${value.slice(1)}.`);
        }
        return;
      }
      case 'install-app':
        void this.promptInstall();
        return;
      case 'result-next':
        this.resultNext();
        return;
      case 'result-replay':
        this.resultReplay();
        return;
      case 'result-home':
        this.resultHome();
        return;
      case 'festival-next':
        this.festivalNext();
        return;
      case 'stage-quit':
        this.closeModalInternal();
        this.goHome();
        return;
      case 'tetris-again':
        this.closeModalInternal();
        this.startTetris();
        return;
      default:
        return;
    }
  }

  private replacementStart: (() => void) | null = null;

  private replaceParked(start: () => void): void {
    if (!this.parked) { start(); return; }
    this.replacementStart = start;
    this.showModal(`
      ${this.closeButtonHtml()}
      <p class="modal-kicker">SHIFT IN PROGRESS</p>
      <h2 class="modal-title">Replace your saved shift?</h2>
      <p class="modal-brief">Starting another shift replaces your unfinished load. Your completed jobs and stars stay put.</p>
      <div class="modal-actions modal-actions-stack">
        <button type="button" class="secondary-button" data-action="close-modal" data-autofocus>Keep my saved shift</button>
        <button type="button" class="primary-button" data-action="replace-shift">Start new shift</button>
      </div>`, 'brief', { dismissible: true, dismissBehavior: 'close' });
  }

  private async confirmPendingBrief(): Promise<void> {
    const pending = this.pendingBrief;
    if (!pending) return;
    if(dispatchJob(pending.level.id)){
      const button=this.appEl.querySelector<HTMLButtonElement>('[data-action="confirm-start"]');if(button?.disabled)return;
      if(button){button.disabled=true;button.textContent='Preparing 3D cargo…';}
      try{const kit=await import('../truss/kit-models');await kit.loadKitModels(pending.level.manifest.map(row => row.typeId));}
      catch(err){console.warn(err);}
      if(this.pendingBrief!==pending)return;
    }
    this.pendingBrief = null;
    this.closeModalInternal();
    this.replaceParked(() => {
      if (pending.mode === 'festival' && pending.festival) {
        const f = pending.festival;
        this.startLevel(f.jobs[f.index], 'festival', { festival: f });
      } else this.startLevel(pending.level, pending.mode, { dateKey: pending.dateKey });
    });
  }

  private resetEverything(): void {
    this.clearPlay();
    this.forgetShift();
    this.save = resetSave(this.storage);
    this.runStreak = 0;
    this.failuresThisLevel = 0;
    this.pauseCount = 0;
    this.teaCount = 0;
    this.applyAudioAndMotion();
    this.autoQuality = window.matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
    this.adaptiveQuality.configureAuto(this.autoQuality, performance.now());
    this.applyQualityFromSettings();
    this.closeModalInternal();
    this.goHome();
    this.toast('Save reset. Fresh hi-vis and a clean slate.', 3000);
  }

  private pickLivery(id: string): void {
    const livery = LIVERIES.find((candidate) => candidate.id === id);
    if (!livery) return;
    if (livery.unlockStars > totalStars(this.save)) {
      this.toast(`Earn ${livery.unlockStars} stars to unlock ${livery.name}.`, 3000);
      this.playSound('invalid');
      return;
    }
    if (this.save.settings.selectedLivery === id) return;
    this.save.settings.selectedLivery = id;
    this.persist();
    this.renderCrewScreen();
    this.toast(`${livery.name} equipped.`, 2200);
    this.playSound('select');
  }

  private pickCrewKit(id: string): void {
    const kit = CREW_KITS.find((candidate) => candidate.id === id);
    if (!kit) return;
    if (kit.unlockStars > totalStars(this.save)) {
      this.toast(`Earn ${kit.unlockStars} stars to unlock ${kit.name}.`, 3000);
      this.playSound('invalid');
      return;
    }
    if (this.save.settings.selectedCrewKit === id) return;
    this.save.settings.selectedCrewKit = id;
    this.persist();
    this.renderCrewScreen();
    this.toast(`${kit.name} now on the Gaffer.`, 2200);
    this.playSound('select');
  }

  private focusPlayfield(): void {
    if (this.screen === 'game' && !this.modalKind) {
      this.byId<HTMLCanvasElement>('game-canvas').focus({ preventScroll: true });
    }
  }

  private selectKit(typeId: string): void {
    const play = this.play;
    if (!play || play.status !== 'playing') return;
    if (play instanceof LevelSession && play.selected?.typeId === typeId) {
      if (play.cancelSelection()) {
        this.playSound('undo');
        this.haptic(8);
        this.afterStateChange();
        this.focusPlayfield();
      }
      return;
    }
    if (!play.selectType(typeId)) {
      this.playSound('invalid');
      return;
    }
    this.playSound('select');
    this.haptic(6);
    this.rotateStreak = 0;
    this.afterStateChange();
    this.focusPlayfield();
  }

  private rotateSelected(): void {
    const play = this.play;
    if (!play || play.status !== 'playing') return;
    if (play.rotateSelected()) {
      this.playSound('rotate');
      this.rotateStreak += 1;
      this.syncGhostFromSession();
      if (this.tutorial.active) this.requestCues(['tutorial.rotate']);
      else if (this.rotateStreak >= 4) {
        this.rotateStreak = 0;
        this.requestCues(['mistake.turn']);
      }
    }
  }

  private tipSelected(): void {
    const play = this.play;
    if (!play || play.status !== 'playing') return;
    if (play.tipSelected()) {
      this.playSound('tip');
      this.syncGhostFromSession();
    }
  }

  private shiftLayer(delta: number): void {
    const play = this.play;
    if (!play || play.status !== 'playing' || !play.selected || !play.selected.pos) return;
    const pos = play.selected.pos;
    play.moveGhost([pos[0], clamp(pos[1] + delta, 0, play.state.H - 1), pos[2]]);
    this.playSound('rotate');
    this.syncGhostFromSession();
  }

  private undo(): void {
    const play = this.play;
    if (!play || play.status !== 'playing') return;
    if (!play.undo()) {
      this.playSound('invalid');
      return;
    }
    this.playSound('undo');
    this.hintNudgeMoves = null;
    this.hintNotice = null;
    this.readyAnnounced = false;
    this.rotateStreak = 0;
    this.afterStateChange();
    if (this.tutorial.active) this.requestCues(['tutorial.undo']);
    else this.requestCues(['mistake.undo']);
  }

  /** Redraw the active vehicle after a Split Load tab switch or a hint that changes vehicle. */
  private syncActiveVehicleScene(): void {
    const play = this.play;
    if (!(play instanceof LevelSession) || !this.playLevel) return;
    const sceneLevel = play.vehicleId === this.playLevel.vehicleId
      ? this.playLevel
      : { ...this.playLevel, vehicleId: play.vehicleId };
    this.scene.showLevel(sceneLevel, activeLivery(this.save), activeCrewKit(this.save));
    this.scene.syncPieces(play.state.pieces);
  }

  private switchActiveVehicle(index: number): void {
    const play = this.play;
    if (!(play instanceof LevelSession) || !play.isSplit || play.status !== 'playing') return;
    if (!Number.isInteger(index) || index === play.activeVehicle) return;
    if (!play.setActiveVehicle(index)) return;
    this.syncActiveVehicleScene();
    this.afterStateChange();
    this.haptic(8);
  }

  private useHint(): void {
    const play = this.play;
    if (!play || play.status !== 'playing') return;
    if (play instanceof LevelSession) {
      if (this.hintNudgeMoves !== play.moves) {
        const beforeNudgeVehicle = play.activeVehicle;
        const nudge = play.nudge();
        if (!nudge) {
          this.playSound('invalid');
          this.toast('No hint available right now.', 1800);
          return;
        }
        this.hintNudgeMoves = play.moves;
        this.hintNotice = nudge.message;
        this.playSound('select');
        if (play.activeVehicle !== beforeNudgeVehicle) this.syncActiveVehicleScene();
        this.showBubble(nudge.message, 5600);
        this.syncSelectionToolState();
        this.focusPlayfield();
        return;
      }
      const beforeHintVehicle = play.activeVehicle;
      if (!play.useHint()) {
        this.playSound('invalid');
        this.toast('No hint available right now.', 1800);
        return;
      }
      this.hintNudgeMoves = null;
      this.hintNotice = 'Placement shown. This run is now Assisted — ★★ maximum.';
      this.playSound('select');
      if (play.activeVehicle !== beforeHintVehicle) this.syncActiveVehicleScene();
      this.showBubble('Placement shown. This run is now Assisted — ★★ maximum.', 5200);
      this.syncSelectionToolState();
      this.focusPlayfield();
      return;
    }
    if (!play.useHint()) {
      this.playSound('invalid');
      this.toast('No hint available right now.', 1800);
      return;
    }
    this.playSound('select');
    if (this.tutorial.active) this.requestCues(['tutorial.hint']);
    else this.say('hint');
    this.syncSelectionToolState();
    this.focusPlayfield();
  }

  /** Move the ghost to the cell under the pointer. Returns true only if the ghost cell changed. */
  private placementFromPointer(clientX: number, clientY: number): boolean {
    const play = this.play;
    if (!play || !play.selected || play.status !== 'playing') return false;
    const hit = this.scene.pick(clientX, clientY);
    if (!hit) return false;
    const anchor = pieceAtCursor(play.state, hit, play.selected.typeId, play.selected.up, play.selected.yaw);
    const prev = play.selected.pos;
    const changed = !prev || prev[0] !== anchor.pos[0] || prev[1] !== anchor.pos[1] || prev[2] !== anchor.pos[2];
    play.moveGhost(anchor.pos);
    this.syncGhostFromSession();
    return changed;
  }

  private attemptPlaceSelected(): boolean {
    const play = this.play;
    if (!play || play.status !== 'playing') return false;
    if (!play.selected) return false;
    if (!play.getGhost()?.ok && play.selected.pos) {
      const reason = play.getGhost()?.reason ?? 'That won’t fit there.';
      this.invalidMove(reason);
      return false;
    }
    const selectedType = play.selected.typeId;
    const dropHeight = play.selected.pos?.[1] ?? 0;
    const result = play.placeSelected(Date.now());
    if (!result.ok) {
      this.invalidMove(result.reason);
      return false;
    }
    this.hintNudgeMoves = null;
    this.hintNotice = null;
    this.readyAnnounced = false;
    const def = equipmentDef(selectedType);
    // Equipment-specific impact with _1/_2 alternation, strength-scaled and
    // guarded against duplicate physics contacts for 150 ms.
    const dropStrength = clamp(0.42 + def.weightKg / 90 + dropHeight * 0.08, 0.35, 1);
    this.playImpact(selectedType, dropStrength, def.fragile);
    this.haptic(12);
    const placedPiece = play.state.pieces[play.state.pieces.length - 1];
    const placedUid = placedPiece?.uid;
    this.lastPlacementAt = performance.now();
    if (play instanceof LevelSession) this.placementCues(play, selectedType, placedPiece);
    this.afterStateChange();
    if (placedUid) this.scene.snapPiece(placedUid);
    return true;
  }

  /** Would rotating / tipping the selected piece make this spot legal? */
  private rotationHelp(play: LevelSession): { any: boolean; long: boolean } {
    const sel = play.selected;
    if (!sel || !sel.pos) return { any: false, long: false };
    const long = isLongKit(sel.typeId);
    for (const yaw of [0, 1, 2, 3] as Yaw[]) {
      for (const up of [0, 1, 2, 3] as UpAxis[]) {
        if (yaw === sel.yaw && up === sel.up) continue;
        if (play.state.canPlace(sel.typeId, sel.pos, up, yaw).ok) return { any: true, long };
      }
    }
    return { any: false, long };
  }

  private positionMatchesSolution(level: LevelDef, piece: PlacedPiece): boolean {
    const pools = [level.solution, level.optionalSolution ?? []];
    return pools.some((list) =>
      list.some(
        (s) =>
          s.typeId === piece.typeId &&
          s.up === piece.up &&
          s.yaw === piece.yaw &&
          s.pos[0] === piece.pos[0] &&
          s.pos[1] === piece.pos[1] &&
          s.pos[2] === piece.pos[2],
      ),
    );
  }

  /** Cues that are only true immediately after a successful placement. */
  private placementCues(play: LevelSession, placedTypeId: string, piece: PlacedPiece | undefined): void {
    const eligible: string[] = [];
    if (piece && this.positionMatchesSolution(play.level, piece)) eligible.push('placement.perfect');
    if (piece && piece.pos[1] >= 2) eligible.push('mistake.stack');
    if (placedTypeId === 'cable_trunk') eligible.push('truck.gap');
    if (play.requiredRemainingTotal() === 1 && play.requiredTotal >= 3) eligible.push('shift.lastCase');
    if (eligible.length > 0) this.requestCues(eligible);
  }

  private invalidMove(reason: string): void {
    this.runMistakes += 1;
    this.playSound('invalid');
    this.haptic([12, 28, 12]);
    this.toast(reason, 2200);
    const play = this.play;
    if (!(play instanceof LevelSession)) return;
    const r = reason.toLowerCase();
    const eligible: string[] = [];
    // No level's allowed kit can exceed its vehicle payload (max 53% of payload
    // across all 124 levels), so the board's over-payload rejection can never
    // occur: mistake.overweight / tutorial.weight are audited as unused.
    if (r.includes('not fit') || r.includes('does not fit')) {
      const help = this.rotationHelp(play);
      if (help.any) eligible.push(help.long ? 'truck.long' : 'placement.rotate');
      else eligible.push('piece.incompatible');
    }
    if (r.includes('solid surface')) eligible.push('mistake.blocked');
    if (r.includes('too much stacked') || r.includes('cannot take that much')) eligible.push('mistake.wrong');
    if (r.includes('already occupied') && play.metrics().volumePct >= 70) eligible.push('mistake.full');
    if (r.includes('wheels-up') || r.includes('on its side') || r.includes('is fragile')) eligible.push('mistake.wrong');
    if (r.includes('off balance')) {
      // Near miss: balance is below the level's floor but within 8 points of it
      // (the old fixed >=70 threshold was unreachable on normal levels).
      const balance = play.metrics().balance;
      eligible.push(isNearBalanceMiss(balance, play.level.balanceMin) ? 'mistake.close' : 'truck.balance');
    }
    if (r.includes('not safe') || r.includes('not ready')) eligible.push('mistake.blocked');
    if (eligible.length > 0) this.requestCues(eligible);
    else this.say('invalid', { duration: 3400 });
  }

  private onSend(): void {
    const play = this.play;
    if (!play || play.status !== 'playing') return;
    if (play instanceof TetrisSession) {
      play.finishRun(Date.now());
      this.afterStateChange();
      return;
    }
    const session = play as LevelSession;
    if (session.selected) {
      this.attemptPlaceSelected();
      return;
    }
    const result = session.secureAndComplete(Date.now());
    if (!result) {
      const check = session.sendCheck(Date.now());
      this.invalidMove(check.reason);
      return;
    }
    this.beginCompletionAnimation(session.state.pieces);
    this.handleCompletedRun(result, session, this.playLevel!, this.playMode!);
  }

  private beginCompletionAnimation(pieces: readonly import('../game/types').PlacedPiece[]): void {
    // Straps ratchet on first, then the right doors close for this motor, its
    // horn sounds and the completion chime lands just before the result sheet.
    this.stopTruckAudio(0.2);
    // Keep the recorded ratchet, but finish its short contact before the doors.
    void this.audio.playYard('kit.ratchet',{volume:0.9,maxDuration:0.5,fallback:'strap'});
    this.logAudio('yard', 'kit.ratchet');
    // Send-off line at the doors; the reward cue is queued behind it if it starts.
    this.requestCues(['truck.dispatch']);
    // Jim says it himself beside the truck: no second Jim in the comms strip.
    this.dispatchLineDone = this.waitForDispatchLine();
    this.scene.playSuccess(pieces);
    this.haptic([18, 28, 18, 40, 70]);
    const tokenPlay = this.play;
    const vehicleId = this.playLevel?.vehicleId ?? 'transit';
    const timing = dispatchAudioTiming(vehicleId);
    this.later(() => {
      if (this.play !== tokenPlay) return;
      this.playDoorClose(vehicleId);
    }, timing.doorMs);
    this.later(() => {
      if (this.play !== tokenPlay) return;
      const hornId = hornForVehicle(vehicleId);
      this.logAudio('horn', hornId);
      void this.audio.playYard(hornId, { volume: 0.9, fallback: 'horn' });
    }, timing.hornMs);
    this.later(() => {
      if (this.play !== tokenPlay) return;
      this.playSound('complete');
    }, timing.completeMs);
  }

  /** Let Jim finish his dispatch line beside the truck before the result sheet covers him. */
  private waitForDispatchLine(): Promise<void> {
    if (this.save.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    if (this.voiceDelivery?.event !== 'truck.dispatch') return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.dispatchLineEnded = resolve;
      window.setTimeout(resolve, 3500);
    });
  }

  /** Jim says his last line in view, before the sheet covers him. Any tap or key opens the results at once. */
  private waitForResultLine(token: unknown): Promise<void> {
    if (this.play !== token || this.save.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    const events = this.resultCueEvents;
    let asked = false;
    return new Promise<void>((resolve) => {
      const started = performance.now();
      let lineStarted = 0;
      const finish = (): void => {
        window.clearInterval(timer);
        for (const type of ['pointerdown', 'keydown']) window.removeEventListener(type, skip, true);
        resolve();
      };
      const skip = (event: Event): void => {
        if ((event as KeyboardEvent).repeat || this.play !== token) return;
        this.scene.cancelJimWalk();
        this.resultCueEvents = [];
        window.clearInterval(timer);
        window.setTimeout(finish, 0);
      };
      const timer = window.setInterval(() => {
        if (this.play !== token) return finish();
        if (!asked) {
          const phase = this.scene.jimDispatch;
          if (phase === 'pending' || phase === 'walking') {
            if (performance.now() - started < JIM_ARRIVES_MAX_MS) return;
            this.scene.cancelJimWalk();
          }
          if (phase !== 'arrived') {
            this.resultCueEvents = [];
            return finish();
          }
          asked = true;
          lineStarted = performance.now();
          this.queueResultCues();
          this.resultCueEvents = [];
        }
        const speaking = this.pendingCues !== null || (this.voiceDelivery !== null && events.includes(this.voiceDelivery.event));
        if (!speaking || performance.now() - lineStarted > RESULT_LINE_MAX_MS) finish();
      }, 60);
      for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, skip, true);
    });
  }

  private handleCompletedRun(result: import('../game/types').RunResult, session: LevelSession, level: LevelDef, mode: GameMode): void {
    const beforeRank = currentRank(this.save);
    const beforeUnlocked = unlockedLevelNumber(this.save);
    const previousBest = this.save.records[level.id]?.bestScore ?? 0;
    const outcome = recordRun(this.save, result, level, Date.now());
    this.runStreak += 1;
    this.failuresThisLevel = 0;
    this.lastFailedLevelId = null;
    let allNewAchievements = [...outcome.newAchievements];
    let rankUp = outcome.rankUp;
    let festivalFinal = false;
    let festivalStage = false;

    if (mode === 'festival' && this.festival) {
      this.festival.results.push({ stars: result.stars, score: result.score, timeSec: result.timeSec });
      if (this.festival.index < this.festival.jobs.length - 1) {
        festivalStage = true;
      } else {
        festivalFinal = true;
        const newly = recordFestivalClear(this.save, this.festival.scenarioId, Date.now());
        allNewAchievements.push(...newly);
        if (this.festival.results.length > 0) {
          const sumStars = this.festival.results.reduce((sum, res) => sum + res.stars, 0);
          const total = Math.ceil(sumStars / Math.max(1, this.festival.results.length));
          const starsLift = total - result.stars;
          if (starsLift > 0) this.save.stars[level.id] = Math.max(this.save.stars[level.id] ?? 0, total);
        }
      }
    }
    this.persist();
    if (festivalStage && this.festival) {
      const next = { ...this.festival, index: this.festival.index + 1 };
      const upcoming = new LevelSession({ level: next.jobs[next.index], mode: 'festival', stageIndex: next.index, stageTotal: next.jobs.length });
      this.saveParkedShift(upcoming, next);
    } else this.forgetShift();
    this.resultContext = {
      mode,
      level,
      result,
      outcome,
      newAchievements: allNewAchievements,
      rankUp,
      festival: this.festival,
      festivalFinal,
      festivalStage,
    };
    void beforeRank;

    // Choose reward cues from what actually happened in this run.
    const afterUnlocked = unlockedLevelNumber(this.save);
    const newVehicle = VEHICLES.some((v) => v.unlockLevel > beforeUnlocked && v.unlockLevel <= afterUnlocked);
    const cueEligible: string[] = [];
    if (result.stars === 3) cueEligible.push('level.threeStars');
    if (!festivalStage) cueEligible.push('reward.finish');
    if (this.save.stats.jobsCompleted === 1) cueEligible.push('reward.first');
    if (this.runMistakes === 0 && result.hints === 0) cueEligible.push('reward.clean');
    if (result.timeSec <= level.parTime * 0.6) cueEligible.push('reward.speed');
    if (this.runStreak >= 3) cueEligible.push('reward.streak');
    if (newVehicle) cueEligible.push('reward.unlock');
    if (mode === 'perfect' && level.perfectTarget !== undefined && (result.volumePct ?? 0) >= level.perfectTarget) cueEligible.push('reward.perfect');
    if (previousBest > 0 && result.score > previousBest) cueEligible.push('reward.best');
    if (rankUp) cueEligible.push('reward.promotion');
    this.clearPendingCues();
    this.resultCueEvents = cueEligible;

    const token = this.play;
    const delay = Math.max(mode === 'festival' && festivalStage ? 1500 : 1880, dispatchAudioTiming(level.vehicleId).completeMs + 100);
    const done = this.dispatchLineDone;
    this.later(() => { void done.then(() => this.waitForResultLine(token)).then(() => { if(this.play === token) this.showResultModal(); }); },delay);
  }

  private scheduleTetrisResult(session: TetrisSession): void {
    if (this.tetrisFinishScheduled) return;
    this.tetrisFinishScheduled = true;
    const result = session.result;
    if (!result) return;
    const previousBest = this.save.stats.tetrisBest;
    const outcome = recordTetrisRun(this.save, result.score, session.itemsPlaced, Date.now());
    this.persist();
    this.forgetShift();
    this.resultContext = {
      mode: 'tetris',
      level: session.level,
      result,
      outcome,
      newAchievements: outcome.newAchievements,
      rankUp: outcome.rankUp,
      tetrisItems: session.itemsPlaced,
      tetrisWaves: session.wave,
    };
    const cueEligible: string[] = [];
    if (previousBest > 0 && result.score > previousBest) cueEligible.push('reward.best');
    if (result.stars === 3) cueEligible.push('reward.finish');
    this.clearPendingCues();
    this.resultCueEvents = cueEligible;
    this.playSound('complete');
    this.scene.playSuccess();
    this.say('tetrisStuck');
    this.haptic([20, 35, 20]);
    const token = this.play;
    this.later(() => {
      if (this.play !== token) return;
      this.showResultModal();
    }, 1450);
  }

  private showResultModal(): void {
    const ctx = this.resultContext;
    if (!ctx) return;
    if (ctx.festivalStage && ctx.festival) {
      const html = `
        <p class="modal-kicker">FESTIVAL CHAOS · TRUCK ${ctx.festival.index + 1} OF ${ctx.festival.jobs.length}</p>
        <h2 class="modal-title">Truck loaded!</h2>
        <div class="result-stars">${starRow(ctx.result.stars)}</div>
        <p class="modal-brief">${esc(gafferLine('festivalStage', this.save.settings.familyFriendly))}</p>
        ${this.resultExtrasHtml(ctx)}
        <div class="modal-actions">
          <button type="button" class="secondary-button" data-action="stage-quit">Quit to home</button>
          <button type="button" class="primary-button" data-action="festival-next" data-autofocus>Next truck <span aria-hidden="true">→</span></button>
        </div>`;
      this.showModal(html, 'stage-complete', { dismissible: false, dismissBehavior: 'close', className: 'result-modal' });
      this.queueResultCues();
      return;
    }
    const meta = MODE_META[ctx.mode];
    const title = ctx.mode === 'tetris'
      ? 'Load of Blocks — shift over!'
      : ctx.festivalFinal
        ? 'Festival cleared!'
        : ctx.result.stars === 3
          ? 'Beautiful load!'
          : ctx.result.stars === 2
            ? 'Good shift!'
            : 'It’s in!';
    const levelTag = ctx.level.id.startsWith('L')
      ? ` · ${String(ctx.level.number).padStart(3, '0')}`
      : ctx.level.id.startsWith('S') ? ` · SPLIT LOAD ${ctx.level.id.slice(1)}` : '';
    const subtitle = ctx.mode === 'tetris' ? `${ctx.tetrisItems ?? 0} items loaded · ${(ctx.outcome?.newStars??0)}★ best` : `${meta.label}${levelTag}`;
    const quoteKey: GafferKey = ctx.mode === 'tetris' && ctx.result.stars === 0 ? 'tetrisStuck' : ctx.result.stars === 3 ? 'threeStar' : ctx.result.stars === 2 ? 'twoStar' : 'oneStar';
    const quote = ctx.result.stars === 3 ? gafferLine('threeStar', this.save.settings.familyFriendly) : gafferLine(quoteKey, this.save.settings.familyFriendly);
    const items = ctx.mode === 'tetris' ? ctx.tetrisItems ?? 0 : undefined;
    const waves = ctx.mode === 'tetris' ? ctx.tetrisWaves ?? 0 : undefined;
    const stats = ctx.mode === 'tetris'
      ? `<div class="result-stats">
          <div><strong>${items}</strong><small>items loaded</small></div>
          <div><strong>${waves}</strong><small>waves</small></div>
          <div><strong>${ctx.result.score.toLocaleString('en-GB')}</strong><small>score</small></div>
          <div><strong>${fmtClock(ctx.result.timeSec ?? 0)}</strong><small>shift time</small></div>
        </div>`
      : `<div class="result-stats">
          <div><strong>${fmtClock(ctx.result.timeSec ?? 0)}</strong><small>time</small></div>
          <div><strong>${ctx.result.balance ?? 0}</strong><small>balance</small></div>
          <div><strong>${ctx.result.volumePct ?? 0}%</strong><small>space used</small></div>
          <div><strong>${ctx.result.score.toLocaleString('en-GB')}</strong><small>score</small></div>
        </div>`;
    const actions = PUBLIC_DEMO
      ? `<button type="button" class="secondary-button" data-action="result-replay">Replay</button><button type="button" class="primary-button" data-action="${demoNextLevel(ctx.level.id) ? 'result-next' : 'result-home'}" data-autofocus>${demoNextLevel(ctx.level.id) ? 'Next load' : 'Back to the demo'} <span aria-hidden="true">→</span></button>`
      : ctx.mode === 'tetris'
      ? `<button type="button" class="secondary-button" data-action="result-home">Back to home</button><button type="button" class="primary-button" data-action="tetris-again" data-autofocus>Play again <span aria-hidden="true">→</span></button>`
      : ctx.festivalFinal
        ? `<button type="button" class="primary-button" data-action="result-home" data-autofocus>Back to home</button>`
        : ctx.mode === 'career' || ctx.mode === 'nightmare'
          ? `<button type="button" class="secondary-button" data-action="result-replay">Replay</button><button type="button" class="primary-button" data-action="result-next" data-autofocus>${ctx.mode === 'nightmare' ? 'Next nightmare' : 'Next job'} <span aria-hidden="true">→</span></button>`
          : `<button type="button" class="secondary-button" data-action="result-replay">Play again</button><button type="button" class="primary-button" data-action="result-home" data-autofocus>Back to home <span aria-hidden="true">→</span></button>`;
    const html = `
      ${ctx.mode === 'tetris' || ctx.festivalFinal ? '' : this.closeButtonHtml()}
      <p class="modal-kicker">${esc(subtitle.toUpperCase())}</p>
      <h2 class="modal-title">${esc(title)}</h2>
      <div class="result-stars">${starRow(ctx.result.stars)}</div>
      <p class="modal-brief gaffer-quote">“${esc(quote)}”</p>
      ${ctx.festivalFinal && ctx.festival ? `<div class="festival-summary">${ctx.festival.jobs.map((job, i) => `<span><b>${i + 1}</b>${esc(job.title)} ${starRow(ctx.festival!.results[i]?.stars ?? 0)}</span>`).join('')}</div>` : ''}
      ${stats}
      ${this.resultExtrasHtml(ctx)}
      <div class="modal-actions">${dispatchJob(ctx.level.id)?'<button type="button" class="primary-button" data-action="receive-dispatch">Receive at venue →</button>':''}${actions}</div>`;
    this.showModal(html, 'result', { dismissible: ctx.mode !== 'tetris' && !ctx.festivalFinal, dismissBehavior: 'home', className: 'result-modal' });
    this.queueResultCues();
  }

  /** Speak the reward cue for this result; if a line is still running, retry when it ends. */
  private queueResultCues(): void {
    if (this.resultCueEvents.length === 0) return;
    if (this.requestCues(this.resultCueEvents)) return;
    const busy = Boolean(this.audio.getAudioDebugState().voice.busy);
    if (busy) {
      const events = freshCues(this.resultCueEvents, this.saidCues);
      if (events.length > 0) {
        this.pendingCues = { events, attempts: 0 };
        this.schedulePendingCueFlush();
      }
    }
  }

  private resultExtrasHtml(ctx: ResultContext): string {
    const bits: string[] = [];
    if (ctx.mode !== 'tetris') {
      if ((ctx.result.hints ?? 0) > 0) {
        bits.push(`<div class="result-banner rating-banner is-assisted"><span class="banner-icon" aria-hidden="true">?</span><span><strong>Assisted run</strong><small>Placement hint used — two-star maximum.</small></span></div>`);
      } else if (ctx.result.stars === 3) {
        bits.push(`<div class="result-banner rating-banner is-clean"><span class="banner-icon" aria-hidden="true">✓</span><span><strong>Clean load</strong><small>No placement hints — three stars earned.</small></span></div>`);
      }
    }
    if (ctx.mode !== 'tetris' && ctx.result.stackSense !== undefined) {
      const pct = ctx.result.stackSense;
      const bonus = ctx.result.tidyBonus ?? 0;
      bits.push(`<div class="result-banner tidy-banner"><span class="banner-icon" aria-hidden="true">↑</span><span><strong>Stack sense ${pct}%</strong><small>${pct === 100 ? 'Heavy low, stackers high — tidy.' : 'Heavy low, stackers high — the crew way.'} · +${bonus} score</small></span></div>`);
    }
    if (ctx.rankUp) bits.push(`<div class="result-banner rank-up"><span class="banner-icon" aria-hidden="true">▲</span><span><strong>New rank: ${esc(ctx.rankUp.name)}</strong><small>${esc(ctx.rankUp.blurb ?? '')}</small></span></div>`);
    for (const achievement of ctx.newAchievements.slice(0, 1)) {
      bits.push(`<div class="result-banner achievement-up"><span class="banner-icon" aria-hidden="true">${esc(achievement.icon)}</span><span><strong>${esc(achievement.name)}</strong><small>${esc(achievement.description)}</small></span></div>`);
    }
    if (ctx.newAchievements.length > 1) {
      bits.push(`<div class="result-banner result-more-achievements"><span><strong>+${ctx.newAchievements.length - 1} more achievement${ctx.newAchievements.length === 2 ? '' : 's'}</strong><small>See Crew to view the rest.</small></span></div>`);
    }
    if (ctx.mode === 'perfect' && ctx.level.perfectTarget !== undefined && (ctx.result.volumePct ?? 0) >= ctx.level.perfectTarget) {
      bits.push(`<div class="result-banner perfect-banner"><span class="banner-icon" aria-hidden="true">◆</span><span><strong>Perfect target hit</strong><small>${ctx.result.volumePct}% of the truck used.</small></span></div>`);
    }
    return bits.length ? `<div class="result-banners">${bits.join('')}</div>` : '';
  }

  private resultHome(): void {
    this.closeModalInternal();
    this.goHome();
  }

  private resultReplay(): void {
    const ctx = this.resultContext;
    this.closeModalInternal();
    if (!ctx) return;
    if (ctx.mode === 'tetris') {
      this.startTetris();
      return;
    }
    if (ctx.mode === 'festival' && this.festival) {
      this.startLevel(ctx.level, 'festival', { festival: this.festival });
      return;
    }
    const options: { dateKey?: string; festival?: FestivalState | null } = {};
    if (ctx.mode === 'daily') options.dateKey = utcDateKey();
    if (ctx.result.stars < 3) this.pendingRetryCue = ['level.retry'];
    this.startLevel(ctx.level, ctx.mode, options);
  }

  private resultNext(): void {
    const ctx = this.resultContext;
    this.closeModalInternal();
    if (!ctx) return;
    if (ctx.mode === 'career') {
      if (ctx.level.id.startsWith('S')) {
        const index = SPLIT_LOAD_LEVELS.findIndex((level) => level.id === ctx.level.id);
        const next = SPLIT_LOAD_LEVELS[index + 1];
        if (next) this.startLevel(next, 'career');
        else this.goHome();
        return;
      }
      const next = PUBLIC_DEMO ? demoNextLevel(ctx.level.id) : CAREER_LEVELS[ctx.level.number];
      if (next) {
        this.startLevel(next, 'career');
        return;
      }
      this.goHome();
      return;
    }
    if (ctx.mode === 'nightmare') {
      const next = NIGHTMARE_LEVELS[ctx.level.number];
      if (next) {
        this.startLevel(next, 'nightmare');
        return;
      }
      this.goHome();
    }
  }

  private festivalNext(): void {
    const festival = this.festival;
    if (!festival) return;
    this.closeModalInternal();
    if (festival.index >= festival.jobs.length - 1) {
      this.goHome();
      return;
    }
    festival.index += 1;
    this.startLevel(festival.jobs[festival.index], 'festival', { festival });
  }

  // ----- Input: keyboard + pointer ---------------------------------------------

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.appEl.inert || this.overlayOwnsShell()) return;
    const target = event.target as HTMLElement | null;
    const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;

    if (event.key === 'Tab' && this.modalKind) {
      const focusable = [...this.byId('modal-root').querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.offsetParent !== null);
      if (focusable.length > 0) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (event.key === 'Escape') {
      if (this.modalKind) {
        if (this.modalDismissible) this.dismissModal();
        else event.preventDefault();
        return;
      }
      if (this.screen === 'game') {
        event.preventDefault();
        this.openPause();
      }
      return;
    }
    if (typing || this.screen !== 'game' || this.modalKind || !this.play || this.play.status !== 'playing') return;
    const key = event.key.toLowerCase();
    // Enter and Space belong to a focused button/link; never let the drop shortcut steal them.
    if ((key === 'enter' || key === ' ') && target?.closest('button, a[href], summary, [role="button"]')) return;
    if (key === 'r') {
      event.preventDefault();
      this.rotateSelected();
    } else if (key === 't') {
      event.preventDefault();
      this.tipSelected();
    } else if (key === 'u' || (key === 'z' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      this.undo();
    } else if (key === 'h') {
      event.preventDefault();
      this.useHint();
    } else if (key === 'enter' || key === ' ') {
      if (this.play.selected) {
        event.preventDefault();
        this.attemptPlaceSelected();
      }
    } else if (key === '[' || key === 'pagedown') {
      event.preventDefault();
      this.shiftLayer(-1);
    } else if (key === ']' || key === 'pageup') {
      event.preventDefault();
      this.shiftLayer(1);
    } else if (key.startsWith('arrow')) {
      if (!this.play.selected) return;
      event.preventDefault();
      const pos = this.play.selected.pos;
      if (!pos) return;
      let dx = 0;
      let dz = 0;
      if (key === 'arrowleft') dx = -1;
      if (key === 'arrowright') dx = 1;
      if (key === 'arrowup') dz = 1;
      if (key === 'arrowdown') dz = -1;
      const next: Vec3 = [clamp(pos[0] + dx, 0, this.play.state.W - 1), pos[1], clamp(pos[2] + dz, 0, this.play.state.D - 1)];
      const changed = next[0] !== pos[0] || next[2] !== pos[2];
      this.play.moveGhost(next);
      this.syncGhostFromSession();
      // Arrow-key nudges roll a wheeled case too (same actual-movement rule as a drag).
      if (changed) this.rollWheeledKit(0.4);
    } else if (key === 'c') {
      event.preventDefault();
      this.scene.resetCamera();
    }
  };

  private applyRangeSetting(target: HTMLInputElement): void {
    const setting = target.dataset.setting as keyof Settings | undefined;
    if (!setting || target.type !== 'range') return;
    const value = Number(target.value) / 100;
    if (!Number.isFinite(value)) return;
    (this.save.settings as unknown as Record<string, number>)[setting] = clamp01(value);
    this.applyAudioAndMotion();
    this.persist();
    const output = this.appEl.querySelector<HTMLOutputElement>(`output[data-output="${setting}"]`);
    if (output) output.textContent = `${Math.round(value * 100)}%`;
  }

  private onInput = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === 'range') this.applyRangeSetting(target);
  };

  private onChange = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const setting = target.dataset.setting as keyof Settings | undefined;
      if (!setting) return;
      if (target.type === 'checkbox') {
        (this.save.settings as unknown as Record<string, boolean>)[setting] = target.checked;
        this.applyAudioAndMotion();
        this.persist();
      } else if (target.type === 'range') {
        // Keyboard / assistive tech can commit a range value with change alone.
        this.applyRangeSetting(target);
      }
      return;
    }
    if (target instanceof HTMLSelectElement) {
      const setting = target.dataset.setting as keyof Settings | undefined;
      if (setting !== 'banterFrequency' || !isBanterFrequency(target.value)) return;
      this.save.settings.banterFrequency = target.value as BanterFrequency;
      const option = BANTER_OPTIONS.find((row) => row.value === target.value);
      const hint = this.appEl.querySelector<HTMLElement>('[data-banter-hint]');
      if (hint && option) hint.textContent = option.hint;
      this.applyAudioAndMotion();
      this.persist();
    }
  };

  private onCanvasPointerDown = (event: PointerEvent): void => {
    if (this.screen !== 'game' || !this.play || this.play.status !== 'playing' || this.modalKind) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const canvas = this.byId<HTMLCanvasElement>('game-canvas');
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // pointer capture is a nicety, not required for correctness
    }
    this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.activePointers.size === 2) {
      this.gesture = 'pinch';
      this.pinchDistance = this.pointerDistance();
      this.primaryPointerId = null;
      return;
    }
    if (this.activePointers.size > 2) return;
    this.primaryPointerId = event.pointerId;
    this.pointerStart = { x: event.clientX, y: event.clientY };
    this.lastOrbit = { x: event.clientX, y: event.clientY };
    this.orbitMoved = false;
    if (this.play.selected) {
      this.gesture = 'item';
      this.castorLastPointer = { x: event.clientX, y: event.clientY, t: performance.now() };
      this.placementFromPointer(event.clientX, event.clientY);
    } else {
      this.gesture = 'orbit';
    }
  };

  private onCanvasPointerMove = (event: PointerEvent): void => {
    if (this.activePointers.has(event.pointerId)) {
      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (this.gesture === 'pinch' && this.activePointers.size >= 2) {
      const distance = this.pointerDistance();
      if (distance > 0 && this.pinchDistance > 0) {
        this.scene.zoomBy(distance / this.pinchDistance);
        this.positionGafferBubble();
        if (this.tutorial.active) this.requestCues(['tutorial.zoom']);
      }
      this.pinchDistance = distance;
      return;
    }
    if (event.pointerId !== this.primaryPointerId) return;
    if (this.gesture === 'item') {
      const rect = this.byId('game-canvas').getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        // Dragged off the canvas: the case is no longer rolling across the bed.
        this.stopCastorLoop(0.06);
        this.castorLastPointer = null;
        return;
      }
      const now = performance.now();
      const moved = this.placementFromPointer(event.clientX, event.clientY);
      if (moved) {
        // Only a real change of ghost cell rolls the castors; gentle rate follows pointer speed.
        const prev = this.castorLastPointer;
        const dist = prev ? Math.hypot(event.clientX - prev.x, event.clientY - prev.y) : 5;
        const dtMs = prev ? Math.max(8, now - prev.t) : 16;
        this.rollWheeledKit(dist / dtMs);
      }
      this.castorLastPointer = { x: event.clientX, y: event.clientY, t: now };
      return;
    }
    if (this.gesture === 'orbit') {
      const dx = event.clientX - this.lastOrbit.x;
      const dy = event.clientY - this.lastOrbit.y;
      if (!this.orbitMoved && Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y) > 6) this.orbitMoved = true;
      if (this.orbitMoved) {
        this.scene.orbitBy(dx * 0.0085, dy * 0.0045);
        this.positionGafferBubble();
      }
      this.lastOrbit = { x: event.clientX, y: event.clientY };
    }
  };

  private pointerDistance(): number {
    const points = [...this.activePointers.values()];
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  private finishPointer(event: PointerEvent, cancelled: boolean): void {
    const had = this.activePointers.delete(event.pointerId);
    if (!had) return;
    if (this.gesture === 'pinch') {
      if (this.activePointers.size < 2) {
        this.gesture = null;
        this.primaryPointerId = null;
      }
      return;
    }
    if (event.pointerId !== this.primaryPointerId) return;
    const gesture = this.gesture;
    this.gesture = null;
    this.primaryPointerId = null;
    if (gesture === 'item') {
      // Release/cancel always ends the roll, whether it lands, misses or is cancelled.
      this.stopCastorLoop(0.07);
      this.castorLastPointer = null;
    }
    if (cancelled || !this.play || this.play.status !== 'playing') return;
    if (gesture === 'item') {
      const rect = this.byId('game-canvas').getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      // Dropping a case on the floor instead of the load bed: a real, state-true
      // mistake the Gaffer can react to (and the piece stays in hand).
      if (inside && !this.scene.pick(event.clientX, event.clientY)) {
        this.requestCues(['mistake.floor']);
        this.syncGhostFromSession();
      } else if (inside) this.attemptPlaceSelected();
      else this.syncGhostFromSession();
    } else if (gesture === 'orbit' && !this.orbitMoved) {
      const hit = this.scene.pick(event.clientX, event.clientY);
      if (hit?.uid) {
        if (this.play.pickup(hit.uid)) {
          this.playSound('pickup');
          this.readyAnnounced = false;
          this.afterStateChange();
        } else {
          this.playSound('invalid');
          this.toast('Something is resting on that. Move the top kit first.');
        }
      }
    }
  }

  private onCanvasPointerUp = (event: PointerEvent): void => this.finishPointer(event, false);
  private onCanvasPointerCancel = (event: PointerEvent): void => this.finishPointer(event, true);

  private onWheel = (event: WheelEvent): void => {
    if (this.screen !== 'game' || this.modalKind) return;
    event.preventDefault();
    this.scene.zoomBy(event.deltaY < 0 ? 1.08 : 0.92);
    this.positionGafferBubble();
    if (this.tutorial.active) this.requestCues(['tutorial.zoom']);
  };

  // ----- Layout + loop ----------------------------------------------------------

  private bindEvents(): void {
    this.appEl.addEventListener('click', this.onClick);
    this.appEl.addEventListener('input', this.onInput);
    this.appEl.addEventListener('change', this.onChange);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onViewportChange);
    window.addEventListener('orientationchange', () => {
      this.onViewportChange();
      window.setTimeout(() => this.onViewportChange(), 220);
    });
    window.addEventListener('wheel', this.onWheel, { passive: false });
    const canvas = this.byId<HTMLCanvasElement>('game-canvas');
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    canvas.addEventListener('pointerup', this.onCanvasPointerUp);
    canvas.addEventListener('pointercancel', this.onCanvasPointerCancel);
    window.addEventListener('pointerup', this.onCanvasPointerUp);
    window.addEventListener('pointercancel', this.onCanvasPointerCancel);
    // Keep this listening: after a lock-screen resume a browser may need a fresh gesture.
    // Safari only counts the finished tap, so listen for both.
    for (const type of ['pointerdown', 'click']) document.addEventListener(type, () => void this.audio.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        void this.audio.suspendForVisibility();
        if (this.screen === 'game' && this.play?.status === 'playing' && !this.modalKind) this.openPause();
        this.parkShift();
      } else {
        void this.audio.resumeForVisibility();
      }
    });
    window.addEventListener('pagehide', () => {
      void this.audio.suspendForVisibility();
      this.parkShift();
      this.persist();
    });
    window.addEventListener('pageshow', () => void this.audio.resumeForVisibility());
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installPrompt = event as unknown as { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
      if (this.screen === 'settings') this.renderSettingsScreen();
    });
  }

  private onViewportChange = (): void => {
    this.applyResponsiveMode();
    this.requestLayout();
  };

  private applyResponsiveMode(): void {
    if (this.screen !== 'game') {
      this.appEl.classList.remove('layout-landscape');
      this.appEl.style.removeProperty('--dock-w');
      return;
    }
    const landscape = window.innerWidth > window.innerHeight && window.innerHeight <= 580;
    this.appEl.classList.toggle('layout-landscape', landscape);
    if (landscape) {
      const dockW = Math.round(clamp(window.innerWidth * 0.39, 290, 360));
      this.appEl.style.setProperty('--dock-w', `${dockW}px`);
    } else {
      this.appEl.style.removeProperty('--dock-w');
    }
  }

  private requestLayout(): void {
    window.requestAnimationFrame(() => this.layoutStage());
  }

  private layoutStage(): void {
    if (this.appEl.classList.contains('has-overlay')) return;
    const wrap = this.byId('canvas-wrap');
    if (this.screen === 'home') {
      const slot = this.byId('screen-home').querySelector('.home-scene-gap')?.getBoundingClientRect();
      if (slot && slot.width > 0 && slot.height > 0) {
        const app = this.appEl.getBoundingClientRect();
        wrap.style.top = `${slot.top - app.top}px`;
        wrap.style.left = `${slot.left - app.left}px`;
        wrap.style.right = `${app.right - slot.right}px`;
        wrap.style.bottom = `${app.bottom - slot.bottom}px`;
        this.scene.resize(wrap.clientWidth, wrap.clientHeight, window.devicePixelRatio || 1);
        return;
      }
    }
    if (this.screen !== 'game') {
      wrap.style.top = '0px';
      wrap.style.left = '0px';
      wrap.style.right = '0px';
      wrap.style.bottom = '0px';
      const width = wrap.clientWidth || window.innerWidth;
      const height = wrap.clientHeight || window.innerHeight;
      this.scene.resize(width, height, window.devicePixelRatio || 1);
      return;
    }
    const landscape = this.appEl.classList.contains('layout-landscape');
    const hud = this.byId('hud');
    const dock = this.byId('dock');
    if (landscape) {
      const dockW = dock.offsetWidth || parseInt(this.appEl.style.getPropertyValue('--dock-w'), 10) || 320;
      wrap.style.top = `${hud.offsetHeight}px`;
      wrap.style.left = `${dockW}px`;
      wrap.style.right = '0px';
      wrap.style.bottom = '0px';
    } else {
      wrap.style.top = `${hud.offsetHeight}px`;
      wrap.style.left = '0px';
      wrap.style.right = '0px';
      wrap.style.bottom = `${dock.offsetHeight}px`;
      // Lets the dialogue subtitle sit just above the (variable-height) dock.
      this.appEl.style.setProperty('--dock-h', `${dock.offsetHeight}px`);
    }
    const width = Math.max(1, wrap.clientWidth);
    const height = Math.max(1, wrap.clientHeight);
    this.scene.resize(width, height, window.devicePixelRatio || 1);
    this.positionGafferBubble();
  }

  private startLoop(): void {
    this.lastFrame = performance.now();
    const frame = (now: number): void => {
      const rawDt = (now - this.lastFrame) / 1000;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.lastFrame = now;
      // Screen ownership, not a manually maintained list of overlay instances.
      // Field to Festival owns its own rAF; Operations Manual needs no scene render.
      if (this.appEl.classList.contains('has-overlay')) {
        this.telehandler?.update(dt, rawDt);
        this.followspot?.update(dt);
        this.barrierShift?.update(dt, rawDt);
        this.plantDrop?.update(dt, rawDt);
        this.lampFocus?.update(dt, rawDt);
        this.changeover?.update(dt, rawDt);
        this.trussHoists?.update(dt, rawDt);
        this.chairClearUp?.update(dt, rawDt);
        this.roofLamps?.update(dt, rawDt);
        this.restockShift?.update(dt,rawDt);
        this.carParkShift?.update(dt,rawDt);
        this.waterRoundShift?.update(dt,rawDt);
        this.signalRoundShift?.update(dt,rawDt);
        this.sortCageRoundShift?.update(dt,rawDt);
        this.yellowFoldingShift?.update(dt,rawDt);
        this.redCanShift?.update(dt,rawDt);
        this.cableCrew?.update(dt, rawDt);
        this.receivingJob?.update(dt);
        this.siteAccessJob?.update(dt);
        this.rigPrepJob?.update(dt);
        this.patchCrewJob?.update(dt);
        this.soundcheckJob?.update(dt);
        this.showControlJob?.update(dt);
        this.ledTechnician?.update(dt);
        this.seatingCrew?.update(dt);
        this.flooringCrew?.update(dt, rawDt);
        this.powerCrew?.update(dt);
        this.forklift?.update(dt);
        this.truss?.update(dt);
        this.showroom?.update(dt);
        this.kitShowroom?.update(dt);
        this.rafHandle = window.requestAnimationFrame(frame);
        return;
      }
      this.timeSec += dt;
      const play = this.play;
      if (play && this.screen === 'game') {
        const timed = play instanceof LevelSession;
        if (timed) {
          if (play.update(Date.now())) this.handleTimeout();
          this.updateClockSafely(dt);
        }
      }
      this.scene.update(dt, this.timeSec, rawDt);
      this.tickJimEntrance(dt);
      this.scene.render();
      if (play && this.screen === 'game') this.tickCastorLoop();
      if (this.bubbleHideAt > 0 && performance.now() > this.bubbleHideAt) {
        this.bubbleHideAt = 0;
        if (!this.modalKind) this.hideBubble();
      }
      // Feed the monitor the same rAF timestamp that produced rawDt, so its
      // warm-up/cooldown clock and frame deltas share one time base.
      this.monitorPerformance(rawDt, now);
      this.rafHandle = window.requestAnimationFrame(frame);
    };
    this.rafHandle = window.requestAnimationFrame(frame);
  }

  /** Keep the required initial greeting owned by this exact fresh session.
   * If a real other line is already speaking, retain the reservation through
   * the director's busy guard. No force/interruption or settings bypass. The
   * ordinary idle player gets the line at Jim's mark; an early player gets
   * it when the director is free, before the competing selection cue. */
  private tryDeliverJimIntro(session:LevelSession):boolean{
    if(!this.jimIntroPending||this.jimEntrySession!==session||this.play!==session||this.screen!=='game'||session.status!=='playing'||session.paused||this.modalKind||document.hidden)return false;
    const phase=this.scene.jimEntry;
    if(phase!=='ready'&&phase!=='fallback'&&session.moves===0&&!session.selected)return false;
    if(this.voiceDelivery||this.audio.getAudioDebugState().voice.busy)return false;
    // Consume the reservation once, also for an intentional quiet/off or
    // text-only setting; normal requestCues/fallback policy remains in charge.
    this.jimIntroPending=false;
    this.applyInitialGafferLine(session.mode,session.level);
    return true;
  }

  /** Arrival gates only the opening line, never placement, hints or other
   * required gameplay cues. Later idle banter has its own one-shot visit. */
  private tickJimEntrance(dt:number):void{
    const session=this.jimEntrySession;
    if(!session||this.play!==session||this.screen!=='game'||session.status!=='playing')return;
    if(session.paused||this.modalKind||document.hidden){this.jimIdleSeconds=0;return;}
    const phase=this.scene.jimEntry;
    this.tryDeliverJimIntro(session);
    if(session.moves!==this.jimIdleMoves){this.jimIdleMoves=session.moves;this.jimIdleSeconds=0;}
    const safeIdle=!this.jimIntroPending&&!session.selected&&!this.gesture&&!this.activePointers.size&&!this.readyAnnounced&&session.timeLimitSec===null;
    const normal=this.save.settings.banterFrequency==='normal'||this.save.settings.banterFrequency==='chatty';
    const noSpeech=!this.voiceDelivery&&!this.crewDelivery&&!this.pendingCues&&!this.audio.getAudioDebugState().voice.busy;
    if(!this.jimVisitSpent&&normal&&phase==='ready'){
      this.jimIdleSeconds=safeIdle&&!this.voiceDelivery?this.jimIdleSeconds+dt:0;
      if(this.jimIdleSeconds>=35&&noSpeech){
        this.jimVisitSpent=true; // even a refused optional opportunity cannot spam.
        this.scene.beginJimConversation();
      }
    }
    if(phase==='conversation'&&!this.jimVisitSpoken){
      this.jimVisitSpoken=true;
      const line=safeIdle&&normal&&noSpeech?this.requestCues(['gaffer.easter.tommy_faster']):null;
      if(!line)this.scene.returnJimConversation();
    }else if(phase==='conversation'&&this.jimVisitSpoken&&!this.voiceDelivery)this.scene.returnJimConversation();
  }

  private updateClockSafely(dt: number): void {
    this.hudClockAccum += dt;
    if (this.hudClockAccum >= 0.1) {
      this.hudClockAccum = 0;
      this.updateHudClock();
      const play = this.play;
      if (play?.status === 'playing' && !play.paused && Date.now() - this.lastShiftSaveAt >= 5000) this.parkShift();
      if (play instanceof LevelSession && this.playMode === 'getout' && play.status === 'playing') {
        const left = Math.ceil(play.timeLimitSec !== null ? play.timeLimitSec - play.getElapsedSec() : 0);
        if (left <= 20 && !this.timeWarned) {
          this.timeWarned = true;
          this.say('lowTime');
        }
        if (left <= 10 && left > 0 && left !== this.lastTickSecond) {
          this.lastTickSecond = left;
          this.playSound('tick');
        }
      }
      if (play instanceof LevelSession && play.status === 'playing' && !play.paused && !this.modalKind) {
        this.tickTutorialCues(play);
        this.tickBanter();
        this.tickCrewChat(play);
      }
    }
  }

  /** Tutorial-only prompts, gated on the real first-shift tutorial state. */
  private tickTutorialCues(play: LevelSession): void {
    if (!this.tutorial.active || this.voiceDelivery || this.jimIntroPending) return;
    const elapsed = play.getElapsedSec();
    if (play.moves === 0 && elapsed > 4.4) {
      if (!play.selected) this.requestCues(['tutorial.select']);
      else this.requestCues(['tutorial.drag', 'tutorial.snap']);
    }
    if (play.moves === 0 && play.hints === 0 && elapsed > 16) this.requestCues(['tutorial.hint']);
    if (play.moves > 0 && play.metrics().balance < 80) this.requestCues(['tutorial.balance']);
  }

  /** One word from the site crew half way through a load, when nothing is pressing. */
  private tickCrewChat(play: LevelSession): void {
    if (this.tutorial.active || play.timeLimitSec !== null || this.readyAnnounced || this.jimIntroPending || play.moves === 0) return;
    const loaded = Object.entries(play.requiredCounts).reduce((sum, [id, count]) => sum + Math.min(count, play.placedCount(id)), 0);
    if (play.requiredTotal < 4 || loaded * 2 < play.requiredTotal) return;
    this.crewChat.at((this.playLevel?.number ?? 1) % 2 ? 'half-odd' : 'half-even', () =>
      this.screen === 'game' && this.play === play && play.status === 'playing' && !play.paused && !this.modalKind && !this.readyAnnounced && !this.bubbleHideAt);
  }

  /** Core director schedule (monotonic seconds) if the engine exposes it. */
  private banterSchedule(): { nextJokeAtMs: number; previousEvent: string; busyUntilMs: number } | null {
    try {
      const engine = this.audio as unknown as {
        getBanterSchedule?: () => { nextJokeAt: number; previousEvent?: string; busyUntil?: number };
      };
      const s = typeof engine.getBanterSchedule === 'function' ? engine.getBanterSchedule() : null;
      if (s && Number.isFinite(s.nextJokeAt)) {
        return { nextJokeAtMs: s.nextJokeAt * 1000, previousEvent: s.previousEvent ?? '', busyUntilMs: (s.busyUntil ?? 0) * 1000 };
      }
      const voice = this.audio.getAudioDebugState().voice as unknown as Record<string, unknown>;
      if (typeof voice.nextJokeAt === 'number' && Number.isFinite(voice.nextJokeAt)) {
        return {
          nextJokeAtMs: (voice.nextJokeAt as number) * 1000,
          previousEvent: typeof voice.previousEvent === 'string' ? voice.previousEvent : '',
          busyUntilMs: typeof voice.busyUntil === 'number' ? voice.busyUntil * 1000 : 0,
        };
      }
    } catch {
      // schedule exposure is optional; the wiring still tracks end + gap itself
    }
    return null;
  }

  /**
   * Optional banter attempt. Not a fixed tick: it becomes due at the real mode
   * gap after the last optional ended (normal 35 s / chatty 12 s) and never
   * before the core director's `nextJokeAt`. The pool is context-gated and
   * drops anything in the recent optional history; the director still applies
   * cooldowns, priority and no-same-optional-twice.
   */
  private tickBanter(): void {
    const mode = this.save.settings.banterFrequency;
    if (mode !== 'normal' && mode !== 'chatty') return;
    if (this.screen !== 'game' || !this.play || this.play.status !== 'playing' || this.tutorial.active || this.modalKind || this.voiceDelivery || this.crewDelivery) return;
    const level = this.playLevel;
    if (!level) return;
    const now = performance.now();
    // Jim opens the shift before he jokes. His walk runs on frames and this clock
    // does not, so on a slow phone a joke could otherwise come before he arrives.
    if (this.jimIntroPending) { this.nextBanterAt = now + firstBanterDelayMs(mode); return; }
    const schedule = this.banterSchedule();
    const due = nextBanterAttemptMs({
      now,
      firstAttemptAt: this.nextBanterAt,
      lastOptionalEndedAt: this.lastOptionalEndedAt,
      mode,
      directorNextJokeAtMs: schedule?.nextJokeAtMs ?? null,
    });
    if (now < due) {
      if (due > this.nextBanterAt) this.nextBanterAt = due;
      return;
    }
    // This rare joke shares the optional slot with the
    // existing recordings. Gameplay, instructions and dialogue take priority.
    if (shouldShowPhoneBanter({
      mode, subtitles: this.save.settings.subtitles, voiceEnabled: this.save.settings.voiceEnabled,
      idle: !this.play.selected && !this.gesture && this.activePointers.size === 0 && !this.bubbleHideAt,
      hasSpeech: !!this.pendingCues || !!this.voiceDelivery || Boolean(this.audio.getAudioDebugState().voice.busy),
      timed: this.playMode === 'getout', ready: this.readyAnnounced,
      nowMs: now, lastShownAtMs: this.lastPhoneBanterAt, previousOptionalCues: this.optionalHistory.length, roll: Math.random(),
    })) {
      const recordingAvailable=this.knowsCue(PHONE_BANTER_EVENT);
      const spoken=recordingAvailable?this.requestCues([PHONE_BANTER_EVENT]):null;
      if (spoken) {this.lastPhoneBanterAt=now;return;}
      if (!recordingAvailable && this.save.settings.subtitles) {
        this.lastPhoneBanterAt=now;
        this.showBubble(PHONE_BANTER, PHONE_BANTER_DURATION_MS);
        this.logAudio('written-banter', 'banter.phone');
        this.nextBanterAt = banterAttemptAt(now + PHONE_BANTER_DURATION_MS, mode);
        return;
      }
      // Director refusal is not a second caption or a forced retry.

    }
    const recent = recentOptionalEvents(this.optionalHistory, Date.now());
    const loc = locationDef(level.location);
    const pool = banterPoolForContext({
      locationId: level.location,
      weather: loc.weather,
      timeOfDay: loc.timeOfDay,
      hour: new Date().getHours(),
      manifestTypes: level.manifest.map((entry) => entry.typeId),
      recent,
    });
    this.lastBanterAttemptAt = now;
    this.lastBanterPool = pool;
    if (pool.length === 0) {
      // Everything context-true is in the recent history: wait, never repeat.
      this.nextBanterAt = now + 8_000;
      return;
    }
    const delivery = this.requestCues(pool);
    if (delivery) {
      this.logAudio('banter-attempt', delivery.event);
      return;
    }
    // Refused (core joke gap / cooldowns / busy): align the next attempt to the
    // director's real schedule instead of retrying every tick.
    const next = this.banterSchedule();
    this.nextBanterAt = next && next.nextJokeAtMs > now ? next.nextJokeAtMs + 60 : now + 2_500;
  }

  private handleTimeout(): void {
    if (this.timeoutPending || this.completionScheduled) return;
    const play = this.play;
    if (!(play instanceof LevelSession) || play.status !== 'failed') return;
    this.timeoutPending = true;
    this.runStreak = 0;
    this.failuresThisLevel += 1;
    this.lastFailedLevelId = this.playLevel?.id ?? null;
    this.stopTruckAudio(0.15);
    this.clearPendingCues();
    this.playSound('invalid');
    this.requestCues(['mistake.timeout'], { force: true });
    this.haptic([25, 40, 25, 40, 60]);
    this.afterStateChange();
    this.later(() => {
      if (this.play === play && this.modalKind === null) this.openTimeoutModal();
    }, 520);
  }

  /** Scene identity for the adaptive-quality monitor (menus and each career level differ). */
  private adaptiveSceneKey(): string {
    if (this.screen !== 'game') return `menu:${this.screen}`;
    if (this.isTetrisMode) return `game:tetris:${this.playMode ?? 'mode'}`;
    return `game:${this.playMode ?? 'mode'}:${this.playLevel?.id ?? 'none'}`;
  }

  /**
   * Adaptive Auto quality. The policy (frame-time windows, hysteresis, cooldown,
   * warm-up and recovery backoff) lives in src/game/adaptive-quality.ts; this
   * method only feeds it raw rAF deltas and applies the returned level change.
   * Manual high/medium/low settings never enter the automatic path.
   */
  private monitorPerformance(rawDt: number, nowMs: number = performance.now()): void {
    const play = this.play;
    if (this.screen !== 'game' || !play) {
      this.adaptiveQuality.suspend(nowMs);
      return;
    }
    const paused = play.paused || play.status !== 'playing' || this.modalKind !== null;
    const adjustment = this.adaptiveQuality.sample({
      nowMs,
      dtMs: rawDt * 1000,
      hidden: document.hidden,
      paused,
      setting: this.save.settings.quality,
      sceneKey: this.adaptiveSceneKey(),
    });
    if (!adjustment) return;
    this.autoQuality = this.adaptiveQuality.level;
    this.applyQualityFromSettings();
  }

  private async promptInstall(): Promise<void> {
    if (!this.installPrompt) {
      this.toast('Use your browser’s Share / Install menu to add LOAD OUT to your home screen.', 3800);
      return;
    }
    const prompt = this.installPrompt;
    this.installPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      // The browser can dismiss the prompt itself; the game is unaffected.
    }
    if (this.screen === 'settings') this.renderSettingsScreen();
  }

  // ----- Debug / test surface ---------------------------------------------------

  getDebugState() {
    const play = this.play;
    const audioDebug = this.audio.getAudioDebugState();
    const subtitle = this.subtitles.getState();
    const ownLoopIds = [this.truckIdleLoop?.id, this.tailLiftLoop?.id, this.castorLoop?.id, this.doorShutterLoop?.id].filter(
      (id): id is string => Boolean(id),
    );
    const yardLoopIds = (audioDebug.yard as unknown as { activeLoopIds?: string[] }).activeLoopIds;
    const activeLoopIds = [...new Set([...ownLoopIds, ...(Array.isArray(yardLoopIds) ? yardLoopIds : [])])];
    const schedule = this.banterSchedule();
    return {
      screen: this.screen,
      modalKind: this.modalKind,
      pendingBrief: this.pendingBrief ? { levelId: this.pendingBrief.level.id, mode: this.pendingBrief.mode } : null,
      playMode: this.playMode,
      playLevelId: this.playLevel?.id ?? null,
      isTetris: this.isTetrisMode,
      festival: this.festival ? { id: this.festival.scenarioId, index: this.festival.index, jobCount: this.festival.jobs.length } : null,
      thumbs: Object.keys(this.thumbs).length,
      settings: { ...this.save.settings },
      result: this.resultContext ? { mode: this.resultContext.mode, stars: this.resultContext.result.stars, score: this.resultContext.result.score } : null,
      play: play ? play.getDebugState() : null,
      hintNudgeActive: Boolean(play && this.hintNudgeMoves !== null && this.hintNudgeMoves === play.moves),
      stars: totalStars(this.save),
      unlockedLevel: unlockedLevelNumber(this.save),
      fleet: this.scene.getFleetDebugState(),
      jimEntry:this.scene.jimEntryDebug,
      performance: this.getPerformanceDebugState(),
      audio: {
        musicCue: audioDebug.music.requestedCue,
        playingMusicCue: audioDebug.music.playingCue,
        musicSource: audioDebug.music.source,
        lastVoiceEvent: audioDebug.voice.currentEvent ?? this.lastCueRequest?.event ?? null,
        lastCaption: audioDebug.voice.currentCaption ?? this.lastCueRequest?.caption ?? '',
        voiceBusy: audioDebug.voice.busy,
        voiceActive: audioDebug.voice.active,
        subtitleVisible: subtitle.visible,
        subtitle,
        activeLoopIds,
        castor: {
          active: Boolean(this.castorLoop),
          moving: Boolean(this.castorLoop) && performance.now() - this.castorMoveAt <= 260,
          speed: +this.castorSpeed.toFixed(2),
        },
        banter: {
          mode: this.save.settings.banterFrequency,
          nextBanterAt: Math.round(this.nextBanterAt),
          msUntilNextBanter: Math.round(this.nextBanterAt - performance.now()),
          directorNextJokeAtMs: schedule ? Math.round(schedule.nextJokeAtMs) : null,
          msUntilDirectorJoke: schedule ? Math.round(schedule.nextJokeAtMs - performance.now()) : null,
          lastOptionalEndedAt: Math.round(this.lastOptionalEndedAt),
          lastOptionalStartDeadline: Math.round(this.lastOptionalStartDeadline),
          recentOptional: recentOptionalEvents(this.optionalHistory, Date.now()),
          lastPool: [...this.lastBanterPool],
          lastAttemptAt: Math.round(this.lastBanterAttemptAt),
        },
        lastCueFallback: this.lastCueFallback,
        lastCueRejection: this.lastCueRejection,
        saidCues: [...this.saidCues],
        pendingCues: this.pendingCues ? [...this.pendingCues.events] : [],
        history: this.audioLog.slice(-30),
        voiceHistory: this.voiceHistory.slice(-8),
        engine: audioDebug,
      },
    };
  }

  /** Adaptive-quality + DPR diagnostics for the benchmark harness, QA and manual inspection. */
  getPerformanceDebugState() {
    // Use the monitor's own clock (last sampled frame / suspend time) so phase and
    // cooldown remain consistent with the samples the policy actually consumed.
    const snapshot = this.adaptiveQuality.snapshot();
    const quality = this.resolvedQuality();
    const renderer = this.scene.renderer;
    return {
      ...snapshot,
      setting: this.save.settings.quality,
      active: quality,
      resolvedQuality: quality,
      sceneQuality: this.scene.currentQuality,
      devicePixelRatio: window.devicePixelRatio || 1,
      rendererPixelRatio: +renderer.getPixelRatio().toFixed(3),
      pixelRatioCap: QUALITY_PROFILES[quality].pixelRatioCap,
      shadows: QUALITY_PROFILES[quality].shadows,
      shadowMapSize: QUALITY_PROFILES[quality].shadowMapSize,
      pointerCoarse: window.matchMedia('(pointer: coarse)').matches,
      canvas: { width: renderer.domElement.width, height: renderer.domElement.height },
    };
  }

  debugProjectCell(x: number, z: number, y = 0) {
    return this.scene.projectPoint([x + 0.5, y, z + 0.5]);
  }

  debugPieceScreenPoint(uid: string) {
    const piece = this.play?.state.pieces.find((candidate) => candidate.uid === uid);
    if (!piece) return null;
    const dims = pieceDims(equipmentDef(piece.typeId), piece.up, piece.yaw);
    return this.scene.projectPoint([piece.pos[0] + dims[0] / 2, piece.pos[1] + dims[1] / 2, piece.pos[2] + dims[2] / 2]);
  }

  debugStartCareer(levelNumber: number): void {
    const level = CAREER_LEVELS[clamp(levelNumber, 1, 100) - 1];
    this.closeModalInternal();
    this.startLevel(level, 'career');
  }

  debugSetProgress(completed: number, stars = 3): void {
    this.save.stars = {};
    for (let i = 0; i < clamp(completed, 0, 100); i += 1) {
      this.save.stars[CAREER_LEVELS[i].id] = clamp(stars, 1, 3);
      if (i < completed - 1 && stars === 3) this.save.achievements['three_star'] = Date.now();
    }
    this.persist();
    if (this.screen === 'home') this.renderHomeScreen();
    else if (this.screen === 'career') this.renderCareerScreen();
    else if (this.screen === 'workshop') this.renderWorkshopScreen();
    else if (this.screen === 'crew') this.renderCrewScreen();
  }

  debugGetThumbnails(): ThumbnailMap {
    return this.thumbs;
  }

  debugStartTetris(): void {
    this.closeModalInternal();
    this.startTetris();
  }

  debugShowDaily(): void {
    this.openDailyBrief();
  }
  /** Updates are only allowed after the player has returned to an idle menu. */
  isSafeForBuildUpdate(): boolean {
    return (this.screen === 'home' || this.screen === 'workshop') &&
      !this.overlayOwnsShell() && !this.modalKind && !this.pendingBrief && !this.play &&
      !this.appEl.querySelector('[aria-busy="true"]');
  }
}

export type { LevelSession };
