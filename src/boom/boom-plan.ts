import type {Solid} from '../plant/forklift-motion';
import {validAim,type Aim,type FocusLamp,type FocusRule} from '../plant/lamp-focus';
import {BOOM,FOLDED,basketOf,lineUp,parkedPose,type BoomPose,type Spot} from './boom-motion';
/** Roof Lamps: the festival stage, the marks, the three shifts, the score and
 * the save. Pure data and arithmetic; the scene draws exactly what is here. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
// GUESS: field size, stage size and roof height are chosen for play and for the approved kit pieces.
export const FIELD={x0:-15.5,x1:15.5,z0:-12.5,z1:20.5} as const;
export const STAGE={x:6,z0:-8.6,z1:-2.6,y:1.3} as const;
export type TrussId='front'|'middle'|'back';
export const TRUSSES:Record<TrussId,{z:number;bottom:number}>={front:{z:-2,bottom:6.6},middle:{z:-5.3,bottom:6.6},back:{z:-8.6,bottom:6.6}};
/** Half sizes of the approved 0.89 m roof truss, and where the towers stand. */
export const ROOF={half:6.1,deep:.445,high:.89,tower:6.62,leg:.45,rafter:6.7,skin:7.62} as const;
/** The flown speakers either side, clear of the towers. */
export const PA={x:7.95,z:-1.9,hx:.6,hz:.36,low:3.7} as const;
/** Weights on the foot of each tower. */
export const BALLAST={x:7.5,z:-2.35,back:-8.75,hx:.4,hz:.56,h:.9} as const;
/** A lamp hangs from the chord nearest the field. */
const HANG=.3;
export type Lamp=FocusLamp&{truss:TrussId};
const lamp=(id:number,truss:TrussId,x:number,mx:number,mz:number,pan:number,tilt:number,slip=0):Lamp=>({id,truss,x,y:TRUSSES[truss].bottom-HANG,z:TRUSSES[truss].z+.4,deck:STAGE.y,mark:{x:mx,z:mz},off:{pan,tilt},slip});
export const LAMPS:readonly Lamp[]=[
 lamp(1,'front',1,0,-4.6,-.36,.12),lamp(2,'front',3.4,3.1,-5,.34,.16),
 lamp(3,'front',-4.4,-3.5,-5,-.3,.14,1),lamp(4,'front',-1.6,-1.9,-6.3,.34,.18,-1),
 lamp(5,'middle',4.9,4.1,-7.7,.3,-.12,1),lamp(6,'front',4.9,0,-7.1,.32,.14,-1),
];
export const lampById=(id:number)=>LAMPS[id-1];
/** Colour washes already up there: nobody touches them, but they are in the way. */
export const WASHES:readonly {truss:TrussId;x:number;color:number}[]=([['front',-5.6,0x4d7dff],['front',-.3,0xb060ff],['front',2.2,0xb060ff],['middle',-4.4,0xff7a3c],['middle',-1.5,0x36c6d8],['middle',1.5,0x36c6d8],['back',-3,0xff4f7a],['back',3,0xff4f7a]] as const).map(([truss,x,color])=>({truss,x,color}));
/** Where the basket has to be for a lamp: square to the stage, just on the field side.
 * Both hands of the finished 3D rigger reach the lamp, and the left one its plug, from anywhere in here: they step about in the basket, but nobody is taller than they are. */
