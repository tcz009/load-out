import {F25,axle,forward,overlaps,wrapAngle,type CargoProfile,type ForkPose,type Pt,type Solid,type StillagePose} from './forklift-motion';
/** The banksman, for any job with a machine the driver cannot see past: what the
 * machine needs next, where to stand, and the shape of each signal. Pure game
 * maths; a job walks its own person there. Not real signalling guidance. */
/** Everything about the banksman that is ours until Tommy says so. GUESS: the
 * signals themselves, their words, and how far out the banksman takes over. */
export const BANKSMAN={
 /** Metres left to the mark when the signals start. */from:7,
 /** Metres left when it becomes "slow". */slow:2.3,
 /** Metres to the side of the machine's line. 2.4 is where the stadium job's banksman stands. */beside:2.4,
 /** And this much further out as it comes in. */aside:.6,
 /** Seconds a player takes to let go of the stick. */react:.28,
 word:{come:'COME ON',left:'GO LEFT',right:'GO RIGHT',slow:'SLOW',stop:'STOP'},
} as const;
export type Sign=keyof typeof BANKSMAN.word;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** What the machine needs. Works for anything that drives to a mark. */
export type Need={/** metres still to go */left:number;/** too far out to put right from here */lost?:boolean;/** wheel wanted, less the wheel now: + right, 1 is full lock */ask:number;speed:number;/** where it should be */on:boolean};
/** The next signal, given the one being shown now, so it never flickers. */
export function nextSign(n:Need,was:Sign|null=null):Sign{
 const v=Math.abs(n.speed),halt=v*BANKSMAN.react+v*v/(2*F25.brake*.75);
 if(n.on&&n.left<.12||n.lost||n.left<=halt+.05)return 'stop';
 if(was==='stop'&&(v>.12&&n.left<halt+.3||n.left<.3))return 'stop';
 const side=was==='left'||was==='right';if(Math.abs(n.ask)>(side?.16:.3)&&n.left>.45)return n.ask>0?'right':'left';
 return n.left<BANKSMAN.slow+(was==='slow'?.3:0)?'slow':'come';
}
/** Where the machine stands against its mark. `heading` is the way it faces once the load is down on it. */
export type Approach=Need&{/** metres across, + means it must go to the approach's left */off:number;/** angle still to turn */turn:number;/** backing towards the marks, tail first */backing:boolean;/** near enough for the banksman to take over */near:boolean};
/** Backing any nearer to the marks than this, from its front axle, leaves no room to turn. */
export const TURNING=3.2;
export function approach(p:ForkPose,load:StillagePose,mark:{x:number;z:number},heading:number):Approach{
 const f=forward(heading),dx=mark.x-load.x,dz=mark.z-load.z,turn=wrapAngle(heading-p.heading),a=axle(p),reach=(load.x-a.x)*Math.sin(p.heading)+(load.z-a.z)*Math.cos(p.heading);
 // Its axle against the line it has to come in on, and where on that line it stops.
 const ex=mark.x-f.x*reach-a.x,ez=mark.z-f.z*reach-a.z,togo=ex*f.x+ez*f.z,across=ex*f.z-ez*f.x;
 if(Math.abs(turn)>1.9){const left=togo-TURNING;return {left,ask:0,speed:p.speed,on:false,off:across,turn,backing:p.speed<-.05,near:p.speed<-.05&&left<1.2&&left>-3&&Math.abs(across)<6};}
 const ahead=clamp(togo*.5,1.5,3.2),ax=ex-f.x*(togo-ahead),az=ez-f.z*(togo-ahead),m=forward(p.heading),along=ax*m.x+az*m.z,side=ax*m.z-az*m.x,want=clamp(-Math.atan(2*side/Math.max(.05,along*along+side*side)*F25.wheelbase)/F25.maxSteer,-1,1);
 const left=dx*f.x+dz*f.z,off=dx*f.z-dz*f.x,fine=Math.abs(off)<.12&&Math.abs(turn)<.06;
 return {left,off,turn,ask:fine?0:want-p.steer,speed:p.speed,on:Math.abs(left)<.3&&Math.abs(off)<.3&&Math.abs(turn)<.25,lost:left<1&&Math.abs(off)>.62||left<-.35,backing:false,near:left<BANKSMAN.from&&left>-1.6&&Math.abs(off)<5&&p.speed>-.05};
}
// ---- where to stand --------------------------------------------------------------
type Rect={x:number;z:number;hx:number;hz:number;yaw:number};
/** The machine and what it carries with `room` all round, standing with its front axle here. */
export function footprint(a:Pt,heading:number,cargo:CargoProfile|null,ahead:number,room:number):Rect[]{
 const f=forward(heading),at=(z:number,hx:number,hz:number):Rect=>({x:a.x+f.x*z,z:a.z+f.z*z,hx:hx+room,hz:hz+room,yaw:heading}),out=[at((F25.face+F25.rear)/2-F25.frontAxle,F25.half,(F25.face-F25.rear)/2)];
 if(cargo)out.push(at(ahead,cargo.hx,cargo.hz));return out;
}
const spotOn=(q:Pt,r=.02):Rect=>({x:q.x,z:q.z,hx:r,hz:r,yaw:0});
/** Would the machine be this near somebody standing here within `seconds` at the speed and lock it has now? */
export function comingAt(p:ForkPose,cargo:CargoProfile|null,ahead:number,q:Pt,seconds=1.3,room=.5):boolean{
 let {heading}=p,a=axle(p);const n=Math.max(1,Math.ceil(Math.abs(p.speed)*seconds/.35)),step=p.speed*seconds/n;
 for(let i=0;i<=n;i++){if(footprint(a,heading,cargo,ahead,room).some(r=>overlaps(r,spotOn(q))))return true;const f=forward(heading);a={x:a.x+f.x*step,z:a.z+f.z*step};heading-=step/F25.wheelbase*Math.tan(p.steer*F25.maxSteer);}
 return false;
}
export type Stand={x:number;z:number;/** which side of the line: 1 the approach's left */side:1|-1};
export type StandAsk={mark:{x:number;z:number};/** the way the machine faces on the mark */heading:number;cargo:CargoProfile;/** middle of the load ahead of the front axle */ahead:number;solids:readonly Solid[];pose:ForkPose;/** the line it is going to drive, if it is known */path?:readonly {at:Pt;heading:number}[];/** where they are standing already */was?:Stand|null};
/** Clear ground beside the last bit: short of the mark, off the machine's line,
 * out of everything solid, on the far side from where the machine comes in. */
