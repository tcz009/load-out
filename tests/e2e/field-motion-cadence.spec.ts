import { test, expect } from '@playwright/test';
import { boot } from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'no-preference'});
test('Field live show animation keeps moving across the real cameras',async({page,browserName})=>{
  test.skip(process.env.LOADOUT_FIELD_PROFILE_MOTION!=='1','Opt-in comparative normal-motion renderer profile');test.setTimeout(180000);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await boot(page);
  await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:45,hardwareChecked:true})));
  const card=page.getByTestId('home-flagship');await card.focus();await card.press('Enter');
  const root=page.getByTestId('field-to-festival');await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
  const results=[];
  for(const view of ['stage','lounge','site']){
    await root.locator(`[data-f2f=${view}]`).click();await page.waitForTimeout(1800);
    const result=await page.evaluate(async()=>{
      const j=(window as any).__loadout.festivalJob,r=j.renderer;
      const begin=performance.now(),frame=r.info.render.frame,start=Number(j.root.dataset.showTime||0);
      await new Promise(res=>setTimeout(res,3500));const elapsed=performance.now()-begin,draws=r.info.render.frame-frame;
      return {elapsed,draws,framesPerSecond:draws/(elapsed/1000),showAdvance:Number(j.root.dataset.showTime||0)-start,calls:r.info.render.calls,triangles:r.info.render.triangles,camera:j.camera.position.toArray()};
    });
    results.push({view,...result});console.log('FIELD_MOTION_SAMPLE '+JSON.stringify({browserName,view,...result}));expect(result.draws).toBeGreaterThan(0);expect(result.showAdvance).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);console.log('FIELD_MOTION_PROFILE '+JSON.stringify(results));
});
