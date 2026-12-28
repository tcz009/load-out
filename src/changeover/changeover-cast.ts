import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import {at} from '../plant/forklift-motion';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {DECK,STEPS,stepsSpot,type ShiftPlan} from './changeover-plan';
import {stepsRiser,type ChangeSave} from './changeover-state';
import {StageWalk} from './stage-walk';
import {weldStatic} from '../render/scene-performance';
import type {Stock} from './changeover-venue';
/** Two stagehands in black, a stage manager in the wing, and the act. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),BLACKS=[0x17191d,0x1d2026];
type Troupe=ReturnType<typeof makeMojoCrew>;
/** The shared people, dressed in stage blacks or in the act's own colours. */
function dress(t:Troupe,shirts:readonly number[],legs:readonly number[]){t.actors.forEach((a,i)=>{let torso:T.MeshStandardMaterial|undefined;a.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial,c=m.color.getHex();if(c===0x473568){torso=m;m.color.set(shirts[i%shirts.length]);}else if(c===0x283949)m.color.set(legs[i%legs.length]);});void torso;a.root.traverse(o=>{if(o instanceof T.Mesh&&(o.material as T.MeshStandardMaterial).color.getHex()===0x3f4a53&&o.scale.y<.24)(o.material as T.MeshStandardMaterial).color.set(shirts[i%shirts.length]);});});return oneBody(t);}
/** Head, face, hair and trunk move as one, so they are drawn as one. */
function oneBody(t:Troupe):Troupe{const made:T.Mesh[]=[];for(const a of t.actors)for(const g of a.root.children)if(g instanceof T.Group)made.push(...weldStatic([g],g));for(const a of t.actors)for(const m of [...a.hands,...a.boots])m.castShadow=false;const drop=t.dispose;t.dispose=()=>{for(const m of made){m.geometry.dispose();(m.material as T.Material).dispose();}drop();};return t;}
type Role={part:'sing'|'keys'|'guitar'|'drums';x:number;z:number;y:number;yaw:number;path:{x:number;y:number;z:number}[]};
type Player={actor:CrewActor;role:Role;walk:StageWalk;leg:number;prop:T.Group|null;on:boolean;wait:number};
/** Where the act waits, out of the crowd's sight. */
const DOOR={x:10.5,z:1.5} as const;
export class ChangeCast{
 readonly root=new T.Group();readonly crew=dress(makeMojoCrew('performer',2),BLACKS,[0x1b1e23,0x22262c]);readonly manager=dress(makeMojoCrew('performer',1),[0x20242a],[0x2a2f36]);
 private troupes:Troupe[]=[];private players:Player[]=[];readonly gait=new CrewWalk();private wave=0;
 constructor(scene:T.Object3D,private stock:Stock){scene.add(this.root);for(const a of [...this.crew.actors,...this.manager.actors])this.root.add(a.root);const m=this.manager.actors[0];m.root.position.set(7.75,0,1.75);m.root.rotation.y=-1.9;}
 /** The next act, one person to each place on the plan. */
 layout(s:ChangeSave,p:ShiftPlan){
  this.strike();const roles:Role[]=[],climb=(id:string,lx:number,lz:number,part:Role['part'])=>{
   const n=s.risers[id],r=p.risersOn.find(q=>q.id===id)!,yaw=n.heading+r.turn,top=at({x:n.x,z:n.z,heading:yaw},lx,lz),has=stepsRiser(s)?.id===id,step=has?stepsSpot(n,r):null;
   // Up the steps where there are some. GUESS: otherwise they climb on from the back.
   const foot=step?at(step,0,STEPS.out+.32):at({x:n.x,z:n.z,heading:yaw},lx,-r.body.hx-.42),lip=step?at(step,0,-STEPS.out-.15):at({x:n.x,z:n.z,heading:yaw},lx,-r.body.hx+.2);
   roles.push({part,x:top.x,z:top.z,y:DECK.h,yaw,path:[{...foot,y:0},{...lip,y:DECK.h},{...top,y:DECK.h}]});};
  for(const r of p.risersOn)r.load==='drums'?climb(r.id,0,-.62,'drums'):climb(r.id,-.3,-.34,'keys');
  for(const i of p.set){if(i.kind==='keys')roles.push({part:'keys',x:i.x,z:i.z-.5,y:0,yaw:0,path:[{x:i.x,y:0,z:i.z-.62}]});else if(i.kind==='mic'&&!(p.id===1&&i.id==='mic-a'))roles.push({part:'sing',x:i.x,z:i.z-.46,y:0,yaw:0,path:[{x:i.x,y:0,z:i.z-.52}]});else if(i.kind==='pedals'&&i.id==='gtr')roles.push({part:'guitar',x:i.x,z:i.z-.5,y:0,yaw:0,path:[{x:i.x,y:0,z:i.z-.55}]});}
  const tops=[0xc2452d,0x2b8f86,0xe0b23c,0x6b4fa3,0xd96f94],list=roles.slice(0,p.on==='act2'?2:5);
  for(let i=0;i<list.length;i+=2){const t=dress(makeMojoCrew('performer',Math.min(2,list.length-i) as 1|2),[tops[i%5],tops[(i+1)%5]],[0x232838,0x3a2e2a]);this.troupes.push(t);/* Out in the lights the act's bodies throw the shadow; their arms and legs need not. */for(const a of t.actors)for(const m of a.root.children)if(m instanceof T.Mesh)m.castShadow=false;t.actors.forEach((actor,k)=>{const role=list[i+k],q=i+k;actor.root.position.set(DOOR.x+(q>>1)*.75,0,DOOR.z+(q%2)*.7);actor.root.rotation.y=-Math.PI/2;let prop:T.Group|null=null;
   if(role.part==='guitar'){prop=this.stock.put('guitar',.16,.72,.17);prop.rotation.z=1.05;actor.root.add(prop);}this.root.add(actor.root);this.players.push({actor,role,walk:new StageWalk({x:actor.root.position.x,z:actor.root.position.z}),leg:-1,prop,on:false,wait:.5+q*.7});actor.root.visible=false;});}
 }
 strike(){for(const t of this.troupes)t.dispose();this.troupes=[];this.players=[];}
 get called(){return this.players.length>0;}
 /** Called to the wing: they stand ready while the stage is cleared. */
 ready(time:number,calm:boolean){for(const [i,p] of this.players.entries()){p.actor.root.visible=true;p.actor.pose(0,false,calm?0:.03+.03*Math.sin(time*1.1+i*1.7),0);}}
 get playing(){return this.players.length>0&&this.players.every(p=>p.on);}
 /** The act walks on and plays. `already` puts them where they would be by now, for a save opened later. */
 show(dt:number,time:number,solids:readonly PedestrianSolid[],already:boolean,calm:boolean){
  this.gait.dt=dt;for(const [i,p] of this.players.entries()){
   const a=p.actor,r=p.role,o=a.root;if(!o.visible){o.visible=true;if(already){o.position.set(r.x,r.y,r.z);p.on=true;}}
   if(!p.on){if((p.wait-=dt)>0){a.pose(0,false,0,0);continue;}
    const to=r.path[Math.max(0,p.leg)],climbs=p.leg>0||p.leg===0&&r.y>0;if(p.leg<0){p.walk.x=o.position.x;p.walk.z=o.position.z;if(!p.walk.goTo(to,null,solids)){o.position.set(o.position.x,0,o.position.z);p.walk.goTo({x:to.x,z:to.z+.01},null,[]);}p.leg=0;}
    if(!p.leg){p.walk.step(dt,{x:0,z:0},p.walk.busy?solids:[],.62);o.position.set(p.walk.x,0,p.walk.z);o.rotation.y=p.walk.heading;if(p.walk.arrived||!p.walk.route){p.leg=1;if(r.path.length===1)p.on=true;}}
    else{const q=r.path[p.leg],d=V(q.x-o.position.x,q.y-o.position.y,q.z-o.position.z),l=d.length(),go=1.1*dt;if(l<=go){o.position.set(q.x,q.y,q.z);if(++p.leg>=r.path.length)p.on=true;}else{o.position.addScaledVector(d,go/l);if(Math.hypot(d.x,d.z)>.05)o.rotation.y=Math.atan2(d.x,d.z);}}
    void climbs;this.gait.pose(a);continue;}
   const turn=Math.atan2(Math.sin(r.yaw-o.rotation.y),Math.cos(r.yaw-o.rotation.y));o.rotation.y+=turn*Math.min(1,dt*4);const beat=calm?0:Math.sin(time*3.7+i*1.3),slow=calm?0:Math.sin(time*.9+i*2);
   if(r.part==='drums')a.pose(0,false,.85,1,.9,{hands:[V(-.26,1.02+Math.max(0,beat)*.16,.36),V(.24,1.02+Math.max(0,-beat)*.16,.38)]});
   else if(r.part==='keys')a.pose(0,false,.04+.03*Math.abs(beat),1,1,{hands:[V(-.2+slow*.08,1.03+beat*.015,.4),V(.22+slow*.06,1.03-beat*.015,.4)]});
   else if(r.part==='guitar')a.pose(0,false,.05+.04*Math.abs(beat),1,1,{hands:[V(-.16,1+beat*.05,.24),V(.3,1.16,.22)]});
   else a.pose(0,false,.04*Math.abs(beat),1,1.2,{hands:[V(-.05,1.36,.3),V(.24+slow*.12,1.2+Math.max(0,slow)*.4,.24)]});
   if(r.y===0&&!calm)o.position.y=Math.max(0,beat)*.018;}
 }
 /** The stage manager watches, and gives the go with a raised arm. */
 cue(dt:number,go:boolean){this.wave+=((go?1:0)-this.wave)*Math.min(1,dt*4);const w=this.wave;this.manager.actors[0].pose(0,false,0,1,1.05,{hands:[V(-.16,1.02,.3),V(.16+.12*w,1.1+.75*w,.3-.1*w)]});}
 /** Hands on real points in the world. */
 hold(a:CrewActor,points:readonly T.Vector3[]|null,crouch=0,reach=1,lean?:number){a.root.updateMatrixWorld();points?this.gait.pose(a,crouch,reach,1,wrists(a,points),lean):this.gait.pose(a,crouch,0);}
 dispose(){this.strike();this.crew.dispose();this.manager.dispose();this.root.removeFromParent();}
}
