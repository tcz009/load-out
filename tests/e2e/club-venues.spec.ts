import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';

test('venue-inspired club examples are editable, valid, visually distinct and saveable',async({page},info)=>{
 test.setTimeout(320000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);await openWorkshopJob(page,'open-truss-master');
 const ids=['printworks-inspired','drumsheds-inspired','ministry-inspired','koko-inspired','roller-express-inspired','roller-express-arena2-inspired'];
 const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);
 for(const id of ids){
  await page.getByTestId('truss-room-'+id).click();
  await expect.poll(count).toBeGreaterThan(15);
  await page.getByTestId('truss-studio-toggle').click();
  await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
  await page.getByTestId('truss-studio-save').click();
  await page.getByTestId('truss-room-show').click();
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.roomGlow))).toBe(true);
  const body=await page.evaluate(()=>{
    const t=(window as any).__loadout.truss;return {profile:t.scene.roomClubProfile,parts:t.engine.pieces.length,
     crowd:t.scene.roomGlow.children.filter((o:any)=>o.isInstancedMesh).map((o:any)=>o.count)[0],
     elevated:t.engine.pieces.filter((p:any)=>p.componentId==='room-laser-fixture').every((p:any)=>p.anchor[1]===6),
     stage:t.engine.pieces.some((p:any)=>p.componentId==='room-dj-console'&&p.anchor[1]===1)};
  });
  expect(body.crowd).toBeGreaterThan(40);
  expect(body.elevated).toBe(true);
  expect(body.stage).toBe(true);
  await page.screenshot({path:info.outputPath(id+'.png')});
  await page.getByTestId('truss-hub-btn').click();
 }
 // A separately opened blank design retains the room catalogue and can be built from scratch.
 await page.getByTestId('truss-room-roller-express-inspired').click();
 await page.getByTestId('truss-studio-toggle').click();
 await page.getByTestId('truss-room-blank').click();
 await expect.poll(count).toBe(0);
 await expect(page.getByTestId('truss-part-room-stage-riser')).toBeVisible();
 const place=async(id:string,x:number,z:number,y=0)=>{
  const before=await count();await page.getByTestId('truss-part-'+id).click();
  const [px,py]=await page.evaluate(({x,z,y})=>{const t=(window as any).__loadout.truss,s=t.scene;return s.projectToClient(s.target.clone().set(x,y,z),t.canvas.getBoundingClientRect()) as [number,number];},{x,z,y});
  await page.mouse.click(px,py);await expect.poll(count).toBe(before+1);
 };
 await place('room-stage-riser',12,4);
 await place('room-dj-console',12,4,.5);
 await place('dj-mixer',12,4,1.5);
 await place('room-laser-stand',8,4);
 await place('room-laser-fixture',8,4,3);
 const parts=await page.evaluate(()=>(window as any).__loadout.truss.engine.pieces);
 expect(parts.find((p:any)=>p.componentId==='dj-mixer')?.anchor[1]).toBe(3);
 expect(parts.find((p:any)=>p.componentId==='room-laser-fixture')?.anchor[1]).toBe(6);
 await page.getByTestId('truss-clear-selection').click();await page.getByTestId('truss-studio-toggle').click();
 await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
});
