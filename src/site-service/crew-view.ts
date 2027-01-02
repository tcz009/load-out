import * as T from 'three';
import type {ViewBox} from './site-view';
import type {EventYard,YardProp} from './event-yard';
/** Crew view for the small yard rounds: close, low and from the side or the front where nothing stands in the way.
 * Whoever works stands about three eighths of the picture high, boots near the bottom, with what they work on beside them. */
export type Person={x:number;z:number;/** the way they face */yaw:number;/** what they stand on, when not the ground */y?:number};
/** Something the camera cannot see through, by its footprint. */
export type Block={x:number;z:number;halfX:number;halfZ:number;yaw?:number;/** 2.6 m when left out */height?:number;/** wire, or bars: seen through, but better not */thin?:boolean};
export type CrewShot={people:readonly Person[];/** what they work on */work:readonly ViewBox[];blocks:readonly Block[];/** where they go next, so the picture is right when they get there */soon?:readonly {x:number;z:number;y?:number}[]};
/** How high they stand in the picture, and where their boots are: -1 is the bottom edge. */
const SIZE=.38,BOOTS=-.72,TALL=1.8,EYE=1.9,STEPS=24,TURN=.52;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=T.MathUtils.clamp;
/** Half width, half depth and height of the props that are tall enough to hide somebody. */
const PROPS:Partial<Record<YardProp,readonly [number,number,number]>>={cabin:[1.5,3.2,2.9],van:[1.1,2.9,2.7],barrier:[1.15,.3,1.1]};
export const yardBlocks=(yard:EventYard):Block[]=>yard.props.flatMap(([id,x,,z,yaw])=>{const p=PROPS[id];return p?[{x,z,halfX:p[0],halfZ:p[1],height:p[2],yaw}]:[];});
/** Does a straight line from a to b meet it? */
export function meets(a:T.Vector3,b:T.Vector3,k:Block,room=0){
 const c=Math.cos(k.yaw??0),s=Math.sin(k.yaw??0),to=(p:T.Vector3)=>{const x=p.x-k.x,z=p.z-k.z;return [x*c-z*s,p.y,x*s+z*c];},p=to(a),q=to(b),lo=[-k.halfX-room,0,-k.halfZ-room],hi=[k.halfX+room,(k.height??2.6)+room,k.halfZ+room];let from=0,till=1;
 for(let i=0;i<3;i++){const d=q[i]-p[i];if(Math.abs(d)<1e-9){if(p[i]<lo[i]||p[i]>hi[i])return false;continue;}const u=(lo[i]-p[i])/d,v=(hi[i]-p[i])/d;from=Math.max(from,Math.min(u,v));till=Math.min(till,Math.max(u,v));if(from>till)return false;}
 return true;
}
type Fit={eye:T.Vector3;look:T.Vector3;far:number};
/** The closest place on this side from which everybody and all of the work is in the picture, and nobody is bigger than asked. */
export function crewFit(shot:CrewShot,side:number,fov:number,aspect:number):Fit{
 const tan=Math.tan(T.MathUtils.degToRad(fov/2)),sx=Math.sin(side),sz=Math.cos(side),n=shot.people.length,mx=shot.people.reduce((t,p)=>t+p.x,0)/n,mz=shot.people.reduce((t,p)=>t+p.z,0)/n,floor=Math.min(...shot.people.map(p=>p.y??0)),boxes:(readonly [number,number,number,number,number,number?])[]=[...shot.people.map(p=>[p.x,p.z,.38,.38,(p.y??0)+TALL,p.y??0] as const),...shot.work],below=Math.atan(-BOOTS*tan);
 let far=2;for(;far<16;far+=.12){
  const ex=mx+sx*far,ez=mz+sz*far,near=Math.min(...shot.people.map(p=>(ex-p.x)*sx+(ez-p.z)*sz)),tilt=Math.atan2(EYE-floor,near)-below,c=Math.cos(tilt),s=Math.sin(tilt);
  // Up in the picture for a point this high and this far in front.
  const up=(y:number,d:number)=>((y-EYE)*c+d*s)/(d*c-(y-EYE)*s)/tan;
  if(near<1||(up(floor+TALL,near)-up(floor,near))/2>SIZE)continue;
  let l=Infinity,r=-Infinity,high=-Infinity,low=Infinity;for(const [x,z,hx,hz,h,from=floor] of boxes)for(let i=0;i<8;i++){const px=x+(i&1?hx:-hx)-ex,pz=z+(i&4?hz:-hz)-ez,y=i&2?h:from,d=-(px*sx+pz*sz);if(d<.3){l=-9;r=9;break;}const u=(px*sz-pz*sx)/(d*c-(y-EYE)*s)/tan/aspect;l=Math.min(l,u);r=Math.max(r,u);const v=up(y,d);high=Math.max(high,v);low=Math.min(low,v);}
  if(r-l>1.74||high>.84||low<-.94)continue;
  // Slid sideways, not turned, so nobody leans.
  const mid=(l+r)/2*tan*aspect*far,eye=new T.Vector3(ex+sz*mid,EYE,ez-sx*mid);return {eye,look:eye.clone().add(new T.Vector3(-sx*c,-s,-sz*c).multiplyScalar(far)),far};
 }
 const eye=new T.Vector3(mx+sx*far,EYE,mz+sz*far);return {eye,look:new T.Vector3(mx,floor+.9,mz),far};
}
/** What is wrong with this side: 0 is a clear view, three quarters from the front. */
function cost(shot:CrewShot,side:number,fov:number,aspect:number,from:number){
 const f=crewFit(shot,side,fov,aspect),marks:T.Vector3[]=[],heads:T.Vector3[]=[...shot.people,...shot.soon??[]].map(p=>new T.Vector3(p.x,(p.y??0)+/* bent over their work */1.35,p.z));for(const p of shot.people)for(const y of [1.65,1.1,.45])marks.push(new T.Vector3(p.x,(p.y??0)+y,p.z));for(const p of shot.soon??[])for(const y of [1.65,.9])marks.push(new T.Vector3(p.x,(p.y??0)+y,p.z));for(const [x,z,,,h] of shot.work)marks.push(new T.Vector3(x,h*.9,z));
 let n=0,inside=false;for(const k of shot.blocks){if(meets(f.eye,f.eye,k,/* a roof or a cabin wall close by fills the picture */!k.thin&&(k.height??2.6)>EYE?.8:.35)){n+=20;inside=true;}for(const m of marks)/* what is in, on or under a thing is not hidden by it */if(meets(f.eye,m,k,-.06)&&!meets(m,m,k,.05))n+=(k.thin?.9:6)/marks.length;if(!k.thin)for(const m of heads)if(meets(f.eye,m,k,-.06)&&!meets(m,m,k,.05))n+=4/heads.length;}
 const first=shot.people[0],turned=Math.abs(wrap(side-first.yaw))*180/Math.PI;n+=turned<25?.3*(1-turned/25):turned<75?0:turned<110?(turned-75)/35*.5:.5+(turned-110)/70*1.3;
 // Two of them stand side by side in the picture, not one behind the other.
 if(shot.people.length>1){const a=shot.people[1];n+=Math.abs((first.x-a.x)*Math.sin(side)+(first.z-a.z)*Math.cos(side))*.9;}
 return {n:n+Math.abs(wrap(side-from))*.28+Math.max(0,f.far-5.5)*.35,hidden:n>=2,inside};
}
/** Keeps the picture: goes round slowly, and only when the new side is worth it. */
export class CrewView{
 private side=NaN;private goal=0;private pace=0;private wait=0;private sour=0;private eye=new T.Vector3();private look=new T.Vector3();private set=false;private was:Person|null=null;/** seconds since the last cut */private since=9;
 /** Is the way round to there behind something? */
 private blind(all:readonly {n:number}[],to:number){const off=wrap(to-this.side),n=Math.ceil(Math.abs(off)/(Math.PI*2)*STEPS);for(let i=1;i<n;i++){const k=Math.round((this.side+off*i/n)/(Math.PI*2)*STEPS);if(all[((k%STEPS)+STEPS)%STEPS].n>3.5)return true;}return false;}
 constructor(/** the side to start from */private start=Math.PI/4){}
 /** Crew view, or with `site` the whole yard from there. */
 frame(camera:T.PerspectiveCamera,dt:number,shot:CrewShot,site:{eye:T.Vector3;look:T.Vector3}|null){
  const step=Math.min(.1,Math.max(0,dt));this.since+=step;let to:{eye:T.Vector3;look:T.Vector3};
  // Somebody else's turn, somewhere else: cut to them, as a film does.
  const first=shot.people[0];if(this.was&&!site&&Math.hypot(first.x-this.was.x,first.z-this.was.z)>1){this.set=false;this.side=NaN;}this.was=site?null:{...first};
  if(site){to=site;this.side=NaN;}
  else{
   const fresh=Number.isNaN(this.side);if(fresh){this.side=this.goal=this.start;this.pace=0;}
   if(fresh||(this.wait-=step)<=0){this.wait=.25;const from=this.goal,now=cost(shot,from,camera.fov,camera.aspect,from);let best=now.n,at=from;const all=Array.from({length:STEPS},(_,i)=>cost(shot,i/STEPS*Math.PI*2,camera.fov,camera.aspect,from)),here=Math.round(this.side/(Math.PI*2)*STEPS);
    // Not through a sign or a cabin on the way round either.
    const slot=(i:number)=>((i%STEPS)+STEPS)%STEPS,toll=(i:number)=>all[i].inside?8:all[i].n>3.5?.6:0,left=wrap(this.goal-this.side)/(Math.PI*2)*STEPS;/* what stood clear when they set off may be in the way by now */for(let k=1;k<Math.abs(left)-.5;k++)best+=toll(slot(here+Math.sign(left)*k));const asked=best;
    for(const way of [1,-1])for(let k=0,through=0;k<=STEPS/2;k++){const i=slot(here+way*k),c=all[i].n+through;if(c<best){best=c;at=i/STEPS*Math.PI*2;}if(k)through+=toll(i);}
    this.sour=best<asked-.3?this.sour+.25:0;if(fresh||this.sour>(now.hidden||asked>now.n+3?.2:.8)){this.goal=at;this.sour=0;if(fresh)this.side=at;/* behind something, and a long way round to the good side: cut, no tour of the back of it */else if(this.since>2&&Math.abs(wrap(at-this.side))>.9&&(now.hidden||this.blind(all,at))){this.side=at;this.pace=0;this.set=false;this.since=0;}}}
   const off=wrap(this.goal-this.side);this.pace+=clamp(off*6-this.pace*4.5,-3,3)*step;this.pace=clamp(this.pace,-TURN,TURN);this.side+=this.pace*step;to=crewFit(shot,this.side,camera.fov,camera.aspect);
  }
  const k=this.set?1-Math.exp(-step*(site?4:3.5)):1;this.set=true;/* round them, not across: a straight line from one side to the next comes too close */const far=T.MathUtils.lerp(this.eye.distanceTo(this.look),to.eye.distanceTo(to.look),k);this.eye.lerp(to.eye,k);this.look.lerp(to.look,k);if(!site)this.eye.sub(this.look).setLength(far).add(this.look);camera.position.copy(this.eye);camera.lookAt(this.look);camera.updateProjectionMatrix();
 }
}
