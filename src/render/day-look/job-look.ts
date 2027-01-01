import type * as T from 'three';
import {SiteLook,type SiteLookOptions,type SitePlace,type SiteTime} from '../site-look';
import type {DayLook,LookArt,LookScene,Moving} from './day-look';
/** The whole look in three calls, for a job: say where and when it is, dress it once it is built, and draw with it.
 *
 *   await lookReady();                                          in the job's loading
 *   this.site=new JobLook(scene,renderer,'outdoors','day');     in place of its own sun, fill, fog, sky and exposure
 *   this.site.dress({still,moving});                            once everything stands where it should
 *   this.site.frame(camera,middle,things);                      in place of its own render call */
/** Soft shade for whatever a job already knows is solid. Walls and boundaries are too long to have any. */
type Stands={x:number;z:number;yaw?:number;y0?:number}&({hx:number;hz:number}|{halfX:number;halfZ:number});
export function shadeOf(solids:Iterable<Stands>):Moving[]{const out:Moving[]=[];for(const s of solids){const hx='hx' in s?s.hx:s.halfX,hz='hz' in s?s.hz:s.halfZ;if(hx<6&&hz<6)out.push({x:s.x,z:s.z,y:s.y0??0,hx,hz,yaw:s.yaw??0,show:true});}return out;}
let art:{make:typeof DayLook;art:LookArt}|null=null;
/** If the pictures will not come the job still has the right light, on the ground it always had. */
export async function lookReady():Promise<void>{if(!art)try{const m=await import('./day-look');art={make:m.DayLook,art:await m.loadLookArt()};}catch{/* asked for again by the next job */}}
/** Just the shared grass and tarmac, for a job lit by siteLit. */
export function makeDayLook(scene:T.Scene,renderer:T.WebGLRenderer,light:SiteLook):DayLook|null{return art?new art.make({kit:[],cases:[],clean:[],leaves:[],tents:[],flags:[],calm:true,ground:[],on:[],still:[],moving:0,scene,renderer,light},art.art,['materials']):null;}
export type Dress=Partial<Omit<LookScene,'scene'|'renderer'|'light'>>&Pick<LookScene,'still'|'moving'>;
export class JobLook{
 readonly light:SiteLook;private day:DayLook|null=null;private none:readonly Moving[]=[];private seen:T.Camera|null=null;
 constructor(private scene:T.Scene,private renderer:T.WebGLRenderer,where:SitePlace,when:SiteTime,more:Pick<SiteLookOptions,'from'|'reach'>={}){this.light=new SiteLook(scene,renderer,{where,when,...more});}
 dress(d:Dress){if(art)this.day=new art.make({kit:[],cases:[],clean:[],leaves:[],tents:[],flags:[],calm:matchMedia('(prefers-reduced-motion:reduce)').matches,ground:[],on:[],...d,scene:this.scene,renderer:this.renderer,light:this.light},art.art,['contact','materials','decals','wind','glow']);}
 /** After the job's own quality check. */
 frame(camera:T.Camera,at:{x:number;z:number},things=this.none){const q=this.renderer.domElement.dataset.quality;this.light.ease(q);this.day?.ease(q);this.light.step(camera,at);this.day?.step(camera,at,things);this.seen=camera;this.light.render(camera);}
 /** The last picture once more, for a phone that was turned. */
 again(){if(this.seen)this.light.render(this.seen);}
 dispose(){this.day?.dispose();this.light.dispose();}
}
