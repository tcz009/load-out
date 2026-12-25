import * as T from 'three';
import {trainingKitArt} from './training-kit-art';
import {makeMojoCrew} from './mojo-crew-actor';
import {attachSoloKit,SOLOCARRY} from './solo-carry';
import {kitModel} from '../truss/kit-models';
import {PedestrianActors} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {FESTIVAL_ENTRY_QUEUE_LINES,FESTIVAL_ENTRY_QUEUE_WIDTH,FESTIVAL_VEHICLE_GATE} from './working-site-access-plan';
import {CAPSTONE_FAMILIES,capstoneCurrent,type CapstoneState} from './capstone-plan';
/** Original game-only zones, deliberately away from the existing plant routes. */
type Piece=T.Group;
type Batch={pieces:Piece[];focus:T.Vector3};
export type CapstoneMotion={family:number;batch:number;reverse:boolean;elapsed:number;duration:number};
export const CAPSTONE_ART=['review-chapter-8','review-met-barrier','steelshield-panel-high','pedestrian-barrier-stillage','heras-stillage','review-met-stillage'] as const;
function cloneKit(id:typeof CAPSTONE_ART[number],w:number){const m=kitModel(id);if(!m)throw Error('Missing capstone game model '+id);const clone=m.clone(true),bounds=new T.Box3().setFromObject(clone),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());clone.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));const root=new T.Group();root.add(clone);root.scale.setScalar(w/Math.max(.01,size.x));root.userData.sharedWorkingKit=true;return root;}
export class CapstonePeriphery{
 private walkers=new PedestrianActors();private lastTime=0;private groups:Batch[][]=CAPSTONE_FAMILIES.map(()=>[]);private crew=makeMojoCrew();private matrix=new T.Matrix4();private readonly totalShield:number;private stocks:T.Group[]=[];private carried:T.Group[]=[];private instances:T.InstancedMesh[][]=CAPSTONE_FAMILIES.map(()=>[]);private visiblePieces=CAPSTONE_FAMILIES.map(()=>0);private ownedTraining:T.Group[]=[];
 constructor(private scene:T.Scene,private steel:T.InstancedMesh[]){this.totalShield=steel[0]?.count??0;
  for(let b=0;b<4;b++)this.groups[0].push({pieces:[],focus:this.steelPoint(b,0)});
  const ped=trainingKitArt('ped',2.25),heras=trainingKitArt('heras',3),foot=trainingKitArt('foot',.74),chapter=cloneKit('review-chapter-8',2.25),met=cloneKit('review-met-barrier',2.25);
  this.ownedTraining=[ped,heras,foot];
  const line=(family:number,count:number,x:number,z:number,axis:'x'|'z',width:number,template:T.Group,bases=false)=>{const pieces:T.Group[]=[];for(let n=0;n<count;n++){const g=new T.Group();g.rotation.y=axis==='x'?0:Math.PI/2;g.position.set(x+(axis==='x'?n*width:0),0,z+(axis==='z'?n*width:0));g.updateMatrix();pieces.push(g);}this.groups[family].push({pieces,focus:pieces[Math.floor(count/2)].position.clone()});};
  for(let b=0;b<3;b++)line(1,3,-43,-21+b*6,'x',3,heras,true);
  for(let b=0;b<3;b++)line(2,3,-9+b*8,30.5,'x',2.25,chapter);
  for(let b=0;b<3;b++)line(3,3,29.5,-10+b*8,'z',2.25,met);
  for(const lane of FESTIVAL_ENTRY_QUEUE_LINES)line(4,4,lane.x,lane.z,'x',FESTIVAL_ENTRY_QUEUE_WIDTH,ped);
  const herasWithFeet=new T.Group();herasWithFeet.add(heras.clone(true));for(const x of [-1.5,1.5]){const f=foot.clone(true);f.position.x=x;herasWithFeet.add(f);}for(const [idx,template] of [herasWithFeet,chapter,met,ped].entries()){const family=idx+1,positions=this.groups[family].flatMap(b=>b.pieces);template.updateMatrixWorld(true);template.traverse(o=>{if(!(o instanceof T.Mesh))return;const inst=new T.InstancedMesh(o.geometry,o.material,positions.length),matrix=new T.Matrix4();positions.forEach((p,i)=>inst.setMatrixAt(i,matrix.multiplyMatrices(p.matrix,o.matrixWorld)));inst.count=0;inst.instanceMatrix.needsUpdate=true;inst.castShadow=true;inst.receiveShadow=true;inst.userData.sharedWorkingKit=true;inst.frustumCulled=false;scene.add(inst);this.instances[family].push(inst);});}
  this.stocks=[cloneKit('steelshield-panel-high',2.4),cloneKit('heras-stillage',3),chapter.clone(true),cloneKit('review-met-stillage',2.4),cloneKit('pedestrian-barrier-stillage',2.4)];this.carried=[cloneKit('steelshield-panel-high',2.4),heras.clone(true),chapter.clone(true),met.clone(true),ped.clone(true)];this.carried[1].userData.sharedWorkingKit=true;this.carried[4].userData.sharedWorkingKit=true;for(const g of [...this.stocks,...this.carried]){g.visible=false;scene.add(g);}this.crew.actors.forEach(a=>{a.root.visible=false;scene.add(a.root);});
 }
 private steelPoint(batch:number,progress:number){const mesh=this.steel[0];if(!mesh||!this.totalShield)return new T.Vector3(-40,0,36);const start=Math.floor(batch*this.totalShield/4),end=Math.max(start,Math.ceil((batch+1)*this.totalShield/4)-1);mesh.getMatrixAt(Math.min(this.totalShield-1,Math.floor(start+(end-start)*progress)),this.matrix);const v=new T.Vector3().setFromMatrixPosition(this.matrix);v.y=0;return v;}
 focus(family:number,batch:number,progress=.5){if(family===0){const p=this.steelPoint(batch,progress);if(batch===0){const gate=new T.Vector3(FESTIVAL_VEHICLE_GATE.x,0,FESTIVAL_VEHICLE_GATE.z);return p.lerp(gate,T.MathUtils.clamp((progress-.45)/.2,0,1));}return p;}const g=this.groups[family]?.[batch];if(!g)return new T.Vector3(0,0,25);return g.pieces[0].position.clone().lerp(g.pieces[g.pieces.length-1].position,progress);}
 update(s:CapstoneState,motion:CapstoneMotion|null,time:number){const dt=Math.max(.01,Math.min(.12,time-this.lastTime));this.lastTime=time;const steps=[...s.installed],active=capstoneCurrent(s);this.stocks.forEach((g,i)=>{g.visible=i===active&&(s.phase==='getout'||s.step==='crew'||s.step==='fit'||s.step==='inspect');if(g.visible){const batch=Math.min(CAPSTONE_FAMILIES[i].batches-1,Math.max(0,s.phase==='getout'||s.step==='inspect'?s.installed[i]-1:s.installed[i]));g.position.copy(this.focus(i,batch,.5)).add(new T.Vector3(0,0,2.8));}});this.carried.forEach(g=>g.visible=false);
  if(motion){const u=Math.max(0,Math.min(1,motion.elapsed/motion.duration));steps[motion.family]+=motion.reverse?-u:u;const lane=this.focus(motion.family,motion.batch,motion.reverse?1-u:u),stock=lane.clone().add(new T.Vector3(0,0,2.8)),travel=motion.reverse?u:1-u,pos=lane.clone().lerp(stock,travel);const moving=this.carried[motion.family];moving.visible=!(motion.family===0&&motion.batch===0&&(motion.reverse?u<.35:u>.65));
   const family=CAPSTONE_FAMILIES[motion.family],solo=family.id==='met'||family.id==='heras';
   if(solo){
    const a=this.crew.actors[0],yaw=family.id==='met'?Math.PI/2:0,profile=SOLOCARRY[family.id],desired=pos.clone().add(new T.Vector3(Math.sin(yaw)*.4,0,Math.cos(yaw)*.4));
    this.walkers.move(a.root,desired,this.getPedestrianSolids(motion.family,motion.batch),dt*12,!a.root.visible);a.root.visible=true;this.crew.actors[1].root.visible=false;a.root.rotation.y=yaw+Math.PI;
    a.pose(time*5,true,.1,1,profile.height+profile.lift*Math.sin(Math.PI*u));
    // The representative moving game panel is attached to actual hands;
    // a blocked walker cannot leave a detached panel advancing alone.
    attachSoloKit(moving,a.hands,yaw,profile.height);
   }else{moving.position.copy(pos);moving.position.y=.18+.3*Math.sin(Math.PI*u);moving.rotation.y=0;this.crew.actors.forEach((a,i)=>{const visible=i<family.crew;if(visible)this.walkers.move(a.root,pos.clone().add(new T.Vector3(i?.8:-.8,0,1.0)),this.getPedestrianSolids(motion.family,motion.batch),dt*12,!a.root.visible);a.root.visible=visible;a.root.rotation.y=Math.PI;a.pose(time*5,true,.1,.8,.85);});}}else this.crew.actors.forEach(a=>a.root.visible=false);
  for(const mesh of this.steel)mesh.count=Math.max(0,Math.min(this.totalShield,Math.round(this.totalShield*steps[0]/CAPSTONE_FAMILIES[0].batches)));
  for(let f=1;f<this.groups.length;f++){const count=this.groups[f].reduce((n,b,i)=>n+Math.round(T.MathUtils.clamp(steps[f]-i,0,1)*b.pieces.length),0);this.visiblePieces[f]=count;for(const inst of this.instances[f])inst.count=count;}
 }
 getPedestrianSolids(skipFamily?:number,skipBatch?:number):PedestrianSolid[]{
  // SteelShield is registered by the owning site from its actual transforms.
  const boxes:PedestrianSolid[]=[];
  for(let family=1;family<this.groups.length;family++){let remaining=this.visiblePieces[family];
   for(const [batch,b] of this.groups[family].entries())for(const [i,p] of b.pieces.entries()){if(remaining--<=0)break;if(family===skipFamily&&batch===skipBatch)continue;boxes.push({id:'outer-'+family+'-'+batch+'-'+i,x:p.position.x,z:p.position.z,halfX:family===1?1.5:1.125,halfZ:family===4?.31:.12,yaw:p.rotation.y});}}
  return boxes;
 }
 visible(family:number){return family===0?(this.steel[0]?.count??0):this.visiblePieces[family];}
 dispose(){this.crew.dispose();for(const inst of this.instances.flat())inst.dispose();const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();for(const root of this.ownedTraining)root.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}
}
