import * as T from 'three';
import {expect} from 'vitest';
import {meets,type Block} from '../src/site-service/crew-view';
import type {CrewSkin} from '../src/render/crew-skin';
/** What a small job's Crew view really shows of somebody, a step at a time. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export class ViewWatch{
 cuts=0;private n=0;private clear=0;private face=0;private was=NaN;private who:CrewSkin|null=null;/** smallest and biggest an upright person was, as a share of the picture */least=9;most=0;/** lowest and highest their boots stood, -1 is the bottom edge */boots=[9,-9];/** how far past the edge a hand, the head or the work was */out=-9;/** degrees a second round them */swing=0;notes:Record<string,string>={};lost:string[]=[];
 see(dt:number,camera:T.PerspectiveCamera,s:CrewSkin,work:readonly T.Vector3[],blocks:readonly Block[],note:string){
  if(s!==this.who){this.who=s;this.was=NaN;}camera.updateMatrixWorld(true);const r=s.actor.root,bone=(b:string,up=0)=>s.root.getObjectByName(b)!.localToWorld(V(0,up,0)),to=(p:T.Vector3)=>p.clone().project(camera),at=r.position,tall=(to(V(at.x,at.y+1.8,at.z)).y-to(at.clone()).y)/2,boots=to(at.clone()).y;
  this.n++;if(tall<this.least){this.least=tall;this.notes.least=note;}if(tall>this.most){this.most=tall;this.notes.most=note;}this.boots=[Math.min(boots,this.boots[0]),Math.max(boots,this.boots[1])];
  for(const [name,p] of [['head',bone('head',.2)],['left hand',s.fist('L',V())],['right hand',s.fist('R',V())],...work.map((p,i)=>['work '+i,p] as const)] as [string,T.Vector3][]){const q=to(p),o=Math.max(Math.abs(q.x),Math.abs(q.y))-1;if(o>this.out){this.out=o;this.notes.out=name+' '+note;}}
  const head=bone('head',.1),by=blocks.find(k=>!k.thin&&meets(camera.position,head,k,-.05)&&!meets(head,head,k)),hid=!!by;if(by){const n=note+' behind '+((by as {id?:string}).id??'scenery')+' from '+[camera.position.x,camera.position.y,camera.position.z].map(v=>v.toFixed(1)).join(',');if(this.lost[this.lost.length-1]!==n)this.lost.push(n);}else this.clear++;
  const side=Math.atan2(camera.position.x-at.x,camera.position.z-at.z);if(!hid&&Math.abs(wrap(side-r.rotation.y))<1.75)this.face++;if(!Number.isNaN(this.was)){const w=Math.abs(wrap(side-this.was))*180/Math.PI/dt;if(w>/* a cut, not a swing */2000)this.cuts++;else if(w>this.swing){this.swing=w;this.notes.swing=note;}}this.was=side;
 }
 get all(){const f=(n:number)=>+n.toFixed(3);return {least:f(this.least),most:f(this.most),boots:this.boots.map(f),out:f(this.out),clear:f(this.clear/this.n),face:f(this.face/this.n),swing:f(this.swing),cuts:this.cuts,notes:this.notes,lost:this.lost.filter((_,i,a)=>!(i%Math.ceil(a.length/10)))};}
}
/** How much of the picture is filled by something within arm's reach of the lens, 0 to 1. */
export function covered(camera:T.PerspectiveCamera,kit:readonly T.Triangle[],near=2){
 camera.updateMatrixWorld(true);const eye=camera.position,c=V(),hit=V(),close=kit.filter(t=>{t.getMidpoint(c);return c.distanceTo(eye)-c.distanceTo(t.a)<near;}),ray=new T.Ray(eye.clone(),V());if(!close.length)return 0;let n=0;
 for(let x=-.8;x<.9;x+=.4)for(let y=-.9;y<1;y+=.3){ray.direction.set(x,y,.5).unproject(camera).sub(eye).normalize();if(close.some(t=>ray.intersectTriangle(t.a,t.b,t.c,false,hit)&&hit.distanceTo(eye)<near))n++;}
 return n/35;
}
/** Close enough to see who it is, all of them and the work in the picture, no empty ground under them, and nothing in front of their head. */
export function goodView(v:ViewWatch,face=.25,/** two of them, or something tall, need a step back */least=.33){const a=v.all,say=JSON.stringify(a);expect(a.least,say).toBeGreaterThan(least);expect(a.most,say).toBeLessThan(.41);expect(a.boots[0],say).toBeGreaterThan(-.86);expect(a.boots[1],say).toBeLessThan(-.54);expect(a.out,say).toBeLessThan(-.03);expect(a.clear,say).toBeGreaterThan(.97);expect(a.face,say).toBeGreaterThan(face);expect(a.swing,say).toBeLessThan(65);}
