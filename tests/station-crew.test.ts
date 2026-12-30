import {expect,it} from 'vitest';
import {BATCHES,exteriorStep,initialExterior,scoreExterior,type Action,type ExteriorState} from '../src/stadium-exterior/exterior-plan';
import {StationDrive} from '../src/stadium-exterior/station-drive';
import {RecoveryDrive,parkStation} from '../src/stadium-exterior/station-recovery';
import {StationCrew,crewStep,stationMove} from '../src/stadium-exterior/station-crew';
/** The crew work Station to Stadium from the first tag to the last with no knock and no
 * mistake, by the same levers as the player, in the small steps used at every speed. */
it('the crew drive all ten loads in and all ten back without a touch',()=>{
 let s:ExteriorState=initialExterior(),d:StationDrive|null=new StationDrive(s),clock=0,moves=0,key='';const crew=new StationCrew(),bumps:string[]=[];
 const apply=(a:Action)=>{const r=exteriorStep(s,a);expect(r.issue,JSON.stringify([a,s.phase])).toBeUndefined();s=r.state;if(d instanceof RecoveryDrive&&a.type==='return')d.acceptReturn(s);};
 for(;s.phase!=='complete'&&clock<9000;clock+=1/40){
  const now=stationMove(s,d);if(now!==key){key=now;moves++;}
  if(!d){const was:string=s.phase;apply(crewStep(s)!);if(was==='clear'&&(s.phase as string)==='return')d=RecoveryDrive.resume(s,parked);continue;}
  const v=d.vehicle(s);
  if(v==='done'){if(s.delivered.length<10)d.startReturn(s);else{parked=parkStation(d,s);expect(parked).toBeTruthy();d=null;}continue;}
  if(v==='hold')apply({type:'hold'});
  if((v==='yard'||v==='arena')&&!s.banksmanReady&&d.canSpot(s))apply({type:'spot'});
  const a=d.step(s,true,d.canDrive(s,true)?crew.input(d,s,1/40):{throttle:0,steer:0,lift:0},1/40);
  if(d.forklift.bump)bumps.push([d.activeTag,v,d instanceof RecoveryDrive?d.stage:'in',d.forklift.bump].join());
  if(a)apply(a);if(crew.lost)throw new Error('lost at '+JSON.stringify([key,d.forklift.pose,d.cargo,d.truck,d.issue,bumps.slice(-3)]));
 }
 expect(bumps).toEqual([]);expect(s.phase).toBe('complete');expect(s.returned).toHaveLength(BATCHES.length);expect(s.mistakes).toBe(0);expect(scoreExterior(s)).toBe(100);
 console.log('crew minutes at 1x: '+(clock/60).toFixed(1)+', moves: '+moves);
},60000);
let parked:ReturnType<typeof parkStation>;
