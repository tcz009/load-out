import assert from 'node:assert/strict';
import * as T from 'three';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {thumbAxes} from '../src/forklift/drive-input';
import {at,wrapAngle} from '../src/plant/forklift-motion';
import {CartDrive,WORK,cartContact,transferAllowed,terminal,validSnapshot,writePhysicalSave,readPhysicalSave,freshStock,stockOnBed,siteCount,type Snapshot,type WorkId} from '../src/site-access/physical-cart-state';
import {YardHand} from '../src/site-service/small-crew';
import {HANDOFF,CrewHandoff,bedPose,parked,slotPose,waitPose,type CrateId,type Stock,type Pose} from '../src/site-access/site-access-handoff';
const H=HANDOFF, d=new CartDrive(), scene=new T.Scene(), cart=new T.Group(), crates={signs:new T.Group(),clamps:new T.Group()}, crew={depot:makeMojoCrew('crew',1),signs:makeMojoCrew('crew',1),clamps:makeMojoCrew('crew',1)};
const tail=new T.Group();cart.add(tail);let live:CrewHandoff|null=null;const hands=Object.fromEntries(Object.entries(crew).map(([id,c])=>[id,new YardHand(c.actors[0],()=>null,()=>live?.ground??[])])) as Record<WorkId,YardHand>;
scene.add(cart,...Object.values(crates));for(const [id,c] of Object.entries(crew)){const a=c.actors[0],w=waitPose(WORK[id as WorkId]);a.root.position.set(w.x,0,w.z);a.root.rotation.y=w.heading;scene.add(a.root);}
let stock:Stock=freshStock();
const sync=()=>{cart.position.set(d.pose.x,0,d.pose.z);cart.rotation.y=d.pose.heading;cart.updateMatrixWorld(true);};
function place(id:CrateId){const g=crates[id];scene.attach(g);const where=stock[id],p=where==='bed'?bedPose(d.pose):slotPose(WORK[where==='site'?id:'depot'],id);g.position.set(p.x,where==='bed'?H.bed:H.top,p.z);g.rotation.y=p.heading;g.updateMatrixWorld(true);if(where==='bed')cart.attach(g);}
sync();for(const id of ['signs','clamps'] as const)place(id);
function handoff(kind:'load'|'unload',id:CrateId,work:WorkId){
 assert.equal(transferAllowed(stock,d.pose,{kind,id,work}),null);d.stop();sync();scene.attach(crates[id]);
 const h=new CrewHandoff(hands[work],crates,cart,tail,stock);live=h;assert(h.begin({kind,id,cart:{...d.pose},work:WORK[work]}));assert(!h.begin({kind,id,cart:{...d.pose},work:WORK[work]}));assert.deepEqual(h.checkpoint(),stock);
 let n=0;while(h.busy&&n++<2400){h.tick(1/60);assert.notEqual(h.phase,'blocked',h.reason);}
 assert.equal(h.phase,'idle');stock=h.checkpoint();assert.equal(stock[id],kind==='load'?'bed':'site');place(id);
 const a=crew[work].actors[0].root,w=waitPose(WORK[work]);assert(Math.hypot(a.position.x-w.x,a.position.z-w.z)<.02);
}
function path(side:number){const r=6,t=Math.acos(1-8/(2*r)),rear={x:0,z:-13-.91,heading:0},points:Pose[]=[];
 const add=()=>points.push({...at(rear,0,.91),heading:rear.heading});add();
 function leg(len:number,k:number){const n=Math.ceil(len/.035),ds=len/n;for(let i=0;i<n;i++){const mid=rear.heading+k*ds/2;rear.x+=Math.sin(mid)*ds;rear.z+=Math.cos(mid)*ds;rear.heading+=k*ds;add();}}
 leg(3,0);leg(r*t,side/r);leg(r*t,-side/r);leg(25-3-2*r*Math.sin(t),0);return points;}
