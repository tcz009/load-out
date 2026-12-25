import { test, expect } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers:'block', reducedMotion:'reduce' });
test('Field finished site, headline and lounge cameras retain the stage and measure draw budget', async ({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Comparable software-renderer performance profile');
  test.setTimeout(240000);
  const errors:string[]=[],warnings:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('mergeGeometries() failed'))warnings.push(m.text());});
  await boot(page);
  await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:45,hardwareChecked:true})));
  const card=page.getByTestId('home-flagship');await card.focus();await card.press('Enter');
  const root=page.getByTestId('field-to-festival');await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
  await expect(root).toHaveAttribute('data-finished','true');
  const results=[];
  for(const view of ['site','stage','lounge','stage']){
    await root.locator(`[data-f2f=${view}]`).click();await page.waitForTimeout(700);
    const result=await page.evaluate(()=>{
      const {renderer:r,scene,camera}= (window as any).__loadout.festivalJob;
      const durations:number[]=[];
      for(let i=0;i<4;i++){const start=performance.now();r.render(scene,camera);r.getContext().finish();const time=performance.now()-start;if(i)durations.push(time);}
      return {calls:r.info.render.calls,triangles:r.info.render.triangles,points:r.info.render.points,lines:r.info.render.lines,geometries:r.info.memory.geometries,drawMs:durations,camera:camera.position.toArray()};
    });
    results.push({view,...result});
    await root.locator('.f2f-view').screenshot({path:info.outputPath(`field-${view}.png`)});
    expect(result.calls).toBeGreaterThan(0);expect(result.triangles).toBeGreaterThan(0);
    // Same actual camera/viewport, generous headroom on the reduced draw budget.
    if(view==='stage'){expect(result.calls).toBeLessThan(500);expect(result.triangles).toBeLessThan(1800000);}
    if(view==='lounge'){expect(result.calls).toBeLessThan(250);expect(result.triangles).toBeLessThan(1300000);}
    if(view==='site')expect(result.calls).toBeLessThan(850);
  }
  expect(errors).toEqual([]);expect(warnings).toEqual([]);console.log('FIELD_CAMERA_PROFILE '+JSON.stringify({results,warnings}));
});
