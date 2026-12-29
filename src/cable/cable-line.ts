import type {Solid} from '../plant/forklift-motion';
import {CABLE,PULL} from './cable-plan';
/** One long cable on the ground, from the trunk (point 0) to the hand (the last
 * point). Pure game maths: each point is pulled along by the one in front, a
 * tight cable slides in towards the corner it is bent round, and nothing lets
 * it through anything solid. */
export type Pt={x:number;z:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
type Box={id:string;x:number;z:number;hx:number;hz:number;c:number;s:number;far:number};
const boxOf=(o:Solid):Box=>({id:o.id,x:o.x,z:o.z,hx:o.hx,hz:o.hz,c:Math.cos(o.yaw??0),s:Math.sin(o.yaw??0),far:Math.hypot(o.hx,o.hz)});
const into=(b:Box,p:Pt)=>{const x=p.x-b.x,z=p.z-b.z;return {x:x*b.c-z*b.s,z:x*b.s+z*b.c};},out=(b:Box,x:number,z:number)=>({x:b.x+x*b.c+z*b.s,z:b.z-x*b.s+z*b.c});
/** Is this point inside the solid, grown by `grow`? */
export const inside=(p:Pt,o:Solid,grow=0)=>{const l=into(boxOf(o),p);return Math.abs(l.x)<o.hx+grow&&Math.abs(l.z)<o.hz+grow;};
/** How much of the straight line a to b lies inside a box, as two fractions, or null. */
function through(b:Box,p:Pt,q:Pt,grow:number):[number,number]|null{
 const a=into(b,p),e=into(b,q);let t0=0,t1=1;for(const [s,d,h] of [[a.x,e.x-a.x,b.hx+grow],[a.z,e.z-a.z,b.hz+grow]]){if(Math.abs(d)<1e-9){if(Math.abs(s)>=h)return null;continue;}const u=(-h-s)/d,v=(h-s)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));if(t0>=t1)return null;}return [t0,t1];
}
export const crosses=(p:Pt,q:Pt,o:Solid,grow=0)=>!!through(boxOf(o),p,q,grow);
const NONE:ReadonlyMap<string,number>=new Map();
export class CableLine{
 pts:Pt[];/** what each point is rubbing on */touch:(string|null)[]=[];/** drag at the hand */pull=0;/** metres coming out of the trunk, a second */feed=0;
 /** The corner that is holding it, once it is bad enough to matter. */caught:string|null=null;
 /** How far the flick has run back from the hand, or null. */wave:number|null=null;
 private bite=new Map<string,number>();/** how far it is bent round each corner, smoothed, and how long since it last touched */private bent=new Map<string,{a:number;gone:number}>();private boxes:Box[]=[];private from:readonly Solid[]=[];private thrown=new Set<string>();
 constructor(readonly start:Pt,hand:Pt,readonly full:number=PULL.length,pts?:readonly Pt[]){this.pts=pts&&pts.length>1?pts.map(p=>({...p})):[{...start},{...hand}];}
 get hand(){return this.pts[this.pts.length-1];}
 /** Metres out of the trunk. */
 get out(){const n=this.pts.length;return (n-2)*PULL.link+Math.min(PULL.link,dist(this.pts[0],this.pts[1]));}
 get left(){return Math.max(0,this.full-this.out);}
 /** 0 loose, 1 the player cannot shift it. */
 get strain(){return clamp(this.pull/PULL.most,0,1);}
 private solids(list:readonly Solid[]){if(list!==this.from){this.from=list;this.boxes=list.map(boxOf);}}
 /** Moves the hand to `to`. What it gives back is where the hand can really be: short of it when the cable has run out. */
 step(dt:number,to:Pt,solids:readonly Solid[],fed=true):Pt{
  this.solids(solids);const p=this.pts,L=PULL.link,was={...this.hand},before=this.out;let n=p.length-1;p[n]={x:to.x,z:to.z};
  // Each point follows the one in front, back towards the trunk, until the slack takes it up.
  let live=n;for(let i=n-1;i>0;i--){const d=dist(p[i],p[i+1]);if(d<=L)break;const k=(d-L)/d;p[i].x+=(p[i+1].x-p[i].x)*k;p[i].z+=(p[i+1].z-p[i].z)*k;live=i;}
  // More comes up out of the trunk.
  while((p.length-1)*L<this.full){const d=dist(p[0],p[1]);if(d<=L)break;const k=L/d;p.splice(1,0,{x:p[1].x+(p[0].x-p[1].x)*k,z:p[1].z+(p[0].z-p[1].z)*k});}
  // All of it is out: it will not stretch, so the hand is held back.
  for(let i=1;i<p.length;i++){const d=dist(p[i-1],p[i]);if(d<=L+1e-6)break;const k=(d-L)/d;p[i].x+=(p[i-1].x-p[i].x)*k;p[i].z+=(p[i-1].z-p[i].z)*k;}
  n=p.length-1;const moved=dist(was,this.hand),taut=live<=1;this.ripple(dt);this.clear();
  // Drag: from the first point that is moving, up to the hand.
  const drag=new Float64Array(n+1),first=Math.max(1,live);let t=taut?(fed?PULL.fed:PULL.unfed):0;const rub=new Map<string,number>();let hooked=!this.caught;
  for(let i=first;i<n;i++){t+=PULL.weight*L;const a=p[i-1],b=p[i],c=p[i+1],ux=b.x-a.x,uz=b.z-a.z,vx=c.x-b.x,vz=c.z-b.z,turn=Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)),on=this.touch[i]??this.touch[i-1]??this.touch[i+1]??null;
   if(turn>.004){const bent=Math.min(turn,1);t*=Math.exp(bent*(on?PULL.corner*(this.bite.get(on)??1):PULL.ground));if(on)rub.set(on,(rub.get(on)??0)+bent);}if(!hooked&&on===this.caught){/* Hooked over an edge: it holds however little it is bent. */hooked=true;t*=Math.exp(.3*PULL.corner*((this.bite.get(on!)??1)-1));}t=Math.min(t,PULL.most*3);drag[i]=t;}
  const going=moved>1e-5,want=going||dist(was,to)>1e-5?t:0;this.pull+=(want-this.pull)*Math.min(1,dt*(want>this.pull?7:4));
  if(going)for(const [id,a] of rub)if(a>.25){const hook=id===this.caught;this.bite.set(id,Math.min(hook?PULL.hooked:PULL.bitten,(this.bite.get(id)??1)+PULL.bite*moved*(hook?5:a)));}
  for(const id of [...this.bite.keys()])if(!rub.has(id)&&!this.touch.includes(id))this.bite.delete(id);
  // Pulled tight round a bend it creeps in sideways, faster the harder the pull.
  if(going)for(let i=first;i<n;i++){const a=p[i-1],b=p[i],c=p[i+1],mx=(a.x+c.x)/2-b.x,mz=(a.z+c.z)/2-b.z,m=Math.hypot(mx,mz);if(m<1e-5)continue;const over=drag[i]*2*m/(L*L)-PULL.hold;if(over>0){const go=Math.min(m*.5,over*PULL.slide*dt);b.x+=mx/m*go;b.z+=mz/m*go;}}
  this.clear();this.feel(dt,rub);let worst:string|null=null,most=.2;for(const [id,b] of this.bent)if(b.a>most){most=b.a;worst=id;}
  this.caught=worst&&this.pull>PULL.most*.5?worst:this.caught&&this.bent.has(this.caught)&&this.pull>PULL.most*.2?this.caught:null;
  this.feed+=((dt>0?Math.max(0,this.out-before)/dt:0)-this.feed)*Math.min(1,dt*10);return {...this.hand};
 }
 /** Leaning on it with all their weight, and it is not coming. */
 strainOn(dt:number,solids:readonly Solid[]){this.solids(solids);this.pull+=(PULL.most-this.pull)*Math.min(1,dt*5);this.feed*=Math.max(0,1-dt*8);/* Stopped dead: whatever it is bent round most is what has it. */if(!this.caught){let most=0;for(const [id,b] of this.bent)if(b.a>most){most=b.a;this.caught=id;}}}
 private feel(dt:number,rub:ReadonlyMap<string,number>){for(const id of this.touch)if(id&&!this.bent.has(id))this.bent.set(id,{a:0,gone:0});for(const [id,b] of this.bent){const on=this.touch.includes(id);b.gone=on?0:b.gone+dt;b.a+=((rub.get(id)??(on?b.a:0))-b.a)*Math.min(1,dt*8);if(b.gone>.4)this.bent.delete(id);}}
 /** What it is lying against. */
 get against(){return this.bent;}
 /** Nothing pulling on it. */
 rest(dt:number,solids:readonly Solid[]){this.solids(solids);this.pull*=Math.max(0,1-dt*4);this.feed*=Math.max(0,1-dt*8);this.ripple(dt);this.clear();this.feel(dt,NONE);if(this.pull<PULL.most*.2)this.caught=null;}
 /** Step back first: a tight cable will not flick. */
 get slack(){return this.pull<PULL.most*.3;}
 flick(){if(this.wave!==null||!this.slack)return false;this.wave=0;this.thrown.clear();return true;}
 /** The flick runs down the cable and throws it clear of each corner it comes to. */
 private ripple(dt:number){
  if(this.wave===null)return;this.wave+=PULL.flick*dt;const n=this.pts.length-1,to=n-Math.round(this.wave/PULL.link);if(to<1){this.wave=null;return;}
  for(let i=n-1;i>=to;i--){const id=this.touch[i];if(!id||this.thrown.has(id))continue;this.thrown.add(id);this.bent.delete(id);const b=this.boxes.find(o=>o.id===id);if(!b)continue;this.throwClear(i,b);this.bite.delete(id);if(this.caught===id)this.caught=null;}
 }
 private throwClear(i:number,b:Box){
  let j=i;while(j>1&&this.touch[j-1]===b.id)j--;const mid=(i+j)>>1,l=into(b,this.pts[mid]),sx=Math.sign(l.x||1),sz=Math.sign(l.z||1),q=out(b,sx,sz),near=Math.abs(l.x)/b.hx>Math.abs(l.z)/b.hz?out(b,sx,0):out(b,0,sz),fx=(near.x-b.x)+(q.x-b.x)*.45,fz=(near.z-b.z)+(q.z-b.z)*.45,f=Math.hypot(fx,fz)||1,span=Math.max(9,(i-j)/2+8);
  for(let k=Math.max(1,Math.floor(mid-span));k<=Math.min(this.pts.length-2,mid+span);k++){const w=Math.cos(Math.min(1,Math.abs(k-mid)/span)*Math.PI/2)**2*PULL.throw,at=this.pts[k],to={x:at.x+fx/f*w,z:at.z+fz/f*w};if(!this.boxes.some(o=>o.id!==b.id&&through(o,at,to,CABLE.gap)))this.pts[k]=to;}
 }
 /** Out of everything solid: first each point, then any straight bit that clips a corner. */
 private clear(){
  const p=this.pts,n=p.length-1,g=CABLE.gap,L=PULL.link;this.touch=new Array(n+1).fill(null);let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const q of p){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);z0=Math.min(z0,q.z);z1=Math.max(z1,q.z);}
  const near=this.boxes.filter(b=>b.x+b.far+L>x0&&b.x-b.far-L<x1&&b.z+b.far+L>z0&&b.z-b.far-L<z1);
  for(let pass=0;pass<5;pass++){let hit=false;for(const b of near){const reach=(b.far+g+L)**2;
   for(let i=1;i<n;i++){const q=p[i];if((q.x-b.x)**2+(q.z-b.z)**2>reach)continue;const l=into(b,q),ox=b.hx+g-Math.abs(l.x),oz=b.hz+g-Math.abs(l.z);
    if(ox>1e-6&&oz>1e-6){hit=true;const w=ox<oz?out(b,Math.sign(l.x||1)*(b.hx+g),l.z):out(b,l.x,Math.sign(l.z||1)*(b.hz+g));q.x=w.x;q.z=w.z;this.touch[i]=b.id;}else if(ox>-.02&&oz>-.02)this.touch[i]=b.id;}
   for(let i=0;i<n;i++){const a=p[i],c=p[i+1];if((a.x-b.x)**2+(a.z-b.z)**2>reach)continue;const t=through(b,a,c,g*.4);if(!t)continue;hit=true;
    const u=(t[0]+t[1])/2,m={x:a.x+(c.x-a.x)*u,z:a.z+(c.z-a.z)*u},l=into(b,m),deep=Math.min(b.hx+g-Math.abs(l.x),b.hz+g-Math.abs(l.z))+.004,w=out(b,l.x+Math.sign(l.x||1)*deep,l.z+Math.sign(l.z||1)*deep),dx=w.x-m.x,dz=w.z-m.z;
    if(i>0){a.x+=dx;a.z+=dz;this.touch[i]=b.id;}if(i+1<n){c.x+=dx;c.z+=dz;this.touch[i+1]=b.id;}}}
   if(!hit)break;}
 }
 /** Anything solid that the cable goes through, for the tests. */
 through(solids:readonly Solid[],grow=0){for(const o of solids){const b=boxOf(o);for(let i=0;i<this.pts.length-1;i++)if(through(b,this.pts[i],this.pts[i+1],grow))return o.id;}return null;}
}
