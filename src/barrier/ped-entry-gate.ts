import * as T from 'three';
import {tween,type CrewActor,type CrewWalk,type Script} from './section-carry';
import {ENTRY_WALK,entryWalk} from './ped-entry-carry';
import type {EntryPiece} from './ped-entry-plan';
import type {PedestrianSolid} from '../render/pedestrian-nav';
/** A line-up gate is put together where it stands (the owner, 1 January 2027).
 * What it comes apart into is a GUESS from our own model: the floor, the mesh side
 * with both leaves folded flat against it, and the handrail side. One person at each
 * end. Game movement only, not handling guidance. */
export const GATE_PARTS=['floor','mesh','rail'] as const;export type GatePart=typeof GATE_PARTS[number];
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** `x` is its middle across the gate, `grip` where hands take it, `up` how far it is lifted, `low` how far they bend for it. */
const PART:Record<GatePart,{x:number;grip:number;up:number;low:number;apart:number;aside:number;half:[number,number];/** how far from its middle each of them stands */end:number}>={
 floor:{x:.17,grip:.08,up:.58,low:.8,apart:.25,aside:0,half:[.34,1.14],end:1.54},
 mesh:{x:-.35,grip:.61,up:.14,low:.1,apart:.14,aside:-.38,half:[.2,1.13],end:1.52},
 rail:{x:.52,grip:.74,up:.14,low:.05,apart:.1,aside:.38,half:[.07,1.06],end:1.43}};
/** From its mark out to where the parts wait beyond the arch. */
export const GATE_AWAY=-5.1;
export const gatePartStock=(k:GatePart)=>V(PART[k].aside,0,GATE_AWAY);
/** The gate model, in the three parts it goes together from. Each keeps the whole gate's own frame. */
export function splitGate(art:T.Object3D):{root:T.Group;parts:Record<GatePart,T.Group>}{
 const root=new T.Group(),parts={floor:new T.Group(),mesh:new T.Group(),rail:new T.Group()};for(const k of GATE_PARTS)root.add(parts[k]);
 art.updateMatrixWorld(true);const meshes:T.Mesh[]=[],leaves:T.Object3D[]=[];
 art.traverse(o=>{let leaf=false;for(let p:T.Object3D|null=o;p;p=p.parent)if(/Leaf$/.test(p.name))leaf=true;if(/Leaf$/.test(o.name))leaves.push(o);else if(o instanceof T.Mesh&&!leaf)meshes.push(o);});
 for(const m of meshes){
  const geo=m.geometry as T.BufferGeometry,q=geo.attributes.position,n=q.count,up=Uint32Array.from({length:n},(_,i)=>i),find=(i:number)=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},at=new Map<string,number>(),p=new T.Vector3();
  for(let i=0;i<n;i++){const k=q.getX(i).toFixed(4)+','+q.getY(i).toFixed(4)+','+q.getZ(i).toFixed(4),j=at.get(k);if(j===undefined)at.set(k,i);else up[find(i)]=find(j);}
  const ix=geo.index,count=ix?ix.count:n,id=(i:number)=>ix?ix.getX(i):i;for(let i=0;i<count;i+=3){up[find(id(i))]=find(id(i+1));up[find(id(i+1))]=find(id(i+2));}
  const box=new Map<number,T.Box3>();for(let i=0;i<n;i++){const r=find(i);p.fromBufferAttribute(q,i).applyMatrix4(m.matrixWorld);let b=box.get(r);if(!b)box.set(r,b=new T.Box3());b.expandByPoint(p);}
  const which=(b:T.Box3):GatePart=>b.max.x<-.15?'mesh':b.min.x>.44?'rail':'floor',faces:Record<GatePart,number[]>={floor:[],mesh:[],rail:[]};
  for(let i=0;i<count;i+=3)faces[which(box.get(find(id(i)))!)].push(id(i),id(i+1),id(i+2));
  for(const k of GATE_PARTS){if(!faces[k].length)continue;const g=new T.BufferGeometry();for(const [name,a] of Object.entries(geo.attributes))g.setAttribute(name,a);g.setIndex(faces[k]);
   const piece=new T.Mesh(g,m.material);piece.name=m.name;piece.applyMatrix4(m.matrixWorld);piece.castShadow=piece.receiveShadow=true;parts[k].add(piece);}
 }
 for(const l of leaves)parts.mesh.attach(l);
 return {root,parts};
}
export const gatePartSolid=(id:string,k:GatePart,root:T.Object3D,part:T.Object3D):PedestrianSolid=>({id:id+'-'+k,x:root.position.x+part.position.x+PART[k].x,z:root.position.z+part.position.z,halfX:PART[k].half[0],halfZ:PART[k].half[1]});
export type GateBuildDeps={crew:readonly [CrewActor,CrewActor];gait:CrewWalk;piece:EntryPiece;root:T.Group;parts:Record<GatePart,T.Group>;home:boolean;
 /** everything solid but this gate's own parts and these two */solids:readonly PedestrianSolid[];
 move:(a:CrewActor,to:T.Vector3,solids:readonly PedestrianSolid[],budget:number)=>boolean;
 /** each part as it goes down */landed:(k:GatePart)=>void;};
