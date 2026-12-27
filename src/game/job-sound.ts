import type {AudioEngine} from './audio';
/** Shared Yard sound for the 3D jobs: one owner per job, so pause, restart,
 * exit and completion can never leave a loop or a late contact behind. */
export type JobAudio=Pick<AudioEngine,'playYard'|'startYardLoop'>&Partial<Pick<AudioEngine,'speaking'|'holdAmbience'>>;
type Loop=ReturnType<AudioEngine['startYardLoop']>;
type LoopOptions={volume?:number;rate?:number;fadeIn?:number};
/** Contacts drop to this while Jim talks. The engine only ducks loops and beds. */
export const SPEECH_CONTACT=.55;
const clear=(audio:JobAudio)=>audio.speaking?SPEECH_CONTACT:1;
/** Handles that never started (tab hidden, sound still locked) are tried again, once a second. */
const RETRY=1000;

/** The two recordings a kit family alternates between. */
export type KitFamily='flight_case'|'steeldeck'|'truss'|'barrier'|'pallet'|'rubber_ramp'|'speaker'|'cable_trunk';

export class JobSound{
 private loops=new Map<string,{id:string;loop:Loop;at:number;volume:number;rate:number}>();private timers=new Set<ReturnType<typeof setTimeout>>();
 private shots=new AbortController();private heard=new Map<string,number>();private turn=0;private held=false;private dead=false;
 constructor(private readonly audio:JobAudio){}
 /** One contact, at the moment it is seen. */
 hit(id:string,volume=.8,options:{rate?:number;dedupeMs?:number;maxDuration?:number}={}){
  if(this.held||this.dead)return;const {dedupeMs=150,...rest}=options,now=performance.now(),last=this.heard.get(id);
  if(last!==undefined&&now-last<dedupeMs)return;this.heard.set(id,now);
  void this.audio.playYard(id,{volume:volume*clear(this.audio),signal:this.shots.signal,...rest});
 }
 /** Kit landing on something: alternates the family's two recordings. */
 land(kit:KitFamily,volume=.7){this.hit('kit.'+kit+'_'+(this.turn++%2+1),volume);}
 /** A batch of pieces dropping in one after another over `seconds`: a few contacts
  * spread along it, never one per piece. The first lands after `first` seconds. */
 build(kit:KitFamily|'drape',pieces:number,seconds:number,first=.24,volume=.65){
  const n=kit==='drape'?1:Math.min(4,Math.max(1,pieces),1+Math.floor(seconds/.3));
  for(let i=0;i<n;i++)this.after(first+(n>1?seconds*i/(n-1):0),()=>kit==='drape'?this.hit('kit.drape_drop',volume):this.land(kit,volume*(1-.12*i)));
 }
 /** The crowd when a show opens. It waits a moment so Jim's closing line, asked for
  * in the same instant, is already talking and the crowd stays under it. */
 cheer(delay=.5){this.after(delay,()=>this.hit('venue.nye_crowd_cheer',.6));}
 /** A contact that happens later in a movement already on screen. */
 after(seconds:number,sound:()=>void){if(this.held||this.dead)return;const t=setTimeout(()=>{this.timers.delete(t);sound();},seconds*1000);this.timers.add(t);}
 /** Call every frame with whether the thing is really moving. */
 loop(key:string,id:string,on:boolean,{volume=.6,rate=1,fadeIn=.08}:LoopOptions={}){
  const now=performance.now(),old=this.loops.get(key);
  if(!on||this.held||this.dead){if(old){old.loop.stop(.12);this.loops.delete(key);}return;}
  if(old&&old.id===id&&old.loop.active!==false){
   if(Math.abs(old.volume-volume)>.02){old.loop.setVolume(volume);old.volume=volume;}
   if(Math.abs(old.rate-rate)>.01){old.loop.setRate(rate);old.rate=rate;}
   return;
  }
  if(old&&old.id===id&&now-old.at<RETRY)return;
  old?.loop.stop(.12);this.loops.set(key,{id,loop:this.audio.startYardLoop(id,{volume,rate,fadeIn}),at:now,volume,rate});
 }
 /** A loop for a movement of known length. */
 run(id:string,seconds:number,options:LoopOptions={}){this.loop('run:'+id,id,true,options);this.after(seconds,()=>this.loop('run:'+id,id,false));}
 /** Silence now: restart, completion. The job can carry on and sound again. */
 hush(fade=.12){
  for(const {loop} of this.loops.values())loop.stop(fade);this.loops.clear();
  for(const t of this.timers)clearTimeout(t);this.timers.clear();
  this.shots.abort();this.shots=new AbortController();this.heard.clear();
 }
 /** Paused: everything stops, the place bed too, and nothing starts until play resumes. */
 pause(on:boolean){if(this.held===on||this.dead)return;if(on)this.hush();this.held=on;this.audio.holdAmbience?.(on);}
 /** Gone for good. Whoever closes the job clears the place bed. */
 dispose(){this.hush();this.dead=true;}
}

