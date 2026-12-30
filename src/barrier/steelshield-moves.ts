/** The SteelShield delivery as pure game maths: where the lorry, the
 * truck-mounted forklift, the site forklift and both stillages are at any
 * moment. No rendering and no storage. Metres; heading 0 faces +Z. Not operating
 * guidance.
 *
 * From Tommy: the lorry brings its own crew and its own forklift hung on the
 * back, and the site's forks work too. Points marked GUESS are ours. */
import {TRAVEL} from '../plant/forklift-motion';
export type Spot={x:number;z:number;heading:number};
type Sample=Spot&{curve:number};
/** A machine's whole journey as one line, with the fixed front axle on it. The
 * rear wheels steer, so the machine always points along the line. */
export class Track{
 private legs:{from:Spot;length:number;gear:1|-1;turn:number;radius:number;start:number}[]=[];readonly marks:number[]=[0];length=0;
 constructor(private end:Spot){}
 straight(metres:number){return this.add(Math.abs(metres),metres<0?-1:1,0,0);}
 /** Turn to a new heading; `turn` is in radians, + to the machine's left. */
 bend(turn:number,radius:number,gear:1|-1=1){return this.add(Math.abs(turn)*radius,gear,turn,radius);}
 private add(length:number,gear:1|-1,turn:number,radius:number){this.legs.push({from:this.end,length,gear,turn,radius,start:this.length});this.length+=length;this.marks.push(this.length);const e=this.at(this.length);this.end={x:e.x,z:e.z,heading:e.heading};return this;}
 at(s:number):Sample{
  let leg=this.legs[0];for(const l of this.legs)if(s>=l.start)leg=l;
  const d=Math.max(0,Math.min(leg.length,s-leg.start)),{x,z,heading:h}=leg.from;
  if(!leg.turn)return {x:x+Math.sin(h)*d*leg.gear,z:z+Math.cos(h)*d*leg.gear,heading:h,curve:0};
  // The turning centre is on the inside of the turn: left for a left turn going forward.
  const side=Math.sign(leg.turn)*leg.gear,cx=x+Math.cos(h)*leg.radius*side,cz=z-Math.sin(h)*leg.radius*side,a=h+leg.turn*d/leg.length;
  return {x:cx-Math.cos(a)*leg.radius*side,z:cz+Math.sin(a)*leg.radius*side,heading:a,curve:side/leg.radius};
 }
 /** Metres the wheels have rolled forward, less what they have rolled back. */
 rolled(s:number){return this.legs.reduce((n,l)=>n+l.gear*Math.max(0,Math.min(l.length,s-l.start)),0);}
}
/** GUESS: a 26-tonne rigid flatbed. Tommy said "truck"; nobody has said rigid or artic. */
export const LORRY={x:-11.2,z:-2.4,side:1.275,front:2.32,tail:-8.45,deckY:1.18,deckZ:-4.2,comes:21,goes:25} as const;
/** Low base, a post at each corner, open sides, after the one in Tommy's photo.
 * GUESS: panels lie flat in it, three to a stillage. `top` is the inside roof of
 * the fork pockets, which is what the tines lift against. */
