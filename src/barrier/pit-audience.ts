import * as T from 'three';
import {actorAppearance,actorGeometries,actorLimbPose,type ActorGeometryName} from '../living-festival/actor-geometry';
import type {Person} from '../living-festival/simulation';
/** Front rows for the pit line: the shipped festival visitors, drawn as one
 * instanced crowd. Each row files in along its own lane, far seat first, so
 * nobody ever walks through anybody else. */
const ROWS=3,SEATS=7,PITCH=.62,GAP=.86,PACE=1.9;
const LANE=[5.55,4.75,3.95],ROW_Z=[-.62,.24,1.1],HALL_Z=[7.2,7.7,8.2],DOOR_X=14.8;
const BODY=['torso','hips','head','eyeWhites','eyes','brows','mouth','hair'] as const,LIMBS=['upperArm','forearm','thigh','shin','boot','wrist'] as const;
const UP=new T.Vector3(0,1,0),clamp=T.MathUtils.clamp;
/** One drawn visitor: where they stand, how far through a stride, and whether they are walking or enjoying the show. */
export type CrowdFigure={x:number;z:number;yaw:number;phase:number;moving:boolean;shown:boolean;tall:number;beat:number};
export const crowdFigure=(i:number):CrowdFigure=>({x:0,z:0,yaw:0,phase:i*1.7,moving:false,shown:false,tall:.94+((i*37)%11)/90,beat:(i*2.39)%6.28});
type Guest=CrowdFigure&{row:number;seat:number;length:number};
/** In between the food vans, up the side of the sound desk, along the row.
 * `s` is metres walked from behind the coffee van. */
