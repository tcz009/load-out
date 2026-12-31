import { expect, test } from '@playwright/test';
import { boot } from './helpers';

test.use({serviceWorkers:'block', reducedMotion:'reduce'});

for (const scenario of [
  {name:'Field to Festival', chunk:'field-to-festival', open:'open-flagship', root:'field-to-festival', exit:'[data-f2f=exit]', origin:'home'},
  {name:'Operations Manual', chunk:'operations-index', open:'open-operations-index', root:'ops-manual', exit:'[data-ops=exit]', origin:'workshop'},
]) {
  test(scenario.name+' reserves the shell during lazy load and exclusively owns rendering until exit', async ({page}) => {
    test.setTimeout(180_000);
    // Hold the real dynamically imported module, not a fake overlay.
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    let requested!: () => void;
    const requestSeen = new Promise<void>(resolve => { requested = resolve; });
    await page.route(new RegExp('/assets/'+scenario.chunk+'-[^/]+[.]js(?:[?].*)?$'), async route => {
      requested();
      await held;
      await route.continue();
    });
    try {
      await boot(page);
      if (scenario.origin==='workshop') await page.locator('[data-action=nav-workshop]').first().click();
      // Count the ACTUAL TruckScene render invocations, not total browser frames.
      await page.evaluate(() => {
        const app=(window as any).__loadout;
        const scene=app.scene;
        const render=scene.render.bind(scene);
        (window as any).__shellRenders=0;
        scene.render=(...args:any[])=>{(window as any).__shellRenders++;return render(...args);};
        // The menus stop drawing the truck once their warm frames are used up. Plenty of them here, so that
        // it is the open job that stops the shell below, and not a menu that had stopped already.
        app.warmFrames=1e9;
      });
      const count=()=>page.evaluate<number>(()=>(window as any).__shellRenders);
      const before=await count();
      await expect.poll(count).toBeGreaterThan(before);
      await page.locator('[data-action="'+scenario.open+'"]').click();
      await requestSeen;
      // A queued click/keyboard-generated click before inert is applied must
      // not change the origin or reveal a loading game under the pending dialog.
      await page.locator('[data-action=nav-career]').first().dispatchEvent('click');
      expect(await page.evaluate(()=>(window as any).__loadout.getDebugState().screen)).toBe(scenario.origin);
      // Simulate an already in-flight asynchronous start reaching startLevel.
      await page.evaluate(()=>(window as any).__loadout.debugStartCareer(1));
      expect(await page.evaluate(()=>(window as any).__loadout.getDebugState().play)).toBeNull();
      release();
      const overlay=page.getByTestId(scenario.root);
      await expect(overlay).toBeVisible({timeout:120_000});
      await expect(overlay).toHaveAttribute('aria-modal','true');
      await expect(page.locator('#menu-layer')).toHaveJSProperty('inert',true);
      const afterOpen=await count();
      await page.evaluate(()=>new Promise<void>(resolve=>{let n=0;const f=()=>++n===8?resolve():requestAnimationFrame(f);requestAnimationFrame(f);}));
      expect(await count()).toBe(afterOpen);
      await overlay.locator(scenario.exit).first().click();
      await expect(overlay).toHaveCount(0);
      await expect(page.locator('#screen-'+scenario.origin)).toBeVisible();
      await expect(page.locator('#menu-layer')).toHaveJSProperty('inert',false);
      // The shell owns drawing again, in the game as it really is: no warm frames left, so on to a lorry job, which it has to draw.
      await page.evaluate(()=>{const app=(window as any).__loadout;app.warmFrames=0;app.debugStartCareer(1);});
      await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.getDebugState().screen),{timeout:60_000}).toBe('game');
      const inGame=await count();
      await expect.poll(count,{timeout:15_000}).toBeGreaterThan(inGame);
    } finally { release(); }
  });
}
