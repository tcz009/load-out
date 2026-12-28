import {F25,forward,overlaps,route,wrapAngle,type AssistStep,type CargoProfile,type Pt,type Solid} from './forklift-motion';
/** Carrying something you cannot see past: come out with it, turn round, go the
 * whole way in reverse, turn again and nose in for the last bit. Only paths for
 * the ordinary stick; nothing here moves a machine. Game maths in metres. */
export type ReverseRun={out:Pt[];back:Pt[];in:Pt[];/** metres driven, and of those in reverse */length:number;reversed:number};
type Rect={x:number;z:number;hx:number;hz:number;yaw:number};
const long=(p:readonly Pt[])=>p.reduce((n,q,i)=>i?n+Math.hypot(q.x-p[i-1].x,q.z-p[i-1].z):0,0);
/** Machine and load with a little room round them, at each step of an axle path. */
function clear(path:readonly Pt[],reverse:boolean,cargo:CargoProfile,ahead:number,solids:readonly Solid[],room:number){
 let was=0;for(let i=0;i<path.length;i++){
  const a=path[i],b=path[i+1]??a,yaw=i<path.length-1?Math.atan2(b.x-a.x,b.z-a.z)+(reverse?Math.PI:0):was;was=yaw;const f=forward(yaw),at=(z:number,hx:number,hz:number):Rect=>({x:a.x+f.x*z,z:a.z+f.z*z,hx:hx+room,hz:hz+room,yaw});
  const body=at((F25.face+F25.rear)/2-F25.frontAxle,F25.half,(F25.face-F25.rear)/2),load=at(ahead,cargo.hx,cargo.hz);
  for(const s of solids){const r={...s,yaw:s.yaw??0};if((s.y1??3)>.12&&(overlaps(body,r)||overlaps(load,r)))return false;}
 }
 return true;
}
/** Metres an arc of radius r takes off each side of a corner that turns by `turn`. */
const cut=(turn:number,r:number)=>r*Math.tan(Math.abs(turn)/2);
const TILT=Math.PI/6;
/** Axle paths from `from` to `to`, both facing `heading`. `ahead` is how far the
 * middle of the load rides in front of the axle. Null when there is no room. */
export function reverseRun(from:Pt,to:Pt,heading:number,cargo:CargoProfile,ahead:number,solids:readonly Solid[],room=.2):ReverseRun|null{
 const f=forward(heading),l={x:f.z,z:-f.x},dx=to.x-from.x,dz=to.z-from.z,run=dx*f.x+dz*f.z,side=dx*l.x+dz*l.z,p=(x:number,z:number):Pt=>({x:from.x+l.x*x+f.x*z,z:from.z+l.z*x+f.z*z}),plans:{cost:number;legs:()=>[Pt[],Pt[],Pt[]]}[]=[];
 // Which way round at either end and how far round, how far out before the first turn, and how much is left to nose in.
 for(const a of [-1,1])for(const c of [-1,1])for(const t1 of [-TILT,0,TILT])for(const t2 of [-TILT,0,TILT])for(const r of [3.1,2.8]){
  const out=Math.PI/2+t1,turnIn=Math.PI/2+t2,k1=cut(out,r),k4=cut(turnIn,r);
  for(const z1 of [.5,1.3,2.1,2.9])for(const nose of [3,2.4,1.8]){
   // Headings from straight ahead, + to the left. It backs down `lane` between the two turns.
   const A=z1+k1,B=run-nose-k4,lane=Math.atan2(side,B-A),gap=Math.hypot(side,B-A),h1=a*out,h2=-c*turnIn,b1=wrapAngle(lane-h1-Math.PI),b2=wrapAngle(h2+Math.PI-lane);
   if(Math.abs(b1)>2.3||Math.abs(b2)>2.3)continue;const k2=cut(b1,r),k3=cut(b2,r);if(k2+k3>gap)continue;
   const u=Math.max(k1,k2)+.3,w=Math.max(k3,k4)+.8,P=p(0,A),Q=p(side,B),U=p(Math.sin(h1)*u,A+Math.cos(h1)*u),W=p(side-Math.sin(h2)*w,B-Math.cos(h2)*w);
   const length=z1+nose+r*(out+Math.abs(b1)+Math.abs(b2)+turnIn)+gap-k2-k3+2*u-k1-k2+2*w-k3-k4;
   plans.push({cost:length+(r<3?.8:0)+(3-nose)*.8,legs:()=>[route([p(0,0),P,U],r),route([U,P,Q,W],r),route([W,Q,p(side,run)],r)]});
  }
 }
 plans.sort((x,y)=>x.cost-y.cost);
 for(const q of plans){const [out,back,end]=q.legs();if(clear(out,false,cargo,ahead,solids,room)&&clear(back,true,cargo,ahead,solids,room)&&clear(end.slice(0,-4),false,cargo,ahead,solids,room))return {out,back,in:end,length:long(out)+long(back)+long(end),reversed:long(back)};}
 return null;
}
export const reverseSteps=(r:ReverseRun):AssistStep[]=>[{kind:'drive',path:r.out,speed:2},{kind:'drive',path:r.back,reverse:true,speed:1.4},{kind:'drive',path:r.in,speed:1.7}];
