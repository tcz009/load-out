/**
 * Handover GLB templates for Blueprint Studio. Loaded once, after the lazy
 * Truss Master chunk opens; the procedural scene remains the fallback if a
 * file is missing, so building can never be blocked by kit art.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {pitVariant} from '../barrier/pit-placement';
import { KIT_MODEL_URLS, type KitModelId } from './kit-bench';
import { FESTIVAL_MODEL_URLS } from '../festival/festival-kit';

const templates = new Map<KitModelId, THREE.Group>();
// Shared read-only lookup for the game's equipment renderer (no GLTFLoader import there).
(globalThis as any).__loadoutKitModels = templates;
let pending: Promise<void> | null = null;
const inFlight = new Map<KitModelId, Promise<void>>();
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
const PA_ART = new Set(['pa-flown-array-box','pa-flying-frame','pa-ground-sub','pa-front-fill','pa-stack-adapter']);

/** Consolidate many small authored screws/latches into material groups for
 * mobile rendering. Keep animated face geometry independent of cabinet bodies. */
function compactCabinet(root:THREE.Group):void{
  root.updateMatrixWorld(true);
  const inv=root.matrixWorld.clone().invert();
  const buckets=new Map<string,{material:THREE.Material;face:boolean;parts:THREE.BufferGeometry[]}>();
  let safe=true;
  root.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    if(Array.isArray(o.material)||o instanceof THREE.SkinnedMesh){safe=false;return;}
    const face=!!o.userData.kitLedFace;
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const key=o.material.uuid+':'+face+':'+Object.keys(geo.attributes).sort().join(',');
    let bucket=buckets.get(key);
    if(!bucket){bucket={material:o.material,face,parts:[]};buckets.set(key,bucket);}
    bucket.parts.push(geo);
  });
  if(!safe){for(const b of buckets.values())b.parts.forEach(g=>g.dispose());return;}
  const meshes:THREE.Mesh[]=[];
  for(const bucket of buckets.values()){
    const merged=mergeGeometries(bucket.parts,false);
    bucket.parts.forEach(g=>g.dispose());
    if(!merged){meshes.forEach(m=>m.geometry.dispose());return;}
    const m=new THREE.Mesh(merged,bucket.material);m.userData.kitLedFace=bucket.face;meshes.push(m);
  }
  root.clear();root.add(...meshes);
}

/** Subtle perforated metal grille instead of the original flat grille bars. */
function detailPaCabinet(id:string,root:THREE.Group):void{
  if(!['pa-flown-array-box','pa-ground-sub','pa-front-fill'].includes(id))return;
  const b=new THREE.Box3().setFromObject(root),size=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
  const inv=root.matrixWorld.clone().invert();
  const put=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,rotateX=0)=>{
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.x=rotateX;m.updateMatrix();m.matrix.premultiply(inv);m.matrix.decompose(m.position,m.quaternion,m.scale);root.add(m);
  };
  const frame=new THREE.MeshStandardMaterial({color:0x20262a,roughness:.74});
  const dark=new THREE.MeshStandardMaterial({color:0x080c0f,roughness:.8});
  const alloy=new THREE.MeshStandardMaterial({color:0x849096,roughness:.38,metalness:.7});
  const px=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const stagger=(Math.floor(y/8)%2)*4,dx=((x+stagger)%8)-3.5,dy=(y%8)-3.5,r=Math.hypot(dx,dy);
    const i=(y*64+x)*4,v=r<2.65?5:r<3.1?40:81;px[i]=v;px[i+1]=v+3;px[i+2]=v+5;px[i+3]=255;
  }
  const tex=new THREE.DataTexture(px,64,64);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(Math.max(2,size.x*7.5),Math.max(2,size.y*7.5));tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  const grille=new THREE.MeshStandardMaterial({map:tex,color:0xb9bec2,roughness:.73,metalness:.34});
  const gw=size.x*.83,gh=size.y*.74,z=b.max.z+.002;
  put(new RoundedBoxGeometry(gw+.014,gh+.014,.012,2,.005),frame,c.x,c.y,z);
  put(new THREE.PlaneGeometry(gw,gh),grille,c.x,c.y,z+.008);
  for(const x of [-gw*.47,gw*.47])for(const y of [-gh*.45,gh*.45])put(new THREE.SphereGeometry(.005,8,6),alloy,c.x+x,c.y+y,z+.01);
  // Visible recessed handles, rigging plates and locking pins.
  for(const side of [-1,1]){
    const x=c.x+side*(size.x/2+.002);
    put(new RoundedBoxGeometry(.016,size.y*.30,size.z*.40,2,.006),dark,x,c.y,c.z);
    put(new RoundedBoxGeometry(.018,.028,size.z*.25,2,.005),frame,x+side*.01,c.y,c.z);
    if(id==='pa-flown-array-box'){
      const rigY=b.max.y-.245;
      put(new RoundedBoxGeometry(.018,.48,.12,2,.006),frame,x,rigY,b.min.z+.09);
      for(const y of [b.max.y-.035,b.max.y-.21,b.max.y-.44]){
        const pinGeo=new THREE.CylinderGeometry(.012,.012,.026,12);pinGeo.rotateZ(Math.PI/2);
        put(pinGeo,alloy,x+side*.013,y,b.min.z+.09);
      }
    }
  }
  // Rear inset connector plate and two visible input connectors (visual only).
  const back=b.min.z-.003;
  put(new RoundedBoxGeometry(size.x*.32,size.y*.30,.014,2,.004),frame,c.x,c.y,back);
  for(const x of [-size.x*.065,size.x*.065]){
    put(new THREE.CylinderGeometry(.022,.022,.012,14),alloy,c.x+x,c.y,back-.012,Math.PI/2);
    put(new THREE.CylinderGeometry(.013,.013,.013,12),dark,c.x+x,c.y,back-.018,Math.PI/2);
  }
}

