import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {describe,expect,it} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import {CableJob,freshSave} from '../src/cable/cable-job';
import {ENDS,PIECE,ROAD} from '../src/cable/cable-plan';
import {CableProps} from '../src/cable/cable-props';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** The cable as it is drawn, not the line it follows: its skin can be seen from outside, and it lies on things, never in them. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),glb=(p:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+p,import.meta.url))),''),DT=1/60,MM=1000,SIDES=6;
const brush:unknown=new Proxy(()=>brush,{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):brush,set:()=>true}),blank=()=>({width:0,height:0,style:{},getContext:()=>brush,addEventListener(){},removeEventListener(){}});
async function play(start:'stage'|'foh'){
 const doc=globalThis as unknown as {document?:unknown},was=doc.document;doc.document={createElement:blank,createElementNS:blank};
 try{
  const art={case:(await glb('assets/blueprint-kit/models/cable-flight-case.glb')).scene,cover:(await glb('assets/festival-kit/models/power-cable-cover-closed.glb')).scene};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the drawn parts are private to the job
  const scene=new T.Scene(),props=new CableProps(scene,{art,put:()=>new T.Group()} as never) as any,j=new CableJob({...freshSave(),phase:'work',start,lid:1,trunk:{x:ENDS[start].x+.3,z:ENDS[start].z,heading:start==='foh'?2.4:-.6}} as never) as any,a=new CableAssist(),ray=new T.Raycaster();
  const under={grass:0,road:0,channel:0},met={grass:0,road:0,channel:0},where={grass:'',road:'',channel:''};let t=0,n=0,lost=0,at2='',over=-99,faces=0,inward=0,kink=0;const A=V(),B=V(),C=V(),N=V();
  for(;t<300&&j.s.phase!=='result';t+=DT){
   const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];props.sync(DT,j,t);const laying=j.mode==='tidy'&&n%3===0;if(n++%20&&!laying||!props.rope.mesh.visible)continue;scene.updateMatrixWorld(true);
   const g=props.rope.mesh.geometry as T.BufferGeometry,at=g.attributes.position as T.BufferAttribute,nor=g.attributes.normal as T.BufferAttribute,ix=g.index!,P=Array.from({length:g.drawRange.count/SIDES/6+1},(_,i)=>{const c=V();for(let k=0;k<SIDES;k++)c.add(A.fromBufferAttribute(at,i*SIDES+k));return c.divideScalar(SIDES);});
   // Where it goes down on to the grass behind them, as they lay the end down: how sharply it turns within 12 cm.
   if(laying)for(let i=30;i<P.length;i++){if(P[i].y>.35||P[i].distanceTo(P[P.length-1])>2.4||P[i].distanceTo(P[P.length-1])<.1)continue;const away=(s:1|-1)=>{let k=i,l=0;while(k+s>=0&&k+s<P.length&&l<.06)l+=P[k].distanceTo(P[k+=s]);return P[k];};kink=Math.max(kink,P[i].clone().sub(away(-1)).angleTo(away(1).clone().sub(P[i]))*180/Math.PI);}
   // Which way every bit of the skin looks: the way its own normals say, or the near side is never drawn.
   for(let k=0;k<g.drawRange.count;k+=3){const [p,q,r]=[0,1,2].map(m=>ix.getX(k+m));A.fromBufferAttribute(at,p);B.fromBufferAttribute(at,q).sub(A);C.fromBufferAttribute(at,r).sub(A);const w=B.cross(C);if(w.length()<1e-7)continue;N.fromBufferAttribute(nor,p).add(C.fromBufferAttribute(nor,r));faces++;if(w.dot(N)<=0)inward++;}
   // How far its lowest edge is under what is drawn below it.
   for(let i=1;i<P.length;i++){let low=9;for(let k=0;k<SIDES;k++)low=Math.min(low,at.getY(i*SIDES+k));const p=P[i],c=j.s.pieces.findIndex((q:{in:boolean;at:string;x:number;z:number})=>q.in&&q.at==='laid'&&Math.abs(p.z-q.z)<PIECE.len/2-.03&&Math.abs(p.x-q.x)<.05);
    let kind:'grass'|'road'|'channel'=p.z>ROAD.z0&&p.z<ROAD.z1?'road':'grass',top=kind==='road'?ROAD.y:0;
    if(c>=0){ray.set(p,V(0,-1,0));const hit=ray.intersectObject(props.ramps[c].root.children[0],true)[0];const open=j.s.pieces[c].open;if(!hit&&open>=.45){lost++;continue;}/* With the lid down on it nobody sees the bed; then it must not come out through the lid. */if(open<.45){if(open<=0){const h=(p.y+.021-new T.Box3().setFromObject(props.ramps[c].lid).max.y)*MM;if(h>over){over=h;at2=t.toFixed(1)+' s '+j.mode+' ramp '+c+' z '+(p.z-j.s.pieces[c].z).toFixed(2);}}continue;}kind='channel';top=hit.point.y;}
    met[kind]++;const d=(top-low)*MM;if(d>under[kind]){under[kind]=d;where[kind]=t.toFixed(1)+' s at '+p.x.toFixed(2)+', '+p.z.toFixed(2);}}
  }
  return {lost,over,at2,under,met,where,faces,inward,kink,done:j.s.phase==='result'};
 }finally{doc.document=was;}
}
describe('Cable Crew: the cable as it is drawn',()=>{for(const start of ['stage','foh'] as const)it('is solid from outside and lies on the grass, the road and the bottom of the channel, from '+start,async()=>{
 const r=await play(start);console.log(start,JSON.stringify(r));expect(r.done).toBe(true);expect(r.faces).toBeGreaterThan(10000);
 expect(r.lost,'never inside the body of an open ramp').toBe(0);expect(r.over,'under the lid once it is shut').toBeLessThan(0);expect(r.inward,'no bit of skin looks inwards').toBe(0);expect(r.kink,'going down on to the grass was measured').toBeGreaterThan(5);expect(r.kink,'no kink where it meets the grass, degrees').toBeLessThan(33);
 for(const k of ['grass','road','channel'] as const){expect(r.met[k],k+' was measured').toBeGreaterThan(40);expect(r.under[k],'millimetres under the '+k+': '+r.where[k]).toBeLessThanOrEqual(.5);}
},120000);});
