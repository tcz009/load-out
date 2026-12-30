import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import type {ShiftPlan} from './changeover-plan';
import type {ChangeSave} from './changeover-state';
import {MANAGER,PACE,STANDING,actRoles,doorSpot,person,type Role} from './stage-crew';
import {StageWalk,ease} from './stage-walk';
import {weldStatic} from '../render/scene-performance';
import type {Stock} from './changeover-venue';
import {CrewCast} from '../render/crew-cast';
import type {CrewSkinId,CrewTemplate} from '../render/crew-skin';
import type {AudioEngine} from '../game/audio';
/** Two stagehands, a stage manager in the wing, the act, and whoever comes on at the end. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),BLACKS=[0x17191d,0x1d2026];
type Troupe=ReturnType<typeof makeMojoCrew>;
/** The shared people, dressed in stage blacks or in the act's own colours. */
export function dress(t:Troupe,shirts:readonly number[],legs:readonly number[],/** one piece each, so nobody who will be a finished 3D person */weld=true){t.actors.forEach((a,i)=>{let torso:T.MeshStandardMaterial|undefined;a.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial,c=m.color.getHex();if(c===0x473568){torso=m;m.color.set(shirts[i%shirts.length]);}else if(c===0x283949)m.color.set(legs[i%legs.length]);});void torso;a.root.traverse(o=>{if(o instanceof T.Mesh&&(o.material as T.MeshStandardMaterial).color.getHex()===0x3f4a53&&o.scale.y<.24)(o.material as T.MeshStandardMaterial).color.set(shirts[i%shirts.length]);});});return weld?oneBody(t):t;}
/** Head, face, hair and trunk move as one, so they are drawn as one. */
export function oneBody(t:Troupe):Troupe{const made:T.Mesh[]=[];for(const a of t.actors)for(const g of a.root.children)if(g instanceof T.Group)made.push(...weldStatic([g],g));for(const a of t.actors)for(const m of [...a.hands,...a.boots])m.castShadow=false;const drop=t.dispose;t.dispose=()=>{for(const m of made){m.geometry.dispose();(m.material as T.Material).dispose();}drop();};return t;}
/** Who is on it: the player, the second stagehand, the stage manager, and the DJ who brings the act on. Nobody is there twice. */
export const WHO={me:'terry',second:'rigger',manager:'maya',front:'dj'} as const satisfies Record<string,CrewSkinId>;
type Player={actor:CrewActor;role:Role;walk:StageWalk;leg:number;prop:T.Group|null;on:boolean;wait:number};
export class ChangeCast{
 readonly root=new T.Group();readonly crew=dress(makeMojoCrew('performer',2),BLACKS,[0x1b1e23,0x22262c],false);readonly manager=dress(makeMojoCrew('performer',1),[0x20242a],[0x2a2f36],false);/** the DJ */readonly front=dress(makeMojoCrew('performer',1),[0xc2452d],[0x232838],false);readonly people:CrewCast;
 private troupes:Troupe[]=[];private players:Player[]=[];readonly gait=new CrewWalk();private wave=0;
 constructor(scene:T.Object3D,private stock:Stock,audio:AudioEngine,models:{me:CrewTemplate|null;second:CrewTemplate|null}){scene.add(this.root);this.people=new CrewCast(audio);this.people.add(WHO.me,this.crew.actors[0],models.me,17);this.people.add(WHO.second,this.crew.actors[1],models.second,31);this.front.actors[0].root.visible=false;for(const a of [...this.crew.actors,...this.manager.actors,...this.front.actors])this.root.add(a.root);const m=this.manager.actors[0];m.root.position.set(MANAGER.x,0,MANAGER.z);m.root.rotation.y=MANAGER.yaw;}
 /** Maya in the wing and the DJ, as their bodies come. */
 join(who:'manager'|'front',model:CrewTemplate|null){this.people.add(WHO[who],this[who].actors[0],model,who==='manager'?43:59);}
 /** The next act, one person to each place on the plan. */
 layout(s:ChangeSave,p:ShiftPlan){
  this.strike();
  const tops=[0xc2452d,0x2b8f86,0xe0b23c,0x6b4fa3,0xd96f94],list=actRoles(s,p);
  for(let i=0;i<list.length;i+=2){const t=dress(makeMojoCrew('performer',Math.min(2,list.length-i) as 1|2),[tops[i%5],tops[(i+1)%5]],[0x232838,0x3a2e2a]);this.troupes.push(t);/* Out in the lights the act's bodies throw the shadow; their arms and legs need not. */for(const a of t.actors)for(const m of a.root.children)if(m instanceof T.Mesh)m.castShadow=false;t.actors.forEach((actor,k)=>{const role=list[i+k],q=i+k;const door=doorSpot(q);actor.root.position.set(door.x,0,door.z);actor.root.rotation.y=-Math.PI/2;let prop:T.Group|null=null;
   if(role.part==='guitar'){prop=this.stock.put('guitar',.16,.72,.17);prop.rotation.z=1.05;actor.root.add(prop);}this.root.add(actor.root);this.players.push({actor,role,walk:new StageWalk({x:actor.root.position.x,z:actor.root.position.z},PACE.walk,PACE.turn),leg:-1,prop,on:false,wait:.5+q*.7});actor.root.visible=false;});}
 }
 strike(){for(const t of this.troupes)t.dispose();this.troupes=[];this.players=[];}
 get called(){return this.players.length>0;}
 /** Called to the wing: they stand ready while the stage is cleared. */
 ready(time:number,calm:boolean){for(const [i,p] of this.players.entries()){p.actor.root.visible=true;p.actor.pose(0,false,calm?0:.03+.03*Math.sin(time*1.1+i*1.7),0);}}
 /** Everybody standing still at floor level: the crew walk round them. */
 get standing():PedestrianSolid[]{const out=[...STANDING];for(const [i,p] of this.players.entries())if(p.actor.root.visible&&(p.on?p.role.y===0:p.leg<0))out.push(person('act-'+i,p.actor.root.position));return out;}
 get playing(){return this.players.length>0&&this.players.every(p=>p.on);}
 /** The act walks on and plays. `already` puts them where they would be by now, for a save opened later. */
 show(dt:number,time:number,solids:readonly PedestrianSolid[],already:boolean,calm:boolean){
  this.gait.dt=dt;const around=[...solids,...STANDING];for(const [i,p] of this.players.entries()){
   const a=p.actor,r=p.role,o=a.root;if(!o.visible){o.visible=true;if(already){o.position.set(r.x,r.y,r.z);p.on=true;}}
   if(!p.on){if((p.wait-=dt)>0){a.pose(0,false,0,0);continue;}
    if(p.leg<0){p.walk.x=o.position.x;p.walk.z=o.position.z;
     // No clear way just now: wait for one. Nobody walks through the kit to get there.
     if(!p.walk.goTo(r.path[0],null,around)){p.walk.step(.1,{x:0,z:0},around);o.position.set(p.walk.x,0,p.walk.z);p.wait=.1;a.pose(0,false,0,0);continue;}p.leg=0;}
    if(!p.leg){p.walk.step(dt,{x:0,z:0},around,.92);o.position.set(p.walk.x,0,p.walk.z);o.rotation.y=p.walk.heading;if(p.walk.arrived){p.leg=1;if(r.path.length===1)p.on=true;}else if(!p.walk.route)p.leg=-1;}
    else{const q=r.path[p.leg],d=V(q.x-o.position.x,q.y-o.position.y,q.z-o.position.z),l=d.length(),go=1.1*dt;if(l<=go){o.position.set(q.x,q.y,q.z);if(++p.leg>=r.path.length)p.on=true;}else{o.position.addScaledVector(d,go/l);if(Math.hypot(d.x,d.z)>.05)o.rotation.y=ease(o.rotation.y,Math.atan2(d.x,d.z),dt);}}
    this.gait.pose(a);continue;}
   o.rotation.y=ease(o.rotation.y,r.yaw,dt*.7);const beat=calm?0:Math.sin(time*3.7+i*1.3),slow=calm?0:Math.sin(time*.9+i*2);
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
 dispose(){this.strike();this.people.dispose();this.crew.dispose();this.manager.dispose();this.front.dispose();this.root.removeFromParent();}
}