export const REACH={ahead:.57,low:1.46,best:1.4,/** any higher and the basket's own rail is up against the lamp */high:1.36,across:.38,/** too near: any nearer and the hard hat is under the lamp; and too far off */along:.09,short:.03,yaw:.2} as const;
export const lampSpot=(l:Lamp):Spot&{floor:number}=>({x:l.x,z:l.z+REACH.ahead,heading:Math.PI,floor:l.y-REACH.best});
/** How far the plug turns over on its way up into the lamp, in radians; where it is, 0 hanging to 1 home; and which way a thumb lies along it. */
const PLUG_TURN=Math.PI/2;
export function plugAt(l:Lamp,e:number){const turn=PLUG_TURN*e;return {turn,x:l.x-.4+.23*e+Math.sin(turn)*.05,y:TRUSSES[l.truss].bottom-.35+.11*e-Math.cos(turn)*.05,/* its socket is at the back of the lamp, where the rigger is */z:l.z+.08+.06*(1-e)};}
export function plugThumb(turn:number):[number,number,number]{const e=turn/PLUG_TURN,x=Math.sin(turn)*e,y=1-e-Math.cos(turn)*e,n=Math.hypot(x,y)||1;return [x/n,y/n,0];}
export type Seat={across:number;along:number;up:number;ok:boolean};
/** How far the basket is from its place at a lamp: + to its own left, + past it, + too high. */
export function seat(p:BoomPose,l:Lamp,/** a little more room once hands are on it, so it does not flicker */slack=0):Seat{const b=basketOf(p),s=lampSpot(l),e=lineUp(b,s),up=b.floor-s.floor,h=l.y-b.floor;return {across:e.across,along:e.along,up,ok:Math.abs(e.across)<=REACH.across+slack&&e.along<=REACH.along+slack&&e.along>=-REACH.short-slack&&Math.abs(e.yaw)<=REACH.yaw+slack&&h<=REACH.low+slack&&h>=REACH.high-slack};}
/** The last bit up to a lamp goes at CREEP pace, for as long as the player pushes, and slower still once it is in reach: the rail meets it just after. */
export const gently=<I extends {lift:number}>(i:I,s:Seat):I&{creep?:boolean}=>Math.abs(s.across)<REACH.across+.3&&s.along>-.45&&s.up>-.5?{...i,creep:true,lift:i.lift*(s.ok?.5:1)}:i;
/** What the player is told on the way up to a lamp: one thing at a time, the biggest first. The stick is as the driver sees it, facing the stage. */
export function lampHint(s:Seat,id:number,floor:number):string{
 const low=s.up<-.7,far=Math.abs(s.across)>REACH.across,back=s.along<-REACH.short;
 if(low&&(far||back)&&floor<3.3)return 'Up you go. Lamp '+id+' is over the yellow frame.';
 // A long way back comes first: with the boom right in, straight across would only push it into its own machine.
 if(s.along<-1.5)return 'Stick up to bring it in to the frame.';
 if(far)return 'Stick '+(s.across>0?'right':'left')+' to bring the basket round to the frame.';
 // The rail is against the lamp up there, so it will not come in any further.
 if(s.up>REACH.best-REACH.high)return 'Too high. Come down to the lamp.';
 if(back)return 'Stick up to bring it in to the frame.';if(s.along>(s.up<-.07?.04:REACH.along))return 'Too close, you are under the lamp. Stick down a touch.';
 return s.up<0?'Up a bit more, until the lamp is in reach.':'Too high. Come down to the lamp.';
}
/** GUESS: the machine lives by the site gate, on the end of the trackway. */
export const BAY:Spot={x:11.6,z:14.6,heading:Math.PI};
export const BAY_ROOM={across:.6,along:.8,yaw:.4} as const,PARK_ROOM={across:.6,along:.6,yaw:.3} as const;
export type Park=Spot&{/** either way round will do */both?:boolean;/** where the banksman stands */guide:{x:number;z:number};/** corners on their way there from the place before, clear of everything solid and of the machine */by?:readonly {x:number;z:number}[]};
export const turned=(m:Spot):Spot=>({x:m.x,z:m.z,heading:m.heading+Math.PI});
export const onSpot=(p:{x:number;z:number;heading:number},m:Spot,r:{across:number;along:number;yaw:number}=PARK_ROOM)=>{const e=lineUp(p,m);return Math.abs(e.across)<=r.across&&Math.abs(e.along)<=r.along&&Math.abs(e.yaw)<=r.yaw;};
export const onPark=(p:{x:number;z:number;heading:number},m:Park)=>onSpot(p,m)||!!m.both&&onSpot(p,turned(m));
export const inBay=(p:{x:number;z:number;heading:number})=>onSpot(p,BAY,BAY_ROOM)||onSpot(p,turned(BAY),BAY_ROOM);
// ---- What the hands do ----------------------------------------------------
/** GUESS: the order for one lamp. Hung first with its safety wire, then the
 * power, then pointed and tightened, then the desk brings it up to check it. */
