/** Soundcheck: the crew try each thing on the stage, one at a time, and you listen from the desk. When something is thin,
 * buzzing, crackling or missing you walk out, find out why, and put it right by hand. No drawing and no sound in here.
 *
 * GUESS, every line of this block, until the owner says otherwise:
 * - the desk stands at the side of the stage, on the same level, and not out in front;
 * - the order is drums, bass, guitar, keys, voice, then what they hear on stage, then everybody together;
 * - the crew try the instruments before the band is there;
 * - one overhead mic for the drums; bass, guitar and keys each on one lead;
 * - thin and far away = the mic is turned away; buzzing = a plug half in; crackling = a broken lead; nothing at all = in the
 *   wrong hole on the stage box;
 * - a broken lead is swapped for a good one, never mended there and then. */
export type Channel='drums'|'bass'|'guitar'|'keys'|'voice';
export type Fault='thin'|'buzz'|'crackle'|'dead';
export const CHANNELS=['drums','bass','guitar','keys','voice'] as const satisfies readonly Channel[];
export const NAMES:Record<Channel,string>={drums:'Drums',bass:'Bass',guitar:'Guitar',keys:'Keys',voice:'Voice'};
/** What it sounds like, in words too, for anyone playing with the sound off. */
export const HEARD:Record<Fault,string>={thin:'Thin and far away',buzz:'Buzzing',crackle:'Crackling, in and out',dead:'Nothing at all'};
/** Which holes on the stage box, left to right, top row first. Three are spare. */
export const HOLES=['drums','bass','guitar','keys','voice',null,null,null] as const satisfies readonly (Channel|null)[];
export const WRONG_HOLE=6;
export type Step={do:'level';ch:Channel;fault:Fault|null}|{do:'ring';ch:'voice'|'guitar'}|{do:'band';ch:Channel;fault:Fault};
/** Three days: the same faults, never on the same instruments. */
const DAYS:readonly {line:Partial<Record<Channel,Fault>>;band:readonly (readonly [Channel,Fault])[]}[]=[
 {line:{drums:'thin',bass:'buzz',keys:'dead'},band:[['guitar','crackle'],['drums','dead'],['keys','buzz'],['bass','crackle']]},
 {line:{bass:'dead',guitar:'buzz',drums:'crackle'},band:[['drums','thin'],['keys','buzz'],['guitar','crackle'],['bass','buzz']]},
 {line:{drums:'dead',guitar:'crackle',keys:'buzz'},band:[['drums','thin'],['bass','buzz'],['guitar','dead'],['keys','buzz']]},
];
export const DAY_COUNT=DAYS.length;
export function stepsOf(day:number):Step[]{
 const d=DAYS[day%DAYS.length];return [...CHANNELS.map((ch):Step=>({do:'level',ch,fault:d.line[ch]??null})),{do:'ring',ch:'voice'},{do:'ring',ch:'guitar'},...d.band.map(([ch,fault]):Step=>({do:'band',ch,fault}))];
}
// ---- one step, from the first listen to the fader left alone ----------------------------------------------------------
/** ask: at the desk, listening. hunt: everybody plays, find who is wrong. out: walk to it. fetch: a good lead from the
 * trunk. fix: hands on it. back: to the desk. set: the level, by hand. */
