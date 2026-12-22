import {expect,test} from 'vitest';
import {FORKLIFT_LEVELS,forkliftSpec} from '../src/forklift/forklift-data';
import {surfaceAt,surfaceGrip,TERRAIN_BANDS} from '../src/forklift/terrain';
import {initialJob,teleScenario,TELE_SCENARIOS,move,handlePallet,socket,atLanding,drive,type Job,type Pose} from '../src/telehandler/job';
test('rough terrain has a meaningful slower muddy route with a faster marked trackway',()=>{
 expect(FORKLIFT_LEVELS.filter(l=>l.forkliftId==='rough-terrain')).toHaveLength(7);
 for(const l of FORKLIFT_LEVELS.slice(10)){expect(forkliftSpec(l.forkliftId).kind).toBe('rough');expect(l.terrain).toBeDefined();}
 for(const name of ['mud-lane','trackway','gravel'] as const){const b=TERRAIN_BANDS[name].find(b=>b.surface==='trackway')!;expect(surfaceAt(name,(b.x0+b.x1)/2,(b.z0+b.z1)/2)).toBe('trackway');}
 expect(surfaceGrip('mud',true).speed).toBeLessThan(surfaceGrip('mud',false).speed);expect(surfaceGrip('mud',false).speed).toBeLessThan(surfaceGrip('trackway',true).speed);expect(surfaceAt(undefined,0,0)).toBe('paved');
});
/** Deterministic proof of a playable pose sequence for each fictional exercise. */
export function solveTele(id:string){
 const c=teleScenario(id);let j=initialJob(id);const record:Pose[]=[];
 const go=(p:Pose)=>{j=move(j,p);record.push(j.pose);};
 go({x:0,heading:0,z:c.pickup-3,lift:0,extension:0});j=handlePallet(j);expect(j.phase,id+' pickup').toBe('carry');
 go({z:c.stop,lift:0,extension:0});go({...j.pose,lift:24});
 let solution:{land:Job;retract:Job;raised:Job;done:Job}|undefined;
 for(let lift=.125;lift<=25&&!solution;lift+=.125)for(let extension=0;extension<=1&&!solution;extension+=.005){
   const p={z:j.pose.z,lift,extension},s=socket(p);if(!atLanding(p,c)||s.y-.13<c.targetTop+.025||Math.abs(s.z-c.target)>.18)continue;
   const high=move(j,{...j.pose,extension});const land=move(high,p);if(!atLanding(land.pose,c))continue;
   const loaded=handlePallet(land);if(loaded.phase!=='retract')continue;
   for(let back=.04;back<=.65&&!solution;back+=.04){const retract=move(loaded,{...loaded.pose,extension:Math.max(0,loaded.pose.extension-back)});const raised=move(retract,{...retract.pose,lift:24});const done=move(raised,{...raised.pose,extension:0});if(done.phase==='complete')solution={land,retract,raised,done};}
 }
 expect(solution,id+' reachable landing and retract sequence').toBeDefined();expect(solution!.done.phase).toBe('complete');return [...record,solution!.land.pose,solution!.retract.pose,solution!.raised.pose,solution!.done.pose];
}
test.each(TELE_SCENARIOS)('$title is winnable with the live simplified reach/landing rules',c=>{solveTele(c.id);});
test('low extended forks cannot tunnel through the barrier in any challenge',()=>{
 for(const c of TELE_SCENARIOS){let j=initialJob(c.id);j=move(j,{x:0,heading:0,z:c.pickup-3,lift:0,extension:0});j=handlePallet(j);j=move(j,{z:c.stop,lift:0,extension:0});j=move(j,{...j.pose,extension:1});expect(socket(j.pose).z).toBeLessThan(c.barrier);expect(j.message).toContain('barrier');}
});

test('steering moves the machine laterally and rotates its actual fork socket',()=>{
 let j=initialJob('TH001');j=drive(j,1,1,.8);
 expect(j.pose.x).toBeGreaterThan(.1);expect(j.pose.heading).toBeGreaterThan(.5);
 expect(socket(j.pose).x).toBeGreaterThan(j.pose.x!+1);
 const bad=handlePallet(j);expect(bad.phase).toBe('collect');
 const far=move(j,{...j.pose,x:9,z:-4,heading:0});expect(far.pose.x).toBeLessThan(7);
});

test.each(TELE_SCENARIOS.slice(1))('$title has a reachable pickup from its angled starting bay using steering',c=>{
 let job=initialJob(c.id);const h=job.pose.heading!,dir=Math.sign(h);
 const turnRadius=.48*2.05/.88, turnDx=dir*turnRadius*(1-Math.cos(h));
 const along=(-job.pose.x!-turnDx)/Math.sin(h);
 const advance=(throttle:number,steer:number,time:number)=>{for(let i=0;i<Math.ceil(time/.025);i++)job=drive(job,throttle,steer,Math.min(.025,time-i*.025));};
 advance(1,0,along/2.05);advance(0,-dir,Math.abs(h)/.88);
 expect(Math.abs(job.pose.x!)).toBeLessThan(.13);expect(Math.abs(job.pose.heading!)).toBeLessThan(.015);
 const delta=c.pickup-3-job.pose.z;advance(Math.sign(delta),0,Math.abs(delta)/2.05);
 expect(handlePallet(job).phase).toBe('carry');
});
