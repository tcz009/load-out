import {test,expect} from 'vitest';
import {DRONE_KEY,initialDrone,contractFor,validDrone,saveDrone,loadDrone,isDroneCompleted,bestDrone} from '../src/drone/drone-state';
import {NYE_KEY,initialNye,validNye,saveNye,loadNye,isNyeCompleted} from '../src/nye/nye-state';
import {KEY,initialPontoon,batchesFor,valid,save,load,isPontoonCompleted} from '../src/pontoon/pontoon-state';

test('legacy preview completions migrate on replay without changing another variant or awarding credits',()=>{
 const map=new Map<string,string>(),store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
 Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
 try {
  const drone={...initialDrone('festival'),phase:'complete' as const,stock:Array(6).fill('packed'),cue:contractFor(initialDrone('festival')).cues.length,mistakes:30,sent:true};
  const nye={...initialNye('split-loads'),phase:'complete' as const,stock:Array(32).fill('packed'),sent:[2,0,3,1],manual:128};
  const pontoon={...initialPontoon('night-turnaround'),phase:'complete' as const,stock:Array(11).fill('packed'),sent:true,sentBatches:batchesFor('night-turnaround').map((_,i)=>i).reverse()};
  expect(validDrone(drone)).toBe(true);expect(validNye(nye)).toBe(true);expect(valid(pontoon)).toBe(true);
  map.set(DRONE_KEY+'-festival',JSON.stringify(drone));map.set(NYE_KEY+'-split-loads',JSON.stringify(nye));map.set(KEY+'-night-turnaround',JSON.stringify(pontoon));
  expect(isDroneCompleted('festival')).toBe(true);expect(bestDrone('festival')).toBe(0);expect(isNyeCompleted('split-loads')).toBe(true);expect(isPontoonCompleted('night-turnaround')).toBe(true);
  saveDrone(initialDrone('festival'));saveNye(initialNye('split-loads'));save(initialPontoon('night-turnaround'));
  expect(loadDrone('festival').phase).toBe('unload');expect(loadNye('split-loads').phase).toBe('unload');expect(load('night-turnaround').phase).toBe('unload');
  expect(isDroneCompleted('festival')).toBe(true);expect(isNyeCompleted('split-loads')).toBe(true);expect(isPontoonCompleted('night-turnaround')).toBe(true);
  expect(isDroneCompleted('original')).toBe(false);expect(isNyeCompleted('classic')).toBe(false);expect(isPontoonCompleted('classic')).toBe(false);
  map.clear();
  saveDrone(drone);saveNye(nye);save(pontoon);
  saveDrone(initialDrone('festival'));saveNye(initialNye('split-loads'));save(initialPontoon('night-turnaround'));
  expect(isDroneCompleted('festival')).toBe(true);expect(isNyeCompleted('split-loads')).toBe(true);expect(isPontoonCompleted('night-turnaround')).toBe(true);
  expect(map.has('loadout.event-results.v1')).toBe(false);
  map.set(DRONE_KEY,JSON.stringify({...initialDrone(),phase:'complete',sent:true}));
  expect(isDroneCompleted('original')).toBe(false);
 }finally{Reflect.deleteProperty(globalThis,'localStorage');}
});
