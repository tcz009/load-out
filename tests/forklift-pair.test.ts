import {describe,expect,it} from 'vitest';
import {ForkliftAssist,ForkliftMotion,axle,stillageSolids,type AssistStep,type Solid,type StillagePose} from '../src/plant/forklift-motion';
import {lorryTerrain} from '../src/site-service/plant-drop-terrain';
import {MACHINES} from '../src/site-service/plant-drop-data';
import {BAY,DELIVERY,DIESEL,GAS,SCISSOR,SITE,STAGE,SWAP,deckPlace,newPair,nextSwap,onStage,parkedInBay,parkedOnDeck,planDeliver,planFetch,planHome,planOff,planOn,readPair,stock,strapsLeft,swapStep,swapped,task,trailerStep,whyDrive,writePair,type MachineKey,type PairState} from '../src/site-service/forklift-pair';
import type {StepId} from '../src/site-service/plant-drop-steps';
const must=(s:PairState,id:StepId,target?:string)=>{const r=trailerStep(s,id,target);expect(r.refused,id+' '+(target??'')).toBeNull();expect(stock(r.state).right,id).toBe(true);return r.state;};
const unload=(s:PairState,k:MachineKey)=>{s=must(s,'open-lockers');for(const q of strapsLeft(s,k,'locker'))s=must(s,'release-strap',q.ring);s=must(s,'close-lockers');if(k===SCISSOR)s=must(s,'lower-neck');s=must(s,'drive-off',k);return must(s,'parked-in-yard',k);};
const reload=(s:PairState,k:MachineKey)=>{s=must(s,'drive-on',k);s=must(s,'parked-on-deck',k);if(k===SCISSOR)s=must(s,'raise-neck');s=must(s,'open-lockers');for(const q of strapsLeft(s,k,'fitted'))s=must(s,'fit-strap',q.ring);return must(s,'close-lockers');};
describe('Forklift Pair rules',()=>{
 it('runs the whole job in one order, with the same stock at every step',()=>{
  let s=newPair();expect(task(s).id).toBe('arrive');s={...s,yard:{...s.yard,lorry:'parked'}};const seen:string[]=[];const mark=()=>{const t=task(s);seen.push(t.id+(t.machine?':'+t.machine:''));};
  mark();for(const id of ['set-legs','unlatch','drop-ramps','unfold-toes'] as const)s=must(s,id);
  for(const k of [GAS,DIESEL,SCISSOR] as const){mark();s=unload(s,k);}
  mark();while(nextSwap(s)){const id=nextSwap(s)!,r=swapStep(s,id);expect(r.refused,id).toBeNull();s=r.state;expect(stock(s).right,id).toBe(true);}expect(swapped(s)).toBe(true);
  for(const k of [GAS,DIESEL] as const){mark();s={...s,worked:[...s.worked,k]};}
  mark();s=must(s,'start-return');for(const k of [SCISSOR,DIESEL,GAS] as const){mark();s=reload(s,k);}
  mark();for(const id of ['fold-toes','raise-ramps','latch','lift-legs','depart'] as const)s=must(s,id);
  expect(task(s).id).toBe('complete');expect(seen).toEqual(['open','unstrap:lower-3','unstrap:lower-2','unstrap:neck-1','swap:lower-3','work:lower-3','work:lower-2','return','on:neck-1','on:lower-2','on:lower-3','close']);
  expect(stock(s)).toEqual({machines:3,straps:12,bottles:6,full:5,loads:2,right:true});
 });
 it('swaps the bottle only in order, one bottle in hand, and never drives without gas',()=>{
  let s=newPair();expect(swapStep(s,'hose-off').refused).toMatch(/Park/);
  s={...s,yard:{...s.yard,lorry:'parked',machines:s.yard.machines.map(m=>({...m,place:'yard' as const}))}};
  for(const [i,id] of SWAP.entries()){for(const other of SWAP)if(other!==id)expect(swapStep(s,other).refused,id+' then '+other).toBeTruthy();s=swapStep(s,id).state;expect(whyDrive(s,GAS)===null).toBe(i===SWAP.length-1);expect(whyDrive(s,DIESEL)).toBeNull();}
  expect(s.bottles.find(b=>b.at==='f25')).toEqual({id:'bottle-6',at:'f25',full:true});expect(s.bottles.find(b=>!b.full)!.at).toBe('slot-6');
 });
 it('saves and reads back, and starts again from a damaged save',()=>{
  const box=new Map<string,string>(),store={getItem:(k:string)=>box.get(k)??null,setItem:(k:string,v:string)=>{box.set(k,v);}};let s=newPair();s={...s,yard:{...s.yard,lorry:'parked'}};s=must(s,'set-legs');writePair(s,store);expect(readPair(store)).toEqual(s);
  writePair({...s,bottles:s.bottles.map(b=>({...b,at:'slot-1' as const}))},store);expect(readPair(store)).toEqual(newPair());box.set([...box.keys()][0],'{');expect(readPair(store)).toEqual(newPair());
 });
});
/** Drives the same controller the player drives, on the measured trailer. */
function run(m:ForkliftMotion,plan:AssistStep[],solids:Solid[],box:StillagePose|null,limit=150){
 const a=new ForkliftAssist(plan);let t=0;while(!a.done&&t<limit){const r=m.step(a.input(m,box,1/40),1/40,solids,[],box);if(r.stillage)box=r.stillage;if(r.event==='bump'||m.bump)throw new Error('hit '+m.bump+' at '+m.pose.x.toFixed(2)+','+m.pose.z.toFixed(2)+' step '+plan.indexOf(a.step!)+' after '+t.toFixed(1)+' s');t+=1/40;}
 expect(a.done,'finished').toBe(true);return box;
}
const at=(k:MachineKey,deck:boolean)=>{const q=deck?{x:0,z:deckPlace(k).z,heading:0}:BAY[k],b=MACHINES[k===SCISSOR?'site-scissor-lift':'F25'].box,m=(b.z0+b.z1)/2,s=Math.sin(q.heading),c=Math.cos(q.heading);return {id:'machine',x:q.x+m*s,z:q.z+m*c,hx:b.x,hz:(b.z1-b.z0)/2,yaw:q.heading,y0:deck?.9:0,y1:3.4};};
describe('Forklift Pair drives',()=>{
 for(const k of [GAS,DIESEL] as const)it('takes the '+k+' off, to work and home again without touching anything',()=>{
  const id=k===GAS?'A' as const:'B' as const,other=k===GAS?DIESEL:GAS,m=new ForkliftMotion(0,deckPlace(k).z,0);
  let decked:MachineKey[]=k===GAS?[DIESEL,SCISSOR]:[SCISSOR];m.terrain=lorryTerrain(()=>({lorry:{x:0,z:0,heading:0},state:'rampsDeployed',others:decked.map(q=>at(q,true))}));m.settle();expect(m.lie.y).toBeGreaterThan(.88);
  const yard=(...ks:MachineKey[])=>[...SITE,...ks.map(q=>at(q,false))];
  run(m,planOff(k,axle(m.pose)),yard(...k===GAS?[]:[GAS] as MachineKey[]),null);expect(parkedInBay(k,m.pose),JSON.stringify(m.pose)).toBe(true);expect(m.lie.y).toBe(0);
  decked=[];const loads=(['A','B'] as const).filter(q=>q!==id).flatMap(q=>stillageSolids(k===GAS?DELIVERY[q]:{x:STAGE[q].x,z:STAGE[q].z,y:0,yaw:0})),all=[...yard(other,SCISSOR),...loads];
  let box:StillagePose|null={...DELIVERY[id]};box=run(m,planFetch(k,axle(m.pose),box),all,box);expect(m.carrying).toBe(true);
  box=run(m,planDeliver(id,axle(m.pose)),all,box);expect(m.carrying).toBe(false);expect(onStage(id,box!)).toBe(true);
  run(m,planHome(k,axle(m.pose)),all,box);expect(parkedInBay(k,m.pose),JSON.stringify(m.pose)).toBe(true);
  decked=k===GAS?[SCISSOR,DIESEL]:[SCISSOR];run(m,planOn(k,axle(m.pose)),[...SITE,...k===DIESEL?[at(GAS,false)]:[]],null);expect(parkedOnDeck(k,m.pose),JSON.stringify(m.pose)).toBe(true);
 });
});
import {Vector3} from 'three';
import {CrewVerbs,type Actor} from '../src/site-service/crew-verbs';
import {CAGE,CRADLE,SPOTS} from '../src/site-service/plant-drop-data';
import {strapsOf} from '../src/site-service/plant-drop-steps';
import {solidsFor} from '../src/site-service/plant-drop-surface';
import {CAGE_AT} from '../src/site-service/forklift-pair';
import {at as onFork} from '../src/plant/forklift-motion';
describe('Forklift Pair crew',()=>{
 it('can walk to every spot they work from, round the lorry and the parked machines',()=>{
  const flat=(s:{id:string;x:number;z:number;hx:number;hz:number;yaw?:number})=>({id:s.id,x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz,...s.yaw?{yaw:s.yaw}:{}});
  const walls=[...SITE,at(GAS,false),at(DIESEL,false),at(SCISSOR,false)].map(flat).concat(solidsFor('rampsDeployed').filter(s=>s.y0<1.8&&s.y1>.05).map(flat));
  const goals:[string,number,number][]=[...Object.entries(SPOTS).map(([k,v])=>[k,v.stand[0],v.stand[1]] as [string,number,number])];
  for(const k of [GAS,DIESEL,SCISSOR] as const)for(const q of strapsOf(newPair().yard,k))goals.push([q.ring,q.stand[0],q.stand[1]]);
  const gas={...BAY[GAS]},swap=onFork(gas,CRADLE.stand[0],CRADLE.stand[1]),hose=onFork(gas,.12,-1.5);goals.push(['swap',swap.x,swap.z],['hose',hose.x,hose.z],['cage door',CAGE_AT.x+CAGE.stand.door[0],CAGE_AT.z+CAGE.stand.door[1]]);
  CAGE.stand.take.forEach((t,i)=>goals.push(['cage '+i,CAGE_AT.x+t[0],CAGE_AT.z+t[1]]));for(const k of [GAS,DIESEL] as const){const s=onFork(BAY[k],1.12,-.1);goals.push(['seat '+k,s.x,s.z]);}
  const failed:string[]=[];
  for(const from of [[-5,-15.5],[1.95,-14.2]])for(const [name,x,z] of goals){
   let lost=false;const root={position:new Vector3(from[0],0,from[1]),rotation:{y:0}},a={root,pose(){}} as unknown as Actor,v=new CrewVerbs(()=>walls,()=>{lost=true;}),g=v.walk(a,x,z,0,1.75);g.next();let t=0;while(t<60&&!lost){v.tick(.05);if(g.next(.05).done)break;t+=.05;}
   const miss=Math.hypot(root.position.x-x,root.position.z-z);if(lost||t>=60||miss>.12)failed.push(name+' from '+from+': '+miss.toFixed(2)+' m off after '+t.toFixed(0)+' s');
  }
  expect(failed).toEqual([]);
 });
});
