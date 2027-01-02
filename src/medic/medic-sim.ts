import {wrapAngle} from '../plant/forklift-motion';
import {StageWalk,ease} from '../changeover/stage-walk';
import {pedestrianClear,pedestrianRoute,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import {BOTTLE,DIZZY,FRIEND,LATER,PACE,PAIR,REACH,SEAT,START,TABLE,TIME,crowdHomes,grounds,hash} from './medic-plan';
/** The whole piece without a picture: who is where, what the player's hands are on and how far along it is. Nothing here knows
 * about Three.js, so a test can play it from any start at any frame rate. */
export type Phase='find'|'hello'|'take'|'lead'|'settle'|'lower'|'rise'|'water'|'grab'|'carry'|'offer'|'drink'|'later'|'dance'|'wave'|'done';
export type Cue='hello'|'arm'|'sat'|'bottle'|'given'|'drunk'|'later'|'wave'|'done';
export type Act={id:'arm'|'sit'|'bottle'|'hand'|'wave';verb:string;label:string;hold:boolean};
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n)),dist=(a:PedestrianPoint,b:PedestrianPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
export const GUEST_RADIUS=.24;
/** Closest two people's middles ever get, and the closest anybody in the crowd stands to Nia. */
export const APART=.5,ROOM=.62;
/** How much room the three of them have later on, so that a wave can be seen against what is behind it. */
const CLEAR=1.75;
const LANE={ahead:1.35,behind:3.3,wide:1.02,tail:.95};
/** Somebody in the crowd, or the friend, or the one who is dizzy. */
export interface Guest{x:number;z:number;yaw:number;vx:number;vz:number;home:PedestrianPoint;/** seconds until they drift back */wait:number;/** looks round at whoever is coming */look:number}
const guest=(p:PedestrianPoint,yaw=0):Guest=>({x:p.x,z:p.z,yaw,vx:0,vz:0,home:{x:p.x,z:p.z},wait:0,look:0});
const nearest=(p:PedestrianPoint,a:PedestrianPoint,b:PedestrianPoint)=>{const x=b.x-a.x,z=b.z-a.z,l=x*x+z*z,t=l<1e-9?0:clamp(((p.x-a.x)*x+(p.z-a.z)*z)/l);return {x:a.x+x*t,z:a.z+z*t,t};};
export const sideOf=(c:PedestrianPoint,heading:number,by:number)=>({x:c.x+Math.cos(heading)*by,z:c.z-Math.sin(heading)*by});
const ahead=(c:PedestrianPoint,yaw:number,by:number)=>({x:c.x+Math.sin(yaw)*by,z:c.z+Math.cos(yaw)*by});
/** Nia beside the one she sits down, half a step behind and turned to them. */
export const SEAT_NIA={...ahead(sideOf(SEAT,SEAT.yaw,-PAIR.half*2),SEAT.yaw,-.25),yaw:SEAT.yaw+.5};
/** In front of them, to hand the bottle over. */
export const HAND_NIA={...sideOf(ahead(SEAT,SEAT.yaw,.5),SEAT.yaw,-.2),yaw:SEAT.yaw+Math.PI};
/** At the table, facing it. */
export const TABLE_NIA={x:TABLE.x+TABLE.hx+.33,z:TABLE.z+.1,yaw:-Math.PI/2};
/** On the far side of Nia, so nobody stands between them and where it is seen from. */
export const FRIEND_SEAT=sideOf(ahead(SEAT,SEAT.yaw,-.75),SEAT.yaw,-1.4);
export class MedicSim{
 phase:Phase='find';time=0;/** seconds into this phase */at=0;
 readonly walls=grounds();readonly crowd:Guest[];
 nia:StageWalk;private pair:StageWalk|null=null;
 readonly dizzy=guest(DIZZY,DIZZY.yaw);readonly friend=guest(FRIEND,FRIEND.yaw);
 /** 0 to 1: her hand on their arm, them down on the rug, her hand to the table and back, hers to theirs, and the wave. */
 arm=0;down=0;grab=0;offer=0;waved=0;/** who has the bottle */bottle:'table'|'nia'|'both'|'guest'|'none'='table';drink=0;/** her own arm up */raise=0;
 cues:Cue[]=[];bumps=0;private trail:PedestrianPoint[]=[];private solid:PedestrianSolid[]=[];private stuck=0;/** when she said hello */private said=-1;/** the way the crew have picked */private plan:{to:string;route:PedestrianPoint[]}|null=null;
 constructor(start:PedestrianPoint=START,heading:number=START.heading){this.nia=new StageWalk(start,PACE.nia,PACE.turn);this.nia.heading=heading;this.crowd=crowdHomes().map((p,i)=>{const g=guest(p,(hash(i+70)-.5)*.5);return g;});for(const g of this.crowd)this.clearOf(g,start,ROOM+.1);}
 private clearOf(g:Guest,p:PedestrianPoint,by:number){const d=dist(g,p);if(d<by){const a=d<1e-3?0:Math.atan2(g.x-p.x,g.z-p.z);g.x=p.x+Math.sin(a)*by;g.z=p.z+Math.cos(a)*by;}}
 get led(){return !!this.pair;}
 get centre():PedestrianPoint{return this.pair??this.nia;}
 get heading(){return (this.pair??this.nia).heading;}
 get speed(){return (this.pair??this.nia).speed;}
 private go(p:Phase){this.phase=p;this.at=0;this.plan=null;this.stuck=0;}
 private cue(c:Cue){this.cues.push(c);}
 /** Where she is wanted, for the camera, the words and the crew. */
 get goal():PedestrianPoint|null{return this.phase==='find'?{x:DIZZY.x-.62,z:DIZZY.z-.5}:this.phase==='lead'?sideOf(SEAT,SEAT.yaw,-PAIR.half):this.phase==='water'?TABLE_NIA:this.phase==='carry'?HAND_NIA:null;}
 /** What the button does from here. Only ever something within arm's reach. */
 get act():Act|null{
  const n=this.centre;switch(this.phase){
   case 'hello':return {id:'arm',verb:'TAKE THEIR ARM',label:'nice and steady',hold:false};
   case 'lead':return dist(n,this.goal!)<REACH.seat?{id:'sit',verb:'SIT THEM DOWN',label:'hold',hold:true}:null;
   case 'settle':case 'lower':return {id:'sit',verb:'SIT THEM DOWN',label:'hold',hold:true};
   case 'water':return dist(n,TABLE_NIA)<REACH.table?{id:'bottle',verb:'TAKE A BOTTLE',label:'cold water',hold:false}:null;
   case 'carry':return dist(n,HAND_NIA)<REACH.hand?{id:'hand',verb:'HAND IT OVER',label:'hold',hold:true}:null;
   case 'offer':return {id:'hand',verb:'HAND IT OVER',label:'hold',hold:true};
   case 'dance':case 'wave':return {id:'wave',verb:'WAVE BACK',label:'hold',hold:true};
   default:return null;}
 }
 /** Everything solid to the player just now. `grow` makes room for two side by side. */
 private around(grow:number):PedestrianSolid[]{
  const out=this.solid;out.length=0;for(const w of this.walls)out.push(grow?{...w,halfX:w.halfX+grow,halfZ:w.halfZ+grow}:w);
  const one=(g:PedestrianPoint,id:string,r=.15)=>{if(dist(g,this.centre)<3)out.push({id,x:g.x,z:g.z,halfX:r+grow*.55,halfZ:r+grow*.55,yaw:0});};
  this.crowd.forEach((g,i)=>one(g,'guest-'+i));one(this.friend,'friend',grow?.15+grow*.75:.24);if(!this.pair){if(this.down>0)out.push(this.sitter());else one(this.dizzy,'dizzy',.16);}return out;
 }
 /** Somebody sat on the ground takes up more than somebody stood. */
 sitter():PedestrianSolid{const c=ahead(SEAT,SEAT.yaw,-SEAT.back/2+.03);return {id:'sitter',x:c.x,z:c.z,halfX:.2,halfZ:SEAT.back/2+.14,yaw:SEAT.yaw};}
 /** `want` is a world direction up to 1 long; `hold` the button held, `press` the moment it goes down; `eye` which way the camera looks. */
 step(dt:number,want:PedestrianPoint,hold:boolean,press:boolean,eye:number){
  if(!(dt>0)||this.phase==='done')return;this.time+=dt;this.at+=dt;const none={x:0,z:0},act=this.act;
  // A tap that comes a moment early, on the way in, still counts.
  switch(this.phase){
   case 'find':this.nia.step(dt,want,this.around(0));if(this.said<0&&dist(this.nia,DIZZY)<REACH.hello+2.6){this.said=this.time;this.cue('hello');}if(dist(this.nia,DIZZY)<REACH.hello){this.nia.stop();this.go('hello');}break;
   case 'hello':this.nia.step(dt,none,this.around(0));this.turnTo(this.nia,DIZZY,dt);if(press&&act)this.go('take');break;
   case 'take':{const to=sideOf(DIZZY,this.dizzy.yaw,-PAIR.half*2);if(this.align(dt,to,this.dizzy.yaw)){this.arm=clamp(this.arm+dt/TIME.arm);if(this.arm>=1&&this.time-this.said>TIME.hello){const c=sideOf(this.nia,this.nia.heading,PAIR.half);this.pair=new StageWalk(c,PACE.lead,PACE.leadTurn);this.pair.heading=this.nia.heading;this.trail=[{...c}];this.cue('arm');this.go('lead');}}break;}
   case 'lead':this.walkPair(dt,want);if(act&&(hold||press))this.go('settle');break;
   case 'settle':{const p=this.pair!,to=sideOf(SEAT,SEAT.yaw,-PAIR.half);if(this.slide(p,dt,to,SEAT.yaw)){this.pair=null;this.nia.heading=p.heading;this.go('lower');}this.place();break;}
   case 'lower':{const there=this.slide(this.nia,dt,SEAT_NIA,SEAT_NIA.yaw);if(there&&(hold||this.down>.985))this.down=clamp(this.down+dt/TIME.lower);if(this.down>=1){this.cue('sat');this.go('rise');}break;}
   case 'rise':this.arm=clamp(this.arm-dt/TIME.rise);if(this.arm<=0)this.go('water');break;
   case 'water':this.nia.step(dt,want,this.around(0));if(press&&act)this.go('grab');break;
   case 'grab':if(this.grab>0||this.align(dt,TABLE_NIA,TABLE_NIA.yaw)){const was=this.grab;this.grab=clamp(this.grab+dt/TIME.grab);if(was<.5&&this.grab>=.5){this.bottle='nia';this.cue('bottle');}if(this.grab>=1)this.go('carry');}break;
   case 'carry':this.nia.step(dt,want,this.around(0));if(act&&(hold||press))this.go('offer');break;
   case 'offer':if(this.offer>0||this.align(dt,HAND_NIA,HAND_NIA.yaw)){if((hold||this.offer>.6)&&(this.offer>0||this.at>TIME.ready))this.offer=clamp(this.offer+dt/TIME.offer);this.bottle=this.offer>=.62?'both':'nia';if(this.offer>=1){this.bottle='guest';this.cue('given');this.go('drink');}}break;
   case 'drink':this.drink=this.at;this.offer=clamp(1-this.at/.9);if(this.at>=TIME.drink){this.cue('drunk');this.go('later');}break;
   case 'later':if(this.at>=TIME.fade/2&&this.bottle!=='none')this.evening();if(this.at>=TIME.fade){this.cue('later');this.go('dance');}break;
   case 'dance':this.raise=clamp(this.raise-dt*3);if(hold||press)this.go('wave');break;
   case 'wave':this.raise=clamp(this.raise+(hold||this.waved>.35?1:-1)*dt*2.6);if(this.raise>.9&&!this.waved)this.cue('wave');if(this.raise>.9)this.waved=Math.max(1e-3,this.waved+dt);if(this.waved>=TIME.wave+TIME.last){this.cue('done');this.go('done');}break;
  }
  if(this.down>0&&this.phase!=='dance'&&this.phase!=='wave'){this.dizzy.x=SEAT.x;this.dizzy.z=SEAT.z;this.dizzy.yaw=SEAT.yaw;}
  this.people(dt,eye);
 }
 private place(){const p=this.pair;if(!p)return;const n=sideOf(p,p.heading,-PAIR.half),d=sideOf(p,p.heading,PAIR.half);this.nia.x=n.x;this.nia.z=n.z;this.nia.heading=p.heading;this.dizzy.x=d.x;this.dizzy.z=d.z;this.dizzy.yaw=p.heading;}
 private walkPair(dt:number,want:PedestrianPoint){const p=this.pair!;p.step(dt,want,this.around(PAIR.grow));const last=this.trail[this.trail.length-1];if(dist(last,p)>.12){this.trail.push({x:p.x,z:p.z});if(this.trail.length>240)this.trail.shift();}this.place();}
 private turnTo(w:StageWalk,p:PedestrianPoint,dt:number){w.heading=ease(w.heading,Math.atan2(p.x-w.x,p.z-w.z),dt,PACE.turn*.7);}
 /** The last step or two up to a job: round what is in the way, then square to it. True once there. */
 private align(dt:number,to:PedestrianPoint,yaw:number){
  const n=this.nia,d=dist(n,to);if(d<.26||this.stuck>2.5)return this.slide(n,dt,to,yaw);
  if(!n.busy)n.goTo(to,null,this.around(0));const was=d;n.step(dt,{x:0,z:0},this.around(0),.72);if(!n.busy&&dist(n,to)>=was-1e-4)this.stuck+=dt;return false;
 }
 /** The last few centimetres: feet and body come round together, at a walking pace at most. */
 private slide(w:StageWalk,dt:number,to:PedestrianPoint,yaw:number){const d=dist(w,to),go=Math.min(d,.75*dt);if(d>1e-6){w.x+=(to.x-w.x)/d*go;w.z+=(to.z-w.z)/d*go;}w.heading=ease(w.heading,yaw,dt,2);return d-go<.004&&Math.abs(wrapAngle(yaw-w.heading))<.01;}
 /** After the break: evening, and everybody somewhere new while the picture is dark. */
 private evening(){
  this.bottle='none';this.drink=0;this.offer=0;this.down=0;this.arm=0;this.nia=new StageWalk(LATER.nia,PACE.nia,PACE.turn);this.nia.heading=Math.atan2(LATER.dizzy.x-LATER.nia.x,LATER.dizzy.z-LATER.nia.z);
  Object.assign(this.dizzy,{x:LATER.dizzy.x,z:LATER.dizzy.z,yaw:Math.atan2(LATER.nia.x-LATER.dizzy.x,LATER.nia.z-LATER.dizzy.z),vx:0,vz:0});Object.assign(this.friend,{x:LATER.friend.x,z:LATER.friend.z,yaw:Math.atan2(LATER.nia.x-LATER.friend.x,LATER.nia.z-LATER.friend.z)+.35,vx:0,vz:0});
  for(const g of this.crowd){g.x=g.home.x;g.z=g.home.z;for(const to of [LATER.nia,LATER.dizzy,LATER.friend]){const q=nearest(g,LATER.eye,to),w=1.05;if(dist(g,q)<w){const s=g.x<q.x?-1:1;g.x=q.x+s*w;}}}
  // Shuffled up until nobody stands on anybody.
  const fixed=[this.nia,this.dizzy,this.friend];for(let n=0;n<60;n++)for(const g of this.crowd){for(const f of fixed)this.clearOf(g,f,f===this.dizzy?CLEAR+.7:CLEAR);for(const to of fixed){const q=nearest(g,LATER.eye,to);if(dist(g,q)<.72)g.x=q.x+(g.x<q.x?-.72:.72);}for(const o of this.crowd)if(o!==g)this.clearOf(g,o,APART+.06);}
  for(const g of this.crowd){g.home={x:g.x,z:g.z};g.vx=g.vz=0;}
 }
 // ---- The crowd -------------------------------------------------------------
 /** People she could walk into, and how near each may be to them. */
 private keep():{p:PedestrianPoint;r:number}[]{const out:{p:PedestrianPoint;r:number}[]=[{p:this.nia,r:ROOM}];if(this.pair)out.push({p:this.pair,r:PAIR.keep},{p:this.dizzy,r:ROOM});else if(this.down>0)out.push({p:ahead(SEAT,SEAT.yaw,-.25),r:.75});else out.push({p:this.dizzy,r:APART});return out;}
 private people(dt:number,eye:number){
  const c=this.centre,w=this.pair??this.nia,moving=w.speed>.15,open=!['later','dance','wave'].includes(this.phase),v=w.velocity;
  // A lane from behind her, where the picture is taken from, to where she will be in a moment.
  const a=ahead(c,eye,-LANE.behind),b=moving?{x:c.x+v.x*LANE.ahead,z:c.z+v.z*LANE.ahead}:c,wide=LANE.wide+(this.pair?.34:0),keep=this.keep();
  this.crowd.forEach((g,i)=>{
   let to:PedestrianPoint|null=null;if(open){const back=nearest(g,a,c),on=nearest(g,c,b),q=dist(g,on)<dist(g,back)?{...on,r:wide}:{...back,r:LANE.tail+(wide-LANE.tail)*back.t},d=dist(g,q);
    if(d<q.r){let nx=g.x-q.x,nz=g.z-q.z;if(d<.05){nx=Math.cos(eye)*(i%2?1:-1);nz=-Math.sin(eye)*(i%2?1:-1);}const l=Math.hypot(nx,nz)||1;to={x:q.x+nx/l*(q.r+.12),z:q.z+nz/l*(q.r+.12)};g.wait=.9+hash(i)*.8;}
    g.look+=((dist(g,c)<2.3&&moving?1:0)-g.look)*Math.min(1,dt*4);
    if(!to&&(g.wait-=dt)<=0&&dist(g,g.home)>.05){const h=g.home,hb=nearest(h,a,c),ho=nearest(h,c,b);if(dist(h,hb)>LANE.tail+.25+(wide-LANE.tail)*hb.t&&dist(h,ho)>wide+.25)to=h;}
   }else g.look=0;
   this.move(g,to,dt,PACE.guest*(to===g.home?.55:1),keep,i);
  });
  this.company(dt,keep);
 }
 /** The friend comes along behind, and waits by the rug. */
 private company(dt:number,keep:{p:PedestrianPoint;r:number}[]){
  const f=this.friend;if(['later','dance','wave','done'].includes(this.phase))return;let to:PedestrianPoint|null=null,face:number|null=null;
  if(this.phase==='settle'||this.phase==='lower'){to=dist(f,FRIEND_SEAT)>.06?FRIEND_SEAT:null;face=Math.atan2(SEAT.x-.2-f.x,SEAT.z-f.z);}
  else if(this.pair){const t=this.trail;let left=1.35,i=t.length-1,at:PedestrianPoint=this.pair;while(i>=0&&left>0){left-=dist(at,t[i]);at=t[i];i--;}const near=dist(f,this.pair);if(near<1.25){/* coming back towards them: out of the way, whichever side is nearer */const a=Math.atan2(f.x-this.pair.x,f.z-this.pair.z),h=this.pair.speed>.15?this.pair.heading+(wrapAngle(a-this.pair.heading)<0?-1:1)*1.35:a;to={x:f.x+Math.sin(h)*.8,z:f.z+Math.cos(h)*.8};}else if(left<=0)to=at;if(!to)face=Math.atan2(this.pair.x-f.x,this.pair.z-f.z);}
  else if(this.down>0){to=dist(f,FRIEND_SEAT)>.06?FRIEND_SEAT:null;face=Math.atan2(SEAT.x-.2-f.x,SEAT.z-f.z);}
  else if(this.phase==='hello'||this.phase==='take')face=Math.atan2(DIZZY.x-f.x,DIZZY.z-f.z);else face=Math.atan2(this.nia.x-f.x,this.nia.z-f.z);
  this.move(f,to,dt,PACE.friend,keep,-1);const v=Math.hypot(f.vx,f.vz),yaw=v>.25?Math.atan2(f.vx,f.vz):face;if(yaw!==null)f.yaw=ease(f.yaw,yaw,dt,2.6);
 }
 /** One small step, straight there or a little to either side of it, and never into anybody or anything. */
 private move(g:Guest,to:PedestrianPoint|null,dt:number,top:number,keep:{p:PedestrianPoint;r:number}[],i:number){
  let wx=0,wz=0;if(to){const d=dist(g,to),s=Math.min(top,d*3.2);if(d>.02){wx=(to.x-g.x)/d*s;wz=(to.z-g.z)/d*s;}}
  const k=Math.min(1,dt*7);g.vx+=(wx-g.vx)*k;g.vz+=(wz-g.vz)*k;const v=Math.hypot(g.vx,g.vz);if(v<.02){if(!to)g.vx=g.vz=0;return;}
  const base=Math.atan2(g.vx,g.vz);for(const turn of [0,.5,-.5,1,-1,1.5,-1.5]){const a=base+turn*(i%2?1:-1),s=v*dt*(1-Math.abs(turn)*.25),p={x:g.x+Math.sin(a)*s,z:g.z+Math.cos(a)*s};if(this.free(g,p,keep,i)){if(turn){g.vx=Math.sin(a)*v;g.vz=Math.cos(a)*v;}g.x=p.x;g.z=p.z;return;}}
  g.vx=g.vz=0;
 }
 private free(g:Guest,p:PedestrianPoint,keep:{p:PedestrianPoint;r:number}[],i:number){
  for(const k of keep){const d=dist(p,k.p);if(d<k.r&&d<=dist(g,k.p)+1e-6)return false;}
  const ok=(o:Guest)=>{const d=dist(p,o);return d>=APART||d>dist(g,o);};for(let n=0;n<this.crowd.length;n++)if(n!==i&&Math.abs(this.crowd[n].x-p.x)<1&&!ok(this.crowd[n]))return false;
  if(i>=0&&!ok(this.friend))return false;return pedestrianClear(p,this.walls,GUEST_RADIUS);
 }
 // ---- The crew --------------------------------------------------------------
 /** Plays it for the player: which way to push the stick and whether the button is down. */
 crew():{want:PedestrianPoint;hold:boolean;press:boolean}{
  const still={x:0,z:0},a=this.act,g=this.goal;if(a&&(this.phase!=='hello'||this.at>1.1)&&(this.phase!=='dance'||this.at>1.4))return {want:still,hold:a.hold,press:true};if(!g)return {want:still,hold:false,press:false};
  const me=this.centre;if(!this.plan||this.plan.to!==this.phase){const walls=this.pair?this.walls.map(w=>({...w,halfX:w.halfX+PAIR.grow+.05,halfZ:w.halfZ+PAIR.grow+.05})):[...this.walls,...this.down>0?[this.sitter()]:[]];this.plan={to:this.phase,route:pedestrianRoute(me,g,walls)?.slice(1)??[{...g}]};}
  const r=this.plan.route;while(r.length>1&&dist(me,r[0])<.3)r.shift();const d=dist(me,r[0]);if(d<.05)return {want:still,hold:false,press:false};return {want:{x:(r[0].x-me.x)/d,z:(r[0].z-me.z)/d},hold:false,press:false};
 }
 /** Any two people nearer than they can be, or anybody in something solid: for tests, and never true. */
 faults():string[]{
  const out:string[]=[],all:[string,PedestrianPoint][]=[['nia',this.nia],['dizzy',this.dizzy],['friend',this.friend],...this.crowd.map((g,i)=>['guest-'+i,g] as [string,PedestrianPoint])];
  all.forEach(([n,p],i)=>{const r=n==='nia'?.26:.22;if(!pedestrianClear(p,this.walls,r))out.push(n+' in something solid at '+p.x.toFixed(2)+','+p.z.toFixed(2));for(let k=i+1;k<all.length;k++){const d=dist(p,all[k][1]);if(d<.44)out.push(n+' through '+all[k][0]+' '+d.toFixed(2));}});return out;
 }
}
export const bottleOnTable=()=>({x:TABLE.x+TABLE.hx-.1,y:TABLE.h+.012+BOTTLE.h/2,z:TABLE_NIA.z-.16});
