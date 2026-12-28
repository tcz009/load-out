import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {at} from '../plant/forklift-motion';
import {welded} from '../render/scene-performance';
import {BOX,CASES,DECK,ITEM_SIZE,KIT_CASES,PIECES,STEPS,STEPS_AWAY,STEPS_WAIT,allRisers,skirtEnd,stepsSpot,type ItemKind,type RiserPlan,type SocketId} from './changeover-plan';
import {itemsOf,oldStepsSpot,pieceSpot,shiftOf,stepsRiser,type ChangeSave} from './changeover-state';
import type {RiserPose} from './riser-motion';
import {SOCKETS} from './changeover-plan';
import {Stock,V,socketSpot} from './changeover-venue';
/** Everything in this job that is carried, plugged or pushed. Things ease from
 * where they are to where the save says they are; nothing jumps or appears. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const ease=(dt:number,rate:number)=>1-Math.exp(-dt*rate);
type Loose={root:T.Group;to:T.Vector3;yaw:number;/** in its case; seconds since */gone:number;home:string};
/** How high things are carried, measured to their base. */
export const CARRY:Record<ItemKind,number>={mic:.22,wedge:.74,pedals:.92,keys:.2};
const LEAD=26;
/** A lead lying on the floor from one end to the other, with some slack in it. */
class Lead{
 readonly mesh:T.Mesh;private a=V(9);private b=V(9);constructor(parent:T.Object3D,color:number,readonly bow:number){this.mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color,roughness:.7}));this.mesh.frustumCulled=false;this.mesh.visible=false;parent.add(this.mesh);}
 set(a:T.Vector3,b:T.Vector3){
  this.mesh.visible=true;if(a.distanceToSquared(this.a)<1e-6&&b.distanceToSquared(this.b)<1e-6)return;this.a.copy(a);this.b.copy(b);const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,nx=-dz/l*this.bow,nz=dx/l*this.bow,floor=.018,run=[a.clone()];
  if(a.y>.1)run.push(V(a.x+dx*.03,a.y*.45,a.z+dz*.03));run.push(V(a.x+dx*.1+nx*.2,floor,a.z+dz*.1+nz*.2),V(a.x+dx*.35+nx,floor,a.z+dz*.35+nz),V(a.x+dx*.66-nx*.5,floor,a.z+dz*.66-nz*.5),V(a.x+dx*.92,floor,a.z+dz*.92));if(b.y>.1)run.push(V(a.x+dx*.985,b.y*.5,a.z+dz*.985));run.push(b.clone());
  this.mesh.geometry.dispose();this.mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(run,false,'centripetal'),LEAD,.013,5);
 }
 hide(){this.mesh.visible=false;}
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.removeFromParent();}
}
/** Four castors a deck, each its own swivel, wheel and brake, drawn three pieces a riser. */
class Castors{
 private spots:T.Vector3[]=[];private parts:T.InstancedMesh[]=[];private off:T.Vector3[]=[];private down:number[]=[];private m=new T.Matrix4();private b=new T.Matrix4();private q=new T.Quaternion();
 constructor(stock:Stock,id:'riser'|'cart',rows:readonly number[],into:T.Object3D){
  for(const z of rows)for(const e of CASTORS[id]){const l=stock.art[id].getObjectByName('Leg_'+e)!.position,c=stock.art[id].getObjectByName('Castor_'+e)!.position;this.spots.push(V(l.x+c.x,l.y+c.y,l.z+c.z+z));this.down.push(1);}
  for(const k of ['Castor','Wheel','Brake']){const p=stock.part(id,k+'_FL'),i=new T.InstancedMesh(p.geometry,p.material as T.Material,this.spots.length);i.castShadow=true;i.frustumCulled=false;into.add(i);this.parts.push(i);this.off.push(k==='Castor'?V():p.position.clone());}
 }
 /** `heading` and `yaw`: the way it is pushed and the way its art faces. */
 set(dt:number,yaw:number,heading:number,castor:number,roll:number,brakes:readonly boolean[]){
  this.spots.forEach((s,i)=>{const w=at({x:0,z:0,heading:yaw},s.x,s.z),l=at({x:0,z:0,heading:-heading},w.x,w.z),on=brakes[(l.z<0?0:2)+(l.x<0?1:0)];this.down[i]+=((on?1:0)-this.down[i])*ease(dt,14);
   this.b.makeRotationY(heading+castor-yaw+Math.PI).setPosition(s);this.parts[0].setMatrixAt(i,this.b);
   for(const k of [1,2]){this.q.setFromAxisAngle(X,k===1?-roll/.075:-.5*(1-this.down[i]));this.m.compose(this.off[k],this.q,ONE).premultiply(this.b);this.parts[k].setMatrixAt(i,this.m);}});for(const p of this.parts)p.instanceMatrix.needsUpdate=true;
 }
 dispose(){for(const p of this.parts)p.dispose();}
}
const X=V(1,0,0),ONE=V(1,1,1),CASTORS={riser:['BL','BR','FL','FR'],cart:['BL','BR','FL','FR','ML','MR']} as const;
class RiserView{
 readonly root=new T.Group();private castors:Castors|null=null;private skirt:T.Group|null=null;private roll:T.Group|null=null;private turned=0;private rolled=0;
 constructor(readonly plan:RiserPlan,stock:Stock,parent:T.Object3D){
  const still=new T.Group(),h=DECK.h,rows=plan.body.hx>1?[-DECK.d/2,DECK.d/2]:[0];this.root.add(still);
  if(plan.load!=='cart'){for(const z of rows){const g=stock.art.riser.clone(true);for(const o of [...['BL','BR','FL','FR'].map(e=>g.getObjectByName('Castor_'+e)!)])o.removeFromParent();g.position.z=z;g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});still.add(g);}this.castors=new Castors(stock,'riser',rows,this.root);}
  else{const g=stock.art.cart.clone(true);for(const e of CASTORS.cart)g.getObjectByName('Castor_'+e)!.removeFromParent();g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});still.add(g);g.updateMatrixWorld(true);
   // Big moving lights on the uprights, as in the kit's own sockets.
   for(let i=1;i<5;i++){const p=stock.art.cart.getObjectByName('Socket_Top_'+i)!.position;still.add(stock.put('mover',p.x,p.y,p.z,i%2?.25:-.25,1.25,1.25,1.25));}this.castors=new Castors(stock,'cart',[0],this.root);}
  // ---- what it carries, dressed before it ever moves
  const put=(...a:Parameters<Stock['put']>)=>still.add(stock.put(...a));
  if(plan.id==='old')void 0;
  else if(plan.load==='drums'){put('kit',0,h,.12);}
  else if(plan.load==='keys'){put('keystand',-.3,h,.12);put('keys',-.3,h+.86,.12);put('throne',-.3,h,-.38);put('combo',.75,h,-.22);put('pedals',.72,h,.36);}
  if(plan.skirt){this.skirt=new T.Group();const g=stock.art.skirt.clone(true);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.skirt.add(g);this.roll=stock.put('skirt-roll',0,0,0);this.roll.scale.set(.5,1,1);this.skirt.visible=this.roll.visible=false;this.root.add(this.skirt,this.roll);}
  welded(still);parent.add(this.root);
 }
 sync(dt:number,s:ChangeSave,pose:RiserPose|null){
  const n=s.risers[this.plan.id],yaw=n.heading+this.plan.turn;this.root.position.set(n.x,0,n.z);this.root.rotation.y=yaw;
  if(pose){this.turned=pose.castor;this.rolled=pose.roll;}this.castors?.set(dt,yaw,n.heading,this.turned,this.rolled,n.brakes);
 }
 /** Cloth along the crowd side, from the end already fixed to wherever the other end is held. */
 cloth(s:ChangeSave,hand:T.Vector3|null){
  const k=this.skirt,roll=this.roll;if(!k||!roll)return;const n=s.risers[this.plan.id],w=DECK.w,z=this.plan.body.hx;k.visible=n.skirt>0;roll.visible=n.skirt===1;if(!k.visible)return;if(n.skirt===2){k.position.set(0,0,z);k.scale.set(1,1,1);return;}
  // What is left on the roll goes along with the hands; the rest hangs from the end already fixed.
  const first=s.hold?.id.endsWith(':1')?-1:1,l=hand?this.root.worldToLocal(hand.clone()):V(first*w/2,.9,z),x0=first*w/2,x1=clamp(l.x,-w/2,w/2),wide=Math.max(.1,Math.abs(x1-x0));k.scale.set(wide/w,1,1);k.position.set((x0+x1)/2,0,z);roll.position.set(l.x,.8,Math.max(z+.08,l.z));roll.rotation.y=Math.PI/2;
 }
 dispose(){this.castors?.dispose();this.root.traverse(o=>{if(o instanceof T.Mesh&&o.name==='Welded scenery'){o.geometry.dispose();(o.material as T.Material).dispose();}});this.root.removeFromParent();}
}
export class ChangeProps{
 readonly root=new T.Group();private loose=new Map<string,Loose>();private leads=new Map<string,Lead>();private risers=new Map<string,RiserView>();private fresh=true;
 constructor(scene:T.Object3D,private stock:Stock){scene.add(this.root);}
 private thing(id:string,home:string,...parts:T.Group[]){const root=new T.Group();root.add(...parts);this.loose.set(id,{root,to:V(),yaw:0,gone:0,home});this.root.add(root);}
 layout(s:ChangeSave){
  this.clear();const p=shiftOf(s),k=this.stock;this.fresh=true;
  for(const {key,item:i} of itemsOf(p)){const parts=i.kind==='keys'?[k.put('keystand',0,0,0),k.put('keys',0,.86,0)]:[k.put(i.kind,0,0,0)];this.thing(key,'case:'+i.kind,...parts);this.leads.set(key,new Lead(this.root,key.startsWith('clear')?0x3d4650:0x24282e,.22+(key.length%3)*.12));}
  for(const r of allRisers(p))this.risers.set(r.id,new RiserView(r,k,this.root));
  if(p.risersOff.length)for(const q of PIECES)this.thing('piece:'+q.id,'kitcase:'+q.home,k.put(q.id,0,0,0));
  const steps=()=>k.put('steps',0,0,0);
  if(s.steps!=='none')this.thing('steps','',steps());if(s.oldSteps!=='none')this.thing('oldsteps','',steps());
 }
 /** Where a thing is drawn just now. */
 where(id:string){return this.loose.get(id)?.root.position??null;}
 /** `hands` is where the player holds things, in the world. */
 sync(dt:number,s:ChangeSave,hands:{x:number;z:number;heading:number},rolling:{id:string;pose:RiserPose}|null,wrist:T.Vector3):string|null{
  const p=shiftOf(s);let lid:string|null=null;const h=s.hold,face=hands.heading;
  if(h?.kind==='item'&&h.id.startsWith('clear'))lid='case:'+itemsOf(p).find(o=>o.key===h.id)!.item.kind;if(h?.kind==='piece')lid='kitcase:'+PIECES.find(q=>q.id===h.id)!.home;
  const go=(id:string,x:number,y:number,z:number,yaw:number,rate=13)=>{const l=this.loose.get(id);if(!l)return;l.gone=0;l.root.visible=true;l.to.set(x,y,z);l.yaw=yaw;const k=this.fresh?1:ease(dt,rate),r=l.root;r.position.lerp(l.to,k);const d=Math.atan2(Math.sin(yaw-r.rotation.y),Math.cos(yaw-r.rotation.y));r.rotation.y+=d*k;};
  const away=(id:string)=>{const l=this.loose.get(id);if(!l)return;if(this.fresh){l.gone=9;l.root.visible=false;return;}l.gone+=dt;const c=l.home.startsWith('kitcase')?KIT_CASES.find(q=>'kitcase:'+q.id===l.home)!:CASES.find(q=>'case:'+q.kind===l.home)!;l.root.position.lerp(V(c.x,-.1,c.z),ease(dt,7));l.root.scale.setScalar(Math.max(.35,1-l.gone*1.1));if(l.gone<.55)lid=l.home;else l.root.visible=false;};
  for(const [id,v] of this.risers)v.sync(dt,s,rolling?.id===id?rolling.pose:null),v.cloth(s,h?.kind==='skirt'&&h.id.startsWith(id+':')?wrist:null);
  for(const {key,item:i} of itemsOf(p)){const n=s.items[key];
   if(n.at==='case')away(key);else if(n.at==='hand')go(key,hands.x,CARRY[i.kind],hands.z,i.kind==='wedge'?face+Math.PI:face,16);else go(key,n.x,0,n.z,n.at==='wait'?0:i.yaw);
   const lead=this.leads.get(key)!,l=this.loose.get(key)!.root;
   if(n.lead&&(n.at==='stage'||n.at==='mark')){const from=V(l.position.x,Math.min(.9,ITEM_SIZE[i.kind].h*.5),l.position.z),end=n.lead==='hand'?wrist:socketSpot(SOCKETS.findIndex(q=>q.id===n.lead));lead.set(from,end);}else lead.hide();}
  if(s.oldSteps!=='none')for(const q of PIECES){const id='piece:'+q.id;if(s.cased.includes(q.id))away(id);else if(h?.kind==='piece'&&h.id===q.id)go(id,hands.x,.72,hands.z,face,16);else{const w=pieceSpot(s,q.id),r=s.risers[p.risersOff[0].id];go(id,w.x,DECK.h+w.y,w.z,r.heading+p.risersOff[0].turn,rolling?200:13);}}
  const wait=(id:string,w:{x:number;z:number;heading:number},rate=9)=>go(id,w.x,0,w.z,w.heading,rate),r=stepsRiser(s);
  if(s.steps==='wait')wait('steps',STEPS_WAIT);else if(s.steps==='set')wait('steps',stepsSpot(s.risers[r!.id],r!));else if(s.steps==='hand')go('steps',hands.x+Math.sin(face)*.25,.12,hands.z+Math.cos(face)*.25,face+Math.PI);
  if(s.oldSteps==='on')wait('oldsteps',oldStepsSpot(s),rolling?200:9);else if(s.oldSteps==='away')wait('oldsteps',STEPS_AWAY);else if(s.oldSteps==='hand')go('oldsteps',hands.x+Math.sin(face)*.25,.12,hands.z+Math.cos(face)*.25,face+Math.PI);
  this.fresh=false;return lid;
 }
 used(s:ChangeSave){const u=new Set<SocketId>();for(const n of Object.values(s.items))if(n.lead&&n.lead!=='hand')u.add(n.lead);return u;}
 private clear(){for(const l of this.loose.values()){l.root.traverse(o=>{if(o instanceof T.Mesh&&o.name==='Welded scenery'){o.geometry.dispose();(o.material as T.Material).dispose();}});l.root.removeFromParent();}for(const l of this.leads.values())l.dispose();for(const r of this.risers.values())r.dispose();this.loose.clear();this.leads.clear();this.risers.clear();}
 dispose(){this.clear();this.root.removeFromParent();}
}
/** Where a hand goes on each kind of thing being carried, either side of it. */
export function holdHands(kind:'item'|'lead'|'steps'|'piece'|'skirt'|null,item:ItemKind|null,at0:{x:number;z:number;heading:number}):T.Vector3[]|null{
 if(!kind)return null;const o=(x:number,y:number,z:number)=>{const q=at(at0,x,z);return V(q.x,y,q.z);};
 if(kind==='lead')return [o(.12,1,.38),o(-.12,.9,.36)];if(kind==='skirt')return [o(.16,.86,.42),o(-.16,.86,.42)];if(kind==='steps')return [o(.3,.92,.42),o(-.3,.92,.42)];if(kind==='piece')return [o(.22,.95,.46),o(-.22,.95,.46)];
 return item==='mic'?[o(.03,1.18,.5),o(-.03,.92,.5)]:item==='keys'?[o(.34,1,.4),o(-.34,1,.4)]:item==='wedge'?[o(.24,.86,.44),o(-.24,.86,.44)]:[o(.22,.95,.44),o(-.22,.95,.44)];
}
export {BOX,skirtEnd};
