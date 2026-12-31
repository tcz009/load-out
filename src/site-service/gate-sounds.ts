import {JobSound,type JobAudio} from '../game/job-sound';
type Place={x:number;y:number;z:number};
/** What the dog is doing, as far as anybody can hear. */
export interface DogHeard{at:Place;/** a car is on its way in, close by */car:boolean;/** a visitor has come close */stranger:boolean;/** sat down with nothing going on */waiting:boolean;/** seconds of puffing still to come after a walk, once it has sat down */puffed:number}
export const BARKS=['animal.dog_bark_1','animal.dog_bark_2','animal.dog_bark_3','animal.dog_bark_4'] as const;
export const BARK_TWICE='animal.dog_bark_double',PANT='animal.dog_pant';
export const WHINES=['animal.dog_whine_1','animal.dog_whine_2'] as const,WINGS=['animal.pigeon_wings_1','animal.pigeon_wings_2'] as const;
export const GATE_SOUNDS=[...BARKS,BARK_TWICE,PANT,...WHINES,...WINGS];
/** Shortest and longest quiet between two goes at barking, and between two whines, in seconds. */
export const BARK_GAP=[25,60] as const,WHINE_GAP=[40,90] as const;
/** As loud as it gets this close, then quieter with distance, and nothing at all past the far end. In metres. */
const CLOSE=9,GONE=60,WINGS_AT_ONCE=5;
export const loudness=(ear:Place,at:Place)=>{const d=Math.hypot(ear.x-at.x,ear.y-at.y,ear.z-at.z);return d>=GONE?0:Math.min(1,CLOSE/d)*Math.min(1,(GONE-d)/15);};
/**
 * The gate dog and the pigeons, out loud. Nothing here starts while anybody is talking, and whatever is
 * sounding stops when they begin. Sound and mute settings are the engine's, the same as for the kit.
 */
export class GateSounds{
 private readonly sound:JobSound;private car=false;private stranger=false;private wish=0;private quiet=0;private again=0;private last=-1;private whineIn:number;private whine=0;private busy=0;private wing=0;private flock=0;private hushed=false;
 constructor(private readonly audio:JobAudio,private readonly random:()=>number=Math.random){this.sound=new JobSound(audio);this.whineIn=this.between(WHINE_GAP)/2;}
 private between([a,b]:readonly [number,number]){return a+this.random()*(b-a);}
 /** Once a frame. `flown` is where pigeons have just gone up from; `onBark` is told of every bark, so that the dog can be seen to do it. */
 update(dt:number,ear:Place,dog:DogHeard|null,flown:readonly Place[],onBark:()=>void=()=>{}){
  const talking=!!this.audio.speaking;if(talking&&!this.hushed)this.sound.hush(.09);this.hushed=talking;
  this.wings(dt,ear,flown,talking);if(!dog)return;
  const near=loudness(ear,dog.at);this.quiet-=dt;this.wish-=dt;this.busy-=dt;
  // One animal, one noise at a time. It barks at the moment something turns up, not for as long as it is there. A moment missed is let go.
  if(dog.car&&!this.car||dog.stranger&&!this.stranger)this.wish=3;this.car=dog.car;this.stranger=dog.stranger;
  if(this.again>0&&(this.again-=dt)<=0&&!talking){this.bark(near);onBark();}
  if(this.wish>0&&this.quiet<=0&&this.busy<=0&&!talking){
   this.wish=0;this.busy=1;this.quiet=this.between(BARK_GAP);this.whineIn=Math.max(this.whineIn,8);
   if(this.random()<.4)this.sound.hit(BARK_TWICE,near);else{this.bark(near);if(this.random()<.35)this.again=.6+this.random()*.4;}onBark();
  }
  if(dog.waiting&&(this.whineIn-=dt)<=0&&this.busy<=0&&!talking){this.busy=1;this.whineIn=this.between(WHINE_GAP);this.sound.hit(WHINES[this.whine++%2],near*.8);}
  this.sound.loop('pant',PANT,dog.puffed>0&&near>0&&!talking&&this.busy<=0&&this.again<=0,{volume:near*Math.min(1,dog.puffed/2),fadeIn:.3});
 }
 /** Never the same bark twice running. */
 private bark(near:number){const n=this.last<0?Math.floor(this.random()*BARKS.length):(this.last+1+Math.floor(this.random()*(BARKS.length-1)))%BARKS.length;this.last=n;this.sound.hit(BARKS[n],near,{rate:.97+this.random()*.06});}
 /** One clap of wings a bird, each a little different, the first the loudest. */
 private wings(dt:number,ear:Place,flown:readonly Place[],talking:boolean){
  this.flock=Math.max(0,this.flock-dt*3);if(talking)return;
  for(const at of flown){if(this.flock>=WINGS_AT_ONCE)return;this.sound.hit(WINGS[this.wing++%2],loudness(ear,at)/(1+this.flock*.35),{rate:.92+this.random()*.18,dedupeMs:0});this.flock++;}
 }
 dispose(){this.sound.dispose();}
}
