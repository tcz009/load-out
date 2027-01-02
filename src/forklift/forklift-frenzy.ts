import {siteLit} from '../render/day-look/site-lit';
import {JimReactions,frenzyImpactKind,JIM_IDLE_CUE} from '../game/jim-reactions';
import { OpeningLine } from './opening-line';
import {thumbAxes,proportionalDriveSpeed} from './drive-input';
import {leverValue,placeStick,showLever} from '../plant/drive-controls';
import {disposeSceneResources,releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import { teaShift } from '../render/jim-mug';
import { SiteJim } from '../render/site-jim';
import { loadJimV3 } from '../render/jim-v3';
import { JimDrive, YARD_KERB, driveShift } from './jim-truck';
import { FRENZY_TRUCK_X, drivesIntoJim, frenzyJimSpot, type Spot } from './jim-spot';
import {CONES,EDGES,FORKS_DOWN,KERB,SHIFT_M,hits,loadBox,loadCaught,machineBoxes,machineOf,pastIt,pocket,yardRow,wrap,type Box,type Lying,type Pose,type Seat} from './flatbed-yard';
import {Loader,type Yard} from './flatbed-loader';
import {inTheWay} from './flatbed-pack';
import type {Yaw} from '../game/types';
import {Banksman,TALL,type Work} from './flatbed-banksman';
import {atGate,GATE_TURN,GateMan} from './gate-man';
import {CREW_ROW,CrewTurn} from '../plant/crew-turn';
import {GlassControls} from '../plant/glass-controls';
import {signWord} from '../plant/banksman';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin} from '../render/crew-skin';
import {CAB_UP,FLATBED_DRIVER,FlatbedDriver} from './flatbed-driver';
import {leavingShot,looksAlong,strapsShot,whole,type Shot,type Subject} from './flatbed-shots';
import {MachineLamps} from './machine-lamps';
import {sizeOf} from './flatbed-away';
import {GateDrawn,SendOff,StrapsDrawn,strapsFor} from './flatbed-send-off';
import {SkipEnding} from '../ui/skip-ending';
import {forkReach,FLEET_BED_TOP,aimedAt,balanceOf,bedLine,bedPlace,helped,loadLine,lorryBoxes,overBed,pickState,besides,setDownAt,steerFor,type Line,type Lorry,type PickState,type SetDownTry} from './flatbed-load';
import type { CrewKitDef } from '../game/progression';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {surfaceAt,surfaceGrip,SURFACE_LABEL,TERRAIN_BANDS} from './terrain';
import {markCrew} from '../venues/creative-career';
import * as THREE from 'three';
import {keepPicture} from '../render/keep-picture';
import { CargoState } from '../game/board';
import { equipmentDef } from '../game/equipment';
import { orientationQuaternion } from '../game/orientation';
import { AudioEngine } from '../game/audio';
import { CrewChat } from '../game/crew-chat';
import {
  ambienceForForkliftEnvironment,
  banterGapMs,
  banterPoolForContext,
  engineKindForForklift,
  firstBanterDelayMs,
  forkliftCompletionCues,
  freshCues,
  hornForForkliftKind,
  impactSoundForEquipment,
  impactVolume,
  nextImpactVariant,
  ONCE_PER_RUN_CUES,
  recentOptionalEvents,
  yardFallback,
  type ForkliftEngine,
  type OptionalHistoryEntry,
} from '../ui/audio-mapping';
import {
  CELL,
  BED_TOP,
  addBox,
  addCylinder,
  buildCargoVisual,
  buildFlatbed,
  buildForklift,
  isSharedForkliftMaterial,
  mat,
  type FlatbedRig,
  type ForkliftRig,
} from './forklift-rigs';
import {
  FLATBEDS,
  FORKLIFT_ENVIRONMENT_NAMES,
  FORKLIFT_LEVELS,
  FORKLIFT_LOADS,
  FORKLIFTS,
  forkliftSpec,
  forkliftUnlocked,
  type FlatbedSpec,
  type ForkliftEnvironment,
  type ForkliftLevel,
  type ForkliftSpec,
} from './forklift-data';
import '../plant/banksman.css';
import './forklift.css';

/** What is still wrong with the forks, in the order a driver puts it right. */
const PICK_WORDS: Record<PickState, string> = {
  ready: 'Lined up. Tap PICK UP or raise the forks',
  high: 'Lower the forks to the pallet',
  low: 'Raise the forks to the load',
  square: 'Square up: face the long side of the load',
  across: 'A bit to one side. Back up and line up, or use SIDE SHIFT',
  in: 'Drive the forks further in',
  off: 'Drive up to the long side of a load',
};
const JIM_ROOM = 0.55;
/** Keys that take the machine back from the crew. */
const DRIVING = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'r', 'f', 't', 'g', 'z', 'c']);
/** Where every shift starts, clear of the stock and of the lorry's way out. */
const START = { x: -8.6, z: -6.4, heading: Math.PI / 2 };
const SAVE_KEY = 'loadout.forklift.v1';
const UP = 1 as const;
const ZERO = 0 as const;
const YAW_ZERO = 0 as const;
const BAY = { minX: -13.15, maxX: 13.5, minZ: -8.7, maxZ: 9.5 } as const;

export interface ForkliftProgress {
  stars: Record<string, number>;
  bestScore: Record<string, number>;
  plays: Record<string, number>;
}

export function readForkliftProgress(): ForkliftProgress {
  const blank: ForkliftProgress = { stars: {}, bestScore: {}, plays: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Partial<ForkliftProgress>;
    for (const key of Object.keys(blank) as (keyof ForkliftProgress)[]) {
      if (raw[key] && typeof raw[key] === 'object') blank[key] = { ...(raw[key] as Record<string, number>) };
    }
  } catch {
    // A corrupt optional forklift save should never stop LOAD OUT from starting.
  }
  return blank;
}

export function forkliftStars(): number {
  return Object.values(readForkliftProgress().stars).reduce((sum, value) => sum + value, 0);
}

export function forkliftLevelCount():number{return FORKLIFT_LEVELS.length;}
export function forkliftLevelsDone(): number {
  const progress = readForkliftProgress();
  return FORKLIFT_LEVELS.filter((level) => (progress.stars[level.id] ?? 0) > 0).length;
}

function writeForkliftProgress(progress: ForkliftProgress): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Private mode / quota: the current run still works, only persistence is skipped.
  }
}

function levelUnlocked(progress: ForkliftProgress, index: number): boolean {
  if (index === 0) return true;
  return (progress.stars[FORKLIFT_LEVELS[index - 1].id] ?? 0) > 0;
}

export function tierUnlocked(progress: ForkliftProgress, spec: ForkliftSpec): boolean {
  if(spec.separateJob)return true;if (spec.future) return false;
  const first=FORKLIFT_LEVELS.findIndex(l=>l.forkliftId===spec.id);return first>=0&&levelUnlocked(progress,first);
}

export interface ForkliftOptions {
  audio: AudioEngine;
  onExit: () => void;
  onTelehandler?:()=>void;
  reducedMotion?:boolean;
  crewKit: CrewKitDef;
}

type YardLoop = ReturnType<AudioEngine['startYardLoop']>;
type VoiceDelivery = NonNullable<ReturnType<AudioEngine['requestVoice']>>;

interface CargoEntity {
  uid: string;
  loadId: string;
  typeId: string;
  label: string;
  truck: number;
  visual: ReturnType<typeof buildCargoVisual>;
  group: THREE.Group;
  state: 'yard' | 'carried' | 'loaded';
  origin: [number, number];
  /** how it stands in the yard */
  yaw: number;
}

interface RuntimeTruck {
  spec: FlatbedSpec;
  rig: FlatbedRig;
  state: CargoState;
  x: number;
  z: number;
}

const ENV: Record<ForkliftEnvironment, { sky: string; ground: string; pad: string; accent: string; secondary: string }> = {
  sunny_warehouse: { sky: '#dff5ff', ground: '#f1e6c9', pad: '#c5d0d9', accent: '#ffc536', secondary: '#ff7b56' },
  equipment_yard: { sky: '#a7dcff', ground: '#bddf95', pad: '#b8bec7', accent: '#ff9a2e', secondary: '#2a88d8' },
  festival_field: { sky: '#bce8ff', ground: '#9cd499', pad: '#c6bbaa', accent: '#f65a69', secondary: '#ffcb2d' },
  stadium: { sky: '#d6efff', ground: '#91ce67', pad: '#c4c7ce', accent: '#255bb1', secondary: '#ffc72e' },
  exhibition: { sky: '#e4edff', ground: '#e2d9c6', pad: '#c4c5ce', accent: '#d8449c', secondary: '#25b7c7' },
  london_backstage: { sky: '#b4cee7', ground: '#9d9a94', pad: '#b8b4ad', accent: '#dd4746', secondary: '#ffe066' },
  night_floodlights: { sky: '#121b3e', ground: '#313450', pad: '#4b4b63', accent: '#52dcff', secondary: '#ff62ba' },
};

function angleDelta(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function shortWait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}


