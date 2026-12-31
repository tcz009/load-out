import { KIT_CARGO_MODEL_IDS } from '../truss/kit-bench';
import * as THREE from 'three';
import {disposeSceneResources} from './dispose-scene';
import type { CrewKitDef, LiveryDef } from '../game/progression';
import type { LevelDef, PlacedPiece, UpAxis, Vec3, Yaw } from '../game/types';
import { equipmentDef } from '../game/equipment';
import { orientationQuaternion, pieceDims } from '../game/orientation';
import { locationDef } from '../game/locations';
import {
  GafferRig,
  type GafferDebugState,
  type GafferReaction,
  type GafferSpeechClock,
  type GafferSpeechStopReason,
} from './gaffer-model';
import { walkPath } from './jim-walk';
import {teaShift} from './jim-mug';
import {planWarehouseEntrance,planWarehouseVisit} from './jim-entry';
import { buildEquipmentModel, instantiateEquipment, previewDeckHeight } from './equipment-models';
import { EnvironmentRig } from './environment-models';
import { GHOST_BAD_MATERIAL, GHOST_BAD_OUTLINE, GHOST_OK_MATERIAL, GHOST_OK_OUTLINE } from './materials';
import { CargoStraps } from './cargo-straps';
import { VehicleRig, GROUND_Y } from './vehicle-model';
import { VEHICLE_BY_ID } from '../game/vehicles';

interface VisualLoadBox {
  uid: string;
  pos: Vec3;
  dims: Vec3;
  surfaceY: number;
}

function visualStackBase(pos: Vec3, dims: Vec3, boxes: readonly VisualLoadBox[]): number {
  if (pos[1] === 0) return 0;
  let base: number | undefined;
  for (const box of boxes) {
    if (box.pos[1] + box.dims[1] !== pos[1]) continue;
    if (box.pos[0] < pos[0] + dims[0] && pos[0] < box.pos[0] + box.dims[0] &&
        box.pos[2] < pos[2] + dims[2] && pos[2] < box.pos[2] + box.dims[2]) {
      base = Math.max(base ?? -Infinity, box.surfaceY);
    }
  }
  return base ?? pos[1];
}

const compactCaseBounds = new Map<string, THREE.Box3>();

function compactCaseLayout(typeId: string, up: UpAxis, yaw: Yaw): { offset: Vec3; height: number } | null {
  if (typeId !== 'cdj_case' && typeId !== 'laptop_case' && !(KIT_CARGO_MODEL_IDS as readonly string[]).includes(typeId)) return null;
  const key = `${typeId}:${up}:${yaw}`;
  let bounds = compactCaseBounds.get(key);
  if (!bounds) {
    // The model is shallower than its nominal cell. When tipped, keep its actual
    // silhouette centred and resting on the deck, not on its invisible cell bounds.
    const q = new THREE.Quaternion(...orientationQuaternion(up, yaw));
    bounds = new THREE.Box3().setFromObject(buildEquipmentModel(typeId, true))
      .applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
    compactCaseBounds.set(key, bounds);
  }
  return {
    offset: [-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2],
    height: bounds.max.y - bounds.min.y,
  };
}

export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualityProfile {
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  antialias: boolean;
}

export const QUALITY_PROFILES: Record<QualityLevel, QualityProfile> = {
  high: { pixelRatioCap: 2, shadows: true, shadowMapSize: 2048, antialias: true },
  medium: { pixelRatioCap: 1.5, shadows: true, shadowMapSize: 1024, antialias: true },
  low: { pixelRatioCap: 1, shadows: false, shadowMapSize: 512, antialias: true },
};

export interface SceneHit {
  point: Vec3;
  uid: string | null;
}

export interface GhostSpec {
  typeId: string;
  pos: Vec3;
  up: UpAxis;
  yaw: Yaw;
  ok: boolean;
}

interface ConfettiParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  axis: THREE.Vector3;
  angle: number;
  spin: number;
  scale: number;
}

function gradientTexture(top: string, bottom: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, top);
    gradient.addColorStop(0.58, bottom);
    gradient.addColorStop(1, top);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 16, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function makeGrid(vehicle: { grid: [number, number, number] }): THREE.Group {
  const [w, h, d] = vehicle.grid;
  const vertices: number[] = [];
  for (let x = 0; x <= w; x += 1) vertices.push(x, 0.022, 0, x, 0.022, d);
  for (let z = 0; z <= d; z += 1) vertices.push(0, 0.022, z, w, 0.022, z);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.LineBasicMaterial({ color: 0x4f6d97, transparent: true, opacity: 0.42, depthWrite: false });
  const floor = new THREE.LineSegments(geometry, material);

  // Light vertical guides on the rear and the far wall make the 3D grid readable.
  const vertical: number[] = [];
  for (let x = 0; x <= w; x += 1) vertical.push(x, 0, d + 0.025, x, h, d + 0.025);
  for (let y = 0; y <= h; y += 1) vertical.push(0, y, d + 0.025, w, y, d + 0.025);
  const vgeo = new THREE.BufferGeometry();
  vgeo.setAttribute('position', new THREE.Float32BufferAttribute(vertical, 3));
  const rear = new THREE.LineSegments(vgeo, material);
  const group = new THREE.Group();
  group.add(floor, rear);
  return group;
}

function disposeOwnGeometry(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) object.geometry?.dispose();
  });
}

const DEPARTURE = 1.4;
const DEPARTURE_END = 2.4;
type SendOff = 'idle' | 'pending' | 'walking' | 'arrived' | 'cancelled' | 'reduced';

/** World-space outside of the visible vehicle, including wheels, doors and lift.
 * Invisible procedural fallback parts must not enlarge the loaded model. */
function vehicleEnvelope(root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  const hull = new THREE.Box3(), box = new THREE.Box3();
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const g = node.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (g.boundingBox) hull.union(box.copy(g.boundingBox).applyMatrix4(node.matrixWorld));
  });
  return hull;
}

export class SceneController {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(33, 1, 0.1, 160);
  readonly canvas: HTMLCanvasElement;

  private readonly environmentsRoot = new THREE.Group();
  private readonly environments = new Map<string, EnvironmentRig>();
  private activeEnvironment: EnvironmentRig | null = null;
  private backgroundTexture: THREE.CanvasTexture | null = null;

  private readonly piecesRoot = new THREE.Group();
  private readonly pieceGroups = new Map<string, THREE.Group>();
  private readonly vehicleRoot = new THREE.Group();
  private readonly gafferRoot = new THREE.Group();
  // A short-range bounce below the brim. The falloff ends at the edge
  // of Jim's mark, without changing the truck, sky or camera exposure.
  private readonly faceFill = new THREE.PointLight(0xfff5ea, 3.4, 3.2, 2);
  private readonly ghostRoot = new THREE.Group();
  private readonly fxRoot = new THREE.Group();
  private readonly gridRoot = new THREE.Group();
  private gridMaterial: THREE.LineBasicMaterial | null = null;