function actualThumb(steer:number,throttle:number){const m=Math.hypot(steer,throttle);if(m<1e-7)return thumbAxes(0,0,46);const r=46*(.085+(1-.085)*Math.min(1,m)**(1/1.22));return thumbAxes(r*steer/m,-r*throttle/m,46);}
function leg(w:Pose[],rev:boolean,goal:WorkId){const rearPath=w.map(p=>at(p,0,-.91)),end=w.at(-1)!,dir=rev?-1:1;let i=0,n=0,u={throttle:0,steer:0};
 while(n++<18000){const p=d.pose;if(parked(p,WORK[goal]))break;const rear=at(p,0,-.91);
 for(let j=i+1;j<Math.min(i+100,w.length);j++)if(Math.hypot(rear.x-rearPath[j].x,rear.z-rearPath[j].z)<Math.hypot(rear.x-rearPath[i].x,rear.z-rearPath[i].z))i=j;
 if(n%12===1){const ahead=Math.round((1.1+.55*Math.abs(p.speed))/.035),target=rearPath[Math.min(i+ahead,rearPath.length-1)],dx=target.x-rear.x,dz=target.z-rear.z,dist=Math.max(.25,Math.hypot(dx,dz)),alpha=wrapAngle(Math.atan2(dx,dz)-p.heading-(rev?Math.PI:0)),remaining=Math.hypot(p.x-end.x,p.z-end.z);
 const steer=Math.max(-.92,Math.min(.92,dir*Math.atan2(2*1.82*Math.sin(alpha),dist)/.57));u=actualThumb(steer,remaining<.20?0:dir*Math.min(.65,Math.max(.1,remaining*.46)));}
 d.step(u,1/120);assert.equal(d.blocked,null);assert.equal(cartContact(d.pose),null);sync();
 if(stockOnBed(stock)){const g=crates[stockOnBed(stock)!],pos=g.getWorldPosition(new T.Vector3()),want=bedPose(d.pose);assert(pos.distanceTo(new T.Vector3(want.x,H.bed,want.z))<1e-6);}
 }
 assert(parked(d.pose,WORK[goal]),JSON.stringify({goal,p:d.pose,n}));}
assert(transferAllowed(stock,d.pose,{kind:'unload',id:'signs',work:'depot'}));assert(!terminal(stock,d.pose));
for(const id of ['signs','clamps'] as const){handoff('load',id,'depot');assert(transferAllowed(stock,d.pose,{kind:'load',id:id==='signs'?'clamps':'signs',work:'depot'}));const route=path(id==='signs'?1:-1);leg(route,false,id);assert(transferAllowed(stock,d.pose,{kind:'unload',id,work:id==='signs'?'clamps':'signs'}));handoff('unload',id,id);assert(!terminal(stock,d.pose));leg(route.slice().reverse(),true,'depot');}
assert(terminal(stock,d.pose));assert.equal(siteCount(stock),2);assert.equal(stockOnBed(stock),null);
const snapshot:Snapshot={version:1,cart:{...d.pose,speed:0,steer:0},stock,distance:d.distance,mistakes:0,complete:true};
let val='';const storage={setItem:(_k:string,v:string)=>{val=v},getItem:()=>val};assert(writePhysicalSave(snapshot,storage));assert.deepEqual(readPhysicalSave(storage),snapshot);
assert(!validSnapshot({...snapshot,stock:{signs:'crew',clamps:'site'}}));assert(!validSnapshot({...snapshot,cart:{...snapshot.cart,x:0,z:2}}));assert(!validSnapshot({...snapshot,cart:{...snapshot.cart,speed:1}}));assert(!validSnapshot({...snapshot,stock:freshStock()}));assert(!validSnapshot({...snapshot,distance:0}));
const jam=new CartDrive({x:0,z:-4,heading:0,speed:0,steer:0,roll:0});let blocked=0;for(let i=0;i<600;i++){jam.step(actualThumb(0,.8),1/120);assert(!cartContact(jam.pose));blocked+=Number(!!jam.blocked);}assert(blocked);const stop=jam.pose.z;for(let i=0;i<400;i++)jam.step(actualThumb(0,-.75),1/120);assert(jam.pose.z<stop-2);
console.log('PHYSICAL_CART_INTEGRATION_CPU_PASS',JSON.stringify({distance:d.distance,stock,complete:true,blockedSamples:blocked,phase:'two real handoff objects per crate with separate crew, actual continuous input + attached cargo; no rendered gameplay'}));
for(const c of Object.values(crew))c.dispose();

