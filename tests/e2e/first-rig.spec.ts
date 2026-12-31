import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {TRY_ID,planOf,tryBar} from '../../src/hoists/own-bar';
import {createDesign} from '../../src/truss/studio';
import {stageLamp} from '../../src/venues/rig-slots';
import type {FlownLamp} from '../../src/truss/flown-bar';
import {operation} from './creative-show-helpers';
import {playShift} from './truss-hoists-player';
const READY={timeout:60000},plan=planOf(createDesign({id:TRY_ID,...tryBar()}));
const shoot=async(page:Page,info:TestInfo,name:string)=>{const path=info.outputPath(name+'.png');await page.screenshot({path});await info.attach(name,{path,contentType:'image/png'});};
const open=async(page:Page)=>{await page.evaluate(()=>{location.hash='#my-first-rig';});const s=page.locator('.truss-hoists');await expect(s).toHaveAttribute('data-rendered','true',READY);return s;};
const boot=async(page:Page)=>{await page.goto('/');await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});};
const own=(page:Page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-bar.v1')!)),bar=(page:Page)=>page.evaluate(id=>(JSON.parse(localStorage.getItem('loadout.truss.studio.v1')!).designs as {id:string;flown:{lamps:FlownLamp[];built?:{stars:number;mine:boolean}}}[]).find(d=>d.id===id)!.flown,TRY_ID);
for(const [name,size] of [['upright',{width:390,height:844}],['sideways',{width:844,height:390}]] as const)test('My First Rig, hung by hand and then seen at the show, '+name,async({page},info)=>{
 test.setTimeout(1500000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const s=await open(page);
 await expect(s).toHaveAttribute('data-shift','own');await expect(s.locator('.sl-tabs')).toHaveCount(0);await expect(s.locator('.sl-card h3')).toHaveText('My First Rig');await shoot(page,info,'card');await s.locator('[data-sl=start]').click();
 await playShift(page,async(b,n)=>{await shoot(page,info,b+n);},1440000,plan);await expect(s.locator('.sl-stars')).toBeVisible({timeout:30000});await shoot(page,info,'result');
 await expect(s.locator('.th-stamp')).toContainText('Hung by you');const o=await own(page),f=await bar(page);console.log('HANG '+name+': '+Math.round(o.run.tally.time)+' s, '+JSON.stringify(f));
 expect(o.crewDid).toEqual([]);expect(f.built).toMatchObject({mine:true});expect(f.built!.stars).toBeGreaterThanOrEqual(2);expect(f.lamps.every(l=>l.hung)).toBe(true);expect(await page.evaluate(()=>localStorage.getItem('loadout.truss-hoists.v1'))).toBeNull();
 // The same sitting: no ready-made bar, only the one that was hung a moment ago.
 await s.locator('[data-sl=show]').click();const e=page.locator('[data-testid=creative-event]');await expect(e).toHaveAttribute('data-ready','true',{timeout:90000});await expect(page.locator('.truss-hoists')).toHaveCount(0);await expect(e).toHaveAttribute('data-items','5');
 const up=await page.evaluate(()=>{const j=(window as any).__loadout.venueJob;return [...j.models.items.values()].filter((i:any)=>i.hung).map((i:any)=>i.hung.lamps.map((l:any)=>({x:l.pan.position.x,pan:l.pan.rotation.y})));});expect(up).toHaveLength(1);expect(up[0]).toHaveLength(3);
 const want=[...f.lamps].map(l=>stageLamp(l).x).sort((a,b)=>a-b);[...up[0]].map((l:any)=>l.x).sort((a:number,b:number)=>a-b).forEach((x:number,i:number)=>expect(Math.abs(x-want[i])).toBeLessThan(.001));await shoot(page,info,'stage arrive');
 await e.locator('[data-ce-action=go]').click();await expect(e).toHaveAttribute('data-lights','true');await page.waitForTimeout(3500);const tall=(await e.locator('.ce-view').boundingBox())!.height;if(size.height>size.width)expect(tall).toBeGreaterThanOrEqual(size.height/2);await shoot(page,info,'stage lights');
 await operation(e,'open').click();await expect(e).toHaveAttribute('data-opening','true');await expect(operation(e,'hold')).not.toBeVisible();await expect(e.locator('.ce-tools')).not.toBeVisible();if(size.width>size.height)expect((await e.locator('.ce-view').boundingBox())!.width).toBeGreaterThan(size.width*.9);await page.waitForTimeout(2500);await expect(e).not.toContainText(/approved cue|settlement/i);await expect(e.locator('.vt-viewtag')).not.toContainText('SEED');await expect(e.locator('[data-ce=live-note]')).toHaveText('Your lights are up. Run the show, then pack the kit away.');if(size.height>size.width){expect((await e.locator('.ce-view').boundingBox())!.height).toBeGreaterThan(size.height*.6);const box=(await e.locator('.ce-live').boundingBox())!,words=(await e.locator('[data-ce=live-note]').boundingBox())!;expect(box.y+box.height-words.y-words.height,'no empty box under the words').toBeLessThan(30);}await shoot(page,info,'stage opening');await expect(operation(e,'hold')).toBeVisible({timeout:20000});await expect(e.locator('.ce-tools')).toBeVisible();await expect(e.locator('.ce-panel')).toBeVisible();await shoot(page,info,'stage problem');
 for(const id of ['hold','changeover','close'])await operation(e,id).click();expect(errors).toEqual([]);
});
test('My First Rig is still half hung after the page is loaded again, and the three shifts know nothing of it',async({page})=>{
 test.setTimeout(400000);await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await boot(page);let s=await open(page);await s.locator('[data-sl=start]').click();await s.locator('.pt-crew [data-pt=crew-whole]').click();
 await expect.poll(async()=>Number(await s.getAttribute('data-done')),{timeout:300000}).toBeGreaterThanOrEqual(2);const done=(await own(page)).run.step;await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});
 s=await open(page);await expect(s).toHaveAttribute('data-phase','work');expect(Number(await s.getAttribute('data-done'))).toBeGreaterThanOrEqual(done);expect((await own(page)).crewDid).toEqual([]);expect(await page.evaluate(()=>localStorage.getItem('loadout.truss-hoists.v1'))).toBeNull();
});