  private vehicleRig: VehicleRig | null = null;
  private vehicleKey = '';
  private gaffer: GafferRig | null = null;
  private crewKitId = '';
  private livery: LiveryDef | null = null;
  private crewKit: CrewKitDef | null = null;

  private ghostGroup: THREE.Group | null = null;
  private ghostTypeId = '';
  private ghostVisible = false;
  private crewDetail = false;
  private readonly visualBoxes: VisualLoadBox[] = [];
  private straps: CargoStraps | null = null;
  private snapAnimations = new Map<string, number>();

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly floorPick = new THREE.Mesh();

  private width = 1;
  private height = 1;
  private dpr = 1;
  private quality: QualityLevel = 'high';

  private target = new THREE.Vector3();
  private baseDistance = 20;
  private distanceScale = 1;
  private azimuth = 0.58;
  private elevation = 0.52;
  private readonly defaultAzimuth = 0.58;
  private readonly defaultElevation = 0.52;
  private baseAzimuth = 0.58;
  private baseElevation = 0.52;
  private fitLimit = 0.9;
  private focusMode: 'full' | 'hero' = 'full';
  private autoOrbit = false;
  private reducedMotion = false;
  private draggingCamera = false;

  private levelActive = false;
  private homeFraming = false;
  private activeVehicleDims: Vec3 = [4, 4, 5];

  private celebrationElapsed = 0;
  private celebrating = false;
  private confettiSpawned = false;
  private sendOff: SendOff = 'idle';
  get jimDispatch(): SendOff { return this.sendOff; }
  private entryPhase:'off'|'pending'|'entering'|'ready'|'fallback'|'approach'|'conversation'|'returning'='off';
  private entryAge=0;
  private entryPathLength=0;
  get jimEntry(){return this.entryPhase;}
  get jimEntryDebug(){return {phase:this.entryPhase,age:this.entryAge,pathLength:this.entryPathLength,visible:this.gafferRoot.visible,position:this.gaffer?.root.position.toArray()??null};}
  private jimWalk: { from: number; to: number } | null = null;
  private confetti: THREE.InstancedMesh | null = null;
  private confettiParticles: ConfettiParticle[] = [];
  private worldTime = 0;
  private drawn = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.enabled = true;

    this.scene.add(this.environmentsRoot, this.vehicleRoot, this.piecesRoot, this.gridRoot, this.gafferRoot, this.ghostRoot, this.fxRoot);
    this.ghostRoot.visible = false;
    this.gafferRoot.add(this.faceFill);
    this.gafferRoot.visible = false;

