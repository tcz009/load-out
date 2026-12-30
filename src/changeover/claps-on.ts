import {walkPhase} from '../barrier/mojo-motion';
import type {CrewActor} from '../barrier/section-carry';
import type {Way} from '../render/arrivals/crew-turns-up';
import {planWalk,type StepPoint,type WalkPlan} from '../render/crew-steps';
import {Vector3} from 'three';
/** How the DJ turns up on Band Changeover: out of the wing and down to the front of the stage, clapping the crowd in all
 * the way, and there they stop and say it to them. Whoever is standing about is walked round. */
/** GUESS: beside the MC's microphone, facing the crowd. */
export const FRONT={x:3.3,z:2.95} as const,FROM={x:11.25,z:1.5} as const;
const ease=(u:number)=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
/** Claps a second, how high the hands are, and how long they take to come up and to go down again. */
const CLAPS=1.9,HANDS={y:1.2,z:.36,apart:.12,palm:.004},UP=.7,DOWN=.9;
export class ClapsOn implements Way{
 private walk:WalkPlan;
 constructor(private readonly face:StepPoint){this.walk=planWalk([FROM,FRONT],-Math.PI/2,this.yaw);}
 /** Everybody is where they are going to stand: this is the way round them. */
 round(route:readonly StepPoint[]){const [a,b]=route;this.walk=planWalk(route,Math.atan2(b.x-a.x,b.z-a.z),this.yaw);}
 private get yaw(){return Math.atan2(this.face.x-FRONT.x,this.face.z-FRONT.z);}
 get seconds(){return this.walk.seconds;}
 at(time:number){return this.walk.at(time);}
 place(actor:CrewActor,time:number){
  const f=this.walk.at(time),clap=ease(time/UP)*ease((this.seconds-time)/DOWN),gap=HANDS.palm+HANDS.apart*(1+Math.cos(time*CLAPS*Math.PI*2))/2;
  actor.root.position.set(f.x,0,f.z);actor.root.rotation.set(0,f.yaw,0);
  actor.pose(walkPhase(f.gone),f.moving,0,clap,1,clap>0?{hands:[new Vector3(-gap,HANDS.y,HANDS.z),new Vector3(gap,HANDS.y,HANDS.z)],clap}:undefined);
 }
}
