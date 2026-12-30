import {JimReactions,frenzyImpactKind,JIM_IDLE_CUE} from '../game/jim-reactions';
import {thumbAxes,proportionalDriveSpeed} from './drive-input';
import {leverValue,placeStick,showLever} from '../plant/drive-controls';
import {disposeSceneResources,releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import { teaShift } from '../render/jim-mug';
import { SiteJim } from '../render/site-jim';
import { JimDrive, YARD_KERB, driveShift } from './jim-truck';
import { FRENZY_TRUCK_X, drivesIntoJim, frenzyJimSpot, type Spot } from './jim-spot';
import {CONES,EDGES,touching,FORKS_DOWN,hits,loadBox,machineOf,pocket,seatAt,yardRow,wrap,type Box,type Lying,type Pose,type Seat} from './flatbed-yard';
import {FLEET_BED_TOP,lorryBoxes,type Lorry} from './flatbed-load';
import type { CrewKitDef } from '../game/progression';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {surfaceAt,surfaceGrip,SURFACE_LABEL,TERRAIN_BANDS} from './terrain';
import {markCrew} from '../venues/creative-career';
import * as THREE from 'three';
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
import './forklift.css';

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
  private finishing = false;
  private level: ForkliftLevel = FORKLIFT_LEVELS[0];
  private levelIndex = 0;
  private spec: ForkliftSpec = FORKLIFTS[0];
  private rig: ForkliftRig | null = null;
  private trucks: RuntimeTruck[] = [];
  private cargos: CargoEntity[] = [];
  private carry: CargoEntity | null = null;
  /** How the load on the forks lies on them. */
  private seat: Seat | null = null;
  private carriedTargetTruck = -1;
  private ghost: THREE.Group | null = null;
  private jim: SiteJim | null = null;
  private jimSpot: Spot = { x: 0, z: 0 };
  /** On some shifts he has a truck of his own to move. */
  private jimDrive: JimDrive | null = null;
  /** How far the follow view has turned to watch him, 0 to 1, and how long the controls have been left alone. */
  private watching = 0;
  private handsOff = 0;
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
    this.root.innerHTML = `<canvas class="ff-canvas" aria-label="Forklift Frenzy driving view"></canvas><div class="ff-ui"></div>`;
    host.appendChild(this.root);
    this.canvas = this.root.querySelector<HTMLCanvasElement>('.ff-canvas')!;
    this.ui = this.root.querySelector<HTMLDivElement>('.ff-ui')!;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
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
      this.updateCamera(step);
      this.renderer.render(this.scene, this.camera);
      if (this.dropsidesClosed()) {
        this.finishing = false;
        this.completeLevel();
      }
      return;
    }
    if (this.keys.size || this.held.size || this.joystick.pointer !== null) this.introDriving=true;
    // Briefing is free while stationary, but real driving always advances time.
    if (this.briefing <= 0 || this.introDriving) this.elapsed += step;
    this.briefing = Math.max(0, this.briefing - step);
    this.celebrationTime += step;
    this.beaconClock += step;
    this.hitCooldown = Math.max(0, this.hitCooldown - step);
    this.toastTimer = Math.max(0, this.toastTimer - step);
    this.gafferTimer = Math.max(0, this.gafferTimer - step);
    for (const item of this.envAnimated) {
      const v = Math.sin(this.beaconClock * 1.6 + item.phase) * item.amp;
      if (item.axis === 'y') item.obj.rotation.y = item.base + v;
      else item.obj.rotation.z = item.base + v;
    }
    this.readInputs();
    this.stepForklift(step);
    this.updateForkRig(step);
    this.updateCarried();
    this.updatePickupGuide();
    this.updateGhost();
    this.updateCamera(step);
    this.updateYardAudio(step);
    this.updateHud();
    this.tickConfetti(step);
    if (this.level.timeLimit && this.elapsed >= this.level.timeLimit) this.failRun();
    if (!this.level.timeLimit && this.elapsed > 8) this.chat.at('settled', () => this.mode === 'play' && !this.finishing && !this.paused && !this.manualPause && this.gafferTimer <= 0);
    this.renderer.render(this.scene, this.camera);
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
    if (this.mode !== 'play' || this.destroyed || this.finishing) return;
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
    if (event.repeat) return;
    if (key === 'v') this.cycleCamera();
    if (key === 'x') this.toggleForkView();
    if(key==='m')this.toggleFreeCamera();
    if(key==='+'||key==='=')this.zoomOrbit(.82);
    if(key==='-')this.zoomOrbit(1.22);
    if (key === 'e') this.toggleCreep();
    if (key === 'h') this.horn();
    if (key === ' ' || key === 'enter') this.primaryAction();
    if (key === 'b') this.toggleAssist();
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    const key=event.key.toLowerCase();this.keys.delete(key);const action=this.heldKeyboard.get(key);if(action){this.heldKeyboard.delete(key);if(![...this.heldKeyboard.values()].includes(action)&&![...this.heldPointers.values()].some(v=>v.action===action)){this.held.delete(action);this.ui.querySelector('[data-ff-hold="'+action+'"]')?.classList.remove('is-held');}event.preventDefault();}
  };

  private onUiClick = (event: MouseEvent): void => {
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
      this.tryFinish();
    } else if (action === 'retry') {
      this.startLevel(this.levelIndex);
    } else if (action === 'next') {
      this.startLevel(Math.min(FORKLIFT_LEVELS.length - 1, this.levelIndex + 1));
    }
  };

  private onUiPointerDown = (event: PointerEvent): void => {
    if (this.mode !== 'play'||this.manualPause||this.paused||this.finishing||(event.pointerType==='mouse'&&event.button!==0)) return;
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
    if (this.mode !== 'play' || this.finishing || this.manualPause || this.paused) return;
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
    if(this.mode!=='play'||this.finishing)return;event.preventDefault();this.zoomOrbit(Math.exp(THREE.MathUtils.clamp(event.deltaY,-180,180)*.0022));
  };
  private zoomOrbit(factor:number):void{
    if(this.mode!=='play'||this.finishing)return;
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
    if(this.mode!=='play'||this.finishing||this.destroyed)return;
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
        <section class="ff-fleet">
          <h2>THE FLEET</h2>
          <div class="ff-fleet-grid">${FORKLIFTS.map((spec) => this.fleetCard(spec)).join('')}</div>
        </section>
        <section>
          <h2>01–10 · FOUNDATION SHIFTS</h2>
          <div class="ff-level-grid">${FORKLIFT_LEVELS.slice(0,10).map((level,index)=>this.levelCard(level,index)).join('')}</div>
          <h2>11–15 · ROUGH-TERRAIN CHALLENGES</h2><p class="ff-terrain-intro">Mud, gravel, a protected crossing, a two-truck finale and cable-ramp recovery. Complete shift 10 to unlock the new challenges.</p><div class="ff-level-grid">${FORKLIFT_LEVELS.slice(10).map((level,index)=>this.levelCard(level,index+10)).join('')}</div>
        </section>
        <details class="ff-how">
          <summary>HOW TO DRIVE LIKE A PRO</summary>
          <p><b>Drive:</b> left thumb joystick: touch anywhere and drag up/down to drive, left/right to steer together. Small movement means slow travel. Alternatively tap BUTTONS for hold-to-drive arrows, or use WASD / arrows. The rear wheels steer — swing wide and take it easy.</p>
          <p><b>Forks:</b> push the LIFT lever up or down with your right thumb: a little for slow, all the way for full speed, let go to stop. Tilt the mast back or forward. Nudge the carriage SIDE ← / →. HONK is always a good idea.</p>
          <p><b>Load:</b> drive near a pallet and tap <b>PICK UP</b>. Drive to the flatbed, watch the green preview, tap <b>RELEASE</b>. Heavy low, light high. When all the kit is on, tap <b>STRAP &amp; SEND</b>.</p>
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

  private startLevel(index: number): void {
    this.clearLevel();
    this.levelIndex = Math.max(0, Math.min(FORKLIFT_LEVELS.length - 1, index));
    this.level = FORKLIFT_LEVELS[this.levelIndex];
    this.spec = forkliftSpec(this.level.forkliftId);
    this.mode = 'play';
    this.manualPause=false;this.root.dataset.paused='false';
    this.finishing = false;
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
    this.fork = { x: -8.6, z: -6.4, heading: Math.PI / 2, speed: 0, steer: 0, lift: 0, tilt: 0, shift: 0, roll: 0 };
    this.clearInputs();
    this.lastTime = performance.now();
    this.buildLevelWorld();
    for (const truck of this.trucks) truck.rig.setDropsideOpen(true);
    this.root.dataset.mode = 'play';
    this.ui.innerHTML = this.gameUiHtml();this.updateDriveUi();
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
    const startCue = this.sayCues(['forklift.start'], { force: true });
    if (!startCue && !this.forkliftVoiceActive() && this.audio.getSettings().banterFrequency !== 'off') {
      // Content fallback: deliver the opener as a static Gaffer line if the new cue
      // could not be started (invalid id / busy engine) instead of a silent start.
      this.say('Right, crew. Load it, stack it, strap it, send it.', 'welcome');
    }
    this.updateHud();
  }

  private clearLevel(): void {
    this.jim?.dispose(this.borrowed);this.jim=null;
    this.jimDrive?.dispose();this.jimDrive=null;this.watching=0;this.handsOff=0;
    this.stopForkliftAudio({ withStopSound: false });
    if (this.mastLoop) {
      this.mastLoop.stop(0.05);
      this.mastLoop = null;
    }
    this.hydraulicsHeld = false;
    for (const cargo of this.cargos){for(const r of cargo.visual.borrowed)this.borrowed.add(r);cargo.visual.disposeArt();cargo.group.removeFromParent();}
    this.cargos = [];this.carry=null;this.seat=null;this.socketMark=null;
    // Dispose the fleet GLBs (and invalidate any in-flight loads) on level
    // switch, return to the garage and overlay teardown.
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
      void rig.loadFleetModel().then(() => this.reseatTruckCargo(rig));
    });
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
    void this.rig.loadFleetModel();
    this.buildGaffer();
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
    for (const x of [-13.8, 14.1]) addBox(this.world, [0.16, 0.42, 19.8], [x, 0.21, 0.4], env.secondary);
    for (const z of [-9.3, 10.1]) addBox(this.world, [28.1, 0.42, 0.16], [0.15, 0.21, z], border);

    // Common animated bunting. Tiny planes keep the draw count modest.
    for (let i = 0; i < 18; i += 1) {
      const f = addBox(this.world, [0.23, 0.29, 0.025], [-12 + i * 1.35, 2.65 + Math.sin(i) * 0.16, 9.6], i % 2 ? env.accent : env.secondary, { shadow: false });
      this.envAnimated.push({ obj: f, axis: 'z', phase: i * 0.6, amp: 0.28, base: 0 });
    }
    for (const x of [-12.8, -3.5, 14]) for (const z of [9.3, 10.3]) {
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
      for (let i = 0; i < 4; i += 1) addBox(this.world, [0.55, 5, 0.55], [10.6, 2.5, 7 + i * 0.8], '#e95b3c', { metal: 0.1 });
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
          this.scene.add(visual.group);void visual.loadArt();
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
          <div class="ff-hold-row"><span>TILT</span><button data-ff-hold="tilt-back" aria-label="Tilt mast back">◀</button><button data-ff-hold="tilt-forward" aria-label="Tilt mast forward">▶</button></div>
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
    const balance = document.getElementById('ff-balance');
    const metrics = this.truckMetrics();
    text('ff-balance', String(metrics.minBalance));
    if (balance) balance.classList.toggle('is-warn', metrics.minBalance < this.balanceFloor());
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
    text('ff-prompt', this.promptText());
    text('ff-primary', this.carry ? (this.carriedTargetTruck >= 0 ? 'RELEASE' : 'RELEASE AT FLATBED') : 'PICK UP');
    const send = document.getElementById('ff-send') as HTMLButtonElement | null;
    if (send) {
      const ready = this.isReadyToSend();
      if (send.disabled === ready) send.disabled = !ready;
      send.classList.toggle('is-ready', ready);
    }
  }

  private promptText(): string {
    if (this.mode !== 'play') return '';
    if (this.carry) {
      if (this.carriedTargetTruck >= 0) return `Release ${this.carry.label} onto ${FLATBEDS[this.level.trucks[this.carriedTargetTruck].flatbedId].short} — heavy low, stackers high`;
        if (this.lorries().some((l) => this.forkHeight() < FLEET_BED_TOP && Math.abs(l.x - this.fork.x) < 6.5)) return 'Hold LIFT until the load is above the bed';
      return 'Drive to the flatbed and watch for the green placement preview';
    }
    if (this.cameraMode === 'forks') {
      const state = this.pickupAlignment();
      if (state === 'ready') return 'Lined up. Tap PICK UP';
      if (state === 'high') return 'Lower the forks to the pallet';
      return 'Creep up and line the guides up with the pallet';
    }
    const target = this.nearestYardCargo();
    if (target && Math.hypot(target.origin[0] - this.fork.x, target.origin[1] - this.fork.z) < 3.5) return `Line up with ${target.label} and tap PICK UP`;
    return 'Use the joystick to drive. Find a pallet on the left.';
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
    this.input.tilt = (hold('tilt-forward') || keys.has('g') ? 1 : 0) - (hold('tilt-back') || keys.has('t') ? 1 : 0);
    this.input.shift = (hold('shift-right') || keys.has('c') ? 1 : 0) - (hold('shift-left') || keys.has('z') ? 1 : 0);
  }

  /** Height of the top of the forks. */
  private forkHeight(lift = this.fork.lift): number {
    return FORKS_DOWN + lift * (this.rig?.liftTravel ?? 2.25);
  }

  private lorries(): Lorry[] {
    return this.trucks.map((truck) => ({ x: truck.x, state: truck.state, deck: (z, depth) => truck.rig.deckSurfaceY(z, depth), ...(truck.rig.getDropsideState().supported ? { board: truck.rig.getDropsideState().outerM } : {}) }));
  }

  /** Everything a machine and its load have to keep out of: the stock, the lorries and what is on them, the kerbs and the cones. */
  private solids(): Box[] {
    return [...EDGES, ...this.lorries().flatMap(lorryBoxes), ...this.cargos.filter((cargo) => cargo.state === 'yard').map((cargo) => loadBox(cargo.uid, cargo.typeId, this.lying(cargo)))];
  }

  private lying(cargo: CargoEntity): Lying {
    return { x: cargo.origin[0], z: cargo.origin[1], yaw: cargo.yaw };
  }

  private stepForklift(dt: number): void {
    const fk = this.fork;
    const creep = this.isCreeping();
    const grip=surfaceGrip(surfaceAt(this.level.terrain,fk.x,fk.z),!!this.carry);
    fk.steer += (this.input.steer * (creep ? 0.65 : 1) - fk.steer) * Math.min(1, dt * 7.5);
    const forwardLimit=(creep?Math.min(1.25,this.spec.maxSpeed):this.spec.maxSpeed)*grip.speed;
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
    const { x: nx, z: nz } = along(fk.heading);
    const blocked = !!struck, lorryContact = !!struck && ['bed', 'cab', ...this.cargos.filter((cargo) => cargo.state === 'loaded').map((cargo) => cargo.uid)].includes(struck.id);
    if (lorryContact && struck!.id === 'bed' && struck!.part !== 'body') this.toast(this.carry ? 'Raise the load above the bed first.' : 'Raise the forks above the bed first.');
    if (blocked) {
      // Stopped dead: it does not turn on the spot either.
      if (struck) fk.heading = before.heading;
      if (Math.abs(fk.speed)>.05&&Math.abs(this.input.throttle)>.05)this.easterUnsafeContact=true;
      if (Math.abs(fk.speed) > 1.6 && this.hitCooldown <= 0) {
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
    const liftInput = this.input.lift > 0 && this.dropsideLocksLift() ? 0 : this.input.lift;
    const lift = Math.max(0, Math.min(1, fk.lift + liftInput * this.spec.liftSpeed * dt)), here: Pose = { x: fk.x, z: fk.z, heading: fk.heading, shift: fk.shift };
    if (!hits(machine, { pose: here, forks: this.forkHeight() }, { pose: here, forks: this.forkHeight(lift) }, this.seat, this.solids())) fk.lift = lift;
    fk.tilt = Math.max(-1, Math.min(1, fk.tilt + this.input.tilt * dt * 0.95));
    const shift = Math.max(-1, Math.min(1, fk.shift + this.input.shift * dt * 1.2)), up = this.forkHeight();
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
      wheel.pivot.rotation.y = wheel.rear ? fk.steer * 0.52 : 0;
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
    rig.syncFleet({ steer: fk.steer, roll: fk.roll, lift: fk.lift, tilt: fk.tilt, shift: fk.shift });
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
      cargo.group.position.set(this.seat!.across, (cargo.visual.dims[1] * CELL) / 2, this.seat!.ahead - this.socketAhead(socket));
      cargo.group.rotation.set(0, this.seat!.yaw, 0);
      return;
    }
    // Until the drawn machine is in, a child of the root follows the steer and tilt just as well.
    const fk = this.fork, seat = this.seat!;
    cargo.group.position.set(seat.across + fk.shift * 0.3, this.forkHeight() + (cargo.visual.dims[1] * CELL) / 2, seat.ahead);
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

  private nearestYardCargo(): CargoEntity | null {
    let best: CargoEntity | null = null;
    let bestDistance = Infinity;
    for (const cargo of this.cargos) {
      if (cargo.state !== 'yard') continue;
      const distance = Math.hypot(cargo.origin[0] - this.fork.x, cargo.origin[1] - this.fork.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = cargo;
      }
    }
    return bestDistance < 4 ? best : null;
  }

  private nearestTruck(): { index: number; distance: number } | null {
    let best: { index: number; distance: number } | null = null;
    for (const [index, truck] of this.trucks.entries()) {
      const halfW = (truck.spec.grid[0] * CELL) / 2;
      const halfD = (truck.spec.grid[2] * CELL) / 2;
      const dx = Math.max(0, Math.abs(this.fork.x - truck.x) - halfW);
      const dz = Math.max(0, Math.abs(this.fork.z - truck.z) - halfD);
      const distance = Math.hypot(dx, dz);
      if (!best || distance < best.distance) best = { index, distance };
    }
    return best;
  }

  private pickupAlignment(cargo = this.nearestYardCargo()): 'ready' | 'high' | 'off' {
    if (!cargo || this.carry) return 'off';
    const fk = this.fork, machine = machineOf(this.spec.id), box = loadBox(cargo.uid, cargo.typeId, this.lying(cargo)), way = pocket(this.pose(), this.forkHeight(), box);
    // Far enough in that the middle of the load is over the forks.
    if (!way || Math.abs(wrap(fk.heading - way.heading)) > 0.2 || Math.abs(way.across) > 0.24 || Math.abs(fk.tilt) > 0.35 || way.near + way.half > machine.tip - 0.05) return 'off';
    return fk.lift <= 0.13 ? 'ready' : 'high';
  }

  private updatePickupGuide(): void {
    if (!this.guide || !this.rig) return;
    this.guide.visible = this.cameraMode === 'forks' && !this.carry;
    if (!this.guide.visible) return;
    const fk = this.fork;
    this.guide.position.set(fk.shift * 0.3, 0.10, this.rig.mastPivot.position.z + 0.2 + this.spec.forkLength);
    this.guideMaterial.color.set(this.pickupAlignment() === 'ready' ? '#54f5a2' : '#ffd84e');
  }

  private pose(): Pose {
    return { x: this.fork.x, z: this.fork.z, heading: this.fork.heading, shift: this.fork.shift };
  }

  private pickupCargo(): void {
    if (this.carry) return;
    const cargo = this.nearestYardCargo();
    if (!cargo) {
      this.toast('No pallet close by. Drive nearer.');
      this.sayCues(['forklift.miss']);
      return;
    }
    const dist = Math.hypot(cargo.origin[0] - this.fork.x, cargo.origin[1] - this.fork.z);
    if (this.fork.lift > 0.42) {
      this.toast('Lower the forks before picking up.');
      return;
    }
    const helped = this.autoAssist && this.cameraMode !== 'forks';
    if (helped && dist > 3.4) {
      this.toast('Too far away. Line up with the pallet.');
      this.sayCues(['forklift.align']);
      return;
    }
    if (!helped && this.pickupAlignment(cargo) !== 'ready') {
      this.toast(this.pickupAlignment(cargo) === 'high' ? 'Lower the forks before picking up.' : this.cameraMode === 'forks' ? 'Line up until the guides turn green.' : 'Line up and drive the forks right in.');
      return;
    }
    const machine = machineOf(this.spec.id), box = loadBox(cargo.uid, cargo.typeId, this.lying(cargo)), others = this.solids().filter((solid) => solid.id !== cargo.uid);
    let way = pocket(this.pose(), this.forkHeight(), box);
    if (helped) {
      // The nearest side of the load a machine can stand at.
      const sides = [0, 1, 2, 3].map((k) => {
        const heading = box.yaw + (k * Math.PI) / 2, half = k % 2 ? box.hw : box.hd, back = machine.face + half + 0.01;
        const pose: Pose = { x: box.x - Math.sin(heading) * back, z: box.z - Math.cos(heading) * back, heading: wrap(heading), shift: 0 };
        return { pose, way: pocket(pose, this.forkHeight(), box), far: Math.hypot(pose.x - this.fork.x, pose.z - this.fork.z) };
      }).filter((side) => side.way && !touching(machine, side.pose, this.forkHeight(), null, others)).sort((a, b) => a.far - b.far)[0];
      if (!sides) {
        this.toast('No room to get the forks in there. Try another one.');
        return;
      }
      Object.assign(this.fork, sides.pose, { steer: 0, speed: 0 });
      way = sides.way;
    }
    if (!way) {
      this.toast('Line up with the long side of the load.');
      return;
    }
    this.seat = { ahead: Math.max(way.near, machine.face) + way.half, across: way.across, yaw: wrap(box.yaw - this.fork.heading), hw: box.hw, hd: box.hd, height: box.y1 - box.y0 };
    cargo.state = 'carried';
    cargo.group.removeFromParent();
    this.rig!.root.add(cargo.group);
    cargo.group.rotation.set(0, this.seat.yaw, 0);
    this.carry = cargo;
    this.carriedTargetTruck = -1;
    void this.audio.playYard('machine.forks_in', { volume: 0.95, fallback: 'pickup' });
    this.haptic(12);
    this.toast(`Forked ${cargo.label}.`);
    this.sayCues(['forklift.pickup']);
    this.updateHud();
  }

  private tryRelease(): void {
    const cargo = this.carry;
    if (!cargo) return;
    const nearest = this.nearestTruck();
    if (!nearest || nearest.distance > 2.1) {
      this.toast('Drive closer to the flatbed to release.');
      this.sayCues(['forklift.flatbed']);
      return;
    }
    if (this.fork.lift > 0.9) {
      this.toast('A bit high — lower the forks before releasing.');
      return;
    }
    const truck = this.trucks[nearest.index]!;
    const suggestion = truck.state.findBestPlacement(cargo.typeId);
    if (!suggestion) {
      this.toast('No room on that flatbed. Try the other lorry or rearrange.');
      this.sayCues(['forklift.gap']);
      return;
    }
    const result = truck.state.place({ uid: cargo.uid, typeId: cargo.typeId, pos: suggestion.pos, up: suggestion.up, yaw: suggestion.yaw });
    if (!result.ok) {
      this.toast(result.reason);
      return;
    }
    const dims = truck.state.dimsOf(cargo.typeId, suggestion.up, suggestion.yaw);
    const wx = truck.x + (suggestion.pos[0] + dims[0] / 2 - truck.state.W / 2) * CELL;
    const wz = truck.z + (suggestion.pos[2] + dims[2] / 2 - truck.state.D / 2) * CELL;
    const wy = truck.rig.deckSurfaceY(wz - truck.z, dims[2] * CELL) + (suggestion.pos[1] + dims[1] / 2) * CELL;
    cargo.group.removeFromParent();
    cargo.group.position.set(wx, wy, wz);
    const q = orientationQuaternion(suggestion.up, suggestion.yaw);
    cargo.group.quaternion.set(q[0], q[1], q[2], q[3]);
    this.scene.add(cargo.group);
    cargo.state = 'loaded';
    this.carry = null;
    this.seat = null;
    this.carriedTargetTruck = -1;
    void this.audio.playYard('machine.forks_out', { volume: 0.9, fallback: 'place' });
    this.playCargoImpact(cargo.typeId, 0.55);
    this.haptic(18);
    this.toast(`${cargo.label} loaded.`);
    const m = truck.state.metrics();
    const remaining = this.requiredCount() - this.loadedCount();
    const readyNow = this.isReadyToSend();
    const cueEligible: string[] = [];
    if (m.balance < this.balanceFloor()) cueEligible.push('forklift.centre');
    else cueEligible.push('forklift.delivery');
    if (remaining === 1) cueEligible.push('shift.lastCase');
    if (readyNow) cueEligible.push('shift.straps');
    if (readyNow || remaining===1 || m.balance < this.balanceFloor() || !this.reactions.recovered(this.elapsed,events=>this.sayCues([...events]))) this.sayCues(cueEligible);
    this.updateHud();
    if (readyNow) {
      this.toast('All loaded! Tap STRAP & SEND.');
    }
  }

  private primaryAction(): void {
    if (this.mode !== 'play' || this.finishing) return;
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

  private balanceFloor(): number {
    return this.level.balanceMin ?? 20;
  }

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
    const loaded = this.trucks.filter((truck) => truck.state.pieces.length > 0);
    return { minBalance: loaded.length ? Math.min(...loaded.map((truck) => truck.state.metrics().balance)) : 100 };
  }

  private isReadyToSend(): boolean {
    if (this.loadedCount() < this.requiredCount()) return false;
    if (this.trucks.some((truck) => !truck.state.metrics().valid)) return false;
    return this.truckMetrics().minBalance >= this.balanceFloor();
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
      this.toast('Check the load — it isn’t safe or balanced yet.');
      return;
    }
    this.beginFinishClosing();
  }

  /** Strap & Send is accepted: hinge the loading board up before the result sheet. */
  private beginFinishClosing(): void {
    this.finishing = true;
    this.clearInputs();
    this.fork.speed = 0;
    this.fork.steer = 0;
    for (const truck of this.trucks) truck.rig.setDropsideOpen(false);
  }

  private failRun(): void {
    if (this.mode !== 'play') return;
    this.mode = 'result';
    this.clearInputs();
    this.stopForkliftAudio({ withStopSound: true });
    this.sayCues(['mistake.timeout'], { force: true });
    this.ui.insertAdjacentHTML('beforeend', `<div class="ff-modal-backdrop"><section class="ff-modal" role="dialog" aria-modal="true"><p class="ff-kicker">TIME’S UP</p><h2>The clock got you.</h2><p>The truck’s still waiting. Have another crack.</p><div class="ff-modal-actions"><button class="ff-modal-secondary" data-ff="hub">Back to garage</button><button class="ff-primary" data-ff="retry">Try again</button></div></section></div>`);
  }

  private completeLevel(): void {
    markCrew('Forklift');
    this.mode = 'result';
    this.clearInputs();
    this.stopForkliftAudio({ withStopSound: true });
    const prev = this.progress.stars[this.level.id] ?? 0;
    const previousBest = this.progress.bestScore[this.level.id] ?? 0;
    const previousPlays = Object.values(this.progress.plays).reduce((sum, count) => sum + count, 0);
    const stars = this.damage === 0 && this.elapsed <= this.level.parTime ? 3 : this.damage <= 12 ? 2 : 1;
    const score = Math.max(100, Math.round(1200 + this.loadedCount() * 90 - this.elapsed * 1.6 - this.damage * 25 + stars * 180));
    this.progress.stars[this.level.id] = Math.max(prev, stars);
    this.progress.bestScore[this.level.id] = Math.max(this.progress.bestScore[this.level.id] ?? 0, score);
    this.progress.plays[this.level.id] = (this.progress.plays[this.level.id] ?? 0) + 1;
    writeForkliftProgress(this.progress);
    this.audio.play('complete');
    this.audio.play('star');
    this.launchConfetti();
    if(!this.reactions.plantPraise(this.damage===0&&!this.easterUnsafeContact,this.elapsed,events=>this.sayCues([...events]))&&!this.reactions.completed(this.damage===0,this.elapsed,events=>this.sayCues([...events]))) this.sayCues(forkliftCompletionCues({
      clean: this.damage === 0,
      stars,
      first: previousPlays === 0,
      newBest: previousBest > 0 && score > previousBest,
      fast: this.elapsed <= this.level.parTime * 0.6,
    }), { force: true });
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
      const mesh = addBox(this.scene, [0.13, 0.2, 0.025], [this.fork.x + (Math.random() - 0.5) * 4, 2.5 + Math.random() * 3, this.fork.z + (Math.random() - 0.5) * 4], ['#ffd83d', '#ff5e9f', '#3bdcff', '#58e07f', '#ff9142'][i % 5], { shadow: false });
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
    const truckNow = this.carry ? this.nearestTruck() : null;
    const cargo = this.carry;
    const canPlace = cargo && truckNow && truckNow.distance <= 2.1 && this.fork.lift <= 0.9
      ? this.trucks[truckNow.index]!.state.findBestPlacement(cargo.typeId)
      : null;
    this.carriedTargetTruck = canPlace ? truckNow!.index : -1;
    if (canPlace && cargo && truckNow) {
      const truck = this.trucks[truckNow.index]!;
      const dims = truck.state.dimsOf(cargo.typeId, canPlace.up, canPlace.yaw);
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
      const x = truck.x + (canPlace.pos[0] + dims[0] / 2 - truck.state.W / 2) * CELL;
      const z = truck.z + (canPlace.pos[2] + dims[2] / 2 - truck.state.D / 2) * CELL;
      const deckY = truck.rig.deckSurfaceY(z - truck.z, dims[2] * CELL);
      this.ghost.position.set(x, deckY + (canPlace.pos[1] + dims[1] / 2) * CELL, z);
      this.ghost.scale.set(dims[0] * CELL, dims[1] * CELL, dims[2] * CELL);
      this.ghost.rotation.y = (canPlace.yaw * Math.PI) / 2;
    } else if (this.ghost) {
      this.ghost.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    // While his hands are off the controls the player watches Jim take his truck round; touching anything ends it.
    const { throttle, steer, lift, tilt, shift } = this.input;
    this.handsOff = throttle || steer || lift || tilt || shift || this.joystick.pointer !== null ? 0 : this.handsOff + dt;
    const watch = this.jimDrive?.away && this.handsOff > 1.2 && this.mode === 'play' && !this.finishing;
    this.watching = THREE.MathUtils.clamp(this.watching + (watch ? dt / 1.8 : -dt / 0.4), 0, 1);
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
      if (this.watching > 0 && this.jim) {
        const { x, z } = this.jim.at, w = THREE.MathUtils.smootherstep(this.watching, 0, 1);
        goalLook.lerp(new THREE.Vector3(x, 0.5, z), w);
        const near = THREE.MathUtils.radToDeg(2 * Math.atan(4.4 / Math.hypot(x - goalPos.x, z - goalPos.z)));
        goalFov += (THREE.MathUtils.clamp(near, 16, goalFov) - goalFov) * w;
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
      goalPos = pos.clone().addScaledVector(forward, 0.14).setY(1.72);
      goalLook = pos.clone().addScaledVector(forward, 8).setY(0.85);
      goalFov = 55;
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
    const easing = 1 - Math.exp(-Math.min(1, Math.max(0.001, dt)) * 6.5);
    this.camPos.lerp(goalPos, easing);
    this.camLook.lerp(goalLook, easing);
    // Follow cameras must stay on the yard side of the scenery even while
    // damping a turn. Obey the same perimeter used by the driving collision.
    if (this.cameraMode === 'follow' || this.cameraMode === 'forks' || this.cameraMode === 'cab' || this.cameraMode === 'orbit') {
      this.camPos.x = THREE.MathUtils.clamp(this.camPos.x, BAY.minX + 0.23, BAY.maxX - 0.23);
      this.camPos.z = THREE.MathUtils.clamp(this.camPos.z, BAY.minZ + 0.23, BAY.maxZ - 0.23);
      if(this.cameraMode==='follow'||this.cameraMode==='orbit'){const horizontal=Math.hypot(this.camPos.x-pos.x,this.camPos.z-pos.z);if(horizontal<2.65)this.camPos.y=Math.max(this.camPos.y,1.2+Math.sqrt(Math.max(0,3.5*3.5-horizontal*horizontal)));}
    }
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
      workAvailable:!!this.nearestYardCargo()&&!this.isReadyToSend(),paused:this.paused||this.manualPause,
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
