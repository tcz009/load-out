import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewVerbs,V,clamp,lerp,spin,type Actor} from '../site-service/crew-verbs';
import {Squad} from './crew-instancing';
import {Track} from './riverside-moves';
import {PITCH,type Point} from './stadium-pyro-plan';
import {AWAY,HOME,TRIM} from './stadium-pyro-set';
/** Two made-up teams: the walk-out behind the officials, and a bit of football
 * for anybody still in the ground. Nobody real, no real colours or names. */
const PI=Math.PI,WALK=1.75;
const LINE_UP=-12;
/** Formation on their own half, keeper first, as a team attacking towards +x. */
const SHAPE:readonly Point[]=[[-33.5,0],[-21,-13],[-23,-4.5],[-23,4.5],[-21,13],[-8,-14],[-10,-4],[-10,5],[-8,14],[4,-6],[5,5]];
/** The ball's story: seconds, where, how high it peaks on the way there, and who has it. */
type Beat=readonly [number,number,number,number,number];
const ATTACK:readonly Beat[]=[[0,1,5,0,7],[1.5,11,-7,.3,9],[3.2,16,-15,0,5],[5,25.5,-15.5,0,5],[6.4,29.5,-.6,2.6,10]];
const GOAL:readonly Beat[]=[...ATTACK,[7,37.1,1.7,.7,-1],[7.5,37.2,1.9,0,-1],[15,37.2,1.9,0,-1]];
const MISS:readonly Beat[]=[...ATTACK,[7.1,39.5,2.4,2.9,-1],[8,43.5,3,1,-1],[12,43.5,3,0,-1]];
const SCORED=7,GOAL_LENGTH=21,MISS_LENGTH=17;
const team=(shirt:number,shorts:number,socks:number)=>{
 const crews=[0,0,0,0,0,1].map(one=>makeMojoCrew('performer',one?1:2)),actors=crews.flatMap(c=>c.actors),cloth=new T.MeshStandardMaterial({color:shorts}),leg=new T.CylinderGeometry(.086,.092,.62,9,1,true).translate(0,-.2,0);
 const skins=[0xc68e65,0x915c3e,0xe1ac85,0x75492e,0xcf9877],hairs=[0x261c19,0x67573c,0x382721,0x1d201c,0x785328];
 actors.forEach((a,i)=>{const body=a.root.children[0].children as T.Mesh[],limb=a.root.children.slice(1) as T.Mesh[],set=(m:T.Mesh,c:number)=>(m.material as T.MeshStandardMaterial).color.setHex(c),skin=skins[(i*3+1)%5],kit=i?shirt:TRIM;
  set(body[0],skin);set(body[5],kit);set(body[6],shorts);set(body[7],hairs[(i*2)%5]);for(const s of [0,6]){set(limb[s],kit);set(limb[s+1],skin);set(limb[s+2],skin);limb[s+2].add(new T.Mesh(leg,cloth));set(limb[s+3],socks);set(limb[s+4],0x1b1e26);set(limb[s+5],skin);}});
 return {crews,actors,done:()=>{for(const c of crews)c.dispose();leg.dispose();cloth.dispose();}};
};
export class Match{
 readonly group=new T.Group();private readonly verbs=new CrewVerbs(()=>[],()=>{});private readonly squads:Squad[];private readonly home:Actor[];private readonly away:Actor[];private readonly refs:Actor[];private readonly clean:(()=>void)[]=[];
 private readonly walkers:{a:Actor;track:Track;lag:number}[]=[];private readonly ball:T.Mesh;private clock=0;private round=0;private readonly speed=new Map<Actor,number>();goals=0;private mode:'off'|'walk'|'play'='off';
 /** Seconds since the ball last went in, for the crowd. */
 since=99;onGoal?:()=>void;
 constructor(){
  const h=team(HOME,0xf2f3f8,HOME),a=team(AWAY,0x1c2a44,AWAY),r=[makeMojoCrew('performer',2),makeMojoCrew('performer',1)],refs=r.flatMap(c=>c.actors);
  for(const p of refs){const body=p.root.children[0].children as T.Mesh[],limb=p.root.children.slice(1) as T.Mesh[],set=(m:T.Mesh,c:number)=>(m.material as T.MeshStandardMaterial).color.setHex(c);set(body[5],0xe8c33a);for(const s of [0,6]){set(limb[s],0xe8c33a);for(const k of [2,3])set(limb[s+k],0x181b22);}set(body[6],0x181b22);}
  this.home=h.actors;this.away=a.actors;this.refs=refs;this.squads=[h.actors,a.actors,refs].map(x=>new Squad(x));this.clean.push(h.done,a.done,()=>r.forEach(c=>c.dispose()));for(const s of this.squads)this.group.add(s.group);
  // Officials lead in the middle, the teams follow in two files and peel off either side.
  refs.forEach((p,i)=>this.walkers.push({a:p,lag:0,track:new Track([[(i-1)*.62,25],[(i-1)*.62,LINE_UP]])}));
  for(const [list,s] of [[h.actors,-1],[a.actors,1]] as const)list.forEach((p,j)=>this.walkers.push({a:p,lag:0,track:new Track([[s*.95,27+j*1.15],[s*.95,LINE_UP],[s*(1.35+(10-j)*.62),LINE_UP]],.5)}));
  const skin=document.createElement('canvas');skin.width=128;skin.height=64;const x=skin.getContext('2d')!;x.fillStyle='#fff';x.fillRect(0,0,128,64);x.fillStyle='#23262e';for(let v=0;v<3;v++)for(let u=0;u<5;u++){x.beginPath();x.arc(u*25.6+(v%2)*12.8+6,v*22+10,5.4,0,7);x.fill();}const map=new T.CanvasTexture(skin);map.colorSpace=T.SRGBColorSpace;
  this.ball=new T.Mesh(new T.SphereGeometry(.13,16,12),new T.MeshStandardMaterial({map,roughness:.5}));this.ball.castShadow=true;this.group.add(this.ball);this.hide();
 }
 private get everybody(){return [...this.home,...this.away,...this.refs];}
 hide(){this.mode='off';this.group.visible=false;}
 /** Seconds into the walk-out; from there it runs on its own. */
 walkOut(at=0){this.mode='walk';this.group.visible=true;this.ball.visible=false;this.clock=at;for(const w of this.walkers)this.put(w);}
 private put({a,track,lag}:Match['walkers'][number]){const d=clamp((this.clock-lag)*WALK,0,track.length),p=track.at(d);a.root.position.set(p.x,0,p.z);a.root.rotation.y=d<track.length?p.yaw:spin(p.yaw,0,clamp((this.clock-lag-track.length/WALK)/.7,0,1));this.verbs.step(a);}
 play(){if(this.mode==='play')return;this.mode='play';this.group.visible=this.ball.visible=true;this.clock=0;this.round=0;[...this.home,...this.away].forEach((a,i)=>{const s=i<11?1:-1,[x,z]=SHAPE[i%11];a.root.position.set(x*s,0,z*s);a.root.rotation.y=s*PI/2;});this.refs.forEach((a,i)=>a.root.position.set([6,-14,20][i],0,[3,-PITCH.halfZ-.7,PITCH.halfZ+.7][i]));}
 private beats(){return this.round%2?MISS:GOAL;}
 private ballAt(t:number,out:T.Vector3):number{const list=this.beats();let i=0;while(i<list.length-2&&list[i+1][0]<=t)i++;const [t0,x0,z0]=list[i],[t1,x1,z1,h,who]=list[i+1],u=clamp((t-t0)/(t1-t0),0,1),dribble=list[i][4]===who&&who>=0;out.set(lerp(x0,x1,dribble?u:1-(1-u)**1.35),.13+h*4*u*(1-u)*(h>1.5?.5:.35),lerp(z0,z1,u));return who;}
 private run(a:Actor,x:number,z:number,look:T.Vector3,dt:number,top=6){
  const p=a.root.position,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),was=this.speed.get(a)??0,want=d<.25?0:Math.min(top,d*1.7),v=was+clamp(want-was,-dt*9,dt*6);this.speed.set(a,v);
  if(d>.02&&v>.05){const k=Math.min(d,v*dt)/d;p.x+=dx*k;p.z+=dz*k;}const yaw=v>.7?Math.atan2(dx,dz):Math.atan2(look.x-p.x,look.z-p.z);a.root.rotation.y=spin(a.root.rotation.y,yaw,Math.min(1,dt*6));
 }
 update(dt:number){
  if(this.mode==='off')return;this.verbs.tick(dt);this.clock+=dt;this.since+=dt;
  if(this.mode==='walk')for(const w of this.walkers)this.put(w);
  else{
   const goal=this.round%2===0;if(this.clock>(goal?GOAL_LENGTH:MISS_LENGTH)){this.clock=0;this.round++;}const t=this.clock,b=this.ball.position,was=b.clone();this.ballAt(t,b);const roll=b.clone().sub(was);this.ball.rotation.x+=roll.z*5;this.ball.rotation.z-=roll.x*5;
   if(goal&&t>=SCORED&&t-dt<SCORED){this.goals++;this.since=0;this.onGoal?.();}
   const party=goal&&t>SCORED+.4&&t<15,back=t>(goal?15:11),next=this.beats().find(x=>x[0]>t&&x[4]>=0);
   this.home.forEach((a,i)=>{const [x,z]=SHAPE[i];let to:Point=[clamp(x+(b.x-1)*.62*(i?1:.2),-34,30),z*.85+b.z*.3];if(back)to=[x-1,z];else if(party&&i)to=[24.5+(i%4)*1.25,-16.5-Math.floor(i/4)*1.3];else if(next&&next[4]===i)to=[next[1]-.35,next[2]];this.run(a,...to,b,dt,next&&next[4]===i?7.2:5.6);});
   this.away.forEach((a,i)=>{const [x,z]=SHAPE[i];let to:Point=i?[clamp(-x+(b.x-1)*.5,-20,33),-z*.8+b.z*.35]:[34.6-Math.max(0,3-Math.abs(b.x-34))*.3,clamp(b.z*.25,-2.4,2.4)];if(back)to=[-x+1,-z];else if(party)to=i?[clamp(-x+8,6,30),-z*.7+6]:[34.4,0];this.run(a,...to,b,dt,5.2);});
   const all=[...this.home,...this.away];for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const p=all[i].root.position,q=all[j].root.position,dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);if(d<.85&&d>.001){const k=(.85-d)/2/d;p.x-=dx*k;p.z-=dz*k;q.x+=dx*k;q.z+=dz*k;}}
   this.run(this.refs[0],clamp(b.x-7,-20,24),b.z*.4+6,b,dt,5);this.run(this.refs[1],clamp(b.x,0,33),-PITCH.halfZ-.7,b,dt,5);this.run(this.refs[2],clamp(b.x-14,-33,10),PITCH.halfZ+.7,b,dt,5);
   for(const a of all){const up=party&&this.home.includes(a)&&(this.speed.get(a)??0)<1.2;this.verbs.step(a,0,up?1:0,1.5,up?[V(-.3,1.85+.06*Math.sin(t*9+a.root.position.x),.1),V(.3,1.85+.06*Math.sin(t*9+a.root.position.z),.1)]:undefined);}for(const a of this.refs)this.verbs.step(a);
  }
  if(this.group.visible)for(const s of this.squads)s.update();
 }
 get score(){return this.goals+' – 0';}
 /** Everyone on the pitch, for checking nobody stands inside anybody. */
 get people(){return this.everybody;}
 destroy(){for(const f of this.clean)f();}
}
