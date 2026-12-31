import * as T from 'three';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {keepPicture} from '../src/render/keep-picture';
import {JobQuality} from '../src/render/job-quality';

/** A canvas as a browser keeps it: setting its size wipes the picture, even to the size it already had. */
function rig(){
 const log={blank:false,wipes:0,draws:[] as {camera:T.Camera;x:number;aspect:number;view:number[];cut:number[]|null;shadows:boolean}[]};let w=300,h=150,ratio=1,cut=false,target:unknown=null;const view=new T.Vector4(0,0,300,150),box=new T.Vector4(0,0,300,150);
 const wipe=()=>{log.blank=true;log.wipes++;},canvas={isConnected:true,dataset:{},style:{},_w:300,_h:150,get width(){return this._w;},set width(v:number){this._w=v;wipe();},get height(){return this._h;},set height(v:number){this._h=v;wipe();}};
 const r:any={domElement:canvas,autoClear:true,shadowMap:{autoUpdate:true},getPixelRatio:()=>ratio,getSize:(v:T.Vector2)=>v.set(w,h),
  setPixelRatio(v:number){ratio=v;this.setSize(w,h,false);},setSize(a:number,b:number){w=a;h=b;canvas.width=Math.floor(a*ratio);canvas.height=Math.floor(b*ratio);this.setViewport(0,0,a,b);},
  setViewport:(a:any,b?:number,c?:number,d?:number)=>{if(a.isVector4)view.copy(a);else view.set(a,b!,c!,d!);},getViewport:(v:T.Vector4)=>v.copy(view),setScissor:(a:any,b?:number,c?:number,d?:number)=>{if(a.isVector4)box.copy(a);else box.set(a,b!,c!,d!);},getScissor:(v:T.Vector4)=>v.copy(box),
  setScissorTest:(v:boolean)=>{cut=v;},getScissorTest:()=>cut,setRenderTarget:(t:unknown)=>{target=t;},getRenderTarget:()=>target,
  render(_s:T.Scene,c:T.PerspectiveCamera){if(target)return;log.blank=false;log.draws.push({camera:c,x:c.position.x,aspect:c.aspect,view:view.toArray(),cut:cut?box.toArray():null,shadows:r.shadowMap.autoUpdate});}};
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,2);let quality!:JobQuality;const size={w:400,h:800};
 /** Word for word what a job does. */
 const resize=()=>{camera.aspect=size.w/size.h;camera.updateProjectionMatrix();r.setPixelRatio(quality.ratio);r.setSize(size.w,size.h,false);};quality=new JobQuality('test',r,scene,1.5,resize);resize();
 return {r,log,scene,camera,quality,size,resize,draw:()=>r.render(scene,camera)};
}
/** The end of a frame: everything asked for in it has run, and the player now sees the canvas. */
const shown=async()=>{await Promise.resolve();await Promise.resolve();};
let time=0,frames:(()=>void)[]=[];const next=()=>{time+=16;const now=frames;frames=[];for(const f of now)f();};
beforeEach(()=>{time=1000;frames=[];vi.stubGlobal('devicePixelRatio',2);vi.stubGlobal('document',{hidden:false,timeline:{get currentTime(){return time;}}});vi.stubGlobal('requestAnimationFrame',(f:()=>void)=>{frames.push(f);return frames.length;});});
afterEach(()=>vi.unstubAllGlobals());

