import {FESTIVAL_SITE_GRID,FESTIVAL_SITE_TAG} from '../festival/entrance-kit';
import { DrawingSchool } from './drawing-school';
import {RaisedStageJob} from './raised-stage-job';
import {LambdenExteriorView,LAMBDEN_EXTERIOR_ART,isLambdenRoom} from './lambden-exterior';
import {requestCreativeVoice,type CreativeVoiceHook} from '../game/creative-voice';
import {afterfilmSupport,recordAfterfilm,saveAfterfilm,readAfterfilm,downloadAfterfilm,DEFAULT_AFTERFILM_SHOTS,sampleAfterfilmShot,type AfterfilmShot,type Afterfilm} from '../venues/afterfilm';
import { ROOM_PRESETS, roomDimensionsLabel, roomKitFor, roomPreset, roomPlacementError, roomPiecePose, roomTargetHeights, roomHasLighting, clubStarterPieces, hasClubStarter, clubProfile, isClubRoom, isRoomKit, roomOrientationCount, type RoomPreset } from './room-blueprint';
import {markCrew} from '../venues/creative-career';
import { remainingDeliveryStock } from './studio';
/**
 * Truss Master + Blueprint Studio — the full-screen overlay.
 *
 * Public contract used by the LOAD OUT app shell:
 *   const tm = new TrussMaster(host, { audio, voice?, onExit });
 *   tm.update(dt);          // called from the app's rAF loop
 *   tm.destroy();           // releases canvas, renderer, geometry, listeners
 *   tm.getDebugState();     // QA / automation snapshot
 *
 * Everything is self-contained: own fixed root, own WebGL canvas and renderer,
 * own CSS (`truss.css`), its own localStorage keys and its own UI screens
 * (hub, play, Blueprint Studio, blueprint viewer, result).
 */
import { canPowerOn } from './power-on';
import './truss.css';
import './blueprint-steps.css';
import type { AudioEngine, SfxName } from '../game/audio';
import { ambienceForTrussTheme, blueprintPlacementSound, analyseTrussTarget, classifyTrussPlacement, freshCues, impactVolume, musicCueForTrussMode, nextImpactVariant, trussCompletionCue, yardFallback } from '../ui/audio-mapping';
import {
  PALETTE_GROUPS,
  canonicalizePlacement,
  componentsInGroup,
  getComponent,
  orientationCount,
  requireComponent,
} from './components';
import { ConstructionEngine, computeHint, solveWithHints, type HintAction, type SnapCandidate } from './engine';
import { LEVELS, FREE_BUILD_LEVEL, getLevel, levelNumber } from './levels';
import {
  TRUSS_MODES,
  buildRunConfig,
  computeStars,
  dateKeyOf,
  emptyRunStats,
  formatTime,
  getDailyLevel,
  getMode,
  scoreRun,
  starRuleText,
  type ModeRunConfig,
  type RunStats,
  type TrussModeId,
} from './modes';
import {
  ACHIEVEMENTS,
  applyRunResult,
  applyStudioSaved,
  dailyDone,
  defaultStorage,
  isLevelUnlocked,
  levelsCompleted,
  loadProgress,
  saveProgress,
  totalStars,
  unlockedLevelCount,
  type AchievementDef,
  type RunResultOutcome,
  type StorageLike,
  type TrussProgress,
} from './progress';
import {
  VIEW_LABELS,
  dimensionsOf,
  drawingSheetSvg,
  drawingSvg,
  equipmentCsv,
  equipmentList,
  equipmentSummary,
  type ViewId,
} from './drawings';
import { designKind, stepsHtml, tryDesign, whyNotBuild, type BlueprintTry } from './blueprint-steps';
import { diffPlacement, keyOfCanonical, normalizedPieces, placementExtent, validateStructure } from './placement';
import { TrussScene, type CinematicPropSpec, type RayHit } from './scene';
import { KIT_COMPONENT_THUMBNAILS, blueprintKitAsset } from './kit-bench';
import { kitModelsReady } from './kit-models';
import {
  POWER_ON_DEMO_BUILD_SECONDS,
  POWER_ON_DEMO_REAL_PIECES,
  POWER_ON_DEMO_STEPS,
  POWER_ON_DEMO_STEP_COUNT,
  type DemoBuildStep,
} from './power-on-demo';

const SHOW_READY_LOADS = [
  { id: 'led-dolly', label: 'LED dolly', detail: '8 LED cabinets' },
  { id: 'truss-frame', label: 'Truss frame', detail: '14 rig pieces' },
  { id: 'stage-kit', label: 'Stage kit', detail: '4 legs · deck · mic' },
  { id: 'front-kit', label: 'Front kit', detail: '3 barriers · hazer' },
] as const;
import {
  createDesign,
  deleteDesign,
  designFromLevel,
  designToLevel,
  duplicateDesign,
  exportDesignJson,
  exportLevelJson,
  importAnyBlueprint,
  ledWallStarterDesign,
  pipeDrapeBayDesign,
  loadDesigns,
  nextDesignId,
  saveDesigns,
  starterDesign,
  upsertDesign,
  validateDesign,
  type DesignDef,
} from './studio';
import type { Issue, LevelDef, PlacedPiece, StageTheme, Vec3 } from './types';
import { gridToM } from './types';
import {setHtml} from '../ui/steady-text';

/* -------------------------------------------------------------------------- */
/* Public types                                                               */
/* -------------------------------------------------------------------------- */

export interface TrussMasterOptions {
  audio: AudioEngine;
  /** Optional existing Gaffer voice. Without it, Gaffer lines still show as subtitles. */
  onExit: () => void;
  /** Take a saved design out to Own Your Event. */
  onEvent?: (design: DesignDef) => void;
  /** Injectable storage for tests; defaults to window.localStorage. */
  storage?: StorageLike | null;
  /** Injectable clock for deterministic daily tests. */
  now?: () => Date;
}

export interface TrussMasterDebugState {
  screen: 'hub' | 'play' | 'studio' | 'demo';
  phase: 'preview' | 'playing' | 'ready-exit' | 'result';
  blueprintOpen: boolean;
  mode: TrussModeId | null;
  levelId: string | null;
  levelName: string | null;
  studioRun: boolean;
  selectedComponent: string | null;
  paletteGroup: string;
  paletteOpen: boolean;
  removeMode: boolean;
  ghostEnabled: boolean;
  placed: PlacedPiece[];
  placedCount: number;
  targetCount: number;
  matched: number;
  missingCount: number;
  extraCount: number;
  structureOk: boolean;
  complete: boolean;
  issues: string[];
  hints: number;
  errors: number;
  peeks: number;
  elapsedSec: number;
  remainingSec: number;
  getoutReady: boolean;
  audio?: {
    musicCue: string;
    playingCue: string | null;
    ambience: string | null;
    lastCueEvent: string | null;
    saidCues: string[];
    lastImpactId: string | null;
    voiceBusy: boolean;
    yardPlays: number;
    yardFailures: number;
    yardFallbacks: number;
  };
  result: {
    completed: boolean;
    stars: number;
    score: number;
    newBest: boolean;
    newAchievements: string[];
    unlockedLevelId: string | null;
    dailyRanked: boolean;
    timeoutReason?: string;
  } | null;
  progress: {
    totalStars: number;
    levelsCompleted: number;
    unlockedLevels: number;
    achievementIds: string[];
    dailyStreak: number;
    dailyDate: string;
    dailyDoneToday: boolean;
    hasSavedSection: boolean;
  };
  studio: {
    id: string;
    name: string;
    dirty: boolean;
    selectedKey: string | null;
    designCount: number;
    valid: boolean;
    errors: string[];
    equipmentLines: number;
    dragActive: boolean;
  } | null;
  viewer: {
    view: ViewId;
    display: 'colour' | 'ghost';
    explode: number;
    labels: boolean;
    dimensions: boolean;
    autoRotate: boolean;
  } | null;
  camera: ReturnType<TrussScene['getCameraDebug']>;
  hubMode: TrussModeId;
  palette: Array<{ id: string; name: string; stock: number | null }>;
  powerOn: { active: boolean; panels: number; beams: number; lit: number; elapsed: number; hazeActive: boolean; hazePuffs: number; hazeOrigin: number[] | null; hazeDirection: number[]; logo: boolean };
  demo: { phase: 'idle' | 'unload' | 'build' | 'reveal' | 'done'; elapsed: number; step: number; total: number; group: string; label: string; placed: number; props: string[]; kitModelsReady: boolean; showReady: boolean; unloaded: string[]; dollyCabinetsRemaining: number } | null;
  kitBench: { modelsReady: boolean; thumbnails: number };
  kitSpots: string[];
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function esc(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clonePieces(pieces: PlacedPiece[]): PlacedPiece[] {
  return pieces.map((p) => ({ componentId: p.componentId, anchor: [...p.anchor] as [number, number, number], orientation: p.orientation }));
}

function cloneDesign(design: DesignDef): DesignDef {
  return JSON.parse(JSON.stringify(design)) as DesignDef;
}

function starGlyphs(stars: number, max = 3): string {
  let out = '';
  for (let i = 0; i < max; i += 1) out += i < stars ? '★' : '☆';
  return out;
}

function difficultyDots(d: number): string {
  return '●'.repeat(d) + '○'.repeat(5 - d);
}

const THEME_LABELS: Record<StageTheme, string> = {
  warehouse: 'Warehouse',
  festival: 'Festival',
  expo: 'Expo',
  arena: 'Arena',
  night: 'Night',
  outdoor: 'Outdoor',
};

const PALETTE_GLYPH: Record<string, string> = {
  truss: '▬',
  junction: '◆',
  curve: '◠',
  coupler: '═',
  brace: '◤',
  'safety-clip': '✂',
  base: '▣',
  tower: '▮',
  outrigger: '⊿',
  ballast: '■',
  clamp: '◉',
  'light-par': '☀',
  'light-beam': '✹',
  led: '▦',
  ring: '◎',
  'light-wash': '✺',
  'light-profile': '✸',
  'light-batten': '▬',
  'light-blinder': '▥',
  'pa-frame': '⊓',
  'pa-array': '▤',
  'pa-sub': '▣',
  'pa-fill': '◩',
  'pa-adapter': '▭',
  'chain-motor': '⛓',
  'led-cabinet': '▦',
  deck: '▬',
  'stage-leg': '┃',
  steps: '▰',
  handrail: '╱',
};

const STORAGE_SECTION_KEY = 'loadout.truss.section.v1';

/** Friendly one-liner used when a placement is rejected. */
function issueText(issues: Issue[]): string {
  return issues.find((i) => i.severity === 'error')?.message ?? 'That will not fit there.';
}

type PlaySource = 'place' | 'remove' | 'undo' | 'redo' | 'reset' | 'move' | 'drag' | 'solve';

interface BannerState {
  text: string;
  kind: 'info' | 'hint' | 'warn' | 'success';
  timer: number;
}

interface ToastState {
  text: string;
  kind: 'info' | 'error' | 'success';
  timer: number;
}

interface ResultState {
  completed: boolean;
  mode: TrussModeId;
  levelId: string;
  levelName: string;
  studioRun: boolean;
  stars: number;
  score: number;
  elapsedSec: number;
  hints: number;
  errors: number;
  peeks: number;
  newBest: boolean;
  bestScore: number;
  newAchievements: AchievementDef[];
  unlockedLevelId: string | null;
  dailyRanked: boolean;
  dailyReplay: boolean;
  dailyStreak: number;
  timeoutReason?: 'timeout' | 'getout';
  headline: string;
  sub: string;
  gaffer: string;
  nextLevelId: string | null;
}

interface RunSpec {
  mode: TrussModeId;
  levelId: string;
  customLevel?: LevelDef;
  studio?: boolean;
}

interface PointerInfo {
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
}

const COMP_LABEL_JOIN = ' ';

export class TrussMaster {
  readonly root: HTMLDivElement;
  private readonly options: TrussMasterOptions;
  private readonly audio: AudioEngine;
  private readonly storage: StorageLike | null;
  private readonly nowFn: () => Date;

  private readonly canvas: HTMLCanvasElement;
  private readonly scene: TrussScene;
  private readonly topbarEl: HTMLDivElement;
  private readonly hubEl: HTMLElement;
  private readonly hudEl: HTMLElement;
  private readonly paletteEl: HTMLElement;
  private readonly toolbarEl: HTMLElement;
  private readonly studioEl: HTMLElement;
  private readonly viewerEl: HTMLElement;
  private readonly resultEl: HTMLElement;
  private readonly revealEl: HTMLElement;
  private readonly demoEl: HTMLElement;
  private revealFocus: HTMLElement | null = null;
  private readonly toastEl: HTMLElement;
  private readonly gafferEl: HTMLElement;
  private readonly importEl: HTMLElement;
  private readonly fileInput: HTMLInputElement;

  private progress: TrussProgress;
  private screen: 'hub' | 'play' | 'studio' | 'demo' = 'hub';
  private phase: 'preview' | 'playing' | 'ready-exit' | 'result' = 'playing';
  private blueprintOpen = false;
  private hubMode: TrussModeId = 'build';

  private cfg: ModeRunConfig | null = null;
  private engine: ConstructionEngine | null = null;
  private stats: RunStats = emptyRunStats(0);
  private lastRunSpec: RunSpec | null = null;
  private studioRun = false;
  private lastResult: ResultState | null = null;

  private selectedComponent: string | null = null;
  private paletteGroup = 'support';
  private paletteOpen = true;
  private removeMode = false;
  private rotationOffset = 0;
  private ghostEnabled = true;
  private hover: { x: number; y: number } | null = null;
  private previewCandidate: SnapCandidate | null = null;

  private hint: HintAction | null = null;
  private banner: BannerState = { text: '', kind: 'info', timer: 0 };
  private toast: ToastState = { text: '', kind: 'info', timer: 0 };
  private gafferTimer = 0;
  private gafferText = '';
  // Audio wiring (Gaffer 100 cues + Yard samples + music/ambience).
  private cueSaid = new Set<string>();
  private lastCueEvent: string | null = null;
  private trussAmbience: string | null = null;
  private trussImpactVariant: 1 | 2 | 0 = 0;
  private lastTrussImpactAt = 0;
  private lastTrussImpactId: string | null = null;
  private kitSpotLog: string[] = [];
  private trussVoiceActive(): boolean {
    try {
      return this.audio.getAudioDebugState().voice.active;
    } catch {
      return false;
    }
  }
  private memoryPreviewRemaining = 0;
  private peekRemaining = 0;
  private getoutReady = false;
  private lowTimeWarned = false;
  private lastTimerShown = '';
  private lastProgressShown = '';

  // Blueprint viewer state.
  private bpPieces: PlacedPiece[] = [];
  private bpTitle = '';
  private bpView: ViewId = 'iso';
  private bpDisplay: 'colour' | 'ghost' = 'colour';
  private bpExplode = 0;
  private bpLabels = true;
  private bpDims = true;
  private bpDrawings = true;
  private bpAutoRotate = false;
  private bpOrigin: 'play' | 'studio' = 'play';
  private bpFromPhase: 'preview' | 'playing' | 'ready-exit' | 'result' = 'playing';

  // Studio state.
  private drawingSchool: DrawingSchool | null = null;
  private raisedStage:RaisedStageJob|null=null;
  private lambdenExterior:LambdenExteriorView|null=null;
  private studioDesigns: DesignDef[] = [];
  private studioDesign: DesignDef | null = null;
  private studioDirty = false;
  private studioSelectedKey: string | null = null;
  private studioLibraryOpen = false;
  private studioCollapsed = false;
  private studioMoreOpen = false;
  /** The last try, and exactly what it was of: any change makes it old news. */
  private tried: { of: string; result: BlueprintTry } | null = null;
  private roomPickerOpen=false;
  private roomShow=false;
  private roomVoiceAccepted=new Set<string>();
  private roomBriefSeen=new Set<string>();
  private roomFilmDirector='tour';
  private roomFilmEvent='';
  private roomFilmVenue='';
  private roomFilmAbort:AbortController|null=null;
  private roomFilm:Afterfilm|null=null;
  private roomFilmPanel:HTMLElement|null=null;
  private roomFilmStatus='';
  private roomFilmOpen=false;
  private studioDragPending: { key: string; startX: number; startY: number; pointerId: number } | null = null;
  private studioDrag: {
    orig: PlacedPiece;
    compId: string;
    candidate: SnapCandidate | null;
    pointerId: number;
  } | null = null;
  private importText = '';
  private importError = '';
  // Handover clip-paced replay. This never touches the player's studio engine,
  // saved designs or run results: it only feeds the presentation scene.
  private demoElapsed = 0;
  private demoNextStep = 0;
  private demoPhase: 'idle' | 'unload' | 'build' | 'reveal' | 'done' = 'idle';
  private showReady = false;
  private showReadyUnloaded: string[] = [];
  private showReadyDollyRemaining = 0;
  private demoPlaced: PlacedPiece[] = [];
  private demoPropSpecs: CinematicPropSpec[] = [];

  // Pointer / gesture state.
  private readonly pointers = new Map<number, PointerInfo>();
  private pinch: { distance: number; midX: number; midY: number } | null = null;
  private orbitPointerId: number | null = null;
  private lastPointer = { x: 0, y: 0 };

  private destroyed = false;
  private rafIndependent = false;
  private resizeObserver: ResizeObserver | null = null;
  private viewerResizeObserver: ResizeObserver | null = null;
  private lastTimeMark = 0;

  constructor(host: HTMLElement, options: TrussMasterOptions) {
    this.options = options;
    this.audio = options.audio;
    this.storage = options.storage === undefined ? defaultStorage() : options.storage;
    try{const saved:unknown=JSON.parse(this.storage?.getItem('loadout.room-briefs.v1')||'[]');if(Array.isArray(saved))this.roomBriefSeen=new Set(saved.filter((x):x is string=>typeof x==='string'&&x.length<200).slice(-1200));}catch{}
    this.nowFn = options.now ?? (() => new Date());

    this.progress = loadProgress(this.storage);
    this.studioDesigns = loadDesigns(this.storage);

    this.root = document.createElement('div');
    this.root.className = 'tm-root';
    this.root.dataset.screen = 'hub';
    this.root.dataset.testid = 'truss-root';
    this.root.setAttribute('data-testid', 'truss-root');
    this.root.innerHTML = `
      <canvas class="tm-canvas" data-testid="truss-canvas" aria-label="Truss Master 3D construction view"></canvas>
      <div class="tm-vignette" aria-hidden="true"></div>
      <header class="tm-topbar" id="tm-topbar" data-testid="truss-topbar"></header>
      <main class="tm-stage">
        <section class="tm-hub" id="tm-hub" data-testid="truss-hub" aria-label="Truss Master hub"></section>
        <section class="tm-hud" id="tm-hud" data-testid="truss-hud" hidden aria-live="polite"></section>
        <aside class="tm-palette" id="tm-palette" data-testid="truss-palette" aria-label="Component palette" hidden></aside>
        <aside class="tm-toolbar" id="tm-toolbar" data-testid="truss-toolbar" aria-label="Build tools" hidden></aside>
        <aside class="tm-studio" id="tm-studio" data-testid="truss-studio" aria-label="Blueprint Studio" hidden></aside>
        <div class="tm-viewer" id="tm-viewer" data-testid="truss-viewer" hidden></div>
        <div class="tm-result-layer" id="tm-result-layer" data-testid="truss-result-layer" hidden></div>
        <div class="tm-power-on" data-testid="truss-power-on" hidden>
          <div><span>BLUEPRINT COMPLETE</span><strong>POWER ON</strong></div>
          <button class="tm-btn" type="button" data-action="power-on-skip" data-testid="truss-power-on-skip">Skip</button>
        </div>
        <div class="tm-power-demo" data-testid="truss-power-demo" hidden>
          <div class="tm-demo-card" aria-live="polite">
            <span data-testid="truss-demo-kicker">BUILD THE FRAME · 01 / 32</span>
            <strong data-testid="truss-demo-label">BASE PLATE 1/2</strong>
            <i class="tm-demo-progress"><b data-testid="truss-demo-progress"></b></i>
          </div>
          <div class="tm-showready-unload" data-testid="truss-showready-unload" hidden>
            <span class="tm-eyebrow">SHOW READY JOB · UNLOAD THE TRUCK</span>
            <p>Unload all four loads first. The LED dolly holds the actual eight cabinets used in the 4 × 2 wall — no extra compartments are spawned.</p>
            <div class="tm-showready-loads">${SHOW_READY_LOADS.map((load) => `<button class="tm-btn tm-btn-sm" type="button" data-action="showready-unload" data-load="${load.id}" data-testid="truss-showready-load-${load.id}">${load.label} · ${load.detail}</button>`).join('')}</div>
          </div>
          <div class="tm-demo-controls">
            <button class="tm-btn tm-btn-primary" type="button" data-action="demo-replay" data-testid="truss-demo-replay" hidden>↺ Replay build</button>
            <button class="tm-btn" type="button" data-action="demo-exit" data-testid="truss-demo-exit">Back to hub</button>
          </div>
        </div>
        <div class="tm-gaffer" id="tm-gaffer" data-testid="truss-gaffer" aria-live="polite"></div>
        <div class="tm-toast" id="tm-toast" data-testid="truss-toast" role="status" aria-live="polite"></div>
      </main>
      <input type="file" id="tm-file-input" accept=".json,application/json,text/json" hidden />
      <div class="tm-import-layer" id="tm-import-layer" hidden></div>
    `;
    host.appendChild(this.root);

    this.canvas = this.root.querySelector<HTMLCanvasElement>('.tm-canvas')!;
    this.topbarEl = this.root.querySelector<HTMLDivElement>('#tm-topbar')!;
    this.hubEl = this.root.querySelector<HTMLElement>('#tm-hub')!;
    this.hudEl = this.root.querySelector<HTMLElement>('#tm-hud')!;
    this.paletteEl = this.root.querySelector<HTMLElement>('#tm-palette')!;
    this.toolbarEl = this.root.querySelector<HTMLElement>('#tm-toolbar')!;
    this.studioEl = this.root.querySelector<HTMLElement>('#tm-studio')!;
    this.viewerEl = this.root.querySelector<HTMLElement>('#tm-viewer')!;
    this.resultEl = this.root.querySelector<HTMLElement>('#tm-result-layer')!;
    this.revealEl = this.root.querySelector<HTMLElement>('.tm-power-on')!;
    this.demoEl = this.root.querySelector<HTMLElement>('.tm-power-demo')!;
    this.toastEl = this.root.querySelector<HTMLElement>('#tm-toast')!;
    this.gafferEl = this.root.querySelector<HTMLElement>('#tm-gaffer')!;
    this.importEl = this.root.querySelector<HTMLElement>('#tm-import-layer')!;
    this.fileInput = this.root.querySelector<HTMLInputElement>('#tm-file-input')!;

    this.scene = new TrussScene({ canvas: this.canvas });

    // Listeners.
    this.root.addEventListener('click', this.onRootClick);
    this.root.addEventListener('input', this.onRootInput);
    this.root.addEventListener('change', this.onRootChange);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onWindowResize);
    window.visualViewport?.addEventListener('resize', this.syncImportViewport);
    window.visualViewport?.addEventListener('scroll', this.syncImportViewport);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.fileInput.addEventListener('change', this.onFilePicked);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.root);
    }

