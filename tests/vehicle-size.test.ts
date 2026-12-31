import {beforeAll,describe,expect,it,vi,afterAll} from 'vitest';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {VehicleRig,GROUND_Y} from '../src/render/vehicle-model';
import {loadFleetGlb} from '../src/render/fleet-glb';
import {VEHICLES,vehicleDef} from '../src/game/vehicles';
import {VAN as DRONE_VAN} from '../src/drone/city-yard';
import {VAN as PYRO_VAN,BED,KIT_TASKS,deck,restAt} from '../src/nye/stadium-pyro-plan';
import {CRANE,GATE,TRUCKS} from '../src/flooring/first-trucks';
import {TOUR_TRUCK_SCALE} from '../src/touring/tour-day-job';
import {FESTIVAL_RIGID_ROUTE,FESTIVAL_TRUCK} from '../src/barrier/working-site-access-plan';
import {SITE_LOADS,TRUCK_BATCHES,truckPickupPad,truckStand} from '../src/barrier/working-site-plan';
import {buildSiteArt} from '../src/truss/site-access-art';
import {DeliveryBuggy} from '../src/barrier/barrier-finale';

/** Rule 85: people are true size, so what they drive, load and stand beside has to be true size too. One unit is one metre.
 * Width of the body itself, mirrors and open doors left out: a van about 2 m, a lorry no more than 2.6 m, both with 10 per cent to spare. */
