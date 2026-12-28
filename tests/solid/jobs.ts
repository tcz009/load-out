/** Every job with people in it, and how to open and play it. To add a job, add
 * one line to JOBS: {name, open:(page,audio)=>the shift, play:robot()}. */
import {settle,type Game,type Job} from './run';
import {robot} from './robot';
import {BARRIER_MISSIONS} from '../../src/barrier/barrier-career';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';
import {FINAL_MOJO_KEY} from '../../src/barrier/capstone-plan';
import {LOGISTICS_JOBS} from '../../src/barrier/logistics-plan';
import {ARTIC_JOBS} from '../../src/barrier/artic-unload-state';

const phase=(g:Game)=>{const d=g.root!.dataset;return [d.phase??d.step??d.task??d.stage??'',d.truckState==='away'?'':''].filter(Boolean).join(' ');};
/** The barrier crew's own menu, with every earlier shift already done. */
async function barrier(page:unknown,audio:unknown,start:(hub:any)=>Promise<void>):Promise<Game>{
 const store=(globalThis as any).localStorage;store.setItem(BARRIER_PROGRESS_KEY,JSON.stringify(BARRIER_MISSIONS.filter(m=>m.kind==='compact').map(m=>m.id)));store.setItem(FINAL_MOJO_KEY,'true');
 for(const m of BARRIER_MISSIONS)if(m.kind==='logistics'||m.kind==='artic')store.setItem((m.kind==='artic'?'loadout.artic-unload.v1.':'loadout.barrier-logistics.v1.')+m.id+'.complete','true');
 const {openBarrierShift}=await import('../../src/barrier/barrier-shift'),hub=await openBarrierShift(page as never,audio as never,()=>{}) as any;await start(hub);if(!hub.active)throw new Error('The shift did not open');
 const shift=hub.active;return new Proxy(shift,{get:(t,k)=>k==='update'?(d:number,r:number)=>hub.update(d,r):k==='destroy'?()=>hub.destroy():typeof t[k]==='function'?t[k].bind(t):t[k],set:(t,k,v)=>{t[k]=v;return true;}});
}
const site=(name:string,load:()=>Promise<any>,cls:string,more:Partial<Job>={}):Job=>({name,seconds:900,moment:phase,play:robot(),...more,open:async(page,audio)=>{const C=(await load())[cls];return C.create?await C.create(page,audio,()=>{}):new C(page,audio,()=>{});}});
const withShow=(name:string,load:()=>Promise<any>,cls:string,more:Partial<Job>={}):Job=>({name,seconds:900,moment:phase,play:robot(),...more,open:async(page,audio)=>new ((await load())[cls])(page,audio,{onExit(){},onShow(){},onChange(){},reducedMotion:false,mode:'guided',crewKit:(await import('../../src/game/progression')).CREW_KITS[0]})});
const opener=(name:string,load:()=>Promise<any>,fn:string,more:Partial<Job>={}):Job=>({name,seconds:600,moment:phase,play:robot(),...more,open:async(page,audio)=>await (await load())[fn](page,audio,()=>{})});

