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
import {Eased,LANES,STACK,TRUNK,reachTime} from './cable-plan';
import type {CableJob,Piece} from './cable-job';
import {groundAt,type CableProps} from './cable-props';
/** The two on the job in hi-vis, and the first of the public through the gates. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),smooth=(a:number,b:number,v:number)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u);};
type Guest={actor:CrewActor;x:number;z:number;lane:number;pace:number};
/** Who is on it: the player, the mate, and whoever opens the gate to the public at the end. Nobody is there twice. */
export const WHO={me:'jake',mate:'terry',gate:'lee'} as const satisfies Record<string,CrewSkinId>;
/** The public: how many are walking, how far apart in a lane, and where a lane starts from, well back among the others. */
/** Seconds for hands to go from one thing to the next. */
const ACROSS=.3;
const WALKERS=8,APART=1.9,FRONT=11.2,BACK=27;
export class CableCast{
 readonly root=new T.Group();readonly gait=new CrewWalk();private crew=makeMojoCrew('crew',2);readonly people:CrewCast;/** whoever opens the gate */readonly gateman=makeMojoCrew('performer',1);private troupes:ReturnType<typeof makeMojoCrew>[]=[];readonly guests:Guest[]=[];private holds=new WeakMap<CrewActor,{grip:Eased;low:Eased;lean:Eased;/** where their hands are, from where they stand */at:T.Vector3[]|null;/** and from one thing straight to the next they go across, not in a jump */aim:T.Vector3[];off:T.Vector3[];left:number}>();private pay=0;
 constructor(scene:T.Object3D,audio:AudioEngine,models:{me:CrewTemplate|null;mate:CrewTemplate|null}){scene.add(this.root);if(!models.me&&!models.mate)oneBody(this.crew);for(const a of [...this.crew.actors,...this.gateman.actors])this.root.add(a.root);this.gateman.actors[0].root.visible=false;this.people=new CrewCast(audio);this.people.add(WHO.me,this.player,models.me,11);this.people.add(WHO.mate,this.mate,models.mate,29);}
 /** Lee, once their body has come. */
 gate(model:CrewTemplate|null){this.people.add(WHO.gate,this.gateman.actors[0],model,47);}
 get player(){return this.crew.actors[0];}get mate(){return this.crew.actors[1];}
 /** Hands on these, or off. The body comes down with the hands and up with them, at the pace of a person; what they last had hold of, they let go of where it was. */
 private hold(dt:number,a:CrewActor,points:readonly T.Vector3[]|null,low:number,lean:number,/** right hand first, whichever way round they are: one behind the other along a cable, left and right would keep changing places */inOrder=false,/** how fast the knees go */knees=1.25){
  let h=this.holds.get(a);if(!h)this.holds.set(a,h={grip:new Eased(),low:new Eased(),lean:new Eased(),at:null,aim:[V(),V()],off:[V(),V()],left:0});a.root.updateMatrixWorld();
  if(points){const to=inOrder?points.map(p=>a.root.worldToLocal(p.clone())):wrists(a,points);if(h.at&&h.grip.now>.05&&to.some((p,i)=>p.distanceTo(h.aim[i])>.09)){to.forEach((p,i)=>h.off[i].copy(h.at![i]).sub(p));h.left=1;}h.aim=to.map(p=>p.clone());h.left=Math.max(0,h.left-dt/ACROSS);const k=smooth(0,1,h.left);h.at=to.map((p,i)=>p.addScaledVector(h.off[i],k));}
  const y=h.at?Math.min(h.at[0].y,h.at[1].y):1,g=h.grip.to(points?1:0,dt,.1,1/(reachTime(y)*(points?1:1.4))),l=h.low.to(low,dt,.2,knees),n=h.lean.to(lean,dt);this.gait.pose(a,l,g>.004?g:0,1,g>.004&&h.at?h.at:undefined,n);
 }
 private stand(a:CrewActor,p:{x:number;z:number;heading:number},pieces:readonly Piece[]){a.root.position.set(p.x,groundAt(p.x,p.z,pieces),p.z);a.root.rotation.y=p.heading;}
 private along(p:T.Vector3,i:number,props:CableProps){const a=props.onPiece(i,0,0,0),b=props.onPiece(i,1,0,0).sub(a);return Math.abs(b.y)>.1?0:p.clone().sub(a).dot(b);}
 private was=new Map<CrewActor,{y:number;by:number}>();
 /** How fast the ramp in their hands is going down, metres a second. */
 private sinking(a:CrewActor,y:number,dt:number){const w=this.was.get(a)??{y,by:0};if(dt>0){const v=(w.y-y)/dt;w.by=Math.abs(v)<2?w.by+(v-w.by)*Math.min(1,dt*20):0;w.y=y;}this.was.set(a,w);return w.by;}
 /** Both hands under the edge of a ramp piece that is nearest the person. */
 private under(a:CrewActor,i:number,props:CableProps,off=0){const n=props.onPiece(i,0,.05,.24),f=props.onPiece(i,0,.05,-.24),p=a.root.position,s=n.distanceTo(p)<f.distanceTo(p)?1:-1,/* Off its middle a little, if that is where they are. */c=off&&Math.max(-off,Math.min(off,this.along(p,i,props)));return [-.34,.34].map(x=>props.onPiece(i,x+c,.05,s*.27));}
 /** The mate's hands on the ramp they steady: where they first took hold of it, they stay. */
 private kept:{piece:number;at:T.Vector3[]}|null=null;
 private steady(i:number,props:CableProps){if(this.kept?.piece!==i)this.kept={piece:i,at:this.under(this.mate,i,props,.14)};return this.kept.at;}
 step(dt:number,j:CableJob,props:CableProps,calm:boolean,camera?:T.PerspectiveCamera,dots=0){
  this.gait.dt=dt;const s=j.s,me=this.player,mate=this.mate,m=j.mate,w=m.walk,near=(p:T.Vector3,o:{x:number;z:number},r:number)=>Math.hypot(p.x-o.x,p.z-o.z)<r;this.stand(me,j.me,s.pieces);this.stand(mate,w,s.pieces);mate.root.visible=j.booked>1;
  const carry=(a:CrewActor,i:number)=>{const now=props.pieceY(i),/* Going down, the knees and the back are a moment ahead of the hands: following them, the arms came up short. */y=now-.15*Math.max(0,this.sinking(a,now,dt)),low=1.8*(1-smooth(.12,.92,y))+/* The knees go as it starts down, not after it. */(s.pieces[i].at==='slide'?.45*smooth(.15,.6,y):0);this.hold(dt,a,this.under(a,i,props),low,.05+.21*(1-smooth(.1,.92,y)),false,2.6);};
  // ---- the player
  {const k=this.people.skin(WHO.me);if(k)k.wheels=j.mode==='push'&&j.grip;}
  if(j.mode==='push'){const p=j.pose,t=j.trunk?.speed??0,e=(x:number)=>{const q=at(p,x,-TRUNK.hz);/* Heels of the hands on the end of the lid, where a flight case is pushed from: its handles are for lifting. */return V(q.x,TRUNK.top+.04,q.z);};this.hold(dt,me,j.grip?[e(PUSHER.x*.5+.13),e(PUSHER.x*.5-.13)]:null,.12,j.grip?.09+.1*clamp(t,0,1):0);}
  else if((j.mode==='carry'||j.mode==='slide')&&j.at>=0)carry(me,j.at);
  else if(j.onEnd){/* Down to the end of it, up with it over the shoulder, and down again to lay it on the ground. */const k=j.line!.strain,y=Math.min(props.grip[0].y,props.grip[1].y),/* Knees first, and the end goes down with them. */low=j.mode==='tidy'?2.6:1-smooth(.1,.9,y);this.hold(dt,me,props.grip,Math.max(.1+.3*k,.95*low),Math.max(.05+.2*k,.05+.21*low),true,j.mode==='tidy'?3:1.25);}
  else if(j.mode==='guide'||j.bending){const b=j.bending,c=s.pieces[b?.piece??j.at],x=b?.x??c.x+j.aside;this.hold(dt,me,[props.cableAt(x,c.z-.2),props.cableAt(x,c.z+.2)],1.4,.42,false,1.6);}
  else if(j.mode==='lid'){this.hold(dt,me,[props.lidEdge(j.at,-1),props.lidEdge(j.at,1)],/* Over it while it is still up, and down with it. */.95-.45*s.pieces[j.at].open,.28);}
  else if(j.reaching>=0)carry(me,j.reaching);
  else this.hold(dt,me,null,j.working&&j.me.arrived?.5:0,0);
  // ---- the feeder
  if(m.piece>=0)carry(mate,m.piece);
  else if(m.job==='push'){const p=j.pose,q=at({x:0,z:0,heading:-p.heading},w.x-p.x,w.z-p.z),by=Math.abs(q.x+PUSHER.x)<.16&&Math.abs(q.z+TRUNK.hz+PUSHER.behind)<.16,e=(x:number)=>{const c=at(p,x,-TRUNK.hz);return V(c.x,TRUNK.top+.04,c.z);};this.hold(dt,mate,by?[e(-PUSHER.x*.5+.13),e(-PUSHER.x*.5-.13)]:null,.12,by?.09+.1*clamp(j.trunk?.speed??0,0,1):0);}
  else if(m.job==='feed'){const by=m.walk.facing&&!m.walk.busy,lid=s.lid<1;this.pay+=dt*(j.line?.feed??0);if(m.feeding)this.hold(dt,mate,props.fed,.16+.1*Math.sin(this.pay*2.4),.13);else if(lid&&by){const p=j.pose,f=j.feed!,u=s.lid*s.lid*(3-2*s.lid)*1.68,r=TRUNK.hx*2,x=-f.side*TRUNK.hx+f.side*Math.cos(u)*r,y=TRUNK.top+Math.sin(u)*r,c=(z:number)=>{const q=at(p,x,f.end*z);return V(q.x,y,q.z);};this.hold(dt,mate,/* Past here the lid goes over by itself: further than the arms are long. */u<1.1?[c(.56),c(.36)]:null,.05,.1);}else this.hold(dt,mate,by&&j.line&&s.cable!=='down'?props.fed:null,.08,.06);}
  else if(m.job==='hold'){/* Down on the far side, by the ramp next to the one being closed. Its lid is still up: both hands on the edge of that, and their head well over it. At the last one the lid is shut, so they have the ramp itself. */const i=s.pieces.reduce((k,p,n)=>p.at==='laid'&&Math.abs(p.z-w.z)<(k<0?.7:Math.abs(s.pieces[k].z-w.z))?n:k,-1);this.hold(dt,mate,m.low>.3&&!w.busy&&w.facing&&i>=0?s.pieces[i].shut?this.steady(i,props):[props.lidEdge(i,1),props.lidEdge(i,-1)]:(this.kept=null),m.low*.5,.16*m.low);}
  else if(m.job==='fetch'&&m.low>.3&&near(mate.root.position,STACK,1.4))carry(mate,Math.max(0,s.pieces.reduce((k,p,i)=>p.at==='stack'?i:k,-1)));
  else this.hold(dt,mate,null,m.low*.8,.18*m.low);
  this.people.update(dt,camera,dots);void calm;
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
