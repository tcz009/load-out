import {driveWay} from '../plant/drive-plan';
import {cannotSeePast} from '../plant/reverse-view';
import {F25,ForkliftMotion,at,axle,forward,line,overlaps,wrapAngle,type AssistStep,type ForkInput,type ForkPose,type ForkliftSave,type Pt,type Solid} from '../plant/forklift-motion';
import {Drive,boxes,standing,type Box,type Mark,type Shape} from '../plant/traffic';
import {StageWalk,walkable} from '../changeover/stage-walk';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianRecovery,type PedestrianSolid} from '../render/pedestrian-nav';
import {ACROSS,across,forksUp,fromAcross,atLorry,homeAt,lorryEnd,intoBlock,lap,roundOutside,shuttle,shuttleFrom,toLorry,waits,type Place} from './end-routes';
import {SEATS_HERE,onTheFloor,seatsBy} from './end-bowl';
import {AHEAD,BAY,BAYS,BED_TOP,BIN,BIN_STAND,BLOCK,BLOCK_LOADS,CARGO,COLS,CURTAINS,FLOOR,FRONT,GUESS,KINDS,LANE_A,LANE_B,LANE_W,LAID_OUT,LOADER,LONG,LORRY,LORRIES,LORRY_LOADS,LOW,OFF_PACE,PARK,PIECES,PITCH,REACH,ROWS,ROW_Z,SITE,SPOTS,SPOT_Z,STILLAGES,STRIP,TALL,TRAVEL,TUNNEL,WAY_OFF,bedSlot,blockSpot,cellX,frontOf,lorryOnFoot,lorrySolids,slotX,spotX,stackSpot,standSpot,stepOf,topOf,type Kind} from './end-plan';
/** The whole of the no-crane end with nothing drawn: take the stand down by
 * hand, fill the stillages, run them to the rows and out to the lorry, on a
 * floor where five more forklifts are working. The screen, the crew who do it
 * for the player, and the tests all play this one copy. */
