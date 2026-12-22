import * as THREE from 'three';
import { getComponent } from './components';
import type { PlacedPiece } from './types';
import { HAZER_NOZZLE_LOCAL } from './kit-models';

/** Total clip-paced reveal: 13.6 s build + 7.2 s Power On. */
export const POWER_ON_SECONDS = 7.2;
/** The wall resolves from its quad-colour sweep into the approved logo here. */
export const POWER_ON_LOGO_AT = 2.15;
/** The hazer starts puffing from its real nozzle here. */
export const POWER_ON_HAZE_AT = 2.25;
/** Camera reaches centre, then begins the push past the mic. */
export const POWER_ON_CENTRE_AT = 4.9;
export const POWER_ON_PUSH_AT = 5.35;

type Item = { group: THREE.Group; piece: PlacedPiece };
type LensKind = 'wash' | 'blinder';
const LENSES = new Map<string, { pos: [number, number, number]; kind: LensKind }>([
  ['light-wash', { pos: [0, -0.3, 0.15], kind: 'wash' }],
  ['light-beam', { pos: [0, -0.28, 0.18], kind: 'wash' }],
  ['light-profile', { pos: [0, -0.27, 0.22], kind: 'wash' }],
  ['light-blinder', { pos: [0, -0.22, 0.08], kind: 'blinder' }],
]);
const SWEEP_COLOURS = [0x3ad9ff, 0x845eff, 0x365eff, 0xfec569].map((colour) => new THREE.Color(colour));
const WASH_BLUE = new THREE.Color(0x53b8ff);
const BLINDER_WARM = new THREE.Color(0xffd08a);
const ease = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function canPowerOn(pieces: PlacedPiece[]): boolean {
  return pieces.some((p) => {
    const shape = getComponent(p.componentId)?.shape;
    return shape === 'led-cabinet' || Boolean(shape && LENSES.has(shape));
  });
}

interface Panel {
  mesh: THREE.Mesh;
  previous: THREE.Material;
  mat: THREE.MeshBasicMaterial;
  delay: number;
  col: number;
  row: number;
  logo: THREE.Texture | null;
  logoOn: boolean;
  logoPlane: THREE.Mesh | null;
  logoMat: THREE.MeshBasicMaterial | null;
}

interface Beam {
  cone: THREE.Mesh;
  origin: THREE.Vector3;
  facing: THREE.Quaternion;
  mat: THREE.ShaderMaterial;
  kind: LensKind;
}

interface Lamp {
  mesh: THREE.Mesh;
  previous: THREE.Material;
  mat: THREE.MeshBasicMaterial;
  colour: THREE.Color;
}

interface HazePuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  phase: number;
  side: number;
  rise: number;
}

export interface PowerOnStartOptions {
  /** Supplied Cockney Entertainment wall art, preloaded by the scene. */
  logo?: THREE.Texture | null;
  /** World-space nozzle position and its outward low drift direction. */
  haze?: { origin: THREE.Vector3; direction: THREE.Vector3 } | null;
}

/** Cosmetic only. Borrows existing geometry/camera; max 24 LED faces, four beams and a small nozzle mist. */
export class BlueprintPowerOn {
  private panels: Panel[] = [];
  private beams: Beam[] = [];
  private lamps: Lamp[] = [];
  private puffs: HazePuff[] = [];
  private hazeMist: THREE.SpriteMaterial['map'] | null = null;
  private hazeOrigin: THREE.Vector3 | null = null;
  private hazeDirection = new THREE.Vector3();
  private cone: THREE.ConeGeometry | null = null;
  private readonly dir = new THREE.Vector3();
  private readonly down = new THREE.Vector3(0, -1, 0);
  private elapsed = 0;
  private logoSettled = false;

  get active(): boolean { return this.panels.length + this.beams.length > 0; }
  get debug(): { panels: number; beams: number; lit: number } {
    return {
      panels: this.panels.length,
      beams: this.beams.length,
      lit: this.panels.filter((p) => p.logoOn || p.mat.color.r + p.mat.color.g + p.mat.color.b > 0.20).length,
    };
  }
  get hazeDebug(): { active: boolean; puffs: number; origin: number[] | null; direction: number[]; settled: boolean } {
    return {
      active: this.puffs.some((p) => p.sprite.visible),
      puffs: this.puffs.length,
      origin: this.hazeOrigin ? this.hazeOrigin.toArray() : null,
      direction: this.hazeDirection.toArray(),
      settled: this.logoSettled,
    };
  }
  get elapsedSeconds(): number { return this.elapsed; }

