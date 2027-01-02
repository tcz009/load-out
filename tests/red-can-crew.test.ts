import * as T from 'three';
import {expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {CrewCast} from '../src/render/crew-cast';
import {RedCanShift} from '../src/site-service/red-can-shift';
import {SupportCompletionRun} from '../src/site-service/support-completions';
import {CAN_ART,IDS,initialRedRound,RED_STEPS,RACK,DEPOT,GENERATOR,CREW_HOME,redSolids} from '../src/site-service/red-can-plan';
import {ViewWatch,goodView} from './crew-view-watch';
import {CrewView} from '../src/site-service/crew-view';
import {PersonWatch,deepest,surfaces,modelOf,personOf,quiet,say} from './small-crew-watch';
/** Red Can Round with Jake doing it, measured at every step of the whole job. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60;
it('Jake does the whole round: hand on the can, boots on the ground, a person\'s pace, round everything',async()=>{
 const [rack,depot,can,generator]=await Promise.all(['red-can-kit/'+CAN_ART.rack,'red-can-kit/'+CAN_ART.depot,'red-can-kit/'+CAN_ART.can,'festival-kit/models/power-generator-trailer.glb'].map(async f=>(await modelOf('assets/'+f)).scene)),scene=new T.Scene(),crew=makeMojoCrew('crew',1),actor=crew.actors[0],rest=new Map();
 rack.position.set(RACK.x,0,RACK.z);depot.position.set(DEPOT.x,0,DEPOT.z);generator.position.set(GENERATOR.x,0,GENERATOR.z);for(const o of [rack,depot,can,generator])o.traverse(n=>{rest.set(n,{r:n.rotation.clone(),p:n.position.clone(),s:n.scale.clone()});});scene.add(rack,depot,can,generator,actor.root);
 const cast=new CrewCast(quiet);cast.add('jake',actor,await personOf('jake'));const skin=cast.skin('jake')!;
 const job:any=Object.create(RedCanShift.prototype),stub={textContent:'',setAttribute:()=>{}},views=[390/620,844/250].map(a=>({camera:new T.PerspectiveCamera(50,a,.06,65),view:new CrewView(Math.PI/3),see:new ViewWatch()}));Object.assign(job,{cast,audio:quiet,completionRun:new SupportCompletionRun(),onComplete:()=>{},scene,actor,crew,nav:new PedestrianActors(),rack,depot,can,generator,units:{[IDS.rack]:rack,[IDS.depot]:depot,[IDS.can]:can},site:initialRedRound(),phase:'collect',task:null,time:0,note:'',gait:0,maxHandError:0,maxReach:0,reachNote:'',minBodyClear:100,handSamples:0,routeSamples:0,carrySamples:0,chargeSamples:0,moved:0,custodyChanges:0,visualTransfers:0,canTravel:0,lastPos:V(),chargedProgress:0,serviceProgress:0,rest,overview:true,q:()=>stub});
 job.setCan(job.rackHome());actor.root.position.set(CREW_HOME.x,0,CREW_HOME.z);actor.root.rotation.y=Math.PI;job.hands(false);job.sync();for(let i=0;i<60;i++){job.hands(false);cast.update(DT);}
 const see=new PersonWatch(skin),loose:string[]=[],thrown:string[]=[],inside:string[]=[],time:Record<string,number>={},was=V().copy(can.position);const kit=[...surfaces(rack),...surfaces(depot),...surfaces(generator)].filter(t=>Math.max(t.a.y,t.b.y,t.c.y)>.06);let deep=-9,deepAt='',tick=0,gap=0,still=0,most=0;
 for(const step of RED_STEPS.slice(0,-1)){const run=job.run(step);run.next();let t=0,done=false;while(!done){done=!!run.next(DT).done;cast.update(DT);scene.updateMatrixWorld(true);t+=DT;const note=step+' '+t.toFixed(1)+' '+job.note;for(const v of views){job.camera=v.camera;job.crewView=v.view;job.overview=false;job.cameraFrame(DT);v.see.see(DT,v.camera,skin,[can.position.clone().add(V(0,.25,0))],job.blocks(),note);}see.see(DT,note,job.note==='Step clear');
   const held=skin.grips.R.weight>=1,fist=skin.fist('R',V()).distanceTo(job.anchor(can,'Anchor_Hand'));if(held){if(fist>gap){gap=fist;loose.push(note+' '+fist.toFixed(3));}}else if(can.position.distanceTo(was)>1e-4)thrown.push(note);was.copy(can.position);if(tick++%6===0){const d=deepest(skin,kit);if(d.deep>deep){deep=d.deep;deepAt=d.what+' '+note;}}
   if(!pedestrianClear(actor.root.position,redSolids(job.site)))inside.push(note);still=job.note.startsWith('Topping')?still+DT:0;most=Math.max(most,still);if(t>60)throw Error('stuck '+note);}time[step]=+t.toFixed(1);}
 say('red can',time,{deep,deepAt},see.all,{gap,body:job.minBodyClear,reach:job.maxReach+' '+job.reachNote,most,violations:job.nav.violations,recoveries:job.nav.recoveries},loose.slice(-4));
 for(const v of views){say(v.camera.aspect.toFixed(2),v.see.all);goodView(v.see);}
 expect(thrown).toEqual([]);expect(inside).toEqual([]);expect(deep,deepAt).toBeLessThan(.01);expect(gap).toBeLessThan(.02);expect(see.turn).toBeLessThan(240);expect(see.head).toBeLessThan(1.8);expect(see.away).toBeLessThan(40);expect(see.slide)./* a boot they turn on */toBeLessThan(.006);expect(see.wrist).toBeLessThan(.9);expect(see.sunk).toBeLessThan(.02);expect(see.low).toBeLessThan(.09);expect(job.minBodyClear).toBeGreaterThan(.2);expect(job.nav.violations+job.nav.recoveries).toBe(0);expect(most).toBeLessThan(4);
},60000);