const REAL={van:[1.9,2.3],lorry:[2.3,2.8]} as const;
const file=(p:string)=>{const b=readFileSync('public/'+p);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer;};
const points=(root:T.Object3D,use:(p:T.Vector3)=>void)=>{root.updateWorldMatrix(true,true);const p=new T.Vector3();root.traverse(o=>{if(!(o instanceof T.Mesh)||!o.visible)return;for(let i=0;i<o.geometry.getAttribute('position').count;i++){o.getVertexPosition(i,p);use(o.localToWorld(p));}});};
const box=(root:T.Object3D,take:(p:T.Vector3)=>boolean=()=>true)=>{const b=new T.Box3();points(root,p=>{if(take(p))b.expandByPoint(p);});return b;};
beforeAll(()=>{
 const ctx=new Proxy({},{get:(_,k)=>/Gradient/.test(String(k))?()=>({addColorStop(){}}):k==='measureText'?()=>({width:9}):()=>{},set:()=>true});
 vi.stubGlobal('self',globalThis);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>ctx,width:0,height:0,style:{}})});
 vi.stubGlobal('fetch',async(url:string)=>({ok:true,status:200,arrayBuffer:async()=>file(String(url).replace(/^.*?assets\//,'assets/').split('?')[0])}));
});
afterAll(()=>vi.unstubAllGlobals());

describe('every truck is as wide as a real one',()=>{
 for(const [job,model,scale,kind] of [['drone yard','transit',DRONE_VAN.scale,'van'],['stadium pyro',PYRO_VAN.model,PYRO_VAN.scale,'van'],['touring van','transit',TOUR_TRUCK_SCALE,'van'],['touring luton','luton',TOUR_TRUCK_SCALE,'van'],['touring artic','artic44',TOUR_TRUCK_SCALE,'lorry'],['main stage',FESTIVAL_TRUCK.model,FESTIVAL_TRUCK.scale,'lorry']] as const)it(job,async()=>{
  const def=vehicleDef(model),rig=new VehicleRig(def,{primary:'#ffffff',stripe:'#000000'});rig.root.scale.setScalar(scale);rig.root.position.y=-GROUND_Y*scale;await rig.loadFleetModel();
  const middle=def.grid[2]*scale/2,b=box(rig.fleetModel!.root,p=>Math.abs(p.z-middle)<middle*.6),wide=b.max.x-b.min.x;
  expect(wide,job+' is '+wide.toFixed(2)+' m wide').toBeGreaterThan(REAL[kind][0]);expect(wide,job+' is '+wide.toFixed(2)+' m wide').toBeLessThan(REAL[kind][1]);
  expect(Math.abs(box(rig.fleetModel!.root).min.y),'stands on the ground').toBeLessThan(.03);rig.dispose();
 },60000);
 for(const [name,t] of Object.entries(TRUCKS))it('flooring, '+name,async()=>{
  const f=await loadFleetGlb(t.model);if(t.model==='BX75')f.rotate('LiftHinge','x',Math.PI*.49);const all=box(f.root),s=t.wide/(all.max.x-all.min.x),bed=box(f.root,p=>p.z<-1.5&&p.z>-4),wide=(bed.max.x-bed.min.x)*s;
  expect(wide,wide.toFixed(2)+' m').toBeGreaterThan(REAL.lorry[0]);expect(wide).toBeLessThan(REAL.lorry[1]);
  if(name==='arriving')expect((all.max.y-all.min.y)*s+.1,'goes under the sign').toBeLessThan(GATE.road-.33-.35-.2);
  else expect(CRANE.top,'the crane stands higher than the bed').toBeGreaterThan((bed.max.y-bed.min.y)*s);f.dispose();
 },60000);
 it('the two flooring trucks pass each other, and the stack of mats',()=>{
  const a=TRUCKS.arriving,p=TRUCKS.parked;expect(a.x-a.wide/2-(p.x+p.wide/2)).toBeGreaterThan(1);expect(p.x-p.wide/2,'inside the fence').toBeGreaterThan(-5.4);
 });
});
describe('what goes with them still fits',()=>{
 /* every lorry level is loaded in one of these */it.each(VEHICLES.map(v=>v.id))('%s: no arrows hang in the air where a side is cut away',async model=>{
  const def=vehicleDef(model);
  const rigs=[true,false].map(cut=>new VehicleRig(def,{primary:'#ffffff',stripe:'#000000'},cut));
  // Blue points outside the cab, on one side of the vehicle, that are drawn.
  const blue=(rig:VehicleRig,side:number)=>{let n=0;rig.fleetModel!.root.updateWorldMatrix(true,true);const p=new T.Vector3();rig.fleetModel!.root.traverseVisible(o=>{if(!(o instanceof T.Mesh))return;const c=o.geometry.getAttribute('color'),at=o.geometry.getAttribute('position'),ix=o.geometry.index;if(!c||!ix)return;for(let i=0;i<ix.count;i++){const k=ix.getX(i);if(c.getX(k)<.05&&c.getY(k)<.15&&c.getZ(k)>.5){p.fromBufferAttribute(at,k).applyMatrix4(o.matrixWorld);if(p.z>.05&&(p.x>def.grid[0]/2?1:-1)===side)n++;}}});return n;};
  for(const rig of rigs){await rig.loadFleetModel();rig.setDoorOpenness(1,true);}
  const [mended,old]=rigs;
  for(const camera of [1,-1]){for(const rig of rigs)rig.setCameraSide(camera);
   expect(blue(mended,camera),'side cut away').toBe(0);expect(blue(mended,-camera),'side still there').toBe(blue(old,-camera));if(model!=='transit')expect(blue(old,camera),'they did hang there').toBeGreaterThan(0);}
  for(const rig of rigs)rig.dispose();
 },60000);
 it('all the pyro kit stands on the bed of the smaller van, between its wheel arches and clear of the next piece',async()=>{
  const def=vehicleDef(PYRO_VAN.model),long=def.grid[2]*PYRO_VAN.scale,half={flame:[.23,.19],mat:[.62,.15],extinguisher:[.1,.1]} as Record<string,number[]>;
  const rig=new VehicleRig(def,{primary:'#ffffff',stripe:'#000000'});rig.root.scale.setScalar(PYRO_VAN.scale);rig.root.position.set(-def.grid[0]/2*PYRO_VAN.scale,-GROUND_Y*PYRO_VAN.scale,-long);await rig.loadFleetModel();
  // What stands up from the bed beside the middle: the two arches. Deep is counted from the tail.
  const arch=box(rig.fleetModel!.root,p=>p.x>.3&&p.x<BED-.04&&p.y>deck+.08&&p.y<deck+.35&&p.z>-long+.05&&p.z<-.05);const deepOf=(z:number)=>-z;rig.dispose();
  expect(arch.isEmpty(),'found the arches').toBe(false);const a={in:arch.min.x,from:deepOf(arch.max.z),to:deepOf(arch.min.z)};expect(a.in,JSON.stringify(a)).toBeGreaterThan(.6);
  const all=KIT_TASKS.map(t=>{const r=restAt(t,'van'),[w,d]=half[t.kit];return {id:t.id,x:r.x-PYRO_VAN.x,y:r.y,deep:PYRO_VAN.tail-r.z,w,d};});
  for(const k of all){expect(k.y).toBeGreaterThanOrEqual(deck);expect(Math.abs(k.x)+k.w,k.id+' inside the walls').toBeLessThan(BED);expect(k.deep+k.d,k.id+' behind the bulkhead').toBeLessThan(long+.001);expect(k.deep-k.d,k.id+' on the bed').toBeGreaterThan(0);
   expect(Math.abs(k.x)+k.w<=a.in+.005||k.deep-k.d>=a.to-.005||k.deep+k.d<=a.from+.005,k.id+' clear of the arch '+JSON.stringify({k,a})).toBe(true);
   for(const o of all)if(o!==k&&Math.abs(o.y-k.y)<.1)expect(Math.abs(o.x-k.x)>o.w+k.w-.005||Math.abs(o.deep-k.deep)>o.d+k.d-.005,k.id+' and '+o.id+' apart').toBe(true);}
 },60000);;
 it('every carrier of the main stage stands on the bed of its lorry, clear of the next one',()=>{
  const def=vehicleDef(FESTIVAL_TRUCK.model),wide=def.grid[0]*FESTIVAL_TRUCK.scale/2+.05,back=FESTIVAL_RIGID_ROUTE.nearZ,front=back+def.grid[2]*FESTIVAL_TRUCK.scale,half=(i:number)=>SITE_LOADS[i].gate?[.825,.93]:[.6325,.739];
  expect(FESTIVAL_RIGID_ROUTE.rootX+def.grid[0]*FESTIVAL_TRUCK.scale/2,'in the middle of its road').toBeCloseTo(FESTIVAL_RIGID_ROUTE.centerX,5);
  for(const batch of TRUCK_BATCHES)for(const i of batch){
   const p=truckStand(i),[w,d]=half(i);expect(Math.abs(p.x-FESTIVAL_RIGID_ROUTE.centerX)+w,i+' between the walls').toBeLessThan(wide);expect(p.z+d,i+' behind the doors').toBeLessThan(front);expect(p.z-d,i+' on the bed').toBeGreaterThan(back);
   const c=truckPickupPad(i).cargo;expect(c.z+d).toBeLessThan(front+.14);
   for(const j of batch){if(j<=i)continue;const q=truckStand(j),[w2,d2]=half(j);expect(Math.abs(p.x-q.x)>w+w2||Math.abs(p.z-q.z)>d+d2,i+' and '+j+' apart').toBe(true);}
  }
 });
 it('the shins of the buggy driver hang in front of the bench',()=>{
  const cart=buildSiteArt('site-utility-cart'),b=new DeliveryBuggy(cart);b.root.updateWorldMatrix(true,true);let who:T.Object3D|undefined;b.root.traverse(o=>{if(o.children.some(c=>c.name==='boot'))who=o;});
  let back=Infinity;points(who!,p=>{b.root.worldToLocal(p);if(p.y>.66&&p.y<.80)back=Math.min(back,p.z);});expect(back,'back of the shin').toBeGreaterThan(.36);
  // The drawn model carries the same bench as the one built in code.
  const raw=readFileSync('public/assets/blueprint-kit/models/site-utility-cart.glb'),n=raw.readUInt32LE(12),j=JSON.parse(raw.toString('utf8',20,20+n)),a=j.accessors[j.meshes[0].primitives[0].attributes.POSITION],v=j.bufferViews[a.bufferView],o=28+n+(v.byteOffset??0)+(a.byteOffset??0);let front=-9;
  for(let i=0;i<a.count;i++){const [x,y,z]=[0,4,8].map(k=>raw.readFloatLE(o+i*(v.byteStride??12)+k));if(Math.abs(x)<.596&&y>.80&&y<.851&&z<.6)front=Math.max(front,z);}expect(front).toBeCloseTo(.36,2);b.dispose();
 });
});