    this.sunLight = new THREE.DirectionalLight(0xfff5dd, 2.4);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.intensity = 0.56;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x8ebcff, 0.65);
    this.scene.add(this.rimLight);
    this.hemiLight = new THREE.HemisphereLight(0xbfd9ff, 0xffd98a, 1.35);
    this.scene.add(this.hemiLight);

    this.floorPick.rotation.x = -Math.PI / 2;
    const pickMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.floorPick.material = pickMaterial;
    this.floorPick.visible = false;
    this.scene.add(this.floorPick);

    this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, window.devicePixelRatio || 1);
    this.applyQuality('high');
  }

  get currentQuality(): QualityLevel {
    return this.quality;
  }

  setQuality(level: QualityLevel, dpr = window.devicePixelRatio || 1): void {
    this.quality = level;
    this.applyQuality(level, dpr);
  }

  private applyQuality(level: QualityLevel, dpr = window.devicePixelRatio || 1): void {
    this.quality = level;
    const profile = QUALITY_PROFILES[level];
    this.dpr = dpr;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.sunLight.castShadow = profile.shadows;
    if (this.sunLight.shadow.mapSize.x !== profile.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.sunLight.shadow.needsUpdate = true;
    }
    if (this.fitCanvas()) this.redraw();
  }

  /** Give the canvas its size, only if that changed: setting it wipes the picture, even to the same size. True if it was wiped. */
  private fitCanvas(): boolean {
    const ratio = Math.min(this.dpr, QUALITY_PROFILES[this.quality].pixelRatioCap);
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x === this.width && size.y === this.height && this.renderer.getPixelRatio() === ratio) return false;
    this.renderer.setDrawingBufferSize(this.width, this.height, ratio);
    return true;
  }

  /** Layout and Auto quality change the size after the frame is drawn. Draw again at once, or the player sees a frame of empty sky. */
  private redraw(): void {
    if (this.drawn) this.render();
  }

  resize(width: number, height: number, dpr = window.devicePixelRatio || 1): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.dpr = dpr;
    this.camera.aspect = this.width / this.height;
    this.applyViewFraming();
    const wiped = this.fitCanvas();
    this.recomputeFitDistance();
    this.updateCamera();
    if (wiped) this.redraw();
  }

  private configureForLevel(level: LevelDef, livery: LiveryDef, kit: CrewKitDef): void {
    const loc = locationDef(level.location);
    let env = this.environments.get(loc.id);
    if (!env) {
      env = new EnvironmentRig(loc);
      this.environments.set(loc.id, env);
      this.environmentsRoot.add(env.root);
    }
    for (const [id, rig] of this.environments) rig.root.visible = id === loc.id;
    this.activeEnvironment = env;

    if (!this.backgroundTexture) {
      this.backgroundTexture = gradientTexture(loc.skyTop, loc.skyBottom);
      this.scene.background = this.backgroundTexture;
    } else {
      this.backgroundTexture.dispose();
      this.backgroundTexture = gradientTexture(loc.skyTop, loc.skyBottom);
      this.scene.background = this.backgroundTexture;
    }
    this.scene.fog = new THREE.Fog(new THREE.Color(loc.skyBottom), 42, 125);
    this.hemiLight.color.set(loc.skyTop);
    this.hemiLight.groundColor.set(loc.ground);
    this.hemiLight.intensity = loc.timeOfDay === 'night' ? 1.7 : 1.35;
    this.rimLight.color.set(loc.accentAlt);
    this.rimLight.intensity = loc.timeOfDay === 'night' ? 0.8 : 0.48;

    this.livery = livery;
    this.crewKit = kit;
  }

  private ensureVehicle(vehicleId: string, livery: LiveryDef): void {
    if (this.vehicleRig && this.vehicleKey === `${vehicleId}:${livery.id}`) return;
    if (this.vehicleRig) {
      this.vehicleRig.dispose();
      this.vehicleRoot.remove(this.vehicleRig.root);
      disposeOwnGeometry(this.vehicleRig.root);
    }
    const vehicle = VEHICLE_BY_ID[vehicleId];
    this.vehicleRig = new VehicleRig(vehicle, { primary: livery.primary, stripe: livery.stripe }, true);
    this.vehicleKey = `${vehicleId}:${livery.id}`;
    this.vehicleRoot.add(this.vehicleRig.root);
    this.activeVehicleDims = [this.vehicleRig.W, this.vehicleRig.H, this.vehicleRig.D];
    this.rebuildGrid();
    // Lazy fleet GLB: procedural rig is already on screen and stays until the
    // supplied model has loaded and been fitted to the bay.
    void this.vehicleRig.loadFleetModel();
  }

  private rebuildGrid(): void {
    for (const child of [...this.gridRoot.children]) {
      this.gridRoot.remove(child);
      disposeSceneResources(child);
    }
    if (!this.vehicleRig) return;
    const grid = makeGrid({ grid: [this.vehicleRig.W, this.vehicleRig.H, this.vehicleRig.D] });
    this.gridRoot.add(grid);
    this.gridRoot.traverse((child) => {
      if (child instanceof THREE.LineSegments && child.material instanceof THREE.LineBasicMaterial) this.gridMaterial = child.material;
    });
    if (this.gridMaterial) this.gridMaterial.opacity = 0.5;
    this.gridRoot.visible = this.levelActive;
    (this.floorPick.geometry as THREE.BufferGeometry | undefined)?.dispose();
    const geometry = new THREE.PlaneGeometry(this.vehicleRig.W, this.vehicleRig.D);
    this.floorPick.geometry = geometry;
    this.floorPick.position.set(this.vehicleRig.W / 2, 0.005, this.vehicleRig.D / 2);
    this.floorPick.visible = this.levelActive;
  }

  private ensureGaffer(kit: CrewKitDef, detailed = true): void {
    if (this.gaffer && this.crewKitId === kit.id) {
      if (detailed) this.gaffer.requestDetailedTemplate(kit);
      return;
    }
    if (this.gaffer) {
      this.gafferRoot.remove(this.gaffer.root);
      this.gaffer.dispose();
      disposeOwnGeometry(this.gaffer.root);
    }
    this.gaffer = new GafferRig(kit, { deferDetailedTemplate: !detailed });
    this.crewKitId = kit.id;
    this.gafferRoot.add(this.gaffer.root);
  }

  private setCameraTargetFromDims(dims: Vec3): void {
    const [w, h, d] = dims;
    const vehicle = this.vehicleRig?.vehicle;
    const front = vehicle?.cabStyle === 'artic' ? -4.0 : vehicle?.cabStyle === 'van' ? -2.5 : -2.85;
    this.fitPoints = [];

    if (this.focusMode === 'hero') {
      // Keep every drop cell visible while making room for the Gaffer's stance.
      this.target.set(w / 2 + 0.40, h * 0.47, d * 0.52);
      for (const x of [-0.26, w + 0.26]) for (const y of [-0.3, h + 0.28]) for (const z of [-0.36, d + 0.36]) {
        this.fitPoints.push(new THREE.Vector3(x, y, z));
      }
    } else if (this.homeFraming) {
      // The Home hero is the loaded vehicle, not the character beside it.
      this.target.set(w / 2, h * 0.44, (front + d) / 2);
      for (const x of [-0.85, w + 0.85]) for (const y of [-0.75, h + 0.65]) for (const z of [front, d + 0.8]) {
        this.fitPoints.push(new THREE.Vector3(x, y, z));
      }
    } else {
      this.target.set(w / 2 + 0.8, h * 0.44, d * 0.44);
      for (const x of [-0.85, w + 3.35]) for (const y of [-0.75, h + 0.65]) for (const z of [front, d + 0.8]) {
        this.fitPoints.push(new THREE.Vector3(x, y, z));
      }
    }
    if (!this.homeFraming) {
      const mark = this.gafferMark(w, d);
      for (const x of [mark.x - .55, mark.x + .55]) {
        for (const y of [GROUND_Y, GROUND_Y + 4.0 * mark.scale]) this.fitPoints.push(new THREE.Vector3(x, y, mark.z));
      }
    }
    this.fitSunLight(dims);
    this.recomputeFitDistance();
  }

  /** Centre a gentle directional shadow rig on the vehicle so kit casts soft contact shadows. */
  private fitSunLight(dims: Vec3): void {
    const [w, h, d] = dims;
    const cx = w / 2;
    const cz = d / 2;
    this.sunLight.position.set(cx + 4.2, h + 12, cz + 6.2);
    this.sunLight.target.position.set(cx, 0, cz);
    this.sunLight.target.updateMatrixWorld();
    const shadowCamera = this.sunLight.shadow.camera as THREE.OrthographicCamera;
    const spanX = Math.max(6, w * 0.95 + 1.8);
    const spanZ = Math.max(7, d * 0.8 + 1.8);
    shadowCamera.left = -spanX;
    shadowCamera.right = spanX;
    shadowCamera.top = spanZ;
    shadowCamera.bottom = -spanZ;
    shadowCamera.near = 1;
    shadowCamera.far = 64;
    shadowCamera.updateProjectionMatrix();
    this.sunLight.shadow.needsUpdate = true;
  }

  private fitPoints: THREE.Vector3[] = [];

  private applyViewFraming(): void {
    if (this.homeFraming) {
      this.camera.clearViewOffset();
    } else if (this.focusMode === 'hero' && this.height < 380) {
      // Short phone stages (notably 320x568 after the new Gaffer strip) need a
      // few pixels of downward guard so the top-left cargo corner clears the
      // layer buttons. This moves the whole fitted load, it does not crop it.
      // At 320x568 this leaves about 8 px above the corner and 9 px below the bed.
      const guard = Math.min(26, (380 - this.height) * 0.25);
      this.camera.setViewOffset(this.width, this.height, 0, -guard, this.width, this.height);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  private recomputeFitDistance(): void {
    if (this.fitPoints.length === 0) {
      this.baseDistance = 16;
      return;
    }
    const search = this.fitCamera ?? (this.fitCamera = new THREE.PerspectiveCamera(33, this.camera.aspect, 0.1, 200));
    search.fov = this.camera.fov;
    search.aspect = this.camera.aspect;
    search.updateProjectionMatrix();
    const azimuths = this.homeFraming ? [-0.27, -0.135, 0, 0.135, 0.27].map(offset => this.baseAzimuth + offset) : [this.baseAzimuth];
    const dirs = azimuths.map(azimuth => new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(this.baseElevation),
      Math.sin(this.baseElevation),
      Math.cos(azimuth) * Math.cos(this.baseElevation),
    ));
    let lo = 2;
    let hi = 140;
    const projected = new THREE.Vector3();
    for (let i = 0; i < 22; i += 1) {
      const mid = (lo + hi) / 2;
      let fits = true;
      for (const dir of dirs) {
        search.position.copy(this.target).addScaledVector(dir, mid);
        search.lookAt(this.target);
        search.updateMatrixWorld();
        for (const point of this.fitPoints) {
          projected.copy(point).project(search);
          if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > this.fitLimit || Math.abs(projected.y) > this.fitLimit) {
            fits = false;
            break;
          }
        }
        if (!fits) break;
      }
      if (fits) hi = mid;
      else lo = mid;
    }
    this.baseDistance = hi * 1.015;
  }

  private fitCamera: THREE.PerspectiveCamera | null = null;

  showLevel(level: LevelDef, livery: LiveryDef, kit: CrewKitDef, crewDetail = true, naturalEntry=false): void {
    this.entryPhase='off';this.entryAge=0;this.entryPathLength=0;
    this.resetCelebration();
    this.clearGhost();
    this.crewDetail = crewDetail;
    this.configureForLevel(level, livery, kit);
    this.focusMode = level.id === 'L001' ? 'hero' : 'full';
    this.baseAzimuth = this.focusMode === 'hero' ? 0.38 : this.defaultAzimuth;
    this.baseElevation = this.focusMode === 'hero' ? 0.44 : this.defaultElevation;
    this.fitLimit = this.focusMode === 'hero' ? 0.94 : 0.9;
    this.levelActive = true;
    this.homeFraming = false;
    this.applyViewFraming();
    this.ensureVehicle(level.vehicleId, livery);
    this.ensureGaffer(kit);
    this.gaffer?.setTea(!this.reducedMotion && teaShift(Number(/^L(\d+)$/.exec(level.id)?.[1])) ? 'in hand' : null);
    this.vehicleRig!.setTailLiftTarget(0);
    this.vehicleRig!.setDoorOpenness(0);
    this.vehicleRig!.setDoorOpenness(1);
    this.vehicleRig!.setDriving(false);
    this.vehicleRig!.root.position.z = 0;
    this.setCameraTargetFromDims([this.vehicleRig!.W, this.vehicleRig!.H, this.vehicleRig!.D]);
    this.gridRoot.position.z = 0;
    this.gridRoot.visible = true;
    this.floorPick.visible = true;
    this.gafferRoot.visible = true;
    this.positionGaffer();
    this.autoOrbit = false;
    this.azimuth = this.baseAzimuth;
    this.elevation = this.baseElevation;
    this.distanceScale = 1;
    this.updateCamera();
    this.syncPieces([]);
    this.clearGhost();
    if(naturalEntry&&!this.reducedMotion&&level.location==='warehouse'){
      this.entryPhase='pending';this.gafferRoot.visible=false;
    }else this.gaffer?.react('point', 1.1);
  }

  showHome(level: LevelDef, livery: LiveryDef, kit: CrewKitDef): void {
    this.cancelNaturalEntry();this.entryPhase='off';this.entryAge=0;
    this.resetCelebration();
    this.clearGhost();
    this.crewDetail = false;
    this.configureForLevel(level, livery, kit);
    this.focusMode = 'full';
    this.baseAzimuth = this.defaultAzimuth;
    this.baseElevation = this.defaultElevation;
    this.fitLimit = 0.9;
    this.levelActive = false;
    this.homeFraming = true;
    this.applyViewFraming();
    this.ensureVehicle(level.vehicleId, livery);
    this.ensureGaffer(kit, false);
    this.vehicleRig!.setDoorOpenness(0, true);
    this.vehicleRig!.setTailLiftTarget(-0.86, true);
    this.vehicleRig!.setDriving(false);
    this.vehicleRig!.root.position.z = 0;
    this.setCameraTargetFromDims([this.vehicleRig!.W, this.vehicleRig!.H, this.vehicleRig!.D]);
    this.gridRoot.visible = false;
    this.floorPick.visible = false;
    this.gafferRoot.visible = false;
    this.gaffer?.stopSpeech('hidden');
    this.autoOrbit = !this.reducedMotion;
    this.azimuth = this.baseAzimuth;
    this.elevation = this.baseElevation;
    this.distanceScale = 1.04;
    this.updateCamera();
    const homePieces: PlacedPiece[] = level.solution.map((piece, index) => ({
      uid: `home-${index}`,
      typeId: piece.typeId,
      pos: [...piece.pos] as Vec3,
      up: piece.up,
      yaw: piece.yaw,
    }));
    this.syncPieces(homePieces);
    this.clearGhost();
  }

  syncPieces(pieces: readonly PlacedPiece[]): void {
    const keep = new Set<string>();
    this.visualBoxes.length = 0;
    const ordered = this.crewDetail ? [...pieces].sort((a,b) => a.pos[1] - b.pos[1]) : pieces;
    for (const piece of ordered) {
      keep.add(piece.uid);
      let group = this.pieceGroups.get(piece.uid);
      const dims = pieceDims(equipmentDef(piece.typeId), piece.up, piece.yaw);
      const q = orientationQuaternion(piece.up, piece.yaw);
      if (group && group.userData.typeId !== piece.typeId) {
        group.removeFromParent();
        this.snapAnimations.delete(piece.uid);
        group = undefined;
      }
      if (!group) {
        group = instantiateEquipment(piece.typeId, this.crewDetail);
        group.userData.uid = piece.uid;
        group.traverse((child) => {
          child.userData.uid = piece.uid;
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        this.piecesRoot.add(group);
        this.pieceGroups.set(piece.uid, group);
      }
      const visualH = this.crewDetail && (piece.up === 1 || piece.up === 3)
        ? previewDeckHeight(piece.typeId) ?? dims[1] : dims[1];
      const visualBase = this.crewDetail ? visualStackBase(piece.pos, dims, this.visualBoxes) : piece.pos[1];
      const compact = compactCaseLayout(piece.typeId, piece.up, piece.yaw);
      const [ox, oy, oz] = compact?.offset ?? [0, visualH / 2, 0];
      group.position.set(piece.pos[0] + dims[0] / 2 + ox, visualBase + oy, piece.pos[2] + dims[2] / 2 + oz);
      if (this.crewDetail) this.visualBoxes.push({ uid: piece.uid, pos: piece.pos, dims, surfaceY: visualBase + (compact?.height ?? visualH) });

      group.quaternion.set(q[0], q[1], q[2], q[3]);
    }
    for (const [uid, group] of [...this.pieceGroups]) {
      if (keep.has(uid)) continue;
      this.piecesRoot.remove(group);
      this.pieceGroups.delete(uid);
      this.snapAnimations.delete(uid);
    }
    // A tap can land before the next render frame (notably on a busy WebKit runner).
    // Raycasting reads matrixWorld, so commit the transforms now instead of waiting for render.
    this.piecesRoot.updateMatrixWorld(true);
  }

  pick(clientX: number, clientY: number): SceneHit | null {
    if (!this.levelActive) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets: THREE.Object3D[] = [this.floorPick, ...this.piecesRoot.children];
    const hits = this.raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      let uid: string | null = null;
      let cursor: THREE.Object3D | null = hit.object;
      while (cursor) {
        if (typeof cursor.userData.uid === 'string') {
          uid = cursor.userData.uid;
          break;
        }
        cursor = cursor.parent;
      }
      // An empty floor hit is valid. A badge plane hit resolves back to its parent item via the uid loop.
      return { point: [hit.point.x, hit.point.y, hit.point.z], uid };
    }
    return null;
  }

  setGhost(spec: GhostSpec | null): void {
    if (!spec) {
      this.clearGhost();
      return;
    }
    const ghostKey = this.crewDetail ? spec.typeId + ':crew-detail' : spec.typeId;
    if (!this.ghostGroup || this.ghostTypeId !== ghostKey) {
      if (this.ghostGroup) {
        this.ghostGroup.traverse((child) => {
          // Only the outline and cage geometries belong to this transient ghost.
          if (child instanceof THREE.LineSegments) child.geometry.dispose();
        });
        this.ghostRoot.remove(this.ghostGroup);
      }
      this.ghostGroup = instantiateEquipment(spec.typeId, this.crewDetail);
      const meshes: THREE.Mesh[] = [];
      this.ghostGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) meshes.push(child);
      });
      for (const mesh of meshes) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = 4;
        // Outline only the merged body mesh — not every tiny badge plane.
        if (mesh.material instanceof THREE.MeshStandardMaterial && mesh.geometry instanceof THREE.BufferGeometry) {
          const outline = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 38), GHOST_OK_OUTLINE);
          outline.computeLineDistances();
          outline.renderOrder = 5;
          mesh.add(outline);
        }
      }
      const cageBox=new THREE.BoxGeometry(1,1,1);const cage = new THREE.LineSegments(new THREE.EdgesGeometry(cageBox), GHOST_OK_OUTLINE);cageBox.dispose();
      cage.name = 'ghost-cage';
      cage.renderOrder = 6;
      cage.computeLineDistances();
      this.ghostGroup.add(cage);
      this.ghostTypeId = ghostKey;
      this.ghostRoot.add(this.ghostGroup);
    }
    const def = equipmentDef(spec.typeId);
    const dims = pieceDims(def, spec.up, spec.yaw);
    const cage = this.ghostGroup.getObjectByName('ghost-cage');
    if (cage) cage.scale.set(def.dims[0] + 0.04, def.dims[1] + 0.05, def.dims[2] + 0.04);
    this.ghostGroup.position.set(spec.pos[0] + dims[0] / 2, spec.pos[1] + dims[1] / 2, spec.pos[2] + dims[2] / 2);
    const q = orientationQuaternion(spec.up, spec.yaw);
    this.ghostGroup.quaternion.set(q[0], q[1], q[2], q[3]);
    if (this.crewDetail) {
      // Keep the dashed cell cage in game space; offset only the displayed equipment.
      const visualH = spec.up === 1 || spec.up === 3 ? previewDeckHeight(spec.typeId) ?? dims[1] : dims[1];
      const compact = compactCaseLayout(spec.typeId, spec.up, spec.yaw);
      const [ox, oy, oz] = compact?.offset ?? [0, visualH / 2, 0];
      const offsetY = visualStackBase(spec.pos, dims, this.visualBoxes) - spec.pos[1] + oy - dims[1] / 2;
      const inLocal = new THREE.Vector3(ox, offsetY, oz).applyQuaternion(this.ghostGroup.quaternion.clone().invert());
      for (const child of this.ghostGroup.children) {
        if (child.name === 'ghost-cage') continue;
        // Badges have their own baked local transforms; retain each original position.
        if (!child.userData.previewRestPosition) child.userData.previewRestPosition = child.position.clone();
        child.position.copy(child.userData.previewRestPosition).add(inLocal);
      }
    }
    const material = spec.ok ? GHOST_OK_MATERIAL : GHOST_BAD_MATERIAL;
    const outline = spec.ok ? GHOST_OK_OUTLINE : GHOST_BAD_OUTLINE;
    this.ghostGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) child.material = material;
      else if (child instanceof THREE.LineSegments) child.material = outline;
    });
    this.ghostRoot.visible = true;
    this.ghostVisible = true;
    if (this.gridMaterial) {
      this.gridMaterial.opacity = 0.82;
      this.gridMaterial.color.set(0x255d9d);
    }
  }

  clearGhost(): void {
    this.ghostRoot.visible = false;
    this.ghostVisible = false;
    if (this.gridMaterial) {
      this.gridMaterial.opacity = 0.5;
      this.gridMaterial.color.set(0x4f6d97);
    }
  }

  /** A tiny, non-blocking scale pop when a piece lands. */
  snapPiece(uid: string): void {
    if (this.reducedMotion) return;
    this.snapAnimations.set(uid, performance.now());
  }

  private gafferMark(width: number, depth: number): { x: number; z: number; scale: number } {
    const hero = this.focusMode === 'hero';
    const scale = hero ? 0.78 : 0.95;
    // The right-side strip leaves room for the door hinge and wheel arch, plus
    // Jim's full yaw-independent arm sweep, not just his boots.
    const doorAndBodyOverhang = Math.max(0.68, width * 0.22);
    const armSweepRadius = 1.95;
    // He stands on the road, below the truck's deck. Step him back along the opening
    // view by the same drop, so he keeps his place on screen and the camera stays put.
    const back = -GROUND_Y / Math.tan(this.baseElevation);
    return {
      x: width + doorAndBodyOverhang + scale * armSweepRadius + 0.16,
      z: depth * (hero ? 0.91 : 0.62) - back * Math.cos(this.baseAzimuth),
      scale,
    };
  }

  private positionGaffer(): void {
    if (!this.gaffer || !this.vehicleRig) return;
    const mark = this.gafferMark(this.vehicleRig.W, this.vehicleRig.D);
    this.gaffer.standAt(mark.x, GROUND_Y, mark.z);
    this.gaffer.root.scale.setScalar(mark.scale);
    this.gaffer.root.rotation.y = this.azimuth;
    this.placeFaceFill();
  }

  /** Keep the one original rig and original camera. Geometry is checked
   * after the actual opening door motion and lazy fleet art have settled. */
  private tickNaturalEntry(dt:number):void{
    if(this.entryPhase!=='pending'||!this.vehicleRig||!this.gaffer)return;
    this.entryAge+=dt;
    if(this.entryAge<.95||((!this.gaffer.canWalk||this.vehicleRig.getFleetState().status==='loading')&&this.entryAge<4))return;
    const mark=this.gafferMark(this.vehicleRig.W,this.vehicleRig.D);
    const route=this.gaffer.canWalk&&this.vehicleRig.getFleetState().status!=='loading'?planWarehouseEntrance(this.camera,vehicleEnvelope(this.vehicleRig.root),mark,GROUND_Y):null;
    if(!route){
      this.positionGaffer();this.gafferRoot.visible=true;this.entryPhase='fallback';return;
    }
    this.gaffer.standAt(route.start.x,GROUND_Y,route.start.z);this.gaffer.setFacing(route.start.yaw);
    this.entryPathLength=route.path[route.path.length-1].s;
    if(this.gaffer.walkTo(route.end,0,route.path)){this.gafferRoot.visible=true;this.entryPhase='entering';}
    else{this.positionGaffer();this.gafferRoot.visible=true;this.entryPhase='fallback';}
  }

  beginJimConversation():boolean{
    if(this.entryPhase!=='ready'||!this.gaffer?.canWalk||!this.vehicleRig||this.reducedMotion)return false;
    const p=this.gaffer.root.position,scale=this.gaffer.root.scale.x;
    const route=planWarehouseVisit(this.camera,vehicleEnvelope(this.vehicleRig.root),{x:p.x,z:p.z,scale},GROUND_Y);
    if(!route)return false;
    if(!this.gaffer.walkTo(route.end,0,route.path))return false;
    this.entryPhase='approach';return true;
  }

  returnJimConversation():void{
    if(this.entryPhase!=='conversation'||!this.gaffer?.canWalk||!this.vehicleRig)return;
    const p=this.gaffer.root.position,scale=this.gaffer.root.scale.x,mark=this.gafferMark(this.vehicleRig.W,this.vehicleRig.D);
    const route=planWarehouseVisit(this.camera,vehicleEnvelope(this.vehicleRig.root),{x:p.x,z:p.z,scale},GROUND_Y,mark);
    if(route){if(this.gaffer.walkTo(route.end,0,route.path)){this.entryPhase='returning';return;}}
    // If the player moved the camera the return no longer fits, stay where he
    // already stands instead of snapping the actor to a different place.
    this.entryPhase='ready';
  }

  private cancelNaturalEntry():void{
    if(this.entryPhase==='off'||this.entryPhase==='ready'||this.entryPhase==='fallback')return;
    if(this.gaffer&&this.vehicleRig){
      if(!this.gafferRoot.visible){this.positionGaffer();this.gafferRoot.visible=true;}
      else if(this.gaffer.walking){const p=this.gaffer.root.position;this.gaffer.standAt(p.x,GROUND_Y,p.z);this.gaffer.setFacing(this.yawToPlayer(p.x,p.z));}
    }
    this.entryPhase='fallback';
  }

  private placeFaceFill(): void {
    if (!this.gaffer || !this.gafferRoot.visible) return;
    const { position, scale } = this.gaffer.root;
    const angle = this.yawToPlayer(position.x, position.z) + .24;
    this.faceFill.position.set(position.x + 1.85 * Math.sin(angle),
      position.y + 3.36 * scale.x, position.z + 1.85 * Math.cos(angle));
  }

  private yawToPlayer(x: number, z: number): number {
    return this.yawFor(this.camera, x, z);
  }

  /** Walk down the outside of this vehicle towards its departing rear corner.
   * Preview framing on Send. Recompute on the settled camera and closed vehicle
   * before committing, including after a resize or a delayed model load. */
  private departureRoute(camera: THREE.PerspectiveCamera, hull: THREE.Box3) {
    const root = this.gaffer!.root;
    const { x, z } = root.position, scale = root.scale.x;
    const start = { x, z, yaw: Math.atan2(camera.position.x - x, camera.position.z - z) };
    const probe = new THREE.Vector3();
    const radius = 1.95 * scale + .04; // arms, leaning body and planted boots
    const reach = Math.min(3.65, Math.max(2.5, this.vehicleRig!.D - DEPARTURE + 1.25 - z));
    for (const advance of [reach, 2.3, 1.85]) {
      for (const across of [Math.min(x, hull.max.x + radius + .19), x]) {
        const end = { x: across, z: z + advance, yaw: this.yawFor(camera, across, z + advance) };
        const path = walkPath(start, end);
        if (path.every(q => {
          const dx = Math.max(0, q.x - hull.max.x, hull.min.x - q.x);
          const dz = Math.max(0, q.z - hull.max.z, hull.min.z - q.z);
          if (Math.hypot(dx, dz) < radius) return false;
          for (const y of [GROUND_Y, GROUND_Y + 4 * scale]) {
            probe.set(q.x, y, q.z).project(camera);
            if (Math.abs(probe.z) >= 1 || Math.abs(probe.x) > .86 || probe.y < -.62 || probe.y > .84) return false;
          }
          return true;
        })) return { start, end, path };
      }
    }
    return null;
  }

  private yawFor(camera: THREE.PerspectiveCamera, x: number, z: number): number {
    return Math.atan2(camera.position.x - x, camera.position.z - z);
  }

  private planJimWalk(): void {
    if (!this.gaffer || !this.gafferRoot.visible || !this.vehicleRig) return;
    this.autoOrbit = false;
    this.sendOff = 'pending';
    const hull = vehicleEnvelope(this.vehicleRig.root).translate(new THREE.Vector3(0, 0, -DEPARTURE));
    const camera = this.camera.clone(), from = this.distanceScale;
    for (const pull of [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.65]) {
      camera.position.copy(this.camera.position).sub(this.target).multiplyScalar(pull).add(this.target);
      camera.updateMatrixWorld();
      if (this.departureRoute(camera, hull)) {
        this.jimWalk = { from, to: from * pull };
        break;
      }
    }
  }

  cancelJimWalk(): void {
    if (this.sendOff !== 'pending' && this.sendOff !== 'walking') return;
    this.sendOff = 'cancelled';
    this.jimWalk = null;
    if (this.gaffer?.walking) {
      const { x, z } = this.gaffer.root.position;
      this.gaffer.standAt(x, GROUND_Y, z);
      this.gaffer.setFacing(this.yawToPlayer(x, z));
    }
  }

  get gafferWalking(): boolean { return this.gaffer?.walking ?? false; }

  /** `follow` when the view moves while the player watches: he steps round to it. Otherwise he is placed facing it. */
  private updateCamera(follow = false): void {
    const cosEl = Math.cos(this.elevation);
    const dir = new THREE.Vector3(Math.sin(this.azimuth) * cosEl, Math.sin(this.elevation), Math.cos(this.azimuth) * cosEl);
    const dist = this.baseDistance * this.distanceScale;
    this.camera.position.copy(this.target).addScaledVector(dir, dist);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    if (this.vehicleRig) this.vehicleRig.setCameraSide(this.camera.position.x - this.vehicleRig.W / 2);
    if (!this.gaffer) return;
    const yaw = this.yawToPlayer(this.gaffer.root.position.x, this.gaffer.root.position.z);
    if (follow && this.gafferRoot.visible && !this.reducedMotion) this.gaffer.faceTo(yaw);
    else this.gaffer.setFacing(yaw);
  }

  orbitBy(deltaX: number, deltaY: number): void {
    this.autoOrbit = false;
    this.azimuth = Math.max(-1.08, Math.min(1.08, this.azimuth - deltaX));
    this.elevation = Math.max(0.2, Math.min(1.05, this.elevation + deltaY));
    this.updateCamera(true);
  }

  zoomBy(factor: number): void {
    this.distanceScale = Math.max(0.6, Math.min(1.65, this.distanceScale * factor));
    this.updateCamera(true);
  }

  resetCamera(): void {
    this.azimuth = this.baseAzimuth;
    this.elevation = this.baseElevation;
    this.distanceScale = 1;
    this.updateCamera(true);
  }

  getAutoOrbit(): boolean {
    return this.autoOrbit;
  }

  setAutoOrbit(value: boolean): void {
    this.autoOrbit = value && !this.reducedMotion;
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
    if (value) {
      this.cancelJimWalk();
      this.cancelNaturalEntry();
      this.autoOrbit = false;
      if (this.confetti) this.confetti.visible = false;
      this.straps?.update(1);
    }
  }

  setCameraDragging(value: boolean): void {
    this.draggingCamera = value;
  }

  private resetCelebration(): void {
    this.straps?.dispose();
    this.straps = null;
    this.celebrating = false;
    this.celebrationElapsed = 0;
    this.cancelJimWalk();
    this.sendOff = 'idle';
    this.jimWalk = null;
    this.confettiSpawned = false;
    this.piecesRoot.position.z = 0;
    if (this.vehicleRig) {
      this.vehicleRig.setDriving(false);
      this.vehicleRig.root.position.z = 0;
    }
    if (this.confetti) this.confetti.visible = false;
  }

  playSuccess(pieces: readonly PlacedPiece[] = []): void {
    if (this.celebrating || this.straps) return;
    this.cancelNaturalEntry();
    if (this.crewDetail && this.vehicleRig && pieces.length) {
      this.straps = new CargoStraps(this.vehicleRig, pieces, new Map(this.visualBoxes.map(({ uid, surfaceY }) => [uid, surfaceY])));
      this.straps.update(this.reducedMotion ? 1 : 0);
    }
    if (this.reducedMotion) {
      this.sendOff = 'reduced';
      if (this.vehicleRig) {
        this.vehicleRig.setDoorOpenness(0, true);
        this.vehicleRig.setTailLiftTarget(-0.86, true);
      }
      this.gaffer?.react('cheer', 2.6);
      return;
    }
    this.celebrating = true;
    this.celebrationElapsed = 0;
    if (pieces.length) this.planJimWalk();
    this.confettiSpawned = false;
    if (this.vehicleRig) {
      this.vehicleRig.setDoorOpenness(0);
      this.vehicleRig.setTailLiftTarget(-0.86);
    }
    this.gaffer?.react('cheer', 2.6);
  }

  private spawnConfetti(): void {
    this.confettiSpawned = true;
    const palette = [0xff4f87, 0xffd43c, 0x3ccfff, 0x82e451, 0xa274ff, 0xff8a24, 0xffffff];
    const count = 150;
    if (!this.confetti) {
      const geo = new THREE.PlaneGeometry(0.18, 0.28);
      const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
      this.confetti = new THREE.InstancedMesh(geo, mat, count);
      this.confetti.frustumCulled = false;
      this.confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const c = new THREE.Color();
      for (let i = 0; i < count; i += 1) {
        c.setHex(palette[i % palette.length]);
        this.confetti.setColorAt(i, c);
      }
      this.confetti.instanceColor!.needsUpdate = true;
      this.fxRoot.add(this.confetti);
    }
    this.confetti.visible = true;
    this.confettiParticles = [];
    const dims = this.activeVehicleDims;
    const origin = new THREE.Vector3(dims[0] / 2, dims[1] + 1.8, dims[2] * 0.48);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const speed = 2.6 + Math.random() * 5.2;
      this.confettiParticles.push({
        pos: new THREE.Vector3(origin.x + (Math.random() - 0.5) * dims[0], origin.y + (Math.random() - 0.5) * 1.8, origin.z + (Math.random() - 0.5) * dims[2] * 0.7),
        vel: new THREE.Vector3(Math.cos(a) * speed * 0.55, 3.8 + Math.random() * 4.6, Math.sin(a) * speed * 0.4),
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        angle: Math.random() * Math.PI,
        spin: 3 + Math.random() * 8,
        scale: 0.7 + Math.random() * 0.8,
      });
    }
  }

  private updateConfetti(dt: number): void {
    if (!this.confetti || !this.confetti.visible) return;
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();
    const s = new THREE.Vector3();
    for (let i = 0; i < this.confettiParticles.length; i += 1) {
      const p = this.confettiParticles[i];
      p.vel.y -= 8.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < GROUND_Y + 0.05) {
        p.pos.y = GROUND_Y + 0.05;
        p.vel.set(0, 0, 0);
        p.spin = 0;
      }
      p.angle += p.spin * dt;
      q.setFromAxisAngle(p.axis, p.angle);
      s.setScalar(p.scale);
      m.compose(p.pos, q, s);
      this.confetti.setMatrixAt(i, m);
    }
    this.confetti.instanceMatrix.needsUpdate = true;
  }

  private tickCelebration(dt: number): void {
    if (!this.celebrating) return;
    this.celebrationElapsed += dt;
    if (this.celebrationElapsed <= 0.55 + dt) this.straps?.update(Math.min(1, this.celebrationElapsed / 0.55));
    if (this.celebrationElapsed > 0.82 && !this.confettiSpawned) {
      this.spawnConfetti();
      this.gaffer?.react('cheer', 2.6);
    }
    const walk = this.jimWalk;
    if (walk && walk.to !== walk.from) {
      const t = Math.min(1, Math.max(0, (this.celebrationElapsed - 0.35) / 1.2));
      this.distanceScale = walk.from + (walk.to - walk.from) * t * t * (3 - 2 * t);
      if (t === 1) this.jimWalk = null;
      this.updateCamera(true);
    }
    if (this.vehicleRig) {
      if (this.celebrationElapsed > 0.55) this.vehicleRig.setDriving(true);
      const since = Math.max(0, this.celebrationElapsed - 0.95);
      const eased = Math.min(1, since / (DEPARTURE_END - .95));
      const departureZ = -(eased * eased * (3 - 2 * eased)) * DEPARTURE;
      this.vehicleRig.root.position.z = departureZ;
      this.piecesRoot.position.z = departureZ;
      this.gridRoot.position.z = departureZ;
      if (eased === 1 && this.sendOff === 'pending') {
        if (this.gaffer?.canWalk && this.gafferRoot.visible) {
          const route = this.departureRoute(this.camera, vehicleEnvelope(this.vehicleRig.root));
          if (!route) { this.cancelJimWalk(); return; }
          if (this.gaffer.walkTo(route.end, Math.min(.32, this.elevation * .65), route.path)) {
            this.sendOff = 'walking';
            this.jimWalk = null;
          }
        }
        if (this.sendOff === 'pending' && this.celebrationElapsed > DEPARTURE_END + 3) this.cancelJimWalk();
      }
    }
  }

  update(dt: number, time: number, reactionDt: number = dt): void {
    this.worldTime = time;
    if (!this.reducedMotion && this.snapAnimations.size > 0) {
      const now = performance.now();
      for (const [uid, startedAt] of [...this.snapAnimations]) {
        const group = this.pieceGroups.get(uid);
        const age = (now - startedAt) / 1000;
        if (!group || age >= 0.16) {
          if (group) group.scale.setScalar(1);
          this.snapAnimations.delete(uid);
          continue;
        }
        const p = Math.max(0, age / 0.16);
        const ease = 1 - Math.pow(1 - p, 3);
        group.scale.setScalar(1.075 - 0.075 * ease + Math.sin(p * Math.PI) * 0.016);
      }
    }
    if (this.reducedMotion) {
      // Doors and the tail lift are functional; keep them responding but freeze decorative motion.
      // Speech is frozen too: close the mouth so a cue delivered just before (or
      // while) reduced motion is on can never leave it hanging open.
      this.gaffer?.stopSpeech('reduced-motion');
      this.vehicleRig?.update(dt);
      if (this.ghostVisible && this.ghostGroup) {
        GHOST_OK_MATERIAL.opacity = 0.47;
        GHOST_BAD_MATERIAL.opacity = 0.49;
      }
      return;
    }
    if (this.gaffer && !this.gafferRoot.visible) this.gaffer.stopSpeech('hidden');
    this.tickCelebration(dt);
    this.activeEnvironment?.update(dt, time);
    this.vehicleRig?.update(dt);
    this.tickNaturalEntry(dt);
    this.gaffer?.update(dt, time, reactionDt);
    if(this.gaffer&&!this.gaffer.walking){
      if(this.entryPhase==='entering')this.entryPhase='ready';
      else if(this.entryPhase==='approach')this.entryPhase='conversation';
      else if(this.entryPhase==='returning')this.entryPhase='ready';
    }
    this.placeFaceFill();
    if (this.sendOff === 'walking' && this.gaffer && !this.gaffer.walking) this.sendOff = 'arrived';
    this.updateConfetti(dt);
    if (this.autoOrbit) {
      this.azimuth = this.baseAzimuth + Math.sin(time * 0.14) * 0.27;
      this.updateCamera(true);
    }
    if (this.ghostVisible && this.ghostGroup) {
      const pulse = 0.42 + Math.sin(time * 5.5) * 0.06;
      // Material opacity is shared; just a gentle lift in brightness keeps the preview alive.
      GHOST_OK_MATERIAL.opacity = pulse + 0.05;
      GHOST_BAD_MATERIAL.opacity = pulse + 0.07;
    }
  }

  render(): void {
    this.drawn = true;
    this.renderer.render(this.scene, this.camera);
  }

  get activeVehicle(): VehicleRig | null {
    return this.vehicleRig;
  }

  /** Honest active-model state for the selected career vehicle (debug / QA). */
  getFleetDebugState() {
    return {
      vehicleId: this.vehicleRig?.vehicle.id ?? null,
      fleet: this.vehicleRig ? this.vehicleRig.getFleetState() : null,
      fit: this.vehicleRig?.getFitReport() ?? null,
    };
  }

  /**
   * Machine-readable bay-fit / alignment report for the active career vehicle
   * (0 rows before a vehicle rig exists, 1 row once its GLB has activated).
   */
  getFleetFitReport() {
    const row = this.vehicleRig?.getFitReport() ?? null;
    return { scope: 'career' as const, rows: row ? [row] : [] };
  }

  /** Dispose the fleet model and detach the current vehicle rig. */
  dispose(): void {
    if (this.vehicleRig) {
      this.vehicleRig.dispose();
      this.vehicleRoot.remove(this.vehicleRig.root);
      disposeOwnGeometry(this.vehicleRig.root);
      this.vehicleRig = null;
      this.vehicleKey = '';
    }
  }

  get gafferRig(): GafferRig | null {
    return this.gaffer;
  }

  /* ----- Audio hooks: voice cue delivery drives mouth + gesture ------------- */

  /**
   * Start Gaffer speech. With a caption, the mouth follows the caption's viseme
   * plan at the voice playback position (optional clock, e.g.
   * `() => audio.getVoicePlaybackState()`); with no caption it keeps the legacy
   * duration-based talk so old callers remain compatible.
   */
  gafferSay(duration: number, caption?: string, clock?: GafferSpeechClock | null): void {
    const safe = Math.max(0.2, Math.min(12, Number.isFinite(duration) ? duration : 1.2));
    if (typeof caption === 'string' && caption.trim().length > 0) {
      this.gaffer?.startSpeech(caption, safe, clock ?? null);
    } else {
      this.gaffer?.say(safe);
    }
  }

  /** Explicit caption-first alias for clarity at call sites. */
  gafferSpeak(caption: string, duration: number, clock?: GafferSpeechClock | null): void {
    this.gafferSay(duration, caption, clock);
  }

  /** Stop mouth movement on speech end, failure, interruption or hiding. */
  gafferStopSay(reason: GafferSpeechStopReason = 'ended'): void {
    this.gaffer?.stopSpeech(reason);
  }

  /** Choose a reaction (cheer, wave, point, nod, shrug) for the cue category. */
  gafferReact(reaction: GafferReaction, duration = 1.5): void {
    this.gaffer?.react(reaction, duration);
  }

  /** Honest Gaffer state for diagnostics/tests: speech (viseme, amplitude, mouth) + animation. */
  getGafferDebugState(): GafferDebugState | null {
    return this.gaffer?.getDebugState() ?? null;
  }

  worldPositionOfGafferHead(target = new THREE.Vector3()): THREE.Vector3 | null {
    if (!this.gaffer) return null;
    return this.gaffer.getHeadWorld(target);
  }

  projectPoint(point: Vec3): { x: number; y: number; inside: boolean } {
    const p = new THREE.Vector3(point[0], point[1], point[2]).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const x = rect.left + ((p.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - p.y) / 2) * rect.height;
    return { x, y, inside: x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom };
  }

  projectToScreen(world: THREE.Vector3): { x: number; y: number } {
    const p = world.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
  }

  getVehicleDims(): Vec3 {
    return this.vehicleRig ? [this.vehicleRig.W, this.vehicleRig.H, this.vehicleRig.D] : [4, 4, 5];
  }

  getTime(): number {
    return this.worldTime;
  }
}
