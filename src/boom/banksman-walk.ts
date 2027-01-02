import {turnTowards} from '../barrier/crew-turn';
/** The banksman of Roof Lamps on foot, from one stopping place to the next: round what is solid, turning as they
 * go, and facing the machine once they are there. Pure arithmetic; the job draws whoever it is. */
type Pt={x:number;z:number};
/** Metres a second, and radians a second. */
export const PACE=1.35,TURN=3.6;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),/** this near a corner they make for the next one */CORNER=.6,GATHER=2.4;
export class BanksmanWalk{
 x=0;z=0;yaw=0;private speed=0;private way:Pt[]=[];private to:Pt={x:0,z:0};
 /** Already there. */
 put(at:Pt,look:Pt){this.x=at.x;this.z=at.z;this.to={...at};this.way=[];this.speed=0;this.yaw=Math.atan2(look.x-at.x,look.z-at.z);}
 get walking(){return this.way.length>0;}
 /** Off to another place, by these corners. */
 go(to:Pt,by:readonly Pt[]=[]){if(to.x===this.to.x&&to.z===this.to.z)return;this.to={...to};this.way=[...by,this.to];}
 /** `inWay` says whether the machine is where they are about to walk: then they stop for it. */
 step(dt:number,look:Pt,inWay:(x:number,z:number,gap:number)=>boolean=()=>false){
  while(this.way.length>1&&Math.hypot(this.way[0].x-this.x,this.way[0].z-this.z)<CORNER)this.way.shift();
  const next=this.way[0],last=this.way.length===1,dx=next?next.x-this.x:look.x-this.x,dz=next?next.z-this.z:look.z-this.z,d=Math.hypot(dx,dz),want=Math.atan2(dx,dz);
  this.yaw=turnTowards(this.yaw,want,dt,TURN,Math.min(1,dt*9));if(!next){this.speed=0;return;}
  if(last&&d<.015){this.x=next.x;this.z=next.z;this.way=[];this.speed=0;return;}
  // Round first when it is a long way round; slower in a corner; and an easy stop.
  const off=Math.abs(wrap(want-this.yaw)),stop=[.25,.55].some(n=>inWay(this.x+dx/d*Math.min(n,d),this.z+dz/d*Math.min(n,d),.12));
  const pace=stop||off>.9&&this.speed<.3?0:Math.min(PACE*Math.max(.35,Math.cos(off)),last?Math.max(.12,Math.sqrt(2*1.5*d)):9);
  this.speed+=Math.max(-GATHER*2*dt,Math.min(GATHER*dt,pace-this.speed));const go=Math.min(d,this.speed*dt),/* the way they face, so a corner is a curve; the last step is on to the spot itself */way=last&&d<.35?want:this.yaw;this.x+=Math.sin(way)*go;this.z+=Math.cos(way)*go;
 }
}