export function standFor(o:StandAsk,aside=0):Stand|null{
 const f=forward(o.heading),l={x:f.z,z:-f.x},a=axle(o.pose),from=(a.x-o.mark.x)*l.x+(a.z-o.mark.z)*l.z,first:1|-1=o.was?.side??(from>.8?-1:from<-.8?1:-1);
 const clear=(q:Pt)=>!o.solids.some(s=>(s.y1??3)>.1&&overlaps({x:s.x,z:s.z,hx:s.hx+.34,hz:s.hz+.34,yaw:s.yaw??0},spotOn(q)))&&!footprint(a,o.pose.heading,o.cargo,o.ahead,.55).some(r=>overlaps(r,spotOn(q)))&&!(o.path??[]).some(k=>footprint(k.at,k.heading,o.cargo,o.ahead,.5).some(r=>overlaps(r,spotOn(q))));
 for(const side of [first,-first] as (1|-1)[])for(const back of [.8,1.2,1.7,2.3,3])for(const out of [0,.35,.8]){
  const across=Math.max(BANKSMAN.beside,o.cargo.hx+1.55)+out+aside,q={x:o.mark.x+l.x*side*across-f.x*(o.cargo.hz+back),z:o.mark.z+l.z*side*across-f.z*(o.cargo.hz+back)};
  if(clear(q))return {...q,side};
 }
 return null;
}
/** The nearest clear step out of the machine's way, or null when there is none. */
export function stepClear(q:Pt,p:ForkPose,cargo:CargoProfile|null,ahead:number,solids:readonly Solid[]):Pt|null{
 const f=forward(p.heading),a=axle(p),far=(t:Pt)=>Math.hypot(t.x-a.x,t.z-a.z);
 for(const d of [.6,1.1,1.7,2.4]){
  const free=[[1,0],[-1,0],[1,.7],[-1,.7],[1,-.7],[-1,-.7]].map(([s,k])=>{const n=Math.hypot(s,k);return {x:q.x+(f.z*s+f.x*k)/n*d,z:q.z+(-f.x*s+f.z*k)/n*d};})
   .filter(t=>!comingAt(p,cargo,ahead,t)&&!solids.some(o=>(o.y1??3)>.1&&overlaps({x:o.x,z:o.z,hx:o.hx+.32,hz:o.hz+.32,yaw:o.yaw??0},spotOn(t))));
  if(free.length)return free.sort((x,y)=>far(y)-far(x))[0];
 }
 return null;
}
// ---- the signals -----------------------------------------------------------------
type Hand=readonly [number,number,number];
/** Both wrists in the person's own frame, first the one on their -x side. `to`
 * is which of their own sides the machine has to go towards. GUESS: plain shapes
 * of our own, big enough to read on a phone. */
export function armsFor(sign:Sign,time:number,to=1):readonly [Hand,Hand]{
 const w=Math.sin(time*5.2),both=(x:number,y:number,z:number):readonly [Hand,Hand]=>[[-x,y,z],[x,y,z]];
 // Never further off than the shortest arms of the crew get to standing up: past that the whole body goes down after the hands.
 if(sign==='come')return both(.2,1.27+.15*w,.35-.07*w);
 if(sign==='slow')return both(.42,1.17+.09*Math.sin(time*3.2),.26);
 if(sign==='stop')return both(.27,1.72,.24);
 const out:Hand=[to*.70,1.34+.05*w,.06],down:Hand=[-to*.218,.86,.03];return to>0?[down,out]:[out,down];
}
/** The word that goes with it. */
export const signWord=(s:Sign|null)=>s?'<em class="bk-word" data-sign="'+s+'"><i aria-hidden="true">'+({come:'▲',left:'◀',right:'▶',slow:'▬',stop:'■'} as const)[s]+'</i>'+BANKSMAN.word[s]+'</em>':'';
