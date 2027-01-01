import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {CrewWalk} from '../src/barrier/section-carry';
import {GATE_PARTS,gateBuild,gatePartStock,splitGate,type GatePart} from '../src/barrier/ped-entry-gate';
import {PED_ENTRY_DRAWING,pedEntryGateSolids,pedEntryRailSolid} from '../src/barrier/ped-entry-plan';
import {entranceMotion} from '../src/festival/entrance-motion';
import type {PedestrianSolid} from '../src/render/pedestrian-nav';

const read=async(f:string)=>{const b=readFileSync(new URL('../public/'+f,import.meta.url));return b;},DT=1/60,FOLD=Math.PI/2*.995;
let models:CrewTemplate[],art:T.Object3D;
beforeAll(async()=>{models=await Promise.all((['terry','rosa'] as const).map(async id=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(await read(CREW_SKINS[id])),''))));
 const b=await read('assets/festival-entrance-kit/models/entry-lineup-gate.glb');art=(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'')).scene;});
const triangles=(o:T.Object3D)=>{let n=0;o.traverse(m=>{if(m instanceof T.Mesh)n+=(m.geometry.index??m.geometry.attributes.position).count/3;});return n;};
/** Only what is drawn: the parts share one list of points. */
const drawn=(o:T.Object3D)=>{const b=new T.Box3(),p=new T.Vector3();o.updateWorldMatrix(true,true);o.traverse(m=>{if(!(m instanceof T.Mesh))return;const g=m.geometry,ix=g.index,n=ix?ix.count:g.attributes.position.count;for(let i=0;i<n;i++)b.expandByPoint(p.fromBufferAttribute(g.attributes.position,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld));});return b;};
describe('A line-up gate is put together where it stands',()=>{
 it('the three parts are the whole gate, and both leaves go with the mesh side',()=>{
  const {root,parts}=splitGate(art.clone(true)),a=drawn(art),b=drawn(root);expect(triangles(root)).toBe(triangles(art));for(const k of ['min','max'] as const)expect(a[k].distanceTo(b[k])).toBeLessThan(.001);
  expect(drawn(parts.floor).max.y).toBeLessThan(.13);expect(drawn(parts.rail).min.x).toBeGreaterThan(.44);expect(parts.mesh.getObjectByName('LineupFrontLeaf')).toBeTruthy();expect(parts.mesh.getObjectByName('LineupRearLeaf')).toBeTruthy();
  entranceMotion(root).set({front:FOLD,rear:-FOLD,rotor:0});expect(drawn(parts.mesh).max.x,'folded flat').toBeLessThan(-.05);expect(drawn(parts.mesh).max.z-drawn(parts.mesh).min.z).toBeLessThan(2.35);
 });
 for(const home of [false,true])it('two people '+(home?'take both apart':'build both')+': nothing is walked through, hands stay on, feet stay put',()=>{
  const team=makeMojoCrew('crew',2),[a,b]=team.actors,crew=[a,b] as const,skins=crew.map((c,i)=>new CrewSkin(c,models[i])),people=new PedestrianActors(),gait=new CrewWalk(),pieces=PED_ENTRY_DRAWING.filter(p=>p.kind==='gate'),peds=PED_ENTRY_DRAWING.filter(p=>p.kind==='ped').map(pedEntryRailSolid);
  const gates=new Map(pieces.map(p=>{const g=splitGate(art.clone(true));g.root.position.set(p.x,0,p.z);if(!home)for(const k of GATE_PARTS)g.parts[k].position.copy(gatePartStock(k));entranceMotion(g.root).set({front:FOLD,rear:-FOLD,rotor:0});return [p.id,g] as const;}));
  const fixed:PedestrianSolid[]=[...peds,...[-3.2,3.2].map(x=>({id:'arch',x,z:-6.1,halfX:.09,halfZ:.1})),...[-4.7,4.7].map(x=>({id:'kiosk',x,z:-6.92,halfX:.74,halfZ:.72})),...[-3,3].map(x=>({id:'steward',x,z:-4.8,halfX:.2,halfZ:.2}))];
  const boxOf=(o:T.Object3D)=>drawn(o),/** The gate was drawn with the handrail's feet 5 cm into the edge of its floor. */hit=(p:T.Box3,q:T.Box3,over=.004)=>p.min.x<q.max.x-over&&p.max.x>q.min.x+over&&p.min.z<q.max.z-.004&&p.max.z>q.min.z+.004&&p.min.y<q.max.y-.02&&p.max.y>q.min.y+.02;
  const size=new Map<T.Object3D,T.Box3>();for(const g of gates.values())for(const k of GATE_PARTS){const q=boxOf(g.parts[k]);size.set(g.parts[k],q.translate(g.root.position.clone().add(g.parts[k].position).negate()));}
  const now=(g:{root:T.Group;parts:Record<GatePart,T.Group>},k:GatePart)=>size.get(g.parts[k])!.clone().translate(g.root.position.clone().add(g.parts[k].position));
  crew.forEach((c,i)=>{c.root.position.set(-3,0,i?-9.9:-8.5);people.move(c.root,c.root.position.clone(),[],0,true);c.root.rotation.y=Math.PI/2;});
  let time=0,turn=0,slide=0,touch='',near=9,hold=0,longest=0;const last=crew.map(c=>({yaw:c.root.rotation.y,feet:[] as {down:boolean;x:number;z:number}[]}));
  for(const p of home?[...pieces].reverse():pieces){
   const g=gates.get(p.id)!,other=gates.get(pieces.find(q=>q!==p)!.id)!,up=!home&&p.lane===1||home&&p.lane===1,solids=[...fixed,...(up?pedEntryGateSolids(pieces.find(q=>q!==p)!,0):GATE_PARTS.map(k=>{const q=now(other,k);return {id:'other-'+k,x:(q.min.x+q.max.x)/2,z:(q.min.z+q.max.z)/2,halfX:(q.max.x-q.min.x)/2,halfZ:(q.max.z-q.min.z)/2};}))],at0=time,landed:GatePart[]=[];
   const run=gateBuild({crew,gait,piece:p,root:g.root,parts:g.parts,home,solids,move:(who,to,q,budget)=>people.move(who.root,to,q,budget),landed:k=>landed.push(k)});
   while(true){gait.dt=DT;if(run.next(DT).done)break;time+=DT;expect(time-at0,p.id+' never ends').toBeLessThan(90);const here=time.toFixed(2)+' '+p.id+' after '+(landed.at(-1)??'nothing');
    const all=[...gates.values()].flatMap(q=>GATE_PARTS.map(k=>({k:q===g?k:'other-'+k,b:now(q,k),y:q.parts[k].position.y}))),held=all.find(q=>q.y>.001);
    if(held)for(const q of all)if(q!==held&&hit(held.b,q.b,q.k.startsWith('other')?.004:.055))touch||=held.k+' goes through '+q.k+' at '+here;
    near=Math.min(near,a.root.position.distanceTo(b.root.position));
    crew.forEach((c,i)=>{const r=c.root.position;c.root.updateWorldMatrix(true,true);
     for(const q of all){const d=Math.hypot(Math.max(0,q.b.min.x-r.x,r.x-q.b.max.x),Math.max(0,q.b.min.z-r.z,r.z-q.b.max.z));if(d<.15)touch||='person '+i+' in '+q.k+' at '+here+' '+d.toFixed(2)+' '+r.toArray().map(n=>n.toFixed(2));}
     skins[i].update(DT);if(held&&held.y>.05){const h=c.hands.map(m=>m.getWorldPosition(new T.Vector3()));for(const q of h){const d=Math.abs(Math.max(0,held.b.min.z-q.z,q.z-held.b.max.z));hold=Math.max(hold,d);}}
     const w=last[i],feet=(skins[i] as unknown as {feet:Record<string,{down:boolean;x:number;z:number}>}).feet,f=['L','R'].map(k=>({...feet[k]}));turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(c.root.rotation.y-w.yaw),Math.cos(c.root.rotation.y-w.yaw)))/DT);w.yaw=c.root.rotation.y;
     w.feet.forEach((o,n)=>{if(o.down&&f[n].down)slide=Math.max(slide,Math.hypot(o.x-f[n].x,o.z-f[n].z)/DT);});w.feet=f;});
   }
   expect(landed).toEqual(home?['rail','mesh','floor']:['floor','mesh','rail']);longest=Math.max(longest,time-at0);for(const k of GATE_PARTS)expect(g.parts[k].position.distanceTo(home?gatePartStock(k):new T.Vector3())).toBeLessThan(.001);
  }
  const sum=(home?'apart':'together')+': '+time.toFixed(0)+' s, longest '+longest.toFixed(1)+' s, people '+near.toFixed(2)+' m apart, turn '+turn.toFixed(1)+' rad/s, planted foot '+slide.toFixed(2)+' m/s, hands off the end by '+hold.toFixed(3)+' m';console.log(sum);
  expect(touch).toBe('');expect(people.violations,sum).toBe(0);expect(near,sum).toBeGreaterThan(.45);expect(turn,sum).toBeLessThan(6.1);expect(slide,sum).toBeLessThan(.3);expect(hold,sum).toBeLessThan(.02);
  for(const s of skins)s.dispose();team.dispose();
 },60000);
});
