import * as T from 'three';
import type {Frame,Room} from './ticket-cast';
/** Where somebody on a platform stands for a lamp, so that both hands really get there: they step about in the free
 * part of the floor instead of stretching. Measured on the finished 3D people, upright to as far as they lean. */
const JOINT={x:.15,y:1.245,z:-.054,out:.44,down:.16} as const,LEANS=[.1,.19,.28] as const;
/** Shoulder joint to the middle of the hand, arm straight; and as far as anybody plans to reach. */
export const ARM=.552,PLAN=.535;
/** The lamp's round body: how far out its sides are, and where hands go along it, in front of its arms or behind them. */
export const BODY={side:.092,low:-.03,front:.138} as const;
/** Room for a hard hat beside the lamp. */
const HAT=.25,ASIDE=.6,/** a wrist is comfortable up to here */BEND=.72;
/** How two hands hold it: a hand on each side, in front of its arms or behind them; or, with the lamp side-on to them, both along
 * the side nearest them, this far up over the top. `across` and `up` are out from its middle, `along` towards its nose. */
export type Spot={across:number;up:number;along:number;/** straight out of the lamp there */n:{across:number;up:number}};
const R=Math.hypot(BODY.side,BODY.low),out=(across:number,up:number,along:number):Spot=>{const k=Math.hypot(across,up);return {across:across/k*R,up:up/k*R,along,n:{across:across/k,up:up/k}};};
export const HOLDS:readonly {name:string;/** a hand on each side */both:boolean;/** and good to carry it by: the end nearest them */carry:boolean;at(back:number):readonly [Spot,Spot]}[]=[
 {name:'front',both:true,carry:false,at:()=>[out(-BODY.side,BODY.low,BODY.front),out(BODY.side,BODY.low,BODY.front)]},
 {name:'back',both:true,carry:true,at:b=>[out(-BODY.side,BODY.low,b),out(BODY.side,BODY.low,b)]},
 ...[-1,1].flatMap(k=>[.1,.55,1].map(up=>({name:'along'+k*up,both:false,carry:false,at:(b:number):[Spot,Spot]=>[out(k*Math.cos(up),Math.sin(up),b),out(k*Math.cos(up),Math.sin(up),BODY.front)]}))),
];
/** A lamp: its middle, the way it points and how far it is tilted. `plug`: where the left hand takes the plug, on its way from hanging to home. */
export type Target={mid:T.Vector3;yaw:number;tilt:number;plug?:readonly T.Vector3[]|null};
export type Stance={x:number;z:number;/** as the platform sees it */yaw:number;lean:number;/** which of HOLDS */hold:number;/** how far the longer arm has to reach */reach:number;/** what it was worked out for, in centimetres: nothing is searched twice */for?:string};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const targetOf=(tilt:T.Object3D,yaw:number,plug:Target['plug']=null):Target=>{const f=V(0,0,1).transformDirection(tilt.matrixWorld);return {mid:tilt.localToWorld(V()),yaw,tilt:Math.asin(T.MathUtils.clamp(-f.y,-1,1)),plug};};
/** The lamp as the platform sees it, once for a whole search. */
function seen(t:Target,p:Frame,room:Room){
 const c=Math.cos(p.heading),s=Math.sin(p.heading),loc=(q:{x:number;y:number;z:number})=>{const dx=q.x-p.x,dz=q.z-p.z;return {x:dx*c-dz*s,y:q.y-p.floor,z:dx*s+dz*c};},m=loc(t.mid),turn=wrap(t.yaw-p.heading),ct=Math.cos(turn),st=Math.sin(turn),cy=Math.cos(t.tilt),sy=Math.sin(t.tilt);
 // Across it, up through it and along it.
 const way=(a:number,u:number,l:number)=>({x:a*ct+(l*cy+u*sy)*st,y:-l*sy+u*cy,z:-a*st+(l*cy+u*sy)*ct}),at=(a:number,u:number,l:number)=>{const q=way(a,u,l);return {x:m.x+q.x,y:m.y+q.y,z:m.z+q.z};},ends=HOLDS.map(h=>h.at(room.back).map(q=>({...at(q.across,q.up,q.along),n:way(q.n.across,q.n.up,0)})));
 return {m,turn,ends,tail:at(0,0,-.2),nose:at(0,0,.16),plug:(t.plug??[]).map(loc),rail:room.rail};
}
type Seen=ReturnType<typeof seen>;
/** Upper arm and forearm are as long as each other; the middle of the hand is this far past the wrist. */
const BONE=.2328,PALM=ARM-2*BONE;
/** From a hand back along the forearm, in world terms, for somebody stood at `root` leaning `lean`: with the elbow low and a little in. `side`: 1 their left, -1 their right. */
export function forearm(root:T.Object3D,lean:number,side:1|-1,hand:T.Vector3):{from:T.Vector3;elbow:T.Vector3}{
 const a=root.localToWorld(V(side*JOINT.x,JOINT.y-JOINT.down*lean,JOINT.z+JOINT.out*lean)),u=hand.clone().sub(a),far=u.length();u.normalize();const d=Math.min(2*BONE*.999,Math.max(.1,far-PALM)),elbow=V(-side*.5,-1,0).transformDirection(root.matrixWorld),pole=elbow.clone().addScaledVector(u,-elbow.dot(u)).normalize();
 return {from:a.addScaledVector(u,d/2).addScaledVector(pole,Math.sqrt(BONE*BONE-d*d/4)).sub(hand).normalize(),elbow};
}
const DOWN={x:0,y:-1,z:0} as const;
/** One arm on its way to a flat hand, its elbow low and a little in: how far it comes through the lamp instead of from outside its own side, how far the wrist bends, and how deep the arm is in the rail. */
function armTo(a:{x:number;z:number},y:number,g:{x:number;y:number;z:number;n:{x:number;y:number;z:number}},side:number,c:number,s:number,rail?:{z:number;y:number}){
 const dx=g.x-a.x,dy=g.y-y,dz=g.z-a.z,far=Math.max(.05,Math.hypot(dx,dy,dz)),ux=dx/far,uy=dy/far,uz=dz/far,d=Math.min(2*BONE*.999,Math.max(.1,far-PALM)),h=Math.sqrt(BONE*BONE-d*d/4);
 let px=-side*.5*c,py=-1,pz=side*.5*s;const along=px*ux+py*uy+pz*uz;px-=along*ux;py-=along*uy;pz-=along*uz;const pl=Math.max(1e-6,Math.hypot(px,py,pz)),ex=a.x+ux*d/2+px/pl*h,ey=y+uy*d/2+py/pl*h,ez=a.z+uz*d/2+pz/pl*h,wx=a.x+ux*d,wy=y+uy*d,wz=a.z+uz*d;
 const n=g.n,out=-(ux*n.x+uy*n.y+uz*n.z),fx=ux+out*n.x,fy=uy+out*n.y,fz=uz+out*n.z,fl=Math.max(1e-6,Math.hypot(fx,fy,fz)),bend=Math.acos(Math.max(-1,Math.min(1,((wx-ex)*fx+(wy-ey)*fy+(wz-ez)*fz)/BONE/fl)));
 let deep=0;if(rail)for(const [y0,z0,y1,z1] of [[y,a.z,ey,ez],[ey,ez,wy,wz]]){const t=Math.max(0,Math.min(1,((rail.z-z0)*(z1-z0)+(rail.y-y0)*(y1-y0))/Math.max(1e-6,(z1-z0)**2+(y1-y0)**2)));deep=Math.max(deep,.07-Math.hypot(z0+(z1-z0)*t-rail.z,y0+(y1-y0)*t-rail.y));}
 return {through:-out,bend,rail:deep};
}
/** Left and right shoulder joints of somebody stood there. */
const ROUGH={x:.12,z:.1} as const,/** for each way of holding it */PICKS=3;
function measure(o:Seen,q:{x:number;z:number;yaw:number;lean:number;hold:number},/** what the cheap part of it costs; over `limit` the arms are not worked out */price:(reach:number,head:number,uneven:number,aside:number)=>number=()=>0,limit=Infinity){
 const c=Math.cos(q.yaw),s=Math.sin(q.yaw),f=JOINT.z+JOINT.out*q.lean,y=JOINT.y-JOINT.down*q.lean,sh=[-1,1].map(k=>({x:q.x+k*JOINT.x*c+f*s,z:q.z-k*JOINT.x*s+f*c})),off=(k:number,h:{x:number;y:number;z:number})=>Math.hypot(h.x-sh[k].x,h.y-y,h.z-sh[k].z),hands=o.ends[q.hold];
 // The hand nearer each side of it, so arms do not cross.
 const [r,l]=(hands[0].x-hands[1].x)*c-(hands[0].z-hands[1].z)*s>0?[hands[1],hands[0]]:hands,right=off(0,r),left=o.plug.length?Math.max(...o.plug.map(h=>off(1,h))):off(1,l);
 // The head, over the toes, from the nearest of the lamp.
 const hx=q.x+(f+.1)*s,hz=q.z+(f+.1)*c,ax=o.nose.x-o.tail.x,az=o.nose.z-o.tail.z,u=T.MathUtils.clamp(((hx-o.tail.x)*ax+(hz-o.tail.z)*az)/Math.max(1e-6,ax*ax+az*az),0,1),head=Math.hypot(o.tail.x+ax*u-hx,o.tail.z+az*u-hz);
 const reach=Math.max(right,left),cost=price(reach,head,Math.abs(right-left),Math.abs(wrap(o.turn-q.yaw)));if(cost>=limit)return null;
 return {reach,cost,head,...[[0,r],...o.plug.length?[]:[[1,l]]].reduce((w,[k,h])=>{const a=armTo(sh[k as number],y,h as typeof r,(k?1:-1),c,s,o.rail);return {through:Math.max(w.through,a.through),bend:Math.max(w.bend,a.bend),rail:Math.max(w.rail,a.rail)};},{through:0,bend:0,rail:/* the plug arm is held off the rail too */Math.max(0,...o.plug.map(h=>armTo(sh[1],y,{...h,n:DOWN},1,c,s,o.rail).rail))})};
}
/** The best place on the free floor. Somebody who already stands where both hands get there stays put. */
export function bestStand(t:Target,p:Frame,room:Room,was:Stance|null=null,/** it has to go to the floor and back in these hands */carried=false):Stance{
 const o=seen(t,p,room),key=[o.m.x,o.m.y,o.m.z,o.turn,t.tilt,...o.plug.flatMap(q=>[q.x,q.y,q.z])].map(n=>Math.round(n*100)).join()+carried;if(was){if(was.for===key)return was;const k=measure(o,was)!;if(k.reach<ARM+.008&&k.head>HAT-.04&&k.through<.09&&k.bend<BEND+.04&&k.rail<.015)return {...was,reach:k.reach,for:key};}
 // Roughly over the whole floor first, then closely round the best few: a fine search everywhere would hold up the picture.
 const z0=Math.max(room.least,room.z-.6),picks:{cost:number;q:Omit<Stance,'reach'>;k:number;reach:number}[]=[];
 const free=(x:number,z:number)=>Math.abs(x)<=room.x+1e-6&&z>=z0-1e-6&&z<=room.z+1e-6&&!(x>room.box&&z>room.behind);
 const weigh=(x:number,z:number,k:number,lean:number,hold:number,limit:number)=>{
  /* never round with their back to the work, and always an answer: for one picture it may be the next lamp, away to the side */
  const q={x,z,yaw:T.MathUtils.clamp(Math.atan2(o.m.x-x,o.m.z-z)+k*.15,-1.5,1.5),lean,hold},both=HOLDS[hold].both,start=(both?0:.25)+Math.abs(k)*.02+lean*.25+(was?Math.hypot(x-was.x,z-was.z)*.25:0);if(start>=limit)return null;
  const n=measure(o,q,(reach,head,uneven,aside)=>start+Math.max(0,reach-PLAN)*60+Math.max(0,reach-.47)*2+Math.max(0,.34-reach)*2+Math.max(0,HAT-head)*25+(both?Math.max(0,aside-ASIDE)*.5:0)+uneven*.4,limit);if(!n)return null;
  const cost=n.cost+Math.max(0,n.through-.04)*8+Math.max(0,n.bend-BEND)*8+n.rail*60;return cost<limit?{cost,q,k,reach:n.reach}:null;};
 const keep=(c:ReturnType<typeof weigh>,most:number)=>{if(!c)return;let i=picks.length;while(i&&picks[i-1].cost>c.cost)i--;picks.splice(i,0,c);if(picks.length>most)picks.pop();},worst=(most:number)=>picks.length<most?Infinity:picks[picks.length-1].cost;
 const rough:typeof picks=[];for(let hold=0;hold<HOLDS.length;hold++){if(carried&&!HOLDS[hold].carry)continue;for(let x=-room.x;x<=room.x+1e-6;x+=ROUGH.x)for(let z=z0;z<=room.z+1e-6;z+=ROUGH.z)if(free(x,z))for(let k=-4;k<=4;k+=2)keep(weigh(x,z,k,LEANS[1],hold,worst(PICKS)),PICKS);rough.push(...picks.splice(0));}
 const round=(c:typeof rough[number],step:number,most:number)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const x=c.q.x+i*ROUGH.x*step,z=c.q.z+j*ROUGH.z*step;if(free(x,z))for(let d=-1;d<=1;d++)for(const lean of LEANS)keep(weigh(x,z,c.k+d*step*2,lean,c.q.hold,worst(most)),most);}};
 for(const c of rough)round(c,.5,3);for(const c of picks.splice(0))round(c,.25,1);
 return {...picks[0].q,reach:picks[0].reach,for:key};
}
