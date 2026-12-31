import * as T from 'three';
import {AdaptiveQualityMonitor,type AdaptiveQualityLevel,type AdaptiveQualitySetting} from '../game/adaptive-quality';
import {shutter} from './shutter';
import {keepPicture} from './keep-picture';

/** Crew jobs draw their own scenes, so the main game's quality setting never
 * reached them. This gives them the same setting and the same Auto policy: full
 * looks where the device keeps up, eased step by step where it does not.
 *
 * One monitor for every job: a phone that needed easing in one starts eased in
 * the next, and still earns full quality back by the policy's own rules. */
const monitor=new AdaptiveQualityMonitor();
export const setJobQuality=(setting:AdaptiveQualitySetting):void=>monitor.setSetting(setting,performance.now());

/** Sharpness, and the sky's reflection in metal. Reflection costs every pixel on
 * screen, so it is the last thing to go. Shadows are never redrawn late to save
 * work: whoever is walking is then shaded by where they were a moment ago, and
 * flickers, while everything standing still looks perfect. */
export const JOB_LOOKS:Readonly<Record<AdaptiveQualityLevel,Readonly<{ratio:number;sky:boolean}>>>={
 high:{ratio:Infinity,sky:true},
 medium:{ratio:1.2,sky:true},
 low:{ratio:1,sky:false},
};
/** Soft fill that stands in for the sky's light once its reflection is off. */
const FILL=1.3;

export class JobQuality{
 private level:AdaptiveQualityLevel='high';private last=0;
 private sky:T.Texture|null=null;private fills:{light:T.HemisphereLight;was:number}[]=[];
 /** `cap` is the job's own sharpest pixel ratio. `resize` redraws at the new size. */
 constructor(private name:string,private renderer:T.WebGLRenderer,private scene:T.Scene,private cap:number,private resize:()=>void){keepPicture(renderer);this.wear(monitor.active);}
 get ratio():number{return Math.min(devicePixelRatio||1,this.cap,JOB_LOOKS[this.level].ratio);}
 /** Once a frame, just before the job draws. */
 frame(now=performance.now()):void{
  shutter.ready(this.renderer.domElement);
  const dt=now-this.last,first=!this.last;this.last=now;
  if(!first)monitor.sample({nowMs:now,dtMs:dt,hidden:document.hidden,sceneKey:this.name});
  if(monitor.active!==this.level){this.wear(monitor.active);this.resize();}
 }
 private wear(level:AdaptiveQualityLevel):void{
  this.level=level;this.renderer.domElement.dataset.quality=level;this.renderer.setPixelRatio(this.ratio);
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
