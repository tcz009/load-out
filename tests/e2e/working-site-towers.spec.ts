import {expect,test,type Page} from '@playwright/test';
import {SITE_KEY,SITE_LOADS,initialSite} from '../../src/barrier/working-site-plan';
async function start(page:Page){await page.goto('/');await page.locator('#screen-home [data-action="open-main-stage-build"]').click();const shift=page.locator('.ws-shift');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:60000});return shift;}
test('site crew tow lights into place and paired crews assemble four mesh enclosures',async({page},info)=>{
 test.setTimeout(480000);await page.emulateMedia({reducedMotion:'no-preference'});
 const shift=await start(page);await shift.locator('[data-ws="crewcam"]').click();
 await expect.poll(async()=>Number(await shift.getAttribute('data-tower-towing')),{timeout:90000}).toBeGreaterThan(0);
 await expect(shift).toHaveAttribute('data-tower-fence-panels','0');await expect(shift).toHaveAttribute('data-site-lighting-powered','false');
 await page.screenshot({path:info.outputPath('site-crew-towing-light.png')});
 await expect.poll(async()=>Number(await shift.getAttribute('data-tower-fence-teams')),{timeout:90000}).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('fence-crew-fitting-light-enclosure.png')});
 await expect.poll(async()=>Number(await shift.getAttribute('data-buggies-moving')),{timeout:120000}).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('site-crew-buggy-drives-to-backstage.png')});
 await expect(shift).toHaveAttribute('data-tower-crew-phase','ready',{timeout:240000});await expect(shift).toHaveAttribute('data-buggies-parked','4');await expect(shift).toContainText('Buggies 4/4 parked',{timeout:12000});await page.screenshot({path:info.outputPath('four-buggies-parked-by-backstage.png')});
 await expect(shift).toHaveAttribute('data-tower-placed','4');await expect(shift).toHaveAttribute('data-tower-fence-panels','24');
 await expect(shift).toHaveAttribute('data-site-lighting','stowed');await expect(shift).toHaveAttribute('data-public-count','0');
 await shift.locator('[data-ws="camera"]').click();await page.waitForTimeout(300);await page.screenshot({path:info.outputPath('all-four-fenced-diesel-towers.png')});
});
test('last get-out turns towers off and lowers them ahead of fence removal and tow-back',async({page},info)=>{
 test.setTimeout(480000);await page.emulateMedia({reducedMotion:'reduce'});
 const state=initialSite();state.phase='strike';state.handover=true;state.loads=SITE_LOADS.map(()=> 'returned');state.cableProgress=.85;
 await page.addInitScript(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:SITE_KEY,state});
 const shift=await start(page);await expect(shift).toHaveAttribute('data-site-lighting','lit');await expect(shift).toHaveAttribute('data-tower-fence-panels','24');
 await shift.locator('[data-ws="crewcam"]').click();await expect(shift).toHaveAttribute('data-phase','complete',{timeout:130000});
 await expect(shift).toHaveAttribute('data-site-lighting-powered','false');await expect(shift).toHaveAttribute('data-tower-fence-panels','24');
 await page.screenshot({path:info.outputPath('getout-lowering-fenced-light.png')});
 await expect(shift).toHaveAttribute('data-site-lighting','stowed',{timeout:80000});await expect(shift).toHaveAttribute('data-tower-crew-phase','returning',{timeout:120000});
 await expect.poll(async()=>Number(await shift.getAttribute('data-tower-fence-panels')),{timeout:240000}).toBeLessThan(24);
 await page.screenshot({path:info.outputPath('getout-fence-crew-strike.png')});
 await expect(shift).toHaveAttribute('data-tower-crew-phase','returned',{timeout:150000});
 await expect(shift).toHaveAttribute('data-tower-placed','0');await expect(shift).toHaveAttribute('data-tower-fence-panels','0');
 await page.screenshot({path:info.outputPath('lighting-units-returned.png')});
});