/** Near enough to a step to get in: anywhere beside the cab, right up to the corners somebody walks up against. */
const BESIDE=1.05;
/** Behind the rows and no further: the other firm drives there. */
const OURS=-17;
export const SAVE_KEY='loadout.stadium-end.v1';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
export const SHAPE:Shape={cargo:CARGO,ahead:AHEAD};
export type Where='floor'|'forks'|'lorry'|'gone';
/** One of our stillages. `pieces`: what is on it, bottom first. */
export type Stillage={kind:Kind;at:Where;x:number;y:number;z:number;yaw:number;pieces:number[];strapped:boolean;/** it has stood in the rows */sorted:boolean;/** which lorry it went on */lorry:number};
export type EndSave={v:1;phase:'brief'|'work'|'result';time:number;/** what is still on the stand */stand:boolean[];stillages:Stillage[];/** the other firm's */block:boolean[];lorry:number;fork:ForkliftSave;aboard:boolean;me:Pt;/** carried by the player, and set dead square */mine:number;clean:number;runs:number;short:number;bumps:number;stars:number;tip:number};
const parked=():ForkliftSave=>({pose:{x:PARK.x,z:PARK.z-F25.frontAxle,heading:0,speed:0,steer:0,roll:0,fork:LOW,tilt:0,shift:0},hold:{x:0,z:0,yaw:0},carrying:false,trimmed:false});
export function freshSave(keep:{stars:number;tip:number}={stars:0,tip:0}):EndSave{
 const s:EndSave={v:1,phase:'brief',time:0,stand:PIECES.map(()=>true),stillages:STILLAGES.map((kind,s)=>{const spot=LAID_OUT.indexOf(s);return {kind,at:'floor',x:spot<0?slotX(s):spotX(spot),y:0,z:spot<0?ROW_Z:SPOT_Z,yaw:0,pieces:[],strapped:false,sorted:false,lorry:-1};}),block:Array.from({length:BLOCK_LOADS},()=>true),lorry:0,fork:parked(),aboard:false,me:{x:-1.2,z:2.6},mine:0,clean:0,runs:0,short:0,bumps:0,stars:keep.stars,tip:keep.tip};
 // The crew made a start: the first stillage is full and in its row.
 if(GUESS.begun){const l=s.stillages[0];PIECES.forEach((p,i)=>{if(p.kind==='seats'&&p.row===0&&l.pieces.length<GUESS.cap.seats){l.pieces.push(i);s.stand[i]=false;}});l.strapped=l.sorted=true;const d=s.stillages[STILLAGES.indexOf('decks')];PIECES.forEach((p,i)=>{if(p.kind==='decks'&&p.row===0){d.pieces.push(i);s.stand[i]=false;}});}return s;
}
const num=(v:unknown,a:number,b:number,d:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
/** Reads a save, whatever is in it. Anything that does not add up starts the job again: a piece is on the stand or on one stillage, never both and never neither. */
export function readSave(text:string|null):EndSave{
 let o:Partial<EndSave>|null=null;try{o=JSON.parse(text??'null') as Partial<EndSave>;}catch{/* not ours */}const base=freshSave();if(!o||typeof o!=='object'||o.v!==1)return base;
 const keep={stars:Math.round(num(o.stars,0,3,0)),tip:num(o.tip,0,GUESS.tip,0)},no=()=>freshSave(keep),s=no();if(o.phase!=='work'&&o.phase!=='result')return s;
 if(!Array.isArray(o.stand)||o.stand.length!==PIECES.length||!Array.isArray(o.stillages)||o.stillages.length!==STILLAGES.length||!Array.isArray(o.block)||o.block.length!==BLOCK_LOADS)return s;
 s.phase=o.phase;s.time=num(o.time,0,36000,0);s.short=num(o.short,0,36000,0);s.bumps=Math.round(num(o.bumps,0,999,0));s.mine=Math.round(num(o.mine,0,PIECES.length,0));s.clean=Math.round(num(o.clean,0,s.mine,0));s.runs=Math.round(num(o.runs,0,99,0));s.lorry=Math.round(num(o.lorry,0,LORRIES,0));s.aboard=o.aboard===true;s.me={x:num(o.me?.x,-20,30,0),z:num(o.me?.z,-36,8,2.6)};s.block=o.block.map(Boolean);
 const seen=o.stand.map(b=>b?1:0) as number[];s.stand=o.stand.map(Boolean);
 for(let i=0;i<STILLAGES.length;i++){const a=o.stillages[i],b=s.stillages[i];if(!a||!['floor','forks','lorry','gone'].includes(a.at)||!Array.isArray(a.pieces)||a.pieces.length>GUESS.cap[b.kind]||![a.x,a.y,a.z,a.yaw].every(Number.isFinite))return no();
  for(const p of a.pieces){if(!Number.isInteger(p)||PIECES[p]?.kind!==b.kind)return no();seen[p]++;}Object.assign(b,{at:a.at,x:a.x,y:a.y,z:a.z,yaw:a.yaw,pieces:[...a.pieces],strapped:!!a.strapped,sorted:!!a.sorted,lorry:Math.round(num(a.lorry,-1,3,-1))});}
 if(seen.some(n=>n!==1))return no();
 const f=o.fork,p=f?.pose;if(!f||!p||![p.x,p.z,p.heading,p.fork].every(Number.isFinite)||s.stillages.filter(l=>l.at==='forks').length!==(f.carrying?1:0))return no();
 s.fork={pose:{...parked().pose,x:num(p.x,FLOOR.x0,40,PARK.x),z:num(p.z,FLOOR.z0,6,PARK.z),heading:num(p.heading,-7,7,0),fork:num(p.fork,F25.minTop,F25.maxTop,LOW),tilt:num(p.tilt,-.06,.1,0),shift:num(p.shift,-.14,.14,0)},hold:{x:num(f.hold?.x,-.3,.3,0),z:num(f.hold?.z,1.7,3,REACH),yaw:num(f.hold?.yaw,-4,4,0)},carrying:!!f.carrying,trimmed:!!f.trimmed};if(f.carrying)s.aboard=true;return s;
}
export type Mode='drive'|'walk'|'lift'|'carry'|'set'|'strap'|'none';
export type JobInput={drive?:ForkInput;/** which way to walk, in the world, 0 to 1 long */want?:Pt};
export type Ready={act:'down'|'up'|'lift'|'set'|'strap';verb:string;label:string};
export type Cue='lift'|'set'|'row'|'lorry'|'take'|'put'|'strap'|'strapped'|'down'|'up'|'bump'|'no'|'horn'|'away'|'in'|'short'|'late'|'done'|'knock';
export type JobEvent={cue:Cue;say:string;x?:number;z?:number};
/** Seconds for each part of a two person lift. Steady, never rushed. */
export const TIME={take:3,put:1.25,strap:3.4} as const;
/** Seconds the player can stand with the stick alone before the others take it that they are only watching: what was left for them is anybody's again. */
export const STANDING=6;
/** How far from the middle of a piece each of the two stands, and how fast they walk with it. */
export const END=LONG/2+.42,CARRY_PACE=1.45;
/** Height the bottom of a piece is carried at: high enough that the shortest arms have it without bending at the knees. */
export const HELD:Readonly<Record<Kind,number>>={seats:.68,decks:1,frame:.96};
/** Half as deep as each of them is, front to back. */
const DEEP:Readonly<Record<Kind,number>>={seats:.34,decks:.5,frame:.2};
/** Two people and what is between them. The first pair is the player and their mate. */
export type Pair={who:readonly [StageWalk,StageWalk];job:'idle'|'fetch'|'take'|'carry'|'put'|'strap'|'clear';piece:number;to:number;index:number;t:number;rest:number;/** middle of the piece */c:Pt;y:number;/** which way along x the first of them stands */side:1|-1;path:Pt[];/** ground that is theirs for now */area:Box[];/** and the last bit, in to the stillage: they wait beside it for whoever is there */last:Box[];vx:number;vz:number;stuck:number;/** how often they have had to look for a way to this piece */tries?:number;/** the way they are waiting to have */want:Box[];/** how fast they are walking with it */pace?:number;/** who set off first */turn?:number;/** seconds they have stood at a piece with no way out for it */waited?:number;/** seconds they have stood with it lifted, letting somebody by */held?:number;/** where they are stepping back to with it, to let the player's lift by, and for how much longer */give:{at:Pt;t:number;to?:Pair}|null;/** the ground they stepped back over the last time */gave?:Box;/** how often they have asked the player to mind out, with this one */asked?:number;/** the stand is down and they are off to the other end: the places they still have to walk by */off?:Pt[];/** the player's lift was let go because these two are in and gone before it gets there: so in they go */first?:boolean};
export type Machine={who:string;firm:'ours'|'theirs';motion:ForkliftMotion;drive:Drive|null;job:'idle'|'empty'|'run'|'out'|'block'|'home'|'away';load:number;target:number;to:number;/** it has been moved off its line, and has to look again */redo?:boolean;/** the way it has found round the player's machine, clear of it by itself for as long as that stands still *//** how many times running it has backed off for the player in the one place: the second time it goes right back */gave?:number;/** the step that left it wide of where it was going, and how long till it looks for a way again */wide?:{step:AssistStep;t:number;/** tries left, when its old line would still do */left?:number}|null;round?:Drive|null;/** how long it has been held off the player's machine by nothing but its own brakes */shy?:number;/** what it has just set down, until the forks are out of it */left:number;lie:number;rest:number;horn:number;stuck:number;/** the bit of road it is rolling back over to let the player by, and how much longer it will wait there */off:AssistStep|null;stay:number;/** where the player sat when it made room without being asked, and how long it leaves them to use it */kept:{at:Pt;t:number;/** how far they have to get before it carries on */far:number}|null};
/** Half as wide as somebody else is walked round: shoulders and elbows, so that two people are never nearer than `APART`, middle to middle. */
/** How far through a lift it is up in their hands, and the longest they then stand for somebody to get by. */
const LIFTED=.34,LOOK=7;
/** The forks cannot be in a load this far off: their tips, half the load corner to corner, and a hand. */
export const CLEAR_OF=F25.tip+Math.hypot(CARGO.hx,CARGO.hz)+.3;
const BODY=.33;/** Nobody is ever this near anybody else. */export const APART=BODY+PEDESTRIAN_RADIUS-.09;
/** Metres further a pair will walk for a piece they can bring straight out. */
const CROSSED=7;/** Seconds they stand ready at one before they look for another. */const PATIENCE=2;
const box=(id:string,p:Pt,h=BODY):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:h,halfZ:h}),STILL:ForkInput={throttle:0,steer:0,lift:0};
const rect=(x:number,z:number,hx:number,hz:number,yaw=0):Box=>({x,z,hx,hz,yaw});
export class EndJob{
 /** for the tests: anything a working machine has touched, which is never */readonly bumpLog:string[]=[];
 readonly motion:ForkliftMotion;readonly me:StageWalk;readonly mate:StageWalk;readonly pairs:Pair[];readonly machines:Machine[]=[];events:JobEvent[]=[];
 /** the line somebody else is driving the player's machine along */plan:Drive|null=null;/** where the player's own piece is, against where it goes */issue='';/** 0 the lorry is in, 1 away out of sight */away=0;private lorryGoes:'in'|'here'|'out'='here';
 private issueT=0;private bumped=0;private late1=false;private told=false;private meRect:Box[]=[];private standing:Solid[]=[];private standKey='';waiting=false;banks:{at:Pt;mark:{x:number;z:number;h:number};/** over the bed, not down in a row */lorry?:boolean}|null=null;
 constructor(readonly s:EndSave){
  this.motion=new ForkliftMotion(0,0,0,{...CARGO});this.motion.restore(s.fork);this.me=new StageWalk(s.me);this.mate=new StageWalk({x:s.me.x+1.2,z:s.me.z});
  const pair=(a:StageWalk,b:StageWalk):Pair=>({who:[a,b],job:'idle',piece:-1,to:-1,index:0,t:0,rest:0,c:{x:0,z:0},y:0,side:-1,path:[],area:[],last:[],vx:0,vz:0,stuck:0,want:[],give:null});
  this.pairs=[pair(this.me,this.mate)];const homes=[{x:-6.4,z:2.4},{x:5.4,z:2.4},{x:9,z:3},{x:-9,z:3}];for(let i=0;i<GUESS.pairs;i++){const h=homes[i];this.pairs.push(pair(new StageWalk(h),new StageWalk({x:h.x+1.1,z:h.z})));}
  // Nobody starts inside anything, wherever a save was made.
  if(!onTheFloor(this.me)){Object.assign(this.me,{x:-1.2,z:2.6});Object.assign(this.mate,{x:0,z:2.6});}
  for(const w of this.people()){const p=this.clearSpot(w);w.x=p.x;w.z=p.z;w.heading=0;}
  const own=this.footprint(),free=(p:Pt,h:number)=>!own.some(b=>boxes({x:p.x,z:p.z,h,load:false},SHAPE,.5).some(q=>overlaps(q,b))),add=(who:string,firm:'ours'|'theirs',places:readonly (readonly [number,number,number])[])=>{const q=places.find(([x,z,h])=>free({x,z},h)&&!this.machines.some(m=>gap(axle(m.motion.pose),{x,z})<6))??places[places.length-1],f=forward(q[2]),m=new ForkliftMotion(q[0]-f.x*F25.frontAxle,q[1]-f.z*F25.frontAxle,q[2],{...CARGO});m.pose.fork=LOW;this.machines.push({who,firm,motion:m,drive:null,job:'idle',load:-1,target:-1,to:-1,left:-1,lie:0,rest:.2+this.machines.length*.7,horn:0,stuck:0,off:null,stay:0,kept:null});};
  const W=-Math.PI/2,tail=[[33.5,LANE_W,W],[39.5,LANE_W,W],[46,LANE_W,W],[TUNNEL.out,LANE_W,W]] as const;
  add('ours 1','ours',[[BAY.x,ROW_Z+AHEAD,Math.PI],[slotX(-1),ROW_Z+AHEAD,Math.PI]]);add('ours 2','ours',[[13.6,LANE_W,W],...tail]);
  for(let i=0;i<GUESS.others;i++)add('theirs '+(i+1),'theirs',i?tail:[[3,LANE_W,W],...tail]);
 }
 // ---- what is where ----------------------------------------------------------
 people():StageWalk[]{return this.pairs.flatMap(p=>[...p.who]).filter(w=>w!==this.me||!this.s.aboard);}
 get held():Stillage|null{return this.motion.carrying?this.s.stillages.find(l=>l.at==='forks'&&!this.machines.some(m=>m.load===this.s.stillages.indexOf(l)))??null:null;}
 get my():Pair{return this.pairs[0];}
 get left(){return this.s.stand.filter(Boolean).length;}get out(){return this.s.stillages.filter(l=>l.at==='lorry'||l.at==='gone').length;}
 get mode():Mode{if(this.s.phase!=='work')return 'none';if(this.s.aboard)return 'drive';const j=this.my.job;return j==='carry'?'carry':j==='fetch'||j==='take'?'lift':j==='put'?'set':j==='strap'?'strap':'walk';}
 get late(){return this.s.time>GUESS.due;}get lorryHere(){return this.lorryGoes==='here'&&this.s.lorry<LORRIES;}
 /** Too tall for whoever is driving to see past. */
 blind(l:Stillage|null){return !!l&&cannotSeePast(this.cargoOf(l),TRAVEL);}
 private cargoOf(l:Stillage){return {...CARGO,loaded:TALL[l.kind](l.pieces.length)};}
 private onForks(m:Machine):Box[]{return boxes(standing(m.motion.pose,m.motion.carrying),SHAPE,0);}
 footprint():Box[]{return boxes(standing(this.motion.pose,this.motion.carrying),SHAPE,0);}
 /** The bays that are still up, row by row. */
 stand():Solid[]{
  const key=this.s.stand.map(b=>b?1:0).join('');if(key===this.standKey)return this.standing;this.standKey=key;const out:Solid[]=[];
  for(let b=0;b<BAYS;b++)for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const on=(kind:Kind)=>PIECES.some((p,i)=>this.s.stand[i]&&p.kind===kind&&p.bay===b&&p.row===r&&p.col===c),top=on('seats')?topOf(r)+.98:on('decks')?topOf(r):on('frame')?topOf(r)-.05:0;if(top)out.push({id:'the stand',x:cellX(b,c),z:frontOf(r)+.5,hx:LONG/2,hz:.5,y1:top});}
  this.standing=out;return out;
 }
 /** For the forklifts, or as wide as it is drawn for anybody on foot. */
 lorry(foot=false):Solid[]{return this.s.lorry>=LORRIES&&this.away>=1?[]:(foot?lorryOnFoot:lorrySolids)(this.away*46);}
 private loads(skip?:Stillage|null):Solid[]{return [...this.s.stillages.filter(l=>l!==skip&&(l.at==='floor'||l.at==='lorry'&&!this.away)).map(l=>({id:'a stillage',x:l.x,z:l.z,hx:CARGO.hx,hz:CARGO.hz,yaw:l.yaw,y0:l.y,y1:l.y+TALL[l.kind](l.pieces.length)})),...this.s.block.flatMap((b,i)=>b?[{id:'a stillage',...blockSpot(i),hx:CARGO.hx,hz:CARGO.hz,yaw:0,y0:0,y1:1.3}]:[])];}
 /** Everything solid round the player's machine, for looking down its sides. */
 nearby():Solid[]{return [...SITE,...seatsBy(this.motion.pose),...this.stand(),...this.lorry(),...this.loads(this.held),...this.machines.flatMap(m=>this.onForks(m).map(b=>({id:m.who,...b})))];}
 /** Who is squeezing out from between people, and until when. */private readonly squeeze=new Map<StageWalk,number>();
 /** What somebody on foot has to walk round. */
 around(who:StageWalk|null,mine?:Pair,grow=.12):PedestrianSolid[]{
  const m=(b:Box,id:string):Solid=>({id,...b,hx:b.hx+grow,hz:b.hz+grow}),at=who??mine?.c,out:Solid[]=[...SITE,...CURTAINS,...at?seatsBy(at):[],...this.stand(),...this.lorry(true),...this.loads().filter(l=>(l.y0??0)<1),...this.footprint().map(b=>m(b,'your forklift')),...this.machines.flatMap(k=>this.onForks(k).map(b=>m(b,'a forklift')))];
  const list=walkable(out);for(const p of this.pairs){if(p===mine)continue;if(p.piece>=0&&(p.job==='carry'||p.job==='put'||p.job==='take'))list.push({id:'a lift',x:p.c.x,z:p.c.z,halfX:LONG/2+.05,halfZ:DEEP[PIECES[p.piece].kind]});}
  for(const w of this.people())if(w!==who&&!(mine&&mine.who.includes(w)))list.push(box('somebody',w));
  // Brushed by people on both sides at once: elbows in for a moment, and always free to move away from them, never closer.
  if(who&&!pedestrianClear(who,list)){const out=pedestrianRecovery(who,list,.05);if(!out||list.some(o=>(o.id==='somebody'||o.id==='a lift')&&!pedestrianClear(who,[o])&&closer(who,out,o)))this.squeeze.set(who,this.s.time+1.5);}
  if(who&&(this.squeeze.get(who)??-1)>this.s.time)return list.map(o=>{if(o.id!=='somebody'&&o.id!=='a lift')return o;const q={...o,halfX:o.halfX-.09,halfZ:o.halfZ-.09};if(pedestrianClear(who,[q]))return q;const x=Math.abs(who.x-o.x)-PEDESTRIAN_RADIUS-.002,z=Math.abs(who.z-o.z)-PEDESTRIAN_RADIUS-.002;return q.halfX-x<q.halfZ-z?{...q,halfX:x}:{...q,halfZ:z};});
  return list;
 }
 /** The same, and keeping off the way of every lift that is on. */
 avoid(who:StageWalk,mine?:Pair,grow=.12):PedestrianSolid[]{return [...this.around(who,mine,grow),/* nobody walks close round a forklift somebody is working in */...this.s.aboard?walkable(this.footprint().map(b=>({id:'their forklift',...b,hx:b.hx+.7,hz:b.hz+.7}))).filter(b=>pedestrianClear(who,[b])):[],...this.pairs.flatMap(p=>p===mine||p.who.includes(who)||p.job==='fetch'?[]:[...p.area,...p.last].map(b=>({id:'their way',x:b.x,z:b.z,halfX:b.hx-.2,halfZ:b.hz})).filter(b=>pedestrianClear(who,[b])))];}
 private clearSpot(p:Pt):Pt{const solids=walkable([...SITE,...CURTAINS,...seatsBy(p,14),...this.stand(),...this.lorry(true),...this.loads(),...this.footprint().map(b=>({id:'',...b}))]).concat(this.people().filter(w=>w!==p).map(w=>box('',w)));for(let r=0;r<8;r+=.35)for(let a=0;a<16;a++){const q={x:p.x+Math.sin(a*.3927)*r,z:p.z+Math.cos(a*.3927)*r};if(q.z<9&&pedestrianClear(q,solids))return q;}return p;}
 say(cue:Cue,say='',at?:Pt){this.events.push({cue,say,...at?{x:at.x,z:at.z}:{}});}
 private deny(t:string){if(this.issue!==t){this.issue=t;this.say('no',t);}this.issueT=1.6;}
 // ---- time -------------------------------------------------------------------
 step(dt:number,input:JobInput={}){
  const s=this.s;if(!(dt>0)||s.phase==='brief')return;if(s.phase==='result'){this.floor(dt);this.lorryMoves(dt);for(const p of this.pairs.slice(1))this.walkOff(dt,p);for(const w of [...this.s.aboard?[]:[this.me],this.mate])if(w!==this.mate||!this.rolling&&!this.toBin(w,dt))w.step(dt,{x:0,z:0},this.around(w));return;}
  s.time+=dt;this.issueT-=dt;if(this.issueT<=0)this.issue='';if(this.late&&!this.late1){this.late1=true;this.say('late','Stage crew are at the gate. Keep going.');}
  this.drive(dt,s.aboard?input.drive??STILL:STILL);this.floor(dt);this.lorryMoves(dt);
  const next=s.aboard||this.idleFoot>STANDING||this.after>0?-1:this.my.job==='fetch'?this.my.piece:this.my.job==='idle'?this.nearPiece():-1;this.myTake=next>=0?this.takeOf(next):null;
  this.keepOff();for(const p of this.pairs.slice(1))this.crew(dt,p);this.mine(dt,input);this.signal();
  const idle=this.pairs.slice(1).filter(p=>p.job==='idle'&&p.rest<-1).length,stuck=idle>0&&this.left>0&&!this.anywhere();this.waiting=stuck;if(stuck){s.short+=dt;if(!this.told&&s.short>2){this.told=true;this.say('short','Crew have nowhere to put it. Clear a full one out of the way.');}}else this.told=false;
  if(this.out===STILLAGES.length&&this.left===0&&!this.motion.carrying&&!this.machines.some(m=>m.job==='out')){s.phase='result';if(this.lorryGoes==='here')this.lorryGoes='out';const r=score(s);s.stars=Math.max(s.stars,r.stars);s.tip=Math.max(s.tip,r.tip);this.say('done','That end’s clear. Floor’s yours.');}
 }
 private lorryMoves(dt:number){
  const s=this.s;if(s.lorry>=LORRIES&&this.lorryGoes!=='out')return;const on=s.stillages.filter(l=>l.at==='lorry').length,clear=()=>![this.footprint(),...this.machines.map(m=>this.onForks(m))].flat().some(b=>b.x>14&&b.x<36&&b.z<-9&&b.z-Math.max(b.hx,b.hz)<LORRY.z+LORRY.hz+.25&&b.z>-17);
  if(this.lorryGoes==='here'){if(on===LORRY_LOADS&&clear()&&!this.machines.some(m=>m.drive?.owned().some(atLorry))&&!this.plan?.owned().some(atLorry)){this.lorryGoes='out';this.say('away',s.lorry<LORRIES-1?'Lorry’s full. Next one’s backing in.':'');}return;}
  this.away=clamp(this.away+(this.lorryGoes==='out'?dt/(this.away<.12?14:8):-dt/(this.away<.12?16:8.5)),0,1);
  if(this.lorryGoes==='out'&&this.away>=1){for(const l of s.stillages)if(l.at==='lorry')l.at='gone';s.lorry++;if(s.lorry<LORRIES)this.lorryGoes='in';}else if(this.lorryGoes==='in'&&this.away<=0){this.lorryGoes='here';this.say('in');}
 }
 // ---- places -----------------------------------------------------------------
 /** Whatever stands on this place, or is on its way there. */
 private taken(x:number,z:number,but:Machine|null=null,me=true){return this.s.stillages.some(l=>l.at==='floor'&&Math.abs(l.x-x)<1.9&&Math.abs(l.z-z)<1.8)||this.machines.some(m=>m!==but&&m.drive&&(m.job==='empty'||m.job==='run')&&m.to>=0&&this.place(m).x===x&&this.place(m).z===z)||me&&this.footprint().some(b=>overlaps(b,rect(x,z,CARGO.hx,CARGO.hz)));}
 private place(m:Machine):Pt{return m.job==='empty'?{x:spotX(m.to),z:SPOT_Z}:{x:slotX(m.to),z:ROW_Z};}
 slotsFor(kind:Kind){return STILLAGES.flatMap((k,i)=>k===kind?[i]:[]);}
 freeSlot(kind:Kind,near:number,but:Machine|null=null):number{return this.slotsFor(kind).filter(i=>!this.taken(slotX(i),ROW_Z,but,false)).sort((a,b)=>Math.abs(slotX(a)-near)-Math.abs(slotX(b)-near))[0]??-1;}
 freeSpot(but:Machine|null=null):number{return Array.from({length:SPOTS},(_,k)=>k).filter(k=>!this.taken(spotX(k),SPOT_Z,but,false)).sort((a,b)=>Math.abs(spotX(a))-Math.abs(spotX(b)))[0]??-1;}
 /** The gaps on the lorry nobody has and nobody is on the way to, far end first. */
 private gaps(){const mine=this.machines.filter(m=>m.job==='out').map(m=>m.to);return Array.from({length:LORRY_LOADS},(_,k)=>k).reverse().filter(k=>!mine.includes(k)&&!this.s.stillages.some(l=>l.at==='lorry'&&Math.abs(l.x-bedSlot(k).x)<1.9));}
 /** The gap the player's load is for. */
 bed=-1;
 freeBed(machine=false):number{const g=this.gaps(),h=this.held;if(h?.sorted)this.bed=g.includes(this.bed)?this.bed:g[0]??-1;else this.bed=-1;if(!machine)return this.bed>=0?this.bed:g[0]??-1;return g.find(k=>k!==this.bed)??-1;}
 atSpot(l:Stillage){return l.at==='floor'&&Math.abs(l.z-SPOT_Z)<1.2;}
 full(l:Stillage){return l.pieces.length>0&&l.strapped;}
 /** The last piece of one is in somebody's hands, or it is being strapped. */
 get nearlyFull(){return this.pairs.some(p=>p!==this.my&&(p.job==='strap'||p.to>=0&&['take','carry','put'].includes(p.job)&&p.index>=GUESS.cap[this.s.stillages[p.to].kind]-1));}
 private claimed(i:number){return this.machines.some(m=>m.target===i&&m.job!=='idle'&&m.job!=='block');}
 /** Full, strapped and waiting in front of the stand. */
 ready4run(){return this.s.stillages.flatMap((l,i)=>this.atSpot(l)&&this.full(l)&&!this.claimed(i)?[i]:[]);}
 /** The one the player is going for: the others leave it. */
 eyed=-1;private looking(){if(!this.s.aboard)return -1;if(this.plan)return this.eyed;const l=this.motion.carrying?null:this.target(),p=this.motion.pose;if(l&&gap(l,p)<5.5&&(l.at==='floor'))return this.fancy=this.s.stillages.indexOf(l);
  // On the way to one, it is theirs. Sat still for a while, and the crew take it.
  if(this.motion.carrying||this.still>14)return this.fancy=-1;const run=this.ready4run(),all=run.length?run:this.ready4out();if(!all.includes(this.fancy))this.fancy=all.sort((a,b)=>gap(this.s.stillages[a],p)-gap(this.s.stillages[b],p))[0]??-1;return this.fancy;}
 /** the one the player is on the way to, and how long they have sat still */fancy=-1;private still=0;/** how long they have been trying to get by somebody */private shove=0;/** where they have been knocking to and fro against another forklift without getting out of it */private pin={x:0,z:0,n:0};
 /** Shuffling between a forklift and something else: stood still or not, they want letting out. */private get pinned(){return !this.plan&&this.s.aboard&&this.pin.n>1;}
 /** How long something sorted has been waiting for a lorry that is in. */
 private stood=0;
 /** Sorted, and there is a lorry for it. */
 ready4out(){return this.lorryHere&&this.freeBed()>=0?this.s.stillages.flatMap((l,i)=>l.at==='floor'&&l.sorted&&!this.claimed(i)?[i]:[]):[];}
 /** An empty the crew are going to want, and room for it by the stand. */
 ready4empty(){if(this.freeSpot()<0)return [];return this.s.stillages.flatMap((l,i)=>l.at==='floor'&&!this.atSpot(l)&&!l.pieces.length&&!this.claimed(i)&&this.wanted(l.kind)?[i]:[]);}
 private wanted(kind:Kind){const left=PIECES.reduce((n,p,i)=>n+(p.kind===kind&&this.s.stand[i]?1:0),0)+this.pairs.filter(p=>p.piece>=0&&PIECES[p.piece].kind===kind&&p.job!=='strap').length,room=this.s.stillages.reduce((n,l,i)=>n+(l.kind===kind&&!l.strapped&&(this.atSpot(l)||this.machines.some(m=>m.job==='empty'&&m.target===i))?GUESS.cap[kind]-l.pieces.length:0),0);return left>room;}
 // ---- the player's forklift ----------------------------------------------------
 target():Stillage|null{const h=this.held;if(h)return h;const p=this.motion.pose,f=forward(p.heading);let best:Stillage|null=null,least=12;for(const l of this.s.stillages){if(l.at!=='floor'&&!(l.at==='lorry'&&!this.away))continue;const dx=l.x-p.x,dz=l.z-p.z,along=dx*f.x+dz*f.z,across=Math.abs(dx*f.z-dz*f.x),k=along<.6?99:Math.max(0,along-2)+across*2.2;if(k<least){least=k;best=l;}}return best;}
 /** Where the load on the forks would be put down here, or why not. */
 drop(l:Stillage,p:{x:number;z:number;yaw:number}):{on:'row'|'spot'|'lorry';n:number}|string{
  const turn=Math.abs(wrapAngle(2*p.yaw)/2),near=(x:number,z:number)=>Math.abs(p.x-x)<.5&&Math.abs(p.z-z)<.55;
  if(p.x>LORRY.x-LORRY.hx-1.5&&p.x<LORRY.x+LORRY.hx+1.2&&p.z<LORRY.z+LORRY.hz+1.4){const n=[0,1,2].find(k=>Math.abs(p.x-bedSlot(k).x)<.36)??-1;return !this.lorryHere?'Lorry’s not in yet.':!l.sorted?'Into the rows first, so they know what’s going.':n<0?'Three to a lorry. Line up with a gap.':this.machines.some(m=>m.job==='out'&&m.to===n)?'One of ours is lining up for that gap.':{on:'lorry',n};}
  if(l.pieces.length){const n=this.slotsFor(l.kind).find(i=>near(slotX(i),ROW_Z))??-1;if(n>=0)return turn>.13?'Straighten up. The rows want to be square.':this.taken(slotX(n),ROW_Z,null,false)?'One of ours is bringing one there.':{on:'row',n};const other=STILLAGES.findIndex((_,i)=>near(slotX(i),ROW_Z));return other>=0?'That’s the '+({seats:'seats',decks:'decks',frame:'frame'} as const)[STILLAGES[other]]+' row. This one goes with the '+l.kind+'.':'Not there. It goes in its own row, clear of the lanes.';}
  const n=Array.from({length:SPOTS},(_,k)=>k).find(k=>near(spotX(k),SPOT_Z))??-1;if(n>=0)return turn>.13?'Straighten up first.':this.taken(spotX(n),SPOT_Z,null,false)?'One of ours is bringing one there.':{on:'spot',n};const own=STILLAGES.findIndex((_,i)=>near(slotX(i),ROW_Z));return own>=0&&STILLAGES[own]===l.kind&&turn<.13?{on:'row',n:own}:'Not there. Crew want it in the gap in front of the stand.';
 }
 /** What one of the working forklifts cannot drive through, short of what it is going in to. */
 hard(m:Machine,aim:{x:number;z:number}|null=null):Solid[]{const p=m.motion.pose,l=m.load>=0?this.s.stillages[m.load]:null;const all:Solid[]=[...SITE,...seatsBy(p),...this.loads(aim===l?l:aim as Stillage|null),...this.lorry(),...this.machines.filter(o=>o!==m).flatMap(o=>this.onForks(o).map(b=>({id:o.who,...b}))),...this.footprint().map(b=>({id:'you',...b}))];return all.filter(o=>Math.max(Math.abs(o.x-p.x)-(o.yaw?Math.max(o.hx,o.hz):o.hx),Math.abs(o.z-p.z)-(o.yaw?Math.max(o.hx,o.hz):o.hz))<6&&!(m.job==='block'&&aim&&!l&&Math.abs(o.x-aim.x)<.1&&Math.abs(o.z-aim.z)<.1));}
 /** The player's own controls, without the rest of the floor. */wheel(dt:number,input:ForkInput){this.drive(dt,input);}
 private drive(dt:number,input:ForkInput){
  const m=this.motion,p=m.pose,l=this.target(),i=l?this.s.stillages.indexOf(l):-1,solids:Solid[]=[...SITE,...CURTAINS,...seatsBy(p),...this.stand(),...this.lorry(),...this.loads(l),...this.machines.flatMap(k=>this.onForks(k).map(b=>({id:'the other forklift',...b,y1:k.motion.carrying?2.2:2.1}))),...this.people().map(w=>({id:'somebody',x:w.x,z:w.z,hx:.24,hz:.24,y1:1.85})),...this.pairs.filter(q=>q.job==='carry'||q.job==='take'||q.job==='put').map(q=>({id:'the crew',x:q.c.x,z:q.c.z,hx:LONG/2,hz:.4,y1:1.9}))].filter((o:Solid)=>Math.max(Math.abs(o.x-p.x)-(o.yaw?Math.max(o.hx,o.hz):o.hx),Math.abs(o.z-p.z)-(o.yaw?Math.max(o.hx,o.hz):o.hz))<8);
  this.still=Math.abs(p.speed)<.05?this.still+dt:0;this.shove=m.bump==='the other forklift'&&Math.abs(input.throttle)>.1&&Math.abs(p.speed)<.05?this.shove+dt:Math.max(0,this.shove-dt*.3);let go=input;if(l)m.cargo=this.cargoOf(l);
  if(m.carrying&&l&&input.lift<0){const c=m.carried(),d=this.drop(l,c),floor=typeof d==='string'?c.x>LORRY.x-LORRY.hx-1.2&&c.z<LORRY.z+LORRY.hz+CARGO.hz?LORRY.y:0:d.on==='lorry'?LORRY.y:0;if(typeof d==='string'&&p.fork-CARGO.slab-floor<.06){go={...go,lift:0};this.deny(d);}}
  if(!m.carrying&&l&&input.lift>0&&m.entry(l).inserted>.4){const why=l.at==='lorry'?'That one’s loaded. Leave it.':this.claimed(i)?'One of ours has that one.':this.atSpot(l)&&!l.strapped?l.pieces.length?'Not strapped yet. Let them finish it.':'They’re about to fill that one.':'';if(why){go={...go,lift:0};this.deny(why);}}
  const pace=Math.abs(p.speed),r=m.step(go,dt,solids,this.lorryHere?[BED_TOP]:[],l);this.bumped-=dt;if(l&&r.stillage)Object.assign(l,{x:r.stillage.x,y:r.stillage.y,z:r.stillage.z,yaw:r.stillage.yaw});
  if(r.event==='pickup'&&l){l.at='forks';this.say('lift',l.sorted?'Out to the lorry with it.':l.pieces.length?'Got it. '+(l.kind==='seats'?'Can’t see past that. Back it across, then nose in.':'Off to its row.'):'Empty’s up. Take it to the gap by the stand.');}
  if(r.event==='drop'&&l){const d=this.drop(l,l);if(typeof d!=='string'){l.at=d.on==='lorry'?'lorry':'floor';if(d.on==='lorry'){l.lorry=this.s.lorry;this.s.runs++;this.say('lorry',(this.s.stillages.filter(q=>q.at==='lorry').length)+' on the lorry.');}else if(d.on==='row'){if(l.pieces.length&&!l.sorted){l.sorted=true;this.s.runs++;}this.say('row','Lovely. Square in its row.');}else this.say('set','That’ll do them.');}else l.at='floor';}
  // Forks right home at a steady pace is how it is meant to be done.
  const home=m.bump==='stillage'&&!m.carrying&&!!l&&m.entry(l).engaged&&pace<1.2;
  if(gap(p,this.pin)>3)this.pin={x:p.x,z:p.z,n:0};if(r.event==='bump'&&m.bump==='the other forklift'&&this.bumped<=0)this.pin.n++;
  if(r.event==='bump'&&!home&&this.bumped<=0){this.bumped=1.4;this.s.bumps++;this.say('bump','Mind '+(m.bump==='stillage'||m.bump==='stillage-channel'?'the stillage':m.bump)+'!');}if(r.issue&&input.lift)this.deny(r.issue);
  const now=boxes(standing(p,m.carrying),SHAPE,.22),v=p.speed;this.meRect=now;
  // Where a player at the wheel is about to be, so the others can let them through.
  if(!this.plan&&Math.abs(v)>.2){let h=p.heading,a=axle(p);for(let k=0;k<4;k++){const d=v*.3,f=forward(h);a={x:a.x+f.x*d,z:a.z+f.z*d};h-=d/F25.wheelbase*Math.tan(p.steer*F25.maxSteer);if(k%2)this.meRect.push(...boxes({x:a.x,z:a.z,h,load:m.carrying},SHAPE,.12));}}
 }
 // ---- the forklifts that are always working --------------------------------------
 /** Ground everybody but this one has: under their own rules, or just standing there. */
 claims(but:unknown):readonly Mark[][]{const out:Mark[][]=[];for(const m of this.machines)if(m!==but&&m.job!=='away')out.push([standing(m.motion.pose,m.motion.carrying),/* making room, it has only the ground it is rolling over */...(m.drive?.owned()??[]).filter(k=>!m.off||k.step===0)]);if(but!==this&&this.plan)out.push([standing(this.motion.pose,this.motion.carrying),...this.plan.owned()]);return out;}
 /** Ground the others have been waiting for longer than this one has. */
 queue(but:Machine|null):readonly Mark[][]{const d=but?but.drive:this.plan,mine=d?.held??0,all=[...this.machines.filter(m=>m!==but).map(m=>m.drive),but?this.plan:null];return all.flatMap(o=>o&&o.held>mine?[[...o.wants()]]:[]).filter(w=>w.length);}
 /** People, for a machine to stop short of. */
 room(near:Pt):Box[]{const out:Box[]=[];for(const w of this.people())if(gap(w,near)<9)out.push(rect(w.x,w.z,.27,.27));for(const p of this.pairs)if((p.job==='carry'||p.job==='take'||p.job==='put')&&gap(p.c,near)<9)out.push(rect(p.c.x,p.c.z,LONG/2,.4));return out;}
 /** Ground that is shut for now: the lorry's, while there is none. */
 readonly openGround=(m:Mark)=>!atLorry(m)||this.lorryHere;
 /** The same for one machine: and nobody turns in at the lorry end until the last one is out of it. */
 openFor(who:Machine|null){const there=(motion:ForkliftMotion,d:Drive|null)=>lorryEnd(axle(motion.pose))||!!d?.owned().some(lorryEnd),shut=!lorryEnd(axle((who?.motion??this.motion).pose))&&(who!==null&&there(this.motion,this.plan)||this.machines.some(k=>k!==who&&k.job!=='away'&&there(k.motion,k.drive)));return shut?(m:Mark)=>this.openGround(m)&&!lorryEnd(m):this.openGround;}
 private floor(dt:number){
  this.stood=this.ready4out().length?this.stood+dt:0;
  for(const m of this.machines){
   const p=m.motion.pose,l=m.load>=0?this.s.stillages[m.load]:null,aim=l??(m.left>=0?this.s.stillages[m.left]:m.job==='block'?m.target>=0&&!m.motion.carrying&&this.s.block[m.target]?{...blockSpot(m.target),y:0,yaw:0}:null:m.target>=0&&this.s.stillages[m.target].at==='floor'?this.s.stillages[m.target]:null);
   /* out of it: straight back along the forks, or simply too far off to be in it, whichever way it has turned since */if(m.left>=0&&(m.motion.entry(this.s.stillages[m.left]).inserted<-.2||gap(axle(p),this.s.stillages[m.left])>CLEAR_OF))m.left=-1;
   if(m.job==='away')continue;if(!m.drive){m.rest-=dt;if(m.rest<=0&&this.s.phase==='work'){m.rest=.4;this.give(m);}}
   let go=STILL;const d=m.drive;
   if(d){
    // Somebody has had it away already: carry on round without.
    if(d.step?.kind==='pick'&&!aim&&!m.motion.carrying){this.finish(m);continue;}
    const a=axle(p),off=!!m.off&&d.step===m.off;if(m.off&&!off){m.off=null;m.stay=4;d.own=d.at;/* and whoever it was for goes first */if(this.plan)m.kept={at:{x:this.motion.pose.x,z:this.motion.pose.z},t:5,far:.8};}const on=d.step;if(m.wide&&!d.steps.includes(m.wide.step))m.wide=null;go=m.wide?STILL:d.input(dt,m.motion,aim,off?[]:this.claims(m),[...this.room(a),...this.plan||off||m.round===d&&this.still>.3?[]:this.meRect],off?()=>true:this.openFor(m),off?[]:this.queue(m));
    // Wide of it after all that: no good lifting there. Back off and in again, like anybody would.
    if(!m.wide&&m.firm==='ours'&&on?.kind==='drive'&&d.step&&d.step!==on&&d.step.kind!=='drive'&&gap(axle(p),on.path[on.path.length-1])>.5)m.wide={step:on,t:0};
    if(m.wide){go=STILL;if((m.wide.t-=dt)<=0&&Math.abs(p.speed)<.05){m.wide.t=2;const k=d.steps.indexOf(m.wide.step),again=this.roundMe(m,0,k)??this.roundMe(m,1.4,k);if(again){m.wide=null;m.drive=setOff(m.who,again,p,m.motion.carrying,m.job);}else if(m.wide.left!==undefined&&--m.wide.left<=0){/* Its old line is still at its back: that is no way to go, so it stands and looks again. */if(m.wide.step.kind==='drive'&&this.behind(m.wide.step,p))m.wide.left=1;else m.wide=null;}}}
    // Held up by somebody driving past it: it stays where it is till they are by, and does not creep up behind them.
    if(!off&&!this.plan&&this.s.aboard){const near=gap(a,axle(this.motion.pose))<7;if(d.by==='person'&&near&&this.still<4)m.stay=1.4;else m.stay=near&&this.still<4?m.stay-dt:0;if(m.stay>0)go=STILL;}
    if(m.kept&&!off){m.kept.t-=dt;const q=axle(this.motion.pose),f=forward(p.heading),way=d.step?.kind==='drive'&&d.step.reverse?-1:1,/* still on the way in to where this one was going */ahead=(m.gave??0)>1&&gap(q,a)<9&&((q.x-a.x)*f.x+(q.z-a.z)*f.z)*way>0&&Math.abs((q.x-a.x)*f.z-(q.z-a.z)*f.x)<2.6;if(m.kept.t<=0||!ahead&&gap(m.kept.at,this.motion.pose)>m.kept.far)m.kept=null;else{go=STILL;d.own=d.at;}}
    // Whatever its line says, from where it really is: the next bit never goes into the player.
    if(go.throttle&&!this.plan){const f=forward(p.heading),/* as far as it takes to roll to a stop, which is at three quarters of the brake */k=Math.sign(go.throttle)*(.15+Math.abs(p.speed)*.07+p.speed*p.speed/(1.5*F25.brake)),at=(k:number)=>boxes({x:a.x+f.x*k,z:a.z+f.z*k,h:p.heading,load:m.motion.carrying},SHAPE,off?0:.02),b=at(k),/* right up against it already, straight back is away from it */away=(o:Pt)=>((o.x-a.x)*f.x+(o.z-a.z)*f.z)*k<0&&at(0).some(q=>overlaps(q,o as Box));if(b.some(q=>this.footprint().some(o=>overlaps(q,o)&&!away(o)))){go={...go,throttle:0};
     // The way it has found shaves the player's machine after all, and that is not going anywhere: back off for room to turn, and round from there. Just stopping here is for good.
     if(m.firm==='ours'&&!off&&this.still>1&&Math.abs(p.speed)<.05&&(m.shy=(m.shy??0)+dt)>1){m.shy=-3;const again=this.roundMe(m,1.4)??this.roundMe(m,2.6)??this.roundMe(m);if(again)m.round=m.drive=setOff(m.who,again,p,m.motion.carrying,m.job);}}else if(Math.abs(p.speed)>.1)m.shy=0;}
    if(m.redo&&!m.off&&!m.kept&&m.stay<=0){m.redo=false;const again=this.runUp(m,true);if(again)m.drive=setOff(m.who,again,p,m.motion.carrying,m.job);/* Gone so far to let them by that its line now starts behind it: a new way from here, not a great loop round to the old one. */else if(m.firm==='ours'&&d.step?.kind==='drive'&&this.behind(d.step,p))m.wide={step:d.step,t:0,left:5};}
    if(m.gave&&!m.off&&!m.kept&&(this.plan||gap(a,axle(this.motion.pose))>9))m.gave=0;
    this.letOut(m);this.goRoundMe(dt,m);m.horn-=dt;if(!m.off&&d.by==='person'&&d.held>3&&m.horn<=0){m.horn=9;const me=!this.plan&&this.meRect.some(b=>gap(b,a)<7),foot=!this.s.aboard&&gap(this.me,a)<5;this.say('horn',me?'You’re in the lane. Let them by.':foot?'Forklift coming. Mind out.':'',a);}
   }
   if(l)m.motion.cargo=this.cargoOf(l);else m.motion.cargo.loaded=m.job==='block'?1.3:CARGO.loaded;
   const solids=this.hard(m,aim);
   const r=m.motion.step(go,dt,solids,this.lorryHere?[BED_TOP]:[],aim?{x:aim.x,y:aim.y,z:aim.z,yaw:aim.yaw}:null);
   if(r.event==='pickup'){if(m.job==='block')this.s.block[m.target]=false;else{m.load=m.target;this.s.stillages[m.load].at='forks';}this.say('knock','',p);}
   if(m.load>=0&&r.stillage)Object.assign(this.s.stillages[m.load],{x:r.stillage.x,y:r.stillage.y,z:r.stillage.z,yaw:r.stillage.yaw});
   if(r.event==='drop'&&m.load>=0){const q=this.s.stillages[m.load];q.at=m.job==='out'?'lorry':'floor';if(m.job==='out')q.lorry=this.s.lorry;if(m.job==='run')q.sorted=true;m.left=m.load;m.load=-1;m.target=-1;this.say('knock','',p);}
   // Not quite in line with it: straight back out, and have another go at it from there.
   if(d&&m.motion.bump&&go.throttle&&Math.abs(p.speed)<.03){m.stuck+=dt;if(m.stuck>.8&&d.step){m.stuck=0;const at=d.steps.indexOf(d.step),f=forward(p.heading),a=axle(p),back:Pt[]=[0,.5,1,1.5,2,2.5,3].map(k=>({x:a.x-f.x*k,z:a.z-f.z*k})),s=d.step;m.drive=setOff(m.who,this.runUp(m)??(m.motion.bump==='you'?this.roundMe(m,1.4):null)??(s.kind==='drive'&&!s.reverse?[{kind:'drive',path:back,reverse:true,speed:1},{kind:'drive',path:tail(s.path,3),speed:1},...d.steps.slice(at+1)]:d.steps.slice(at)),p,m.motion.carrying,m.job);}}else if(!go.throttle||Math.abs(p.speed)>.1)m.stuck=0;
   if(r.event==='bump'){m.lie++;this.bumpLog.push(this.s.time.toFixed(1)+' '+m.who+' '+m.motion.bump+' '+JSON.stringify(axle(p)));}
   if(d?.done)this.finish(m);
  }
 }
 /** Out of line for what it is going in to: a proper run-up again, square to it from three metres off. */
 private runUp(m:Machine,only=false):AssistStep[]|null{
  const d=m.drive,s=d?.step;if(!d||s?.kind!=='drive'||s.reverse||s.path.length<2)return null;const n=s.path.length-1,end=s.path[n],b=s.path.slice(0,n).reverse().find(q=>gap(q,end)>.3);if(!b)return null;
  const p=m.motion.pose,a=axle(p),h=Math.atan2(end.x-b.x,end.z-b.z),f=forward(h),across=(end.x-a.x)*f.z-(end.z-a.z)*f.x,to={x:end.x-f.x*3,z:end.z-f.z*3,h};
  if(gap(a,end)>5.5||only&&Math.abs(across)<.12&&Math.abs(wrapAngle(p.heading-h))<.12)return null;
  const way=this.wayFor(m,to);
  return way&&[...way,{kind:'drive',path:line(to,end,.2),speed:1},...d.steps.slice(d.steps.indexOf(s)+1)];
 }
 /** The shared way-finder, for one of the working machines: round everything that is standing there now. */
 private wayFor(m:Machine,to:{x:number;z:number;h:number},/** look less hard, so a phone never stops to think: there is another try in a moment */quick=false,a:Pt=axle(m.motion.pose)):AssistStep[]|null{
  const p=m.motion.pose,load=m.load>=0?this.s.stillages[m.load]:null,solids=[...SITE,...SEATS_HERE,...this.stand(),...this.lorry(),...this.loads(load),...this.machines.filter(o=>o!==m).flatMap(o=>this.onForks(o)),...this.footprint(),...this.people().map(w=>rect(w.x,w.z,.3,.3))].map(o=>({id:'',...o}) as Solid);return driveWay({x:a.x,z:a.z,h:p.heading},to,{solids,hx:m.motion.carrying?CARGO.hx:.45,front:m.motion.carrying?AHEAD+F25.frontAxle+CARGO.hz:F25.tip,ok:(_p,q)=>q.x>FLOOR.x0+2&&q.x<36&&/* not by the other firm's lanes */q.z>Math.min(OURS-1.4,a.z-1.8)&&q.z<4,haste:quick?2.4:1.6,tries:quick?1500:7000});
 }
 /** The player is trying to come out and this one is stood in the way: it rolls straight back where it came from, and carries on once they are by. */
 /** The player's forks are in something: straight back is the only way out. */
 get nosedIn(){if(this.motion.carrying)return false;const l=this.target();if(!l)return false;const e=this.motion.entry(l);return e.inserted>-.1&&Math.abs(e.across)<1;}
 /** Not even a metre that way before it is up against something else. */
 private shutIn(path:readonly Pt[],h:number,m:Machine,others:readonly {x:number;z:number;hx:number;hz:number;yaw?:number}[]){return path.slice(1,10).some(q=>{const b=boxes({x:q.x,z:q.z,h,load:m.motion.carrying},SHAPE,.04);return others.some(o=>b.some(k=>overlaps(k,{x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0})));});}
 private letOut(m:Machine){
  if(m.off)return;const d=m.drive,s=d?.step,p=m.motion.pose,a=axle(p),f=forward(p.heading);if(!d)return;const boxed=!!this.plan&&this.plan.by==='queue'&&this.plan.held>9&&d.held>6;/* Sat with the forks in something and this one across the only way out. *//* and one that is knocking about again already was not given enough: more room now, not when its time is up */const shut=!this.plan&&this.s.aboard&&(!m.kept&&this.still>4&&d.by==='person'&&d.held>5&&this.nosedIn||this.pinned);if(!boxed&&!shut&&this.shove<.6&&(d.held<6||m.stay<=0)||s?.kind!=='drive'||Math.abs(p.speed)>.05||d.held<1&&!this.pinned||gap(a,axle(this.motion.pose))>7)return;
  const others=[...SITE,...seatsBy(p,10),...this.stand(),...this.lorry(),...this.loads(m.load>=0?this.s.stillages[m.load]:null),...this.machines.filter(o=>o!==m).flatMap(o=>[...this.onForks(o),...(o.drive?.owned()??[]).flatMap(k=>boxes(k,SHAPE,.05))]),...this.people().map(w=>rect(w.x,w.z,.35,.35))],/* well clear if it can, or as clear as it can get between the rows */again=shut&&(m.gave??0)>0,way=(again?[6,4.5,3.3,2.4,1.5,.8]:shut?[2.4,1.5,.8]:[.9]).map(room=>rollClear(p,m.motion.carrying,this.footprint(),again?6:shut?2.2:.7,room,again?10:6.5,[0])).find(w=>w&&!this.shutIn(w.path,p.heading,m,others));if(!way)return;
  // As far that way as there is room for.
  let n=0;for(const q of way.path){const b=boxes({x:q.x,z:q.z,h:p.heading,load:m.motion.carrying},SHAPE,n?.04:0);/* never into the other firm's lanes */if(n&&m.firm==='ours'&&q.z<OURS&&q.z<a.z)break;if(n&&others.some(o=>b.some(k=>overlaps(k,{x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0}))))break;n++;}if(n<9)return;
  const path=way.path.slice(0,n),end=path[n-1],k=s.path.reduce((b,q,i)=>gap(q,a)<gap(s.path[b],a)?i:b,0),rest=s.path.slice(k).filter(q=>((q.x-a.x)*f.x+(q.z-a.z)*f.z)*(s.reverse?-1:1)>.1);const same=!!s.reverse===way.reverse,past=rest.filter(q=>gap(q,a)>gap(end,a));/* Off to one side and nearly level with where it was going: the last straight bit stays on the line, which is what says how to go in square. */const e=s.path[s.path.length-1],b=[...s.path].reverse().find(q=>gap(q,e)>.3),skew=same&&!s.reverse&&past.length&&b&&Math.abs((end.x-e.x)*(b.z-e.z)-(end.z-e.z)*(b.x-e.x))/gap(b,e)>.12,ahead=skew?s.path.filter(q=>past.includes(q)||gap(q,e)<.7):past;const at=d.steps.indexOf(s),next=d.steps[at+1],/* this move was as good as done: on with the next one, from further back */over=same&&!past.length&&next?.kind==='drive'&&/* unless that one now starts behind it: no machine drives forward to a place at its back */!this.behind(next,{...p,x:p.x+end.x-a.x,z:p.z+end.z-a.z}),/* it has made room before and its line is all behind it: out of the way first, and a new way from there */lost=!over&&!(same?past:rest).length&&m.firm==='ours'&&this.behind(s,p);if(!over&&!lost&&!(same?past:rest).length)return;
  if(shut){m.gave=(m.gave??0)+1;m.kept={at:{x:this.motion.pose.x,z:this.motion.pose.z},t:again?25:14,far:this.pinned||again?3:.8};this.pin.n=0;}m.off={kind:'drive',path,reverse:way.reverse,speed:.9,forks:{top:p.fork}};this.shove=0;m.stuck=0;m.redo=true;m.drive=setOff(m.who,[m.off,...over&&next.kind==='drive'?[{...next,path:[end,...next.path]},...d.steps.slice(at+2)]:[{...s,path:lost?[end,...s.path]:same?[end,...ahead]:[end,a,...rest]},...d.steps.slice(at+1)]],p,m.motion.carrying,m.job);this.say('horn','Go on, after you.',a);
 }
 /** Its line sets off somewhere it is not facing. */
 private behind(s:{path:readonly Pt[];reverse?:boolean},p:ForkliftMotion['pose']){const a=axle(p),q=s.path.find(o=>gap(o,a)>1.5);if(!q)return false;const f=forward(p.heading);return ((q.x-a.x)*f.x+(q.z-a.z)*f.z)*(s.reverse?-1:1)<gap(q,a)*.5;}
 /** Seconds till it looks for another way again. */
 private look=0;
 /** The player has stopped in its way and may well be waiting for it: a load on and no gap left on the lorry but the one it is bound for. Like any driver it goes round. */
 private goRoundMe(dt:number,m:Machine){
  this.look-=dt;const d=m.drive,s=d?.step;if(!d||s?.kind!=='drive'||m.off||m.kept||m.firm!=='ours'||this.plan||d.by!=='person'||d.held<5||this.still<4||this.look>0||this.nosedIn||gap(axle(m.motion.pose),axle(this.motion.pose))>7)return;
  this.look=4;const way=this.roundMe(m);if(way)m.round=m.drive=setOff(m.who,way,m.motion.pose,m.motion.carrying,m.job);
 }
 /** What it was doing, by a way clear of the player's machine where it stands now. */
 private roundMe(m:Machine,/** up against it: this far straight back first, or the first turn only touches it again */off=0,/** the step it is to do */k=m.drive?.step?m.drive.steps.indexOf(m.drive.step):-1):AssistStep[]|null{
  const d=m.drive;if(!d||d.steps[k]?.kind!=='drive')return null;while(d.steps[k+1]?.kind==='drive')k++;const last=d.steps[k];if(last.kind!=='drive'||last.path.length<2)return null;
  // Where this run of driving ends, and nose in to a stillage three metres short of it, to go in square.
  const e=last.path[last.path.length-1],b=[...last.path].reverse().find(q=>gap(q,e)>.3);if(!b)return null;const h=Math.atan2(e.x-b.x,e.z-b.z)+(last.reverse?Math.PI:0),f=forward(h),short=last.reverse?0:3,to={x:e.x-f.x*short,z:e.z-f.z*short,h:wrapAngle(h)},a=axle(m.motion.pose),n=forward(m.motion.pose.heading),from={x:a.x-n.x*off,z:a.z-n.z*off},way=this.wayFor(m,to,true,from);
  return way&&[...off?[{kind:'drive' as const,path:line(a,from,.2),reverse:true,speed:1}]:[],...way,...short?[{kind:'drive' as const,path:line(to,e,.2),speed:1}]:[],...d.steps.slice(k+1)];
 }
 private finish(m:Machine){
  // Set down outside, where their own lorries are, and back in for the next.
  if(m.job==='block'&&m.motion.carrying&&m.motion.pose.x>TUNNEL.mouth+5){m.motion.carrying=false;m.target=-1;m.motion.pose.fork=LOW;m.drive=setOff(m.who,roundOutside(),m.motion.pose,false);return;}
  m.drive=null;m.job='idle';m.target=m.to=-1;m.rest=.15;
 }
 private start(m:Machine,job:Machine['job'],target:number,to:number,steps:Parameters<typeof shuttle>[0] extends never?never:ReturnType<typeof shuttle>){this.spare=0;m.job=job;m.target=target;m.to=to;m.drive=setOff(m.who,steps,m.motion.pose,m.motion.carrying,job);}
 /** The next thing for a machine that has just finished one. */
 private give(m:Machine){
  const a=axle(m.motion.pose),s=this.s;
  if(m===this.machines[0]){
   // Somebody else is at the wheel: with a load on, the lane is theirs; and what is empty waits across from the lorry, not in it.
   const theirs=s.aboard&&!this.plan,opposite=a.z>ACROSS-1.5&&Math.cos(m.motion.pose.heading)<-.9&&a.x>LORRY.x-6,reach=(p:Pt,q:Pt,first:Place)=>opposite?fromAcross(a,first):shuttle(p,q,first);
   if(theirs&&!m.motion.carrying&&lorryEnd(a)&&Math.cos(m.motion.pose.heading)<-.9){this.start(m,'home',-1,-1,across(a));return;}
   if(theirs&&this.motion.carrying&&this.still<6&&(opposite||!lorryEnd(a)))return;
   const from=()=>shuttleFrom({x:a.x-Math.sin(m.motion.pose.heading)*-AHEAD,z:a.z+Math.cos(m.motion.pose.heading)*AHEAD,yaw:Math.cos(m.motion.pose.heading)>0?m.motion.pose.heading:wrapAngle(m.motion.pose.heading-Math.PI),end:Math.cos(m.motion.pose.heading)>0?'stand':'row'}),at=(l:Stillage,end:Place['end']):Place=>({x:l.x,z:l.z,yaw:wrapAngle(2*l.yaw)/2,end}),near=(i:number,k:number)=>Math.abs(s.stillages[i].x-a.x)-Math.abs(s.stillages[k].x-a.x);
   const go=(i:number,job:'empty'|'run',to:number)=>{const l=s.stillages[i],first=at(l,job==='run'?'stand':'row'),then:Place=job==='run'?{x:slotX(to),z:ROW_Z,end:'row'}:{x:spotX(to),z:SPOT_Z,end:'stand'},[p,q]=from(),[p2,q2]=shuttleFrom(first);this.start(m,job,i,to,[...reach(p,q,first),{kind:'pick'},{kind:'fork',top:TRAVEL},...shuttle(p2,q2,then,this.blind(l)),{kind:'drop'},{kind:'fork',top:LOW}]);};
   const empty=this.ready4empty().sort(near)[0],full=this.ready4run().filter(i=>i!==this.looking()).sort(near);
   if(empty!==undefined){go(empty,'empty',this.freeSpot(m));return;}
   // A full one is left for the player for a while, if they are driving.
   if(full.length>1||full.length&&((s.aboard?0:s.mine<GUESS.hands?1:.4)+(this.leave+=.4)/GUESS.leave>1)){const i=full[0],to=this.freeSlot(s.stillages[i].kind,s.stillages[i].x,m);if(to>=0){this.leave=0;go(i,'run',to);return;}}else if(!full.length)this.leave=0;
   // Then whatever is sorted, out to the lorry.
   const all=this.ready4out().filter(i=>i!==this.looking()).sort((a,b)=>/* one the player is sat in front of is no use till they have gone */+this.atSorted(s.stillages[a])-+this.atSorted(s.stillages[b])||near(a,b)),bed=this.freeBed(true);if(bed>=0&&all.length&&(all.length>1||!s.aboard||this.stood>GUESS.leave)){const i=all[0],[p,q]=from(),[p2,q2]=shuttleFrom(at(s.stillages[i],'row'));this.start(m,'out',i,bed,[...reach(p,q,at(s.stillages[i],'row')),{kind:'pick'},{kind:'fork',top:TRAVEL},...toLorry(p2,q2,bedSlot(bed),this.blind(s.stillages[i]))]);return;}
   // Or out of the way: at once from the lorry, and from anywhere else when there has been nothing for a while or somebody wants what it stands at.
   this.spare+=.4;if(!m.motion.carrying&&!opposite&&Math.abs(a.x-BAY.x)>1&&(lorryEnd(a)||this.spare>10||s.stillages.some((l,i)=>i===this.looking()&&gap(l,a)<2.6))){this.spare=0;const [p,q]=from();this.start(m,'home',-1,-1,shuttle(p,q,{x:BAY.x,z:ROW_Z,end:'row'}));}return;
  }
  const lane={x:a.x,z:LANE_W};
  const busy=new Set(this.machines.filter(o=>o!==m&&o.job==='block'&&o.target>=0).map(o=>o.target%BLOCK.cols)),next=Array.from({length:BLOCK_LOADS},(_,i)=>i).filter(i=>s.block[i]&&!s.block[i-BLOCK.cols]&&!busy.has(i%BLOCK.cols)&&blockSpot(i).x<a.x-4).sort((p,q)=>Math.floor(p/BLOCK.cols)-Math.floor(q/BLOCK.cols)||blockSpot(q).x-blockSpot(p).x)[0];
  if(next!==undefined){const b=blockSpot(next);this.start(m,'block',next,-1,intoBlock(lane,b.x,b.z));return;}
  // Theirs is all out: that one stays outside with their lorries.
  if(m.firm==='theirs'&&a.x>TUNNEL.mouth&&!s.block.some(Boolean)){m.job='away';m.motion.pose.x+=60+this.machines.indexOf(m)*8;return;}
  // Too far round to turn in: once more round the floor.
  if(m.firm==='ours'||a.x<33&&a.x>-14)this.start(m,'home',-1,-1,lap(a.x));
 }
 private leave=0;private spare=0;
 // ---- two people and a piece -------------------------------------------------------
 /** Nothing rests on it, its turn has come in the table, and there is room to walk out with it: the rows in front are gone, there and either side. */
 open(i:number){const p=PIECES[i],n=stepOf(p),s=this.s.stand;return s[i]&&!PIECES.some((q,k)=>s[k]&&q.bay===p.bay&&stepOf(q)<n&&Math.abs(q.col-p.col)<=(q.row===p.row?0:1));}
 /** Somewhere for this kind to go. */
 private stillageFor(kind:Kind,x:number):{to:number;index:number}|null{const all=this.s.stillages.flatMap((l,i)=>{if(l.kind!==kind||!this.atSpot(l)||l.strapped||this.claimed(i)||this.inUse(l))return [];const index=l.pieces.length+this.pairs.filter(p=>p.to===i&&['fetch','take','carry','put'].includes(p.job)).length;return index<GUESS.cap[kind]?[{to:i,index,cost:Math.abs(l.x-x)-index*GUESS.fill}]:[];});return all.sort((a,b)=>a.cost-b.cost)[0]??null;}
 /** Somebody's forks are still in it. */
 private inUse(l:Stillage){const r=rect(l.x,l.z,CARGO.hx,CARGO.hz);return [this.footprint(),...this.machines.map(m=>this.onForks(m))].some(b=>b.some(q=>overlaps(q,r)));}
 private anywhere(){return PIECES.some((p,i)=>this.open(i)&&this.stillageFor(p.kind,0));}
 /** The ground in front of a piece that two people need to draw it out. */
 private takeOf(i:number):Box{const p=PIECES[i];return rect(standSpot(p).x,frontOf(p.row)-1.1,END+.24,1);}
 /** Where a lift goes: straight out, along the clear strip, and in to the stillage. `take` is the ground in front of the piece, `area` the way after that. */
 private way(i:number,to:number,index:number,/** which of the clear strips in front of the stand */strip=0):{path:Pt[];take:Box[];area:Box[];last:Box[]}{
  const p=PIECES[i],c=standSpot(p),l=this.s.stillages[to],z=frontOf(p.row)-.78,aisle=Math.min(z,SPOT_Z+CARGO.hz+1.2+strip*1.24),end={x:l.x,z:l.z+stackSpot(l.kind,index).z},out=Math.min(z,FRONT-.95),path=[{x:c.x,z},...out<z-.05?[{x:c.x,z:out}]:[],{x:c.x+(l.x-c.x)*.25,z:aisle+(out-aisle)*.12},{x:l.x,z:aisle},end],area:Box[]=[],last:Box[]=[];
  for(let k=1;k<path.length;k++){const a=path[k-1],b=path[k],n=Math.max(1,Math.ceil(gap(a,b)/.45));for(let q=1;q<=n;q++)(k===path.length-1?last:area).push(rect(a.x+(b.x-a.x)*q/n,a.z+(b.z-a.z)*q/n,END+.28,.46));}return {path,take:[this.takeOf(i)],area,last};
 }
 /** The way the player is about to want: the crew start nothing across it from the moment the player is on foot and after a piece, so that it is free when they lift. */
 private promised():Box[]{
  const m=this.my;if(this.s.aboard||m.job!=='idle'&&m.job!=='fetch'||m.job==='idle'&&(this.idleFoot>4||this.after>0))return [];const i=m.job==='fetch'?m.piece:this.nearPiece(),t=i<0?null:m.job==='fetch'?{to:m.to,index:m.index}:this.stillageFor(PIECES[i].kind,standSpot(PIECES[i]).x),c=t?{piece:i,...t}:m.job==='idle'&&(this.s.mine<GUESS.hands||this.me.z>SPOT_Z)?this.choose(m,this.me):null;
  if(!c)return [];const w=this.way(c.piece,c.to,c.index);return [...w.take,...w.area];
 }
 /** Can these two lift now, by the clock? Whoever else is over the same ground has not lifted yet and waits for them, or is through and done before they get there, or, for the player, only comes by when they are long past. For the crew it is only the last bit in: the rest they have to themselves. */
 private inTime(p:Pair,area:readonly Box[],first=0,/** seconds to spare */spare=0){
  const step=.45,mine=p===this.my,quick=CARRY_PACE*(mine?1.12:1);return this.pairs.every(q=>{
   if(q===p||q.job==='fetch'||q.job==='idle'||q.job==='strap'||!mine&&q===this.my)return true;const all=[...q.area,...q.last],from=q.job==='take'?TIME.take-q.t:0,near=all.reduce((n,b,i)=>gap(b,q.c)<gap(all[n],q.c)?i:n,0),end=from+(all.length-near)*step/CARRY_PACE+TIME.put+1.5;
   return all.every((b,i)=>area.every((a,k)=>{
    if(k<first||!overlaps(a,b))return true;if(q.job==='put')return TIME.take+k*step/quick>TIME.put-q.t+1;
    const there=from+Math.max(0,i-near)*step/CARRY_PACE,gone=i>all.length-3?end:there+1;return !q.give&&q.stuck<=.5&&TIME.take+k*step/quick>gone+spare||mine&&TIME.take+k*step/(CARRY_PACE*.8)+TIME.put+1<there;}));
  });
 }
 /** Nobody else standing on it. */
 private empty(me:Pair,area:readonly Box[]){return !this.people().some(w=>!me.who.includes(w)&&!this.pairs.some(q=>q.who.includes(w)&&['take','carry','put'].includes(q.job))&&area.some(a=>overlaps(a,rect(w.x,w.z,.28,.28))));}
 /** Only the player's own lift has a claim on it, and that is further off: first there goes in first. */
 private before(p:Pair,goal:Pt){const m=this.my;return p!==m&&!this.pairs.some(q=>q!==p&&q!==m&&q.area.some(b=>p.last.some(a=>overlaps(a,b))))&&m.piece>=0&&gap(m.c,goal)>gap(p.c,goal)+.25&&(/* right behind them is not in front of them */m.c.z>p.c.z+.4||!p.last.some(a=>overlaps(a,rect(m.c.x,m.c.z,END+.3,.6))));}
 private clearOf(me:Pair,area:readonly Box[]){return !this.pairs.some(q=>q!==me&&q.area.some(b=>area.some(a=>overlaps(a,b))));}
 /** Something to lift that nobody else is working right beside, nearest first. */
 choose(me:Pair,near:Pt,only?:(i:number)=>boolean):{piece:number;to:number;index:number;path:Pt[];area:Box[]}|null{
  let all=PIECES.flatMap((p,i)=>this.open(i)&&(!only||only(i))&&!this.pairs.some(q=>q!==me&&q.piece===i)?[{i,c:standSpot(p)}]:[]).sort((a,b)=>gap(a.c,near)-gap(b.c,near));
  // The nearest one to the player is the player's, as long as they are on foot and want it.
  if(me!==this.my&&!this.s.aboard&&this.my.job==='idle'&&this.idleFoot<=STANDING&&all.length){const y=[...all].sort((a,b)=>gap(a.c,this.me)-gap(b.c,this.me)).find(o=>this.stillageFor(PIECES[o.i].kind,o.c.x));if(y&&(gap(y.c,this.me)<2.2||this.s.mine<GUESS.hands&&gap(y.c,this.me)<9)){const beside=this.takeOf(y.i);/* and room beside it for them and their mate to lift, as long as they are at it */all=all.filter(o=>o!==y&&!overlaps(this.takeOf(o.i),beside));}}
  let best:{piece:number;to:number;index:number;path:Pt[];area:Box[]}|null=null,least=Infinity;const theirs=me===this.my?null:this.spoken(me);
  for(const {i,c} of all){const t=this.stillageFor(PIECES[i].kind,c.x);if(!t)continue;const w=this.way(i,t.to,t.index);if(!this.clearOf(me,w.take))continue;const c2={piece:i,...t,path:w.path,area:w.take};if(!theirs)return c2;
   // One they can walk straight out with, sooner than one a step nearer that they would stand and wait at.
   const cost=gap(c,near)+(theirs.some(b=>[...w.take,...w.area].some(a=>overlaps(a,b)))?CROSSED:0)+(this.hold2(i).some(q=>this.stoodAt(q))?CROSSED*2:0);if(cost<least){least=cost;best=c2;}}return best;
 }
 /** Stood at one that is shut in: off to another that is not, if there is one. */
 private another(p:Pair){p.waited=0;const theirs=this.spoken(p),c=this.choose(p,p.who[0],i=>{if(i===p.piece||gap(standSpot(PIECES[i]),p.who[0])>CROSSED)return false;const t=this.stillageFor(PIECES[i].kind,standSpot(PIECES[i]).x);if(!t)return false;const w=this.way(i,t.to,t.index);return !theirs.some(b=>[...w.take,...w.area].some(a=>overlaps(a,b)));});if(!c)return false;this.release(p);this.setOff(p,c);return true;}
 /** The player on foot, too near for anybody else to stand there. */
 private stoodAt(q:Pt){return !this.s.aboard&&this.my.job==='idle'&&!this.dodge.has(this.me)&&gap(this.me,q)<.9;}
 /** All the ground the others have, or are about to want for the piece they are walking up to. */
 private spoken(me:Pair):Box[]{return [...this.promised(),...this.pairs.flatMap(q=>q===me?[]:[...q.area,...q.last,...q.job==='fetch'&&q!==this.my?this.way(q.piece,q.to,q.index).area:[]])];}
 /** Somebody, or what they carry, on the ground these two are about to back out over. */
 private behindTake(p:Pair){const c=p.c,z1=frontOf(PIECES[p.piece].row)-.78,b=rect(c.x,z1-.25,END+.35,.95);return this.pairs.some(q=>q!==p&&q.job!=='idle'&&(q.who.some(w=>overlaps(b,rect(w.x,w.z,BODY,BODY)))||['carry','put'].includes(q.job)&&q.piece>=0&&overlaps(b,rect(q.c.x,q.c.z,LONG/2,DEEP[PIECES[q.piece].kind]))));}
 /** Where the two of them stand to take hold: in front, facing it. */
 hold2(i:number):readonly [Pt,Pt]{const p=PIECES[i],x=standSpot(p).x,z=frontOf(p.row)-.42;return [{x:x-.62,z},{x:x+.62,z}];}
 /** The only way just now is right round the houses, because somebody is carrying across the short one: they will be by in a moment, so wait that moment. */
 private roundabout(p:Pair,w:StageWalk,to:Pt){let n=0,a:Pt=w;for(const b of w.route??[]){n+=gap(a,b);a=b;}if(n<gap(w,to)*1.4+2||(p.tries??0)>12)return false;w.stop();return true;}
 /** How long till each of them looks for a way to their piece again. */private readonly looked=new Map<StageWalk,number>();
 private setOff(p:Pair,c:NonNullable<ReturnType<EndJob['choose']>>){Object.assign(p,{piece:c.piece,to:c.to,index:c.index,path:c.path,area:c.area,job:'fetch',t:0,stuck:0,asked:0,first:false,tries:0});if(p===this.my)this.holding=0;const [a,b]=this.hold2(c.piece),k=gap(p.who[0],a)+gap(p.who[1],b)<=gap(p.who[0],b)+gap(p.who[1],a);p.side=k?-1:1;for(const w of p.who)w.stop();}
 /** seconds the player and their mate have had hold of a piece and could not go */private holding=0;
 private walkTo(w:StageWalk,to:Pt,face:Pt|null,p?:Pair){if(w.busy)return true;const ok=w.goTo(to,face,this.around(w,p));return ok;}
 /** One lift from start to finish; `auto` walks the carrying part too. */
 private lift(dt:number,p:Pair,auto:boolean){
  /* load up, feet still: they look behind them, and let whoever is going by get by before they back out with it */if(p.job==='take'&&p.t>=TIME.take*LIFTED&&p.t-dt<TIME.take*LIFTED&&(p.held??0)<LOOK&&this.behindTake(p)){p.held=(p.held??0)+dt;return;}
  p.t+=dt;if(p.job!=='take')p.held=0;const s=this.s,piece=PIECES[p.piece],from=piece?standSpot(piece):null,l=p.to>=0?s.stillages[p.to]:null;
  if(p.job==='fetch'&&from){
   const spots=this.hold2(p.piece),order=p.side<0?spots:[spots[1],spots[0]];let there=0;const lost=(i:number)=>!p.who[i].route||p.who[i].arrived&&gap(p.who[i],order[i])>=.07;
   p.who.forEach((w,i)=>{if(this.dodging(w,dt))return;const q=order[i],on=gap(w,q)<.07;const wait=(this.looked.get(w)??0)-dt;this.looked.set(w,wait);if(lost(i)&&wait<=0){/* two people who both step the same way, and back again: after a few goes one stands still and lets the other by, the player's mate first */this.looked.set(w,(p.tries=(p.tries??0)+1)>2&&this.pairs.some(o=>o!==p&&o.job==='fetch'&&o.who.some(k=>gap(k,w)<1))?.3+.6*this.pairs.indexOf(p):.3);if(!w.goTo(q,{x:q.x,z:q.z+1},this.avoid(w))||this.roundabout(p,w,q)){/* no way there: the other one may be stood in it, so it is their turn to look */if(!i&&lost(1))this.looked.set(p.who[1],0);if(p!==this.my&&this.stoodAt(q)){/* the player is stood right where one of them has to take hold: another piece, or they are asked to step aside */if(this.idleFoot>2.5){p.want=this.hold2(p.piece).map(o=>rect(o.x,o.z,.5,.5));this.askPlayer(p);}else p.t=99;}}}w.step(dt,{x:0,z:0},w.route?.length?this.avoid(w):this.around(w),.9);if(on&&w.arrived&&w.facing)there++;});
   if(p.t>90){this.release(p);p.rest=1;return;}
   if(there===2){const theirs=p===this.my?[]:this.promised(),w=[0,1].map(k=>this.way(p.piece,p.to,p.index,k)).find(q=>(p===this.my?this.inTime(p,[...q.area,...q.last]):this.clearOf(p,q.take)&&(this.clearOf(p,q.area)||this.inTime(p,[...q.area,...q.last],0,1.2))&&/* nor across the last bit in for somebody who is carrying already: they would stand in front of it and wait */!this.pairs.some(o=>o!==p&&o.last.some(b=>q.area.some(a=>overlaps(a,b))))&&this.inTime(p,[...q.area,...q.last],q.area.length))&&!theirs.some(b=>[...q.take,...q.area].some(a=>overlaps(a,b)))&&this.empty(p,[...q.take,...q.area]));if(!w){p.want=this.way(p.piece,p.to,p.index).area;if(p!==this.my&&(p.waited=(p.waited??0)+dt)>PATIENCE&&this.another(p))return;/* never just silence: why they are stood there with their hands on it */if(p===this.my&&(this.holding+=dt)>.8){this.deny('Let them get by with that one first.');/* Stood on it with nothing in their hands yet: that lift can wait. */for(const q of this.pairs)if(q!==p&&q.job==='fetch'&&!this.empty(p,p.want)&&q.who.some(w=>[...p.area,...p.want].some(a=>overlaps(a,rect(w.x,w.z,.28,.28))))){this.release(q);q.rest=2;}}/* The player is stood right there, with nothing in hand: it is theirs. */if(p!==this.my&&!s.aboard&&this.my.job==='idle'&&[...p.area,...p.want].some(b=>this.my.who.some(w=>overlaps(b,rect(w.x,w.z,.28,.28))))){p.stuck-=dt;if(this.idleFoot>2.5){p.c={x:from.x,z:frontOf(piece.row)-.42};this.makeWay(p);}else if(p.stuck<-2.5){this.release(p);p.rest=2;}}return;}p.want=[];p.waited=0;if(p===this.my){this.holding=0;for(const q of this.pairs)if(q!==p&&q.last.some(b=>[...w.area,...w.last].some(a=>overlaps(a,b))))q.first=true;}p.turn=++this.turns;p.path=w.path;p.area=[...w.take,...w.area];p.last=w.last;p.job='take';p.t=0;p.y=from.y;p.c={x:from.x,z:from.z};for(const w of p.who)w.stop();s.stand[p.piece]=false;this.say('take','',p.c);}
   return;
  }
  const K:Kind=piece?.kind??'seats';
  if(p.job==='take'&&from){
   // Up off where it stands with both feet still, then drawn straight out towards them, then one steps round to each end: nobody walks while they are crouched, or their knees go in the floor.
   const u=p.t/TIME.take,pull=ease((u-LIFTED)/.28),round=ease((u-.52)/.48),z1=frontOf(piece.row)-.78,off=({seats:.7,decks:.92,frame:.5} as const)[piece.kind],off0=from.z-(frontOf(piece.row)-.42);p.c={x:from.x,z:from.z+(z1-from.z)*pull};/* one off a higher row comes down once it is clear of the stand */p.y=from.y+(HELD[K]-from.y)*ease(HELD[K]>from.y?(u-.04)/(LIFTED-.04):(u-.5)/.45);
   p.who.forEach((w,i)=>{const e=i?-p.side:p.side,r=Math.max(0,round),back=off0+(off-off0)*Math.min(1,pull*1.3);w.x=p.c.x+e*(.62+(END-.62)*ease(Math.min(1,r*1.5)));w.z=p.c.z-back*(1-ease(Math.max(0,r*1.6-.6)));w.heading=wrapAngle(r>0?-e*Math.PI/2*r:0);});
   if(p.t>=TIME.take){p.job='carry';p.t=0;p.vx=p.vz=p.pace=0;p.path=p.path.slice(1);}return;
  }
  if(p.job==='carry'&&l){
   const goal={x:l.x,z:l.z+stackSpot(l.kind,p.index).z};
   if(auto&&!p.give){const o=this.heldBy(p);if(o)this.giveWay(p,goal,o);}
   if(auto&&this.giving(p,dt)){this.formUp(dt,p,goal);return;}
   if(auto){this.goIn(p);/* over a corner in their stride */while(p.path.length>1&&gap(p.c,p.path[0])<Math.max(.05,(p.pace??0)*dt+.02))p.path.shift();const q=p.path[0]??goal,d=gap(p.c,q);if(d<.05){p.path.shift();if(!p.path.length){p.job='put';p.t=p.stuck=0;p.area=p.area.slice(-3);}}else{const v=p.pace=Math.min(this.paceFor(p,d),(p.pace??0)+2.2*dt),to={x:p.c.x+(q.x-p.c.x)/d*Math.min(d,v*dt),z:p.c.z+(q.z-p.c.z)/d*Math.min(d,v*dt)};if(p.path.length<2&&p.last.length){p.pace=0;if((p.first||this.clearOf(p,p.last)||p.stuck>(this.my.job==='take'?0:2.5)&&this.before(p,goal))&&this.empty(p,p.last)){p.area=[...p.area,...p.last];p.last=[];p.stuck=0;}else{p.stuck+=dt;/* the player stood right where it has to go in */if(p.stuck>1.4&&!s.aboard&&this.my.job==='idle'&&gap(this.me,p.c)<2.4&&p.last.some(b=>overlaps(b,rect(this.me.x,this.me.z,.28,.28)))){this.mindOut(p,q);this.formUp(dt,p,goal);return;}if(p.stuck>3&&(this.clearOf(p,p.last)||this.onTheirWay===p))this.makeWay(p);if(p.stuck>6)this.giveWay(p,goal);this.formUp(dt,p,goal);return;}}
   /* across the way of a lift that set off before them: they wait at the edge of it till that one is by, however long it is held up */if(this.behindThem(p,to)){p.pace=0;this.formUp(dt,p,goal);return;}
   if(this.fits(p,to)){p.c=to;if(p.stuck>=0&&gap(this.me,p.c)>2.4)p.asked=0;/* a millimetre won against somebody leaning the other way is not walking: they are still held up, and say so */if((p.pace??0)>.15)p.stuck=0;p.area=p.area.filter(a=>a.z<p.c.z+.75||Math.abs(a.x-p.c.x)<.3&&a.z<p.c.z+1);/* what they have walked over already is anybody's again */if(!p.give)while(p.area.length>1&&p.path.length&&gap(p.area[1],p.c)<=gap(p.area[0],p.c))p.area.shift();}else{p.pace=0;p.stuck+=dt;if(p.stuck>3)this.makeWay(p);/* shut in against somebody who cannot get out past them: a step back with it, and in again */if(p.stuck>4){const w=this.people().filter(w=>!p.who.includes(w)).sort((a,b)=>gap(a,p.c)-gap(b,p.c))[0];if(w&&gap(w,p.c)<2.4&&this.goRound(p,q,w)){this.formUp(dt,p,goal);return;}}if(p.stuck>1.2&&this.giveWay(p,goal)){this.formUp(dt,p,goal);return;}if(p.stuck>1.4&&!s.aboard&&gap(this.me,p.c)<2.4)this.mindOut(p,q);}}}
   this.formUp(dt,p,goal);return;
  }
  if(p.job==='put'&&l){
   const at0=stackSpot(l.kind,p.index),goal={x:l.x,z:l.z+at0.z},u=ease(p.t/TIME.put),off=gap(goal,p.c),k=off?Math.min(1-Math.exp(-dt*7),CARRY_PACE*dt/off):1,to={x:p.c.x+(goal.x-p.c.x)*k,z:p.c.z+(goal.z-p.c.z)*k};/* somebody is still stood close behind: not back into them, they get a moment to step off */if(off>.02&&p.stuck<4&&!this.fits(p,to)){p.t-=dt;p.stuck+=dt;this.makeWay(p);this.formUp(dt,p,goal,false);return;}p.c=u>=1?goal:to;this.formUp(dt,p,goal,false);p.y+=(l.y+at0.y-p.y)*Math.min(1,dt*6);
   if(p.t>=TIME.put){p.y=l.y+at0.y;l.pieces.push(p.piece);p.piece=-1;this.say('put','',p.c);p.t=0;if(l.pieces.length>=GUESS.cap[l.kind]||!s.stand.some((on,i)=>on&&PIECES[i].kind===l.kind)&&!this.pairs.some(q=>q!==p&&q.piece>=0&&PIECES[q.piece].kind===l.kind)){p.job='strap';this.say('strap');}else this.release(p);}
   return;
  }
  if(p.job==='strap'&&l){if(p.t>=TIME.strap){l.strapped=true;this.say('strapped',p===this.my||this.s.aboard?'Strapped. That one’s ready to go.':'',l);this.release(p);}return;}
 }
 private turns=0;
 private behindThem(p:Pair,to:Pt){const on=(c:Pt)=>rect(c.x,c.z,END+.28,.46),now=on(p.c),next=on(to);return this.pairs.some(o=>o!==p&&o!==this.my&&['take','carry','put'].includes(o.job)&&(o.turn??0)<(p.turn??0)&&[...o.area,...o.last].some(a=>overlaps(a,next)&&!overlaps(a,now)));}
 /** How fast they walk with it: round a corner without stopping at it, and slowing only for where they really stop. */
 private paceFor(p:Pair,d:number){
  let v=CARRY_PACE,far=d,from:Pt=p.c;const path=p.path;for(let k=0;k<path.length;k++){const at=path[k],on=path[k+1],end=!on||k===path.length-2&&p.last.length>0;let most=0;
   if(!end&&on){const a=Math.atan2(at.x-from.x,at.z-from.z),b=Math.atan2(on.x-at.x,on.z-at.z);most=CARRY_PACE*clamp(1.15-Math.abs(wrapAngle(b-a))*.5,.45,1);far+=0;}v=Math.min(v,Math.sqrt(most*most+2*1.6*far)+(end?.08:0));if(end)break;from=at;far+=gap(at,on!);}return v;
 }
 /** The last bit in is free already: theirs now, so there is nothing to stop for in front of it. */
 private goIn(p:Pair){if(p.last.length&&p.path.length===2&&gap(p.c,p.path[0])<.8&&this.clearOf(p,p.last)&&this.empty(p,p.last)){p.area=[...p.area,...p.last];p.last=[];}}
 private release(p:Pair){p.job='idle';p.to=-1;p.piece=-1;p.path=[];p.area=[];p.last=[];p.want=[];p.give=null;p.t=0;p.rest=0;p.stuck=0;this.looked.delete(p.who[0]);this.looked.delete(p.who[1]);}
 /** One at each end, facing the piece, stepping with it. */
 private formUp(dt:number,p:Pair,goal:Pt,lift=true){p.who.forEach((w,i)=>{const e=i?-p.side:p.side;w.x=p.c.x+e*END;w.z=p.c.z;w.heading=wrapAngle(-e*Math.PI/2);});if(!lift)return;const l=this.s.stillages[p.to],kind=PIECES[p.piece].kind,near=ease(1-(Math.hypot((p.c.x-goal.x)*.6,Math.max(0,p.c.z-goal.z))-.6)/1.1),over=stackSpot(kind,p.index).y+.07,y=HELD[kind]+Math.max(0,over-HELD[kind])*near;p.y+=(y-p.y)*Math.min(1,dt*5);}
 /** Is there room for two people and what they are carrying? */
 fits(p:Pair,c:Pt):boolean{
  const mine=this.around(null,p).filter(o=>Math.abs(o.x-c.x)<4+o.halfX&&Math.abs(o.z-c.z)<4+o.halfZ);for(const e of [-1,1])if(!pedestrianClear({x:c.x+e*END,z:c.z},mine,.24)&&(pedestrianClear({x:p.c.x+e*END,z:p.c.z},mine,.24)||mine.some(o=>o.id==='somebody'&&closer({x:p.c.x+e*END,z:p.c.z},{x:c.x+e*END,z:c.z},o)&&!pedestrianClear({x:c.x+e*END,z:c.z},[o],.24))))return false;
  const deep=DEEP[PIECES[p.piece].kind]+.05,b=rect(c.x,c.z,LONG/2,deep),was=rect(p.c.x,p.c.z,LONG/2,deep);return !mine.some(o=>{if(o.id==='a stillage')return false;/* somebody behind them, off the end of it with room to spare, and they come no nearer: that is only the margin round a person, and two lifts could stand there for good over it */if(o.id==='somebody'&&Math.abs(o.z-c.z)>deep&&Math.abs(o.z-c.z)>=Math.abs(o.z-p.c.z)-1e-4&&Math.abs(o.x-c.x)>LONG/2+.22)return false;const q={x:o.x,z:o.z,hx:o.halfX+(o.id==='somebody'?.05:0),hz:o.halfZ,yaw:o.yaw??0};return overlaps(b,q)&&(!overlaps(was,q)||o.id==='somebody'&&closer(p.c,c,o)&&!/* alongside them, clear of their back, and getting no nearer to it: on past them */(Math.abs(o.z-c.z)>=Math.abs(o.z-p.c.z)-1e-4&&Math.abs(o.z-c.z)>deep+.2));});
 }
 /** People stepping out of the way of a lift that cannot get by, and for how much longer. */
 private readonly dodge=new Map<StageWalk,number>();
 private dodging(w:StageWalk,dt:number){const t=this.dodge.get(w);if(t===undefined)return false;if(t<=0){this.dodge.delete(w);w.stop();return false;}this.dodge.set(w,t-dt);w.step(dt,{x:0,z:0},this.around(w),.9);return true;}
 /** Nobody stands by, or walks past, right against a machine the player is turning: its tail swings out. They step off, let it round, and carry on. */
 private keepOff(){
  if(!this.s.aboard)return;const p=this.motion.pose,a=axle(p),here=standing(p,this.motion.carrying),hot=boxes(here,SHAPE,.5),far=boxes(here,SHAPE,1);
  for(const {who} of this.pairs.filter(q=>q.job==='idle'||q.job==='fetch')){for(const w of who){if(w===this.me||this.dodge.has(w)||gap(w,a)>4.5||!hot.some(b=>overlaps(b,rect(w.x,w.z,.24,.24))))continue;
   const solids=this.around(w,undefined,.02),to:Pt[]=[];for(const d of [.9,1.4,2,2.8])for(let k=0;k<16;k++)to.push({x:w.x+Math.sin(k*.3927)*d,z:w.z+Math.cos(k*.3927)*d});
   for(const o of to)if(!far.some(b=>overlaps(b,rect(o.x,o.z,.24,.24)))&&!this.pairs.some(k=>[...k.area,...k.last].some(b=>overlaps(b,rect(o.x,o.z,.34,.34))))&&pedestrianClear(o,solids)&&w.goTo(o,p,solids)){this.dodge.set(w,gap(o,w)/1.6+1.2);break;}}}
 }
 /** The player and their mate, on the way they still have to go. */
 private playersWay():Box[]{const m=this.my,l=this.s.stillages[m.to];if(m.job!=='carry'||!l)return [];const g={x:l.x,z:l.z+stackSpot(l.kind,m.index).z},n=Math.max(1,Math.ceil(gap(m.c,g)/.4));return Array.from({length:n+1},(_,k)=>rect(m.c.x+(g.x-m.c.x)*k/n,m.c.z+(g.z-m.c.z)*k/n,END+.3,.5));}
 /** Can they walk that with it? Looked at as finely as it is walked, or they would set off on a way that stops them at the first step. */
 private canWalk(p:Pair,a:Pt,b:Pt){const n=Math.max(1,Math.ceil(gap(a,b)/.03));for(let i=1;i<=n;i++)if(!this.fits(p,{x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;return true;}
 /** Whose ground has to be kept off when stepping back: not that of a pair who set off later, they wait for this one. */
 private ahead(p:Pair){return this.pairs.filter(q=>q!==p&&(q===this.my||q.job!=='carry'||(q.turn??0)<(p.turn??0)));}
 private wayOf(m:Pair):Box[]{return m===this.my?this.playersWay():m.job==='carry'?[...m.area,...m.last]:[];}
 /** The lift that set off before this one, and is held up by it. */
 private heldBy(p:Pair){return this.pairs.find(o=>o!==p&&o!==this.my&&o.job==='carry'&&!o.give&&o.stuck>2&&(o.turn??0)<(p.turn??0)&&gap(o.c,p.c)<END*2+1.4);}
 /** Two lifts head on: the crew step back with theirs, the player goes first. */
 private giveWay(p:Pair,goal:Pt,m=this.my):boolean{
  if(p.give||m===this.my&&this.s.aboard||m.job!=='carry'||gap(m.c,p.c)>END*2+1.4)return false;const way=this.wayOf(m),others=this.ahead(p).filter(q=>q!==m).flatMap(q=>[...q.area,...q.last]);
  for(const d of [.8,1.3,1.9,2.6,3.4])for(let k=0;k<12;k++){
   const at={x:p.c.x+Math.sin(k*.5236)*d,z:p.c.z+Math.cos(k*.5236)*d},room=rect(at.x,at.z,END+.28,.46);if(!this.inside(at)||[...way,...others].some(b=>overlaps(b,room)))continue;
   if(!this.canWalk(p,p.c,at))continue;
   p.give={at,t:12,to:m};/* and back the way they came, not over the corner of anything */p.path=[{...p.c},...p.path.length?p.path:[goal]];const ground=rect((p.c.x+at.x)/2,(p.c.z+at.z)/2,END+.28+Math.abs(at.x-p.c.x)/2,.46+Math.abs(at.z-p.c.z)/2);p.area=[...p.area.filter(a=>a!==p.gave),ground];p.gave=ground;p.stuck=0;return true;}
  return false;
 }
 /** The player is asked to mind out. Asked twice, and still leaning on them: then it is the two with the piece who go round. */
 private mindOut(p:Pair,on:Pt){this.askPlayer(p);p.stuck=-3;this.say('no','Mind out, let them by with that.');if((p.asked=(p.asked??0)+1)>1&&this.goRound(p,on))p.asked=0;}
 /** Off to one side of somebody who will not move, from where the way on is clear; or a step back, so that they can walk by. */
 private goRound(p:Pair,on:Pt,who:StageWalk=this.me):boolean{
  const others=this.ahead(p).flatMap(q=>[...q.area,...q.last]),clear=(a:Pt,b:Pt)=>this.canWalk(p,a,b);
  /* the ground the player is making for: a step back along that lets nobody by */const line=[.4,.9,1.4,1.9,2.4,2.9].map(d=>rect(who.x+Math.sin(who.heading)*d,who.z+Math.cos(who.heading)*d,.3,.3));
  /* on to their next corner, or straight to the one after when somebody is stood on that one */const next=[on,...p.path[0]===on?p.path.slice(1,2):[]];
  for(const past of [0,1,-1].filter(i=>i<next.length))for(const d of [.5,.9,1.4,2,2.6])for(let k=0;k<12;k++){
   const at={x:p.c.x+Math.sin(k*.5236)*d,z:p.c.z+Math.cos(k*.5236)*d},room=rect(at.x,at.z,END+.28,.46);if(!this.inside(at)||others.some(b=>overlaps(b,room))||!clear(p.c,at)||(past>=0?!clear(at,next[past]):line.some(b=>overlaps(b,room))))continue;
   p.give={at,t:6};/* a plain step back: in again the way they came, not over a corner */if(past>0)p.path=p.path.slice(past);if(past<0)p.path=[{...p.c},...p.path.length?p.path:[on]];const ground=rect((p.c.x+at.x)/2,(p.c.z+at.z)/2,END+.28+Math.abs(at.x-p.c.x)/2,.46+Math.abs(at.z-p.c.z)/2);p.area=[...p.area.filter(a=>a!==p.gave),ground];p.gave=ground;p.stuck=0;return true;}
  return false;
 }
 private giving(p:Pair,dt:number):boolean{
  const g=p.give;if(!g)return false;g.t-=dt;const d=gap(p.c,g.at),q=p.path[0]??p.c,ahead=rect((p.c.x+q.x)/2,(p.c.z+q.z)/2,END+.28+Math.abs(q.x-p.c.x)/2,.5+Math.abs(q.z-p.c.z)/2);
  if(g.t<=0||d<.05&&!this.wayOf(g.to??this.my).some(b=>overlaps(b,ahead))){p.give=null;p.stuck=0;/* straight on from here if that is clear, not back to where they were first */if(p.path.length>2&&this.canWalk(p,p.c,p.path[1]))p.path.shift();return false;}
  if(d>=.05){const v=Math.min(CARRY_PACE*.6,Math.sqrt(2*1.6*d)+.08),to={x:p.c.x+(g.at.x-p.c.x)/d*Math.min(d,v*dt),z:p.c.z+(g.at.z-p.c.z)/d*Math.min(d,v*dt)};if(this.fits(p,to))p.c=to;}
  return true;
 }
 /** the ground in front of the piece the player is about to lift */private myTake:Box|null=null;
 /** seconds the player has stood without touching the stick */private idleFoot=0;/** seconds the crew go before the player: told to let them by, so nobody holds the player's way for them */private after=0;private asked:Pair|null=null;
 /** The lift that cannot get by because the player is stood, empty handed, where it has to go. */
 get onTheirWay():Pair|null{
  if(this.s.aboard||this.my.job!=='idle')return null;const b=rect(this.me.x,this.me.z,.3,.3),on=(a:readonly Box[])=>a.some(q=>overlaps(q,b));
  return this.pairs.find(p=>p!==this.my&&(p.job==='carry'&&p.stuck>1.2&&(on(p.area)||on(p.last))||p.job==='fetch'&&(this.idleFoot>2.5||this.after>0)&&p.want.length>0&&(on(p.area)||on(p.want))))??null;
 }
 /** They are asked first. If they only stand there they step aside, like anybody else would; the stick takes over at once. */
 private askPlayer(p:Pair){
  if(this.onTheirWay!==p)return;if(this.asked!==p){this.asked=p;this.say('no','Mind out, let them by with that.');}
  const w=this.me;if(this.idleFoot<4||this.dodge.has(w))return;const on=[...p.area,...p.last,...p.want],solids=this.around(w),busy=this.pairs.flatMap(q=>q===p?[]:[...q.area,...q.last]);
  for(const strict of [true,false])for(const r of [1,1.6,2.3,3.2,4.2])for(let a=0;a<16;a++){const o={x:w.x+Math.sin(a*.3927)*r,z:w.z+Math.cos(a*.3927)*r},b=rect(o.x,o.z,.34,.34);if(on.some(q=>overlaps(q,b))||strict&&busy.some(q=>overlaps(q,b))||!pedestrianClear(o,solids)||!w.goTo(o,p.job==='carry'?p.c:{x:o.x,z:o.z+1},solids))continue;this.dodge.set(w,gap(o,w)/1.1+2.5);return;}
 }
 private makeWay(p:Pair){
  this.askPlayer(p);
  const on=[...p.area,...p.last,...p.want,rect(p.c.x,p.c.z,END+.4,.8)];for(const q of this.pairs){if(q===p||q.job!=='idle'&&q.job!=='fetch')continue;for(const w of q.who){if(w===this.me||this.dodge.has(w)||gap(w,p.c)>3.4||!on.some(a=>overlaps(a,rect(w.x,w.z,.3,.3))))continue;
   const solids=this.around(w),to:Pt[]=[];for(const r of [1,1.6,2.3,3.2])for(let a=0;a<12;a++)to.push({x:w.x+Math.sin(a*.5236)*r,z:w.z+Math.cos(a*.5236)*r});
   for(const o of to)if(pedestrianClear(o,solids)&&!on.some(a=>overlaps(a,rect(o.x,o.z,.34,.34)))&&w.goTo(o,p.c,solids)){this.dodge.set(w,gap(o,w)/1.1+2.5);break;}}}
 }
 /** Nothing left for them to take down. Nobody hangs about in the middle of the forklifts: off up the side of the floor to the other end, side by side. */
 private walkOff(dt:number,p:Pair){
  const n=this.pairs.indexOf(p);p.off??=WAY_OFF.map(q=>({...q}));p.who.forEach((w,i)=>{if(this.dodging(w,dt))return;const k=this.legs.get(w)??0,q=WAY_OFF[k],to=q&&{x:q.x+(k?(i-.5)*1.1+(n-1.5)*2.6:0),z:q.z+(k?0:(i-.5)*1.1)+(k>1?n*3:0)};
   if(to&&(gap(w,to)<.4||k===0&&w.x<to.x)){this.legs.set(w,k+1);w.stop();}else if(to&&!w.busy&&(p.stuck-=dt)<=0){p.stuck=.4;/* well clear of the forklifts, or as clear as they can if one has come in right beside them */if(!w.goTo(to,{x:to.x,z:to.z-1},this.avoid(w,undefined,.5)))w.goTo(to,{x:to.x,z:to.z-1},this.around(w));}
   w.step(dt,{x:0,z:0},w.busy?this.avoid(w):this.around(w),OFF_PACE);});
 }
 /** How far along that each of them is. */private readonly legs=new Map<StageWalk,number>();
 private crew(dt:number,p:Pair){
  p.rest-=dt;if(p.job!=='idle'){this.lift(dt,p,true);return;}
  if(!this.left){this.walkOff(dt,p);return;}
  if(p.rest<=0){p.rest=Math.max(-9,p.rest);const c=this.choose(p,p.who[0]);if(c){this.setOff(p,c);return;}}
  this.idle(dt,p.who,p);
 }
 /** Is this somewhere a lift or a forklift is about to want? */
 inWay(q:Pt,p:Pair|null){return !!this.myTake&&p!==this.my&&overlaps(this.myTake,rect(q.x,q.z,.3,.3))||this.pairs.some(o=>o!==p&&[...o.area,...o.last,...o.want].some(b=>overlaps(b,rect(q.x,q.z,.3,.3))))||[...this.machines.flatMap(m=>m.drive?.owned()??[]),...this.plan?.owned()??[]].some(m=>gap(m,q)<4&&boxes(m,SHAPE,.5).some(b=>overlaps(b,rect(q.x,q.z,.1,.1))))||q.z<SPOT_Z+CARGO.hz+.3&&q.z>SPOT_Z-CARGO.hz-3;}
 /** Somewhere clear to wait, out at the ends of the stand. */
 aside(w:StageWalk,p:Pair|null):Pt|null{const solids=this.around(w),n=this.pairs.findIndex(q=>q===p),i=p?.who[1]===w||w===this.mate?1:0,homes:Pt[]=[];for(const x of [8.6,-8.6,11,-11,0])for(const z of [2.2,3.4,5])homes.push({x:x+(i-.5)*.9,z:z+(n>1?0:.2)});return homes.filter(q=>!this.inWay(q,p)&&pedestrianClear(q,solids)).sort((a,b)=>gap(a,w)-gap(b,w))[0]??null;}
 /** Nobody stands in anybody's way, or in front of a machine. */
 private idle(dt:number,who:readonly StageWalk[],p:Pair|null){
  for(const w of who){if(this.dodging(w,dt))continue;if(!w.busy&&this.inWay(w,p)){const to=this.aside(w,p);if(to)w.goTo(to,{x:0,z:FRONT+2},this.avoid(w));}w.step(dt,{x:0,z:0},w.route?.length?this.avoid(w):this.around(w),.9);}
 }
 // ---- the player on foot -------------------------------------------------------------
 steps(){const p=this.motion.pose;return [at(p,1.12,.15),at(p,-1.12,.15)];}
 /** The piece in front of the player, if they and their mate could have it now. */
 nearPiece():number{let best=-1,least=1.5;PIECES.forEach((_,i)=>{if(!this.open(i)||this.pairs.some(q=>q!==this.my&&q.piece===i))return;const d=Math.min(...this.hold2(i).map(q=>gap(q,this.me)));if(d<least){least=d;best=i;}});return best;}
 /** How far the piece in the player's hands is from its place. */
 get miss():Pt|null{const p=this.my;if(p.job!=='carry')return null;const l=this.s.stillages[p.to],q=stackSpot(l.kind,p.index);return {x:p.c.x-l.x,z:p.c.z-l.z-q.z};}
 /** the ground the player's own lift is on */private here:Box|null=null;
 private mine(dt:number,input:JobInput){
  const p=this.my;p.rest-=dt;if(this.s.aboard){this.mateAlone(dt);return;}
  if(p.job==='carry'){
   let {x,z}=input.want??{x:0,z:0};const n=Math.hypot(x,z);if(n>1){x/=n;z/=n;}const k=Math.min(1,dt*6);p.vx+=(x*CARRY_PACE*1.12-p.vx)*k;p.vz+=(z*CARRY_PACE*1.12-p.vz)*k;if(n<.05&&Math.hypot(p.vx,p.vz)<.04)p.vx=p.vz=0;
   const from=p.c.z,to={x:p.c.x+p.vx*dt,z:p.c.z+p.vz*dt};if(this.fits(p,to)&&this.inside(to))p.c=to;else if(this.fits(p,{x:to.x,z:p.c.z})&&this.inside({x:to.x,z:p.c.z})){p.c={x:to.x,z:p.c.z};p.vz=0;}else if(this.fits(p,{x:p.c.x,z:to.z})&&this.inside({x:p.c.x,z:to.z})){p.c={x:p.c.x,z:to.z};p.vx=0;}else p.vx=p.vz=0;
   if(z<-.5&&p.c.z>from-1e-6){// Caught on the corner of the stillage they are bringing it to, a hand's width out of line: across a bit, and on.
    const l=this.s.stillages[p.to],off=l?l.x-p.c.x:0,by={x:p.c.x+clamp(off,-.4*dt,.4*dt),z:p.c.z};if(Math.abs(off)>.002&&Math.abs(off)<.3&&p.c.z-l.z<2.2&&this.fits(p,by)&&this.inside(by))p.c=by;}
   // Once the start is behind them it is only the ground they are on, and the way on, that others keep off.
   const was=this.here;this.here=rect(p.c.x,p.c.z,END+.32,.7);p.area=[this.here,...p.area.filter(a=>a!==was&&a.z<p.c.z+.3)];this.lift(dt,p,false);return;
  }
  if(p.job!=='idle'){this.lift(dt,p,false);return;}
  const w=input.want??{x:0,z:0},push=Math.hypot(w.x,w.z)>.12;this.after-=dt;this.idleFoot=push||this.me.busy?0:this.idleFoot+dt;if(push)this.dodge.delete(this.me);if(!this.onTheirWay)this.asked=null;
  if(!this.dodging(this.me,dt))this.me.step(dt,w,this.around(this.me));this.mateAlone(dt);
 }
 private inside(c:Pt){return c.z<FRONT+ROWS-.2&&c.z>SPOT_Z-.75&&Math.abs(c.x)<13;}
 /** Nothing left to lift or signal in: the mate goes and gets the bin. */
 private toBin(w:StageWalk,dt:number){if(this.left>0||/* the last load is up and on its way: nobody waits by the bin while there is more to see on to the lorry */this.s.stillages.some(l=>l.at==='floor')||this.s.stillages.filter(l=>l.at==='forks').length>1||this.pairs.some(p=>p.job!=='idle'))return false;if(gap(w,BIN_STAND)>.05){if(!w.busy){this.my.stuck-=dt;if(this.my.stuck<=0){this.my.stuck=.6;w.goTo(BIN_STAND,BIN,this.around(w,undefined,.35));}}if(!w.busy)return false;}w.step(dt,{x:0,z:0},this.around(w),.9);return true;}
 /** the mate has gone off with the bin, and is moved by that */rolling=false;
 get atBin(){return gap(this.mate,BIN_STAND)<.06&&this.mate.facing&&!this.mate.busy;}
 /** The mate: at the other end of the next lift, or out signalling the driver in. */
 private mateAlone(dt:number){
  const w=this.mate,s=this.s;if(this.my.job!=='idle'){if(s.aboard)this.release(this.my);return;}if(!s.aboard&&this.dodging(w,dt))return;
  const see=this.seeing;if(see){if(this.dodging(w,dt)||this.toBin(w,dt))return;const to=this.banks?.at??this.post,d=()=>wrapAngle(Math.atan2(see.pose.x-w.x,see.pose.z-w.z)-w.heading);
   if(to&&gap(w,to)>.12&&!w.busy){this.my.stuck-=dt;if(this.my.stuck<=0){this.my.stuck=.5;w.goTo(to,null,this.around(w,undefined,.35));}}
   // There, or with nowhere to be yet: eyes on the machine they are waiting for.
   if(!w.busy&&this.inWay(w,null)&&!(to&&gap(w,to)<.2)){this.idle(dt,[w],null);return;}const h=w.heading;w.step(dt,{x:0,z:0},this.around(w),.9);if(!w.busy){w.heading=h;w.heading=wrapAngle(h+clamp(d(),-3*dt,3*dt));}return;}
  if(this.toBin(w,dt))return;
  const me=this.me,i=this.nearPiece(),spots=i>=0?this.hold2(i):null,to=spots?[...spots].sort((a,b)=>gap(b,me)-gap(a,me))[0]:{x:me.x+(me.x>0?-1.3:1.3),z:me.z+.3};
  this.my.stuck-=dt;if(!w.busy&&gap(w,to)>(spots?.12:1.6)&&this.my.stuck<=0){this.my.stuck=.4;const q=this.avoid(w);if(me.z>SPOT_Z+CARGO.hz&&pedestrianClear(to,q))w.goTo(to,spots?{x:to.x,z:to.z+1}:me,q);}w.step(dt,{x:0,z:0},this.around(w));if(!w.busy)this.idle(1e-4,[w],null);
 }
 /** Where the banksman wants to be for the load on the player's forks: beside its place, on the side away from the machine. */
 /** The place the load on the player's forks is for: kept to once chosen, unless they make for another. */
 dock=-1;private beside:{n:number;at:Pt}|null=null;
 private docking(l:Stillage):number{
  const free=this.slotsFor(l.kind).filter(i=>!this.taken(slotX(i),ROW_Z,null,false)),off=(i:number)=>Math.abs(slotX(i)-l.x);if(!free.length)return this.dock=-1;
  const best=[...free].sort((a,b)=>off(a)-off(b))[0];if(!free.includes(this.dock)||!this.plan&&l.z<LANE_A-1.2&&off(best)<off(this.dock)-1.2)this.dock=best;return this.dock;
 }
 /** Where the mate is wanted next, before the load is there: nobody waits to be fetched. */post:Pt|null=null;
 /** Whose loads the mate is seeing in: the player's while they are in the cab, and our other machine's while the player only stands and watches. */
 seeing:ForkliftMotion|null=null;
 private signal(){this.seeIn();/* never where another machine has to go in next door */if(this.post&&this.nextDoor(this.post))this.post=LOADER;}
 /** Is another machine going in or out of the row beside that? There is a person's room there or a load's, not both. */
 private nextDoor(q:Pt){return gap(q,LOADER)>.1&&this.machines.some(o=>{if(o.firm!=='ours'||o.motion===this.seeing)return false;const l=o.job==='out'&&o.load<0&&o.target>=0?this.s.stillages[o.target]:null,x=o.job==='run'?slotX(o.to):l?.sorted?l.x:null;return x!==null&&Math.abs(x-q.x)<1.7;});}
 private seeIn(){
  const s=this.s,mine=s.aboard,m=this.machines[0],who=this.seeing=mine?this.motion:this.my.job==='idle'&&this.idleFoot>STANDING?m.motion:null,l=!who?null:mine?this.held:m.load>=0?s.stillages[m.load]:null,k=!who||l?-1:mine?this.looking():m.job==='run'||m.job==='out'?m.target:-1,next=l??(k>=0?s.stillages[k]:null);this.banks=null;
  if(!who){this.post=null;this.dock=-1;this.beside=null;return;}if(!next||!next.pieces.length){this.dock=-1;this.beside=null;/* nothing for the player yet, and our other one is going out to the lorry */if(m.job==='out'){this.post=LOADER;this.seeing=m.motion;if(m.load>=0)this.banks={at:LOADER,mark:{x:LORRY.x,z:LORRY.z,h:Math.PI},lorry:true};}return;}
  if(next.sorted){this.dock=-1;this.beside=null;this.post=LOADER;if(l)this.banks={at:LOADER,mark:{x:LORRY.x,z:LORRY.z,h:Math.PI},lorry:true};return;}
  const p=who.pose,n=mine?this.docking(next):m.to;if(n<0)return;const x=slotX(n);
  // On the side away from the machine, and that side they stay.
  if(this.beside?.n!==n||this.nextDoor(this.beside.at)){const e=p.x>=x?1:-1,at=[-e,e].map(k=>({x:x+k*2.15,z:ROW_Z+CARGO.hz+.55})).find(q=>!this.nextDoor(q)&&pedestrianClear(q,this.around(this.mate,undefined,.05)));if(!at){this.beside=null;return;}this.beside={n,at};}const at=this.beside.at;
  // Only once the lane is ours: nobody walks out in front of somebody else's machine.
  if(this.machines.some(o=>o.motion!==who&&o.drive?.owned().some(k=>gap(k,at)<5&&boxes(k,SHAPE,.5).some(b=>overlaps(b,rect(at.x,at.z,.3,.3))))))return;
  this.post=at;if(l&&gap({x:l.x,z:l.z},{x,z:ROW_Z})<=16)this.banks={at,mark:{x,z:ROW_Z,h:Math.PI}};
 }
 /** Somebody working has been kept waiting by the player: by the machine, or by the player on foot. */
 get inTheWay():'machine'|'foot'|''{if(this.plan)return '';for(const m of this.machines){const d=m.drive;if(d?.by!=='person'||d.held<3)continue;const a=axle(m.motion.pose);if(this.meRect.some(b=>gap(b,a)<5.5))return 'machine';if(!this.s.aboard&&gap(this.me,a)<5)return 'foot';}return '';}
 /** Can the machine be left here? Not in a lane, or in anybody's way. */
 /** Nosed in to a load that is still to go out. */
 private atSorted(l:Stillage){const a=axle(this.motion.pose);return l.at==='floor'&&l.sorted&&Math.abs(a.x-l.x)<1.3&&a.z>l.z&&a.z-l.z<2.4;}
 parkable(){if(this.inTheWay==='machine')return false;const p=this.motion.pose,a=axle(p);return !(this.s.stillages.some(l=>this.atSorted(l))||atLorry(a)||lorryEnd(a)||a.z<-17||a.z<-5.4&&a.z>-9.8)&&!this.machines.some(m=>m.drive?.owned().some(k=>gap(k,a)<6&&boxes(k,SHAPE,.1).some(b=>this.footprint().some(q=>overlaps(q,b)))));}
 ready():Ready|null{
  const m=this.mode,p=this.motion.pose;if(m==='drive')return Math.abs(p.speed)<.06&&!this.motion.carrying&&this.parkable()&&this.steps().some(q=>pedestrianClear(q,this.around(this.me,undefined,0)))?{act:'down',verb:'GET DOWN',label:'give them a hand'}:null;
  if(m==='carry'){const e=this.miss!;return Math.hypot(e.x,e.z)<.5?{act:'set',verb:'SET IT DOWN',label:Math.hypot(e.x,e.z)<.17?'bang on':'near enough'}:null;}
  if(m!=='walk')return null;const i=this.nearPiece();if(i>=0&&this.stillageFor(PIECES[i].kind,0))return {act:'lift',verb:'LIFT',label:({seats:'three seats',decks:'one deck',frame:'the tubes'} as const)[PIECES[i].kind]};
  return this.steps().some(q=>gap(q,this.me)<BESIDE)?{act:'up',verb:'GET IN',label:'forklift'}:null;
 }
 press(){
  const r=this.ready();if(!r)return;const me=this.me,s=this.s;this.idleFoot=0;
  if(r.act==='down'){const q=this.steps().filter(o=>pedestrianClear(o,this.around(me,undefined,0))).sort((a,b)=>b.z-a.z)[0];Object.assign(me,q);me.stop();me.heading=this.motion.pose.heading;s.aboard=false;this.motion.pose.speed=0;this.release(this.my);this.say('down');}
  else if(r.act==='up'){s.aboard=true;me.stop();this.my.rest=0;this.mate.stop();this.say('up',this.ready4run().length?'Full one’s waiting. Forks low and right home.':'');}
  else if(r.act==='lift'){const i=this.nearPiece(),c=this.choose(this.my,me,k=>k===i);if(!c){this.after=4;this.deny('Let them get by with that one first.');return;}me.stop();this.mate.stop();this.setOff(this.my,c);}
  else if(r.act==='set'){const e=this.miss!,good=Math.hypot(e.x,e.z)<.17;s.mine++;if(good)s.clean++;this.my.job='put';this.my.t=this.my.stuck=0;this.my.vx=this.my.vz=0;this.my.area=this.my.area.slice(0,1);this.say('set',good?'Bang on.':'');}
 }
 /** Everything as it stands. What is in hands or on somebody else's forks is counted where it is going. */
 save():EndSave{
  const s=this.s,o:EndSave=JSON.parse(JSON.stringify(s));o.fork=this.motion.save();o.me={x:this.me.x,z:this.me.z};
  for(const p of this.pairs)if(p.piece>=0&&p.to>=0&&!s.stand[p.piece]){const l=o.stillages[p.to];l.pieces.push(p.piece);}
  for(const l of o.stillages)if(l.at==='floor'&&!l.strapped&&l.pieces.length&&(l.pieces.length>=GUESS.cap[l.kind]||!o.stand.some((on,i)=>on&&PIECES[i].kind===l.kind)))l.strapped=true;
  const mine=this.footprint(),clear=(x:number,z:number)=>!mine.some(b=>overlaps(b,rect(x,z,CARGO.hx,CARGO.hz)));
  this.machines.forEach(m=>{if(m.load<0)return;const l=o.stillages[m.load],row=()=>{const n=this.slotsFor(l.kind).find(i=>clear(slotX(i),ROW_Z)&&!o.stillages.some(q=>q!==l&&q.at==='floor'&&Math.abs(q.x-slotX(i))<1.9&&Math.abs(q.z-ROW_Z)<1.8))??m.load;Object.assign(l,{at:'floor',x:slotX(n),y:0,z:ROW_Z,yaw:0});};if(m.job==='out'){const b=bedSlot(m.to);Object.assign(l,{at:'lorry',x:b.x,y:b.y,z:b.z,yaw:0,lorry:s.lorry});}else{row();if(m.job==='run')l.sorted=true;}});
  // Halfway out of the gate counts as gone.
  if(this.lorryGoes==='out'){for(const l of o.stillages)if(l.at==='lorry')l.at='gone';if(o.lorry<LORRIES)o.lorry++;}
  return o;
 }
}
/** The shortest way, straight or on a lock, that touches nothing from start to finish and ends with `room` to spare. Null when there is none, or when nothing is within `near`. */
export function rollClear(p:ForkPose,load:boolean,all:readonly {x:number;z:number;hx:number;hz:number;yaw?:number}[],near:number,room:number,most=4,turns:readonly number[]=[0,.3,-.3,.6,-.6,.9,-.9]):{path:Pt[];reverse:boolean}|null{
 const from=axle(p),solids=all.filter(o=>Math.abs(o.x-from.x)<9+o.hx&&Math.abs(o.z-from.z)<9+o.hz).map(o=>({x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0})),touches=(q:Pt,h:number,by:number)=>{const b=boxes({x:q.x,z:q.z,h,load},SHAPE,by);return solids.some(o=>b.some(k=>overlaps(k,o)));};
 if(!touches(from,p.heading,near))return null;let best:{path:Pt[];reverse:boolean}|null=null,least=most;
 for(const dir of [1,-1])for(const turn of turns){
  let q:Pt={...from},h=p.heading;const path:Pt[]=[{...q}];for(let d=.1;d<least;d+=.1){const f=forward(h);q={x:q.x+f.x*dir*.1,z:q.z+f.z*dir*.1};h-=dir*.1/F25.wheelbase*Math.tan(turn*F25.maxSteer);path.push(q);if(touches(q,h,0))break;if(d>.6&&!touches(q,h,room)){least=d;best={path,reverse:dir<0};break;}}
 }return best;
}
/** On its way, by this floor's rules, with the forks where they ought to be. */
export const setOff=(who:string,steps:readonly AssistStep[],from:ForkPose,load:boolean,name='')=>new Drive(who,forksUp(steps,load),from,load,SHAPE,waits,name);
const closer=(from:Pt,to:Pt,o:Pt)=>gap(to,o)<gap(from,o)-1e-6;
/** The last few metres of a line. */
const tail=(p:readonly Pt[],by:number)=>{let i=p.length-1,d=0;while(i>0&&d<by){d+=gap(p[i],p[i-1]);i--;}return p.slice(i);};
export type Score={stars:number;total:number;tip:number;late:number;lines:{text:string;points:number}[]};
export function score(s:EndSave):Score{
 const late=Math.max(0,Math.round(s.time-GUESS.due)),lines:Score['lines']=[],wait=Math.round(s.short);let total=100;const off=(text:string,n:number)=>{if(n>0){lines.push({text,points:-n});total-=n;}};
 off('Crew had nowhere to put it, '+wait+' s',Math.min(25,Math.floor(wait/4)));off(s.bumps+(s.bumps===1?' bump':' bumps'),Math.min(30,s.bumps*5));off('Stage crew held '+late+' s',Math.min(35,Math.ceil(late/8)));
 if(s.clean){const n=Math.min(15,s.clean*2);lines.push({text:s.clean+(s.clean===1?' lift':' lifts')+' set down bang on',points:n});total+=n;}
 total=Math.max(0,total);return {stars:total>=90?3:total>=65?2:1,total,tip:Math.round(GUESS.tip*clamp(total/110,0,1)),late,lines};
}
