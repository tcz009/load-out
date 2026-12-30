import * as T from 'three';
import {logisticsWidth,slotYaw,type LogisticsKind,type LogisticsSlot} from './logistics-plan';
import {BAYS,GROUND_X,STILLAGE} from './steelshield-moves';
import {SITE_WALK} from '../render/pedestrian-actors';
/** How the SteelShield pair takes one panel from a stillage to its bay, as a
 * list of beats that also runs backwards for the strike. Pure maths.
 *
 * From Tommy's photo: panels go down flat by the line, two people get their
 * hands under the top edge and walk each one up, then the props go out behind.
 * GUESS: the slide off the open side, and that two people are enough. */
export type PanelPose={/** middle of the foot edge */x:number;y:number;z:number;yaw:number;/** 1 flat with its top edge toward the props, 0 upright */flat:number;/** 0 folded against the panel, 1 out */props:number};
export type PersonPose={x:number;z:number;yaw:number;crouch:number;reach:number;hands:T.Vector3[]};
export type CrewBeat={name:string;t:number;at(u:number):{panel:PanelPose;people:PersonPose[]}};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,Q=Math.PI/2;
export const panelHeight=(k:LogisticsKind)=>k==='shield-high'?3.3:2.4;
/** Folded, the props lie against the frame; the model is squeezed to match. */
export const FOLDED=.22;
/** Flat height of the sheet above whatever it lies on. */
export const LIE=.085;
const CARRY=.95,SIDE=GROUND_X+STILLAGE.hx;
/** Which stillage each kind rides in, and the order they are stacked, bottom first. */
export const STACKS:readonly (readonly string[])[]=[['A2','A3','A1'],['B3','B1','B2']];
/** How a kind lies in the stillage: turned so it fits between the posts. */
export const stowYaw=(k:LogisticsKind)=>k==='shield-high'?0:k==='shield-vehicle'?Q:-Q;
/** Small pieces keep to one end so the hardware tin has room at the other. */
export const stowZ=(k:LogisticsKind)=>k==='shield-low'||k==='shield-person'?-.55:0;
export const TIN={x:.45,z:1.35} as const;
export const stowY=(layer:number)=>STILLAGE.base+LIE+layer*STILLAGE.step;
const inward=(yaw:number)=>V(Math.sin(yaw),0,Math.cos(yaw)),along=(yaw:number)=>V(Math.cos(yaw),0,-Math.sin(yaw));
/** Where a flat panel's foot is when its middle is at c. */
const flatAt=(c:T.Vector3,yaw:number,h:number,props=0):PanelPose=>{const n=inward(yaw);return {x:c.x-n.x*h/2,y:c.y,z:c.z-n.z*h/2,yaw,flat:1,props};};
/** The clear ground where it is stood up, then walked the last bit into its bay. */
export function standAt(slot:LogisticsSlot){const n=inward(slotYaw(slot)),u=along(slotYaw(slot)),back=slot.kind==='shield-high'?.95:.6,shift=slot.id==='A3'?-.5:slot.id==='B1'?1:0;
 return V(slot.x,0,slot.z).addScaledVector(n,back).addScaledVector(u,shift*(u.x+u.z>0?1:-1));}
/** Middle-of-panel path from beside the stillage to the ground by the bay. */
export function carryRoute(slot:LogisticsSlot,bay:0|1){
 const n=inward(slotYaw(slot)),end=standAt(slot).addScaledVector(n,panelHeight(slot.kind)/2),start=V(-4,0,BAYS[bay].z+stowZ(slot.kind));
 return slot.kind==='shield-high'?[start,end]:slot.kind==='shield-vehicle'?[start,V(-1,0,1.9),end]:[start,V(-2.4,0,.55),V(2.4,0,.55),end];
}
const onRoute=(r:T.Vector3[],u:number)=>{const l=r.slice(1).map((p,i)=>p.distanceTo(r[i])),all=l.reduce((a,b)=>a+b,0);let d=u*all;for(let i=0;i<l.length;i++){if(d<=l[i]||i===l.length-1)return r[i].clone().lerp(r[i+1],Math.min(1,d/l[i]));d-=l[i];}return r[0].clone();};
const routeLength=(r:T.Vector3[])=>r.slice(1).reduce((n,p,i)=>n+p.distanceTo(r[i]),0);
const spin=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
const low=(y:number)=>1-T.MathUtils.smoothstep(y,.12,.75);
/** The same beat with a soft start and stop, slowed wherever either of them would
 * have to go faster than a walk. Played at an even rate: the easing is in it. */
