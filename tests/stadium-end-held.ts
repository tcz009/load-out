import type {EndJob} from '../src/stadium/end-job';
import type {ForkInput,Pt} from '../src/plant/forklift-motion';
type Does={drive?:ForkInput;want?:Pt};
/** How long the player has wanted to get on and could not, because of anybody: on foot, with a piece, or at the wheel. */
export class Held{
 longest={foot:0,piece:0,wheel:0,lift:0};where={foot:'',piece:'',wheel:'',lift:''};now=0;kind:'foot'|'piece'|'wheel'|'lift'='foot';private at:Pt={x:0,z:0};
 look(dt:number,j:EndJob,o:Does){
  const aboard=j.s.aboard,kind=aboard?'wheel' as const:j.mode==='carry'?'piece' as const:j.mode==='lift'?'lift' as const:'foot' as const,at=aboard?j.motion.pose:kind==='piece'?j.my.c:j.me;
  if(kind!==this.kind||Math.hypot(at.x-this.at.x,at.z-this.at.z)>(aboard?1.2:.1)){this.kind=kind;this.at={x:at.x,z:at.z};this.now=0;}
  const b=j.motion.bump,wants=kind==='wheel'?Math.abs(o.drive?.throttle??0)>.1&&Math.abs(j.motion.pose.speed)<.05&&(b==='the other forklift'||b==='somebody'||b==='the crew'||(o.drive?.throttle??0)<0&&(b==='stillage'||b==='stillage-channel')):kind==='lift'?j.my.job==='fetch'&&j.my.who.every(w=>w.arrived):Math.hypot(o.want?.x??0,o.want?.z??0)>.2&&j.ready()?.act!=='set';
  if(wants)this.now+=dt;if(this.now>this.longest[kind]){this.longest[kind]=this.now;this.where[kind]=j.s.time.toFixed(1)+' s';}
 }
}
