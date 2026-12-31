import type {Solid} from '../plant/forklift-motion';
import {validAim,type Aim,type FocusLamp,type FocusRule} from '../plant/lamp-focus';
import {LIFT,type LiftPose} from '../scissor/scissor-motion';
import type {Walkway} from '../scissor/scissor-plan';
/** Truss and Hoists: the hall, the three drawings, the order of work, the score
 * and the save. Pure data and arithmetic; the scene draws what is written here.
 *
 * From the owner: the run sizes and hoist counts of shifts two and three, the
 * order of work, the motor sitting down at the truss and climbing with it, and
 * the lights going on while the truss is low. Everything else marked GUESS is
 * chosen for play and is easy to change here. A game, not a way to lift
 * anything: there are no loads or ratings in it. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
// GUESS: hall size, beam height and beam spacing. The hall is made up.
export const HALL={x0:-16,x1:20.5,z0:-9.5,z1:11,h:9.4} as const;
export const BEAMS={y:7.9,/** GUESS: half its width, and its underside and top above `y` */half:.1,under:.005,top:.205,xs:[-14,-10.5,-7,-3.5,0,3.5,7,10.5,14,17.5]} as const;
/** The run lies along z = 0. Sizes of the supplied box truss. */
export const TRUSS={size:.338,chord:.135,half:.169} as const;
/** GUESS: underside of the truss on its blocks and on the trolley. */
export const REST=.2,RIDE=.46;
/** Floated to working height: about shoulder height, as in the owner's photo. The crew stand right beside it
 * while it is stopped here; keeping people out from under it is a rule for flying it. */
