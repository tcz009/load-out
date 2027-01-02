import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,openSetup} from './helpers';
import {VENUE_EFFECT_IDS} from '../../src/render/venue-effect-kit';

test.use({serviceWorkers:'block'});
test('room Blueprint uses nine placed effects, animates the authored mirror rotor and cleans up',async({page,browserName},info)=>{
 test.setTimeout(240000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:900});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await boot(page);await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-room-warehouse-rave').click();
 const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);
 const place=async(id:string,x:number,z:number)=>{
  const n=await count();await page.getByTestId('truss-part-'+id).click();
  const [px,py]=await page.evaluate(({x,z})=>{const t=(window as any).__loadout.truss,s=t.scene;return s.projectToClient(s.target.clone().set(x,0,z),t.canvas.getBoundingClientRect()) as [number,number];},{x,z});
  await page.mouse.click(px,py);await expect.poll(count,{message:id+' placed through normal room palette'}).toBe(n+1);
 };
 // Separate fixture anchors with a facing pinspot; no fabricated room inventory.
 await place('prolight-mirror-ball',10,6);
 await place('prolight-pinspot',10,3.5);
 await place('prolight-led-starcloth',14,5);
 await place('prolight-uv-bar',6,5);
 await place('prolight-gobo-projector',6,2.5);
 await place('prolight-battery-uplight',5,4);
 await place('prolight-led-tape',10,8);
 await place('prolight-confetti-unit',12,3);
 await place('prolight-co2-plume',8,3);
 await page.getByTestId('truss-clear-selection').click();
 const rotor=()=>page.evaluate(()=>{
  const s=(window as any).__loadout.truss.scene;
  const o=s.items.placed.find((i:any)=>i.piece.componentId==='prolight-mirror-ball')?.group.getObjectByName('mirror-ball-rotor');
  return typeof o?.rotation.y==='number'?o.rotation.y:null;
 });
 await expect.poll(rotor,{timeout:45000}).not.toBeNull();
 const baseline=await rotor();
 const toggle=page.getByTestId('truss-studio-toggle'),show=page.getByTestId('truss-room-show');
 if(!await show.isVisible())await toggle.click();
 await expect(show).toBeEnabled();
 await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
 await page.getByTestId('truss-studio-save').click();
 if(!await show.isVisible())await toggle.click();
 await show.click();
 const effectState=()=>page.evaluate(()=>{
  const fx=(window as any).__loadout.truss.scene.roomFx;
  return {count:fx.fixtureCount,ids:fx.group.children.map((o:any)=>o.name),mirror:!!fx.group.getObjectByName('mirror-reflected-dots'),visible:fx.group.visible};
 });
 await expect.poll(async()=>(await effectState()).count).toBe(9);
 expect((await effectState()).ids).toEqual([...VENUE_EFFECT_IDS]);expect((await effectState()).mirror).toBe(true);
 await expect.poll(rotor).not.toBe(baseline);
 await page.screenshot({path:info.outputPath('nine-placed-room-effects.png')});
 // Desktop close-up evidence only; mobile WebKit cannot dispatch wheel input.
 if(browserName==='chromium'){await page.mouse.move(880,340);for(let i=0;i<5;i++)await page.mouse.wheel(0,-120);}
 await page.waitForTimeout(250);await page.screenshot({path:info.outputPath('nine-effects-close-show.png')});
 if(!await show.isVisible())await toggle.click();await show.click();
 await expect.poll(async()=>(await effectState()).count).toBe(0);expect((await effectState()).visible).toBe(false);
 await expect.poll(rotor).toBe(baseline);
 // Replay on a narrow display with reduced motion. The installed props stay;
 // effects render a deterministic snapshot and stop without leaving particles.
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 if(!await show.isVisible())await toggle.click();await show.click();
 await expect.poll(async()=>(await effectState()).count).toBe(9);
 expect(await rotor()).toBe(baseline);await page.waitForTimeout(350);expect(await rotor()).toBe(baseline);
 await page.screenshot({path:info.outputPath('nine-placed-room-effects-phone.png')});
 if(!await show.isVisible())await toggle.click();await show.click();
 await expect.poll(async()=>(await effectState()).count).toBe(0);expect(await count()).toBe(9);
 expect(errors).toEqual([]);
});

test('Own Your Event previews only actual installed effect fixtures and clears them on strike',async({page,browserName},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),field=(name:string)=>root.locator('[data-ce="'+name+'"]'),action=(name:string,id?:string)=>root.locator('[data-ce-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();
 await openSetup(page);await action('instant').click();
 const place=async(id:string,x:number,z:number,count:number)=>{
  await field('search').fill(id);await action('pick',id).click();
  await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');
  await expect(action('confirm-target')).toBeEnabled();await action('confirm-target').click();
  await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});await expect(root).toHaveAttribute('data-items',String(count));
 };
 await place('set-lounge',0,-12,1);await place('set-power',15,0,2);await place('set-pit',0,-2,3);
 await place('prolight-mirror-ball',14,-10,4);await place('prolight-pinspot',14,-14,5);
 await action('go').click();await expect(root).toHaveAttribute('data-running','true');
 const fx=()=>page.evaluate(()=>{
  const kit=(window as any).__loadout.venueJob.models.venueFx;
  return {count:kit.fixtureCount,mirror:!!kit.group.getObjectByName('mirror-reflected-dots'),fixtures:kit.group.children.map((o:any)=>o.userData.fixture)};
 });
 await expect.poll(async()=>(await fx()).count).toBe(2);expect((await fx()).mirror).toBe(true);
 expect((await fx()).fixtures).toEqual(expect.arrayContaining([expect.objectContaining({id:'prolight-mirror-ball',position:[14,0,-10]}),expect.objectContaining({id:'prolight-pinspot',position:[14,0,-14]})]));
 await page.screenshot({path:info.outputPath('own-event-effects-preview.png')});
 const canvas=await root.locator('canvas').first().boundingBox();if(canvas&&browserName==='chromium'){await page.mouse.move(canvas.x+canvas.width*.5,canvas.y+canvas.height*.5);for(let i=0;i<5;i++)await page.mouse.wheel(0,160);}
 await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('own-event-effects-overview.png')});
 for(const id of ['open','hold','changeover','close'])await action('show-step',id).click();
 await expect(root).toHaveAttribute('data-show-phase','strike');await expect.poll(async()=>(await fx()).count).toBe(0);
});
