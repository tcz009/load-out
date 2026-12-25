import {expect,test} from 'vitest';
import {Vector3} from 'three';
import {cabEye,createCab} from '../src/telehandler/cab';
import {MOJO_SCENARIO,initialJob,move,handlePallet,atLanding,type Job,type Pose} from '../src/telehandler/job';
test('driver eye and look rotate in machine space, independent of forks and yard camera',()=>{
 const a=cabEye(0,0,0),b=cabEye(Math.PI/2,0,0);
 expect(a.position.x).toBeCloseTo(.65);expect(a.position.y).toBeCloseTo(2.02);expect(b.position.z).toBeCloseTo(-.65);expect(b.target.x).toBeGreaterThan(b.position.x);
 expect(cabEye(0,0,0,.2).target.x).toBeGreaterThan(a.target.x);
 const cab=createCab();expect(cab.root.children.length).toBeGreaterThan(5);expect(cab.root.visible).toBe(false);
 const driverFacing=new Vector3(0,0,-1).applyQuaternion(cab.wheel.quaternion);
 expect(driverFacing.dot(a.position.clone().sub(cab.wheel.position).normalize())).toBeGreaterThan(.95);
 expect(cab.wheel.position.y).toBeLessThan(1.55); // lower than the forward sightline
});
test('new Mojo exercise requires actual drop, retraction and paired crew confirmation',()=>{
 const c=MOJO_SCENARIO;let job=initialJob(c.id);
 const shift=(j:Job,p:Partial<Pose>)=>move(j,{...j.pose,...p});
 expect(handlePallet(job).phase).toBe('collect');
 job=shift(job,{z:c.pickup-3});job=handlePallet(job);expect(job.phase).toBe('carry');
 job=shift(job,{z:c.stop});expect(handlePallet(job).phase).toBe('carry');
 job=shift(job,{lift:24});
 let handover:Job|undefined;
 for(let lift=1;lift<=25&&!handover;lift+=.125)for(let extension=0;extension<=1&&!handover;extension+=.005){
   const p={...job.pose,lift,extension};if(!atLanding(p,c))continue;
   const land=shift(shift(job,{extension}),p);if(!atLanding(land.pose,c))continue;
   const dropped=handlePallet(land);if(dropped.phase!=='retract')continue;
   expect(handlePallet(dropped)).toBe(dropped);
   for(let back=.04;back<.65&&!handover;back+=.04){
    const retract=shift(dropped,{extension:Math.max(0,extension-back)}),raised=shift(retract,{lift:24}),done=shift(raised,{extension:0});
    if(done.phase==='handover')handover=done;
   }
 }
 expect(handover).toBeDefined();expect(move(handover!,{...handover!.pose,z:-4})).toBe(handover);
 const complete=handlePallet(handover!);expect(complete.phase).toBe('complete');expect(handlePallet(complete)).toBe(complete);
});
