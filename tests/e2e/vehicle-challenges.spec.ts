import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {FORKLIFT_LEVELS} from '../../src/forklift/forklift-data';
test.use({serviceWorkers:'block'});
const forkState=(page:Page)=>page.evaluate(()=> (window as any).__loadout.forklift.getDebugState());
test('rough terrain shift: real RT, mud grip, camera, hydraulic controls, pause and valid truck load',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(({ids})=>localStorage.setItem('loadout.forklift.v1',JSON.stringify({stars:Object.fromEntries(ids.map(id=>[id,3])),bestScore:{},plays:{}})),{ids:FORKLIFT_LEVELS.slice(0,10).map(l=>l.id)});
 await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');await expect(page.locator('.ff-level')).toHaveCount(14);await expect(page.locator('.ff-tele-link')).toBeVisible();await page.locator('.ff-level[data-index="10"]').click();
 await expect.poll(async()=> (await forkState(page)).fleet.forklift?.status,{timeout:60000}).toBe('glb');await expect(page.locator('#ff-surface')).toContainText('GRASS');await expect(page.locator('.ff-game-title')).toContainText('11 / 14');
 await page.evaluate(()=>{const f=(window as any).__loadout.forklift;Object.assign(f.fork,{x:-4.15,z:-6.4,heading:Math.PI/2,speed:0});});await page.keyboard.down('w');try{await expect.poll(async()=> (await forkState(page)).terrain,{timeout:30000,intervals:[50,100,200]}).toBe('mud');}finally{await page.keyboard.up('w');}expect(Math.abs((await forkState(page)).fork.speed)).toBeLessThanOrEqual(4.8*.56+.1);
 await page.locator('[data-ff=pause]').click();await expect(page.locator('.ff-pause')).toBeVisible();const before=(await forkState(page)).fork.x;await page.keyboard.down('w');await page.waitForTimeout(200);await page.keyboard.up('w');expect((await forkState(page)).fork.x).toBeCloseTo(before,4);await page.locator('[data-ff=resume]').click();
 const camera=(await forkState(page)).cameraMode;await page.keyboard.down('c');try{await expect.poll(async()=> (await forkState(page)).fork.shift,{timeout:15000}).toBeGreaterThan(0);}finally{await page.keyboard.up('c');}expect((await forkState(page)).cameraMode).toBe(camera);
 await page.keyboard.press('m');await expect.poll(async()=> (await forkState(page)).cameraMode).toBe('orbit');await page.locator('[data-ff=fork-view]').click();await expect.poll(async()=> (await forkState(page)).cameraMode).toBe('forks');await page.locator('[data-ff=fork-view]').click();
 // Check actual controls remain reachable at the normal phone and compact phone / landscape sizes.
 for(const viewport of [{width:390,height:844},{width:320,height:568},{width:844,height:390}]){await page.setViewportSize(viewport);await page.waitForTimeout(150);const sizes=await page.evaluate(()=>{return [...document.querySelectorAll<HTMLElement>('.ff-gamebar button,.ff-secondary button:not([hidden]),.ff-hydraulics button,.ff-action-dock button,.ff-pause-btn')].filter(x=>x.getBoundingClientRect().width>0&&x.getBoundingClientRect().height>0).map(x=>{const r=x.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {label:x.getAttribute('aria-label')||x.textContent,inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,hit:!!target&&x.contains(target)};});});expect(sizes.filter(x=>!x.inside||!x.hit),JSON.stringify({viewport,sizes})).toEqual([]);}
 await page.setViewportSize({width:390,height:844});await page.locator('[data-ff=camera]').click(); // return follow
 await page.evaluate(()=>{const f=(window as any).__loadout.forklift;Object.assign(f.fork,{x:-4.2,z:-3,heading:Math.PI/2,speed:0});});await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('rough-terrain-actual.png')});
 for(let round=0;round<3;round++){
  await page.evaluate(()=>{const f=(window as any).__loadout.forklift;const cargo=f.cargos.find((c:any)=>c.state==='yard');Object.assign(f.fork,{x:cargo.origin[0]-1.45,z:cargo.origin[1],heading:Math.PI/2,speed:0,steer:0,lift:0});});
  await page.locator('[data-ff=primary]').click();await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.forklift.carry))).toBe(true);
  await page.evaluate(()=>{const f=(window as any).__loadout.forklift,c=f.carry,t=f.trucks[c.truck];Object.assign(f.fork,{x:t.x-t.state.W*.25-1.1,z:0,heading:Math.PI/2,speed:0,lift:0});});
  await page.locator('[data-ff=primary]').click();await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift.loadedCount())).toBe(round+1);
 }
 await expect(page.locator('[data-ff=send]')).toBeEnabled();await page.locator('[data-ff=send]').click();await expect(page.locator('.ff-win')).toBeVisible({timeout:60000});await page.screenshot({path:info.outputPath('rough-terrain-result.png')});
});
test('five telehandler choices, actual machine controls and compact screens',async({page},info)=>{
 test.setTimeout(150000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-telehandler');const r=page.locator('.tele-job');await expect(r).toHaveAttribute('data-ready','true',{timeout:60000});await expect(r.locator('[data-tel-scenario] option')).toHaveCount(5);
 for(const id of ['TH002','TH003','TH004']){await r.locator('[data-tel-scenario]').selectOption(id);await expect(r).toHaveAttribute('data-scenario',id);await expect(r).toHaveAttribute('data-phase','collect');}
 const pose=await r.getAttribute('data-pose');await r.locator('[data-tel-hold=forward]').tap();await expect(r).not.toHaveAttribute('data-pose',pose!);await r.locator('[data-tel-action=pause]').click();const paused=await r.getAttribute('data-pose');await page.keyboard.down('w');await page.waitForTimeout(200);await page.keyboard.up('w');await expect(r).toHaveAttribute('data-pose',paused!);await r.locator('[data-tel-action=pause]').click();
 for(const view of ['fork','side','overhead','yard']){await r.locator('[data-tel-view]').selectOption(view);await expect(r.locator('[data-tel-cam]')).toContainText(view==='overhead'?'OVERHEAD':view.toUpperCase());}
 for(const viewport of [{width:390,height:844},{width:320,height:568},{width:844,height:390}]){await page.setViewportSize(viewport);await page.waitForTimeout(120);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);for(const control of ['forward','reverse','left','right','raise','lower','extend','retract']){const b=r.locator('[data-tel-hold='+control+']');await b.scrollIntoViewIfNeeded();await expect(b).toBeVisible();const box=await b.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(44);expect(box!.height).toBeGreaterThanOrEqual(40);}}
 await page.setViewportSize({width:390,height:844});await r.locator('[data-tel-view]').selectOption('side');await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('telehandler-night-phone.png')});await r.locator('[data-tel-action=exit]').click();await expect(page.locator('#screen-workshop [data-action=open-telehandler]')).toBeVisible();
});