export class ForkliftFrenzy {
  readonly root: HTMLDivElement;
  private readonly ui: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly audio: AudioEngine;
  private readonly progress: ForkliftProgress;
  private readonly onExit: () => void;
  private readonly onTelehandler?:()=>void;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  private world = new THREE.Group();
  private envAnimated: { obj: THREE.Object3D; axis: 'y' | 'z'; phase: number; amp: number; base: number }[] = [];
  private mode: 'hub' | 'play' | 'result' = 'hub';
  /** True after a valid Strap & Send while the loading board closes. */
  /** The load is safe and strapping up: the clock has stopped and the result is saved. */
  private finishing = false;
  private sendOff: SendOff | null = null;
  private gate: GateDrawn | null = null;
  private straps: StrapsDrawn[] = [];
  private skipper: SkipEnding | null = null;
  /** Who has the forklift: the player, or the crew for one move or all of it. */
  private readonly turn = new CrewTurn();
  private readonly glass: GlassControls;
  private hands: Loader | null = null;
  private tries = 0;
  /** Seconds the player has had it, for a shift against the clock. */
  private own = 0;
  /** Terry, who sees the driver in when a tall load hides the bed, and Lee on the gate. */
  /** Who is at the wheel, and where the machine was when the picture was last taken from the seat. */
  private driver: FlatbedDriver | null = null;
  private cabAt: { x: number; z: number; heading: number } | null = null;
  private banksman: Banksman | null = null;
  private terry: { crew: ReturnType<typeof makeMojoCrew>; cast: CrewCast } | null = null;
  private lee: GateMan | null = null;
  private result: { stars: number; score: number; cues: () => void } | null = null;
  /** The player only has the machine back during the finish to drive it out of the lorry's way. */
  private get handsOffNow(): boolean { return this.finishing && this.sendOff?.stage !== 'clear'; }
  private level: ForkliftLevel = FORKLIFT_LEVELS[0];
  private levelIndex = 0;
  private spec: ForkliftSpec = FORKLIFTS[0];
  private rig: ForkliftRig | null = null;
  private trucks: RuntimeTruck[] = [];
  private cargos: CargoEntity[] = [];
  private carry: CargoEntity | null = null;
  /** How the load on the forks lies on them. */
  private seat: Seat | null = null;
  /** The player asked for the load to go down: the forks lower until it stands. */
  private lowering = false;
  /** Seconds the lever has been held down on a load that already stands. */
  private resting = 0;
  /** How far below the forks a load just taken still is, while they take the weight. */
  private slack = 0;
  /** Loads settling the last few inches into place. */
  private settling: { group: THREE.Group; from: THREE.Vector3; turn: THREE.Quaternion; to: THREE.Vector3; end: THREE.Quaternion; t: number }[] = [];
  private carriedTargetTruck = -1;
  private ghost: THREE.Group | null = null;
  private jim: SiteJim | null = null;
  private jimSpot: Spot = { x: 0, z: 0 };
  /** On some shifts he has a truck of his own to move. */
  private jimDrive: JimDrive | null = null;
  /** Where the finish is being watched from. */
  private stand: { off: SendOff; stage: string; next: number; tall: boolean; eye: THREE.Vector3 } | null = null;
  private readonly crewKit: CrewKitDef;
  /** Seconds of opening brief left; the clock waits for it unless you drive off. */
  private briefing = 0;
  private jimClock = 0;
  private introDriving=false;
  private gafferReducedMotion=false;
  private gafferText = '';
  private gafferTimer = 0;
  private elapsed = 0;
  private damage = 0;
  private hitCooldown = 0;
  private paused = false;
  private manualPause=false;
  private contextLost = false;
  private rafDriven = false;
  private keys = new Set<string>();
  private held = new Set<string>();
  private heldPointers=new Map<number,{action:string;target:HTMLElement}>();
  /** The spring-back lift lever: whose thumb is on it, and how far it is pushed. */
  private lever = { id: null as number | null, value: 0 };
  private joystick = { x: 0, y: 0, steer:0,throttle:0, originX:0,originY:0, pointer: null as number | null };
  private driveButtons=false;
  private heldKeyboard=new Map<string,string>();
  private input = { x: 0, y: 0, throttle: 0, steer: 0, lift: 0, tilt: 0, shift: 0 };
  private fork = { x: -8.6, z: -6.4, heading: Math.PI / 2, speed: 0, steer: 0, lift: 0, tilt: 0, shift: 0, roll: 0 };
  private cameraMode: 'iso' | 'follow' | 'cab' | 'overhead' | 'forks' | 'orbit' = 'iso';
  private beforeForkView: 'iso' | 'follow' | 'cab' | 'overhead' | 'orbit' = 'follow';
  /** World-space orbit around the forklift; not tied to its steering heading. */
  private orbitYaw = -Math.PI / 2;
  private orbitPitch = 0.62;
  private orbitDistance = 7;
  private lookPointer: number | null = null;
  private lookLast = { x: 0, y: 0 };
  private lookTouches = new Map<number,{x:number;y:number}>();
  private preferFreeCamera=false;
  private orbitHintShown = false;
  private creepEnabled = false;
  private guide: THREE.Group | null = null;
  private guideMaterial = new THREE.MeshBasicMaterial({ color: '#ffd84e', depthTest: false, depthWrite: false, transparent: true, opacity: 0.86 });
  private guideGeometry = new THREE.BoxGeometry(0.045, 0.016, 0.36);
  private camPos = new THREE.Vector3(17, 20, 21);
  private camLook = new THREE.Vector3(0, 0, 0);
  private cameraFov = 46;
  private lastTime = 0;
  private toastTimer = 0;
  private toastText = '';
  private beaconClock = 0;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private beepAt = 0;
  private hydraulicAt = 0;
  // Yard sound wiring (Forklift Frenzy): engine loops, mast hydraulics, impacts, banter.
  private engineKind: ForkliftEngine = 'diesel';
  private engineIdleLoop: YardLoop | null = null;
  private enginePullLoop: YardLoop | null = null;
  private mastLoop: YardLoop | null = null;
  private hydraulicsHeld = false;
  private hydraulicDir: 'up' | 'down' | 'other' = 'other';
  private cueSaid = new Set<string>();
  private reactions = new JimReactions();
  private reactionIdle = 0;
  private easterUnsafeContact = false;
  private lastCueEvent: string | null = null;
  private nextBanterAt = 20;
  private recentOptional: OptionalHistoryEntry[] = [];
  private lastBanterPool: string[] = [];
  private impactVariant: 1 | 2 | 0 = 0;
  private lastImpactAt = 0;
  private lastImpactId: string | null = null;
  private straightTime = 0;
  private ambienceId: string | null = null;
  private readonly chat: CrewChat<'forklift'>;
  private forkliftVoiceActive(): boolean {
    try {
      return this.audio.getAudioDebugState().voice.active;
    } catch {
      return false;
    }
  }
  private confetti: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; spin: number }[] = [];
  private celebrationTime = 0;
  private autoAssist = true;
  private modal: HTMLElement | null = null;
  private suppressClick = false;
  private destroyed = false;
  private readonly localEvents=new AbortController();
  private borrowed=new Set<Owned>();
  private tickBound = (dt: number): void => this.update(dt);

  constructor(host: HTMLElement, options: ForkliftOptions) {
    this.audio = options.audio;
    this.chat = new CrewChat(options.audio, 'forklift');
    this.gafferReducedMotion=options.reducedMotion===true||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.crewKit=options.crewKit;
    this.onExit = options.onExit;
    this.onTelehandler=options.onTelehandler;
    this.root = document.createElement('div');
    this.root.className = 'ff-root';
    this.root.dataset.mode = 'hub';
    this.root.innerHTML = `<canvas class="ff-canvas" aria-label="Forklift Frenzy driving view"></canvas><p class="ff-warming" role="status"></p><div class="ff-ui"></div>`;
    host.appendChild(this.root);
    this.canvas = this.root.querySelector<HTMLCanvasElement>('.ff-canvas')!;
    this.ui = this.root.querySelector<HTMLDivElement>('.ff-ui')!;
    this.glass=new GlassControls(this.ui,{words:[]},this.localEvents.signal);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });siteLit(this.renderer,'outdoors',{hour:()=>this.level?.environment==='night_floodlights'?1:0});keepPicture(this.renderer);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.progress = readForkliftProgress();
    this.scene.background = new THREE.Color(ENV.sunny_warehouse.sky);
    this.bindEvents();
    this.showHub();
    this.resize();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.chat.destroy();
    this.clearInputs();this.localEvents.abort();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('blur', this.clearInputs);
    window.removeEventListener('pointermove',this.onPointerMove);window.removeEventListener('pointerup',this.onPointerUp);window.removeEventListener('pointercancel',this.onPointerUp);window.removeEventListener('lostpointercapture',this.onPointerUp,true);this.canvas.removeEventListener('wheel',this.onCameraWheel);
    this.stopForkliftAudio({ withStopSound: false, release: true });
    try {
      this.audio.stopVoice();
      this.audio.setAmbience(null, { fade: 0.3 });
    } catch {
      // Audio is optional; teardown must always finish.
    }
    this.clearLevel();
    this.root.remove();
    this.guideMaterial.dispose();
    this.guideGeometry.dispose();
    releaseBorrowedResources(this.borrowed);this.renderer.dispose();this.renderer.forceContextLoss();this.root.replaceChildren();this.ui.replaceChildren();
  }

  /** Honest active-model snapshot for debug / QA (GLB vs procedural fallback). */
  getDebugState() {
    const forklift = this.rig ? { ...this.rig.fleet } : null;
    return {
      mode: this.mode,
      paused:this.manualPause,terrain:surfaceAt(this.level.terrain,this.fork.x,this.fork.z),
      levelId: this.level.id,
      levelIndex: this.levelIndex,
      cameraMode: this.cameraMode,
      cameraOrbit: { yaw: this.orbitYaw, pitch: this.orbitPitch, distance: this.orbitDistance, dragging: this.lookPointer !== null },
      creeping: this.isCreeping(),
      controls:{mode:this.driveButtons?'buttons':'stick',throttle:this.input.throttle,steer:this.input.steer,lift:this.input.lift,tilt:this.input.tilt,shift:this.input.shift,activePointer:this.joystick.pointer!==null,held:[...this.held]},
      pickupReady: this.pickupAlignment() === 'ready',
      fork: { ...this.fork },
      driver: this.driver?.snapshot() ?? null,
      machine: { ...machineOf(this.spec.id) },
      cargoArt:this.cargos.map(c=>({id:c.loadId,art:c.visual.artState})),
      dropsides: this.trucks.map((truck) => ({ truckId: truck.spec.id, ...truck.rig.getDropsideState() })),
      fleet: {
        forklift,
        flatbeds: this.trucks.map((truck) => ({ id: truck.spec.id, ...truck.rig.fleet, fit: truck.rig.getFitReport() })),
        fit: this.trucks.map((truck) => truck.rig.getFitReport()),
      },
      audio: this.forkliftAudioDebug(),
    };
  }

  /**
   * Machine-readable flatbed fit / alignment report for every truck in the
   * active shift. Empty before a shift is built; rows are measured from the
   * loaded GLBs and cover deck surfaces, wheel contact, silhouette containment
   * and cargo support.
   */
  getFleetFitReport() {
    const rows = this.trucks
      .map((truck) => truck.rig.getFitReport())
      .filter((row): row is NonNullable<typeof row> => row !== null);
    return { scope: 'forklift' as const, levelId: this.level.id, rows };
  }

  private forkliftAudioDebug() {
    try {
      const dbg = this.audio.getAudioDebugState();
      return {
        engineKind: this.engineKind,
        idleLoop: this.engineIdleLoop?.id ?? null,
        pullLoop: this.enginePullLoop?.id ?? null,
        mastLoop: this.mastLoop?.id ?? null,
        ambience: this.ambienceId,
        musicCue: dbg.music.requestedCue,
        lastCueEvent: this.lastCueEvent,
        saidCues: [...this.cueSaid],
        voiceBusy: dbg.voice.busy,
        banter: {
          mode: this.audio.getSettings().banterFrequency,
          nextBanterAt: +this.nextBanterAt.toFixed(2),
          elapsed: +this.elapsed.toFixed(2),
          recentOptional: recentOptionalEvents(this.recentOptional, Date.now()),
          lastPool: [...this.lastBanterPool],
        },
        yard: dbg.yard,
      };
    } catch {
      return null;
    }
  }

  update(dt: number): void {
    if (this.destroyed || this.mode === 'hub' || this.paused || this.manualPause || this.contextLost) return;
    const step = Math.min(0.045, Math.max(0, dt));
    this.updateDropsides(step);
    this.jimClock += step;
    this.jim?.update(step, this.jimClock, this.camera);
    if (this.mode === 'result') {
      this.celebrationTime += step;
      for (const item of this.envAnimated) item.obj.rotation[item.axis] = item.base + Math.sin(this.beaconClock * 1.6 + item.phase) * item.amp;
      this.tickConfetti(step);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.finishing) {
      this.celebrationTime += step;
      this.beaconClock += step;
      this.stepSendOff(step);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.keys.size || this.held.size || this.joystick.pointer !== null) this.introDriving=true;
    if (this.turn.on) this.introDriving = true;
    this.briefing = Math.max(0, this.briefing - step);
    this.celebrationTime += step;
    this.beaconClock += step;
    this.toastTimer = Math.max(0, this.toastTimer - step);
    this.gafferTimer = Math.max(0, this.gafferTimer - step);
    for (const item of this.envAnimated) {
      const v = Math.sin(this.beaconClock * 1.6 + item.phase) * item.amp;
      if (item.axis === 'y') item.obj.rotation.y = item.base + v;
      else item.obj.rotation.z = item.base + v;
    }
    if (this.hands) this.hands.spare = 6;
    // Terry's hands and feet keep the job's time, so they stay together when the crew work at 2x and 4x.
    const job=this.turn.run(step, (dt) => this.work(dt));
    this.drawTerry(job);
    this.updatePickupGuide();
    this.updateGhost();
    this.lookForRoom();
    this.updateCamera(step);
    this.updateYardAudio(step);
    this.updateHud();
    this.ui.dataset.rendered = 'true';
    this.tickConfetti(step);
    if (this.level.timeLimit && this.own >= this.level.timeLimit) this.failRun();
    if (!this.level.timeLimit && this.elapsed > 8) this.chat.at('settled', () => this.mode === 'play' && !this.finishing && !this.paused && !this.manualPause && this.gafferTimer <= 0);
    if (this.opening.due()) { this.root.dataset.drawn = 'true'; this.sayOpening(); }
    if (this.warming) return;
    this.renderer.render(this.scene, this.camera);
    this.opening.drew();
  }

  /** One small step of the yard: whoever has the machine drives it. False once the lorry is being sent. */
  private work(dt: number): boolean {
    // Briefing is free while stationary, but real driving always advances time.
    if ((this.briefing <= 0 || this.introDriving) && !this.warming) { this.elapsed += dt; if (!this.turn.on) this.own += dt; }
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    this.takeHands(dt);
    if (this.finishing) return false;
    this.stepForklift(dt);
    this.updateForkRig(dt);
    this.slack = Math.max(0, this.slack - dt * 1.1);
    this.updateCarried();
    this.updateSettling(dt);
    this.banksman?.step(dt, this.approaching());
    return true;
  }

  // ----- The crew, and the three buttons that ask them -------------------------

  private crewPress(k: string): void {
    if (this.mode !== 'play' || this.destroyed || this.manualPause || this.paused || this.handsOffNow) return;
    const changed = this.turn.press(k);
    if (changed === null) return;
    if (changed) {
      this.clearInputs();
      this.tries = 0;
      this.hands = this.turn.on ? this.newHands() : null;
    }
    this.updateHud();
  }

  private newHands(): Loader {
    const hands = new Loader(Math.floor(this.elapsed * 60) + this.tries * 101 + 1, 7).begin(this.yard());
    if (this.finishing) hands.leave({ x: START.x, z: START.z, heading: START.heading });
    return hands;
  }

  /** The player has touched something: it is theirs at once. */
  private yours(): void {
    if (!this.turn.on) return;
    this.turn.off();
    this.hands = null;
    this.updateHud();
  }

  private crewsPress = false;
  /** What stops the forks going up or down. */
  private heldUp: { part: string; id: string } | null = null;
  private takeHands(dt: number): void {
    this.readInputs();
    if (this.turn.on && Object.values(this.input).some((v) => typeof v === 'number' && Math.abs(v) > 0.02)) this.yours();
    if (!this.turn.on) return;
    const hands = this.hands ??= this.newHands();
    const ready = !this.finishing && !this.carry && this.isReadyToSend();
    if (this.turn.over(this.finishing ? 'clear' : ready ? 'send' : this.carry ? `on ${this.carry.uid}` : `fetch ${this.loadedCount()}`)) {
      this.hands = null;
      return;
    }
    if (ready) { this.tryFinish(); this.hands = null; return; }
    const fk = this.fork, want = hands.step(this.yard(), dt);
    // A load on its way down is left alone; crooked forks are put straight before they are used.
    if (this.lowering) Object.assign(want, { throttle: 0, lift: 0 });
    const straight = (v: number): number => (Math.abs(v) > 0.03 ? -Math.sign(v) : 0);
    Object.assign(this.input, { throttle: want.throttle, steer: -want.steer, lift: want.lift, tilt: straight(fk.tilt), shift: this.carry ? 0 : -straight(fk.shift) });
    if (want.press) {
      const had = this.carry;
      this.crewsPress = true;
      this.primaryAction();
      this.crewsPress = false;
      if (!had && this.carry) hands.taken();
    }
    if (!hands.lost) return;
    // Another go with fresh eyes, and if that is no good the player is told what will help.
    if (++this.tries < 4) { this.hands = this.newHands(); return; }
    this.yours();
    this.toast('No way round from here. Drive into the open, then press the crew button again.');
  }

  /** What the banksman can see of the machine and its load. */
  private approaching(): Work {
    const pose = this.pose(), base = { machine: machineOf(this.spec.id), pose, speed: this.fork.speed, steer: this.fork.steer, forks: this.forkHeight(), seat: this.seat };
    const none: Work = { ...base, lorry: null, index: 0, z: 0, half: 0, need: null };
    if (!this.carry || !this.seat || this.seat.height < TALL || this.finishing) return none;
    const index = this.carry.truck, line = this.assistLine(), load = this.carriedBox()!;
    if (!line || Math.abs(wrap(line.heading - pose.heading)) > 1.1) return none;
    const spot = this.spot(), left = this.assistGap(line), place = spot && 'place' in spot.put ? spot.put.place : null;
    if (left > 8 || left < -1.5) return none;
    const half = Math.abs(Math.sin(load.yaw)) * load.hw + Math.abs(Math.cos(load.yaw)) * load.hd;
    return { ...base, lorry: this.lorries()[index]!, index, z: place ? place.z : line.z, half, need: { left, ask: place ? 0 : this.fork.steer - steerFor(pose, line), speed: this.fork.speed, on: !!place } };
  }

  private drawTerry(job: number): void {
    if (!this.terry || !this.banksman) return;
    this.banksman.pose(this.terry.crew.actors[0]!, this.beaconClock, THREE.Vector3, this.gafferReducedMotion);
    this.terry.cast.update(job, this.camera, this.renderer.domElement.height);
  }

  /** Somebody at the wheel, once the machine and the person are both here. */
  private seatDriver(rig: ForkliftRig): Promise<void> {
    return Promise.all([loadCrewSkin(FLATBED_DRIVER), rig.loadFleetModel()]).then(([model]) => {
      const body = rig.fleet.code ? rig.fleetModel?.node(rig.fleet.code) : null;
      if (!this.destroyed && this.rig === rig && model && body) this.driver = FlatbedDriver.seat(body, model);
    });
  }

  /** Terry and Lee, once their models are here. Without them the job runs just the same. */
  private bringCrew(): Promise<void> {
    const level = this.trucks;
    return Promise.all([loadCrewSkin('terry'), loadCrewSkin('lee')]).then(([terry, lee]) => {
      if (this.destroyed || this.trucks !== level) return;
      if (terry) {
        const crew = makeMojoCrew('crew', 1), cast = new CrewCast(this.audio);
        cast.add('terry', crew.actors[0]!, terry);
        this.scene.add(crew.actors[0]!.root);
        this.terry = { crew, cast };
        this.banksman = new Banksman(this.lorries());
      }
      if (lee && this.gate && this.sendOff?.stage === 'straps' && !this.finishing) {
        this.lee = new GateMan(lee, this.scene, this.gate, this.audio, (events) => this.audio.requestVoice(events), this.gafferReducedMotion);
        this.sendOff.hold = { ...GATE_TURN };
      }
    });
  }

  private bindEvents(): void {
    const signal=this.localEvents.signal;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('blur', this.clearInputs);
    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.contextLost = true;this.clearInputs();
      this.toast('Graphics restarted — hang on.');
    },{signal});
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.toast('Back on the forks.');
    },{signal});
    this.ui.addEventListener('click', this.onUiClick,{signal});
    this.ui.addEventListener('pointerdown', this.onUiPointerDown,{signal});
    window.addEventListener('pointermove', this.onPointerMove, { passive: false });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('lostpointercapture',this.onPointerUp,true);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown,{signal});
    this.canvas.addEventListener('wheel',this.onCameraWheel,{passive:false});
  }

  private onResize = (): void => this.resize();

  private resize(): void {
    const width = this.canvas.clientWidth || this.root.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || this.root.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  private onVisibility = (): void => {
    if (document.hidden) {
      this.paused = true;
      this.clearInputs();
    } else {
      this.paused = false;
      this.lastTime = performance.now();
    }
  };

  private clearInputs = (): void => {
    const stick=this.ui.querySelector<HTMLElement>('.ff-stick'),captures=[...this.heldPointers.entries()].map(([pointer,{target}])=>({pointer,target}));
    if(stick&&this.joystick.pointer!==null)captures.push({pointer:this.joystick.pointer,target:stick});
    this.keys.clear();this.heldKeyboard.clear();
    this.held.clear();for(const {target} of this.heldPointers.values())target.classList.remove('is-held');this.heldPointers.clear();
    this.ui.querySelectorAll('.is-held').forEach(el=>el.classList.remove('is-held'));
    this.joystick.x=0;this.joystick.y=0;this.joystick.steer=0;this.joystick.throttle=0;this.joystick.pointer=null;
    this.pullLever(null);
    this.lookPointer = null;this.lookTouches.clear();
    for(const {pointer,target} of captures)try{if(target.hasPointerCapture(pointer))target.releasePointerCapture(pointer);}catch{}
    Object.assign(this.input,{x:0,y:0,throttle:0,steer:0,lift:0,tilt:0,shift:0});
    this.fork.speed=0;this.fork.steer=0;
    this.paintJoystick();this.updateDriveState();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.mode !== 'play' || this.destroyed || this.handsOffNow) return;
    const target = event.target as HTMLElement | null;
    if (target?.matches('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if((key===' '||key==='enter')&&target?.closest('.ff-ui button')&&!target.closest('[data-ff-hold]'))return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if(key==='p'||key==='escape'){if(!event.repeat){event.preventDefault();event.stopImmediatePropagation();this.togglePause();}return;}
    if(this.manualPause||this.paused)return;
    const heldControl=target?.closest<HTMLElement>('[data-ff-hold]');
    if(heldControl&&(key===' '||key==='enter')){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat){const action=heldControl.dataset.ffHold!;this.heldKeyboard.set(key,action);this.held.add(action);heldControl.classList.add('is-held');}return;}
    this.keys.add(key);
    if (DRIVING.has(key)) this.yours();
    if (event.repeat) return;
    if (key === 'v') this.cycleCamera();
    if (key === 'x') this.toggleForkView();
    if(key==='m')this.toggleFreeCamera();
    if(key==='+'||key==='=')this.zoomOrbit(.82);
    if(key==='-')this.zoomOrbit(1.22);
    if (key === 'e') this.toggleCreep();
    if (key === 'h') this.horn();
    if (key === ' ' || key === 'enter') this.primaryAction();
    if (key === 'n') this.toggleAssist();
    if (key === 'b') this.crewPress('crew-whole');
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    const key=event.key.toLowerCase();this.keys.delete(key);const action=this.heldKeyboard.get(key);if(action){this.heldKeyboard.delete(key);if(![...this.heldKeyboard.values()].includes(action)&&![...this.heldPointers.values()].some(v=>v.action===action)){this.held.delete(action);this.ui.querySelector('[data-ff-hold="'+action+'"]')?.classList.remove('is-held');}event.preventDefault();}
  };

  private onUiClick = (event: MouseEvent): void => {
    const crew = (event.target as Element | null)?.closest<HTMLElement>('[data-pt^=crew-]');
    if (crew) { this.crewPress(crew.dataset.pt!); return; }
    const el = (event.target as Element | null)?.closest<HTMLElement>('[data-ff]');
    if (!el) return;
    const action = el.dataset.ff;
    if(action==='pause'||action==='resume'){this.togglePause();return;}
    if(action==='telehandler'){this.onTelehandler?.();return;}
    if (action === 'exit') {
      this.exitToLoadout();
    } else if (action === 'level') {
      this.startLevel(Number(el.dataset.index ?? 0));
    } else if (action === 'hub') {
      this.showHub();
    } else if(action==='drive-controls'){this.clearInputs();this.driveButtons=!this.driveButtons;this.updateDriveUi();
    } else if(action==='follow-camera'){this.cameraMode='follow';this.preferFreeCamera=false;this.updateCamera(.16);this.updateHud();
    } else if (action === 'camera') {
      this.cycleCamera();
    } else if(action==='free-camera'){this.toggleFreeCamera();
    } else if(action==='camera-zoom-in'){this.zoomOrbit(.80);
    } else if(action==='camera-zoom-out'){this.zoomOrbit(1.25);
    } else if (action === 'fork-view') {
      this.toggleForkView();
    } else if (action === 'creep') {
      this.toggleCreep();
    } else if (action === 'horn') {
      this.horn();
    } else if (action === 'assist') {
      this.toggleAssist();
    } else if (action === 'primary') {
      this.primaryAction();
    } else if (action === 'send') {
      this.yours();
      this.tryFinish();
    } else if (action === 'retry') {
      this.startLevel(this.levelIndex);
    } else if (action === 'next') {
      this.startLevel(Math.min(FORKLIFT_LEVELS.length - 1, this.levelIndex + 1));
    }
  };

  private onUiPointerDown = (event: PointerEvent): void => {
    if (this.mode !== 'play'||this.manualPause||this.paused||this.handsOffNow||(event.pointerType==='mouse'&&event.button!==0)) return;
    const target = (event.target as Element | null)?.closest<HTMLElement>('[data-ff-hold]');
    if (target) {
      event.preventDefault();
      if (target.closest('.pt-lift')) {
        if (this.lever.id !== null) return;
        this.lever.id=event.pointerId;try{target.setPointerCapture(event.pointerId);}catch{/* global release still stops motion */}
        this.pullLever(event.clientY);return;
      }
      this.held.add(target.dataset.ffHold ?? '');
      target.classList.add('is-held');
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a convenience, not required.
      }
      this.heldPointers.set(event.pointerId,{action:target.dataset.ffHold??'',target});
      return;
    }
    const under = event.target as Element | null;
    // The strip round the stick belongs to it too; there is no dead ground for a thumb.
    const stick = under?.closest<HTMLElement>('.ff-stick') ?? (under?.closest('.ff-drive-zone') && !under.closest('button') ? this.nearStick(event) : null);
    if (stick && this.joystick.pointer === null) this.takeStick(stick,event);
  };

  private takeStick(stick:HTMLElement,event:PointerEvent):void{
    event.preventDefault();
    this.joystick.pointer = event.pointerId;
    this.joystick.originX=event.clientX;this.joystick.originY=event.clientY;
    if(event.pointerType==='touch')placeStick(stick,event.clientX,event.clientY,{left:0,right:innerWidth,top:0,bottom:innerHeight});
    try{stick.setPointerCapture(event.pointerId);}catch{/* global release still stops motion */}
    this.updateJoystick(event);
  }
  /** A thumb that lands just off the stick still means the stick. */
  private nearStick(event:PointerEvent):HTMLElement|null{
    const stick=this.ui.querySelector<HTMLElement>('.ff-stick');if(!stick||stick.hidden||event.pointerType!=='touch'||this.joystick.pointer!==null)return null;
    const r=stick.getBoundingClientRect(),reach=56;return event.clientX<r.right+reach&&event.clientX>r.left-reach&&event.clientY>r.top-reach&&event.clientY<r.bottom+reach?stick:null;
  }
  /** `null` lets go: the lever springs back to the middle. */
  private pullLever(y:number|null):void{
    const el=this.ui.querySelector<HTMLElement>('.pt-lift');if(y===null||!el)this.lever={id:null,value:0};
    else{const r=el.getBoundingClientRect();this.lever.value=leverValue(y,r.top,r.height);}
    if(el)showLever(el,this.lever.value,this.lever.id!==null);
  }

  private onPointerMove = (event: PointerEvent): void => {
    if(this.lookTouches.has(event.pointerId)){
      const prev=[...this.lookTouches.values()];this.lookTouches.set(event.pointerId,{x:event.clientX,y:event.clientY});const next=[...this.lookTouches.values()];
      if(prev.length===2&&next.length===2){const before=Math.hypot(prev[0].x-prev[1].x,prev[0].y-prev[1].y),after=Math.hypot(next[0].x-next[1].x,next[0].y-next[1].y);if(before>5&&after>5)this.orbitDistance=THREE.MathUtils.clamp(this.orbitDistance*before/after,3.5,16);this.lookLast={x:event.clientX,y:event.clientY};}
      else if(event.pointerId===this.lookPointer)this.updateOrbitDrag(event);
      event.preventDefault();return;
    }
    if (event.pointerId === this.lookPointer) {
      this.updateOrbitDrag(event);
      event.preventDefault();
      return;
    }
    if (event.pointerId === this.lever.id) { this.pullLever(event.clientY); return; }
    if (event.pointerId !== this.joystick.pointer) return;
    this.updateJoystick(event);
  };

  private onCanvasPointerDown = (event: PointerEvent): void => {
    if (this.mode !== 'play' || this.handsOffNow || this.manualPause || this.paused) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const stick=this.nearStick(event);if(stick){this.takeStick(stick,event);return;}
    if (this.cameraMode === 'cab' || this.cameraMode === 'forks') return;
    if(this.lookPointer!==null){if(event.pointerType==='touch'&&this.lookTouches.size<2){event.preventDefault();this.lookTouches.set(event.pointerId,{x:event.clientX,y:event.clientY});try{this.canvas.setPointerCapture(event.pointerId);}catch{/* optional */}}return;}
    event.preventDefault();
    if (this.cameraMode !== 'orbit') {
      this.captureOrbitFromCamera();
      this.updateHud();
      if (!this.orbitHintShown) {
        this.orbitHintShown = true;
        this.toast('Orbit camera — drag the scene to look around. Tap VIEW to return to Follow.');
      }
    }
    this.lookPointer = event.pointerId;this.lookTouches.set(event.pointerId,{x:event.clientX,y:event.clientY});
    this.lookLast.x = event.clientX;
    this.lookLast.y = event.clientY;
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a convenience, not required.
    }
  };

  private orbitTarget(): THREE.Vector3 {
    return new THREE.Vector3(this.fork.x, 1.1, this.fork.z);
  }

  /** Seed world-space orbit from the current camera position, so the first drag does not jump. */
  private captureOrbitFromCamera(): void {
    const offset = this.camPos.clone().sub(this.orbitTarget());
    const horizontal = Math.hypot(offset.x, offset.z);
    this.orbitYaw = Math.atan2(offset.x, offset.z);
    this.orbitPitch = THREE.MathUtils.clamp(Math.atan2(offset.y, Math.max(0.001, horizontal)), 0.16, 1.25);
    this.orbitDistance = THREE.MathUtils.clamp(offset.length(), 3.5, 16);
    this.cameraMode = 'orbit';this.preferFreeCamera=true;
  }

  private onCameraWheel=(event:WheelEvent):void=>{
    if(this.mode!=='play'||this.handsOffNow)return;event.preventDefault();this.zoomOrbit(Math.exp(THREE.MathUtils.clamp(event.deltaY,-180,180)*.0022));
  };
  private zoomOrbit(factor:number):void{
    if(this.mode!=='play'||this.handsOffNow)return;
    if(this.cameraMode!=='orbit')this.captureOrbitFromCamera();
    this.orbitDistance=THREE.MathUtils.clamp(this.orbitDistance*factor,3.5,16);this.updateHud();
  }
  private toggleFreeCamera():void{
    if(this.mode!=='play')return;
    if(this.cameraMode==='orbit'){this.cameraMode='follow';this.preferFreeCamera=false;this.toast('Follow camera.');}
    else{this.captureOrbitFromCamera();this.toast('Free camera. Drag to look, pinch or use + / − to zoom.');}
    this.updateHud();
  }
  private updateOrbitDrag(event: PointerEvent): void {
    const dx = event.clientX - this.lookLast.x;
    const dy = event.clientY - this.lookLast.y;
    this.lookLast.x = event.clientX;
    this.lookLast.y = event.clientY;
    this.orbitYaw -= dx * 0.007;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch - dy * 0.0045, 0.16, 1.25);
  }

  private updateJoystick(event: PointerEvent): void {
    const stick = this.ui.querySelector<HTMLElement>('.ff-stick');
    if (!stick) return;
    const rect=stick.getBoundingClientRect();
    const axes=thumbAxes(event.clientX-this.joystick.originX,event.clientY-this.joystick.originY,Math.min(rect.width,rect.height)*.36);
    Object.assign(this.joystick,axes);this.paintJoystick();
  }

  private paintJoystick():void{
    const stick=this.ui.querySelector<HTMLElement>('.ff-stick'),knob=stick?.querySelector<HTMLElement>('.ff-knob');
    if(!stick||!knob)return;
    const travel=Math.max(8,(stick.clientWidth-knob.clientWidth)/2-5);
    knob.style.transform=`translate(calc(-50% + ${this.joystick.x*travel}px),calc(-50% + ${this.joystick.y*travel}px))`;
    stick.classList.toggle('is-driving',this.joystick.pointer!==null);if(this.joystick.pointer===null)stick.style.translate='';
    stick.style.setProperty('--push',Math.min(1,Math.hypot(this.joystick.x,this.joystick.y)).toFixed(2));stick.style.setProperty('--way',`${Math.atan2(this.joystick.x,-this.joystick.y).toFixed(3)}rad`);
  }

  private updateDriveUi():void{
    const stick=this.ui.querySelector<HTMLElement>('.ff-stick'),buttons=this.ui.querySelector<HTMLElement>('.ff-direction-buttons'),toggle=this.ui.querySelector<HTMLElement>('[data-ff=drive-controls]');
    if(stick)stick.hidden=this.driveButtons;if(buttons)buttons.hidden=!this.driveButtons;
    if(toggle){toggle.setAttribute('aria-pressed',String(this.driveButtons));toggle.textContent=this.driveButtons?'STICK':'BUTTONS';}
  }

  private updateDriveState():void{
    const state=this.fork.speed>.025?'FORWARD':this.fork.speed<-.025?'REVERSE':'STOPPED';
    for(const el of this.ui.querySelectorAll<HTMLElement>('[data-ff-drive-state]'))if(el.textContent!==state)el.textContent=state;
  }

  private onPointerUp = (event: PointerEvent): void => {
    if((event.type==='pointercancel'||event.type==='lostpointercapture')&&(event.pointerId===this.joystick.pointer||this.heldPointers.has(event.pointerId))){this.clearInputs();return;}
    const control=this.heldPointers.get(event.pointerId);if(control){this.heldPointers.delete(event.pointerId);if(![...this.heldPointers.values()].some(v=>v.action===control.action)&&![...this.heldKeyboard.values()].includes(control.action)){this.held.delete(control.action);control.target.classList.remove('is-held');}}
    if(this.lookTouches.has(event.pointerId))this.lookTouches.delete(event.pointerId);if(event.pointerId===this.lookPointer){const other=this.lookTouches.entries().next().value;if(other){this.lookPointer=other[0];this.lookLast={...other[1]};}else this.lookPointer=null;}else if(this.lookTouches.size===1){const other=this.lookTouches.values().next().value;if(other)this.lookLast={...other};}
    if (event.pointerId === this.lever.id) this.pullLever(null);
    if (event.pointerId === this.joystick.pointer) {
      this.joystick.pointer = null;
      this.joystick.x = 0;
      this.joystick.y = 0;this.joystick.steer=0;this.joystick.throttle=0;this.paintJoystick();
    }
  };

  // ----- Hub and game UI --------------------------------------------------------

  private togglePause():void{
    if(this.mode!=='play'||this.handsOffNow||this.destroyed)return;
    this.manualPause=!this.manualPause;this.clearInputs();this.root.dataset.paused=String(this.manualPause);
    if(this.manualPause){this.reactionIdle=0;this.stopForkliftAudio({withStopSound:false});this.audio.stopVoice();this.ui.insertAdjacentHTML('beforeend',`<div class="ff-modal-backdrop ff-pause"><section class="ff-modal" role="dialog" aria-modal="true" aria-label="Shift paused"><p class="ff-kicker">SHIFT PAUSED</p><h2>Tea break?</h2><p>The clock and forklift are stopped. Your current load stays in place.</p><div class="ff-modal-actions"><button class="ff-modal-secondary" data-ff="hub">Garage</button><button class="ff-modal-secondary" data-ff="retry">Restart</button><button class="ff-primary" data-ff="resume">Resume shift</button></div></section></div>`);this.ui.querySelector<HTMLElement>('[data-ff=resume]')?.focus();}
    else{this.ui.querySelector('.ff-pause')?.remove();this.lastTime=performance.now();this.startForkliftAudio();this.ui.querySelector<HTMLElement>('[data-ff=pause]')?.focus();}
  }
  private showHub(): void {
    this.manualPause=false;this.root.dataset.paused='false';this.clearLevel();
    this.mode = 'hub';
    this.clearInputs();
    this.root.dataset.mode = 'hub';
    this.stopForkliftAudio({ withStopSound: false });
    this.audio.setMusicCue('menu');
    this.audio.setAmbience(null, { fade: 0.45 });
    this.ambienceId = null;
    this.audio.stopVoice();
    this.ui.innerHTML = `
      <div class="ff-hub">
        <header class="ff-hub-top"><button class="ff-back" data-ff="exit">← LOAD OUT</button><span class="ff-brand">A COCKNEY ENTERTAINMENT GAME</span></header>
        <section class="ff-hub-hero">
          <span class="ff-kicker">YARD MODE · ${FORKLIFT_LEVELS.length} SHIFTS</span>
          <h1>FORKLIFT <i>FRENZY</i></h1>
          <p class="ff-sub">FLATBED CHALLENGE</p>
          <p class="ff-lede">${FORKLIFT_LEVELS.length} shifts across indoor and outdoor yards. Drive, lift, line it up and stack it lovely. The Gaffer's got the tea on.</p>
          <div class="ff-star-total">★ <strong>${forkliftStars()}</strong> <span>/ ${FORKLIFT_LEVELS.length*3} forklift stars</span></div>
        </section>
        <section>
          <h2>01–10 · FOUNDATION SHIFTS</h2>
          <div class="ff-level-grid">${FORKLIFT_LEVELS.slice(0,10).map((level,index)=>this.levelCard(level,index)).join('')}</div>
          <h2>11–15 · ROUGH-TERRAIN CHALLENGES</h2><p class="ff-terrain-intro">Mud, gravel, a protected crossing, a two-truck finale and cable-ramp recovery. Complete shift 10 to unlock the new challenges.</p><div class="ff-level-grid">${FORKLIFT_LEVELS.slice(10).map((level,index)=>this.levelCard(level,index+10)).join('')}</div>
        </section>
        <section class="ff-fleet">
          <h2>THE FLEET</h2>
          <div class="ff-fleet-grid">${FORKLIFTS.map((spec) => this.fleetCard(spec)).join('')}</div>
        </section>
        <details class="ff-how">
          <summary>HOW TO DRIVE LIKE A PRO</summary>
          <p><b>Drive:</b> left thumb joystick: touch anywhere and drag up/down to drive, left/right to steer together. Small movement means slow travel. Alternatively tap BUTTONS for hold-to-drive arrows, or use WASD / arrows. The rear wheels steer — swing wide and take it easy.</p>
          <p><b>Forks:</b> push the LIFT lever up or down with your right thumb: a little for slow, all the way for full speed, let go to stop. Tilt the mast back or forward. Nudge the carriage SIDE ← / →. HONK is always a good idea.</p>
          <p><b>Load:</b> drive near a pallet and tap <b>PICK UP</b>. Drive to the flatbed, raise the load over the bed, pick your spot and tap <b>PUT DOWN HERE</b>. Heavy low, light high. When all the kit is on, tap <b>STRAP &amp; SEND</b>.</p>
          <p><b>Camera:</b> drag the scene while driving to orbit around the forklift and look where you need to go. Orbit stays fixed while you steer. Tap FREE CAM, drag to look, pinch or use + / − to zoom; tap VIEW to return to FOLLOW. FORK VIEW gives a close-up of your forks. Outside orbit, VIEW cycles ISO, FOLLOW, CAB and OVERHEAD.</p>
          <p>Keyboard: W/S drive · A/D steer · R/F lift · T/G tilt · Z/C side-shift · Space pick/release · H horn · V view · X Fork View · E creep · M free camera · P pause · B assist.</p>
        </details>
        <footer class="ff-hub-foot">Pedestrians stay outside the operating zone. Bright. Colourful. Funny. Satisfying. <b>Addictive.</b></footer>
      </div>`;
  }

  private fleetCard(spec: ForkliftSpec): string {
    const unlocked = tierUnlocked(this.progress, spec);
    if(spec.separateJob)return `<button type="button" class="ff-fleet-card ff-tele-link" data-ff="telehandler"><span class="ff-fleet-badge" style="background:${spec.color}">${spec.badge}</span><span><strong>Telehandler</strong><small>OPEN TELEHANDLER CREW →</small></span><em>${spec.blurb}</em></button>`;
    return `<article class="ff-fleet-card${unlocked ? '' : ' is-locked'}">
      <span class="ff-fleet-badge" style="background:${spec.color}">${spec.badge}</span>
      <span><strong>${spec.name}</strong><small>${spec.future ? 'FUTURE UNLOCK' : unlocked ? 'READY ON THE BAY' : `UNLOCKS BEFORE SHIFT ${String(FORKLIFT_LEVELS.findIndex(l=>l.forkliftId===spec.id)+1).padStart(2, '0')}`}</small></span>
      <em>${spec.blurb}</em>
    </article>`;
  }

  private levelCard(level: ForkliftLevel, index: number): string {
    const unlocked = levelUnlocked(this.progress, index);
    const stars = this.progress.stars[level.id] ?? 0;
    const bed = FLATBEDS[level.trucks[0].flatbedId].short;
    return `<button class="ff-level${unlocked ? '' : ' is-locked'}" data-ff="level" data-index="${index}" ${unlocked ? '' : 'disabled'}>
      <span class="ff-level-num">${String(level.number).padStart(2, '0')}</span>
      <span class="ff-level-copy"><strong>${level.title}</strong><em>For ${level.client}</em><small>${unlocked ? level.newThing : 'LOCKED · finish the previous shift'}</small>
      <em>${unlocked ? `${bed} · ${FORKLIFT_ENVIRONMENT_NAMES[level.environment]}` : '★ '.repeat(0)}</em></span>
      <span class="ff-level-stars" aria-label="${stars} out of 3 stars">${unlocked ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '🔒'}</span>
    </button>`;
  }

  private readonly opening = new OpeningLine();
  /** The yard is being made ready behind the words: nothing is drawn and the clock waits. */
  private warming = false;
  private warmTurn = 0;
  private arrivals: Promise<unknown>[] = [];

  /** Waits for the real machines, the kit and Jim, then has every shader built off to one side, so the first picture is
   * the finished one and never holds the page still. A slow or missing file only costs its own few seconds. */
  private async warmUp(): Promise<void> {
    const turn = this.warmTurn, scene = this.scene, stale = () => this.destroyed || turn !== this.warmTurn;
    const within = (ms: number, work: Promise<unknown>) => Promise.race([work.catch(() => undefined), new Promise((done) => setTimeout(done, ms))]);
    this.warming = true; this.root.dataset.warming = 'true';
    this.root.querySelector('.ff-warming')!.textContent = 'Getting the yard ready…';
    await within(6000, Promise.all([...this.arrivals, loadJimV3()]));
    await new Promise((done) => setTimeout(done, 60)); // Jim steps in a moment after his model does
    if (stale()) return;
    await within(8000, this.renderer.compileAsync(scene, this.camera));
    if (stale()) return;
    this.warming = false; delete this.root.dataset.warming;
    this.root.querySelector('.ff-warming')!.textContent = '';
  }

  private startLevel(index: number): void {
    this.clearLevel();
    this.levelIndex = Math.max(0, Math.min(FORKLIFT_LEVELS.length - 1, index));
    this.level = FORKLIFT_LEVELS[this.levelIndex];
    this.spec = forkliftSpec(this.level.forkliftId);
    this.mode = 'play';
    this.manualPause=false;this.root.dataset.paused='false';
    this.finishing = false;
    this.result = null;
    this.elapsed = 0;
    this.introDriving=false;
    this.damage = 0;
    this.hitCooldown = 0;
    this.reactions.reset();
    this.reactionIdle = 0;
    this.easterUnsafeContact = false;
    this.autoAssist = true;
    this.cameraMode = this.preferFreeCamera?'orbit':'follow';
    this.beforeForkView = this.preferFreeCamera?'orbit':'follow';
    if(!this.preferFreeCamera){this.orbitYaw=-Math.PI/2;this.orbitPitch=.62;this.orbitDistance=7;}
    this.cameraFov = 49;
    this.carry = null;
    this.carriedTargetTruck = -1;
    this.confetti = [];
    this.gafferText = '';
    this.gafferTimer = 0;
    this.toastText = '';
    this.toastTimer = 0;
    this.fork = { ...START, speed: 0, steer: 0, lift: 0, tilt: 0, shift: 0, roll: 0 };
    this.clearInputs();
    this.lastTime = performance.now();
    this.buildLevelWorld();
    for (const truck of this.trucks) truck.rig.setDropsideOpen(true);
    this.root.dataset.mode = 'play';
    this.ui.innerHTML = this.gameUiHtml();this.glass.place(this.ui.querySelector('.ff-crew .pt-crew')!);this.updateDriveUi();
    this.camPos.set(
      this.fork.x - Math.sin(this.fork.heading) * 7,
      5.2,
      this.fork.z - Math.cos(this.fork.heading) * 7,
    );
    this.camLook.set(this.fork.x + Math.sin(this.fork.heading) * 2.3, 1.2, this.fork.z + Math.cos(this.fork.heading) * 2.3);
    // Jim takes up his mark facing the player, so the real camera has to be there from the first frame.
    this.camera.position.copy(this.camPos);
    this.resize();
    this.startForkliftAudio();
    // Telehandler has its own separate playable shifts; standard forklift cue here.
    // Moving to a new shift cuts off the previous shift’s result call.
    this.briefing = this.gafferReducedMotion ? 0 : 3.4;
    this.chat.reset();
    // Jim waits for a picture that moves: opening a level can hold a slow phone still for seconds.
    this.opening.arm(); delete this.root.dataset.drawn;
    this.updateHud();
  }

  /** Jim’s first words, once the player can see the yard he is talking about. */
  private sayOpening(): void {
    const startCue = this.sayCues(['forklift.start'], { force: true });
    if (!startCue && !this.forkliftVoiceActive() && this.audio.getSettings().banterFrequency !== 'off') {
      // Content fallback: deliver the opener as a static Gaffer line if the new cue
      // could not be started (invalid id / busy engine) instead of a silent start.
      this.say('Right, crew. Load it, stack it, strap it, send it.', 'welcome');
    }
  }

  private clearLevel(): void {
    for (const straps of this.straps) straps.dispose();
    this.turn.off();this.hands=null;this.own=0;this.banksman=null;this.terry?.cast.dispose();this.terry?.crew.dispose();this.terry=null;this.lee?.dispose();this.lee=null;
    this.straps = [];this.gate?.dispose();this.gate = null;this.sendOff = null;this.skipper = null;
    this.opening.disarm();
    this.warmTurn += 1; this.warming = false; this.arrivals = [];
    this.jim?.dispose(this.borrowed);this.jim=null;
    this.jimDrive?.dispose();this.jimDrive=null;this.stand=null;
    this.stopForkliftAudio({ withStopSound: false });
    if (this.mastLoop) {
      this.mastLoop.stop(0.05);
      this.mastLoop = null;
    }
    this.hydraulicsHeld = false;
    for (const cargo of this.cargos){for(const r of cargo.visual.borrowed)this.borrowed.add(r);cargo.visual.disposeArt();cargo.group.removeFromParent();}
    this.cargos = [];this.carry=null;this.seat=null;this.socketMark=null;this.lowering=false;this.resting=0;this.slack=0;this.settling=[];this.changed();
    // Dispose the fleet GLBs (and invalidate any in-flight loads) on level
    // switch, return to the garage and overlay teardown.
    this.driver?.dispose();
    this.driver = null;
    this.cabAt = null;
    this.rig?.dispose();
    this.rig = null;
    this.guide = null;
    for (const truck of this.trucks) truck.rig.dispose();
    this.trucks = [];
    // Cargo prototypes and shared pallets were detached above. Fleet native art
    // was disposed by its owner; the remaining environment, procedural rigs,
    // ghost outlines and shadow targets belong to this level.
    this.scene.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(isSharedForkliftMaterial(m))this.borrowed.add(m);});
    disposeSceneResources(this.scene,new Set([this.guideGeometry,this.guideMaterial]),isSharedForkliftMaterial);
    this.scene.clear();this.confetti=[];this.world.removeFromParent();
    this.scene = new THREE.Scene();
    this.world = new THREE.Group();
    this.envAnimated = [];
    this.ghost = null;
  }

  private buildLevelWorld(): void {
    const env = ENV[this.level.environment];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(env.sky);
    this.scene.fog = new THREE.Fog(env.sky, 35, 76);
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.scene.add(new THREE.HemisphereLight(env.sky, '#6f5e4a', 1.45));
    const sun = new THREE.DirectionalLight(env === ENV.night_floodlights ? '#c9d8ff' : '#fff2c9', env === ENV.night_floodlights ? 1.4 : 2.1);
    sun.position.set(-12, 18, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -16;
    this.scene.add(sun);
    this.buildEnvironment(env);

    const positions = FRENZY_TRUCK_X[this.level.trucks.length === 1 ? 1 : 2];
    this.level.trucks.forEach((truck, index) => {
      const spec = FLATBEDS[truck.flatbedId];
      const rig = buildFlatbed(spec);
      const x = positions[index] ?? 6.4;
      rig.root.position.set(x, 0, 0);
      this.scene.add(rig.root);
      this.trucks.push({ spec, rig, state: new CargoState(spec), x, z: 0 });
      // SF44's raised front deck only exists once its GLB fit is active. Cargo
      // released while the GLB is still in flight was seated from the
      // procedural flat deck (BED_TOP); re-seat it when the fitted model lands.
      this.arrivals.push(rig.loadFleetModel().then(() => this.reseatTruckCargo(rig)));
    });
    this.sendOff = new SendOff(this.trucks.map((truck) => ({ x: truck.x, size: sizeOf(truck.spec.grid) })));
    this.gate = new GateDrawn(this.world, this.sendOff.gate, env.secondary);
    this.changed();
    this.spawnCargo();
    this.rig = buildForklift(this.spec);
    this.scene.add(this.rig.root);
    this.guide = new THREE.Group();
    this.guide.visible = false;
    for (const side of [-1, 1]) {
      for (const offset of [0.18, 0.66]) {
        const dash = new THREE.Mesh(this.guideGeometry, this.guideMaterial);
        dash.position.set(side * 0.3, 0, offset);
        dash.renderOrder = 4;
        this.guide.add(dash);
      }
    }
    this.rig.root.add(this.guide);
    if (this.level.environment === 'night_floodlights') this.rig.root.add(new MachineLamps(CAB_UP[this.rig.fleet.code ?? ''] ?? 0).root);
    this.arrivals.push(this.rig.loadFleetModel(), this.seatDriver(this.rig), this.bringCrew());
    this.buildGaffer();
    void this.warmUp();
  }

  private buildEnvironment(env: { sky: string; ground: string; pad: string; accent: string; secondary: string }): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mat(env.ground, 0.95, 0));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.world.add(floor);
    addBox(this.world, [29, 0.06, 19], [0.2, 0.015, 0.4], this.level.terrain?'#718d4e':env.pad, { rough: 0.9, shadow: false });
    if(this.level.terrain){
      for(const [bandIndex,band] of TERRAIN_BANDS[this.level.terrain].entries()){
        const w=band.x1-band.x0,d=band.z1-band.z0,x=(band.x0+band.x1)/2,z=(band.z0+band.z1)/2;
        const color=band.surface==='mud'?'#66503d':band.surface==='trackway'?'#aab4ac':'#8b8b75';
        addBox(this.world,[w,.022,d],[x,.055+bandIndex*.003,z],color,{rough:.98,shadow:false});
        if(band.surface==='mud'){
          for(const side of [-1,1])for(let n=band.z0+.45;n<band.z1;n+=1.15)if(surfaceAt(this.level.terrain,x+side*.7,n+0.4)==='mud')addBox(this.world,[.20,.006,.82],[x+side*.7,.072,n],'#4c3b2d',{rough:1,shadow:false});
        }else if(band.surface==='trackway'){
          for(let n=band.x0+.22;n<band.x1-.1;n+=.45){addBox(this.world,[.025,.012,d-.06],[n,.071,z],'#59666a',{shadow:false});for(const edge of [-1,1])addBox(this.world,[.11,.012,.12],[n,.074,z+edge*(d/2-.12)],'#f4ca53',{shadow:false});}
        }else for(let n=band.z0+.4;n<band.z1;n+=.85)addBox(this.world,[w*.75,.005,.05],[x,.073,n],'#63665c',{shadow:false});
      }
    }

    // Bright safety lane down the middle and yellow bay markings beside the trucks.
    for (let z = -8; z <= 8; z += 1.6) addBox(this.world, [0.08, 0.02, 0.7], [-1.35, 0.055, z], '#fff5cf', { shadow: false });
    for (let x = -12.8; x <= 13; x += 1.5) addBox(this.world, [0.08, 0.02, 0.08], [x, 0.06, 8.9], '#ffdc5d', { shadow: false });

    const border = '#ffd94e';
    addBox(this.world, [0.16, 0.42, 19.8], [-13.8, 0.21, 0.4], env.secondary);
    for (const z of [-9.3, 10.1]) addBox(this.world, [28.1, 0.42, 0.16], [0.15, 0.21, z], border);

    // Common animated bunting. Tiny planes keep the draw count modest.
    for (let i = 0; i < 18; i += 1) {
      const f = addBox(this.world, [0.23, 0.29, 0.025], [-12 + i * 1.35, 2.65 + Math.sin(i) * 0.16, 10.45], i % 2 ? env.accent : env.secondary, { shadow: false });
      this.envAnimated.push({ obj: f, axis: 'z', phase: i * 0.6, amp: 0.28, base: 0 });
    }
    for (const x of [-12.8, -3.5, 11.4]) for (const z of [10.45, 11.1]) {
      addCylinder(this.world, 0.035, 3.4, [x, 1.7, z], '#8e9cae', { metal: 0.2, seg: 6 });
    }

    // Traffic cones by the kerb, out of the driving lane.
    for (const [x, z] of CONES) {
      addBox(this.world, [0.4, 0.05, 0.4], [x, 0.08, z], '#ed6a2a', { rough: 0.7 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.52, 8), mat('#ff7a23', 0.6));
      cone.position.set(x, 0.34, z);
      this.world.add(cone);
      addCylinder(this.world, 0.115, 0.12, [x, 0.35, z], '#fff4d0', { seg: 8 });
    }

    if (this.level.environment === 'sunny_warehouse') {
      addBox(this.world, [30, 5.2, 0.35], [0, 2.6, 12.1], '#f4b643');
      addBox(this.world, [30, 0.6, 0.12], [0, 0.8, 11.9], '#3777af');
      for (let i = 0; i < 5; i += 1) addBox(this.world, [2.8, 1.55, 0.1], [-10 + i * 5, 3.15, 11.85], '#a8dff2', { rough: 0.2 });
      addBox(this.world, [7, 2.1, 0.22], [-8, 2.0, 11.6], '#8c99a7', { metal: 0.15 });
      for (let i = 0; i < 4; i += 1) addBox(this.world, [0.55, 5, 0.55], [10.6 + i * 0.8, 2.5, 11.3], '#e95b3c', { metal: 0.1 });
    } else if (this.level.environment === 'equipment_yard') {
      for (let i = 0; i < 4; i += 1) {
        addBox(this.world, [2.4, 1.2 + i * 0.2, 1.1], [-11.5 + i * 2.6, 0.6, 12], ['#367dce', '#f2b83e', '#3a9e76', '#e6654e'][i]);
        addBox(this.world, [2.1, 0.12, 1], [-11.5 + i * 2.6, 1.25 + i * 0.2, 12], '#e7e0cb');
      }
      for (let i = 0; i < 8; i += 1) addBox(this.world, [0.1, 1.8, 0.1], [-13 + i * 4, 0.9, 11.1], '#637a8f');
    } else if (this.level.environment === 'festival_field') {
      for (const [x, z, color] of [[-9, 12, '#ff5d6c'], [5, 13, '#31b4d6'], [12, 11, '#ffcc34']] as [number, number, string][]) {
        addCylinder(this.world, 0.055, 3.2, [x, 1.6, z], '#e9e6de', { seg: 8 });
        const tent = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.5, 4), mat(color, 0.84));
        tent.position.set(x, 3.9, z);
        tent.rotation.y = Math.PI / 4;
        this.world.add(tent);
        addBox(this.world, [2.2, 1.6, 2.2], [x, 1.9, z], '#fff7dc');
      }
    } else if (this.level.environment === 'stadium') {
      for (let i = 0; i < 12; i += 1) addBox(this.world, [2.1, 0.9, 0.35], [-13 + i * 2.35, 0.65, 16], i % 2 ? '#e23d4b' : '#3e7bcd');
      addBox(this.world, [29, 0.15, 0.2], [0, 3.4, 16], '#fff4d3');
      for (const x of [-12, 12]) addCylinder(this.world, 0.16, 6.4, [x, 3.2, 15], '#d5dce8', { metal: 0.3 });
    } else if (this.level.environment === 'exhibition') {
      addBox(this.world, [28, 3.1, 0.25], [0, 2.8, 12], '#dfdfe9');
      for (let i = 0; i < 5; i += 1) addBox(this.world, [3.6, 1.3, 0.2], [-10 + i * 5, 3.55, 11.8], i % 2 ? '#f2489a' : '#33b7c7');
    } else if (this.level.environment === 'london_backstage') {
      addBox(this.world, [30, 4.2, 0.3], [0, 2.1, 12], '#6d6f76');
      for (let i = 0; i < 4; i += 1) {
        addBox(this.world, [1.5, 3.1, 0.12], [-10.5 + i * 4.5, 1.6, 11.8], '#313f55');
        addBox(this.world, [0.12, 0.12, 0.25], [-10.2 + i * 4.5, 1.6, 11.58], '#ffcf4d', { metal: 0.2 });
      }
      addBox(this.world, [30, 0.2, 0.2], [0, 0.08, 11.85], '#ed4b56');
    } else {
      // Night shift under colourful floodlights.
      for (const [x, color] of [[-10, '#52dcff'], [0, '#ff62ba'], [10, '#ffd84e']] as [number, string][]) {
        addCylinder(this.world, 0.09, 6.6, [x, 3.3, 14], '#243351', { metal: 0.25, seg: 8 });
        addBox(this.world, [1.5, 0.23, 0.4], [x, 6.45, 13.8], color);
        addBox(this.world, [1.1, 0.13, 0.2], [x, 6.27, 13.6], '#fffbe5');
        const glow = new THREE.PointLight(color, 30, 24, 2);
        glow.position.set(x, 6.2, 13.2);
        this.world.add(glow);
      }
    }
  }

  private spawnCargo(): void {
    let index = 0;
    const row = yardRow(this.level, this.trucks.map((truck) => truck.x));
    this.level.trucks.forEach((truck, truckIndex) => {
      for (const entry of truck.cargo) {
        const load = FORKLIFT_LOADS[entry.loadId];
        if (!load) continue;
        for (let k = 0; k < entry.count; k += 1) {
          const { x, z, yaw } = row[index]!;
          const visual = buildCargoVisual(load);
          visual.group.position.set(x, (visual.dims[1] * CELL) / 2, z);
          visual.group.rotation.y = yaw;
          visual.group.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          this.scene.add(visual.group);this.arrivals.push(visual.loadArt());
          this.cargos.push({ uid: `ff-cargo-${index}`, loadId: load.id, typeId: load.equipmentType, label: load.label, truck: truckIndex, visual, group: visual.group, state: 'yard', origin: [x, z], yaw });
          index += 1;
        }
      }
    });
  }

  /** The one approved Jim, beside the lorry. */
  private buildGaffer(): void {
    const spot = frenzyJimSpot(this.level.trucks.map((truck) => FLATBEDS[truck.flatbedId].grid));
    this.jimSpot = spot;
    this.jim = new SiteJim(this.scene, {
      kit: this.crewKit, x: spot.x, y: 0.045, z: spot.z, reducedMotion: this.gafferReducedMotion,
      voice: () => this.audio.getVoicePlaybackState(), tea: teaShift(this.level.number),
    });
    if (!driveShift(this.level.number)) return;
    this.openBackGate(spot.x);
    const drive = this.jimDrive = new JimDrive(this.scene, spot);
    // He leaves once the shift is moving, and only when the way to his truck is clear.
    this.jim.errand = (rig, dt, talking) => drive.update(rig, dt, talking, this.mode === 'play' && !this.finishing && Math.min(...[0, 1.5, 3].map((d) => Math.hypot(this.fork.x - spot.x, this.fork.z - spot.z + d))) > 4.5);
  }

  /** A gap in the back kerb and the road behind it, for Jim's truck. The player's own yard is the same size as ever. */
  private openBackGate(x: number): void {
    const kerb = this.world.children.find((o) => o.position.z === YARD_KERB && o instanceof THREE.Mesh);
    kerb?.removeFromParent();
    if (kerb instanceof THREE.Mesh) kerb.geometry.dispose();
    const left = -13.9, right = 14.2, gap = 1.1;
    for (const [a, b] of [[left, x - gap], [x + gap, right]]) addBox(this.world, [b - a, 0.42, 0.16], [(a + b) / 2, 0.21, YARD_KERB], '#ffd94e');
    const env = ENV[this.level.environment];
    addBox(this.world, [46, 0.06, 11.4], [x + 11, 0.015, -14.85], env.pad, { rough: 0.95, shadow: false });
    for (let n = 0; n < 14; n += 1) addBox(this.world, [1.4, 0.02, 0.08], [x - 9 + n * 3, 0.055, -15.9], '#fff5cf', { shadow: false });
  }

  private gameUiHtml(): string {
    const objective = this.level.trucks.map((truck, ti) => {
      const lines = truck.cargo.map((c) => `<li data-ff-load="${c.loadId}" data-ff-truck="${ti}"><span></span><b>${FORKLIFT_LOADS[c.loadId]?.label ?? c.loadId}</b><i>0 / ${c.count}</i></li>`).join('');
      return `<div class="ff-manifest" data-ff-truck-list="${ti}"><p><span>LORRY ${this.level.trucks.length > 1 ? String.fromCharCode(65 + ti) : ''}</span> <strong>${FLATBEDS[truck.flatbedId].name}</strong></p><ul>${lines}</ul></div>`;
    }).join('');
    return `
      <header class="ff-gamebar">
        <button class="ff-back" data-ff="hub" aria-label="Back to the forklift hub">← GARAGE</button>
        <div class="ff-game-title"><small>SHIFT ${String(this.level.number).padStart(2, '0')} / ${FORKLIFT_LEVELS.length}</small><strong>${this.level.title}</strong></div>
        <button class="ff-icon-btn ff-fork-view" data-ff="fork-view" id="ff-fork-view" aria-label="Fork View" aria-pressed="false">FORK<small>VIEW</small></button>
        <button class="ff-icon-btn" data-ff="camera" id="ff-camera" aria-label="Switch camera">VIEW <small>ISO</small></button>
      </header>
      <button type="button" class="ff-timer ff-pause-btn" data-ff="pause" aria-label="Pause shift"><span aria-hidden="true">Ⅱ</span> <span id="ff-time">0:00</span><small id="ff-par">par ${Math.floor(this.level.parTime / 60)}:${String(this.level.parTime % 60).padStart(2, '0')}</small></button>
      <div class="ff-crew">${CREW_ROW}</div><div class="ff-sign" id="ff-sign" aria-live="polite"></div>
      <aside class="ff-objective" id="ff-objective">
        <div class="ff-objective-head"><strong>LOAD THE FLATBED</strong><span id="ff-count">0 / ${this.requiredCount()}</span></div>
        ${objective}
        ${this.level.terrain?'<p class="ff-surface" id="ff-surface">GRASS</p>':''}
        <p class="ff-metrics"><span>BALANCE <b id="ff-balance">100</b></span><span>DAMAGE <b id="ff-damage">0</b></span></p>
      </aside>
      <div class="ff-caption" id="ff-caption"><p id="ff-gaffer-text"></p></div>
      <div class="ff-toast" id="ff-toast" role="status"></div>
      <div class="ff-prompt" id="ff-prompt"></div>
      <section class="ff-controls" aria-label="Forklift controls">
        <div class="ff-drive-zone"><div class="ff-stick" role="group" aria-label="Drive and steer joystick; drag from your touch point; keyboard W A S D">
          <span class="ff-stick-n" aria-hidden="true">▲ FWD</span><span class="ff-stick-s" aria-hidden="true">▼ REV</span><span class="ff-stick-w" aria-hidden="true">◀</span><span class="ff-stick-e" aria-hidden="true">▶</span>
          <div class="ff-knob"><span>✥</span><small data-ff-drive-state>STOPPED</small></div></div>
          <div class="ff-direction-buttons" role="group" aria-label="Hold direction buttons" hidden><span class="ff-dpad-state" data-ff-drive-state>STOPPED</span><button data-ff-hold="drive-forward" aria-label="Hold forward">▲</button><button data-ff-hold="steer-left" aria-label="Hold steer left">◀</button><button data-ff-hold="drive-reverse" aria-label="Hold reverse">▼</button><button data-ff-hold="steer-right" aria-label="Hold steer right">▶</button></div>
          <div class="ff-drive-tools"><button class="ff-icon-btn ff-creep" data-ff="creep" id="ff-creep" aria-label="Creep speed" aria-pressed="false">PRECISION<small>OFF</small></button><button class="ff-icon-btn" data-ff="drive-controls" aria-label="Switch stick or direction buttons" aria-pressed="false">BUTTONS</button></div>
        </div>
        <div class="ff-hydraulics" role="group" aria-label="Separate mast controls"><div class="ff-rockers">
          <div class="ff-hold-row"><span>TILT</span><button data-ff-hold="tilt-back" aria-label="Tilt mast back">◀<small>BACK</small></button><button data-ff-hold="tilt-forward" aria-label="Tilt mast forward">▶<small>FWD</small></button></div>
          <div class="ff-hold-row"><span>SIDE SHIFT</span><button data-ff-hold="shift-left" aria-label="Side shift left">←</button><button data-ff-hold="shift-right" aria-label="Side shift right">→</button></div></div>
          <div class="pt-mast pt-lift" role="group" aria-label="Fork lift lever. Slide up to raise, down to lower; further is faster"><button data-ff-hold="lift-up" aria-label="Raise forks">▲<small>LIFT</small></button><button data-ff-hold="lift-down" aria-label="Lower forks">▼<small>LOWER</small></button><b class="pt-lever-knob" aria-hidden="true"></b></div>
        </div>
      </section>
      <div class="ff-secondary">
        <button data-ff="horn" id="ff-horn">HONK</button>
        <button data-ff="follow-camera" id="ff-follow-camera" aria-label="Follow camera" aria-pressed="false">FOLLOW</button>
        <button data-ff="assist" id="ff-assist" aria-pressed="true">ASSIST ON</button><button data-ff="free-camera" id="ff-free-camera" aria-pressed="false" aria-label="Free movable camera">FREE CAM</button><div class="ff-camera-zoom" id="ff-camera-zoom" hidden><button data-ff="camera-zoom-in" aria-label="Zoom camera in">＋</button><button data-ff="camera-zoom-out" aria-label="Zoom camera out">−</button></div>
      </div>
      <div class="ff-action-dock">
        <p id="ff-status">Line up with a pallet and pick it up.</p>
        <button class="ff-primary" data-ff="primary" id="ff-primary">PICK UP</button>
        <button class="ff-send" data-ff="send" id="ff-send">STRAP &amp; SEND</button>
      </div>`;
  }

  private requiredCount(): number {
    return this.level.trucks.reduce((sum, truck) => sum + truck.cargo.reduce((count, entry) => count + entry.count, 0), 0);
  }

  private loadedCount(): number {
    return this.cargos.filter((cargo) => cargo.state === 'loaded').length;
  }

  private updateHud(): void {
    if (this.mode !== 'play') return;
    this.updateDriveState();
    const text = (id: string, value: string): void => {
      const el = document.getElementById(id);
      if (el && el.textContent !== value) el.textContent = value;
    };
    const seconds = Math.floor(this.elapsed);
    text('ff-time', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
    text('ff-count', `${this.loadedCount()} / ${this.requiredCount()}`);
    text('ff-balance', String(this.truckMetrics().minBalance));
    text('ff-damage', String(this.damage));
    const surface=surfaceAt(this.level.terrain,this.fork.x,this.fork.z);this.root.dataset.surface=surface;if(this.level.terrain)text('ff-surface',SURFACE_LABEL[surface]);
    // Only rewrite text nodes when their value changes. Replacing a button's
    // text between pointerdown and pointerup can swallow the click on WebKit.
    const camera = document.getElementById('ff-camera');
    const cameraLabel = this.cameraMode.toUpperCase();
    if (camera && camera.dataset.cameraMode !== cameraLabel) {
      camera.dataset.cameraMode = cameraLabel;
      camera.innerHTML = `VIEW <small>${cameraLabel}</small>`;
    }
    const free=document.getElementById('ff-free-camera');const freePressed=String(this.cameraMode==='orbit');if(free&&free.getAttribute('aria-pressed')!==freePressed)free.setAttribute('aria-pressed',freePressed);const zoom=document.getElementById('ff-camera-zoom');if(zoom&&zoom.hidden!==(this.cameraMode!=='orbit'))zoom.hidden=this.cameraMode!=='orbit';
    const follow=document.getElementById('ff-follow-camera');if(follow&&follow.getAttribute('aria-pressed')!==String(this.cameraMode==='follow'))follow.setAttribute('aria-pressed',String(this.cameraMode==='follow'));
    const forkView = document.getElementById('ff-fork-view');
    const forkViewPressed = String(this.cameraMode === 'forks');
    if (forkView?.getAttribute('aria-pressed') !== forkViewPressed) forkView?.setAttribute('aria-pressed', forkViewPressed);
    const creepBtn = document.getElementById('ff-creep');
    const creepPressed = String(this.isCreeping());
    if (creepBtn && creepBtn.getAttribute('aria-pressed') !== creepPressed) {
      creepBtn.setAttribute('aria-pressed', creepPressed);

    }
    const creepLabel=this.cameraMode==='forks'?'AUTO':this.isCreeping()?'ON':'OFF';if(creepBtn&&creepBtn.querySelector('small')!.textContent!==creepLabel)creepBtn.querySelector('small')!.textContent=creepLabel;
    const assist = document.getElementById('ff-assist');
    if (assist) {
      const label = `ASSIST ${this.autoAssist ? 'ON' : 'OFF'}`;
      if (assist.textContent !== label) assist.textContent = label;
      const pressed = String(this.autoAssist);
      if (assist.getAttribute('aria-pressed') !== pressed) assist.setAttribute('aria-pressed', pressed);
    }
    for (const li of this.ui.querySelectorAll<HTMLElement>('[data-ff-load]')) {
      const loadId = li.dataset.ffLoad ?? '';
      const truckIndex = Number(li.dataset.ffTruck);
      const required = this.level.trucks[truckIndex]?.cargo.find((entry) => entry.loadId === loadId)?.count ?? 0;
      const loaded = this.cargos.filter((cargo) => cargo.truck === truckIndex && cargo.loadId === loadId && cargo.state === 'loaded').length;
      const i = li.querySelector('i');
      if (i && i.textContent !== `${loaded} / ${required}`) i.textContent = `${loaded} / ${required}`;
    }
    text('ff-toast', this.toastTimer > 0 ? this.toastText : '');
    text('ff-gaffer-text', this.gafferTimer > 0 ? this.gafferText : '');
    // New voice cues use the app-level subtitle layer; keep the legacy in-canvas
    // caption slot only while it actually holds static guidance (no empty bar).
    const captionBar = document.getElementById('ff-caption');
    if (captionBar) captionBar.style.display = this.gafferTimer > 0 && this.gafferText ? '' : 'none';
    // Nothing to press while the straps go on and the lorry leaves.
    this.ui.toggleAttribute('data-watch', this.handsOffNow);
    this.ui.dataset.phase = this.finishing ? this.sendOff?.stage ?? '' : this.mode;
    text('ff-prompt', this.promptText());
    this.turn.draw(this.ui);this.ui.dataset.driving=String(this.mode==='play'&&!this.finishing);
    const word = signWord(this.banksman?.sign ?? null), sign = document.getElementById('ff-sign');
    if (sign && sign.dataset.said !== word) { sign.dataset.said = word; sign.innerHTML = word; }
    text('ff-primary', this.carry ? (this.carriedTargetTruck >= 0 ? 'SET DOWN' : 'PUT DOWN HERE') : 'PICK UP');
    const send = document.getElementById('ff-send') as HTMLButtonElement | null;
    if (send) {
      const ready = !this.finishing && this.isReadyToSend();
      if (send.disabled === ready) send.disabled = !ready;
      send.classList.toggle('is-ready', ready);
    }
  }

  /** What the player is told when a load on a lorry leaves no room for one still to come. Worked out a little at a time, once for each way the lorries stand. */
  private room: { key: string; work: ReturnType<typeof inTheWay> | null; truck: number; found: { move: string; of: string } | null } = { key: '', work: null, truck: 0, found: null };
  private lookForRoom(spare = 2): void {
    if (this.turn.on || this.finishing) return;
    const lorries = this.lorries(), key = `${this.level.id} ${this.carry?.uid ?? ''} ${lorries.map((l) => l.state.pieces.map((p) => `${p.uid}@${p.pos}`).join()).join('|')}`, room = this.room;
    const start = (truck: number) => {
      const quarter = (yaw: number) => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4 as Yaw, lorry = lorries[truck], free = new Set(this.loose().map((b) => b.id));
      room.truck = truck;
      room.work = lorry ? inTheWay(lorry, this.cargos.filter((c) => c.truck === truck && c.state !== 'loaded').map((c) => ({ uid: c.uid, typeId: c.typeId, yaw: quarter(c.yaw + Math.PI / 2) })),
        lorry.state.pieces.filter((p) => free.has(p.uid)).map((p) => ({ uid: p.uid, typeId: p.typeId, yaw: p.yaw }))) : null;
    };
    if (room.key !== key) { room.key = key; room.found = null; start(0); }
    const from = performance.now();
    while (room.work) {
      const next = room.work.next();
      if (next.done) { room.found = next.value; if (next.value) room.work = null; else start(room.truck + 1); }
      if (performance.now() - from >= spare) break;
    }
  }

  /** The hint for it, or null when all is well or the player is already at that load. */
  private roomWords(): string | null {
    const found = this.room.found, name = (uid: string) => this.cargos.find((c) => c.uid === uid)?.label.split(' · ')[0] ?? 'that load';
    if (!found) return null;
    if (this.carry) return this.carry.uid === found.of ? `Put this down: ${name(found.move)} has to move first` : null;
    return this.aimed()?.id === found.move ? null : `Move ${name(found.move)} first: no room for ${name(found.of)}`;
  }

  private promptText(): string {
    if (this.mode !== 'play') return '';
    if (this.turn.on && !this.handsOffNow) return this.finishing ? 'Crew: driving clear of the lorry' : this.hands?.part === 'think' ? 'Crew: working out the way round' : this.carry ? `Crew: loading ${this.carry.label}` : 'Crew: going for the next load';
    if (this.finishing) return this.sendOff?.stage === 'clear' ? this.sendOff.blockedBy(this.machineShapes()) ? 'Strapped down. Drive the forklift out of the lorry’s way' : 'Hold on, the gate is opening' : '';
    const room = this.roomWords();
    if (room && !this.lowering) return room;
    if (this.carry) {
      const spot = this.spot(), name = this.trucks.length > 1 ? `lorry ${String.fromCharCode(65 + this.carry.truck)}` : 'the lorry';
      if (this.lowering) return 'Going down';
      if (spot && 'place' in spot.put) return 'Tap SET DOWN for the green mark, or drive on';
      if (spot && 'why' in spot.put) return spot.put.why;
      const lorry = this.lorries()[this.carry.truck]!;
      if (this.forkHeight() < FLEET_BED_TOP && Math.abs(lorry.x - this.fork.x) < 6.5) return 'Hold LIFT until the load is above the bed';
      return `Drive to ${name}. You choose where on the bed it goes`;
    }
    const load = this.aimed();
    if (!load) return this.cameraMode === 'forks' ? 'Creep up and line the guides up with the pallet' : this.loadedCount() === this.requiredCount() ? 'All loaded. Tap STRAP & SEND' : 'Use the joystick to drive. Find a load in the row on the left.';
    const state = this.stateFor(load);
    if (this.cameraMode === 'forks' && state !== 'ready' && state !== 'high' && state !== 'low') return 'Creep up and line the guides up with the pallet';
    return state === 'off' ? `Drive up to ${this.cargos.find((c) => c.uid === load.id)!.label}` : PICK_WORDS[state];
  }

  // ----- Input, physics and rig animation --------------------------------------

  private readInputs(): void {
    const keys = this.keys;
    const hold=(name:string):boolean=>keys.has(name)||this.held.has(name);
    const forward=(keys.has('w')||keys.has('arrowup')||hold('drive-forward')?1:0)-(keys.has('s')||keys.has('arrowdown')||hold('drive-reverse')?1:0);
    const steer=(keys.has('d')||keys.has('arrowright')||hold('steer-right')?1:0)-(keys.has('a')||keys.has('arrowleft')||hold('steer-left')?1:0);
    this.input.throttle=THREE.MathUtils.clamp(forward+this.joystick.throttle,-1,1);
    this.input.steer=THREE.MathUtils.clamp(steer+this.joystick.steer,-1,1);
    this.input.lift = THREE.MathUtils.clamp((hold('lift-up') || keys.has('r') ? 1 : 0) - (hold('lift-down') || keys.has('f') ? 1 : 0) + this.lever.value, -1, 1);
    // The mast counts leaning back as more.
    this.input.tilt = (hold('tilt-back') || keys.has('t') ? 1 : 0) - (hold('tilt-forward') || keys.has('g') ? 1 : 0);
    this.input.shift = (hold('shift-right') || keys.has('c') ? 1 : 0) - (hold('shift-left') || keys.has('z') ? 1 : 0);
  }

  /** Height of the top of the forks. */
  private forkHeight(lift = this.fork.lift): number {
    return FORKS_DOWN + lift * (this.rig?.liftTravel ?? 2.25);
  }

  private lorries(): Lorry[] {
    return this.trucks.map((truck) => ({ x: truck.x, state: truck.state, deck: (z, depth) => truck.rig.deckSurfaceY(z, depth), forks: forkReach(machineOf(this.spec.id)), ...(truck.rig.getDropsideState().supported ? { board: truck.rig.getDropsideState().outerM } : {}) }));
  }

  /** Everything a machine and its load have to keep out of: the stock, the lorries and what is on them, the kerbs and the cones. */
  private solids(): Box[] {
    return this.shapes ??= [...EDGES, ...(this.gate ? [this.gate.solid] : []), ...this.lorries().flatMap(lorryBoxes), ...(this.banksman ? [this.banksman.box] : []), ...this.cargos.filter((cargo) => cargo.state === 'yard').map((cargo) => loadBox(cargo.uid, cargo.typeId, this.lying(cargo)))];
  }

  /** Worked out once a step, and again when a load changes hands. */
  private shapes: Box[] | null = null;
  private free: Box[] | null = null;
  private changed(): void {
    this.shapes = this.free = null;
  }

  private lying(cargo: CargoEntity): Lying {
    return { x: cargo.origin[0], z: cargo.origin[1], yaw: cargo.yaw };
  }

  private stepForklift(dt: number): void {
    this.changed();
    const fk = this.fork;
    const creep = this.isCreeping();
    const line = this.autoAssist && this.input.throttle > 0.05 && fk.speed > 0.05 ? this.assistLine() : null;
    const grip=surfaceGrip(surfaceAt(this.level.terrain,fk.x,fk.z),!!this.carry);
    // The stick counts to the right, as on the screen; the machine counts its turn to the left.
    const asked = -this.input.steer, steer = line ? helped(asked, steerFor(this.pose(), line)) : asked;
    fk.steer += (steer * (creep ? 0.65 : 1) - fk.steer) * Math.min(1, dt * 7.5);
    // With the help on, the last metre is taken steadily.
    const forwardLimit=Math.min(line&&this.assistGap(line)<1.3?1.5:Infinity,(creep?Math.min(1.25,this.spec.maxSpeed):this.spec.maxSpeed)*grip.speed);
    const reverseLimit=(creep?Math.min(.95,this.spec.reverseSpeed):this.spec.reverseSpeed)*grip.speed;
    fk.speed=proportionalDriveSpeed(fk.speed,this.input.throttle,dt,this.spec.acceleration*grip.accel*(creep?.6:1),this.spec.brake,forwardLimit,reverseLimit,creep);
    const before: Pose = { x: fk.x, z: fk.z, heading: fk.heading, shift: fk.shift };
    if (Math.abs(fk.speed) > 0.02) {
      fk.heading += (fk.speed / this.spec.wheelbase) * Math.tan(fk.steer * 0.58) * grip.steer * dt;
    }
    const machine = machineOf(this.spec.id), forks = this.forkHeight(), solids = this.solids();
    const along = (heading: number): Pose => ({ x: fk.x + Math.sin(heading) * fk.speed * dt, z: fk.z + Math.cos(heading) * fk.speed * dt, heading, shift: fk.shift });
    const strikes = (next: Pose) => hits(machine, { pose: before, forks }, { pose: next, forks }, this.seat, solids);
    let struck = strikes(along(fk.heading));
    // No room to turn there, but there may be to go straight.
    if (struck && fk.heading !== before.heading && !strikes(along(before.heading))) {
      struck = null;
      fk.heading = before.heading;
    }
    // Going on beside another load or the cab it slides along it on the forks, the way they do. The machine eases up while it does.
    if (struck?.part === 'load' && Math.abs(fk.speed) < 2.4 && (struck.id === 'cab' || this.cargos.some((cargo) => cargo.uid === struck!.id && cargo.state === 'loaded'))) {
      const seat = this.seat!, to = along(fk.heading), square = wrap(Math.round((fk.heading + seat.yaw) / (Math.PI / 2)) * (Math.PI / 2) - fk.heading - seat.yaw);
      const clear = (across: number, yaw: number) => ({ ...seat, across: seat.across + across, yaw: seat.yaw + yaw });
      // A gap can be exactly as wide as the load, so it goes over by just what it takes to pass, not by a round number.
      const held = loadCaught(machine, before, to, forks, seat, clear(0, square), solids), past = held ? pastIt(machineBoxes(machine, to, forks, clear(0, square))[2]!, held, to.heading).filter((m) => Math.abs(m) < 0.35).sort((a, b) => Math.abs(a) - Math.abs(b)) : [];
      for (const across of [0, ...past, 0.05, -0.05, 0.1, -0.1, 0.16, -0.16, 0.22, -0.22, 0.3, -0.3]) {
        if (Math.abs(seat.across + across) > 0.5 || loadCaught(machine, before, to, forks, seat, clear(across, square), solids)) continue;
        const part = Math.min(1, dt / Math.max(dt, Math.abs(across) / 0.6, Math.abs(square) / 0.9));
        // Over and round together, or one before the other. A corner may rub a centimetre on the way, as one goes ahead while a crooked load comes square: it ends up clear.
        const next = [clear(across * part, square * part), clear(across * part, 0), clear(0, square * part)].find((held) => (held.across !== seat.across || held.yaw !== seat.yaw || (!across && !square)) && !loadCaught(machine, before, before, forks, seat, held, solids, 0.014));
        if (!next) continue;
        const go = !loadCaught(machine, before, to, forks, seat, next, solids) && !hits(machine, { pose: before, forks }, { pose: to, forks }, next, solids);
        this.seat = next;
        fk.speed = Math.max(-0.7, Math.min(0.7, fk.speed));
        if (!go) {
          fk.heading = before.heading;
          return this.afterDriving(dt, line);
        }
        struck = null;
        break;
      }
    }
    const { x: nx, z: nz } = along(fk.heading);
    const blocked = !!struck, lorryContact = !!struck && ['bed', 'cab', ...this.cargos.filter((cargo) => cargo.state === 'loaded').map((cargo) => cargo.uid)].includes(struck.id);
    if (lorryContact && struck!.id === 'bed' && struck!.part !== 'body') this.toast(this.carry ? 'Raise the load above the bed first.' : 'Raise the forks above the bed first.');
    if (blocked) {
      // Stopped dead: it does not turn on the spot either.
      if (struck) fk.heading = before.heading;
      if (Math.abs(fk.speed)>.05&&Math.abs(this.input.throttle)>.05)this.easterUnsafeContact=true;
      if (struck?.id === 'banksman') this.toast('Whoa! Mind Terry.');
      else if (Math.abs(fk.speed) > 1.6 && this.hitCooldown <= 0) {
        this.damage = Math.min(100, this.damage + (this.carry ? 8 : 3));
        this.hitCooldown = 0.9;
        void this.audio.playYard('machine.tyre_squeak', { volume: 0.85, fallback: yardFallback('machine.tyre_squeak') });
        if (this.carry) this.playCargoImpact(this.carry.typeId, 0.9);
        this.toast(this.carry ? 'Whoa! Mind the load — that’s a bump.' : lorryContact ? 'Easy, sunshine! Watch the truck.' : struck?.id.startsWith('ff-cargo') ? 'Easy, sunshine! Mind the stock.' : 'Easy, sunshine! Mind the edge.');
        if (!this.reactions.impact(frenzyImpactKind(lorryContact,this.carry),this.elapsed,events=>this.sayCues([...events]))) this.sayCues(this.carry ? ['mistake.bump', 'forklift.drop'] : ['mistake.bump']);
      }
      fk.speed = 0;
    } else if ([this.jimDrive?.away ? this.jim!.at : this.jimSpot, this.jim?.caseSpot, ...(this.jimDrive?.path ?? [])].some((at) => at && drivesIntoJim(at, fk, { x: nx, z: nz }, fk.heading, (this.rig?.mastPivot.position.z ?? 1.4) + this.spec.forkLength))) {
      this.easterUnsafeContact=true;
      // Jim holds his ground. No damage and no lost points, the truck just stops short of him.
      fk.speed = 0;
      this.toast('Mind the Gaffer!');
    } else {
      fk.x = nx;
      fk.z = nz;
      fk.roll += (fk.speed / this.rig!.wheelRadius) * dt;
    }
    this.afterDriving(dt, line);
  }

  /** The lift, the tilt and the side shift. */
  private afterDriving(dt: number, line: Line | null): void {
    const fk = this.fork, machine = machineOf(this.spec.id);
    if (this.lowering && (Math.abs(this.input.throttle) > 0.2 || this.input.lift > 0)) this.lowering = false;
    const wanted = this.lowering ? -1 : this.input.lift, liftInput = wanted > 0 && this.dropsideLocksLift() ? 0 : wanted;
    // Raising the forks under a load they are right under picks it up.
    if (liftInput > 0 && !this.carry && fk.speed < 0.3) {
      const load = this.aimed();
      if (load && this.stateFor(load) === 'ready') this.take(load);
    }
    const from = fk.lift, lift = Math.max(0, Math.min(1, fk.lift + liftInput * this.spec.liftSpeed * dt)), here: Pose = { x: fk.x, z: fk.z, heading: fk.heading, shift: fk.shift };
    this.heldUp = hits(machine, { pose: here, forks: this.forkHeight() }, { pose: here, forks: this.forkHeight(lift) }, this.seat, this.solids());
    if (!this.heldUp) fk.lift = lift;
    if (this.carry && liftInput < 0) this.settleDown(dt, from);
    else this.resting = 0;
    fk.tilt = Math.max(-1, Math.min(1, fk.tilt + this.input.tilt * dt * 0.95));
    // The side shift only helps while the machine is rolling up to its place.
    // The same on the way down, once the player has asked for it.
    const nudge = !this.input.shift && (line ? this.assistGap(line) < 1.6 : this.autoAssist && this.lowering && this.carriedTargetTruck >= 0) ? THREE.MathUtils.clamp(this.aside() * 8, -1, 1) : 0;
    const shift = Math.max(-1, Math.min(1, fk.shift + (-this.input.shift || nudge) * dt * 1.2)), up = this.forkHeight();
    if (!hits(machine, { pose: { ...here, shift: fk.shift }, forks: up }, { pose: { ...here, shift }, forks: up }, this.seat, this.solids())) fk.shift = shift;
    if (this.hitCooldown > 0) this.hitCooldown -= dt;
    this.reactionIdle = Math.abs(fk.speed)<.05 && Math.abs(this.input.throttle)<.05 && Math.abs(this.input.steer)<.05 && !this.input.lift && !this.input.tilt && !this.input.shift ? this.reactionIdle+dt : 0;
  }

  private updateForkRig(dt: number): void {
    const rig = this.rig;
    if (!rig) return;
    const fk = this.fork;
    rig.root.position.set(fk.x, 0, fk.z);
    rig.root.rotation.y = fk.heading;
    for (const wheel of rig.wheels) {
      // It steers at the back: the tail goes out, so the back wheels turn away from the bend.
      wheel.pivot.rotation.y = wheel.rear ? -fk.steer * 0.52 : 0;
      wheel.spin.rotation.x = fk.roll * (wheel.rear ? 1 : 1.05);
    }
    rig.mastPivot.rotation.x = -fk.tilt * 0.24;
    rig.carriage.position.y = 0.34 + fk.lift * rig.liftTravel;
    rig.carriage.position.x = fk.shift * 0.3;
    rig.carriage.rotation.x = -fk.tilt * 0.14;
    for (const chain of rig.chains) {
      const top = this.spec.mastHeight - 0.1;
      const length = Math.max(0.1, top - rig.carriage.position.y);
      chain.scale.y = length;
      chain.position.y = rig.carriage.position.y + length / 2;
    }
    rig.syncFleet({ steer: -fk.steer, roll: fk.roll, lift: fk.lift, tilt: fk.tilt, shift: fk.shift });
    const { throttle, lift, tilt, shift } = this.input;
    this.driver?.sync({ steer: -fk.steer, speed: fk.speed, throttle, lift: this.lowering ? -1 : lift, tilt, shift }, dt);
    this.beaconClock += dt;
    const glow = this.paused ? 0.15 : 0.5 + Math.max(0, Math.sin(this.beaconClock * 9)) * 1.2;
    rig.setBeaconGlow(glow);
    for (const truck of this.trucks) truck.rig.setBeaconGlow(0.35 + Math.max(0, Math.sin(this.beaconClock * 3)) * 0.75);
  }

  private updateCarried(): void {
    const cargo = this.carry;
    if (!cargo || !this.rig) return;
    // GLB path: carry the load on the supplied ForkSocket anchor so lift, tilt,
    // side shift and the mast all move the pallet together without touching
    // the gameplay thresholds or collision.
    const socket = this.rig.forkSocket();
    if (socket) {
      if (cargo.group.parent !== socket) {
        cargo.group.removeFromParent();
        socket.add(cargo.group);
      }
      cargo.group.position.set(this.seat!.across, (cargo.visual.dims[1] * CELL) / 2 - this.slack, this.seat!.ahead - this.socketAhead(socket));
      cargo.group.rotation.set(0, this.seat!.yaw, 0);
      return;
    }
    // Until the drawn machine is in, a child of the root follows the steer and tilt just as well.
    const fk = this.fork, seat = this.seat!;
    cargo.group.position.set(seat.across + fk.shift * 0.3, this.forkHeight() + (cargo.visual.dims[1] * CELL) / 2 - this.slack, seat.ahead);
    cargo.group.rotation.set(-fk.tilt * 0.24, seat.yaw, 0);
  }

  /** How far the drawn forks' own mark is ahead of the middle of the machine. */
  private socketAhead(socket: THREE.Object3D): number {
    if (this.socketMark?.socket !== socket) {
      const v = new THREE.Vector3();
      this.rig!.root.updateWorldMatrix(true, true);
      this.socketMark = { socket, ahead: this.rig!.root.worldToLocal(socket.getWorldPosition(v)).z };
    }
    return this.socketMark.ahead;
  }
  private socketMark: { socket: THREE.Object3D; ahead: number } | null = null;

  /**
   * Re-seat cargo already placed on a flatbed after its asynchronous GLB fit
   * activates. `deckSurfaceY()` returns BED_TOP while a truck is still
   * procedural/loading, so an SF44 front-row piece placed before the GLB
   * arrives would otherwise stay at the low-deck height. Runs on every GLB
   * activation; for flat-deck trucks the computed Y is unchanged.
   */
  private reseatTruckCargo(rig: FlatbedRig): void {
    const truckIndex = this.trucks.findIndex((candidate) => candidate.rig === rig);
    if (truckIndex < 0 || rig.fleet.status !== 'glb') return;
    const truck = this.trucks[truckIndex]!;
    for (const cargo of this.cargos) {
      if (cargo.truck !== truckIndex || cargo.state !== 'loaded') continue;
      const piece = truck.state.pieces.find((candidate) => candidate.uid === cargo.uid);
      if (!piece) continue;
      const dims = truck.state.dimsOf(cargo.typeId, piece.up, piece.yaw);
      const deckY = rig.deckSurfaceY(cargo.group.position.z - truck.z, dims[2] * CELL);
      cargo.group.position.y = deckY + (piece.pos[1] + dims[1] / 2) * CELL;
    }
  }

  private pose(): Pose {
    return { x: this.fork.x, z: this.fork.z, heading: this.fork.heading, shift: this.fork.shift };
  }

  /** Every load that can be picked up now, in the yard or off a lorry. */
  private loose(): Box[] {
    if (this.free) return this.free;
    const onTop = (uid: string, state: CargoState): boolean => {
      const piece = state.pieces.find((p) => p.uid === uid)!, [w, h, d] = state.dimsOfPiece(piece), y = piece.pos[1] + h;
      if (y >= state.H) return false;
      for (let x = piece.pos[0]; x < piece.pos[0] + w; x += 1) for (let z = piece.pos[2]; z < piece.pos[2] + d; z += 1) if (state.getCell(x, y, z)) return true;
      return false;
    };
    const free = new Set(this.cargos.filter((c) => c.state === 'yard' || (c.state === 'loaded' && !onTop(c.uid, this.trucks[c.truck]!.state))).map((c) => c.uid));
    return this.free = this.solids().filter((box) => free.has(box.id));
  }

  /** Jim and his case, with the room everybody gives them. */
  private jimBoxes(): Box[] {
    return [this.jimDrive?.away ? this.jim!.at : this.jimSpot, this.jim?.caseSpot, ...(this.jimDrive?.path ?? [])].flatMap((at) => (at ? [{ x: at.x, z: at.z, yaw: 0, hw: JIM_ROOM, hd: JIM_ROOM, y0: 0, y1: 1.8, id: 'jim' }] : []));
  }

  /** The yard as whoever is driving sees it. */
  private yard(): Yard {
    const free = new Set(this.loose().map((box) => box.id)), boxes = new Map(this.solids().map((box) => [box.id, box]));
    return {
      pose: this.pose(), speed: this.fork.speed, forks: this.forkHeight(), machine: machineOf(this.spec.id), seat: this.seat,
      carry: this.carry, lowering: this.lowering, solids: [...this.solids(), ...this.jimBoxes()], lorries: this.lorries(), /* only for a tidy look: weight never stops a lorry */ floor: this.level.balanceMin ?? 20,
      stock: this.cargos.filter((cargo) => cargo !== this.carry).map((cargo) => ({ uid: cargo.uid, typeId: cargo.typeId, truck: cargo.truck, box: boxes.get(cargo.uid)!, on: cargo.state === 'loaded', free: free.has(cargo.uid) })),
      turn: (this.spec.wheelbase / Math.tan(0.58)) * 1.12,
    };
  }

  /** The load the forks are being driven at. */
  private aimed(): Box | null {
    return this.carry ? null : aimedAt(machineOf(this.spec.id), this.pose(), this.forkHeight(), this.loose());
  }

  private stateFor(load: Box | null): PickState {
    if (!load || this.carry) return 'off';
    const state = pickState(machineOf(this.spec.id), this.pose(), this.forkHeight(), load);
    return state === 'ready' && Math.abs(this.fork.tilt) > 0.35 ? 'square' : state;
  }

  private pickupAlignment(): 'ready' | 'high' | 'off' {
    const state = this.stateFor(this.aimed());
    return state === 'ready' ? 'ready' : state === 'high' ? 'high' : 'off';
  }

  /** The load on the forks as a shape in the yard. */
  private carriedBox(): Box | null {
    return this.seat ? machineBoxes(machineOf(this.spec.id), this.pose(), this.forkHeight(), this.seat)[2]! : null;
  }

  /** Where the load would stand if it went down now, on which lorry, or why it cannot. */
  private spot(): { index: number; put: SetDownTry } | null {
    const load = this.carriedBox();
    if (!load || !this.carry) return null;
    const index = this.lorries().findIndex((lorry) => overBed(lorry, load));
    if (index < 0) return null;
    if (index !== this.carry.truck) return { index, put: { why: `That one goes on lorry ${String.fromCharCode(65 + this.carry.truck)}.` } };
    return { index, put: setDownAt(this.lorries()[index]!, this.carry.typeId, load, this.forkHeight()) };
  }

  /** What the help steers for: in line with the load ahead, or square onto the bed where the player is heading. */
  private assistLine(): Line | null {
    if (!this.carry) {
      const load = this.aimed();
      return load && this.fork.lift < 0.95 ? loadLine(this.pose(), load) : null;
    }
    const lorry = this.lorries()[this.carry.truck]!, load = this.carriedBox()!, spot = this.spot();
    return bedLine(lorry, this.pose(), load, spot && 'place' in spot.put ? spot.put.place : null);
  }

  /** How far the forks, or the load on them, are to one side of where they are going. */
  private aside(): number {
    const p = this.pose();
    if (!this.carry) {
      const load = this.aimed();
      return load ? besides(p, p, load) - p.shift * SHIFT_M : 0;
    }
    const spot = this.spot();
    return spot && 'place' in spot.put ? besides(p, this.carriedBox()!, spot.put.place) : 0;
  }

  /** Metres still to roll to the load or the bed. */
  private assistGap(line: Line): number {
    const p = this.pose(), along = (line.x - p.x) * Math.sin(line.heading) + (line.z - p.z) * Math.cos(line.heading), face = machineOf(this.spec.id).face;
    if (!this.carry) {
      const load = this.aimed();
      return load ? along - face - Math.min(load.hw, load.hd) : Infinity;
    }
    const truck = this.trucks[this.carry.truck]!;
    return along - face - (Math.abs(Math.sin(line.heading)) > 0.7 ? truck.state.W : truck.state.D) * CELL / 2;
  }

  private updatePickupGuide(): void {
    if (!this.guide || !this.rig) return;
    this.guide.visible = !this.carry && !this.finishing && (this.cameraMode === 'forks' || (this.autoAssist && this.aimed() !== null));
    if (!this.guide.visible) return;
    const fk = this.fork;
    this.guide.position.set(fk.shift * 0.3, 0.10, this.rig.mastPivot.position.z + 0.2 + this.spec.forkLength);
    this.guideMaterial.color.set(this.pickupAlignment() === 'ready' ? '#54f5a2' : '#ffd84e');
  }

  private pickupCargo(): void {
    if (this.carry) return;
    const load = this.aimed();
    if (!load) {
      this.toast('Drive up to a load with the forks facing its long side.');
      this.sayCues(['forklift.miss']);
      return;
    }
    const state = this.stateFor(load);
    if (state === 'ready') {
      this.take(load);
      return;
    }
    this.toast(PICK_WORDS[state]);
    this.sayCues(['forklift.align']);
  }

  /** The forks take this load just as it lies on them. Nothing else moves. */
  private take(load: Box): void {
    const cargo = this.cargos.find((c) => c.uid === load.id)!, machine = machineOf(this.spec.id), way = pocket(this.pose(), this.forkHeight(), load)!;
    if (cargo.state === 'loaded' && !this.trucks[cargo.truck]!.state.remove(cargo.uid)) {
      this.toast('Take the one on top off first.');
      return;
    }
    this.settling = this.settling.filter((s) => s.group !== cargo.group);
    this.seat = { ahead: Math.max(way.near, machine.face) + way.half, across: way.across, yaw: wrap(load.yaw - this.fork.heading), hw: load.hw, hd: load.hd, height: load.y1 - load.y0 };
    this.slack = this.forkHeight() - load.y0;
    this.fork.speed = 0;
    cargo.state = 'carried';
    this.changed();
    cargo.group.removeFromParent();
    this.rig!.root.add(cargo.group);
    this.carry = cargo;
    this.carriedTargetTruck = -1;
    this.lowering = false;
    this.resting = 0;
    this.updateCarried();
    void this.audio.playYard('machine.forks_in', { volume: 0.95, fallback: 'pickup' });
    this.haptic(12);
    this.toast(`Forked ${cargo.label}.`);
    this.sayCues(['forklift.pickup']);
    this.updateHud();
  }

  private tryRelease(): void {
    if (!this.carry) return;
    const spot = this.spot();
    if (spot && 'why' in spot.put) {
      this.toast(spot.put.why);
      this.sayCues(['forklift.gap']);
      return;
    }
    if (!spot) this.sayCues(['forklift.flatbed']);
    // The forks go down with it, and let go once it stands.
    this.lowering = true;
  }

  /** Lowering a load: once it stands, let go of it. */
  private settleDown(dt: number, before: number): void {
    const spot = this.spot(), base = spot ? ('place' in spot.put ? spot.put.place.base : null) : 0;
    if (base === null) {
      this.lowering = false;
      return;
    }
    if (this.forkHeight() - base > (spot ? 0.1 : FORKS_DOWN + 0.02)) {
      // Something else holds it up.
      this.resting = this.fork.lift === before ? this.resting + dt : 0;
      if (this.resting > 0.5) {
        this.lowering = false;
        this.toast(this.heldUp?.part === 'forks' ? 'The fork tips are resting on the next load. Back up a little.' : 'It is resting on the load beside it. Back up or side shift a little.');
      }
      return;
    }
    // Held on the lever it takes a moment, so that touching down is not letting go.
    if (!this.lowering && (this.resting += dt) < 0.3) return;
    this.setDown(spot);
  }

  private setDown(spot: ReturnType<ForkliftFrenzy['spot']>): void {
    const cargo = this.carry!, load = this.carriedBox()!;
    this.rig!.root.updateWorldMatrix(true, true);
    const from = cargo.group.getWorldPosition(new THREE.Vector3()), turn = cargo.group.getWorldQuaternion(new THREE.Quaternion());
    const to = new THREE.Vector3(load.x, (load.y1 - load.y0) / 2, load.z), end = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), load.yaw);
    if (spot && 'place' in spot.put) {
      const truck = this.trucks[spot.index]!, { pos, yaw } = spot.put.place;
      const result = truck.state.place({ uid: cargo.uid, typeId: cargo.typeId, pos, up: 1, yaw });
      if (!result.ok) {
        this.lowering = false;
        this.toast(result.reason);
        return;
      }
      const at = bedPlace(this.lorries()[spot.index]!, pos, truck.state.dimsOf(cargo.typeId, 1, yaw));
      to.set(at.x, at.y, at.z);
      const q = orientationQuaternion(1, yaw);
      end.set(q[0], q[1], q[2], q[3]);
      cargo.state = 'loaded';
    } else {
      cargo.state = 'yard';
      cargo.origin = [load.x, load.z];
      cargo.yaw = load.yaw;
    }
    this.changed();
    cargo.group.removeFromParent();
    this.scene.add(cargo.group);
    cargo.group.position.copy(from);
    cargo.group.quaternion.copy(turn);
    this.settling.push({ group: cargo.group, from, turn, to, end, t: 0 });
    this.carry = null;
    this.seat = null;
    this.lowering = false;
    this.resting = 0;
    this.carriedTargetTruck = -1;
    void this.audio.playYard('machine.forks_out', { volume: 0.9, fallback: 'place' });
    this.playCargoImpact(cargo.typeId, 0.55);
    this.haptic(18);
    if (cargo.state === 'yard') {
      this.toast(`${cargo.label} put down. Back out straight.`);
      this.updateHud();
      return;
    }
    const truck = this.trucks[cargo.truck]!;
    this.toast(`${cargo.label} loaded. Back out straight.`);
    const remaining = this.requiredCount() - this.loadedCount();
    const readyNow = this.isReadyToSend();
    const cueEligible: string[] = ['forklift.delivery'];
    if (remaining === 1) cueEligible.push('shift.lastCase');
    if (readyNow) cueEligible.push('shift.straps');
    if (readyNow || remaining===1 || !this.reactions.recovered(this.elapsed,events=>this.sayCues([...events]))) this.sayCues(cueEligible);
    this.updateHud();
    if (readyNow) {
      this.toast('All loaded! Tap STRAP & SEND.');
    } else if (!truck.state.metrics().valid) {
      this.toast(truck.state.metrics().failure ?? 'Check the load.');
    }
  }

  /** The last few inches down and square, over a quarter of a second. */
  private updateSettling(dt: number): void {
    for (const s of this.settling) {
      s.t = Math.min(1, s.t + dt / 0.28);
      const e = s.t * s.t * (3 - 2 * s.t);
      s.group.position.lerpVectors(s.from, s.to, e);
      s.group.quaternion.slerpQuaternions(s.turn, s.end, e);
    }
    this.settling = this.settling.filter((s) => s.t < 1);
  }

  private primaryAction(): void {
    if (this.mode !== 'play' || this.finishing) return;
    if (this.turn.on && !this.crewsPress) this.yours();
    if (this.carry) this.tryRelease();
    else this.pickupCargo();
  }

  private toggleAssist(): void {
    this.autoAssist = !this.autoAssist;
    this.toast(`Fork alignment assist ${this.autoAssist ? 'ON' : 'OFF'}.`);
    this.updateHud();
  }

  private isCreeping(): boolean {
    return this.creepEnabled || this.cameraMode === 'forks';
  }

  private toggleCreep(): void {
    if (this.cameraMode === 'forks') {
      this.toast('Fork View automatically uses precision speed.');
      return;
    }
    this.creepEnabled = !this.creepEnabled;
    this.toast(this.creepEnabled ? 'Precision speed on.' : 'Normal speed.');
    this.updateHud();
  }

  private toggleForkView(): void {
    if (this.cameraMode === 'forks') {
      this.cameraMode = this.beforeForkView;
    } else {
      this.beforeForkView = this.cameraMode;
      this.cameraMode = 'forks';
    }
    this.updateCamera(0.16);
    this.updateHud();
  }

  private cycleCamera(): void {
    if (this.cameraMode === 'forks') {
      this.toggleForkView();
      return;
    }
    if (this.cameraMode === 'orbit') {
      this.cameraMode = 'follow';this.preferFreeCamera=false;
      this.toast('Follow camera.');
      this.updateHud();
      return;
    }
    const order: ForkliftFrenzy['cameraMode'][] = ['iso', 'follow', 'cab', 'overhead'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length]!;this.preferFreeCamera=false;
    this.toast(`${this.cameraMode === 'cab' ? 'Driver’s view' : this.cameraMode === 'iso' ? 'Isometric overview' : this.cameraMode === 'follow' ? 'Follow camera' : 'Overhead load view'}.`);
    this.updateHud();
  }

  private horn(): void {
    if (this.mode !== 'play') return;
    void this.audio.playYard(hornForForkliftKind(this.spec.kind), { volume: 0.95, fallback: 'horn' });
    this.haptic(8);
  }

  private haptic(pattern: number | number[]): void {
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Optional hardware nicety.
      }
    }
  }

  // ----- Load verification, camera, feedback ------------------------------------

  private dropsideLocksLift(): boolean {
    return this.trucks.some((truck) => {
      const dropside = truck.rig.getDropsideState();
      return dropside.supported && dropside.phase !== 'down';
    });
  }

  private dropsidesClosed(): boolean {
    return this.trucks.every((truck) => {
      const dropside = truck.rig.getDropsideState();
      return !dropside.supported || dropside.phase === 'up';
    });
  }

  private updateDropsides(dt: number): void {
    for (const truck of this.trucks) truck.rig.updateDropside(dt);
  }

  private truckMetrics(): { minBalance: number } {
    return { minBalance: Math.min(100, ...this.lorries().map(balanceOf)) };
  }

  private isReadyToSend(): boolean {
    if (this.loadedCount() < this.requiredCount()) return false;
    // Weight never stops a truck leaving: only missing or unsupported kit does.
    return this.trucks.every((truck) => truck.state.metrics().valid);
  }

  private tryFinish(): void {
    if (this.mode !== 'play' || this.finishing) return;
    if (this.carry) {
      this.toast('Release the last load before strapping up.');
      return;
    }
    if (this.loadedCount() < this.requiredCount()) {
      this.toast(`Still ${this.requiredCount() - this.loadedCount()} loads to bring in.`);
      return;
    }
    if (!this.isReadyToSend()) {
      this.toast('Check the load — it isn’t safe yet.');
      return;
    }
    this.beginFinishClosing();
  }

  /** Strap & Send is accepted: hinge the loading board up before the result sheet. */
  private beginFinishClosing(): void {
    this.finishing = true;
    this.toastTimer = 0;
    this.clearInputs();
    this.fork.speed = 0;
    this.fork.steer = 0;
    for (const truck of this.trucks) truck.rig.setDropsideOpen(false);
    this.result = this.award();
    // A load still coming to rest is put to rest first: from here it is measured from the lorry, not from the yard.
    this.updateSettling(1);
    for (const truck of this.trucks) this.strapDown(truck);
    void this.audio.playYard('kit.ratchet', { volume: 0.85 });
    this.skipper = new SkipEnding(this.ui, () => { this.sendOff?.skip(); this.lee?.skip(); this.moveLorries(); });
    this.skipper.shown = true;
  }

  /** From here the loads are part of the lorry. */
  private strapDown(truck: RuntimeTruck): void {
    const lorry = this.lorries()[this.trucks.indexOf(truck)]!, on = this.cargos.filter((cargo) => cargo.state === 'loaded' && this.trucks[cargo.truck] === truck);
    const boxes = this.solids().filter((box) => on.some((cargo) => cargo.uid === box.id)).map((box) => ({ ...box, x: box.x - truck.x, z: box.z - truck.z, ...(Math.abs(Math.sin(box.yaw)) > 0.5 ? { yaw: 0, hw: box.hd, hd: box.hw } : {}) }));
    this.straps.push(new StrapsDrawn(truck.rig.root, strapsFor(boxes, sizeOf(truck.spec.grid).w, (z) => lorry.deck(z, 0.1))));
    truck.rig.root.updateWorldMatrix(true, true);
    for (const cargo of on) truck.rig.root.attach(cargo.group);
  }

  private machineShapes(): Box[] {
    return machineBoxes(machineOf(this.spec.id), this.pose(), this.forkHeight(), this.seat);
  }

  /** The boards are up, the straps go on, the gate opens, and the lorry leaves once the forklift is out of its way. */
  private stepSendOff(dt: number): void {
    const off = this.sendOff!, was = off.stage, lorry = off.next;
    if (off.stage !== 'straps' || this.dropsidesClosed()) off.step(dt, this.machineShapes());
    for (const straps of this.straps) straps.pull(off.tight);
    this.gate?.set(off.open);
    this.moveLorries();
    if (this.hands) this.hands.spare = 6;
    const job=this.turn.run(dt, (part) => {
      if (this.handsOffNow) Object.assign(this.input, { throttle: 0, steer: 0, lift: 0, tilt: 0, shift: 0 });
      else this.takeHands(part);
      this.stepForklift(part);
      this.updateForkRig(part);
      this.updateSettling(part);
      this.banksman?.step(part, this.approaching());
    });
    this.drawTerry(job);
    if (off.stage === 'shut') this.lee?.shut();
    this.lee?.update(dt, this.camera, this.renderer.domElement.height, off.open, true);
    this.updatePickupGuide();
    this.updateGhost();
    this.updateYardAudio(dt);
    if (was !== off.stage || lorry !== off.next) {
      this.changed();
      if (this.handsOffNow) { this.clearInputs(); this.hands = null; if (!this.turn.whole) this.turn.off(); }
      if (off.stage === 'leaving') {
        void this.audio.playYard('machine.air_brake', { volume: 0.7 });
        void this.audio.playYard('machine.diesel_pull', { volume: 0.8 });
      }
    }
    this.updateCamera(dt);
    this.updateHud();
    if (off.stage !== 'done' || (this.lee && !this.lee.done)) return;
    this.finishing = false;
    if (this.skipper) this.skipper.shown = false;
    this.showResult();
  }

  private moveLorries(): void {
    this.sendOff?.away.forEach((away, index) => {
      const truck = this.trucks[index];
      if (!truck || !away.along) return;
      const at = away.at;
      truck.rig.root.position.set(at.x, 0, at.z);
      truck.rig.root.rotation.y = at.yaw;
      truck.rig.setWheelTravel(at.gone);
      truck.rig.root.visible = !away.gone;
    });
  }

  /** Where the finish is watched from, or null while the player has the machine. */
  private sendOffShot(): { eye: THREE.Vector3; look: THREE.Vector3; fov: number } | null {
    const off = this.sendOff;
    if (!this.finishing || !off || off.stage === 'clear') return null;
    const tall = this.camera.aspect < 1, truck = this.trucks[off.next]!, at = off.away[off.next]!.at;
    if (off.stage === 'straps') return this.everybodyWhole(strapsShot(truck.x, sizeOf(truck.spec.grid).d, tall, this.fork.z));
    if (off.stage === 'leaving') return this.everybodyWhole(leavingShot(truck.x, at, tall), looksAlong(off.away[off.next]!.line, KERB.x1));
    // The gate is shut: close up on Lee, over the top rail, for the goodbye.
    if (this.lee && this.lee.turn.here) {
      const { x, z } = this.lee.at;
      return { eye: new THREE.Vector3(x - (tall ? 3.4 : 3), 1.75, z - 0.9), look: new THREE.Vector3(x, tall ? 1.15 : 1.3, z), fov: tall ? 50 : 40 };
    }
    // With Lee while the gate comes across, and a bit of the gap ahead.
    const mid = (off.gate[0] + off.gate[1]) / 2 * 0.25 + (this.lee?.at.z ?? (off.gate[0] + off.gate[1]) / 2) * 0.75;
    return { eye: new THREE.Vector3(6.5, tall ? 4.4 : 3.2, off.gate[0] - 5), look: new THREE.Vector3(15, 1.2, mid), fov: tall ? 56 : 44 };
  }

  private sendOffSubject(index: number): Subject {
    const truck = this.trucks[index]!, { w, d } = sizeOf(truck.spec.grid);
    return { bed: { x: truck.x, z: 0, hw: w, hd: d }, machine: { x: this.fork.x, z: this.fork.z } };
  }

  /** Jim, Terry and Lee are in the picture from head to foot or not at all. Settled once for each part of the finish. */
  private everybodyWhole(shot: Shot, looks: readonly Shot['look'][] = [shot.look]) {
    const off = this.sendOff!, { stage, next } = off, tall = this.camera.aspect < 1, was = this.stand;
    if (was?.off !== off || was.stage !== stage || was.next !== next || was.tall !== tall) {
      const people = [this.jim?.at ?? this.jimSpot, this.lee?.at, this.lee && this.gate ? atGate(this.gate, 1) : null, this.banksman?.at, this.banksman?.home(next)].filter((p) => p != null);
      const { x, y, z } = whole(shot, looks, this.camera.aspect, people, this.sendOffSubject(next));
      this.stand = { off, stage, next, tall, eye: new THREE.Vector3(x, y, z) };
    }
    return { eye: this.stand!.eye.clone(), look: new THREE.Vector3(shot.look.x, shot.look.y, shot.look.z), fov: shot.fov };
  }

  private failRun(): void {
    if (this.mode !== 'play') return;
    this.mode = 'result';
    this.clearInputs();
    this.stopForkliftAudio({ withStopSound: true });
    this.sayCues(['mistake.timeout'], { force: true });
    this.ui.insertAdjacentHTML('beforeend', `<div class="ff-modal-backdrop"><section class="ff-modal" role="dialog" aria-modal="true"><p class="ff-kicker">TIME’S UP</p><h2>The clock got you.</h2><p>The truck’s still waiting. Have another crack.</p><div class="ff-modal-actions"><button class="ff-modal-secondary" data-ff="hub">Back to garage</button><button class="ff-primary" data-ff="retry">Try again</button></div></section></div>`);
  }

  /** Saved the moment the load is strapped, so nobody loses a shift by leaving during the finish. */
  private award(): NonNullable<ForkliftFrenzy['result']> {
    markCrew('Forklift');
    const prev = this.progress.stars[this.level.id] ?? 0;
    const previousBest = this.progress.bestScore[this.level.id] ?? 0;
    const previousPlays = Object.values(this.progress.plays).reduce((sum, count) => sum + count, 0);
    const stars = this.damage === 0 && this.elapsed <= this.level.parTime ? 3 : this.damage <= 12 ? 2 : 1;
    const score = Math.max(100, Math.round(1200 + this.loadedCount() * 90 - this.elapsed * 1.6 - this.damage * 25 + stars * 180));
    this.progress.stars[this.level.id] = Math.max(prev, stars);
    this.progress.bestScore[this.level.id] = Math.max(this.progress.bestScore[this.level.id] ?? 0, score);
    this.progress.plays[this.level.id] = (this.progress.plays[this.level.id] ?? 0) + 1;
    writeForkliftProgress(this.progress);
    const cues = () => { if(!this.reactions.plantPraise(this.damage===0&&!this.easterUnsafeContact,this.elapsed,events=>this.sayCues([...events]))&&!this.reactions.completed(this.damage===0,this.elapsed,events=>this.sayCues([...events]))) this.sayCues(forkliftCompletionCues({
      clean: this.damage === 0,
      stars,
      first: previousPlays === 0,
      newBest: previousBest > 0 && score > previousBest,
      fast: this.elapsed <= this.level.parTime * 0.6,
    }), { force: true }); };
    return { stars, score, cues };
  }

  private showResult(): void {
    const { stars, score, cues } = this.result!;
    this.mode = 'result';
    this.ui.dataset.phase = 'result';
    this.clearInputs();
    this.stopForkliftAudio({ withStopSound: true });
    this.audio.play('complete');
    this.audio.play('star');
    this.launchConfetti();
    cues();
    this.ui.insertAdjacentHTML('beforeend', `<div class="ff-modal-backdrop"><section class="ff-modal ff-win" role="dialog" aria-modal="true">

      <p class="ff-kicker">SHIFT ${String(this.level.number).padStart(2, '0')} · COMPLETE</p>
      <h2>${stars === 3 ? 'Lovely jubbly!' : stars === 2 ? 'Good shift!' : 'It’s in!'}</h2>
      <div class="ff-stars" aria-label="${stars} out of 3 stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <div class="ff-result-grid"><div><strong>${score.toLocaleString('en-GB')}</strong><small>score</small></div><div><strong>${this.elapsed.toFixed(1)}s</strong><small>time</small></div><div><strong>${this.damage}</strong><small>damage</small></div><div><strong>${this.truckMetrics().minBalance}</strong><small>balance</small></div></div>
      <div class="ff-modal-actions"><button class="ff-modal-secondary" data-ff="hub">Garage</button><button class="ff-modal-secondary" data-ff="retry">Replay</button>${this.levelIndex < FORKLIFT_LEVELS.length - 1 ? `<button class="ff-primary" data-ff="next">Next shift →</button>` : '<button class="ff-primary" data-ff="hub">Back to fleet</button>'}</div>
    </section></div>`);
  }

  private launchConfetti(): void {
    for (let i = 0; i < 46; i += 1) {
      const mesh = addBox(this.scene, [0.13, 0.2, 0.025], [(this.camPos.x + this.camLook.x) / 2 + (Math.random() - 0.5) * 4, 2.5 + Math.random() * 3, (this.camPos.z + this.camLook.z) / 2 + (Math.random() - 0.5) * 4], ['#ffd83d', '#ff5e9f', '#3bdcff', '#58e07f', '#ff9142'][i % 5], { shadow: false });
      this.confetti.push({ mesh, vx: (Math.random() - 0.5) * 2.8, vy: 1 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 2.8, spin: Math.random() * 4 });
    }
  }

  private tickConfetti(dt: number): void {
    if (!this.confetti.length) return;
    for (const c of this.confetti) {
      c.vy -= dt * 4.2;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.spin * dt;
      c.mesh.rotation.z += c.spin * dt * 0.65;
    }
    if (this.celebrationTime > 6) {for(const c of this.confetti){c.mesh.removeFromParent();c.mesh.geometry.dispose();}this.confetti=[];}
  }

  private updateGhost(): void {
    const cargo = this.carry, spot = cargo ? this.spot() : null, place = spot && 'place' in spot.put ? spot.put.place : null;
    this.carriedTargetTruck = place ? spot!.index : -1;
    if (place && cargo) {
      const truck = this.trucks[spot!.index]!, dims = truck.state.dimsOf(cargo.typeId, 1, place.yaw);
      if (!this.ghost) {
        const group = new THREE.Group();
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshBasicMaterial({ color: '#3df08a', transparent: true, opacity: 0.32, depthWrite: false }),
        );
        group.add(box);
        group.add(new THREE.BoxHelper(box, '#ffffff'));
        this.scene.add(group);
        this.ghost = group;
      }
      this.ghost.visible = true;
      this.ghost.position.set(place.x, place.y, place.z);
      this.ghost.scale.set(dims[0] * CELL, dims[1] * CELL, dims[2] * CELL);
      this.ghost.rotation.y = 0;
    } else if (this.ghost) {
      this.ghost.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    const fk = this.fork;
    const forward = new THREE.Vector3(Math.sin(fk.heading), 0, Math.cos(fk.heading));
    const pos = new THREE.Vector3(fk.x, 0, fk.z);
    let goalPos: THREE.Vector3;
    let goalLook: THREE.Vector3;
    let goalFov = 46;
    const closeUp = this.carry && this.carriedTargetTruck >= 0;
    if (this.cameraMode === 'iso') {
      goalPos = new THREE.Vector3(16, 23, 23);
      goalLook = new THREE.Vector3(-1, 0, 2);
      if (closeUp) {
        const truck = this.trucks[this.carriedTargetTruck]!;
        goalPos.lerp(new THREE.Vector3(truck.x + 7, 13, 13), 0.55);
        goalLook.lerp(new THREE.Vector3(truck.x, 1, 0), 0.5);
      }
    } else if (this.cameraMode === 'follow') {
      goalPos = pos.clone().addScaledVector(forward, closeUp ? -5.2 : -7);
      goalPos.y = closeUp ? 4.2 : 5.2;
      goalLook = pos.clone().addScaledVector(forward, closeUp ? 1.7 : 2.3).setY(1.2);
      goalFov = closeUp ? 42 : 49;
      // The cab hides what is right in front of it, so lining up is seen from a little to the left and higher.
      const aiming = this.carry ? this.carriedTargetTruck >= 0 : this.aimed() !== null;
      if (aiming) {
        goalPos.addScaledVector(new THREE.Vector3(forward.z, 0, -forward.x), 2.6).y += 0.9;
        goalLook.addScaledVector(forward, 0.8);
      }
    } else if (this.cameraMode === 'forks') {
      const side = new THREE.Vector3(forward.z, 0, -forward.x);
      const base = this.rig?.mastPivot.position.z ?? 1.4;
      goalPos = pos.clone().addScaledVector(forward, base - 0.36).addScaledVector(side, 0.96);
      goalPos.y = 1.52 + fk.lift * (this.rig?.liftTravel ?? 1.6) * 0.7;
      goalLook = pos.clone().addScaledVector(forward, base + this.spec.forkLength + 0.82);
      goalLook.y = 0.30 + fk.lift * (this.rig?.liftTravel ?? 1.6) * 0.5;
      goalFov = 66;
    } else if (this.cameraMode === 'cab') {
      // From the driver's own eyes: the hands on the knob and the lever below, the forks and the way ahead in front. It looks up with the load,
      // and lower on an upright screen, where the hands would be behind the stick and the lift lever.
      const tall = this.camera.aspect < 1, eye = this.driver?.eye(tall) ?? { ahead: 0.14, left: 0, up: 1.72, fov: 62 };
      goalPos = pos.clone().addScaledVector(forward, eye.ahead).addScaledVector(new THREE.Vector3(forward.z, 0, -forward.x), eye.left).setY(eye.up);
      goalLook = pos.clone().addScaledVector(forward, 3).setY(eye.up - (tall ? 1.7 : 1.16) + fk.lift * (this.rig?.liftTravel ?? 1.6) * 0.45);
      goalFov = eye.fov;
    } else if (this.cameraMode === 'orbit') {
      const target = this.orbitTarget();
      const horizontal = Math.cos(this.orbitPitch) * this.orbitDistance;
      goalPos = new THREE.Vector3(
        target.x + Math.sin(this.orbitYaw) * horizontal,
        target.y + Math.sin(this.orbitPitch) * this.orbitDistance,
        target.z + Math.cos(this.orbitYaw) * horizontal,
      );
      goalLook = target;
      goalFov = 46;
    } else {
      goalPos = pos.clone().setY(closeUp ? 16 : 23);
      goalPos.z += closeUp ? 0.01 : 0.01;
      goalLook = pos.clone().setY(0.3);
      goalFov = closeUp ? 34 : 43;
    }
    const shot = this.sendOffShot();
    if (shot) { goalPos = shot.eye; goalLook = shot.look; goalFov = shot.fov; }
    // The driver's eyes ride with the machine: it never drives out from under them.
    const seated = this.cameraMode === 'cab' && !shot, was = this.cabAt;
    this.cabAt = seated ? { x: fk.x, z: fk.z, heading: fk.heading } : null;
    if (seated && was) for (const at of [this.camPos, this.camLook]) {
      const turn = fk.heading - was.heading, c = Math.cos(turn), s = Math.sin(turn), x = at.x - was.x, z = at.z - was.z;
      at.x = fk.x + x * c + z * s;
      at.z = fk.z + z * c - x * s;
    }
    const easing = 1 - Math.exp(-Math.min(1, Math.max(0.001, dt)) * (shot ? 2.6 : 6.5));
    this.camPos.lerp(goalPos, easing);
    this.camLook.lerp(goalLook, easing);
    // Follow cameras must stay on the yard side of the scenery even while
    // damping a turn. Obey the same perimeter used by the driving collision.
    if (!shot && (this.cameraMode === 'follow' || this.cameraMode === 'forks' || this.cameraMode === 'cab' || this.cameraMode === 'orbit')) {
      this.camPos.x = THREE.MathUtils.clamp(this.camPos.x, BAY.minX + 0.23, BAY.maxX - 0.23);
      this.camPos.z = THREE.MathUtils.clamp(this.camPos.z, BAY.minZ + 0.23, BAY.maxZ - 0.23);
      if(this.cameraMode==='follow'||this.cameraMode==='orbit'){const horizontal=Math.hypot(this.camPos.x-pos.x,this.camPos.z-pos.z);if(horizontal<2.65)this.camPos.y=Math.max(this.camPos.y,1.2+Math.sqrt(Math.max(0,3.5*3.5-horizontal*horizontal)));}
    }
    this.driver?.inside(seated && this.camPos.distanceTo(goalPos) < 0.8);
    this.cameraFov += (goalFov - this.cameraFov) * easing;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - this.cameraFov) > 0.01) {
      this.camera.fov = this.cameraFov;
      this.camera.updateProjectionMatrix();
    }
  }

  // ----- Audio, Gaffer, toast ---------------------------------------------------

  private startForkliftAudio(): void {
    this.cueSaid.clear();
    this.lastCueEvent = null;
    this.engineKind = engineKindForForklift(this.spec.kind);
    // First optional slot is paced by mode; later slots follow the real gap after
    // the last optional ends (normal ~35 s, chatty ~12 s) plus the director clock.
    this.nextBanterAt = firstBanterDelayMs(this.audio.getSettings().banterFrequency) / 1000;
    this.lastBanterPool = [];
    this.beepAt = 0;
    this.hydraulicsHeld = false;
    this.straightTime = 0;
    this.impactVariant = 0;
    this.audio.setMusicCue('loading');
    const plan = ambienceForForkliftEnvironment(this.level.environment);
    this.audio.setAmbience(plan.primary, { rain: plan.rain, fade: 0.6 });
    this.ambienceId = plan.primary;
    const preload: (string | null)[] = [plan.primary, 'machine.ignition', 'machine.forks_in', 'machine.forks_out', 'machine.reverse_beep'];
    if (this.engineKind === 'electric') preload.push('machine.electric_drive');
    else preload.push('machine.diesel_idle', 'machine.diesel_pull');
    void this.audio.preloadYard(preload.filter((id): id is string => Boolean(id)));
    void this.audio.playYard('machine.ignition', { volume: 0.8, fallback: yardFallback('machine.ignition') });
    if (this.engineKind === 'electric') {
      this.engineIdleLoop = this.audio.startYardLoop('machine.electric_drive', { volume: 0.6, rate: 0.72, fadeIn: 0.3 });
    } else {
      const heavy = this.spec.kind === 'heavy' || this.spec.kind === 'rough';
      this.engineIdleLoop = this.audio.startYardLoop('machine.diesel_idle', { volume: heavy ? 0.95 : 0.8, rate: heavy ? 0.9 : 0.95, fadeIn: 0.3 });
      this.enginePullLoop = this.audio.startYardLoop('machine.diesel_pull', { volume: 0.0001, rate: 0.8, fadeIn: 0.15 });
    }
  }

  /** Stop engine, hydraulic and venue loops; optionally play the engine shutdown. */
  private stopForkliftAudio(options: { withStopSound?: boolean; release?: boolean } = {}): void {
    const hadEngine = Boolean(this.engineIdleLoop || this.enginePullLoop);
    this.engineIdleLoop?.stop(0.15);
    this.enginePullLoop?.stop(0.15);
    this.engineIdleLoop = null;
    this.enginePullLoop = null;
    this.mastLoop?.stop(0.06);
    this.mastLoop = null;
    this.hydraulicsHeld = false;
    if (options.withStopSound && hadEngine) void this.audio.playYard('machine.engine_stop', { volume: 0.9, fallback: yardFallback('machine.engine_stop') });
    this.audio.setAmbience(null, { fade: 0.4 });
    this.ambienceId = null;
    if (options.release) this.audio.stopAllYard({ fade: 0.12, release: true });
  }

  /** Cargo-on-flatbed impact with _1/_2 alternation and a 150 ms duplicate-contact guard. */
  private playCargoImpact(typeId: string, strength: number): void {
    const now = performance.now();
    if (now - this.lastImpactAt < 150) return;
    this.lastImpactAt = now;
    this.impactVariant = nextImpactVariant(this.impactVariant);
    const id = impactSoundForEquipment(typeId, this.impactVariant) ?? `kit.pallet_${this.impactVariant}`;
    const def = equipmentDef(typeId);
    this.lastImpactId = id;
    void this.audio.playYard(id, { volume: impactVolume(strength, def.weightKg, def.fragile), fallback: 'place', dedupeMs: 150 });
  }

  private updateYardAudio(dt: number): void {
    const maxSpeed = Math.max(0.1, this.spec.maxSpeed);
    const factor = Math.min(1, Math.abs(this.fork.speed) / maxSpeed);
    // Engine: gentle rate/volume with speed. Electric has one drive loop; diesel
    // idles and pulls, with the pull layer coming up only while actually moving.
    if (this.engineKind === 'electric') {
      this.engineIdleLoop?.setRate(0.72 + factor * 0.68);
      this.engineIdleLoop?.setVolume(0.55 + factor * 0.5);
    } else {
      this.engineIdleLoop?.setRate(0.86 + factor * 0.24);
      this.engineIdleLoop?.setVolume(Math.max(0.25, 0.9 - factor * 0.5));
      this.enginePullLoop?.setRate(0.75 + factor * 0.65);
      this.enginePullLoop?.setVolume(factor > 0.06 ? 0.25 + factor * 0.8 : 0);
    }
    // Reverse beep: a single pulse every 0.85 s, only while actually reversing.
    if (this.fork.speed < -0.25) {
      this.beepAt += dt;
      if (this.beepAt >= 0.85) {
        this.beepAt = 0;
        void this.audio.playYard('machine.reverse_beep', { volume: 0.95, fallback: yardFallback('machine.reverse_beep') });
      }
    } else {
      this.beepAt = 0;
    }
    // Straight driving praise: forward, fast and no steering for a sustained moment.
    if (this.fork.speed > maxSpeed * 0.6 && Math.abs(this.fork.steer) < 0.12 && this.input.throttle > 0.5) {
      this.straightTime += dt;
      if (this.straightTime >= 1.3) {
        this.straightTime = 0;
        this.sayCues(['forklift.straight']);
      }
    } else {
      this.straightTime = Math.max(0, this.straightTime - dt * 0.5);
    }
    // Mast / hydraulic loop while lifting, lowering, tilting or side-shifting.
    const lifting = this.input.lift !== 0;
    const tilting = this.input.tilt !== 0 || this.input.shift !== 0;
    if (lifting || tilting) {
      if (lifting) this.hydraulicDir = this.input.lift > 0 ? 'up' : 'down';
      else if (!this.hydraulicsHeld) this.hydraulicDir = 'other';
      const rate = lifting ? (this.input.lift > 0 ? 1 : 0.8) : 0.84;
      if (!this.mastLoop) this.mastLoop = this.audio.startYardLoop('machine.mast_up', { volume: 0.75, rate, fadeIn: 0.05 });
      else this.mastLoop.setRate(rate);
      this.hydraulicsHeld = true;
    } else if (this.hydraulicsHeld) {
      this.hydraulicsHeld = false;
      this.mastLoop?.stop(0.08);
      this.mastLoop = null;
      if (this.hydraulicDir === 'down') {
        void this.audio.playYard('machine.mast_down', { volume: 0.85, fallback: yardFallback('machine.mast_down') });
        if (this.fork.lift <= 0.02) void this.audio.playYard('machine.lift_stop', { volume: 0.85, fallback: yardFallback('machine.lift_stop') });
      } else {
        void this.audio.playYard('machine.hydraulic_release', {
          volume: this.hydraulicDir === 'up' ? 0.85 : 0.65,
          fallback: yardFallback('machine.hydraulic_release'),
        });
      }
    }
    // Optional banter: not a fixed tick. Due after the real mode gap since the
    // last optional ended and never before the director's nextJokeAt; the pool
    // is context-gated and skips recently delivered optional lines.
    this.tickForkliftBanter();
  }

  private tickForkliftBanter(): void {
    const mode = this.audio.getSettings().banterFrequency;
    if (mode !== 'normal' && mode !== 'chatty') return;
    if (this.elapsed < this.nextBanterAt || this.forkliftVoiceActive()) return;
    // Respect the shared director clock (a career pause banter may still be cooling down).
    const nextJoke = this.banterDirectorNextJoke();
    if (nextJoke !== null) {
      const remaining = nextJoke - performance.now() / 1000;
      if (remaining > 0) {
        this.nextBanterAt = Math.max(this.nextBanterAt, this.elapsed + remaining + 0.06);
        return;
      }
    }
    const env = this.level.environment;
    const locationId =
      env === 'sunny_warehouse' || env === 'exhibition' ? 'warehouse' : env === 'stadium' ? 'stadium' : env === 'festival_field' ? 'festival' : 'london_street';
    const pool = banterPoolForContext({
      locationId,
      weather: 'clear',
      timeOfDay: env === 'night_floodlights' ? 'night' : 'day',
      hour: new Date().getHours(),
      manifestTypes: this.cargos.map((cargo) => cargo.typeId),
      recent: recentOptionalEvents(this.recentOptional, Date.now()),
    });
    if(this.reactionIdle>=20&&!this.cueSaid.has(JIM_IDLE_CUE))pool.unshift(JIM_IDLE_CUE);
    this.lastBanterPool = pool;
    if (pool.length === 0) {
      this.nextBanterAt = this.elapsed + 8;
      return;
    }
    const delivery = this.reactions.easterIdle({
      idleSeconds:this.reactionIdle,safe:!this.carry&&this.fork.lift<=.1&&this.damage===0&&!this.easterUnsafeContact&&this.briefing<=0,
      workAvailable:!this.isReadyToSend(),paused:this.paused||this.manualPause,
      timed:!!this.level.timeLimit,
    },this.elapsed,events=>this.sayCues([...events]))??this.sayCues(pool);
    if (delivery) {
      // Director sets nextJokeAt = start + seconds + 0.35 guard + mode gap.
      this.nextBanterAt = this.elapsed + delivery.seconds + 0.35 + banterGapMs(mode) / 1000 + 0.45;
    } else {
      this.nextBanterAt = this.elapsed + 2.5;
    }
  }

  private banterDirectorNextJoke(): number | null {
    try {
      const engine = this.audio as unknown as { getBanterSchedule?: () => { nextJokeAt: number } };
      const s = typeof engine.getBanterSchedule === 'function' ? engine.getBanterSchedule() : null;
      if (s && Number.isFinite(s.nextJokeAt)) return s.nextJokeAt;
      const voice = this.audio.getAudioDebugState().voice as unknown as { nextJokeAt?: number };
      if (typeof voice.nextJokeAt === 'number' && Number.isFinite(voice.nextJokeAt)) return voice.nextJokeAt;
    } catch {
      // optional diagnostic
    }
    return null;
  }

  private sayCues(eligible: string[], options: { force?: boolean } = {}): VoiceDelivery | null {
    const fresh = freshCues(eligible, this.cueSaid);
    if (fresh.length === 0) return null;
    try {
      const delivery = this.audio.requestVoice(fresh, options.force ? { force: true } : undefined);
      if (delivery) {
        this.cueSaid.add(delivery.event);
        this.lastCueEvent = delivery.event;
        if (delivery.optional) {
          this.recentOptional.push({ event: delivery.event, at: Date.now() });
          if (this.recentOptional.length > 24) this.recentOptional.shift();
        }
      }
      return delivery;
    } catch {
      // Voice is optional; the game must keep running.
      return null;
    }
  }

  private say(text: string, _kind?: string): void {
    this.audio.hushCrew(); // His written instruction needs the caption space.
    this.gafferText = text;
    this.gafferTimer = 4.2;
    this.updateHud();
  }

  private toast(text: string): void {
    this.toastText = text;
    this.toastTimer = 2.4;
    const el = document.getElementById('ff-toast');
    if (el) el.textContent = text;
  }

  private exitToLoadout(): void {
    this.clearInputs();
    this.stopForkliftAudio({ withStopSound: false, release: true });
    this.audio.stopVoice();
    this.onExit();
  }
}
