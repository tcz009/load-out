import {describe,expect,it} from 'vitest';
import {game,tick} from './flatbed-play';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {packing,type ToLoad} from '../src/forklift/flatbed-pack';
import {Loader} from '../src/forklift/flatbed-loader';
import {dice} from './flatbed-play';
import {CrewTurn} from '../src/plant/crew-turn';
import {Banksman} from '../src/forklift/flatbed-banksman';
import {bedPlace,pickState} from '../src/forklift/flatbed-load';
import {machineOf} from '../src/forklift/flatbed-yard';
import type {Yaw} from '../src/game/types';

const quarter=(yaw:number)=>((Math.round(yaw/(Math.PI/2))%4)+4)%4 as Yaw;
/** Something solid at both ends of a place, worked out here from the bed itself. */
function noPlay(state:any,pos:readonly number[],dims:readonly number[]):boolean{
 const [x,y,z]=pos as [number,number,number],[w,h,d]=dims as [number,number,number],full=(b:number)=>{for(let a=x;a<x+w;a++)for(let c=y;c<y+h&&c<state.H;c++)if(state.getCell(a,c,b))return true;return false;};
 return z>0&&full(z-1)&&(z+d>=state.D||full(z+d));
}
/** The best that can be done with what is still to go on: how many loads get no play. */
const least=(lorry:any,left:ToLoad[])=>{let best=99;for(let s=1;s<=12&&best;s++){const p=packing(lorry,left,0,2,dice(s),40);if(!p)continue;const state=lorry.state.clone();let tight=0;for(const put of p.puts){const l=left.find(q=>q.uid===put.uid)!;if(noPlay(state,put.pos,state.dimsOf(l.typeId,1,l.yaw)))tight++;state.place({uid:l.uid,typeId:l.typeId,pos:put.pos,up:1,yaw:l.yaw});}best=Math.min(best,tight);}return best;};
/** The crew with this load on the forks: where do they mean to put it? */
function choice(n:number,uid:string,seed:number):{g:any;put:readonly number[]|null}{
 const g=game(n),c=g.cargos.find((q:any)=>q.uid===uid),b=g.solids().find((q:any)=>q.id===uid);
 Object.assign(g,{carry:c,seat:{ahead:3,across:0,yaw:0,hw:b.hw,hd:b.hd,height:b.y1-b.y0}});c.state='carried';Object.assign(g.fork,{x:-7,z:-1,heading:0});g.changed();
 // The way there does not matter here, only the place.
 const hands=new Loader(seed,7).begin({...g.yard(),solids:[]}) as any;hands.part='think';hands.step({...g.yard(),solids:[]},1/60);return {g,put:hands.put};
}
describe('room to get the loads in',()=>{
 it('shift 14: wherever the crew put the dolly, the long mats still have some play',()=>{
  const g=game(13),dolly=g.cargos.find((c:any)=>c.typeId==='base_plate_dolly'),mats=g.cargos.find((c:any)=>c.typeId==='flooring-heavy-pallet-loaded'),bad:string[]=[],places=new Set<string>();
  const seeds=Number(process.env.SEEDS??300);for(let seed=1;seed<=seeds;seed++){const {g:now,put}=choice(13,dolly.uid,seed);expect(put,'a place for it').toBeTruthy();places.add(String(put));
   const lorry=now.lorries()[0];expect(lorry.state.place({uid:dolly.uid,typeId:dolly.typeId,pos:put,up:1,yaw:quarter(dolly.yaw+Math.PI/2)}).ok).toBe(true);
   if(least(lorry,[{uid:mats.uid,typeId:mats.typeId,yaw:quarter(mats.yaw+Math.PI/2)}]))bad.push(`seed ${seed}: dolly at ${put}`);}
  console.log(`ROOM ${bad.length} of ${seeds} goes leave the mats no play; the dolly went to ${[...places].join(' | ')}`);expect(places.size,'they do not always choose the same').toBeGreaterThan(1);expect(bad).toEqual([]);
 },30_000);
 it('on every shift the plan for a lorry leaves play wherever that can be done',()=>{
  const bad:string[]=[];for(const [n,level] of FORKLIFT_LEVELS.entries()){const g=game(n);for(const [t,lorry] of g.lorries().entries()){
   const left:ToLoad[]=g.cargos.filter((c:any)=>c.truck===t).map((c:any)=>({uid:c.uid,typeId:c.typeId,yaw:quarter(c.yaw+Math.PI/2)}));if(!left.length)continue;const can=least(lorry,left);
   for(let seed=21;seed<=26;seed++){const p=packing(lorry,left,24,2,dice(seed))??packing(lorry,left,0,2,dice(seed));expect(p,`${level.id} ${seed}`).toBeTruthy();const state=lorry.state.clone();let tight=0;for(const put of p!.puts){const l=left.find(q=>q.uid===put.uid)!;if(noPlay(state,put.pos,state.dimsOf(l.typeId,1,l.yaw)))tight++;state.place({uid:l.uid,typeId:l.typeId,pos:put.pos,up:1,yaw:l.yaw});}
    if(tight&&!can)bad.push(`${level.id} lorry ${t+1} seed ${seed}: ${tight} with no play`);}}}
  expect(bad).toEqual([]);
 },58_000);
 /** The whole job with the crew, on a yard where somebody has already put the dolly down so that the gap left for the mats is exactly as long as they are. */
 const squeezed=(x:number)=>{
  const g=game(13),c=g.cargos.find((q:any)=>q.typeId==='base_plate_dolly'),mats=g.cargos.find((q:any)=>q.typeId==='flooring-heavy-pallet-loaded'),t=g.trucks[c.truck],yaw=quarter(c.yaw+Math.PI/2);
  Object.assign(g,{turn:new CrewTurn(),tries:0,own:0,briefing:0,introDriving:true,keys:new Set(),held:new Set(),joystick:{throttle:0,steer:0,pointer:null},lever:{value:0,id:null},crewsPress:false,trying:0,straps:[],lee:null,sendOff:null,banksman:new Banksman(g.lorries()),clearInputs(){},paused:false,manualPause:false,destroyed:false,toastTimer:0,room:{key:'',work:null,truck:0,found:null}});
  g.beginFinishClosing=()=>{g.finishing=true;};
  const pos=[x,0,6];expect(t.state.place({uid:c.uid,typeId:c.typeId,pos,up:1,yaw}).ok).toBe(true);c.state='loaded';const at=bedPlace(g.lorries()[c.truck],pos as any,t.state.dimsOf(c.typeId,1,yaw));c.group.position.set(at.x,at.y,at.z);c.group.quaternion.set(0,Math.sin(yaw*Math.PI/4),0,Math.cos(yaw*Math.PI/4));g.changed();
  const place=(q:any)=>g.trucks[q.truck].state.pieces.find((p:any)=>p.uid===q.uid);
  /** Runs until the crew hand it back or the lorry is sent; tells how much play the mats had when they went on. */
  let play:boolean|null=null;const run=(seconds:number)=>{for(let k=0;k<seconds*30&&g.turn.on&&!g.finishing;k++){const had=!!place(mats);g.work(1/30);const p=place(mats);if(p&&!had){const s=g.trucks[mats.truck].state.clone();s.remove(mats.uid);play=!noPlay(s,p.pos,s.dimsOf(p.typeId,1,p.yaw));}}};
  return {g,c,mats,place,run,played:()=>play};
 };
 it.each([0,1])('a dolly put down by the player at %i leaves 3.5 m for 3.5 m of mats: the crew move it first, and finish',x=>{
  const {g,run,played}=squeezed(x);g.crewPress('crew-whole');run(700);expect(g.finishing,`${g.loadedCount()}/${g.requiredCount()} ${g.said}`).toBe(true);expect(g.damage).toBe(0);expect(played(),`the mats went on with play: ${JSON.stringify(g.trucks[0].state.pieces.map((p:any)=>[p.typeId,p.pos,p.yaw]))}`).toBe(true);
 },58_000);
 it('one move at a time gets there too, and never ends a job with the mats left on the forks for good',()=>{
  const {g,run,played}=squeezed(1);let presses=0;for(;presses<40&&!g.finishing;presses++){g.crewPress('crew-next');expect(g.turn.on).toBe(true);run(200);}
  expect(g.finishing,`${presses} presses, ${g.loadedCount()}/${g.requiredCount()} ${g.said}`).toBe(true);expect(played()).toBe(true);
 },58_000);
 it('with the mats already up on the forks they put them down, make room and carry on',()=>{
  const {g,mats,run,played}=squeezed(1),b=g.solids().find((q:any)=>q.id===mats.uid);Object.assign(g.fork,{x:b.x,z:b.z-(mats.yaw?b.hw:b.hd)-machineOf(g.spec.id).face-.02,heading:0,speed:0,steer:0,lift:0});g.primaryAction();expect(g.carry?.uid).toBe(mats.uid);
  g.lookForRoom(Infinity);expect(g.promptText()).toContain('Put this down: Base plate dolly has to move first');
  g.crewPress('crew-whole');run(700);expect(g.finishing,`${g.loadedCount()}/${g.requiredCount()} ${g.said}`).toBe(true);expect(played()).toBe(true);
 },58_000);
 it('when there really is no way, they stop with the load on the ground, not up on the forks',()=>{
  const {g,mats}=squeezed(1),b=g.solids().find((q:any)=>q.id===mats.uid);Object.assign(g.fork,{x:b.x,z:b.z-(mats.yaw?b.hw:b.hd)-machineOf(g.spec.id).face-.02,heading:0,speed:0,steer:0,lift:0});g.primaryAction();
  // A wall all along the lorries: nothing can go on any more.
  const real=g.yard.bind(g);g.yard=()=>({...real(),solids:[...real().solids,{x:-2.6,z:0,yaw:0,hw:.1,hd:9,y0:0,y1:4,id:'wall'}]});g.crewPress('crew-whole');for(let k=0;k<900*30&&g.turn.on;k++)g.work(1/30);
  expect(g.turn.on).toBe(false);expect(g.said).toContain('No way round');expect(g.carry,'nothing left on the forks').toBeNull();
 },58_000);
 it('tells a player on their own which load has to move, and only then',()=>{
  const {g,c}=squeezed(1);g.lookForRoom(Infinity);expect(g.promptText()).toBe('Move Base plate dolly first: no room for Five heavy trackway mats');
  // Up to it, and the usual words for picking up take over; off the lorry, and there is nothing to say.
  g.trucks[c.truck].state.remove(c.uid);c.state='yard';g.changed();g.lookForRoom(Infinity);expect(g.roomWords()).toBeNull();
  for(const n of FORKLIFT_LEVELS.keys()){const fresh=game(n);Object.assign(fresh,{room:{key:'',work:null,truck:0,found:null}});fresh.lookForRoom(Infinity);expect(fresh.roomWords(),`shift ${n+1}`).toBeNull();}
 },30_000);
 it('how often play cannot be had at all',()=>{
  const none:string[]=[];let lorries=0;for(const [n] of FORKLIFT_LEVELS.entries()){const g=game(n);for(const [t,lorry] of g.lorries().entries()){const left=g.cargos.filter((c:any)=>c.truck===t).map((c:any)=>({uid:c.uid,typeId:c.typeId,yaw:quarter(c.yaw+Math.PI/2)}));if(!left.length)continue;lorries++;const k=least(lorry,left);if(k)none.push(`shift ${n+1} lorry ${t+1}: ${k} of ${left.length}`);}}
  console.log(`ROOM no play possible on ${none.length} of ${lorries} lorries: ${none.join(', ')||'none'}`);
 },30_000);
 it('however far in a player gets a load, on every shift, the forks can fetch it back',()=>{
  let tried=0;for(const n of FORKLIFT_LEVELS.keys()){const kinds=new Set<string>(),all=game(n);
   for(const [i,k] of all.cargos.entries()){if(kinds.has(k.typeId+k.truck))continue;kinds.add(k.typeId+k.truck);tried++;
    // Taken right on the tips, and driven in until the machine touches the lorry.
    const g=game(n),c=g.cargos[i],t=g.trucks[c.truck],m=machineOf(g.spec.id),b=g.solids().find((q:any)=>q.id===c.uid);Object.assign(g.fork,{x:b.x,z:b.z-(m.tip-.06),heading:0,speed:0,steer:0,lift:0});g.primaryAction();expect(g.carry?.uid,`shift ${n+1} ${k.typeId}`).toBe(c.uid);
    Object.assign(g.fork,{x:t.x-6.5,z:0,heading:Math.PI/2,lift:.62});for(let s=0;s<420;s++)tick(g,{throttle:.3});
    g.primaryAction();for(let s=0;s<200&&g.carry;s++)tick(g);const p=t.state.pieces.find((q:any)=>q.uid===c.uid);expect(p,`shift ${n+1} ${k.typeId} goes down: ${g.said}`).toBeTruthy();
    for(let s=0;s<90;s++)tick(g,{throttle:-.5});g.fork.speed=0;const on=()=>g.solids().find((q:any)=>q.id===c.uid);let ready=false;
    for(let s=0;s<500&&!ready;s++){const up=on().y0+.16-g.forkHeight();tick(g,{throttle:Math.abs(up)<.05?.25:0,lift:Math.max(-1,Math.min(1,up*8))});ready=pickState(m,g.pose(),g.forkHeight(),on())==='ready';}
    expect(ready,`shift ${n+1} ${k.typeId} at ${p.pos} comes off again`).toBe(true);}}
  expect(tried).toBeGreaterThan(30);
 },58_000);
});