export const WORK=1.35;
/** Lamp centre below the underside of the truss. */
export const HANG=.25;
export type Corner=0|1|2|3;
/** Front top, front bottom, back top, back bottom. GUESS: one pin for each corner tube of a joint. */
export const CORNERS:readonly {side:1|-1;top:boolean;name:string}[]=[{side:1,top:true,name:'front top'},{side:1,top:false,name:'front bottom'},{side:-1,top:true,name:'back top'},{side:-1,top:false,name:'back bottom'}];
export type PinRule={/** how near the hole counts, metres */hole:number;/** hammer swings a second */beat:number;/** half width of the sweet part, in turns */sweet:number};
export type KitList={long:number;short:number;hoists:number};
export type LampPlan={x:number;/** where the crew left it hanging, from its mark */off:number;/** its tape cross on the floor while the truss is low */mark:{x:number;z:number};found:Aim;slip:-1|0|1;/** white unless it is given */colour?:number};
export type Walk={path:Walkway;during:'lay'|'fly'};
export type Block={kind:'case'|'tall'|'low'|'truss'|'motor';x:number;z:number;yaw?:number};
/** Visible footprints, half sizes in metres. */
export const BLOCK_SIZE:Record<Block['kind'],{hx:number;hz:number;h:number}>={case:{hx:.765,hz:.47,h:.945},low:{hx:.765,hz:.47,h:.475},tall:{hx:.415,hz:.277,h:1.02},truss:{hx:1.5,hz:.35,h:.76},motor:{hx:.416,hz:.316,h:.621}};
export type ShiftPlan={
 id:1|2|3;name:string;brief:string;/** left end of the run */x0:number;/** lengths from left to right, in metres */lengths:readonly (3|1)[];
 hoists:readonly number[];/** how fast each motor really runs */rates:readonly number[];/** loose chain each one starts with */slack:readonly number[];
 /** lengths the player wheels in; the crew have laid the rest */lay:readonly number[];/** pins the player drives */pins:readonly {joint:number;corner:Corner}[];
 lamps:readonly LampPlan[];/** the motor chains the player puts up, when it is not the first `RIGGED` */chains?:readonly number[];cable:boolean;pin:PinRule;focus:FocusRule;
 /** the line on the drawing: underside of the truss */trim:number;/** how near it must stop */near:number;/** most one end may be above the other */level:number;/** GUESS: where the red pipe hangs across the run */pipe:number;/** GUESS: where the scissor lift is left out of the way */bay:{x:number;z:number;heading:number};
 /** the levers show centimetres */numbers:boolean;walks:readonly Walk[];blocks:readonly Block[];
};
const lamp=(x:number,off:number,mx:number,mz:number,pan:number,tilt:number,slip:-1|0|1=0):LampPlan=>({x,off,mark:{x:mx,z:mz},found:{pan,tilt},slip});
const row=(kind:Block['kind'],x:number,z:number,n:number,gap:number):Block[]=>Array.from({length:n},(_,i)=>({kind,x:x+i*gap,z}));
export const SHIFTS:readonly ShiftPlan[]=[
 {id:1,name:'First lift',brief:'A truss is the metal beam the show lights hang from. Build this one on the floor, then lift it up to the roof.',x0:-4.75,lengths:[3,3],hoists:[-3.5,0],rates:[1,.93],slack:[.1,.2],lay:[0,1],
  pins:[{joint:0,corner:0},{joint:0,corner:1},{joint:0,corner:2},{joint:0,corner:3}],lamps:[],cable:false,pin:{hole:.012,beat:.62,sweet:.1},focus:{ring:.3,spot:.12,creep:0},
  trim:4.2,near:.14,level:.14,pipe:-.55,bay:{x:5.2,z:-4.6,heading:-Math.PI/2},numbers:true,walks:[],
  blocks:[...row('case',-9.6,-5.6,3,1.62),{kind:'tall',x:-4.2,z:-5.9},{kind:'truss',x:12.6,z:-5.2},{kind:'low',x:-10.8,z:6.6},{kind:'case',x:-9.1,z:6.6}]},
 {id:2,name:'Front truss',brief:'This is the beam over the front of the stage. The crew have started it. Finish it, hang the lights, then lift it.',x0:-8.5,lengths:[3,3,3,3,3,1],hoists:[-7,0,7],rates:[1,.9,1.06],slack:[.08,.2,.14],lay:[4,5],
  pins:[{joint:2,corner:0},{joint:2,corner:1},{joint:3,corner:0},{joint:3,corner:1},{joint:4,corner:0},{joint:4,corner:1}],
  lamps:[lamp(-4,.8,-3.6,-1.15,-.34,.12),lamp(-1.2,-.7,-1,-1.3,.4,-.08),lamp(2.3,.75,1.9,-1.2,.36,.1)],cable:true,pin:{hole:.01,beat:.74,sweet:.085},focus:{ring:.26,spot:.1,creep:0},
  trim:5,near:.12,level:.12,pipe:6.4,bay:{x:7.2,z:-6.2,heading:-Math.PI/2},numbers:true,walks:[{during:'fly',path:{from:{x:3.1,z:5.2},to:{x:3.1,z:-4.6},wait:4.6,start:0}}],
  blocks:[...row('case',-12.6,-5.8,4,1.62),{kind:'tall',x:-5.4,z:-6},{kind:'tall',x:-4.4,z:-6},{kind:'truss',x:13.4,z:-4.4},{kind:'case',x:-13.4,z:5.6},{kind:'low',x:-13.4,z:7.2},{kind:'case',x:17.8,z:-3.2}]},
 {id:3,name:'Long run',brief:'A longer beam on four hoists, and no two pull at the same speed. Watch for people walking underneath.',x0:-12,lengths:[3,3,3,3,3,3,3,3],hoists:[-10.5,-3.5,3.5,10.5],rates:[1,.86,1.1,.93],slack:[.06,.2,.12,.24],lay:[6,7],
  pins:[{joint:4,corner:0},{joint:4,corner:1},{joint:5,corner:0},{joint:5,corner:1},{joint:6,corner:0},{joint:6,corner:1}],
  lamps:[lamp(-7.4,-.75,-7,-1.2,.38,.1,1),lamp(1.3,.8,.9,-1.3,-.36,-.06,-1),lamp(7.6,-.7,7.2,-1.15,.3,.13,1)],cable:true,pin:{hole:.009,beat:.86,sweet:.07},focus:{ring:.22,spot:.09,creep:.02},
  trim:5.4,near:.1,level:.12,pipe:10.9,bay:{x:2.6,z:-6.2,heading:-Math.PI/2},numbers:false,
  walks:[{during:'lay',path:{from:{x:13.8,z:6.4},to:{x:13.8,z:-5},wait:3.4,start:.2}},{during:'fly',path:{from:{x:-5.6,z:5},to:{x:-5.6,z:-4.6},wait:4,start:0}},{during:'fly',path:{from:{x:6.2,z:-4.6},to:{x:6.2,z:5},wait:5.4,start:.05}}],
  blocks:[...row('case',-13.8,-6.4,5,1.62),{kind:'tall',x:-4.6,z:-6.4},{kind:'truss',x:9.4,z:-6},{kind:'case',x:17.6,z:-4.2},{kind:'case',x:17.6,z:-5.3},{kind:'low',x:-14.4,z:5.8},{kind:'case',x:-14.4,z:7.4}]},
];
export const runLength=(s:ShiftPlan)=>s.lengths.reduce<number>((n,l)=>n+l,0);
export const runEnd=(s:ShiftPlan)=>s.x0+runLength(s);
export const runMiddle=(s:ShiftPlan)=>s.x0+runLength(s)/2;
export const kitList=(s:ShiftPlan):KitList=>({long:s.lengths.filter(l=>l===3).length,short:s.lengths.filter(l=>l===1).length,hoists:s.hoists.length});
/** What the player is about to do, in plain words, for the card at the start. */
export const toDo=(s:ShiftPlan)=>[s.chains?'Two motor chains are up already. Go up in the scissor lift and hang the last one.':'Go up in the scissor lift and hang '+(s.hoists.length>RIGGED?'two chains. The crew have put up the other '+(s.hoists.length-RIGGED===1?'one.':'two.'):'the two motor chains')+(s.hoists.length>RIGGED?'':' from the roof beam.'),s.lay.length===s.lengths.length?'Wheel the '+s.lengths.length+' pieces into line.':'Wheel in the last '+s.lay.length+' pieces.','Pin them together: push each pin in, hammer it home, clip it.','Hook on the '+s.hoists.length+' hoists. They are the motors that pull it up.',...s.lamps.length?['Lift it to shoulder height, then hang and aim the '+s.lamps.length+' lights.']:[],'Lift it to the roof. Keep both ends level.'];
/** Middle of length i, and the joint after it. */
export const lengthAt=(s:ShiftPlan,i:number)=>s.x0+s.lengths.slice(0,i).reduce<number>((n,l)=>n+l,0)+s.lengths[i]/2;
export const jointAt=(s:ShiftPlan,j:number)=>s.x0+s.lengths.slice(0,j+1).reduce<number>((n,l)=>n+l,0);
/** A lamp as the shared pointing code knows it, at any height of the truss. Its mark moves out as it goes up. */
export function lampAt(s:ShiftPlan,i:number,x=s.lamps[i].x,floor=WORK):FocusLamp{const l=s.lamps[i];return {id:i+1,x,y:floor-HANG,z:0,deck:0,mark:{...l.mark},off:{...l.found},slip:l.slip};}
// ---- The order of work ------------------------------------------------------
/** How many motor chains the player puts up. The crew have done any others before the shift. */
export const RIGGED=2;
export const chainsOf=(s:ShiftPlan):readonly number[]=>s.chains??s.hoists.slice(0,RIGGED).map((_,i)=>i);
export type Step={do:'rig';hoist:number}|{do:'park'}|{do:'lay';length:number}|{do:'pin';joint:number;corner:Corner}|{do:'hook';hoist:number}|{do:'float'}|{do:'lamp';lamp:number}|{do:'cable'}|{do:'fly'};
export function stepsOf(s:ShiftPlan):Step[]{return [
 ...chainsOf(s).map(hoist=>({do:'rig' as const,hoist})),{do:'park'},
 ...s.lay.map(length=>({do:'lay' as const,length})),...s.pins.map(p=>({do:'pin' as const,...p})),...s.hoists.map((_,hoist)=>({do:'hook' as const,hoist})),{do:'float'},
 ...s.lamps.map((_,lamp)=>({do:'lamp' as const,lamp})),...(s.cable?[{do:'cable' as const}]:[]),{do:'fly'}];}
