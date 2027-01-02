import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {TRY_ID,beginOwn,tryBar} from '../../src/hoists/own-bar';
import {createDesign} from '../../src/truss/studio';
import {operation} from './creative-show-helpers';
test.use({serviceWorkers:'block'});
const READY={timeout:90000};
/** The bar as it comes out of the hall: hung, a little out here and there, and stamped. */
const hung=()=>{const d=createDesign({id:TRY_ID,...tryBar()});d.flown!.lamps.forEach((l,i)=>{l.hung={slip:[.05,-.06,.03][i],x:[.02,-.03,.01][i],z:[.01,.02,-.02][i]};});d.flown!.built={stars:3,mine:true,print:beginOwn(d).print,at:1};return d;};
const shoot=async(page:Page,info:TestInfo,name:string)=>{const path=info.outputPath(name+'.png');await page.screenshot({path});await info.attach(name,{path,contentType:'image/png'});};
/** Stand somewhere and look at something, both measured from the middle of the stage. */
const look=async(page:Page,from:number[],to:number[])=>{await page.evaluate(([f,t])=>{const j=(window as any).__loadout.venueJob;j.cameraMove=undefined;j.follow=false;j.controls.minDistance=1;j.controls.target.set(t[0],t[1],t[2]-16);j.camera.position.set(f[0],f[1],f[2]-16);j.controls.update();j.dirty=true;},[from,to]);await page.waitForTimeout(1200);};
for(const [name,size] of [['upright',{width:390,height:844}],['sideways',{width:844,height:390}]] as const)test('My first stage, my bar in its roof and lit, '+name,async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(d=>{if(!localStorage.getItem('loadout.truss.studio.v1'))localStorage.setItem('loadout.truss.studio.v1',JSON.stringify({version:1,designs:[d]}));},hung());
 await page.goto('/');await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:90_000});await page.evaluate(()=>{location.hash='#my-first-stage';});
 const root=page.locator('[data-testid=creative-event]');await expect(root).toHaveAttribute('data-ready','true',READY);await expect(root).toHaveAttribute('data-items','5');await shoot(page,info,'arrive');
 await look(page,[0,5.5,24],[0,8,5]);await shoot(page,info,'front');await look(page,[8.4,9.25,8.6],[1,9.7,5.6]);await shoot(page,info,'side');await look(page,[3.5,9.2,11],[1,9.8,5.6]);await shoot(page,info,'chains');
 const roof=await page.evaluate(()=>{const j=(window as any).__loadout.venueJob,list=[...j.models.items.values()].filter((i:any)=>i.hung);return {bars:list.length,lamps:list[0]?.hung.lamps.length,on:list[0]?.hung.root.visible,y:list[0]?.hung.root.position.y};});expect(roof).toEqual({bars:1,lamps:3,on:true,y:9});
 await root.locator('[data-ce-action=go]').click();await expect(root).toHaveAttribute('data-running','true');await operation(root,'open').click();await expect(root).toHaveAttribute('data-opening','true');const back=root.locator('.ce-live>button');await expect(back.first()).toBeHidden();
 // A tap goes on past the six seconds, and what was put away for them is back.
 const begun=Date.now();await root.locator('.ce-view canvas').click();await expect(root).toHaveAttribute('data-opening','false',{timeout:4000});expect(Date.now()-begun).toBeLessThan(4500);await expect(operation(root,'hold')).toBeVisible();/* the rest waits behind Details */await root.locator('.glass-more').click();await expect(back.first()).toBeVisible();await root.locator('.glass-more').click();await expect(back.first()).toBeHidden();if(size.width>size.height)await expect(root.locator('.ce-tools')).toBeVisible();
 await look(page,[0,4.5,17],[0,4.5,2]);await shoot(page,info,'lit');await look(page,[9,5.5,17],[0,4.6,2]);await shoot(page,info,'performers');
 for(const id of ['hold','changeover','close'])await operation(root,id).click();expect(errors).toEqual([]);
});
