// Steering, scripted vehicles and show actions all keep real time on slower
// displays, in small substeps that preserve the same collision and phase checks.
// Only the visual show has extra catch-up; nothing else gets more than .25 s a picture,
// and less with the player on the forks: see src/plant/picture-time.ts.
import {PICTURE} from '../plant/picture-time';
export function siteFramePlan(rawDt:number,pace:number,hidden=false,show=false,forks=false){
 if(hidden||!Number.isFinite(rawDt)||rawDt>2)return {steps:0,step:0};
 const elapsed=Math.max(0,Math.min(show ? .65 : forks ? PICTURE.machine : .25,rawDt));
 if(!elapsed)return {steps:0,step:0};
 const subdivisions=Math.ceil(elapsed/.05);
 return {steps:subdivisions*Math.max(1,Math.floor(pace)),step:elapsed/subdivisions};
}
