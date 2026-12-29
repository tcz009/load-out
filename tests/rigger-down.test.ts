import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {floorOf} from '../src/render/arrivals/beats';
import {CrewTurnsUp} from '../src/render/arrivals/crew-turns-up';
import {DownARope} from '../src/render/arrivals/down-a-rope';
import {Portrait,RIGGER} from '../src/render/arrivals/portrait';
import {ROPES,spotOf} from '../src/hoists/rigger-down';
import {BEAMS,HALL,SHIFTS,TRUSS,controlAt,overhead,runEnd,solidsOf} from '../src/hoists/truss-plan';
const DT=1/60,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Links of the drawn rope: the end points of each piece. */
function rope(way:DownARope){const mesh=way.root.children.find((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh)!,m=new T.Matrix4(),out:[T.Vector3,T.Vector3][]=[];for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);out.push([V(0,.5,0).applyMatrix4(m),V(0,-.5,0).applyMatrix4(m)]);}return out;}
const gap=(p:T.Vector3,links:[T.Vector3,T.Vector3][])=>Math.min(...links.map(([a,b])=>new T.Line3(a,b).closestPointToPoint(p,true,V()).distanceTo(p)));
const quiet={say:()=>false,state:()=>({busy:false,active:false,currentEvent:null}) as ReturnType<ReturnType<typeof floorOf>['state']>,hush(){}};
describe('the rigger comes down a rope at the end of Truss and Hoists',()=>{
 for(const plan of SHIFTS){const spot=spotOf(plan.id);
  it('shift '+plan.id+': hands on the rope, no jumps, and boots that stay put once they are down',()=>{
   const who=new Portrait(RIGGER),way=new DownARope(who,spot),a=who.actor;let last:{p:T.Vector3;yaw:number}|null=null,landed:T.Vector3|null=null,most=0,turn=0;
   for(let t=0;t<=way.seconds;t+=DT){
    way.place(a,t);a.root.updateMatrixWorld(true);const p=a.root.position.clone(),yaw=a.root.rotation.y;
    if(last){most=Math.max(most,p.distanceTo(last.p)/DT);turn=Math.max(turn,Math.abs(yaw-last.yaw)/DT);}last={p,yaw};expect(p.y).toBeGreaterThanOrEqual(0);
    if(t<way.down+.5){const links=rope(way);for(const h of [0,1] as const)expect(gap(a.root.localToWorld(who.palm(h)),links),'hand '+h+' at '+t.toFixed(2)).toBeLessThan(.02);expect(gap(V(spot.x,spot.beam-.1,spot.z),links)).toBeLessThan(.02);}
    if(t>way.down&&t<way.down+1.4){landed??=p.clone();expect(p.distanceTo(landed),'boots at '+t.toFixed(2)).toBeLessThan(.004);}
   }
   expect(most).toBeLessThan(2.3);expect(turn).toBeLessThan(2.5);expect(last!.p.distanceTo(V(spot.to.x,0,spot.to.z))).toBeLessThan(.01);
   // Going down is not a fall.
   expect(way.height(0)).toBeGreaterThan(4.5);expect(way.height(way.down)).toBe(0);expect((way.height(way.down-DT)-0)/DT).toBeLessThan(.1);way.dispose();who.dispose();
  });
  it('shift '+plan.id+': clear of the truss, pipe, control, cases, walkers and crew all the way',()=>{
   const who=new Portrait(RIGGER),way=new DownARope(who,spot),a=who.actor,c=controlAt(plan),people=[{x:c.x,z:c.z+.68},{x:plan.x0-1.9,z:2.5}],high=[{x:(plan.x0+runEnd(plan))/2,z:0,hx:(runEnd(plan)-plan.x0)/2,hz:TRUSS.half+.3,y0:plan.trim-.2,y1:9,id:'truss'},...overhead(plan).filter(o=>o.id==='pipes')];
   expect(BEAMS.xs).toContain(ROPES[plan.id].x);
   for(let t=0;t<=way.seconds;t+=.05){way.place(a,t);const p=a.root.position,out=(s:{x:number;z:number;hx:number;hz:number})=>Math.hypot(Math.max(0,Math.abs(p.x-s.x)-s.hx),Math.max(0,Math.abs(p.z-s.z)-s.hz));
    if(p.y<1.2)for(const s of solidsOf(plan,[]))expect(out(s),s.id).toBeGreaterThan(.35);for(const s of high)if(p.y+1.9>s.y0!&&p.y<s.y1!)expect(out(s),s.id).toBeGreaterThan(.5);
    for(const q of people)expect(Math.hypot(p.x-q.x,p.z-q.z)).toBeGreaterThan(.9);
    for(const w of plan.walks)expect(Math.abs(p.x-w.path.from.x)).toBeGreaterThan(1);
    expect(p.x).toBeGreaterThan(HALL.x0+1);expect(p.x).toBeLessThan(HALL.x1-1);
   }
   way.dispose();who.dispose();
  });
 }
 it('walks off without going through the rope that is left hanging',()=>{const spot=spotOf(1),who=new Portrait(RIGGER),way=new DownARope(who,spot);for(let t=way.down+1.75;t<=way.seconds;t+=DT){way.place(who.actor,t);const p=who.actor.root.position;for(const [a] of rope(way))if(a.y>.75&&a.y<1.75)expect(Math.hypot(a.x-p.x,a.z-p.z),'at '+t.toFixed(2)).toBeGreaterThan(.2);}way.dispose();who.dispose();});
 it('moves the mouth only for their own line, shows a real thumb, and is there with an empty hand when skipped',()=>{
  let on=false,loud=.2;const floor={...quiet,say:()=>(on=true),state:()=>({busy:false,active:on,currentEvent:on?'rigger-finish':null}) as ReturnType<typeof quiet.state>,loud:()=>loud,hush(){on=false;}},who=new Portrait(RIGGER),way=new DownARope(who,spotOf(1)),turn=new CrewTurnsUp(who.actor,way,{floor,line:'rigger-finish',figure:who,reducedMotion:false}),run=(stage:string)=>{for(let i=0;i<900&&turn.stage!==stage;i++)turn.update(DT);expect(turn.stage).toBe(stage);};
  turn.start();run('stopped');expect(who.open).toBe(0);run('talking');for(let i=0;i<20;i++)turn.update(DT);expect(who.open).toBeGreaterThan(.5);loud=0;for(let i=0;i<30;i++)turn.update(DT);expect(who.open).toBeLessThan(.02);
  on=false;run('thumbs up');for(let i=0;i<50;i++)turn.update(DT);const hand=who.actor.hands[0];expect(hand.position.y).toBeGreaterThan(1.2);expect(V(0,0,1).applyQuaternion(hand.quaternion).y).toBeGreaterThan(.95);
  turn.skip();turn.update(DT);expect(turn.over).toBe(true);expect(hand.position.y).toBeLessThan(1);expect(who.actor.root.position.y).toBe(0);way.dispose();who.dispose();
 });
});
