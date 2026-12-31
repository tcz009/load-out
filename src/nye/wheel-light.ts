import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {loadPlantArt} from '../plant/native-plant';
import {podLabel} from './nye-state';
import {UNIT} from './wheelie-plan';
/** The light that goes in a pod: a big moving light and a strobe on a low wheeled platform, built by
 * scripts/bake-wheel-light.py. Close to the camera it is the full model, across the platform a plainer one,
 * and the one in the player's hands has its own wheels, castors and brakes that move. */
const NAMES=['wheel-pod-light','wheel-pod-light-far'] as const,NEAR=12,CLOSE=8,WHEEL=.058;
export type WheelLightArt=Readonly<{near:T.Object3D;far:T.Object3D}>;
export async function loadWheelLight():Promise<WheelLightArt>{const [near,far]=await Promise.all(NAMES.map(n=>loadPlantArt(PUBLIC_BASE_URL+'assets/festival-kit/models/'+n+'.glb')));for(const o of [near,far])o.updateMatrixWorld(true);return {near,far};}
const NOWHERE=new T.Matrix4().makeScale(0,0,0),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Drawn on some and not on others. */
const OWN=['Straps','Slack','Frame','Silver'],silver=(id:number)=>id%3===1;
/** Everything of one material in one piece. */
function melt(root:T.Object3D,only=(name:string)=>!OWN.includes(name)):{geometry:T.BufferGeometry;material:T.MeshStandardMaterial}[]{
 const by=new Map<string,{material:T.MeshStandardMaterial;parts:T.BufferGeometry[]}>();root.updateMatrixWorld(true);
 root.traverse(o=>{if(!(o instanceof T.Mesh)||!only(o.name))return;const m=o.material as T.MeshStandardMaterial,e=by.get(m.name)??{material:m,parts:[]},g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);e.parts.push(g.applyMatrix4(o.matrixWorld));by.set(m.name,e);});
 return [...by.values()].map(({material,parts})=>({material,geometry:mergeGeometries(parts)!}));
}
/** White cards with the pod each light belongs in: on the front edge, and flat behind the box under the eyes of whoever pushes it. */
function cards(count:number){
 const W=4,H=Math.ceil(count/W),c=document.createElement('canvas');c.width=1024;c.height=H*96;const x=c.getContext('2d')!;x.fillStyle='#f3f3ee';x.fillRect(0,0,c.width,c.height);x.fillStyle='#15171a';x.textAlign='center';x.textBaseline='middle';
 for(let i=0;i<count;i++){const u=(i%W)*256,v=Math.floor(i/W)*96;x.font='900 54px system-ui';x.fillText('POD '+podLabel(i),u+104,v+50);/* GUESS: what the arrow on the real ones is for. Here it points into the pod. */x.fillRect(u+206,v+34,9,38);x.beginPath();x.moveTo(u+190,v+42);x.lineTo(u+210.5,v+16);x.lineTo(u+231,v+42);x.fill();}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;const material=new T.MeshStandardMaterial({map,roughness:.6});
 material.onBeforeCompile=s=>{s.vertexShader='attribute vec2 cell;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=uv*vec2('+(1/W).toFixed(6)+','+(1/H).toFixed(6)+')+cell;');};
 const front=new T.PlaneGeometry(.186,.06).rotateX(-Math.PI/2).rotateY(Math.PI).translate(-.02,.3478,UNIT.l/2-.052),back=new T.PlaneGeometry(.23,.075).rotateX(-Math.PI/2).rotateY(Math.PI).translate(0,.3478,.075-UNIT.l/2),geometry=mergeGeometries([front,back])!;
 const cell=new Float32Array(count*2);for(let i=0;i<count;i++)cell.set([(i%W)/W,1-(Math.floor(i/W)+1)/H],i*2);geometry.setAttribute('cell',new T.InstancedBufferAttribute(cell,2));
 const mesh=new T.InstancedMesh(geometry,material,count);mesh.receiveShadow=true;return mesh;
}
export class WheelLights{
 readonly group=new T.Group();private readonly near:T.InstancedMesh[];private readonly far:T.InstancedMesh[];private readonly cards:T.InstancedMesh;/** Straps on, and the same in a heap on the board. */private readonly on:T.InstancedMesh[];private readonly off:T.InstancedMesh[];private readonly bases:T.InstancedMesh[][];private readonly ownOn:T.Object3D;private readonly ownOff:T.Object3D;private readonly ownBase:T.Object3D[];private readonly own:T.Object3D;private readonly glass:T.MeshStandardMaterial[]=[];
 private readonly castors:{pivot:T.Object3D;wheel:T.Object3D;brake:T.Object3D;at:T.Vector3;was:T.Vector3;yaw:number}[]=[];private mine=-1;private brake=0;
 constructor(art:WheelLightArt,private readonly kits:readonly T.Object3D[],private readonly tied:ReadonlySet<number>=new Set()){
  const copies=(root:T.Object3D,count:number,only?:(name:string)=>boolean)=>melt(root,only).map(({geometry,material})=>{const m=new T.InstancedMesh(geometry,material,count);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=m.receiveShadow=material.name==='KitPaint';this.group.add(m);if(!this.glass.includes(material)&&material.name!=='KitPaint')this.glass.push(material);return m;});
  this.near=copies(art.near,NEAR);this.on=copies(art.near,NEAR,n=>n==='Straps');this.off=copies(art.near,NEAR,n=>n==='Slack');this.ownOn=art.near.getObjectByName('Straps')!;this.ownOff=art.near.getObjectByName('Slack')!;if(!this.ownOn||!this.ownOff)throw Error('The light’s straps have changed');this.bases=[copies(art.near,NEAR,n=>n==='Frame'),copies(art.near,NEAR,n=>n==='Silver'),copies(art.far,kits.length,n=>n==='Frame'),copies(art.far,kits.length,n=>n==='Silver')];this.ownBase=['Frame','Silver'].map(n=>art.near.getObjectByName(n)??new T.Object3D());this.far=copies(art.far,kits.length);this.cards=cards(kits.length);this.cards.frustumCulled=false;this.cards.instanceMatrix.setUsage(T.DynamicDrawUsage);this.group.add(this.cards);
  this.own=art.near;this.own.visible=false;this.group.add(this.own);this.own.traverse(o=>{if(!(o instanceof T.Mesh))return;const paint=(o.material as T.Material).name==='KitPaint';o.castShadow=o.receiveShadow=paint;});
  for(const k of ['FL','FR','BL','BR']){const pivot=this.own.getObjectByName('Castor_'+k),wheel=this.own.getObjectByName('Wheel_'+k),brake=this.own.getObjectByName('Brake_'+k);if(!pivot||!wheel||!brake)throw Error('The light’s castors have changed');this.castors.push({pivot,wheel,brake,at:pivot.position.clone(),was:V(NaN),yaw:pivot.rotation.y});}
 }
 /** How much of the show is coming out of it, 0 to 1. */
 glow(level:number){for(const m of this.glass){const warm=m.name==='StrobeWarm';m.emissive.setHex(warm?0xffb54a:0xffffff);m.emissiveIntensity=level*(m.name==='Lens'?1.6:.5);}}
 /** Where they all are now. `mine` is the one in the player's hands, or -1. */
 update(dt:number,eye:T.Vector3,mine:number){
  let n=0,f=0,t=0,l=0;const at=V(),b=[0,0,0,0],base=(q:number,m:T.Matrix4)=>{for(const o of this.bases[q])o.setMatrixAt(b[q],m);b[q]++;};
  this.kits.forEach((k,i)=>{
   k.updateMatrixWorld(true);this.cards.setMatrixAt(i,k.visible?k.matrixWorld:NOWHERE);if(!k.visible||i===mine)return;
   if(n<NEAR&&at.setFromMatrixPosition(k.matrixWorld).distanceTo(eye)<CLOSE){for(const m of this.near)m.setMatrixAt(n,k.matrixWorld);n++;base(silver(i)?1:0,k.matrixWorld);if(this.tied.has(i)){for(const m of this.on)m.setMatrixAt(t,k.matrixWorld);t++;}else{for(const m of this.off)m.setMatrixAt(l,k.matrixWorld);l++;}}else{for(const m of this.far)m.setMatrixAt(f,k.matrixWorld);f++;base(silver(i)?3:2,k.matrixWorld);}
  });
  for(const [list,count] of [[this.near,n],[this.on,t],[this.off,l],...this.bases.map((o,q)=>[o,b[q]] as const),[this.far,f],[[this.cards],this.kits.length]] as const)for(const m of list){m.count=count;m.visible=count>0;m.instanceMatrix.needsUpdate=true;}
  this.own.visible=mine>=0;this.ownOn.visible=this.tied.has(mine);this.ownOff.visible=!this.ownOn.visible;this.ownBase.forEach((o,q)=>{o.visible=silver(mine)===(q===1);});if(mine>=0)this.roll(dt,this.kits[mine],mine!==this.mine);this.mine=mine;
 }
 /** Castors swing round to trail the way they are pulled, and the wheels turn as far as they have gone. */
 private roll(dt:number,k:T.Object3D,fresh:boolean){
  this.own.position.copy(k.position);this.own.quaternion.copy(k.quaternion);this.own.updateMatrixWorld(true);let going=0;
  for(const c of this.castors){
   const now=this.own.localToWorld(c.at.clone()),d=now.clone().sub(c.was);if(fresh||!Number.isFinite(d.x)||d.length()>.5)d.set(0,0,0);c.was.copy(now);const far=Math.hypot(d.x,d.z),v=dt>0?far/dt:0;going=Math.max(going,v);
   if(v>.03){const to=Math.atan2(d.x,d.z)-k.rotation.y,by=Math.atan2(Math.sin(to-c.yaw),Math.cos(to-c.yaw));c.yaw+=by*Math.min(1,far*14);c.wheel.rotation.x+=far*Math.max(0,Math.cos(by))/WHEEL;}
   c.pivot.rotation.y=c.yaw;}
  this.brake+=((going>.02?0:1)-this.brake)*Math.min(1,dt*(going>.02?20:3));for(const c of this.castors)c.brake.rotation.x=this.brake*.3;
 }
}
