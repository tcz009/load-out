import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {CRANE} from '../src/crane/crane-motion';
import {craneMove,newCraneJob,runCrane,type CraneJob} from '../src/plant/crane-job';
import {CRANE_FREE,craneSide,craneView,type P3,type View} from '../src/plant/crane-view';
import {STAGES,type Stage} from '../src/plant/training';
/** The crane's picture, measured all the way through each lift the way it is drawn: eased, at thirty a second. */
const V=(p:P3)=>new T.Vector3(p.x,p.y,p.z),DT=1/30;
const CAB=new T.Box3(new T.Vector3(-1.3,0,1.9),new T.Vector3(1.3,2.9,4.3)),DECK=new T.Box3(new T.Vector3(-1.3,0,-4.4),new T.Vector3(1.3,1.5,1.9));
function boom(j:CraneJob){const p=j.m.pose,s=Math.sin(p.slew),c=Math.cos(p.slew),at=(y:number,z:number)=>new T.Vector3(s*z+c*CRANE.side,y,CRANE.slewZ+c*z-s*CRANE.side),f=p.r-CRANE.foot;return new T.Line3(at(CRANE.footY,CRANE.foot),at(CRANE.footY+Math.sqrt(CRANE.boom**2-f*f),p.r));}
const q=new T.Vector3(),w=new T.Vector3();
function hidden(eye:T.Vector3,to:T.Vector3,b:T.Line3){for(let i=0;i<=60;i++){q.copy(eye).lerp(to,i/60*.985);b.closestPointToPoint(q,true,w);if(q.distanceTo(w)<.45)return 'behind the boom';}const r=new T.Ray(eye,to.clone().sub(eye).normalize());for(const k of [CAB,DECK]){const h=r.intersectBox(k,q);if(h&&h.distanceTo(eye)<to.distanceTo(eye)-.1)return 'behind the cab';}return '';}
/** The longest each thing is out of sight in one go, in seconds. */
function watch(stage:Stage,aspect:number,view:(j:CraneJob,wide:number)=>View){
 const j=newCraneJob(stage),now=new Map<string,number>(),worst:Record<string,number>={};let side=0,wide=0,eye:T.Vector3|null=null,to=new T.Vector3();
 for(let t=0;t<120;t+=DT){
  const o=craneMove(j);runCrane(j,DT,o.input,o.hold);j.told=[];if(String(j.part)==='done')break;side=craneSide(j,side);if(j.part==='legs')wide=side;wide+=Math.max(-DT*1.8,Math.min(DT*1.8,side-wide));if(j.part==='legs')continue;
  const v=view(j,wide),k=1-Math.exp(-6*DT);if(!eye){eye=V(v.eye);to=V(v.target);}else{eye.lerp(V(v.eye),k);to.lerp(V(v.target),k);}
  const cam=new T.PerspectiveCamera(v.fov,aspect,.1,200);cam.position.copy(eye);cam.lookAt(to);cam.updateMatrixWorld();
  const l=j.m.load,m=j.c.mark,see:[string,P3][]=[['hook',{...j.m.hook,y:j.m.pose.h}]];if(j.part!=='home')see.push(['load',{x:l.x,y:l.y+.3,z:l.z}]);if(j.part==='lift'||j.part==='carry')see.push(['mark',{x:m.x,y:m.y+.05,z:m.z}]);
  if(j.part==='carry'&&Math.hypot(m.x-l.x,m.z-l.z)<3.4)see.push(['banksman',{x:j.c.mate.x,y:1.4,z:j.c.mate.z}]);
  const b=boom(j);for(const [name,p] of see){const u=V(p).project(cam),free=CRANE_FREE[aspect<.8?'tall':'wide'],why=hidden(eye,V(p),b)||(u.x<free.l-.1||u.x>free.r+.1||u.y>free.t+.1||u.y<free.b-.1?'under the buttons':'');for(const r of ['behind the boom','behind the cab','under the buttons']){const key=name+' '+r,n=why===r?(now.get(key)??0)+DT:0;now.set(key,n);if(n>.01)worst[key]=Math.max(worst[key]??0,n);}}
 }
 expect(j.part).toBe('done');return worst;
}
const SHAPES:[string,number][]=[['upright',390/844],['small upright',320/568],['sideways',844/390],['small sideways',568/320]];
describe('the crane picture',()=>{
 for(const stage of STAGES)for(const [name,aspect] of SHAPES)it(stage+', '+name+': the hook, the load, the mark and the banksman are in clear sight and clear of the buttons all the way',()=>{
  // Less than six tenths is the picture going from one side to the other.
  for(const [what,long] of Object.entries(watch(stage,aspect,(j,wide)=>craneView(j,wide,aspect))))expect(long,what).toBeLessThan(.6);
 });
 it('and this would have caught the picture from behind the boom',()=>{
  const old=(j:CraneJob):View=>{const p=j.m.pose,s=Math.sin(p.slew),c=Math.cos(p.slew),at=(out:number,right:number,y:number)=>({x:s*out-c*right,y,z:CRANE.slewZ+c*out+s*right});return {eye:at(-4.6,2.5,7.2),target:at(p.r*.86,-.1,(j.m.hooked?j.m.load.y+.3:p.h)*.45),fov:64};};
  expect(Math.max(...Object.values(watch('practice',390/844,old)))).toBeGreaterThan(2);
 });
});
