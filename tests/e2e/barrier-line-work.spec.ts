import {expect,test,type Locator,type Page,type TestInfo} from '@playwright/test';
import {openWorkshopJob,prepareBasePedStock,walkTheLine} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
/** Clips, the walk down the line, the take-down and five people on the peds, at
 * normal speed, upright and sideways, with pictures kept in the report. */
const SHAPES={upright:{width:390,height:844},sideways:{width:844,height:390}} as const;
const keep=async(page:Page,info:TestInfo,name:string)=>{await info.attach(name,{body:await page.screenshot({type:'jpeg',quality:70}),contentType:'image/jpeg'});};
async function open(page:Page,id:string):Promise<Locator>{
 await seedBarrierPrerequisites(page,id);await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-job="'+id+'"]').click();
 const shift=page.locator('.bc-shift');await expect(shift).toBeVisible({timeout:60000});return shift;
}
async function build(shift:Locator){
 const stock=Number(await shift.getAttribute('data-stock-count'));
 for(let i=1;i<=stock;i++){
  await shift.locator('[data-bc=pick]').click({timeout:60000});
  if(await shift.locator('[data-bay=build]').count()){await shift.locator('[data-bay=build]').click();if(await shift.getAttribute('data-plan-orientation')==='cross'&&await shift.locator('[data-challenge=turn]').count())await shift.locator('[data-challenge=turn]').click();}
  await shift.locator('[data-bc=fit]').click({timeout:60000});await expect(shift).toHaveAttribute('data-placed',String(i),{timeout:60000});
 }
 return stock;
}
for(const [shape,size] of Object.entries(SHAPES)){
 test('Heras clips go on last from the bag, and come off first · '+shape,async({page},info)=>{
  test.setTimeout(300000);await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});const shift=await open(page,'heras-2'),stock=await build(shift);
  await expect(shift).toHaveAttribute('data-phase','clips');await page.emulateMedia({reducedMotion:'no-preference'});await shift.locator('[data-bc=camera]').click();await keep(page,info,shape+'-1-before-clips');
  await shift.locator('[data-bc=pick]').click();
  await expect(shift).toHaveAttribute('data-crew-action','Clip the joint');for(let k=0;k<6;k++){await page.waitForTimeout(1300);await keep(page,info,shape+'-2-clip-'+k);}
  await expect(shift).toHaveAttribute('data-crew-action','Rattle the clip up tight',{timeout:120000});for(let k=0;k<5;k++){await keep(page,info,shape+'-2-tight-'+k);await page.waitForTimeout(250);}
  await expect(shift).toHaveAttribute('data-clips','1',{timeout:120000});await page.emulateMedia({reducedMotion:'reduce'});await shift.locator('[data-bc=pick]').click();await expect(shift).toHaveAttribute('data-clips','2',{timeout:60000});
  await walkTheLine(shift);await keep(page,info,shape+'-3-open');await shift.getByRole('button',{name:'Take it down',exact:true}).click();
  await shift.getByRole('button',{name:'Take the clips off',exact:true}).click();await expect(shift).toHaveAttribute('data-clips','0',{timeout:60000});
  for(let i=stock-1;i>=0;i--){await shift.locator('[data-bc=pick]').click({timeout:60000});await expect(shift).toHaveAttribute('data-placed',String(i),{timeout:60000});}
  await expect(shift).toHaveAttribute('data-phase','complete');await expect(shift).toHaveAttribute('data-pedestrian-violations','0');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
 test('Pit line is walked and the loose bolt is found · '+shape,async({page},info)=>{
  test.setTimeout(300000);await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});const shift=await open(page,'mojo-2');await build(shift);
  await page.emulateMedia({reducedMotion:'no-preference'});await shift.locator('[data-bc=camera]').click();await expect(shift).toHaveAttribute('data-phase','inspect');await shift.locator('[data-bc=pick]').click();
  for(let k=0;k<6;k++){await page.waitForTimeout(1000);await keep(page,info,shape+'-walk-'+k);}
  await expect(shift).toHaveAttribute('data-joint','0',{timeout:60000});const loose=Number(await shift.getAttribute('data-loose-joint'));
  for(let k=1;k<=loose;k++){await shift.locator('[data-bc=pick]').click();await expect(shift).toHaveAttribute('data-joint',String(k),{timeout:60000});}
  await expect(shift).toContainText('It moves.');await shift.locator('[data-bc=fit]').click();for(let k=0;k<5;k++){await page.waitForTimeout(1200);await keep(page,info,shape+'-tighten-'+k);}
  await expect(shift).toHaveAttribute('data-phase','open',{timeout:90000});await expect(shift).toHaveAttribute('data-pedestrian-violations','0');
 });
 test('Five people put the peds away · '+shape,async({page},info)=>{
  test.setTimeout(300000);await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});const shift=await open(page,'ped');await prepareBasePedStock(shift);await build(shift);
  await expect(shift).toHaveAttribute('data-phase','open');await shift.getByRole('button',{name:'Begin get-out',exact:true}).click();await page.emulateMedia({reducedMotion:'no-preference'});
  await shift.getByRole('button',{name:'Put the peds away',exact:true}).click();await expect(shift).toHaveAttribute('data-crew-count','5',{timeout:60000});
  await expect(shift).toContainText('5 CREW');for(let k=0;k<10;k++){await page.waitForTimeout(3500);await keep(page,info,shape+'-peds-'+k);}
  await expect(shift).toHaveAttribute('data-ped-stock-count','4',{timeout:150000});await page.emulateMedia({reducedMotion:'reduce'});
  await shift.getByRole('button',{name:'Secure returned pack',exact:true}).click();await shift.getByRole('button',{name:'Collect PED pack',exact:true}).click();await expect(shift).toHaveAttribute('data-phase','complete',{timeout:60000});await expect(shift).toHaveAttribute('data-pedestrian-violations','0');
 });
}
