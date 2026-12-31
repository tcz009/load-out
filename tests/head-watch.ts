import {LeanOut} from '../src/plant/lean-out';
import {ManualForklift} from '../src/plant/manual-forklift';
import type {ForkPose,Solid} from '../src/plant/forklift-motion';

const cab=Object.create(ManualForklift.prototype) as ManualForklift;
/** Metres from a point to the outside of a box on the ground; under 0 is inside it. */
const from=(e:{x:number;z:number},s:Solid)=>{const dx=e.x-s.x,dz=e.z-s.z,c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0),x=Math.abs(dx*c-dz*n)-s.hx,z=Math.abs(dx*n+dz*c)-s.hz;return x>0&&z>0?Math.hypot(x,z):Math.max(x,z);};
/** Rides along in the cab: the game's own head and the game's own eye, with the phone upright and sideways. */
export class HeadWatch{
 readonly lean=new LeanOut();readonly bad:string[]=[];nearest=9;/** times the head changed where it was going */moves=0;out=0;would=0;/** the most of its way across it went in one step */quickest=0;
 private carry=0;private t=0;private was=-1;private low=9;private where='';
 /** `turns`: they look down the other side every second and a half, which is the hardest on it. */
 constructor(private readonly half:number,private readonly turns=false){}
 step(p:ForkPose,solids:readonly Solid[],carrying:boolean,dt:number,what:string){
  this.t+=dt;if(this.turns&&Math.floor(this.t/1.5)!==Math.floor((this.t-dt)/1.5))this.lean.pick(-this.lean.side as 1|-1);
  this.carry+=((carrying?1:0)-this.carry)*Math.min(1,dt*3);const aim=this.lean.to;this.lean.look(p,this.half,solids,dt);this.lean.step(dt);if(this.lean.to!==aim)this.moves++;if(carrying&&Math.abs(this.lean.lean)===1)this.out+=dt;
  const eye=(far:number,lean:number)=>cab.view('cab',p,{yaw:0,pitch:0,zoom:1},this.carry,far,0,{lean,half:this.half,glance:0}).eye;
  for(const far of [1,1.35]){const e=eye(far,this.lean.lean),free=eye(far,this.lean.side);
   for(const s of solids){if((s.y1??3)<1.65||(s.y0??0)>2)continue;const d=from(e,s);if(d<this.low){this.low=d;this.where=what+' '+s.id+' '+(100*d).toFixed(0)+' cm, '+(far>1?'upright':'sideways')+', lean '+this.lean.lean.toFixed(2)+', speed '+p.speed.toFixed(1);}if(from(free,s)<.1)this.would++;}}
  this.nearest=Math.min(this.nearest,this.low);if(this.low<.1&&!this.bad.some(b=>b.startsWith(what)))this.bad.push(this.where);this.low=9;
this.quickest=Math.max(this.quickest,Math.abs(this.lean.lean-this.was));this.was=this.lean.lean;
 }
}
