import type {AudioEngine} from '../game/audio';
type Loop=ReturnType<AudioEngine['startYardLoop']>;
/** Every noise of an electric platform lift follows what the machine is really doing. */
export class PlatformSounds{
 private hum:Loop|null=null;private pump:Loop|null=null;private dir=0;private beep=0;
 constructor(private rule:{/** top travel speed */forward:number;/** top raising speed */up:number;/** floor height right down */down:number}){}
 sync(audio:AudioEngine,dt:number,p:{speed:number;rise:number;floor:number}){
  const k=Math.min(1,Math.abs(p.speed)/this.rule.forward);
  if(k>.02&&!this.hum)this.hum=audio.startYardLoop('machine.electric_drive',{volume:.2,rate:.8,fadeIn:.08});
  this.hum?.setRate(.72+k*.5);this.hum?.setVolume(k>.02?.22+k*.5:0);
  if(p.speed<-.08){this.beep+=dt;if(this.beep>=.85){this.beep=0;void audio.playYard('machine.reverse_beep',{volume:.55});}}else this.beep=.6;
  const dir=Math.abs(p.rise)>.03?Math.sign(p.rise):0;
  if(dir!==this.dir){this.pump?.stop(.1);this.pump=null;if(dir)this.pump=audio.startYardLoop('machine.mast_up',{volume:.6,rate:dir>0?1.05:.82,fadeIn:.06});else void audio.playYard(this.dir<0&&p.floor<=this.rule.down+.01?'machine.lift_stop':'machine.hydraulic_release',{volume:.5});this.dir=dir;}
  if(dir)this.pump?.setRate((dir>0?.9:.72)+Math.min(1,Math.abs(p.rise)/this.rule.up)*.22);
 }
 quiet(){for(const l of [this.hum,this.pump])l?.stop(.15);this.hum=this.pump=null;this.dir=0;}
}
