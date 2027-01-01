import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it,vi} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewWalk} from '../src/barrier/section-carry';
import type {AudioEngine} from '../src/game/audio';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewSkinId,type CrewTemplate} from '../src/render/crew-skin';
import {handsOf} from '../src/hoists/truss-cast';
import {overlaps,type Solid} from '../src/plant/forklift-motion';
import {aimAt,found} from '../src/plant/lamp-focus';
import {TicketCast,halfOf} from '../src/plant/ticket-cast';
import {LampRig} from '../src/scissor/focus-venue';
import {Crosser,SHIFTS as FOCUS_SHIFTS} from '../src/scissor/scissor-plan';
import {BoomAssist,boomFor} from '../src/boom/boom-assist';
import {BOOM,BoomMotion,boomRect,parkedPose,type BoomPose} from '../src/boom/boom-motion';
import {BAY,LAMPS,PERSON,REACH,SHIFTS,STAGE,guideSolid,lampById,lampSpot,plugAt,plugThumb,solidsOf} from '../src/boom/boom-plan';
import {BanksmanWalk} from '../src/boom/banksman-walk';
import {BoomRig} from '../src/boom/boom-rig';
import {carryLamp} from '../src/boom/basket-crew';
/** The finished people of Lamp Focus and Roof Lamps, measured while they do the job. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,deg=(n:number)=>n*180/Math.PI,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),file=(f:string)=>new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+f)),''),say=(...t:unknown[])=>process.stderr.write(t.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')+'\n');
vi.mock('../src/plant/native-plant',async real=>({...await real<object>(),loadPlantArt:async(f:string)=>(await file(f.replace(/^\.?\//,''))).scene}));
const quiet={getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as unknown as AudioEngine,eye=new T.PerspectiveCamera();
const people={} as Record<CrewSkinId,CrewTemplate>;let trunk:T.Object3D,light:T.Group;
beforeAll(async()=>{for(const w of ['rigger','jake','colin'] as const)people[w]=readCrewTemplate(await file(CREW_SKINS[w]));const m='assets/blueprint-kit/models/';trunk=(await file(m+'signal-audio-trunk.glb')).scene;trunk.scale.set(.72,.8,.8);light=(await file(m+'light-profile-static.glb')).scene as T.Group;},60000);
/** Fastest turn, fastest head, and whether they ever walk any way but the way they face. */
class Watch{turn=0;head=0;away=0;private yaw=NaN;private was=V(NaN);private foot=V(NaN);
 see(s:CrewSkin,dt=DT){const r=s.actor.root,h=s.root.getObjectByName('head')!.getWorldPosition(V());if(!Number.isNaN(this.yaw)){this.turn=Math.max(this.turn,deg(Math.abs(wrap(r.rotation.y-this.yaw)))/dt);const v=h.distanceTo(this.was)/dt;if(v>this.head)this.head=v;const dx=r.position.x-this.foot.x,dz=r.position.z-this.foot.z,d=Math.hypot(dx,dz);if(d>dt*.5)this.away=Math.max(this.away,deg(Math.abs(wrap(Math.atan2(dx,dz)-r.rotation.y))));}this.yaw=r.rotation.y;this.was.copy(h);this.foot.copy(r.position);}}
