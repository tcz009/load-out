import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {FORKLIFT_LEVELS} from '../../src/forklift/forklift-data';
test.use({serviceWorkers:'block'});
const forkState=(page:Page)=>page.evaluate(()=> (window as any).__loadout.forklift.getDebugState());
test('rough terrain shift: real RT, mud grip, camera, hydraulic controls, pause and valid truck load',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(({ids})=>localStorage.setItem('loadout.forklift.v1',JSON.stringify({stars:Object.fromEntries(ids.map(id=>[id,3])),bestScore:{},plays:{}})),{ids:FORKLIFT_LEVELS.slice(0,10).map(l=>l.id)});
 await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');await expect(page.locator('.ff-level')).toHaveCount(15);await expect(page.locator('.ff-tele-link')).toBeVisible();await page.locator('.ff-level[data-index="10"]').click();
 await expect.poll(async()=> (await forkState(page)).fleet.forklift?.status,{timeout:60000}).toBe('glb');await expect(page.locator('#ff-surface')).toContainText('GRASS');await expect(page.locator('.ff-game-title')).toContainText('11 / 15');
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
