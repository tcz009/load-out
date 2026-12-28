import {openWorkshopJob} from './helpers';
import { test, expect, type Page } from '@playwright/test';
import { boot } from './helpers';

test.use({ serviceWorkers: 'block' });
const testId = {
  studio: 'truss-open-studio', power: 'blueprint-try', lens: 'truss-power-on', skip: 'truss-power-on-skip',
};
const read = (p: Page) => p.evaluate(() => (window as any).__loadout.truss.scene.powerOn.debug);
async function setup(page: Page) {
  await boot(page);
  await openWorkshopJob(page,'open-truss-master');
  await page.getByTestId(testId.studio).click();
  await expect.poll(async()=>page.evaluate(()=>(window as any).__loadout.truss.getDebugState().kitBench.modelsReady),{timeout:60_000}).toBe(true);
}
async function addRig(page: Page) {
  await page.getByTestId('truss-studio-led-wall').click();
  const lights = await page.evaluate(() => {
    const t = (window as any).__loadout.truss;
    return [[15, 4, 10]].map(a => t.debugStudioAdd('light-moving-wash', a, 0));
  });
  expect(lights).toEqual([true]);
  const lensCount=await page.evaluate(()=>{const sc=(window as any).__loadout.truss.scene;const root=sc.groups.placed;let n=0;root.traverse((o:any)=>{if(o.userData.kitLens)n++;});return n;});
  expect(lensCount).toBeGreaterThan(0);
  const cabinets=await page.evaluate(()=>{
    const scene=(window as any).__loadout.truss.scene;
    return scene.groups.placed.children.filter((group:any)=>group.userData.pieceKey?.startsWith('led-cabinet-500@')).map((group:any)=>{
      let faces=0,meshes=0;group.traverse((o:any)=>{if(o.isMesh)meshes++;if(o.userData.kitLedFace)faces++;});
      return {faces,meshes};
    });
  });
  expect(cabinets).toHaveLength(8);
  for(const cabinet of cabinets){expect(cabinet.faces).toBe(1);expect(cabinet.meshes).toBeLessThan(18);}

  await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
}
test('validated kit powers up progressively, then Skip restores Studio and design', async ({ page }) => {
  await setup(page);
  await page.getByTestId("truss-studio-new").click();

  // Nothing drawn yet: Try it says so in words and leaves the lights off.
  await page.getByTestId(testId.power).click();
  await expect(page.getByTestId('blueprint-result')).toHaveAttribute('data-ok','false');
  await expect(page.getByTestId(testId.lens)).toBeHidden();
  await addRig(page);
  const before = await page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed);
  await page.getByTestId(testId.power).click();
  await expect(page.getByTestId(testId.lens)).toBeVisible();
  await expect.poll(() => read(page)).toMatchObject({ panels: 8, beams: 1 });
  await expect.poll(async () => (await read(page)).lit).toBe(8);
  await page.getByTestId(testId.skip).click();
  await expect(page.getByTestId(testId.lens)).toBeHidden();
  expect(await read(page)).toEqual({ panels: 0, beams: 0, lit: 0 });
  await expect(page.getByTestId(testId.power)).toBeFocused();
  expect(await page.evaluate(() => (window as any).__loadout.truss.getDebugState().placed)).toEqual(before);
});
test('successful challenge shows the reveal and restores earned results; reduced motion keeps a static Studio preview', async ({ page }) => {
  await setup(page);
  await addRig(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByTestId(testId.power).click();
  await expect.poll(() => read(page)).toEqual({ panels: 8, beams: 0, lit: 8 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId(testId.lens)).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // The full cabinet starter is a Studio sample. Use its valid structural subset
  // with the mounted wash for the scoring path, independent of LED hint ordering.
  await page.evaluate(() => {
    const t = (window as any).__loadout.truss;
    const design = t.currentDesign();
    t.loadStudioDesign({...design, pieces: design.pieces.filter((p: any) => p.componentId !== 'led-cabinet-500')});
    t.renderStudio();
  });
  await page.getByTestId('blueprint-build').click();
  await page.evaluate(() => (window as any).__loadout.truss.debugAutoSolve());
  await expect(page.getByTestId(testId.lens)).toBeVisible();
  await page.getByTestId(testId.skip).click();
  await expect(page.getByTestId('truss-result')).toHaveAttribute('data-completed','true');
});
