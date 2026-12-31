import {landing} from '../plant/lamp-focus';
import {COLOURS,barInit,copyFlown,printOf,type Flown,type FlownLamp} from '../truss/flown-bar';
import type {DesignDef} from '../truss/studio';
import {HALL_LEFT,crossOf} from '../venues/rig-slots';
import {SHIFTS,beginShift,freshSave,lampAt,readRun,score,stepsOf,type LampPlan,type ShiftPlan,type TrussSave} from './truss-plan';
/** A bar the player drew, as a job for the Truss and Hoists hall, and what their
 * hands did put back on the drawing. The three shifts know nothing about it. */
export const OWN_KEY='loadout.own-bar.v1';
/** One hang at a time. `crewDid`: the steps where the crew did the part that counts, pointing a light or the last lift. */
export type OwnBar={v:2;designId:string;print:string;crewDid:number[];run:TrussSave};
/** GUESS: how far from its tape the crew leave each light, so that none starts against a motor or the light beside it. */
const LEFT_AT:Readonly<Record<number,number>>={4:-.7,5:.75,7:-.7,10:-.7,11:.75,13:-.7,14:.75};
const round=(n:number)=>Math.round(n*1e4)/1e4;
/** Shift two with the player's own lights on it. Only the four pins of the two lengths the player wheels in. */
export function planOf(d:Pick<DesignDef,'name'|'flown'>):ShiftPlan{
 const base=SHIFTS[1],lamps=[...d.flown!.lamps].sort((a,b)=>a.at-b.at).map((l,i):LampPlan=>{
  const x=HALL_LEFT+l.at,cross=crossOf(l.at,l.target),side=cross.x>x?-1:1;
  return {x,off:LEFT_AT[l.at]??.7,mark:{x:round(cross.x),z:round(cross.z)},/* found pointing back towards the middle, never already on its cross */found:{pan:side*[.34,.4,.36][i%3],tilt:[.12,-.08,.1][i%3]},slip:0,colour:COLOURS[l.colour].hex};
 });
 return {...base,name:d.name,brief:'This is the bar you drew. Hang each light in its place, point it at its cross, then lift it.',/* the crew have the two outside ones up, so the player sees how it should look and hangs the one between them */chains:[1],pins:base.pins.filter(p=>p.joint>2),lamps};
}
const fresh=():TrussSave=>beginShift({...freshSave(),stars:[0,0,0]},2);
export const beginOwn=(d:DesignDef):OwnBar=>({v:2,designId:d.id,print:printOf(d),crewDid:[],run:fresh()});
/** The first of two chains was the player's too in the first version: everything after it is now one step sooner. */
function newer(o:Partial<OwnBar>):Partial<OwnBar>{
 const r=o.run!,n=r.step;if((o as {v:number}).v!==1)return o;
 return {...o,v:2,crewDid:Array.isArray(o.crewDid)?o.crewDid.map(i=>i-1):o.crewDid,run:n>0?{...r,step:n-1}:{...r,rig:fresh().rig}};
}
/** What is saved for this drawing. 'other': work under way on another bar, or on this one before it was redrawn. */
export function readOwn(text:string|null,d:DesignDef):OwnBar|'other'|null{
 if(!text)return null;let o:Partial<OwnBar>;try{o=JSON.parse(text);}catch{return null;}
 if(!o||typeof o!=='object'||o.v!==2&&(o as {v?:number}).v!==1||typeof o.designId!=='string'||typeof o.print!=='string'||!o.run||typeof o.run!=='object')return null;
 if(o.designId!==d.id||o.print!==printOf(d))return o.run.phase==='work'?'other':null;o=newer(o);
 const plan=planOf(d),run=readRun(o.run!,plan,fresh()),steps=stepsOf(plan).length;if(!run||!Array.isArray(o.crewDid)||!o.crewDid.every(n=>Number.isInteger(n)&&n>=0&&n<steps))return null;
 return {v:2,designId:d.id,print:printOf(d),crewDid:[...new Set(o.crewDid)],run};
}
/** Whether the crew's hands on this step cost the player the stamp: pointing a light, and flying it. */
export function crewCounts(plan:ShiftPlan,step:number,pointing:boolean){const s=stepsOf(plan)[step]?.do;return s==='fly'||s==='lamp'&&pointing;}
export function noteCrew(o:OwnBar,step:number){if(!o.crewDid.includes(step))o.crewDid.push(step);}
/** The drawing with what the hands did on it. The miss is kept, not the angle, so it is right at any height. */
export function handBack(d:DesignDef,o:OwnBar,now=Date.now()):DesignDef{
 if(!d.flown||o.run.phase!=='result'||o.designId!==d.id||o.print!==printOf(d))return d;const plan=planOf(d),flown:Flown=copyFlown(d.flown);
 plan.lamps.forEach((l,i)=>{const w=o.run.lamps[i],to=flown.lamps.find(q=>HALL_LEFT+q.at===l.x)!,p=landing(lampAt(plan,i,w.x),w.aim);to.hung={slip:round(w.x-l.x),x:round(p.x-l.mark.x),z:round(p.z-l.mark.z)};});
 const {stars}=score(plan,{hooks:o.run.hookMiss,lamps:o.run.lamps.map(l=>l.miss),...o.run.final},o.run.tally);
 flown.built={stars,mine:o.crewDid.length===0,print:o.print,at:now};return {...d,flown,updatedAt:now};
}
export const stampOf=(f:Flown|undefined)=>!f?.built?'':f.built.mine?'Hung by you':'Hung with the crew';
/** A fixed bar to try the job with until there is a screen to draw one on. */
export const TRY_ID='try-first-rig';
export const TRY_LAMPS:readonly FlownLamp[]=[{at:4,colour:1,target:{x:-3.2,z:.8}},{at:7,colour:0,target:{x:.4,z:-1.2}},{at:13,colour:3,target:{x:3.4,z:1.4}}];
export const tryBar=()=>barInit('My First Rig',TRY_LAMPS);
