import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import {dress,oneBody} from '../changeover/changeover-cast';
import {V} from '../changeover/changeover-venue';
import {PUSHER} from '../changeover/riser-motion';
import {at} from '../plant/forklift-motion';
import {CrewCast} from '../render/crew-cast';
import type {CrewSkinId,CrewTemplate} from '../render/crew-skin';
import type {AudioEngine} from '../game/audio';
import {LANES,TRUNK} from './cable-plan';
import type {CableJob,Piece} from './cable-job';
import {groundAt,type CableProps} from './cable-props';
/** The two on the job in hi-vis, and the first of the public through the gates. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),smooth=(a:number,b:number,v:number)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u);};
type Guest={actor:CrewActor;x:number;z:number;lane:number;pace:number};
/** Who is on it: the player, the mate, and whoever opens the gate to the public at the end. Nobody is there twice. */
export const WHO={me:'jake',mate:'terry',gate:'lee'} as const satisfies Record<string,CrewSkinId>;
/** The public: how many are walking, how far apart in a lane, and where a lane starts from, well back among the others. */
const WALKERS=8,APART=1.9,FRONT=11.2,BACK=27;
export class CableCast{
 readonly root=new T.Group();readonly gait=new CrewWalk();private crew=makeMojoCrew('crew',2);readonly people:CrewCast;/** whoever opens the gate */readonly gateman=makeMojoCrew('performer',1);private troupes:ReturnType<typeof makeMojoCrew>[]=[];readonly guests:Guest[]=[];private grips=new WeakMap<CrewActor,number>();private lows=new WeakMap<CrewActor,number>();private leans=new WeakMap<CrewActor,number>();private pay=0;
 constructor(scene:T.Object3D,audio:AudioEngine,models:{me:CrewTemplate|null;mate:CrewTemplate|null}){scene.add(this.root);if(!models.me&&!models.mate)oneBody(this.crew);for(const a of [...this.crew.actors,...this.gateman.actors])this.root.add(a.root);this.gateman.actors[0].root.visible=false;this.people=new CrewCast(audio);this.people.add(WHO.me,this.player,models.me,11);this.people.add(WHO.mate,this.mate,models.mate,29);}
 /** Lee, once their body has come. */
 gate(model:CrewTemplate|null){this.people.add(WHO.gate,this.gateman.actors[0],model,47);}
 get player(){return this.crew.actors[0];}get mate(){return this.crew.actors[1];}
 private hold(dt:number,a:CrewActor,points:readonly T.Vector3[]|null,low:number,lean:number){
  const g=(this.grips.get(a)??0)+((points?1:0)-(this.grips.get(a)??0))*Math.min(1,dt*9),l=(this.lows.get(a)??0)+(low-(this.lows.get(a)??0))*Math.min(1,dt*8),n=(this.leans.get(a)??0)+(lean-(this.leans.get(a)??0))*Math.min(1,dt*6);this.grips.set(a,g);this.lows.set(a,l);this.leans.set(a,n);
  a.root.updateMatrixWorld();if(points)this.gait.pose(a,l,g,1,wrists(a,points),n);else this.gait.pose(a,l,0,1,undefined,n);
 }
 private stand(a:CrewActor,p:{x:number;z:number;heading:number},pieces:readonly Piece[]){a.root.position.set(p.x,groundAt(p.x,p.z,pieces),p.z);a.root.rotation.y=p.heading;}
 /** Both hands under the edge of a ramp piece that is nearest the person. */
 private under(a:CrewActor,i:number,props:CableProps){const n=props.onPiece(i,0,.05,.24),f=props.onPiece(i,0,.05,-.24),p=a.root.position,s=n.distanceTo(p)<f.distanceTo(p)?1:-1;return [-.34,.34].map(x=>props.onPiece(i,x,.05,s*.27));}
 step(dt:number,j:CableJob,props:CableProps,calm:boolean,camera?:T.PerspectiveCamera,dots=0){
  this.gait.dt=dt;const s=j.s,me=this.player,mate=this.mate,m=j.mate,w=m.walk,near=(p:T.Vector3,o:{x:number;z:number},r:number)=>Math.hypot(p.x-o.x,p.z-o.z)<r;this.stand(me,j.me,s.pieces);this.stand(mate,w,s.pieces);mate.root.visible=j.booked>1;
  const carry=(a:CrewActor,i:number)=>{const y=props.pieceY(i),low=.95*(1-smooth(.12,.8,y));this.hold(dt,a,this.under(a,i,props),low,.05+.17*(1-smooth(.1,.7,y)));};
  // ---- the player
  if(j.mode==='push'){const p=j.pose,t=j.trunk?.speed??0,e=(x:number)=>{const q=at(p,x,-TRUNK.hz);/* Heels of the hands on the end of the lid, where a flight case is pushed from: its handles are for lifting. */return V(q.x,TRUNK.top+.04,q.z);};this.hold(dt,me,j.grip?[e(PUSHER.x*.5+.13),e(PUSHER.x*.5-.13)]:null,.12,j.grip?.09+.1*clamp(t,0,1):0);}
  else if((j.mode==='carry'||j.mode==='slide')&&j.at>=0)carry(me,j.at);
  else if(j.mode==='pull'){const k=j.line!.strain;this.hold(dt,me,props.grip,.1+.3*k,.05+.2*k);}
  else if(j.mode==='guide'){const c=s.pieces[j.at],x=c.x+j.aside;this.hold(dt,me,[V(x,.3,c.z-.2),V(x,.3,c.z+.2)],.95,.2);}
  else if(j.mode==='lid'){this.hold(dt,me,[props.lidEdge(j.at,-1),props.lidEdge(j.at,1)],.95,.2+.06*(1-s.pieces[j.at].open));}
  else if(j.reaching>=0)carry(me,j.reaching);
  else this.hold(dt,me,null,j.working&&j.me.arrived?.5:0,0);
  // ---- the feeder
  if(m.piece>=0)carry(mate,m.piece);
  else if(m.job==='push'){const p=j.pose,q=at({x:0,z:0,heading:-p.heading},w.x-p.x,w.z-p.z),side=Math.sign(q.x)||1,by=Math.abs(q.x)<TRUNK.hx+.75&&Math.abs(q.z)<TRUNK.hz+.1,a=at(p,side*TRUNK.hx,clamp(q.z+.22,-.5,.5)),b=at(p,side*TRUNK.hx,clamp(q.z+.02,-.5,.5));this.hold(dt,mate,by?[V(a.x,TRUNK.top+.04,a.z),V(b.x,TRUNK.top+.04,b.z)]:null,.05,by?.05:0);}
  else if(m.job==='feed'){const by=m.walk.facing&&!m.walk.busy,lid=s.lid>0&&s.lid<1;this.pay+=dt*(j.line?.feed??0);if(m.feeding)this.hold(dt,mate,props.fed,.16+.1*Math.sin(this.pay*2.4),.13);else if(lid&&by){const p=j.pose,f=j.feed!,u=s.lid*s.lid*(3-2*s.lid)*1.68,r=TRUNK.hx*2,x=-f.side*TRUNK.hx+f.side*Math.cos(u)*r,y=TRUNK.top+Math.sin(u)*r,c=(z:number)=>{const q=at(p,x,f.end*z);return V(q.x,y,q.z);};this.hold(dt,mate,/* Past here the lid goes over by itself: further than the arms are long. */u<1.1?[c(.56),c(.36)]:null,.05,.1);}else this.hold(dt,mate,by&&j.line&&s.cable!=='down'?props.fed:null,.08,.06);}
  else if(m.job==='hold'){const x=j.nextIn()>=0?s.pieces[j.nextIn()].x:w.x,c=s.pieces.find(p=>p.at==='laid'&&Math.abs(p.z-w.z)<.6),line=j.line,q=line?.pts.reduce((a,b)=>Math.abs(b.z-w.z)<Math.abs(a.z-w.z)?b:a);const down=m.low>.6&&q&&Math.abs(q.x-w.x)<.95;this.hold(dt,mate,down?[V(Math.max(q!.x,x-.05),groundAt(q!.x,w.z,s.pieces)+.05,w.z-.16),V(Math.max(q!.x,x-.05),groundAt(q!.x,w.z,s.pieces)+.05,w.z+.16)]:null,m.low*.95,.16*m.low);void c;}
  else if(m.job==='fetch'&&m.low>.3)carry(mate,Math.max(0,s.pieces.reduce((k,p,i)=>p.at==='stack'?i:k,-1)));
  else this.hold(dt,mate,null,m.low*.8,.18*m.low);
  this.people.update(dt,camera,dots);void near;void calm;
 }
 /** The first of the public, up the clear way, through the open leaf and over the ramps, two abreast. Nobody overtakes. Once
  * past `behind`, which is out of the picture, they go round to the back of the line. */
 welcome(dt:number,j:CableJob,behind:number){
  if(!this.guests.length){const tops=[0xc2452d,0x2b8f86,0xe0b23c,0x6b4fa3,0xd96f94,0x477d96,0x8a9a3b,0xb05c2e];for(let k=0;k<WALKERS;k+=2){const t=dress(makeMojoCrew('performer',2),[tops[k],tops[k+1]],[0x283446,0x3a2e2a]);this.troupes.push(t);t.actors.forEach((actor,i)=>{const n=k+i,lane=n%2;this.root.add(actor.root);this.guests.push({actor,x:FRONT+(n>>1)*APART+lane*.8,z:LANES[lane],lane,pace:1.12+lane*.05});});}}
  for(const g of this.guests){g.x-=g.pace*dt;if(g.x<behind)g.x=Math.max(BACK,...this.guests.filter(o=>o.lane===g.lane).map(o=>o.x+APART));g.actor.root.position.set(g.x,groundAt(g.x,g.z,j.s.pieces),g.z);g.actor.root.rotation.y=-Math.PI/2;this.gait.pose(g.actor);}
 }
 clear(){for(const t of this.troupes)t.dispose();this.troupes=[];this.guests.length=0;}
 dispose(){this.clear();this.people.dispose();this.crew.dispose();this.gateman.dispose();this.root.removeFromParent();}
}
