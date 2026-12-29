import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import type {ChapterVoice} from '../game/chapter-voice';
import {crewLineAt} from '../game/crew-chat';
import {AtTheWheel,CAB} from '../render/arrivals/at-the-wheel';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import {COLIN,Portrait} from '../render/arrivals/portrait';
import type {FleetGlb} from '../render/fleet-glb';
import {FIRST} from './mat-plan';
/** The first vehicle over the new road: Colin, with a full truck, who pulls up at the far end of the mats, turns to
 * the open window and has a word. */
type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
/** Seconds the thumb is up before the points, and seconds before stopping that the picture goes to the window, and how much brighter the driver is. */
const THUMB_SHOT=1.8,TO_WINDOW=.45,FILL=1.6;
export class FirstVehicle{
 /** Colin is still the plain figure. Nobody plain is shown close up, so the picture stays on the truck until the 3D Colin is here. */
 closeUp=false;
 readonly driver=new Portrait(COLIN);readonly way:AtTheWheel;turn!:CrewTurnsUp;private time=0;
 constructor(private readonly truck:FleetGlb,scene:T.Object3D,private readonly audio:AudioEngine,private readonly voice:ChapterVoice,private readonly reducedMotion:boolean){
  truck.setPaint('#2e7d5b');truck.setShadows(true,true);this.way=new AtTheWheel(this.driver,truck,FIRST);
  // The window side is in the shade, so the driver's own colours are lifted to be seen in it.
  const lit=new Set<T.MeshStandardMaterial>();this.driver.actor.root.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)lit.add(o.material);});for(const m of lit)m.color.multiplyScalar(FILL);
 scene.add(truck.root);this.reset();
 }
 /** Not here yet, for another go. */
 reset(){this.turn?.dispose();this.time=0;this.truck.root.visible=false;this.turn=new CrewTurnsUp(this.driver.actor,this.way,{floor:floorOf(this.audio,this.voice),line:crewLineAt('flooring-crew','first-vehicle'),figure:this.driver,reducedMotion:this.reducedMotion,shown:true});}
 /** Drawn once out of the player's sight, so that nothing has to be got ready the moment it drives in. */
 warm(draw:()=>void){const all:T.Object3D[]=[];this.truck.root.traverse(o=>{if(o.frustumCulled){o.frustumCulled=false;all.push(o);}});this.truck.root.visible=true;draw();this.truck.root.visible=false;for(const o of all)o.frustumCulled=true;}
 /** Colin has had their moment, or the player has skipped it. */
 get done(){const t=this.turn;return t.over||t.stage==='thumbs up'&&t.wait>THUMB_SHOT;}
 update(dt:number){if(this.turn.stage==='coming')this.time+=dt;this.turn.update(dt);}
 /** At the window once the truck has all but stopped. Until then the job watches it come up the road. */
 shot(tall:boolean):Shot|null{
  if(!this.closeUp||this.done||!this.turn.here&&this.time<this.way.seconds-TO_WINDOW)return null;const x=FIRST.x+CAB.seat.x,z=FIRST.to+CAB.seat.z;
  return {eye:new T.Vector3(x-(tall?2.7:2.45),2.36,z+.17),target:new T.Vector3(x-.2,tall?2.13:2.2,z+(tall?-.05:.02)),fov:tall?37:38};
 }
 dispose(){this.turn.dispose();this.way.dispose();this.driver.dispose();this.truck.dispose();}
}
