import type * as T from 'three';
import {MathUtils} from 'three';
import type {Actor} from '../site-service/crew-verbs';
/** A box on the ground: where it is, how it stands, and half its size. */
export interface WheeledKit{x:number;y:number;z:number;yaw:number;halfX:number;halfZ:number;/** Rolling: out of its way to the side, never along in front of it. */rolling?:boolean}
/** Nobody walks through anybody. The Stadium Pyro Crew's own way of passing, for
 * any crew on open ground: empty hands step to their left round whoever is in the
 * way and back on to their line; laden hands keep straight on. The step aside is
 * only added while the picture is drawn, so everybody's own route stays true. */
export class Passing{
 private readonly aside:{x:number;z:number;px:number;pz:number;room:number}[];
 constructor(private readonly crew:readonly Actor[],private readonly on:{/** Off on a job of their own. */busy(a:Actor):boolean;loaded(a:Actor):boolean;/** Being steered by the player. */yours(a:Actor):boolean;/** Something solid stands here: no stepping aside into it. */solid?(x:number,z:number):boolean;/** Kit on wheels: empty hands step back from it as it comes by. */kit?():readonly WheeledKit[]}){this.aside=crew.map(a=>({x:0,z:0,px:a.root.position.x,pz:a.root.position.z,room:0}));}
 update(dt:number){
  const was=this.aside.map(o=>[o.x,o.z]);
  const crew=this.crew,far=.66,going=crew.map((a,i)=>{const p=a.root.position,o=this.aside[i],pace=Math.hypot(p.x-o.px,p.z-o.pz)/Math.max(dt,.001);o.px=p.x;o.pz=p.z;return pace>.4&&pace<9&&this.on.busy(a)&&!this.on.loaded(a)&&!this.on.yours(a);});
  crew.forEach((a,i)=>{
   const o=this.aside[i],p=a.root.position,yaw=a.root.rotation.y,fx=Math.sin(yaw),fz=Math.cos(yaw);let want=0;
   if(going[i])crew.forEach((b,j)=>{if(i===j||!b.root.visible)return;const x=b.root.position.x-p.x,z=b.root.position.z-p.z,along=x*fx+z*fz,left=x*fz-z*fx,same=Math.cos(b.root.rotation.y-yaw)>.5&&going[j];
    if(Math.abs(left)>far||along>(same?.5:1.7)||along<-.7)return;const near=1-MathUtils.smoothstep(Math.abs(along),same?.3:.75,same?.5:1.7),off=(Math.abs(left)<.12&&same?i<j?far:-far:left>.12?left-far:left+far)*(going[j]?.62:1)*near;if(Math.abs(off)>Math.abs(want))want=off;});
   o.room+=(want-o.room)*Math.min(1,dt*9);if(Math.abs(o.room)<.002)o.room=0;const k=Math.min(1,dt*12);o.x+=(fz*o.room-o.x)*k;o.z+=(-fx*o.room-o.z)*k;
  });
  // However they came to it, shoulders never touch. Quick feet, but feet all the same.
  const free=crew.map(a=>a.root.visible&&!this.on.loaded(a)&&!this.on.yours(a)),gap=.5;
  for(let pass=0;pass<2;pass++)crew.forEach((a,i)=>{if(!a.root.visible)return;for(let j=i+1;j<crew.length;j++){const b=crew[j];if(!b.root.visible||!free[i]&&!free[j])continue;
   const p=this.aside[i],q=this.aside[j];let x=b.root.position.x+q.x-a.root.position.x-p.x,z=b.root.position.z+q.z-a.root.position.z-p.z;const d=Math.hypot(x,z);if(d>=gap)continue;if(d<.01){x=1;z=0;}else{x/=d;z/=d;}
   const push=gap-d,mine=free[i]?free[j]?.5:1:0;p.x-=x*push*mine;p.z-=z*push*mine;q.x+=x*push*(1-mine);q.z+=z*push*(1-mine);}});
  const kit=this.on.kit?.();if(kit)crew.forEach((a,i)=>{if(!free[i])return;const o=this.aside[i],p=a.root.position;for(const k of kit){if(Math.abs(k.y-p.y)>.3)continue;
   const dx=p.x+o.x-k.x,dz=p.z+o.z-k.z,c=Math.cos(k.yaw),n=Math.sin(k.yaw),u=dx*c-dz*n,v=dx*n+dz*c,gu=k.halfX+.24-Math.abs(u),gv=k.halfZ+.24-Math.abs(v);if(gu<=0||gv<=0)continue;
   const s=k.rolling||gu<gv?Math.sign(u||1)*gu:0,t=k.rolling||gu<gv?0:Math.sign(v||1)*gv;o.x+=s*c+t*n;o.z+=-s*n+t*c;}});
  this.aside.forEach((o,i)=>{const dx=o.x-was[i][0],dz=o.z-was[i][1],l=Math.hypot(dx,dz),k=l>dt*2.6?dt*2.6/l:1;o.x=was[i][0]+dx*k;o.z=was[i][1]+dz*k;
   const p=crew[i].root.position;/* Among kit on wheels: eased back, never in one jump. */if(kit){if((o.x||o.z)&&this.on.solid?.(p.x+o.x,p.z+o.z)){o.x=was[i][0]*.86;o.z=was[i][1]*.86;}return;}for(let n=0;n<4&&(o.x||o.z)&&this.on.solid?.(p.x+o.x,p.z+o.z);n++){o.x*=.6;o.z*=.6;}});
 }
 /** Where somebody is seen, their step aside and all. */
 seen(a:Actor):T.Vector3{const o=this.aside[this.crew.indexOf(a)],p=a.root.position.clone();if(o){p.x+=o.x;p.z+=o.z;}return p;}
 /** Do something with everybody drawn where they have stepped to. */
 shown(run:()=>void){const shift=(s:number)=>this.aside.forEach((o,i)=>{const p=this.crew[i].root.position;p.x+=o.x*s;p.z+=o.z*s;});shift(1);run();shift(-1);}
}
