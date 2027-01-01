import {comingAt,stepClear} from '../plant/banksman';
import {F25,ForkliftMotion,at,forward,overlaps,stillageSolids,wrapAngle,type ForkInput,type ForkPose,type ForkliftSave,type Pt,type Solid,type StillagePose} from '../plant/forklift-motion';
import {ease,walkable} from '../changeover/stage-walk';
import {BookedWalk,TICK,TOUCH,ahead,along,clash,depth,disc,lasts,meeting,nearness,wayThere,type Floor,type Later,type Pose,type Trip} from '../plant/book-ahead';
import {pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {SITE_WALK} from '../render/pedestrian-actors';
import {BED_TOP,COLS,END,GUESS,HALF_ROAD,HAND_HEIGHT,LOADS,MAT_CARGO,PALLET_TOP,PITCH,REACH,SITE,THICK,TILES,TRUCK,YARD,needs,rowOf,slotOf,tileSpot} from './mat-plan';
/** The whole matting job with nothing drawn: drive the pallets in, lay outwards
 * from them, join the mats, take the empties home. The screen, the crew who do
 * it for the player, and the tests all play this one copy. */
export const SAVE_KEY='loadout.matting-run.v1';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** A mat's place: nothing there, down but not joined, or joined. */
export type Tile=0|2|3;
export type Load={at:'truck'|'forks'|'down';x:number;y:number;z:number;yaw:number;left:number;/** the empty this one is stacked on, and how it sits there */on?:{k:number;x:number;z:number;yaw:number}};
export type MatSave={v:1;phase:'brief'|'work'|'result';time:number;tiles:Tile[];loads:Load[];fork:ForkliftSave;aboard:boolean;me:Pt;/** seconds the crew stood waiting for mats */short:number;bumps:number;/** laid by the player, and how many of those went straight in */mine:number;clean:number;stars:number;tip:number};
const startFork=():ForkliftSave=>({pose:{x:1.4,z:slotOf(LOADS-1).z,heading:Math.PI/2,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0},hold:{x:0,z:0,yaw:0},carrying:false,trimmed:false});
export function freshSave(keep:{stars:number;tip:number}={stars:0,tip:0}):MatSave{
 return {v:1,phase:'brief',time:0,tiles:Array.from({length:TILES},()=>0 as Tile),loads:Array.from({length:LOADS},(_,k)=>({at:'truck' as const,...slotOf(k),left:GUESS.perLoad})),fork:startFork(),aboard:true,me:{x:-2.6,z:-3},short:0,bumps:0,mine:0,clean:0,stars:keep.stars,tip:keep.tip};
}
/** An empty stacked on another goes wherever that one goes. */
function settleStack(loads:readonly Load[]){for(const l of loads){const o=l.on,b=o&&loads[o.k];if(!o||!b)continue;const p=at({x:b.x,z:b.z,heading:b.yaw},o.x,o.z);l.at=b.at;l.x=p.x;l.y=b.y+PALLET_TOP;l.z=p.z;l.yaw=b.yaw+o.yaw;}}
/** How far a stacked pallet may hang over the one below. GUESS */
const OVERHANG=.1;
const num=(v:unknown,a:number,b:number,d:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const open=(tiles:readonly Tile[],i:number)=>tiles[i]===0&&needs(i).every(n=>tiles[n]>0);
/** Reads a save, whatever is in it. A mat that was in somebody's hands is laid for them. Anything that does not add up starts the job again. */
export function readSave(text:string|null):MatSave{
 let o:Partial<MatSave>|null=null;try{o=JSON.parse(text??'null') as Partial<MatSave>;}catch{/* not ours */}const base=freshSave();if(!o||typeof o!=='object'||o.v!==1)return base;
 const s=freshSave({stars:Math.round(num(o.stars,0,3,0)),tip:num(o.tip,0,GUESS.tip,0)});if(o.phase!=='work'&&o.phase!=='result')return s;
 const was=freshSave({stars:s.stars,tip:s.tip});s.phase=o.phase;s.time=num(o.time,0,36000,0);s.short=num(o.short,0,36000,0);s.bumps=Math.round(num(o.bumps,0,999,0));s.mine=Math.round(num(o.mine,0,TILES,0));s.clean=Math.round(num(o.clean,0,s.mine,0));s.aboard=o.aboard!==false;s.me={x:num(o.me?.x,-9,10,0),z:num(o.me?.z,-18,END+3,-3)};
 if(!Array.isArray(o.tiles)||o.tiles.length!==TILES||!Array.isArray(o.loads)||o.loads.length!==LOADS)return was;
 // In laying order, so nothing is ever down without the mats it hangs on.
 for(let i=0;i<TILES;i++)if(o.tiles[i]&&needs(i).every(n=>s.tiles[n]))s.tiles[i]=3;
 for(let k=0;k<LOADS;k++){const l=o.loads[k],q=s.loads[k];if(!l||!['truck','forks','down'].includes(l.at))return was;Object.assign(q,{at:l.at,x:num(l.x,-9,11,q.x),y:num(l.y,0,2.4,q.y),z:num(l.z,-18,END,q.z),yaw:num(l.yaw,-7,7,q.yaw),left:Math.round(num(l.left,0,GUESS.perLoad,0))});}
 for(let k=0;k<LOADS;k++){const q=(o.loads[k] as Load).on,b=q&&s.loads[q.k];if(q&&b&&q.k!==k&&!s.loads[k].left&&!b.left&&!(o.loads[q.k] as Load).on)s.loads[k].on={k:q.k,x:num(q.x,-.2,.2,0),z:num(q.z,-.2,.2,0),yaw:num(q.yaw,-4,4,0)};}settleStack(s.loads);
 let hands=TILES-s.tiles.filter(Boolean).length-s.loads.reduce((n,l)=>n+l.left,0);if(hands<0||hands>GUESS.crew+1)return was;
 while(hands-->0){const i=s.tiles.findIndex((_,n)=>open(s.tiles,n));if(i<0)return was;s.tiles[i]=3;}
 const f=o.fork,p=f?.pose;if(!f||!p||![p.x,p.z,p.heading,p.fork].every(Number.isFinite)||s.loads.filter(l=>l.at==='forks'&&!l.on).length!==(f.carrying?1:0))return was;
 s.fork={pose:{...startFork().pose,x:num(p.x,-9,11,0),z:num(p.z,-18,END,0),heading:num(p.heading,-7,7,0),fork:num(p.fork,F25.minTop,F25.maxTop,.18),tilt:num(p.tilt,-.06,.1,0),shift:num(p.shift,-.14,.14,0)},hold:{x:num(f.hold?.x,-.3,.3,0),z:num(f.hold?.z,1.5,2.7,REACH),yaw:num(f.hold?.yaw,-4,4,0)},carrying:!!f.carrying,trimmed:!!f.trimmed};if(f.carrying)s.aboard=true;return s;
}
export type Mode='drive'|'walk'|'carry'|'kick'|'join'|'none';
export type JobInput={drive?:ForkInput;/** which way to walk, in the world, 0 to 1 long */want?:Pt;/** the button is held down */hold?:boolean};
export type Ready={act:'down'|'up'|'take'|'put'|'kick'|'join';verb:string;label:string;hold?:boolean};
export type Cue='lift'|'set'|'home'|'take'|'put'|'clunk'|'kick'|'key'|'over'|'lay'|'join'|'down'|'up'|'bump'|'soft'|'short'|'late'|'done'|'no';
export type JobEvent={cue:Cue;say:string};
/** Somebody on the crew, and what they are doing. */
export type Hand={walk:BookedWalk;job:'idle'|'fetch'|'take'|'carry'|'lay'|'join'|'clear'|'back';tile:number;src:number;t:number;rest:number;tries:number;then:'idle'|'carry'|'back';/** where they were knelt, and how far on, when they got up between two connectors to let the player by */knelt:(Pose&{t:number})|null;/** until they look for a way again */ask:number;/** seconds they have wanted on and not got on */kept:number;/** seconds with nothing to do */idle:number};
/** How long the crew take over each part of a mat. Steady, so there is always laying left for the player's own hands. */
/** A site walk for everybody, a bit slower with a mat in the hands, and how fast they come round. */
const LADEN=.9,TURN=3;
export const TIME={take:1.8,lay:2.9,join:1+1.3*GUESS.keys} as const;
/** What somebody takes up in front of their own middle. The mat on its edge is as wide as its place and two lips. */
const MAT_HALF=.63,HELD_TO=.46,DOWN_TO=1.6,/** seconds of the laying before it is flat on the ground */MAT_FALLS=1.7,/** the whole circle it takes to come round with one */ROOM=.8,/** seconds to come round with one and get clear of the pallet */OFF=1.3,/** metres back from a pallet before coming round: a mat held in front would go through the stack */BACK=.42,/** and with nothing */SELF=.3;
/** metres a second, stepping back with a mat */const PACE_BACK=.6;
/** nearer than this to the middle of somebody is square on: metres */const SQUARE=.12;
type How='free'|'take'|'carry'|'lay'|'kneel';
const stood=(p:Pose,how:How):Floor[]=>{const out=[ahead(p,.25,-.15,.15)];if(how==='carry')out.push(ahead(p,MAT_HALF,.12,HELD_TO));else if(how==='lay')out.push(ahead(p,MAT_HALF,.12,DOWN_TO));else if(how==='kneel')out.push(ahead(p,.3,.1,.52));else if(how==='take')out.push(ahead(p,.36,.1,.48));return out;};
/** What somebody is off to do: take one off a pallet, lay one, or only stand there. */
type Errand='fetch'|'lay'|'stand';
type Spot={to:Pt;face:Pt;/** seconds worse than the best place there */less:number};
/** Where the crew stand to watch the first vehicle go by. */
const VERGE=3.3;
/** How far in front of the feet the middle of a mat is as it goes down. */
export const OUT=.96;
/** The most a wheel is off anything firm while it is eased out of a corner. */
const CORNER=.6;
/** Refused once each way with no more room than this between: metres. */
const SHUNT=1.2;
const box=(id:string,p:Pt,h=.16):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:h,halfZ:h});
const STILL:ForkInput={throttle:0,steer:0,lift:0};
/** Which way round somebody faces a mat: from behind it first, then its left, then the far sides. */
const SIDES:readonly Pt[]=[{x:0,z:-1},{x:-1,z:0},{x:1,z:0},{x:0,z:1}];
export class MatJob{
 readonly motion:ForkliftMotion;readonly me:BookedWalk;readonly crew:Hand[];events:JobEvent[]=[];
 /** Player on foot: the mat in their hands, or the one they have just put down. */
 hands=-1;put:{tile:number;x:number;z:number;yaw:number;keys:number;turn:number;clean:boolean;wide:boolean;side:Pt}|null=null;
 /** why the machine will not do what was asked */issue='';/** seconds the held load has been still at a height the crew can reach */steady=0;/** the crew have nothing to lay */waiting=false;
 /** Somebody passing through who is not on the crew: solid to everybody. */
 guest:PedestrianSolid|null=null;
 /** Refused both ways from one place, a wheel stood on the very edge of the grass and the grass or a pallet the other way: it may ease over the corner, or it would be there for good. */private easing=false;private refused:{x:number;z:number;ways:number;grass:boolean;/** it has been over the corner */over:boolean}|null=null;
 private issueT=0;private bumped=0;private told=false;private lateTold=false;private streak=0;
 constructor(readonly s:MatSave){
  this.motion=new ForkliftMotion(0,0,0,MAT_CARGO);this.motion.terrain={rest:()=>({y:0,pitch:0,roll:0}),blocked:(a,b)=>{const off=this.soft(b);return off>this.soft(a)+1e-6&&!(off<CORNER&&(this.easing||this.squared))?'the grass':null;}};this.motion.restore(s.fork);
  this.me=new BookedWalk(s.me,SITE_WALK,TURN);this.crew=[{x:-2.6,z:-2.2},{x:-3.6,z:-2.9}].slice(0,GUESS.crew).map(p=>({walk:new BookedWalk(this.clearSpot(p),SITE_WALK,TURN),job:'idle' as const,tile:-1,src:-1,t:0,rest:0,tries:0,then:'idle' as const,knelt:null,ask:0,kept:0,idle:0}));for(const h of this.crew)h.walk.heading=Math.PI/2;
  if(!s.aboard){const p=this.clearSpot(s.me);this.me.x=p.x;this.me.z=p.z;}
 }
 // ---- what is where ----------------------------------------------------------
 get laid(){return this.s.tiles.filter(t=>t===3).length;}get held():Load|null{return this.s.loads.find(l=>l.at==='forks'&&!l.on)??null;}
 get mode():Mode{if(this.s.phase!=='work')return 'none';if(this.s.aboard)return 'drive';if(this.put)return this.put.x||this.put.z||this.put.yaw?'kick':'join';return this.hands>=0?'carry':'walk';}
 get late(){return this.s.time>GUESS.due;}
 /** Firm under a wheel or a pallet: hardstanding, or a mat that is down. */
 firm(p:Pt,slack=.06):boolean{if(p.z<=slack)return true;const c=Math.floor(p.x/PITCH+COLS/2),r=Math.floor(p.z/PITCH),on=(r:number,c:number)=>r>=0&&c>=0&&c<COLS&&!!this.s.tiles[r*COLS+c];if(on(r,c))return true;return ([[slack,0],[-slack,0],[0,slack],[0,-slack]] as const).some(([x,z])=>on(Math.floor((p.z+z)/PITCH),Math.floor((p.x+x)/PITCH+COLS/2)));}
 /** How far the wheels are off anything firm, all four together. */
 soft(p:ForkPose){let off=0;for(const [x,z] of [[.56,F25.frontAxle],[-.56,F25.frontAxle],[.5,F25.frontAxle-F25.wheelbase],[-.5,F25.frontAxle-F25.wheelbase]]){const w=at(p,x,z);if(this.firm(w))continue;let d=w.z;for(let i=0;i<TILES;i++)if(this.s.tiles[i]){const t=tileSpot(i);d=Math.min(d,Math.hypot(Math.max(0,Math.abs(w.x-t.x)-PITCH/2),Math.max(0,Math.abs(w.z-t.z)-PITCH/2)));}off+=d;}return off;}
 /** Would a pallet stand on firm ground here? */
 stands(p:Pt&{yaw?:number},h=.5){const c=Math.cos(p.yaw??0),n=Math.sin(p.yaw??0);return [[0,0],[h,h],[h,-h],[-h,h],[-h,-h]].every(([x,z])=>this.firm({x:p.x+x*c+z*n,z:p.z-x*n+z*c},.02));}
 private cargo(l:Load){return {...MAT_CARGO,loaded:l.left?PALLET_TOP+l.left*THICK:PALLET_TOP*(l.at==='forks'&&this.above(l)?2:1)-.005};}
 /** The empty standing on this one. */
 above(l:Load):Load|null{const k=this.s.loads.indexOf(l);return this.s.loads.find(o=>o.on?.k===k)??null;}
 /** Empties that another empty can be stood on. */
 get bases():Load[]{const h=this.held;return !h||h.left||this.above(h)?[]:this.s.loads.filter(l=>l!==h&&!l.left&&!l.on&&!this.above(l));}
 body():Solid[]{const p=this.motion.pose,b=at(p,0,(F25.rear+F25.face)/2),t=at(p,p.shift,(F25.face+F25.tip)/2);return [{id:'the forklift',...b,hx:F25.half,hz:(F25.face-F25.rear)/2,yaw:p.heading,y1:2.1},...this.held||p.fork>1.75?[]:[{id:'the forks',...t,hx:.36,hz:(F25.tip-F25.face)/2,yaw:p.heading,y1:p.fork}]];}
 /** What somebody on foot has to walk round. Nobody ever goes under a load. */
 around(who:Hand|'me'|'guest',people=true):PedestrianSolid[]{
  const out:Solid[]=[...SITE,...this.body()];for(const l of this.s.loads)if(l.at!=='truck')out.push({id:'a pallet',x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw});
  const list=walkable(out);if(people){if(who!=='me'&&!this.s.aboard)list.push(box('you',this.me));if(this.guest&&who!=='guest')list.push(this.guest);for(const h of this.crew)if(h!==who)list.push(box('the crew',h.walk));}return list;
 }
 /** Where a guest steps to when the machine is being driven at them. */
 dodge(q:Pt):Pt|null{const p=this.motion.pose,c=this.held?MAT_CARGO:null,out=REACH-F25.frontAxle;return Math.abs(p.speed)>.12&&comingAt(p,c,out,q,1.3,.5)?stepClear(q,p,c,out,[...SITE,...this.s.loads.filter(l=>l.at==='down').map(l=>({id:'a pallet',x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw}))]):null;}
 private clearSpot(p:Pt):Pt{const solids=this.crew?this.around('me'):walkable([...SITE,...this.body()]);for(let r=0;r<6;r+=.3)for(let a=0;a<16;a++){const q={x:p.x+Math.sin(a*.3927)*r,z:p.z+Math.cos(a*.3927)*r};if(q.x>YARD.x0+.4&&pedestrianClear(q,solids))return q;}return p;}
 /** Mats can be taken from it now. */
 usable(l:Load){return l.left>0&&(l.at==='down'||l.at==='forks'&&this.steady>.5);}
 /** The forks are at the crew's hands, whether or not the machine has stopped. */
 get reachable(){const f=this.motion.pose.fork;return f>=HAND_HEIGHT.low&&f<=HAND_HEIGHT.high;}
 private covered(i:number){const t={...tileSpot(i),hx:PITCH/2-.05,hz:PITCH/2-.05,yaw:0};return [...this.body(),...this.s.loads.filter(l=>l.at!=='truck').map(l=>({x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw}))].some(b=>overlaps({x:b.x,z:b.z,hx:b.hx,hz:b.hz,yaw:b.yaw??0},t));}
 /** Places a mat could go down this minute. `mine`: the player may take over their own. */
 openTiles(mine=false):number[]{const taken=new Set(this.crew.map(h=>h.tile));if(!mine&&this.hands>=0)taken.add(this.hands);if(this.put)taken.add(this.put.tile);return this.s.tiles.flatMap((_,i)=>open(this.s.tiles,i)&&!taken.has(i)&&!this.covered(i)?[i]:[]);}
 /** Places that will be ready by the time a mat has been fetched for them: what they hang on is already in the hands of one of the crew who has somewhere to put it. */
 private get soon():number[]{const t=this.s.tiles,sure=new Set(this.crew.filter(h=>['take','carry','lay'].includes(h.job)&&h.tile>=0&&open(t,h.tile)).map(h=>h.tile)),mine=new Set([...this.crew.map(h=>h.tile),this.hands,this.put?.tile??-1]);return t.flatMap((v,i)=>v===0&&!open(t,i)&&!mine.has(i)&&!this.covered(i)&&needs(i).every(n=>t[n]>0||sure.has(n))?[i]:[]);}
 /** Places nobody has a mat for yet, whether or not one can go down there this moment: a mat can be fetched for them already. */
 get spare():number[]{return this.s.tiles.flatMap((t,i)=>t===0&&!this.crew.some(c=>c.tile===i)?[i]:[]);}
 /** The load, or the machine, is over the next place a mat goes. */
 get inTheWay(){return this.s.tiles.some((_,i)=>open(this.s.tiles,i)&&this.covered(i))&&!this.openTiles().length&&!this.crew.some(h=>h.tile>=0);}
 say(cue:Cue,say=''){this.events.push({cue,say});}
 // ---- time -------------------------------------------------------------------
 /** However long since the last picture, a fortieth of a second at a time: a longer stride looks up before it has taken a step. */
 step(dt:number,input:JobInput={}){for(;dt>.026;dt-=.025)this.one(.025,input);this.one(dt,input);}
 private one(dt:number,input:JobInput){
  const s=this.s;if(s.phase==='result'&&dt>0)this.standBack(dt);if(s.phase!=='work'||!(dt>0))return;s.time+=dt;this.issueT-=dt;if(this.issueT<=0)this.issue='';if(this.late&&!this.lateTold){this.lateTold=true;this.say('late','First vehicle is at the gate. Keep going.');}
  this.drive(dt,s.aboard?input.drive??STILL:STILL);this.setPace();this.leaveOne(dt);this.quiet-=dt;this.look-=dt;const look=this.look<=0;if(look)this.look=.1;for(const h of this.crew)this.work(dt,h,look);if(!s.aboard)this.foot(dt,input,look);
  // Waiting is only the crew's time once the first mats have been brought to them.
  const begun=s.loads.some(l=>l.at!=='truck'||l.left<GUESS.perLoad)&&(this.laid>0||this.steady>0),idle=begun&&!(this.held?.left&&this.motion.pose.z>-7)&&this.openTiles().length>0&&!s.loads.some(l=>this.usable(l)&&l.left>0)&&this.crew.some(h=>h.job==='idle');if(idle){s.short+=dt;if(!this.told&&s.short>1.5){this.told=true;this.say('short','Crew are out of mats. Get that next pallet in.');}}else if(s.loads.some(l=>l.at==='down'&&l.left>2))this.told=false;this.waiting=idle;
  if(this.laid===TILES&&s.loads.every(l=>l.at==='truck'&&!l.left)&&this.motion.pose.fork>0){s.phase='result';const r=score(s);s.stars=Math.max(s.stars,r.stars);s.tip=Math.max(s.tip,r.tip);this.say('done','Road’s down. Here comes the first one.');}
 }
 /** Everybody off the road before anything comes up it. */
 private standBack(dt:number){const all:[BookedWalk,Hand|'me',Pt][]=[...this.crew.map((h,i):[BookedWalk,Hand,Pt]=>[h.walk,h,{x:VERGE,z:4.2+i*1.5}]),...this.s.aboard?[]:[[this.me,'me',{x:VERGE,z:7.4}] as [BookedWalk,'me',Pt]]];for(const [w,who,p] of all){const solids=this.around(who);if(w.plan)w.stop();if(!w.route)w.goTo(p,{x:0,z:p.z-1.5},solids);w.step(dt,{x:0,z:0},solids);}}
 get roadClear(){return [...this.crew.map(h=>h.walk),...this.s.aboard?[]:[this.me]].every(w=>Math.abs(w.x)>2.2);}
 // ---- the forklift -------------------------------------------------------------
 /** The pallet the forks are for: the one on them, or whatever stands nearest in front. */
 target():Load|null{const h=this.held;if(h)return h;const p=this.motion.pose,f=forward(p.heading);let best:Load|null=null,least=9;for(const l of this.s.loads){if(l.on)continue;const dx=l.x-p.x,dz=l.z-p.z,along=dx*f.x+dz*f.z,across=Math.abs(dx*f.z-dz*f.x),k=along<.6?99:Math.max(0,along-2)+across*2.2;if(k<least){least=k;best=l;}}return best;}
 private drive(dt:number,input:ForkInput){
  const m=this.motion,p=m.pose,l=this.target(),bases=this.bases,others=this.s.loads.filter(o=>o!==l&&!(o.on&&o.at==='forks')),solids:Solid[]=[...SITE,...others.flatMap(o=>stillageSolids(o,this.cargo(o))),...this.crew.map(h=>({id:'the crew',x:h.walk.x,z:h.walk.z,hx:.24,hz:.24,y1:1.85})),...this.guest?[{id:this.guest.id,x:this.guest.x,z:this.guest.z,hx:this.guest.halfX,hz:this.guest.halfZ,y1:1.85}]:[],...this.s.aboard?[]:[{id:'you',x:this.me.x,z:this.me.z,hx:.24,hz:.24,y1:1.85}]];
  let go=input;const deny=(t:string)=>{if(this.issue!==t){this.issue=t;this.say('no',t);}this.issueT=1.6;};
  if(m.carrying&&input.lift<0&&p.fork-MAT_CARGO.slab<.03&&!this.stands(m.carried())){go={...input,lift:0};deny(this.laid?'No mats there yet. Set it down on the part that’s laid.':'Not on the grass. The crew take the first ones off the forks.');}
  if(l)m.cargo=this.cargo(l);const was0={x:p.x,z:p.z},was=l?{...l}:null,r=m.step(go,dt,solids,[BED_TOP,...bases.map(b=>{const off=wrapAngle((b.yaw-m.carried().yaw)*4)/4,h=Math.abs(off)<.15?MAT_CARGO.hx+OVERHANG:0;return {id:'pallet'+this.s.loads.indexOf(b),x:b.x,z:b.z,hx:h,hz:h,yaw:b.yaw,y:b.y+PALLET_TOP,label:'other empty'};})],l as StillagePose|null);this.bumped-=dt;
  this.ease(was0,input.throttle);
  if(l&&r.stillage)Object.assign(l,{x:r.stillage.x,y:r.stillage.y,z:r.stillage.z,yaw:r.stillage.yaw});
  if(r.event==='pickup'&&l){l.at='forks';this.say('lift',l.left?was!.at==='truck'?'Got it. Back out and bring it to the edge.':'':this.above(l)?'Both up. Back on the truck with them.':this.bases.some(b=>b.at==='down')?'Empty’s up. Stack it on the other one, or run it back.':'Empty’s up. Back on the truck with it.');}
  if(r.event==='drop'&&l){const b=bases.find(b=>Math.abs(l.y-b.y-PALLET_TOP)<.004&&Math.hypot(b.x-l.x,b.z-l.z)<.5);l.at=l.y>.5?'truck':'down';if(b){const q=at({x:0,z:0,heading:-b.yaw},l.x-b.x,l.z-b.z);l.on={k:this.s.loads.indexOf(b),x:q.x,z:q.z,yaw:wrapAngle(l.yaw-b.yaw)};}
   const pair=this.above(l);if(b&&l.at==='down')this.say('set','Stacked. Get under the bottom one and take the pair.');else if(pair&&l.at==='truck')this.say('home','Both back in one go.');else this.say(l.at==='truck'?'home':'set',l.at==='truck'?l.left?'':'That’s one back on the truck.':l.left?'Down. Crew have got plenty now.':'');}
  settleStack(this.s.loads);
  if(r.event==='bump'&&this.bumped<=0){this.bumped=1.4;if(m.bump==='the grass')this.say('soft','Soft ground. Keep the wheels on the mats.');else{this.s.bumps++;this.say('bump','Mind '+(m.bump==='stillage'||m.bump==='stillage-channel'?'the pallet':m.bump)+'!');}}
  if(r.issue&&input.lift)deny(r.issue);
  this.steady=m.carrying&&!!this.held?.left&&Math.abs(p.speed)<.05&&!input.lift&&this.reachable&&p.z>-7&&Math.cos(p.heading)>.7?this.steady+dt:0;
 }
 /** Straight in front of an empty that is lying at a slant by the edge: it can be fetched, whatever corner a wheel cuts on the way. */
 private get squared(){const l=this.target();if(!l||l.left||l.at!=='down'||this.held)return false;const e=this.motion.entry(l);return Math.abs(e.yaw)<.1&&Math.abs(e.across)<.15&&e.inserted>-2.8;}
 private ease(was:Pt,throttle:number){
  const m=this.motion,p=m.pose,q=this.refused,off=this.soft(p);if(q&&this.easing&&off>1e-6)q.over=true;if(q&&gap(q,p)>(this.easing?2.5:SHUNT)||this.easing&&q?.over&&gap(q,p)>.6&&off<1e-6){this.refused=null;this.easing=false;}
  if(Math.abs(throttle)<.05||!m.bump||p.speed||gap(was,p)>1e-6)return;const o=this.refused??={x:p.x,z:p.z,ways:0,grass:false,over:false};o.ways|=throttle>0?1:2;if(m.bump==='the grass')o.grass=true;if(o.ways===3&&o.grass&&!this.easing){this.easing=true;o.x=p.x;o.z=p.z;}
 }
 // ---- nobody through anybody (rule 2) ---------------------------------------------
 private look=0;private quiet=0;/** how long the mat has been falling */private fallen=0;/** seconds the player has wanted on and not got on */private pressed=0;/** the way the stick is pushed */private wish:Pt={x:0,z:0};
 private walkOf(who:Hand|'me'){return who==='me'?this.me:who.walk;}
 private others(who:Hand|'me'):(Hand|'me')[]{return [...this.s.aboard||who==='me'?[]:['me' as const],...this.crew.filter(h=>h!==who)];}
 private laden(who:Hand|'me'){return who==='me'?this.hands>=0:who.job==='carry'||who.job==='clear'&&who.then==='carry';}
 private how(who:Hand|'me'):How{if(this.laden(who))return 'carry';if(who==='me')return this.put?this.fallen<.5?'lay':'kneel':'free';return who.job==='take'?'take':who.job==='lay'?who.t<MAT_FALLS*this.brisk?'lay':'kneel':who.job==='join'?'kneel':'free';}
 /** The floor somebody takes up as they stand, with their arms and whatever is in them. */
 taken(who:Hand|'me',how=this.how(who)){const l=stood(this.walkOf(who),how),p=this.put;return who==='me'&&p&&how==='lay'?[...l,...this.coming(p.tile,p)]:l;}
 /** The floor the player's mat goes over on its way from their hands to where it lands. */
 private coming(i:number,to:{x:number;z:number;yaw:number}):Floor[]{const m=this.me,t=tileSpot(i),a=ahead(m,MAT_HALF,.12,HELD_TO),h=Math.round(m.heading/(Math.PI/2))*Math.PI/2+to.yaw;return [0,.25,.5,.75,1].map(u=>({x:a.x+(t.x+to.x-a.x)*u,z:a.z+(t.z+to.z-a.z)*u,hx:MAT_HALF,hz:a.hz+(MAT_HALF-a.hz)*u,yaw:m.heading+wrapAngle(h-m.heading)*u}));}
 /** Where the mat lands if the player lets go now: bang on, or as far out as they are, up to .3 m. Less far out when it would come down on one of the crew, and null when it would anyway. */
 private get landing():{x:number;z:number;yaw:number;good:boolean}|null{
  const e=this.miss;if(!e)return null;const far=Math.hypot(e.x,e.z),good=far<.17&&Math.abs(e.yaw)<.2,k=.3/Math.max(.3,far),yaw=good?0:clamp(e.yaw,-.4,.4)||.01;
  for(const f of good?[0]:[1,.7,.4,.2]){const o={x:e.x*k*f,z:e.z*k*f,yaw:yaw*f,good},mine=this.coming(this.hands,o);if(!this.crew.some(h=>clash(mine,this.taken(h),0)))return o;}return null;
 }
 /** Would this be on anybody as they stand now? */
 private onAny(who:Hand|'me',mine:readonly Floor[],spare=.02){return this.others(who).some(o=>clash(mine,this.taken(o),spare));}
 private trip(who:Hand|'me',what:Errand):Trip{
  const full=this.laden(who);
  return {pace:SITE_WALK*(full?LADEN:1),turn:TURN,half:full?.36:.02,stay:3,on:p=>full?stood(p,'carry'):[disc(p,SELF)],then:(e,t)=>what==='fetch'?t<TIME.take*this.brisk+OFF?[disc(e,ROOM)]:[]:what==='lay'?t<MAT_FALLS*this.brisk+.2?stood(e,'lay'):who==='me'||t<(TIME.lay+TIME.join)*this.brisk?stood(e,'kneel'):[disc(e,SELF)]:[disc(e,full?ROOM:SELF)]};
 }
 private trips=new Map<Hand|'me',Trip>();
 /** What somebody will take up from now on, as far as anybody can tell. `tight`: only what they really need, not the room to come round in. */
 private later(who:Hand|'me',tight=false):Later{
  const w=this.walkOf(who),p:Pose={x:w.x,z:w.z,heading:w.heading},full=this.laden(who),trip=this.trips.get(who);if(w.plan&&trip&&(who==='me'?!this.put:w.left>0||who.job==='fetch'||who.job==='carry'))return along(w.plan,trip,w.at);
  if(who==='me'){
   if(this.put){const falls=.55-this.fallen,e=w.route?.at(-1),f=tileSpot(this.put.tile),q=e?{x:e.x,z:e.z,heading:Math.atan2(f.x-e.x,f.z-e.z)}:p,now=e?[...stood(p,'kneel'),...stood(q,'kneel')]:stood(p,'kneel');const mat=falls>0?this.coming(this.put.tile,this.put):[];return t=>t<falls?[...stood(p,'lay'),...mat,...now]:t<1?now:stood(q,'kneel');}
   const n=Math.hypot(this.wish.x,this.wish.z),v=n>.12&&this.pressed<.3?SITE_WALK*(full?LADEN:1)*Math.min(1,n)/n:0,room=full||this.mode==='walk'&&!!this.nearLoad()&&this.spare.length>0;
   // They get no further that way than the first of the crew.
   let far=v*n*1.2;if(v)for(let d=.15;d<=far;d+=.15){const f=d/Math.max(n,1e-6),q={x:p.x+this.wish.x*f,z:p.z+this.wish.z*f,heading:p.heading};if(this.crew.some(h=>clash(stood(q,full?'carry':'free'),this.taken(h)))){far=Math.max(0,d-.15);break;}}
   return t=>{const u=Math.min(Math.min(t,1.2)*v*n,far)/Math.max(n,1e-6),q={x:p.x+this.wish.x*u,z:p.z+this.wish.z*u,heading:p.heading};return tight?stood(q,full?'carry':'free'):[disc(q,room?ROOM:SELF)];};
  }
  // Off again with it the moment they have it: whoever comes next need not wait for that before setting out.
  if(who.job==='take'){const gone=TIME.take*this.brisk-who.t+OFF;return t=>t>Math.max(gone,.6)?[]:tight?stood(p,'take'):[disc(p,ROOM)];}
  if(who.job==='lay'||who.job==='join'){const b=this.brisk,falls=who.job==='lay'?MAT_FALLS*b-who.t:0,done=who.job==='lay'?(TIME.lay+TIME.join)*b-who.t:TIME.join*b-who.t;return t=>t<falls?stood(p,'lay'):t<done?stood(p,'kneel'):[disc(p,SELF)];}
  return ()=>full?tight?stood(p,'carry'):[disc(p,ROOM)]:[disc(p,SELF)];
 }
 private crowd(who:Hand|'me',tight=false):Later[]{
  const mine=stood(this.walkOf(who),this.laden(who)?'carry':'free'),g=this.guest,out=this.others(who).map(o=>{const wide=this.later(o,tight);if(tight||!clash(mine,wide(0),.08))return wide;/* stood in the room round somebody already: out of it without touching them */const real=this.later(o,true);return (t:number)=>t<1.5?real(t):wide(t);});
  if(g)out.push(()=>[disc(g,.34)]);return out;
 }
 /** The soonest of these places somebody can walk to without meeting anybody. Books it, and says which. */
 send(who:Hand|'me',what:Errand,spots:readonly Spot[],/** stood too long: past them with no more room than it takes */tight=false):number{
  const w=this.walkOf(who),trip=this.trip(who,what),others=this.crowd(who,tight),solids=this.around(who,false);trip.stay=Math.max(1.5,...this.others(who).map(o=>this.walkOf(o).left+.5));
  const loose=this.loose(who,solids);let best:Pose[]|null=null,most=99,got=-1;const kit=this.s.loads.filter(l=>l.at!=='truck'&&l.y+PALLET_TOP+l.left*THICK>.3).map((l):Floor=>({x:l.x,z:l.z,hx:MAT_CARGO.hx-.1,hz:MAT_CARGO.hz-.1,yaw:l.yaw})),full=this.laden(who);
  // With a mat: not through the stacks either, unless there is no other way at all.
  const back=loose??(full&&this.s.loads.some(l=>l.at!=='truck'&&this.offLoad(l,w)<.62)?this.backOff(w,solids)??this.edgeOut(w,solids):this.edgeOut(w,solids)),near=full&&!clash(stood(w,'carry'),kit)?[...others,()=>kit]:others;spots.forEach((s,i)=>{if(gap(w,s.to)/trip.pace+s.less>=most)return;const p=wayThere(w,s.to,s.face,solids,near,trip,most-s.less,back)??(near===others?null:wayThere(w,s.to,s.face,solids,others,trip,most-s.less-2,back));if(p&&lasts(p)+s.less<most){best=p;most=lasts(p)+s.less;got=i;}});
  if(best){w.book(best);this.trips.set(who,trip);}return got;
 }
 /** Shoulder to shoulder with somebody there is no turning round: straight out from them first, facing much the same way, and never a step further in. */
 private loose(who:Hand|'me',solids=this.around(who,false),/** somebody's way, to be out of as well if there is a choice */off:readonly Floor[]=[]):Pose[]|null{
  const w=this.walkOf(who),how=this.how(who),mine=stood(w,how),all=this.others(who).map(o=>this.taken(o)),turns=(p:Pt,t:readonly Floor[],by:number)=>how==='free'&&clash([disc(p,SELF)],t,by),/* touching, or so close there is no coming round */near=all.filter(t=>clash(mine,t,.004)||turns(w,t,0));if(!near.length&&!(off.length&&clash(mine,off)))return null;
  for(const free of off.length?near.length?[true,false]:[true]:[false])for(const turn of [0,.2,-.2,.4,-.4])for(const d of free?[.3,.5,.8]:[.15,.3,.5])for(let i=0;i<40;i++){
   const a=w.heading+Math.PI+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/20,q={x:w.x+Math.sin(a)*d,z:w.z+Math.cos(a)*d,heading:w.heading+turn},there=stood(q,how);if(clash(there,near.flat(),.05)||turns(q,near.flat(),0)||free&&clash(there,off)||!pedestrianSegmentClear(w,q,solids,.25))continue;
   const p=this.slide(w,q);let was=mine;if(p.every(o=>{const now=stood(o,how),ok=all.every(t=>{const n=depth(now,t,0);return n<=TOUCH-.004||n<=depth(was,t,0);});was=now;return ok;}))return p;
  }
  return null;
 }
 /** Something has been stood down right beside them: a small step out from it before any walk. */
 private edgeOut(w:Pose,solids:readonly PedestrianSolid[]):Pose[]|null{if(pedestrianClear(w,solids))return null;for(let r=.05;r<.7;r+=.05)for(let i=0;i<16;i++){const a=i*Math.PI/8,q={x:w.x+Math.sin(a)*r,z:w.z+Math.cos(a)*r};if(pedestrianClear(q,solids,.3))return this.slide(w,q);}return null;}
 private slide(w:Pose,q:Pt&{heading?:number}):Pose[]{const n=Math.max(1,Math.ceil(gap(w,q)/PACE_BACK/TICK));const by=q.heading===undefined?0:wrapAngle(q.heading-w.heading);return Array.from({length:n+1},(_,i)=>({x:w.x+(q.x-w.x)*i/n,z:w.z+(q.z-w.z)*i/n,heading:w.heading+by*i/n}));}
 /** Straight back off a pallet, still facing it. */
 private backOff(w:Pose,solids:readonly PedestrianSolid[]):Pose[]|null{const q={x:w.x-Math.sin(w.heading)*BACK,z:w.z-Math.cos(w.heading)*BACK};return pedestrianSegmentClear(w,q,solids)?this.slide(w,q):null;}
 /** Is what they have booked still clear, for as far ahead as it matters? */
 private stillClear(who:Hand|'me'){const w=this.walkOf(who),p=w.plan,trip=this.trips.get(who);if(!p||!trip)return true;const mine=along(p,trip,w.at),others=this.others(who).map(o=>this.later(o,true));if(this.guest){const g=this.guest;others.push(()=>[disc(g,.3)]);}
  if(meeting(mine,others,Math.min(w.left+.3,1.4),.01,TICK,w.at<1?nearness(mine(0),others,.01):[]))return false;if(who!=='me'&&who.job==='clear')return true;
  /* What they are stood hard up against already they are on their way out of. */
  const solids=this.around(who,false).filter(b=>pedestrianClear(w,[b],.26)),i=Math.floor(w.at/TICK);for(let k=i;k<Math.min(p.length,i+24);k+=4)if(!pedestrianClear(p[k],solids,.26))return false;return true;}
 /** One step along what they have booked. Never on to anybody, whatever was booked. */
 private tread(who:Hand|'me',dt:number):boolean{const w=this.walkOf(who);if(!w.plan)return false;const q=w.next(dt);if(!this.may(who,this.taken(who),stood(q,this.how(who))))return false;
  // Nor on into anything solid that has come their way since they set off, such as a pallet on the forks.
  if(this.around(who,false).some(b=>!pedestrianClear(q,[b],.19)&&pedestrianClear(w,[b],.19)))return false;w.follow(dt);return true;}
 /** From here to there is on nobody (what they are taken to need is 2 cm more all round than what is drawn); or, stood too near already, at least no nearer. */
 private may(who:Hand|'me',was:readonly Floor[],now:readonly Floor[]){return this.others(who).every(o=>{const t=this.taken(o),d=depth(now,t,0);return d<=(who==='me'?.014:TOUCH)||d<=depth(was,t,0)+1e-9;});}
 /** A slow step or two away from somebody, still facing the same way: there is no room to come round. */
 private stepBack(h:Hand){const w=h.walk,trip=this.trip(h,'stand'),others=this.crowd(h,true),solids=this.around(h,false);if(!this.others(h).some(o=>clash([disc(w,ROOM)],this.later(o,true)(0),.05)))return false;
  const close=nearness(trip.on(w),others,.035);for(const d of [.35,.6,.9])for(const by of [Math.PI,2.5,-2.5,1.9,-1.9,1.57,-1.57]){const a=w.heading+by,q={x:w.x+Math.sin(a)*d,z:w.z+Math.cos(a)*d};if(!pedestrianSegmentClear(w,q,solids))continue;const p=this.slide(w,q);if(meeting(along(p,{...trip,then:e=>stood(e,'carry')}),others,lasts(p),.035,0,close))continue;w.book(p);this.trips.set(h,trip);return true;}return false;}
 private tell(t:string){if(this.quiet>0)return;this.quiet=3;this.say('no',t);}
 private nameOf(h:Hand){return this.crew.indexOf(h)?'Maya':'Lee';}
 // ---- the crew -----------------------------------------------------------------
 /** Places beside a pallet, clear of everybody, the best on the way to where the mat is going first. */
 private besides(l:Load,from:Pt,to:Pt,solids:readonly PedestrianSolid[]):Pt[]{
  const r=MAT_CARGO.hx+.40,all:Pt[]=[];for(const a of [-r,r])for(const b of [-.36,.36])for(const [x,z] of [[a,b],[b,a]]){const q=at({x:l.x,z:l.z,heading:l.yaw},x,z);if(pedestrianClear(q,solids))all.push(q);}
  return all.sort((p,q)=>gap(p,from)+gap(p,to)*.6-gap(q,from)-gap(q,to)*.6);
 }
 beside(l:Load,from:Pt,to:Pt,solids:readonly PedestrianSolid[]):Pt|null{return this.besides(l,from,to,solids)[0]??null;}
 atPallet(who:Hand|'me',l:Load,to:Pt):Spot[]{return this.besides(l,this.walkOf(who),to,this.around(who,false)).map(q=>({to:q,face:l,less:gap(q,to)/(SITE_WALK*LADEN)*.8}));}
 private befores(i:number,from:Pt,solids:readonly PedestrianSolid[]){const t=tileSpot(i),ok=SIDES.map((d,k)=>({p:{x:t.x+d.x*OUT,z:t.z+d.z*OUT},k})).filter(o=>pedestrianClear(o.p,solids));return ok.sort((a,b)=>(a.k>1?3:a.k*.4)+gap(a.p,from)*.25-(b.k>1?3:b.k*.4)-gap(b.p,from)*.25);}
 /** Where to stand to put a mat down in its place. */
 before(i:number,from:Pt,solids:readonly PedestrianSolid[]):Pt|null{return this.befores(i,from,solids)[0]?.p??null;}
 /** Somewhere to wait with a mat whose place is not ready: well back, off the floor the ones before it need. */
 private short(who:Hand|'me',i:number):Spot[]{const t=tileSpot(i),solids=this.around(who,false),mine=who!=='me'&&this.hands>=0&&this.hands<TILES?[this.hands]:[],first=[...needs(i).filter(n=>!this.s.tiles[n]),...mine].flatMap(n=>{const c=tileSpot(n);return [disc(c,.7),...this.befores(n,c,solids).slice(0,2).map(o=>disc(o.p,ROOM))];});
  return SIDES.flatMap((d,k)=>[1.2,1.9].flatMap(b=>[0,.9,-.9].map(a=>({to:{x:t.x+d.x*(OUT+b)+d.z*a,z:t.z+d.z*(OUT+b)+d.x*a},face:t,less:k>1?3:b*.3+Math.abs(a)*.3})))).filter(o=>pedestrianClear(o.to,solids)&&!clash([disc(o.to,ROOM)],first,.05)).concat(this.nearby(who,ROOM,first).slice(0,8).map(o=>({...o,less:1.5})));}
 atPlace(who:Hand|'me',i:number):Spot[]{if(!open(this.s.tiles,i))return this.short(who,i);return this.befores(i,this.walkOf(who),this.around(who,false)).map(o=>({to:o.p,face:tileSpot(i),less:o.k>1?3:o.k*.4}));}
 /** Straight off the forks, before any pallet is down: only a patch for it to stand on is wanted, and quick, with the machine held there. */
 private get patching(){return !this.s.loads.some(l=>l.at==='down')&&this.s.tiles.filter(Boolean).length<8;}
 get brisk(){return this.pace;}
 private pace=1;
 /** Quicker or slower from now on, from as far as they had got: a mat that is flat stays flat when the pallet lands. */
 private setPace(){const to=this.patching?.4:this.held?.left&&this.motion.pose.z>-7?.45:1,k=to/this.pace;if(k===1)return;this.pace=to;for(const h of this.crew){if(h.job==='take'||h.job==='lay'||h.job==='join')h.t*=k;if(h.knelt)h.knelt.t*=k;}}
 /** Down to one place a mat can go, with the player on foot and empty-handed: the crew leave it to them, for as long as it takes to walk to the mats and pick one up. Stood there with a mat and no place for it, the next one is theirs. */
 private get forYou(){return !this.s.aboard&&(this.hands>=TILES||this.mode==='walk'&&this.keep>0&&this.kept<this.keep&&this.openTiles().length<2);}
 /** The very last mat, and the player is on the way to it and nearer: nobody comes from the other end of the road to take it from under them. */
 private lastForYou(h:Hand){return this.forYou&&this.spare.length===1&&this.s.loads.some(l=>this.usable(l)&&gap(l,this.me)<gap(l,h.walk));}
 private kept=0;private keep=0;
 private leaveOne(dt:number){
  const s=this.s,near=s.aboard||this.mode!=='walk'?[]:s.loads.filter(l=>this.usable(l)).map(l=>gap(l,this.me));
  if(!near.length){this.kept=this.keep=0;return;}if(!this.kept)this.keep=Math.min(...near)/SITE_WALK+4;if(this.openTiles().length===1||this.spare.length===1)this.kept+=dt;else this.kept=0;
 }
 private work(dt:number,h:Hand,look:boolean){
  const s=this.s,w=h.walk,l=h.src>=0?s.loads[h.src]:null,set=(job:Hand['job'])=>{h.idle=0;h.job=job;h.t=0;h.tries=0;h.ask=0;h.kept=0;},drop=()=>{h.tile=h.src=-1;w.stop();set('idle');h.rest=.2;};h.rest-=dt;h.t+=dt;h.ask-=dt;
  // Somebody driving at them: out of the way first.
  const p=this.motion.pose,moving=Math.abs(p.speed)>.12;if(moving&&['idle','fetch','carry','clear'].includes(h.job)&&comingAt(p,this.held?MAT_CARGO:null,REACH-F25.frontAxle,w,1.1,.42)&&(h.job!=='clear'||!w.busy)){const q=stepClear(w,p,this.held?MAT_CARGO:null,REACH-F25.frontAxle,[...SITE,...s.loads.filter(o=>o.at==='down').map(o=>({id:'a pallet',x:o.x,z:o.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:o.yaw}))]);if(q){const f={x:q.x+Math.sin(w.heading),z:q.z+Math.cos(w.heading)};if(this.send(h,'stand',[{to:q,face:f,less:0}])>=0){if(h.job!=='clear')h.then=h.job==='carry'?'carry':'idle';if(h.then==='idle')h.tile=h.src=-1;set('clear');}}}
  // Somebody else has come the way they meant to go, or something has been stood on it: look again from here.
  if(look&&w.plan&&w.left>0&&!this.stillClear(h)){w.stop();h.ask=0;if(h.job==='clear')set(h.then);if(h.job==='idle')h.tile=h.src=-1;}
  if(h.job==='idle'){
   if(h.rest<=0){h.rest=.2;const first=(i:number)=>rowOf(i)+(i%COLS)*.34+(this.patching&&(rowOf(i)>1||i%COLS>1)?9:0),best=(l:number[])=>l.sort((a,b)=>first(a)-first(b))[0],tile=(this.forYou?undefined:best(this.openTiles()))??(this.patching||this.lastForYou(h)?undefined:best(this.soon))??-1,at=tile<0?null:tileSpot(tile);
    if(at){const src=s.loads.map((o,k)=>({o,k})).filter(({o,k})=>this.usable(o)&&o.left>this.crew.filter(c=>c.src===k&&(c.job==='fetch'||c.job==='take')).length).sort((a,b)=>gap(a.o,at)-gap(b.o,at));for(const {o,k} of src)if(this.send(h,'fetch',this.atPallet(h,o,at))>=0){h.tile=tile;h.src=k;set('fetch');break;}}
    // The road is down: off it, and leave it clear for the last pallet and the first vehicle.
    if(tile<0&&s.tiles.every(t=>t===3)&&!w.busy&&Math.abs(w.x)<HALF_ROAD+.3){const z=4.2+this.crew.indexOf(h)*1.5;this.send(h,'stand',[{to:{x:VERGE,z},face:{x:0,z:z-1.5},less:0}]);}
    else if(h.job==='idle'){if(w.arrived)w.stop();
     // Nothing for them just now, and the player is working by hand: off the way to the mats and to the edge, to the side of the road.
     if(!w.busy&&!s.aboard&&!this.patching&&(h.idle+=.2)>.7&&Math.abs(w.x)<HALF_ROAD+.35){const d=w.x>0?1:-1;this.send(h,'stand',[0,.8,-.8,1.6,-1.6].flatMap(z=>[d,-d].map(k=>({to:{x:k*(HALF_ROAD+.5),z:w.z+z},face:{x:0,z:w.z+z},less:k===d?0:1.5}))).filter(o=>pedestrianClear(o.to,this.around(h,false))),h.idle>1.5);if(h.idle>1.5&&!w.plan&&gap(w,this.me)<1.9)this.makeRoom(h,'me');}}}
  }else if(h.job==='fetch'){
   if(!l||!this.usable(l))drop();else if(w.arrived&&w.facing){if(!this.onAny(h,stood(w,'take')))set('take');else if((h.kept+=dt)>.4)drop();}else if(!w.plan)drop();
  }else if(h.job==='take'){if(!l||!this.usable(l))drop();else if(h.t>=TIME.take*this.brisk){
    // Somebody is stood where the mat comes off: round the other side for it, and say so.
    if(this.onAny(h,stood(w,'carry'))){if((h.kept+=dt)>.5){this.tell(this.nameOf(h)+' needs a bit of room at the pallet.');drop();}}
    else{l.left--;h.src=-1;set('carry');w.stop();if(l.left===0&&l.at==='down')this.say('take','That pallet’s empty. Take it back when you can.');else this.say('take');}}
  }else if(h.job==='carry'){
   if(h.tile<0||s.tiles[h.tile]||!w.busy&&!open(s.tiles,h.tile)&&this.openTiles().length)h.tile=this.openTiles()[0]??-1;const ready=h.tile>=0&&open(s.tiles,h.tile),there=h.tile>=0&&w.arrived&&w.facing&&gap(w,tileSpot(h.tile))<OUT+.1;
   // Stood waiting for the one before theirs, and whoever has that one cannot get to it: every mat is the same, so they swap places.
   if(!w.busy&&h.tile>=0&&!ready&&s.time>this.swap){const o=this.crew.find(c=>c!==h&&c.job==='carry'&&!c.walk.busy&&c.kept>.6&&c.tile>=0&&open(s.tiles,c.tile));if(o){[h.tile,o.tile]=[o.tile,h.tile];this.swap=s.time+5;h.ask=o.ask=0;h.kept=o.kept=0;return;}}
   // Neither can get to their place, and each is nearer the other's: the same.
   if(!w.busy&&ready&&h.kept>1&&s.time>this.swap){const o=this.crew.find(c=>c!==h&&c.job==='carry'&&!c.walk.busy&&c.kept>1&&c.tile>=0),d=(c:Hand,i:number)=>gap(c.walk,tileSpot(i));if(o&&d(h,o.tile)+d(o,h.tile)<d(h,h.tile)+d(o,o.tile)-.3){[h.tile,o.tile]=[o.tile,h.tile];this.swap=s.time+5;h.ask=o.ask=0;h.kept=o.kept=0;return;}}
   if(!ready&&h.tile>=0&&w.arrived&&h.kept<9)h.kept=0;else if(there&&ready&&!this.onAny(h,stood(w,'lay')))set('lay');
   else if(!w.busy){h.kept+=dt;if(h.ask<=0&&(!there||!ready||h.kept>.4)){h.ask=.15;
     let ok=false;for(const i of [...h.tile>=0&&!(there&&ready)?[h.tile]:[],...this.openTiles()].slice(0,3))if(this.send(h,open(s.tiles,i)?'lay':'stand',this.atPlace(h,i),h.kept>1)>=0){h.tile=i;ok=true;break;}
     if(ok)h.ask=0;else if(h.kept>.5&&h.tile>=0){h.ask=.3;this.askRoom(h);/* the player is stood there, pushing or not: this one gives way, or neither ever gets on */if(h.kept>1&&!s.aboard&&gap(w,this.me)<1.9)this.makeRoom(h,'me');else this.stepBack(h);}
     if(!ok&&h.kept>(gap(w,this.me)<1.9?1:1.8)&&!s.aboard&&(gap(w,this.me)<2.6||h.tile>=0&&gap(this.me,tileSpot(h.tile))<2.2))this.tell(this.nameOf(h)+' wants to get past with that mat.');}}
   else h.kept=Math.max(0,h.kept-dt*.5);
  }else if(h.job==='lay'){if(h.t>=TIME.lay*this.brisk){s.tiles[h.tile]=2;this.say('lay');set('join');}
  }else if(h.job==='join'){
   // The player has been stood waiting for them: up when this connector is done, not half way through it, and the other one after.
   const n=[.05,1.8].findIndex(b=>h.t>=b*this.brisk&&h.t-dt<b*this.brisk);
   if(n>=0&&this.waits+TIME.join*this.brisk-h.t>4.2&&this.waits>.8&&this.inWay(h)){const k={x:w.x,z:w.z,heading:w.heading,t:h.t};this.makeRoom(h,'me');if(w.plan){h.knelt=k;h.then='back';set('clear');return;}}
   if(h.t>=TIME.join*this.brisk){s.tiles[h.tile]=3;this.say('join');drop();h.rest=0;}
  }else if(h.job==='back'){const k=h.knelt!;
   if(w.arrived&&w.facing&&gap(w,k)<.05&&!this.onAny(h,stood(w,'kneel'))){set('join');h.t=k.t;h.knelt=null;w.stop();}
   else if(!w.busy&&h.ask<=0){h.ask=.25;h.kept+=.25;if((this.waits<.3||h.kept>3)&&this.send(h,'stand',[{to:k,face:{x:k.x+Math.sin(k.heading),z:k.z+Math.cos(k.heading)},less:0}],h.kept>1)<0&&h.kept>2)this.tell(this.nameOf(h)+' wants to get back to that mat.');}
  }else if(!w.busy&&h.t>.5){w.stop();set(h.then);if(h.then==='idle')h.tile=h.src=-1;}
  if(w.busy&&!this.tread(h,dt)&&(h.kept+=dt)>.3){w.stop();h.ask=0;if(h.job==='clear')set(h.then);}
  this.shift(h);
 }
 /** The player is up against somebody with nothing to do just there: they step out of the way. */
 private shift(h:Hand){
  if(this.s.aboard||this.pressed<.25||h.walk.busy||!['idle','carry','back'].includes(h.job)||gap(h.walk,this.me)>1.9)return;this.makeRoom(h,'me');
 }
 /** Stood close enough to the player, or to where the player's mat goes, to be what they are waiting for. */
 private inWay(h:Hand){const i=this.hands,m=this.me;if(gap(h.walk,m)<1.9)return true;if(i<0||i>=TILES)return false;
  // Or by the place their mat goes, or stood on the straight line to it, not far ahead.
  const t=tileSpot(i),x=t.x-m.x,z=t.z-m.z,k=Math.max(0,Math.min(1,((h.walk.x-m.x)*x+(h.walk.z-m.z)*z)/(x*x+z*z||1)));return gap(h.walk,t)<1.6||gap(h.walk,m)<4&&gap(h.walk,{x:m.x+x*k,z:m.z+z*k})<1.35;}
 /** Who the player is stood waiting for: they look round. */
 get waitedFor():Hand|null{if(this.s.aboard||this.waits<.6&&this.pressed<.4&&this.barred<.4)return null;const near=(h:Hand)=>Math.min(gap(h.walk,this.me),this.hands>=0&&this.hands<TILES?gap(h.walk,tileSpot(this.hands))+.3:9);return this.blocked??this.crew.filter(h=>near(h)<2.6).sort((a,b)=>near(a)-near(b))[0]??null;}
 /** No way through with a mat: whoever is only stood about, near them or near its place, steps aside. */
 askRoom(who:Hand|'me'){const w=this.walkOf(who),i=who==='me'?this.hands:who.tile,t=i>=0&&i<TILES?tileSpot(i):null;for(const o of this.crew)if(o!==who&&(o.job==='idle'||o.job==='back'||o.job==='carry'&&!(o.tile>=0&&open(this.s.tiles,o.tile)))&&!o.walk.busy&&(gap(o.walk,w)<2||t&&gap(o.walk,t)<1.8))this.makeRoom(o,who);}
 /** Floor round somebody that is clear of all this, the nearest first. */
 private nearby(h:Hand|'me',own:number,off:readonly Floor[]):Spot[]{const w=this.walkOf(h),solids=this.around(h,false),out:Spot[]=[];for(let r=.4;r<3.3;r+=.4)for(let i=0;i<12;i++){const a=(i*5%12)*Math.PI/6,q={x:w.x+Math.sin(a)*r,z:w.z+Math.cos(a)*r};if(!clash([disc(q,own)],off,.05)&&pedestrianClear(q,solids))out.push({to:q,face:{x:q.x+Math.sin(w.heading),z:q.z+Math.cos(w.heading)},less:0});}return out;}
 private makeRoom(h:Hand,who:Hand|'me'){
  const by=this.walkOf(who),n=who==='me'?Math.hypot(this.wish.x,this.wish.z):0,e=who==='me'&&this.put?by.route?.at(-1):null,f=n>.12?{x:this.wish.x/n,z:this.wish.z/n}:forward(e?Math.atan2(e.x-by.x,e.z-by.z):by.heading),way=[0,...who==='me'?[.5,1,1.5]:[]].map(d=>disc({x:by.x+f.x*d,z:by.z+f.z*d},this.laden(who)?who==='me'?ROOM:1.1:.5)),w=h.walk,own=this.laden(h)?.7:SELF;const i=who==='me'?this.hands:who.tile;if(i>=0&&i<TILES&&(who!=='me'||n<=.12))for(const s of this.atPlace(who,i).slice(0,2))way.push(disc(s.to,ROOM+.2));
  if(e&&this.put)way.push(...stood({x:e.x,z:e.z,heading:Math.atan2(tileSpot(this.put.tile).x-e.x,tileSpot(this.put.tile).z-e.z)},'kneel'));
  // Off the straight line to the player's place too, when there is anywhere to go.
  const line:Floor[]=[];if(who==='me'&&i>=0&&i<TILES&&n<=.12){const t=tileSpot(i),d=gap(by,t);for(let k=1;k<Math.min(d,5);k+=.8)line.push(disc({x:by.x+(t.x-by.x)*k/d,z:by.z+(t.z-by.z)*k/d},ROOM));}
  if(line.length&&this.send(h,'stand',this.nearby(h,own,[...way,...line]).slice(0,18),true)>=0){h.rest=.6;return;}
  if(this.send(h,'stand',this.nearby(h,own,way).slice(0,18),true)<0){const p=this.loose(h,undefined,way);if(p){w.book(p);this.trips.set(h,this.trip(h,'stand'));}else if(this.laden(h))this.stepBack(h);}h.rest=.6;
 }
 // ---- the player on foot -------------------------------------------------------
 /** The place the mat in the player's hands is for. */
 private aim(){const h=this.me.hands(OUT);let free=this.openTiles(true);
  // Stood there with a mat while one of the crew has only set off for theirs: that place is the player's, and the crew find another.
  if(!free.length&&this.hands>=TILES){const can=(o:Hand)=>o.tile>=0&&open(this.s.tiles,o.tile)&&!this.covered(o.tile),c=this.crew.find(o=>o.job==='fetch'&&can(o))??this.crew.find(o=>o.job==='carry'&&can(o)&&(o.walk.left>1.5||o.kept>1.5));
   if(c){c.walk.stop();c.kept=0;if(c.job==='fetch'){c.tile=c.src=-1;c.job='idle';c.t=0;c.rest=.2;}else{c.tile=-1;c.tile=this.soon[0]??-1;c.ask=0;}free=this.openTiles(true);}}
  if(free.length){const d=(i:number)=>gap(tileSpot(i),h),best=free.reduce((a,b)=>d(b)<d(a)?b:a);if(this.hands>=TILES||!free.includes(this.hands)||d(best)<d(this.hands)-.25)this.hands=best;}else if(!open(this.s.tiles,this.hands)||this.crew.some(c=>c.tile===this.hands))this.hands=TILES;}
 /** How far the mat in the player's hands is from its place. */
 get miss(){if(this.hands<0||this.hands>=TILES)return null;const h=this.me.hands(OUT),t=tileSpot(this.hands),q=Math.PI/2;return {x:h.x-t.x,z:h.z-t.z,yaw:wrapAngle(this.me.heading-Math.round(this.me.heading/q)*q)};}
 /** no more swapping of places before this, or two of them would do it for ever */private swap=0;
 /** seconds by the place their mat goes with no button, shuffling about or not */private fuss=0;/** who the button was held back for last, and until when that counts */private holder:Hand|null=null;private wayTill=0;
 /** m/s, over the last third of a second */private going=0;
 private foot(dt:number,input:JobInput,look:boolean){
  const p=this.put,me=this.me,want=p?{x:0,z:0}:input.want??{x:0,z:0},push=Math.hypot(want.x,want.z)>.12;if(this.hands>=0&&!p)this.aim();this.fallen=p?this.fallen+dt:0;this.wish=want;
  const was={x:me.x,z:me.z,heading:me.heading};if(push&&me.plan)me.stop();
  // Feet still while the mat goes down with one of the crew close by: it would swing round with them.
  if(p&&this.fallen<.46&&this.crew.some(h=>gap(h.walk,me)<2.6))me.halt();
  else if(me.plan){if(look&&me.left>0&&!this.stillClear('me')||me.busy&&!this.tread('me',dt))me.stop();}
  else{
   const solids=this.around('me'),pace=p||this.hands>=0?LADEN:1,how=this.how('me'),old=stood(was,how),free=()=>this.may('me',old,stood(me,how));
   // Up against somebody they go along them, as they would along a wall.
   const go=(x:Pt)=>{me.step(dt,x,solids,pace);if(free())return true;const h=me.heading;me.heading=was.heading;if(free())return true;Object.assign(me,was,{heading:h});if(free()){me.halt();return !push;}Object.assign(me,was);me.halt();return false;};
if(go(want)||!push){if((this.along-=dt)<=0)this.slip=0;if(push&&gap(was,me)<.1*SITE_WALK*dt)this.pastCorner(dt,was,want,pace,how);}else this.pastThem(dt,was,want,solids,pace,how);
  }
  // Stood with a mat, or trying to get on, and nothing to press: they are waiting for somebody.
  // Shuffling along behind somebody a hand's breadth at a time is waiting too, and so is having to edge round them with a mat.
  this.going+=(gap(was,me)/dt-this.going)*Math.min(1,dt/.3);const creep=push&&this.going<.2*SITE_WALK*Math.min(1,Math.hypot(want.x,want.z))&&this.crew.some(h=>gap(h.walk,me)<1.3);
  const i=this.hands,late=!p&&i>=0&&i<TILES&&gap(me,tileSpot(i))<1.7;this.fuss=late&&!this.ready()?this.fuss+dt:Math.max(0,this.fuss-dt*(this.hands<0||p?9:1));
  const on=!creep&&!(late&&this.fuss>1.8)&&!(push&&this.slip&&this.hands>=0)&&(gap(was,me)>.1*dt||Math.abs(wrapAngle(me.heading-was.heading))>.1*dt);const by=p?null:this.blocked;/* on the way round the mat to its next connector, and somebody stood there */const stuck=!!p&&me.busy&&!on&&this.fallen>.6;this.waits=!stuck&&(p||on&&!by||!(push||this.hands>=0||by)||this.ready())?Math.max(0,this.waits-dt*(p?9:3)):this.waits+dt;
  // Both after the same mat: the player has it, and the other one comes back for the next.
  if(look&&by?.job==='fetch'&&this.waits>.8){by.walk.stop();by.tile=by.src=-1;by.job='idle';by.t=by.kept=0;by.rest=.2;}
  if(by){this.holder=by;this.wayTill=this.s.time+3;}else if(this.s.time>this.wayTill)this.holder=null;
  if(look&&this.waits>.8)for(const h of this.crew)if(!h.walk.busy&&(h.job==='idle'||h.job==='back'||h.job==='carry'&&(h===this.holder||h.kept>0||!(h.tile>=0&&open(this.s.tiles,h.tile))))&&(h===this.holder||this.inWay(h)))this.makeRoom(h,'me');
  // Held up: whoever is stood there steps aside, and the screen says who it is about.
  const held=creep||(push||me.route&&me.busy)&&gap(was,me)<.1*dt&&Math.abs(wrapAngle(me.heading-was.heading))<.1*dt;this.pressed=held?this.pressed+dt:Math.max(0,this.pressed-dt*2);
  const wait=this.blocked;this.barred=wait?this.barred+dt:0;if(this.pressed>.7||this.barred>.7){const n=wait??this.crew.reduce((a,h)=>gap(h.walk,me)<gap(a.walk,me)?h:a);if(gap(n.walk,me)<2)this.tell(wait?'Give '+this.nameOf(n)+' a second there.':'Mind '+this.nameOf(n)+'. Go round.');}
  if(p&&this.mode==='join'&&!(p.keys<=0)){
   if(input.hold){p.turn=Math.min(1.3,p.turn+dt/.62);if(p.turn>=1.3)this.turned(false);}
   else if(p.turn>=.82)this.turned(p.turn<1.16);else p.turn=Math.max(0,p.turn-dt*3);
  }
 }
 /** seconds the player has stood waiting for somebody */waits=0;private barred=0;/** which way they are going along somebody */private slip=0;/** and for how long still, once there is room again */private along=0;
 /** Up against somebody who is not square in front of them: sideways along the free side, still facing on, as anybody would turn a shoulder. Square on, they stop. */
 private pastThem(dt:number,was:Pose,want:Pt,solids:readonly PedestrianSolid[],pace:number,how:How){
  const me=this.me,n=Math.hypot(want.x,want.z),f={x:want.x/n,z:want.z/n},o=this.crew.reduce((a,h)=>gap(h.walk,was)<gap(a.walk,was)?h:a).walk,off=(was.x-o.x)*f.z-(was.z-o.z)*f.x;
  if(!this.slip){if(Math.abs(off)<SQUARE)return;this.slip=Math.sign(off);}this.along=.5;
  const old=stood(was,how),go=SITE_WALK*pace*.6*Math.min(1,n)*dt,to=ease(was.heading,Math.atan2(f.x,f.z),dt,TURN);
  for(const a of [.6,1.1,1.57,1.9,2.3]){const c=Math.cos(a),k=Math.sin(a)*this.slip,q={x:was.x+(f.x*c+f.z*k)*go,z:was.z+(f.z*c-f.x*k)*go};if(!pedestrianSegmentClear(was,q,solids))continue;for(const heading of [to,was.heading])if(this.may('me',old,stood({...q,heading},how))){Object.assign(me,q,{heading});return;}}
  this.slip=0;
 }
 /** Caught by no more than a shoulder on the corner of a pallet or the machine: round it, still facing on. */
 private pastCorner(dt:number,was:Pose,want:Pt,pace:number,how:How){
  const me=this.me,kit=this.around('me',false),n=Math.hypot(want.x,want.z),f={x:want.x/n,z:want.z/n},on=(side:number,far:number)=>({x:was.x-f.z*side+f.x*far,z:was.z+f.x*side+f.z*far});if(pedestrianClear(on(0,.06),kit))return;
  for(const d of [.04,.08,.12,.16,.2])for(const s of [1,-1]){if(!pedestrianClear(on(d*s,.3),kit)||!pedestrianSegmentClear(was,on(d*s,-d*.3),kit))continue;/* a touch back as well: nothing on a site stands dead square */const go=Math.min(d,SITE_WALK*pace*.5*Math.min(1,n)*dt),q=on(s*go,-go*.3);if(!this.may('me',stood(was,how),stood({...q,heading:me.heading},how)))continue;Object.assign(me,q);return;}
 }
 /** Somebody in the way of the mat the player is about to take or put down. */
 private get blocked():Hand|null{const m=this.mode,on=(how:How)=>this.crew.find(h=>clash(stood(this.me,how),this.taken(h),.012))??null;if(m==='walk')return this.nearLoad()&&this.spare.length?on('carry'):null;if(m==='carry'){const e=this.miss;if(!e||Math.hypot(e.x,e.z)>=.62)return null;const h=on('lay');if(h||this.landing)return h;const mine=this.coming(this.hands,{x:0,z:0,yaw:0});return this.crew.find(c=>clash(mine,this.taken(c),0))??null;}return null;}
 private turned(sweet:boolean){const p=this.put!;p.turn=0;p.keys--;if(!sweet)p.clean=false;this.say(sweet?'key':'over',sweet?'':'Bit far. Let go on the green.');if(!p.keys)this.finish();}
 private finish(){const p=this.put!;this.s.tiles[p.tile]=3;this.s.mine++;if(p.clean){this.s.clean++;this.streak++;}else this.streak=0;this.put=null;this.hands=-1;this.me.stop();this.say('join',p.clean?this.streak>2?this.streak+' clean ones on the trot.':'Lovely. Dead flush.':'That’s in.');}
 /** Where the fasteners being turned are: along the edge that meets a mat already down. */
 keySpot(k:number):Pt|null{const p=this.put;if(!p)return null;const t=tileSpot(p.tile),d=p.side,u=(k%2?1:-1)*.28;return {x:t.x+d.x*PITCH/2+Math.abs(d.z)*u,z:t.z+d.z*PITCH/2+Math.abs(d.x)*u};}
 private side(from:Pt,i:number):Pt|null{const t=tileSpot(i),ways=needs(i).map(n=>{const q=tileSpot(n);return {x:Math.sign(q.x-t.x),z:Math.sign(q.z-t.z)};});return ways.sort((a,b)=>gap({x:t.x+a.x,z:t.z+a.z},from)-gap({x:t.x+b.x,z:t.z+b.z},from))[0]??null;}
 /** Next to the machine, either side, where a driver climbs up. */
 steps(){const p=this.motion.pose;return [at(p,1.06,.15),at(p,-1.06,.15)];}
 private offLoad(l:Load,p:Pt){const q=at({x:0,z:0,heading:-l.yaw},p.x-l.x,p.z-l.z);return Math.hypot(Math.max(0,Math.abs(q.x)-MAT_CARGO.hx),Math.max(0,Math.abs(q.z)-MAT_CARGO.hz));}
 /** Where to walk to to climb up: out of reach of the mats, or the button would offer one of those instead. */
 cabSpots():Spot[]{const p=this.motion.pose,solids=this.around('me',false);return [1.06,1.3,1.55].flatMap(x=>[x,-x].flatMap(q=>[.15,-.25].map(z=>({to:at(p,q,z),face:p,less:0})))).filter(o=>pedestrianClear(o.to,solids)&&!(this.spare.length&&this.s.loads.some(l=>this.usable(l)&&this.offLoad(l,o.to)<.66)));}
 nearLoad():Load|null{const d=(l:Load)=>{const q=at({x:0,z:0,heading:-l.yaw},this.me.x-l.x,this.me.z-l.z);return Math.hypot(Math.max(0,Math.abs(q.x)-MAT_CARGO.hx),Math.max(0,Math.abs(q.z)-MAT_CARGO.hz));};return this.s.loads.filter(l=>this.usable(l)&&d(l)<.62).sort((a,b)=>d(a)-d(b))[0]??null;}
 ready():Ready|null{
  const m=this.mode,p=this.motion.pose;if(m==='drive')return Math.abs(p.speed)<.06&&!this.held&&p.fork<.5&&this.s.tiles.some(t=>t===0)&&this.s.loads.some(l=>l.at==='down'&&l.left>0)&&this.steps().some(q=>pedestrianClear(q,this.around('me')))?{act:'down',verb:'GET DOWN',label:'lay some mats'}:null;
  if(m==='kick')return this.me.busy?null:{act:'kick',verb:'KICK',label:'it home'};if(m==='join')return this.me.busy?null:{act:'join',verb:'HOLD',label:'let go on green',hold:true};
  if(m==='carry'){const e=this.miss;return e&&Math.hypot(e.x,e.z)<.62&&!this.blocked?{act:'put',verb:'DROP IT',label:Math.hypot(e.x,e.z)<.17&&Math.abs(e.yaw)<.2?'bang on':'in the gap'}:null;}
  if(m!=='walk')return null;const l=this.nearLoad(),cab=this.steps().some(q=>gap(q,this.me)<.75);if(l&&this.spare.length&&!this.blocked)return {act:'take',verb:'TAKE ONE',label:l.left+' left'};return cab?{act:'up',verb:'GET IN',label:'forklift'}:null;
 }
 press(){
  const r=this.ready();if(!r)return;const me=this.me,s=this.s;
  if(r.act==='down'){const q=this.steps().filter(o=>pedestrianClear(o,this.around('me'))).sort((a,b)=>b.z-a.z)[0];Object.assign(me,q);me.stop();me.heading=this.motion.pose.heading;s.aboard=false;this.motion.pose.speed=0;this.say('down');}
  else if(r.act==='up'){s.aboard=true;me.stop();this.say('up');}
  else if(r.act==='take'){const l=this.nearLoad()!,t=this.openTiles();l.left--;this.hands=t.length?t.reduce((a,b)=>gap(tileSpot(b),me)<gap(tileSpot(a),me)?b:a):TILES;me.stop();this.say('take',l.left===0?'Last one off that pallet.':'');}
  else if(r.act==='put'){
   const l=this.landing;if(!l)return;const {good}=l,i=this.hands,t=tileSpot(i),q=Math.PI/2,h=forward(Math.round(me.heading/q)*q),side=this.side(me,i);
   this.put={tile:i,x:l.x,z:l.z,yaw:l.yaw,keys:side?GUESS.keys:0,turn:0,clean:good,wide:!good,side:side??{x:0,z:-1}};this.hands=-1;const stand=side??{x:-h.x,z:-h.z},to={x:t.x+stand.x*OUT,z:t.z+stand.z*OUT};if(!me.goTo(to,t,this.around('me')))me.goTo(me,t,this.around('me'));
   this.say(good?'clunk':'put',good?'Bang on.':'Bit off. Kick it home.');if(good)this.home();}
  else if(r.act==='kick'){const o=this.put!;o.x*=.36;o.z*=.36;o.yaw*=.36;if(Math.hypot(o.x,o.z)<.05&&Math.abs(o.yaw)<.09){o.x=o.z=o.yaw=0;this.say('clunk','In.');this.home();}else this.say('kick');}
 }
 /** Down flush. The very first mat has nothing to join on to. */
 private home(){const p=this.put!;s2(this.s,p.tile);if(p.keys<=0)this.finish();}
 /** Everything as it stands, for the save. Mats in hands are counted by what is missing. */
 save():MatSave{const s=this.s;s.fork=this.motion.save();s.me={x:this.me.x,z:this.me.z};return s;}
}
const s2=(s:MatSave,i:number)=>{s.tiles[i]=2;};
export const TRUCK_SIDE=TRUCK.x-TRUCK.hx;
export type Score={stars:number;total:number;tip:number;late:number;lines:{text:string;points:number}[]};
export function score(s:MatSave):Score{
 const late=Math.max(0,Math.round(s.time-GUESS.due)),lines:Score['lines']=[],wait=Math.round(s.short);let total=100;const off=(text:string,n:number)=>{if(n>0){lines.push({text,points:-n});total-=n;}};
 off('Crew stood waiting for mats, '+wait+' s',Math.min(30,Math.floor(wait/3)));off(s.bumps+(s.bumps===1?' bump':' bumps'),Math.min(30,s.bumps*5));off('First vehicle held '+late+' s',Math.min(40,Math.ceil(late/6)));
 if(s.clean){const n=Math.min(15,s.clean*2);lines.push({text:s.clean+(s.clean===1?' mat':' mats')+' you laid dead flush',points:n});total+=n;}
 total=Math.max(0,total);return {stars:total>=90?3:total>=65?2:1,total,tip:Math.round(GUESS.tip*clamp(total/110,0,1)),late,lines};
}
