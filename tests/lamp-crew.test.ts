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
import {LampHand,aimAt,found} from '../src/plant/lamp-focus';
import {TicketCast,atLamp as standAt,halfOf} from '../src/plant/ticket-cast';
import {LampRig} from '../src/scissor/focus-venue';
import {Crosser,LAMPS as FOCUS_LAMPS,SHIFTS as FOCUS_SHIFTS,STAGE as FOCUS_STAGE,lampSpot as focusSpot,solidsOf as focusSolids} from '../src/scissor/scissor-plan';
import {BoomAssist,boomFor} from '../src/boom/boom-assist';
import {BOOM,BoomMotion,boomRect,parkedPose,type BoomPose} from '../src/boom/boom-motion';
import {followHints} from './roof-hints';
import {BAY,LAMPS,PERSON,REACH,SHIFTS,STAGE,guideSolid,lampById,lampSpot,plugAt,plugThumb,seat,solidsOf} from '../src/boom/boom-plan';
import {ScissorRig} from '../src/scissor/scissor-rig';
import {ScissorMotion} from '../src/scissor/scissor-motion';
import {ScissorAssist} from '../src/scissor/scissor-assist';
import {FREE,FocusCamera,HAT,focusShot} from '../src/scissor/focus-view';
import {overShoulder} from '../src/plant/platform-view';
import {BanksmanWalk} from '../src/boom/banksman-walk';
import {AtLevers} from '../src/plant/at-levers';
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
 });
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
 });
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
 });
 it('looks back over the right shoulder in reverse, and ahead again when it drives on',async()=>{
  const {rig,s,scene,end}=await setup(),p=parkedPose({x:0,z:0,heading:.4}),head=s.root.getObjectByName('head')!;let t=0,gap=0;
  // Which way the face points, off the nose of the machine: + is to the left.
  rig.sync(DT,p,STILL,null,0,true);s.update(DT);scene.updateMatrixWorld(true);const face=V(Math.sin(p.heading+.08),0,Math.cos(p.heading+.08)).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()).invert()),way=()=>{const f=face.clone().applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));return deg(wrap(Math.atan2(f.x,f.z)-p.heading));};
  const go=(secs:number,throttle:number)=>{for(let i=0;i<secs*60;i++){p.speed+=(throttle*1.4-p.speed)*.1;if(Math.abs(p.speed)<.01)p.speed=0;p.x+=Math.sin(p.heading)*p.speed*DT;p.z+=Math.cos(p.heading)*p.speed*DT;rig.sync(DT,p,{...STILL,throttle},null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);if(t>1)gap=Math.max(gap,...handsOf(s).gap);}return way();};
  const ahead=go(2,1),back=go(3,-1),looking=!!s.watch;go(.3,0);const held=go(.1,0);go(1.2,0);const rest=s.watch,after=go(2,1);
  say('looks back',{ahead,back,held,after,gap});end();expect(Math.abs(ahead)).toBeLessThan(20);expect(looking).toBe(true);expect(back).toBeLessThan(-75);expect(held).toBeLessThan(-70);expect(rest).toBeNull();expect(Math.abs(after)).toBeLessThan(20);expect(gap).toBeLessThan(.02);
 });
 /** Hands, arms and body at a lamp: what is wrong, and the worst of each. */
 const look=(rig:BoomRig,s:CrewSkin,lit:LampRig,plug:boolean,most:{gap:number;bend:number;deep:number;off:number;arm:number})=>{
  const bad:string[]=[],h=handsOf(s),on=s.grips.L.weight>=1&&s.grips.R.weight>=1,g=Math.max(...h.gap),w=Math.max(...h.bend.map(deg));most.gap=Math.max(most.gap,g);most.bend=Math.max(most.bend,w);if(!on||!rig.ready)bad.push('hands not on it');if(g>.02)bad.push('gap '+h.gap.map(v=>v.toFixed(3)));if(w>52)bad.push('bend '+h.bend.map(b=>deg(b).toFixed(0)));
  for(const side of plug?['R']:['L','R']){const near=skinOf(s,side,q=>{lit.tilt.worldToLocal(q);return q.z>-.23&&q.z<.157?(Math.hypot(q.x,q.y)-.097)*1.15:9;});if(near<-.018)bad.push(side+' in the lamp '+near.toFixed(3));if(near>.02)bad.push(side+' off the lamp '+near.toFixed(3));most.deep=Math.min(most.deep,near);most.off=Math.max(most.off,near);}
  for(const side of ['L','R']){const bone=(n:string)=>s.root.getObjectByName(n+side)!.getWorldPosition(V()),a=bone('forearm'),c=bone('hand');most.arm=Math.max(most.arm,bone('upper_arm').distanceTo(a)+a.distanceTo(c));for(let u=0;u<=1;u+=.1){const q=rig.basket.worldToLocal(a.clone().lerp(c,u));if(Math.hypot(q.z-.39,q.y-1.1)<.05)bad.push('arm in the rail');}}
  const in3=(n:string)=>rig.basket.worldToLocal(s.root.getObjectByName(n)!.getWorldPosition(V())),belly=in3('hips'),feet=rig.basket.worldToLocal(s.actor.root.position.clone());if(belly.z>.26)bad.push('body in the rail '+belly.z.toFixed(2));if(Math.abs(feet.x)>.52||feet.z>.24||feet.z<-.22||feet.x>.24&&feet.z>0)bad.push('feet off the free floor');
  const hat=s.root.getObjectByName('head')!.getWorldPosition(V());hat.y+=.1;const e=lit.tilt.worldToLocal(hat),away=Math.hypot(e.x,e.y,Math.max(0,-.2-e.z,e.z-.16));if(away<.2)bad.push('head in the lamp '+away.toFixed(2));return [...new Set(bad)];};
 const PLUG=(l:typeof LAMPS[number],e:number)=>{const at=(n:number)=>{const q=plugAt(l,n);return V(q.x,q.y,q.z);};return {at:at(e),thumb:V(...plugThumb(plugAt(l,e).turn)),way:[at(0),at(.5),at(1)]};};
 it('has both hands on the lamp wherever the basket may stop, and the plug in the left one: nobody is left holding the rail',async()=>{
  const {rig,s,scene,end}=await setup(),bad:string[]=[],most={gap:0,bend:0,deep:9,off:0,arm:0},plugged={gap:0,bend:0,deep:9,off:0,arm:0};let n=0,t=0;const edge=.019;
  for(const lamp of [LAMPS[0],LAMPS[1],LAMPS[4]]){const lit=new LampRig(lamp,light,new T.Texture(),scene,STAGE);for(const x of [-REACH.across-edge,0,REACH.across+edge])for(const z of [-REACH.along-edge,-.05,0,.03,REACH.short+edge])for(const up of [REACH.high-edge,REACH.best,REACH.low+edge])for(const yaw of [-REACH.yaw,0,REACH.yaw])for(const aim of [found(lamp),aimAt(lamp)]){
   lit.aim(aim);const p=at(lamp,x,z,up,yaw),name=[lamp.id,x,z,up.toFixed(2),yaw,aim.pan.toFixed(2)].join(' '),run=(k:number,plug:ReturnType<typeof PLUG>|null)=>{for(let i=0;i<k;i++){rig.work3d={tilt:lit.tilt,yaw:Math.PI-aim.pan,carry:null,plug};rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);}scene.updateMatrixWorld(true);};n++;
   run(130,null);for(const b of look(rig,s,lit,false,most))bad.push(name+' '+b);if(aim.pan!==found(lamp).pan)continue;
   for(const e of [0,.5,1]){run(e?45:110,PLUG(lamp,e));for(const b of look(rig,s,lit,true,plugged))bad.push(name+' plug '+e+' '+b);}}}
  say('lamp',{n,...most},'plug',plugged,bad.length,'\n'+bad.slice(0,40).join('\n'));end();expect(n).toBe(810);expect(bad).toEqual([]);
 },400000);
 it('reaches from where the crew really stop for every lamp of every shift, and from where a player stops who only follows the hints',async()=>{
  const {rig,s,scene,end}=await setup(),bad:string[]=[],most={gap:0,bend:0,deep:9,off:0,arm:0},where:string[]=[];let t=0;
  for(const shift of SHIFTS)for(const [i,id] of shift.lamps.entries())for(const who of ['crew','player'] as const){
   const l=lampById(id),park=shift.parks[shift.from[i]],solids=solidsOf(shift),m=new BoomMotion(park),a=new BoomAssist();let ok=0,spent=0,touched=0;const words=new Set<string>();
   if(who==='player'){const h=followHints(m,l,solids);ok=h.there?.9:0;spent=h.time;touched=h.touched;h.words.forEach(w=>words.add(w));}
   else for(;spent<90&&ok<.3;spent+=DT){const now=seat(m.pose,l);let input={...STILL};
    {const o=a.next(DT,m,{park,lamp:l,hand:new LampHand(l),act:shift.acts[0],shift,solids,crosser:null});input=o.input;ok=o.hold||o.doing==='lamp'&&m.still?ok+DT:0;}
    m.step(DT,input,solids);touched+=m.events.filter(e=>e.kind==='touch'||e.kind==='bump').length;m.events=[];}
   if(touched)bad.push(who+' shift '+shift.id+' lamp '+id+' touched '+touched);
   const q=seat(m.pose,l,.02),name=[who,'shift',shift.id,'lamp',id].join(' ');where.push(name+' '+[q.across,q.along,REACH.best-q.up].map(v=>v.toFixed(2)).join(' ')+' '+spent.toFixed(0)+'s');if(!q.ok||ok<.3){bad.push(name+' never got there: '+[...words].join(' / '));continue;}
   const lit=new LampRig(l,light,new T.Texture(),scene,STAGE),from=found(l),to=aimAt(l);let steps=0,was=false,swung=0;
   for(let u=0,late=0;u<1&&late<900;late++){if(rig.ready)u=Math.min(1,u+1/240);const aim={pan:from.pan+(to.pan-from.pan)*Math.max(0,u*1.6-.6),tilt:from.tilt+(to.tilt-from.tilt)*Math.max(0,u*1.6-.6)};lit.aim(aim);rig.work3d={tilt:lit.tilt,yaw:Math.PI-aim.pan,carry:null,plug:null};rig.sync(DT,m.pose,STILL,null,t+=DT,true);s.update(DT);if(was&&!rig.ready)steps++;if(was&&rig.ready){scene.updateMatrixWorld(true);swung=Math.max(swung,...handsOf(s).gap);}was=rig.ready;}
   where.push('   lets go to step while it turns: '+steps+', hands off by '+swung.toFixed(3));if(steps>1)bad.push(name+' lets go '+steps+' times');if(swung>.02)bad.push(name+' off the lamp by '+swung.toFixed(3)+' while it turns');for(let k=0;k<90;k++){rig.sync(DT,m.pose,STILL,null,t+=DT,true);s.update(DT);}scene.updateMatrixWorld(true);for(const b of look(rig,s,lit,false,most))bad.push(name+' '+b);if(shift.acts.includes('plug'))for(const e of [0,1]){for(let k=0;k<110;k++){rig.work3d={tilt:lit.tilt,yaw:Math.PI-to.pan,carry:null,plug:PLUG(l,e)};rig.sync(DT,m.pose,STILL,null,t+=DT,true);s.update(DT);}scene.updateMatrixWorld(true);for(const b of look(rig,s,lit,true,most))bad.push(name+' plug '+b);}}
  say('stops',most,'\n'+where.join('\n')+'\n'+[...new Set(bad)].slice(0,30).join('\n'));end();expect([...new Set(bad)]).toEqual([]);
 },300000);
 it('walks from the levers to the lamp and back to them at a person\'s pace, round the control box, and counts as ready only with both hands on',async()=>{
  const all={turn:0,head:0,to:0,back:0},bad:string[]=[];for(const l of [LAMPS[0],LAMPS[4]])for(const x of [-REACH.across,0,REACH.across])for(const z of [-REACH.along,REACH.short]){
   const {rig,s,scene,end}=await setup(),lit=new LampRig(l,light,new T.Texture(),scene,STAGE),p=at(l,x,z,REACH.best),see=new Watch(),name=[l.id,x,z].join(' ');let t=0;lit.aim(found(l));
   const on=()=>s.grips.L.weight>=1&&s.grips.R.weight>=1,step=(lamp:boolean)=>{rig.work3d=lamp?{tilt:lit.tilt,yaw:Math.PI-found(l).pan,carry:null,plug:null}:null;rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);if(t>1)see.see(s);const q=rig.basket.worldToLocal(s.actor.root.position.clone());if(Math.abs(q.x)>.56||q.z>.26||q.z<-.26||q.x>.27&&q.z>.04&&q.x<.45)bad.push(name+' feet at '+q.x.toFixed(2)+', '+q.z.toFixed(2));if(lamp&&rig.ready&&!on())bad.push(name+' ready with no hands on');};
   while(t<1.5)step(false);const a=t;while(!rig.ready&&t<9)step(true);all.to=Math.max(all.to,t-a);if(!rig.ready)bad.push(name+' never at the lamp');for(let i=0;i<60;i++)step(true);const b=t;do step(false);while(!on()&&t<16);all.back=Math.max(all.back,t-b);if(!on())bad.push(name+' never back at the levers');for(let i=0;i<60;i++)step(false);
   all.turn=Math.max(all.turn,see.turn);all.head=Math.max(all.head,see.head);end();}
  say('walk',all,[...new Set(bad)].slice(0,12).join('\n'));expect([...new Set(bad)]).toEqual([]);expect(all.turn).toBeLessThanOrEqual(240);expect(all.head).toBeLessThan(1.8);expect(all.to).toBeLessThan(4);expect(all.back).toBeLessThan(4);
 });
 it('takes a broken lamp down and hangs the spare in both hands, over the rail, without a jerk; then plugs it in',async()=>{
  const slips:string[]=[],all={gap:0,turn:0,head:0,low:9,rail:9,plug:0};
  for(const l of [LAMPS[4],LAMPS[5]])for(const [x,z,up] of [[0,0,REACH.best],...[-1,1].flatMap(i=>[-1,1].flatMap(k=>[REACH.high,REACH.low].map(y=>[i*REACH.across,k<0?-REACH.along:REACH.short,y])))]){
   const {rig,s,scene,end}=await setup(),lit=new LampRig(l,light,new T.Texture(),scene,STAGE),home=lit.pan.position.clone(),aim={pan:.2,tilt:.8},p=at(l,x,z,up),see=new Watch();let t=0,was:ReturnType<typeof carryLamp>|null=null;
   let lead=0,wired=0;const run=(secs:number,hung:(u:number)=>number,plug=false)=>{for(let i=0;i<secs*60;i++){const h=hung((i+1)/(secs*60));lit.pan.position.copy(home);lit.aim(aim);const carry=h<1?carryLamp(h,rig.frame(),home,Math.PI-aim.pan,aim.tilt,was):null;was=carry;if(carry){lit.pan.position.copy(carry.at);lit.pan.rotation.y=carry.yaw;lit.pan.updateMatrixWorld(true);}
     rig.work3d={tilt:lit.tilt,yaw:carry?.yaw??Math.PI-aim.pan,carry,plug:plug?PLUG(l,rig.ready?Math.min(1,lead+=1/50):lead):null};rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);if(t<2)continue;const fast=see.head;see.see(s);if(see.head>fast&&see.head>1.7)slips.push([l.id,x,z,up,plug?'plug':'hung',h.toFixed(2),'head',see.head.toFixed(2)].join(' '));
     if(rig.ready){const g=Math.max(...handsOf(s).gap);if(plug){all.plug=Math.max(all.plug,g);wired=Math.min(1,lead);}else{if(g>.02)slips.push([l.id,x,z,up,'hung',h.toFixed(2),g.toFixed(3)].join(' '));all.gap=Math.max(all.gap,g);}}
     if(carry){const q=rig.basket.worldToLocal(carry.at.clone());all.low=Math.min(all.low,q.y);/* clear of the top rail and the end and back of the basket */all.rail=Math.min(all.rail,Math.hypot(q.z-.39,q.y-1.1)-.02,...q.y<1.24?[.37-q.z,q.z+.37,q.x+.86]:[9]);}}};
   run(2.2,()=>1);run(1.5,u=>1-u);run(.5,()=>0);run(1.6,u=>u);run(.5,()=>1);run(3,()=>1,true);expect(wired,'plugged '+[x,z,up]).toBe(1);all.turn=Math.max(all.turn,see.turn);all.head=Math.max(all.head,see.head);end();}
  say('carry',all,'\n'+slips.slice(0,30).join('\n'));expect(all.gap).toBeLessThan(.02);expect(all.plug).toBeLessThan(.02);expect(all.turn).toBeLessThanOrEqual(240);expect(all.head).toBeLessThan(1.8);expect(all.low).toBeGreaterThan(.3);expect(all.rail).toBeGreaterThan(.17);
  // Straight from its hook to the floor, as it was, it goes through the rail.
  let old=9;for(let u=0;u<=1;u+=.02){const k=u*u*(3-2*u),y=.35+(1.55-.35)*k,zz=.1+(.75-.1)*k;old=Math.min(old,Math.hypot(zz-.39,y-1.1)-.02);}expect(old).toBeLessThan(.17);
 });
 it('moves nothing until they are back at the levers, and never keeps them from either place',async()=>{
  const {rig,s,scene,end}=await setup(),l=LAMPS[0],lit=new LampRig(l,light,new T.Texture(),scene,STAGE),p=at(l,0,0,REACH.best),stood=new AtLevers();let t=0;lit.aim(found(l));
  // One picture: what is asked, what the machine is let do. `held`: it cannot go the way it is asked.
  const go=(lift:number,held=false)=>{let input={...STILL,lift};stood.ask(DT,input,lift===0||held||!stood.there);if(!stood.there)input={...STILL};const lamp=!stood.wanted;rig.work3d=lamp?{tilt:lit.tilt,yaw:Math.PI-found(l).pan,carry:null,plug:null}:null;stood.see(s,lamp,DT);rig.sync(DT,p,input,null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);return input.lift;},
   x=()=>rig.basket.worldToLocal(s.actor.root.position.clone()).x;
  for(let i=0;i<240;i++)go(0);expect(rig.ready).toBe(true);const from=x();expect(from).toBeLessThan(.3);
  // Asked to lower: still, until both hands are on the levers; then it goes, and it takes them no more than a few steps.
  let wait=0;while(go(-1)===0&&wait<5){wait+=DT;}expect(wait).toBeGreaterThan(.5);expect(wait).toBeLessThan(3);expect(x()).toBeGreaterThan(.38);expect(Math.max(...handsOf(s).gap)).toBeLessThan(.02);for(let i=0;i<60;i++)expect(go(-1)).toBe(-1);
  // Let go of it: back to the lamp by themselves. A tap on a lever is no trap either.
  for(let i=0;i<240;i++)go(0);expect(rig.ready).toBe(true);go(-1);for(let i=0;i<300;i++)go(0);expect(rig.ready).toBe(true);
  // Somebody leans on a lever that can go no further: they do not stand there for ever.
  for(let i=0;i<480;i++)go(1,true);expect(rig.ready).toBe(true);say('back to the levers',{wait,from});end();
  // Without a 3D person nobody is waited for.
  const plain=new AtLevers();plain.see(null,true,DT);plain.ask(DT,{...STILL,lift:1},true);expect(plain.there).toBe(true);
 });
 it('hangs the safety strap off the back of the harness, outside the body, upright, turned and bent right down',async()=>{
  const bad:string[]=[];let worst=9,old=9;const from=V(),q=V(),nq=V(),near=(s:CrewSkin,p:T.Vector3)=>{let best=9,side=0;s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name)||/_Far/.test(o.parent?.name??''))return;const at=o.geometry.attributes.position,n=o.geometry.attributes.normal;for(let i=0;i<at.count;i+=2){o.getVertexPosition(i,q);o.localToWorld(q);const d=q.distanceTo(p);if(d<best){best=d;nq.fromBufferAttribute(at,i).addScaledVector(V().fromBufferAttribute(n,i),.02);o.applyBoneTransform(i,nq);o.localToWorld(nq).sub(q);side=Math.sign(nq.dot(p.clone().sub(q)));}}});return best*(side||1);};
  for(const l of [LAMPS[0],LAMPS[4]])for(const x of [-REACH.across,0,REACH.across]){const {rig,s,scene,end}=await setup(),lit=new LampRig(l,light,new T.Texture(),scene,STAGE),home=lit.pan.position.clone(),aim=found(l),p=at(l,x,0,REACH.best);let t=0,was:ReturnType<typeof carryLamp>|null=null;
   const look=(what:string)=>{rig.tie();rig.root.updateMatrixWorld(true);const c=rig.strapAt!;for(const u of [.3,.45,.6,.75,.9]){const w=rig.basket.localToWorld(c.getPoint(u)),d=near(s,w);worst=Math.min(worst,d);if(d<.015)bad.push([l.id,x,what,u,d.toFixed(3)].join(' '));}from.copy(c.v0);for(const u of [.3,.5,.7])old=Math.min(old,near(s,rig.basket.localToWorld(from.clone().lerp(c.v3,u))));};
   const go=(n:number,f:(i:number)=>number|null)=>{for(let i=0;i<n;i++){const h=f(i);lit.pan.position.copy(home);lit.aim(aim);const c=h===null?null:was=carryLamp(h,rig.frame(),home,Math.PI-aim.pan,aim.tilt,was);if(c){lit.pan.position.copy(c.at);lit.pan.rotation.y=c.yaw;}lit.pan.updateMatrixWorld(true);rig.work3d=h===-1?null:{tilt:lit.tilt,yaw:c?.yaw??Math.PI-aim.pan,carry:c,plug:null};rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);if(i%15===14)look(h===null?'lamp':'carry '+h.toFixed(2));}};
   for(let i=0;i<60;i++){rig.work3d=null;rig.sync(DT,p,STILL,null,t+=DT,true);s.update(DT);scene.updateMatrixWorld(true);}look('levers');go(150,()=>null);go(90,i=>1-i/90);go(90,i=>i/90);end();}
  say('strap',{worst,old},bad.slice(0,30).join('\n'));expect(bad).toEqual([]);/* as it was, a straight rod went right through them */expect(old).toBeLessThan(-.01);
 });
 it('gets a lamp off and the spare on from anywhere the basket may stop, however slow the pictures come',async()=>{
  const l=LAMPS[5],slow:string[]=[];for(const dt of [DT,.1,.3])for(const x of [-REACH.across,0,REACH.across])for(const z of [-REACH.along,0,REACH.short])for(const up of [REACH.high,REACH.best,REACH.low]){
   const {rig,s,scene,end}=await setup(),lit=new LampRig(l,light,new T.Texture(),scene,STAGE),home=lit.pan.position.clone(),aim=found(l),p=at(l,x,z,up);let t=0,was:ReturnType<typeof carryLamp>|null=null;
   // As the job does it: it only goes on while the hands are there, and slips back when they are not.
   for(const act of ['free','hang'] as const){let held=0,spent=0;while(held<1&&spent<12){if(rig.ready)held=Math.min(1,held+dt/1.5);else held=Math.max(0,held-dt*.8);const c=was=carryLamp(act==='free'?1-held:held,rig.frame(),home,Math.PI-aim.pan,aim.tilt,was);lit.aim(aim);lit.pan.position.copy(c.at);lit.pan.rotation.y=c.yaw;lit.pan.updateMatrixWorld(true);rig.work3d={tilt:lit.tilt,yaw:c.yaw,carry:c,plug:null};rig.sync(dt,p,STILL,null,t+=dt,true);s.update(dt);scene.updateMatrixWorld(true);spent+=dt;}if(spent>5)slow.push([dt,x,z,up,act,spent.toFixed(1)].join(' '));}
   end();}
  expect(slow).toEqual([]);
 });
});
describe('the picture on the lift at Lamp Focus',()=>{
 it('keeps the head and both hands clear of the edges and the buttons, all the way up, at every lamp and down again',async()=>{
  const out:string[]=[],worst={tall:9,wide:9};let old=9;
  for(const s of FOCUS_SHIFTS)for(const [n,id] of s.lamps.entries()){
   const l=FOCUS_LAMPS[id-1],crew=makeMojoCrew('crew',1),rig=await ScissorRig.create(crew.actors[0]),skin=rig.skin=new CrewSkin(crew.actors[0],people.rigger),scene=new T.Scene();scene.add(rig.root);
   const lit=new LampRig(l,light,new T.Texture(),scene,FOCUS_STAGE),spot=focusSpot(l),solids=focusSolids(s),m=new ScissorMotion(spot.x,spot.z,spot.heading),a=new ScissorAssist(),hand=new LampHand(l),stood=new AtLevers(),look={yaw:0,pitch:0,zoom:1};
   const cams=([['tall',390,844],['wide',844,390]] as const).map(([k,w,h])=>({k,c:new T.PerspectiveCamera(60,w/h,.08,90),f:new FocusCamera()})),q=V();let t=0,at:ReturnType<typeof standAt>|null=null,done=false,high=false,down=false,on=0;
   while(t<60&&!down){const p=m.pose,o=done?null:a.next(DT,m,{spot,hand,shift:s,solids,crosser:null});let input=o?o.input:{throttle:0,steer:0,lift:-1};stood.ask(DT,input,m.stopped);if(!stood.there)input={throttle:0,steer:0,lift:0};m.step(DT,input,solids);m.events=[];
    const near=!done&&o?.doing==='lamp';if(near){high=true;if(on>.3)hand.swing(o!.swing.pan,o!.swing.tilt);if(hand.step(DT,o!.clamp&&on>.3,s,t))done=true;}lit.aim(hand.aim);lit.pan.updateMatrixWorld(true);
    rig.lampWork=at=near&&!stood.wanted?standAt(lit.tilt,p,Math.PI-hand.aim.pan,at):null;stood.see(skin,!!at,DT);rig.sync(DT,p,input,null,t+=DT,true);skin.update(DT);scene.updateMatrixWorld(true);on=at?.ok&&skin.grips.L.weight>=1&&skin.grips.R.weight>=1?on+DT:0;down=done&&m.lowered;
    const who=['head','handL','handR'].map((b,i)=>{const w=skin.root.getObjectByName(b)!.getWorldPosition(V());if(!i)w.y+=.16;return w;});
    for(const {k,c,f} of cams){f.follow(c,focusShot(p,l,'chase',c.aspect,look,who).shot,DT,'chase',false,false);c.updateMatrixWorld(true);if(t<1)continue;const r=FREE[k];for(const [i,w] of who.entries()){/* a hand that holds nothing may swing where it likes */if(i&&skin.grips[i===1?'L':'R'].weight<.5)continue;q.copy(w).project(c);const x=.5+q.x/2,y=.5-q.y/2,wide=i?0:HAT/w.clone().applyMatrix4(c.matrixWorldInverse).z/-Math.tan(c.fov*Math.PI/360)/c.aspect/2,room=Math.min(x-wide-r.x0,r.x1-x-wide,y-r.y0,/* upright, the button is on the right; the stick on the left starts lower */(k==='tall'&&x<.7?.78:r.y1)-y);worst[k]=Math.min(worst[k],room);if(room<0)out.push(['shift',s.id,'lamp',id,k,t.toFixed(1)+' s',p.floor.toFixed(1)+' m',['head','left hand','right hand'][i],x.toFixed(2),y.toFixed(2)].join(' '));}
     // While they point it, the mark is in the picture too.
     if(on>1){q.set(l.mark.x,FOCUS_STAGE.y,l.mark.z).project(c);if(Math.abs(q.x)>.95||Math.abs(q.y)>.9)out.push(['shift',s.id,'lamp',id,k,'mark',q.x.toFixed(2),q.y.toFixed(2)].join(' '));
      const b=overShoulder(p,{x:l.mark.x,y:FOCUS_STAGE.y,z:l.mark.z},true,k==='tall'),g=new T.PerspectiveCamera(b.fov,c.aspect,.08,90);g.position.copy(b.eye);g.lookAt(b.target);g.updateMatrixWorld(true);for(const w of who)old=Math.min(old,.5+q.copy(w).project(g).x/2);}}}
   expect(high&&down,'up, done and down again at lamp '+id+', '+n).toBe(true);skin.dispose();crew.dispose();}
  say('in the picture',{worst,old,out:out.length},'\n'+out.filter((_,i)=>i%Math.ceil(out.length/30)===0).join('\n'));expect(out).toEqual([]);/* the camera as it was lost them off the left edge */expect(old).toBeLessThan(.03);
 });
});