/** The headings on the job line, in the order of the plan. */
export const STAGES=['rig','park','lay','pin','hook','float','lamp','cable','fly'] as const;
export const STAGE_NAME:Record<Step['do'],string>={rig:'Motors up',park:'Lift away',lay:'Lay out',pin:'Pin up',hook:'Hoists on',float:'Float',lamp:'Lights on',cable:'Cable',fly:'Fly'};
// ---- What is in the way -------------------------------------------------------
/** GUESS: each motor waits on its own case beside the run while its chain is taken up. */
export const MOTOR_WAIT={z:-1.15} as const;
/** Where a length starts, on its trolley, nose towards the run. */
export function trolleyStart(s:ShiftPlan,length:number){return {x:Math.min(HALL.x1-3.4,lengthAt(s,length)+9.2),z:4.3,heading:-Math.PI/2};}
export const CONTROL={z:4.1} as const;
/** The timber each length is set down on: half its long side, and half its thickness. */
export const TIMBER={long:.26,thick:.05} as const;
export type Timber={length:number;x:number;y:number;z:number;yaw:number};
/** How far apart the two timbers of a length lie, and the trolley's two halves, which stand between them. */
export const timberAt=(len:number)=>len===3?1.15:.42;
export const DOLLY={hx:.25,hz:.31} as const;
export const dollyAt=(len:number)=>len===3?[.6,-.6]:[0];
/** GUESS: the timbers for a length still to come wait back in the line of the hoists, beside them and never in a slot
 * a trolley could wedge in. They go under as the length is set down, across the first half of `setting`, before it
 * comes down on them. What is drawn and what the trolley can hit both come from here. */
