import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';
import {loadCrewSkin} from '../render/crew-skin';
import type {CrewCast} from '../render/crew-cast';

/**
 * Terry and Maya stop in the wing to watch the show they built: a clap once the DJ has opened it, then arms down and a sway to the beat.
 * They say nothing: the crew leave 35 seconds between lines, and the next one belongs to the DJ's goodnight. They stand where the technicians walked during the build, clear of the performers. They are only there as 3D
 * people: no model, no watchers.
 */
export const WATCHERS=[{who:'terry',x:-8.25,z:-1.3},{who:'maya',x:-7.45,z:-1.75}] as const;
/** The stage deck, and where in the stage's frame they are looking: across the decks to the crowd. */
const DECK=1.035,LOOK={x:0,z:2.6};
export const CLAP_SECONDS=7;
/** How long the camera stays with them. */
export const WATCH_SECONDS=4.2;
const ease=(v:number)=>{const k=Math.min(1,Math.max(0,v));return k*k*(3-2*k);};

/** `clapping` is seconds since they started to clap; anything below nought is not yet. */
/** From the middle of a hand to where the palms touch. */
const PALMS=.004;
export function watcherMotion(i:number,time:number,clapping=-1,reduced=false){
 const w=WATCHERS[i],still=reduced||!Number.isFinite(time),t=still?0:Math.max(0,time),beat=t*3.7+i*.9;
 // Hands meet about twice a second, each in their own time; the clapping starts and dies away gently.
 const clap=still?0:ease((clapping+.5-i*.3)/.6)*ease((CLAP_SECONDS+i*.8-clapping)/1.2),gap=PALMS+.055*(1+Math.cos(t*(12.2+i*1.1)+i));
 const y=1.2,z=.31;
 return {x:w.x,z:w.z,yaw:Math.atan2(LOOK.x-w.x,LOOK.z-w.z)+(still?0:.05*Math.sin(t*.7+i*2)),roll:still?0:.018*Math.sin(beat*.5),clap,crouch:still?.02:.02+.05*Math.sin(beat*.5)**2,
  hands:[new T.Vector3(-gap,y,z),new T.Vector3(gap,y,z)] as const};
}

export function makeShowWatchers(scene:T.Object3D,stage:T.Vector3,cast:CrewCast,ready:()=>void=()=>{}){
 const crews=WATCHERS.map(()=>makeMojoCrew()),here=WATCHERS.map(()=>false);let dead=false;
 crews.forEach((crew,i)=>{const a=crew.actors[0];a.root.name='show-watcher-'+WATCHERS[i].who;a.root.visible=false;scene.add(a.root);
  void loadCrewSkin(WATCHERS[i].who).then(model=>{if(dead||!model)return;cast.add(WATCHERS[i].who,a,model);here[i]=true;ready();});});
 return {
  get people(){return here.filter(Boolean).length;},
  /** The same person for anything else on this job, while there is no show to watch. */
  person:(who:string)=>{const i=WATCHERS.findIndex(w=>w.who===who);return {actor:crews[i].actors[0],here:()=>here[i]};},
  shown:(who:string)=>crews.some((c,i)=>WATCHERS[i].who===who&&c.actors[0].root.visible),
  update(on:boolean,time:number,clapping:number,reduced=false){crews.forEach((crew,i)=>{const a=crew.actors[0];a.root.visible=on&&here[i];if(!a.root.visible)return;const m=watcherMotion(i,time,clapping,reduced);a.root.position.set(stage.x+m.x,stage.y+DECK,stage.z+m.z);a.root.rotation.set(0,m.yaw,m.roll);a.pose(0,false,m.crouch,m.clap,m.hands[0].y,{hands:m.hands,clap:m.clap});});},
  dispose(){dead=true;for(const c of crews){for(const a of c.actors)a.root.removeFromParent();c.dispose();}}
 };
}