describe('the one who walks across with a trunk',()=>{
 it('turns at a person\'s pace with both hands on it, and never walks backwards',()=>{
  for(const [job,walk] of [['focus',FOCUS_SHIFTS[1].walk!],['roof',SHIFTS[2].walk!]] as const)for(const machine of [false,true]){
   const crew=makeMojoCrew('crew',2),cast=new TicketCast(job==='roof'?'roof':'scissor',crew.actors,[people.rigger,people.jake],quiet),c=new Crosser(walk),w=new CrewWalk(),half=halfOf(trunk),see=new Watch(),s=cast.skin(1)!;let gap=0,turned=0,dir=c.dir;crew.actors[1].root.rotation.y=c.heading;
   // A machine parked across the walkway turns them back.
   const mid=c.length*.6,px=walk.from.x+(walk.to.x-walk.from.x)*mid/c.length,pz=walk.from.z+(walk.to.z-walk.from.z)*mid/c.length,inWay=(x:number,z:number,g:number)=>machine&&Math.hypot(x-px,z-pz)<.9+g;
   for(let i=0;i<60*26;i++){c.step(DT,inWay);if(c.dir!==dir){dir=c.dir;turned++;}cast.cross(w,c,trunk,half,DT);cast.pass(DT);cast.draw(DT,eye,0);s.actor.root.updateWorldMatrix(true,true);if(i<30)continue;see.see(s);gap=Math.max(gap,...handsOf(s).gap);}
   say('crosser',job,machine,{turn:see.turn,head:see.head,away:see.away,gap,turned});cast.dispose();crew.dispose();
   expect(turned).toBeGreaterThan(0);/* as it was, a half turn eased with nothing to hold it back: far too fast */expect(deg(Math.PI*Math.min(1,DT*5))/DT).toBeGreaterThan(240);expect(see.turn).toBeLessThanOrEqual(240);expect(see.head).toBeLessThan(1.8);expect(see.away).toBeLessThan(35);expect(gap).toBeLessThan(.02);}
 },120000);
});
describe('the banksman',()=>{
 const inside=(x:number,z:number,solids:readonly Solid[])=>solids.filter(q=>(q.y0??0)<1.9&&overlaps({x,z,hx:PERSON,hz:PERSON,yaw:0},{...q,yaw:q.yaw??0})).map(q=>q.id);
 it('walks to the next place round everything, clear of the machine, and is there before it',()=>{
  const s=SHIFTS[2],solids=solidsOf(s),from=s.parks[0],to=s.parks[1];
  // The old way, straight across, goes through the stage.
  const old=new Set<string>();for(let u=0;u<=1;u+=.01)for(const id of inside(from.guide.x+(to.guide.x-from.guide.x)*u,from.guide.z+(to.guide.z-from.guide.z)*u,solids))old.add(id);expect([...old]).toContain('stage');
  const crew=makeMojoCrew('steward',1),skin=new CrewSkin(crew.actors[0],people.colin),gait=new CrewWalk(),see=new Watch(),g=new BanksmanWalk(),m=new BoomMotion(from),a=new BoomAssist(),l=lampById(6);
  // From up at the first lamp, as it is when that one is done.
  const k=boomFor(from,lampById(5))!;Object.assign(m.pose,{slew:k.slew,raise:k.raise,reach:k.reach,turn:wrap(Math.PI-from.heading-k.slew)});g.put(from.guide,m.pose);g.go(to.guide,to.by);let t=0,there=0,near=99,parked=0;const hit=new Set<string>();
  while(t<90&&!parked){const o=a.next(DT,m,{park:to,lamp:l,hand:null,act:null,shift:s,solids:[...solids,guideSolid(to.guide)],crosser:null});m.step(DT,o.input,[...solids,guideSolid(to.guide)]);t+=DT;
   g.step(DT,m.pose);if(!there&&!g.walking)there=t;for(const id of inside(g.x,g.z,solids))hit.add(id);const r=boomRect(m.pose);near=Math.min(near,Math.hypot(g.x-r.x,g.z-r.z));if(overlaps(r,{x:g.x,z:g.z,hx:PERSON,hz:PERSON,yaw:0}))hit.add('machine');
   crew.actors[0].root.position.set(g.x,0,g.z);crew.actors[0].root.rotation.y=g.yaw;gait.dt=DT;gait.pose(crew.actors[0],0,0,.95);skin.update(DT);skin.actor.root.updateWorldMatrix(true,true);see.see(skin);if(o.doing==='up')parked=t;}
  say('banksman',{there,parked,near,turn:see.turn,head:see.head,away:see.away},[...hit]);skin.dispose();crew.dispose();
  expect([...hit]).toEqual([]);expect(there).toBeGreaterThan(0);expect(there).toBeLessThan(parked);expect(see.turn).toBeLessThanOrEqual(240);expect(see.head).toBeLessThan(1.8);expect(see.away).toBeLessThan(70);
  expect(Math.hypot(g.x-to.guide.x,g.z-to.guide.z)).toBeLessThan(.02);
 },120000);
 it('stops for a machine in their way',()=>{const g=new BanksmanWalk();g.put({x:0,z:0},{x:0,z:5});g.go({x:0,z:6});for(let i=0;i<600;i++)g.step(DT,{x:0,z:9},(_x,z,gap)=>z>3-gap);expect(g.z).toBeLessThan(2.95);expect(g.walking).toBe(true);for(let i=0;i<600;i++)g.step(DT,{x:0,z:9});expect(g.walking).toBe(false);});
});
describe('the rigger in the basket',()=>{
 const STILL={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0};
 const setup=async()=>{const crew=makeMojoCrew('crew',1),rig=await BoomRig.create(crew.actors[0]),s=rig.skin=new CrewSkin(crew.actors[0],people.rigger),scene=new T.Scene();scene.add(rig.root);return {crew,rig,s,scene,end:()=>{s.dispose();crew.dispose();}};};
 /** The machine with its basket just so at a lamp. */
 const at=(l:typeof LAMPS[number],x:number,z:number,up:number,yaw=0):BoomPose=>{const s=lampSpot(l),p=parkedPose({x:s.x+x,z:s.z+4.6+z,heading:Math.PI}),k=boomFor({...p},{...l,x:l.x+x,z:l.z+z,y:l.y-up+REACH.best} as typeof l)!;return {...p,slew:k.slew,raise:k.raise,reach:k.reach,turn:yaw-k.slew};};
 const skinOf=(s:CrewSkin,side:string,far:(q:T.Vector3)=>number)=>{let near=9;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name))return;const {skinIndex:j,skinWeight:w}=o.geometry.attributes,part=o.skeleton.bones.map(b=>new RegExp('^(hand|(index|middle|ring|pinky|thumb)[123])'+side+'$').test(b.name)),q=V();for(let i=0;i<j.count;i++)if(part[j.getX(i)]&&w.getX(i)>.5)near=Math.min(near,far(o.localToWorld(o.getVertexPosition(i,q))));});return near;};
 it('stands on the floor of it with a hand on each lever, and keeps there while it drives and goes up',async()=>{
  const {rig,s,scene,end}=await setup(),p=parkedPose({x:0,z:0,heading:0});let gap=0,foot=0,most=0;const was=V(NaN);
  for(let i=0;i<420;i++){const drive=i<200,input={...STILL,throttle:drive?1:0,steer:drive?Math.sin(i/20):0,lift:drive?0:1};if(drive){p.speed=1.8;p.z+=1.8*DT;p.heading+=Math.sin(i/20)*.3*DT;}else{p.speed=0;p.raise=Math.min(1,p.raise+DT*.16);p.rise=.7;}
   rig.sync(DT,p,input,null,i*DT,true);s.update(DT);rig.tie();scene.updateMatrixWorld(true);if(i<40)continue;gap=Math.max(gap,...handsOf(s).gap);const q=rig.basket.worldToLocal(s.actor.root.position.clone());foot=Math.max(foot,Math.abs(q.y-.11));if(!Number.isNaN(was.x))most=Math.max(most,q.distanceTo(was)/DT);was.copy(q);}
  const near=['L','R'].map(k=>skinOf(s,k,q=>Math.min(...[.545,.715].map(x=>{const l=rig.basket.worldToLocal(q.clone());return Math.hypot(l.x-x,l.z-.235)-.013;}))));/* none of the plain figure shows */const mine=new Set<T.Object3D>();s.root.traverse(o=>mine.add(o));const plain:string[]=[];s.actor.root.traverseVisible(o=>{if(o instanceof T.Mesh&&!mine.has(o))plain.push(o.geometry.type);});expect(plain).toEqual([]);say('levers',{gap,foot,most,near});end();expect(gap).toBeLessThan(.02);expect(foot).toBeLessThan(.002);expect(most).toBeLessThan(.05);for(const n of near){expect(n).toBeGreaterThan(-.012);expect(n).toBeLessThan(.012);}
 },60000);
 it('looks back over the right shoulder in reverse, and ahead again when it drives on',async()=>{
  const {rig,s,scene,end}=await setup(),p=parkedPose({x:0,z:0,heading:.4}),head=s.root.getObjectByName('head')!;let t=0,gap=0;
  // Which way the face points, off the nose of the machine: + is to the left.
  rig.sync(DT,p,STILL,null,0,true);s.update(DT);scene.updateMatrixWorld(true);const face=V(Math.sin(p.heading+.08),0,Math.cos(p.heading+.08)).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()).invert()),way=()=>{const f=face.clone().applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));return deg(wrap(Math.atan2(f.x,f.z)-p.heading));};
  const go=(secs:number,throttle:number)=>{for(let i=0;i<secs*60;i++){p.speed+=(throttle*1.4-p.speed)*.1;if(Math.abs(p.speed)<.01)p.speed=0;p.x+=Math.sin(p.heading)*p.speed*DT;p.z+=Math.cos(p.heading)*p.speed*DT;rig.sync(DT,p,{...STILL,throttle},null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);if(t>1)gap=Math.max(gap,...handsOf(s).gap);}return way();};
  const ahead=go(2,1),back=go(3,-1),looking=!!s.watch;go(.3,0);const held=go(.1,0);go(1.2,0);const rest=s.watch,after=go(2,1);
  say('looks back',{ahead,back,held,after,gap});end();expect(Math.abs(ahead)).toBeLessThan(20);expect(looking).toBe(true);expect(back).toBeLessThan(-75);expect(held).toBeLessThan(-70);expect(rest).toBeNull();expect(Math.abs(after)).toBeLessThan(20);expect(gap).toBeLessThan(.02);
 },60000);
 it('has both hands on the lamp wherever the basket may stop, and never goes through the rail',async()=>{
  const {rig,s,scene,end}=await setup(),bad:string[]=[];let gap=0,bend=0,deep=9,off=0,railed=0,n=0,t=0;
  for(const lamp of [LAMPS[0],LAMPS[1],LAMPS[4]]){const lit=new LampRig(lamp,light,new T.Texture(),scene,STAGE);for(const x of [-REACH.across,0,REACH.across])for(const z of [-REACH.along,-.1,0,.15,REACH.along])for(const up of [REACH.high,REACH.best,REACH.low])for(const yaw of [-REACH.yaw,0,REACH.yaw])for(const aim of [aimAt(lamp),found(lamp)]){
   lit.aim(aim);const p=at(lamp,x,z,up,yaw),name=[x,z,up,yaw,aim.pan.toFixed(2)].join(' ');n++;
   for(let i=0;i<110;i++){rig.work3d={tilt:lit.tilt,yaw:Math.PI-aim.pan,off:false,carry:null,plug:null};rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);}scene.updateMatrixWorld(true);
   const h=handsOf(s),b=rig.frame(),g=Math.max(...h.gap),on=s.grips.L.weight>=1&&s.grips.R.weight>=1,w=Math.max(...h.bend.map(deg));gap=Math.max(gap,g);bend=Math.max(bend,w);if(!on||g>.02||w>52)bad.push(name+' gap '+h.gap.map(v=>v.toFixed(3))+' bend '+w.toFixed(0)+' on '+on);
   for(const side of ['L','R']){const near=skinOf(s,side,q=>{lit.tilt.worldToLocal(q);return q.z>-.23&&q.z<.157?(Math.hypot(q.x,q.y)-.097)*1.15:9;});{if(s.grips[side as 'L'].at.y<1.02){railed++;continue;}if(near<-.018)bad.push(name+' '+side+' in the lamp '+near.toFixed(3));deep=Math.min(deep,near);off=Math.max(off,near);}
    const a=s.root.getObjectByName('forearm'+side)!.getWorldPosition(V()),c=s.root.getObjectByName('hand'+side)!.getWorldPosition(V());if(near<.1)for(let u=0;u<=1;u+=.1){const q=rig.basket.worldToLocal(a.clone().lerp(c,u));if(Math.hypot(q.z-.39,q.y-1.1)<.05)bad.push('arm in the rail '+name);}}
   const belly=rig.basket.worldToLocal(s.root.getObjectByName('hips')!.getWorldPosition(V()));if(belly.z>.26)bad.push('body in the rail '+name+' '+belly.z.toFixed(2));}}
  say('lamp',{n,gap,bend,deep,off,railed},'\n'+bad.join('\n'));end();expect(bad).toEqual([]);expect(deep).toBeGreaterThan(-.018);expect(off).toBeLessThan(.02);expect(railed).toBeLessThan(n*2*.4);
 },180000);
 it('takes a broken lamp down and hangs the spare in both hands, over the rail, without a jerk; then plugs it in',async()=>{
  const all={gap:0,/* the furthest the basket may stop: fingertips only */corner:0,turn:0,head:0,low:9,rail:9,plug:0};
  for(const l of [LAMPS[4],LAMPS[5]])for(const [x,z] of [[0,0],[.3,-.2],[-.3,.2],[.42,.28],[-.42,-.28]]){
   const {rig,s,scene,end}=await setup(),lit=new LampRig(l,light,new T.Texture(),scene,STAGE),home=lit.pan.position.clone(),aim={pan:.2,tilt:.8},p=at(l,x,z,REACH.best),see=new Watch();let t=0;
   const run=(secs:number,hung:(u:number)=>number,plug=false)=>{for(let i=0;i<secs*60;i++){const h=hung((i+1)/(secs*60));lit.pan.position.copy(home);lit.aim(aim);const carry=h<1?carryLamp(h,rig.frame(),home,Math.PI-aim.pan):null;if(carry){lit.pan.position.copy(carry.at);lit.pan.rotation.y=carry.yaw;lit.pan.updateMatrixWorld(true);}
     const q=plugAt(l,(i+1)/(secs*60)),at=V(q.x,q.y,q.z);
     rig.work3d={tilt:lit.tilt,yaw:carry?.yaw??Math.PI-aim.pan,off:false,carry,plug:plug?{at,thumb:V(...plugThumb(q.turn)),home:V(plugAt(l,1).x,plugAt(l,1).y,plugAt(l,1).z)}:null};rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);if(t<2)continue;see.see(s);
     if(rig.ready&&!plug){const g=Math.max(...handsOf(s).gap);if(x===.42)all.corner=Math.max(all.corner,g);else all.gap=Math.max(all.gap,g);}if(plug&&i>30)all.plug=Math.max(all.plug,...handsOf(s).gap);
     if(carry){const q=rig.basket.worldToLocal(carry.at.clone());all.low=Math.min(all.low,q.y);/* clear of the top rail and the end and back of the basket */all.rail=Math.min(all.rail,Math.hypot(q.z-.39,q.y-1.1)-.02,...q.y<1.35?[.37-q.z,q.z+.37,q.x+.86]:[9]);}}};
   run(2.2,()=>1);run(1.5,u=>1-u);run(.5,()=>0);run(1.6,u=>u);run(.5,()=>1);run(1.2,()=>1,true);all.turn=Math.max(all.turn,see.turn);all.head=Math.max(all.head,see.head);end();}
  say('carry',all);expect(all.gap).toBeLessThan(.02);expect(all.corner).toBeLessThan(.1);expect(all.plug).toBeLessThan(.02);expect(all.turn).toBeLessThanOrEqual(240);expect(all.head).toBeLessThan(1.8);expect(all.low).toBeGreaterThan(.3);expect(all.rail).toBeGreaterThan(.17);
  // Straight from its hook to the floor, as it was, it goes through the rail.
  let old=9;for(let u=0;u<=1;u+=.02){const k=u*u*(3-2*u),y=.35+(1.55-.35)*k,zz=.1+(.75-.1)*k;old=Math.min(old,Math.hypot(zz-.39,y-1.1)-.02);}expect(old).toBeLessThan(.17);
 },180000);
 it('gets a lamp off and the spare on from anywhere the basket may stop, however slow the pictures come',async()=>{
  const l=LAMPS[5],slow:string[]=[];for(const dt of [DT,.1,.3])for(const x of [-REACH.across,0,REACH.across])for(const z of [-REACH.along,0,REACH.along])for(const up of [REACH.high,REACH.best,REACH.low]){
   const {rig,s,scene,end}=await setup(),lit=new LampRig(l,light,new T.Texture(),scene,STAGE),home=lit.pan.position.clone(),aim=found(l),p=at(l,x,z,up);let t=0;
   // As the job does it: it only goes on while the hands are there, and slips back when they are not.
   for(const act of ['free','hang'] as const){let held=0,spent=0;while(held<1&&spent<12){if(rig.ready)held=Math.min(1,held+dt/1.5);else held=Math.max(0,held-dt*.8);const c=carryLamp(act==='free'?1-held:held,rig.frame(),home,Math.PI-aim.pan);lit.aim(aim);lit.pan.position.copy(c.at);lit.pan.rotation.y=c.yaw;lit.pan.updateMatrixWorld(true);rig.work3d={tilt:lit.tilt,yaw:c.yaw,off:false,carry:c,plug:null};rig.sync(dt,p,STILL,null,t+=dt,true);s.update(dt);scene.updateMatrixWorld(true);spent+=dt;}if(spent>5)slow.push([dt,x,z,up,act,spent.toFixed(1)].join(' '));}
   end();}
  expect(slow).toEqual([]);
 },120000);
});