export type Act='free'|'hang'|'plug'|'clamp'|'check';
export const ACTS:Record<Act,{label:string;hold:number;tell:string;done:string}>={
 free:{label:'UNHOOK',hold:1.5,tell:'This one is broken. Hold UNHOOK to take it down.',done:'Got it. Now the spare.'},
 hang:{label:'HANG',hold:1.6,tell:'Hold HANG to hook the spare on, safety wire and all.',done:'It is on, and the safety wire is clipped.'},
 plug:{label:'PLUG',hold:1.2,tell:'No power to it. Hold PLUG until it clicks home.',done:'Power is in. There it is.'},
 clamp:{label:'CLAMP',hold:0,tell:'Drag to swing the lamp on to its mark, then hold CLAMP.',done:'Tight.'},
 check:{label:'CHECK',hold:.8,tell:'Hold CHECK. The desk brings it up to full.',done:'Lovely. Lamp is good.'},
};
// ---- Shifts ---------------------------------------------------------------
export type BlockKind='case'|'low'|'truss'|'sub'|'peds'|'gen'|'light'|'cabin'|'barrier';
export type Block={kind:BlockKind;x:number;z:number;yaw?:number};
/** Visible footprints of the props, half sizes in metres. */
export const BLOCK_SIZE:Record<BlockKind,{hx:number;hz:number;h:number}>={case:{hx:.645,hz:.435,h:.945},low:{hx:.645,hz:.435,h:.475},truss:{hx:2.03,hz:.45,h:1},sub:{hx:.615,hz:.485,h:1.62},peds:{hx:1.15,hz:.49,h:1.22},gen:{hx:1.69,hz:.86,h:1.7},light:{hx:.82,hz:1.2,h:3.76},cabin:{hx:1.52,hz:3.16,h:3.04},barrier:{hx:.52,hz:.62,h:1.2}};
export type Walkway={from:{x:number;z:number};to:{x:number;z:number};wait:number;start:number};
/** A cable run hanging down from the roof. */
export type Loom={x:number;z:number;low:number};
export type ShiftPlan=FocusRule&{id:1|2|3;name:string;brief:string;lamps:readonly number[];/** which park each lamp is done from */from:readonly number[];parks:readonly Park[];acts:readonly Act[];blocks:readonly Block[];looms:readonly Loom[];walk:Walkway|null;/** seconds until the gates open */doors:number|null;/** 0 broad day to 1 nearly dark, at the start and by the time the gates open */sky:readonly [number,number]};
const row=(kind:BlockKind,x:number,z:number,n:number,gap:number,yaw=0):Block[]=>Array.from({length:n},(_,i)=>({kind,x:x+i*gap,z,yaw}));
export const SHIFTS:readonly ShiftPlan[]=[
 {id:1,name:'Front truss',brief:'Two lamps have come loose over the front of the stage. Drive in to the banksman, take the basket up, and fix them both from the one spot.',lamps:[1,2],from:[0,0],parks:[{x:2.2,z:3,heading:Math.PI,guide:{x:-1.4,z:1.2}}],acts:['clamp','check'],ring:.66,spot:.24,creep:0,doors:null,sky:[0,.12],walk:null,looms:[],
  blocks:[{kind:'gen',x:13.2,z:3.4,yaw:Math.PI/2},{kind:'peds',x:7.3,z:9.6},{kind:'peds',x:7.3,z:8.5},{kind:'case',x:-3.4,z:7.2},{kind:'case',x:-4.8,z:7.2},{kind:'low',x:-2,z:7.2},{kind:'truss',x:6.8,z:16.4},{kind:'light',x:-9.4,z:6.4,yaw:.5}]},
 {id:2,name:'Over the front line',brief:'The barrier is in, so park side-on and reach over it. Two dead lamps, one each side of a hanging cable. Mind your tail, and give the crew room.',lamps:[3,4],from:[0,0],parks:[{x:-3,z:3.4,heading:-Math.PI/2,both:true,guide:{x:-8.1,z:5.6}}],acts:['plug','clamp','check'],ring:.6,spot:.22,creep:.012,doors:null,sky:[.15,.3],
  walk:{from:{x:14.4,z:9.3},to:{x:4.2,z:9.3},wait:4,start:0},looms:[{x:-3,z:-.98,low:1.62}],
  blocks:[...row('barrier',-5.72,1,12,1.04),{kind:'sub',x:-4.9,z:-1.35},{kind:'sub',x:-3,z:-1.35},{kind:'sub',x:-1.1,z:-1.35},{kind:'sub',x:3,z:-1.35},{kind:'sub',x:4.9,z:-1.35},{kind:'truss',x:-3.6,z:6.1},{kind:'case',x:-.6,z:6.1},{kind:'case',x:.75,z:6.1},{kind:'gen',x:13.2,z:1.9,yaw:Math.PI/2},{kind:'peds',x:7.6,z:7.3},{kind:'light',x:-9.4,z:8.2,yaw:.5}]},
 {id:3,name:'Under the roof',brief:'Gates open soon and the light is going. Swap two broken lamps: one from the side lane, reaching in under the roof, then one round the front beside the speakers.',lamps:[5,6],from:[0,1],parks:[{x:9.55,z:-3.75,heading:Math.PI,guide:{x:9.6,z:-9.4}},{x:5.4,z:3,heading:Math.PI,guide:{x:1.8,z:1.2},/* GUESS: round the back of the stage, out of the machine's way */by:[{x:8.4,z:-10.7},{x:-8.8,z:-10.7},{x:-8.8,z:.7}]}],acts:['free','hang','plug','clamp','check'],ring:.55,spot:.2,creep:.018,doors:260,sky:[.42,.86],
  walk:{from:{x:14.4,z:7},to:{x:2.8,z:7},wait:3.2,start:.35},looms:[{x:3.1,z:-1.05,low:1.4}],
  blocks:[{kind:'cabin',x:13.2,z:-4.2},{kind:'gen',x:13.2,z:3.4,yaw:Math.PI/2},{kind:'peds',x:.4,z:7.4},{kind:'peds',x:.4,z:8.5},{kind:'case',x:7.7,z:12.9},{kind:'case',x:7.7,z:11.9},{kind:'truss',x:-4.4,z:4.6,yaw:.2},{kind:'sub',x:-1.2,z:-1.35},{kind:'sub',x:.1,z:-1.35},{kind:'light',x:-9.4,z:6.4,yaw:.5}]},
];
const wall=(id:string,x:number,z:number,hx:number,hz:number):Solid=>({id,x,z,hx,hz});
/** Fixed things on the ground in every shift. */
export const TOWER={x:-3.4,z:15.6,hx:2.3,hz:1.7,h:6.4} as const;
export const STEPS={x:-6.95,z:-6.6,hx:.75,hz:1.5,h:1.5} as const;
export const PERSON=.28;
/** Everything the machine can meet, at the size it is drawn. */
export function solidsOf(shift:ShiftPlan):Solid[]{
 const {x0,x1,z0,z1}=FIELD,out:Solid[]=[wall('fence-w',x0-.5,4,.5,24),wall('fence-e',x1+.5,4,.5,24),wall('fence-n',0,z0-.5,24,.5),wall('fence-s',0,z1+.5,24,.5),
  {id:'stage',x:0,z:(STAGE.z0+STAGE.z1)/2,hx:STAGE.x+.05,hz:(STAGE.z1-STAGE.z0)/2+.05,y1:STAGE.y},{id:'steps',x:STEPS.x,z:STEPS.z,hx:STEPS.hx,hz:STEPS.hz,y1:STEPS.h},{id:'desk-tower',x:TOWER.x,z:TOWER.z,hx:TOWER.hx,hz:TOWER.hz,y1:TOWER.h}];
 for(const t of ['front','middle','back'] as const)out.push({id:'truss-'+t,x:0,z:TRUSSES[t].z,hx:ROOF.half,hz:ROOF.deep,y0:TRUSSES[t].bottom});
 for(const x of [-ROOF.tower,ROOF.tower]){for(const z of [TRUSSES.front.z,TRUSSES.back.z])out.push({id:'tower',x,z,hx:ROOF.leg,hz:ROOF.leg});out.push({id:'roof-side',x,z:-5.3,hx:.36,hz:3.3,y0:ROOF.rafter});}
 out.push({id:'roof',x:0,z:-5.3,hx:7,hz:4,y0:ROOF.skin});
 for(const s of [-1,1])out.push({id:'speakers',x:s*PA.x,z:PA.z,hx:PA.hx,hz:PA.hz,y0:PA.low});
 for(const l of LAMPS)out.push({id:'lamp-'+l.id,x:l.x,z:l.z,hx:.2,hz:.24,y0:l.y-.22});
 WASHES.forEach((w,i)=>out.push({id:'wash-'+i,x:w.x,z:TRUSSES[w.truss].z,hx:.22,hz:.2,y0:TRUSSES[w.truss].bottom-.45}));
 shift.looms.forEach((c,i)=>out.push({id:'cable-'+i,x:c.x,z:c.z,hx:.09,hz:.09,y0:c.low}));
 shift.blocks.forEach((b,i)=>{const s=BLOCK_SIZE[b.kind];out.push({id:b.kind+'-'+i,x:b.x,z:b.z,hx:s.hx,hz:s.hz,yaw:b.yaw??0,y1:s.h});});return out;
}
/** The banksman keeps clear of the machine and stands where the driver can see them. */
export const guideSolid=(g:{x:number;z:number}):Solid=>({id:'banksman',x:g.x,z:g.z,hx:PERSON,hz:PERSON,y1:1.85});
export type Signal='on'|'left'|'right'|'back'|'stop';
/** What the banksman shows: come on, over to one side, back up, or stop. GUESS: simple game signs, not a real code. */
export function signalFor(p:{x:number;z:number;heading:number},m:Park):Signal{
 if(onPark(p,m))return 'stop';const a=lineUp(p,m),b=m.both?lineUp(p,turned(m)):a,e=Math.abs(a.yaw)<=Math.abs(b.yaw)?a:b;if(Math.hypot(e.across,e.along)>7)return 'on';
 return e.along>PARK_ROOM.along*.8?'back':Math.abs(e.across)>PARK_ROOM.across*.8&&e.along>-4.5?e.across>0?'right':'left':'on';
}
// ---- Score ----------------------------------------------------------------
export type Tally={bumps:number;touches:number;cuts:number;time:number};
export const emptyTally=():Tally=>({bumps:0,touches:0,cuts:0,time:0});
export type Line={text:string;points:number};
/** One hundred points, less what went wrong. The same list is shown to the player. */
export function score(shift:ShiftPlan,misses:readonly number[],t:Tally){
 const lines:Line[]=[],lose=(text:string,points:number)=>{if(points>0)lines.push({text,points:-points});};
 misses.forEach((m,i)=>lose('Lamp '+shift.lamps[i]+' '+Math.round(m*100)+' cm off its mark',m<=shift.spot?0:Math.round(4+14*clamp((m-shift.spot)/(shift.ring-shift.spot),0,1))));
 lose('Touched the rig '+(t.touches===1?'once':t.touches+' times'),Math.min(40,t.touches*10));lose(t.bumps+(t.bumps===1?' bump':' bumps'),Math.min(40,t.bumps*8));lose('Got in the crew\'s way '+(t.cuts===1?'once':t.cuts+' times'),Math.min(30,t.cuts*10));
 if(shift.doors!==null&&t.time>shift.doors)lose('Gates opened '+Math.ceil(t.time-shift.doors)+' s before you were clear',16+Math.min(14,Math.floor((t.time-shift.doors)/10)*2));
 const total=Math.max(0,100+lines.reduce((n,l)=>n+l.points,0));return {total,lines,stars:(total>=86?3:total>=64?2:1) as 1|2|3};
}
// ---- Save -----------------------------------------------------------------
export const SAVE_KEY='loadout.cherry-picker.roof-lamps.v1';
export type Phase='brief'|'work'|'return'|'result';
export type RoofSave={v:1;shift:1|2|3;phase:Phase;/** lamps of this shift finished */done:number;/** hand jobs finished on the lamp in hand */act:number;pose:BoomPose;tally:Tally;misses:number[];/** where every finished lamp really points */aims:Record<string,Aim>;stars:[number,number,number]};
export const parked=():BoomPose=>parkedPose(BAY);
export const freshSave=():RoofSave=>({v:1,shift:1,phase:'brief',done:0,act:0,pose:parked(),tally:emptyTally(),misses:[],aims:{},stars:[0,0,0]});
/** Start (or start again) one shift. Lamps fixed in the others stay fixed. */
export function beginShift(s:RoofSave,id:1|2|3):RoofSave{const aims={...s.aims};for(const n of SHIFTS[id-1].lamps)delete aims[n];return {...s,shift:id,phase:'brief',done:0,act:0,pose:parked(),tally:emptyTally(),misses:[],aims};}
export const unlocked=(s:RoofSave,id:number)=>id===1||s.stars[id-2]>0;
const num=(n:unknown,a:number,b:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
/** Anything that is not a whole, believable save starts afresh; earned stars are kept when they can be read. */
export function readSave(text:string|null):RoofSave{
 const fresh=freshSave();if(!text)return fresh;let o:Partial<RoofSave>;try{o=JSON.parse(text);}catch{return fresh;}if(!o||typeof o!=='object'||o.v!==1)return fresh;
 if(Array.isArray(o.stars)&&o.stars.length===3&&o.stars.every(n=>Number.isInteger(n)&&num(n,0,3)))fresh.stars=[...o.stars] as [number,number,number];
 const aims:Record<string,Aim>={};if(o.aims&&typeof o.aims==='object')for(const l of LAMPS){const a=o.aims[l.id];if(validAim(a))aims[l.id]={pan:a.pan,tilt:a.tilt};}
 fresh.aims=aims;const id=o.shift;if(id!==1&&id!==2&&id!==3||!unlocked(fresh,id))return fresh;const s=SHIFTS[id-1];
 const p=o.pose,t=o.tally,m=o.misses,ok=p&&num(p.x,FIELD.x0,FIELD.x1)&&num(p.z,FIELD.z0,FIELD.z1)&&num(p.heading,-7,7)&&num(p.steer,-BOOM.maxSteer,BOOM.maxSteer)&&num(p.roll,-1e6,1e6)&&num(p.slew,-Math.PI,Math.PI)&&num(p.raise,0,1)&&num(p.reach,0,BOOM.slide)&&num(p.turn,-1.7,1.7)&&t&&num(t.bumps,0,1e4)&&num(t.touches,0,1e4)&&num(t.cuts,0,1e4)&&num(t.time,0,1e7)&&(o.phase==='brief'||o.phase==='work'||o.phase==='return'||o.phase==='result')&&Array.isArray(m)&&m.every(n=>num(n,0,99))&&Number.isInteger(o.done)&&num(o.done,0,s.lamps.length)&&m.length===o.done&&Number.isInteger(o.act)&&num(o.act,0,s.acts.length-1);
 // Every lamp counted as done must also say where it points.
 if(!ok||s.lamps.slice(0,o.done).some(n=>!aims[n])||(o.phase==='return'||o.phase==='result')&&o.done!==s.lamps.length||o.phase==='work'&&o.done===s.lamps.length)return beginShift(fresh,id);
 // A lamp already tight but not yet checked needs its aim as well.
 const l=s.lamps[o.done!],act=l&&o.act!>s.acts.indexOf('clamp')&&!aims[l]?s.acts.indexOf('clamp'):o.act!;
 return {v:1,shift:id,phase:o.phase!,done:o.done!,act,pose:{...parkedPose({x:p.x,z:p.z,heading:p.heading}),steer:p.steer,roll:p.roll,slew:p.slew,raise:p.raise,reach:p.reach,turn:p.turn},tally:{bumps:t.bumps,touches:t.touches,cuts:t.cuts,time:t.time},misses:[...m],aims,stars:fresh.stars};
}
/** Length and width of the painted box a folded machine fits in. */
export const BOX={w:BOOM.half*2+.5,d:FOLDED.hz*2+.5,mid:FOLDED.mid} as const;