export const STILLAGE={hx:1.21,hz:1.9,top:.17,base:.29,step:.175,pocket:.42} as const;
/** Rear stillage by the lorry's own forklift, front one by the site's. */
export const BAYS=[{id:'rear',z:LORRY.z-LORRY.deckZ+1.98},{id:'front',z:LORRY.z-LORRY.deckZ-1.98}] as const;
export const GROUND_X=-6.6;
/** Measured on the baked model: front axle to the heel and tip of the forks, mast in. */
export const TMF={heel:-.56,tip:1.04,reach:1.15,wheelbase:1.75,half:1.12,tail:2.17,wheel:.38,rearWheel:.36,rest:.09,hang:.36,pocketY:.66,tailGap:.45} as const;
/** The site forklift is the approved F25 on long forks. */
export const SITE={axle:.78,face:1.525,forkTip:3.3,wheelbase:1.56,half:.7,rear:-1.15} as const;
const GAP=.03,N=Math.PI,Q=Math.PI/2;
/** Load centre ahead of the front axle once the heel is against it. */
export const TMF_LOAD=TMF.heel+TMF.reach+GAP+STILLAGE.hx,SITE_LOAD=SITE.face-SITE.axle+GAP+STILLAGE.hx;
export const MOUNT:Spot={x:LORRY.x,z:LORRY.z-LORRY.tail+TMF.tailGap,heading:N};
const line=LORRY.z+10.3,xu=-3.0,ru=(line-BAYS[0].z)/2;
/** Back off the lorry, round its tail, across, and in from the working side. */
export const TMF_TRACK=new Track(MOUNT).straight(-(line+1.8-MOUNT.z)).bend(-Q,1.8).straight(xu-(LORRY.x+1.8)).bend(Math.PI,ru).straight(xu-LORRY.x-TMF_LOAD);
const xw=-1.5,rs=2.3,parkZ=12;
export const SITE_TRACK=new Track({x:xw-rs,z:parkZ,heading:0}).straight(-(parkZ-BAYS[1].z-rs)).bend(-Q,rs,-1).straight(xw-LORRY.x-SITE_LOAD);
const onLine=(t:Track,x:number)=>t.length-(x-t.at(t.length).x);
const T_LOW=TMF_TRACK.marks[4],T_PARK=TMF_TRACK.marks[2]+1.6,T_PICK=TMF_TRACK.length,T_DROP=onLine(TMF_TRACK,GROUND_X+TMF_LOAD),T_REACH=onLine(TMF_TRACK,-7.4);
const S_WAIT=SITE_TRACK.marks[2],S_PICK=SITE_TRACK.length,S_DROP=onLine(SITE_TRACK,GROUND_X+SITE_LOAD);
/** Fork heights, top of the tine. */
const DECK=LORRY.deckY+STILLAGE.top,LIFT=.13,LOW=.1,/** rule 70: forks up a bit on the move */UP=TRAVEL.empty;
type Key={t:number;s:number;fork:number;reach:number};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const smooth=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
/** Pull away, run steady, slow to a stop. */
const glide=(u:number,k=.18)=>{u=clamp(u);const v=1/(1-k);return u<k?v*u*u/(2*k):u>1-k?1-v*(1-u)*(1-u)/(2*k):v*(u-k/2);};
class Keys{
 list:Key[];constructor(t:number,s:number,fork:number,reach=0){this.list=[{t,s,fork,reach}];}
 private get last(){return this.list[this.list.length-1];}get now(){return this.last.t;}
 go(s:number,speed:number,fork=this.last.fork,reach=this.last.reach){return this.push(Math.abs(s-this.last.s)/speed+.5,s,fork,reach);}
 lift(seconds:number,fork:number,reach=this.last.reach){return this.push(seconds,this.last.s,fork,reach);}
 wait(until:number){return this.push(Math.max(0,until-this.now),this.last.s,this.last.fork,this.last.reach);}
 private push(d:number,s:number,fork:number,reach:number){if(d>0)this.list.push({t:this.now+d,s,fork,reach});return this;}
 at(t:number):Key{const l=this.list;if(t<=l[0].t)return l[0];for(let i=1;i<l.length;i++)if(t<l[i].t){const a=l[i-1],b=l[i],u=(t-a.t)/(b.t-a.t),m=glide(u),e=smooth(u);return {t,s:a.s+(b.s-a.s)*m,fork:a.fork+(b.fork-a.fork)*e,reach:a.reach+(b.reach-a.reach)*e};}return this.last;}
 /** When this machine first gets to (or back to) a place, after a time. */
 when(from:number,test:(k:Key)=>boolean){for(let t=from;t<this.now;t+=.02)if(test(this.at(t)))return t;return this.now;}
}
/** Seconds: the lorry stops, the chains come off and the driver is in the seat. */
export const ARRIVE=4.2,WALK=6.6,CHAINS=1.5,CLIMB=.9;
export const HOLD=ARRIVE+.5+WALK+CHAINS;
/** The driver is in the seat and the machine can come off the lorry. */
export const START=HOLD+CLIMB,hung=TMF.pocketY;
const tmf=new Keys(START,0,hung-TMF.hang).lift(.9,hung-.005).go(TMF_TRACK.marks[1],2.0).lift(.35,.42).go(T_LOW,2.9).go(T_REACH,2.6,DECK-.05,1).go(T_PICK,1.6);
const tPick=tmf.lift(.35,DECK).now;
tmf.lift(.6,DECK+LIFT).go(onLine(TMF_TRACK,LORRY.x+LORRY.side+STILLAGE.hx+.12+TMF_LOAD),1.8).go(T_DROP,1.8,STILLAGE.top+.1).lift(.45,STILLAGE.top);
const tDrop=tmf.now;tmf.lift(.25,LOW).go(T_LOW-.0,2.2,LOW,1).lift(.25,UP).go(T_PARK,2.9,UP,0).lift(.2,.16);
const site=new Keys(HOLD+.2,0,.16).lift(.2,UP).go(S_WAIT,2.7).go(onLine(SITE_TRACK,-5.6),2.6,DECK-.05).go(S_PICK,1.6);
const sPick=site.lift(.35,DECK).now;
site.lift(.6,DECK+LIFT).go(onLine(SITE_TRACK,LORRY.x+LORRY.side+STILLAGE.hx+.12+SITE_LOAD),1.8).go(S_DROP,1.8,STILLAGE.top+.1).lift(.45,STILLAGE.top);
const sDrop=site.now;site.lift(.25,LOW).go(onLine(SITE_TRACK,GROUND_X+STILLAGE.hx+SITE.forkTip-SITE.axle+.05),2.4).lift(.25,UP).go(S_WAIT,2.4);
// It keeps out of the way at the end of its own run until the other one has parked.
const sWait=[site.now,tmf.when(tDrop,k=>k.s<T_PARK+3.2)] as const;
site.wait(sWait[1]).go(0,2.7).lift(.2,.16);
export const WORKED=Math.max(tmf.now,site.now)+.2;
/** Both stillages are down and both machines are clear of them. */
export const LANDED=tmf.when(tDrop,k=>k.s<=T_LOW);
/** Reading a load backwards: the machine is hung and chained by this point. */
export const CHAINED=HOLD-CHAINS;
export type MachinePose=Spot&{fork:number;reach:number;steer:number;rolled:number;y:number};
export type DeliveryPose={lorryZ:number;tmf:MachinePose;site:MachinePose;/** rear then front */stillages:{x:number;y:number;z:number;on:'lorry'|'forks'|'ground'}[];/** 1 chained, 0 off */chains:number;driver:{x:number;z:number;climb:number;seat:boolean;out:boolean;busy:boolean}};
/** The driver goes down the far side of the lorry, away from the working forklift. */
const WALKWAY=[{x:-13.05,z:LORRY.z-1.0},{x:-13.05,z:MOUNT.z+1.1},{x:-12.62,z:MOUNT.z+1.5}] as const;
export const DRIVER_STEP={x:WALKWAY[2].x,z:WALKWAY[2].z} as const;
function walkway(u:number){const lens=[Math.hypot(WALKWAY[1].x-WALKWAY[0].x,WALKWAY[1].z-WALKWAY[0].z),Math.hypot(WALKWAY[2].x-WALKWAY[1].x,WALKWAY[2].z-WALKWAY[1].z)];let d=glide(u,.08)*(lens[0]+lens[1]);const i=d>lens[0]?1:0;if(i)d-=lens[0];const a=WALKWAY[i],b=WALKWAY[i+1],k=d/lens[i];return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};}
/** Everything at time t of an unload, 0 to WORKED. `leaving` swaps the drive in
 * for a drive out, so a load can be read as an unload run backwards. */
