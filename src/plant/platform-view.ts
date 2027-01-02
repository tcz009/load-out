import * as T from 'three';
import {at} from './forklift-motion';
import {PERSON,boxOf,placeLabel,type Box,type Outline} from '../render/way-label';
import './platform-view.css';
/** The picture from a raised platform, and the pointer to the next place to
 * stop. Any machine with a person standing on it can use both. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
export type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
/** Over the shoulder of whoever stands on the platform, on to what they are
 * working at. `mark` null looks straight ahead. The mark sits right of the middle
 * and the work left of it, so a beam between them stays in the picture. */
export function overShoulder(p:{x:number;z:number;heading:number;floor:number},work:{x:number;y:number;z:number},mark:boolean,tall:boolean,zoom=1,/** which shoulder: 1 right, -1 left */side:1|-1=1,/** further out to the side, for a mark well round the corner */wide=0):Shot{
 const o=(x:number,y:number,z:number)=>{const q=at(p,x*side,z);return new T.Vector3(q.x,y,q.z);},far=Math.hypot(work.x-p.x,work.z-p.z),away=clamp((far-5.5)/6,0,1),back=lerp(.85,1.4,away),/* the left has the control box: come in over it */near=side<0?.72:1,eye=o((tall?lerp(-.92,-.6,away):-.95)*near-wide,p.floor+2.35,-back);
 const flat=Math.hypot(work.x-eye.x,work.z-eye.z),yaw=Math.atan2(work.x-eye.x,work.z-eye.z)+(tall?.085:.13)*side,drop=eye.y-work.y;
 return {eye,target:mark?new T.Vector3(eye.x+Math.sin(yaw)*flat,work.y+drop*(tall?.1:.12),eye.z+Math.cos(yaw)*flat):o(0,p.floor+.4,4),fov:((tall?70:50)-(far-6)*1.1)*zoom};
}
/** From one shot to another as the platform goes up; `u` runs from 0 to 1. */
export function blendShot(a:Shot,b:Shot,u:number):Shot{const s=u*u*(3-2*u);return {eye:a.eye.clone().lerp(b.eye,s),target:a.target.clone().lerp(b.target,s),fov:lerp(a.fov,b.fov,s)};}
/** For somebody on foot: the label keeps off them and off what they are sent to. */
export type Around={/** the player */me:{x:number;z:number};/** what they are sent to */thing:Outline;/** nothing left in between: the label goes on the thing itself, not on a corner */last:boolean;/** buttons and words in the way, on the screen */clear?:readonly Box[];/** this is the second pointer, and gives way to this one */after?:WayMarker};
/** Points to a place on the floor: over it when it is in the picture, at the edge when it is not. */
export class WayMarker{
 readonly root=document.createElement('p');private arrow=document.createElement('i');private label=document.createElement('b');private q=new T.Vector3();private wide=0;private place:number|undefined;/** where the label is now, and what it keeps clear of */box:Box|null=null;private kept:Box[]=[];/** nothing higher than this, in pixels: words are up there just now */top=0;
 constructor(host:HTMLElement){this.root.className='way-marker';this.root.setAttribute('aria-hidden','true');this.root.hidden=true;this.root.append(this.arrow,this.label);host.append(this.root);}
 hide(){this.root.hidden=true;this.box=null;this.place=undefined;}
 show(to:{x:number;z:number;/** height, for a place that is not on the floor */y?:number},text:string,camera:T.PerspectiveCamera,w:number,h:number,/** pixels on the right taken up by buttons */right=0,around?:Around){
  const q=this.q.set(to.x,to.y??.5,to.z),tall=w<h;camera.updateMatrixWorld();q.applyMatrix4(camera.matrixWorldInverse);const behind=q.z>-.1;if(behind)q.z=-.1;q.applyMatrix4(camera.projectionMatrix);
  // Kept clear of the header, the prompt and both thumbs.
  let x=(q.x*.5+.5)*w,y=(-q.y*.5+.5)*h;const half=Math.max(58,text.length*3.9+22),x0=half,x1=w-half-right,y0=Math.max(tall?h*.17:h*.25,Math.min(h*.5,this.top+18)),y1=tall?h*.62:h*.56,cx=w/2,cy=(y0+y1)/2;let turn=90,edge=false;
  if(behind||x<x0||x>x1||y<y0||y>y1){let dx=x-cx,dy=y-cy;if(behind&&Math.abs(dx)<1&&Math.abs(dy)<1)dy=1;const k=Math.min(Math.abs(dx)>1e-3?((dx>0?x1:x0)-cx)/dx:1e9,Math.abs(dy)>1e-3?((dy>0?y1:y0)-cy)/dy:1e9);x=cx+dx*k;y=cy+dy*k;turn=Math.atan2(dy,dx)*180/Math.PI;edge=true;}
  this.root.hidden=false;if(this.label.textContent!==text){this.label.textContent=text;this.wide=0;}
  if(around){
   if(!this.wide)this.wide=this.root.offsetWidth||half*2;const thing=boxOf(around.thing,camera,w,h),me=boxOf({...around.me,...PERSON},camera,w,h),first=around.after,hx=this.wide/2,hy=14,point={x0:x-3,x1:x+3,y0:y-3,y1:y+3};
   this.kept=[me,thing].filter((b):b is Box=>!!b);const clear=[...this.kept,...around.clear??[],...first?.box?[first.box,...first.kept]:[]];
   const p=placeLabel({hx,hy,area:{x0:hx+6,x1:w-hx-6-right,y0,y1},at:around.last&&thing?thing:point,edge:edge?{x,y,turn}:null,clear,quiet:!!first,was:this.place});x=p.x;y=p.y;turn=p.turn;this.place=p.place;this.box={x0:x-hx,x1:x+hx,y0:y-hy,y1:y+hy};
  }
  this.root.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%)';this.arrow.style.transform='rotate('+turn.toFixed(0)+'deg)';
 }
}
