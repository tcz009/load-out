import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';
test.use({ serviceWorkers: 'block' });
test('Followspot Operator: cinematic 3D stage, player-controlled beam, FOH cues and debrief', async ({ page },info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];page.on('pageerror', error => errors.push(error.message));
  await boot(page);
  await openWorkshopJob(page,'open-followspot');
  const root=page.locator('.fs-job');await expect(root).toBeVisible({timeout:60000});
  await expect(root).toHaveAttribute('data-phase','intro',{timeout:60000});
  const dbg=()=>page.evaluate(()=>(window as any).__loadout.followspot.debugState());
  // Test the real controls on a deterministic clock; other active Mac jobs can
  // make screenshot capture take longer than the cue countdown.
  await page.evaluate(()=>{const f=(window as any).__loadout.followspot;f.qaAdvance=f.update.bind(f);f.update=()=>{};});
  const high=await dbg();expect(high.loaded).toBe(true);expect(high.t).toBe(0);expect(high.camera[1]).toBeGreaterThan(10);
  await page.screenshot({path:info.outputPath('followspot-aerial.png')});
  const descent=await page.evaluate(()=>{const f=(window as any).__loadout.followspot;f.qaAdvance(1.1);f.draw(true);return f.debugState();});
  expect(descent.camera[1]).toBeLessThan(high.camera[1]);expect(descent.t).toBe(0);
  await page.locator('[data-testid="followspot-skip"]').click();
  let s=await dbg();expect(s.phase).toBe('standby');expect(s.level).toBe(0);expect(s.camera[1]).toBeGreaterThan(9);expect(s.camera[0]).toBeLessThan(-3.7);expect(s.feed).toBe('remote');
  await page.locator('[data-testid=followspot-overview]').tap();await expect.poll(async()=>(await dbg()).feed,{timeout:15000}).toBe('venue');expect((await dbg()).camera[1]).toBeCloseTo(4.8,1);await page.screenshot({path:info.outputPath('followspot-foh-overview.png')});await page.locator('[data-testid=followspot-overview]').tap();await expect.poll(async()=>(await dbg()).feed,{timeout:15000}).toBe('remote');
  const wide=(await dbg()).fov;await page.locator('[data-testid=followspot-focus]').tap();await expect.poll(async()=>(await dbg()).fov,{timeout:15000}).toBeLessThan(wide);await page.locator('[data-testid=followspot-focus]').tap();await expect.poll(async()=>(await dbg()).fov,{timeout:15000}).toBeCloseTo(wide,1);
  await page.locator('[data-testid="followspot-monitor"]').focus();const beforeAim=(await dbg()).aimX;await page.keyboard.press('ArrowLeft');expect((await dbg()).aimX).toBeLessThan(beforeAim);
  await page.locator('[data-testid="followspot-fader"]').evaluate(el=>{(el as HTMLInputElement).value='50';el.dispatchEvent(new Event('input',{bubbles:true}));});
  expect((await dbg()).fader).toBe(50);expect((await dbg()).level).toBe(0);
  await page.locator('[data-testid="followspot-blackout"]').click();expect((await dbg()).blacked).toBe(true);
  await page.locator('[data-testid="followspot-restore"]').click();expect((await dbg()).blacked).toBe(false);expect((await dbg()).fader).toBe(50);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('followspot-foh-standby.png')});
  // Advance to GO, point the real 3D beam away from the singer, then track them.
  await page.evaluate(()=>{const f=(window as any).__loadout.followspot;f.reset();f.finishIntro();f.faderValue=50;f.lastDraw=Infinity;while(f.t<10.4)f.qaAdvance(.05);f.aimX=.6;f.aimY=.1;f.draw(true);});
  const off=await dbg();expect(off.level).toBe(.5);expect(Math.abs(off.aimPoint[0]-off.actor[0])).toBeGreaterThan(2);
  const hit=await page.evaluate(()=>{const f=(window as any).__loadout.followspot;const t=f.target(f.t);f.aimX=t.x;f.aimY=t.y;f.draw(true);return f.debugState();});expect(Math.abs(hit.aimPoint[0]-hit.actor[0])).toBeLessThan(.15);expect(Math.abs(hit.aimPoint[1]-hit.actor[1]-1.15)).toBeLessThan(.15);expect(Math.abs(hit.aimPoint[2]-hit.actor[2])).toBeLessThan(.15);expect(hit.cameraDirection).not.toEqual(off.cameraDirection);
  await page.screenshot({path:info.outputPath('followspot-live-tracking.png')});
  // Real cue route and scoring, including brightness changes and exit fade.
  await page.evaluate(()=>{const f=(window as any).__loadout.followspot;f.lastDraw=Infinity;for(let i=0;i<900&&!f.debugState().done;i++){const q=f.t+.05,t=f.target(q);f.aimX=t.x;f.aimY=t.y;f.faderValue=q<15.5?50:q<32?92:Math.round(Math.max(0,92*(1-(q-32)/1.95)));f.qaAdvance(.05);}f.draw(true);});
  s=await dbg();expect(s.done).toBe(true);expect(s.phase).toBe('done');expect(s.score).toBeGreaterThan(80);expect(s.brightnessScore).toBeGreaterThan(80);
  expect(s.cueRuns.map((r:any)=>r.id)).toEqual(['briefing','standby','go','half_up','chorus_up','fade_out','out']);
  for(let i=1;i<s.cueRuns.length;i++)expect(s.cueRuns[i-1].end).toBeLessThanOrEqual(s.cueRuns[i].start);
  await expect(page.locator('[data-testid="followspot-caption"]')).toHaveText('');await expect(page.locator('[data-testid="followspot-score"]')).toContainText('Debrief');
  await page.locator('[data-testid="followspot-retry"]').click();s=await dbg();expect(s.done).toBe(false);expect(s.t).toBeLessThan(.2);expect(s.cueRuns).toEqual([]);
  await page.locator('.fs-head [data-fs-action="exit"]').click();await expect(root).toHaveCount(0);expect(errors).toEqual([]);
});
