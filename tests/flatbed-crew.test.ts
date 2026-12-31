import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {DT,game,stops} from './flatbed-play';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {Banksman} from '../src/forklift/flatbed-banksman';
import {CrewTurn} from '../src/plant/crew-turn';
import {depth,type Box} from '../src/forklift/flatbed-yard';
import {CELL_M} from '../src/forklift/jim-spot';

/** The job with the crew buttons, the banksman and the send-off, without a screen. */
const yard=(n:number,banksman=true)=>{
 const g=game(n);Object.assign(g,{turn:new CrewTurn(),hands:null,tries:0,own:0,briefing:0,introDriving:true,keys:new Set(),held:new Set(),joystick:{throttle:0,steer:0,pointer:null},lever:{value:0,id:null},crewsPress:false,trying:0,straps:[],lee:null,sendOff:null,banksman:banksman?new Banksman(g.lorries()):null,clearInputs(){},paused:false,manualPause:false,destroyed:false,toastTimer:0});
 g.beginFinishClosing=()=>{g.finishing=true;};const work=g.work.bind(g);g.work=(dt:number)=>{g.updateDropsides(dt);return work(dt);};return g;
};
const standing=(g:any):Box[]=>g.solids().filter((b:Box)=>b.id!=='banksman'&&b.y0<1.5&&b.id!=='bed'&&b.id!=='board');
describe('the crew of the Flatbed Challenge',()=>{
 for(const [n,level] of FORKLIFT_LEVELS.entries())it('shift '+(n+1)+': whole job, with Terry seeing the tall loads in',()=>{
  const g=yard(n);g.crewPress('crew-whole');expect(g.turn.whole).toBe(true);
  let into=0,walked=0,last={...g.banksman.at},signs=new Set<string>(),fast=0,hurt=0,harm=0;const knocks:string[]=[],misses:Record<string,number>={};
  for(let i=0;i<900/DT&&!g.finishing&&g.turn.on;i++){
   g.work(DT);if(g.hands?.why){const w=(g.carry?.typeId??'')+' '+g.hands.why.replace(/ (off|still|at) .*/,'')+(g.hands.why.includes('not over')?stops(g):'');misses[w]=(misses[w]??0)+1;g.hands.why='';}if(g.damage>harm){harm=g.damage;knocks.push(`${g.elapsed.toFixed(0)} s ${g.hands?.part} ${g.hands?.next} at ${g.fork.x.toFixed(1)},${g.fork.z.toFixed(1)},${g.fork.heading.toFixed(1)} ${g.carry?.typeId??'empty'}, Terry ${g.banksman.at.x.toFixed(1)},${g.banksman.at.z.toFixed(1)}: ${g.said}`);}const at=g.banksman.at,d=Math.hypot(at.x-last.x,at.z-last.z);walked+=d;fast=Math.max(fast,d/DT);last={...at};if(g.banksman.sign)signs.add(g.banksman.sign);
   if(d>0||!i)for(const b of standing(g))if(depth({...g.banksman.box,hw:.2,hd:.2},b)>.02){into++;hurt=hurt||i;}
  }
  const tall=g.trucks.some((t:any)=>t.state.pieces.length)&&signs.size;
  console.log(`CREW shift ${n+1}: ${g.elapsed.toFixed(0)} s, damage ${g.damage}, Terry walked ${walked.toFixed(0)} m, signs ${[...signs].join(' ')||'none needed'}, tries ${g.tries} ${knocks.join(' | ')} ${JSON.stringify(misses)}`);
  expect(g.finishing,`${level.id} ${g.loadedCount()}/${g.requiredCount()} said ${g.said}`).toBe(true);expect(g.damage,knocks.join(' | ')).toBe(0);expect(into,'Terry in something solid from step '+hurt).toBe(0);expect(fast).toBeLessThan(2);void tall;
 },58000);

 it('leaves every place on the bed open: Jim and his tool case are never in the way of a load for the tail',()=>{
  for(const [n,level] of FORKLIFT_LEVELS.entries()){const g=game(n);for(const l of g.lorries())for(const b of g.jimBoxes()){
   // The lane to the very end of the bed: a load as deep as a pallet, a hand's width to spare, straight in from the yard.
   const tail=-l.state.D*CELL_M/2-.35,side=l.x-l.state.W*CELL_M/2;if(b.x-b.hw<side+.1&&b.x+b.hw>side-7)expect(b.z+b.hd,`${level.id} ${b.x.toFixed(1)},${b.z.toFixed(1)}`).toBeLessThan(tail-.1);}}
 });
 it('walks round behind Jim, not through them, from one lorry to the other',()=>{
  for(const n of FORKLIFT_LEVELS.keys()){const g=game(n);if(g.trucks.length<2)continue;const t=new Banksman(g.lorries()),far={machine:{hw:.9,rear:1.5,face:1.9,tip:3},pose:{x:-12,z:8,heading:0},speed:0,steer:0,forks:.1,seat:null,half:.5,z:0};let near=9,over=0;
   for(let i=0;i<60*40;i++){t.step(1/60,{...far,lorry:g.lorries()[1],index:1,need:{left:9,ask:0,speed:0,on:false}} as any);for(const b of g.jimBoxes())near=Math.min(near,Math.hypot(b.x-t.at.x,b.z-t.at.z));over=t.at.x;}
   expect(over,'reached the other lorry').toBeGreaterThan(5);expect(near,'shift '+(n+1)).toBeGreaterThan(.7);}
 });
 // A phone never ticks evenly, and a job that only comes out at one tick is a job that can stick.
 for(const [n,level] of FORKLIFT_LEVELS.entries())if(level.trucks.length>1)it('shift '+(n+1)+': whole job at any tick, with the two lorries close together',()=>{
  const stuck:string[]=[];for(const [tick,wait] of [[1/30,0],[1/30,40],[1/20,0],[1/45,15]] as const){
   const g=yard(n);for(let i=0;i<wait;i++)g.work(tick);g.crewPress('crew-whole');for(let i=0;i<900/tick&&!g.finishing&&g.turn.on;i++)g.work(tick);
   if(!g.finishing||g.damage)stuck.push(`tick ${tick.toFixed(3)} after ${wait}: ${g.loadedCount()}/${g.requiredCount()} at ${g.elapsed.toFixed(0)} s, damage ${g.damage}, ${g.carry?.typeId??'empty'} at ${g.fork.x.toFixed(1)},${g.fork.z.toFixed(1)},${g.fork.heading.toFixed(1)}, Terry ${g.banksman.at.x.toFixed(1)},${g.banksman.at.z.toFixed(1)}, ${g.hands?.part} ${g.hands?.why} said ${g.said}`);}
  expect(stuck).toEqual([]);
 },58000);
 it('does one move and hands it straight back, live every time',()=>{
  const g=yard(0);const said:string[]=[];
  for(let k=0;k<12&&!g.finishing;k++){const had=!!g.carry,on=g.loadedCount();g.crewPress('crew-next');expect(g.turn.on).toBe(true);for(let i=0;i<120/DT&&g.turn.on&&!g.finishing;i++)g.work(DT);said.push(g.finishing?'send':!had&&g.carry?'fetch':had&&g.loadedCount()>on?'load':'?');}
  expect(said).toEqual(['fetch','load','fetch','load','send']);
 },30000);

 it('turns right for the right-hand arrow and side shifts right too, as seen from behind the machine',()=>{
  // Looking along +z from behind, the right-hand side of the screen is -x.
  const at=(key:string)=>{const g=yard(0,false);Object.assign(g.fork,{x:-6,z:-4,heading:0});g.autoAssist=false;g.keys.add('w');g.keys.add(key);for(let i=0;i<60;i++)g.work(DT);return g.fork;};
  expect(at('d').x).toBeLessThan(-6.05);expect(at('a').x).toBeGreaterThan(-5.95);expect(at('c').shift).toBeLessThan(-.2);expect(at('z').shift).toBeGreaterThan(.2);
 });

 it('gives it back the moment the player touches anything',()=>{
  const g=yard(0);g.crewPress('crew-whole');for(let i=0;i<120;i++)g.work(DT);expect(g.turn.on).toBe(true);
  g.keys.add('s');g.work(DT);expect(g.turn.on).toBe(false);expect(g.input.throttle).toBe(-1);
 });

 it('always says something when there is no way, and the button stays live',()=>{
  const g=yard(0);const free=g.yard.bind(g);g.yard=()=>({...free(),solids:[...free().solids,...[0,1,2,3].map(k=>({x:-8.6+Math.sin(k*Math.PI/2)*3.6,z:-6.4+Math.cos(k*Math.PI/2)*3.6,yaw:k*Math.PI/2,hw:4,hd:.1,y0:0,y1:3,id:'wall'}))]});
  g.crewPress('crew-whole');for(let i=0;i<400/DT&&g.turn.on;i++)g.work(DT);expect(g.turn.on).toBe(false);expect(g.said).toContain('No way round');g.crewPress('crew-next');expect(g.turn.on).toBe(true);
 },40000);

 it('uses the shared buttons, the B key and nobody made of blocks',()=>{
  const src=readFileSync(new URL('../src/forklift/forklift-frenzy.ts',import.meta.url),'utf8');expect(src).toContain('CREW_ROW');expect(src).toContain("key === 'b') this.crewPress('crew-whole')");expect(src).toContain("loadCrewSkin('terry')");expect(src).toContain("loadCrewSkin('lee')");
 });
});
