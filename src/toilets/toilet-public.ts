import * as T from 'three';
import {CrowdFigures,crowdFigure,type CrowdFigure} from '../barrier/pit-audience';

/** Doors are open: the public come in off the track, through the way in, and the
 * first of them take a toilet each. The rest queue, as they always do. */
export type Loo=Readonly<{/** Where a visitor stands to open it, and just inside. */stand:readonly [number,number];inside:readonly [number,number];yaw:number;/** 0 shut, 1 wide open. */open:(k:number)=>void}>;
type P=readonly [number,number];
const PACE=1.55,APART=.92,LANE_Z=2.25,clamp=T.MathUtils.clamp;
type Guest={figure:CrowdFigure;path:readonly P[];length:number;loo:Loo|null;then:number};
const long=(p:readonly P[])=>p.slice(1).reduce((l,q,i)=>l+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0);
export function along(path:readonly P[],d:number){
 for(let i=1;i<path.length;i++){const [ax,az]=path[i-1],[bx,bz]=path[i],l=Math.hypot(bx-ax,bz-az);if(d<=l||i===path.length-1){const k=l?clamp(d/l,0,1):1;return {x:ax+(bx-ax)*k,z:az+(bz-az)*k,yaw:Math.atan2(bx-ax,bz-az)};}d-=l;}
 return {x:path[0][0],z:path[0][1],yaw:0};
}
/** Ways to walk: everybody up the same line, the furthest toilet first, so nobody
 * ever has to walk through anybody who has stopped. */
export function visits(way:P,loos:readonly Loo[],count:number){
 const gate:P[]=[[way[0]-9.5,12.1],[way[0]-4.4,11.7],[way[0]+.35,way[1]+3],[way[0]+.35,LANE_Z]],far=[...loos].sort((a,b)=>Math.abs(b.stand[0]-gate[3][0])-Math.abs(a.stand[0]-gate[3][0]));
 return Array.from({length:count},(_,i)=>{const loo=far[i]??null,path:P[]=loo?[...gate,[loo.stand[0],LANE_Z],loo.stand]:gate;return {loo,path,length:long(path)-(loo?0:(i-far.length)*APART+.3)};});
}
export class ToiletPublic{
 private readonly figures:CrowdFigures;private readonly guests:Guest[];private clock=0;private on=false;
 constructor(parent:T.Object3D,way:P,loos:readonly Loo[],count=16){
  this.figures=new CrowdFigures(count,i=>i*3+1);parent.add(this.figures.root);
  this.guests=visits(way,loos,count).map((v,i)=>({...v,figure:crowdFigure(i),then:0}));
 }
 get root(){return this.figures.root;}
 get coming(){return this.on;}
 get inside(){return this.guests.filter(g=>g.loo&&!g.figure.shown&&g.then>0).length;}
 /** `there` puts them all where they end up, for anybody who has asked for no movement. */
 open(there=false){if(this.on)return;this.on=true;this.figures.root.visible=true;if(there){for(const g of this.guests){g.then=9;}this.clock=1e3;}else this.clock=1.2;}
 update(dt:number,time:number){
  if(!this.on)return;this.clock+=dt;
  for(const [i,g] of this.guests.entries()){
   const f=g.figure,s=clamp(this.clock*PACE-i*APART,0,g.length),at=along(g.path,s),step=Math.hypot(at.x-f.x,at.z-f.z);
   f.shown=this.clock*PACE>i*APART;f.moving=s<g.length-1e-3&&f.shown;f.x=at.x;f.z=at.z;
   if(!f.shown)f.yaw=at.yaw;else if(f.moving){if(step<.4)f.phase+=step*5.3;f.yaw+=Math.atan2(Math.sin(at.yaw-f.yaw),Math.cos(at.yaw-f.yaw))*Math.min(1,dt*7);}
   if(g.loo&&s>=g.length-1e-3){
    // Door, in, door. It is shut behind them before they are out of sight.
    g.then+=dt;const t=g.then,k=clamp(t/.7,0,1)-clamp((t-1.75)/.6,0,1),go=clamp((t-.75)/.8,0,1),[sx,sz]=g.loo.stand,[ix,iz]=g.loo.inside;
    g.loo.open(T.MathUtils.smoothstep(k,0,1));f.x=sx+(ix-sx)*go;f.z=sz+(iz-sz)*go;f.yaw+=Math.atan2(Math.sin(g.loo.yaw-f.yaw),Math.cos(g.loo.yaw-f.yaw))*Math.min(1,dt*8);f.moving=go>0&&go<1;if(f.moving)f.phase+=dt*6;f.shown=t<2.35;
   }
   this.figures.pose(i,f,time,0);
  }
  this.figures.commit();
 }
 dispose(){this.figures.dispose();}
}