  start(parent: THREE.Scene, items: Item[], reduced: boolean, options: PowerOnStartOptions = {}): boolean {
    this.stop();
    const leds = items
      .filter((item) => getComponent(item.piece.componentId)?.shape === 'led-cabinet')
      .sort((a, b) => a.piece.anchor[0] - b.piece.anchor[0] || a.piece.anchor[2] - b.piece.anchor[2] || b.piece.anchor[1] - a.piece.anchor[1])
      .slice(0, 24);
    const xs = leds.map((item) => item.piece.anchor[0]);
    const ys = leds.map((item) => item.piece.anchor[1]);
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxY = ys.length ? Math.max(...ys) : 0;
    const panelSize=(item:Item)=>{const occ=getComponent(item.piece.componentId)?.occupancy;return occ?.kind==='led'?[occ.width,occ.height]:[1,1];};
    const cols = xs.length ? Math.max(1,Math.max(...leds.map(item=>item.piece.anchor[0]+panelSize(item)[0]))-minX) : 1;
    const rows = ys.length ? Math.max(1,maxY-Math.min(...leds.map(item=>item.piece.anchor[1]-panelSize(item)[1]))) : 1;

    for (const [i, item] of leds.entries()) {
      let authoredFace:THREE.Mesh|undefined;
      item.group.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.kitLedFace)authoredFace=o;});
      const mesh = authoredFace ?? item.group.children[1] as THREE.Mesh;
      if (!mesh?.isMesh || Array.isArray(mesh.material)) continue;
      const col = item.piece.anchor[0] - minX;
      const row = Math.round(maxY - item.piece.anchor[1]);
      const mat = new THREE.MeshBasicMaterial({
        color: reduced ? SWEEP_COLOURS[i % 4] : 0x080d20,
        vertexColors: false,
        toneMapped: false,
      });
      let logo: THREE.Texture | null = null;
      if (options.logo) {
        logo = options.logo.clone();
        logo.colorSpace = THREE.SRGBColorSpace;
        logo.wrapS = THREE.ClampToEdgeWrapping;
        logo.wrapT = THREE.ClampToEdgeWrapping;
        const [pw,ph]=panelSize(item);
        logo.repeat.set(pw / cols, ph / rows);
        logo.offset.set(col / cols, 1 - (row + ph) / rows);
        logo.needsUpdate = true;
      }
      const panel: Panel = {
        mesh,
        previous: mesh.material,
        mat,
        delay: 0.10 + Math.min(0.09, 0.85 / Math.max(1, leds.length)) * i,
        col,
        row,
        logo,
        logoOn: Boolean(reduced && logo),
        logoPlane: null,
        logoMat: null,
      };
      if (logo) {
        // The procedural glow geometry is vertex-coloured without UVs, so the
        // approved wall art is laid over each cabinet's front as a properly
        // UV-mapped plane; one texture tile per cabinet makes the 4 × 2 wall.
        const occupancy = getComponent(item.piece.componentId)?.occupancy;
        const w = occupancy?.kind === 'led' ? occupancy.width * 0.5 : 0.5;
        const h = occupancy?.kind === 'led' ? occupancy.height * 0.5 : 0.5;
        const logoMat = new THREE.MeshBasicMaterial({ map: logo, transparent: true, opacity: reduced ? 1 : 0, depthWrite: false, toneMapped: false });
        // Edge-to-edge panes: the approved wall image already carries the
        // cabinet seams, so the close-up must not double them with geometry gaps.
        const logoPlane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), logoMat);
        // The authored panels have deeper rear hardware; derive the actual
        // front face offset in the piece's local coordinates, not a guessed depth.
        let frontZ=.064;
        if(authoredFace){
          if(!authoredFace.geometry.boundingBox)authoredFace.geometry.computeBoundingBox();
          item.group.updateWorldMatrix(true,true);
          const b=authoredFace.geometry.boundingBox!;
          for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
            frontZ=Math.max(frontZ,item.group.worldToLocal(authoredFace.localToWorld(new THREE.Vector3(x,y,z))).z+.003);
        }
        logoPlane.position.set(w / 2, -h / 2, frontZ);
        logoPlane.renderOrder = 4;
        logoPlane.visible = reduced;
        item.group.add(logoPlane);
        panel.logoPlane = logoPlane;
        panel.logoMat = logoMat;
      }
      this.panels.push(panel);
      mesh.material = mat;
    }
    // Static reduce-motion state: the finished wall + logo are shown at once.
    // No sweeping beams, haze or camera move are started.
    if (reduced) return this.active;

    // Fixture lenses: a steady blue wash plus a warm blinder in the finished shot.
    for (const item of items) {
      const comp = getComponent(item.piece.componentId);
      const lens = comp ? LENSES.get(comp.shape) : undefined;
      if (!lens || this.beams.length >= 4) continue;
      if (!this.cone) this.cone = new THREE.ConeGeometry(0.19, 1, 16, 1, true).translate(0, -0.5, 0);
      const modelLenses: THREE.Mesh[] = [];
      item.group.traverse(o=>{if(o instanceof THREE.Mesh && o.userData.kitLens && !Array.isArray(o.material))modelLenses.push(o);});
      // Measured from the actual supplied lenses, not the previous placeholder.
      const origin = modelLenses.length ? modelLenses.reduce((v,m)=>v.add(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3())),new THREE.Vector3()).multiplyScalar(1/modelLenses.length) : item.group.localToWorld(new THREE.Vector3(...lens.pos));
      const facing = item.group.getWorldQuaternion(new THREE.Quaternion());
      const tint = lens.kind === 'blinder' ? BLINDER_WARM : WASH_BLUE;
      const mat = new THREE.ShaderMaterial({
        uniforms: { tint: { value: tint.clone() }, alpha: { value: 0 } },
        vertexShader: 'varying float depth; void main(){depth=-position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'varying float depth; uniform vec3 tint; uniform float alpha; void main(){gl_FragColor=vec4(tint,alpha*(1.0-smoothstep(0.08,1.0,depth)));}',
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      });
      const cone = new THREE.Mesh(this.cone, mat);
      cone.position.copy(origin);
      parent.add(cone);
      this.beams.push({ cone, origin, facing, mat, kind: lens.kind });
      // Keep the fixture's lens alive under the reveal colours.
      const glowMesh = item.group.children[1] as THREE.Mesh;
      const lenses=modelLenses.length?modelLenses:glowMesh?.isMesh?[glowMesh]:[];
      for(const mesh of lenses) if(!reduced&&!Array.isArray(mesh.material)){
        const colour = lens.kind === 'blinder' ? BLINDER_WARM : WASH_BLUE;
        const lampMat = new THREE.MeshBasicMaterial({ color: colour.clone().multiplyScalar(0.1), toneMapped: false });
        this.lamps.push({ mesh, previous: mesh.material, mat: lampMat, colour });
        mesh.material = lampMat;
      }
    }

    if (!reduced && options.haze) {
      this.startHaze(parent, options.haze.origin, options.haze.direction);
      // A first hazer cue is timed to the visible mouth, after the logo lands.
      void parent;
    }
    return this.active;
  }

  private startHaze(parent: THREE.Scene, origin: THREE.Vector3, direction: THREE.Vector3): void {
    this.hazeOrigin = origin.clone();
    this.hazeDirection.copy(direction).setY(0);
    if (this.hazeDirection.lengthSq() < 1e-4) this.hazeDirection.set(-1, 0, 0);
    this.hazeDirection.normalize();
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(205,238,255,0.72)');
      gradient.addColorStop(0.45, 'rgba(175,223,255,0.30)');
      gradient.addColorStop(1, 'rgba(160,215,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.hazeMist = texture;
    const side = new THREE.Vector3(-this.hazeDirection.z, 0, this.hazeDirection.x);
    for (let i = 0; i < 18; i += 1) {
      const mat = new THREE.SpriteMaterial({ map: texture, color: 0xcce9ff, transparent: true, opacity: 0, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 3;
      parent.add(sprite);
      this.puffs.push({
        sprite,
        mat,
        phase: i * 0.085,
        side: side.x * (i % 2 === 0 ? 1 : -1) * ((i % 5) * 0.035),
        rise: 0.015 + (i % 4) * 0.012,
      });
    }
  }

  step(dt: number, reduced: boolean): void {
    if (!this.active && this.puffs.length === 0) return;
    this.elapsed += dt;
    const t = this.elapsed;

    if (!reduced) {
      // 1 · quad-by-quad colour sweep (exactly as the prototype).
      if (t < POWER_ON_LOGO_AT) {
        for (const [i, p] of this.panels.entries()) {
          const on = ease((t - p.delay) / 0.22);
          p.mat.color.setHex(0x080d20).lerp(SWEEP_COLOURS[i % SWEEP_COLOURS.length], 0.85 * on);
        }
      } else if (!this.logoSettled) {
        // 2 · the wall resolves into the supplied Cockney Entertainment logo.
        const k = ease((t - POWER_ON_LOGO_AT) / 0.50);
        for (const p of this.panels) {
          if (p.logoPlane && !p.logoOn) {
            p.logoPlane.visible = true;
            p.logoOn = true;
          }
          if (p.logoMat) p.logoMat.opacity = k;
          p.mat.color.setRGB(0.02, 0.02, 0.04);
        }
        if (k >= 1) this.logoSettled = true;
      }

      // 3 · steady blue wash and warm blinder. They ramp in under the sweep,
      // then hold; no strobe, no continuous colour cycling on the finished wall.
      for (const lamp of this.lamps) {
        const on = ease((t - 0.62) / 0.45);
        lamp.mat.color.copy(lamp.colour).multiplyScalar(0.10 + 0.90 * on);
      }
      for (const [i, b] of this.beams.entries()) {
        const colour = b.kind === 'blinder' ? BLINDER_WARM : WASH_BLUE;
        b.mat.uniforms.tint.value.copy(colour);
        if (b.kind === 'blinder') {
          // Warm blinder faces the audience, low and steady.
          this.dir.set(i % 2 === 0 ? -0.08 : 0.08, -0.32, 1).applyQuaternion(b.facing).normalize();
        } else {
          // Wide blue wash sweeps to centre and settles on the front floor.
          const sweep = ease((t - 0.67) / 2.0);
          const s = i % 2 === 0 ? 1 : -1;
          this.dir.set(s * (-0.62 + 1.24 * sweep), -0.36, 1).applyQuaternion(b.facing).normalize();
        }
        this.dir.y = Math.min(this.dir.y, -0.19);
        this.dir.normalize();
        const length = THREE.MathUtils.clamp((b.origin.y - 0.08) / -this.dir.y, 0.04, 6.5);
        b.cone.quaternion.setFromUnitVectors(this.down, this.dir);
        b.cone.scale.setScalar(length);
        b.mat.uniforms.alpha.value = (b.kind === 'blinder' ? 0.16 : 0.21) * ease((t - 0.62 - i * 0.08) / 0.45);
      }

      // 4 · low-lying mist, every puff born at the hazer's actual nozzle.
      if (this.hazeOrigin) {
        const sideX = -this.hazeDirection.z;
        const sideZ = this.hazeDirection.x;
        const age = t - POWER_ON_HAZE_AT;
        for (const puff of this.puffs) {
          const local = age - puff.phase;
          if (local < 0 || local > 3.4) {
            puff.sprite.visible = false;
            continue;
          }
          const p = local / 3.4;
          const spread = 0.05 + p * 2.35;
          const sway = Math.sin(p * 5.5 + puff.phase) * 0.17 * p;
          puff.sprite.visible = true;
          puff.sprite.position.set(
            this.hazeOrigin.x + this.hazeDirection.x * spread + sideX * (puff.side + sway),
            this.hazeOrigin.y + puff.rise + p * 0.16 - p * p * 0.13,
            this.hazeOrigin.z + this.hazeDirection.z * spread + sideZ * (puff.side + sway),
          );
          const scale = 0.34 + p * 1.25;
          puff.sprite.scale.setScalar(scale);
          puff.mat.opacity = 0.30 * Math.sin(Math.PI * Math.min(1, p * 1.15)) * Math.min(1, local / 0.25);
        }
      }
    }

    if (t >= POWER_ON_SECONDS) this.stop();
  }

  stop(): void {
    for (const p of this.panels) {
      p.mesh.material = p.previous;
      p.mat.dispose();
      p.logoPlane?.removeFromParent();
      (p.logoPlane?.geometry as THREE.BufferGeometry | undefined)?.dispose();
      p.logoMat?.dispose();
      p.logo?.dispose();
    }
    this.panels = [];
    for (const l of this.lamps) {
      l.mesh.material = l.previous;
      l.mat.dispose();
    }
    this.lamps = [];
    for (const b of this.beams) {
      b.cone.removeFromParent();
      b.mat.dispose();
    }
    this.beams = [];
    for (const p of this.puffs) {
      p.sprite.removeFromParent();
      p.mat.dispose();
    }
    this.puffs = [];
    this.hazeMist?.dispose();
    this.hazeMist = null;
    this.hazeOrigin = null;
    this.hazeDirection.set(0, 0, 0);
    this.cone?.dispose();
    this.cone = null;
    this.elapsed = 0;
    this.logoSettled = false;
  }
}