function paced(raw:CrewBeat,walk:number):CrewBeat{
 const b={...raw,at:(u:number)=>raw.at(T.MathUtils.smoothstep(u,0,1))};
 const n=Math.ceil(b.t*160),at=[0];let was=b.at(0).people;
 for(let i=1;i<=n;i++){const now=b.at(i/n).people,far=Math.max(...now.map((p,k)=>Math.hypot(p.x-was[k].x,p.z-was[k].z)));at.push(at[i-1]+Math.max(b.t/n,far/walk));was=now;}
 const t=at[n];if(t<b.t+1e-6)return b;
 return {name:b.name,t,at:u=>{const want=T.MathUtils.clamp(u,0,1)*t;let i=1;while(i<n&&at[i]<want)i++;return b.at((i-1+(want-at[i-1])/(at[i]-at[i-1]))/n);}};
}
/** `quick`: how much faster than their own time the beats will be played. Hands may be quick, feet still only walk. */
export function crewBeats(slot:LogisticsSlot,layer:number,quick=1):CrewBeat[]{return beats(slot,layer).map(b=>paced(b,SITE_WALK/quick));}
function beats(slot:LogisticsSlot,layer:number):CrewBeat[]{
 const bay=(slot.id.startsWith('A')?0:1) as 0|1,w=logisticsWidth(slot.kind),h=panelHeight(slot.kind),high=slot.kind==='shield-high',y0=stowY(layer),yaw0=stowYaw(slot.kind),yaw1=slotYaw(slot),n=inward(yaw1),u1=along(yaw1);
 const c0=V(GROUND_X,y0,BAYS[bay].z+stowZ(slot.kind)),halfX=(high?w:h)/2,end=(high?h:w)/2,grip=Math.min(.7,end-.18);
 const route=carryRoute(slot,bay),ground=route[route.length-1].clone().setY(LIE),lift=Math.max(CARRY,y0+.1);
 // Person 0 keeps the -z end of the stillage, person 1 the +z end.
 const sideOf=(i:number)=>i?1:-1;
 /** Both on the open long side with their hands on the edge. */
 const edge=(c:T.Vector3,r=1):PersonPose[]=>[0,1].map(i=>{const x=c.x+halfX,z=c.z+sideOf(i)*grip;return {x:Math.max(x+.42,SIDE+.45),z,yaw:-Q,crouch:low(c.y)*.8,reach:r,hands:[V(x,c.y,z-.2),V(x,c.y,z+.2)]};});
 /** One at each end; `off` is how far from the middle, toward the open side. */
 const ends=(c:T.Vector3,yaw:number,off=0,r=1):PersonPose[]=>[0,1].map(i=>{const a=high?inward(yaw):along(yaw).multiplyScalar(yaw0>0?-1:1),s=sideOf(i),p=V(a.z,0,-a.x),x=c.x+a.x*s*(end+.34)+p.x*off,z=c.z+a.z*s*(end+.34)+p.z*off;return {x,z,yaw:Math.atan2(-a.x*s,-a.z*s),crouch:low(c.y),reach:r,hands:[-.24,.24].map(k=>V(c.x+a.x*s*(end-.02)+p.x*(off+k),c.y,c.z+a.z*s*(end-.02)+p.z*(off+k)))};});
 const out=c0.clone().setX(c0.x+1.18),free=route[0].clone().setY(lift);
 const spread=Math.min(.85,w*.3),foot=standAt(slot),home=V(slot.x,0,slot.z);
 // Which way each person goes along the line, kept so they never swap over.
 const last=ends(ground,yaw1),order=last.map(p=>Math.sign((p.x-ground.x)*u1.x+(p.z-ground.z)*u1.z)||0),side=high?[-1,1]:order,/** Hands along the edge, kept back from the corner where the runs meet. */lane=side.map(v=>v+(slot.id==='A3'?-.3:slot.id==='B1'?.3:0));
 const top=(r=1):PersonPose[]=>[0,1].map(i=>{const p=foot.clone().addScaledVector(n,h+.33).addScaledVector(u1,lane[i]*spread);return {x:p.x,z:p.z,yaw:yaw1+Math.PI,crouch:1,reach:r,hands:[-.2,.2].map(k=>foot.clone().addScaledVector(n,h-.03).addScaledVector(u1,lane[i]*spread+k).setY(LIE))};});
 const raise=(a:number,at:T.Vector3,r=1):PersonPose[]=>[0,1].map(i=>{const s=Math.max(.02,Math.sin(a)),d=Math.min(h-.03,1.5/s),y=LIE*Math.cos(a)+d*Math.sin(a),p=at.clone().addScaledVector(n,d*Math.cos(a)+.36+.12*Math.sin(a)).addScaledVector(u1,lane[i]*spread);return {x:p.x,z:p.z,yaw:yaw1+Math.PI,crouch:low(y),reach:r,hands:[-.2,.2].map(k=>at.clone().addScaledVector(n,d*Math.cos(a)+.05*Math.sin(a)).addScaledVector(u1,lane[i]*spread+k).setY(y))};});
 const stand=(p:T.Vector3,flat:number,props=0):PanelPose=>({x:p.x,y:LIE*flat,z:p.z,yaw:yaw1,flat,props});
 /** In to just short of the neighbours' props, along behind them, then home. */
 const shuffle=(u:number)=>{const d=home.clone().sub(foot),a=u1.clone().multiplyScalar(d.dot(u1)),b=n.clone().multiplyScalar(d.dot(n)),la=a.length(),lb=b.length(),near=la?lb-.42:lb,k=u*(la+lb),inTo=Math.min(k,near)+Math.max(0,k-near-la);return foot.clone().addScaledVector(b,inTo/lb).addScaledVector(a,la?T.MathUtils.clamp((k-near)/la,0,1):0);};
 const prop=(u:number,r=1):PersonPose[]=>[0,1].map(i=>{const out=.10+.27*u,p=home.clone().addScaledVector(n,.48+.32*u).addScaledVector(u1,lane[i]*spread);return {x:p.x,z:p.z,yaw:yaw1+Math.PI,crouch:.9*Math.min(1,u*3),reach:r,hands:[-.07,.07].map(k=>home.clone().addScaledVector(n,out).addScaledVector(u1,side[i]*w*.27+k).setY(lerp(1.3,.42,Math.min(1,u*3))))};});
 const via=(from:PersonPose[],to:PersonPose[],mid:(i:number)=>T.Vector3[])=>{const paths=from.map((p,i)=>[V(p.x,0,p.z),...mid(i),V(to[i].x,0,to[i].z)]);return {t:Math.max(...paths.map(routeLength))/1.7+.15,at:(u:number)=>paths.map((r,i)=>{const p=onRoute(r,u),q=onRoute(r,Math.min(1,u+.03)),o=onRoute(r,Math.max(0,u-.03)),go=Math.atan2(q.x-o.x,q.z-o.z),e=Math.min(1,u*6),f=Math.min(1,(1-u)*6);return {x:p.x,z:p.z,yaw:u<.5?spin(from[i].yaw,go,e):spin(to[i].yaw,go,f),crouch:u<.5?from[i].crouch*(1-e):to[i].crouch*(1-f),reach:0,hands:u<.5?from[i].hands:to[i].hands};})};};
 const round=via(edge(out),ends(out,yaw0,.62),i=>[V(SIDE+1.55,0,out.z+sideOf(i)*(end+.36))]);
 const goingRound=via(ends(ground,yaw1),top(),i=>{
  if(!high){const s=order[i]*(w/2+.36);return [ground.clone().setY(0).addScaledVector(u1,s).addScaledVector(n,h/2+.36)];}
  // The one at the foot comes up the open side to join the other at the top edge.
  const p=ends(ground,yaw1)[i],atTop=(p.x-ground.x)*n.x+(p.z-ground.z)*n.z>0;if(atTop)return [];
  const s=-(w/2+.34);return [ground.clone().setY(0).addScaledVector(u1,s).addScaledVector(n,-h/2-.34),ground.clone().setY(0).addScaledVector(u1,s).addScaledVector(n,h/2+.34)];
 });
 const carried=routeLength(route),still=flatAt(ground,yaw1,h);
 return [
  {name:'Slide it off',t:1.5,at:u=>{const c=c0.clone().lerp(out,u);return {panel:flatAt(c,yaw0,h),people:edge(c)};}},
  {name:'One to each end',t:round.t,at:u=>({panel:flatAt(out,yaw0,h),people:round.at(u)})},
  {name:'Lift together',t:1.3,at:u=>{const c=out.clone().lerp(free,u);c.y=lerp(out.y,free.y,Math.min(1,u*2));return {panel:flatAt(c,yaw0,h),people:ends(c,yaw0,.62*(1-u))};}},
  {name:'Carry together',t:carried/1.5+.3,at:u=>{const c=onRoute(route,u).setY(lift),y=spin(yaw0,yaw1,T.MathUtils.smoothstep(u,.12,.62));return {panel:flatAt(c,y,h),people:ends(c,y)};}},
  {name:'Down on the line',t:.8,at:u=>{const c=ground.clone().setY(lerp(lift,LIE,u));return {panel:flatAt(c,yaw1,h),people:ends(c,yaw1)};}},
  {name:'Round to the top edge',t:goingRound.t,at:u=>({panel:still,people:goingRound.at(u)})},
  {name:'Walk it up',t:2.4,at:u=>({panel:stand(foot,1-u),people:raise(u*Q,foot)})},
  {name:'Into line',t:1.1,at:u=>{const p=shuffle(u);return {panel:stand(p,0),people:raise(Q,p)};}},
  {name:slot.kind.includes('person')||slot.kind.includes('vehicle')?'Feet down':'Props out',t:1.2,at:u=>({panel:stand(home,0,u),people:prop(u)})},
 ];
}
