/** The player at the wheel of the forklift that comes on the back of the
 * SteelShield lorry. It is the same ForkliftMotion, levers and optional assist
 * as every other manual job; this file only knows this job's kit, marks and
 * order of work. Pure game maths: no rendering, no storage, not operating
 * guidance. */
import {F25,ForkliftAssist,ForkliftMotion,missedChannels,penetration,route,stillageSolids,axle,at,wrapAngle,type AssistStep,type CargoProfile,type Chassis,type ForkInput,type ForkPose,type Pt,type Solid,type StillagePose,type Support} from '../plant/forklift-motion';
import {BAYS,GROUND_X,LORRY,MOUNT,SITE,SITE_SECONDS,STILLAGE,TMF,TMF_LOAD,siteRun,type MachinePose} from './steelshield-moves';
const Q=Math.PI/2,AXLE=F25.frontAxle;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
/** Measured on the baked model, with the mast run out as it is for any lift. */
export const TRUCK_FORKLIFT:Chassis={rear:AXLE-TMF.tail,face:AXLE+.42,half:TMF.half,wheelbase:TMF.wheelbase,/* one wheel at the back: it turns tighter than a counterbalance */maxSteer:.8,heel:AXLE+TMF.heel+TMF.reach,carriage:.55};
export const STEEL_CARGO:CargoProfile={hx:STILLAGE.hz,hz:STILLAGE.hx,slab:STILLAGE.top,height:1.25,loaded:1.25,foot:.16,footX:STILLAGE.hz-.06,footZ:STILLAGE.hx-.04,tineAt:STILLAGE.pocket,channelBottom:.03,channelWalls:[[0,.31],[-1.215,.685],[1.215,.685]],engageMin:1.28,engageMax:1.68,forkTip:AXLE+TMF.tip+TMF.reach};
export type DriveKind='unload'|'load';
export type DriveStage='hung'|'work'|'park'|'mount'|'done';
/** Where the truck forklift lives while the fence goes up. Either way round.
 * GUESS: that it and its lorry wait on site for the empties. */
