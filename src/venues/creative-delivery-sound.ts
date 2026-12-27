/** Sound of a real delivery in Own Your Event and the exhibition contracts: the
 * lorry, the forklift that empties it, and the crew fitting kit. It reads what the
 * scene has already drawn, so every sound belongs to something that moved. */
import * as T from 'three';
import {DIESEL_PLANT,JobSound,MachineSound,RIGID_TRUCK,SpeedReader,type JobAudio,type MachineVoice} from '../game/job-sound';
import {kitFamilyOf} from '../ui/audio-mapping';

type Job={key:number;phase:string;installed:number;item:{assetId:string}};
type Moving={key:number|null;truck:T.Object3D|null;lift:T.Object3D|null;forks:number};
class Mover{
 private readonly at=new T.Vector3();private readonly step=new T.Vector3();private body:T.Object3D|null=null;private readonly pace=new SpeedReader();readonly engine:MachineSound;
 constructor(audio:JobAudio,voice:MachineVoice,private readonly top:number,level:number){this.engine=new MachineSound(audio,voice,level);}
 follow(dt:number,body:T.Object3D|null,raising=false){
  if(!body){this.engine.stop();this.body=null;return;}
  if(body!==this.body){if(this.body)this.engine.stop(false);this.body=body;this.at.copy(body.position);this.pace.reset();this.engine.start(false);}
  this.step.copy(body.position).sub(this.at);this.at.copy(body.position);
  const ahead=this.step.x*Math.sin(body.rotation.y)+this.step.z*Math.cos(body.rotation.y);
  this.engine.drive(dt,this.pace.read(dt,T.MathUtils.clamp(ahead,-this.top*dt,this.top*dt)),this.top,raising);
 }
 quiet(){this.engine.stop(false);this.body=null;}
}
export class DeliverySound{
 private readonly truck:Mover;private readonly lift:Mover;private phases=new Map<number,string>();private fitted=new Map<number,number>();private forks=0;private rest=0;
 constructor(audio:JobAudio,private readonly sound:JobSound){this.truck=new Mover(audio,RIGID_TRUCK,5,.7);this.lift=new Mover(audio,DIESEL_PLANT,4,.8);}
 tick(dt:number,running:boolean,moving:Moving,jobs:readonly Job[]){
  if(!running){this.quiet();return;}
  const job=jobs.find(j=>j.key===moving.key),rolling=job?.phase==='en-route'||job?.phase==='departing';
  this.truck.follow(dt,rolling?moving.truck:null);
  const rise=moving.lift?moving.forks-this.forks:0;this.forks=moving.forks;this.lift.follow(dt,moving.lift,rise>.0005);
  if(Math.abs(rise)>.0005){this.rest=.14;this.lift.engine.hydraulics(rise>0?1:.8,'');}
  else if(this.rest>0&&(this.rest-=dt)<=0)this.lift.engine.hydraulics(null,'machine.hydraulic_release');
  for(const j of jobs){
   const was=this.phases.get(j.key);this.phases.set(j.key,j.phase);
   if(was==='en-route'&&j.phase==='unloading')this.sound.hit('machine.air_brake',.6);
   if(was==='unloading'&&j.phase!=='unloading')this.sound.land('pallet',.7);
   const count=this.fitted.get(j.key)??j.installed;this.fitted.set(j.key,j.installed);
   if(j.installed>count){const kit=kitFamilyOf(j.item.assetId);if(kit==='drape')this.sound.hit('kit.drape_drop',.5,{dedupeMs:900});else if(this.ready())this.sound.land(kit,.5);}
  }
  for(const key of this.phases.keys())if(!jobs.some(j=>j.key===key)){this.phases.delete(key);this.fitted.delete(key);}
 }
 private last=-Infinity;
 /** Crews fit many pieces a second at speed: one contact every so often is enough. */
 private ready(){const now=performance.now();if(now-this.last<450)return false;this.last=now;return true;}
 /** Paused, show running, reloading or leaving. */
 quiet(){this.truck.quiet();this.lift.quiet();this.rest=0;}
}