export interface MachineVoice{idle:string;pull:string|null;lift:string}
export const DIESEL_PLANT:MachineVoice={idle:'machine.diesel_idle',pull:'machine.diesel_pull',lift:'machine.mast_up'};
export const RIGID_TRUCK:MachineVoice={...DIESEL_PLANT,lift:'machine.tail_lift'};
export const ARTIC_TRUCK:MachineVoice={idle:'machine.artic_idle',pull:'machine.artic_pull',lift:'machine.tail_lift'};
/** One motor that is all but silent standing still, with nothing to fire up or shut down. */
export const ELECTRIC_PLANT:MachineVoice={idle:'machine.electric_drive',pull:null,lift:'machine.mast_up'};
/** Engine, reversing alarm and hydraulics of one driven machine. The engine follows
 * the speed the machine really moves at, and the hydraulics what really moves. */
export class MachineSound{
 private idle:Loop|null=null;private pull:Loop|null=null;private ram:Loop|null=null;private beep=.6;private ramKey='';private tried=0;
 /** Pitch of the engine recording. The library has one engine; a gas machine runs
  * it lighter, so two working together can be told apart. */
 note=1;
 /** Off where a job already balances its machine against Jim itself. */
 duck=true;
 constructor(private readonly audio:JobAudio,private readonly voice:MachineVoice=DIESEL_PLANT,private readonly level=1){}
 private room(){return this.duck?clear(this.audio):1;}
 get running(){return !!this.idle;}
 start(ignition=true){if(this.idle)return;if(ignition&&this.voice.pull)void this.audio.playYard('machine.ignition',{volume:.8*this.level*this.room()});this.light();}
 private light(){this.idle?.stop(.05);this.pull?.stop(.05);this.tried=performance.now();const pull=this.voice.pull;this.idle=this.audio.startYardLoop(this.voice.idle,pull?{volume:.8*this.level,rate:.95*this.note,fadeIn:.3}:{volume:.0001,rate:.72,fadeIn:.3});this.pull=pull===null?null:this.audio.startYardLoop(pull,{volume:.0001,rate:.8*this.note,fadeIn:.15});}
 /** Metres a second, negative in reverse, against the machine's top speed. */
 drive(dt:number,speed:number,top:number,raising=false){
  if(!this.idle)return;if(this.idle.active===false&&performance.now()-this.tried>RETRY)this.light();
  const k=Math.min(1,Math.abs(speed)/top);
  if(this.voice.pull){this.idle.setRate((.86+k*.24+(raising?.08:0))*this.note);this.idle.setVolume(Math.max(.25,.9-k*.5)*this.level);this.pull?.setRate((.75+k*.65)*this.note);this.pull?.setVolume(k>.05?(.25+k*.8)*this.level:0);}
  else{this.idle.setRate((.72+k*.4)*this.note);this.idle.setVolume(k>.04?(.2+k*.5)*this.level:0);}
  if(speed<-.12){this.beep+=dt;if(this.beep>=.85){this.beep=0;void this.audio.playYard('machine.reverse_beep',{volume:.9*this.level*this.room()});}}else this.beep=.6;
 }
 /** One ram at a time. `end` is what is heard when it stops moving. */
 hydraulics(rate:number|null,end:string,id=this.voice.lift){
  if(!this.idle)return;const key=rate===null?'':id+rate;if(key===this.ramKey)return;
  this.ram?.stop(.08);this.ram=null;
  if(rate!==null)this.ram=this.audio.startYardLoop(id,{volume:.75*this.level,rate,fadeIn:.05});
  else void this.audio.playYard(end,{volume:.6*this.level*this.room()});
  this.ramKey=key;
 }
 horn(){void this.audio.playYard('machine.van_horn',{volume:.9*this.room()});}
 stop(sound=true){const on=!!this.idle;for(const l of [this.idle,this.pull,this.ram])l?.stop(.15);this.idle=this.pull=this.ram=null;this.ramKey='';this.beep=.6;if(on&&sound&&this.voice.pull)void this.audio.playYard('machine.engine_stop',{volume:.85*this.level*this.room()});}
}
/** Real speed from two positions, eased so one slow frame is not heard as a stall. */
export class SpeedReader{
 value=0;
 read(dt:number,signedMetres:number){const now=dt>0?signedMetres/dt:0;this.value+=(now-this.value)*Math.min(1,dt*9);if(Math.abs(this.value)<.02)this.value=0;return this.value;}
 reset(){this.value=0;}
}
