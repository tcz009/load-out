import {expect,it} from 'vitest';
import {EndAssist,backOff,planDrive} from '../src/stadium/end-assist';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {PIECES,REACH,bedSlot} from '../src/stadium/end-plan';
import {LORRY_FRONT} from '../src/stadium/end-routes';
import {axle} from '../src/plant/forklift-motion';
/* At the lorry with a full stillage, 22 degrees off square and too near to turn:
 * there is no road from there, and all the screen said was to square up. The
 * browser test's driver waited there for four and a half minutes. */
const DT=1/40;
function at(x:number,z:number,heading:number){
 const s=freshSave(),l=s.stillages[3];s.phase='work';s.aboard=true;s.stand=s.stand.map(()=>false);Object.assign(l,{at:'forks',sorted:true,strapped:true,pieces:PIECES.flatMap((p,i)=>p.kind===l.kind?[i]:[]).slice(0,9)});
 /* the next gap is the middle one */Object.assign(s.stillages[1],{at:'lorry',lorry:0,...bedSlot(2),strapped:true,sorted:true});
 Object.assign(s.fork.pose,{x,z,heading,fork:.357});s.fork={...s.fork,carrying:true,hold:{x:0,z:REACH,yaw:0}};const j=new EndJob(s);j.step(DT,{});j.events=[];return j;
}
const STUCK=[21.008,-10.02,-2.754] as const,berth=(j:EndJob)=>({x:bedSlot(j.freeBed()).x,z:LORRY_FRONT+.25,h:Math.PI});
it('too near the lorry to square up: they are sent back, and from there it can be done',()=>{
 const j=at(...STUCK);expect(j.held?.sorted&&j.lorryHere).toBe(true);expect(planDrive(j,berth(j),false,true,30000)).toBeNull();
 let to=backOff(j);expect(to).not.toBeNull();expect(to!.z).toBeGreaterThan(axle(j.motion.pose).z+1.5);
 let t=0;for(;to&&t<20;t+=DT){j.step(DT,{drive:{throttle:-.6,steer:0,lift:0}});j.events=[];to=backOff(j,true);}
 expect(t).toBeLessThan(12);expect(planDrive(j,berth(j),false,true,30000)).not.toBeNull();
});
it('“Crew does it” from there gets it on to the lorry',()=>{const j=at(...STUCK),a=new EndAssist(),l=j.held!;let t=0;for(;l.at==='forks'&&t<120;t+=DT){const n=a.next(DT,j);expect(n.lost).toBe(false);if(n.press)j.press();j.step(DT,n.input);j.events=[];}expect(l.at).toBe('lorry');});
it('nobody who comes in straight is told to back off',()=>{const j=at(12,-7,Math.PI/2),a=new EndAssist(),l=j.held!;let told=0,t=0;for(;l.at==='forks'&&t<120;t+=DT){const n=a.next(DT,j);if(n.press)j.press();j.step(DT,n.input);j.events=[];if(backOff(j))told+=DT;}expect(l.at).toBe('lorry');expect(told).toBe(0);});