export const JOBS:Job[]=[
 // ---- Barrier crew ----
 {name:'main-stage',seconds:2600,every:.5,allow:[{person:/^crew/,object:/^(Brushed aluminium|Embossed checker plate|Galvanised steel edges|Through-perforated aluminium|Machined fittings) \[/,most:.075,why:'The pair hold the folding section they are carrying against their vests.'}],open:(p,a)=>barrier(p,a,h=>h.startWorkingSite()),moment:phase,
  play(g){const r=g.root!,d=r.dataset;if(d.phase==='complete')return true;if(d.auto!=='true')r.querySelector('[data-ws=auto]')?.click();}},
 {name:'big-job',seconds:3600,every:.5,open:(p,a)=>barrier(p,a,h=>h.startWorkingSite(true)),moment:phase,
  play(g){const r=g.root!,d=r.dataset;if(d.capstonePhase==='complete'||d.capstone==='complete')return true;if(d.auto!=='true')r.querySelector('[data-ws=auto]')?.click();}},
 {name:'pit-team',seconds:1500,open:(p,a)=>barrier(p,a,h=>h.startLogistics(LOGISTICS_JOBS.find(j=>j.id==='pit-stillage')!)),moment:phase,
  play(g){const d=g.root!.dataset;if(d.phase==='complete')return true;if(d.driving==='true'){if(!g.assistOn)g.press('assist','');}else if(d.busy!=='true')g.root!.querySelector('.pt-actions button.main')?.click();}},
 ...BARRIER_MISSIONS.filter(m=>m.kind==='compact').map((m):Job=>({name:'barrier-'+m.id,seconds:900,play:robot(),moment:phase,open:(p,a)=>barrier(p,a,async h=>{h.menu.querySelector('[data-job="'+m.id+'"]').click();await settle(()=>!!h.active,3000);})})),
 ...LOGISTICS_JOBS.filter(j=>j.id!=='pit-stillage').map((j):Job=>({name:'logistics-'+j.id,seconds:900,play:robot(),moment:phase,open:(p,a)=>barrier(p,a,h=>h.startLogistics(j))})),
 ...ARTIC_JOBS.map((j):Job=>({name:'artic-'+j.id,seconds:600,play:robot(),moment:phase,open:(p,a)=>barrier(p,a,h=>h.startArtic(j))})),
 {name:'ped-entry',seconds:900,play:robot(),moment:phase,open:(p,a)=>barrier(p,a,h=>h.startPedEntry())},
 // ---- Site service ----
 site('car-park',()=>import('../../src/site-service/car-park-shift'),'CarParkShift'),
 site('restock',()=>import('../../src/site-service/restock-shift'),'RestockShift'),
 site('water-round',()=>import('../../src/site-service/water-round-shift'),'WaterRoundShift'),
 site('red-can',()=>import('../../src/site-service/red-can-shift'),'RedCanShift'),
 site('signal-round',()=>import('../../src/site-service/signal-round-shift'),'SignalRoundShift'),
 site('sort-cage',()=>import('../../src/site-service/sort-cage-round-shift'),'SortCageRoundShift'),
 site('yellow-folding',()=>import('../../src/site-service/yellow-folding-shift'),'YellowFoldingShift'),
 site('forklift-pair',()=>import('../../src/site-service/plant-drop-shift'),'PlantDropShift',{seconds:3000,play(g){const d=g.root!.dataset;if(d.task==='complete'&&d.busy!=='true')return true;if(d.driving==='true'){if(!g.assistOn)g.press('assist','');}else if(d.busy==='false')g.press('go','');}}),
 // ---- Lifts and lamps ----
 site('lamp-focus',()=>import('../../src/scissor/lamp-focus-shift'),'LampFocusShift',{seconds:1500}),
 site('roof-lamps',()=>import('../../src/boom/roof-lamps-shift'),'RoofLampsShift',{seconds:1500}),
 site('truss-hoists',()=>import('../../src/hoists/truss-shift'),'TrussHoistsShift',{seconds:1500}),
 // ---- Events ----
 withShow('toilets',()=>import('../../src/toilets/toilet-job'),'ToiletJob',{seconds:1500}),
 withShow('stadium-pyro',()=>import('../../src/nye/stadium-pyro-job'),'StadiumPyroJob',{seconds:1500}),
 withShow('riverside',()=>import('../../src/nye/riverside-job'),'RiversideJob',{seconds:1500}),
 withShow('nye',()=>import('../../src/nye/nye-job'),'NyeJob'),
 withShow('drone',()=>import('../../src/drone/drone-job'),'DroneJob'),
 withShow('pontoon',()=>import('../../src/pontoon/pontoon-job'),'PontoonJob'),
 withShow('tour-day',()=>import('../../src/touring/tour-day-job'),'TourDayJob'),
 withShow('field-festival',()=>import('../../src/festival/field-to-festival'),'FieldToFestivalJob'),
 withShow('creative-event',()=>import('../../src/venues/creative-event'),'CreativeEvent'),
 withShow('venue-takeover',()=>import('../../src/venues/venue-job'),'VenueTakeover'),
 site('stadium-changeover',()=>import('../../src/stadium/stadium-changeover-job'),'StadiumChangeoverJob'),
 site('stadium-exterior',()=>import('../../src/stadium-exterior/exterior-job'),'ExteriorJob'),
 site('empties',()=>import('../../src/empties/empties-job'),'EmptiesJob'),
 opener('site-access',()=>import('../../src/site-access/site-access'),'openSiteAccess'),
 opener('cable-crew',()=>import('../../src/cable/cable-crew'),'openCableCrew'),
 opener('flooring',()=>import('../../src/flooring/flooring-crew'),'openFlooringCrew'),
 opener('seating',()=>import('../../src/seating/seating-crew'),'openSeatingCrew'),
 opener('power-crew',()=>import('../../src/power/power-crew'),'openPowerCrew'),
 opener('rig-prep',()=>import('../../src/rig-prep/rig-prep'),'openRigPrep'),
 opener('patch-crew',()=>import('../../src/patch-crew/patch-crew'),'openPatchCrew'),
 opener('soundcheck',()=>import('../../src/soundcheck/soundcheck'),'openSoundcheck'),
 opener('show-control',()=>import('../../src/show-control/show-control'),'openShowControl'),
 opener('led',()=>import('../../src/led/led-technician'),'openLedTechnician'),
];
