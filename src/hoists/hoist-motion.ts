import type {Solid} from '../plant/forklift-motion';
import {Contacts,raiseSpeed,type Part} from '../plant/platform-lift';
import {REST,TRUSS} from './truss-plan';
/** Several chain hoists on one truss. Each motor sits at the truss and climbs its
 * own chain, a little faster or slower than the next, so the truss goes out of
 * level and one motor can end up with a slack chain. Pure game arithmetic in
 * metres: there is no load in it, and nothing here says how to lift anything. */
export type Hoist={x:number;rate:number;/** height the chain holds this place on the truss at */hook:number;speed:number};
/** GUESS: speeds. Quick enough to be worth watching, slow enough to stop on a line. */
export const HOIST={up:.36,lower:.36,accel:.9,/** loose chain a motor may be let down to */loose:.34} as const;
export type HoistEvent={kind:'touch'|'taut'|'landed';id:string};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Springs stand in for the give in chains and floor: a centimetre or two. */
const SAG=.012,FLOOR=6;
/** How a stiff truss lies on chains that can only pull and a floor that can only
 * push: it drops until enough of them hold it. Returns the height of its middle
 * and its slope. */
export function settle(x0:number,x1:number,hoists:readonly {x:number;hook:number}[],rest:number,from:{y:number;slope:number}){
 const c=(x0+x1)/2,half=(x1-x0)/2,k=1/(SAG*Math.max(1,hoists.length)),floor=[-1,-.5,0,.5,1].map(u=>u*half);let {y,slope}=from;
 const energy=(a:number,b:number)=>{let e=a+b*b*half*half*k*2e-4;for(const h of hoists){const g=h.hook-a-b*(h.x-c);if(g>0)e+=.5*k*g*g;}for(const d of floor){const g=rest-a-b*d;if(g>0)e+=.5*k*FLOOR*g*g;}return e;};
 let e=energy(y,slope);
 for(let n=0;n<200;n++){
  let gy=1,gs=2*slope*half*half*k*2e-4,yy=1e-9,ys=0,ss=2*half*half*k*2e-4;
  const add=(g:number,d:number,s:number)=>{if(g<=0)return;gy-=s*g;gs-=s*g*d;yy+=s;ys+=s*d;ss+=s*d*d;};
  for(const h of hoists)add(h.hook-y-slope*(h.x-c),h.x-c,k);for(const d of floor)add(rest-y-slope*d,d,k*FLOOR);
  // Nothing holds it yet: let it drop to the first thing that will.
  if(yy<1e-6){y+=Math.max(...hoists.map(h=>h.hook-y-slope*(h.x-c)),...floor.map(d=>rest-y-slope*d))-1e-4;e=energy(y,slope);continue;}
  const det=yy*ss-ys*ys,dy=(-gy*ss+gs*ys)/det,ds=(-gs*yy+gy*ys)/det;if(Math.abs(dy)+Math.abs(ds)*half<1e-7)break;
  let u=1;for(;u>1e-9;u/=2){const q=energy(y+dy*u,slope+ds*u);if(q<=e+1e-12){y+=dy*u;slope+=ds*u;e=q;break;}}if(u<=1e-9)break;
 }
 return {y,slope};
}
export class HoistRig{
 readonly hoists:Hoist[];y:number=REST;slope=0;events:HoistEvent[]=[];private contacts=new Contacts();private was:boolean[]=[];private grounded=true;
 constructor(readonly x0:number,readonly x1:number,xs:readonly number[],rates:readonly number[],slack:readonly number[],private top:number,hooks?:readonly number[]){
  this.hoists=xs.map((x,i)=>({x,rate:rates[i],hook:hooks?.[i]??REST-slack[i],speed:0}));this.lie();this.was=this.hoists.map((_,i)=>this.taut(i));this.grounded=this.down;
 }
 get middle(){return (this.x0+this.x1)/2;}
 /** Underside of the truss at x. */
 height(x:number){return this.y+this.slope*(x-this.middle);}
 /** One end above the other, + when the right end is high. */
 get tilt(){return this.slope*(this.x1-this.x0);}
 /** Loose chain at a motor. */
 slack(i:number){return Math.max(0,this.height(this.hoists[i].x)-this.hoists[i].hook);}
 taut(i:number){return this.slack(i)<.004;}
 /** Still on its blocks somewhere. */
 get down(){return Math.min(this.height(this.x0),this.height(this.x1))<REST+.008;}
 get moving(){return this.hoists.some(h=>Math.abs(h.speed)>.012);}
 private lie(){const q=settle(this.x0,this.x1,this.hoists,REST,this);this.y=q.y;this.slope=q.slope;}
 private parts():Part[]{const n=6,w=(this.x1-this.x0)/n;return Array.from({length:n},(_,i)=>{const x=this.x0+w*(i+.5),a=this.height(x-w/2),b=this.height(x+w/2);return {rect:{x,z:0,hx:w/2,hz:TRUSS.half,yaw:0},bottom:Math.min(a,b),top:Math.max(a,b)+TRUSS.size};});}
 /** `levers` one for each motor and `all` for every one of them, each -1 to 1. `held` stops everything. */
 step(dt:number,levers:readonly number[],all:number,creep:boolean,held:boolean,solids:readonly Solid[]){
  if(!(dt>0))return;const hooks=this.hoists.map(h=>h.hook),before={y:this.y,slope:this.slope},from=this.parts();
  this.hoists.forEach((h,i)=>{
   const want=held?0:clamp((levers[i]??0)+all,-1,1),low=Math.max(REST-HOIST.loose,this.height(h.x)-HOIST.loose),rule={down:low,top:this.top,up:HOIST.up*h.rate,lower:HOIST.lower*h.rate,liftAccel:HOIST.accel};
   h.speed=held?h.speed*Math.max(0,1-dt*14):raiseSpeed({floor:h.hook,rise:h.speed},want,dt,rule,creep);if(Math.abs(h.speed)<.004&&!want)h.speed=0;h.hook=clamp(h.hook+h.speed*dt,Math.min(low,h.hook),this.top);
  });
  this.lie();const to=this.parts(),hit=this.contacts.stops(from,to,solids);
  if(hit){this.hoists.forEach((h,i)=>{h.hook=hooks[i];h.speed=0;});this.y=before.y;this.slope=before.slope;if(this.contacts.fresh(hit))this.events.push({kind:'touch',id:hit});}
  this.contacts.settle(this.parts(),solids);
  this.hoists.forEach((_,i)=>{const t=this.taut(i);if(t&&!this.was[i])this.events.push({kind:'taut',id:String(i)});this.was[i]=t;});
  const down=this.down;if(down&&!this.grounded&&this.hoists.every(h=>h.speed<=0))this.events.push({kind:'landed',id:'truss'});this.grounded=down;
 }
}