export function timbers(s:ShiftPlan,laid:readonly number[],now=-1,setting=0):Timber[]{
 const t=Math.max(0,Math.min(1,(setting-.02)/.46)),ease=(n:number)=>{const k=Math.max(0,Math.min(1,n));return k*k*(3-2*k);},out:Timber[]=[],room=BLOCK_SIZE.motor.hx+TIMBER.long+.06;
 s.lengths.forEach((l,i)=>{const mid=lengthAt(s,i),done=laid.includes(i),far=done?1:i===now?ease(t):0,turn=done?1:i===now?ease((far-.5)/.5):0;
  // Always outside the wheels, so that neither crosses the other's way. A short length's two lie a little further back.
  for(const o of [-1,1]){let from=mid+o*(l===3?1.2:.6);const by=s.hoists.find(h=>Math.abs(from-h)<room);if(by!==undefined)from=by+(from-by||o)/Math.abs(from-by||o)*room;
   const to=mid+o*timberAt(l);out.push({length:i,x:from+(to-from)*turn,y:REST/2+.03*Math.sin(Math.PI*far),z:(MOTOR_WAIT.z-(l===3?0:.2))*(1-far),yaw:Math.PI/2*turn});}});
 return out;
}
/** The hoist control stands on a case in front of the run, near its middle but never on a walkway. */
export function controlAt(s:ShiftPlan){let x=runMiddle(s);for(const w of s.walks)if(w.during==='fly'&&Math.abs(w.path.from.x-x)<1.8)x=w.path.from.x-2.2;return {x,z:CONTROL.z};}
export function solidsOf(s:ShiftPlan,laid:readonly number[]):Solid[]{
 const {x0,x1,z0,z1}=HALL,cx=(x0+x1)/2,cz=(z0+z1)/2,wall=(id:string,x:number,z:number,hx:number,hz:number):Solid=>({id,x,z,hx,hz});
 const out:Solid[]=[wall('wall-w',x0-.4,cz,.5,24),wall('wall-e',x1+.4,cz,.5,24),wall('wall-n',cx,z0-.4,24,.5),wall('wall-s',cx,z1+.4,24,.5)];
 for(const i of laid)out.push({id:'length-'+i,x:lengthAt(s,i),z:0,hx:s.lengths[i]/2,hz:TRUSS.half,y1:REST+TRUSS.size});
 for(const t of timbers(s,laid))out.push({id:'timber-'+t.length,x:t.x,z:t.z,hx:TIMBER.long,hz:TIMBER.thick,yaw:t.yaw,y1:REST});
 s.hoists.forEach((x,i)=>out.push({id:'motor-'+i,x,z:MOTOR_WAIT.z,hx:BLOCK_SIZE.motor.hx,hz:BLOCK_SIZE.motor.hz,y1:1.1}));
 out.push({id:'control',...controlAt(s),hx:.5,hz:.36,y1:1.1});
 s.blocks.forEach((b,i)=>{const q=BLOCK_SIZE[b.kind];out.push({id:'case-'+i,x:b.x,z:b.z,hx:q.hx,hz:q.hz,yaw:b.yaw??0,y1:q.h});});return out;
}
/** What the truss can meet on its way up: the pipework that hangs above the line. GUESS: that there is any. */
export function overhead(s:ShiftPlan):Solid[]{return [{id:'pipes',x:s.pipe,z:0,hx:.24,hz:9,y0:s.trim+TRUSS.size+.55,y1:s.trim+TRUSS.size+1.05},{id:'beam',x:0,z:0,hx:20,hz:4,y0:BEAMS.y,y1:BEAMS.y+.4}];}
/** Under the truss, and near enough to be about to be. */
export const underRun=(s:ShiftPlan,p:{x:number;z:number},gap=0)=>p.x>s.x0-.3-gap&&p.x<runEnd(s)+.3+gap&&Math.abs(p.z)<.55+gap;
// ---- Score --------------------------------------------------------------------
export type Tally={/** tried to drive the lift with its platform up */raised:number;bumps:number;cuts:number;/** hammer blows that glanced off */glances:number;/** clips tried on a pin that was not home */refused:number;/** moved with somebody underneath */under:number;/** touched something overhead */touches:number;/** let it run badly out of level */tilts:number;time:number};
export const emptyTally=():Tally=>({raised:0,bumps:0,cuts:0,glances:0,refused:0,under:0,touches:0,tilts:0,time:0});
export type Line={text:string;points:number};
export type Marks={/** how far each hoist was hooked from its mark */hooks:readonly number[];/** where each beam lands from its cross, with the truss low */lamps:readonly number[];/** distance from the line, and between the ends, at the finish */height:number;level:number};
const times=(n:number)=>n===1?'once':n+' times';
export function score(s:ShiftPlan,m:Marks,t:Tally){
 const lines:Line[]=[],lose=(text:string,points:number)=>{if(points>0)lines.push({text,points:-Math.round(points)});};
 lose(t.bumps+(t.bumps===1?' bump':' bumps')+' with the trolley or the lift',Math.min(24,t.bumps*6));lose('Cut up the crew '+times(t.cuts),Math.min(20,t.cuts*10));
 lose('Tried to drive with the platform up '+times(t.raised),Math.min(12,t.raised*4));lose('Hammer glanced off '+times(t.glances),Math.min(14,Math.max(0,t.glances-1)*2));lose('Tried to clip a pin that was not home '+times(t.refused),Math.min(9,t.refused*3));
 const off=m.hooks.filter(n=>n>HOOK.spot).length;lose(off+(off===1?' hoist':' hoists')+' off the mark',off*3);
 m.lamps.forEach((n,i)=>lose('Light '+(i+1)+' '+Math.round(n*100)+' cm off its cross',n<=s.focus.spot?0:3+8*clamp((n-s.focus.spot)/(s.focus.ring-s.focus.spot),0,1)));
 lose('Moved with somebody underneath '+times(t.under),Math.min(40,t.under*20));lose('Touched the pipework '+times(t.touches),Math.min(24,t.touches*12));lose('Ran well out of level '+times(t.tilts),Math.min(15,t.tilts*5));
 lose(Math.round(m.height*100)+' cm off the line',m.height<=.05?0:4*clamp(m.height/s.near,0,1));lose('One end '+Math.round(m.level*100)+' cm high',m.level<=.05?0:4*clamp(m.level/s.level,0,1));
 const total=Math.max(0,100+lines.reduce((n,l)=>n+l.points,0));return {total,lines,stars:(total>=86?3:total>=64?2:1) as 1|2|3};
}
/** Sliding a hoist or a lamp along the truss to its tape: near enough, and spot on. */
export const HOOK={ring:.14,spot:.05,time:1.1} as const;
// ---- Save ---------------------------------------------------------------------
export const SAVE_KEY='loadout.truss-hoists.v1';
export type Phase='brief'|'work'|'result';
/** Where the lift stands, and how far the hands have got at the beam: whole parts done, and how far on the next one is. */
export type RigSave={pose:LiftPose;did:number;part:number};
/** GUESS: how high this lift goes. High enough to work at the beam; the machine and its controls are the Lamp Focus ones. */
export const LIFT_TOP=6.5;
/** Things done by hand at the beam, in order: see truss-rigging. */
export const RIG_PARTS=5;
export const parkedLift=(s:ShiftPlan):RigSave=>({pose:{...s.bay,speed:0,steer:0,roll:0,floor:LIFT.down,rise:0},did:0,part:0});
/** Saves from before the motor chains were the player's to put up have no `order`: their steps start at the first length. */
export const ORDER=2;
export type TrussSave={v:1;order:typeof ORDER;rig:RigSave;shift:1|2|3;phase:Phase;/** steps finished */step:number;/** the pin in hand: how far it is driven */pin:number;
 /** height each chain holds its place on the truss at */hooks:number[];hookMiss:number[];/** where each light was hung and points */lamps:{x:number;aim:Aim;miss:number}[];final:{height:number;level:number};tally:Tally;stars:[number,number,number]};
