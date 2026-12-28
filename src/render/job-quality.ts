import * as T from 'three';
import {AdaptiveQualityMonitor,type AdaptiveQualityLevel,type AdaptiveQualitySetting} from '../game/adaptive-quality';

/** Crew jobs draw their own scenes, so the main game's quality setting never
 * reached them. This gives them the same setting and the same Auto policy: full
 * looks where the device keeps up, eased step by step where it does not.
 *
 * One monitor for every job: a phone that needed easing in one starts eased in
 * the next, and still earns full quality back by the policy's own rules. */
const monitor=new AdaptiveQualityMonitor();
export const setJobQuality=(setting:AdaptiveQualitySetting):void=>monitor.setSetting(setting,performance.now());

/** Sharpness, how often shadows are redrawn, and the sky's reflection in metal.
 * Reflection costs every pixel on screen, so it is the last thing to go. */
export const JOB_LOOKS:Readonly<Record<AdaptiveQualityLevel,Readonly<{ratio:number;shadowEvery:number;sky:boolean}>>>={
 high:{ratio:Infinity,shadowEvery:1,sky:true},
 medium:{ratio:1.2,shadowEvery:2,sky:true},
 low:{ratio:1,shadowEvery:4,sky:false},
};
/** Soft fill that stands in for the sky's light once its reflection is off. */
const FILL=1.3;

export class JobQuality{
 private level:AdaptiveQualityLevel='high';private last=0;private count=0;
 private sky:T.Texture|null=null;private fills:{light:T.HemisphereLight;was:number}[]=[];
 /** `cap` is the job's own sharpest pixel ratio. `resize` redraws at the new size. */
 constructor(private name:string,private renderer:T.WebGLRenderer,private scene:T.Scene,private cap:number,private resize:()=>void){this.wear(monitor.active);}
 get ratio():number{return Math.min(devicePixelRatio||1,this.cap,JOB_LOOKS[this.level].ratio);}
 /** Once a frame, just before the job draws. */
 frame(now=performance.now()):void{
  const dt=now-this.last,first=!this.last;this.last=now;
  if(!first)monitor.sample({nowMs:now,dtMs:dt,hidden:document.hidden,sceneKey:this.name});
  if(monitor.active!==this.level){this.wear(monitor.active);this.resize();}
  const every=JOB_LOOKS[this.level].shadowEvery;this.renderer.shadowMap.autoUpdate=every===1;
  if(every>1&&this.count++%every===0)this.renderer.shadowMap.needsUpdate=true;
 }
 private wear(level:AdaptiveQualityLevel):void{
  this.level=level;this.count=0;this.renderer.domElement.dataset.quality=level;this.renderer.setPixelRatio(this.ratio);
  if(JOB_LOOKS[level].sky)this.end();
  else if(this.scene.environment){
   this.sky=this.scene.environment;this.scene.environment=null;
   this.scene.traverse(o=>{if(o instanceof T.HemisphereLight){this.fills.push({light:o,was:o.intensity});o.intensity*=FILL;}});
  }
 }
 /** Hand the scene back as the job built it, so its own clean-up finds everything. */
 end():void{
  if(this.sky){this.scene.environment=this.sky;this.sky=null;}
  for(const f of this.fills)f.light.intensity=f.was;this.fills=[];
 }
}
