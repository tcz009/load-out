import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {FirstVehicle} from '../src/flooring/first-vehicle';
import {END,FIRST,HALF_ROAD,SITE,TRUCK} from '../src/flooring/mat-plan';
import {AtTheWheel,CAB} from '../src/render/arrivals/at-the-wheel';
import {COLIN,Portrait} from '../src/render/arrivals/portrait';
import {CREW_SKINS,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {drawnTyreRadius,loadFleetGlb,type FleetGlb} from '../src/render/fleet-glb';
const DT=1/60,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let truck:FleetGlb,colin:CrewTemplate;
beforeAll(async()=>{colin=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS.colin,import.meta.url))),''));vi.stubGlobal('fetch',vi.fn(async(u:string|URL|Request)=>new Response(readFileSync('public'+(typeof u==='string'?u:u instanceof URL?u.pathname:new URL(u.url).pathname).split('?')[0]!.replace(/^\.?\/?/,'/')))));});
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
  await fresh();let on='';const audio={getVoiceState:()=>({busy:false,active:!!on,currentEvent:on||null}),stopVoice(){on='';},getCrewPlaybackState:()=>on?{speaker:'colin',event:on,token:1,caption:'Rides lovely, that.',duration:2,currentTime:.6,amplitude:.2,url:'x'}:null,readCrewClip:async()=>null} as never,said:string[]=[],voice={react:(e:readonly string[])=>{on=e[0];said.push(on);return {};}} as never;
  const first=new FirstVehicle(truck,new T.Scene(),audio,voice,false,colin),skin=first.cast.skin('colin')!,run=(stage:string)=>{for(let i=0;i<1500&&first.turn.stage!==stage;i++)first.update(DT);expect(first.turn.stage).toBe(stage);};
  expect(truck.root.visible).toBe(false);first.turn.start();first.update(DT);expect(truck.root.visible).toBe(true);expect(first.shot(true)).toBeNull();expect(first.closeUp).toBe(true);run('talking');expect(first.shot(true)).not.toBeNull();expect(said).toEqual(['colin-hello']);for(let i=0;i<20;i++)first.update(DT);expect(skin.mouth.open).toBeGreaterThan(.1);expect(first.done).toBe(false);
  on='';run('thumbs up');for(let i=0;i<60;i++)first.update(DT);expect(skin.thumbsUp).toBe(1);expect(skin.mouth.open).toBeLessThan(.02);for(let i=0;i<60;i++)first.update(DT);expect(first.done).toBe(true);
  first.reset();expect(first.turn.stage).toBe('waiting');expect(first.done).toBe(false);first.turn.start();first.update(DT);first.turn.skip();first.update(DT);expect(first.done).toBe(true);expect(truck.root.position.z).toBeCloseTo(FIRST.to,3);expect(said).toHaveLength(1);first.dispose();
 });
 it('without the 3D body the plain driver still comes, and the picture stays on the truck',async()=>{
  await fresh();let on='';const audio={getVoiceState:()=>({busy:false,active:!!on,currentEvent:on||null}),stopVoice(){},getCrewPlaybackState:()=>null} as never,first=new FirstVehicle(truck,new T.Scene(),audio,{react:(e:readonly string[])=>{on=e[0];return {};}} as never,false,null);
  first.turn.start();for(let i=0;i<1500&&first.turn.stage!=='talking';i++)first.update(DT);expect(first.turn.stage).toBe('talking');expect(first.closeUp).toBe(false);expect(first.shot(true)).toBeNull();first.dispose();
 });
 it('the 3D driver: fists on the rim, nothing through the door, the roof or the glass, and the thumb out of the window',async()=>{
  await fresh();let on='';const audio={getVoiceState:()=>({busy:false,active:!!on,currentEvent:on||null}),stopVoice(){on='';},getCrewPlaybackState:()=>null} as never,first=new FirstVehicle(truck,new T.Scene(),audio,{react:(e:readonly string[])=>{on=e[0];return {};}} as never,false,colin),skin=first.cast.skin('colin')!;
  const rim=truck.root.children.find((o):o is T.Mesh=>o instanceof T.Mesh&&o.geometry instanceof T.TorusGeometry)!,{min,max}=CAB.hole,meshes:T.SkinnedMesh[]=[],p=V();skin.root.traverse(o=>{if(o instanceof T.SkinnedMesh&&!/_Far/.test(o.name)&&!/_Far/.test(o.parent?.name??''))meshes.push(o);});expect(meshes.length).toBeGreaterThan(1);
  // Nothing of the plain driver is drawn with it, face and all.
  const bare=()=>first.driver.actor.root.children.filter(o=>o!==skin.root&&o.visible).length;expect(bare()).toBe(0);first.warm(()=>{});expect(bare()).toBe(0);
  // The metal as measured: under the window the door steps in, then comes out again.
  const METAL=[[1.6,-1.163],[1.7,-1.12],[1.75,-1.071],[1.78,-1.102],[1.8,-1.122]] as const,metal=(y:number)=>{if(y<=1.6)return -1.163;const i=METAL.findIndex(r=>r[0]>=y);if(i<1)return -1.19;const [a,b]=[METAL[i-1],METAL[i]];return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]);};
  for(const [y,x] of METAL){truck.root.position.set(0,0,0);expect(hits(V(-3,y,.7),V(-.5,y,.7))[0].point.x).toBeCloseTo(x,1);}
  // Jeans under the vest: on the seat, and inside the door.
  {truck.root.position.set(0,0,0);truck.root.updateMatrixWorld(true);const laps=truck.root.children.filter(o=>o.name==='lap');expect(laps).toHaveLength(3);const b=new T.Box3();for(const l of laps)b.expandByObject(l,true);expect(b.min.x).toBeGreaterThan(-1.07);expect(b.max.y,'no higher than the hem').toBeLessThan(1.9);expect(b.max.y,'seen over the floor').toBeGreaterThan(CAB.inside.min.y+.04);expect(b.max.z).toBeLessThan(CAB.inside.max.z);}
  const face=meshes.find(m=>/_Head/.test(m.name)||/_Head/.test(m.parent?.name??''))!,fist=V();let clear=9,near='';
  const seen={door:0,roof:0,glass:0,out:0,rim:0,jump:0},was={L:V(),R:V()};let n=0,where='';first.turn.start();
  for(let t=0;t<first.way.seconds+7;t+=DT,n++){
   first.update(DT);if(first.turn.stage==='talking'&&first.turn.wait>.5)on='';truck.root.updateMatrixWorld(true);
   for(const s of ['L','R'] as const){skin.fist(s,p);truck.root.worldToLocal(p);if(n>2)seen.jump=Math.max(seen.jump,p.distanceTo(was[s])/DT);was[s].copy(p);if(s==='L'||t<first.way.seconds-.8){truck.root.localToWorld(p);rim.worldToLocal(p);seen.rim=Math.max(seen.rim,Math.hypot(Math.hypot(p.x,p.y)-.2,p.z));}}
   if(n%12&&!(skin.thumbsUp>0&&skin.thumbsUp<1)&&!(Math.abs(t-first.way.seconds+.35)<.5))continue;skin.fist('R',fist);for(let i=0;i<face.geometry.attributes.position.count;i+=2){face.getVertexPosition(i,p);const d=face.localToWorld(p).distanceTo(fist);if(d<clear){clear=d;near=first.turn.stage+' '+first.turn.wait.toFixed(2);}}
   for(const m of meshes){const c=m.geometry.attributes.position.count;for(let i=0;i<c;i+=3){m.getVertexPosition(i,p);truck.root.worldToLocal(m.localToWorld(p));if(p.y<1.8&&p.x<metal(p.y)||p.x<-1.19&&(p.y>max.y+.01||p.z<min.z-.01||p.z>max.z+.01)){const by=(p.y<1.8?metal(p.y):-1.19)-p.x;if(by>seen.door){seen.door=by;where=first.turn.stage+' '+first.turn.wait.toFixed(2)+' '+p.toArray().map(v=>v.toFixed(3)).join(' ');}}seen.roof=Math.max(seen.roof,p.y-max.y);seen.glass=Math.max(seen.glass,p.z-CAB.inside.max.z);seen.out=Math.max(seen.out,-p.x);}}
  }
  expect(bare()).toBe(0);expect(seen.rim).toBeLessThan(.03);expect(clear,'fist to face, '+near).toBeGreaterThan(.06);expect(seen.door,where).toBeLessThan(.004);expect(seen.roof).toBe(0);expect(seen.glass).toBe(0);expect(seen.out).toBeGreaterThan(1.3);expect(seen.jump).toBeLessThan(4);first.dispose();
 });
});
