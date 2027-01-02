import * as T from 'three';
import {expect,it} from 'vitest';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewCast} from '../src/render/crew-cast';
import {WaterRoundShift} from '../src/site-service/water-round-shift';
import {SupportCompletionRun} from '../src/site-service/support-completions';
import {ART_IDS,CREW_HOME,initialWaterRound} from '../src/site-service/water-round-plan';
import {modelOf,personOf,quiet,surfaces} from './small-crew-watch';
import {PHONES,playRound} from './small-round';
/** Water Round with Jake and Maya doing it, measured at every step of the whole job. */
const STEPS=['reel','steps','cabinet','hatch','lay-tank','feed-tank','fill-tank','off-tank','wind-tank','close-tank','store-step','cap','lay-barrier','feed-barrier','fill-barrier','off-barrier','wind-barrier','close-barrier','close-cabinet','return-reel'];
it.each(PHONES)('Jake and Maya do the whole round: the hose from hand to hand, a boot on every tread, nobody through anything, on a %s phone',async phone=>{
 const art:Record<string,T.Group>=Object.fromEntries(await Promise.all(ART_IDS.map(async id=>[id,(await modelOf('assets/site-service/water-round/'+id+'.glb')).scene] as const)));art.cart=(await modelOf('assets/blueprint-kit/models/site-utility-cart.glb')).scene;const scene=new T.Scene(),crew=makeMojoCrew('crew',2),rest=new Map(),stub={textContent:'',setAttribute:()=>{},dataset:{}};
 for(const o of Object.values(art))o.traverse(n=>{rest.set(n,{r:n.rotation.clone(),p:n.position.clone(),s:n.scale.clone()});});const units={point:art['water-source-cabinet'],tank:art['welfare-water-bowser'],barrier:art['traffic-barrier-water']},steps=art['welfare-bowser-step'],reel=art['welfare-water-hose-reel'];scene.add(...Object.values(units),steps,reel,art.cart,...crew.actors.map(a=>a.root));
 const cast=new CrewCast(quiet);for(const [i,w] of (['jake','maya'] as const).entries())cast.add(w,crew.actors[i],await personOf(w));
 const job:any=Object.create(WaterRoundShift.prototype);Object.assign(job,{cast,crew,scene,rest,table:art,units,stepModel:steps,reel,cart:art.cart,audio:{...quiet,playYard:async()=>true,startYardLoop:()=>({stop:()=>{}})},root:stub,q:()=>stub,publish:()=>{},completionRun:new SupportCompletionRun(),onComplete:()=>{},site:initialWaterRound(),livePieces:new Map(),previews:new Set(),hands:[],carried:null,hoseRun:null,hoseLook:null,flowDrops:new T.Group(),doorAngle:null,elevated:false,hoseView:false,focus:new T.Vector3(),cameraOffset:new T.Vector3(5,9,8),zoom:1,loop:null,climbHeights:[],placedCount:0,woundCount:0});job.wire();job.reset();job.run=(s:string)=>{expect(STEPS[job.actionIndex]).toBe(s);return job.work(s);};
 for(let i=0;i<60;i++){for(const h of job.hands)h.hands();cast.update(1/60);}scene.updateMatrixWorld(true);for(const [i,w] of (['jake','maya'] as const).entries()){const a=crew.actors[i].root;expect(Math.hypot(a.position.x-CREW_HOME[i].x,a.position.z-CREW_HOME[i].z),w).toBeLessThan(.01);}
 const only=process.env.UPTO?STEPS.slice(0,STEPS.indexOf(process.env.UPTO)+1):STEPS,tank=surfaces(units.tank);
 const r=playRound({name:'water',phone,job,scene,cast,people:[0,1].map(i=>({hand:job.hands[i],skin:cast.skin((['jake','maya'] as const)[i])!,solids:()=>job.solids(i).filter((s:any)=>!/door/.test(s.id))})),steps:only,scenery:surfaces(art.cart),things:()=>[steps,reel,job.require(units.point,'Door'),job.require(units.tank,'Lid_Fill')],kit:()=>[...surfaces(units.point),...tank,...surfaces(units.barrier),...surfaces(steps),...surfaces(reel)].filter(t=>Math.max(t.a.y,t.b.y,t.c.y)>.06),blocks:()=>job.blocks().filter((b:any)=>!b.thin),lead:()=>job.lead,least:.25});
 if(only!==STEPS)return;r.check();expect(job.act[0]).toBe('complete');expect(job.climbHeights).toEqual([.227,.453,.68,.453,.227,0]);expect(job.flowLitres).toBe(1000);expect(job.placedCount+','+job.woundCount).toBe('6,6');expect(job.fitError).toBeLessThan(.006);
/* a whole round measured at every step: on a busy machine that alone takes minutes, and a stuck round stops itself */},600000);
