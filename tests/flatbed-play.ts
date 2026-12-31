import * as T from 'three';
import {ForkliftFrenzy} from '../src/forklift/forklift-frenzy';
import {FORKLIFT_LEVELS,FLATBEDS,forkliftSpec} from '../src/forklift/forklift-data';
import {buildFlatbed,buildForklift} from '../src/forklift/forklift-rigs';
import {CargoState} from '../src/game/board';
import {CrewTurn} from '../src/plant/crew-turn';
import {Banksman} from '../src/forklift/flatbed-banksman';
import {DT,playOn,type Skill} from './flatbed-person';
export {DT,PLAYERS,dice,stops,type Skill} from './flatbed-person';
import {FRENZY_TRUCK_X,JIM_CASE,frenzyJimSpot} from '../src/forklift/jim-spot';

// Labels are painted on canvases; nobody looks at them here.
const ctx:any=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):String(k).endsWith('Gradient')?()=>({addColorStop(){}}):()=>{},set:()=>true});
(globalThis as any).document??={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx}),createElementNS:()=>({style:{},addEventListener(){},removeEventListener(){}}),getElementById:()=>null};
/** The real driving, picking up and setting down of the job, without a screen or sound. */
export function game(n:number){
 const level=FORKLIFT_LEVELS[n]!,g=Object.create(ForkliftFrenzy.prototype) as any;
 Object.assign(g,{level,levelIndex:n,spec:forkliftSpec(level.forkliftId),scene:new T.Scene(),arrivals:[],warming:false,cargos:[],trucks:[],carry:null,seat:null,socketMark:null,lowering:false,resting:0,slack:0,settling:[],turn:new CrewTurn(),hands:null,banksman:null,carriedTargetTruck:-1,ghost:null,autoAssist:true,cameraMode:'follow',creepEnabled:false,mode:'play',finishing:false,damage:0,elapsed:0,hitCooldown:0,reactionIdle:0,said:'',
  input:{throttle:0,steer:0,lift:0,tilt:0,shift:0},jimDrive:null,jim:null,jimSpot:frenzyJimSpot(level.trucks.map(t=>FLATBEDS[t.flatbedId].grid)),
  fork:{x:-8.6,z:-6.4,heading:Math.PI/2,speed:0,steer:0,lift:0,tilt:0,shift:0,roll:0},
  audio:{playYard(){},play(){}},reactions:{impact:()=>true,recovered:()=>true},toast(t:string){g.said=t;},sayCues(){},haptic(){},updateHud(){},playCargoImpact(){}});
 // Jim himself needs a screen; the room he and his tool case take does not.
 g.jim={at:g.jimSpot,caseSpot:{x:g.jimSpot.x+JIM_CASE.x,z:g.jimSpot.z+JIM_CASE.z}};
 const xs=FRENZY_TRUCK_X[level.trucks.length===1?1:2];
 level.trucks.forEach((t,i)=>{const spec=FLATBEDS[t.flatbedId],rig=buildFlatbed(spec);g.trucks.push({spec,rig,state:new CargoState(spec as any),x:xs[i],z:0});});
 g.rig=buildForklift(g.spec);g.spawnCargo();for(const t of g.trucks)t.rig.setDropsideOpen(true);return g;
}
export const tick=(g:any,input:object={})=>{Object.assign(g.input,{throttle:0,steer:0,lift:0,tilt:0,shift:0},input);/* here the turn is counted the machine's way, to its left */g.input.steer=-g.input.steer||0;g.input.shift=-g.input.shift||0;g.elapsed+=DT;g.stepForklift(DT);g.updateDropsides(DT);g.updateGhost();g.banksman?.step(DT,g.approaching());};

/** One of the two people plays a whole shift. */
export function playShift(n:number,skill:Skill,seed:number,assist=true,look?:(g:any,who:any)=>void){const g=game(n);g.autoAssist=assist;/* with Terry there, as in the real job */g.banksman=new Banksman(g.lorries());return playOn(g,n,skill,seed,tick,look);}