describe('no crew job shows an empty frame',()=>{
 it('when the phone is turned after the frame is drawn',async()=>{
  const j=rig();j.draw();await shown();next();j.draw();const before=j.log.draws.length;Object.assign(j.size,{w:800,h:400});j.resize();await shown();
  expect(j.log.blank).toBe(false);expect(j.log.draws.length-before).toBe(1);const d=j.log.draws.at(-1)!;expect(d.camera).toBe(j.camera);expect(d.aspect).toBe(2);expect(d.shadows).toBe(false);expect(j.r.shadowMap.autoUpdate).toBe(true);
 });
 it('when its layout is asked for again and nothing changed: no wipe and nothing drawn',async()=>{
  const j=rig();j.draw();await shown();const {wipes}=j.log,n=j.log.draws.length;for(let i=0;i<5;i++)j.resize();await shown();expect(j.log.blank).toBe(false);expect(j.log.wipes).toBe(wipes);expect(j.log.draws).toHaveLength(n);
 });
 it('when several sizes come in one frame: drawn again once, and the last size is worn in the next',async()=>{
  const j=rig();j.draw();await shown();next();j.draw();const n=j.log.draws.length;
  for(const w of [500,600]){j.size.w=w;j.resize();}await shown();for(const w of [700,800]){j.size.w=w;j.resize();await shown();}expect(j.log.blank).toBe(false);expect(j.log.draws).toHaveLength(n+1);
  next();j.draw();await shown();expect(j.log.blank).toBe(false);expect(j.log.draws).toHaveLength(n+2);expect(j.r.getSize(new T.Vector2()).x).toBe(800);
  next();await shown();expect(j.log.blank).toBe(false);expect(j.log.draws).toHaveLength(n+2);
 });
 it('and a job that draws straight after changing size is drawn once',async()=>{
  const j=rig();j.draw();await shown();next();const n=j.log.draws.length;j.size.w=600;j.resize();j.draw();await shown();expect(j.log.draws).toHaveLength(n+1);expect(j.log.blank).toBe(false);
 });
 it('and a split screen comes back with both its parts, each from where its camera stood',async()=>{
  const j=rig(),end=new T.PerspectiveCamera(20,.25);j.draw();await shown();next();
  const split=()=>{j.r.setScissorTest(true);for(const right of [0,1]){end.position.x=right?9:-9;const w=j.size.w/2;j.r.setViewport(right*w,0,w,j.size.h);j.r.setScissor(right*w,0,w,j.size.h);j.r.render(j.scene,end);}j.r.setScissorTest(false);};split();const n=j.log.draws.length;
  end.position.x=4;Object.assign(j.size,{w:800,h:400});j.resize();await shown();const again=j.log.draws.slice(n);
  expect(again.map(d=>[d.x,d.view,d.cut,d.aspect])).toEqual([[-9,[0,0,400,400],[0,0,400,400],1],[9,[400,0,400,400],[400,0,400,400],1]]);expect(end.position.x).toBe(4);expect(end.aspect).toBe(.25);expect(j.r.getScissorTest()).toBe(false);expect(j.r.getViewport(new T.Vector4()).toArray()).toEqual([0,0,800,400]);
 });
 it('also when the job has drawn its parts for the new shape already, on the canvas of the old one',async()=>{
  const j=rig(),end=new T.PerspectiveCamera(20,1);j.draw();await shown();next();Object.assign(j.size,{w:800,h:400});j.r.setScissorTest(true);for(const right of [0,1]){j.r.setViewport(right*400,0,400,400);j.r.setScissor(right*400,0,400,400);j.r.render(j.scene,end);}j.r.setScissorTest(false);
  const n=j.log.draws.length;j.resize();await shown();expect(j.log.draws.slice(n).map(d=>d.view)).toEqual([[0,0,400,400],[400,0,400,400]]);
 });
 it('and a job that moves things only while it draws is drawn its own way',async()=>{
  const {r,log,scene,camera}=rig(),bare:any={...r,domElement:Object.defineProperties({isConnected:true,style:{}},Object.getOwnPropertyDescriptors({width:1,height:1}))};let own=0;keepPicture(bare,()=>{own++;camera.position.x=7;bare.render(scene,camera);camera.position.x=0;});
  bare.render(scene,camera);await shown();next();bare.setSize(640,480,false);await shown();expect(own).toBe(1);expect(log.draws.at(-1)!.x).toBe(7);
 });
 it('and a picture drawn off screen is not taken for the job, nor is one drawn before the first real frame',async()=>{
  const j=rig();j.size.w=500;j.resize();await shown();expect(j.log.draws).toHaveLength(0);
  j.draw();const other=new T.PerspectiveCamera();j.r.setRenderTarget({});j.r.render(j.scene,other);j.r.setRenderTarget(null);await shown();next();j.size.w=600;j.resize();await shown();expect(j.log.draws.at(-1)!.camera).toBe(j.camera);
 });
});
