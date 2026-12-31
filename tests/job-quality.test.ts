import * as T from 'three';
import {beforeEach,describe,expect,it,vi} from 'vitest';

/** A renderer as far as easing touches one. */
const fakeRenderer=()=>({domElement:{dataset:{} as Record<string,string>},shadowMap:{autoUpdate:true,needsUpdate:false},ratio:0,setPixelRatio(r:number){this.ratio=r;},setSize(){},render(){}});
const yard=()=>{const scene=new T.Scene(),fill=new T.HemisphereLight(0xffffff,0x888888,1.5),sky=new T.Texture();scene.environment=sky;scene.add(fill);return {scene,fill,sky};};
let Q:typeof import('../src/render/job-quality');
beforeEach(async()=>{vi.resetModules();vi.stubGlobal('devicePixelRatio',3);vi.stubGlobal('document',{hidden:false});Q=await import('../src/render/job-quality');});
const start=(name='barrier')=>{const r=fakeRenderer(),s=yard(),resize=vi.fn();return {r,...s,resize,q:new Q.JobQuality(name,r as unknown as T.WebGLRenderer,s.scene,1.65,resize)};};
/** Frames of `ms` each, for `seconds`. */
let clock=1000;const run=(q:InstanceType<typeof Q.JobQuality>,ms:number,seconds:number)=>{for(let t=0;t<seconds*1000;t+=ms)q.frame(clock+=ms);};

describe('picture quality in the crew jobs',()=>{
 it('leaves a device that keeps up at full looks',()=>{
  const j=start();run(j.q,16.6,20);
  expect(j.r.domElement.dataset.quality).toBe('high');expect(j.q.ratio).toBe(1.65);expect(j.scene.environment).toBe(j.sky);expect(j.r.shadowMap.autoUpdate).toBe(true);expect(j.resize).not.toHaveBeenCalled();
 });
 it('eases a struggling device step by step and starts the next job eased',()=>{
  const j=start();run(j.q,120,30);
  expect(j.r.domElement.dataset.quality).toBe('low');expect(j.q.ratio).toBe(1);expect(j.scene.environment).toBeNull();expect(j.fill.intensity).toBeGreaterThan(1.5);/* Late shadows make people flicker as they walk. */expect(j.r.shadowMap.autoUpdate).toBe(true);expect(j.resize).toHaveBeenCalledTimes(2);
  expect(start('red-can').r.domElement.dataset.quality).toBe('low');
 });
 it('gives full looks back once the device keeps up, exactly as the job built them',()=>{
  const j=start();run(j.q,120,30);run(j.q,16.6,60);
  expect(j.r.domElement.dataset.quality).toBe('high');expect(j.scene.environment).toBe(j.sky);expect(j.fill.intensity).toBe(1.5);
 });
 it('hands the sky back before the job cleans up',()=>{const j=start();run(j.q,120,30);j.q.end();expect(j.scene.environment).toBe(j.sky);});
 it('obeys a quality the player picked',()=>{
  Q.setJobQuality('low');const j=start();run(j.q,16.6,40);expect(j.r.domElement.dataset.quality).toBe('low');
  Q.setJobQuality('high');run(j.q,120,30);expect(j.r.domElement.dataset.quality).toBe('high');
 });
});
