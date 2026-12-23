import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('club room kit places individual supported DJ/PA pieces and saves live preview',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-room-warehouse-rave').click();
 const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);
 const place=async(id:string,x:number,z:number,y=0)=>{
  const before=await count();await page.getByTestId('truss-part-'+id).click();
  const [px,py]=await page.evaluate(({x,z,y})=>{const t=(window as any).__loadout.truss,s=t.scene;return s.projectToClient(s.target.clone().set(x,y,z),t.canvas.getBoundingClientRect()) as [number,number];},{x,z,y});
  await page.mouse.click(px,py);await expect.poll(count).toBe(before+1);
 };
 await place('room-dj-console',10,4);await place('dj-turntable-1210',9.5,4,1);
 await place('room-horn-sub',6,4);await place('room-horn-top',6,4,1.5);
 await place('room-laser-fixture',13,5);await place('stage-hazer',10,6);
 const pieces=await page.evaluate(()=>(window as any).__loadout.truss.engine.pieces);
 expect(pieces.some((p:any)=>p.componentId==='room-horn-top'&&p.anchor[1]===3)).toBe(true);
 expect(pieces.some((p:any)=>p.componentId==='dj-turntable-1210'&&p.anchor[1]===2)).toBe(true);
 await page.getByTestId('truss-clear-selection').click();await page.getByTestId('truss-studio-toggle').click();
 await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
 await page.getByTestId('truss-studio-save').click();await page.getByTestId('truss-room-show').click();
 await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.roomGlow))).toBe(true);
 await page.screenshot({path:info.outputPath('warehouse-rave-show.png')});
 await page.getByTestId('truss-hub-btn').click();await page.getByTestId('truss-room-modern-club').click();
 await expect(page.getByTestId('truss-studio-toggle')).toContainText('Modern Industrial Club');
 await expect.poll(count).toBe(0);
});
