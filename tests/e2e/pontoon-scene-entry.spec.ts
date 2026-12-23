import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';

// Exercise HTTP delay rather than service-worker cache hits. The real GLB
// still arrives after the procedural preview's bounded preparation window.
test.use({serviceWorkers:'block'});
const longthrow='**/assets/festival-kit/models/v3-light-outdoor-longthrow.glb';
const assetName='v3-light-outdoor-longthrow.glb';
const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

test('Pontoon can leave during delayed art preparation and reopen safely',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await boot(page);
 let releaseFirst!:()=>void;
 const firstFinished=new Promise<void>(resolve=>{releaseFirst=resolve;});
 let first=true;
 await page.route(longthrow,async route=>{
  if(!first){await route.continue();return;}
  first=false;
  try{await delay(2500);const response=await route.fetch();await route.fulfill({response});}
  catch{await route.abort().catch(()=>{});}
  finally{releaseFirst();}
 });
 const requested=page.waitForRequest(req=>req.url().includes(assetName));
 await openWorkshopJob(page,'open-pontoon-crew');await requested;
 const root=page.getByTestId('pontoon-job');
 await expect(root.getByRole('button',{name:'Save & exit'})).toBeEnabled();
 await expect(root.locator('[data-pontoon-action="unload"]')).toBeDisabled();
 await root.getByRole('button',{name:'Save & exit'}).click();
 await expect(root).toHaveCount(0);
 // Allow the obsolete request to complete; its result must never attach to
 // the destroyed scene or interfere with reopening the same saved shift.
 await firstFinished;
 await openWorkshopJob(page,'open-pontoon-crew');
 await expect(root).toHaveAttribute('data-ready','true');
 await expect(root.locator('.pontoon-view')).toHaveAttribute('data-kit','glb');
 await expect(root.locator('.pontoon-view')).toHaveAttribute('data-rendered-phase','unload');
 await expect(root.locator('[data-pontoon-action="unload"]')).toBeEnabled();
 await root.locator('[data-pontoon-action="unload"]').click();
 await expect(root.locator('[data-pontoon="message"]')).toContainText('Batch received');
 await root.getByRole('button',{name:'Save & exit'}).click();
 await expect(root).toHaveCount(0);expect(errors).toEqual([]);
});

test('Pontoon starts with bounded fallback, then accepts late real art without blocking controls',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await boot(page);
 // A delay beyond the one-second budget forces the existing procedural
 // geometry to render first, without permanently locking the shift.
 await page.route(longthrow,async route=>{await delay(3500);await route.continue().catch(()=>{});});
 await openWorkshopJob(page,'open-pontoon-crew');
 const root=page.getByTestId('pontoon-job'),view=root.locator('.pontoon-view'),unload=root.locator('[data-pontoon-action="unload"]');
 await expect(view).toHaveAttribute('data-prepared-art','fallback-pending');
 await expect(root).toHaveAttribute('data-ready','true');
 await expect(view).toHaveAttribute('data-rendered-phase','unload');
 await expect(unload).toBeEnabled();
 await expect(view).toHaveAttribute('data-kit','glb',{timeout:30000});
 await expect(view).toHaveAttribute('data-vehicle','glb',{timeout:30000});
 await unload.click();
 await expect(root.locator('[data-pontoon="message"]')).toContainText('Batch received');
 await expect(unload).toBeEnabled();
 await root.getByRole('button',{name:'Save & exit'}).click();
 await expect(root).toHaveCount(0);expect(errors).toEqual([]);
});