/** Two things at once; over when both are. */
export function* both(a:Script,b:Script):Script{let p=a.next(),q=b.next();while(!p.done||!q.done){const dt=yield;if(!p.done)p=a.next(dt);if(!q.done)q=b.next(dt);}}
export function* gateBuild(d:GateBuildDeps):Script{
 const {crew,gait,root,parts,home}=d,order=home?[...GATE_PARTS].reverse():GATE_PARTS;
 const person=(i:number,skip:GatePart|null)=>({actor:crew[i],gait,move:(to:T.Vector3,q:readonly PedestrianSolid[],budget:number)=>{const o=crew[1-i].root.position;return d.move(crew[i],to,[...q,...GATE_PARTS.filter(k=>k!==skip).map(k=>gatePartSolid(d.piece.id,k,root,parts[k])),{id:'mate',x:o.x,z:o.z,halfX:.16,halfZ:.16}],budget);}});
 for(const k of order){
  const s=PART[k],part=parts[k],from=part.position.clone(),to=home?gatePartStock(k):V(0,0,0),hands=(h:number)=>[-1,1].map(e=>V(e*s.apart,h,.40)),spot=(i:number)=>V(root.position.x+part.position.x+s.x,0,root.position.z+part.position.z+(i?s.end:-s.end));
  // One at each end, facing each other over it.
  yield* both(entryWalk(person(0,null),spot(0),0,d.solids),entryWalk(person(1,null),spot(1),Math.PI,d.solids));
  const pose=(lift:number,take:number,low:number)=>{for(const [i,a] of crew.entries()){if(take===1)a.root.position.copy(spot(i));a.root.rotation.y=i?Math.PI:0;gait.pose(a,low,take,s.grip+lift,hands(s.grip+lift));}part.position.y=take===1?lift:0;};
  yield* tween(.3+.35*s.low,u=>pose(0,u===1?.999:u,s.low*u));yield* tween(.45+.35*s.low,u=>pose(s.up*u,1,T.MathUtils.lerp(s.low,.04,u)));
  // A side is walked in beside the floor and then stepped across to it, never over it; the other way round going home.
  const along=function*():Script{yield* tween(Math.abs(to.z-from.z)/(ENTRY_WALK*.62)+.3,u=>{part.position.z=T.MathUtils.lerp(from.z,to.z,u);pose(s.up,1,.04);},false);},across=function*():Script{if(to.x!==from.x)yield* tween(.6,u=>{part.position.x=T.MathUtils.lerp(from.x,to.x,u);pose(s.up,1,.04);},false);};
  if(home){yield* across();yield* along();}else{yield* along();yield* across();}
  yield* tween(.45+.35*s.low,u=>pose(s.up*(1-u),1,T.MathUtils.lerp(.04,s.low,u)));part.position.copy(to);d.landed(k);yield* tween(.3+.35*s.low,u=>pose(0,(1-u)*.999,s.low*(1-u)));
  const back=crew.map(a=>a.root.position.clone());yield* tween(.4,u=>{for(const [i,a] of crew.entries()){a.root.position.z=back[i].z+(i?.35:-.35)*u;gait.pose(a);}},false);
 }
}