/** Fit authored cabinet art to the original grid; the existing stock and sockets
 * are authoritative. Panel front remains +Z, top-left is the placement anchor. */
export function fitScreenPaArt(id:string,root:THREE.Group):void{
  const led=id==='led-cabinet-500'||id==='led-cabinet-1000';
  if(!led&&!PA_ART.has(id))return;
  const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3());
  if(box.isEmpty()||Math.min(size.x,size.y,size.z)<=0)return;
  if(led){
    const h=id==='led-cabinet-1000'?1:.5;
    // Leave a millimetre seam, preserving the actual back handles and connectors.
    root.scale.set((.5-.004)/size.x,(h-.003)/size.y,1);
    const b=new THREE.Box3().setFromObject(root);
    root.position.x+=.002-b.min.x;
    root.position.y+=-.0015-b.max.y;
    // Of the supplied materials, the LED face is the textured pixel mesh.
    root.traverse(o=>{
      if(o instanceof THREE.Mesh&&!Array.isArray(o.material)&&'map' in o.material&&o.material.map)o.userData.kitLedFace=true;
    });
    root.updateMatrixWorld(true);
    compactCabinet(root);
    return;
  }
  // Fit each unit to its visual seat. Leave all logical socket offsets unchanged.
  const dims:Record<string,[number,number,number]>={'pa-flown-array-box':[.86,.43,.46],'pa-ground-sub':[.58,.49,.58],'pa-flying-frame':[.88,.13,.51],'pa-front-fill':[.45,.22,.29],'pa-stack-adapter':[.88,.18,.58]};
  const t=dims[id];
  root.scale.set(t[0]/size.x,t[1]/size.y,t[2]/size.z);
  const b=new THREE.Box3().setFromObject(root),center=b.getCenter(new THREE.Vector3());
  root.position.x-=center.x;root.position.z-=center.z;
  root.position.y-=id==='pa-ground-sub'||id==='pa-stack-adapter'?b.min.y:b.max.y;
  root.updateMatrixWorld(true);
  // A flying frame's virtual lower seat is 0.5 m below its attachment. Show
  // the four actual-style hanging links instead of leaving a floating cabinet.
  if(id==='pa-flying-frame'||id==='pa-stack-adapter'){
    const steel=new THREE.MeshStandardMaterial({color:0x41494f,roughness:.42,metalness:.65});
    const pin=new THREE.MeshStandardMaterial({color:0xb8c0c5,roughness:.32,metalness:.65});
    const black=new THREE.MeshStandardMaterial({color:0x13191d,roughness:.72});
    const inv=root.matrixWorld.clone().invert();
    const attach=(g:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number)=>{
      const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.updateMatrix();m.matrix.premultiply(inv);m.matrix.decompose(m.position,m.quaternion,m.scale);root.add(m);
    };
    const flying=id==='pa-flying-frame';
    const y=flying?-.31:.325;
    for(const x of [-.36,.36]){
      // Paired side rigging plates, not four thin table legs.
      attach(new RoundedBoxGeometry(.024,.34,.14,2,.009),steel,x,y,0);
      for(const dy of [-.13,0,.13]){
        const g=new THREE.CylinderGeometry(.019,.019,.035,12);g.rotateZ(Math.PI/2);attach(g,pin,x,y+dy,0);
        const h=new THREE.CylinderGeometry(.008,.008,.037,10);h.rotateZ(Math.PI/2);attach(h,black,x,y+dy,0);
      }
      if(!flying)attach(new RoundedBoxGeometry(.12,.035,.42,2,.007),steel,x,.482,0);
    }
    if(flying){
      // Small central lift eye conveys the purpose of the flying frame.
      const eye=new THREE.TorusGeometry(.043,.009,8,18);attach(eye,pin,0,-.026,0);
    }else{
      for(const z of [-.18,.18])attach(new RoundedBoxGeometry(.75,.035,.033,2,.006),steel,0,.46,z);
    }
  }
  root.updateMatrixWorld(true);
  detailPaCabinet(id,root);
  compactCabinet(root);
}

