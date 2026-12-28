import {describe,expect,it} from 'vitest';
import {LORRY,TMF} from '../src/barrier/steelshield-moves';
import {PARK,SteelDrive,type DriveKind} from '../src/barrier/steelshield-drive';
const still={throttle:0,steer:0,lift:0},DT=1/40;
/** Lets the optional assist work the player's own levers until the job is done. */
function play(kind:DriveKind,park?:{x:number;z:number;heading:number;fork:number},call=-1){
 const d=new SteelDrive(kind,park),events:string[]=[];d.toggleAssist();let t=0;
 while(d.stage!=='done'&&t<240&&d.assistOn){if(call>=0&&t>=call&&!d.site)d.callSite();const r=d.step(still,DT,[]);if(r.event&&r.event!=='bump')events.push(r.event);t+=DT;}
 return {d,events,t,left:d.view()};
}
describe('SteelShield: the player drives the forklift that came on the lorry',()=>{
 it('comes off the lorry only with the lift lever, and says so',()=>{
  const d=new SteelDrive('unload');expect(d.view().y).toBeCloseTo(TMF.hang);
  const r=d.step({...still,throttle:-1},DT,[]);expect(d.stage).toBe('hung');expect(r.say!.includes('Hold LIFT')).toBe(true);expect(d.view().y).toBeCloseTo(TMF.hang);
  for(let i=0;i<200&&d.stage==='hung';i++)d.step({...still,lift:1},DT,[]);
  expect(d.stage).toBe('work');expect(d.view().y).toBe(0);
 });
 it('cannot drive forward through the lorry once it is down',()=>{
  const d=new SteelDrive('unload');for(let i=0;i<200&&d.stage==='hung';i++)d.step({...still,lift:1},DT,[]);const z=d.view().z;
  for(let i=0;i<200;i++)d.step({...still,throttle:1},DT,[]);expect(z-d.view().z).toBeLessThan(.15);
 });
 it('takes both stillages off by hand levers alone, then parks clear of the lorry',()=>{
  const {d,events,left}=play('unload');expect(d.stage).toBe('done');expect(events).toEqual(['down','pickup','home','pickup','home']);
  for(const b of d.boxes){expect(b.at.y).toBe(0);expect(b.settled).toBe(true);}
  expect(Math.abs(left.x-PARK.x)).toBeLessThan(PARK.alongX);expect(Math.abs(left.z-PARK.z)).toBeLessThan(PARK.alongZ);
 });
 it('loads both and only then hangs the forklift back on, from whichever way it was parked',()=>{
  for(const park of [undefined,play('unload').left]){
   const {d,events,left}=play('load',park);expect(d.stage).toBe('done');expect(events).toEqual(['pickup','home','pickup','home','hung']);
   for(const b of d.boxes)expect(b.at.y).toBe(LORRY.deckY);expect(left.y).toBeCloseTo(TMF.hang);expect(left.x).toBeCloseTo(LORRY.x);}
 });
 it('lets the site forklift take the front one whenever it is asked, and neither is left stuck',()=>{
  for(const kind of ['unload','load'] as const)for(let at=0;at<60;at+=5){const {d,events}=play(kind,undefined,at);expect(d.stage,kind+' asked at '+at).toBe('done');expect(events.filter(e=>e==='pickup').length,kind+' asked at '+at).toBeLessThanOrEqual(2);}
 });
 it('takes over by assist however far back the player has reversed it',()=>{
  for(const back of [0,1,2,3,4,5,6,8]){
   const d=new SteelDrive('unload');for(let i=0;i<200&&d.stage==='hung';i++)d.step({...still,lift:1},DT,[]);const z=d.view().z;
   for(let i=0;i<4000&&d.view().z-z<back;i++)d.step({...still,throttle:-1},DT,[]);
   d.toggleAssist();let t=0;while(d.stage!=='done'&&t<240&&d.assistOn){d.step(still,DT,[]);t+=DT;}
   expect(d.stage,'reversed '+back+' m, now at '+JSON.stringify(d.view())).toBe('done');
  }
 });
 it('does not count a stillage set down off its mark',()=>{
  const d=new SteelDrive('unload');d.toggleAssist();let t=0;while(d.carrying===null&&t<90){d.step(still,DT,[]);t+=DT;}
  d.toggleAssist();for(let i=0;i<30;i++)d.step({...still,lift:1},DT,[]);
  // Straight back past the outline, then down.
  for(let i=0;i<4000&&d.view().x<-3;i++)d.step({...still,throttle:-1},DT,[]);for(let i=0;i<60;i++)d.step(still,DT,[]);
  let said='';for(let i=0;i<600&&d.carrying!==null;i++)said=d.step({...still,lift:-1},DT,[]).say??said;
  expect(d.carrying).toBe(null);expect(d.boxes.some(b=>b.home)).toBe(false);expect(said.includes('Not on the mark')).toBe(true);
 });
 it('stops for the crew',()=>{
  const d=new SteelDrive('unload');for(let i=0;i<200&&d.stage==='hung';i++)d.step({...still,lift:1},DT,[]);
  const p=d.view(),person=[{id:'person',x:p.x,z:p.z+3.2,hx:.24,hz:.24,y1:1.8}];let said='';for(let i=0;i<200;i++)said=d.step({...still,throttle:-1},DT,person).say??said;
  expect(d.view().z).toBeLessThan(p.z+1);expect(said).toContain('Crew in the way');
 });
});