export function crowdPath(row:number,s:number){
 const across=DOOR_X-LANE[row],up=HALL_Z[row]-ROW_Z[row];
 if(s<across)return {x:DOOR_X-s,z:HALL_Z[row],yaw:-Math.PI/2};if(s<across+up)return {x:LANE[row],z:HALL_Z[row]-(s-across),yaw:Math.PI};
 return {x:LANE[row]-(s-across-up),z:ROW_Z[row],yaw:-Math.PI/2};
}
/** Distance walked at time t; `k` counts from the seat furthest from the aisle. */
export const crowdArc=(row:number,k:number,t:number,enter:boolean)=>{
 const length=DOOR_X-LANE[row]+HALL_Z[row]-ROW_Z[row]+LANE[row]-(-.42+(row%2)*.22+k*PITCH);
 return {length,s:enter?Math.min(length,PACE*t-k*GAP):length-Math.max(0,PACE*t-(SEATS-1-k)*(GAP-PITCH))};
};
export const CROWD_IN=(DOOR_X+HALL_Z[0]-ROW_Z[0]+.42+(SEATS-1)*GAP)/PACE;
/** The last guest is behind the coffee van by now. */
export const CROWD_OUT=CROWD_IN-1.4;
export const CROWD_SIZE=ROWS*SEATS;
/** The shipped festival visitors as one instanced crowd of any size. */
export class CrowdFigures{
 readonly root=new T.Group();private parts={} as Record<ActorGeometryName,T.InstancedMesh>;
 constructor(count:number,look=(i:number)=>i){
  const all=actorGeometries(),used=new Set<string>([...BODY,...LIMBS]);
  for(const [name,geo] of Object.entries(all) as [ActorGeometryName,T.BufferGeometry][]){
   if(!used.has(name)){geo.dispose();continue;}
   const two=(LIMBS as readonly string[]).includes(name),m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0xffffff,roughness:.8}),count*(two?2:1));
   m.castShadow=['torso','hips','head','thigh','shin'].includes(name);m.frustumCulled=false;this.parts[name]=m;this.root.add(m);
  }
  const tint=new T.Color();
  for(let i=0;i<count;i++){
   const wear=actorAppearance({kind:'visitor',role:'Visitor'} as unknown as Person,look(i)),put=(n:ActorGeometryName,c:number)=>{const m=this.parts[n];if(m.count===count*2){m.setColorAt(i*2,tint.set(c));m.setColorAt(i*2+1,tint.set(c));}else m.setColorAt(i,tint.set(c));};
   put('torso',wear.shirt);put('hips',wear.trouser);put('head',wear.skin);put('eyeWhites',0xd3d3ca);put('eyes',0x272724);put('brows',wear.hair);put('mouth',0x814d42);put('hair',wear.hair);
   put('upperArm',wear.shirt);put('forearm',i%3?wear.skin:wear.shirt);put('thigh',wear.trouser);put('shin',wear.trouser);put('boot',0x2b2c31);put('wrist',wear.skin);
  }
  this.root.visible=false;
 }
 private base=new T.Matrix4();private m=new T.Matrix4();private q=new T.Quaternion();private a=new T.Vector3();private b=new T.Vector3();private s=new T.Vector3();
 /** `cheers` is how much a standing visitor dances: a full 1 in front of a stage. */
 pose(i:number,g:CrowdFigure,time:number,cheers=1){
  const scale=g.shown?g.tall:0,dance=g.moving?0:cheers,bob=(g.moving?Math.abs(Math.sin(g.phase))*.022:Math.abs(Math.sin(time*3.1+g.beat))*.03*cheers);
  this.base.compose(this.a.set(g.x,0,g.z),this.q.setFromAxisAngle(UP,g.yaw+dance*.14*Math.sin(time*1.1+g.beat)),this.s.setScalar(scale));
  for(const n of BODY)this.parts[n].setMatrixAt(i,this.m.makeTranslation(0,bob,0).premultiply(this.base));
  // Some clap overhead, some wave one arm, the rest just move to the music.
  const cheer=clamp(Math.sin(time*.5+g.beat*2)*2,0,1)*dance;
  for(const side of [-1,1] as const){
   const p=actorLimbPose(side,g.phase,g.moving),j=i*2+(side<0?0:1),v=(t:readonly number[],o:T.Vector3)=>o.set(t[0],t[1]+bob,t[2]);
   const up=(i%3===0||i%3===1&&side>0)?cheer:0,shoulder=v(p.shoulder,new T.Vector3()),hand=v(p.hand,new T.Vector3()).lerp(new T.Vector3(side*(i%3?.3:.1+.07*Math.sin(time*6+g.beat)),1.86,.16),up),elbow=v(p.elbow,new T.Vector3()).lerp(new T.Vector3(side*.31,1.52,.13),up);
   const span=(n:ActorGeometryName,from:T.Vector3,to:T.Vector3)=>{this.b.copy(to).sub(from);const l=this.b.length();this.parts[n].setMatrixAt(j,this.m.compose(this.a.copy(from).addScaledVector(this.b,.5),this.q.setFromUnitVectors(UP,this.b.normalize()),this.s.set(1,l,1)).premultiply(this.base));};
   const hip=v(p.hip,new T.Vector3()),knee=v(p.knee,new T.Vector3()),ankle=v(p.ankle,new T.Vector3());if(dance){knee.z+=bob*1.2;ankle.y-=bob;}
   span('upperArm',shoulder,elbow);span('forearm',elbow,hand);span('thigh',hip,knee);span('shin',knee,ankle);
   this.parts.boot.setMatrixAt(j,this.m.makeTranslation(p.foot[0],p.foot[1],p.foot[2]).premultiply(this.base));this.parts.wrist.setMatrixAt(j,this.m.makeTranslation(hand.x,hand.y,hand.z).premultiply(this.base));
  }
 }
 /** Send this frame's poses to the graphics card. */
 commit(){for(const m of Object.values(this.parts))m.instanceMatrix.needsUpdate=true;}
 dispose(){for(const m of Object.values(this.parts)){m.geometry.dispose();(m.material as T.Material).dispose();m.dispose();}this.root.removeFromParent();}
}
export class PitAudience{
 private figures=new CrowdFigures(CROWD_SIZE,i=>i*5+Math.floor(i/SEATS)*4);readonly root=this.figures.root;private guests:Guest[]=Array.from({length:CROWD_SIZE},(_,i)=>({...crowdFigure(i),row:Math.floor(i/SEATS),seat:i%SEATS,length:0}));private mode:'away'|'in'|'here'|'out'='away';private clock=0;
 enter(){this.mode='in';this.clock=0;}
 leave(){this.mode='out';this.clock=0;}
 clear(){this.mode='away';this.root.visible=false;}
 get people(){return this.guests.filter(g=>g.shown);}
 update(dt:number,time:number){
  if(this.mode==='away')return;this.clock+=dt;this.root.visible=true;
  for(const [i,g] of this.guests.entries()){
   const {length,s}=crowdArc(g.row,g.seat,this.mode==='here'?1e3:this.clock,this.mode!=='out'),at=crowdPath(g.row,s),out=this.mode==='out';
   g.shown=s>0;const step=Math.hypot(at.x-g.x,at.z-g.z);g.moving=s<length-1e-4;if(g.moving&&step<.4)g.phase+=step*5.3;g.x=at.x;g.z=at.z;
   const yaw=g.moving?at.yaw+(out?Math.PI:0):Math.PI,d=Math.atan2(Math.sin(yaw-g.yaw),Math.cos(yaw-g.yaw));g.yaw+=d*Math.min(1,dt*7);this.figures.pose(i,g,time);
  }
  if(this.mode==='in'&&this.clock>CROWD_IN)this.mode='here';if(this.mode==='out'&&this.clock>CROWD_IN)this.clear();
  this.figures.commit();
 }
 dispose(){this.figures.dispose();}
}
