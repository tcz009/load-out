import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beforeAll,describe,expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {floorOf} from '../src/render/arrivals/beats';
import {CrewTurnsUp} from '../src/render/arrivals/crew-turns-up';
import {DownARope} from '../src/render/arrivals/down-a-rope';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {ROPES,spotOf} from '../src/hoists/rigger-down';
import {BEAMS,HALL,SHIFTS,TRUSS,controlAt,overhead,runEnd,solidsOf} from '../src/hoists/truss-plan';
import {jimV3WithoutPictures} from './jim-v3-fixture';
const DT=1/60,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),SIDES=['L','R'] as const;
let rigger:CrewTemplate;
beforeAll(async()=>{rigger=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL('../public/'+CREW_SKINS.rigger,import.meta.url))),''));});
/** The real body on the rope, exactly as the job draws it. */
function onRope(shift:1|2|3=1){
 const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,rigger),way=new DownARope(skin,spotOf(shift)),inner=skin as unknown as {feet:Record<string,{down:boolean}>;targets:Record<string,{at:T.Vector3}>;phase:number};
 const show=(dt:number)=>{skin.update(dt);a.root.updateWorldMatrix(true,true);way.draw();};
 return {a,skin,way,inner,show,at:(t:number,dt=DT)=>{way.place(a,t);show(dt);},bone:(n:string)=>skin.root.getObjectByName(n)!.getWorldPosition(V()),end(){way.dispose();skin.dispose();crew.dispose();}};
}
/** Links of the drawn rope: the end points of each piece. */
function rope(way:DownARope){const mesh=way.root.children.find((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh)!,m=new T.Matrix4(),out:[T.Vector3,T.Vector3][]=[];for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);out.push([V(0,.5,0).applyMatrix4(m),V(0,-.5,0).applyMatrix4(m)]);}return out;}
const gap=(p:T.Vector3,links:[T.Vector3,T.Vector3][])=>Math.min(...links.map(([a,b])=>new T.Line3(a,b).closestPointToPoint(p,true,V()).distanceTo(p)));
/** Every point of the kit that goes with the head: the helmet and its strap. */
function helmet(skin:CrewSkin){let kit:T.SkinnedMesh|null=null;skin.root.traverse(o=>{if(o instanceof T.SkinnedMesh&&/_Kit/.test(o.name))kit=o;});const k=kit as unknown as T.SkinnedMesh,head=k.skeleton.bones.findIndex(b=>b.name==='head'),j=k.geometry.getAttribute('skinIndex'),w=k.geometry.getAttribute('skinWeight'),on:number[]=[];for(let i=0;i<j.count;i+=5)if(j.getX(i)===head&&w.getX(i)>.95)on.push(i);return()=>on.map(i=>k.localToWorld(k.getVertexPosition(i,V())));}
/** Shortest way between two pieces, a to b and c to d. */
function between(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3){const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),uu=u.dot(u)||1e-9,vv=v.dot(v)||1e-9,uv=u.dot(v),uw=u.dot(w),vw=v.dot(w),k=uu*vv-uv*uv,clamp=T.MathUtils.clamp;let i=k>1e-9?clamp((uv*vw-vv*uw)/k,0,1):0;const j=clamp((uv*i+vw)/vv,0,1);i=clamp((uv*j-uw)/uu,0,1);return a.clone().addScaledVector(u,i).distanceTo(c.clone().addScaledVector(v,j));}
const quiet={say:()=>false,state:()=>({busy:false,active:false,currentEvent:null}) as ReturnType<ReturnType<typeof floorOf>['state']>,hush(){}};
describe('the rigger comes down a rope at the end of Truss and Hoists',()=>{
 for(const plan of SHIFTS){const spot=spotOf(plan.id);
  it('shift '+plan.id+': fists closed on the rope, no jumps, and boots that stay put once they are down',()=>{
   const p=onRope(plan.id),{way,a}=p,seen:Record<string,number>={body:0,turn:0,fist:0,reach:0,knee:0,grip:0,ring:0,boot:0,sole:9},last:{p?:T.Vector3;yaw?:number;L?:T.Vector3;R?:T.Vector3;kL?:T.Vector3;kR?:T.Vector3}={},landed:Record<string,T.Vector3>={},most=(k:string,v:number)=>{seen[k]=Math.max(seen[k],v);};
   for(let t=0;t<=way.seconds;t+=DT){
    p.at(t);const at=a.root.position.clone(),yaw=a.root.rotation.y;
    if(last.p){most('body',at.distanceTo(last.p)/DT);most('turn',Math.abs(yaw-last.yaw!)/DT);}
    for(const s of SIDES){const f=a.root.worldToLocal(p.skin.fist(s,V())),k=a.root.worldToLocal(p.bone('shin'+s));if(last[s]){/* walking off, the arms swing as everybody's do */if(t<way.down+1.7)most('fist',f.distanceTo(last[s]!)/DT);if(t<way.down+1.4)most('knee',k.distanceTo(last[('k'+s) as 'kL']!)/DT);}last[s]=f;last[('k'+s) as 'kL']=k;}
    last.p=at;last.yaw=yaw;expect(at.y).toBeGreaterThanOrEqual(0);
    if(t<way.down+.5){const links=rope(way);for(const s of SIDES){most('grip',gap(p.skin.fist(s,V()),links));most('reach',a.root.worldToLocal(p.skin.fist(s,V())).distanceTo(p.skin.grips[s].at));}most('ring',Math.hypot(p.skin.chestRing(V())!.x-spot.x,p.skin.chestRing(V())!.z-spot.z));expect(gap(V(spot.x,spot.beam-.1,spot.z),links)).toBeLessThan(.02);}
    for(const s of SIDES){const boot=p.bone('foot'+s);seen.sole=Math.min(seen.sole,boot.y);if(t>way.down+DT&&t<way.down+1.4){landed[s]??=boot.clone();most('boot',boot.distanceTo(landed[s]));}}
   }
   console.log('shift '+plan.id,JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,+v.toFixed(4)]))),'seconds',way.seconds.toFixed(2));
   expect(seen.grip).toBeLessThan(.012);expect(seen.reach).toBeLessThan(.01);expect(seen.ring).toBeLessThan(.12);expect(seen.boot).toBeLessThan(.004);expect(seen.sole).toBeGreaterThan(0);
   expect(seen.body).toBeLessThan(2.3);expect(seen.turn).toBeLessThan(2.5);expect(seen.fist).toBeLessThan(3);expect(seen.knee).toBeLessThan(2);expect(last.p!.distanceTo(V(spot.to.x,0,spot.to.z))).toBeLessThan(.01);
   // Going down is not a fall.
   expect(way.height(0)).toBeGreaterThan(4.5);expect(way.height(way.down)).toBe(0);expect((way.height(way.down-DT)-0)/DT).toBeLessThan(.1);p.end();
  });
  it('shift '+plan.id+': clear of the truss, pipe, control, cases, walkers and crew all the way',()=>{
   const q=onRope(plan.id),{way,a}=q,c=controlAt(plan),people=[{x:c.x,z:c.z+.68},{x:plan.x0-1.9,z:2.5}],high=[{x:(plan.x0+runEnd(plan))/2,z:0,hx:(runEnd(plan)-plan.x0)/2,hz:TRUSS.half+.3,y0:plan.trim-.2,y1:9,id:'truss'},...overhead(plan).filter(o=>o.id==='pipes')];
   expect(BEAMS.xs).toContain(ROPES[plan.id].x);
   for(let t=0;t<=way.seconds;t+=.05){way.place(a,t);const p=a.root.position,out=(s:{x:number;z:number;hx:number;hz:number})=>Math.hypot(Math.max(0,Math.abs(p.x-s.x)-s.hx),Math.max(0,Math.abs(p.z-s.z)-s.hz));
    if(p.y<1.2)for(const s of solidsOf(plan,[]))expect(out(s),s.id).toBeGreaterThan(.35);for(const s of high)if(p.y+1.9>s.y0!&&p.y<s.y1!)expect(out(s),s.id).toBeGreaterThan(.5);
    for(const o of people)expect(Math.hypot(p.x-o.x,p.z-o.z)).toBeGreaterThan(.9);
    for(const w of plan.walks)expect(Math.abs(p.x-w.path.from.x)).toBeGreaterThan(1);
    expect(p.x).toBeGreaterThan(HALL.x0+1);expect(p.x).toBeLessThan(HALL.x1-1);
   }
   q.end();
  });
 }
 it('keeps the rope off the face and helmet, and the legs hang with bent knees',()=>{
  const p=onRope(),hat=helmet(p.skin);let least=9;p.at(0,0);
  for(let t=0;t<p.way.down+1.4;t+=.1){p.at(t,.1);const links=rope(p.way).filter(([a])=>Math.abs(a.y-p.a.root.position.y-1.5)<.5);let now=9;for(const q of hat())now=Math.min(now,gap(q,links));least=Math.min(least,now);if(now<.03)console.log('close',(t-p.way.down).toFixed(1),now.toFixed(3));
   if(t<p.way.down-.8)for(const s of SIDES){const hip=p.bone('thigh'+s),knee=p.bone('shin'+s),foot=p.bone('foot'+s);expect(knee.clone().sub(hip).angleTo(foot.clone().sub(knee)),'knee '+s).toBeGreaterThan(.45);}}
  console.log('rope to helmet',least.toFixed(3));expect(least).toBeGreaterThan(.02);p.end();
 });
 it('walks off without going through the rope that is left hanging',()=>{const p=onRope();let least=9;for(let t=p.way.down+1.75;t<=p.way.seconds;t+=DT){p.at(t);const at=p.a.root.position;for(const [a] of rope(p.way))if(a.y>.75&&a.y<1.75){const off=Math.hypot(a.x-at.x,a.z-at.z);least=Math.min(least,off);expect(off,'at '+t.toFixed(2)).toBeGreaterThan(.2);}}console.log('rope to their middle',least.toFixed(3));p.end();});
 it('keeps arms, hands and legs clear of the rope on the way past it',()=>{
  const p=onRope(),limbs:[string,string,number][]=[];for(const s of ['L','R'])limbs.push(['upper_arm'+s,'forearm'+s,.05],['forearm'+s,'hand'+s,.045],['hand'+s,'middle1'+s,.045],['middle1'+s,'middle3'+s,.03],['thigh'+s,'shin'+s,.08],['shin'+s,'foot'+s,.055]);
  let least=9,which='';
  // Legs from the landing on, arms from the first step: until then the hands are on the rope.
  for(let t=p.way.down;t<=p.way.seconds;t+=DT){p.at(t);const cord=rope(p.way);for(const [from,to,round] of limbs){if(t<p.way.down+1.75&&!/thigh|shin/.test(from))continue;const from3=p.bone(from),to3=p.bone(to);for(const [u,v] of cord){if(Math.min(u.y,v.y)>1.8)continue;const off=between(from3,to3,u,v)-round;if(off<least){least=off;which=from+' at '+(t-p.way.down).toFixed(2);}}}}
  // The coil on the floor is .18 m round its middle: no boot comes down on it.
  const lying=p.way.root.children.find(o=>o instanceof T.Mesh&&o.geometry instanceof T.TubeGeometry)!.position;let coil=9;for(let t=p.way.down;t<=p.way.seconds;t+=DT){p.at(t);for(const s of SIDES)if(p.inner.feet[s].down)for(const n of ['foot'+s,'toe'+s]){const f=p.bone(n);coil=Math.min(coil,Math.hypot(f.x-lying.x,f.z-lying.z));}}console.log('boot to the middle of the coil',coil.toFixed(3));expect(coil).toBeGreaterThan(.24);
  console.log('rope to arms and legs',least.toFixed(3),which);expect(least,which).toBeGreaterThan(.02);p.end();});
 it('says only their own line, puts a real thumb up, and stands with empty hands when skipped',()=>{
  let on=false;const said:string[]=[],floor={...quiet,say:(l:string)=>{said.push(l);return on=true;},state:()=>({busy:false,active:on,currentEvent:on?'rigger-finish':null}) as ReturnType<typeof quiet.state>,hush(){on=false;}},p=onRope(),turn=new CrewTurnsUp(p.a,p.way,{floor,line:'rigger-finish',skin:()=>p.skin,reducedMotion:false}),step=()=>{turn.update(DT);p.show(DT);},run=(stage:string)=>{for(let i=0;i<900&&turn.stage!==stage;i++)step();expect(turn.stage).toBe(stage);};
  turn.start();run('stopped');expect(p.skin.grips.L.weight+p.skin.grips.R.weight+p.skin.aloft).toBe(0);run('talking');on=false;run('thumbs up');expect(said).toEqual(['rigger-finish']);for(let i=0;i<50;i++)step();
  const hand=p.bone('handR'),tip=p.bone('thumb3R'),knuckle=p.bone('middle1R');expect(hand.y).toBeGreaterThan(1);expect(tip.y).toBeGreaterThan(hand.y+.04);expect(tip.y).toBeGreaterThan(knuckle.y+.03);
  turn.skip();for(let i=0;i<60;i++)step();expect(turn.over).toBe(true);expect(p.bone('handR').y).toBeLessThan(1);expect(p.a.root.position.y).toBe(0);p.end();
 });
});
