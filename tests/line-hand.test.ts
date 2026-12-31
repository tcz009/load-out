import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
import {LineHand,lineJoints,type LinePiece} from '../src/barrier/line-hand';
import {BARRIER_LINES} from '../src/barrier/barrier-lines';

const DT=1/60;
// The Heras rack stands where it does in the job, and nobody cuts through it.
const RACK:PedestrianSolid={id:'rack',x:-3.4,z:3.34,halfX:1.625,halfZ:1.25};
const solidsOf=(p:readonly LinePiece[]):PedestrianSolid[]=>p.map((q,i)=>q.kind==='foot'?{id:'f'+i,x:q.x,z:q.z,halfX:.35,halfZ:.15}:{id:'p'+i,x:q.x,z:q.z,halfX:q.width/2,halfZ:.09,yaw:q.yaw});
describe('Walking a finished line',()=>{
 for(const {id,pieces} of BARRIER_LINES)it(id+': every joint can be reached, and the loose one is found and fixed',()=>{
  const joints=lineJoints(pieces),up=pieces.filter(p=>p.kind!=='foot').length;expect(joints.length,id).toBeGreaterThan(0);expect(joints.length).toBeLessThan(up);
  const team=makeMojoCrew('crew',1),a=team.actors[0],people=new PedestrianActors(),solids=[...solidsOf(pieces),...id.startsWith('heras')?[RACK]:[]],groups=pieces.map(p=>{const g=new T.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;return g;}),rest=groups.map(g=>g.position.clone());
  a.root.position.set(-.5,0,5);const clips=id.startsWith('heras')?{art:joints.map(()=>new T.Group()),bag:new T.Group(),tool:new T.Group(),y:1.5}:undefined;clips?.bag.position.set(-5.2,0,5.4);
  const hand:LineHand=new LineHand({actor:a,audio:{playYard:async()=>{}} as never,move:(q,to,s,budget)=>people.move(q.root,to,s,budget),solids:()=>[...solids,...hand.bagSolids()],still:()=>false,beat:()=>{},height:clips?1.3:.95,clips},pieces,groups,.6);
  let turn=0,time=0,reach=0;const play=(run:Generator<void,void,number>)=>{run.next();let was=a.root.rotation.y,t=0;while(!hand.advance(run,DT)){t+=DT;time+=DT;expect(t,'stuck').toBeLessThan(40);const w=Math.abs(Math.atan2(Math.sin(a.root.rotation.y-was),Math.cos(a.root.rotation.y-was)))/DT;turn=Math.max(turn,w);was=a.root.rotation.y;expect(pedestrianClear(a.root.position,solids,.25),id+' inside something at '+t.toFixed(2)).toBe(true);}};
  if(clips){for(const k of joints.keys()){play(hand.clip(k));expect(clips.art[k].visible).toBe(true);}play(hand.bagHome(new T.Vector3(-5.2,0,5.4)));}
  hand.loosen();const loose=joints[hand.loose].b;expect(groups[loose].position.distanceTo(rest[loose])).toBeGreaterThan(.01);
  for(const [k,j] of joints.entries()){play(hand.walk(k));expect(hand.at).toBe(k);const far=Math.hypot(a.root.position.x-j.x,a.root.position.z-j.z);expect(far,'joint '+k+' at '+j.x.toFixed(2)+','+j.z.toFixed(2)+' from '+a.root.position.x.toFixed(2)+','+a.root.position.z.toFixed(2)).toBeLessThan(.72);reach=Math.max(reach,far);}
  play(hand.walk(hand.loose));play(hand.tighten());expect(groups[loose].position.distanceTo(rest[loose])).toBeLessThan(1e-6);expect(hand.fixed).toBe(true);
  console.log(id+': '+joints.length+' joints, '+time.toFixed(0)+' s all told, furthest reach '+reach.toFixed(2)+' m, turn '+turn.toFixed(1)+' rad/s');
  expect(reach).toBeLessThan(.72);expect(turn).toBeLessThan(6.5);expect(people.violations).toBe(0);team.dispose();
 });
});
