import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {TRY_ID,planOf,tryBar} from '../../src/hoists/own-bar';
import {createDesign} from '../../src/truss/studio';
import {playShift} from './truss-hoists-player';
const READY={timeout:60000},plan=planOf(createDesign({id:TRY_ID,...tryBar()}));
const shoot=async(page:Page,info:TestInfo,name:string)=>{const path=info.outputPath(name+'.png');await page.screenshot({path});await info.attach(name,{path,contentType:'image/png'});};
const open=async(page:Page)=>{await page.evaluate(()=>{location.hash='#my-first-rig';});const s=page.locator('.truss-hoists');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
const boot=async(page:Page)=>{await page.goto('/');await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});};
const own=(page:Page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-bar.v1')!)),bar=(page:Page)=>page.evaluate(id=>(JSON.parse(localStorage.getItem('loadout.truss.studio.v1')!).designs as {id:string;flown:{lamps:{hung?:object}[];built?:{stars:number;mine:boolean}}}[]).find(d=>d.id===id)!.flown,TRY_ID);
for(const [name,size] of [['upright',{width:390,height:844}],['sideways',{width:844,height:390}]] as const)test('My First Rig, hung by hand, '+name,async({page},info)=>{
 test.setTimeout(1500000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const s=await open(page);
 await expect(s).toHaveAttribute('data-shift','own');await expect(s.locator('.sl-tabs')).toHaveCount(0);await expect(s.locator('.sl-card h3')).toHaveText('My First Rig');await shoot(page,info,'card');await s.locator('[data-sl=start]').click();
 await playShift(page,async(b,n)=>{await shoot(page,info,b+n);},1440000,plan);await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});await shoot(page,info,'result');
 await expect(s.locator('.th-stamp')).toContainText('Hung by you');const o=await own(page),f=await bar(page);console.log('HANG '+name+': '+Math.round(o.run.tally.time)+' s, '+JSON.stringify(f));
 expect(o.crewDid).toEqual([]);expect(f.built).toMatchObject({mine:true});expect(f.built!.stars).toBeGreaterThanOrEqual(2);expect(f.lamps.every(l=>l.hung)).toBe(true);expect(await page.evaluate(()=>localStorage.getItem('loadout.truss-hoists.v1'))).toBeNull();expect(errors).toEqual([]);
});
test('My First Rig is still half hung after the page is loaded again, and the three shifts know nothing of it',async({page})=>{
 test.setTimeout(400000);await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await boot(page);let s=await open(page);await s.locator('[data-sl=start]').click();await s.locator('.pt-crew [data-pt=crew-whole]').click();
 await expect.poll(async()=>Number(await s.getAttribute('data-done')),{timeout:300000}).toBeGreaterThanOrEqual(2);const done=(await own(page)).run.step;await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});
 s=await open(page);await expect(s).toHaveAttribute('data-phase','work');expect(Number(await s.getAttribute('data-done'))).toBeGreaterThanOrEqual(done);expect((await own(page)).crewDid).toEqual([]);expect(await page.evaluate(()=>localStorage.getItem('loadout.truss-hoists.v1'))).toBeNull();
});
