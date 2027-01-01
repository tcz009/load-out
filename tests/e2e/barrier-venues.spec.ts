import {expect,test} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {BARRIER_FAMILIES,BARRIER_PROGRESS_KEY,barrierKey,type BarrierLevel} from '../../src/barrier/barrier-progression';
import {compactBarrierVenue,logisticsBarrierVenue} from '../../src/barrier/barrier-venues';

test('every standard Barrier Crew job opens its own three-dimensional venue and the ladder reaches stadium scale',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});const progress=BARRIER_FAMILIES.flatMap(f=>[barrierKey(f,1),barrierKey(f,2)]);
 await page.addInitScript(({key,progress})=>localStorage.setItem(key,JSON.stringify(progress)),{key:BARRIER_PROGRESS_KEY,progress});await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');
 const hub=page.locator('.bc-hub'),shift=hub.locator('.bc-shift');
 for(const family of BARRIER_FAMILIES){for(const level of [1,2,3] as const){const v=compactBarrierVenue(family,level),id=barrierKey(family,level);await hub.locator('[data-job="'+id+'"]').click();await expect(shift).toHaveAttribute('data-venue',v.id,{timeout:60000});await expect(shift).toHaveAttribute('data-venue-scale',String(level));await expect(shift).toHaveAttribute('data-venue-profile',v.profile);await expect(shift.locator('.bc-head small,.pt-head small')).toContainText(v.name);await expect.poll(async()=>Number(await shift.getAttribute('data-venue-art'))).toBeGreaterThan(15);await expect(shift.locator('canvas')).toBeVisible();await expect(shift).toHaveAttribute('data-crew-in-frame',family==='mojo'?'2':'1');await page.screenshot({path:info.outputPath(id+'-venue.png')});await shift.locator('[data-bc=exit]').click();}}
});

test('logistics early, arena and stadium jobs open recognisable venue sets',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await seedBarrierPrerequisites(page,'arena-dolly','arena-stadium','festival-drawing-pit');
 await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');const shift=page.locator('.bc-shift');
 for(const id of ['pit-stillage','arena-dolly','arena-stadium','festival-drawing-pit']){const v=logisticsBarrierVenue(id);await page.locator('[data-logistics-job="'+id+'"]').click();/* its art can take a slow machine well over the usual eight seconds */await expect(shift).toHaveAttribute('data-venue',v.id,{timeout:60000});await expect(shift).toHaveAttribute('data-venue-scale',String(v.scale));await expect(shift.locator('.bc-head small,.pt-head small')).toContainText(v.name);await expect.poll(async()=>Number(await shift.getAttribute('data-venue-art'))).toBeGreaterThan(15);await expect(shift).toHaveAttribute('data-rendered','true');await page.screenshot({path:info.outputPath(id+'-venue.png')});await shift.locator('[data-bl=exit],[data-pt=exit]').click();}
});
