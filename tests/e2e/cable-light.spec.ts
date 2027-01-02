import {expect,test,type Page} from '@playwright/test';
import {openWorkshopJob} from './helpers';
const LATE={timeout:process.env.CI?120000:60000};
/** The look can be switched by the address, so the home page is asked for with that on it. */
async function open(page:Page,query:string){await page.goto('/'+query);await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});await openWorkshopJob(page,'open-cable-crew');const s=page.locator('.cable-run');await expect(s).toHaveAttribute('data-rendered','true',LATE);return s;}
test('the shared look draws Cable Crew without a fault, upright and sideways',async({page},info)=>{
 test.setTimeout(process.env.CI?420000:120000);const faults:string[]=[];page.on('pageerror',e=>faults.push(e.message));page.on('console',m=>{if(/THREE\.WebGLProgram|shader error/i.test(m.text()))faults.push(m.text());});
 const s=await open(page,'');await s.locator('[data-sl=start]').click().catch(()=>{});
 for(const [w,h] of [[390,844],[844,390]] as const){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(1500);await info.attach('light-'+w+'.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});}
 // A slow phone may already have eased itself back to the old look: either is right, half of one is not.
 expect(['sky,shadows,contact,materials,decals,grade,wind,glow','']).toContain(await s.getAttribute('data-light'));expect(faults).toEqual([]);
});
test('on the lowest quality the look steps aside',async({page})=>{
 test.setTimeout(process.env.CI?420000:120000);await page.goto('/');await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});
 await page.locator('[data-action="nav-settings"]').click();await page.locator('[data-action="set-quality"][data-quality="low"]').click();
 const s=await open(page,'');await expect(s.locator('canvas')).toHaveAttribute('data-quality','low');await expect(s).toHaveAttribute('data-light','');
});
test('with the look turned off Cable Crew is as it was',async({page})=>{test.setTimeout(process.env.CI?420000:120000);const s=await open(page,'?look=off');expect(await s.getAttribute('data-light')).toBeNull();});
