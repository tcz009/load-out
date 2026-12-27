import { test, expect } from '@playwright/test';
import { jimOnHisMark,startFirstLevel } from './helpers';
test.use({ serviceWorkers: 'block' });
test('Gaffer hands clear the full truck throughout every gesture', async ({page})=>{
  test.setTimeout(120000);
  await startFirstLevel(page);
  const jobs = [[1,'transit'],[9,'luton'],[21,'rigid7_5'],[41,'rigid18'],[61,'artic44']] as const;
  for(const [job,id] of jobs) {
    if(job!==1) await page.evaluate(job=>(window as any).__loadout.debugStartCareer(job),job);
    await expect.poll(()=>page.evaluate(()=> (window as any).__loadout.scene.activeVehicle.getFleetState().status),{timeout:25000}).toBe('glb');
    await expect.poll(()=>page.evaluate(()=>!!(window as any).__loadout.scene.gafferRig.root.getObjectByName('jim_v3'))).toBe(true);
    await jimOnHisMark(page);
    const result=await page.evaluate(()=>{
      const {scene}= (window as any).__loadout, g=scene.gafferRig, truck=scene.activeVehicle;
      const point=scene.camera.position.clone();
      const xEdge=(root:any,right:boolean)=>{
        root.updateWorldMatrix(true,true);
        let edge=right?-Infinity:Infinity;
        root.traverseVisible((node:any)=>{
          if(!node.isMesh) return;
          // V3 is skinned: measure him as posed, not his resting shape.
          if(node.isSkinnedMesh)node.computeBoundingBox();
          else if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
          const {min,max}=node.isSkinnedMesh?node.boundingBox:node.geometry.boundingBox;
          for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
            point.set(x,y,z).applyMatrix4(node.matrixWorld);
            edge=right?Math.max(edge,point.x):Math.min(edge,point.x);
          }
        });
        return edge;
      };
      let maxBody=-Infinity;
      for(const door of [0,.18,.35,.5,.67,.83,1]) {
        truck.setDoorOpenness(door,true);
        for(const side of [-1,1]) {
          truck.setCameraSide(side);
          maxBody=Math.max(maxBody,xEdge(truck.root,true));
        }
      }
      truck.setDoorOpenness(1,true);
      let minClear=Infinity;
      for(const azimuth of [-1.08,-.54,0,.38,.8,1.08]){
        scene.azimuth=azimuth;scene.updateCamera();
        let time=0;
        for(const reaction of ['idle','wave','point','cheer','nod','shrug']){
          g.reactions.reset(); g.react(reaction,1.6);
          for(let frame=0;frame<144;frame++){
            time+=1/60;g.update(1/60,time,1/60);
            if(frame%18===0)minClear=Math.min(minClear,xEdge(g.root,false)-maxBody);
          }
        }
      }
      scene.resetCamera();
      return {id:truck.vehicle.id,minClear};
    });
    expect(result.id).toBe(id);
    expect(result.minClear,id+' clearance').toBeGreaterThan(.08);
    if(job===1) await page.screenshot({path:test.info().outputPath('gaffer-clear-of-transit.png')});
  }
});