test('telehandler drives and steers freely through the 3D yard and camera orbits with the vehicle',async({page},info)=>{
 test.setTimeout(90000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-telehandler');const job=page.locator('.tele-job');
 await expect(job).toHaveAttribute('data-ready','true',{timeout:60000});await job.locator('[data-tel-scenario]').selectOption('TH002');
 await expect(job).toHaveAttribute('data-scenario','TH002');
 const read=async()=> (await job.getAttribute('data-pose'))!.split(',').map(Number);
 const initial=await read();
 await page.keyboard.down('w');await page.waitForTimeout(1400);await page.keyboard.up('w');
 const moved=await read();expect(moved[0]).toBeGreaterThan(initial[0]+.3);expect(moved[3]).toBeGreaterThan(initial[3]+.2);
 await page.keyboard.down('a');await page.waitForTimeout(700);await page.keyboard.up('a');
 const turned=await read();expect(turned[4]).toBeLessThan(moved[4]-.1);
 const startingOrbit=Number(await job.getAttribute('data-camera-orbit'));const cam=job.locator('canvas');const bounds=await cam.boundingBox();await page.mouse.move(bounds!.x+bounds!.width*.5,bounds!.y+bounds!.height*.48);await page.mouse.down();await page.mouse.move(bounds!.x+bounds!.width*.72,bounds!.y+bounds!.height*.48,{steps:8});await page.mouse.up();
 await expect.poll(async()=>Number(await job.getAttribute('data-camera-orbit'))).not.toBe(startingOrbit);
 await page.screenshot({path:info.outputPath('telehandler-free-driving.png')});
 await job.locator('[data-tel-action=camera]').click();await expect(job.locator('[data-tel-cam]')).toHaveText('FORK VIEW');
 await job.locator('[data-tel-action=restart]').click();await expect.poll(read).toEqual(initial);
});
