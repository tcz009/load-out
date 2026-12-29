import * as T from 'three';
import { makeMojoCrew } from './mojo-crew-actor';

/**
 * Decorative choreography for the fictional Working Site stage.
 * All positions are local to that stage: deck y=1.04, x in ±11.5,
 * z in ±3.5. Nothing here is a real stage safety or performance plan.
 */
export type WorkingStagePhase = 'load-in' | 'show' | 'strike' | 'complete';
type Actor = ReturnType<typeof makeMojoCrew>['actors'][number];
export type WorkingStageRole = 'technician' | 'performer';
export interface StageActorMotion {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  walking: boolean;
  crouch: number;
  reach: number;
  gripHeight: number;
  posePhase: number;
}

const deck = 1.04;
const tau = Math.PI * 2;
const smooth = (v: number) => v*v*(3-2*v);
const wrap = (x: number, length: number) => ((x % length) + length) % length;
const lerp = (a: number, b: number, t: number) => a+(b-a)*t;
const face = (dx: number, dz: number) => Math.atan2(dx, dz);
const angleAt = (a: number, b: number, t: number) =>
  a+Math.atan2(Math.sin(b-a), Math.cos(b-a))*t;

export function stageActorMotion(role: WorkingStageRole, side: -1 | 1, time: number, reduced = false): StageActorMotion {
  const t = Number.isFinite(time) ? time : 0;
  if (role === 'performer') {
    const beat = tau * (t*.68+(side === 1 ? .21 : 0));
    const drift = reduced ? 0 : Math.sin(beat*.5)*.72;
    // Two performers work their own wing; their paths never cross the
    // DJ riser, monitor wall, mic stand, or stage edges.
    return {
      x:side*5.75+drift, y:deck+(reduced?0:Math.max(0, Math.sin(beat))*.065),
      z:1.62+(reduced?0:.22*Math.cos(beat*.5)),
      yaw:reduced?0:.25*Math.sin(beat*.5),
      pitch:reduced?0:.055*Math.sin(beat), roll:reduced?0:.075*Math.cos(beat),
      walking:!reduced, crouch:reduced?0:.12*(1-Math.sin(beat)),
      reach:reduced?.46:.36+.44*(1+Math.sin(beat*.5+1.1))*.5,
      gripHeight:reduced?.9:.78+.70*(1+Math.sin(beat*.5))*.5,
      posePhase:reduced?0:beat,
    };
  }

  // The technicians tour distinct areas: walk in from the outside wing,
  // inspect, walk to the front-side check point, check, and return.
  // Different phase offsets keep both technicians from mirroring one another.
  const points = [
    {x:side*8.4,z:-1.45}, {x:side*4.6,z:-1.45}, {x:side*6.15,z:1.52}
  ];
  if (reduced) return {
    ...points[1],y:deck,yaw:Math.PI,pitch:0,roll:0,walking:false,
    crouch:.17,reach:.58,gripHeight:.88,posePhase:0
  };
  const durations = [3.8, 2.6, 3.1, 2.6, 3.7, 1.2];
  const steps = [
    {from:0,to:1,check:false}, {from:1,to:1,check:true},
    {from:1,to:2,check:false}, {from:2,to:2,check:true},
    {from:2,to:0,check:false}, {from:0,to:0,check:true}
  ];
  const length = durations.reduce((a,b)=>a+b,0);
  let elapsed=wrap(t+(side===1?4.55:0),length);
  let k=0;
  while(k<durations.length-1 && elapsed>=durations[k]) {elapsed-=durations[k];k++;}
  const step=steps[k], a=points[step.from], b=points[step.to], u=elapsed/durations[k], f=smooth(u);
  const previous=points[(step.from+2)%3], next=points[(step.to+1)%3];
  const travelYaw=face(b.x-a.x,b.z-a.z);
  const incomingYaw=face(a.x-previous.x,a.z-previous.z);
  const outgoingYaw=face(next.x-b.x,next.z-b.z);
  // Direction changes are made during a pause, blended at each end.
  let yaw=travelYaw;
  if(step.check){
    const inspectYaw=step.from===1?Math.PI:step.from===2?.20*side:-Math.PI/2*side;
    yaw=u<.24?angleAt(incomingYaw,inspectYaw,smooth(u/.24)):
      u>.76?angleAt(inspectYaw,outgoingYaw,smooth((u-.76)/.24)):inspectYaw;
  }
  const checking = step.check ? Math.sin(u*Math.PI)**2 : 0;
  return {
    x:lerp(a.x,b.x,f), y:deck, z:lerp(a.z,b.z,f), yaw,
    pitch:0,roll:0,walking:!step.check,
    crouch:checking*(step.from===2?.68:.28),reach:step.check?.28+.52*checking:0,
    gripHeight:step.from===2?.48:1.10,posePhase:t*7.25+side*.6,
  };
}

