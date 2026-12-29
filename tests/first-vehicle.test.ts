import {readFileSync} from 'node:fs';
import * as T from 'three';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {FirstVehicle} from '../src/flooring/first-vehicle';
import {END,FIRST,HALF_ROAD,SITE,TRUCK} from '../src/flooring/mat-plan';
import {AtTheWheel,CAB} from '../src/render/arrivals/at-the-wheel';
import {COLIN,Portrait} from '../src/render/arrivals/portrait';
import {drawnTyreRadius,loadFleetGlb,type FleetGlb} from '../src/render/fleet-glb';
const DT=1/60,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let truck:FleetGlb;
beforeAll(()=>{vi.stubGlobal('fetch',vi.fn(async(u:string|URL|Request)=>new Response(readFileSync('public'+(typeof u==='string'?u:u instanceof URL?u.pathname:new URL(u.url).pathname).split('?')[0]!.replace(/^\.?\/?/,'/')))));});
const fresh=async()=>(truck=await loadFleetGlb('BX75'));
/** Everything the truck itself is drawn from, not the driver or what was fitted round them. */
const hits=(from:T.Vector3,to:T.Vector3)=>{const d=to.clone().sub(from),ray=new T.Raycaster(from,d.clone().normalize(),0,d.length());truck.root.updateMatrixWorld(true);return ray.intersectObject(truck.node('BX75')!,true);};
describe('the first vehicle over the new road has a driver in it',()=>{
 it('has a real open window: you can see in through it, and nowhere else',async()=>{
  await fresh();const {min,max}=CAB.hole,mid=CAB.hole.getCenter(V()),rays=()=>[.15,.5,.85].flatMap(u=>[.15,.5,.85].map(v=>{const y=min.y+(max.y-min.y)*u,z=min.z+(max.z-min.z)*v;return hits(V(-3,y,z),V(-.95,y,z)).length;}));
  expect(rays().every(n=>n>0),'glass there to begin with').toBe(true);const door=()=>hits(V(-3,1.4,mid.z),V(-.9,1.4,mid.z)).length,behind=()=>hits(V(-3,mid.y,min.z-.25),V(-.9,mid.y,min.z-.25)).length,was=[door(),behind()];
  const who=new Portrait(COLIN),way=new AtTheWheel(who,truck,FIRST);way.place(who.actor,0);truck.root.position.set(0,0,0);expect(rays().every(n=>n===0),'open now').toBe(true);expect([door(),behind()]).toEqual(was);expect(was[0]).toBeGreaterThan(0);way.dispose();who.dispose();truck.dispose();
 });
 it('drives in smoothly, wheels turning with the road, hands on the wheel, and stops on the mats',async()=>{
  await fresh();const who=new Portrait(COLIN),way=new AtTheWheel(who,truck,FIRST),rim=truck.root.children.find((o):o is T.Mesh=>o instanceof T.Mesh&&o.geometry instanceof T.TorusGeometry)!;let z:number=FIRST.from,speed:number=FIRST.pace,yaw=0;
  for(let t=DT;t<way.seconds+1.2;t+=DT){
   way.place(who.actor,t);truck.root.updateMatrixWorld(true);const v=(truck.root.position.z-z)/DT;z=truck.root.position.z;expect(v).toBeGreaterThan(-1e-6);expect(v).toBeLessThan(FIRST.pace+.01);expect(Math.abs(v-speed)/DT,'brakes at '+t.toFixed(2)).toBeLessThan(2.2);speed=v;
   expect(Math.abs(who.actor.root.rotation.y-yaw)/DT).toBeLessThan(3.2);yaw=who.actor.root.rotation.y;
   for(const h of t<way.seconds-.8?[0,1] as const:t>way.seconds+.1?[1] as const:[]){const p=rim.worldToLocal(who.actor.root.localToWorld(who.palm(h)));expect(Math.hypot(Math.hypot(p.x,p.y)-.2,p.z),'hand '+h+' at '+t.toFixed(2)).toBeLessThan(.03);}
  }
  expect(z).toBeCloseTo(FIRST.to,3);for(const w of truck.wheels){const turned=(FIRST.to-FIRST.from)/drawnTyreRadius(w),q=w.wheel.quaternion.clone();truck.rollWheels(0);const rest=w.wheel.quaternion.clone();expect(rest.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),turned)).angleTo(q)).toBeLessThan(.001);way.place(who.actor,way.seconds);}
  // Every tyre on the mats when it stops.
  for(const w of truck.wheels){const b=new T.Box3().setFromObject(w.wheel);expect(b.max.z).toBeLessThan(END);expect(b.min.z).toBeGreaterThan(0);expect(Math.max(-b.min.x,b.max.x)).toBeLessThan(HALF_ROAD);}
  way.dispose();who.dispose();truck.dispose();
 });
 it('goes through nothing on the site, and leaves room for people stood off the road',async()=>{
  await fresh();const who=new Portrait(COLIN),way=new AtTheWheel(who,truck,FIRST);truck.root.position.set(0,0,0);const b=new T.Box3().setFromObject(truck.node('BX75')!);expect(Math.max(-b.min.x,b.max.x)).toBeLessThan(1.6);expect(b.min.y).toBeGreaterThan(-.05);
  for(const s of SITE){const hx=s.yaw?Math.max(s.hx,s.hz):s.hx;expect(Math.abs(s.x)-hx-1.6,s.id).toBeGreaterThan(.3);}expect(TRUCK.x-TRUCK.hx).toBeGreaterThan(4);way.dispose();who.dispose();truck.dispose();
 });
 it('fits: the driver is inside the cab, head in the window, and only the thumb hand comes out',async()=>{
  await fresh();const who=new Portrait(COLIN),way=new AtTheWheel(who,truck,FIRST);way.place(who.actor,way.seconds);truck.root.position.set(0,0,0);truck.root.updateMatrixWorld(true);const head=who.actor.root.localToWorld(V(0,1.6,0));
  expect(head.x).toBeGreaterThan(-1.05);expect(head.y+.16).toBeLessThan(CAB.hole.max.y);expect(head.y-.2).toBeGreaterThan(CAB.hole.min.y);expect(head.z).toBeGreaterThan(CAB.hole.min.z+.15);expect(head.z).toBeLessThan(CAB.hole.max.z-.15);
  const out=who.actor.root.localToWorld(way.hands.raised.clone());expect(out.x).toBeLessThan(-1.25);expect(out.y).toBeGreaterThan(CAB.hole.min.y+.05);expect(out.z).toBeGreaterThan(CAB.hole.min.z+.05);way.dispose();who.dispose();truck.dispose();
 });
 it('comes, says the recorded line once, puts a thumb up and is done; or is skipped; and can be had again',async()=>{
  await fresh();let on='';const audio={getVoiceState:()=>({busy:false,active:!!on,currentEvent:on||null}),stopVoice(){on='';},getCrewPlaybackState:()=>({amplitude:.2})} as never,said:string[]=[],voice={react:(e:readonly string[])=>{on=e[0];said.push(on);return {};}} as never;
  const first=new FirstVehicle(truck,new T.Scene(),audio,voice,false),run=(stage:string)=>{for(let i=0;i<1500&&first.turn.stage!==stage;i++)first.update(DT);expect(first.turn.stage).toBe(stage);};
  expect(truck.root.visible).toBe(false);first.turn.start();first.update(DT);expect(truck.root.visible).toBe(true);expect(first.shot(true)).toBeNull();run('talking');expect(first.shot(true)).toBeNull();first.closeUp=true;expect(first.shot(true)).not.toBeNull();expect(said).toEqual(['colin-hello']);for(let i=0;i<20;i++)first.update(DT);expect(first.driver.open).toBeGreaterThan(.5);expect(first.done).toBe(false);
  on='';run('thumbs up');for(let i=0;i<60;i++)first.update(DT);expect(V(0,0,1).applyQuaternion(first.driver.actor.hands[0].quaternion).y).toBeGreaterThan(.9);for(let i=0;i<60;i++)first.update(DT);expect(first.done).toBe(true);
  first.reset();expect(first.turn.stage).toBe('waiting');expect(first.done).toBe(false);first.turn.start();first.update(DT);first.turn.skip();first.update(DT);expect(first.done).toBe(true);expect(truck.root.position.z).toBeCloseTo(FIRST.to,3);expect(said).toHaveLength(1);first.dispose();
 });
});
