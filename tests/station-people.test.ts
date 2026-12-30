import {expect,it} from 'vitest';
import {exteriorStep,initialExterior,type Action,type ExteriorState} from '../src/stadium-exterior/exterior-plan';
import {STATION,StationDrive} from '../src/stadium-exterior/station-drive';
import {RecoveryDrive,parkStation} from '../src/stadium-exterior/station-recovery';
import {StationCrew,crewStep} from '../src/stadium-exterior/station-crew';
import {BOARD,FANS,FAN_ROOM,StationPeople,fanAt,toPlant} from '../src/stadium-exterior/station-people';
/** All ten loads in and all ten back by the crew: both banksmen walk, never jump,
 * are never touched by plant or a load, and are on their mark before a lift. */
it('the banksmen walk to their mark and keep clear of the plant the whole job',()=>{
 let s:ExteriorState=initialExterior(),d:StationDrive|null=new StationDrive(s),clock=0,people:StationPeople|null=null,parked:ReturnType<typeof parkStation>|null=null,fast=0,near=9,where='',late=0;const crew=new StationCrew(),DT=1/40;
 const apply=(a:Action)=>{const r=exteriorStep(s,a);expect(r.issue).toBeUndefined();s=r.state;if(d instanceof RecoveryDrive&&a.type==='return')d.acceptReturn(s);};
 for(;s.phase!=='complete'&&clock<9000;clock+=DT){
  if(!d){const w=s.phase;apply(crewStep(s)!);if(w==='clear'&&(s.phase as string)==='return'){d=RecoveryDrive.resume(s,parked);people=null;}continue;}
  const v=d.vehicle(s);if(v==='done'){if(s.delivered.length<10)d.startReturn(s);else{parked=parkStation(d,s);d=null;}continue;}
  if(v==='hold')apply({type:'hold'});if((v==='yard'||v==='arena')&&!s.banksmanReady&&d.canSpot(s))apply({type:'spot'});
  const a=d.step(s,true,d.canDrive(s,true)?crew.input(d,s,DT):{throttle:0,steer:0,lift:0},DT);if(a)apply(a);people??=new StationPeople(d,s);
  const was=[people.yard,people.arena].map(f=>({...f}));people.step(d,s,DT);
  [people.yard,people.arena].forEach((f,i)=>{fast=Math.max(fast,Math.hypot(f.x-was[i].x,f.z-was[i].z)/DT);const n=toPlant(f.x,f.z,d!);if(n<near){near=n;where=(i?'arena ':'yard ')+v+' '+s.phase+' '+d!.activeTag+' at '+f.x.toFixed(1)+','+f.z.toFixed(1)+(d!.returning?' returning '+d!.returnStage:'');}});
  const now=d.vehicle(s);if((now==='yard'||now==='arena')&&d.forklift.carrying&&Math.abs((now==='yard'?people.yard:people.arena).x-(STATION.truckX+2.4))>.05)late+=DT;
 }
 if(process.env.STATION)process.stderr.write('> fast '+fast.toFixed(2)+' near '+near.toFixed(2)+' '+where+' late '+late.toFixed(1)+' clock '+clock.toFixed(0)+'\n');
 expect(s.phase).toBe('complete');expect(fast).toBeLessThan(1.67);expect(near,where).toBeGreaterThan(.5);expect(late).toBe(0);
},60000);
it('the little fans on the board walk, and none goes through another',()=>{
 let near=9,fast=0;for(const back of [false,true])for(let t=0;t<30;t+=.05){const at=Array.from({length:FANS},(_,i)=>fanAt(i,t,back)),next=at.map((_,i)=>fanAt(i,t+.05,back));
  at.forEach((p,i)=>{const v=Math.hypot(next[i].x-p.x,next[i].z-p.z)/.05;if(v<50)fast=Math.max(fast,v);at.slice(i+1).forEach(q=>near=Math.min(near,Math.hypot(p.x-q.x,p.z-q.z)));});}
 // Leaving through one door and coming in at the other is not a step.
 expect(fast/BOARD).toBeLessThan(1.67);expect(near).toBeGreaterThan(FAN_ROOM);
});