export function fitRigArt(id:string,root:THREE.Group):void {
  // The 1m LED cabinet has 28 repeated hardware nodes; combine unchanged meshes
  // by original material before the room Blueprint clones a full multi-row wall.
  if(id==='festival-led-outdoor'){compactCabinet(root);return;}
  if(id==='safety-clip'){root.position.set(.135,0,.135);return;}
  if (!RIG_ART_IDS.has(id)) {fitScreenPaArt(id,root);return;}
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

const MODEL_ENTRIES = new Map<KitModelId, string>([
  ...Object.entries(KIT_MODEL_URLS), ...Object.entries(FESTIVAL_MODEL_URLS),
].filter(([id]) => !id.endsWith('-case-open') && !id.endsWith('-rack-open') && !id.endsWith('-trunk-open')) as [KitModelId, string][]);

function loadTemplate(id: KitModelId, loader: GLTFLoader): Promise<void> {
  if (templates.has(id)) return Promise.resolve();
  const existing = inFlight.get(id);
  if (existing) return existing;
  const url = MODEL_ENTRIES.get(id);
  if (!url) return Promise.resolve();
  const task = (async () => {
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
  })().finally(() => inFlight.delete(id));
  inFlight.set(id, task);
  return task;
}

/** Only load the inventory needed by the current job; Blueprint Studio can
 * request the legacy catalogue. Heavy v3 art is loaded only when explicitly needed. Small batches avoid swamping mobile browsers
 * with concurrent GLB downloads and mesh decoding. */
export function loadKitModels(ids?: readonly string[]): Promise<void> {
  if (!ids && pending) return pending;
  const selected = [...new Set(ids ?? [...MODEL_ENTRIES.keys()].filter(id=>!id.startsWith('v3-')&&!pitVariant(id)&&!id.startsWith('prolight-')&&!id.startsWith('medical-')&&!id.startsWith('security-')&&!id.startsWith('entry-')&&!id.startsWith('fair-')&&!id.startsWith('touring-')))] as KitModelId[];
  const work = (async () => {
    const loader = new GLTFLoader();
    for (let i = 0; i < selected.length; i += 6) {
      await Promise.all(selected.slice(i, i + 6).map(id => loadTemplate(id, loader)));
    }
    if (!ids) ready = true;
  })();
  if (!ids) pending = work;
  return work;
}

export function resetKitModelsForTests(): void {
  templates.clear();
  inFlight.clear();
  pending = null;
  ready = false;
}
