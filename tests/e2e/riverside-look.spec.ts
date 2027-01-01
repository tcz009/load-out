import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** The riverside at fixed moments of a saved shift, nobody moving: kit, lights,
 * fence, flames and camera, for laying one build's pictures beside another's. */
const KEY='loadout-nye-riverside-v1';
const MOMENTS:readonly (readonly [string,readonly string[],number])[]=[['fence',[],0],['lights',['dolly-03','dolly-01','dolly-02'],0],['cable',[],0],['flames',['flame-03','flame-01','flame-05','flame-02','flame-04'],0],['clear',[],0],['show',[],0],['flames-in',[],0],['lights-in',[],0]];
for(const [way,width,height] of [['upright',390,844],['sideways',844,390]] as const)test('Riverside pictures at fixed moments, '+way,async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width,height});await boot(page);
 for(const [stage,done,cue] of MOMENTS){
  await page.evaluate(([k,s])=>localStorage.setItem(k as string,JSON.stringify(s)),[KEY,{version:1,stage,done,cue,byHand:0,mistakes:0}] as const);
  await openWorkshopJob(page,'open-nye-riverside');const root=page.getByTestId('riverside-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root).toHaveAttribute('data-stage',stage);
  await expect(root.locator('.rv-view')).toHaveAttribute('data-rendered','true');await page.waitForTimeout(stage==='show'?6000:3500);
  await info.attach(['riverside',way,stage].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:75}),contentType:'image/jpeg'});
  await root.locator('[data-rv="exit"]').click();await expect(root).toHaveCount(0);
 }
 expect(errors).toEqual([]);
});
/** The show as it really moves: the colour runs along one row of light bars, through the Wheel and along the other row. */
for(const [way,width,height] of [['upright',390,844],['sideways',844,390]] as const)test('Riverside show with the light bars moving, '+way,async({page},info)=>{
 test.setTimeout(240000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height});await boot(page);
 await page.evaluate(([k,s])=>localStorage.setItem(k as string,JSON.stringify(s)),[KEY,{version:1,stage:'show',done:[],cue:0,byHand:0,mistakes:0}] as const);
 await openWorkshopJob(page,'open-nye-riverside');const root=page.getByTestId('riverside-job');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root.locator('.rv-view')).toHaveAttribute('data-rendered','true');
 for(let i=1;i<=6;i++){await page.waitForTimeout(2200);await info.attach(['riverside','bars',way,i].join('-')+'.jpg',{body:await page.screenshot({type:'jpeg',quality:80}),contentType:'image/jpeg'});}
 expect(errors).toEqual([]);
});
