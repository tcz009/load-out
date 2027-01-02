import * as T from 'three';
import type {CrewSkin} from '../render/crew-skin';
import type {Hold,Script,YardHand} from './small-crew';
/** Up and down the small access steps: a boot on each tread, the right hand along the rail, and down again backwards, facing the treads. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),smooth=(t:number)=>t*t*(3-2*t),clamp=T.MathUtils.clamp;
/** In the steps' own frame: the line they climb, how far apart their boots are, and where they stand before and after. */
const NEAR=-.04;
export const LINE=-.09,FOOT={x:.127,z:-.022} as const,BELOW=1.14,TOP=.16,HIGH=.68;
type Spot=readonly [z:number,y:number];
/** Seconds on the way up. Down is the same thing backwards. */
const LONG=3.5,LEFT:readonly [number,number,Spot,Spot][]=[[.25,.95,[BELOW,0],[.69,.227]],[1.95,2.7,[.69,.227],[TOP,HIGH]]],RIGHT:readonly [number,number,Spot,Spot][]=[[1.1,1.85,[BELOW,0],[.43,.453]],[2.8,3.4,[.43,.453],[TOP,HIGH]]],
 BODY:readonly [number,number,number][]=[[0,BELOW,0],[.6,1.08,0],[1.1,.84,.09],[1.75,.66,.22],[2.1,.55,.33],[2.7,.32,.47],[3.1,.16,.63],[LONG,TOP,HIGH]],PASSED:readonly [number,number][]=[[1.75,.227],[2.6,.453],[LONG,HIGH]];
/** `own` is where the boot really was: before the first step up, or the first one down. */
function foot(way:typeof LEFT,t:number,own:Spot|null,up:boolean):Spot{let at:Spot=up&&own?own:way[0][2];for(const [i,[a,b,p0,q0]] of way.entries()){const p=up&&own&&!i?own:p0,q=!up&&own&&i===way.length-1?own:q0;if(t<=a)break;const u=clamp((t-a)/(b-a),0,1);at=[p[0]+(q[0]-p[0])*smooth(clamp((u-.25)/.75,0,1)),p[1]+(q[1]-p[1])*smooth(Math.min(1,u*1.5))+.05*Math.sin(Math.PI*u)];}return at;}
function straight(t:number):Spot{const n=clamp(t,0,LONG);let i=1;while(i<BODY.length-1&&BODY[i][0]<n)i++;const [a,z,y]=BODY[i-1],[b,w,h]=BODY[i],u=(n-a)/(b-a);return [z+(w-z)*u,y+(h-y)*u];}
const body=(t:number):Spot=>{let z=0,y=0;const wide=Math.min(.055,t/4,(LONG-t)/4);for(let i=-4;i<=4;i++){const p=straight(t+i*wide);z+=p[0]/9;y+=p[1]/9;}return [z,y];};
/** The uprights of the rail, one after the other: seconds on the way up, and where the fist goes. From one to the next the hand comes off a little. */
const POSTS:readonly [number,number,number,number][]=[[0,1.05,1.05,.8],[1.45,2.05,1.34,.28],[3.2,LONG,1.45,-.279]];
function post(t:number):{at:T.Vector3;on:number}{for(const [i,[a,b,y,z]] of POSTS.entries()){if(t<=b||i===POSTS.length-1){if(t>=a||!i)return {at:V(.239,y,z),on:1};const [,from,h,w]=POSTS[i-1],u=(t-from)/(a-from),k=smooth(u);return {at:V(.239-.1*Math.sin(Math.PI*u),h+(y-h)*k,w+(z-w)*k),on:1-.4*Math.sin(Math.PI*u)**2};}}return {at:V(),on:1};}
export function *climbSteps(hand:YardHand,skin:()=>CrewSkin|null|undefined,steps:T.Object3D,up:boolean,passed:(height:number)=>void):Script{
 const a=hand.actor.root,yaw=steps.rotation.y+Math.PI,to=(x:number,z:number,y:number)=>steps.localToWorld(V(x,y,z)),done=new Set<number>();let now=up?0:LONG;const was=skin(),own=(k:'L'|'R')=>{if(!was)return null;const p=steps.worldToLocal(was.sole(k));return {spot:[p.z+FOOT.z,up?0:HIGH] as Spot,x:p.x-LINE-(k==='L'?-FOOT.x:FOOT.x),twist:was.twist(k)+Math.atan2(Math.sin(a.rotation.y-yaw),Math.cos(a.rotation.y-yaw))};},/* how much of their own first stance is left */mine=(way:typeof LEFT)=>{const [a,b]=up?way[0]:way[way.length-1],u=clamp((now-a)/(b-a),0,1);return up?1-u:u;};let ownL:ReturnType<typeof own>=null,ownR:ReturnType<typeof own>=null;
 const grip=()=>({R:{at:steps.localToWorld(post(now).at),thumb:V(0,1,.05).applyQuaternion(steps.quaternion).normalize()} as Hold,far:.1});
 const pose=()=>{const [z,y]=body(now),l=foot(LEFT,now,ownL?.spot??null,up),r=foot(RIGHT,now,ownR?.spot??null,up);const across=LINE+(NEAR-LINE)*smooth(clamp(Math.min((BELOW-z)/.3,(z-TOP)/.25),0,1));a.position.copy(to(across,z,y));a.rotation.y=yaw;const s=skin();if(s)s.over={L:to(LINE-FOOT.x+(ownL?.x??0)*mine(LEFT),l[0]-FOOT.z,l[1]),R:to(LINE+FOOT.x+(ownR?.x??0)*mine(RIGHT),r[0]-FOOT.z,r[1]),roll:0,freeL:0,freeR:0,twist:{L:(ownL?.twist??0)*mine(LEFT),R:(ownR?.twist??0)*mine(RIGHT)}};hand.hands(grip,.12*Math.sin(Math.PI*now/LONG),!s,{x:0,z:0},post(now).on);};
 yield* hand.touch(grip,0,up?'Take hold of the rail':'Turn to the steps and take the rail');ownL=own('L');ownR=own('R');hand.backing=!up;
 yield* hand.tween(up?'Climb the steps':'Climb back down',LONG,u=>{now=up?u*LONG:(1-u)*LONG;if(!hand.actor.boots.length)return;if(!skin())hand.gait+=.05;pose();for(const [t,h] of PASSED){const at=up?h:h===HIGH?.453:h===.453?.227:0,past=up?now>=t-1e-6:now<=(h===HIGH?2.6:h===.453?1.75:0)+1e-6;if(past&&!done.has(at)){done.add(at);passed(at);}}},t=>t);
 const s=skin();if(s)s.over=null;a.position.copy(to(LINE,up?TOP:BELOW,up?HIGH:0));hand.backing=false;yield* hand.release(grip,0,'Let go of the rail');
}