export function deliveryAt(t:number,leaving=false):DeliveryPose{
 const k=clamp(t/ARRIVE),lorryZ=LORRY.z+(leaving?-LORRY.goes*(1-k)*(1-k):LORRY.comes*(1-k)*(1-k));
 const pose=(track:Track,key:Key,base:number,out:number):MachinePose=>{const p=track.at(key.s);return {x:p.x,z:p.z,heading:p.heading,fork:key.fork,reach:key.reach*out,steer:Math.atan(base*p.curve),rolled:track.rolled(key.s),y:0};};
 const a=tmf.at(t),b=site.at(t),m=pose(TMF_TRACK,a,TMF.wheelbase,TMF.reach),f=pose(SITE_TRACK,b,SITE.wheelbase,0);
 // Hung on the lorry until the mast, pushing down in its pockets, has let the wheels to the road.
 const down=clamp((a.fork-(hung-TMF.hang))/(TMF.hang-.005));m.y=t<START+.9?TMF.hang*(1-down):0;if(t<ARRIVE)m.z+=lorryZ-LORRY.z;
 const held=(p:MachinePose,ahead:number)=>({x:p.x+Math.sin(p.heading)*ahead,y:p.fork-STILLAGE.top,z:p.z+Math.cos(p.heading)*ahead,on:'forks' as const});
 const still=(i:0|1,up:number,off:number,p:MachinePose,ahead:number)=>t<up?{x:LORRY.x,y:LORRY.deckY,z:BAYS[i].z+lorryZ-LORRY.z,on:'lorry' as const}:t<off?held(p,ahead):{x:GROUND_X,y:0,z:BAYS[i].z,on:'ground' as const};
 const w=(t-ARRIVE-.5)/WALK,c=(t-ARRIVE-.5-WALK)/CHAINS,at=walkway(clamp(w));
 return {lorryZ,tmf:m,site:f,stillages:[still(0,tPick,tDrop,m,TMF_LOAD),still(1,sPick,sDrop,f,SITE_LOAD)],chains:1-smooth(c),driver:{...at,climb:clamp((t-HOLD)/CLIMB),seat:t>=START,out:t>ARRIVE+.3,busy:w>=1&&c<1}};
}
/** Same picture, played as a load: machines run their own lines back again. */
export const loadingAt=(t:number)=>deliveryAt(WORKED-t,true);
/** The site forklift's own run for the front stillage, for when it works to the
 * player's call instead of to the clock. u goes 0 to 1; no waiting about in it. */
const siteWait=Math.max(0,sWait[1]-sWait[0]);
export const SITE_SECONDS=site.now-HOLD-.2-siteWait;
export function siteRun(u:number):{pose:MachinePose;box:DeliveryPose['stillages'][number]}{
 let t=HOLD+.2+clamp(u)*SITE_SECONDS;if(t>sWait[0])t+=siteWait;const d=deliveryAt(t);return {pose:d.site,box:d.stillages[1]};
}
