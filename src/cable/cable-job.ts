import {PUSHER,RiserMotion,pusherSpot,still,type RiserInput} from '../changeover/riser-motion';
import {Follower,person} from '../changeover/stage-crew';
import {StageWalk,standFor,walkable} from '../changeover/stage-walk';
import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {pedestrianClear,pedestrianRoute,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {CableLine,type Pt} from './cable-line';
import {PalletDrop} from './pallet-drop';
import {asFarAs,fromRamp,heldRamp,rampsApart,refuge,roadOf,roundBy,wayRound} from './ramp-traffic';
import {ENDS,Eased,GUESS,MATE_LAYS,PACE,PATH,PIECE,PIECES,PULL,PUT,RING,SHIFT,STACK,TRUNK,TRUNK_BODY,UP,clearSpots,feedPlaces,other,pickTime,reachTime,siteSolids,slotSpot,stackY,type EndId} from './cable-plan';
/** The whole job with nothing drawn: push the trunk, pull the cable, ramps over
 * the crossing. The screen and the tests both play this one copy. */
export const SAVE_KEY='loadout.cable-run.v1';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** A ramp piece. `open` is its lid, 1 up and 0 shut. Yaw 0 lays it along X. */
export type Piece={at:'stack'|'mate'|'hand'|'slide'|'laid';x:number;z:number;yaw:number;slot:number;open:number;in:boolean;shut:boolean;/** the second person carried this one */mate?:boolean};
export type CableSave={v:1;phase:'brief'|'push'|'work'|'result';time:number;start:EndId|null;trunk:{x:number;z:number;heading:number};lid:number;cable:'trunk'|'pull'|'tidy'|'down';pts:Pt[];cx:number;pieces:Piece[];snags:number;held:number;/** which went down first, once it is known */order:''|'ramps'|'cable';stars:number;tip:number;me:Pt};
/** Ramp pieces lie across the public way with their lids on the east side. */
export const SLOT_YAW=-Math.PI/2;
const stackSpot=(i:number):Piece=>({at:'stack',x:STACK.x,z:STACK.z,yaw:0,slot:-1,open:0,in:false,shut:false,...{i}}) as Piece;
export function freshSave(keep:{stars:number;tip:number}={stars:0,tip:0}):CableSave{
 const back=pusherSpot(TRUNK,TRUNK_BODY);return {v:1,phase:'brief',time:0,start:null,trunk:{x:TRUNK.x,z:TRUNK.z,heading:TRUNK.heading},lid:0,cable:'trunk',pts:[],cx:PATH.mark,pieces:Array.from({length:PIECES},(_,i)=>{const p=stackSpot(i);return {at:p.at,x:p.x,z:p.z,yaw:p.yaw,slot:p.slot,open:p.open,in:p.in,shut:p.shut};}),snags:0,held:0,order:'',stars:keep.stars,tip:keep.tip,me:{x:back.x,z:back.z}};
}
const num=(v:unknown,a:number,b:number,d:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
/** Reads a save, whatever is in it. Things in somebody's hands go back where they were put down last. */
export function readSave(text:string|null):CableSave{
 let o:Partial<CableSave>|null=null;try{o=JSON.parse(text??'null') as Partial<CableSave>;}catch{/* not ours */}const base=freshSave();if(!o||typeof o!=='object'||o.v!==1)return base;
 const s=freshSave({stars:Math.round(num(o.stars,0,3,0)),tip:num(o.tip,0,GUESS.tip,0)});if(!['push','work','result'].includes(o.phase as string))return s;
 s.time=num(o.time,0,36000,0);s.snags=num(o.snags,0,999,0);s.held=num(o.held,0,36000,0);s.order=o.order==='ramps'||o.order==='cable'?o.order:'';s.me={x:num(o.me?.x,-10.5,9,s.me.x),z:num(o.me?.z,-3,33.4,s.me.z)};s.trunk={x:num(o.trunk?.x,-10,8.6,s.trunk.x),z:num(o.trunk?.z,0,33,s.trunk.z),heading:num(o.trunk?.heading,-7,7,s.trunk.heading)};
 if(o.phase==='result')return s;s.phase='push';if(o.phase!=='work'||o.start!=='foh'&&o.start!=='stage')return s;
 s.phase='work';s.start=o.start;s.lid=num(o.lid,0,1,0)>.5?1:0;s.cx=num(o.cx,-9,8,PATH.mark);
 const pts=Array.isArray(o.pts)?o.pts.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)).slice(0,400).map(p=>({x:p.x,z:p.z})):[];
 if(pts.length>2&&(o.cable==='pull'||o.cable==='tidy'||o.cable==='down')){s.pts=pts;s.cable=o.cable==='pull'?'pull':'down';s.lid=1;}
 const taken=new Set<number>();if(Array.isArray(o.pieces))o.pieces.slice(0,PIECES).forEach((p,i)=>{if(!p||p.at!=='laid')return;const k=Math.round(num(p.slot,-1,PIECES-1,-1));if(k<0||taken.has(k))return;taken.add(k);const q=slotSpot(s.cx,k),inn=!!p.in&&s.cable==='down',shut=!!p.shut&&inn;s.pieces[i]={at:'laid',x:q.x,z:q.z,yaw:SLOT_YAW,slot:k,open:shut?0:1,in:inn,shut,...(p.mate===true?{mate:true}:{})};});
 return s;
}
export type Mode='push'|'walk'|'pull'|'carry'|'slide'|'guide'|'lid'|'tidy'|'none';
export type JobInput={/** which way to walk or slide, in the world, 0 to 1 long */want:Pt;/** pushing the trunk */push?:RiserInput;/** + turns a ramp piece to the left */turn?:number;/** the button is held down */hold?:boolean};
export type Ready={act:'park'|'lid'|'end'|'ramp'|'put'|'lay'|'flick'|'lift'|'drop'|'shut';verb:string;label:string;hold?:boolean};
export type Cue='down'|'park'|'lid'|'end'|'ramp'|'put'|'clunk'|'lay'|'flick'|'free'|'snag'|'out'|'lift'|'drop'|'miss'|'shut'|'bump'|'late'|'gates'|'no';
export type JobEvent={cue:Cue;say:string};
/** Seconds to bend down and get both hands under a piece. */
/** Hands down to it and hold of it. *//** how far from the middle of a ramp the player kneels: near enough to get over an open lid */const KNEEL=.42;const stoopFor=(i:number)=>reachTime(stackY(i));
/** Seconds to get two hands down to the end of the cable, to have it up over the shoulder, and to lay it down again. */
const END={reach:reachTime(.42)+.12,up:.6,down:1.1},ease=(n:number)=>{const u=clamp(n,0,1);return u*u*(3-2*u);};
/** Seconds to get up, and where they look once they are clear. */
const RISE=.55,GATE={x:9.4,z:21.4},/** clear of the edge of the path */OFF=.45,offPath=(p:Pt)=>p.z<PATH.z0-OFF||p.z>PATH.z1+OFF;
const IDLE:JobInput={want:{x:0,z:0}};
/** The feeder and everything else they turn a hand to. */
export type Mate={walk:StageWalk;job:'push'|'feed'|'fetch'|'carry'|'hold'|'wait'|'rest';/** hands on the cable at the trunk */feeding:boolean;/** down on one knee */low:number;piece:number;/** the place they are taking it to: nobody else is sent there */slot:number};
type Who='me'|'mate';
/** The least there ever is from the edge of a ramp to the middle of the other one. */
const GUARD=.36,/** the one with their hands free may be this near, so that they can always walk off */NEAR=.36,/** with the player on the stick, they stop outside the circle the other one's ramp needs to come round in: that one always has a way to go */CIRCLE=1.07,/** room to turn round with a ramp */SWEEP=.72,/** metres a second, stepping back with a ramp */BACK=.24,/** seconds anybody with a ramp waits for somebody to move */WAIT=2;
export class CableJob{
 readonly site=siteSolids();me:StageWalk;mate:Mate;trunk:RiserMotion|null=null;line:CableLine|null=null;mode:Mode='none';events:JobEvent[]=[];/** the piece being carried, slid or worked at */at=-1;
 /** hands on the trunk */grip=false;/** the cable, off to the side of the channel, while it is guided in */aside=0;private walkUp=new Follower();private toEnd=new Follower();private mateUp=new Follower();private pending:{act:Ready['act'];piece:number}|null=null;private off:Pt={x:0,z:0};private offYaw=0;private offHead=0;private snagged='';private counted:{id:string;at:number}|null=null;private stall=0;private warned=false;private tidy:{from:Pt[];to:Pt[];t:number;len:number;for:number}|null=null;private lifted:Pt[]=[];private wait=0;private lift=0;private stoop=0;private mateDone=0;private mateAim=0;private mateLow=new Eased();/** seconds the mate has been down at what they lift or set down, and the player at what they set down */private mateAt=0;private putFor=0;/** seconds they have been at a lid */private lidFor=0;/** seconds both hands have been on their way to the cable, and on it */private guideFor=0;private caseFor=0;private solidsKey='';private solidsNow:Solid[]=[];private lateTold=false;/** getting up off their knees, once it is all covered */private rise=RISE;private stay:{p:StageWalk;at:Pt}[]|null=null;private look=0;
 /** The forklift with the ramps, while it is on site. A save has the pallet down already. */drop:PalletDrop|null=null;
 constructor(public s:CableSave,/** a forklift is still setting the ramps down */delivery=false){
  if(delivery&&(s.phase==='push'||s.phase==='brief'))this.drop=new PalletDrop();
  this.me=new StageWalk(s.me,PACE.walk,PACE.turn);this.mate={walk:new StageWalk({x:s.trunk.x+.9,z:s.trunk.z+.6},PACE.walk,PACE.turn),job:'rest',feeding:false,low:0,piece:-1,slot:-1};this.lateTold=s.time>GUESS.gates;
  if(s.phase==='push'||s.phase==='brief'){this.trunk=new RiserMotion(still(s.trunk.x,s.trunk.z,s.trunk.heading),TRUNK_BODY);const b=pusherSpot(s.trunk,TRUNK_BODY);this.me.x=b.x;this.me.z=b.z;this.me.heading=s.trunk.heading;this.mode='push';this.grip=true;const m=at(s.trunk,-1.05,.1);this.mate.walk.x=m.x;this.mate.walk.z=m.z;this.mate.walk.heading=s.trunk.heading;}
  else if(s.phase==='work'){const f=this.feed!;this.mate.walk.x=f.stand.x;this.mate.walk.z=f.stand.z;this.mate.walk.heading=Math.atan2(s.trunk.x-f.stand.x,s.trunk.z-f.stand.z);this.mode='walk';if(s.pts.length>2){this.line=new CableLine(f.ground,f.ground,PULL.length,s.pts);if(s.cable==='pull'){const h=this.line.hand;this.me.x=h.x;this.me.z=h.z;const b=this.line.pts[this.line.pts.length-4]??h;this.me.heading=Math.atan2(h.x-b.x,h.z-b.z);this.mode='pull';}}}
  else{const to=clearSpots(s.cx);for(const [p,q] of [[this.me,to.me],[this.mate.walk,to.mate]] as const){p.x=q.x;p.z=q.z;p.heading=Math.atan2(GATE.x-q.x,GATE.z-q.z);}this.rise=0;}
  const w=this.walls();for(const p of [this.me,this.mate.walk])if(!pedestrianClear(p,w))p.step(1/40,{x:0,z:0},w);
 }
 get booked(){return SHIFT.booked;}
 get feed(){return this.s.start?feedPlaces(this.s.trunk,ENDS[other(this.s.start)]):null;}
 get far():EndId|null{return this.s.start?other(this.s.start):null;}
 /** Walking up to something the button was pressed for. */
 get working(){return !!this.pending;}
 /** The laid piece they are taking the last step to and coming round to, and where the cable lies at it: their hands are on the way down already. */
 get bending():{piece:number;x:number}|null{const p=this.pending;const to=this.me.route?.at(-1);return p?.act==='lift'&&(this.me.arrived||!!to&&gap(this.me,to)<.35)&&Math.abs(this.offWork(p.piece))<1.7?{piece:p.piece,x:this.s.pieces[p.piece].x+this.asideOf(this.s.pieces[p.piece])}:null;}
 /** How far the cable has come up off the ground in their hands, 0 to 1. It never moves before they have hold of it. */
 get raised(){const u=clamp((this.guideFor-reachTime(.1)-.13)/.25,0,1);return this.mode==='guide'?u*u*(3-2*u):0;}
 /** The piece the player is bending to, with their feet still. */
 get reaching(){return this.pending?.act==='ramp'&&this.me.arrived&&this.stoop>0?this.s.pieces.indexOf(this.source()!):-1;}
 /** The forklift still has to go past the row: nothing is put down in front of it. */
 get leaving(){return !!this.drop&&!this.drop.past;}
 get late(){return this.s.time>GUESS.gates;}
 private tell(cue:Cue,say=''){this.events.push({cue,say});}
 // ---- What is solid ----------------------------------------------------------
 /** Solid for the cable: everything standing on the site, the trunk, lids that are up, and the feeder. */
 cableSolids():Solid[]{
  const s=this.s,f=this.feed,parts=s.pieces.filter(p=>p.at==='laid'&&p.open>.3),key=[s.phase,s.trunk.x,s.trunk.z,...parts.map(p=>p.at+p.x+','+p.z+','+p.yaw)].join('|');if(key===this.solidsKey)return this.solidsNow;this.solidsKey=key;
  const out:Solid[]=[...this.site];if(s.phase==='work')out.push({id:'trunk',x:s.trunk.x,z:s.trunk.z,hx:TRUNK.hx,hz:TRUNK.hz,yaw:s.trunk.heading});if(f&&this.booked>1)out.push({id:'feeder',x:f.stand.x,z:f.stand.z,hx:.16,hz:.16});
  for(const [i,p] of s.pieces.entries())if(parts.includes(p))out.push(this.lidOf(p,i));
  return this.solidsNow=out;
 }
 private lidOf(p:Piece,i=0):Solid{return {id:'lid'+i,...at({x:p.x,z:p.z,heading:p.yaw},0,-PIECE.lid),hx:PIECE.len/2,hz:.08,yaw:p.yaw};}
 /** Solid for people: the same things, without the cable's own feeder. */
 walls():PedestrianSolid[]{return walkable(this.cableSolids().filter(o=>o.id!=='feeder'));}
 /** What the player walks round, and what the mate walks round. */
 around(who:'me'|'mate'):PedestrianSolid[]{const w=this.walls();if(this.s.phase!=='work')w.push(...walkable([{id:'trunk',x:this.pose.x,z:this.pose.z,hx:TRUNK.hx,hz:TRUNK.hz,yaw:this.pose.heading}]));if(this.drop)w.push(...walkable(this.drop.solids()));const theirs=this.held(who==='me'?'mate':'me');if(theirs)w.push(who==='me'&&this.byHand>0?[.45,.36,.26,.18,.1,.05].map(k=>heldRamp(theirs,k)).find(b=>pedestrianClear(this.me,[b]))??heldRamp(theirs):heldRamp(theirs));if(who==='mate')w.push(person('me',this.me));else if(this.booked>1){w.push(person('mate',this.mate.walk));/* The feeder's own place at the trunk, while the cable is going out: nobody pulls from there. */if(this.mode==='pull')w.push(person('place',this.feed!.stand));}return w;}
 get pose(){return this.trunk?.pose??this.s.trunk;}
 // ---- Two people and a ramp ----------------------------------------------------
 /** The ramp in somebody's arms. */
 held(who:Who):Piece|null{const p=who==='me'?this.at>=0&&this.mode==='carry'?this.s.pieces[this.at]:null:this.mate.piece>=0?this.s.pieces[this.mate.piece]:null;return p&&(p.at==='hand'||p.at==='mate')?p:null;}
 /** How far the player is kept from the second person, middle to middle, while that one has a ramp in their arms. */
 get berth(){return this.held('mate')?CIRCLE+(this.held('me')?.19:GUARD):0;}
 private walker(who:Who){return who==='me'?this.me:this.mate.walk;}
 /** The player has the stick, and might go anywhere. */
 private byHand=0;
 /** Whose turn it is at the pallet: one at a time, first come. */
 private taker:Who|null=null;
 /** What the other one is about to need for the ramp in their arms, or is bending to. Nobody with a ramp of their own gives way to the one behind. */
 private road(who:Who):PedestrianSolid[]{
  const o:Who=who==='me'?'mate':'me',w=this.walker(o),h=this.held(o);
  if(h){if(this.held(who)&&this.first===who&&!(who==='mate'&&this.byHand>0))return [];
   if(o==='me'&&this.byHand>0){const x=Math.sin(w.heading),z=Math.cos(w.heading);return roadOf(w,[{x:w.x+x*1.1,z:w.z+z*1.1}],true);}
   const next=w.route?.[0],lift=o==='me'?this.lift:Math.max(0,this.mateDone),turn=lift>0||!!next&&Math.abs(wrapAngle(Math.atan2(next.x-w.x,next.z-w.z)-w.heading))>.5;const road=roadOf(w,w.route??[],turn);/* No room to come round: the one with their hands free clears the whole circle. */if(this.stuck[o]>.4&&!this.held(who))road.push({id:'circle',x:w.x,z:w.z,halfX:1.2,halfZ:1.2,yaw:w.heading});return road;}
  return this.taker===o&&!this.held(who)&&gap(w,STACK)<1.6?roadOf(w,[],true):[];
 }
 /** Who picked theirs up first. */
 private first:Who|null=null;
 private asked={me:0,mate:0};/** coming round the long way: which way */private round={me:0,mate:0};/** which way round the ramp lies in the arms */private flip={me:0,mate:0};/** seconds with a ramp and no way to move */private stuck={me:0,mate:0};private set={me:'',mate:''};
 /** Too near somebody to come round with a ramp: how much further they still step back, and which way. */
 private back={me:0,mate:0};private backWay={me:0,mate:0};/** seconds they have waited for somebody standing where the ramp goes */private waited=0;/** seconds the player has not moved: somebody on their way somewhere is not in the way for long */private idle=0;/** the place they have already come round to face */private inLine=-1;/** seconds they still give the other one a wide berth, having had to step back */private wary={me:0,mate:0};private asks=0;private again=0;
 /** Can a ramp go down in this place, with room to stand and nobody where it comes in? */
 private landing(slot:number,all:readonly PedestrianSolid[]){const q=slotSpot(this.s.cx,slot);return pedestrianClear({x:q.x+.76,z:q.z},all)&&fromRamp({x:q.x+.1,z:q.z,yaw:SLOT_YAW},this.me)>=GUARD+.02&&!!this.lineUp(slot,all);}
 /** Where to come round to face a place, before walking straight in with the ramp: there itself, or as much further out as it takes to turn clear of the player. */
 private lineUp(slot:number,all:readonly PedestrianSolid[]):Pt|null{const q=slotSpot(this.s.cx,slot),stand={x:q.x+.76,z:q.z},need=this.roomToTurn('mate')+.05;for(let k=0;k<2.7;k+=.15){const p={x:stand.x+k,z:stand.z},/* The whole way in, with the ramp in front. */mid=(q.x-.3+p.x-.3)/2;if(Math.hypot(Math.max(0,Math.abs(this.me.x-mid)-(p.x-q.x)/2),Math.max(0,Math.abs(this.me.z-q.z)-PIECE.len/2))>=GUARD+.02&&gap(p,this.me)>=need&&pedestrianClear(p,all)&&pedestrianSegmentClear(p,stand,all))return p;}return null;}
 /** The room it takes to come round with a ramp, from the middle of the other one. */
 private roomToTurn(who:Who){return this.held(who==='me'?'mate':'me')?2*CIRCLE+.17:CIRCLE+GUARD;}
 /** Nose to nose, and turning either way would swing the ramp into the other one: a slow half step back, still facing them, as anybody does. False when there is room to turn, or nowhere to step. */
 private stepBack(who:Who,walls:readonly PedestrianSolid[]){
  const w=this.walker(who),o=this.walker(who==='me'?'mate':'me'),short=this.roomToTurn(who)+.06-gap(w,o);if(!this.held(who)||short<=0)return false;const off=Math.atan2(w.x-o.x,w.z-o.z);
  for(const by of [0,.5,-.5,1,-1]){const a=off+by,d=short/Math.cos(by)+.02;if(pedestrianSegmentClear(w,{x:w.x+Math.sin(a)*d,z:w.z+Math.cos(a)*d},walls)){this.back[who]=d;this.backWay[who]=a;/* Back again so soon: there is no other way round, so they ask. */this.again=this.wary[who]>0?this.again+1:0;if(who==='mate'&&this.again%5===2)this.tell('no','Let me past with this one, will you?');this.wary[who]=6;return true;}}return false;
 }
 /** Is this one keeping out of the other's road just now, instead of getting on? */
 giving={me:false,mate:false};
 /** Sends one of them somewhere without ever crossing the other's road: round it, or a few steps off until it is free. True while they are on their way there. */
 send(who:Who,to:Pt,face:Pt,key:string){
  const w=this.walker(who),road=this.road(who),fresh=this.set[who]!==key;if(!fresh&&(this.asked[who]>0||!road.length&&!this.giving[who]&&!!w.route&&this.stuck[who]<=.7))return !this.giving[who];
  /* Face to face, both with their hands free: one stands and lets the other by, never both. */if(who==='mate'&&!w.route&&!this.held(who)&&!fresh&&this.me.speed>.1&&gap(w,this.me)<1.3&&(w.x-this.me.x)*Math.sin(this.me.heading)+(w.z-this.me.z)*Math.cos(this.me.heading)>0){this.asked[who]=.7;this.giving[who]=true;w.goTo(w,this.me,[]);return false;}
  this.set[who]=key;this.asked[who]=.2;const walls=this.around(who),was=this.giving[who],theirs=this.held(who==='me'?'mate':'me'),bearing=(q:Pt)=>Math.atan2(q.x-w.x,q.z-w.z);if(theirs){/* As much room round it as there is from here. */const box=[.12,.1,.085,.07,.05].map(k=>heldRamp(theirs,k)).find(b=>pedestrianClear(w,[b]));if(box)walls.push(box);}this.giving[who]=false;
  if(this.held(who)){/* The width of the ramp, past the other one. */const o=this.walker(who==='me'?'mate':'me'),wide=(h:number):PedestrianSolid=>({id:'wide',x:o.x,z:o.z,halfX:h,halfZ:h,yaw:h>.6?bearing(o):0}),room=[...this.wary[who]>0?[1.15,.95,.75]:[],.6,.45,.3].find(h=>pedestrianClear(w,[wide(h)])&&pedestrianClear(to,[wide(h)])&&(h<=.6||!!pedestrianRoute(w,to,[...walls,wide(h)])));if(room)walls.push(wide(room));}
  /* Boxed in with a ramp, and the way on is past the other one: a few steps off the other way, and round from there. */if(this.held(who)&&(who==='me'?this.stuck.me>.7:this.goRound)){this.stuck[who]=0;this.goRound=false;if(this.stepBack(who,walls)){this.asked[who]=9;this.giving[who]=true;return false;}const o=this.walker(who==='me'?'mate':'me'),them=bearing(o);for(const off of refuge(w,[{id:'them',x:o.x,z:o.z,halfX:.5,halfZ:.5,yaw:them}],walls,.9))if(Math.abs(wrapAngle(bearing(off)-them))>1.7&&w.goTo(off,face,walls)){this.asked[who]=1.8;this.giving[who]=true;this.round[who]=roundBy(w.heading,bearing(off),them);return false;}}
  if(!road.length)return w.goTo(to,face,walls);
  if(!pedestrianClear(w,road)){this.giving[who]=true;if(was&&w.busy&&pedestrianClear(w.route!.at(-1)!,road))return false;const old=this.dodge[who],spots=refuge(w,road,walls),/* On to the side they were going already: not left, right and left again in front of somebody. */back=(q:Pt)=>this.s.time-old.at<3&&Math.cos(bearing(q)-old.way)<-.1?1:0;for(const off of [...spots.filter(q=>!back(q)),...spots.filter(back)])if(w.goTo(off,face,walls)){/* Settled on: no changing their mind half way round. */this.asked[who]=1.4;this.dodge[who]={way:bearing(off),at:this.s.time};return false;}w.goTo(w,face,[]);return false;}
  if(pedestrianClear(to,road)&&wayRound(w,to,road,walls))return w.goTo(to,face,[...walls,...road]);
  this.giving[who]=true;if(who==='mate'){/* Standing clear of the road is not enough when the other one has no room to come round: a step back. */if(theirs&&this.held(who)){if(gap(w,this.me)<this.roomToTurn(who)+.05&&this.stepBack(who,walls))return false;}
   /* Hands free: up to the road as near as it is free, and on behind them, not standing half the yard away. */else if(!this.held(who)){const near=asFarAs(w,pedestrianRoute(w,to,walls),road);if(near&&w.goTo(near,face,[...walls,...road]))return false;}}
  w.goTo(w,face,[]);return false;
 }
 /** which way they last stepped out of the road, and when */private dodge={me:{way:0,at:-9},mate:{way:0,at:-9}};
 /** Seconds the second person has wanted to go on and has got nowhere, for whatever reason. */private noGain=0;/** where they are making way to */private wayOut:Pt|null=null;/** how often it has run out on the way to the same thing, and where first */private goes=0;private from:Pt={x:0,z:0};/** round the player with the ramp, the long way */private goRound=false;/** the side of the pallet they are going round to */private over:Pt|null=null;private lastSeen={x:0,z:0,heading:0};
 /** The one rule above all the others: whatever holds the two of them up, it is the second person who makes way, never the player. True while they do. */
 private makeWay(dt:number):boolean{
  const m=this.mate,w=m.walk,h=this.held('mate'),l=this.lastSeen,moved=gap(w,l)>.05*dt||Math.abs(wrapAngle(w.heading-l.heading))>.1*dt;l.x=w.x;l.z=w.z;l.heading=w.heading;
  if(!(m.job==='fetch'||m.job==='carry'&&h)||this.mateDone>0){this.noGain=0;this.wayOut=null;return false;}
  this.noGain=moved?0:this.noGain+dt;const to=this.wayOut;
  if(to){const d=gap(w,to),way=Math.atan2(to.x-w.x,to.z-w.z),p={x:w.x+Math.sin(way)*Math.min(d,BACK*dt),z:w.z+Math.cos(way)*Math.min(d,BACK*dt)};
   if(d<.03||this.noGain>.3||!this.freeFor(p,w)){this.wayOut=null;this.noGain=0;w.stop();w.halt();this.asked.mate=this.stuck.mate=0;this.set.mate='';return false;}
   if(h){/* With a ramp: sideways a little at a time, still facing the same way, so that it does not swing. */w.halt();h.x+=p.x-w.x;h.z+=p.z-w.z;w.x=p.x;w.z=p.z;}
   else{const solids=this.around('mate').filter(b=>b.id!=='held'&&b.id!=='me');if(!w.busy)w.goTo(to,null,solids);this.tread('mate',dt,()=>w.step(dt,{x:0,z:0},solids,.95));}return true;}
  /* A turn they are waiting for may take a little longer. */if(this.noGain<(this.giving.mate||this.taker==='me'?2.6:1.4))return false;this.noGain-=.15;
  /* First round to it by another way. If that has got them nowhere, out of the way altogether. */
  if(gap(w,this.from)>1.5){this.goes=0;this.from={x:w.x,z:w.z};}
  if(/* Empty hands on somebody's road: round the pallet does not get them off it. */(h||!this.giving.mate)&&this.goes++%2===0){if(h){this.goRound=true;this.set.mate='';this.asked.mate=0;this.noGain=0;return false;}
   const p=this.source(),all=this.around('mate'),to=p&&(this.over??this.lifts(p,w).filter(q=>pedestrianClear(q,all))[0]),next=p&&to&&this.lifts(p,w).find(q=>gap(q,to)>.5&&pedestrianClear(q,all)&&pedestrianRoute(w,q,all));if(this.goes%6===5)this.tell('no','Come away from the pallet a bit, I cannot get at it.');if(next){this.over=next;this.noGain=0;return false;}}
  const goal=m.slot>=0?slotSpot(this.s.cx,m.slot):STACK;let best=-1e9;for(let r=.45;r<(h?.95:2.5);r+=.15)for(let i=0;i<24;i++){const a=i*Math.PI/12,q=(d:number)=>({x:w.x+Math.sin(a)*d,z:w.z+Math.cos(a)*d}),e=q(r),worth=1.2*Math.min(2.4,gap(e,this.me))-.4*r-.15*gap(e,goal);if(worth<=best)continue;let ok=true;for(let d=.05;ok&&d<=r+1e-6;d+=.05)ok=this.freeFor(q(d),q(d-.05));/* Not to stand on the cable. */if(ok&&!this.line?.pts.some(c=>gap(c,e)<.25)){best=worth;this.wayOut=e;}}
  if(!this.wayOut)return false;this.noGain=0;this.back.mate=this.round.mate=0;this.giving.mate=false;w.stop();return true;
 }
 /** May the second person take this step? The very rule their steps are held to, so that a way out is never one they are then refused. */
 private freeFor(p:Pt,from:Pt):boolean{
  const w=this.mate.walk,h=this.held('mate'),his=this.held('me'),me=this.me,nearer=gap(p,me)<gap(from,me),walls=this.around('mate').filter(b=>b.id!=='held'&&b.id!=='me'),still=(is:number,was:number,least:number)=>is>=least+.004||is>=was;
  if(nearer&&gap(p,me)<.43||!pedestrianSegmentClear(from,p,walls))return false;if(his&&!still(fromRamp(his,p),fromRamp(his,from),NEAR))return false;if(!h)return true;
  const at_=(q:Pt)=>({x:h.x+q.x-w.x,z:h.z+q.z-w.z,yaw:h.yaw}),b=at_(p),was=at_(from),end=(r:typeof b,k:number)=>pedestrianClear({x:r.x+Math.cos(r.yaw)*PIECE.len/2*k,z:r.z-Math.sin(r.yaw)*PIECE.len/2*k},walls,.02);
  return still(fromRamp(b,me),fromRamp(was,me),GUARD)&&(!his||rampsApart(b,his)&&(!nearer||gap(p,me)>=2*CIRCLE+.17))&&[1,-1].every(k=>end(b,k)||!end(was,k));
 }
 /** One step on foot, with whatever is in their arms. If that would put a ramp against the other one, they do not take it. */
 private tread(who:Who,dt:number,go:()=>void){
  const w=this.walker(who),o=this.walker(who==='me'?'mate':'me'),h=this.held(who),his=this.held(who==='me'?'mate':'me'),apart=(p:Pt,n:number)=>this.byHand>0&&who==='me'&&his&&Math.abs(wrapAngle(Math.atan2(p.x-o.x,p.z-o.z)-o.heading))<2?CIRCLE+(h?.19:GUARD):n,was={x:w.x,z:w.z,heading:w.heading},had=h&&{x:h.x,z:h.z,yaw:h.yaw};
  const mine=()=>apart(h!,GUARD),/* A ramp each: their two turning circles stay clear of one another, so that both can always come round. */body=()=>gap(w,o)>=(h&&his?/* Not for somebody who only stands there: then it is the ramps themselves that keep apart. */who==='mate'&&this.idle>WAIT?CIRCLE:2*CIRCLE+.17:apart(w,0));const follow=()=>{if(!h||!had)return;const q=w.hands(.62);h.x=q.x;h.z=q.z;h.yaw=had.yaw+wrapAngle(w.heading-was.heading);},/* It turns as one with them. Which way round it lies is put right in the hands, when there is room to. */square=()=>{if(!h)return;const off=Math.abs(wrapAngle(w.heading-SLOT_YAW));if(off>2.2)this.flip[who]=Math.PI;else if(off<1)this.flip[who]=0;const yaw=h.yaw;h.yaw+=wrapAngle(w.heading+this.flip[who]-yaw)*Math.min(1,dt*6);if(!fits())h.yaw=yaw;},fits=()=>(!h||fromRamp(h,o)>=(his?GUARD:mine())&&(!his||rampsApart(h,his)))&&(!his||fromRamp(his,w)>=NEAR&&body());
  if(this.back[who]>0){/* Half a step back at a time, for as long as it gets them further away. */const d=Math.min(BACK*dt,this.back[who]),p={x:w.x+Math.sin(this.backWay[who])*d,z:w.z+Math.cos(this.backWay[who])*d};this.back[who]=h&&!(who==='me'&&this.byHand>0)&&gap(p,o)>gap(w,o)&&pedestrianSegmentClear(w,p,this.around(who))?this.back[who]-d:0;
   if(this.back[who]>0){w.halt();w.x=p.x;w.z=p.z;follow();if(!his||h&&rampsApart(h,his))return;w.x=was.x;w.z=was.z;follow();}this.back[who]=0;this.asked[who]=0;this.stuck[who]=0;this.set[who]='';}
  const before=fits();go();
  // On their way somewhere they come round first, and only then set off: nobody walks backwards. Boxed in on one side, they come round by the other.
  const next=w.route?.[0],way=next&&Math.atan2(next.x-w.x,next.z-w.z),mx=w.x-was.x,mz=w.z-was.z;let l=this.round[who];if(l&&(!next||Math.abs(wrapAngle(way!-was.heading))<.4))l=this.round[who]=0;
  if(l){w.heading=wrapAngle(was.heading+l*w.turn*dt);w.x=was.x;w.z=was.z;w.halt();}else if(w.route&&mx*Math.sin(w.heading)+mz*Math.cos(w.heading)<-.1*Math.hypot(mx,mz)){w.x=was.x;w.z=was.z;w.halt();}
  follow();if(fits()){if(gap(w,was)>.2*dt||Math.abs(wrapAngle(w.heading-was.heading))>.2*dt)this.stuck[who]=0;square();return;}if(h&&next)this.stuck[who]+=dt;
  // Already too close, and this makes it no worse: that is them getting away from it.
  if(!before){const a=!h||!had||fromRamp(h,o)>=Math.min(his?GUARD:mine(),fromRamp(had,o)-1e-6)&&(!his||rampsApart(h,his)),b=!his||fromRamp(his,w)>=Math.min(NEAR,fromRamp(his,was)-1e-6)&&(body()||gap(w,o)>=gap(was,o)-1e-6);if(a&&b)return;}
  const turned=w.heading;w.x=was.x;w.z=was.z;follow();if(!fits()){w.heading=was.heading;if(h&&had)Object.assign(h,had);if(!before&&!h)w.heading=turned;}w.halt();this.round[who]=h&&next?roundBy(was.heading,way!,Math.atan2(o.x-w.x,o.z-w.z)):0;
 }
 /** Into the arms, square to them. */
 private take(who:Who,p:Piece){const w=this.walker(who),h=w.hands(.62);this.flip[who]=Math.abs(wrapAngle(w.heading-SLOT_YAW))>2.2?Math.PI:0;p.x=h.x;p.z=h.z;p.yaw=wrapAngle(w.heading+this.flip[who]);this.stuck[who]=this.round[who]=0;}
 /** May they have a ramp off the pallet now, with room to turn round with it? */
 private roomToLift(who:Who){const w=this.walker(who),q=w.hands(.62),o:Who=who==='me'?'mate':'me';return !(this.held(o)&&gap(w,this.walker(o))<(who==='mate'&&this.idle>WAIT?1.3:2.1))&&(!this.held(o)||rampsApart({...q,yaw:w.heading},this.held(o)!))&&this.taker!==(who==='me'?'mate':'me')&&pedestrianClear(this.walker(who==='me'?'mate':'me'),[{id:'lift',x:w.x,z:w.z,halfX:SWEEP,halfZ:SWEEP},heldRamp({...q,yaw:w.heading},.16)]);}
 /** The player's turn at the pallet, with nobody in the way of it. */
 get mayLift(){const p=this.source(),road=this.road('me');return this.taker!=='mate'&&(!road.length||!!p&&pedestrianClear(this.me,road)&&this.lifts(p,this.me).some((q,i)=>!i&&pedestrianClear(q,road)));}
 /** Who is next at the pallet. Whoever is there first has it until they are off with their ramp. */
 private turns(){
  const wants=(who:Who)=>who==='me'?this.mode==='walk'&&(this.pending?.act==='ramp'||this.byHand<=0&&this.after==='ramp')&&!!this.source():this.mate.job==='fetch'&&!!this.source();
  if(this.taker&&!wants(this.taker))this.taker=null;/* Two left and nobody bending yet: after theirs the player has the cable to fetch, so they go first. */if(this.taker==='mate'&&!this.mateAt&&wants('me')&&/* Never over the head of somebody who stands there ready. */gap(this.me,STACK)<Math.min(3,gap(this.mate.walk,STACK)+.6)&&this.s.pieces.filter(p=>p.at==='stack').length===2)this.taker='me';if(this.taker)return;const l=(['me','mate'] as const).filter(who=>wants(who)&&gap(this.walker(who),STACK)<3);if(l.length)this.taker=l.sort((a,b)=>gap(this.walker(a),STACK)-gap(this.walker(b),STACK))[0];
 }
 /** What the crew are doing with the player's own hands, when they have the job. */
 after='';
 // ---- What the button does -----------------------------------------------------
 /** Which end the trunk is close enough to, to be parked. */
 atEnd():EndId|null{const p=this.pose;return (Object.keys(ENDS) as EndId[]).find(e=>gap(p,ENDS[e])<=RING)??null;}
 get unlaid(){return this.s.pieces.filter(p=>p.at!=='laid').length;}
 /** The places a piece can go: against the ones already down, or at either edge of the path. Never one that somebody is already bringing a piece to. */
 private openSlots():number[]{const s=this.s,down=new Set(s.pieces.filter(p=>p.at==='laid').map(p=>p.slot)),held=new Set([this.mate.slot,...s.pieces.filter(p=>p.at==='slide').map(p=>p.slot)]);return [0,1,2,3].filter(i=>!down.has(i)&&!held.has(i)&&(i===0||i===PIECES-1||down.has(i-1)||down.has(i+1)));}
 /** Where the player's piece goes: the nearest place that is open. */
 nextSlot(from:Pt):number{const open=this.openSlots();return open.sort((a,b)=>gap(slotSpot(this.s.cx,a),from)-gap(slotSpot(this.s.cx,b),from))[0]??-1;}
 /** The next piece the cable goes into, or whose lid is still up. */
 private lastIn=-1;nextIn():number{const s=this.s;if(s.cable!=='down'||this.unlaid)return -1;const l=s.pieces.map((p,i)=>({p,i})).filter(o=>!o.p.shut),half=l.find(o=>o.p.in);if(half)return half.i;/* Half way between two of them: stay with the one they were going to. */const far=(o:{p:Piece;i:number})=>gap(o.p,this.me)+o.p.slot*.001-(o.i===this.lastIn?.3:0);return this.lastIn=l.sort((a,b)=>far(a)-far(b))[0]?.i??-1;}
 /** Where the player kneels to work at a laid piece. */
 kneel(i:number):Pt{const p=this.s.pieces[i];return {x:p.x+(p.in?-KNEEL:/* The cable in front of them, not under them. */Math.min(-KNEEL,Math.max(-1.25,this.asideOf(p))-.5)),z:p.z};}
 ready():Ready|null{
  const s=this.s,me=this.me,m=this.mode;if(this.pending)return null;
  if(m==='push'){const e=this.atEnd();return e&&this.trunk!.speed<.2?{act:'park',verb:'PARK IT',label:'start at '+ENDS[e].short}:null;}
  if(m==='pull'){if(this.far&&gap(me,ENDS[this.far])<=RING)return {act:'lay',verb:'LAY IT DOWN',label:'cable is home'};return GUESS.flick&&this.line!.against.size&&(this.line!.caught||this.line!.strain>.4||this.stall>0||this.snagged)?{act:'flick',verb:'FLICK IT',label:this.line!.slack?'over the corner':'step back first'}:null;}
  if(m==='carry'){const h=me.hands(.62),k=this.nextSlot(h);return k>=0&&gap(h,slotSpot(s.cx,k))<.8?{act:'put',verb:'PUT IT DOWN',label:'then slide it in'}:null;}
  if(m==='guide')return {act:'drop',verb:'LET GO',label:Math.abs(this.aside)<.08?'over the channel':'not over it yet'};
  if(m==='lid')return {act:'shut',verb:'PRESS',label:'hold it down',hold:true};if(m!=='walk')return null;
  const near:(Ready&{d:number})[]=[];
  if(s.lid<.5&&s.start&&this.booked<2&&gap(me,s.trunk)<1.5)near.push({act:'lid',verb:'OPEN IT',label:'cable trunk',d:0});
  if(s.cable==='trunk'&&s.lid>.9){const f=this.feed!,d=gap(me,f.ground);if(d<1.05)near.push({act:'end',verb:'TAKE THE END',label:'and walk it out',d});}
  if(this.unlaid){const p=this.source();if(p){const d=gap(me,p);if(d<1.35)near.push({act:'ramp',verb:'PICK IT UP',label:'ramp piece',d:d+.2});}}
  const i=this.nextIn();if(i>=0){const p=s.pieces[i],d=gap(me,this.kneel(i));if(d<1&&p.open>.9)near.push(p.in?{act:'shut',verb:'PRESS',label:'hold the lid down',hold:true,d}:{act:'lift',verb:'LIFT IT IN',label:'cable into the ramp',d});}
  near.sort((a,b)=>a.d-b.d);return near[0]??null;
 }
 /** The next ramp piece to pick up: the top one on the pallet. */
 source():Piece|null{return this.drop&&!this.drop.down?null:this.s.pieces.filter(p=>p.at==='stack').at(-1)??null;}
 /** Presses the button. */
 press(){
  const r=this.ready();if(!r)return;const s=this.s,me=this.me;
  if((r.act==='put'||r.act==='end')&&this.leaving){this.tell('no','Let the forklift out first.');return;}
  if(r.act==='park'){const e=this.atEnd()!,p=this.trunk!.pose;s.trunk={x:p.x,z:p.z,heading:p.heading};s.start=e;s.phase='work';this.trunk=null;this.mode='walk';this.grip=false;me.stop();this.solidsKey='';this.tell('park','Parked. Ramps go down first. Or take the end and pull.');return;}
  if(r.act==='lid'){s.lid=1;this.tell('lid');return;}
  if(r.act==='end'){const f=this.feed!;this.line=new CableLine(f.ground,this.handAt());s.cable='pull';this.grabFor=this.grabWait=0;if(!s.order)s.order=s.pieces.some(p=>p.at==='laid')?'ramps':'cable';this.mode='pull';me.stop();this.tell('end','Walk it out. Go wide round the corners.');return;}
  if(r.act==='ramp'){this.begin('ramp',s.pieces.indexOf(this.source()!));return;}
  if(r.act==='put'){const p=s.pieces[this.at],h=me.hands(.62);p.at='slide';p.slot=this.nextSlot(h);p.x=h.x;p.z=h.z;this.off={x:me.x-h.x,z:me.z-h.z};this.offYaw=p.yaw;this.offHead=me.heading;this.mode='slide';this.putFor=0;me.stop();this.tell('put','Slide it up until it clunks.');return;}
  if(r.act==='flick'){if(this.line!.flick())this.tell('flick');else this.tell('no','Too tight to flick. Step back a pace first.');return;}
  if(r.act==='lay'){this.layDown();return;}
  if(r.act==='lift'||r.act==='shut'&&this.mode==='walk'){const i=this.nextIn();this.begin(r.act,i);return;}
  if(r.act==='drop'){const p=s.pieces[this.at];if(Math.abs(this.aside)<.08){this.settle(this.at);p.in=true;this.mode=GUESS.lids?'lid':'walk';if(!GUESS.lids){p.open=0;p.shut=true;this.solidsKey='';this.done();}this.tell('drop','In. Now hold the lid down.');}else this.tell('miss','Not over the channel. Bring it across.');}
 }
 /** On their knees at a laid piece: the cable over the channel, then the lid down. */
 private work(dt:number,input:JobInput,push:boolean){
  const s=this.s,me=this.me;
  if(this.mode==='guide'){const p=s.pieces[this.at];/* Down to it first. */this.aside=clamp(this.aside+(this.raised<.5?0:input.want.x)*.85*dt,-1.25,.3);this.draw(this.at);const x=Math.min(p.x-KNEEL,p.x+this.aside-.5),to={x,z:p.z};to.x=me.x+clamp(to.x-me.x,-.85*dt,.85*dt);if(pedestrianSegmentClear(me,to,this.around('me')))me.x=to.x;}
  else if(this.mode==='lid'){const p=s.pieces[this.at];/* Up to it, and hands on it first. */const to={x:me.x+clamp(p.x-KNEEL-me.x,-.7*dt,.7*dt),z:me.z};if(pedestrianSegmentClear(me,to,this.around('me')))me.x=to.x;this.lidFor=p.open>=1&&!input.hold?0:this.lidFor+dt;p.open=clamp(p.open+(input.hold?this.lidFor<.2?0:-1/.6:1/.35)*dt,0,1);if(p.open<=.001){p.open=0;p.shut=true;this.mode='walk';this.at=-1;/* Up again while they come round. */this.lift=0;this.solidsKey='';const left=s.pieces.filter(q=>!q.shut).length;this.tell('shut',left?left+' to go.':'');this.done();}else if(push&&!input.hold&&p.open>.98){this.mode='walk';this.at=-1;}}
 }
 /** How far they still have to come round to be square to a laid piece. */
 private offWork(i:number){const p=this.s.pieces[i];return wrapAngle(Math.atan2(p.x+2-this.me.x,p.z-this.me.z)-this.me.heading);}
 private begin(act:Ready['act'],i:number){
  const p=this.s.pieces[i],w=this.around('me'),try_=(to:Pt,face:Pt)=>this.me.goTo(to,face,w);this.pending={act,piece:i};this.stoop=0;if(act==='ramp'){for(const to of this.lifts(p,this.me))if(pedestrianClear(to,w)&&try_(to,p))return;this.pending=null;this.tell('no','No way in to that from here.');return;}
  this.at=i;const to=this.kneel(i);/* Already down at it: straight on. */if(act==='shut'&&gap(this.me,to)<.2&&Math.abs(this.offWork(i))<.3){this.pending=null;this.me.stop();this.mode='lid';return;}if(!try_(to,{x:p.x+2,z:p.z})){const alt=standFor(this.me,{x:to.x,z:to.z,reach:.5},w);if(!alt||!try_(alt,{x:p.x,z:p.z})){this.pending=null;this.tell('no','No way in to that from here.');}}
 }
 /** Either long side of the pallet, close enough to get both hands under a piece. */
 /** The top piece lies the way round it is carried for whoever is on their way to it: closed, both long sides are alike, and nobody spins one in their arms. */
 private lieFor(p:Piece,stand:Pt){if(p.at==='stack')p.yaw=Math.cos(Math.atan2(p.x-stand.x,p.z-stand.z))<0?Math.PI:0;}
 lifts(p:Piece,from:Pt){const off=STACK.hz+.34,l=[at({x:p.x,z:p.z,heading:p.yaw},0,off),at({x:p.x,z:p.z,heading:p.yaw},0,-off)];return l.sort((a,b)=>gap(a,from)-gap(b,from));}
 private raise(i:number){const p=this.s.pieces[i];this.at=i;p.at='hand';this.mode='carry';this.lift=pickTime(stackY(i));if(!this.s.order)this.s.order=this.s.cable==='trunk'?'ramps':'cable';this.solidsKey='';this.tell('ramp');this.take('me',p);this.first=this.held('mate')?'mate':'me';}
 /** Where the cable is in the hand, over the shoulder. Never further out than the body itself. */
 handAt(){return at(this.me,-.14,-.12);}
 // ---- The cable across the path -------------------------------------------------
 private asideOf(p:Piece){const l=this.line;if(!l)return 0;let n=0,x=0;for(const q of l.pts)if(Math.abs(q.z-p.z)<PIECE.len/2){x+=q.x;n++;}return n?x/n-p.x:0;}
 private layDown(){
  const s=this.s,l=this.line!,home=ENDS[this.far!];s.cable='tidy';this.mode='tidy';this.me.stop();const pts=l.pts.map(p=>({...p})),north=this.s.start==='foh',z0=PATH.z0-.35,z1=PATH.z1+.35,before=(p:Pt)=>north?p.z<z0:p.z>z1,after=(p:Pt)=>north?p.z>z1:p.z<z0;
  // The one stretch that goes over the path; any loops the player walked in it are pulled out straight.
  let b=pts.findIndex((p,i)=>after(p)&&pts.slice(i).every(q=>!before(q)));if(b<0)b=pts.length-1;let a=b;while(a>0&&!before(pts[a]))a--;
  const to=pts.map(p=>({...p})),from=pts[a],end=pts[b],mean=(from.x+end.x)/2;if(!s.pieces.some(p=>p.at==='laid'))s.cx=clamp(mean+.68,-8.5,6.5);
  const lo=s.cx-.95,hi=s.cx-.5,tilt=Math.min(1,.45/Math.max(.01,Math.abs(end.x-from.x))),mid=clamp(mean,lo+.1,hi-.05);
  for(let i=a;i<=b;i++){const u=(i-a)/Math.max(1,b-a),z=(north?z0:z1)+((north?z1:z0)-(north?z0:z1))*u;to[i]={x:clamp(mid+(end.x-from.x)*tilt*(u-.5),lo,hi),z};}
  // Loops either side come back off the path, and the bends into it are eased.
  for(let i=0;i<to.length;i++)if(i<a||i>b){if(to[i].z>z0&&to[i].z<z1)to[i].z=(i<a)===north?z0:z1;}
  for(const [edge,way] of [[a,-1],[b,1]] as const){const d=to[edge].x-pts[edge].x;for(let k=1;k<=16;k++){const i=edge+way*k;if(i<1||i>to.length-2)break;to[i].x+=d*Math.cos(k/17*Math.PI/2)**2;}}
  /* The end goes down in front of them, where their hands can take it to the ground. */{const e=pts[pts.length-1],front=at(this.me,.14,.44);to[to.length-1]=pedestrianSegmentClear(this.me,front,this.around('me'))?front:{...e};}const most=Math.max(...to.map((p,i)=>gap(p,pts[i])));this.tidy={from:pts,to,t:0,for:0,len:clamp(most*.55,END.down,3.2)};
  this.tell('lay',s.cable&&Math.abs(mean-s.cx)>1.7?'It is wide of the ramps. We will drag it across.':'Cable is '+(gap(this.me,home)<.5?'right home':'home')+'. '+l.left.toFixed(0)+' m left in the trunk.');
 }
 /** The bit of cable over one piece, let down into its channel. */
 private settle(i:number){const p=this.s.pieces[i],l=this.line!;for(const q of l.pts)if(Math.abs(q.z-p.z)<PIECE.len/2+.02)q.x=p.x;this.aside=0;}
 /** Lifts and moves the cable at one piece; what is already in a channel stays there. */
 private draw(i:number){const p=this.s.pieces[i],l=this.line!,held=this.s.pieces.filter(q=>q.in);l.pts.forEach((q,k)=>{const o=this.lifted[k];if(!o||k===0||k===l.pts.length-1||held.some(h=>Math.abs(o.z-h.z)<PIECE.len/2+.02))return;const d=Math.abs(o.z-p.z),w=d<.5?1:d<1.9?Math.cos((d-.5)/1.4*Math.PI/2)**2:0;if(w)q.x=o.x+(p.x+this.aside-o.x-(o.x-this.mean))*w*1+(o.x-this.mean)*w;});}
 private mean=0;
 private done(){const s=this.s;if(!s.pieces.every(p=>p.shut))return;s.phase='result';this.mode='none';this.me.stop();const r=score(s);s.stars=Math.max(s.stars,r.stars);s.tip=Math.max(s.tip,r.tip);this.tell('gates','Covered. Gates are open.');}
 // ---- Every step ---------------------------------------------------------------
 step(dt:number,input:JobInput=IDLE){
  const s=this.s,me=this.me;if(!(dt>0)||s.phase==='brief'||s.phase==='result'){if(dt>0)this.mate.low*=Math.max(0,1-dt*5);this.line?.rest(dt,this.cableSolids());if(dt>0&&s.phase==='result')this.standClear(dt);return;}
  this.guideFor=this.mode==='guide'||this.bending?this.guideFor+dt:0;s.time+=dt;if(this.late){s.held+=dt;if(!this.lateTold){this.lateTold=true;this.tell('late','Gates are being held for us. Get it covered.');}}
  if(this.drop)this.deliver(dt);
  const push=Math.hypot(input.want.x,input.want.z)>.12;this.byHand=push?.6:Math.max(0,this.byHand-dt);if(push)this.after='';this.asked.me-=dt;this.asked.mate-=dt;this.idle=me.speed<.05&&!me.busy?this.idle+dt:0;this.wary.me-=dt;this.wary.mate-=dt;this.turns();
  if(this.mode==='push'){
   const t=this.trunk!,w=this.drop?[...this.site,...this.drop.closed()]:this.site;t.step(dt,this.grip?input.push??{throttle:0,steer:0,side:0}:{throttle:0,steer:0,side:0},w);for(const e of t.events)if(e.kind==='bump'&&e.hit>.15)this.tell('bump','Mind the trunk.');t.events=[];s.trunk={x:t.pose.x,z:t.pose.z,heading:t.pose.heading};
   this.walkUp.step(dt,me,pusherSpot(t.pose,TRUNK_BODY),t.pose.heading,this.around('me'),PACE.walk);if(this.walkUp.there)this.grip=true;
  }else if(this.mode==='walk'||this.mode==='carry'){
   if(push&&this.pending)this.pending=null;{const w=this.around('me'),up=this.lift>0;this.lift=Math.max(0,this.lift-dt);/* Up with it first, then walk. */if(!up)this.tread('me',dt,()=>me.step(dt,this.pending?{x:0,z:0}:slip(me,input.want,w),w,this.mode==='carry'?PACE.carry:1));else me.halt();}
   if(this.pending){const p=this.pending,k=s.pieces[p.piece];if(p.act==='ramp'&&!this.stoop&&this.taker!=='mate'){const top=this.source(),to=me.route?.at(-1)??me;if(top)this.lieFor(top,to);}/* Going down while they come round the last bit. */if(p.act==='ramp'&&me.arrived&&Math.abs(wrapAngle(Math.atan2(STACK.x-me.x,STACK.z-me.z)-me.heading))<.7)this.stoop+=dt;if(!me.route)this.pending=null;else if(me.arrived&&(p.act==='ramp'||me.facing||Math.abs(this.offWork(p.piece))<.5)&&(p.act!=='ramp'||me.facing&&this.stoop>=stoopFor(Math.max(0,s.pieces.indexOf(this.source()!)))&&this.roomToLift('me'))){this.pending=null;me.stop();if(p.act==='ramp'){/* The mate may have had that one while the player walked up: take the next. */const i=s.pieces.indexOf(this.source()!);if(i>=0)this.raise(i);}else if(p.act==='lift'){this.mode='guide';this.mean=this.asideOf(k)+k.x;this.aside=this.asideOf(k);this.lifted=this.line!.pts.map(q=>({...q}));this.tell('lift','Bring it over the channel, then let go.');}else this.mode='lid';}}
  }else if(this.mode==='pull')this.haul(dt,input);
  else if(this.mode==='slide')this.slide(dt,input);
  else if(this.mode==='guide'||this.mode==='lid'){me.heading=wrapAngle(me.heading+clamp(this.offWork(this.at),-PACE.turn*dt,PACE.turn*dt));this.work(dt,input,push);}
  else if(this.mode==='tidy'){const t=this.tidy!;t.for+=dt;t.t=Math.min(1,t.t+dt/t.len);const u=ease(t.t),/* The end itself goes down with the hands. */v=ease(t.for/END.down*2),n=t.from.length-1;this.line!.pts=t.from.map((p,i)=>{const k=n-i<12?Math.max(u,v):u;return {x:p.x+(t.to[i].x-p.x)*k,z:p.z+(t.to[i].z-p.z)*k};});this.line!.rest(dt,this.site);if(t.t>=1){this.tidy=null;s.cable='down';this.mode='walk';}}
  for(const p of s.pieces)if(p.at==='laid'&&!p.shut&&!(this.mode==='lid'&&s.pieces[this.at]===p)&&p.open<1){/* A lid only comes up once nobody is standing where it goes. */const lid=walkable([this.lidOf(p)]);if(p.open<.28||p.open>.3||[me,this.mate.walk].every(q=>pedestrianClear(q,lid))){p.open=Math.min(1,p.open+dt*2.5);if(p.open>.28&&p.open<=.3+dt*2.5&&![me,this.mate.walk].every(q=>pedestrianClear(q,lid)))p.open=.28;this.solidsKey='';}}
  if(this.line&&this.mode!=='pull'&&this.mode!=='tidy'&&s.cable==='pull')this.line.rest(dt,this.cableSolids());
  if(this.booked>1&&(s.phase as string)!=='result')this.help(dt);
  s.me={x:me.x,z:me.z};if(this.line)s.pts=this.line.pts;
 }
 private deliver(dt:number){const d=this.drop!,was=d.down,p=this.pose,on=(q:Pt)=>({x:q.x,z:q.z,hx:.25,hz:.25});d.step(dt,[on(this.me),...this.booked>1?[on(this.mate.walk)]:[]],{x:p.x,z:p.z,hx:TRUNK.hx,hz:TRUNK.hz,yaw:p.heading});if(d.down&&!was)this.tell('down','Ramps are down, by the generator.');if(d.gone)this.drop=null;}
 /** It is covered: up off their knees and out of the public's way, before anybody opens a gate. */
 private standClear(dt:number){
  this.mate.job='rest';this.mate.feeding=false;/* Whatever they were walking to, they stop. Anybody already past the far edge stays on that side, and does not cross now. */if(!this.stay){this.me.stop();this.mate.walk.stop();this.stay=[this.me,this.mate.walk].filter(p=>p.z>PATH.z1+OFF).map(p=>({p,at:{x:p.x,z:p.z}}));}if((this.rise=Math.max(0,this.rise-dt))>0)return;this.look-=dt;const to=clearSpots(this.s.cx),again=this.look<=0;if(again)this.look=.3;
  for(const [p,q,who] of [[this.mate.walk,to.mate,'mate'],[this.me,to.me,'me']] as const){if(who==='mate'&&this.booked<2)continue;const w=this.around(who);const to=this.stay.find(o=>o.p===p)?.at??q;if((gap(p,to)>.05||!p.route)&&!p.busy&&again)p.goTo(to,GATE,w);p.step(dt,{x:0,z:0},w);}
 }
 /** Seconds until both of them are off the public's way; nought once they are. */
 get toClear(){if(this.s.phase!=='result')return Infinity;const m=Math.max(...[this.me,...this.booked>1?[this.mate.walk]:[]].map(p=>offPath(p)?0:p.z-(PATH.z0-OFF)));return m<=0?0:this.rise+m*1.25/PACE.walk;}
 /** Seconds since they stood at the end of the cable, reaching down for it; it stays where it hangs until they have it. */
 private grabFor=9;private grabWait=0;
 /** Taking the end up: 0 where it hangs over the side of the trunk, 1 over the shoulder. And laying it down again. */
 get taken(){return this.mode==='tidy'?1-ease((this.tidy!.for-.2)/(END.down-.2)):this.mode==='pull'?ease((this.grabFor-END.reach)/END.up):0;}
 /** Are the player's hands on the end of the cable, or on their way to it? */
 /** How far the player's shoulder has come down with them while they lay the end on the ground. */
 get sunk(){return this.mode==='tidy'?Math.min(.55,this.tidy!.for*.78):0;}
 get onEnd(){return this.mode==='pull'?this.grabFor>0:this.mode==='tidy'&&this.tidy!.for<END.down;}
 /** Up to the trunk, facing it, and down to the end of the cable. True once it is on its way up with them. */
 private takeEnd(dt:number){
  if(this.grabFor>=END.reach){this.grabFor+=dt;return true;}
  const me=this.me,f=this.feed!,face=Math.atan2(f.lip.x-f.ground.x,f.lip.z-f.ground.z);if(this.grabFor<=0){this.grabWait+=dt;this.toEnd.step(dt,me,f.ground,face,this.around('me'),PACE.walk);/* Something is in the way: from where they are, then. *//* The hands go down over the last step. */if((gap(me,f.ground)>.4||Math.abs(wrapAngle(face-me.heading))>1)&&this.grabWait<2)return false;}
  else{this.toEnd.step(dt,me,f.ground,face,this.around('me'),PACE.walk);}
  this.grabFor+=dt;return false;
 }
 /** Is somebody feeding it out of the trunk? */
 get fed(){return this.booked>1&&this.mate.feeding;}
 private haul(dt:number,input:JobInput){
  const me=this.me,l=this.line!,push=Math.hypot(input.want.x,input.want.z)>.12,solids=this.cableSolids(),b=l.pts[Math.max(0,l.pts.length-8)],bx=me.x-b.x,bz=me.z-b.z,along=(input.want.x*bx+input.want.z*bz)/(Math.hypot(bx,bz)*Math.hypot(input.want.x,input.want.z)||1),/* 1 pulling it on, 0 stepping aside or back */on=clamp((along-.05)/.45,0,1),away=on>0;
  // Walking back towards the cable costs nothing; pulling it on costs whatever it weighs.
  if(!this.takeEnd(dt)){l.step(dt,this.handAt(),solids,this.fed);return;}
  const pace=PULL.pace*(.8+.2*on)*Math.max(0,1-on*l.strain**1.35);{const w=this.around('me');me.step(dt,pace<.03?{x:0,z:0}:slip(me,input.want,w),w,Math.max(.03,pace));}if(pace<.03&&push)me.heading+=clamp(wrapAngle(Math.atan2(input.want.x,input.want.z)-me.heading),-PACE.turn*dt,PACE.turn*dt);
  if(pace<.03&&push){l.strainOn(dt,solids);this.stall+=dt;this.snagging();return;}
  const h=this.handAt();let real=l.step(dt,h,solids,this.fed);/* Stepping back lets go of the strain, whichever way they turn round. */if(push&&!on)l.pull*=Math.max(0,1-dt*9);
  if(gap(real,h)>.002){const to={x:me.x+real.x-h.x,z:me.z+real.z-h.z};if(pedestrianSegmentClear(me,to,this.around('me'))){me.x=to.x;me.z=to.z;}real=this.handAt();if(!this.warned&&l.left<.3){this.warned=true;this.tell('out','That is all of it. Take it in closer to the corners.');}}else if(l.left>1.5)this.warned=false;
  const slow=push&&away&&me.speed<.3;this.stall=slow&&l.caught?this.stall+dt:Math.max(0,this.stall-dt*2);
  this.snagging();
 }
 private snagging(){
  const l=this.line!;if(l.caught&&l.caught!==this.snagged){this.snagged=l.caught;const last=this.counted;this.counted={id:l.caught,at:this.s.time};/* Working at the same corner is one snag, not several. */if(last?.id===l.caught&&this.s.time-last.at<8)return;this.s.snags++;this.tell('snag','It has caught on '+thing(l.caught)+'. Step back and flick it over.');}
  if(this.snagged&&!l.against.has(this.snagged)){this.snagged='';this.tell('free','That is off. Go wide.');}
 }
 private slide(dt:number,input:JobInput){
  const p=this.s.pieces[this.at],q=slotSpot(this.s.cx,p.slot),down=this.s.pieces.filter(o=>o.at==='laid'),was={x:p.x,z:p.z},n=Math.hypot(input.want.x,input.want.z),k=n>1?1/n:1;/* On its way down it goes slower. */const go=.62*(.35+.65*Math.min(1,this.putFor/PUT))*k*dt;p.x+=input.want.x*go;p.z+=input.want.z*go;p.yaw+=clamp(input.turn??0,-1,1)*1.5*dt;
  // It drops in square by itself once it is nearly there, like a lug finding its slot.
  const dy=()=>wrapAngle(p.yaw-SLOT_YAW),near=Math.hypot(p.x-q.x,p.z-q.z);if(near<.14&&Math.abs(dy())<.22){p.yaw-=clamp(dy(),-.5*dt,.5*dt);const g=Math.min(1,dt*3);p.x+=(q.x-p.x)*g;p.z+=(q.z-p.z)*g;}
  // Up against its neighbour it stops.
  for(const o of down)if(Math.abs(p.x-o.x)<PIECE.wide*.92&&Math.abs(p.z-o.z)<PIECE.len){/* Eased off it, never jumped. */const to=o.z+Math.sign(p.slot-o.slot)*PIECE.len;p.z+=clamp(to-p.z,-.9*dt,.9*dt);}
  const d=Math.hypot(p.x-q.x,p.z-q.z);if(d>1.5){p.x=was.x;p.z=was.z;}
  /* They come round with it, square to it, as it is lined up. */const by=wrapAngle(p.yaw-this.offYaw),cb=Math.cos(by),sb=Math.sin(by),to={x:p.x+this.off.x*cb+this.off.z*sb,z:p.z+this.off.z*cb-this.off.x*sb};this.me.heading=wrapAngle(this.offHead+by);if(pedestrianSegmentClear(this.me,to,this.around('me')))Object.assign(this.me,to);this.me.step(dt,{x:0,z:0},this.around('me'));
  if((this.putFor+=dt)>=PUT&&d<.05&&Math.abs(dy())<.07){this.lift=UP;Object.assign(p,{at:'laid',x:q.x,z:q.z,yaw:SLOT_YAW,open:.01});this.mode='walk';this.at=-1;this.solidsKey='';const left=this.unlaid;this.tell('clunk',left?left+' more to go.':this.s.cable==='trunk'?'All four down. Now take the end.':'All four down. Now lift the cable in.');}
 }
 /** Degrees and centimetres still to go for the piece being slid. */
 get miss(){const p=this.s.pieces[this.at];if(this.mode!=='slide'||!p)return null;const q=slotSpot(this.s.cx,p.slot);return {off:Math.hypot(p.x-q.x,p.z-q.z),yaw:wrapAngle(p.yaw-SLOT_YAW)};}
 // ---- The second person ----------------------------------------------------------
 private help(dt:number){
  const s=this.s,m=this.mate,w=m.walk,f=this.feed,low=(v:number)=>{this.mateAim=v;};m.low=this.mateLow.to(this.mateAim,dt);m.feeding=false;
  if(this.mode==='push'){// A hand on the side of the trunk, whichever side there is room.
   m.job='push';low(0);const p=this.trunk!.pose,all=this.around('mate'),to=[/* Beside the player, square to the end of it: both push. */pusherSpot({...p,...at(p,-2*PUSHER.x,0)},TRUNK_BODY),at(p,-.78,.15),at(p,.78,.15)].find(q=>pedestrianClear(q,all,.2))??w;this.mateUp.step(dt,w,to,p.heading,all,PACE.walk);return;}
  if(!f)return;const mine=s.pieces.filter(p=>p.mate).length<MATE_LAYS&&!!this.source()&&/* Nobody carries across in front of the forklift. */(!this.drop||this.drop.away),pulling=s.cable==='trunk'?!mine||s.lid<1:s.cable==='pull',all=this.around('mate'),go=(to:Pt,face:Pt,pace=.95)=>{const near=gap(w,to)<=.12;if(!near||this.giving.mate||this.road('mate').length)this.send('mate',to,face,m.job+to.x.toFixed(2)+','+to.z.toFixed(2)+(!w.route||w.arrived&&this.asked.mate<=0&&!near?s.time.toFixed(1):''));this.tread('mate',dt,()=>w.step(dt,{x:0,z:0},all,pace));return gap(w,to)<=.12&&w.facing&&!this.giving.mate;};this.wait-=dt;
  if(this.makeWay(dt)){low(0);this.mateAt=0;return;}
  if(m.piece>=0){// Straight from the pallet to its place, and slid in by hand. It is never put down on the way.
   const p=s.pieces[m.piece],q=slotSpot(s.cx,m.slot),stand={x:q.x+.76,z:q.z};m.job='carry';this.mateDone-=dt;
   if(p.at==='mate'){low(0);if(this.mateDone>0){w.halt();return;}
    /* Somebody is standing where it goes: a moment for them to move, then it goes in another place, or the crew say so. */
    if(this.idle<.4||/* Making way is not waiting for the place. */this.giving.mate||this.landing(m.slot,all))this.waited=0;else if((this.waited+=dt)>WAIT){this.waited=0;const k=this.openSlots().find(k=>this.landing(k,all));if(k!==undefined){m.slot=k;return;}if((this.asks+=1)%4===1)this.tell('no','Mind your feet, this one goes where you are.');}
    /* Never down on anybody's feet: hold it until they have moved. */const from=this.idle>.4?this.lineUp(m.slot,all):null,square=()=>Math.abs(w.z-q.z)<.13&&w.x>stand.x-.13&&Math.abs(wrapAngle(Math.atan2(q.x-w.x,q.z-w.z)-w.heading))<.13;if(this.inLine!==m.slot&&from&&gap(from,stand)>.01){if(go(from,q,PACE.carry)&&square())this.inLine=m.slot;return;}if(this.inLine===m.slot&&!square())this.inLine=-1;
    if(go(stand,q,PACE.carry)&&pedestrianClear(this.me,walkable([{id:'down',x:q.x+.1,z:q.z,hx:PIECE.wide/2+.1,hz:PIECE.len/2}]))){this.inLine=-1;p.at='slide';p.slot=m.slot;this.mateAt=0;w.stop();this.tell('put');}return;}
   low(1);w.step(dt,{x:0,z:0},all);p.yaw+=clamp(wrapAngle(SLOT_YAW-p.yaw),-1.2*dt,1.2*dt);if((this.mateAt+=dt)<PUT)return;const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),k=d>1e-6?Math.min(1,.4*dt/d):0;p.x+=dx*k;p.z+=dz*k;
   if(d<.012&&Math.abs(wrapAngle(p.yaw-SLOT_YAW))<.03){Object.assign(p,{at:'laid',x:q.x,z:q.z,yaw:SLOT_YAW,open:.01});m.piece=m.slot=-1;this.mateDone=UP;this.mateAt=0;this.solidsKey='';this.tell('clunk',this.unlaid?'':s.cable==='trunk'?'All four down. Now take the end.':'All four down. Now lift the cable in.');}return;}
  if((this.mateDone-=dt)>0){low(0);w.step(dt,{x:0,z:0},all);return;}
  if(pulling){m.job='feed';low(0);/* The lid square on; after that turned a little further round, so that the cable runs in front of both arms and neither has to reach across. */const c=s.trunk,face=s.lid<1?c:{x:c.x+(f.lip.x-c.x)*-.3,z:c.z+(f.lip.z-c.z)*-.3};if(go(f.stand,face)){if(s.lid<1){if((this.caseFor+=dt)>.4)s.lid=Math.min(1,s.lid+dt*1.1);if(s.lid>=1)this.tell('lid',s.cable==='trunk'?'Lid is up. I will feed it out to you.':'');}else m.feeding=s.cable==='pull';}return;}
  if(mine){m.job='fetch';const p=this.source()!,sides=this.lifts(p,w).filter(q=>pedestrianClear(q,all)),to=this.over??sides[0]??w;if(gap(w,to)<.14&&(w.arrived||!w.busy)&&!this.giving.mate&&pedestrianClear(w,this.road('mate'))){const face=Math.atan2(STACK.x-w.x,STACK.z-w.z);w.heading+=clamp(wrapAngle(face-w.heading),-PACE.turn*dt,PACE.turn*dt);low(.8);this.mateAt+=dt;const down=this.mateAt>=stoopFor(s.pieces.indexOf(p));if(down&&this.roomToLift('mate')&&Math.abs(wrapAngle(face-w.heading))<.15){/* The place furthest from the one the player is going to. */const open=this.openSlots(),his=this.mode==='carry'?this.nextSlot(this.me.hands(.62)):PIECES-1,to=open.filter(k=>k!==his).sort((a,b)=>Math.abs(b-his)-Math.abs(a-his))[0]??/* Only the one left: it is theirs unless the player is on the way with a ramp for it, and not for ever then either. */(this.mode!=='carry'||(this.waited+=dt)>WAIT?open[0]:undefined);if(to===undefined)return;this.waited=0;p.at='mate';p.mate=true;m.piece=s.pieces.indexOf(p);m.slot=to;w.stop();this.solidsKey='';this.mateDone=pickTime(stackY(m.piece));this.take('mate',p);this.first=this.held('me')?'me':'mate';this.over=null;this.goes=0;}}else{low(0);this.mateAt=0;if(this.taker!=='me'&&this.pending?.act!=='ramp')this.lieFor(p,to);go(to,STACK);}return;}
  // Their share is down: out of the way at the end of the row, until the player has brought the rest.
  if(s.cable==='down'&&this.unlaid){m.job='wait';low(0);go({x:s.cx+1.7,z:PATH.z0-.7},{x:s.cx,z:PATH.z0+2});return;}
  // Then down on the far side of the ramps, steadying the one next to the ramp that is being closed.
  if(s.cable==='down'){m.job='hold';const i=this.nextIn(),p=s.pieces[i];if(p){/* The other one still has to come round from this side: stand and let them by, not both stepping the same way. */if(this.mode==='walk'&&this.me.x>s.cx-.3&&gap(w,this.me)<1.8){low(0);go({x:w.x,z:w.z},p);return;}/* At the last one, by the one that is shut already: never with their head over a lid that is going down. */const next=(shut:boolean)=>s.pieces.find(q=>q.shut===shut&&Math.abs(q.slot-p.slot)===1),to={x:p.x+.6,z:(next(false)??next(true)??p).z};const there=go(to,{x:p.x,z:to.z});low(there?1:0);}else low(0);return;}
  m.job='feed';low(0);go(f.stand,s.trunk);
 }
}
/** Walking into something at an angle, a person goes along it instead of stopping dead. */
export function slip(me:Pt,want:Pt,solids:readonly PedestrianSolid[]):Pt{
 const n=Math.hypot(want.x,want.z);if(n<.12)return want;const go=(a:number)=>{const c=Math.cos(a),d=Math.sin(a);return {x:want.x*c+want.z*d,z:want.z*c-want.x*d};},free=(w:Pt)=>pedestrianSegmentClear(me,{x:me.x+w.x/n*.09,z:me.z+w.z/n*.09},solids);if(free(want))return want;
 const past=(w:Pt)=>{const q={x:me.x+w.x/n*.5,z:me.z+w.z/n*.5};return pedestrianSegmentClear(me,q,solids)&&pedestrianSegmentClear(q,{x:q.x+want.x/n*.4,z:q.z+want.z/n*.4},solids);};
 // Round a corner that is within half a step first; otherwise along whichever way gives most.
 for(let a=.15;a<2;a+=.15)for(const k of [a,-a]){const w=go(k);if(past(w))return {x:w.x*.75,z:w.z*.75};}
 for(let a=.15;a<1.5;a+=.15)for(const k of [a,-a]){const w=go(k);if(free(w)){const c=Math.max(.3,Math.cos(a));return {x:w.x*c,z:w.z*c};}}return want;
}
export const thing=(id:string)=>id==='delay'?'the delay tower':id==='genset'?'the generator':id==='mats'?'the mat pallet':id==='trunk'?'the trunk':id==='feeder'?'your mate':id.startsWith('bin')?'the bins':id.startsWith('forklift')?'the forklift':id.startsWith('lid')?'a ramp':id==='stack'?'the ramp pallet':'the barrier';
export function score(s:CableSave){const lines:{text:string;points:number}[]=[],snags=Math.min(30,s.snags*8),late=Math.round(s.held);if(snags)lines.push({text:s.snags+(s.snags>1?' snags':' snag'),points:-snags});if(late)lines.push({text:'Gates held '+late+' s',points:-Math.min(40,10+Math.floor(late/4))});const total=100+lines.reduce((a,l)=>a+l.points,0);return {total,lines,late,stars:total>=88?3:total>=65?2:1,tip:late?Math.max(0,GUESS.tip-5-Math.floor(late/6)):GUESS.tip};}
