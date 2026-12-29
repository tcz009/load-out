import * as T from 'three';
import {PedestrianActors} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import type {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {STRIDE,smooth,walkPhase} from '../barrier/mojo-motion';
/** The things site crew do, shared by every Site Service job: walk there round
 * whatever is solid, climb, reach, work with both hands, carry and set down.
 * Each verb is a script; the job runs it and decides what it counts as. */
export type Script=Generator<void,void,number>;
export type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
export const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
export const lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp;
export const spin=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
export function *wait(t:number):Script{while(t>0)t-=yield;}
export function *tween(t:number,fn:(u:number)=>void,ease=true):Script{let e=0;while(e<t){e+=yield;const u=clamp(e/t,0,1);fn(ease?smooth(u):u);}fn(1);}
export function *all(...gs:Script[]):Script{let list=gs.filter(g=>!g.next().done);while(list.length){const dt=yield;list=list.filter(g=>!g.next(dt).done);}}
type Walker={x:number;z:number;phase:number;dx:number;dz:number};
/** How near its mark a walk has to end. */
const AT_MARK=.3;
/** Half the room a standing mate takes up. */
const MATE=.2;
export class CrewVerbs{
 private people=new PedestrianActors();private walkers=new Map<T.Object3D,Walker>();private dt=0;
 /** Hands full: elbows stay up while walking. */
 readonly carrying=new Set<Actor>();
 /** Everybody the job wants kept apart: each is as solid as the kit to the others. */
 readonly mates=new Set<Actor>();
 private others(a:Actor):PedestrianSolid[]{if(!this.mates.has(a))return [];const p=a.root.position;return [...this.mates].flatMap((o,k)=>o===a||!o.root.visible||Math.abs(o.root.position.y-p.y)>1?[]:[{id:'mate-'+k,x:o.root.position.x,z:o.root.position.z,halfX:MATE,halfZ:MATE}]);}
 constructor(private solids:()=>PedestrianSolid[],private blocked:()=>void){}
 tick(dt:number){this.dt=dt;for(const [a,g] of this.strolls)if(g.next(dt).done)this.strolls.delete(a);}
 private strolls=new Map<Actor,Script>();
 /** Walks off in their own time and holds nobody up. The next thing this person
  * is asked to do starts from wherever they have got to. */
 stroll(a:Actor,x:number,z:number,face:number|null=null,speed=1.55){this.strolls.set(a,this.go(a,x,z,face,speed));}
 /** Poses a person from how far they really moved, so the standing foot stays put. */
 step(a:Actor,crouch=0,reach=0,grip=.76,hands?:T.Vector3[]){
  const p=a.root.position;let w=this.walkers.get(a.root);if(!w){w={x:p.x,z:p.z,phase:0,dx:0,dz:0};this.walkers.set(a.root,w);}
  let mx=p.x-w.x,mz=p.z-w.z,d=Math.hypot(mx,mz);w.x=p.x;w.z=p.z;if(d>.4)d=0;const on=d>1e-5&&this.dt>0;if(!on)mx=mz=0;w.phase+=walkPhase(d);
  const c=Math.cos(a.root.rotation.y),n=Math.sin(a.root.rotation.y),k=Math.min(1,this.dt*9),gx=on?(mx*c-mz*n)/d*STRIDE:0,gz=on?(mx*n+mz*c)/d*STRIDE:0;w.dx+=(gx-w.dx)*k;w.dz+=(gz-w.dz)*k;
  a.pose(w.phase,on||Math.hypot(w.dx,w.dz)>.02,crouch,reach,grip,{gait:{x:w.dx,z:w.dz},...hands?{hands}:{}});
 }
 /** World points as this person's left and right wrist targets. */
 wrists(a:Actor,points:readonly [T.Vector3,T.Vector3]):T.Vector3[]{const y=a.root.rotation.y,c=Math.cos(y),n=Math.sin(y),l=points.map(p=>{const q=p.clone().sub(a.root.position);return V(q.x*c-q.z*n,q.y,q.x*n+q.z*c);});return l[0].x<l[1].x?l:[l[1],l[0]];}
 /** Walk to a mark, round anything solid, and turn to face. Never through it. */
 *walk(a:Actor,x:number,z:number,face:number|null=null,speed=1.55):Script{this.strolls.delete(a);yield* this.go(a,x,z,face,speed);}
 private *go(a:Actor,x:number,z:number,face:number|null,speed:number):Script{
  let stuck=0;const goal=V(x,0,z),r=a.root,full=this.carrying.has(a);
  while(true){const dt=yield,b=r.position.clone();
   if(this.people.move(r,goal,[...this.solids(),...this.others(a)],dt*speed)&&Math.hypot(r.position.x-x,r.position.z-z)<AT_MARK){if(face===null)break;const d=Math.atan2(Math.sin(face-r.rotation.y),Math.cos(face-r.rotation.y));r.rotation.y+=clamp(d,-dt*5,dt*5);this.step(a,0,full?1:0,.9);if(Math.abs(d)<=.06)break;continue;}
   const m=r.position.clone().sub(b),moved=m.x*m.x+m.z*m.z>1e-7;if(moved)r.rotation.y=spin(r.rotation.y,Math.atan2(m.x,m.z),Math.min(1,dt*9));this.step(a,0,full?1:0,.9);
   stuck=moved?0:stuck+dt;if(stuck>4){stuck=-4;this.blocked();}
  }
  a.pose(0,false,0,full?1:0,.9);
 }
 /** Bend to a point with both hands, work there, and stand up again. */
 *work(a:Actor,at:()=>T.Vector3,seconds:number,options:{crouch?:number;spread?:number;turn?:number;each?:(u:number)=>void}={}):Script{this.strolls.delete(a);
  const {crouch=.3,spread=.12,turn=0,each}=options,pose=(u:number,swing:number)=>{const p=at(),y=a.root.rotation.y,s=V(Math.cos(y)*spread,0,-Math.sin(y)*spread);a.pose(0,false,crouch*u,u,.8,{hands:this.wrists(a,[p.clone().sub(s),p.clone().add(s).add(V(0,swing,0))])});};
  yield* tween(.4,u=>pose(u,0));yield* tween(seconds,u=>{pose(1,turn?Math.sin(u*seconds*7)*turn:0);each?.(u);},false);yield* tween(.35,u=>pose(1-u,0));a.pose(0,false,0,this.carrying.has(a)?1:0,.9);
 }
 /** Up onto a deck or a machine step, or down again: hands first, then feet. */
 *climb(a:Actor,to:T.Vector3,face:number,seconds=1.25):Script{this.strolls.delete(a);
  const r=a.root,from=r.position.clone(),turn=r.rotation.y,up=to.y>from.y,edge=up?to:from;
  yield* tween(seconds,u=>{const y=up?smooth(clamp(u/.7,0,1)):smooth(clamp((u-.3)/.7,0,1)),over=up?smooth(clamp((u-.35)/.65,0,1)):smooth(clamp(u/.65,0,1));
   r.position.set(lerp(from.x,to.x,over),lerp(from.y,to.y,y),lerp(from.z,to.z,over));r.rotation.y=spin(turn,face,u);
   const k=Math.sin(Math.PI*u),grip=clamp(edge.y-r.position.y+.12,.15,1.3);a.pose(u*5,true,.55*k,k,grip);},false);
  a.pose(0,false,0,0);const w=this.walkers.get(r);if(w){w.x=r.position.x;w.z=r.position.z;}
 }
 /** Something held in front with both hands follows the person exactly. */
 hold(a:Actor,o:T.Object3D,ahead=.4,y=.86,turn=0){const r=a.root;o.position.set(r.position.x+Math.sin(r.rotation.y)*ahead,r.position.y+y,r.position.z+Math.cos(r.rotation.y)*ahead);o.rotation.set(0,r.rotation.y+turn,0);}
 place(a:Actor,x:number,z:number,yaw:number,y=0){this.strolls.delete(a);a.root.position.set(x,y,z);a.root.rotation.y=yaw;a.pose(0,false,0,0);this.walkers.delete(a.root);}
}
