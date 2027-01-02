import {describe,expect,it} from 'vitest';
import {MedicSim} from '../src/medic/medic-sim';
import {START,crowdHomes,hash} from '../src/medic/medic-plan';
import {CrewTurn} from '../src/plant/crew-turn';
type Push={want:{x:number;z:number};hold:boolean;press:boolean};
/** Plays it the way the page does: whatever time has gone by, cut into small steps. `who` is the player; the crew finish what they leave. */
function play(s:MedicSim,frame:number,who?:(s:MedicSim,t:number)=>Push|null,most=240){
 const seen:string[]=[],faults=new Set<string>(),turn=new CrewTurn();let t=0,fast=0,x=s.centre.x,z=s.centre.z;
 while(s.phase!=='done'&&t<most)turn.run(frame,dt=>{const c=who?.(s,t)??s.crew(),was=s.phase,led=s.led;s.step(dt,c.want,c.hold,c.press,s.heading);t+=dt;if(was!=='later'&&s.led===led)fast=Math.max(fast,Math.hypot(s.centre.x-x,s.centre.z-z)/dt);x=s.centre.x;z=s.centre.z;if(seen.at(-1)!==s.phase)seen.push(s.phase);for(const f of s.faults())faults.add(s.phase+': '+f);});
 return {seen,faults:[...faults],t,fast};}
const STARTS=[[START.x,START.z],[0,-16],[7,-15],[-12,-3],[-3,-.9],[7.5,-2],[0,-6]] as const;
describe('Nia in the crowd',()=>{
 it('has a crowd to walk through',()=>{expect(crowdHomes().length).toBeGreaterThan(45);});
 for(const [x,z] of STARTS)it('plays to the end from '+x+','+z+', nobody through anybody',()=>{const r=play(new MedicSim({x,z}),1/60);expect(r.faults).toEqual([]);expect(r.seen.at(-1)).toBe('done');expect(r.t).toBeLessThan(75);expect(r.fast).toBeLessThan(1.9);});
 for(const frame of [.1,.3])it('does not lock up with a picture every '+frame+' s',()=>{for(const [x,z] of STARTS){const r=play(new MedicSim({x,z}),frame);expect(r.faults).toEqual([]);expect(r.seen.at(-1)).toBe('done');}});
 it('puts up with a player who wanders about, leans on everything and presses too soon',()=>{for(let n=0;n<12;n++){const first:Record<string,number>={};
  const r=play(new MedicSim(),1/30,(s,t)=>{const since=t-(first[s.phase]??=t);if(since>14||!['find','lead','water','carry'].includes(s.phase))return null;const a=hash(n*50+Math.floor(t*.7))*Math.PI*2;return {want:{x:Math.sin(a),z:Math.cos(a)},hold:false,press:hash(Math.floor(t*9)+n)>.8};});
  expect(r.faults,'player '+n).toEqual([]);expect(r.seen.at(-1),'player '+n).toBe('done');}});
 it('waits for the hand: let go half way down and they stay there until it is held again',()=>{const s=new MedicSim();while(!(s.phase==='lower'&&s.down>.4)){const c=s.crew();s.step(1/40,c.want,c.hold,c.press,s.heading);}const at=s.down;for(let i=0;i<120;i++)s.step(1/40,{x:0,z:0},false,false,0);expect(s.down).toBe(at);expect(play(s,1/40).seen.at(-1)).toBe('done');});
 it('would catch a crowd that does not make room',()=>{const s=new MedicSim(),open=s as unknown as {people():void;around():unknown[]};open.people=()=>{};open.around=()=>[];expect(play(s,1/40).faults.length).toBeGreaterThan(0);});
});