export type Stage='ask'|'hunt'|'out'|'fetch'|'carry'|'fix'|'back'|'set';
/** Where on the stage: the thing they play into, the stage box, or the trunk of good leads. */
export type Place='source'|'box'|'trunk'|'desk';
export const PLACE_OF:Record<Fault,'source'|'box'>={thin:'source',buzz:'source',crackle:'source',dead:'box'};
/** Seconds of listening before it can be judged. */
export const LISTEN=2.4;
export interface Progress{day:number;step:number;/** the fault of this step has been put right */mended:boolean;/** wrong places looked, wrong instrument picked, too loud */mistakes:number;done:boolean}
export const fresh=(day=0):Progress=>({day,step:0,mended:false,mistakes:0,done:false});
export const firstStage=(s:Step,mended:boolean):Stage=>s.do==='ring'?'set':s.do==='band'?'hunt':mended?'set':'ask';
export const SAVE_KEY='loadout.soundcheck.v2';
export function loadProgress():Progress{
 try{const o=JSON.parse(localStorage.getItem(SAVE_KEY)??'null') as Progress|null,whole=(n:unknown,most:number)=>Number.isInteger(n)&&(n as number)>=0&&(n as number)<=most;
  if(!o||!whole(o.day,1e6)||!whole(o.mistakes,1e6))return fresh();if(o.done===true)return fresh(o.day+1);
  if(!whole(o.step,stepsOf(o.day).length-1))return fresh(o.day);return {day:o.day,step:o.step,mended:o.mended===true,mistakes:o.mistakes,done:false};}catch{return fresh();}
}
export function saveProgress(p:Progress){try{localStorage.setItem(SAVE_KEY,JSON.stringify(p));}catch{/* this visit only */}}
// ---- hands ------------------------------------------------------------------------------------------------------------
/** How fast a hand really moves, whole range a second. */
const TURN=1.5,LOSS=.3;
/** The knob at the desk: the voice of it in the green, or as loud on stage as they want without it howling. */
export const HANDS={level:{seconds:8,near:.075,wander:.13,pace:.6},ring:{seconds:13,near:.065,wander:.12,pace:.68}} as const;
export class KnobTask{
 readonly rule;value=.06;time=0;done=0;/** times it went into the red, or howled */hots=0;private wasHot=false;
 constructor(readonly kind:'level'|'ring',readonly seed=1){this.rule=HANDS[kind];}
 /** Where right is just now: nobody plays at one level. */
 get centre(){const t=this.time*this.rule.pace*2;return .54+.12*Math.sin(this.seed*5.1)+this.rule.wander*(.6*Math.sin(t+this.seed)+.4*Math.sin(t*1.7+this.seed*2.3));}
 get off(){return this.value-this.centre;}
 get good(){return Math.abs(this.off)<=this.rule.near;}
 get hot(){return this.off>this.rule.near*2;}
 get finished(){return this.done>=1;}
 get best(){return this.centre;}
 step(dt:number,want:number){
  if(this.finished)return;this.time+=dt;const gap=clamp(want)-this.value,most=TURN*dt;this.value+=Math.max(-most,Math.min(most,gap));if(this.hot&&!this.wasHot)this.hots++;this.wasHot=this.hot;
  this.done=this.good?Math.min(1,this.done+dt/this.rule.seconds):Math.max(0,this.done-dt*LOSS/this.rule.seconds);
 }
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
/** Hands on the thing itself. Each move is somewhere to bring it to and hold it for a moment. */
type Move={from:number;to:number;hold:number;near:number;pace:number;say:string};
export const holeAt=(i:number)=>.06+i*.88/7;
export function movesFor(f:Fault,ch:Channel):readonly Move[]{
 if(f==='thin')return [{from:.1,to:.8,hold:1.6,near:.05,pace:.42,say:'Bring the mic round until it points at the '+NAMES[ch].toLowerCase()+'.'}];
 if(f==='buzz')return [{from:.25,to:1,hold:.9,near:.04,pace:.5,say:'The plug is half out. Push it right home.'}];
 if(f==='crackle')return [{from:1,to:0,hold:.3,near:.05,pace:.6,say:'Pull the broken lead out.'},{from:0,to:1,hold:.9,near:.04,pace:.5,say:'Push the good one right home.'}];
 return [{from:holeAt(WRONG_HOLE),to:holeAt(HOLES.indexOf(ch)),hold:1.2,near:.045,pace:.4,say:'It is in the wrong hole. Move it to '+NAMES[ch].toUpperCase()+'.'}];
}
export class FixTask{
 readonly moves:readonly Move[];at=0;value:number;held=0;
 constructor(readonly fault:Fault,readonly ch:Channel){this.moves=movesFor(fault,ch);this.value=this.moves[0].from;}
 get move(){return this.moves[Math.min(this.at,this.moves.length-1)];}
 get finished(){return this.at>=this.moves.length;}
 get good(){return Math.abs(this.value-this.move.to)<=this.move.near;}
 get best(){return this.move.to;}
 /** 0 as it was found, 1 put right: what the ear gets. */
 get mended(){if(this.finished)return 1;if(this.at<this.moves.length-1||this.fault==='dead')return 0;const m=this.move;return clamp(1-Math.abs(this.value-m.to)/Math.abs(m.from-m.to));}
 step(dt:number,want:number){
  if(this.finished)return;const m=this.move,gap=clamp(want)-this.value,most=m.pace*dt;this.value+=Math.max(-most,Math.min(most,gap));this.held=this.good?this.held+dt:0;if(this.held>=m.hold){this.value=m.to;this.at++;this.held=0;}
 }
}
