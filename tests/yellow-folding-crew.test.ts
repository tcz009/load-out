import * as T from 'three';
import {expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewCast} from '../src/render/crew-cast';
import {YellowFoldingShift,attachFoldingFootTray} from '../src/site-service/yellow-folding-shift';
import {FOLD_ASSETS,ID,STEPS,TROLLEY,FOOT_HOME,CREW_HOME,beginFold,initialFoldState} from '../src/site-service/yellow-folding-plan';
import {YardHand} from '../src/site-service/small-crew';
import {SupportCompletionRun} from '../src/site-service/support-completions';
import {modelOf,personOf,quiet,surfaces} from './small-crew-watch';
import {PHONES,playRound} from './small-round';
/** Folding Kit with Colin doing it, measured at every step of the whole job. */
it.each(PHONES)('Colin does the whole round: carries the pads by their sides and the folded bay by one post, and opens it by both, on a %s phone',async phone=>{
 const [rack,bay,foot]=await Promise.all([FOLD_ASSETS.trolley,FOLD_ASSETS.bay,FOLD_ASSETS.foot].map(f=>modelOf('assets/yellow-folding-kit/'+f))),scene=new T.Scene(),model=new T.Group(),crew=makeMojoCrew('crew',1),actor=crew.actors[0],mixer=new T.AnimationMixer(bay.scene),clip=mixer.clipAction(bay.animations[0]),feet={[ID.a]:foot.scene,[ID.b]:foot.scene.clone(true)};
 clip.setLoop(T.LoopOnce,1);clip.clampWhenFinished=true;clip.play();model.add(bay.scene);rack.scene.position.set(TROLLEY.x,0,TROLLEY.z);scene.add(rack.scene,model,actor.root,...Object.values(feet));rack.scene.updateMatrixWorld(true);const rackBounds=new T.Box3().setFromObject(rack.scene),trayBounds=attachFoldingFootTray(rack.scene);
 const cast=new CrewCast(quiet);cast.add('colin',actor,await personOf('colin'));const skin=cast.skin('colin')!,job:any=Object.create(YellowFoldingShift.prototype),stub={textContent:'',setAttribute:()=>{}},hand=new YardHand(actor,()=>skin,()=>job.solids());
 Object.assign(job,{cast,hand,audio:quiet,completionRun:new SupportCompletionRun(),onComplete:()=>{},scene,actor,crew,rack:rack.scene,model,mixer,clip,feet,rackBounds,trayBounds,state:initialFoldState(),phase:0,time:0,minBodyClear:100,worldBodyFalsePositives:0,carryFrames:0,carryClearSamples:0,nativePoseSamples:0,stockMoved:0,frameTravel:0,lastBayPos:new T.Vector3(),carrying:null,note:'',overview:true,q:()=>stub});hand.pace=1.38;job.wire();
 job.native(0);job.set(model,job.frameHome());for(const id of [ID.a,ID.b] as const)job.set(feet[id],job.footPose(FOOT_HOME[id]));job.placeActor(CREW_HOME,Math.PI);for(let i=0;i<60;i++){hand.hands();cast.update(1/60);}
 const run=job.run.bind(job);job.run=(step:any)=>{job.state=beginFold(job.state,step);return run(step);};
 const r=playRound({name:'folding',phone,job,scene,cast,people:[{hand,skin,solids:()=>job.solids()}],steps:STEPS.slice(0,-1),things:()=>[model,...Object.values(feet)],free:n=>/Take hold|Release the kit/.test(n),kit:()=>[...surfaces(rack.scene),...surfaces(model),...Object.values(feet).flatMap(surfaces)],blocks:()=>job.blocks().filter((b:any)=>!b.thin)});
 r.check();expect(job.state.step).toBe('complete');expect(job.minBodyClear).toBeGreaterThan(.2);expect(r.total).toBeLessThan(112);
},120000);
