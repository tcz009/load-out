import * as T from 'three';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
// The finished people are drawn over the plain ones, and need a real page to load.
vi.mock('../src/render/crew-skin',async original=>({...await original<object>(),loadCrewSkin:async()=>null}));
import {ChairHand} from '../src/chairs/chair-assist';
import {ChairJob,ahead,newHall,type Input} from '../src/chairs/chair-job';
import {ChairHall,type ChairArt} from '../src/chairs/chair-hall';
import {ARM} from '../src/chairs/chair-grip';
import {SHIFTS} from '../src/chairs/chair-plan';
import {LITTER_KINDS} from '../src/living-festival/litter';

const block=()=>{const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.4,.4,.4),new T.MeshStandardMaterial()));for(const n of ['wheel-left','wheel-right']){const w=new T.Group();w.name=n;g.add(w);}return g;};
const art=()=>new Proxy({litter:{shapes:Object.fromEntries(LITTER_KINDS.map(k=>[k,new T.BoxGeometry(.1,.1,.1)])),material:new T.MeshStandardMaterial(),dispose(){}}} as Record<string,unknown>,{get:(o,k:string)=>o[k]??(o[k]=block())}) as unknown as ChairArt;
const still:Input={x:0,z:0,act:false};let hall:ChairHall;
// No pictures are drawn here, so the paint brush takes every stroke and does nothing.
const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:0,height:0,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});
beforeAll(()=>{vi.stubGlobal('document',{createElement:blank,createElementNS:blank});hall=new ChairHall(new T.Scene(),art(),{} as never,()=>{});});
/** A chair in hand over a stack this high, come up to from this way round. */
function over(high:number,way:number){
 const s=SHIFTS[0],h=newHall(s);h.chairs.slice(0,high).forEach(c=>{c.at='stack';});if(high)h.stacks=[{slot:'spot-2',items:h.chairs.slice(0,high).map(c=>({id:c.id,dx:0,dz:0}))}];h.chairs.forEach((c,i)=>{if(c.at==='floor'&&i<23){c.x=-5+(i%12)*.7;c.z=-4.4;}});
 const c=h.chairs[high];c.at='you';const j=new ChairJob(h),p=j.poseOf('spot-2'),from=ahead({...p,yaw:p.yaw+way},0,.9);Object.assign(h.me,{x:from.x,z:from.z,yaw:Math.atan2(p.x-from.x,p.z-from.z)});j.aim={kind:'stack',to:'spot-2',x:.1,z:.05,drop:-1,t:0};return j;
}
afterAll(()=>{vi.unstubAllGlobals();});
describe('hands on the chairs',()=>{
 it('the mover rolls on round wheels: each one turns by the ground it covers, forward, back and round a bend',()=>{
  const s=SHIFTS[0],h=newHall(s);h.chairs.forEach((c,i)=>{if(c.at==='floor'){c.x=-5.4+(i%12)*.7;c.z=-4.4+Math.floor(i/12)*.7;}});h.stage='chairs';h.trolley={x:0,z:2,yaw:0,tilt:.42};h.push='trolley';const j=new ChairJob(h);hall.lay(j);
  let on=0,arc=[0,0];const go=(x:number,z:number,s:number)=>{for(let i=0;i<s*60;i++){const c={...h.trolley};j.step(1/60,{x,z,act:false});hall.sync(1/60,j,i/60,false,true);const t=h.trolley,d=(t.x-c.x)*Math.sin(t.yaw)+(t.z-c.z)*Math.cos(t.yaw),y=t.yaw-c.yaw;on+=d;arc=arc.map((n,k)=>n+d-(k?-1:1)*.217*y);}};
  hall.sync(0,j,0,false,true);const from=hall.rolled(0);go(0,1,1.5);expect(on).toBeGreaterThan(1);go(.8,.6,1);expect(h.trolley.yaw).toBeGreaterThan(.2);const n=hall.rolled(0).map((v,k)=>v-from[k]);n.forEach((v,k)=>expect(v).toBeCloseTo(arc[k],3));expect(n[1]).toBeGreaterThan(n[0]);
 });
 const worst=(j:ChairJob)=>hall.grips(j).reduce((n,g)=>({gap:Math.max(n.gap,g.gap),arm:Math.max(n.arm,g.arm)}),{gap:0,arm:0});
 it('whoever takes hold of the mover turns to it at a walking pace, from any way round, before it rolls',()=>{
  for(const from of [0,1.6,Math.PI,-2.2]){const s=SHIFTS[0],h=newHall(s);h.stage='chairs';h.chairs.slice(0,8).forEach(c=>{c.at='stack';});h.stacks=[{slot:'spot-1',items:h.chairs.slice(0,8).map(c=>({id:c.id,dx:0,dz:0}))}];const q=ahead(h.trolley,.2,-.75);Object.assign(h.me,q,{yaw:h.trolley.yaw+from});const j=new ChairJob(h);let most=0,step=0;const at={...h.trolley};
   for(let i=0;i<150&&j.ride.join<1||!h.push&&i<150;i++){const w={...h.me};j.step(1/60,{x:0,z:0,act:true});most=Math.max(most,Math.abs(Math.atan2(Math.sin(h.me.yaw-w.yaw),Math.cos(h.me.yaw-w.yaw)))*60);step=Math.max(step,Math.hypot(h.me.x-w.x,h.me.z-w.z)*60);expect(h.trolley).toMatchObject({x:at.x,z:at.z});}
   expect(h.push,'from '+from).toBe('trolley');expect(j.ride.join).toBe(1);expect(most).toBeLessThan(3.6);expect(step).toBeLessThan(1.7);}
 });
 it('both hands are on the chair while it is lined up, from every side and at every height, and follow the finger',()=>{
  const seen:string[]=[];for(let high=0;high<8;high++)for(let k=0;k<8;k++){
   const j=over(high,k*Math.PI/4);hall.lay(j);let gap=0,arm=0;
   for(let i=0;i<150;i++){const t=i/60;j.step(1/60,{...still,dx:Math.cos(t*3)*.006,dz:Math.sin(t*4)*.005});hall.sync(1/60,j,t,false,true);if(!j.aim)break;if(i>50){const w=worst(j);gap=Math.max(gap,w.gap);arm=Math.max(arm,w.arm);}}
   seen.push(high+'/'+k*45+' gap '+gap.toFixed(3)+' arm '+arm.toFixed(3));expect.soft(gap,seen.at(-1)).toBeLessThan(.03);expect.soft(arm,seen.at(-1)).toBeLessThan(ARM+.03);
  }
  if(process.env.SHOW)process.stderr.write(seen.join('\n')+'\n');
 });
 it('player and crew keep hold of every chair they carry through whole shifts, one hand always on it while they change grip, and let go when it drops',()=>{
  let crewWheel=0;for(const s of SHIFTS){const j=new ChairJob(newHall(s)),hand=new ChairHand();hall.lay(j);let t=0,n=0,off=0,arm=0,gap=0,swaps=0;const wheel={n:0,crew:0,gap:0,arm:0,clear:9};const held=new Map<string,number>();
   while(j.h.stage!=='count'&&t<500){j.step(1/40,hand.next(1/40,j));t+=1/40;hall.sync(1/40,j,t,false,true);const now=new Set<string>();const all=hall.grips(j);for(const g of all){now.add(g.who);const k=held.get(g.who)??0;if(k>16){n++;arm=Math.max(arm,g.arm);const at=g.swap?Math.min(...all.filter(o=>o.who===g.who).map(o=>o.gap)):g.gap;swaps+=+g.swap;gap=Math.max(gap,at);if(at>.03)off++;}}
    for(const p of hall.pushers(j)){wheel.n++;wheel.crew+=+(p.who!=='you');wheel.gap=Math.max(wheel.gap,p.gap);wheel.arm=Math.max(wheel.arm,p.arm);wheel.clear=Math.min(wheel.clear,p.clear);}for(const w of ['you','crew-0','crew-1'])held.set(w,now.has(w)?(held.get(w)??0)+1:0);}
   if(process.env.SHOW)process.stderr.write(JSON.stringify({shift:s.id,looks:n,swaps,off,gap,arm,wheel})+'\n');expect(n).toBeGreaterThan(1000);expect(off/n).toBeLessThan(.004);expect(arm).toBeLessThan(ARM+.03);expect(swaps/n).toBeLessThan(.2);
   // On the stack mover: both hands on the grips, no stretched arms, and the chairs lean on the frame, never on the person.
   expect(wheel.n).toBeGreaterThan(400);crewWheel+=wheel.crew;expect(wheel.gap).toBeLessThan(.03);expect(wheel.arm).toBeLessThan(ARM+.03);expect(wheel.clear).toBeGreaterThan(.2);}
  // Who takes which stack falls out differently each time, but over the three shifts the rest of the crew wheel plenty.
  expect(crewWheel).toBeGreaterThan(1000);
 },60000);
});
