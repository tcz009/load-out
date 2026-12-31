import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';
import { boot } from './helpers';
test.use({ serviceWorkers: 'block' });

test('Kit Showroom distinguishes actual models, case contents and references', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  // A cold Home screen must not fetch the full equipment catalogue.
  const warmKit = new Set<string>();
  page.on('request', request => {
    const url = new URL(request.url());
    if (/\/assets\/(blueprint-kit|festival-kit)\/models\/.*\.glb$/i.test(url.pathname)) warmKit.add(url.pathname.split('/').pop()!);
  });
  await boot(page);
  await page.waitForTimeout(1200);
  expect([...warmKit]).toEqual([]);
  expect(await page.evaluate(()=>((globalThis as any).__loadoutKitModels?.size??0))).toBe(0);
  await openWorkshopJob(page,'open-kit-showroom');
  const root = page.locator('.ks-root');
  const stage = root.locator('.ks-stage');
  await expect(root).toHaveAttribute('aria-modal', 'true');
  await expect(stage).toHaveAttribute('data-kit-state', 'ready', { timeout: 60_000 });
  await expect(root.locator('[data-kind="all"]')).toHaveText('All kit 520');
  const select = async (kind:string,query:string,key:string) => {
    await root.locator(`[data-kind="${kind}"]`).click();
    await root.locator('input').fill(query);
    await root.locator(`[data-key="${key}"]`).click();
    await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60_000});
  };
  for(const id of ['pallet','pallet-euro','pallet-steel']) {
    await select('cargo',id,'cargo:'+id);
    await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
    await page.screenshot({path:test.info().outputPath(id+'-showroom.png')});
  }
  for(const id of ['pit-dolly-loaded','pit-cable-gate','pit-mega-exit','pit-g3-black-1m','pit-straight-half-silver','pit-g3-black-half','pit-reverse-22p5','pit-snake-runner','pit-wedge-5p5','pit-vario-30','pit-vario-reverse-30','pit-flex-60','pit-flex-reverse-60','mojo-high-fence','mojo-sight-screen','mojo-security-walkway','mojo-serving-front','mojo-serving-corner','blms-sensor-barrier','blms-junction','blms-controller','blms-flightcase']) {
    await select('blueprint',id,'blueprint:'+id);
    await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
    await page.screenshot({path:test.info().outputPath(id+'-showroom.png')});
  }
  await select('blueprint','steelshield-panel-high','blueprint:steelshield-panel-high');
  await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
  await select('blueprint','stage-hardware-tin','blueprint:stage-hardware-tin');
  await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
  await select('blueprint','band-kick','blueprint:band-kick');
  await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
  await select('cargo','led_dolly','cargo:led_dolly');
  await expect(root.locator('.ks-notes')).toContainText('8 × LED cabinet');
  await select('cargo','rig-truss-hardware-case','cargo:rig-truss-hardware-case');
  await expect(root.locator('.ks-notes')).toContainText('24 × Truss spigot pin');
  await expect(root.locator('.ks-notes')).toContainText('24 × Safety clip (R-clip)');
  await expect(root.locator('.ks-notes')).toContainText('1 × Truss hammer');
  await root.getByRole('button',{name:'Open case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await expect(root.locator('.ks-detail')).toContainText('Open case · actual linked contents');
  await page.screenshot({path:test.info().outputPath('truss-hardware-open.png')});
  await root.getByRole('button',{name:'Close case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  for(const id of ['rig-pickle-control','rig-rope-pulley','rig-kit-bag','rig-tag-line','rig-beam-padding','cable-flight-case']){
    await select('blueprint',id,'blueprint:'+id);
    await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
    await page.screenshot({path:test.info().outputPath(id+'-showroom.png')});
  }
  await select('blueprint','truss-hammer','blueprint:truss-hammer');
  await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
  await select('cargo','audio-microphone-case','cargo:audio-microphone-case');
  await expect(root.locator('.ks-notes')).toContainText('6 × Handheld vocal microphone');
  await root.getByRole('button',{name:'Open case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await expect(root.locator('.ks-detail')).toContainText('Open case · actual linked contents');
  await page.screenshot({path:test.info().outputPath('microphone-case-open.png')});
  await root.getByRole('button',{name:'Close case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await select('blueprint','audio-handheld-mic','blueprint:audio-handheld-mic');
  await expect(root.locator('.ks-detail')).toContainText('Actual registered 3D asset');
  await select('cargo','control-audio-rack','cargo:control-audio-rack');
  await expect(root.locator('.ks-notes')).toContainText('1 × Touring audio power amplifier');
  await root.getByRole('button',{name:'Open case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await expect(root.locator('.ks-detail')).toContainText('Open case · actual linked contents');
  await page.screenshot({path:test.info().outputPath('audio-control-rack.png')});
  await select('cargo','comms-radio-case','cargo:comms-radio-case');
  await expect(root.locator('.ks-notes')).toContainText('6 × Crew handheld radio');
  await expect(root.locator('.ks-notes')).toContainText('1 × Six-way radio charging tray');
  await root.getByRole('button',{name:'Open case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await expect(root.locator('.ks-detail')).toContainText('Open case · actual linked contents');
  await page.screenshot({path:test.info().outputPath('crew-radio-case.png')});
  await select('cargo','signal-audio-trunk','cargo:signal-audio-trunk');
  await expect(root.locator('.ks-notes')).toContainText('4 × Three-pin XLR microphone lead');
  await root.getByRole('button',{name:'Open case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await expect(root.locator('.ks-detail')).toContainText('Open case · actual linked contents');
  await page.screenshot({path:test.info().outputPath('audio-cable-trunk.png')});
  await select('cargo','rig-lifting-hardware-case','cargo:rig-lifting-hardware-case');
  await expect(root.locator('.ks-notes')).toContainText('4 × Bow shackle');
  await root.getByRole('button',{name:'Open case',exact:true}).click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60000});
  await expect(root.locator('.ks-detail')).toContainText('Open case · actual linked contents');
  await page.screenshot({path:test.info().outputPath('lifting-hardware-case.png')});
  await select('blueprint','box-tee','blueprint:box-tee');
  await expect(root.locator('.ks-detail')).toContainText('Actual game-generated');
  await root.locator('[data-ks="compare"]').click();
  await expect(stage).toHaveAttribute('data-kit-state','ready',{timeout:60_000});
  await expect(root.locator('.ks-detail')).toContainText('not used in gameplay');
  await root.locator('[data-ks="top"]').click();
  await select('reference','drumkit','reference:band-drumkit');
  await expect(root.locator('.ks-detail')).toContainText('not extra stock');
  expect(await root.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await root.locator('[data-ks="exit"]').click();
  await expect(root).toHaveCount(0);
  expect(errors).toEqual([]);
});
