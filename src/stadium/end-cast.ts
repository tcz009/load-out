import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import {V} from '../changeover/changeover-venue';
import type {StageWalk} from '../changeover/stage-walk';
import {Squad} from '../nye/crew-instancing';
import {armsFor,type Sign} from '../plant/banksman';
import {F25,axle,wrapAngle} from '../plant/forklift-motion';
import {CrewForkDriver} from '../plant/f25-seated-operator';
import type {ManualForklift} from '../plant/manual-forklift';
import {Many,bake,colourOf,slab} from '../render/baked';
import {TIME,type EndJob,type Pair} from './end-job';
import type {AudioEngine} from '../game/audio';
import {CrewCast} from '../render/crew-cast';
import type {CrewSkinId,CrewTemplate} from '../render/crew-skin';
import {BASE,BLOCK_LOADS,CARGO,LORRY,PIECES,STILLAGES,TALL,blockSpot,stackSpot,standSpot,topOf,type Kind} from './end-plan';
import type {EndStock,EndVenue} from './end-venue';
/** The people, the other forklifts, and every piece there is: on the stand, in
 * two pairs of hands, on a stillage, or away. Drawn from the job's own counts. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
/** Half as long and as deep as the piece is where hands go on it, and how high that is off its bottom. */
const GRIP:Readonly<Record<Kind,{x:number;z:number;y:number;wide:number}>>={seats:{x:.95,z:.24,y:.45,wide:.15},decks:{x:1,z:.5,y:.07,wide:.25},frame:{x:1.01,z:.05,y:.08,wide:.11}};
/** Both firms' machines: ours in the same paint as the player's, theirs in two of their own. */
const PAINT=[0xffc000,0xffc000,0x2f7fd6,0x2f7fd6,0x36a36a],SHIRT=[0xe4d03b,0xe4d03b,0xff7a2f,0xff7a2f,0xff7a2f];
const FOLD_LEG=.045;
/** Who is who on foot: the player and their mate, the other pair as they stand in the job, and whoever is at the lorry. */
export const CREW:readonly CrewSkinId[]=['terry','jake','lee','rosa','colin'];
/** And at the wheel, one for each of the other machines: our two, then the other firm's. The player's own is Terry's. Nobody is there twice. */
export const WHEEL:readonly CrewSkinId[]=['rigger','maya','sam','dj','medic'];
export type Crew=readonly (CrewTemplate|null)[];
export class EndCast{
 readonly root=new T.Group();private gait=new CrewWalk();private crews:ReturnType<typeof makeMojoCrew>[]=[];private actors:CrewActor[]=[];private squad:Squad|null=null;private skins:CrewCast;/** the mate is off with the bin, and is posed by that */rolling=false;private smooth=new Map<CrewActor,{g:number;l:number;n:number}>();private all:Many[]=[];private mats:T.Material[]=[];
 private many:Record<'seats'|'far'|'decks'|'frame'|'leg'|'stillage'|'strap'|'body'|'paint'|'shirt'|'front'|'rear'|'mast'|'rails'|'carriage'|'head'|'plain'|'wheel'|'lever',Many>;/** the approved people sat in the other machines, and how high each one's forks were */private drivers:(CrewForkDriver|null)[]=[];private forks:number[]=[];private mast=V();private neck=V();private rim=V();private stick=V();private wheels:{at:T.Vector3;rear:boolean}[]=[];
 private m=new T.Matrix4();private n=new T.Matrix4();private o=new T.Matrix4();private q=new T.Quaternion();private e=new T.Euler();private p=V();private s=V(1,1,1);private yaws:number[]=[];
 private shown:Sign|null=null;private arms=0;private pointing=1;private hands=[V(),V()];private waved:'come'|'stop'|null=null;
 constructor(scene:T.Object3D,stock:EndStock,private venue:EndVenue,fork:ManualForklift,people:number,audio:AudioEngine,crew:Crew,wheel:Crew=[]){
  scene.add(this.root);for(let i=0;i<people;i+=2)this.crews.push(makeMojoCrew('crew',Math.min(2,people-i) as 1|2));this.actors=this.crews.flatMap(c=>c.actors);for(const a of this.actors)this.root.add(a.root);
  // Anybody whose 3D body could not be had stays the plain figure, all of those drawn together.
  const plain=this.actors.filter((_,i)=>!crew[i]);if(plain.length){this.squad=new Squad(plain);this.root.add(this.squad.group);for(const a of plain)a.root.traverse(o=>o.layers.disable(0));}
  this.skins=new CrewCast(audio);this.actors.forEach((a,i)=>{if(crew[i])this.skins.add(CREW[i],a,crew[i],i*7+3);});
  const mat=(roughness:number,metalness=0)=>{const m=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness});this.mats.push(m);return m;},kit=mat(.6,.1),satin=mat(.42,.12),make=(g:T.BufferGeometry,n:number,m=kit,shadow=true)=>{const k=new Many(this.root,g,m,n,shadow);this.all.push(k);return k;};
  // Three of the approved seats side by side on one bar: what two people lift.
  const row=new T.Group();for(const x of [-.66,0,.66])row.add(stock.put('seat',x,0,0,Math.PI));const bank=bake(row,{extra:[slab(1.94,.05,.05,0,.1,.12,0x8a969e)]}),far:T.BufferGeometry[]=[slab(1.94,.05,.05,0,.1,.12,0x8a969e)];
  for(const x of [-.66,0,.66])far.push(slab(.54,.09,.44,x,.46,-.04,0xc23a35),slab(.54,.5,.08,x,.73,.2,0xa92f2b),slab(.05,.45,.07,x-.24,.22,.05,0x202a34),slab(.05,.45,.07,x+.24,.22,.05,0x202a34));
  const low=bake(new T.Group().add(new T.Mesh(new T.BoxGeometry(1e-3,1e-3,1e-3),new T.MeshStandardMaterial())),{extra:far});for(const g of far)g.dispose();
  // The approved seat stillage without the seats, cut to two metres. From the model as it came: joined up, the seats cannot be told from the frame.
  const still=new T.Group(),b=new T.Box3(),size=V(),whole=stock.art.stillage.clone(true),mid=b.setFromObject(whole).getCenter(V());whole.position.sub(V(mid.x,b.min.y,mid.z));still.add(whole);still.updateWorldMatrix(true,true);const only=(m:T.Mesh)=>{b.setFromObject(m).getSize(size);return !!(m.material as T.MeshStandardMaterial).map||Math.max(size.x,size.y,size.z)>1.05;},frame=bake(still,{pick:only});frame.scale(CARGO.hx/1.425,1,CARGO.hz/1.875);
  const tube=stock.take('tube'),steel=0x9aa6ad,leg=[-1,1].flatMap(z=>[slab(FOLD_LEG,1,FOLD_LEG,0,-.5,z*.15,steel)]).concat(slab(FOLD_LEG*.9,FOLD_LEG*.9,.3,0,-.06,0,steel));
  const legs=bake(new T.Group().add(new T.Mesh(new T.BoxGeometry(1e-3,1e-3,1e-3),new T.MeshStandardMaterial())),{extra:leg});for(const g of leg)g.dispose();
  // The same machine as the player's, driver and all, in the pieces that move.
  const name=(k:string)=>{const o=fork.root.getObjectByName(k);if(!o)throw Error('The forklift has no '+k);return o;};fork.sync({x:0,z:0,heading:0,speed:0,steer:0,roll:0,fork:F25.restTop,tilt:0,shift:0});fork.root.updateMatrixWorld(true);
  const wheel_=['FrontL','FrontR','BackL','BackR'].map(k=>name('Wheel_'+k)),mast=name('MastTilt'),rails=name('SlideRails'),carriage=name('Carriage'),head=name('F25_operator_head'),sat=name('F25_seated_game_operator'),hand=name('F25_game_wheel'),lever=name('F25_game_lift'),stop=new Set<T.Object3D>([...wheel_,mast,rails,carriage,sat,hand,lever]),yellow=(m:T.Mesh)=>(m.material as T.Material).name==='paint',shirt=(m:T.Mesh)=>colourOf(m).getHex()===0xe4d03b,grey=(m:T.Mesh)=>{return !yellow(m);};
  hand.getWorldPosition(this.rim);lever.getWorldPosition(this.stick);mast.getWorldPosition(this.mast);head.getWorldPosition(this.neck);this.wheels=wheel_.map((w,i)=>({at:w.getWorldPosition(V()),rear:i>1}));
  this.many={seats:make(bank,18,kit,false),far:make(low,18+BLOCK_LOADS*3+4),decks:make(bake(stock.take('deck')),18),frame:make(bake(tube),12),leg:make(legs,24),stillage:make(frame,STILLAGES.length+BLOCK_LOADS+4),strap:make(new T.BoxGeometry(1,1,1),STILLAGES.length*6,new T.MeshStandardMaterial({color:0xf08a1d,roughness:.8}),false),
   body:make(bake(fork.root,{stop,pick:m=>!yellow(m)}),5,satin),paint:make(bake(fork.root,{stop,pick:yellow,white:true}),5,satin),shirt:make(bake(sat,{stop:new Set([head]),pick:shirt,white:true,frame:fork.root}),5),plain:make(bake(sat,{stop:new Set([head]),pick:m=>!shirt(m),frame:fork.root}),5),wheel:make(bake(hand),5,satin,false),lever:make(bake(lever),5,satin,false),front:make(bake(wheel_[0],{pick:grey}),10,satin,false),rear:make(bake(wheel_[2],{pick:grey}),10,satin,false),mast:make(bake(mast,{stop}),5,satin),rails:make(bake(rails,{stop,frame:mast}),5,satin,false),carriage:make(bake(carriage,{frame:mast}),5,satin),head:make(bake(head),5,kit,false)};
  this.mats.push(this.many.strap.mesh.material as T.Material);
  // The approved people, in the seats. Anybody whose 3D body could not be had leaves the plain driver there.
  this.drivers=WHEEL.map((id,i)=>{const m=wheel[i];if(!m)return null;const d=new CrewForkDriver(id,m);this.root.add(d.root);return d;});if(crew[0])fork.wear('terry',crew[0]);
  // Seats close up are the real model; their shadows, and the ones far off, are the plain one.
  const shade=new Many(this.root,low.clone(),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),18);this.shade=shade;this.all.push(shade);this.mats.push(shade.mesh.material as T.Material);
 }
 private shade:Many;
 private at(x:number,y:number,z:number,yaw=0,sy=1,out=this.m){return out.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e.set(0,yaw,0)),this.s.set(1,sy,1));}
 private piece(kind:Kind,x:number,y:number,z:number,yaw:number,/** 0 legs down, 1 folded away */fold:number,row:number,near:boolean){
  this.at(x,y,z,yaw);if(kind==='seats'){(near?this.many.seats:this.many.far).put(this.m);if(near)this.shade.put(this.m);return;}if(kind==='decks'){this.many.decks.put(this.m);return;}
  this.many.frame.put(this.m);const long=topOf(row)-.155-.147;for(const s of [-1,1])this.many.leg.put(this.o.copy(this.m).multiply(this.n.compose(this.p.set(s*.82,.012,0),this.q.setFromEuler(this.e.set(0,0,-s*fold*(Math.PI/2-.03))),this.s.set(1,long,1))));
 }
 private kit(j:EndJob,eye:T.Vector3){
  const s=j.s,shift=j.away*46,near=(x:number,z:number)=>Math.hypot(x-eye.x,z-eye.z)<17;
  s.stand.forEach((on,i)=>{if(!on)return;const c=standSpot(PIECES[i]);this.piece(PIECES[i].kind,c.x,c.y,c.z,0,0,PIECES[i].row,near(c.x,c.z));});
  for(const p of j.pairs)if(p.piece>=0&&['take','carry','put'].includes(p.job))this.piece(PIECES[p.piece].kind,p.c.x,p.y,p.c.z,0,p.job==='take'?ease((p.t/TIME.take-.12)/.4):1,PIECES[p.piece].row,near(p.c.x,p.c.z));
  for(const l of s.stillages){
   if(l.at==='gone')continue;const x=l.x+(l.at==='lorry'?shift:0);if(l.at==='lorry'&&j.away>=1)continue;this.many.stillage.put(this.at(x,l.y,l.z,l.yaw));const c=Math.cos(l.yaw),n=Math.sin(l.yaw);
   l.pieces.forEach((i,k)=>{const o=stackSpot(l.kind,k);this.piece(l.kind,x+o.z*n,l.y+o.y,l.z+o.z*c,l.yaw,1,PIECES[i].row,near(x,l.z));});
   if(l.strapped)this.strap(x,l.y,l.z,l.yaw,TALL[l.kind](l.pieces.length),l.kind);
  }
  s.block.forEach((on,i)=>{if(!on)return;const b=blockSpot(i);this.load(b.x,0,b.z,0);});
  for(const k of j.machines)if(k.job==='block'&&k.motion.carrying){const l=k.motion.carried();this.load(l.x,l.y,l.z,l.yaw);}
 }
 /** One of the other firm's: a layer of seats on the same stillage. */
 private load(x:number,y:number,z:number,yaw:number){this.many.stillage.put(this.at(x,y,z,yaw));const c=Math.cos(yaw),n=Math.sin(yaw);for(let k=0;k<3;k++){const o=stackSpot('seats',k);this.many.far.put(this.at(x+o.z*n,y+o.y,z+o.z*c,yaw));}}
 private strap(x:number,y:number,z:number,yaw:number,tall:number,kind:Kind){
  const half=kind==='decks'?.53:kind==='frame'?.72:.845,base=this.at(x,y,z,yaw,1,this.o),one=(dx:number,dy:number,dz:number,sy:number,sz:number)=>this.many.strap.put(this.m.copy(base).multiply(this.n.compose(this.p.set(dx,dy,dz),this.q.identity(),this.s.set(.055,sy,sz))));
  for(const dx of [-.55,.55]){one(dx,tall+.006,0,.012,half*2+.02);for(const k of [-1,1])one(dx,(tall+BASE-.03)/2,k*(half+.006),tall-BASE+.05,.012);}
 }
 private fleet(dt:number,j:EndJob){
  j.machines.forEach((k,i)=>{
   const d=this.drivers[i];if(d)d.root.visible=k.job!=='away';if(k.job==='away')return;const p=k.motion.pose,base=new T.Matrix4().makeRotationY(p.heading).setPosition(p.x,0,p.z),paint=new T.Color(PAINT[i%PAINT.length]),shirt=new T.Color(SHIRT[i%SHIRT.length]),M=this.many;
   M.body.put(base);M.paint.put(base,paint);if(!d){M.plain.put(base);M.shirt.put(base,shirt);}
   for(const w of this.wheels)(w.rear?M.rear:M.front).put(this.m.copy(base).multiply(this.n.compose(w.at,this.q.setFromEuler(this.e.set(p.roll*(w.rear?1.11:1),w.rear?p.steer*F25.maxSteer:0,0,'YXZ')),this.s.set(1,1,1))));this.e.order='XYZ';
   const tilt=this.o.copy(base).multiply(this.n.compose(this.mast,this.q.setFromEuler(this.e.set(-p.tilt,0,0)),this.s.set(1,1,1))),off=p.fork-F25.restTop,rail=Math.max(0,off)/2;M.mast.put(tilt);M.rails.put(this.m.copy(tilt).multiply(this.n.makeTranslation(0,rail,0)));M.carriage.put(this.m.copy(tilt).multiply(this.n.makeTranslation(p.shift,off,0)));
   const up=p.fork-(this.forks[i]??p.fork);this.forks[i]=p.fork;
   if(d){d.root.position.set(p.x,0,p.z);d.root.rotation.y=p.heading;d.update({steer:p.steer,speed:p.speed,lift:Math.abs(up)<dt*.02?0:Math.sign(up)},dt);const J=d.joints;M.wheel.put(this.m.compose(J.wheel.position,J.wheel.quaternion,this.s.set(1,1,1)).premultiply(base));M.lever.put(this.m.compose(J.lift.position,J.lift.quaternion,this.s.set(1,1,1)).premultiply(base));return;}
   M.wheel.put(this.n.makeTranslation(this.rim).premultiply(base));M.lever.put(this.n.makeTranslation(this.stick).premultiply(base));
   // They look the way they are going, round over the shoulder in reverse.
   const want=p.speed<-.12?-1.15:-.4*p.steer,yaw=this.yaws[i]=(this.yaws[i]??0)+(want-(this.yaws[i]??0))*Math.min(1,dt*5);M.head.put(this.m.copy(base).multiply(this.n.compose(this.neck,this.q.setFromEuler(this.e.set(0,yaw,0)),this.s.set(1,1,1))));
  });
 }
 private hold(dt:number,a:CrewActor,points:T.Vector3[]|null,low:number,lean:number){
  const s=this.smooth.get(a)??{g:0,l:0,n:0};this.smooth.set(a,s);s.g+=((points?1:0)-s.g)*Math.min(1,dt*9);s.l+=(low-s.l)*Math.min(1,dt*8);s.n+=(lean-s.n)*Math.min(1,dt*6);a.root.updateMatrixWorld();if(points)this.gait.pose(a,s.l,s.g,1,wrists(a,points),s.n);else this.gait.pose(a,s.l,0,1,undefined,s.n);
 }
 /** Both hands on the nearest edge of the piece, bending as low as it is. */
 private grip(dt:number,a:CrewActor,w:StageWalk,p:Pair){
  const g=GRIP[PIECES[p.piece].kind],x=clamp(w.x-p.c.x,-g.x,g.x),z=clamp(w.z-p.c.z,-g.z,g.z),dx=w.x-p.c.x-x,dz=w.z-p.c.z-z,d=Math.hypot(dx,dz)||1,y=p.y+g.y,low=clamp((.86-y)/.62,0,1);
  this.hold(dt,a,[-1,1].map(s=>V(p.c.x+x-dz/d*s*g.wide,y,p.c.z+z+dx/d*s*g.wide)),2*low,.04+.24*low);
 }
 private person(dt:number,a:CrewActor,w:StageWalk,p:Pair|null,i:number,j:EndJob,time:number){
  a.root.position.set(w.x,0,w.z);a.root.rotation.y=w.heading;if(!p||p.job==='idle'||p.job==='fetch'||p.job==='clear'){this.hold(dt,a,null,0,0);return;}
  if(p.job==='strap'){const l=j.s.stillages[p.to],e=w.x>l.x?1:-1,top=TALL[l.kind](l.pieces.length),y=clamp(top*.62,.5,1.05)+(i?0:.09*Math.sin(p.t*7)),low=clamp((.86-y)/.62,0,1);this.hold(dt,a,[-1,1].map(s=>V(l.x+e*1.07,y+(i?0:.03*s),w.z+s*.13)),2*low,.06+.2*low);return;}
  this.grip(dt,a,w,p);void time;
 }
 /** Arms out for the driver, from one clear shape to the next. */
 private sign(dt:number,a:CrewActor,want:Sign|null,time:number,heading:number){
  if(want!==this.shown&&(want||(this.arms-=dt*6)<=0)){const from=this.shown;this.shown=want;this.arms=Math.max(0,this.arms);if(want&&!from)armsFor(want,time,this.pointing).forEach((h,i)=>this.hands[i].set(...h));if(want==='left'||want==='right'){const l=want==='left'?1:-1;this.pointing=l*Math.cos(heading-a.root.rotation.y)>0?1:-1;}}
  else if(want===this.shown)this.arms=clamp(this.arms+(want?dt*5:-dt*5),0,1);
  if(this.shown)armsFor(this.shown,time,this.pointing).forEach((h,i)=>this.hands[i].lerp(V(...h),Math.min(1,dt*11)));this.gait.pose(a,0,this.arms,1,this.arms>.01?this.hands:undefined,0);
 }
 step(dt:number,j:EndJob,time:number,sign:Sign|null,eye:T.Vector3){
  this.gait.dt=dt;for(const m of this.all)m.start();this.kit(j,eye);this.fleet(dt,j);for(const m of this.all)m.done();
  let n=0;for(const [k,p] of j.pairs.entries())for(const [i,w] of p.who.entries()){const a=this.actors[n++];if(!k&&!i)a.root.visible=!j.s.aboard;if(!k&&i&&this.rolling)continue;
   if(!k&&i&&j.s.aboard&&(sign||this.arms>0||this.shown)){a.root.position.set(w.x,0,w.z);a.root.rotation.y=w.heading;this.sign(dt,a,sign,time,j.motion.pose.heading);continue;}this.person(dt,a,w,p,i,j,time);}
  // Whoever is at the lorry faces the one coming on to it, and waves them in or stops them.
  const a=this.actors[n],w=j.loader,on=[j.motion,...j.machines.filter(m=>m.job==='out').map(m=>m.motion)].find(m=>{const q=axle(m.pose);return m.carrying&&q.x>LORRY.x-6&&q.z<LORRY.z+7&&Math.abs(wrapAngle(m.pose.heading-Math.PI))<.6;});
  a.root.position.set(w.x,0,w.z);const to=on?Math.atan2(on.pose.x-w.x,on.pose.z-w.z):Math.PI/2,turn=wrapAngle(to-w.heading);w.heading=wrapAngle(w.heading+clamp(turn,-dt*2.6,dt*2.6)*Math.min(1,Math.abs(turn)*3));a.root.rotation.y=w.heading;
  this.waved=on?axle(on.pose).z-F25.frontAxle<LORRY.z+CARGO.hz+1.2||Math.abs(on.pose.speed)<.05&&on.pose.fork<1?'stop':'come':null;const h=this.waved?armsFor(this.waved,time):null,s=this.smooth.get(a)??{g:0,l:0,n:0};this.smooth.set(a,s);s.g+=((h?1:0)-s.g)*Math.min(1,dt*5);this.gait.pose(a,0,s.g,1,s.g>.01?(h??armsFor('come',time)).map(q=>V(...q)):undefined,0);
  this.venue.move(j.away);
 }
 /** The bodies, once everybody is where they should be. */
 dress(dt:number,camera:T.PerspectiveCamera,dots:number){this.squad?.update();this.skins.update(dt,camera,dots);}
 skin(who:CrewSkinId){return this.skins.skin(who);}
 feel(who:CrewSkinId,mood:Parameters<CrewCast['feel']>[1]){this.skins.feel(who,mood);}
 /** The person the player is, for the camera and the tests. */
 get me(){return this.actors[0];}get mate(){return this.actors[1];}
 /** Boots and wrists in the world, for measuring that they stay where they should. */
 limbs(i:number){const a=this.actors[i];a.root.updateMatrixWorld(true);return {boots:a.boots.map(b=>b.getWorldPosition(V())),hands:a.hands.map(b=>b.getWorldPosition(V()))};}
 /** Whoever is at the wheel of one of the other machines. */
 driver(i:number){return this.drivers[i]??null;}
 dispose(){for(const d of this.drivers)d?.dispose();for(const m of this.all)m.dispose();for(const m of this.mats)m.dispose();this.skins.dispose();for(const c of this.crews)c.dispose();this.root.removeFromParent();}
}
