import {wrapAngle} from '../plant/forklift-motion';
import {PEDESTRIAN_RADIUS,type PedestrianSolid} from '../render/pedestrian-nav';
import {ON_FOOT,WayAhead as Ahead,type Goal,type Lead} from '../render/way-ahead';
import {walkable} from '../changeover/stage-walk';
import type {CableJob} from './cable-job';
import type {Pt} from './cable-line';
import {ENDS,PIECE,TRUNK,siteSolids,slotSpot,wideWay} from './cable-plan';
export type {Goal,Lead};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export function goalOf(j:CableJob):Goal|null{
 const s=j.s;if(j.mode==='push'){const p=j.pose,e=(['stage','foh'] as const).slice().sort((a,b)=>gap(ENDS[a],p)-gap(ENDS[b],p))[0];return {...ENDS[e],text:ENDS[e].short};}
 if(j.mode==='pull'){const e=ENDS[j.far!];return {x:e.x,z:e.z,text:e.short};}if(j.mode==='carry'){const k=j.nextSlot(j.me.hands(.62));return k<0?null:{...slotSpot(s.cx,k),text:'Ramp line'};}
 if(j.mode!=='walk')return null;/* Ramps first is the proper way, so that is where it points. The button still offers the cable end. */const p=j.source();if(p)return {x:p.x,z:p.z,text:'Ramps',stands:j.lifts(p,j.me)};if(j.unlaid&&s.cable!=='trunk')return null;
 if(s.cable==='trunk')return {...j.feed!.ground,text:'Cable end'};const i=j.nextIn();return i>=0?{...j.kneel(i),text:s.pieces[i].in?'Shut the lid':'Cable in'}:null;
}
/** The other thing that can be done just now: the cable end can be fetched before the ramps. */
export function otherGoal(j:CableJob):Goal|null{return j.mode==='walk'&&j.s.cable==='trunk'&&j.feed&&j.source()?{...j.feed.ground,text:'Cable end'}:null;}
/** Coming round slowly, so the stick never swaps over in the hand. */
export const comeRound=(yaw:number,to:number,quick:number,dt:number)=>{const turn=wrapAngle(to-yaw);return wrapAngle(yaw+Math.max(-dt*quick,Math.min(dt*quick,turn))*Math.min(1,Math.abs(turn)*2+.05));};
const other=(o:PedestrianSolid)=>o.id==='mate'||o.id==='held';
/** Room to walk with, widest first: an elbow, half a ramp, or the trunk. It only squeezes through where there is no other way. */
const ROOM={walk:ON_FOOT,carry:[PIECE.len/2+.12,...ON_FOOT],push:[Math.hypot(TRUNK.hx,TRUNK.hz)+.1,TRUNK.hz,TRUNK.hx+.05]} as const;
/** The shared way ahead, told what is in the player's hands here. */
export class WayAhead{
 private ahead=new Ahead();private leg=0;private key='';get plans(){return this.ahead.plans;}
 reset(){this.ahead.reset();this.leg=0;this.key='';}
 look(j:CableJob,dt:number,goal:Goal|null=goalOf(j)):Lead|null{
  if(!goal){this.reset();return null;}
  const mode=j.mode as 'walk'|'carry'|'push'|'pull',push=mode==='push',m=j.mate.walk,key=mode+goal.text+goal.x+','+goal.z;if(key!==this.key){this.key=key;this.leg=0;}
  return this.ahead.look({from:push?j.pose:j.me,speed:j.me.speed,mode,rooms:ROOM[mode==='pull'?'walk':mode],solids:()=>push?walkable(siteSolids()):j.around('me').filter(o=>!other(o)),
   movers:push?[]:[{x:m.x,z:m.z,speed:m.speed,half:Math.max(.2,(j.berth-PEDESTRIAN_RADIUS)*.93),solid:j.around('me').filter(other)}],...mode==='pull'?{by:this.legs(j,goal)}:{}},dt,goal);
 }
 /** The cable is walked out the wide way the crew take, so that it catches on nothing. */
 private legs(j:CableJob,goal:Pt):Pt[]{const way=wideWay(j.s.start!,j.s.cx),s=j.s.start==='foh'?1:-1;while(this.leg<way.length&&(gap(way[this.leg],j.me)<1||(j.me.z-way[this.leg].z)*s>.5))this.leg++;return [...way.slice(this.leg),goal];}
}
