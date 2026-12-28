import {expect,type Page} from '@playwright/test';
import type {AssistStep} from '../../src/plant/forklift-motion';
import {PED_CARGO} from '../../src/stadium-exterior/station-drive';
import {SteadyDriver,type Look} from './forklift-driver';
import {Hands,type HandsOn} from './forklift-hands';
import type {Seen} from './forklift-leg';
import * as moves from './station-moves';
type State=moves.StationView&{clock:number;phase:string|undefined;vehicle:string|undefined;carrying:boolean;tag:string;returning:boolean;truck:{z:number;speed:number};pocket:{inserted:number;engaged:boolean;level:number}|null;loaded:boolean;done:boolean;board:number;closing:string|null};
/** One look: pose, vehicle and load all from the same picture. */
const read=(s:Seen)=>({...JSON.parse(s.data.manualPose??'{}'),clock:s.clock,phase:s.data.transport,vehicle:s.data.manualVehicle,carrying:s.data.manualCarrying==='true'}) as State;
/** Real native shared keyboard and stick controls, observing only published pose.
 * The hands and the way of driving are the same as in the Pit Team tests. */
export async function stationDriver(page:Page){
 const root=page.locator('.stadium-exterior');
 const action=(a:string,id?:string)=>root.locator('button[data-sx="'+a+'"]'+(id?'[data-id="'+id+'"]':''));
 const state=async()=>read(await root.evaluate(e=>({clock:Number((e as HTMLElement).dataset.clock??0),data:{...(e as HTMLElement).dataset} as Record<string,string>,step:'',driving:true})));
 /** The van and the waiting: hold these keys until it is so. Timed by the game's clock. */
 const until=async(keys:string[],fn:(s:State)=>boolean,limit=60)=>{const hands=await Hands.on(page,'.stadium-exterior','keys');let s=read(await hands.look());const end=s.clock+limit,real=Date.now()+150000;
  try{const held={steer:0,throttle:Number(keys.includes('w'))-Number(keys.includes('s')),lift:Number(keys.includes('r'))-Number(keys.includes('f'))};
   while(!fn(s)){if(s.clock>end||Date.now()>real)throw new Error('Held '+(keys.join(' + ')||'nothing')+' for '+limit+' game seconds: '+JSON.stringify(s));await hands.hold(held);s=read(await hands.look());}
  }finally{await hands.letGo();}return s;};
 /** The forklift: a list of moves, driven by hand until `done`. */
 const drive=async(plan:(s:State)=>AssistStep[],on:HandsOn,done:(s:State)=>boolean,limit=90)=>{
  if(on!=='keys')await root.locator('.pt-stick').scrollIntoViewIfNeeded();
  const hands=await Hands.on(page,'.stadium-exterior',on);let s=read(await hands.look()),driver=new SteadyDriver(plan(s),on==='keys',PED_CARGO);const end=s.clock+limit;
  try{while(!done(s)){
   if(s.clock>end)throw new Error('Not there after '+limit+' game seconds, at '+JSON.stringify(driver.step)?.slice(0,60)+': '+JSON.stringify(s));
   if(moves.missed(s,driver.step))driver=new SteadyDriver(plan(s),on==='keys',PED_CARGO).after(driver);
   const p=s.fork,at:Look={clock:s.clock,x:p.x,z:p.z,heading:p.heading,fork:p.fork,speed:p.speed,wheel:p.steer,carrying:s.carrying,stillage:s.cargo};
   driver.span=hands.span;driver.delay=hands.delay;await hands.hold(driver.decide(at));s=read(await hands.look());
  }}finally{await hands.letGo();}return s;};
 return {root,action,state,until,drive};
}
const {stopped}=moves;
export async function completeStationDelivery(page:Page,n:number){
 const {root,action,state,until,drive}=await stationDriver(page);
 // The pose is only published once the vehicles are in, so wait for that before reading it.
 await expect(root).toHaveAttribute('data-manual-pose',/"bay"/,{timeout:60000});
 const tag=String(n+1).padStart(2,'0');
 await expect(root).toHaveAttribute('data-manual-native',/DS35:glb.*F25 x1/,{timeout:60000});
 await action('batch',tag).click();await action('spot').click();await until([],s=>s.board>=.999);
 // The levers only show once the banksman is in place and the boards are down.
 const creep=root.locator('[data-pt=creep]');for(const on of ['true','false']){await creep.click();await expect(creep).toHaveAttribute('aria-pressed',on);}
 // Out of the yard stack low, up over the van deck, on, and back clear.
 await drive(moves.collect,'keys',s=>s.carrying);
 await drive(moves.alongYard,'keys',s=>s.fork.fork>.46&&s.cargo.z>-10.6&&stopped(s));
 await drive(moves.ontoVan,'keys',s=>s.loaded);
 await drive(moves.clearOfVan,'keys',s=>!!s.closing||s.phase==='flatbed');await until([],s=>s.phase==='flatbed');
 await until(['w'],s=>s.phase!=='flatbed');if((await state()).phase==='crossing')await action('hold').click();if((await state()).vehicle!=='arena'){if(await root.locator('.pt-stick').isVisible())await until(['w'],s=>s.vehicle==='arena');else await until([],s=>s.vehicle==='arena');}
 await action('spot').click();await until([],s=>s.board>=.999);
 // Off the van, back to the gold stripe, and round into the lit bay on the stick.
 await drive(moves.collect,'keys',s=>s.carrying);
 await drive(moves.offVan,'keys',s=>s.fork.fork<.46&&s.cargo.z<4.62&&stopped(s));
 const {bay,approach}=await state();
 await drive(moves.toStripe,'keys',s=>s.cargo.z<=approach.z+.05&&stopped(s));
 await drive(moves.intoBay,'mixed',s=>s.cargo.z<bay.z+.2&&stopped(s));
 const there=(await state()).cargo;expect(Math.abs(there.x-bay.x)).toBeLessThan(.65);expect(Math.abs(there.z-bay.z)).toBeLessThan(.8);
 await until(['f'],s=>!s.carrying&&s.cargo.y===0);await drive(moves.outOfBay,'keys',s=>!!s.closing||s.done);await until([],s=>s.done);
 await expect(root.locator('.sx-stats').first()).toContainText((n+1)+'/10');
}
export async function completeStationReturn(page:Page,n:number){
 const {action,until}=await stationDriver(page);await action('return-next').click();await until([],s=>s.returning);await until(['s'],s=>s.truck.z<=-5.19);await until([],s=>!s.returning&&s.tag===String(n+1).padStart(2,'0')&&s.vehicle==='yard',120);
}
