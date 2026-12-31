import {CELL_M} from './jim-spot';
import {KERB,depth,type Box} from './flatbed-yard';

/** How a loaded lorry gets off the yard: straight into one turn, out through the gate in the side kerb. */
export interface Size{/** half the bed across, and along */w:number;d:number}
export interface Rolling{x:number;z:number;yaw:number;/** metres driven */gone:number}
export const sizeOf=(grid:readonly [number,number,number]):Size=>({w:grid[0]*CELL_M/2,d:grid[2]*CELL_M/2});
/** The back axle, measured from the middle of the bed. Everything turns about it. */
const axle=(s:Size)=>-s.d*.62;
const CAB=3.15,MIRROR=.37,EASE=1.2,STEP=.05,TOP=5.5,CORNER=2.6,PULL=1.1;
/** The far corner of the cab has to stay this side of the far kerb. */
const FAR=KERB.z1-.25;

const lineOf=(x:number,s:Size,r:number):Rolling[]=>{
 const out:Rolling[]=[];let ax=x,az=axle(s),yaw=0;
 for(let gone=0;gone<46;gone+=STEP){out.push({x:ax-Math.sin(yaw)*axle(s),z:az-Math.cos(yaw)*axle(s),yaw,gone});
  const bend=Math.min(1,(gone+.2)/EASE,Math.max(0,(Math.PI/2-yaw)*r/EASE+.05))/r;yaw=Math.min(Math.PI/2,yaw+bend*STEP);ax+=Math.sin(yaw)*STEP;az+=Math.cos(yaw)*STEP;}
 return out;
};
/** The lorry's outline where it is, mirrors and all. */
export const outline=(p:Rolling,s:Size,room=0):Box[]=>{const f=Math.sin(p.yaw),c=Math.cos(p.yaw),part=(z0:number,z1:number,hw:number):Box=>({x:p.x+f*(z0+z1)/2,z:p.z+c*(z0+z1)/2,yaw:p.yaw,hw:hw+room,hd:(z1-z0)/2+room,y0:0,y1:3.4,id:'lorry'});return [part(-s.d-.15,s.d,s.w+.12),part(s.d,s.d+CAB,s.w+MIRROR)];};
const farthest=(line:readonly Rolling[],s:Size)=>Math.max(...line.map(p=>p.z+Math.cos(p.yaw)*(s.d+CAB)+Math.sin(p.yaw)*(s.w+MIRROR)));
/** The widest turn that stays off the far kerb. */
export function wayOut(x:number,s:Size):Rolling[]{let line=lineOf(x,s,3.4);for(let r=6.5;r>3.4;r-=.1){const l=lineOf(x,s,r);if(farthest(l,s)<=FAR){line=l;break;}}return line;}
/** Is this in the way of the lorry anywhere along its turn? */
export const inTheWay=(line:readonly Rolling[],s:Size,things:readonly Box[],room=.35):boolean=>line.some((p,i)=>i%5===0&&outline(p,s,room).some(b=>things.some(t=>depth(b,t)>0)));
/** From where to where the side kerb has to open for these lorries. */
export function gateFor(lines:readonly {line:readonly Rolling[];size:Size}[]):[number,number]{
 let a=Infinity,b=-Infinity;for(const {line,size} of lines)for(const p of line)for(const o of outline(p,size)){const c=Math.cos(o.yaw),n=Math.sin(o.yaw);
  for(let u=-1;u<=1;u+=.1)for(const v of [-1,1])for(const [e,g] of [[u*o.hw,v*o.hd],[v*o.hw,u*o.hd]] as const){const x=o.x+e*c+g*n,z=o.z-e*n+g*c;if(x>KERB.x1-.4&&x<KERB.x1+.8){a=Math.min(a,z);b=Math.max(b,z);}}}
 return [a-.3,Math.min(KERB.z1-.1,b+.3)];
}

/** One lorry pulling away: slow round the corner, quicker once it is straight. */
export class Away{
 along=0;speed=0;readonly line:Rolling[];
 constructor(x:number,readonly size:Size){this.line=wayOut(x,size);}
 get at():Rolling{const f=Math.min(this.along/STEP,this.line.length-1),i=Math.floor(f),a=this.line[i]!,b=this.line[Math.min(i+1,this.line.length-1)]!,t=f-i,m=(p:number,q:number)=>p+(q-p)*t;return {x:m(a.x,b.x),z:m(a.z,b.z),yaw:m(a.yaw,b.yaw),gone:this.along};}
 /** Its back end is through the gate. */
 get out():boolean{const p=this.at;return p.x-Math.sin(p.yaw)*(this.size.d+.2)>KERB.x1+1;}
 get gone():boolean{return this.along>=(this.line.length-1)*STEP;}
 step(dt:number):Rolling{const turning=this.at.yaw>.01&&this.at.yaw<1.5;this.speed+=Math.max(-PULL*2*dt,Math.min(PULL*dt,(turning?CORNER:TOP)-this.speed));this.along=Math.min((this.line.length-1)*STEP,this.along+this.speed*dt);return this.at;}
}