export const freshSave=():TrussSave=>({v:1,order:ORDER,rig:parkedLift(SHIFTS[0]),shift:1,phase:'brief',step:0,pin:0,hooks:[],hookMiss:[],lamps:[],final:{height:0,level:0},tally:emptyTally(),stars:[0,0,0]});
export const beginShift=(s:TrussSave,id:1|2|3):TrussSave=>({...freshSave(),rig:parkedLift(SHIFTS[id-1]),shift:id,stars:[...s.stars] as [number,number,number]});
export const unlocked=(s:{stars:readonly number[]},id:number)=>id===1||s.stars[id-2]>0;
const num=(n:unknown,a:number,b:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
function readRig(r:RigSave|undefined):RigSave|null{
 const p=r?.pose;if(!r||!p||!num(p.x,HALL.x0,HALL.x1)||!num(p.z,HALL.z0,HALL.z1)||!num(p.heading,-7,7)||!num(p.steer,-LIFT.maxSteer,LIFT.maxSteer)||!num(p.roll,-1e6,1e6)||!num(p.floor,LIFT.down,/* the first version went 10 cm higher: its saves still count */LIFT_TOP+.11)||!Number.isInteger(r.did)||!num(r.did,0,RIG_PARTS)||!num(r.part,0,1))return null;
 return {pose:{x:p.x,z:p.z,heading:p.heading,speed:0,steer:p.steer,roll:p.roll,floor:Math.min(p.floor,LIFT_TOP),rise:0},did:r.did,part:r.part};
}
/** Anything that is not a whole, believable save starts afresh; stars are kept when they can be read. */
export function readSave(text:string|null):TrussSave{
 const fresh=freshSave();if(!text)return fresh;let o:Partial<TrussSave>;try{o=JSON.parse(text);}catch{return fresh;}if(!o||typeof o!=='object'||o.v!==1)return fresh;
 if(Array.isArray(o.stars)&&o.stars.length===3&&o.stars.every(n=>Number.isInteger(n)&&num(n,0,3)))fresh.stars=[...o.stars] as [number,number,number];
 const id=o.shift;if(id!==1&&id!==2&&id!==3||!unlocked(fresh,id))return fresh;
 return readRun(o,SHIFTS[id-1],beginShift(fresh,id))??beginShift(fresh,id);
}
/** The work itself, checked against any plan. Null when it is not whole and believable. `again` is that plan's fresh start. */
export function readRun(o:Partial<TrussSave>,s:ShiftPlan,again:TrussSave):TrussSave|null{
 if(!o||typeof o!=='object'||o.v!==1)return null;const steps=stepsOf(s),old=(o as {order?:number}).order===undefined,t=old&&o.tally&&typeof o.tally==='object'?{...o.tally,raised:0}:o.tally,/* the chains were already up when an older save was made, so a shift under way stays past them */added=old&&o.phase!=='brief'?RIGGED+1:0,done=typeof o.step==='number'?o.step+added:NaN;
 if(!old&&o.order!==ORDER||!Number.isInteger(done)||!num(done,added,steps.length)||o.phase!=='brief'&&o.phase!=='work'&&o.phase!=='result'||!t||typeof t!=='object')return null;
 const tally=emptyTally();for(const k of Object.keys(tally) as (keyof Tally)[]){if(!num(t[k],0,1e7))return null;tally[k]=t[k];}
 const past=steps.slice(0,done),hooked=past.filter(q=>q.do==='hook').length,hung=past.filter(q=>q.do==='lamp').length,{hooks,hookMiss,lamps,final}=o;
 const rig=old?again.rig:readRig(o.rig);if(!rig)return null;
 const ok=num(o.pin,0,1)&&Array.isArray(hooks)&&(hooks.length===0||hooks.length===s.hoists.length)&&hooks.every(n=>num(n,-1,BEAMS.y))&&Array.isArray(hookMiss)&&hookMiss.length===hooked&&hookMiss.every(n=>num(n,0,HOOK.ring+.01))
  &&Array.isArray(lamps)&&lamps.length===hung&&lamps.every(l=>l&&num(l.x,HALL.x0,HALL.x1)&&num(l.miss,0,9)&&validAim(l.aim))&&final&&num(final.height,0,9)&&num(final.level,0,9);
 if(!ok||(o.phase==='result')!==(done===steps.length)||o.phase==='brief'&&done>0)return null;
 return {v:1,order:ORDER,rig,shift:again.shift,phase:o.phase,step:done,pin:o.pin!,hooks:[...hooks!],hookMiss:[...hookMiss!],lamps:lamps!.map(l=>({x:l.x,aim:{pan:l.aim.pan,tilt:l.aim.tilt},miss:l.miss})),final:{height:final!.height,level:final!.level},tally,stars:again.stars};
}
