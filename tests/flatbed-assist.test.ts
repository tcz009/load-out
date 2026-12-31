import {describe,expect,it} from 'vitest';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {machineOf} from '../src/forklift/flatbed-yard';
import {PLAYERS,game,playShift,tick} from './flatbed-play';

/** The help eases the player's own driving. It never drives, never pulls a load over and never picks the spot. */
const before=(g:any,c:any,gap:number,side=0,turn=0)=>{const b=g.solids().find((s:any)=>s.id===c.uid),m=machineOf(g.spec.id),half=c.yaw?b.hw:b.hd;Object.assign(g.fork,{x:b.x+side,z:b.z-half-m.tip-gap,heading:turn,speed:0,steer:0,lift:0,shift:0});return b;};
const where=(g:any)=>JSON.stringify([g.fork.x,g.fork.z,g.fork.heading,g.fork.lift,g.fork.shift,...g.solids().map((s:any)=>[s.x,s.z,s.y0])]);
const onForks=(n:number)=>{const g=game(n),c=g.cargos[0];before(g,c,0);g.fork.z+=machineOf(g.spec.id).tip-machineOf(g.spec.id).face-.02;const b={...g.solids().find((s:any)=>s.id===c.uid)};g.primaryAction();expect(g.carry,g.said).toBe(c);return {g,c,b};};
/** The load over the bed, `z` along it. */
const overBedAt=(g:any,z:number)=>{const t=g.trucks[g.carry.truck],b=g.carriedBox(),half=Math.abs(Math.cos(g.seat.yaw))*g.seat.hd+Math.abs(Math.sin(g.seat.yaw))*g.seat.hw;void b;Object.assign(g.fork,{heading:Math.PI/2,x:t.x-t.state.W*.25+half+.05-g.seat.ahead,z:z+g.seat.across,lift:.95,shift:0,speed:0});g.changed();};

describe('Flatbed Challenge assist',()=>{
 it('moves nothing while the player touches nothing, close to a load or over the bed',()=>{
  const g=game(0);for(let i=0;i<200;i++)tick(g);before(g,g.cargos[0],.3,.15,.08);let was=where(g);for(let i=0;i<120;i++)tick(g);expect(where(g)).toBe(was);
  const {g:h}=onForks(0);for(let i=0;i<200;i++)tick(h);overBedAt(h,0);was=where(h);for(let i=0;i<120;i++)tick(h);expect(where(h)).toBe(was);expect(h.carry).toBeTruthy();
 });
 it('eases the machine onto the pockets while the player drives, and steering away always wins',()=>{
  const run=(assist:boolean,steer:number)=>{const g=game(0);g.autoAssist=assist;before(g,g.cargos[0],1.1,.22,0);let most=0;for(let i=0;i<150;i++){const h=g.fork.heading;tick(g,{throttle:.4,steer});most=Math.max(most,Math.abs(g.fork.heading-h));}return {g,most};};
  const helped=run(true,0),alone=run(false,0),off=(g:any)=>Math.abs(g.aside());
  expect(off(helped.g)).toBeLessThan(.1);expect(off(helped.g)).toBeLessThan(off(alone.g));expect(helped.most,'no sudden turn').toBeLessThan(.02);
  const away=run(true,1),bare=run(false,1);expect(away.g.fork.heading).toBeGreaterThan(bare.g.fork.heading*.6);
 });
 it('a load does not jump when it is taken, and only comes when the forks are in it',()=>{
  const {g,b}=onForks(0),now=g.carriedBox();expect(Math.hypot(now.x-b.x,now.z-b.z)).toBeLessThan(.04);
  const far=game(0);before(far,far.cargos[0],.5);const was=where(far);far.primaryAction();expect(far.carry).toBeNull();expect(far.said).toBeTruthy();expect(where(far)).toBe(was);
 });
 it('the player chooses the spot, and can take the load off again',()=>{
  const spots=new Set<string>();for(const z of [-1.8,-.6,.6,1.8]){const {g,c}=onForks(0);overBedAt(g,z);const mark=g.spot();expect(mark&&'place' in mark.put,`${z} ${JSON.stringify(mark)}`).toBe(true);expect(Math.abs(mark.put.place.z-z),'the mark is under the load').toBeLessThan(.3);
   g.primaryAction();for(let i=0;i<120&&g.carry;i++)tick(g);expect(g.carry).toBeNull();expect(c.state).toBe('loaded');spots.add(String(g.trucks[0].state.pieces?.[0]?.pos??mark.put.place.z));
   for(let i=0;i<30;i++)tick(g);g.primaryAction();expect(g.carry,'off again: '+g.said).toBe(c);expect(g.loadedCount()).toBe(0);}
  expect(spots.size).toBeGreaterThan(2);
 });
 // Somebody steady and somebody clumsy, with nothing but the stick, the lift lever and the big button.
 const seeds=Array.from({length:Number(process.env.FLATBED_SEEDS??3)},(_,i)=>i+1);
 FORKLIFT_LEVELS.forEach((level,n)=>it(`shift ${n+1} can be finished with the assist on`,()=>{
  const said:string[]=[];for(const [name,skill] of Object.entries(PLAYERS)){const runs=seeds.map(k=>playShift(n,skill,k,true)),ok=runs.filter(r=>r.done),mean=(f:(r:any)=>number,of:any[]=runs)=>of.length?of.reduce((a,r)=>a+f(r),0)/of.length:0;
   said.push(`TABLE shift ${n+1} ${name}: ${ok.length}/${runs.length} in ${mean(r=>r.t,ok).toFixed(0)} s, par ${level.parTime}, damage ${mean(r=>r.damage).toFixed(0)}, load moved at pickup ${(mean(r=>r.moved)/Math.max(1,mean(r=>r.picks))).toFixed(2)} m, each ${runs.map(r=>r.t.toFixed(0)).join(' ')} ${runs.filter(r=>!r.done).map(r=>r.why).join(' | ')}`);
   expect(ok.length,said.at(-1)).toBe(runs.length);const took=mean(r=>r.t);
   // Short enough for a phone, and three stars are there for somebody steady.
   for(const g of runs)expect(g.t,said.at(-1)).toBeLessThan(name==='steady'?360:600);if(name==='steady')expect(took,said.at(-1)).toBeLessThan(level.parTime);}
  console.log(said.join('\n'));
 },60000));
});
