/**
 * Handover GLB templates for Blueprint Studio. Loaded once, after the lazy
 * Truss Master chunk opens; the procedural scene remains the fallback if a
 * file is missing, so building can never be blocked by kit art.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { KIT_MODEL_URLS, type KitModelId } from './kit-bench';
import { FESTIVAL_MODEL_URLS } from '../festival/festival-kit';

const templates = new Map<KitModelId, THREE.Group>();
// Shared read-only lookup for the game's equipment renderer (no GLTFLoader import there).
(globalThis as any).__loadoutKitModels = templates;
let pending: Promise<void> | null = null;
let ready = false;

/** Normalize every handover model to a bottom-centre footprint origin in metres. */
const NORMALIZE: Partial<Record<KitModelId, { scale: number; anchor: 'center' }>> = {
  'base-plate': { scale: 0.82, anchor: 'center' },
  'low-deck-top': { scale: 1, anchor: 'center' },
  'short-deck-leg': { scale: 1, anchor: 'center' },
  'boom-mic-stand': { scale: 1, anchor: 'center' },
  'mojo-front-barrier': { scale: 1, anchor: 'center' },
  'stage-hazer': { scale: 1, anchor: 'center' },
};

/** Nozzle centre in the normalized hazer template's local space (metres). */
export const HAZER_NOZZLE_LOCAL: readonly [number, number, number] = [-0.219, 0.176, 0.006];

/** The supplied artwork was previously disconnected from actual Blueprint IDs.
 * Its fixture mount is top-centred, never the source model's arbitrary origin.
 * Preserve model proportions; special motor offset aligns the real upper hook. */
const RIG_ART_IDS = new Set<string>(['rig-chain-motor','light-par','light-beam','light-moving-wash','light-moving-profile','light-led-batten','light-audience-blinder']);
/** Upgrade earlier low-poly fixture housings while keeping the supplied optical
 * components, yokes and lens geometry. Details are included in actual gameplay. */
function detailFixture(id:string,root:THREE.Group):void{
 if(!id.startsWith('light-')||root.userData.detailApplied)return;
 root.userData.detailApplied=true;
 const base:THREE.Mesh[]=[];root.traverse(o=>{if(o instanceof THREE.Mesh)base.push(o);});
 const shell=base[0];if(!shell)return;
 shell.geometry.computeBoundingBox();const box=shell.geometry.boundingBox!;
 const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(size.x>0&&size.y>0&&size.z>0){
   const r=Math.min(size.x,size.y,size.z)*.12;
   const rounded=new RoundedBoxGeometry(size.x,size.y,size.z,3,r);rounded.translate(center.x,center.y,center.z);
   shell.geometry.dispose();shell.geometry=rounded;
 }
 const matte=new THREE.MeshStandardMaterial({color:0x171d23,roughness:.56,metalness:.22});
 const steel=new THREE.MeshStandardMaterial({color:0x85939c,roughness:.34,metalness:.62});
 const inset=new THREE.MeshStandardMaterial({color:0x080d12,roughness:.82});
 const screen=new THREE.MeshStandardMaterial({color:0x2a5966,roughness:.42});
 // Small fitted attachments in the shell's coordinates follow its actual transform.
 const add=(geometry:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number)=>{const m=new THREE.Mesh(geometry,mat);m.position.set(center.x+x,center.y+y,center.z+z);shell.add(m);return m;};
 const half=size.clone().multiplyScalar(.5),s=Math.min(size.x,size.y,size.z);
 if(s>0.015){
  for(const x of [-half.x*.75,half.x*.75])for(const y of [-half.y*.65,half.y*.65]){
    const bolt=add(new THREE.CylinderGeometry(s*.055,s*.055,s*.035,10),steel,x,y,half.z+s*.015);bolt.rotation.x=Math.PI/2;
  }
  // Socket panel and ventilator slots on the rear face.
  const ventW=Math.max(.005,half.x*.6),ventH=Math.max(.002,s*.035);
  for(let j=-2;j<=2;j++)add(new RoundedBoxGeometry(ventW,ventH,s*.025,1,ventH*.2),inset,0,j*ventH*2.2,-half.z-s*.012);
  if(id==='light-beam'||id==='light-moving-profile'||id==='light-moving-wash'){
    add(new RoundedBoxGeometry(half.x*.63,half.y*.80,s*.045,2,s*.012),matte,-half.x*.36,0,half.z+s*.026);
    add(new RoundedBoxGeometry(half.x*.39,half.y*.39,s*.014,1,s*.003),screen,-half.x*.36,0,half.z+s*.053);
    for(let i=0;i<3;i++){const m=add(new THREE.CylinderGeometry(s*.045,s*.045,s*.025,10),steel,half.x*.32+i*s*.13,0,half.z+s*.018);m.rotation.x=Math.PI/2;}
  }
 }
}
export function fitRigArt(id:string,root:THREE.Group):void {
  if (!RIG_ART_IDS.has(id)) return;
  detailFixture(id,root);
  if(id==='light-par'||id==='light-led-batten')root.rotation.z=Math.PI;
  root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(root);
  if(box.isEmpty())return;
  const center=box.getCenter(new THREE.Vector3());
  root.position.x-=id === 'rig-chain-motor' ? .063 : center.x;
  root.position.z-=id==='rig-chain-motor'?0:center.z;
  root.position.y-=box.max.y;
  root.updateMatrixWorld(true);
  if(id.startsWith('light-'))root.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    if(mats.some(m=>m instanceof THREE.MeshStandardMaterial&&m.emissive.getHex()!==0))o.userData.kitLens=true;
  });
}

export function kitModel(id: KitModelId): THREE.Group | undefined {
  return templates.get(id);
}

export function kitModelsReady(): boolean {
  return ready;
}

export function kitModelIds(): KitModelId[] {
  return Object.keys(KIT_MODEL_URLS) as KitModelId[];
}

export function loadKitModels(): Promise<void> {
  if (pending) return pending;
  pending = (async () => {
    const loader = new GLTFLoader();
    const entries = [...Object.entries(KIT_MODEL_URLS), ...Object.entries(FESTIVAL_MODEL_URLS)] as Array<[KitModelId, string]>;
    await Promise.all(entries.map(async ([id, url]) => {
      try {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene;
        root.name = `kit:${id}`;
        const dims = (NORMALIZE as Record<string, { scale: number; anchor: 'center' } | undefined>)[id];
        if (dims) {
          root.scale.multiplyScalar(dims.scale);
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          if (!box.isEmpty()) {
            const centre = box.getCenter(new THREE.Vector3());
            root.position.x -= centre.x;
            root.position.z -= centre.z;
            root.position.y -= box.min.y;
          }
        }
        fitRigArt(id,root);
        root.traverse((child) => {
          if (!(child as THREE.Mesh).isMesh) return;
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = false;
          mesh.frustumCulled = false;
        });
        templates.set(id, root);
      } catch (error) {
        console.warn(`Blueprint kit model unavailable: ${id}`, error);
      }
    }));
    ready = true;
  })();
  return pending;
}

export function resetKitModelsForTests(): void {
  templates.clear();
  pending = null;
  ready = false;
}
