import * as T from 'three';
import {afterEach,expect,it,vi} from 'vitest';
import {JobQuality} from '../src/render/job-quality';
import {shutter} from '../src/render/shutter';
import {photoButton,photoName,stripFor} from '../src/ui/shift-photo';
afterEach(()=>vi.unstubAllGlobals());
it('names the picture after the job and keeps odd letters out of the page',()=>{
 expect(photoName('Truss and Hoists')).toBe('LOAD-OUT-Truss-and-Hoists.jpg');expect(photoName('!!')).toBe('LOAD-OUT-Shift.jpg');expect(photoButton('A "b" <c>')).toContain('data-shift-photo="A &quot;b&quot; &lt;c>"');
});
it('the strip stays readable on a phone either way up and never swamps the picture',()=>{for(const [w,h] of [[390,844],[844,390],[1280,720]]){const k=stripFor(w,h);expect(k.name).toBeGreaterThanOrEqual(18);expect(k.job).toBeGreaterThanOrEqual(14);expect(k.tall/h).toBeLessThan(.16);}});
it('copies the picture after the job has drawn it, once, and only from a job that is on screen',async()=>{
 const drawn:string[]=[];let now='old';const canvas={dataset:{},isConnected:true,width:4,height:4};vi.stubGlobal('devicePixelRatio',1);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>({drawImage:()=>drawn.push(now)})})});
 const q=new JobQuality('x',{domElement:canvas,shadowMap:{},setPixelRatio(){},setSize(){},render(){}} as unknown as T.WebGLRenderer,new T.Scene(),1,()=>{});q.frame(1);
 const shot=shutter.photo()!;expect(shot).toBeTruthy();q.frame(17);/* the job draws here, after frame() */now='new';await shot;q.frame(33);await Promise.resolve();expect(drawn).toEqual(['new']);
 canvas.isConnected=false;expect(shutter.photo()).toBeNull();
});
