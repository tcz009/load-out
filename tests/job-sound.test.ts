import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {DIESEL_PLANT,ELECTRIC_PLANT,JobSound,MachineSound,SPEECH_CONTACT,SpeedReader,type JobAudio} from '../src/game/job-sound';
import {DeliverySound} from '../src/venues/creative-delivery-sound';
import {bedForJob,kitFamilyOf} from '../src/ui/audio-mapping';
import {YARD_SOUNDS} from '../src/game/audio';
import * as T from 'three';

type FakeLoop={id:string;active:boolean;volume:number;rate:number;stops:number};
function rig(){
 const shots:{id:string;volume:number;at:number}[]=[],loops:FakeLoop[]=[],held:boolean[]=[];const state={speaking:false,dead:false};
 const audio={
  get speaking(){return state.speaking;},
  holdAmbience:(on:boolean)=>{held.push(on);},
  playYard:async(id:string,o:{volume?:number;signal?:AbortSignal}={})=>{if(o.signal?.aborted)return false;shots.push({id,volume:o.volume??1,at:performance.now()});return true;},
  startYardLoop:(id:string,o:{volume?:number;rate?:number}={})=>{const l:FakeLoop={id,active:!state.dead,volume:o.volume??1,rate:o.rate??1,stops:0};loops.push(l);
   return {id,ready:Promise.resolve(true),get active(){return l.active;},setRate(r:number){l.rate=r;},setVolume(v:number){l.volume=v;},stop(){l.stops++;l.active=false;}};},
 } as unknown as JobAudio;
 return {audio,shots,loops,held,state,live:()=>loops.filter(l=>l.active).map(l=>l.id),ids:()=>shots.map(s=>s.id)};
}
beforeEach(()=>{vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance']});});
afterEach(()=>{vi.useRealTimers();});

describe('one owner per job',()=>{
 it('stops every loop and drops late contacts on pause, restart and exit',()=>{
  for(const end of ['pause','hush','dispose'] as const){
   const r=rig(),s=new JobSound(r.audio);s.loop('a','kit.castors_rough',true);s.run('kit.cable_reel',2);s.after(.5,()=>s.hit('kit.steeldeck_1'));
   expect(r.live()).toHaveLength(2);
   if(end==='pause')s.pause(true);else s[end]();
   vi.advanceTimersByTime(5000);expect(r.live()).toEqual([]);expect(r.shots).toEqual([]);
  }
 });
 it('stays silent while paused, holds the place bed, and works again after',()=>{
  const r=rig(),s=new JobSound(r.audio);s.pause(true);s.pause(true);s.hit('kit.steeldeck_1');s.loop('a','kit.castors_rough',true);
  expect(r.shots).toEqual([]);expect(r.live()).toEqual([]);s.pause(false);s.hit('kit.steeldeck_1');expect(r.ids()).toEqual(['kit.steeldeck_1']);expect(r.held).toEqual([true,false]);
 });
 it('never starts a sound after the job has closed',()=>{const r=rig(),s=new JobSound(r.audio);s.dispose();s.hit('kit.steeldeck_1');s.loop('a','kit.castors_rough',true);s.run('kit.cable_reel',1);s.build('truss',9,1);vi.advanceTimersByTime(3000);expect(r.shots).toEqual([]);expect(r.loops).toEqual([]);});
 it('keeps one loop per movement however often it is asked for',()=>{const r=rig(),s=new JobSound(r.audio);for(let i=0;i<60;i++)s.loop('a','kit.castors_rough',true,{volume:.5});expect(r.loops).toHaveLength(1);s.loop('a','kit.castors_rough',false);expect(r.live()).toEqual([]);});
 it('tries a loop again when the tab was hidden as it started, but not every frame',()=>{
  const r=rig(),s=new JobSound(r.audio);r.state.dead=true;for(let i=0;i<30;i++)s.loop('a','machine.diesel_idle',true);expect(r.loops).toHaveLength(1);
  r.state.dead=false;vi.advanceTimersByTime(1100);s.loop('a','machine.diesel_idle',true);expect(r.live()).toEqual(['machine.diesel_idle']);
 });
 it('does not double a contact asked for twice in the same moment',()=>{const r=rig(),s=new JobSound(r.audio);s.hit('kit.pallet_1');s.hit('kit.pallet_1');expect(r.shots).toHaveLength(1);vi.advanceTimersByTime(200);s.hit('kit.pallet_1');expect(r.shots).toHaveLength(2);});
 it('alternates the two recordings and plays a big batch as a few contacts',()=>{
  const r=rig(),s=new JobSound(r.audio);s.build('steeldeck',232,.92,.24);expect(r.shots).toEqual([]);vi.advanceTimersByTime(230);expect(r.shots).toEqual([]);vi.advanceTimersByTime(2000);
  expect(r.ids()).toEqual(['kit.steeldeck_1','kit.steeldeck_2','kit.steeldeck_1','kit.steeldeck_2']);
  for(let i=1;i<r.shots.length;i++)expect(r.shots[i].at-r.shots[i-1].at).toBeGreaterThan(250);
 });
 it('keeps the opening crowd under a line Jim starts in the same moment',()=>{const r=rig(),s=new JobSound(r.audio);s.cheer();r.state.speaking=true;vi.advanceTimersByTime(1000);expect(r.ids()).toEqual(['venue.nye_crowd_cheer']);expect(r.shots[0].volume).toBeCloseTo(.6*SPEECH_CONTACT);});
 it('drops contacts under Jim',()=>{const r=rig(),s=new JobSound(r.audio);r.state.speaking=true;s.hit('kit.pallet_1',.8);expect(r.shots[0].volume).toBeCloseTo(.8*SPEECH_CONTACT);});
});

describe('machines',()=>{
 it('fires up, follows real speed, and shuts down',()=>{
  const r=rig(),m=new MachineSound(r.audio);m.start();m.start();expect(r.ids()).toEqual(['machine.ignition']);expect(r.live()).toEqual(['machine.diesel_idle','machine.diesel_pull']);
  const [idle,pull]=r.loops;m.drive(.016,0,5);expect(pull.volume).toBe(0);const rest=idle.rate;m.drive(.016,5,5);expect(pull.volume).toBeGreaterThan(.9);expect(idle.rate).toBeGreaterThan(rest);
  m.stop();expect(r.live()).toEqual([]);expect(r.ids()).toEqual(['machine.ignition','machine.engine_stop']);m.stop();expect(r.shots).toHaveLength(2);
 });
 it('beeps in reverse at a steady pace and only in reverse',()=>{
  const r=rig(),m=new MachineSound(r.audio);m.start(false);for(let i=0;i<180;i++)m.drive(1/60,2,5);expect(r.shots).toHaveLength(0);
  for(let i=0;i<180;i++)m.drive(1/60,-1,5);expect(r.ids().every(id=>id==='machine.reverse_beep')).toBe(true);expect(r.shots.length).toBeGreaterThanOrEqual(3);expect(r.shots.length).toBeLessThanOrEqual(4);
 });
 it('runs one ram at a time and ends it once',()=>{
  const r=rig(),m=new MachineSound(r.audio,DIESEL_PLANT);m.start(false);for(let i=0;i<20;i++)m.hydraulics(1,'x');expect(r.loops.filter(l=>l.id==='machine.mast_up')).toHaveLength(1);
  m.hydraulics(.8,'x');expect(r.live().filter(id=>id==='machine.mast_up')).toHaveLength(1);m.hydraulics(null,'machine.lift_stop');m.hydraulics(null,'machine.lift_stop');expect(r.live()).not.toContain('machine.mast_up');expect(r.ids()).toEqual(['machine.lift_stop']);
 });
 it('gives an electric truck no ignition, diesel or shutdown',()=>{const r=rig(),m=new MachineSound(r.audio,ELECTRIC_PLANT);m.start();m.drive(.016,3,5);m.stop();expect(r.shots).toEqual([]);expect(r.loops.map(l=>l.id)).toEqual(['machine.electric_drive']);expect(r.live()).toEqual([]);});
 it('leaves no old engine running when a silent one is tried again',()=>{const r=rig(),m=new MachineSound(r.audio);m.start(false);r.loops[0].active=false;vi.advanceTimersByTime(1100);m.drive(.016,1,5);expect(r.live()).toEqual(['machine.diesel_idle','machine.diesel_pull']);});
 it('reads speed from movement and comes to rest',()=>{const s=new SpeedReader();for(let i=0;i<60;i++)s.read(1/60,3/60);expect(s.value).toBeCloseTo(3,1);for(let i=0;i<60;i++)s.read(1/60,0);expect(s.value).toBe(0);});
});

describe('Own Your Event deliveries',()=>{
 const job=(phase:string,installed=0)=>({key:7,phase,installed,item:{assetId:'festival-truss-4m'}});
 it('follows the lorry and the lift, then falls silent when paused',()=>{
  const r=rig(),d=new DeliverySound(r.audio,new JobSound(r.audio)),truck=new T.Group(),lift=new T.Group();
  for(let i=0;i<30;i++){truck.position.z+=.1;d.tick(1/30,true,{key:7,truck,lift:null,forks:0},[job('en-route')]);}
  expect(r.live()).toEqual(['machine.diesel_idle','machine.diesel_pull']);expect(r.loops[1].volume).toBeGreaterThan(.2);
  for(let i=0;i<30;i++)d.tick(1/30,true,{key:7,truck,lift,forks:.34+i*.02},[job('unloading')]);
  expect(r.ids()).toContain('machine.air_brake');expect(r.live()).toContain('machine.mast_up');
  d.tick(1/30,false,{key:7,truck,lift,forks:1},[job('unloading')]);expect(r.live()).toEqual([]);
 });
 it('fits a fast crew without machine-gun contacts',()=>{const r=rig(),d=new DeliverySound(r.audio,new JobSound(r.audio));for(let i=0;i<100;i++){d.tick(.01,true,{key:null,truck:null,lift:null,forks:0},[job('installing',i)]);vi.advanceTimersByTime(10);}expect(r.shots.length).toBeGreaterThan(0);expect(r.shots.length).toBeLessThanOrEqual(3);});
});

describe('materials and places',()=>{
 it.each([['festival-ledger-2m','truss'],['festival-ballast','pallet'],['steelshield-panel-high','barrier'],['pit-straight-1m','barrier'],['foh-sound-desk','flight_case'],['flooring-pedestrian-sheet','rubber_ramp'],['festival-deck-2x2','steeldeck'],['festival-big-top','drape'],['band-guitar-combo','speaker'],['power-stage-distro','cable_trunk']])('%s lands as %s',(id,kit)=>expect(kitFamilyOf(id)).toBe(kit));
 it('only names beds that exist, and leaves jobs with their own bed alone',()=>{
  for(const action of ['open-seating-crew','open-flooring-crew','open-cable-crew','open-barrier-shift','open-stadium-changeover'])expect(YARD_SOUNDS.map(y=>y.id)).toContain(bedForJob(action));
  for(const action of ['open-forklift-frenzy','open-truss-master','open-nye-crew','open-nye-riverside','open-plant-drop','open-telehandler','open-power-crew'])expect(bedForJob(action)).toBeNull();
 });
});
