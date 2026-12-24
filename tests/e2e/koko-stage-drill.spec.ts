import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('Camden auditorium real stage placement and saved project',async({page})=>{
 test.setTimeout(210000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);
 await page.evaluate(()=>{const a=(window as any).__loadout.audio;a.setSettings({voiceEnabled:false,subtitles:false,banterFrequency:'off'});a.stopVoice();});
 await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-room-koko-theatre-2025').click({timeout:30000});
 const pieces=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces);
 await expect.poll(async()=> (await pieces()).filter((p:any)=>p.componentId==='festival-led-outdoor').length).toBe(28);
 await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.kitModelFor({id:'festival-led-outdoor'}))),{timeout:30000}).toBe(true);
 await page.getByTestId('truss-studio-toggle').click();
 await page.getByTestId('truss-room-blank').click();
 if(await page.getByTestId('truss-studio-toggle').getAttribute('aria-expanded')==='true')await page.getByTestId('truss-studio-toggle').click();
 const place=async(id:string,x:number,z:number,y:number)=>{
  const before=(await pieces()).length;await page.getByTestId('truss-part-'+id).click();
  const [px,py]=await page.evaluate(({x,z,y})=>{const t=(window as any).__loadout.truss,s=t.scene;return s.projectToClient(s.target.clone().set(x,y,z),t.canvas.getBoundingClientRect()) as [number,number];},{x,z,y});
  await page.mouse.click(px,py);await expect.poll(async()=> (await pieces()).length).toBe(before+1);
 };
 await place('festival-led-outdoor',6.5,2,1);await place('festival-led-outdoor',6.5,2,2);
 expect((await pieces()).map((p:any)=>p.anchor[1])).toEqual([2,4]);
 await place('room-dj-console',6.5,5.5,1);await place('dj-mixer',6.5,5.5,2);
 expect((await pieces()).map((p:any)=>p.anchor[1])).toEqual([2,4,2,4]);
 await page.getByTestId('truss-clear-selection').click();await page.getByTestId('truss-studio-toggle').click();
 await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
 await page.getByTestId('truss-studio-save').click();await page.getByTestId('truss-hub-btn').click();
 await page.getByTestId('truss-open-studio').click();await expect.poll(async()=> (await pieces()).length).toBe(4);
 expect(errors).toEqual([]);
});