export const PARK={x:-7.8,z:LORRY.z+10.3,alongX:.8,alongZ:.5} as const;
const TAIL=LORRY.z-LORRY.tail,ROOF=1.35;
/** The lorry's own fork pockets, seen as something the forks go into. */
const POCKET:StillagePose={x:LORRY.x,z:TAIL-STEEL_CARGO.hz,y:TMF.pocketY-STEEL_CARGO.slab-.005,yaw:0};
const DECK:Support={id:'lorry-deck',x:LORRY.x,z:LORRY.z-LORRY.deckZ,hx:4.03,hz:1.149,yaw:Q,y:LORRY.deckY,label:'lorry'};
/** The lorry is solid all the way down, but for the two pockets at the back. */
const LORRY_SOLIDS:readonly Solid[]=(()=>{
 const front=LORRY.z-LORRY.front,long=(z0:number,z1:number,y0:number,y1:number,id='lorry'):Solid=>({id,x:LORRY.x,z:(z0+z1)/2,hx:LORRY.side,hz:(z1-z0)/2,y0,y1}),low=TMF.pocketY-F25.tine-.03,high=TMF.pocketY+.025;
 return [long(front,TAIL,0,low),long(front,TAIL,high,LORRY.deckY),long(front,TAIL-.66,low,high,'pocket-end'),long(front,LORRY.z-.6,LORRY.deckY,3)];
})();
const facing=(a:number,b:number)=>Math.abs(wrapAngle(a-b)),square=(a:number,b:number)=>{const d=facing(a,b);return Math.min(d,Math.PI-d);};
export type Box={at:StillagePose;/** set down where it belongs */home:boolean;/** eased onto the mark by the crew and finished with */settled:boolean};
export type DriveSolids=readonly Solid[];
export class SteelDrive{
 readonly motion:ForkliftMotion;readonly boxes:[Box,Box];stage:DriveStage;
 /** 1 hung on the lorry with the mast drawn in, 0 wheels down with the forks still in the pockets. */
 hang:number;private from:ForkPose|null=null;
 /** Which stillage is on the player's forks. */
 carrying:0|1|null=null;
 /** The site forklift, once it has been asked to take the front one. */
 site:{u:number;held:boolean;/** seconds stopped, then seconds of going back the way it came */wait:number;back:number}|null=null;siteDone=false;
 assistOn=false;private assist:ForkliftAssist|null=null;private plan='';
 knocks=0;seconds=0;input:ForkInput={throttle:0,steer:0,lift:0};
 constructor(readonly kind:DriveKind,park?:{x:number;z:number;heading:number;fork:number}){
  const load=kind==='load',start=load?park??{...PARK,heading:Q,fork:.16}:{x:LORRY.x,z:MOUNT.z+TMF.reach,heading:Math.PI,fork:TMF.pocketY-.005};
  this.motion=new ForkliftMotion(start.x-Math.sin(start.heading)*AXLE,start.z-Math.cos(start.heading)*AXLE,start.heading,STEEL_CARGO,TRUCK_FORKLIFT);this.motion.pose.fork=start.fork;
  this.boxes=BAYS.map(b=>({at:{x:load?GROUND_X:LORRY.x,z:b.z,y:load?0:LORRY.deckY,yaw:Q},home:false,settled:false})) as [Box,Box];
  this.stage=load?'work':'hung';this.hang=load?0:1;
 }
 private spot(i:0|1){return this.kind==='unload'?{x:GROUND_X,z:BAYS[i].z,y:0}:{x:LORRY.x,z:BAYS[i].z,y:LORRY.deckY};}
 /** Is it really where it belongs? Checks the place, not a button press. */
 private delivered(i:0|1){const s=this.boxes[i].at,t=this.spot(i),near=this.kind==='unload'?.3:.17;return Math.abs(s.y-t.y)<.01&&Math.abs(s.x-t.x)<near&&Math.abs(s.z-t.z)<near&&square(s.yaw,Q)<.09;}
 private helped(i:0|1){return i===1&&!!this.site&&!this.siteDone;}
 /** The stillage the player is working on: the one on the forks, or the nearest still to do. */
 get target():0|1|null{
  if(this.carrying!==null)return this.carrying;const tip=at(this.motion.pose,0,this.motion.tip),todo=([0,1] as const).filter(i=>!this.boxes[i].home&&!this.helped(i));
  return todo.sort((a,b)=>Math.hypot(this.boxes[a].at.x-tip.x,this.boxes[a].at.z-tip.z)-Math.hypot(this.boxes[b].at.x-tip.x,this.boxes[b].at.z-tip.z))[0]??null;
 }
 /** Just set down, with the forks still in it: that one still owns the forks. */
 private get leaving():0|1|null{const i=this.boxes.findIndex(b=>{if(!b.home||b.settled)return false;const e=this.motion.entry(b.at);return e.inserted>-.02&&Math.abs(e.across)<2.5;});return i<0?null:i as 0|1;}
 /** Lying in the lorry's pockets, near enough to be guided in. */
 private atPockets(){const e=this.motion.entry(POCKET);return this.stage==='mount'&&e.inserted>-1.4&&e.inserted<1&&Math.abs(e.across)<.7&&Math.abs(e.yaw)<.35?e:null;}
 get canHang(){const e=this.atPockets();return !!e&&e.inserted>.5&&Math.abs(e.level)<.05&&Math.abs(e.across-this.motion.pose.shift)<.05&&Math.abs(e.yaw)<.09;}
 get siteHome(){return !this.site||this.siteDone;}
 get canCallSite(){return !this.site&&!this.boxes[1].home&&this.carrying!==1&&(this.stage==='work'||this.stage==='hung')&&!this.closeTo(1);}
 /** The player is already going in for it. */
 private closeTo(i:0|1){const t=at(this.motion.pose,0,this.motion.tip),b=this.boxes[i].at;return this.stage==='work'&&Math.hypot(t.x-b.x,t.z-b.z)<5.5;}
 callSite(){if(!this.canCallSite)return false;this.site={u:this.kind==='unload'?0:1,held:false,wait:0,back:0};return true;}
 /** The site forklift: parked, or somewhere along its own run. */
 get siteMachine():MachinePose{return siteRun(this.site&&!this.siteDone?this.site.u:0).pose;}
 get siteCarrying(){return !!this.site&&!this.siteDone&&siteRun(this.site.u).box.on==='forks';}
 private siteRect(p=this.siteMachine):Solid{const mid=(SITE.rear+SITE.forkTip)/2-SITE.axle;return {id:'site-forklift',x:p.x+Math.sin(p.heading)*mid,z:p.z+Math.cos(p.heading)*mid,hx:SITE.half+.05,hz:(SITE.forkTip-SITE.rear)/2,yaw:p.heading,y0:0,y1:2.2};}
 /** Everything the machine itself takes up, for people and the other machine to go round. */
 footprint(grow=0){const m=this.motion,c=at(m.pose,0,(m.chassis.rear+m.tip)/2);return {x:c.x,z:c.z,hx:(this.carrying!==null?STEEL_CARGO.hx:m.chassis.half)+grow,hz:(m.tip-m.chassis.rear)/2+grow,yaw:m.pose.heading};}
 private runSite(dt:number){
  const s=this.site;if(!s||this.siteDone)return;const way=this.kind==='unload'?1:-1;if(s.back>0)s.back-=dt;const u=clamp(s.u+(s.back>0?-way:way)*dt*1.15/SITE_SECONDS),next=siteRun(u),mine=this.footprint(.35),box=next.box;
  const deep=(at:ReturnType<typeof siteRun>)=>[this.siteRect(at.pose),...at.box.on==='forks'?[{...at.box,hx:STILLAGE.hx+.1,hz:STILLAGE.hz+.1,yaw:0}]:[]].reduce((n,r)=>n+penetration({...r,yaw:r.yaw??0},mine),0);
  // It may always move apart from the other machine, never closer.
  s.held=deep(next)>deep(siteRun(s.u))+1e-4;
  // Nose to nose for a few seconds: its driver backs up and lets the player through.
  if(s.held){s.wait+=dt;if(s.back>0)s.back=0;else if(s.wait>2.5){s.wait=0;s.back=4;}return;}
  s.wait=0;s.u=u;if(s.back>0&&box.on==='forks')this.boxes[1].home=this.boxes[1].settled=false;this.boxes[1].at={x:box.x,y:box.y,z:box.z,yaw:Q};if(box.on===(this.kind==='unload'?'ground':'lorry'))this.boxes[1].home=this.boxes[1].settled=true;if(u===(way>0?1:0)&&s.back<=0)this.siteDone=true;
 }
 solids(extra:DriveSolids):Solid[]{
  const t=this.stage==='work'?this.leaving??this.target:null,out:Solid[]=[...LORRY_SOLIDS,this.siteRect(),...extra];
  this.boxes.forEach((b,i)=>{if(i!==t)out.push(...stillageSolids(b.at,STEEL_CARGO).map(s=>({...s,id:'other-'+s.id})));});return out;
 }
 parked(p=this.motion.pose){const a=axle(p);return Math.abs(p.speed)<.05&&p.fork<.42&&Math.abs(p.tilt)<.02&&Math.abs(a.x-PARK.x)<PARK.alongX&&Math.abs(a.z-PARK.z)<PARK.alongZ&&square(p.heading,Q)<.3;}
 /** One step at the levers. `read` is what the player is doing with the controls. */
 step(read:ForkInput,dt:number,extra:DriveSolids):{event:'pickup'|'drop'|'bump'|'home'|'down'|'hung'|null;say?:string}{
  if(this.stage==='done')return {event:null};this.seconds+=dt;this.runSite(dt);const m=this.motion;
  // The crew bar it the last bit onto the mark once the forks are out of it.
  this.boxes.forEach((b,i)=>{if(!b.home||b.settled||this.leaving===i)return;const t=this.spot(i as 0|1),k=Math.min(1,dt*3);b.at={...b.at,x:b.at.x+(t.x-b.at.x)*k,z:b.at.z+(t.z-b.at.z)*k,yaw:b.at.yaw+wrapAngle((Math.sin(b.at.yaw)>0?Q:-Q)-b.at.yaw)*k};if(Math.hypot(t.x-b.at.x,t.z-b.at.z)<.004){b.at={...t,yaw:Q};b.settled=true;}});
  this.input=this.assistOn?this.assisted(dt):read;
  if(this.stage==='hung'||this.from){
   // Forks up lets the machine down, forks down picks it up: they are holding on to the lorry.
   // GUESS: the order (mast out, then down; up, then mast in). The principle is from makers' own pages.
   const was=this.hang;this.hang=clamp(this.hang-this.input.lift*dt*.5);
   if(this.stage==='hung'){if(this.hang<=0){this.stage='work';m.pose.fork=TMF.pocketY-.005;return {event:'down',say:'Wheels down. Reverse straight back out of the pockets.'};}if(Math.abs(this.input.throttle)>.3&&was>.02)return {event:null,say:'It is still hanging on the lorry. Hold LIFT to let the wheels down.'};return {event:null};}
   if(this.hang>=1){if(this.finished){this.stage='done';return {event:'hung'};}return {event:null};}if(this.hang<=0){this.from=null;}return {event:null};
  }
  if(this.canHang&&this.input.lift<0){this.from={...m.pose};m.pose.speed=0;m.pose.steer=0;this.hang=.001;return {event:null};}
  const pockets=this.atPockets(),t=this.stage==='work'?this.leaving??this.target:null,load=pockets?POCKET:t===null?null:this.boxes[t].at,fast=Math.abs(m.pose.speed);m.bump=null;
  // The pockets guide the forks like any other channels, but there is nothing in them to lift.
  const input=pockets&&this.input.lift>0&&pockets.inserted>.05?{...this.input,lift:0}:this.input;
  const r=m.step(input,dt,this.solids(extra),[DECK],load);if(t!==null&&!pockets&&r.stillage)this.boxes[t].at=r.stillage;
  let say=r.issue;
  if(r.event==='pickup'){this.carrying=t;this.boxes[t!].home=false;}
  if(r.event==='drop'){this.carrying=null;if(this.delivered(t!)){this.boxes[t!].home=true;return {event:'home',say:this.both?this.next():'On the mark. Ease the forks down a touch and reverse out.'};}say=this.kind==='unload'?'Not on the mark yet. Pick it up again and line up with the outline.':'Not on its place yet. Pick it up again and square it to the outline.';}
  if(r.event==='bump'){
   /* Somebody else moved into the way: stop and carry on when it is clear. Anything else is the player's to sort out. */if(this.assistOn&&m.bump!=='site-forklift'&&m.bump!=='person'){this.assist=null;this.assistOn=false;}
   if(fast>.25){if(!this.assistOn)this.knocks++;say=this.words(m.bump);}
  }else if(m.bump&&Math.abs(this.input.throttle)>.2)say=this.words(m.bump);
  if(this.stage==='work'&&this.boxes.every((b,i)=>b.settled||this.helped(i as 0|1))&&this.clear())this.stage=this.kind==='unload'?'park':'mount';
  if(this.stage==='park'&&this.finished&&this.parked())this.stage='done';
  return {event:r.event,...say?{say}:{}};
 }
 /** Both stillages where they belong and the site forklift out of the way. */
 private get finished(){return this.boxes.every(b=>b.settled)&&this.siteHome;}
 private get both(){return this.boxes.every(b=>b.home);}
 private next(){return this.kind==='unload'?'Both down. Ease the forks down a touch and reverse out.':'Both on. Reverse out, then take the forklift round to the back of the lorry.';}
 /** Forks out of whatever they were last in. */
 private clear(){return this.boxes.every(b=>{const e=this.motion.entry(b.at);return e.inserted<-.02||Math.abs(e.across)>2.5;});}
 private words(id:string|null){
  const t=this.target;
  if(id==='person')return 'Crew in the way. Stop and wait.';if(id==='site-forklift')return 'That is the site forklift. Give it room.';if(id==='pocket-end')return 'Forks are home. Hold LOWER to lift the machine onto the lorry.';
  if(id?.startsWith('stillage')&&t!==null)return this.stage==='mount'?'Line the forks up with the two pockets.':missedChannels(this.motion.entry(this.boxes[t].at));
  if(id?.startsWith('other-'))return 'That is the other stillage. Reverse and go round it.';if(id==='lorry')return this.stage==='mount'?'Forks at pocket height, then in straight.':'That is the lorry. Reverse and line up again.';
  if(id==='panel')return 'That is the fence. Reverse away from it.';if(id==='edge')return 'That is the edge of the yard.';return 'Something is in the way. Reverse and go round it.';
 }
 /** One short line: the very next thing to do. */
 guide():string{
  if(this.stage==='hung')return 'Chains are off. Hold LIFT: the forks push up in the lorry and let the wheels down.';
  if(this.from&&this.hang>=1)return 'Hung and ready. The site forks are still working.';
  if(this.from)return 'Keep holding LOWER until the forklift hangs on the lorry.';
  const m=this.motion,p=m.pose;
  if(this.stage==='mount'){
   const e=this.atPockets();if(this.canHang)return 'Forks are home. Hold LOWER to pick the machine up off the road.';if(!e)return 'Round to the back of the lorry, forks facing it. Raise them to the two pockets.';
   return Math.abs(e.level)>.05?(e.level>0?'Lower':'Raise')+' the forks to the pockets: '+(TMF.pocketY-.06).toFixed(2)+' m.':'Straight in, slowly, until the forks stop.';
  }
  if(this.stage==='park'&&this.parked())return 'Parked. The site forks are still working.';
  if(this.stage==='park')return 'Park up behind the lorry in the marked box. Forks low.';
  const t=this.target;if(t===null)return this.next();
  const name=t?'front':'rear',s=this.boxes[t].at;
  if(m.carrying){
   if(this.kind==='unload'){if(s.x-STEEL_CARGO.hz<LORRY.x+LORRY.side+.05)return 'Raise it clear of the lorry, then reverse straight back.';return this.over(t)?'Over the mark. Lower it to the ground.':'Set the '+name+' stillage down on its outline.';}
   if(p.fork<LORRY.deckY+STEEL_CARGO.slab+.05&&s.x<GROUND_X-.9)return 'Raise it above the lorry bed before you go in.';return this.over(t)?'Over its place. Lower it onto the lorry.':'Take the '+name+' stillage to its outline on the lorry.';
  }
  const e=m.entry(s);if(e.engaged)return 'Forks are home. Raise to take the weight.';
  if(this.leaving!==null)return 'Ease the forks down a touch and reverse out.';
  if(e.inserted>-1.6&&e.inserted<1.3&&Math.abs(e.across)<1&&Math.abs(e.yaw)<.4)return Math.abs(e.level)>.1?(e.level>0?'Lower':'Raise')+' the forks to the channels: '+(s.y+STEEL_CARGO.slab-.06).toFixed(2)+' m.':e.square?'Lined up. Drive in slowly to the heels.':'Line up square with the two channels.';
  const start=this.kind==='unload'&&this.seconds<14&&p.heading>2.6;return start?'Reverse straight out of the pockets, then round to the side of the lorry.':'Go to the '+name+' stillage'+(this.kind==='unload'?' on the lorry':'')+'. Come at it from the open side.';
 }
 private over(t:0|1){const s=this.boxes[t].at,h=this.spot(t),near=this.kind==='unload'?.3:.17;return Math.abs(s.x-h.x)<near&&Math.abs(s.z-h.z)<near&&square(s.yaw,Q)<.09;}
 /** Where the work is, for the marker over it. */
 get focus():{x:number;y:number;z:number;kind:'pick'|'drop'|'park'|'mount'}|null{
  if(this.stage==='park')return {x:PARK.x,y:.2,z:PARK.z,kind:'park'};if(this.stage==='mount'||this.stage==='hung')return {x:LORRY.x,y:TMF.pocketY,z:TAIL,kind:'mount'};
  const t=this.target;if(t===null||this.stage==='done')return null;if(this.motion.carrying){const h=this.spot(t);return {x:h.x,y:h.y,z:h.z,kind:'drop'};}const s=this.boxes[t].at;return {x:s.x,y:s.y+1.3,z:s.z,kind:'pick'};
 }
 /** How far the fork tips are from something they are about to go into or come out of. */
 get reachFor(){const m=this.motion,tip=at(m.pose,0,m.tip),d=this.boxes.map(b=>penetration({x:b.at.x,z:b.at.z,hx:STILLAGE.hx+1.6,hz:STILLAGE.hz+1.6,yaw:0},{x:tip.x,z:tip.z,hx:.5,hz:.5,yaw:0}));return this.carrying!==null||this.leaving!==null||d.some(n=>n>0)||this.stage==='mount'&&Math.hypot(tip.x-LORRY.x,tip.z-TAIL)<2.4||Math.abs(m.pose.x-LORRY.x)<1&&m.pose.z<TAIL+4.4;}
 /** Drawn position: the driven pose, or somewhere between that and hung. `mast` is how far it is run out. */
 view(){
  const m=this.motion,p=m.pose;if(this.stage!=='hung'&&!this.from&&this.stage!=='done'||this.stage==='done'&&this.kind==='unload')return {x:axle(p).x,z:axle(p).z,heading:p.heading,y:0,fork:p.fork,mast:1};
  const up=clamp(this.hang/.55),inn=clamp((this.hang-.55)/.45),base=this.from?axle(this.from):{x:LORRY.x,z:MOUNT.z+TMF.reach},h0=this.from?.heading??Math.PI,k=clamp(this.hang*3);
  return {x:base.x+(LORRY.x-base.x)*k,z:base.z+(MOUNT.z+TMF.reach-base.z)*up-TMF.reach*inn,heading:h0+wrapAngle(Math.PI-h0)*k,y:TMF.hang*up,fork:TMF.pocketY-.005-(TMF.hang-.005)*up,mast:1-inn};
 }
 // ---- the optional assist: the same levers, worked for you ----
 toggleAssist(){this.assistOn=!this.assistOn;this.assist=null;if(this.assistOn)this.motion.release();}
 private assisted(dt:number):ForkInput{
  const still:ForkInput={throttle:0,steer:0,lift:0};if(this.stage==='hung')return {...still,lift:.8};if(this.from||this.canHang&&Math.abs(this.motion.pose.speed)<.05)return {...still,lift:-.8};
  const t=this.target,key=this.stage+t+(this.motion.carrying?'c':'');
  if(!this.assist||this.plan!==key||this.assist.done&&this.stage!=='park'){this.plan=key;this.assist=new ForkliftAssist(steelPlan(this.kind,this.stage,t===null?null:this.boxes[t].at,this.motion,t));}
  // Standing still for a while with nobody in the way: look again at the job from here.
  const p=this.motion.pose,mark=p.x+p.z*3+p.fork*7+p.heading;if(Math.abs(mark-this.stall.mark)>.12)this.stall={mark,for:0};else if((this.stall.for+=dt)>4){this.stall.for=0;this.assist=null;return still;}
  const way=this.giveWay(this.assist.input(this.motion,t===null?null:this.boxes[t].at,dt),dt);return way;
 }
 private stuck=0;private stall={mark:0,for:0};
 /** With the assist on, the site forklift goes first and this one waits; if they
  * are nose to nose, this one backs off. */
 private giveWay(i:ForkInput,dt:number):ForkInput{
  if(!this.site||this.siteDone||this.site.back>0||!i.throttle){this.stuck=Math.max(0,this.stuck-dt);return i;}
  const s=this.siteRect(),f=this.footprint(.3),p=this.motion.pose,near=(d:number)=>penetration({...s,yaw:s.yaw??0},{...f,x:f.x+Math.sin(p.heading)*d,z:f.z+Math.cos(p.heading)*d}),dir=Math.sign(i.throttle);
  const now=near(0)+.01;if(near(dir*.5)<=now&&near(dir*1.5)<=now){this.stuck=0;return i;}
  this.stuck+=dt;return this.site.held&&this.stuck>1&&near(-dir*.4)<=near(dir*.1)?{throttle:-dir*.5,steer:0,lift:0}:{throttle:0,steer:i.steer,lift:0};
 }
}
/** Routes for the assist, always starting from where the machine stands. */
function steelPlan(kind:DriveKind,stage:DriveStage,s:StillagePose|null,m:ForkliftMotion,t:0|1|null):AssistStep[]{
 const P=(x:number,z:number):Pt=>({x,z}),p=m.pose,a=axle(p),from=P(a.x,a.z),fork=(top:number):AssistStep=>({kind:'fork',top}),drive=(pts:Pt[],reverse=false,speed?:number):AssistStep=>({kind:'drive',path:route(pts,2),reverse,...speed?{speed}:{}});
 const carry=.42,over=ROOF+.14,west=facing(p.heading,-Q)<.5,south=facing(p.heading,Math.PI)<.6,out=2.6,steps:AssistStep[]=[];
 // Get to a place from which the open yard side is ahead, whatever way it is pointing.
 const start=():Pt[]=>{
  if(west){
   // Tines out level first, then down to travel; the forks may still be in a stillage.
   if(p.fork>.75){steps.push(fork(p.fork-.05),drive([from,P(Math.max(-6.2,a.x),a.z)],true),fork(carry),drive([P(Math.max(-6.2,a.x),a.z),P(out,a.z)],true));}
   // Tips already out of it: straight up to travel.
   else if(a.x>-3.15)steps.push(fork(carry),drive([from,P(out,a.z)],true));
   else steps.push(fork(Math.max(.1,p.fork-.05)),drive([from,P(Math.max(-2.9,a.x),a.z)],true),fork(carry),drive([P(Math.max(-2.9,a.x),a.z),P(out,a.z)],true));return [P(out,a.z)];
  }
  // Never a spot in front of it: reversing towards one, it would back away for ever.
  if(south){const clear=P(a.x,Math.max(LORRY.z+13.4,a.z+.4));steps.push(drive([from,clear],true,1),fork(carry));return [clear,P(a.x,PARK.z)];}
  steps.push(fork(carry));return [from];
 };
 if(stage==='park'){const pts=start();steps.push(drive([...pts,P(0,pts[0].z),P(0,PARK.z),P(PARK.x,PARK.z)]),fork(.16));return steps;}
 if(stage==='mount'){
  const up=TMF.pocketY-.005,z=LORRY.z+15.4;
  // Reverse off the lorry's side, up the yard, across, and back down in line with it.
  const down=[drive([P(LORRY.x,TAIL+3.6),P(LORRY.x,TAIL+TMF.tip+TMF.reach-.62)],false,.6)];
  // Taken over part of the way there: carry on from where it stands.
  if(south&&Math.abs(a.x-LORRY.x)<.5&&a.z>TAIL+2.3)return [drive([from,P(LORRY.x,Math.max(z-2,a.z+.4))],true,1),fork(up),drive([P(LORRY.x,Math.max(z-2,a.z+.4)),P(LORRY.x,TAIL+3.6)]),...down];
  if(facing(p.heading,0)<.5&&a.z>PARK.z-3.5&&a.z<z-2)return [fork(carry),drive([from,P(a.x,z),P(LORRY.x,z),P(LORRY.x,TAIL+3.6)]),fork(up),...down];
  if(facing(p.heading,-Q)<1.2&&a.z>PARK.z+1.5&&a.x>LORRY.x+2.2)return [fork(carry),drive([from,P(LORRY.x,z),P(LORRY.x,TAIL+3.6)]),fork(up),...down];
  const back=Math.max(-3.2,a.x);if(p.fork>.75)steps.push(fork(p.fork-.05),drive([from,P(-6.2,a.z)],true));steps.push(fork(carry));
  if(a.x<back-.1)steps.push(drive([P(Math.max(-6.2,a.x),a.z),P(back,a.z)],true));steps.push(drive([P(back,a.z),P(-7.2,a.z),P(-7.2,z),P(LORRY.x,z),P(LORRY.x,TAIL+3.6)]),fork(up),...down);return steps;
 }
 if(!s||t===null){const back=drive([from,P(a.x+3.6,a.z)],true);/* up to travel the moment the tips are out of it */if(back.kind==='drive'&&p.fork<.75)back.forks={top:carry,from:Math.max(0,-3.15-a.x)};return [fork(Math.max(.1,p.fork-.05)),back];}
 if(m.carrying){
  if(kind==='unload'){const mid=Math.max(-6.4,a.x),end=GROUND_X+TMF_LOAD,on:AssistStep[]=Math.abs(mid-end)<.12?[]:[drive([P(mid,BAYS[t].z),P(end,BAYS[t].z)],mid<end,.8)];return [fork(over),...a.x<mid-.1?[drive([from,P(mid,BAYS[t].z)],true)]:[],fork(carry),...on,{kind:'drop'}];}
  return [fork(over),drive([from,P(-7.6,BAYS[t].z),P(LORRY.x+TMF_LOAD,BAYS[t].z)],false,.8),{kind:'drop'}];
 }
 const pick=P(s.x+TMF_LOAD,s.z),top=s.y+STEEL_CARGO.slab-.02,near=P(s.x+STEEL_CARGO.hz+TMF.tip+TMF.reach+.35,s.z),lane=0;
 if(west&&Math.abs(a.z-s.z)<.05&&a.x>near.x)return [fork(top),drive([from,pick],false,.8),{kind:'pick'}];
 const pts=start();steps.push(drive([...pts,P(lane,pts[pts.length-1].z),P(lane,s.z),near]),/* off the ground there is less room to line up, so take a second look */...s.y<.5?[drive([near,P(.4,s.z)],true),drive([P(.4,s.z),near])]:[],fork(top),drive([near,pick],false,.8),{kind:'pick'});return steps;
}