/** From the middle of the mixer to the middle of each deck: they sit side by side, with a finger's width between. */
export const DJ_DECK_APART = .355;
/** Where the DJ stands behind the decks, on their own step, in the stage's frame. */
export const DJ_SPOT = {x:0, y:1.57, z:.22} as const;
/** The DJ: boots planted, the beat taken in the knees and hips, hands on the decks. Now and then an arm goes up for the crowd. */
/** How far the DJ's arm is up, 0 to 1. The crowd follows it a moment later. */
export function djArmUp(time: number, reduced = false) {
  if (reduced||!Number.isFinite(time)) return 0;
  const bar=wrap(time+5,13);
  return smooth(Math.min(1,Math.max(0,Math.min(bar/.6,(4.6-bar)/.6))));
}

export function djMotion(time: number, reduced = false) {
  const t=reduced||!Number.isFinite(time)?0:time, beat=t*3.7;
  const up=djArmUp(t,reduced);
  const rest=(side: -1 | 1) => new T.Vector3((side<0?-.10:.36)+(reduced?0:.035*Math.sin(t*1.85+side)),1.01,.49);
  // Index 0 is the hand at -x, the way every figure takes them.
  const hands=[rest(-1).lerp(new T.Vector3(-.34,1.56+.07*Math.sin(beat*2),.20),up),rest(1)];
  return {yaw:reduced?0:-.10*Math.sin(t*1.85),roll:reduced?0:.035*Math.sin(beat*.5),crouch:reduced?.04:.03+.15*Math.sin(beat)**2,hands};
}

function applyMotion(actor: Actor, m: StageActorMotion) {
  actor.root.position.set(m.x,m.y,m.z);
  actor.root.rotation.set(m.pitch,m.yaw,m.roll);
  actor.pose(m.posePhase,m.walking,m.crouch,m.reach,m.gripHeight);
}

/**
 * Owns two native technician actors and two native performer actors.
 * The optional DJ is borrowed from WorkingSiteShift; this object only poses
 * it, never disposes it. The DJ stands in the scene beside the stage group, not in it: a finished 3D
 * person plans their own footsteps from where their figure stands in the scene.
 */
export function createWorkingSiteStageMotion(stage: T.Group, dj?: Actor) {
  const group=new T.Group();
  group.name='working-site-active-stage';
  const technicians=makeMojoCrew('crew');
  const performers=makeMojoCrew('performer');
  const groups=[technicians,performers];
  for(const [i, actor] of [...technicians.actors,...performers.actors].entries()){
    actor.root.name=(i<2?'stage-technician-':'stage-performer-')+(i%2===0?'left':'right');
    actor.root.visible=false;
    group.add(actor.root);
  }
  // The two performers use the existing character models, with independent
  // materials. Distinct costume colours make motion easy to read at a distance.
  performers.actors.forEach((actor,i)=>actor.root.traverse(o=>{
    if(o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial && o.material.color.getHex()===0x473568){
      o.material.color.setHex(i===0?0x8245a6:0x237b86);
    }
  }));
  stage.add(group);
  let disposed=false;
  let visibleTechnicians=0, visiblePerformers=0;
  function update(phase: WorkingStagePhase, time: number, publicOpen: boolean, reduced = false, djOn = phase==='show' && publicOpen) {
    if(disposed)return;
    const open=phase==='show' && publicOpen;
    const working=phase==='load-in'||phase==='strike';
    visibleTechnicians=working?2:0;
    visiblePerformers=open?2:0;
    technicians.actors.forEach((actor,i)=>{
      actor.root.visible=working;
      if(working)applyMotion(actor,stageActorMotion('technician',i===0?-1:1,time+(phase==='strike'?8.1:0),reduced));
    });
    performers.actors.forEach((actor,i)=>{
      actor.root.visible=open;
      if(open)applyMotion(actor,stageActorMotion('performer',i===0?-1:1,time,reduced));
    });
    if(dj) {
      dj.root.visible=djOn;
      if(djOn){
        const m=djMotion(time,reduced);
        dj.root.position.copy(DJ_SPOT).add(stage.position);dj.root.rotation.set(0,m.yaw,m.roll);
        dj.pose(0,false,m.crouch,1,1.01,{hands:m.hands});
      }
    }
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    visibleTechnicians=visiblePerformers=0;
    for(const actors of groups)actors.dispose();
    group.removeFromParent();
  }
  return {group,update,dispose,get visibleTechnicians(){return visibleTechnicians},get visiblePerformers(){return visiblePerformers}};
}