    this.handleResize();
    this.showHub();
  }

  /* ====================================================================== */
  /* Lifecycle                                                              */
  /* ====================================================================== */

  update(dt: number): void {
    if (this.destroyed) return;
    if(this.raisedStage){this.raisedStage.update(dt);return;}
    if(this.lambdenExterior){this.lambdenExterior.update();return;}
    const step = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
    this.tickTimers(step);
    if (this.screen === 'demo') this.updatePowerOnDemo(step);
    this.scene.update(step);
    if (!this.revealEl.hidden && !this.scene.powerOn.active) this.endPowerOn();
    this.scene.render();
  }

  destroy(): void {
    this.raisedStage?.dispose();this.raisedStage=null;
    this.lambdenExterior?.dispose();this.lambdenExterior=null;
    this.drawingSchool?.dispose();this.drawingSchool=null;
    if (this.destroyed) return;
    this.destroyed = true;
    for(const side of ['top','left'])document.documentElement.style.removeProperty('--truss-caption-'+side);
    this.roomFilmAbort?.abort();this.roomFilmPanel?.remove();
    this.root.removeEventListener('click', this.onRootClick);
    this.root.removeEventListener('input', this.onRootInput);
    this.root.removeEventListener('change', this.onRootChange);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onWindowResize);
    window.visualViewport?.removeEventListener('resize', this.syncImportViewport);
    window.visualViewport?.removeEventListener('scroll', this.syncImportViewport);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    this.fileInput.removeEventListener('change', this.onFilePicked);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.viewerResizeObserver?.disconnect();
    this.viewerResizeObserver = null;
    try {
      if (document.fullscreenElement === this.root) void document.exitFullscreen().catch(() => undefined);
    } catch {
      // ignore
    }
    this.stopTrussSceneAudio();
    this.scene.dispose();
    this.root.remove();
  }

  /* ====================================================================== */
  /* Small utilities                                                        */
  /* ====================================================================== */

  private todayKey(): string {
    return dateKeyOf(this.nowFn());
  }

  private isWide(): boolean {
    return this.root.clientWidth >= 760;
  }

  private sfx(name: SfxName): void {
    if (!this.progress.settings.sound) return;
    try {
      this.audio.play(name);
    } catch {
      // audio must never break the game
    }
  }

  /** Play one supplied handover spot effect, respecting both sound switches and mixer gains. */
  private playKitSpot(id: 'base-plate-clang' | 'truss-snap' | 'led-panel-snap' | 'hazer-puff' | 'rig-power-on', volume = 1): void {
    if (!this.progress.settings.sound || typeof Audio === 'undefined') return;
    let gain = 1;
    try {
      const debug = this.audio.getAudioDebugState();
      if (debug.settings.muteAll) return;
      gain = debug.gainsBase?.sfx ?? debug.gains?.sfx ?? 1;
    } catch {
      // The optional sound must never hold up the build.
    }
    const level = Math.max(0, Math.min(1, volume * gain));
    if (level <= 0.001) return;
    this.kitSpotLog.push(id);
    if (this.kitSpotLog.length > 24) this.kitSpotLog.shift();
    try {
      const audio = new Audio(blueprintKitAsset(`audio/${id}.wav`));
      audio.preload = 'auto';
      audio.volume = level;
      void audio.play().catch(() => {});
    } catch {
      // Sound is a garnish; a blocked media element never breaks the demo.
    }
  }

  private playKitSpotForPiece(piece: PlacedPiece): void {
    const comp = getComponent(piece.componentId);
    if (!comp) return;
    if (comp.id === 'base-plate') this.playKitSpot('base-plate-clang', 0.55);
    else if (comp.id === 'led-cabinet-500' || comp.id === 'led-cabinet-1000') this.playKitSpot('led-panel-snap', 0.62);
    else if (comp.shape === 'stage-hazer') this.playKitSpot('hazer-puff', 0.62);
    else if (comp.category === 'truss' || comp.category === 'junction' || comp.category === 'coupler') this.playKitSpot('truss-snap', 0.47);
  }

  private unlockAudio(): void {
    try {
      if (!this.audio.isUnlocked) void this.audio.unlock();
    } catch {
      // ignore
    }
  }

  /** Ask the core director for the best eligible Gaffer 100 cue for this event. */
  private sayCues(eligible: readonly string[], options: { force?: boolean } = {}): ReturnType<AudioEngine['requestVoice']> {
    // Never hand an unknown cue id to the engine; ignore it and keep the rest.
    const known = eligible.filter((event) => {
      try {
        return this.audio.hasVoiceCue(event);
      } catch {
        return true;
      }
    });
    const fresh = freshCues(known, this.cueSaid);
    if (fresh.length === 0) return null;
    try {
      const delivery = this.audio.requestVoice(fresh, options.force ? { force: true } : undefined);
      if (delivery) {
        this.cueSaid.add(delivery.event);
        this.lastCueEvent = delivery.event;
      }
      return delivery;
    } catch {
      // Voice is optional; the puzzle must keep working.
      return null;
    }
  }

  /** Music + venue bed for a run: timed modes get the DnB cue, others Funky Breaks. */
  private startTrussSceneAudio(theme: StageTheme, timed: boolean, mode: TrussModeId): void {
    this.cueSaid.clear();
    this.lastCueEvent = null;
    try {
      this.audio.setMusicCue(musicCueForTrussMode(mode, timed));
      const plan = ambienceForTrussTheme(theme);
      this.audio.setAmbience(plan.primary, { rain: plan.rain, fade: 0.6 });
      this.trussAmbience = plan.primary;
      void this.audio.preloadYard([plan.primary, 'kit.truss_1', 'kit.truss_2', 'kit.spigot', 'kit.truss_pin', 'kit.drape_drop'].filter((id): id is string => Boolean(id)));
    } catch {
      // Audio must never block a build.
    }
  }

  private stopTrussSceneAudio(): void {
    try {
      this.audio.setAmbience(null, { fade: 0.45 });
      this.audio.stopVoice();
    } catch {
      // ignore
    }
    this.trussAmbience = null;
    this.cueSaid.clear();
  }

  /** Play one material-specific placement impact; studio and career share it. */
  private playBuildImpact(piece: PlacedPiece): void {
    const now = performance.now();
    if (now - this.lastTrussImpactAt < 150) return;
    this.lastTrussImpactAt = now;
    this.trussImpactVariant = nextImpactVariant(this.trussImpactVariant);
    const comp = getComponent(piece.componentId);
    if (comp && (comp.id === 'led-cabinet-500' || comp.id === 'led-cabinet-1000' || comp.shape === 'stage-hazer')) {
      this.playKitSpotForPiece(piece);
      return;
    }
    const id = blueprintPlacementSound(piece.componentId, comp?.category, this.trussImpactVariant);
    this.lastTrussImpactId = id;
    void this.audio.playYard(id, { volume: id === 'kit.drape_drop' ? 0.82 : impactVolume(0.5, 18), fallback: id === 'kit.drape_drop' ? 'doors' : 'place', dedupeMs: 150 });
  }

  /** Valid placement: kit impact + spigot/pin only when it really connected, plus blueprint cues. */
  private playTrussPlaced(piece: PlacedPiece): void {
    this.playBuildImpact(piece);
    const comp = getComponent(piece.componentId);
    const isTrussKit = comp ? comp.category === 'truss' || comp.category === 'junction' || comp.category === 'coupler' : false;
    // Only a validated join produces the spigot + pin: engine.place accepted the
    // piece and it is no longer a lone first part.
    if (isTrussKit && this.engine && this.engine.pieces.length > 1) {
      window.setTimeout(() => {
        if (!this.destroyed && this.screen === 'play') void this.audio.playYard('kit.spigot', { volume: 0.65, fallback: yardFallback('kit.spigot') });
      }, 60);
      window.setTimeout(() => {
        if (!this.destroyed && this.screen === 'play') void this.audio.playYard('kit.truss_pin', { volume: 0.8, fallback: yardFallback('kit.truss_pin') });
      }, 260);
    }
    if (!this.cfg || !this.engine) return;
    const target = this.cfg.target;
    if (target.length === 0) return;
    const kind = classifyTrussPlacement(piece, target);
    const eligible: string[] = [];
    if (kind === 'match') {
      eligible.push('truss.match');
      if (/(-3|-4)$/.test(piece.componentId)) eligible.push('truss.long');
    } else if (kind === 'turn') {
      eligible.push('truss.turn');
    } else if (kind === 'mirror') {
      eligible.push('truss.mirror');
    } else if (kind === 'short') {
      eligible.push('truss.short');
    } else if (kind === 'long') {
      eligible.push('truss.long');
    }
    const profile = analyseTrussTarget(target);
    const goal = this.engine.evaluateGoal(target);
    if (profile.hasCross && !this.engine.pieces.some((p) => p.componentId.includes('cross'))) eligible.push('truss.cross');
    if (goal.diff.total > 0 && goal.diff.matched < goal.diff.total && goal.diff.matched >= Math.ceil(goal.diff.total / 2)) eligible.push('truss.half');
    if (goal.diff.missing.length === 1) eligible.push('truss.missing');
    if (eligible.length > 0) this.sayCues(eligible);
  }

  private say(text: string, opts: { duration?: number } = {}): void {
    this.gafferText = text;
    this.gafferTimer = opts.duration ?? 4.4;
    this.gafferEl.innerHTML = `<span class="tm-gaffer-badge" aria-hidden="true">G</span><span class="tm-gaffer-text">${esc(text)}</span>`;
    this.gafferEl.classList.add('is-visible');

  }

  private showToast(text: string, kind: ToastState['kind'] = 'info', secs = 2.8): void {
    this.toast = { text, kind, timer: secs };
    this.toastEl.textContent = text;
    this.toastEl.dataset.kind = kind;
    this.toastEl.classList.add('is-visible');
  }

  private showBanner(text: string, kind: BannerState['kind'] = 'info', secs = 5): void {
    this.banner = { text, kind, timer: secs };
    const el = this.root.querySelector<HTMLElement>('#tm-hint-banner');
    if (el) {
      el.textContent = text;
      el.dataset.kind = kind;
      el.hidden = false;
    }
  }

  private clearBanner(): void {
    this.banner.timer = 0;
    const el = this.root.querySelector<HTMLElement>('#tm-hint-banner');
    if (el) el.hidden = true;
  }

  private tickTimers(step: number): void {
    if (this.gafferTimer > 0) {
      this.gafferTimer -= step;
      if (this.gafferTimer <= 0) {
        this.gafferTimer = 0;
        this.gafferEl.classList.remove('is-visible');
      }
    }
    if (this.toast.timer > 0) {
      this.toast.timer -= step;
      if (this.toast.timer <= 0) {
        this.toast.timer = 0;
        this.toastEl.classList.remove('is-visible');
      }
    }
    if (this.banner.timer > 0) {
      this.banner.timer -= step;
      if (this.banner.timer <= 0) {
        this.banner.timer = 0;
        const el = this.root.querySelector<HTMLElement>('#tm-hint-banner');
        if (el) el.hidden = true;
      }
    }

    if (this.screen !== 'play' || !this.cfg || !this.engine || this.phase === 'result') return;

    if (this.phase === 'preview') {
      this.memoryPreviewRemaining = Math.max(0, this.memoryPreviewRemaining - step);
      this.updateHud(true);
      if (this.memoryPreviewRemaining <= 0) this.endMemoryPreview();
      return;
    }

    this.stats.elapsedSec += step;
    this.stats.remainingSec = Math.max(0, this.cfg.timeLimitSec - this.stats.elapsedSec);

    if (this.cfg.timed) {
      const ratio = this.stats.remainingSec / Math.max(1, this.cfg.timeLimitSec);
      if (!this.lowTimeWarned && ratio <= 0.2 && this.stats.remainingSec > 0) {
        this.lowTimeWarned = true;
        this.sfx('tick');
        this.say('Time’s getting tight. Finish strong!', { duration: 3.2 });
      }
      if (this.stats.remainingSec <= 0) {
        this.onTimeout();
        return;
      }
    }

    if (this.peekRemaining > 0) {
      this.peekRemaining = Math.max(0, this.peekRemaining - step);
      if (this.peekRemaining === 0) this.endPeek();
    }

    this.updateHud(true);
  }

  /* ====================================================================== */
  /* Screens + shared chrome                                                */
  /* ====================================================================== */

  private reducedPowerOn(): boolean {
    return this.root.closest('.reduce-motion') !== null || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private beginPowerOn(manual: boolean, trigger?: HTMLElement): boolean {
    const reduced = this.reducedPowerOn();
    if (!manual && reduced) return false;
    if (!this.scene.startPowerOn(reduced)) return false;
    this.playKitSpot('rig-power-on', 0.85);
    this.revealEl.querySelector('span')!.textContent = manual ? 'BLUEPRINT STUDIO' : 'BLUEPRINT COMPLETE';
    this.revealEl.hidden = false;
    this.root.classList.add('is-power-on');
    this.syncRoomFrame();
    this.revealFocus = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    this.revealEl.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    return true;
  }

  private endPowerOn(restoreFocus = false): void {
    const skipped = restoreFocus || this.revealEl.contains(document.activeElement);
    this.scene.stopPowerOn();
    this.revealEl.hidden = true;
    this.root.classList.remove('is-power-on');
    this.syncRoomFrame();
    if (skipped && this.screen === 'studio') this.revealFocus?.focus({ preventScroll: true });
    if (skipped && this.screen === 'play' && !this.blueprintOpen && this.phase === 'result') {
      this.resultEl.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    }
    this.revealFocus = null;
  }

  /* ---- Handover clip-paced Power On demo -------------------------------- */

  private startPowerOnDemo(showReady = false): void {
    this.gafferTimer = 0;
    this.gafferEl.classList.remove('is-visible');
    this.scene.stopCelebration();
    this.blueprintOpen = false;
    this.screen = 'demo';
    this.phase = 'playing';
    this.cfg = null;
    this.engine = null;
    this.studioRun = false;
    this.lastResult = null;
    this.banner.timer = 0;
    this.toast.timer = 0;
    this.audio.setMusicCue('menu');
    this.stopTrussSceneAudio();
    this.scene.setViewHost('play');
    this.scene.setTheme('warehouse');
    this.scene.setExplode(0);
    this.scene.setAutoRotate(false);
    this.scene.setTarget([], false);
    this.scene.setGhost([], { visible: false });
    this.scene.setHint(null);
    this.scene.setPreview(null);
    this.scene.setSelection(null);
    this.scene.setVisibility({ placed: true, ghost: false, target: false });
    this.scene.setCinematicProps([]);
    this.scene.setPlaced([]);
    this.scene.setView('iso');
    this.showReady = showReady;
    this.showReadyUnloaded = [];
    this.showReadyDollyRemaining = showReady ? 8 : 0;
    this.demoElapsed = showReady ? 0 : (POWER_ON_DEMO_STEPS[0]?.at ?? 0.12);
    this.demoNextStep = 0;
    this.demoPhase = showReady ? 'unload' : 'build';
    this.demoPlaced = [];
    this.demoPropSpecs = [];
    if (showReady) this.renderShowReadyUnload();
    else this.applyPowerOnDemoStep(0);
    this.renderTopbar();
    this.renderDemoHud();
    this.applyScreenVisibility();
    this.sfx('click');
  }

  private renderShowReadyUnload(): void {
    if (this.screen !== 'demo' || !this.showReady) return;
    const countsLabel = `${this.showReadyUnloaded.length} / ${SHOW_READY_LOADS.length}`;
    const kicker = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-demo-kicker"]');
    const label = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-demo-label"]');
    const progress = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-demo-progress"]');
    const replay = this.demoEl.querySelector<HTMLButtonElement>('[data-testid="truss-demo-replay"]');
    if (kicker) kicker.textContent = `SHOW READY · UNLOAD THE TRUCK · ${countsLabel}`;
    if (label) label.textContent = this.showReadyUnloaded.includes('led-dolly') ? `LED DOLLY UNLOADED · ${this.showReadyDollyRemaining} CABINETS STOCK` : 'LED DOLLY · 8 CABINETS';
    if (progress) progress.style.width = `${Math.round((this.showReadyUnloaded.length / SHOW_READY_LOADS.length) * 100)}%`;
    if (replay) replay.hidden = true;
  }

  private unloadShowReadyLoad(id: string): void {
    if (this.screen !== 'demo' || !this.showReady || this.demoPhase !== 'unload') return;
    if (!SHOW_READY_LOADS.some((load) => load.id === id) || this.showReadyUnloaded.includes(id)) return;
    this.showReadyUnloaded.push(id);
    if (this.showReadyUnloaded.length === SHOW_READY_LOADS.length) {
      this.demoPhase = 'build';
      this.demoElapsed = POWER_ON_DEMO_STEPS[0]?.at ?? 0.12;
      this.demoNextStep = 0;
      this.demoPlaced = [];
      this.demoPropSpecs = [];
      this.scene.setPlaced([]);
      this.applyPowerOnDemoStep(0);
      this.showToast('All four loads unloaded. Build the rig in order.', 'success', 2.6);
    } else this.renderShowReadyUnload();
    this.renderDemoHud();
  }

  private applyPowerOnDemoStep(index: number): void {
    const step = POWER_ON_DEMO_STEPS[index];
    if (!step) return;
    this.demoNextStep = Math.max(this.demoNextStep, index + 1);
    if (step.piece) {
      this.demoPlaced.push(step.piece);
      if (step.kind === 'led-cabinet-500' && this.showReady && this.showReadyDollyRemaining > 0) this.showReadyDollyRemaining -= 1;
      this.scene.setPlaced(this.demoPlaced);
      // Frame the growing rig as the clip does, instead of fixing one wide view.
      this.scene.fit(this.demoPlaced);
      // The scene fit is authored for landscape; on a portrait phone pull back
      // by the narrower aspect so the whole build stays in frame.
      const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
      this.scene.zoomBy(0.5 * (1.6 / Math.max(0.4, aspect)));
      this.playKitSpotForStep(step);
    } else if (step.prop) {
      this.demoPropSpecs.push(step.prop);
      this.scene.setCinematicProps(this.demoPropSpecs);
      this.playKitSpotForStep(step);
    }
    this.renderDemoHud();
  }

  private updatePowerOnDemo(step: number): void {
    if (this.screen !== 'demo') return;
    if (this.demoPhase === 'unload') { this.renderShowReadyUnload(); return; }
    if (this.demoPhase === 'build') {
      this.demoElapsed += step;
      while (this.demoNextStep < POWER_ON_DEMO_STEP_COUNT && this.demoElapsed >= POWER_ON_DEMO_STEPS[this.demoNextStep]!.at) {
        this.applyPowerOnDemoStep(this.demoNextStep);
      }
      this.renderDemoHud();
      if (this.demoElapsed >= POWER_ON_DEMO_BUILD_SECONDS) {
        if (this.beginPowerOn(false)) this.demoPhase = 'reveal';
        else {
          this.demoPhase = 'done';
          this.renderDemoHud();
        }
      }
    } else if (this.demoPhase === 'reveal' && this.revealEl.hidden) {
      this.demoPhase = 'done';
      this.renderDemoHud();
    }
  }

  private renderDemoHud(): void {
    if (this.screen !== 'demo') return;
    const unload = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-showready-unload"]');
    if (unload) unload.hidden = !(this.showReady && this.demoPhase === 'unload');
    if (unload && this.showReady) {
      for (const button of unload.querySelectorAll<HTMLButtonElement>('[data-load]')) {
        const done = this.showReadyUnloaded.includes(button.dataset.load ?? '');
        button.disabled = done;
        button.setAttribute('aria-pressed', String(done));
        if (done && !button.textContent!.startsWith('✓')) button.textContent = `✓ ${button.textContent}`;
      }
    }
    if (this.showReady && this.demoPhase === 'unload') { this.renderShowReadyUnload(); return; }
    const last = POWER_ON_DEMO_STEPS[Math.max(0, Math.min(POWER_ON_DEMO_STEP_COUNT - 1, this.demoNextStep - 1))]!;
    const kicker = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-demo-kicker"]');
    const label = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-demo-label"]');
    const progress = this.demoEl.querySelector<HTMLElement>('[data-testid="truss-demo-progress"]');
    const replay = this.demoEl.querySelector<HTMLButtonElement>('[data-testid="truss-demo-replay"]');
    const done = this.demoPhase === 'done';
    if (kicker) kicker.textContent = done ? (this.showReady ? 'SHOW READY COMPLETE' : 'BLUEPRINT COMPLETE') : `${last.group} · ${String(last.index).padStart(2, '0')} / ${POWER_ON_DEMO_STEP_COUNT}`;
    if (label) label.textContent = done ? (this.showReady ? 'SHOW READY' : 'POWER ON') : last.label;
    if (progress) progress.style.width = `${Math.round(((done ? POWER_ON_DEMO_STEP_COUNT : last.index) / POWER_ON_DEMO_STEP_COUNT) * 100)}%`;
    if (replay) replay.hidden = !done;
  }

  private playKitSpotForStep(step: DemoBuildStep): void {
    if (step.kind === 'base-plate') this.playKitSpot('base-plate-clang', 0.55);
    else if (step.kind === 'led-cabinet-500') this.playKitSpot('led-panel-snap', 0.62);
    else if (step.kind === 'hazer') this.playKitSpot('hazer-puff', 0.62);
    else if (step.kind === 'light-moving-wash' || step.kind === 'light-audience-blinder' || step.kind === 'mic' || step.kind === 'barrier' || step.kind === 'leg' || step.kind === 'deck') return;
    else this.playKitSpot('truss-snap', 0.47);
  }

  private applyScreenVisibility(): void {
    if (this.screen !== 'demo' && (this.demoPhase !== 'idle' || this.scene.cinematicPropIds().length > 0)) {
      this.demoPhase = 'idle';
      this.showReady = false;
      this.showReadyUnloaded = [];
      this.showReadyDollyRemaining = 0;
      this.demoElapsed = 0;
      this.demoNextStep = 0;
      this.demoPlaced = [];
      this.demoPropSpecs = [];
      this.scene.setCinematicProps([]);
    }
    if (!this.revealEl.hidden) this.endPowerOn();
    this.root.dataset.screen = this.screen;
    this.root.dataset.phase = this.phase;
    this.root.classList.toggle('is-blueprint-open', this.blueprintOpen);
    this.hubEl.hidden = this.screen !== 'hub';
    this.hudEl.hidden = this.screen !== 'play' || this.blueprintOpen;
    this.paletteEl.hidden = this.screen === 'hub' || this.screen === 'demo' || this.blueprintOpen;
    this.toolbarEl.hidden = this.screen === 'hub' || this.screen === 'demo' || this.blueprintOpen;
    this.studioEl.hidden = this.screen !== 'studio' || this.blueprintOpen;
    this.viewerEl.hidden = !this.blueprintOpen;
    this.resultEl.hidden = !(this.screen === 'play' && this.phase === 'result' && !this.blueprintOpen);
    this.demoEl.hidden = this.screen !== 'demo';
    if (this.screen === 'hub') {
      this.viewerEl.hidden = true;
      this.resultEl.hidden = true;
    }
  }

  private renderTopbar(): void {
    const p = this.progress;
    const brand = `<span class="tm-brand-mark" aria-hidden="true">TM</span><span class="tm-brand-text"><strong>TRUSS MASTER</strong><small>LOAD OUT · Event Crew Simulator</small></span>`;
    let html = '';
    if (this.blueprintOpen) {
      html = `
        <div class="tm-topbar-left">
          <button class="tm-iconbtn" data-action="viewer-close" data-testid="truss-viewer-close" title="Close blueprint viewer" aria-label="Close blueprint viewer">←</button>
          <div class="tm-brand tm-brand-compact">${brand}</div>
          <div class="tm-runid"><span class="tm-runid-mode">📐 Blueprint viewer</span><strong>${esc(this.bpTitle)}</strong></div>
        </div>
        <div class="tm-topbar-right"><span class="tm-chip tm-chip-ghost">3D + drawings from one target</span></div>`;
    } else if (this.screen === 'hub') {
      html = `
        <div class="tm-topbar-left">
          <button class="tm-iconbtn tm-exitbtn" data-action="exit" data-testid="truss-exit" title="Close Truss Master" aria-label="Close Truss Master">✕</button>
          <div class="tm-brand">${brand}</div>
        </div>
        <div class="tm-topbar-right">
          <span class="tm-chip tm-chip-ghost" title="Career progress"><span aria-hidden="true">★</span> ${totalStars(p)} / ${LEVELS.length * 3}</span>
          <span class="tm-chip tm-chip-ghost">Rigs ${levelsCompleted(p)} / ${LEVELS.length}</span>
        </div>`;
    } else if (this.screen === 'demo') {
      html = `
        <div class="tm-topbar-left">
          <button class="tm-iconbtn" data-action="demo-exit" data-testid="truss-demo-top-exit" title="Close the Power On demo" aria-label="Close the Power On demo">←</button>
          <div class="tm-brand tm-brand-compact">${brand}</div>
          <div class="tm-runid"><span class="tm-runid-mode">🎬 POWER ON REPLAY</span><strong>32-beat clip build</strong></div>
        </div>
        <div class="tm-topbar-right"></div>`;
    } else if (this.screen === 'play' && this.cfg) {
      const mode = getMode(this.cfg.mode);
      const level = this.cfg.level;
      const memory = this.cfg.mode === 'memory';
      const isFree = this.cfg.mode === 'free';
      const label = this.cfg.mode === 'daily' ? `Daily · ${this.todayKey()}` : this.studioRun ? 'Studio challenge' : `Blueprint ${String(levelNumber(level)).padStart(2, '0')}`;
      html = `
        <div class="tm-topbar-left">
          <button class="tm-iconbtn" data-action="go-hub" data-testid="truss-hub-btn" title="Back to Truss Master hub" aria-label="Back to hub">←</button>
          <div class="tm-brand tm-brand-compact">${brand}</div>
          <div class="tm-runid"><span class="tm-runid-mode" data-testid="truss-mode-chip"><span aria-hidden="true">${mode.icon}</span> ${esc(mode.name)}</span><strong data-testid="truss-level-title">${esc(label)} · ${esc(level.name)}</strong></div>
        </div>
        <div class="tm-topbar-right">
          ${!isFree && !memory ? `<button class="tm-topbtn" data-action="toggle-ghost" data-testid="truss-ghost-toggle" aria-pressed="${this.ghostEnabled}"><span aria-hidden="true">${this.ghostEnabled ? '◈' : '◇'}</span><span class="tm-topbtn-label">Ghost</span></button>` : ''}
          ${!isFree && !memory ? `<button class="tm-topbtn tm-topbtn-primary" data-action="open-blueprint" data-testid="truss-blueprint-btn" title="Open the blueprint viewer"><span aria-hidden="true">📐</span><span class="tm-topbtn-label">Blueprint</span></button>` : ''}
          ${memory ? `<span class="tm-chip tm-chip-ghost">📐 Blueprint hidden</span>` : ''}
          <button class="tm-iconbtn tm-exitbtn" data-action="exit" data-testid="truss-exit" title="Close Truss Master" aria-label="Close Truss Master">✕</button>
        </div>`;
    } else if (this.screen === 'studio') {
      html = `
        <div class="tm-topbar-left">
          <button class="tm-iconbtn" data-action="go-hub" data-testid="truss-hub-btn" title="Back to hub" aria-label="Back to hub">←</button>
          <div class="tm-brand tm-brand-compact">${brand}</div>
          <div class="tm-runid"><span class="tm-runid-mode tm-runid-studio">✏️ Blueprint Studio</span><strong data-testid="truss-studio-topname">${esc(this.studioDesign?.name ?? 'New design')}</strong></div>
        </div>
        <div class="tm-topbar-right">
          <span class="tm-chip tm-chip-ghost"><span aria-hidden="true">★</span> ${totalStars(p)} / ${LEVELS.length * 3}</span>
          <button class="tm-iconbtn tm-exitbtn" data-action="exit" data-testid="truss-exit" title="Close Truss Master" aria-label="Close Truss Master">✕</button>
        </div>`;
    }
    this.topbarEl.innerHTML = html;
  }

  /* ====================================================================== */
  /* Hub                                                                    */
  /* ====================================================================== */

  private showHub(): void {
    this.roomFilmPanel?.remove();this.roomFilmPanel=null;this.roomFilm=null;
    this.root.classList.remove('tm-room-mode');
    this.screen = 'hub';
    this.audio.setMusicCue('menu');
    this.stopTrussSceneAudio();
    this.blueprintOpen = false;
    this.phase = 'playing';
    this.cfg = null;
    this.engine = null;
    this.studioRun = false;
    this.studioDrag = null;
    this.studioDragPending = null;
    this.studioSelectedKey = null;
    this.lastResult = null;
    this.selectedComponent = null;
    this.previewCandidate = null;
    this.getoutReady = false;
    this.resultEl.hidden = true;
    this.viewerEl.hidden = true;
    this.importEl.hidden = true;
    this.progress = loadProgress(this.storage);
    this.studioDesigns = loadDesigns(this.storage);

    this.gafferTimer = 0;
    this.gafferEl.classList.remove('is-visible');
    this.scene.stopCelebration();
    this.scene.setViewHost('showcase');
    this.scene.setExplode(0);
    this.scene.setSelection(null);
    this.scene.setHint(null);
    this.scene.setPreview(null);
    this.scene.setPlaced([]);
    this.scene.setGhost([], { visible: false });
    const showcase = this.showcaseLevel();
    this.scene.setRoom(null);
    this.scene.setTheme(showcase.theme);
    this.scene.setTarget(showcase.pieces, true);
    this.scene.setVisibility({ placed: false, ghost: false, target: true });
    this.scene.fit(showcase.pieces);
    this.scene.setView('iso');
    this.scene.setAutoRotate(true);
    this.hubEl.scrollTop = 0;
    this.renderHub();
    this.renderTopbar();
    this.applyScreenVisibility();
    // Back at the top, where the chosen mode is: one browser came back halfway down.
    this.hubEl.scrollTop = 0;
    this.showChosenMode();
    if (this.banner.timer > 0) this.banner.timer = 0;
  }

  private showcaseLevel(): LevelDef {
    const lastId = this.progress.lastLevelId ?? this.lastRunSpec?.levelId;
    const last = lastId ? getLevel(lastId) : undefined;
    return last ?? LEVELS[Math.min(LEVELS.length - 1, Math.max(0, unlockedLevelCount(this.progress) - 1))] ?? LEVELS[0];
  }

  private renderHub(): void {
    const p = this.progress;
    const mode = getMode(this.hubMode);
    const today = this.todayKey();
    const daily = getDailyLevel(today);
    const dailyRec = p.daily.history[today];
    const dailyIsDone = dailyDone(p, today);
    const total = totalStars(p);
    const done = levelsCompleted(p);
    const unlocked = unlockedLevelCount(p);
    const dailyBase = LEVELS.find((l) => l.id === daily.id.replace(/^daily-/, '')) ?? LEVELS[0];
    // The daily level id is `daily-<date>`; find its source blueprint for the level number.
    const dailyBaseId = daily.pieces.length === dailyBase.pieces.length ? dailyBase.id : dailyBase.id;

    const modeCards = TRUSS_MODES.map(
      (m) => `
        <button class="tm-mode-card ${m.id === this.hubMode ? 'is-active' : ''}" data-action="select-mode" data-mode="${m.id}" data-testid="truss-mode-${m.id}" style="--accent:${m.accent}" aria-pressed="${m.id === this.hubMode}">
          <span class="tm-mode-icon" aria-hidden="true">${m.icon}</span>
          <span class="tm-mode-name">${esc(m.name)}</span>
          <span class="tm-mode-tag">${esc(m.tagline)}</span>
          <span class="tm-mode-flag">${m.starred ? '★ rated' : 'sandbox'}</span>
        </button>`,
    ).join('');

    let picker = '';
    if (this.hubMode === 'free') {
      picker = `
        <div class="tm-daily-card" data-testid="truss-free-panel">
          <div>
            <span class="tm-eyebrow">SANDBOX · NO TARGET</span>
            <h3>An empty site and the whole catalogue.</h3>
            <p>Start with a base plate, stack a frame, hang some lights. When it stands, press <strong>Save it to Blueprint Studio</strong> and turn it into a challenge.</p>
          </div>
          <button class="tm-btn tm-btn-primary tm-btn-big" data-action="start-free" data-testid="truss-start-free">Start Free Build ▸</button>
        </div>`;
    } else if (this.hubMode === 'daily') {
      picker = `
        <div class="tm-daily-card" data-testid="truss-daily-panel">
          <div>
            <span class="tm-eyebrow">DAILY BLUEPRINT · ${esc(today)}</span>
            <h3>${esc(daily.name.replace('Daily Blueprint · ', ''))}</h3>
            <p>${esc(daily.tagline)} · ${daily.pieces.length} parts · same rig for every crew today.</p>
            <p class="tm-daily-meta">Streak: <strong>${p.daily.streak}</strong> day${p.daily.streak === 1 ? '' : 's'} · Best streak: ${p.daily.bestStreak} ${dailyIsDone && dailyRec ? `· Today’s ranked result: ${starGlyphs(dailyRec.stars)} (${dailyRec.score} pts)` : '· Today’s ranked attempt is still open'}</p>
          </div>
          <button class="tm-btn tm-btn-primary tm-btn-big" data-action="start-daily" data-testid="truss-start-daily">${dailyIsDone ? 'Replay unranked ▸' : 'Start ranked attempt ▸'}</button>
        </div>`;
    } else {
      const cards = LEVELS.map((level, i) => {
        const isUnlocked = isLevelUnlocked(p, level.id);
        const stars = p.stars[level.id] ?? 0;
        const rec = p.best[level.id];
        return `
          <button class="tm-level-card ${isUnlocked ? '' : 'is-locked'} ${stars > 0 ? 'is-done' : ''}" data-action="start-level" data-level="${level.id}" data-testid="truss-level-${level.id}" ${isUnlocked ? '' : 'disabled'} aria-label="${esc(level.name)}${isUnlocked ? '' : ' (locked)'}">
            <span class="tm-level-no">${String(i + 1).padStart(2, '0')}</span>
            <span class="tm-level-body">
              <span class="tm-level-top"><strong>${esc(level.name)}</strong><span class="tm-level-diff" title="Difficulty ${level.difficulty} of 5">${difficultyDots(level.difficulty)}</span></span>
              <span class="tm-level-tagline">${esc(level.tagline)}</span>
              <span class="tm-level-meta"><span>${level.pieces.length} parts</span><span>${esc(mode.name)}</span><span>par ${formatTime(level.par.timeSec)}</span>${rec ? `<span>best ${rec.bestScore}</span>` : ''}</span>
            </span>
            <span class="tm-level-right">
              <span class="tm-level-stars" aria-label="${stars} of 3 stars">${starGlyphs(stars)}</span>
              <span class="tm-level-cta">${isUnlocked ? (stars > 0 ? 'Rebuild ▸' : 'Build ▸') : '🔒 Locked'}</span>
            </span>
          </button>`;
      }).join('');
      picker = `
        <div class="tm-section-head"><h2>2 · Pick a blueprint</h2><span>${unlocked} of ${LEVELS.length} unlocked · finish a blueprint to unlock the next</span></div>
        <div class="tm-levels" data-testid="truss-levels">${cards}</div>
        ${this.hubMode !== 'build' ? `<p class="tm-picker-note">${esc(mode.name)} runs on every blueprint: pick any unlocked one above. <button class="tm-linkbtn" data-action="select-mode" data-mode="build">Back to Build It</button></p>` : `<p class="tm-picker-note">Build It is the default. Finish a blueprint with at least one star to unlock the next. <button class="tm-linkbtn" data-action="select-mode" data-mode="build">Reset to Build It</button></p>`}
      `;
    }

    const achHtml = ACHIEVEMENTS.map((a) => {
      const earned = p.achievements.includes(a.id);
      return `<div class="tm-ach ${earned ? 'is-earned' : ''}" title="${esc(a.description)}"><span class="tm-ach-icon" aria-hidden="true">${earned ? a.icon : '🔒'}</span><span class="tm-ach-text"><strong>${esc(a.name)}</strong><small>${esc(a.description)}</small></span></div>`;
    }).join('');

    this.hubEl.innerHTML = `
      <div class="tm-hub-panel">
        <div class="tm-hub-hero">
          <span class="tm-eyebrow">CONSTRUCTION PUZZLES</span>
          <h1>Build it.<br /><span>Blueprints to glory.</span></h1>
          <p class="tm-hub-lead">Base plates. Spigots. Corners. Clamps, lights and LED walls. Assemble real trusses by hand across 20 blueprints, nine ways to play — then design your own rig in Blueprint Studio.</p>
          <div class="tm-hub-stats">
            <div class="tm-stat"><strong>${total}<small> / ${LEVELS.length * 3}</small></strong><span>Stars</span></div>
            <div class="tm-stat"><strong>${done}<small> / ${LEVELS.length}</small></strong><span>Blueprints</span></div>
            <div class="tm-stat"><strong>${p.daily.streak}</strong><span>Daily streak</span></div>
            <div class="tm-stat"><strong>${p.achievements.length}<small> / ${ACHIEVEMENTS.length}</small></strong><span>Achievements</span></div>
          </div>
        </div>

        <div class="tm-section-head tm-section-first"><h2>1 · Choose a mode</h2><span>${TRUSS_MODES.length} modes · Build It is the default</span></div>
        <div class="tm-modes" data-testid="truss-modes">${modeCards}</div>
        <div class="tm-mode-detail" data-testid="truss-mode-detail">
          <div class="tm-mode-detail-head"><span class="tm-mode-detail-icon" aria-hidden="true">${mode.icon}</span><div><strong>${esc(mode.name)}</strong><span>${esc(mode.tagline)}</span></div></div>
          <p>${esc(mode.description)}</p>
          <div class="tm-rules">${mode.rules.map((r) => `<span>${esc(r)}</span>`).join('')}</div>
        </div>

        ${picker}

        <div class="tm-studio-cta">
          <div>
            <span class="tm-eyebrow">BLUEPRINT STUDIO</span>
            <h3>Design it. Try it. Build it.</h3>
            <p>Draw your own rig flat or in 3D. Try it to see if it stands up and switch the show on. Then build it for stars, or take it to your own event.</p>
          </div>
          <button class="tm-btn tm-btn-primary tm-btn-big" data-action="open-studio" data-testid="truss-open-studio">Open Blueprint Studio ✏️</button><button class="tm-btn tm-btn-big" data-action="open-drawing-school" data-testid="truss-open-drawing-school">📐 Drawing School</button><button class="tm-btn tm-btn-big" data-action="studio-festival-site" data-testid="truss-festival-site">Festival site Blueprint · 32 × 28 m</button>
        </div>

        <div class="tm-studio-cta tm-room-cta">
          <div><span class="tm-eyebrow">ROOM BLUEPRINT</span><h3>Hotels, conference rooms &amp; clubs</h3><p>Choose a hotel, original club or venue-inspired example. Each club layout is made up, and you can change it.</p>
          <div class="tm-room-presets">${ROOM_PRESETS.map(r=>`<button class="tm-btn tm-btn-sm" data-action="studio-room" data-room="${r.id}" data-testid="truss-room-${r.id}">${String(r.id)==='koko-theatre-2025'?`<img class="tm-lambden-card-thumb" src="${LAMBDEN_EXTERIOR_ART}" alt="" loading="lazy" decoding="async" />`:''}<strong>${r.label}</strong><small>${roomDimensionsLabel(r)}</small></button>`).join('')}</div></div>
        </div>
        <div class="tm-studio-cta tm-demo-cta">
          <div>
            <span class="tm-eyebrow">POWER ON DEMO · HANDOVER CLIP REPLAY</span>
            <h3>Watch the 32-beat build. Then watch it power on.</h3>
            <p>One piece per cue, in the clip's order: both base plates first, eight separate LED cabinets, the full 22-piece wall and PA — then the ten loose set-dressing props and the blue-wash Power On finish. This replays the reference layout only; it never edits or builds a saved design.</p>
          </div>
          <button class="tm-btn tm-btn-big" data-action="start-power-on-demo" data-testid="truss-power-on-demo">▶ Play Power On demo</button>
        </div>
        <div class="tm-studio-cta tm-demo-cta">
          <div>
            <span class="tm-eyebrow">SHOW READY · COMPLETE STAGE JOB</span>
            <h3>Unload the dolly. Build the stage. Bring the show up.</h3>
            <p>Unload all four truck loads first, then place the actual 32 kit pieces one at a time — eight individual LED cabinets included — and finish with the centred Cockney Entertainment Power On reveal.</p>
          </div>
          <button class="tm-btn tm-btn-primary tm-btn-big" data-action="start-show-ready" data-testid="truss-show-ready">▶ Play Show Ready job</button>
        </div>

        <div class="tm-studio-cta tm-demo-cta">
          <div><span class="tm-eyebrow">STAGE CREW · RAISED PLATFORM</span><h3>Build a proper raised festival stage.</h3><p>Choose the right stock, build the open braced scaffold, install individual decks, raise the separate truss and chain-motor lighting assembly, then dress the stage and reveal the finished build. Your progress saves locally.</p></div>
          <button class="tm-btn tm-btn-primary tm-btn-big" data-action="start-raised-stage" data-testid="truss-raised-stage">▶ Raised stage build</button>
        </div>
        <div class="tm-section-head"><h2>Achievements</h2><span>${p.achievements.length} of ${ACHIEVEMENTS.length} earned</span></div>
        <div class="tm-achievements" data-testid="truss-achievements">${achHtml}</div>

        <footer class="tm-hub-foot">
          <p><strong>How it works:</strong> pick a part, tap the rig to place it where it snaps. Blue ghost parts show what the blueprint still needs — tap a ghost to pick the right part. Drag the scene to orbit, scroll or pinch to zoom. Hints always make a legal move.</p>
          <p class="tm-fineprint">Truss Master is a puzzle, not engineering advice or a load chart. The shapes are simplified. Gaffer lines are existing LOAD OUT voice clips with subtitles; audio plays only when sound is on.</p>
        </footer>
      </div>`;
    this.showChosenMode();
  }

  /** On a phone the modes stand in one row that slides: the chosen one stays in sight. A hidden hub cannot slide, so this runs again when it comes back. */
  private showChosenMode(): void {
    const row = this.hubEl.querySelector<HTMLElement>('.tm-modes'), chosen = row?.querySelector<HTMLElement>('.is-active');
    if (row && chosen) row.scrollLeft += chosen.getBoundingClientRect().left - row.getBoundingClientRect().left - 24;
  }

  /* ====================================================================== */
  /* Run setup                                                              */
  /* ====================================================================== */

  private startFreeBuild(): void {
    this.startLevelInternal('free', { level: FREE_BUILD_LEVEL });
  }

  private startDaily(): void {
    this.startLevelInternal('daily', { level: getDailyLevel(this.todayKey()) });
  }

  startLevel(mode: TrussModeId, levelId: string, opts: { customLevel?: LevelDef; studio?: boolean } = {}): void {
    const modeDef = getMode(mode);
    if (!modeDef.needsLevel && mode !== 'daily' && !opts.customLevel) {
      this.startFreeBuild();
      return;
    }
    let level = opts.customLevel;
    if (!level && mode === 'daily') level = getDailyLevel(this.todayKey());
    if (!level) level = getLevel(levelId) ?? LEVELS[0];
    this.startLevelInternal(mode, { level, studio: opts.studio, levelId });
  }

  private startLevelInternal(mode: TrussModeId, opts: { level: LevelDef; studio?: boolean; levelId?: string }): void {
    const modeDef = getMode(mode);
    const level = opts.level;
    if (modeDef.needsLevel && !opts.studio) {
      const idx = LEVELS.findIndex((l) => l.id === level.id);
      if (idx > 0 && !isLevelUnlocked(this.progress, level.id)) {
        this.showToast(`Finish ${LEVELS[idx - 1].name} first to unlock ${level.name}.`, 'error');
        this.sfx('invalid');
        return;
      }
    }
    const dateKey = this.todayKey();
    const cfg = buildRunConfig(mode, level, { dateKey });
    this.cfg = cfg;
    this.studioRun = Boolean(opts.studio);
    this.lastRunSpec = { mode, levelId: opts.levelId ?? level.id, customLevel: opts.studio ? level : undefined, studio: opts.studio };
    this.engine = new ConstructionEngine({ grid: level.grid, target: cfg.target, initialPieces: cfg.initialPieces, stock: cfg.initialStock });
    this.startTrussSceneAudio(level.theme, cfg.timed, cfg.mode);
    this.screen = 'play';
    this.phase = cfg.previewSec > 0 ? 'preview' : 'playing';
    this.stats = emptyRunStats(cfg.timeLimitSec);
    this.lastResult = null;
    this.blueprintOpen = false;
    this.selectedComponent = null;
    this.paletteGroup = 'support';
    this.paletteOpen = true;
    this.removeMode = false;
    this.rotationOffset = 0;
    this.ghostEnabled = true;
    this.hover = null;
    this.previewCandidate = null;
    this.hint = null;
    this.getoutReady = false;
    this.lowTimeWarned = false;
    this.memoryPreviewRemaining = cfg.previewSec;
    this.peekRemaining = 0;
    this.lastTimerShown = '';
    this.lastProgressShown = '';
    this.banner = { text: '', kind: 'info', timer: 0 };
    this.toast = { text: '', kind: 'info', timer: 0 };
    this.toastEl.classList.remove('is-visible');
    this.importEl.hidden = true;
    this.resultEl.hidden = true;
    this.resultEl.innerHTML = '';
    if (!this.studioRun && level.kind === 'career') this.progress = { ...this.progress, lastLevelId: level.id, lastMode: mode };
    else this.progress = { ...this.progress, lastMode: mode };

    // Scene.
    this.scene.stopCelebration();
    this.scene.setViewHost('play');
    this.root.classList.remove('tm-room-mode');
    this.scene.setRoom(null);
    this.scene.setTheme(level.theme);
    this.scene.setExplode(0);
    this.scene.setAutoRotate(false);
    this.scene.setSelection(null);
    this.scene.setHint(null);
    this.scene.setPreview(null);
    this.scene.setTarget([], false);
    this.scene.setPlaced(this.engine.pieces);
    this.scene.setGhost([], { visible: false });
    this.scene.setVisibility({ placed: true, ghost: false, target: false });
    this.scene.fit(level.pieces.length ? level.pieces : this.previewFocusPieces());
    this.scene.setView('iso');

    this.applyScreenVisibility();
    this.renderTopbar();
    this.buildHudChrome();
    this.renderToolbar();
    this.ensurePaletteGroup();
    this.renderPalette();
    this.syncSceneForPlay();
    this.updateHud(true);

    // Opening line (existing clip or subtitle only).
    if (mode === 'memory') {
      this.showBanner(`Study the blueprint for ${Math.ceil(cfg.previewSec)} seconds — it disappears when the timer ends.`, 'info', cfg.previewSec + 0.5);
    } else if (mode === 'getout') {
      this.showBanner('Build the rig against the clock, then hit GET OUT the moment it is complete.', 'info', 6);
    } else if (mode === 'fix') {
      this.showBanner(`${cfg.faults.length} mistakes are hiding in this rig. Compare with the blueprint, pull the wrong parts and rebuild.`, 'info', 7);
    } else if (mode === 'missing') {
      this.showBanner('Most of the rig is up. Finish the missing pieces — your stock holds exactly what is needed.', 'info', 6);
    } else if (mode === 'limited') {
      this.showBanner('Limited stock: only the parts on the list. Removing a part returns it to stock.', 'info', 6);
    } else if (mode === 'daily') {
      const replay = dailyDone(this.progress, dateKey);
      this.showBanner(replay ? 'Today’s ranked attempt is already locked in — this replay is unranked.' : 'Daily Blueprint — one ranked attempt per day. Same rig for every crew.', 'info', 6);
    } else if (mode === 'free') {
      this.showBanner('Free Build: start on a base plate. No target, no timer — save it to Blueprint Studio when you are happy.', 'info', 7);
    }
    this.sfx('click');
    const startCue = this.sayCues(['truss.start']);
    if (!startCue && !this.trussVoiceActive() && this.audio.getSettings().banterFrequency !== 'off') {
      // Content fallback: if the new cue cannot be delivered, keep the Gaffer's
      // opening guidance as a static line instead of leaving the shift silent.
      this.say('Fresh shift. Let’s have it.', { duration: 3.4 });
    }
  }

  private previewFocusPieces(): PlacedPiece[] {
    // Free Build: give the camera a sensible empty-stage framing.
    return [];
  }

  /* ====================================================================== */
  /* Play HUD                                                               */
  /* ====================================================================== */

  private buildHudChrome(): void {
    if (!this.cfg) return;
    const mode = getMode(this.cfg.mode);
    const isTimed = this.cfg.timed;
    this.hudEl.innerHTML = `
      <div class="tm-hud-top">
        <div class="tm-chip tm-chip-mode" style="--accent:${mode.accent}"><span aria-hidden="true">${mode.icon}</span> ${esc(mode.name)}</div>
        <div class="tm-chip tm-chip-progress" data-testid="truss-progress"><span>Blueprint</span><strong id="tm-progress-text" data-testid="truss-progress-text">0 / 0</strong></div>
        <div class="tm-chip tm-chip-timer" id="tm-timer-chip" data-testid="truss-timer" ${isTimed ? '' : 'hidden'}><span aria-hidden="true">⏱</span><strong id="tm-timer-text">0:00</strong></div>
        <div class="tm-chip tm-chip-run" id="tm-run-stats"><span id="tm-run-hints">Hints 0</span><span id="tm-run-errors">Wrong 0</span></div>
      </div>
      <div class="tm-memory-banner" id="tm-memory-banner" data-testid="truss-memory-banner" hidden></div>
      <div class="tm-hint-banner" id="tm-hint-banner" data-testid="truss-banner" role="status" hidden></div>
      <div class="tm-getout" id="tm-getout" data-testid="truss-getout" hidden>
        <button class="tm-getout-btn" data-action="get-out" data-testid="truss-getout-btn"><span>GET OUT</span><strong>→</strong></button>
        <p>Rig complete — get off site before the gates lock!</p>
      </div>
      <div class="tm-issue-strip" id="tm-issue-strip" data-testid="truss-issues" hidden></div>
      <div class="tm-play-hint" id="tm-play-hint"></div>
    `;
    this.lastTimerShown = '';
    this.lastProgressShown = '';
  }

  private updateHud(force = false): void {
    if (this.screen !== 'play' || !this.cfg || !this.engine) return;
    const cfg = this.cfg;
    const goal = this.engine.evaluateGoal(cfg.target);
    const isFree = cfg.mode === 'free';

    // Progress chip.
    const progressText = isFree
      ? goal.structureReady
        ? 'Stable ✓'
        : this.engine.pieces.length === 0
          ? 'Empty site'
          : 'Needs work'
      : `${goal.diff.matched} / ${goal.diff.total}`;
    if (force || progressText !== this.lastProgressShown) {
      this.lastProgressShown = progressText;
      const el = this.root.querySelector<HTMLElement>('#tm-progress-text');
      if (el) el.textContent = progressText;
      const chip = this.root.querySelector<HTMLElement>('.tm-chip-progress');
      if (chip) {
        chip.classList.toggle('is-good', isFree ? goal.structureReady : goal.diff.exact && goal.structureOk);
        chip.classList.toggle('is-warn', !isFree && goal.diff.extra.length > 0);
      }
    }

    // Timer chip.
    if (cfg.timed) {
      const remaining = Math.max(0, cfg.timeLimitSec - this.stats.elapsedSec);
      const text = formatTime(remaining);
      if (force || text !== this.lastTimerShown) {
        this.lastTimerShown = text;
        const t = this.root.querySelector<HTMLElement>('#tm-timer-text');
        if (t) t.textContent = text;
        const chip = this.root.querySelector<HTMLElement>('#tm-timer-chip');
        if (chip) chip.classList.toggle('is-low', remaining / Math.max(1, cfg.timeLimitSec) <= 0.2);
      }
    }

    // Run stats.
    const hintsEl = this.root.querySelector<HTMLElement>('#tm-run-hints');
    if (hintsEl) hintsEl.textContent = cfg.mode === 'memory' ? `Peeks ${this.stats.peeks}` : `Hints ${this.stats.hints}`;
    const errorsEl = this.root.querySelector<HTMLElement>('#tm-run-errors');
    if (errorsEl) errorsEl.textContent = `Wrong ${this.stats.errors}`;
    const statsChip = this.root.querySelector<HTMLElement>('#tm-run-stats');
    if (statsChip) statsChip.hidden = cfg.mode === 'free' && !isFree ? true : false;

    // Issue strip.
    const strip = this.root.querySelector<HTMLElement>('#tm-issue-strip');
    if (strip) {
      let issues: string[] = [];
      if (goal.issues.length > 0) issues = goal.issues.slice(0, 2).map((i) => i.message);
      else if (!isFree && goal.diff.extra.length > 0) {
        const first = goal.diff.extra[0];
        issues = [`${goal.diff.extra.length} piece${goal.diff.extra.length === 1 ? '' : 's'} not on the blueprint — remove or fix ${getComponent(first.componentId)?.name ?? 'it'}.`];
      }
      if (issues.length > 0) {
        strip.innerHTML = issues.map((m) => `<span>⚠ ${esc(m)}</span>`).join('');
        strip.hidden = false;
      } else {
        strip.hidden = true;
      }
    }

    // Free Build helper line.
    const playHint = this.root.querySelector<HTMLElement>('#tm-play-hint');
    if (playHint) {
      if (isFree) {
        playHint.hidden = false;
        setHtml(playHint,`Tap a palette part, then tap the rig to snap it on. <button class="tm-linkbtn" data-action="save-free" data-testid="truss-save-free">💾 Save it to Blueprint Studio</button>`);
      } else {
        playHint.hidden = true;
      }
    }

    // Memory banner / preview state.
    const memBanner = this.root.querySelector<HTMLElement>('#tm-memory-banner');
    if (memBanner) {
      if (cfg.mode === 'memory' && (this.phase === 'preview' || this.peekRemaining > 0)) {
        memBanner.hidden = false;
        memBanner.innerHTML =
          this.phase === 'preview'
            ? `<strong>Study the blueprint</strong><span>${Math.ceil(this.memoryPreviewRemaining)}s</span>`
            : `<strong>Peeking…</strong><span>${Math.ceil(this.peekRemaining)}s</span>`;
      } else {
        memBanner.hidden = true;
      }
    }

    // GET OUT button.
    const go = this.root.querySelector<HTMLElement>('#tm-getout');
    if (go) go.hidden = !(cfg.exitRequired && this.phase === 'ready-exit');

    // Root phase flags for CSS.
    this.root.dataset.phase = this.phase;
    this.root.classList.toggle('is-getout-ready', this.phase === 'ready-exit');
    this.root.classList.toggle('is-memory-preview', this.phase === 'preview');

    this.updateToolbarState();
  }

  /* ====================================================================== */
  /* Palette                                                                */
  /* ====================================================================== */

  private stockOf(componentId: string): number | null {
    if (!this.engine || !this.engine.stock) return null;
    return this.engine.stock[componentId] ?? 0;
  }

  private groupHasStock(group: string): boolean {
    return componentsInGroup(group).some((c) => {
      const s = this.stockOf(c.id);
      return s === null || s > 0;
    });
  }

  private ensurePaletteGroup(): void {
    if (!PALETTE_GROUPS.some((g) => g.id === this.paletteGroup)) this.paletteGroup = 'support';
    if (this.engine?.stock) {
      if (!this.groupHasStock(this.paletteGroup)) {
        const first = PALETTE_GROUPS.find((g) => this.groupHasStock(g.id));
        this.paletteGroup = first?.id ?? 'support';
      }
    }
  }

  private renderPalette(): void {
    if (this.screen === 'hub' || !this.engine) return;
    this.ensurePaletteGroup();
    const stockMode = Boolean(this.engine.stock);
    const group = PALETTE_GROUPS.find((g) => g.id === this.paletteGroup) ?? PALETTE_GROUPS[0];
    const room = this.screen==='studio' ? roomPreset(this.studioDesign?.tags):undefined;
    const comps = (room&&group.id==='room'?roomKitFor(room).map(requireComponent):componentsInGroup(group.id)).filter((c) => {
      const s = this.stockOf(c.id);
      return s === null || s > 0;
    });
    const selected = this.selectedComponent ? getComponent(this.selectedComponent) : undefined;
    const groups=room?[...PALETTE_GROUPS].sort((a,b)=>a.id==='room'?-1:b.id==='room'?1:0):PALETTE_GROUPS;
    const tabs = groups.filter(g=>!this.studioDesign?.deliveryStock||this.screen!=='studio'||this.groupHasStock(g.id)||g.id===this.paletteGroup).map((g) => {
      const has = !stockMode || this.groupHasStock(g.id);
      return `<button class="tm-tab ${g.id === this.paletteGroup ? 'is-active' : ''}" data-action="palette-tab" data-group="${g.id}" data-testid="truss-tab-${g.id}" ${has ? '' : 'disabled'} aria-pressed="${g.id === this.paletteGroup}">${esc(g.short)}</button>`;
    }).join('');
    const parts = comps
      .map((c) => {
        const stock = this.stockOf(c.id);
        const isActive = this.selectedComponent === c.id;
        const disabled = stock !== null && stock <= 0;
        return `<button class="tm-part ${isActive ? 'is-active' : ''}" data-action="select-part" data-part="${c.id}" data-testid="truss-part-${c.id}" title="${esc(c.description)}" aria-pressed="${isActive}" ${disabled ? 'disabled' : ''}>
            <span class="tm-part-glyph ${KIT_COMPONENT_THUMBNAILS[c.id] ? 'has-thumbnail' : ''}" aria-hidden="true">${KIT_COMPONENT_THUMBNAILS[c.id] ? `<img src="${esc(KIT_COMPONENT_THUMBNAILS[c.id])}" alt="" draggable="false" decoding="async" />` : PALETTE_GLYPH[c.shape] ?? PALETTE_GLYPH[c.category] ?? '◆'}</span>
            <span class="tm-part-name">${esc(c.short)}</span>
            ${stock !== null ? `<span class="tm-part-stock">×${stock}</span>` : ''}
          </button>`;
      })
      .join('');
    const info = selected
      ? `<strong>${esc(selected.name)}</strong><span>${esc(selected.description)}</span><small>${(selected.tags?.includes('barrier-variants')||selected.tags?.includes('prolight-effects'))?'Stock':selected.weightKg+' kg each'}${selected.orientationMode !== 'fixed' ? ' · use Turn L / Turn R to rotate' : ''}</small>`
      : this.screen === 'studio'
        ? `<strong>Pick a part.</strong><span>Tap the grid or a free socket to place it. Tap a placed part to select it, then drag to move or use Turn / Delete.</span>`
        : `<strong>Pick a part.</strong><span>Tap the rig to snap it on. Blue ghost pieces are the blueprint — tap a ghost to pick the right part for that spot.</span>`;

    this.paletteEl.classList.toggle('is-open', this.paletteOpen);
    this.paletteEl.classList.toggle('is-studio', this.screen === 'studio');
    this.paletteEl.innerHTML = `
      <div class="tm-palette-head">
        <button class="tm-palette-toggle" data-action="toggle-palette" data-testid="truss-palette-toggle" aria-expanded="${this.paletteOpen}">
          <span class="tm-palette-kicker">PARTS${stockMode ? ' · STOCK' : ''}</span>
          <strong id="tm-palette-current">${selected ? esc(selected.name) : 'Choose a part…'}</strong>
          <span class="tm-palette-chev" aria-hidden="true">${this.paletteOpen ? '▾' : '▴'}</span>
        </button>
        ${selected ? `<button class="tm-palette-clear" data-action="clear-selection" data-testid="truss-clear-selection" title="Deselect part" aria-label="Deselect part">✕</button>` : ''}
      </div>
      <div class="tm-palette-body" ${this.paletteOpen ? '' : 'hidden'}>
        <div class="tm-tabs" role="tablist" aria-label="Part groups">${tabs}</div>
        <div class="tm-parts" data-testid="truss-parts">${parts || '<span class="tm-parts-empty">No parts left in this group.</span>'}</div>
        <div class="tm-part-info" data-testid="truss-part-info">${info}</div>
      </div>`;
    this.syncRoomFrame();
  }

  private renderToolbar(): void {
    if (this.screen === 'hub' || !this.engine) return;
    if (this.screen === 'studio') {
      this.toolbarEl.innerHTML = `
        <button class="tm-tool" data-action="undo" data-testid="truss-undo" title="Undo (Ctrl+Z)"><span aria-hidden="true">↶</span><small>Undo</small></button>
        <button class="tm-tool" data-action="redo" data-testid="truss-redo" title="Redo (Ctrl+Y)"><span aria-hidden="true">↷</span><small>Redo</small></button>
        <button class="tm-tool" data-action="rotate-ccw" data-testid="truss-rotate-ccw" title="Rotate left (R)"><span aria-hidden="true">⟲</span><small>Turn L</small></button>
        <button class="tm-tool" data-action="rotate-cw" data-testid="truss-rotate-cw" title="Rotate right (Shift+R)"><span aria-hidden="true">⟳</span><small>Turn R</small></button>
        <button class="tm-tool tm-tool-danger" data-action="studio-delete-selected" data-testid="truss-delete-selected" title="Delete selected piece (Del)"><span aria-hidden="true">⌫</span><small>Delete</small></button>
        <button class="tm-tool" data-action="camera-reset" data-testid="truss-camera-reset" title="Reset camera"><span aria-hidden="true">⌖</span><small>View</small></button>
        ${isLambdenRoom(roomPreset(this.studioDesign?.tags)?.id)?'<button class="tm-tool" data-action="studio-lambden-exterior" data-testid="truss-lambden-exterior"><span aria-hidden="true">▧</span><small>Outside</small></button>':''}
        ${roomPreset(this.studioDesign?.tags)?'<button class="tm-tool" data-action="studio-plan-view" data-testid="truss-room-plan-view"><span aria-hidden="true">▦</span><small>Plan/3D</small></button>':''}`;
    } else {
      const mode = this.cfg?.mode ?? 'build';
      const memory = mode === 'memory';
      const isFree = mode === 'free';
      const hintLabel = memory ? 'Peek' : isFree ? 'Save' : 'Hint';
      const hintAction = isFree ? 'save-free' : 'hint';
      const hintIcon = memory ? '👁' : isFree ? '💾' : '💡';
      this.toolbarEl.innerHTML = `
        <button class="tm-tool" data-action="undo" data-testid="truss-undo" title="Undo (Ctrl+Z)"><span aria-hidden="true">↶</span><small>Undo</small></button>
        <button class="tm-tool" data-action="redo" data-testid="truss-redo" title="Redo (Ctrl+Y)"><span aria-hidden="true">↷</span><small>Redo</small></button>
        <button class="tm-tool tm-tool-big" data-action="rotate-ccw" data-testid="truss-rotate-ccw" title="Rotate preview left (R)"><span aria-hidden="true">⟲</span><small>Turn L</small></button>
        <button class="tm-tool tm-tool-big" data-action="rotate-cw" data-testid="truss-rotate-cw" title="Rotate preview right (Shift+R)"><span aria-hidden="true">⟳</span><small>Turn R</small></button>
        <button class="tm-tool tm-tool-accent" data-action="${hintAction}" data-testid="truss-hint" title="${memory ? 'Peek at the blueprint (costs a peek)' : isFree ? 'Save this rig to Blueprint Studio' : 'Show me the next legal move'}"><span aria-hidden="true">${hintIcon}</span><small>${hintLabel}</small></button>
        ${isFree ? '' : `<button class="tm-tool" data-action="remove-mode" data-testid="truss-remove" title="Remove mode: tap a placed part to take it off" aria-pressed="${this.removeMode}"><span aria-hidden="true">⌫</span><small>Remove</small></button>`}
        <button class="tm-tool" data-action="reset" data-testid="truss-reset" title="Reset the run"><span aria-hidden="true">↺</span><small>Reset</small></button>
        <button class="tm-tool" data-action="camera-reset" data-testid="truss-camera-reset" title="Reset camera"><span aria-hidden="true">⌖</span><small>View</small></button>`;
    }
    this.toolbarEl.classList.toggle('is-studio', this.screen === 'studio');
    this.updateToolbarState();
  }

  private updateToolbarState(): void {
    if (!this.engine) return;
    const set = (sel: string, disabled: boolean) => {
      const el = this.toolbarEl.querySelector<HTMLButtonElement>(sel);
      if (el) el.disabled = disabled;
    };
    set('[data-testid="truss-undo"]', !this.engine.canUndo || this.phase === 'result');
    set('[data-testid="truss-redo"]', !this.engine.canRedo || this.phase === 'result');
    const rm = this.root.querySelector<HTMLElement>('[data-testid="truss-remove"]');
    if (rm) {
      rm.classList.toggle('is-active', this.removeMode);
      rm.setAttribute('aria-pressed', String(this.removeMode));
    }
    set('[data-testid="truss-hint"]', this.phase === 'result' || this.phase === 'preview');
    if (this.screen === 'studio') {
      set('[data-testid="truss-delete-selected"]', !this.studioSelectedKey);
    }
  }

  /* ====================================================================== */
  /* Scene sync + completion                                                */
  /* ====================================================================== */

  private syncSceneForPlay(): void {
    if (!this.cfg || !this.engine || this.screen !== 'play') return;
    this.scene.setVisibility({ placed: true });
    this.scene.setPlaced(this.engine.pieces);
    if (!this.cfg.target.length) {
      this.scene.setGhost([], { visible: false });
      this.scene.setTarget([], false);
      return;
    }
    if (this.phase === 'preview') {
      this.scene.setGhost([], { visible: false });
      this.scene.setTarget(this.cfg.target, true);
      return;
    }
    this.scene.setTarget([], false);
    if (this.phase === 'result') {
      this.scene.setGhost([], { visible: false });
      return;
    }
    if (this.cfg.mode === 'memory') {
      const peeking = this.peekRemaining > 0;
      this.scene.setGhost(this.cfg.target, { visible: peeking, strong: peeking });
    } else {
      const diff = diffPlacement(this.engine.pieces, this.cfg.target);
      this.scene.setGhost(diff.missing, { visible: this.ghostEnabled, strong: false });
    }
  }

  private afterPlayMutation(source: PlaySource): void {
    if (!this.cfg || !this.engine) return;
    this.hint = null;
    this.scene.setHint(null);
    this.scene.setSelection(null);
    this.scene.setPreview(null);
    this.previewCandidate = null;
    this.rotationOffset = 0;
    this.syncSceneForPlay();
    this.ensurePaletteGroup();
    this.renderPalette();
    this.updateHud(true);
    this.updateToolbarState();
    if (this.phase !== 'result' && this.phase !== 'preview') this.maybeComplete();
    if (source === 'place' && this.selectedComponent && this.stockOf(this.selectedComponent) === 0 && this.engine.stock) {
      this.selectedComponent = null;
      this.renderPalette();
      this.showToast('Out of stock for that part — pick another.', 'info');
    }
  }

  private maybeComplete(): void {
    if (!this.cfg || !this.engine || this.phase === 'result' || this.phase === 'preview') return;
    if (!this.cfg.target.length) return;
    const goal = this.engine.evaluateGoal(this.cfg.target);
    if (goal.complete) {
      if (this.cfg.exitRequired) {
        if (this.phase !== 'ready-exit') {
          this.phase = 'ready-exit';
          this.getoutReady = true;
          this.sfx('select');
          this.sfx('star');
          this.showBanner('Rig complete! Hit GET OUT before the gates lock.', 'success', 8);
          this.sayCues(['truss.complete']);
          this.updateHud(true);
          this.updateToolbarState();
        }
      } else {
        this.finishRun(true);
      }
    } else if (this.phase === 'ready-exit') {
      this.phase = 'playing';
      this.getoutReady = false;
      this.clearBanner();
      this.updateHud(true);
      this.updateToolbarState();
    }
  }

  private endMemoryPreview(): void {
    if (this.phase !== 'preview') return;
    this.phase = 'playing';
    this.memoryPreviewRemaining = 0;
    this.clearBanner();
    this.scene.setTarget([], false);
    this.scene.setVisibility({ placed: true, ghost: false, target: false });
    this.syncSceneForPlay();
    this.updateHud(true);
    this.updateToolbarState();
    this.sfx('tick');
    this.showBanner('Blueprint hidden. Build it from memory — Peek costs a peek.', 'info', 4.5);
  }

  private endPeek(): void {
    if (!this.cfg || this.cfg.mode !== 'memory') return;
    this.peekRemaining = 0;
    this.syncSceneForPlay();
    this.updateHud(true);
    this.showBanner('Peek over. Back to memory.', 'info', 2.4);
  }

  private onTimeout(): void {
    if (!this.cfg || this.phase === 'result') return;
    this.stats.remainingSec = 0;
    this.finishRun(false, this.phase === 'ready-exit' ? 'getout' : 'timeout');
  }

  private pressGetOut(): void {
    if (!this.cfg || this.phase !== 'ready-exit') return;
    this.stats.exited = true;
    this.finishRun(true, 'getout');
  }

  private finishRun(completed: boolean, reason?: 'timeout' | 'getout'): void {
    if (!this.cfg || !this.engine || this.phase === 'result') return;
    if (this.blueprintOpen) this.closeBlueprint();
    const cfg = this.cfg;
    const level = cfg.level;
    const mode = getMode(cfg.mode);
    this.phase = 'result';
    this.getoutReady = false;
    this.stats.completed = completed;
    this.stats.remainingSec = Math.max(0, cfg.timeLimitSec - this.stats.elapsedSec);
    if (completed && cfg.exitRequired) this.stats.exited = true;
    const effectiveStats: RunStats = { ...this.stats, completed: completed && (cfg.exitRequired ? this.stats.exited : true) };
    const stars = computeStars(cfg, effectiveStats);
    const score = scoreRun(cfg, effectiveStats, stars);

    let outcome: RunResultOutcome | null = null;
    if (cfg.mode !== 'free') {
      outcome = applyRunResult(this.progress, {
        mode: cfg.mode,
        levelId: level.id,
        levelName: level.name,
        stars,
        score,
        timeSec: Math.round(this.stats.elapsedSec * 10) / 10,
        hints: this.stats.hints,
        errors: this.stats.errors,
        peeks: this.stats.peeks,
        dateKey: this.todayKey(),
        studio: this.studioRun,
      });
      this.progress = outcome.progress;
      saveProgress(this.progress, this.storage);
    }

    // Next blueprint (career only).
    let nextLevelId: string | null = null;
    if (completed && !this.studioRun && cfg.mode !== 'daily' && level.kind === 'career') {
      markCrew('Truss construction');
      const idx = LEVELS.findIndex((l) => l.id === level.id);
      if (idx >= 0 && idx + 1 < LEVELS.length) nextLevelId = LEVELS[idx + 1].id;
    }

    const dailyReplay = cfg.mode === 'daily' && Boolean(dailyDone(this.progress, this.todayKey())) && !(outcome?.dailyRanked ?? false);
    const bestScore = this.studioRun ? score : this.progress.best[level.id]?.bestScore ?? score;

    // Headlines + Gaffer.
    let headline = 'Rig complete.';
    let sub = '';
    let gaffer = '';
    if (!completed) {
      if (reason === 'getout') {
        headline = 'The gates locked!';
        sub = this.stats.remainingSec <= 0 && this.engine.evaluateGoal(cfg.target).complete
          ? 'You built it — but you did not hit GET OUT in time. Press it the moment the rig is complete.'
          : 'The gates locked before the rig was finished. Get it built, then get out.';
        gaffer = 'Time! Right, who’s idea was it to stop for a tea?';
      } else {
        headline = 'Time’s up!';
        sub = 'The clock beat you this time. Reset and attack it again — or try Build It untimed.';
        gaffer = 'Time’s up! Shake it off. Have another go.';
      }
    } else if (stars === 3) {
      headline = 'Lovely jubbly!';
      gaffer = cfg.mode === 'getout' ? 'Three stars! Don’t get used to me being impressed.' : 'Beautiful. Tight, tidy and solid.';
      sub =
        cfg.mode === 'getout'
          ? 'Three stars and a clean getaway. Textbook.'
          : cfg.mode === 'memory'
            ? 'Three stars with zero peeks. Photographic memory.'
            : cfg.mode === 'clock'
              ? 'Three stars with time to spare. Quick hands.'
              : 'Three stars — no hints and barely a wrong tap. Textbook.';
    } else if (stars === 2) {
      headline = 'Solid rig.';
      gaffer = 'Nice job. Solid and balanced. One more push for a classic.';
      sub = 'Two stars. One more clean run — fewer hints, fewer wrong taps — for a classic.';
    } else {
      headline = 'Rig complete.';
      gaffer = 'It’s in. I’ve seen neater, but it’s in. Next time, make it sing.';
      sub = 'One star. There is room to polish this build — try again with fewer hints and wrong taps.';
    }

    const result: ResultState = {
      completed,
      mode: cfg.mode,
      levelId: level.id,
      levelName: level.name,
      studioRun: this.studioRun,
      stars,
      score,
      elapsedSec: this.stats.elapsedSec,
      hints: this.stats.hints,
      errors: this.stats.errors,
      peeks: this.stats.peeks,
      newBest: outcome?.newBest ?? false,
      bestScore,
      newAchievements: outcome?.newAchievements ?? [],
      unlockedLevelId: outcome?.unlockedLevelId ?? null,
      dailyRanked: outcome?.dailyRanked ?? false,
      dailyReplay,
      dailyStreak: this.progress.daily.streak,
      timeoutReason: reason === 'getout' ? 'getout' : reason === 'timeout' ? 'timeout' : undefined,
      headline,
      sub,
      gaffer,
      nextLevelId,
    };
    this.lastResult = result;

    // Celebration / failure presentation.
    if (completed) {
      this.scene.setHint(null);
      this.scene.setSelection(null);
      this.scene.setPreview(null);
      this.scene.setGhost([], { visible: false });
      if (!canPowerOn(this.engine.pieces) && !this.reducedPowerOn()) this.scene.startCelebration(this.engine.pieces);
      this.sfx('complete');
      this.sfx('star');
    } else {
      this.scene.stopCelebration();
      this.sfx('invalid');
    }
    // Result cue: state-true rewards only (3 stars, new best, unlocked level,
    // arch/square blueprint shapes, clean run) or the timeout/retry nudge.
    const targetProfile = analyseTrussTarget(cfg.target);
    if (completed) {
      // One deliberately state-true completion cue: shape-specific first, else
      // the generic truss.done line. Lower-priority shape cues are not buried
      // beneath a tier-4 reward cue from a different subsystem.
      this.sayCues([trussCompletionCue(targetProfile)], { force: true });
    } else {
      this.sayCues(['mistake.timeout', 'level.retry'], { force: true });
    }

    this.applyScreenVisibility();
    this.renderResult();
    this.updateToolbarState();
    if (completed && canPowerOn(this.engine.pieces)) this.beginPowerOn(false);
  }

  private renderResult(): void {
    const r = this.lastResult;
    if (!r) {
      this.resultEl.hidden = true;
      this.resultEl.innerHTML = '';
      return;
    }
    const mode = getMode(r.mode);
    const starsHtml = [0, 1, 2].map((i) => `<span style="animation-delay:${i * 0.12}s">${i < r.stars ? '★' : '☆'}</span>`).join('');
    const next = r.nextLevelId ? getLevel(r.nextLevelId) : undefined;
    const newlyUnlocked = r.unlockedLevelId ? getLevel(r.unlockedLevelId) : undefined;
    const badges: string[] = [];
    if (r.newBest && r.completed) badges.push(`<span class="tm-result-badge tm-result-best">🏅 New personal best · ${r.bestScore} pts</span>`);
    if (newlyUnlocked) badges.push(`<span class="tm-result-badge tm-result-unlock">🔓 Unlocked: ${esc(newlyUnlocked.name)}</span>`);
    if (r.mode === 'daily' && r.completed) {
      badges.push(
        r.dailyRanked
          ? `<span class="tm-result-badge tm-result-daily">📅 Ranked attempt locked in · streak ${r.dailyStreak} day${r.dailyStreak === 1 ? '' : 's'}</span>`
          : `<span class="tm-result-badge tm-result-daily">📅 Replay — today’s ranked attempt was already locked in</span>`,
      );
    }
    for (const a of r.newAchievements) badges.push(`<span class="tm-result-badge tm-result-ach">${a.icon} Achievement: ${esc(a.name)}</span>`);
    const isMemory = r.mode === 'memory';
    const actionButtons: string[] = [];
    if (r.completed && next && r.nextLevelId) {
      actionButtons.push(`<button class="tm-btn tm-btn-primary tm-btn-big" data-action="result-next" data-level="${r.nextLevelId}" data-testid="truss-result-next">Next blueprint: ${esc(next.name)} ▸</button>`);
    }
    actionButtons.push(`<button class="tm-btn tm-btn-big" data-action="result-replay" data-testid="truss-result-replay">↺ Replay</button>`);
    if (r.studioRun) actionButtons.push(`<button class="tm-btn tm-btn-big" data-action="result-studio" data-testid="truss-result-studio">✏️ Back to Studio</button>`);
    actionButtons.push(`<button class="tm-btn tm-btn-big" data-action="result-hub" data-testid="truss-result-hub">🏠 Hub</button>`);

    this.resultEl.innerHTML = `
      <div class="tm-result-backdrop"></div>
      <div class="tm-result-card ${r.completed ? 'is-complete' : 'is-failed'}" data-testid="truss-result" data-completed="${r.completed}" data-stars="${r.stars}">
        <div class="tm-result-kicker"><span aria-hidden="true">${mode.icon}</span> ${esc(mode.name)} · ${esc(r.levelName)}</div>
        <h2 data-testid="truss-result-headline">${esc(r.headline)}</h2>
        <div class="tm-result-stars" data-testid="truss-result-stars" data-stars="${r.stars}" aria-label="${r.stars} of 3 stars">${starsHtml}</div>
        <p class="tm-result-sub">${esc(r.sub)}</p>
        <div class="tm-result-grid">
          <div><span>Score</span><strong data-testid="truss-result-score">${r.score}</strong></div>
          <div><span>Time</span><strong>${formatTime(r.elapsedSec)}</strong></div>
          <div><span>${isMemory ? 'Peeks' : 'Hints'}</span><strong>${isMemory ? r.peeks : r.hints}</strong></div>
          <div><span>Wrong taps</span><strong>${r.errors}</strong></div>
        </div>
        ${badges.length ? `<div class="tm-result-badges">${badges.join('')}</div>` : ''}
        <div class="tm-gaffer-quote"><span class="tm-gaffer-badge" aria-hidden="true">G</span><p>${esc(r.gaffer)}</p></div>
        <p class="tm-result-rule">${esc(starRuleText({ mode: r.mode, timed: getMode(r.mode).timed, exitRequired: getMode(r.mode).exitRequired }))}</p>
        <div class="tm-result-actions">${actionButtons.join('')}</div>
      </div>`;
    this.resultEl.hidden = false;
  }

  private hideResult(): void {
    this.resultEl.hidden = true;
    this.resultEl.innerHTML = '';
  }

  private replayRun(): void {
    const spec = this.lastRunSpec;
    if (!spec) {
      this.showHub();
      return;
    }
    if (spec.customLevel || spec.studio) {
      this.startLevelInternal('build', { level: spec.customLevel ?? (getLevel(spec.levelId) ?? LEVELS[0]), studio: true, levelId: spec.levelId });
      return;
    }
    if (spec.mode === 'daily') {
      this.startDaily();
      return;
    }
    this.startLevel(spec.mode, spec.levelId);
  }

  /* ====================================================================== */
  /* Player actions                                                         */
  /* ====================================================================== */

  private selectComponent(componentId: string): void {
    if (!this.engine || this.screen === 'hub' || this.phase === 'result') return;
    const comp = getComponent(componentId);
    if (!comp) return;
    const stock = this.stockOf(componentId);
    if (stock !== null && stock <= 0) {
      this.showToast(`No ${comp.name} left in stock. Remove one to reuse it.`, 'error');
      this.sfx('invalid');
      return;
    }
    this.selectedComponent = componentId;
    this.paletteGroup = this.screen==='studio'&&roomPreset(this.studioDesign?.tags)&&roomKitFor(roomPreset(this.studioDesign?.tags)).includes(componentId)?'room':comp.paletteGroup;
    this.rotationOffset = 0;
    this.removeMode = false;
    this.paletteOpen = true;
    if (this.screen === 'play') this.scene.setSelection(null);
    this.renderPalette();
    this.updateToolbarState();
    this.sfx('select');
    if(this.screen==='studio')this.roomCue('gaffer.v3.blueprint.select');
    if (this.hover && this.screen === 'play' && this.phase === 'playing') this.updatePreviewAt(this.hover.x, this.hover.y);
    if (this.screen === 'studio' && this.studioSelectedKey) {
      this.studioSelectedKey = null;
      this.scene.setSelection(null);
      this.renderStudio();
    }
  }

  private clearSelection(): void {
    this.selectedComponent = null;
    this.rotationOffset = 0;
    this.previewCandidate = null;
    this.scene.setPreview(null);
    this.renderPalette();
    this.updateToolbarState();
  }

  private chooseCandidate(componentId: string, hitGrid: Vec3): SnapCandidate | null {
    if (!this.engine) return null;
    const room=this.screen==='studio'?roomPreset(this.studioDesign?.tags):undefined;
    if(room&&isRoomKit(componentId)){
      const p=roomPiecePose(componentId,Math.round(hitGrid[0]),Math.round(hitGrid[2]),this.studioDrag?.orig.orientation??((this.rotationOffset%roomOrientationCount(componentId)+roomOrientationCount(componentId))%roomOrientationCount(componentId)),this.engine.pieces,room);
      if(roomPlacementError(p,this.engine.pieces,this.engine.grid,room))return null;
      const check=this.engine.check(p);
      if(!check.ok||!check.placement)return null;
      return {placement:check.placement,key:keyOfCanonical(check.placement),focus:check.placement.anchor,kind:'ground',mates:0,targetMatch:false};
    }
    const base = this.engine.pickCandidate(componentId, hitGrid);
    if (!base) return null;
    if (!this.rotationOffset) return base;
    const all = this.engine.getCandidates(componentId);
    const same = all.filter(
      (c) =>
        c.placement.anchor[0] === base.placement.anchor[0] &&
        c.placement.anchor[1] === base.placement.anchor[1] &&
        c.placement.anchor[2] === base.placement.anchor[2],
    );
    if (same.length <= 1) return base;
    const idx = same.findIndex((c) => c.key === base.key);
    return same[(((idx + this.rotationOffset) % same.length) + same.length) % same.length] ?? base;
  }

  private hitAt(clientX: number, clientY: number): { hit: RayHit | null; hitGrid: Vec3 | null } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { hit: null, hitGrid: null };
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    if (nx < -1.05 || nx > 1.05 || ny < -1.05 || ny > 1.05) return { hit: null, hitGrid: null };
    const hit = this.scene.raycast(nx, ny);
    const roomComp=this.studioDrag?.compId??this.selectedComponent;
    if(this.screen==='studio'&&roomPreset(this.studioDesign?.tags)&&roomComp&&isRoomKit(roomComp)){
      const activeRoom=roomPreset(this.studioDesign?.tags);
      for(const height of roomTargetHeights(roomComp,this.engine?.pieces??[],activeRoom)){
        const pt=this.scene.raycastRoomLevel(nx,ny,height);
        if(!pt)continue;
        const orientation=this.studioDrag?.orig.orientation??((this.rotationOffset%roomOrientationCount(roomComp)+roomOrientationCount(roomComp))%roomOrientationCount(roomComp));
        const pose=roomPiecePose(roomComp,Math.round(pt.x/.5),Math.round(pt.z/.5),orientation,this.engine?.pieces??[],activeRoom);
        if(pose.anchor[1]*.5===height)return {hit:hit??{kind:'floor',point:pt},hitGrid:[pt.x/.5,pt.y/.5,pt.z/.5]};
      }
    }
    if (!hit) return { hit: null, hitGrid: null };
    return { hit, hitGrid: [hit.point.x / 0.5, hit.point.y / 0.5, hit.point.z / 0.5] };
  }

  private updatePreviewAt(clientX: number, clientY: number): void {
    if (!this.engine || this.screen === 'hub' || this.blueprintOpen) return;
    if (!this.selectedComponent || this.phase === 'result' || this.phase === 'preview') {
      if (this.previewCandidate) {
        this.previewCandidate = null;
        this.scene.setPreview(null);
      }
      return;
    }
    const { hit, hitGrid } = this.hitAt(clientX, clientY);
    if (!hit || !hitGrid) {
      this.previewCandidate = null;
      this.scene.setPreview(null);
      return;
    }
    const cand = this.chooseCandidate(this.selectedComponent, hitGrid);
    this.previewCandidate = cand;
    this.scene.setPreview(cand ? cand.placement : null, true);
  }

  private handleTap(clientX: number, clientY: number): void {
    if (this.blueprintOpen || this.importEl.hidden === false) return;
    if (!this.engine) return;
    const { hit, hitGrid } = this.hitAt(clientX, clientY);

    if (this.screen === 'play') {
      if (this.phase === 'result' || this.phase === 'preview') return;

      if (this.removeMode) {
        if (hit && hit.kind === 'placed' && hit.pieceKey) {
          const res = this.engine.remove(hit.pieceKey);
          if (res.ok) {
            this.sfx('pickup');
            this.afterPlayMutation('remove');
          }
        } else if (hit && hitGrid) {
          this.showToast('Tap a placed part to remove it.', 'info', 2);
        }
        return;
      }

      if (this.selectedComponent) {
        if (!hit || !hitGrid) return;
        const cand = this.chooseCandidate(this.selectedComponent, hitGrid);
        if (cand) {
          this.attemptPlace(cand.placement);
        } else {
          this.failPlacementFeedback(this.selectedComponent, hitGrid);
        }
        return;
      }

      if (hit && hit.kind === 'ghost' && hit.targetKey) {
        const compId = hit.targetKey.split('@')[0];
        this.selectComponent(compId);
        this.hover = { x: clientX, y: clientY };
        this.updatePreviewAt(clientX, clientY);
        const comp = getComponent(compId);
        this.showBanner(`Blueprint calls for ${comp?.name ?? 'a part'} — tap the same spot again to snap it in.`, 'hint', 3.5);
        return;
      }

      if (hit && hit.kind === 'placed' && hit.pieceKey) {
        const comp = getComponent(hit.pieceKey.split('@')[0]);
        this.showToast(`${comp?.name ?? 'Part'} placed. Pick a part to build, or switch Remove to take it off.`, 'info', 2.2);
        return;
      }

      if (hit && hit.kind === 'floor' && hitGrid) {
        if (this.engine.pieces.length === 0) {
          this.showBanner('Start with a base plate or tower mast: open Supports and pick one, then tap the ground.', 'info', 4.5);
          this.paletteGroup = 'support';
          this.paletteOpen = true;
          this.renderPalette();
        } else {
          this.showBanner('Pick a part from the palette first. Blue ghost parts show what the blueprint still needs.', 'info', 3.2);
        }
      }
      return;
    }

    if (this.screen === 'studio') {
      // With a part selected, try to place; otherwise tap selects a piece.
      if (this.selectedComponent && hit && hitGrid) {
        const cand = this.chooseCandidate(this.selectedComponent, hitGrid);
        if (cand) {
          this.attemptPlace(cand.placement);
          return;
        }
        const room=roomPreset(this.studioDesign?.tags);
        if(room&&isRoomKit(this.selectedComponent)){
          this.showToast(roomPlacementError(roomPiecePose(this.selectedComponent,Math.round(hitGrid[0]),Math.round(hitGrid[2]),(this.rotationOffset%roomOrientationCount(this.selectedComponent)+roomOrientationCount(this.selectedComponent))%roomOrientationCount(this.selectedComponent),this.engine.pieces,room),this.engine.pieces,this.engine.grid,room)??'That position is unavailable.','info',2.4);
          return;
        }
      }
      if (hit && hit.kind === 'placed' && hit.pieceKey) {
        this.selectStudioPiece(hit.pieceKey);
        return;
      }
      if (hit && hit.kind === 'floor') {
        this.selectStudioPiece(null);
        return;
      }
      if (this.selectedComponent && hit && hitGrid) {
        this.failPlacementFeedback(this.selectedComponent, hitGrid);
      }
    }
  }

  private failPlacementFeedback(componentId: string, hitGrid: Vec3): void {
    if (!this.engine) return;
    const message = this.engine.explainNoPlacement(componentId, hitGrid);
    if (this.screen === 'play' && this.cfg && this.cfg.mode !== 'free') {
      this.stats.errors += 1;
      this.updateHud(true);
    }
    this.showToast(message, 'error', 3.4);
    this.sfx('invalid');
    if (this.screen === 'play' && /spigot|coupler|junction|truss end|ends still need/i.test(message)) this.sayCues(['truss.join']);
  }

  /** Core placement used by UI taps and debug helpers. */
  private attemptPlace(placement: PlacedPiece): boolean {
    if (!this.engine) return false;
    const res = this.engine.place(placement);
    if (!res.ok) {
      this.showToast(issueText(res.issues), 'error', 3.2);
      this.sfx('invalid');
      if (this.screen === 'play' && this.cfg && this.cfg.mode !== 'free') {
        this.stats.errors += 1;
        this.updateHud(true);
      }
      return false;
    }
    if (this.screen === 'studio') {
      this.playBuildImpact(res.piece ?? placement);
      this.roomCue('gaffer.v3.blueprint.snap');
      this.studioSelectedKey = null;
      this.afterStudioMutation();
    } else {
      if (res.piece) this.playTrussPlaced(res.piece);
      this.afterPlayMutation('place');
    }
    return true;
  }

  private useHint(): void {
    if (this.screen !== 'play' || !this.cfg || !this.engine || this.phase === 'result' || this.phase === 'preview') return;
    if (this.cfg.mode === 'free') {
      void this.saveFreeBuild();
      return;
    }
    if (this.cfg.mode === 'memory') {
      this.peekAtBlueprint();
      return;
    }
    const hint = computeHint(this.engine, this.cfg.target);
    if (hint.kind === 'none') {
      this.showToast(hint.message, 'info', 3.4);
      return;
    }
    this.stats.hints += 1;
    this.hint = hint;
    if (hint.kind === 'place') {
      this.scene.setSelection(null);
      this.scene.setHint(hint.piece);
    } else {
      this.scene.setHint(null);
      this.scene.setSelection(hint.key);
    }
    this.showBanner(`Hint: ${hint.message}`, 'hint', 5.5);
    this.sfx('tip');
    this.sayCues(['truss.hint']);
    this.updateHud(true);
    this.updateToolbarState();
  }

  private peekAtBlueprint(): void {
    if (!this.cfg || !this.engine || this.phase === 'result' || this.phase === 'preview') return;
    if (this.peekRemaining > 0) return;
    this.stats.peeks += 1;
    this.peekRemaining = 2.8;
    this.scene.setGhost(this.cfg.target, { visible: true, strong: true });
    this.showBanner('Peeking at the blueprint for 2.8 seconds. This costs a peek.', 'hint', 2.8);
    this.sfx('tip');
    this.updateHud(true);
  }

  private toggleGhost(): void {
    if (!this.cfg || this.cfg.mode === 'memory' || this.cfg.mode === 'free') return;
    this.ghostEnabled = !this.ghostEnabled;
    this.renderTopbar();
    this.syncSceneForPlay();
    this.sfx('click');
  }

  private toggleRemoveMode(): void {
    if (this.screen !== 'play' || this.phase === 'result' || !this.cfg || this.cfg.mode === 'free') return;
    this.removeMode = !this.removeMode;
    if (this.removeMode) {
      this.selectedComponent = null;
      this.rotationOffset = 0;
      this.scene.setPreview(null);
      this.previewCandidate = null;
      this.renderPalette();
      this.showBanner('Remove mode: tap a placed part to take it off the rig. Tap Remove again to build.', 'info', 3.6);
    } else {
      this.clearBanner();
    }
    this.updateToolbarState();
    this.sfx('click');
  }

  private doUndo(): void {
    if (!this.engine || this.phase === 'result') return;
    if (this.engine.undo()) {
      this.sfx('undo');
      this.hint = null;
      this.scene.setHint(null);
      if (this.screen === 'studio'){this.roomCue('gaffer.v3.blueprint.undo');this.afterStudioMutation();}
      else this.afterPlayMutation('undo');
    }
  }

  private doRedo(): void {
    if (!this.engine || this.phase === 'result') return;
    if (this.engine.redo()) {
      this.sfx('rotate');
      this.hint = null;
      this.scene.setHint(null);
      if (this.screen === 'studio') this.afterStudioMutation();
      else this.afterPlayMutation('redo');
    }
  }

  private doRotate(dir: 1 | -1): void {
    if (!this.engine || this.phase === 'result') return;
    if (this.screen === 'studio') {
      if (this.studioSelectedKey) {
        this.rotateStudioSelection(dir);
        return;
      }
      this.rotatePreviewDirection(dir);
      return;
    }
    this.rotatePreviewDirection(dir);
  }

  private rotatePreviewDirection(dir: 1 | -1): void {
    if (!this.engine || this.phase === 'preview' || this.phase === 'result') return;
    if (!this.selectedComponent) {
      this.showToast('Pick a part first, then use Turn L / Turn R to rotate the snap preview.', 'info', 2.6);
      this.sfx('click');
      return;
    }
    if(this.screen==='studio'&&roomPreset(this.studioDesign?.tags)&&isRoomKit(this.selectedComponent)){
      this.rotationOffset+=dir;this.sfx('rotate');
      const anchor=this.previewCandidate?.placement.anchor;
      if(anchor){const next=this.chooseCandidate(this.selectedComponent,anchor);this.previewCandidate=next;this.scene.setPreview(next?.placement??null,Boolean(next));}
      return;
    }
    const all = this.engine.getCandidates(this.selectedComponent);
    // Prefer cycling candidates anchored where the preview currently is.
    const anchor = this.previewCandidate?.placement.anchor ?? null;
    if (anchor) {
      const same = all.filter((c) => c.placement.anchor[0] === anchor[0] && c.placement.anchor[1] === anchor[1] && c.placement.anchor[2] === anchor[2]);
      if (same.length > 1) {
        const idx = Math.max(0, same.findIndex((c) => c.key === this.previewCandidate?.key));
        const next = same[(((idx + dir) % same.length) + same.length) % same.length];
        this.previewCandidate = next;
        this.scene.setPreview(next.placement, true);
        this.rotationOffset = 0;
        this.sfx('rotate');
        return;
      }
    }
    this.rotationOffset += dir;
    this.sfx('rotate');
    if (this.hover && this.screen === 'play') {
      this.updatePreviewAt(this.hover.x, this.hover.y);
    } else if (this.previewCandidate) {
      this.updatePreviewAt(
        this.canvas.getBoundingClientRect().left + this.canvas.getBoundingClientRect().width / 2,
        this.canvas.getBoundingClientRect().top + this.canvas.getBoundingClientRect().height / 2,
      );
    } else {
      this.showBanner(dir > 0 ? 'Rotation turned clockwise — tap the rig where the part should snap.' : 'Rotation turned anticlockwise — tap the rig where the part should snap.', 'info', 2.6);
    }
  }

  private doReset(): void {
    if (this.screen !== 'play' || !this.cfg || !this.engine || this.phase === 'result') return;
    this.engine.reset();
    this.stats = emptyRunStats(this.cfg.timeLimitSec);
    this.phase = this.cfg.previewSec > 0 ? 'preview' : 'playing';
    this.memoryPreviewRemaining = this.cfg.previewSec;
    this.peekRemaining = 0;
    this.getoutReady = false;
    this.lowTimeWarned = false;
    this.hint = null;
    this.rotationOffset = 0;
    this.removeMode = false;
    this.selectedComponent = null;
    this.previewCandidate = null;
    this.lastTimerShown = '';
    this.lastProgressShown = '';
    this.scene.stopCelebration();
    this.scene.setSelection(null);
    this.scene.setHint(null);
    this.scene.setPreview(null);
    this.clearBanner();
    this.syncSceneForPlay();
    this.ensurePaletteGroup();
    this.renderPalette();
    this.updateHud(true);
    this.updateToolbarState();
    this.sfx('undo');
    if (this.phase === 'preview') this.showBanner(`Study the blueprint for ${Math.ceil(this.cfg.previewSec)} seconds — it disappears when the timer ends.`, 'info', this.cfg.previewSec + 0.5);
  }

  /* ====================================================================== */
  /* Blueprint viewer                                                       */
  /* ====================================================================== */

  private openBlueprint(initial?: { view?: ViewId }): void {
    if (this.blueprintOpen || this.screen === 'hub' || !this.engine) return;
    let pieces: PlacedPiece[];
    let title: string;
    if (this.screen === 'play') {
      if (!this.cfg || !this.cfg.target.length) {
        this.showToast('Free Build has no blueprint target — save your rig to Studio to preview it.', 'info', 3);
        return;
      }
      if (this.cfg.mode === 'memory') {
        this.showToast('Memory Build has no blueprint viewer — use Peek instead.', 'info', 3);
        return;
      }
      if (this.phase !== 'playing' && this.phase !== 'preview') return;
      pieces = this.cfg.target;
      title = this.cfg.mode === 'daily' ? `Daily Blueprint · ${this.cfg.level.name.replace('Daily Blueprint · ', '')}` : this.cfg.level.name;
      this.bpOrigin = 'play';
    } else {
      if (!this.studioDesign) return;
      pieces = this.studioDesign.pieces;
      title = this.studioDesign.name;
      this.bpOrigin = 'studio';
    }
    this.bpFromPhase = this.phase;
    this.bpPieces = normalizedPieces(pieces);
    this.bpTitle = title;
    this.bpView = initial?.view ?? 'iso';
    this.bpDisplay = 'colour';
    this.bpExplode = 0;
    this.bpLabels = true;
    this.bpDims = true;
    this.bpDrawings = this.isWide();
    this.bpAutoRotate = false;
    this.blueprintOpen = true;

    this.previewCandidate = null;
    this.scene.setPreview(null);
    this.scene.setHint(null);
    this.scene.setSelection(null);
    this.scene.setExplode(0);
    this.scene.setViewHost('viewer');
    this.scene.setVisibility({ placed: false, ghost: false, target: false });
    this.scene.setTarget(this.bpPieces, false);
    this.scene.setGhost(this.bpPieces, { visible: false, strong: true });
    if(this.bpOrigin==='studio'&&roomPreset(this.studioDesign?.tags)&&this.studioDesign)this.scene.fitRoom(this.studioDesign.grid);else this.scene.fit(this.bpPieces);
    this.applyBlueprintDisplay();
    this.scene.setView(this.bpView);
    this.scene.setAutoRotate(false);
    this.applyScreenVisibility();
    this.renderTopbar();
    this.renderViewer();
    this.sfx('click');
  }

  private applyBlueprintDisplay(): void {
    const colour = this.bpDisplay === 'colour';
    this.scene.setVisibility({ placed: false });
    this.scene.setTarget(this.bpPieces, colour);
    this.scene.setGhost(this.bpPieces, { visible: !colour, strong: true });
  }

  private closeBlueprint(): void {
    if (!this.blueprintOpen) return;
    this.blueprintOpen = false;
    this.viewerResizeObserver?.disconnect();
    this.scene.setAutoRotate(false);
    this.scene.setExplode(0);
    this.scene.setTarget([], false);
    this.scene.setGhost([], { visible: false });
    this.scene.setViewHost('play');
    if (this.screen === 'studio' && this.studioDesign) {
      this.phase = 'playing';
      this.scene.setTheme(this.studioDesign.theme);
      this.scene.setPlaced(this.engine?.pieces ?? []);
      this.scene.setVisibility({ placed: true, ghost: false, target: false });
      if(roomPreset(this.studioDesign.tags))this.scene.fitRoom(this.studioDesign.grid);else this.scene.fit(this.engine?.pieces.length ? this.engine.pieces : []);
      this.scene.setView('iso');
      this.scene.setSelection(this.studioSelectedKey);
      this.applyScreenVisibility();
      this.renderTopbar();
      this.renderToolbar();
      this.renderPalette();
      this.renderStudio();
    } else if (this.screen === 'play' && this.cfg && this.engine) {
      this.phase = this.bpFromPhase;
      this.scene.setTheme(this.cfg.level.theme);
      this.scene.setPlaced(this.engine.pieces);
      this.scene.fit(this.cfg.target.length ? this.cfg.target : this.engine.pieces);
      this.scene.setView('iso');
      this.applyScreenVisibility();
      this.renderTopbar();
      this.renderToolbar();
      this.renderPalette();
      this.syncSceneForPlay();
      this.updateHud(true);
      if (this.phase === 'preview') {
        this.memoryPreviewRemaining = Math.max(1.2, this.memoryPreviewRemaining);
        this.showBanner(`Study the blueprint for ${Math.ceil(this.memoryPreviewRemaining)} seconds — it disappears when the timer ends.`, 'info', this.memoryPreviewRemaining + 0.5);
      }
    } else {
      this.showHub();
    }
    this.sfx('click');
  }

  private setViewerView(view: ViewId): void {
    this.bpView = view;
    this.scene.setView(view);
    this.scene.setAutoRotate(this.bpAutoRotate && view === 'iso');
    this.renderViewer();
  }

  private setViewerDisplay(display: 'colour' | 'ghost'): void {
    this.bpDisplay = display;
    this.applyBlueprintDisplay();
    this.renderViewer();
    this.sfx('click');
  }

  private viewerResetCamera(): void {
    this.scene.resetCamera();
    this.scene.setAutoRotate(this.bpAutoRotate && this.bpView === 'iso');
    this.sfx('click');
  }

  private renderViewer(): void {
    if (!this.blueprintOpen) return;
    const controlScroll = this.viewerEl.querySelector('.tm-viewer-controls')?.scrollTop ?? 0;
    const dims = dimensionsOf(this.bpPieces);
    const summary = equipmentSummary(this.bpPieces);
    const svg = drawingSvg(this.bpPieces, this.bpView, {
      title: this.bpTitle,
      subtitle: `${VIEW_LABELS[this.bpView]}${this.bpView === 'iso' ? '' : ' elevation'}`,
      labels: this.bpLabels,
      dimensions: this.bpDims,
      width: 720,
      height: 520,
    });
    const equips = summary.lines
      .map((l) => `<li><span>${String(l.quantity).padStart(2, '0')} × ${esc(l.name)}</span><em>${l.totalWeightKg.toFixed(1)} kg</em></li>`)
      .join('');
    const viewBtn = (v: ViewId) =>
      `<button class="tm-segbtn ${this.bpView === v ? 'is-active' : ''}" data-action="viewer-view-${v}" data-testid="truss-viewer-view-${v}" aria-pressed="${this.bpView === v}">${VIEW_LABELS[v]}</button>`;

    this.viewerEl.innerHTML = `
      <div class="tm-viewer-top">
        <div class="tm-viewer-title">
          <span class="tm-eyebrow">BLUEPRINT VIEWER</span>
          <h2>${esc(this.bpTitle)}</h2>
          <div class="tm-viewer-dims"><span>W ${dims.widthM.toFixed(1)} m</span><span>D ${dims.depthM.toFixed(1)} m</span><span>H ${dims.heightM.toFixed(1)} m</span><span>${summary.pieces} parts</span><span>${summary.totalWeightKg.toFixed(1)} kg</span></div>
        </div>
        <div class="tm-viewer-controls">
          <div class="tm-seg" role="group" aria-label="Display style">
            <button class="tm-segbtn ${this.bpDisplay === 'colour' ? 'is-active' : ''}" data-action="viewer-display-colour" data-testid="truss-viewer-colour" aria-pressed="${this.bpDisplay === 'colour'}">🎨 Full colour</button>
            <button class="tm-segbtn ${this.bpDisplay === 'ghost' ? 'is-active' : ''}" data-action="viewer-display-ghost" data-testid="truss-viewer-ghost" aria-pressed="${this.bpDisplay === 'ghost'}">◈ Ghost</button>
          </div>
          <div class="tm-seg" role="group" aria-label="View">
            ${viewBtn('iso')}${viewBtn('front')}${viewBtn('side')}${viewBtn('plan')}
          </div>
          <label class="tm-viewer-slider">
            <span>Exploded <em id="tm-viewer-explode-val">${Math.round(this.bpExplode * 100)}%</em></span>
            <input type="range" id="tm-viewer-explode" data-testid="truss-viewer-explode" min="0" max="100" step="5" value="${Math.round(this.bpExplode * 100)}" aria-label="Exploded view amount" />
          </label>
          <div class="tm-viewer-toggles">
            <button class="tm-togglebtn ${this.bpLabels ? 'is-on' : ''}" data-action="viewer-labels" data-testid="truss-viewer-labels" aria-pressed="${this.bpLabels}">Labels</button>
            <button class="tm-togglebtn ${this.bpDims ? 'is-on' : ''}" data-action="viewer-dims" data-testid="truss-viewer-dims" aria-pressed="${this.bpDims}">Dimensions</button>
            <button class="tm-togglebtn ${this.bpDrawings ? 'is-on' : ''}" data-action="viewer-drawings" data-testid="truss-viewer-drawings-toggle" aria-pressed="${this.bpDrawings}">📐 Drawing</button>
            <button class="tm-togglebtn ${this.bpAutoRotate ? 'is-on' : ''}" data-action="viewer-autorotate" data-testid="truss-viewer-autorotate" aria-pressed="${this.bpAutoRotate}">↻ Spin</button>
            <button class="tm-togglebtn" data-action="viewer-zoom-out" data-testid="truss-viewer-zoom-out" aria-label="Zoom out">−</button>
            <button class="tm-togglebtn" data-action="viewer-zoom-in" data-testid="truss-viewer-zoom-in" aria-label="Zoom in">＋</button>
            <button class="tm-togglebtn" data-action="viewer-reset" data-testid="truss-viewer-reset">Reset</button>
            <button class="tm-togglebtn" data-action="viewer-fullscreen" data-testid="truss-viewer-fullscreen">⛶ Full screen</button>
            <button class="tm-togglebtn tm-togglebtn-close" data-action="viewer-close" data-testid="truss-viewer-close-bottom">✕ Close</button>
          </div>
        </div>
      </div>
      <div class="tm-viewer-body">
        <div class="tm-viewer-stage">
          <div class="tm-viewer-hint">Drag to ${this.scene.getCameraDebug().ortho ? 'pan' : 'orbit'} · scroll or pinch to zoom · ${this.bpDisplay === 'ghost' ? 'ghost overlay' : 'full colour reference'}${this.bpExplode > 0 ? ` · exploded ${Math.round(this.bpExplode * 100)}%` : ''}</div>
        </div>
        <aside class="tm-viewer-drawing ${this.bpDrawings ? '' : 'is-hidden'}" data-testid="truss-viewer-drawings">
          <div class="tm-drawing-head">
            <span class="tm-eyebrow">DRAWING · ${VIEW_LABELS[this.bpView].toUpperCase()}</span>
            <div class="tm-drawing-downloads">
              <button class="tm-linkbtn" data-action="viewer-download-svg" data-testid="truss-viewer-download-svg">⇩ ${VIEW_LABELS[this.bpView]} SVG</button>
              <button class="tm-linkbtn" data-action="viewer-download-sheet" data-testid="truss-viewer-download-sheet">⇩ Sheet</button>
            </div>
          </div>
          <div class="tm-drawing-svg" id="tm-viewer-drawing" data-testid="truss-viewer-drawing">${svg}</div>
          <div class="tm-viewer-equipment">
            <div class="tm-viewer-equipment-head"><span class="tm-eyebrow">EQUIPMENT LIST</span><span>${summary.pieces} parts · ${summary.totalWeightKg.toFixed(1)} kg${summary.ballastKg ? ` · ${summary.ballastKg} kg ballast` : ''}</span></div>
            <ul>${equips || '<li><span>Empty rig</span><em>0 kg</em></li>'}</ul>
            <p class="tm-viewer-note">Lights ${summary.lights} · LED panels ${summary.leds} · hoops ${summary.hoops} · clamps ${summary.clamps} · braces ${summary.braces}. Generated from the same target data as the 3D rig.</p>
          </div>
        </aside>
      </div>`;
    this.viewerEl.querySelector('.tm-viewer-controls')?.scrollTo({ top: controlScroll });
    this.viewerResizeObserver?.disconnect();
    const stage = this.viewerEl.querySelector('.tm-viewer-stage');
    if (stage && typeof ResizeObserver !== 'undefined') {
      this.viewerResizeObserver ??= new ResizeObserver(() => this.syncViewerFrame());
      this.viewerResizeObserver.observe(stage);
    }
    this.syncViewerFrame();
  }

  private downloadText(filename: string, text: string, mime: string): void {
    try {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.showToast(`Downloaded ${filename}`, 'success', 2.2);
    } catch {
      this.showToast('Download is not available in this browser.', 'error', 3);
    }
  }

  /* ====================================================================== */
  /* Blueprint Studio                                                       */
  /* ====================================================================== */

  /** Open a separate draft, with no more stock than the checked delivery. */
  openDeliveredStudio(name:string,stock:Record<string,number>):void{
    this.openStudio();
    const design=createDesign({existingIds:this.studioDesigns.map(d=>d.id),name:(name+' · Delivered kit').slice(0,60),description:'Only the kit that came off the truck.',theme:'warehouse',deliveryStock:stock,now:this.nowFn().getTime()});
    this.studioDirty=true;this.studioCollapsed=true;this.paletteOpen=true;this.loadStudioDesign(design);this.renderPalette();this.renderToolbar();this.renderStudio();this.updateStudioTitle();
    this.showToast('Delivered kit only. Save the build to keep the stock limits.', 'success',4);
  }
  private openStudio(designId?: string | null): void {
    this.gafferTimer = 0;
    this.gafferEl.classList.remove('is-visible');
    this.scene.stopCelebration();
    this.blueprintOpen = false;
    this.screen = 'studio';
    this.audio.setMusicCue('menu');
    this.stopTrussSceneAudio();
    this.cfg = null;
    this.phase = 'playing';
    this.lastResult = null;
    this.selectedComponent = null;
    this.removeMode = false;
    this.rotationOffset = 0;
    this.previewCandidate = null;
    this.hint = null;
    this.studioDrag = null;
    this.studioDragPending = null;
    this.studioSelectedKey = null;
    this.progress = loadProgress(this.storage);
    this.studioDesigns = loadDesigns(this.storage);

    let design: DesignDef | undefined;
    if (designId) design = this.studioDesigns.find((d) => d.id === designId);
    if (!design && !designId && this.studioDirty && this.studioDesign) design = this.studioDesign;
    if (!design) design = this.studioDesigns[0];
    if (!design) {
      design = starterDesign([], this.nowFn().getTime());
      this.studioDirty = true;
    } else if (design !== this.studioDesign || !this.studioDirty) {
      this.studioDirty = false;
    }
    this.studioLibraryOpen = false;
    this.studioCollapsed = Boolean(roomPreset(design.tags));
    this.loadStudioDesign(design);
    this.applyScreenVisibility();
    this.renderTopbar();
    this.renderToolbar();
    this.ensurePaletteGroup();
    this.renderPalette();
    this.renderStudio();
    this.sfx('click');
  }

  private loadStudioDesign(design: DesignDef): void {
    this.roomFilmPanel?.remove();this.roomFilmPanel=null;
    this.studioDesign = cloneDesign(design);
    this.studioSelectedKey = null;
    this.selectedComponent = null;
    this.rotationOffset = 0;
    this.removeMode = false;
    this.previewCandidate = null;
    this.hint = null;
    this.studioDrag = null;
    this.studioDragPending = null;
    this.engine = new ConstructionEngine({ grid: design.grid, initialPieces: design.pieces, stock: remainingDeliveryStock(design) });
    if (this.studioDirty === false) this.studioDirty = false;
    this.paletteGroup = design.pieces.length === 0 ? 'support' : this.paletteGroup;
    if (this.screen !== 'studio') return;
    this.scene.setViewHost('play');
    this.scene.setTheme(design.theme);
    const room=roomPreset(design.tags);
    this.scene.setRoom(room?design.grid:null,room?.aisle,room?.id);this.roomShow=false;
    this.roomFilmEvent=design.name;this.roomFilmVenue=room?.label??'';this.roomFilm=null;this.roomFilmStatus='';this.roomFilmOpen=false;
    this.root.classList.toggle('tm-room-mode',Boolean(room));
    if(room)this.paletteGroup='room';
    this.scene.setExplode(0);
    this.scene.setAutoRotate(false);
    this.scene.setTarget([], false);
    this.scene.setGhost([], { visible: false });
    this.scene.setHint(null);
    this.scene.setPreview(null);
    this.scene.setSelection(null);
    this.scene.setVisibility({ placed: true, ghost: false, target: false });
    this.scene.setPlaced(this.engine.pieces);
    if(room)this.scene.fitRoom(design.grid);else this.scene.fit(design.pieces.length ? design.pieces : []);
    this.scene.setView('iso');
    const wasDirty=this.studioDirty;
    this.afterStudioMutation(false);
    this.studioDirty=wasDirty;
  }

  private currentDesign(): DesignDef | null {
    if (!this.studioDesign || !this.engine) return null;
    return {
      ...this.studioDesign,
      grid: { ...this.studioDesign.grid },
      pieces: clonePieces(this.engine.pieces),
      updatedAt: this.studioDirty ? this.nowFn().getTime() : this.studioDesign.updatedAt,
    };
  }

  private afterStudioMutation(render = true): void {
    if (!this.studioDesign || !this.engine) return;
    if(this.roomShow){this.scene.setRoomShow(false,[]);this.roomShow=false;}
    this.studioDesign.pieces = clonePieces(this.engine.pieces);
    this.studioDirty = true;
    if (this.studioSelectedKey && !this.engine.pieces.some((p) => keyOfCanonical(p) === this.studioSelectedKey)) {
      this.studioSelectedKey = null;
    }
    this.scene.setPlaced(this.engine.pieces);
    this.scene.setSelection(this.studioSelectedKey);
    this.scene.setPreview(null);
    this.previewCandidate = null;
    this.ensurePaletteGroup();
    if (render) {
      this.renderPalette();
      this.renderToolbar();
      this.renderStudio();
      this.updateStudioTitle();
    }
  }

  private updateStudioTitle(): void {
    const el = this.root.querySelector<HTMLElement>('[data-testid="truss-studio-topname"]');
    if (el) el.textContent = this.studioDesign?.name ?? 'New design';
  }

  private selectStudioPiece(key: string | null): void {
    if (this.studioSelectedKey === key) return;
    this.studioSelectedKey = key;
    this.scene.setSelection(key);
    this.renderStudio();
    this.updateToolbarState();
    if (key) this.sfx('select');
  }

  private renderStudio(): void {
    if (this.screen !== 'studio' || !this.studioDesign || !this.engine) return;
    const d = this.currentDesign()!;
    const room=roomPreset(d.tags);
    const validation = validateDesign(d);
    const eq = equipmentList(d.pieces);
    const dims = dimensionsOf(d.pieces);
    const eqHtml = eq.length
      ? eq.map((l) => `<li><span><strong>${String(l.quantity).padStart(2, '0')} ×</strong> ${esc(l.name)}</span><em>${l.totalWeightKg.toFixed(1)} kg</em></li>`).join('')
      : '<li class="tm-equipment-empty"><span>No parts yet — add a base plate to start.</span></li>';
    const selPiece = this.studioSelectedKey ? this.engine.pieces.find((p) => keyOfCanonical(p) === this.studioSelectedKey) : undefined;
    const selComp = selPiece ? getComponent(selPiece.componentId) : undefined;
    const errors = validation.errors;
    const errHtml = errors.length
      ? `<ul class="tm-val-errors">${errors.slice(0, 5).map((e) => `<li>${esc(e)}</li>`).join('')}${errors.length > 5 ? `<li>…and ${errors.length - 5} more</li>` : ''}</ul>`
      : `<p class="tm-val-ok">${room?'✓ Room layout ready to preview.':'✓ Stands up and connects — ready to build.'}</p>`;
    const libHtml = this.studioDesigns
      .map((saved) => {
        const st = (() => {
          try {
            const v = validateDesign(saved);
            return v.ok ? 'valid' : 'draft';
          } catch {
            return 'draft';
          }
        })();
        return `<li class="${saved.id === this.studioDesign?.id ? 'is-current' : ''}">
            <button class="tm-lib-open" data-action="studio-open-design" data-design="${esc(saved.id)}" data-testid="truss-studio-open-${esc(saved.id)}"><strong>${esc(saved.name)}</strong><small>${saved.pieces.length} parts · ${st} · ${new Date(saved.updatedAt).toLocaleDateString()}</small></button>
            <button class="tm-lib-del" data-action="studio-delete-design" data-design="${esc(saved.id)}" title="Delete saved design" aria-label="Delete saved design ${esc(saved.name)}">✕</button>
          </li>`;
      })
      .join('');

    this.studioEl.classList.toggle('is-collapsed', this.studioCollapsed);
    this.studioEl.innerHTML = `
      <div class="tm-studio-head">
        <button class="tm-studio-toggle" data-action="studio-toggle" data-testid="truss-studio-toggle" aria-expanded="${!this.studioCollapsed}">
          <span class="tm-studio-mark" aria-hidden="true">✏️</span>
          <span class="tm-studio-headtext"><strong>${room?'Room Blueprint':'Blueprint Studio'}</strong><small>${esc(d.name)} · ${d.pieces.length} parts</small></span>
          <span class="tm-studio-dirty ${this.studioDirty ? 'is-dirty' : ''}">${this.studioDirty ? '● Unsaved' : '✓ Saved'}</span>
          <span class="tm-palette-chev" aria-hidden="true">${this.studioCollapsed ? '▴' : '▾'}</span>
        </button>
        ${stepsHtml(d, this.triedNow(), 'data-action', 'blueprint')}
      </div>
      <div class="tm-studio-body" ${this.studioCollapsed ? 'hidden' : ''}>
        ${room?`<div class="tm-room-info" data-testid="truss-room-info"><strong>${room.label} · ${d.grid.width/2} × ${d.grid.depth/2} m</strong><small>${room.description} Marked paths stay clear. Kit-by-kit placement; this is not a real venue approval.</small></div>`:''}
        <div class="tm-studio-fields">
          <label class="tm-field tm-field-name"><span>Design name</span><input id="tm-design-name" data-testid="truss-studio-name" type="text" maxlength="60" value="${esc(d.name)}" autocomplete="off" spellcheck="false" /></label>
          <label class="tm-field tm-field-theme"><span>Theme</span>
            <select id="tm-design-theme" data-testid="truss-studio-theme">
              ${(Object.keys(THEME_LABELS) as StageTheme[]).map((t) => `<option value="${t}" ${d.theme === t ? 'selected' : ''}>${esc(THEME_LABELS[t])}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="tm-studio-actions tm-studio-actions-main">
          <button class="tm-btn tm-btn-primary tm-btn-sm" data-action="studio-save" data-testid="truss-studio-save">💾 Save</button>
          <button class="tm-btn tm-btn-sm" data-action="studio-preview" data-testid="truss-studio-preview">👁 Preview</button><button class="tm-btn tm-btn-sm" data-action="open-drawing-school" data-testid="truss-studio-drawing">📐 Draw in 2D</button>
          ${room?`<button class="tm-btn tm-btn-sm" data-action="studio-room-show" data-testid="truss-room-show" ${validation.ok&&roomHasLighting(d.pieces)?'':'disabled'}>${this.roomShow?'Return to work lights':'Room show preview'}</button>`:''}
        </div>
        <div class="tm-studio-actions tm-studio-actions-sub">
          <button class="tm-linkbtn" data-action="studio-room-picker" data-testid="truss-room-picker">＋ Room Blueprint</button>
          ${hasClubStarter(room)?'<button class="tm-linkbtn" data-action="studio-room-blank" data-testid="truss-room-blank">＋ Blank version of this room</button>':''}
          <button class="tm-linkbtn" data-action="studio-new" data-testid="truss-studio-new">＋ New</button>
          <button class="tm-linkbtn" data-action="studio-library" data-testid="truss-studio-library" aria-expanded="${this.studioLibraryOpen}">📚 Designs (${this.studioDesigns.length})</button>
          <button class="tm-linkbtn" data-action="studio-duplicate" data-testid="truss-studio-duplicate">⧉ Duplicate</button>
          <button class="tm-linkbtn" data-action="studio-delete" data-testid="truss-studio-delete">🗑 Delete</button>
          <button class="tm-linkbtn" data-action="studio-led-wall" data-testid="truss-studio-led-wall">▦ LED wall kit (8 cabinets)</button>
          <button class="tm-linkbtn" data-action="studio-pipe-drape-bay" data-testid="truss-studio-pipe-drape-bay">▥ Pipe &amp; drape bay (6 pieces)</button>
          <button class="tm-linkbtn" data-action="studio-more" data-testid="truss-studio-more" aria-expanded="${this.studioMoreOpen}">More ${this.studioMoreOpen ? '▴' : '▾'}</button>
          ${this.studioMoreOpen ? `<button class="tm-linkbtn" data-action="studio-import" data-testid="truss-studio-import">⇧ Import design</button>
          <button class="tm-linkbtn" data-action="studio-export-design" data-testid="truss-studio-export-design">⇩ Design file</button>
          <button class="tm-linkbtn" data-action="studio-export-level" data-testid="truss-studio-export-level">⇩ Level file</button>
          <button class="tm-linkbtn" data-action="studio-export-csv" data-testid="truss-studio-export-csv">⇩ Kit list</button>
          <button class="tm-linkbtn" data-action="studio-barrier-review" data-testid="truss-studio-barrier-review">Barrier kit review</button>` : ''}
        </div>
        ${room?`<details class="tm-room-film-form" ${this.roomFilmOpen?'open':''}><summary>Personalised aftermovie</summary><div class="tm-room-film-fields">
          <label>Event name<input id="tm-room-film-event" data-testid="truss-room-film-event" maxlength="70" value="${esc(this.roomFilmEvent)}" /></label>
          <label>Venue name<input id="tm-room-film-venue" data-testid="truss-room-film-venue" maxlength="70" value="${esc(this.roomFilmVenue)}" /></label>
          <label>Director shots<select id="tm-room-film-director" data-testid="truss-room-film-director"><option value="tour" ${this.roomFilmDirector==='tour'?'selected':''}>Fly-in · orbit · detail · reveal</option><option value="wide" ${this.roomFilmDirector==='wide'?'selected':''}>Fly-in · wide orbit · reveal</option><option value="details" ${this.roomFilmDirector==='details'?'selected':''}>Fly-in · detail · wide orbit</option></select></label>
          <small>Record the real room in a silent 10-second video with both names. Save the design first. Clips stay on this device.</small>
          <button class="tm-btn tm-btn-primary tm-btn-sm" data-action="studio-room-film-record" data-testid="truss-room-film-record" ${!this.studioDirty&&validation.ok&&afterfilmSupport().supported?'':'disabled'}>Record aftermovie</button>
          <button class="tm-btn tm-btn-sm" data-action="studio-room-film-read" data-testid="truss-room-film-read">Open saved clip</button>
          ${!afterfilmSupport().supported?`<small>${esc(afterfilmSupport().reason)}</small>`:''}
        </div></details>`:''}
        ${this.roomPickerOpen?`<div class="tm-room-presets">${ROOM_PRESETS.map(r=>`<button class="tm-btn tm-btn-sm" data-action="studio-room" data-room="${r.id}" data-testid="truss-room-${r.id}">${String(r.id)==='koko-theatre-2025'?`<img class="tm-lambden-card-thumb" src="${LAMBDEN_EXTERIOR_ART}" alt="" loading="lazy" decoding="async" />`:''}<strong>${r.label}</strong><small>${roomDimensionsLabel(r)}</small></button>`).join('')}</div>`:''}
        ${this.studioLibraryOpen ? `<div class="tm-studio-library" data-testid="truss-studio-library-list"><div class="tm-studio-library-head"><strong>Saved designs</strong><span>${this.studioDesigns.length} stored locally</span></div><ul>${libHtml || '<li class="tm-equipment-empty">No saved designs yet — hit Save to keep this one.</li>'}</ul></div>` : ''}
        <div class="tm-validation ${validation.ok ? 'is-ok' : 'is-bad'}" data-testid="truss-studio-validation" data-valid="${validation.ok}">
          <div class="tm-validation-head"><strong>${validation.ok ? '✓ Ready' : '● Needs attention'}</strong><span>${d.pieces.length} parts · ${dims.widthM.toFixed(1)} × ${dims.depthM.toFixed(1)} × ${dims.heightM.toFixed(1)} m · ${validation.summary.weightKg.toFixed(1)} kg</span></div>
          ${errHtml}
        </div>
        <div class="tm-studio-selected" data-testid="truss-studio-selected" data-selected="${selPiece ? '1' : '0'}">
          ${selPiece && selComp
            ? `<div><span class="tm-eyebrow">SELECTED · ${esc(selComp.name)}</span><small>Drag the part to move it · Turn to rotate · Delete to remove.</small></div>
               <div class="tm-studio-selected-actions">
                 <button class="tm-btn tm-btn-sm" data-action="studio-rotate-ccw" data-testid="truss-studio-rotate-ccw">⟲ Turn</button>
                 <button class="tm-btn tm-btn-sm" data-action="studio-rotate-cw" data-testid="truss-studio-rotate-cw">⟳ Turn</button>
                 <button class="tm-btn tm-btn-sm tm-btn-danger" data-action="studio-delete-selected" data-testid="truss-studio-delete-selected">⌫ Delete</button>
               </div>`
            : `<span class="tm-eyebrow">SELECT & MOVE</span><small>Pick a palette part and tap the grid to place it. Tap a placed part to select it, then drag to move or use Turn / Delete. Undo and Redo are on the toolbar.</small>`}
        </div>
        <div class="tm-equipment" data-testid="truss-studio-equipment">
          <div class="tm-equipment-head"><span class="tm-eyebrow">EQUIPMENT LIST</span><span>${eq.reduce((n, l) => n + l.quantity, 0)} parts · ${validation.summary.weightKg.toFixed(1)} kg</span></div>
          <ul>${eqHtml}</ul>
        </div>
      </div>`;
    this.syncRoomFrame();
  }

  private openDrawingSchool(): void {
    if (this.screen !== 'studio') this.openStudio();
    if (!this.engine || !this.studioDesign || this.drawingSchool) return;
    this.clearSelection();
    this.drawingSchool = new DrawingSchool({
      root: this.root, engine: () => this.engine!, design: () => this.currentDesign()!,
      place: p => this.attemptPlace(p), select: key => this.selectStudioPiece(key),
      rotate: () => this.rotateStudioSelection(1), remove: () => this.deleteStudioSelection(),
      undo: () => this.doUndo(), redo: () => this.doRedo(), save: () => this.studioSave(),
      rename: name => { if(!this.studioDesign)return; if(this.roomFilmEvent===this.studioDesign.name)this.roomFilmEvent=name;this.studioDesign.name=name;this.studioDirty=true;this.renderStudio();this.updateStudioTitle(); },
      annotate: notes => {if(!this.studioDesign)return;this.studioDesign.drawingNotes=notes.slice(0,1200);this.studioDirty=true;this.updateStudioTitle();},
      steps: () => stepsHtml(this.currentDesign()!, this.triedNow(), 'data-ds', 'drawing-step'),
      // The show is worth seeing in 3D; a list of faults is best read on the drawing.
      tryIt: () => { if (tryDesign(this.currentDesign()!).show) this.closeDrawingSchool(); this.studioTry(); },
      designIt: () => this.studioDesignAgain(), takeIt: () => this.studioTakeToEvent(),
      buildIt: () => { const why = whyNotBuild(this.currentDesign()!); if (!why) { this.closeDrawingSchool(); this.studioPlay(); } return why; },
      download: (f,d,m) => this.downloadText(f,d,m),
      close: () => this.closeDrawingSchool(),
    });
  }
  private closeDrawingSchool(): void {
    this.drawingSchool?.dispose(); this.drawingSchool=null;
    this.scene.setView('iso');
    this.root.querySelector<HTMLButtonElement>('[data-testid="truss-studio-drawing"]')?.focus();
  }

  private toggleRoomShow(): void {
    const d=this.currentDesign();
    if(d&&roomPreset(d.tags)&&validateDesign(d).ok&&roomHasLighting(d.pieces)){
      this.audio.stopVoice();this.roomShow=!this.roomShow;this.scene.setRoomShow(this.roomShow,d.pieces);
      if(hasClubStarter(roomPreset(d.tags))){this.paletteOpen=!this.roomShow;if(this.roomShow)this.scene.fitClubShow(d.grid);else this.scene.fitRoom(d.grid);}
      if(this.roomShow){const preset=roomPreset(d.tags);this.roomBrief(['retro','bagleys-main','bagleys-gold'].includes(clubProfile(preset)??'')?'gaffer.v3.contract.rave_reveal':isClubRoom(preset)?'gaffer.v3.club.modern_reveal':'gaffer.v3.room.preview');}this.studioCollapsed=true;this.renderStudio();this.renderPalette();
    }
  }
  private triedOf(d: DesignDef): string { return JSON.stringify([d.id, d.name, d.pieces]); }
  private triedNow(): BlueprintTry | null {
    const d = this.currentDesign();
    return d && this.tried?.of === this.triedOf(d) ? this.tried.result : null;
  }
  /** Step 2: does it stand, does it connect, and what does it look like lit? */
  private studioTry(): void {
    const d = this.currentDesign();
    if (this.screen !== 'studio' || !d || !this.engine) return;
    const result = tryDesign(d);
    this.tried = { of: this.triedOf(d), result };
    if (!result.ok && designKind(d) === 'rig') {
      // Point at the part that is wrong as well as naming the trouble.
      const placed = new Set(this.engine.pieces.map(keyOfCanonical));
      const fault = validateStructure(d.pieces, d.grid).issues.find((i) => i.severity === 'error' && i.pieceKey && placed.has(i.pieceKey));
      if (fault?.pieceKey) this.selectStudioPiece(fault.pieceKey);
    }
    // It passed, so clear the view to the rig; Design it brings the tools back.
    // A design with faults keeps them out: they are what puts it right.
    if (result.ok) { this.studioCollapsed = true; this.paletteOpen = false; }
    this.renderPalette();
    this.renderStudio();
    this.sfx(result.ok ? 'select' : 'invalid');
    if (!result.show) return;
    if (designKind(d) === 'room') { if (!this.roomShow) this.toggleRoomShow(); }
    else this.beginPowerOn(true, this.root.querySelector<HTMLElement>('[data-testid="blueprint-try"]') ?? undefined);
  }
  /** Save the design and carry it out to the player's own event. */
  private studioTakeToEvent(): void {
    if (!this.studioSave() || !this.studioDesign) return;
    this.options.onEvent?.(cloneDesign(this.studioDesign));
  }
  /** Step 1 again: work lights on, results put away. */
  private studioDesignAgain(): void {
    this.tried = null;
    if (this.roomShow) this.toggleRoomShow();
    this.studioCollapsed = false;
    this.paletteOpen = true;
    this.renderPalette();
    this.renderStudio();
  }

  private studioSave(): boolean {
    if (this.screen !== 'studio' || !this.studioDesign || !this.engine) return false;
    const design = this.currentDesign()!;
    const name = (design.name || '').trim();
    if (!name) {
      this.showToast('Give the design a name before saving.', 'error');
      return false;
    }
    design.name = name.slice(0, 60);
    design.updatedAt = this.nowFn().getTime();
    design.createdAt = design.createdAt || design.updatedAt;
    this.studioDesigns = upsertDesign(this.studioDesigns, design);
    const savedOk = saveDesigns(this.studioDesigns, this.storage);
    this.studioDesign = cloneDesign(design);
    this.studioDirty = false;
    const out = applyStudioSaved(this.progress);
    this.progress = out.progress;
    saveProgress(this.progress, this.storage);
    this.renderStudio();
    this.updateStudioTitle();
    this.renderTopbar();
    this.showToast(savedOk ? `Saved “${design.name}” locally.` : 'Design updated for this session — storage is unavailable.', savedOk ? 'success' : 'info');
    if(savedOk&&roomPreset(design.tags))this.roomBrief('gaffer.v3.room.save');
    if (!savedOk) this.studioDirty = true;
    this.sfx('place');
    if (out.newAchievements.length) this.showToast(`Achievement: ${out.newAchievements.map((a) => a.name).join(', ')}`, 'success', 4);
    return true;
  }

  private updateRoomFilmPanel(progress?:number):void{
    if(this.destroyed)return;
    if(!this.roomFilmPanel){
      const panel=document.createElement('section');panel.className='tm-room-film-panel';panel.setAttribute('aria-label','Room aftermovie');panel.dataset.testid='truss-room-film-panel';this.root.append(panel);this.roomFilmPanel=panel;
    }
    const p=this.roomFilmPanel;
    if(this.roomFilmAbort){
      if(!p.querySelector('progress'))p.innerHTML='<strong>Recording the actual room</strong><progress max="1" value="0"></progress><small>Keep this window visible.</small><button class="tm-btn tm-btn-sm" data-action="studio-room-film-cancel" data-testid="truss-room-film-cancel">Cancel</button>';
      const bar=p.querySelector('progress');if(bar)bar.value=progress??0;
    }else p.innerHTML=`<strong>${this.roomFilm?'Aftermovie ready':'Room aftermovie'}</strong><small role="status">${esc(this.roomFilmStatus)}</small>${this.roomFilm?'<button class="tm-btn tm-btn-primary tm-btn-sm" data-action="studio-room-film-download" data-testid="truss-room-film-download">Download video</button><button class="tm-btn tm-btn-sm" data-action="studio-room-film-save" data-testid="truss-room-film-save">Save on this device</button>':''}<button class="tm-btn tm-btn-sm" data-action="studio-room-film-close">Close</button>`;
  }
  private async recordRoomFilm():Promise<void>{
    const d=this.currentDesign(),room=roomPreset(d?.tags);
    if(this.roomFilmAbort||!d||!room||this.studioDirty||!validateDesign(d).ok)return;
    const support=afterfilmSupport();if(!support.supported){this.roomFilmStatus=support.reason;this.updateRoomFilmPanel();return;}
    this.audio.stopVoice();this.gafferTimer=0;this.gafferEl.classList.remove('is-visible');
    const owner=new AbortController();
    this.roomFilmAbort=owner;this.roomFilm=null;this.roomFilmStatus='';this.roomFilmOpen=true;this.root.classList.add('tm-room-recording');
    this.selectedComponent=null;this.studioSelectedKey=null;this.scene.setSelection(null);this.scene.setPreview(null);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const plan:readonly AfterfilmShot[]=this.roomFilmDirector==='wide'?[{id:'fly-in',weight:3},{id:'wide-orbit',weight:4},{id:'night-reveal',weight:3}]:this.roomFilmDirector==='details'?[{id:'fly-in',weight:3},{id:'detail',weight:3},{id:'wide-orbit',weight:4}]:DEFAULT_AFTERFILM_SHOTS;
    let camera:ReturnType<TrussScene['beginRoomFilm']>|undefined;
    const originalShow=this.roomShow,canLight=roomHasLighting(d.pieces);
    let show=originalShow;
    this.updateRoomFilmPanel(0);
    try{
      camera=this.scene.beginRoomFilm(d.grid,reduced,plan);
      const film=await recordAfterfilm({canvas:this.canvas,eventName:this.roomFilmEvent.trim()||d.name,venueName:this.roomFilmVenue.trim()||room.label,projectId:'room:'+d.id,durationMs:10000,signal:owner.signal,reducedMotion:reduced,onProgress:p=>this.updateRoomFilmPanel(p),onFrame:p=>{
        if(canLight&&!show&&(sampleAfterfilmShot(plan,p).id==='night-reveal'||reduced||(this.roomFilmDirector==='details'&&p>.6))){this.scene.setRoomShow(true,d.pieces);show=true;}
        camera?.frame(p);
      }});
      if(!this.destroyed){this.roomFilm=film;this.roomFilmStatus='Video is ready to download or save locally.';}
    }catch(e){if(!this.destroyed)this.roomFilmStatus=e instanceof Error?e.message:'Recording stopped.';}
    finally{
      this.roomFilmAbort=null;
      if(!this.destroyed){this.root.classList.remove('tm-room-recording');if(show!==originalShow)this.scene.setRoomShow(originalShow,d.pieces);camera?.restore();this.syncRoomFrame();this.renderPalette();this.renderStudio();this.renderToolbar();this.updateRoomFilmPanel();if(owner.signal.aborted)this.roomBrief('gaffer.v3.director.cancel');}
    }
  }
  private async persistRoomFilm():Promise<void>{
    const d=this.currentDesign(),film=this.roomFilm;
    if(!d||!film)return;
    try{await saveAfterfilm('room:'+d.id,film);if(!this.destroyed){this.roomFilmStatus='Saved locally on this device.';this.roomBrief('gaffer.v3.director.saved');}}
    catch(e){if(!this.destroyed)this.roomFilmStatus=e instanceof Error?e.message:'Could not save locally.';}
    if(!this.destroyed)this.updateRoomFilmPanel();
  }
  private async readRoomFilm():Promise<void>{
    const d=this.currentDesign();if(!d||!roomPreset(d.tags))return;
    try{const film=await readAfterfilm('room:'+d.id);if(this.destroyed||this.currentDesign()?.id!==d.id)return;this.roomFilm=film;this.roomFilmStatus=film?'Saved local clip ready to download.':'No clip saved for this design yet.';}
    catch(e){if(!this.destroyed)this.roomFilmStatus=e instanceof Error?e.message:'Could not open local clip.';}
    if(!this.destroyed)this.updateRoomFilmPanel();
  }
  private roomCue(hook:CreativeVoiceHook):void{
    const room=roomPreset(this.studioDesign?.tags);if(this.destroyed||!room||!this.studioDesign||this.roomFilmAbort)return;
    try{
      const settings=this.audio.getSettings();if(settings.banterFrequency==='off'||!settings.voiceEnabled&&!settings.subtitles)return;
      const gate=this.studioDesign.id+':'+hook;if(this.roomBriefSeen.has(gate))return;
      this.roomBriefSeen.add(gate);if(this.roomBriefSeen.size>1200)this.roomBriefSeen.delete(this.roomBriefSeen.values().next().value!);
      try{this.storage?.setItem('loadout.room-briefs.v1',JSON.stringify([...this.roomBriefSeen]));}catch{}
      const result=requestCreativeVoice(this.audio,{hook,gate,accepted:this.roomVoiceAccepted,filmActive:!!this.roomFilmAbort});
      // A line he speaks brings its own caption; only a silent brief needs showing here.
      if(settings.subtitles&&!result.delivery)this.showToast('Crew brief: '+result.brief,'info',3.8);
    }catch{/* voice remains optional */}
  }
  private roomBrief(hook:CreativeVoiceHook):void{this.roomCue(hook);}
  private openRoomStudio(preset:RoomPreset,blank=false):void{
    if(this.screen!=='studio')this.openStudio();
    const design=createDesign({existingIds:this.studioDesigns.map(d=>d.id),name:preset.label,description:preset.description,grid:preset.grid,theme:'expo',tags:['room:'+preset.id],pieces:blank?[]:clubStarterPieces(preset), now:this.nowFn().getTime()});
    this.studioDirty=true;this.studioLibraryOpen=false;this.roomPickerOpen=false;this.studioCollapsed=true;this.paletteOpen=true;
    this.loadStudioDesign(design);this.renderPalette();this.renderToolbar();this.renderStudio();this.updateStudioTitle();
    const hook:CreativeVoiceHook=['retro','bagleys-main','bagleys-gold'].includes(clubProfile(preset)??'')?'gaffer.v3.contract.rave':isClubRoom(preset)?'gaffer.v3.contract.soundclub':preset.id==='conference'?'gaffer.v3.room.conference':preset.id==='gala'?'gaffer.v3.room.gala':'gaffer.v3.room.free';
    this.roomBrief(hook);
  }
  private openFestivalSiteStudio():void{
    if(this.screen!=='studio')this.openStudio();
    const design=createDesign({existingIds:this.studioDesigns.map(d=>d.id),name:'Festival site drawing',description:'An outdoor plan made up for play. Not real site instructions.',grid:{...FESTIVAL_SITE_GRID},theme:'outdoor',tags:[FESTIVAL_SITE_TAG],now:this.nowFn().getTime()});
    this.studioDirty=true;this.studioLibraryOpen=false;this.roomPickerOpen=false;this.studioCollapsed=false;this.paletteOpen=true;
    this.loadStudioDesign(design);this.paletteGroup='sitekit';this.renderPalette();this.renderToolbar();this.renderStudio();this.updateStudioTitle();
  }
  private newStudioDesign(): void {
    if (this.screen !== 'studio') return;
    const design = createDesign({
      existingIds: this.studioDesigns.map((d) => d.id),
      name: 'Untitled rig',
      grid: { ...this.studioDesign?.grid ?? { width: 30, depth: 24, height: 16 } },
      theme: this.studioDesign?.theme ?? 'warehouse',
      tags: this.studioDesign?.tags.includes(FESTIVAL_SITE_TAG)?[FESTIVAL_SITE_TAG]:[],
      now: this.nowFn().getTime(),
    });
    this.studioDirty = true;
    this.studioSelectedKey = null;
    this.studioLibraryOpen = false;
    this.loadStudioDesign(design);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
    this.showToast('New blank design. Blank site — start with a base plate.', 'info', 2.8);
  }

  private addLedWallStarter(): void {
    if (this.screen !== 'studio') return;
    const design = ledWallStarterDesign(this.studioDesigns.map((d) => d.id), this.nowFn().getTime());
    this.studioDirty = true;
    this.studioSelectedKey = null;
    this.studioLibraryOpen = false;
    this.loadStudioDesign(design);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
    this.showToast('8 LED cabinets off the dolly and up on the goalpost.', 'success', 3.4);
    this.sfx('place');
  }

  private loadBarrierKitReview(): void {
    if (this.screen !== 'studio') return;
    const design = ledWallStarterDesign(this.studioDesigns.map((d) => d.id), this.nowFn().getTime());
    design.name = 'Barrier Crew · kit review';
    design.description = 'Deployed bars and packed carrier models with the existing pit barrier and square-corner LED rig.';
    design.grid.depth = 24;
    const props: PlacedPiece[] = [
      { componentId: 'mojo-front-barrier', anchor: [15, 0, 12], orientation: 0 },
      { componentId: 'review-ped-barrier', anchor: [10, 0, 15], orientation: 0 },
      { componentId: 'review-chapter-8', anchor: [15, 0, 15], orientation: 0 },
      { componentId: 'review-met-barrier', anchor: [20, 0, 15], orientation: 0 },
      { componentId: 'review-ped-stack', anchor: [11, 0, 19], orientation: 0 },
      { componentId: 'review-met-stillage', anchor: [19, 0, 19], orientation: 0 },
    ];
    design.pieces = [...design.pieces, ...props];
    this.studioDirty = true;
    this.studioLibraryOpen = false;
    this.loadStudioDesign(design);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
  }

  private addPipeDrapeBayStarter(): void {
    if (this.screen !== 'studio') return;
    const design = pipeDrapeBayDesign(this.studioDesigns.map((d) => d.id), this.nowFn().getTime());
    this.studioDirty = true;
    this.studioSelectedKey = null;
    this.studioLibraryOpen = false;
    this.loadStudioDesign(design);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
    this.showToast('Loaded one pipe & drape bay: bases, uprights, crossbar, drape. Save to keep it.', 'success', 3.4);
    this.sfx('place');
  }

  private studioDuplicate(): void {
    if (this.screen !== 'studio' || !this.studioDesign || !this.engine) return;
    const cur = this.currentDesign()!;
    if (!this.studioDesigns.some((d) => d.id === cur.id)) {
      this.studioDesigns = upsertDesign(this.studioDesigns, cur);
      saveDesigns(this.studioDesigns, this.storage);
    }
    this.studioDesigns = duplicateDesign(this.studioDesigns, cur.id, this.nowFn().getTime());
    saveDesigns(this.studioDesigns, this.storage);
    const copy = this.studioDesigns.find((d) => d.name === `${cur.name} copy`.slice(0, 60)) ?? this.studioDesigns[0];
    this.studioDirty = false;
    this.loadStudioDesign(copy);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
    this.showToast(`Duplicated as “${copy.name}”.`, 'success', 2.4);
  }

  private studioDeleteCurrent(): void {
    if (this.screen !== 'studio' || !this.studioDesign) return;
    const id = this.studioDesign.id;
    const had = this.studioDesigns.some((d) => d.id === id);
    if (had) {
      this.studioDesigns = deleteDesign(this.studioDesigns, id);
      saveDesigns(this.studioDesigns, this.storage);
    }
    this.studioDirty = false;
    this.studioDesign = null;
    const next = this.studioDesigns[0] ?? createDesign({ existingIds: [], name: 'Untitled rig', now: this.nowFn().getTime() });
    if (!this.studioDesigns.length) this.studioDirty = true;
    this.loadStudioDesign(next);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
    this.showToast(had ? 'Design deleted from this device.' : 'Draft discarded.', 'info', 2.4);
  }

  private studioPlay(): void {
    if (this.screen !== 'studio' || !this.studioDesign || !this.engine) return;
    const design = this.currentDesign()!;
    const validation = validateDesign(design);
    if (!validation.canPlay) {
      this.showToast(validation.errors[0] ?? 'This design is not playable yet.', 'error', 3.4);
      this.sfx('invalid');
      return;
    }
    this.studioDesign = cloneDesign({ ...design, updatedAt: this.nowFn().getTime() });
    if (!this.studioDesigns.some((d) => d.id === design.id)) this.studioDesigns = upsertDesign(this.studioDesigns, this.studioDesign);
    saveDesigns(this.studioDesigns, this.storage);
    this.studioDirty = false;
    const level = designToLevel(this.studioDesign);
    this.startLevelInternal('build', { level, studio: true, levelId: this.studioDesign.id });
  }

  private rotateStudioSelection(dir: 1 | -1): void {
    if (!this.engine || !this.studioSelectedKey || this.screen !== 'studio') {
      this.rotatePreviewDirection(dir);
      return;
    }
    const key = this.studioSelectedKey;
    const orig = this.engine.pieces.find((p) => keyOfCanonical(p) === key);
    if (!orig) {
      this.studioSelectedKey = null;
      return;
    }
    const comp = requireComponent(orig.componentId);
    const count = orientationCount(comp.orientationMode);
    const removed = this.engine.remove(key);
    if (!removed.ok) return;
    let placed: PlacedPiece | null = null;
    for (let k = 1; k < count; k += 1) {
      const o = (((orig.orientation + dir * k) % count) + count) % count;
      const candidate={componentId:orig.componentId,anchor:[...orig.anchor] as [number,number,number],orientation:o};
      const room=roomPreset(this.studioDesign?.tags);
      if(room&&roomPlacementError(candidate,this.engine.pieces,this.engine.grid,room))continue;
      const res = this.engine.place(candidate);
      if (res.ok && res.piece) {
        placed = res.piece;
        break;
      }
    }
    if (!placed) {
      // Put the original back: either re-place it or undo the removal.
      const back = this.engine.place(orig);
      if (!back.ok) this.engine.undo();
      this.showToast('No other rotation fits at that spot.', 'info', 2.2);
      this.sfx('invalid');
      this.afterStudioMutation();
      return;
    }
    this.studioSelectedKey = keyOfCanonical(placed);
    this.roomCue('gaffer.v3.blueprint.rotate_quarter');
    this.sfx('rotate');
    this.afterStudioMutation();
  }

  private deleteStudioSelection(): void {
    if (this.screen !== 'studio' || !this.engine || !this.studioSelectedKey) return;
    const res = this.engine.remove(this.studioSelectedKey);
    if (res.ok) {
      this.studioSelectedKey = null;
      this.sfx('pickup');
      this.afterStudioMutation();
    }
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement === this.root) {
        void document.exitFullscreen().catch(() => undefined);
      } else {
        void this.root.requestFullscreen?.().catch(() => {
          this.showToast('Full screen is not available here.', 'info', 2.2);
        });
      }
    } catch {
      this.showToast('Full screen is not available here.', 'info', 2.2);
    }
  }

  private onFullscreenChange = (): void => {
    this.root.classList.toggle('is-fullscreen', document.fullscreenElement === this.root);
    this.handleResize();
  };

  /* ---- Import / export ---- */

  private openImport(): void {
    this.importText = '';
    this.importError = '';
    this.renderImport();
    this.importEl.hidden = false;
    this.syncImportViewport();
  }

  private closeImport(): void {
    this.importEl.hidden = true;
    this.importEl.innerHTML = '';
    this.importText = '';
    this.importError = '';
  }

  private renderImport(): void {
    this.importEl.innerHTML = `
      <div class="tm-import-card" data-testid="truss-import">
        <span class="tm-eyebrow">IMPORT BLUEPRINT JSON</span>
        <h3>Paste a level or design file</h3>
        <p>Accepts a <code>loadout.truss.level</code> (v1) file — it is validated against the construction rules and opened as an editable Studio design, ready to play as a challenge — or a <code>loadout.truss.design</code> (v1) file.</p>
        <textarea id="tm-import-text" data-testid="truss-import-text" placeholder='{ "schema": "loadout.truss.level", "version": 1, ... }' spellcheck="false">${esc(this.importText)}</textarea>
        ${this.importError ? `<p class="tm-import-error" data-testid="truss-import-error">${esc(this.importError)}</p>` : ''}
        <div class="tm-import-actions">
          <label class="tm-btn tm-btn-sm tm-filebtn">Choose file…<input type="file" id="tm-import-file" accept=".json,application/json,text/json" /></label>
          <span class="tm-import-spacer"></span>
          <button class="tm-btn tm-btn-sm" data-action="studio-close-import" data-testid="truss-import-cancel">Cancel</button>
          <button class="tm-btn tm-btn-primary tm-btn-sm" data-action="studio-do-import" data-testid="truss-import-submit">Import & validate</button>
        </div>
      </div>`;
  }

  private doImport(): void {
    const text = this.importText;
    const result = importAnyBlueprint(text);
    if (!result.ok) {
      this.importError = result.errors.slice(0, 4).join(' ');
      this.renderImport();
      this.sfx('invalid');
      return;
    }
    if (result.value.kind === 'design') {
      const design = result.value.design;
      let stored = design;
      if (this.studioDesigns.some((d) => d.id === design.id)) {
        stored = { ...design, id: nextDesignId(this.studioDesigns) };
      }
      this.studioDesigns = upsertDesign(this.studioDesigns, stored);
      saveDesigns(this.studioDesigns, this.storage);
      this.closeImport();
      this.studioDirty = false;
      this.loadStudioDesign(stored);
      this.renderPalette();
      this.renderToolbar();
      this.renderStudio();
      this.updateStudioTitle();
      this.showToast(`Imported design “${stored.name}”.`, 'success', 3);
      this.sfx('place');
      return;
    }
    const level = result.value.level;
    let design = designFromLevel(level, this.studioDesigns.map((d) => d.id), this.nowFn().getTime());
    if (!this.studioDesigns.some((d) => d.id === level.id) && level.id) {
      design = { ...design, id: level.id };
    }
    design.name = level.name.slice(0, 60);
    this.studioDesigns = upsertDesign(this.studioDesigns, design);
    saveDesigns(this.studioDesigns, this.storage);
    this.closeImport();
    this.studioDirty = false;
    this.loadStudioDesign(design);
    this.renderPalette();
    this.renderToolbar();
    this.renderStudio();
    this.updateStudioTitle();
    this.showToast(`Imported level “${level.name}” as a Studio design — press Build it to run it.`, 'success', 4.5);
    this.sfx('place');
  }

  private onFilePicked = (ev: Event): void => {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      this.importText = text.slice(0, 500_001);
      this.importError = '';
      if (!this.importEl.hidden) this.renderImport();
      else this.doImportFromText();
    });
    input.value = '';
  };

  private doImportFromText(): void {
    const result = importAnyBlueprint(this.importText);
    if (!result.ok) {
      this.showToast(result.errors[0] ?? 'That file could not be imported.', 'error', 3.6);
      return;
    }
    // Reuse the modal path so both routes validate & report identically.
    if (result.value.kind === 'level' || result.value.kind === 'design') {
      this.openImport();
      this.importText = this.importText;
      this.renderImport();
      this.doImport();
    }
  }

  /* ---- Free Build → Studio ---- */

  private async saveFreeBuild(): Promise<void> {
    if (this.screen !== 'play' || !this.cfg || this.cfg.mode !== 'free' || !this.engine) return;
    const validation = validateStructure(this.engine.pieces, this.engine.grid);
    if (this.engine.pieces.length < 2 || !validation.ok) {
      this.sfx('invalid');
      this.showToast(validation.issues[0]?.message ?? 'Build a stable rig first — add a base plate and at least one truss.', 'error', 3.4);
      return;
    }
    this.studioDesigns = loadDesigns(this.storage);
    const design = createDesign({
      existingIds: this.studioDesigns.map((d) => d.id),
      name: 'My free build',
      description: 'Saved from Free Build.',
      grid: this.engine.grid,
      pieces: clonePieces(this.engine.pieces),
      theme: this.cfg.level.theme,
      now: this.nowFn().getTime(),
    });
    this.studioDesigns = upsertDesign(this.studioDesigns, design);
    saveDesigns(this.studioDesigns, this.storage);
    const out = applyStudioSaved(this.progress);
    this.progress = out.progress;
    saveProgress(this.progress, this.storage);
    this.scene.stopCelebration();
    this.sfx('complete');
    this.showToast(`Saved to Blueprint Studio as “${design.name}”.`, 'success', 2.8);
    this.openStudio(design.id);
  }

  /* ====================================================================== */
  /* Event handlers                                                         */
  /* ====================================================================== */

  private onRootClick = (ev: Event): void => {
    if (this.destroyed) return;
    this.unlockAudio();
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const el = target.closest<HTMLElement>('[data-action]');
    if (!el || !this.root.contains(el)) return;
    const action = el.dataset.action ?? '';
    this.handleAction(action, el, ev);
  };

  private handleAction(action: string, el: HTMLElement, ev: Event): void {
    if(this.raisedStage||this.lambdenExterior)return;
    if(this.roomFilmAbort&&!['studio-room-film-cancel','exit'].includes(action))return;
    switch (action) {
      case 'exit': {
        ev.preventDefault();
        this.options.onExit();
        return;
      }
      case 'go-hub':
        this.showHub();
        return;
      case 'select-mode': {
        const id = el.dataset.mode ?? 'build';
        if (TRUSS_MODES.some((m) => m.id === id)) {
          this.hubMode = id as TrussModeId;
          this.renderHub();
          this.sfx('click');
        }
        return;
      }
      case 'start-level': {
        const levelId = el.dataset.level ?? '';
        this.startLevel(this.hubMode, levelId);
        return;
      }
      case 'start-daily':
        this.startDaily();
        return;
      case 'start-free':
        this.startFreeBuild();
        return;
      case 'studio-festival-site':
        this.openFestivalSiteStudio();return;
      case 'open-studio':
        this.openStudio();
        return;
      case 'start-power-on-demo':
        this.startPowerOnDemo();
        return;
      case 'start-raised-stage':
        this.raisedStage=new RaisedStageJob(this.root,this.scene.renderer,()=>this.closeRaisedStage(),this.storage,()=>this.sfx('click'));
        return;
      case 'start-show-ready':
        this.startPowerOnDemo(true);
        return;
      case 'showready-unload':
        this.unloadShowReadyLoad(el.dataset.load ?? '');
        return;
      case 'demo-replay':
        this.startPowerOnDemo(this.showReady);
        return;
      case 'demo-exit':
        this.showHub();
        return;
      case 'toggle-ghost':
        this.toggleGhost();
        return;
      case 'open-blueprint':
        this.openBlueprint();
        return;
      case 'toggle-palette':
        this.paletteOpen = !this.paletteOpen;
        this.renderPalette();
        this.sfx('click');
        return;
      case 'palette-tab': {
        const g = el.dataset.group ?? 'support';
        if (PALETTE_GROUPS.some((x) => x.id === g)) {
          this.paletteGroup = g;
          this.paletteOpen = true;
          this.renderPalette();
          this.sfx('click');
        }
        return;
      }
      case 'select-part': {
        const id = el.dataset.part ?? '';
        if (id) this.selectComponent(id);
        return;
      }
      case 'clear-selection':
        this.clearSelection();
        this.sfx('click');
        return;
      case 'undo':
        this.doUndo();
        return;
      case 'redo':
        this.doRedo();
        return;
      case 'rotate-ccw':
        this.doRotate(-1);
        return;
      case 'rotate-cw':
        this.doRotate(1);
        return;
      case 'hint':
        this.useHint();
        return;
      case 'save-free':
        void this.saveFreeBuild();
        return;
      case 'remove-mode':
        this.toggleRemoveMode();
        return;
      case 'reset':
        this.doReset();
        return;
      case 'camera-reset': {
        this.scene.resetCamera();
        if (this.blueprintOpen) {
          this.bpView = 'iso';
          this.scene.setView('iso');
          this.renderViewer();
        }
        this.sfx('click');
        return;
      }
      case 'get-out':
        this.pressGetOut();
        return;
      case 'result-next': {
        const levelId = el.dataset.level ?? '';
        if (levelId) {
          const mode = this.lastRunSpec?.mode ?? 'build';
          this.hideResult();
          this.startLevel(mode === 'daily' ? 'build' : mode, levelId);
        }
        return;
      }
      case 'result-replay':
        this.replayRun();
        return;
      case 'result-hub':
        this.showHub();
        return;
      case 'result-studio': {
        const id = this.studioDesign?.id ?? null;
        this.hideResult();
        this.openStudio(id);
        return;
      }
      case 'viewer-close':
        this.closeBlueprint();
        return;
      case 'viewer-display-colour':
        this.setViewerDisplay('colour');
        return;
      case 'viewer-display-ghost':
        this.setViewerDisplay('ghost');
        return;
      case 'viewer-view-iso':
        this.setViewerView('iso');
        return;
      case 'viewer-view-front':
        this.setViewerView('front');
        return;
      case 'viewer-view-side':
        this.setViewerView('side');
        return;
      case 'viewer-view-plan':
        this.setViewerView('plan');
        return;
      case 'viewer-labels':
        this.bpLabels = !this.bpLabels;
        this.renderViewer();
        this.sfx('click');
        return;
      case 'viewer-dims':
        this.bpDims = !this.bpDims;
        this.renderViewer();
        this.sfx('click');
        return;
      case 'viewer-drawings':
        this.bpDrawings = !this.bpDrawings;
        this.renderViewer();
        this.sfx('click');
        return;
      case 'viewer-autorotate':
        this.bpAutoRotate = !this.bpAutoRotate;
        this.scene.setAutoRotate(this.bpAutoRotate && this.bpView === 'iso');
        this.renderViewer();
        this.sfx('click');
        return;
      case 'viewer-zoom-in':
        this.scene.zoomBy(0.82);
        return;
      case 'viewer-zoom-out':
        this.scene.zoomBy(1.22);
        return;
      case 'viewer-reset':
        this.viewerResetCamera();
        return;
      case 'viewer-fullscreen':
        this.toggleFullscreen();
        return;
      case 'viewer-download-svg': {
        const svg = drawingSvg(this.bpPieces, this.bpView, { title: this.bpTitle, labels: this.bpLabels, dimensions: this.bpDims, width: 1200, height: 860 });
        this.downloadText(`${this.bpTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${this.bpView}.svg`, svg, 'image/svg+xml');
        return;
      }
      case 'viewer-download-sheet': {
        const sheet = drawingSheetSvg(this.bpPieces, this.bpTitle);
        this.downloadText(`${this.bpTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-sheet.svg`, sheet, 'image/svg+xml');
        return;
      }
      case 'open-drawing-school': this.openDrawingSchool(); return;
      case 'studio-toggle':
        this.studioCollapsed = !this.studioCollapsed;
        this.renderStudio();
        return;
      case 'studio-save':
        this.studioSave();
        return;
      case 'studio-more':
        this.studioMoreOpen = !this.studioMoreOpen;
        this.renderStudio();
        return;
      case 'blueprint-design': this.studioDesignAgain(); return;
      case 'blueprint-try': this.studioTry(); return;
      case 'blueprint-event': this.studioTakeToEvent(); return;
      case 'blueprint-build': {
        const d = this.currentDesign(), why = d && whyNotBuild(d);
        if (!d) return;
        if (!why) this.studioPlay();
        else if (designKind(d) === 'rig') this.studioTry();
        else this.showToast(why, 'info', 4);
        return;
      }
      case 'power-on-skip':
        this.endPowerOn(true);
        return;
      case 'studio-preview':
        this.openBlueprint();
        return;
      case 'studio-room-film-record': void this.recordRoomFilm();return;
      case 'studio-room-film-cancel': this.roomFilmAbort?.abort();return;
      case 'studio-room-film-close': this.roomFilmPanel?.remove();this.roomFilmPanel=null;return;
      case 'studio-room-film-download': if(this.roomFilm)downloadAfterfilm(this.roomFilm);return;
      case 'studio-room-film-save': void this.persistRoomFilm();return;
      case 'studio-room-film-read': void this.readRoomFilm();return;
      case 'studio-lambden-exterior': {
        if(isLambdenRoom(roomPreset(this.studioDesign?.tags)?.id)&&!this.lambdenExterior){
          this.audio.stopVoice();this.pointers.clear();this.pinch=null;this.orbitPointerId=null;this.cancelStudioDrag();
          this.lambdenExterior=new LambdenExteriorView(this.root,this.scene.renderer,()=>this.closeLambdenExterior());
        }
        return;
      }
      case 'studio-room-show': this.toggleRoomShow(); return;
      case 'studio-room-picker':
        this.roomPickerOpen=!this.roomPickerOpen;this.renderStudio();return;
      case 'studio-room-blank': {const room=roomPreset(this.studioDesign?.tags);if(room)this.openRoomStudio(room,true);return;}
      case 'studio-room': {
        const preset=ROOM_PRESETS.find(p=>p.id===el.dataset.room);if(preset)this.openRoomStudio(preset);return;
      }
      case 'studio-plan-view':
        this.scene.setView(this.scene.getView()==='plan'?'iso':'plan');if(this.scene.getView()==='plan')this.roomCue('gaffer.v3.room.plan');return;
      case 'studio-new':
        this.newStudioDesign();
        return;
      case 'studio-library':
        this.studioLibraryOpen = !this.studioLibraryOpen;
        this.studioCollapsed = false;
        this.renderStudio();
        this.sfx('click');
        return;
      case 'studio-open-design': {
        const id = el.dataset.design ?? '';
        const design = this.studioDesigns.find((d) => d.id === id);
        if (design) {
          this.studioDirty = false;
          this.studioLibraryOpen = false;
          this.loadStudioDesign(design);
          this.renderPalette();
          this.renderToolbar();
          this.renderStudio();
          this.updateStudioTitle();
        }
        return;
      }
      case 'studio-delete-design': {
        const id = el.dataset.design ?? '';
        const wasCurrent = this.studioDesign?.id === id;
        this.studioDesigns = deleteDesign(this.studioDesigns, id);
        saveDesigns(this.studioDesigns, this.storage);
        if (wasCurrent) {
          this.studioDirty = false;
          this.studioDesign = null;
          const next = this.studioDesigns[0] ?? createDesign({ existingIds: [], name: 'Untitled rig', now: this.nowFn().getTime() });
          if (!this.studioDesigns.length) this.studioDirty = true;
          this.loadStudioDesign(next);
        }
        this.renderStudio();
        this.updateStudioTitle();
        return;
      }
      case 'studio-duplicate':
        this.studioDuplicate();
        return;
      case 'studio-delete':
        this.studioDeleteCurrent();
        return;
      case 'studio-import':
        this.openImport();
        return;
      case 'studio-barrier-review':
        this.loadBarrierKitReview();
        return;
      case 'studio-led-wall':
        this.addLedWallStarter();
        return;
      case 'studio-pipe-drape-bay':
        this.addPipeDrapeBayStarter();
        return;
      case 'studio-close-import':
        this.closeImport();
        return;
      case 'studio-do-import':
        this.doImport();
        return;
      case 'studio-rotate-ccw':
        this.rotateStudioSelection(-1);
        return;
      case 'studio-rotate-cw':
        this.rotateStudioSelection(1);
        return;
      case 'studio-delete-selected':
        this.deleteStudioSelection();
        return;
      case 'studio-export-design': {
        const d = this.currentDesign();
        if (!d) return;
        this.downloadText(`${d.id}-design.json`, exportDesignJson(d), 'application/json');
        return;
      }
      case 'studio-export-level': {
        const d = this.currentDesign();
        if (!d) return;
        const v = validateDesign(d);
        if (!v.canPlay) {
          this.showToast(v.errors[0] ?? 'Try the design before saving a level file.', 'error', 3.4);
          this.sfx('invalid');
          return;
        }
        this.downloadText(`${d.id}-level.json`, exportLevelJson(designToLevel(d)), 'application/json');
        return;
      }
      case 'studio-export-csv': {
        const d = this.currentDesign();
        if (!d) return;
        this.downloadText(`${d.id}-equipment.csv`, equipmentCsv(d.pieces), 'text/csv');
        return;
      }
      default:
        break;
    }
  }

  private onRootInput = (ev: Event): void => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    if(target.id==='tm-room-film-event'){this.roomFilmEvent=(target as HTMLInputElement).value;this.roomFilmOpen=true;return;}
    if(target.id==='tm-room-film-venue'){this.roomFilmVenue=(target as HTMLInputElement).value;this.roomFilmOpen=true;return;}
    if (target.id === 'tm-design-name' && this.studioDesign) {
      const name=(target as HTMLInputElement).value;
      if(this.roomFilmEvent===this.studioDesign.name)this.roomFilmEvent=name;
      this.studioDesign.name=name;
      this.studioDirty = true;
      const nameEl = this.root.querySelector<HTMLElement>('[data-testid="truss-studio-topname"]');
      if (nameEl) nameEl.textContent = this.studioDesign.name || 'Untitled rig';
      return;
    }
    if (target.id === 'tm-viewer-explode') {
      const v = Number((target as HTMLInputElement).value);
      this.bpExplode = Math.max(0, Math.min(1, (Number.isFinite(v) ? v : 0) / 100));
      this.scene.setExplode(this.bpExplode);
      const val = this.root.querySelector<HTMLElement>('#tm-viewer-explode-val');
      if (val) val.textContent = `${Math.round(this.bpExplode * 100)}%`;
      return;
    }
    if (target.id === 'tm-import-text') {
      this.importText = (target as HTMLTextAreaElement).value;
      return;
    }
  };

  private onRootChange = (ev: Event): void => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    if(target.id==='tm-room-film-director'){this.roomFilmDirector=(target as HTMLSelectElement).value;this.roomFilmOpen=true;return;}
    if (target.id === 'tm-design-theme' && this.studioDesign) {
      const theme = (target as HTMLSelectElement).value as StageTheme;
      this.studioDesign.theme = theme;
      this.studioDirty = true;
      this.scene.setTheme(theme);
      this.renderStudio();
      this.sfx('click');
      return;
    }
    if (target.id === 'tm-import-file') {
      const input = target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      void file.text().then((text) => {
        this.importText = text.slice(0, 500_001);
        this.importError = '';
        this.renderImport();
        input.value = '';
      });
    }
  };

  /* ====================================================================== */
  /* Canvas pointer + wheel + keyboard                                      */
  /* ====================================================================== */

  private canvasPoint(ev: PointerEvent | WheelEvent): { x: number; y: number } {
    return { x: ev.clientX, y: ev.clientY };
  }

  private onPointerDown = (ev: PointerEvent): void => {
    if(this.raisedStage||this.lambdenExterior)return;
    if (this.destroyed||this.roomFilmAbort) return;
    this.unlockAudio();
    if (this.importEl.hidden === false) return;
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
    try {
      this.canvas.setPointerCapture(ev.pointerId);
    } catch {
      // pointer capture is best-effort
    }
    const p = this.canvasPoint(ev);
    this.pointers.set(ev.pointerId, { x: p.x, y: p.y, startX: p.x, startY: p.y, moved: false });
    this.lastPointer = { x: p.x, y: p.y };
    if (this.pointers.size === 2) {
      const pts = [...this.pointers.values()];
      this.pinch = {
        distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      this.orbitPointerId = null;
      this.studioDragPending = null;
      this.studioDrag = null;
      this.previewCandidate = null;
      this.scene.setPreview(null);
      return;
    }
    if (this.pointers.size > 2) return;
    this.orbitPointerId = ev.pointerId;

    // Studio: pressing on a placed part can start a drag-to-move.
    if (this.screen === 'studio' && !this.blueprintOpen && !this.selectedComponent && this.phase !== 'result') {
      const { hit } = this.hitAt(p.x, p.y);
      if (hit && hit.kind === 'placed' && hit.pieceKey) {
        this.studioDragPending = { key: hit.pieceKey, startX: p.x, startY: p.y, pointerId: ev.pointerId };
      }
    }
  };

  private onPointerMove = (ev: PointerEvent): void => {
    if(this.raisedStage||this.lambdenExterior)return;
    if (this.destroyed) return;
    const p = this.canvasPoint(ev);
    const info = this.pointers.get(ev.pointerId);
    if (info) {
      const dx = p.x - info.x;
      const dy = p.y - info.y;
      info.x = p.x;
      info.y = p.y;
      if (Math.hypot(p.x - info.startX, p.y - info.startY) > 7) info.moved = true;
      this.lastPointer = { x: p.x, y: p.y };

      // Two-finger pinch zoom.
      if (this.pointers.size === 2 && this.pinch) {
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.pinch.distance > 4 && dist > 4) {
          this.scene.zoomBy(this.pinch.distance / dist);
        }
        this.pinch.distance = dist;
        this.pinch.midX = (pts[0].x + pts[1].x) / 2;
        this.pinch.midY = (pts[0].y + pts[1].y) / 2;
        return;
      }

      // Studio piece drag.
      if (this.studioDragPending && this.studioDragPending.pointerId === ev.pointerId) {
        if (info.moved) this.beginStudioDrag(ev);
        if (this.studioDrag) {
          this.updateStudioDrag(p.x, p.y);
          return;
        }
      }
      if (this.studioDrag) {
        this.updateStudioDrag(p.x, p.y);
        return;
      }

      // Orbit / pan.
      if (this.orbitPointerId === ev.pointerId) {
        if (info.moved || this.orbitPointerId !== null) {
          if (Math.abs(dx) + Math.abs(dy) > 0) {
            this.scene.orbitBy(dx, dy);
          }
        }
      }
      return;
    }

    // Hover (mouse only, no button pressed): update the snap preview.
    if (ev.pointerType === 'mouse' && ev.buttons === 0) {
      this.hover = { x: p.x, y: p.y };
      if (this.blueprintOpen) return;
      if (this.screen === 'play' && this.selectedComponent && this.phase === 'playing') {
        this.updatePreviewAt(p.x, p.y);
      } else if (this.screen === 'studio' && this.selectedComponent) {
        this.updatePreviewAt(p.x, p.y);
      }
      // Cursor affordance.
      const { hit } = this.hitAt(p.x, p.y);
      this.canvas.style.cursor = hit && (hit.kind === 'placed' || hit.kind === 'ghost' || hit.kind === 'target') ? 'pointer' : 'grab';
    }
  };

  private beginStudioDrag(ev: PointerEvent): void {
    if (!this.engine || !this.studioDragPending) return;
    const pending = this.studioDragPending;
    this.studioDragPending = null;
    const key = pending.key;
    const orig = this.engine.pieces.find((p) => keyOfCanonical(p) === key);
    if (!orig) return;
    const res = this.engine.remove(key);
    if (!res.ok) return;
    this.studioDrag = { orig: { componentId: orig.componentId, anchor: [...orig.anchor] as [number, number, number], orientation: orig.orientation }, compId: orig.componentId, candidate: null, pointerId: ev.pointerId };
    this.studioSelectedKey = null;
    this.scene.setSelection(null);
    this.scene.setHint(null);
    this.sfx('pickup');
    this.updateStudioDrag(ev.clientX, ev.clientY);
  }

  private updateStudioDrag(clientX: number, clientY: number): void {
    if (!this.studioDrag || !this.engine) return;
    const { hit, hitGrid } = this.hitAt(clientX, clientY);
    if (!hit || !hitGrid) {
      this.studioDrag.candidate = null;
      this.scene.setPreview(null);
      return;
    }
    const cand = this.chooseCandidate(this.studioDrag.compId, hitGrid);
    this.studioDrag.candidate = cand;
    this.scene.setPreview(cand ? cand.placement : null, true);
  }

  private finishStudioDrag(): void {
    if (!this.studioDrag || !this.engine) return;
    const drag = this.studioDrag;
    this.studioDrag = null;
    this.scene.setPreview(null);
    this.previewCandidate = null;
    let placedKey: string | null = null;
    if (drag.candidate) {
      const res = this.engine.place(drag.candidate.placement);
      if (res.ok && res.piece) placedKey = keyOfCanonical(res.piece);
    }
    if (!placedKey) {
      const back = this.engine.place(drag.orig);
      if (back.ok && back.piece) placedKey = keyOfCanonical(back.piece);
      else this.engine.undo();
      this.showToast('No valid snap there — piece returned to its spot.', 'info', 2.2);
      this.sfx('invalid');
    } else {
      this.sfx('place');
    }
    this.studioSelectedKey = placedKey;
    this.afterStudioMutation();
  }

  private cancelStudioDrag(): void {
    if (this.studioDragPending) {
      this.studioDragPending = null;
    }
    if (this.studioDrag && this.engine) {
      const orig = this.studioDrag.orig;
      this.studioDrag = null;
      this.scene.setPreview(null);
      const back = this.engine.place(orig);
      if (!back.ok) this.engine.undo();
      this.afterStudioMutation();
    }
  }

  private onPointerUp = (ev: PointerEvent): void => {
    if(this.raisedStage||this.lambdenExterior)return;
    if (this.destroyed) return;
    const info = this.pointers.get(ev.pointerId);
    if (!info) return;
    try {
      this.canvas.releasePointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    this.pointers.delete(ev.pointerId);
    const p = this.canvasPoint(ev);
    const wasPinch = this.pinch !== null;
    if (this.pointers.size < 2) this.pinch = null;

    if (this.studioDrag && this.studioDrag.pointerId === ev.pointerId) {
      this.finishStudioDrag();
      this.orbitPointerId = null;
      return;
    }
    if (this.studioDragPending && this.studioDragPending.pointerId === ev.pointerId) {
      this.studioDragPending = null;
    }
    if (this.orbitPointerId === ev.pointerId) this.orbitPointerId = null;
    if (wasPinch || info.moved) return;

    // A tap: pointer up with no meaningful movement.
    if (this.blueprintOpen) return;
    if (ev.pointerType === 'mouse' || ev.pointerType === 'pen' || ev.pointerType === 'touch') {
      this.handleTap(p.x, p.y);
    }
  };

  private onPointerCancel = (ev: PointerEvent): void => {
    if(this.raisedStage||this.lambdenExterior)return;
    this.pointers.delete(ev.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (this.orbitPointerId === ev.pointerId) this.orbitPointerId = null;
    if (this.studioDrag || this.studioDragPending) this.cancelStudioDrag();
  };

  private onWheel = (ev: WheelEvent): void => {
    if(this.raisedStage||this.lambdenExterior)return;
    if (this.destroyed||this.roomFilmAbort) return;
    if (this.importEl.hidden === false) return;
    ev.preventDefault();
    if (this.blueprintOpen) {
      this.scene.zoomBy(ev.deltaY > 0 ? 1.12 : 0.89);
      return;
    }
    if (this.screen === 'play' || this.screen === 'studio') {
      this.scene.zoomBy(ev.deltaY > 0 ? 1.12 : 0.89);
    }
  };

  private closeRaisedStage(){this.raisedStage?.dispose();this.raisedStage=null;this.root.querySelector<HTMLButtonElement>('[data-testid=truss-raised-stage]')?.focus();}
  private closeLambdenExterior(){if(!this.lambdenExterior)return;this.lambdenExterior.dispose();this.lambdenExterior=null;this.root.querySelector<HTMLButtonElement>('[data-testid=truss-lambden-exterior]')?.focus();}

  private onContextMenu = (ev: Event): void => {
    ev.preventDefault();
  };

  private onContextLost = (ev: Event): void => {
    this.closeLambdenExterior();
    this.roomFilmAbort?.abort();
    if (!this.revealEl.hidden) this.endPowerOn();
    ev.preventDefault();
    this.showToast('Graphics context lost — attempting to recover…', 'info', 3.2);
  };

  private onContextRestored = (): void => {
    this.showToast('Graphics restored.', 'success', 2.2);
  };

  private onWindowResize = (): void => {
    this.handleResize();
  };

  private handleResize(): void {
    if (this.destroyed) return;
    const w = Math.max(1, this.root.clientWidth);
    const h = Math.max(1, this.root.clientHeight);
    this.scene.resize(w, h);
    if(this.raisedStage||this.lambdenExterior)return;
    if(this.roomFilmAbort)this.roomFilmAbort.abort();
    if(this.screen==='studio'&&this.studioDesign&&roomPreset(this.studioDesign.tags)&&!this.blueprintOpen&&!this.roomFilmAbort){if(this.roomShow&&hasClubStarter(roomPreset(this.studioDesign.tags)))this.scene.fitClubShow(this.studioDesign.grid);else this.scene.fitRoom(this.studioDesign.grid);}
    this.syncViewerFrame();
    this.syncRoomFrame();
    this.syncImportViewport();
  }

  /** Jim's words go in the free strip under the step panel, or beside it when that is where the room is. */
  private syncCaption():void{
    const style=document.documentElement.style,c=this.canvas.getBoundingClientRect(),r=this.studioEl.getBoundingClientRect(),on=this.screen==='studio'&&!this.blueprintOpen&&r.height>0;
    const under=on&&this.paletteEl.getBoundingClientRect().top-r.bottom>90,beside=on&&!under&&c.right-r.right>280;
    if(under)style.setProperty('--truss-caption-top',Math.round(r.bottom+8)+'px');else if(beside)style.setProperty('--truss-caption-top','58px');else style.removeProperty('--truss-caption-top');
    if(beside)style.setProperty('--truss-caption-left',Math.round(r.right+8)+'px');else style.removeProperty('--truss-caption-left');
  }
  private rigFramed=false;
  /** On a phone held sideways the step panel stands beside the rig: centre the rig in what is left. */
  private syncRigFrame():void{
    const c=this.canvas.getBoundingClientRect(),beside=this.screen==='studio'&&!roomPreset(this.studioDesign?.tags)&&this.studioCollapsed&&!this.root.classList.contains('is-power-on')&&c.width>c.height&&c.height<=550;
    if(!beside){if(this.rigFramed){this.rigFramed=false;this.scene.setViewerFrame();}return;}
    const left=this.studioEl.getBoundingClientRect().right-c.left+8,right=c.width-10,top=56,bottom=Math.max(top+60,this.paletteEl.getBoundingClientRect().top-c.top-6);
    this.rigFramed=true;this.scene.setViewerFrame({x:(left+right)/2,y:(top+bottom)/2,width:Math.max(100,right-left),height:bottom-top,zoom:1.4});
  }
  private syncRoomFrame():void{
    this.syncCaption();
    if(this.roomFilmAbort||this.blueprintOpen)return;
    this.syncRigFrame();
    if(this.screen!=='studio'||!roomPreset(this.studioDesign?.tags))return;
    const c=this.canvas.getBoundingClientRect(),studio=this.studioEl.getBoundingClientRect(),palette=this.paletteEl.getBoundingClientRect();
    if(c.width<1||c.height<1)return;
    if(c.width>c.height&&c.height<=550){
      // Phone sideways: the space left is under the step panel, beside the parts list.
      const top=Math.min(c.height*.5,studio.bottom-c.top+6),right=Math.max(160,palette.left-c.left-6);
      this.scene.setViewerFrame({x:(4+right)/2,y:(top+c.height-6)/2,width:right-4,height:c.height-6-top});return;
    }
    const wide=c.width>1000;
    const left=wide?studio.right-c.left+10:4;
    const right=Math.min(c.width-58,this.toolbarEl.getBoundingClientRect().left-c.left-4);
    const top=wide?65:Math.min(c.height*.46,studio.bottom-c.top+6);
    const bottom=Math.max(top+60,palette.top-c.top-7);
    this.scene.setViewerFrame({x:(left+right)/2,y:(top+bottom)/2,width:Math.max(100,right-left),height:Math.max(60,bottom-top)});
  }
  private syncViewerFrame(): void {
    if (!this.blueprintOpen) return;
    const stage = this.viewerEl.querySelector('.tm-viewer-stage')?.getBoundingClientRect();
    if (!stage) return;
    const canvas = this.canvas.getBoundingClientRect();
    this.scene.setViewerFrame({
      x: stage.left - canvas.left + stage.width / 2,
      y: stage.top - canvas.top + stage.height / 2,
      width: stage.width,
      height: stage.height,
    });
  }

  private syncImportViewport = (): void => {
    const vp = window.visualViewport;
    if (this.importEl.hidden || !vp || Math.abs(vp.scale - 1) > 0.02) return;
    const root = this.root.getBoundingClientRect();
    const top = Math.max(0, vp.offsetTop - root.top);
    const bottom = Math.max(0, root.bottom - (vp.offsetTop + vp.height));
    this.importEl.style.setProperty('--tm-import-vp-top', top + 'px');
    this.importEl.style.setProperty('--tm-import-vp-bottom', bottom + 'px');
  };

  private isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private onKeyDown = (ev: KeyboardEvent): void => {
    if(this.raisedStage){if(ev.key==='Escape'){ev.preventDefault();this.closeRaisedStage();}return;}
    if(this.lambdenExterior){if(ev.key==='Escape'){ev.preventDefault();this.closeLambdenExterior();}return;}
    if(this.drawingSchool){if(ev.key==='Escape'){ev.preventDefault();this.closeDrawingSchool();}return;}
    if(this.roomFilmAbort){if(ev.key==='Escape'){ev.preventDefault();this.roomFilmAbort.abort();}return;}
    if (!this.revealEl.hidden && ev.key === 'Escape') {
      ev.preventDefault();
      this.endPowerOn(true);
      return;
    }
    if (this.screen === 'demo' && ev.key === 'Escape') {
      ev.preventDefault();
      this.showHub();
      return;
    }
    if (this.destroyed) return;
    if (ev.key === 'Escape') {
      if (!this.importEl.hidden) {
        this.closeImport();
        return;
      }
      if (this.blueprintOpen) {
        this.closeBlueprint();
        return;
      }
      if (this.screen === 'studio' && this.studioSelectedKey) {
        this.selectStudioPiece(null);
        return;
      }
      if (this.selectedComponent) {
        this.clearSelection();
        return;
      }
      return;
    }
    if (this.isTypingTarget(ev.target)) return;
    if (this.screen === 'hub' || this.blueprintOpen) {
      if (this.blueprintOpen && (ev.key === '+' || ev.key === '=')) this.scene.zoomBy(0.84);
      if (this.blueprintOpen && ev.key === '-') this.scene.zoomBy(1.18);
      return;
    }
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      if (ev.shiftKey) this.doRedo();
      else this.doUndo();
      return;
    }
    if (mod && ev.key.toLowerCase() === 'y') {
      ev.preventDefault();
      this.doRedo();
      return;
    }
    if (mod) return;
    const key = ev.key.toLowerCase();
    if (key === 'r') {
      ev.preventDefault();
      this.doRotate(ev.shiftKey ? -1 : 1);
      return;
    }
    if (key === 'h') {
      ev.preventDefault();
      this.useHint();
      return;
    }
    if (key === 'delete' || key === 'backspace') {
      if (this.screen === 'studio' && this.studioSelectedKey) {
        ev.preventDefault();
        this.deleteStudioSelection();
      }
      return;
    }
    if (key === ' ' || key === 'enter') {
      if (this.screen === 'play' && this.phase === 'ready-exit') {
        ev.preventDefault();
        this.pressGetOut();
      }
    }
  };

  /* ====================================================================== */
  /* Debug / QA API                                                         */
  /* ====================================================================== */

  /** Open a specific level + mode directly (QA / deep links). */
  debugStartLevel(levelId: string, mode: TrussModeId = 'build'): TrussMasterDebugState {
    if (mode === 'free') this.startFreeBuild();
    else if (mode === 'daily') this.startDaily();
    else this.startLevel(mode, levelId);
    return this.getDebugState();
  }

  debugOpenMode(mode: TrussModeId): TrussMasterDebugState {
    if (mode === 'free') this.startFreeBuild();
    else if (mode === 'daily') this.startDaily();
    else this.startLevel(mode, this.lastRunSpec?.levelId && getLevel(this.lastRunSpec.levelId) ? this.lastRunSpec.levelId : LEVELS[0].id);
    return this.getDebugState();
  }

  debugGoHub(): TrussMasterDebugState {
    this.showHub();
    return this.getDebugState();
  }

  debugSelectComponent(componentId: string): TrussMasterDebugState {
    this.selectComponent(componentId);
    return this.getDebugState();
  }

  /** Place a piece at an explicit pose through the real rules (used by QA). */
  debugPlace(componentId: string, anchor: [number, number, number], orientation = 0): boolean {
    if (!this.engine || this.phase === 'result') return false;
    const res = this.engine.place({ componentId, anchor, orientation });
    if (!res.ok) return false;
    if (this.screen === 'studio') {
      if (res.piece) this.playBuildImpact(res.piece);
      this.afterStudioMutation();
    } else {
      // Mirror the real attemptPlace path: impact, spigot/pin only after a
      // validated connection, and blueprint/reward cue evaluation all fire here.
      if (res.piece) this.playTrussPlaced(res.piece);
      this.afterPlayMutation('place');
    }
    return true;
  }

  /**
   * Solve the current run using the real hint + placement rules (no shortcuts
   * in the engine). Used by browser QA to reach the completion / reward flow.
   */
  debugAutoSolve(opts: { exit?: boolean; maxSteps?: number } = {}): TrussMasterDebugState {
    if (this.screen !== 'play' || !this.cfg || !this.engine) return this.getDebugState();
    if (this.phase === 'preview') this.endMemoryPreview();
    if (!this.cfg.target.length) return this.getDebugState();
    const maxSteps = opts.maxSteps ?? 400;
    let steps = 0;
    while (steps < maxSteps && this.phase === 'playing') {
      const hint = computeHint(this.engine, this.cfg.target);
      if (hint.kind === 'none') break;
      steps += 1;
      if (hint.kind === 'remove') {
        const res = this.engine.remove(hint.key);
        if (!res.ok) break;
        this.afterPlayMutation('solve');
      } else {
        const res = this.engine.place(hint.piece);
        if (!res.ok) break;
        this.afterPlayMutation('solve');
      }
    }
    if (this.phase === 'ready-exit' && opts.exit !== false) this.pressGetOut();
    return this.getDebugState();
  }

  debugGetOut(): TrussMasterDebugState {
    this.pressGetOut();
    return this.getDebugState();
  }

  debugExpireTimer(): TrussMasterDebugState {
    if (this.screen === 'play' && this.cfg && this.phase !== 'result') {
      this.stats.elapsedSec = this.cfg.timeLimitSec + 0.01;
      this.stats.remainingSec = 0;
      this.onTimeout();
    }
    return this.getDebugState();
  }

  debugOpenBlueprint(view?: ViewId): TrussMasterDebugState {
    this.openBlueprint(view ? { view } : undefined);
    return this.getDebugState();
  }

  debugCloseBlueprint(): TrussMasterDebugState {
    this.closeBlueprint();
    return this.getDebugState();
  }

  debugSetViewer(view: ViewId): TrussMasterDebugState {
    if (this.blueprintOpen) this.setViewerView(view);
    return this.getDebugState();
  }

  debugOpenStudio(designId?: string): TrussMasterDebugState {
    this.openStudio(designId ?? null);
    return this.getDebugState();
  }

  debugStartPowerOnDemo(): TrussMasterDebugState {
    this.startPowerOnDemo();
    return this.getDebugState();
  }

  debugSaveDesign(): TrussMasterDebugState {
    this.studioSave();
    return this.getDebugState();
  }

  debugPlayStudio(): TrussMasterDebugState {
    this.studioPlay();
    return this.getDebugState();
  }

  debugStudioAdd(componentId: string, anchor: [number, number, number], orientation = 0): boolean {
    if (this.screen !== 'studio' || !this.engine) return false;
    const res = this.engine.place({ componentId, anchor, orientation });
    if (!res.ok) return false;
    this.afterStudioMutation();
    return true;
  }

  debugReplay(): TrussMasterDebugState {
    this.replayRun();
    return this.getDebugState();
  }

  /** Snapshot of everything QA needs to assert on. */
  getDebugState(): TrussMasterDebugState {
    const cfg = this.cfg;
    const engine = this.engine;
    const goal = cfg && engine && this.screen === 'play' ? engine.evaluateGoal(cfg.target) : null;
    const design = this.currentDesign();
    const designValidation = design ? validateDesign(design) : null;
    const mode = cfg?.mode ?? null;
    const ds = this.hudEl.querySelector<HTMLElement>('#tm-issues');
    const today = this.todayKey();
    const studyPieces = this.screen === 'studio' ? engine?.pieces ?? [] : cfg?.target ?? [];
    const demoStep = POWER_ON_DEMO_STEPS[Math.max(0, Math.min(POWER_ON_DEMO_STEP_COUNT - 1, this.demoNextStep - 1))]!;
    const powerDebug = this.scene.powerOn.debug;
    const hazeDebug = this.scene.powerOn.hazeDebug;
    const stockMode = Boolean(engine?.stock);
    const palette = this.screen === 'hub' || !engine
      ? []
      : componentsInGroup(this.paletteGroup)
          .filter((c) => !stockMode || (engine.stock?.[c.id] ?? 0) > 0)
          .map((c) => ({ id: c.id, name: c.name, stock: stockMode ? engine.stock?.[c.id] ?? 0 : null }));
    return {
      screen: this.screen,
      phase: this.phase,
      blueprintOpen: this.blueprintOpen,
      mode,
      levelId: cfg?.level.id ?? this.studioDesign?.id ?? null,
      levelName: cfg?.level.name ?? this.studioDesign?.name ?? null,
      studioRun: this.studioRun,
      selectedComponent: this.selectedComponent,
      paletteGroup: this.paletteGroup,
      paletteOpen: this.paletteOpen,
      removeMode: this.removeMode,
      ghostEnabled: this.ghostEnabled,
      placed: engine ? clonePieces(engine.pieces) : [],
      placedCount: engine?.pieces.length ?? 0,
      targetCount: cfg?.target.length ?? 0,
      matched: goal?.diff.matched ?? 0,
      missingCount: goal?.diff.missing.length ?? 0,
      extraCount: goal?.diff.extra.length ?? 0,
      structureOk: goal?.structureOk ?? false,
      complete: goal?.complete ?? false,
      issues: goal ? goal.issues.map((i) => i.message) : [],
      hints: this.stats.hints,
      errors: this.stats.errors,
      peeks: this.stats.peeks,
      elapsedSec: Math.round(this.stats.elapsedSec * 100) / 100,
      remainingSec: Math.round(Math.max(0, (cfg?.timeLimitSec ?? 0) - this.stats.elapsedSec) * 100) / 100,
      getoutReady: this.getoutReady,
      audio: this.trussAudioDebug(),
      result: this.lastResult
        ? {
            completed: this.lastResult.completed,
            stars: this.lastResult.stars,
            score: this.lastResult.score,
            newBest: this.lastResult.newBest,
            newAchievements: this.lastResult.newAchievements.map((a) => a.id),
            unlockedLevelId: this.lastResult.unlockedLevelId,
            dailyRanked: this.lastResult.dailyRanked,
            timeoutReason: this.lastResult.timeoutReason,
          }
        : null,
      progress: {
        totalStars: totalStars(this.progress),
        levelsCompleted: levelsCompleted(this.progress),
        unlockedLevels: unlockedLevelCount(this.progress),
        achievementIds: [...this.progress.achievements],
        dailyStreak: this.progress.daily.streak,
        dailyDate: today,
        dailyDoneToday: dailyDone(this.progress, today),
        hasSavedSection: Boolean(this.progress.stats.studioSaved > 0),
      },
      studio:
        this.screen === 'studio' && this.studioDesign && designValidation
          ? {
              id: designValidation ? this.studioDesign.id : '',
              name: this.studioDesign.name,
              dirty: this.studioDirty,
              selectedKey: this.studioSelectedKey,
              designCount: this.studioDesigns.length,
              valid: designValidation.ok,
              errors: designValidation.errors,
              equipmentLines: equipmentList(engine?.pieces ?? []).length,
              dragActive: Boolean(this.studioDrag),
            }
          : null,
      viewer: this.blueprintOpen
        ? {
            view: this.bpView,
            display: this.bpDisplay,
            explode: this.bpExplode,
            labels: this.bpLabels,
            dimensions: this.bpDims,
            autoRotate: this.bpAutoRotate,
          }
        : null,
      camera: this.scene.getCameraDebug(),
      hubMode: this.hubMode,
      palette,
      powerOn: {
        active: this.scene.powerOn.active,
        ...powerDebug,
        elapsed: Math.round(this.scene.powerOn.elapsedSeconds * 100) / 100,
        hazeActive: hazeDebug.active,
        hazePuffs: hazeDebug.puffs,
        hazeOrigin: hazeDebug.origin,
        hazeDirection: hazeDebug.direction,
        logo: hazeDebug.settled,
      },
      demo: this.screen === 'demo'
        ? {
            phase: this.demoPhase,
            elapsed: Math.round(this.demoElapsed * 100) / 100,
            step: this.demoNextStep,
            total: POWER_ON_DEMO_STEP_COUNT,
            group: demoStep.group,
            label: demoStep.label,
            placed: this.demoPlaced.length,
            props: this.demoPropSpecs.map((prop) => prop.id),
            kitModelsReady: kitModelsReady(),
            showReady: this.showReady,
            unloaded: [...this.showReadyUnloaded],
            dollyCabinetsRemaining: this.showReadyDollyRemaining,
          }
        : null,
      kitBench: { modelsReady: kitModelsReady(), thumbnails: Object.keys(KIT_COMPONENT_THUMBNAILS).length },
      kitSpots: [...this.kitSpotLog],
    };
  }

  private trussAudioDebug() {
    try {
      const dbg = this.audio.getAudioDebugState();
      return {
        musicCue: dbg.music.requestedCue,
        playingCue: dbg.music.playingCue,
        ambience: this.trussAmbience,
        lastCueEvent: this.lastCueEvent,
        saidCues: [...this.cueSaid],
        lastImpactId: this.lastTrussImpactId,
        voiceBusy: dbg.voice.busy,
        yardPlays: dbg.yard.plays,
        yardFailures: dbg.yard.failures,
        yardFallbacks: dbg.yard.fallbacks,
      };
    } catch {
      return undefined;
    }
  }
}

/** Save a tiny marker so the lead can check the module is wired without opening the game. */
export const TRUSS_SECTION_MARKER = STORAGE_SECTION_KEY;
