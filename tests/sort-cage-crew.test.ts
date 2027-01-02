import * as T from 'three';
import {expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewCast} from '../src/render/crew-cast';
import {SortCageRoundShift} from '../src/site-service/sort-cage-round-shift';
import {YardHand} from '../src/site-service/small-crew';
import {SupportCompletionRun} from '../src/site-service/support-completions';
import {SORT_ART,SORT_STEPS,CAGE_HOME,CREW_HOME,SORT_DIVIDERS,SIGN,initialSortRound} from '../src/site-service/sort-cage-round-plan';
import {modelOf,personOf,quiet,surfaces} from './small-crew-watch';
import {PHONES,playRound} from './small-round';
/** Sort It Out with Rosa doing it, measured at every step of the whole job. */
it.each(PHONES)('Rosa does the whole round: pushes the cage, walks the gate round, carries the bundle at the waist, on a %s phone',async phone=>{
 const [cage,da,sign]=await Promise.all([SORT_ART.cage,SORT_ART.divider,SORT_ART.sign].map(async f=>(await modelOf('assets/recycling-cage-kit/'+f)).scene)),db=da.clone(true),scene=new T.Scene(),crew=makeMojoCrew('crew',1),actor=crew.actors[0],rest=new Map(),packet=cage.getObjectByName('Fill_1')!,packetParent=packet.parent!,packetHomeP=packet.position.clone(),packetHomeQ=packet.quaternion.clone();
 for(const o of [cage,da,db,sign])o.traverse(n=>{rest.set(n,{p:n.position.clone(),r:n.rotation.clone()});});for(const [i,o] of [da,db].entries()){const p=SORT_DIVIDERS[i];o.position.set(p.x,0,p.z);o.rotation.y=p.heading;}sign.position.set(SIGN.x,0,SIGN.z);sign.rotation.y=SIGN.heading;scene.add(cage,da,db,sign,actor.root);
 const cast=new CrewCast(quiet);cast.add('rosa',actor,await personOf('rosa'));const skin=cast.skin('rosa')!,job:any=Object.create(SortCageRoundShift.prototype),stub={textContent:'',setAttribute:()=>{}},hand=new YardHand(actor,()=>skin,()=>job.solids()),audio={...quiet,playYard:async()=>true,startYardLoop:()=>({stop:()=>{}})};
 hand.pace=1.2;Object.assign(job,{cast,hand,audio,completionRun:new SupportCompletionRun(),onComplete:()=>{},scene,actor,crew,cage,dividerA:da,dividerB:db,sign,site:initialSortRound(),phase:'wheel',time:0,note:'',minBodyClear:100,cageMoveSamples:0,gateSamples:0,packetSamples:0,packetTurnSamples:0,packetForwardSamples:0,packetForwardDot:1,stockMoves:0,cageTravel:0,packetTravel:0,stockAt:'cage',gateProgress:0,movingProgress:0,packet,packetParent,packetHomeP,packetHomeQ,rest,overview:true,q:()=>stub});job.wire();
 job.setCage(CAGE_HOME);actor.root.position.set(CREW_HOME.x,0,CREW_HOME.z);actor.root.rotation.y=Math.PI;hand.hands();job.sync();for(let i=0;i<60;i++){hand.hands();cast.update(1/60);}
 const r=playRound({name:'sort cage',phone,job,scene,cast,people:[{hand,skin,solids:()=>job.solids().filter((s:any)=>!/gate/.test(s.id))}],steps:SORT_STEPS.slice(0,-1),things:()=>[cage,job.part(cage,'Gate'),packet],free:n=>/Let go of the bundle/.test(n),kit:()=>[...surfaces(cage),...surfaces(da),...surfaces(db),...(packet.parent===scene?surfaces(packet):[])],blocks:()=>job.blocks().filter((b:any)=>!b.thin)});
 r.check();expect(job.phase).toBe('complete');expect(job.minBodyClear).toBeGreaterThan(.2);expect(r.total).toBeLessThan(75);
},90000);
