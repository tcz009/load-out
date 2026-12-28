import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';
import { boot } from './helpers';

async function phoneFrame(page: Page, width: number, height: number, [top, right, bottom, left]: number[]) {
  await page.setViewportSize({ width, height });
  await page.getByTestId('truss-root').evaluate((el, insets) => {
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      el.style.setProperty('--tm-safe-' + side, insets[side] + 'px');
    }
  }, { top, right, bottom, left });
}

async function openTruss(page: Page) {
  await boot(page);
  await openWorkshopJob(page,'open-truss-master');
  await expect(page.getByTestId('truss-root')).toBeVisible();
}

test('Blueprint frames perspective and orthographic rigs below controls, including after rotation', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 812 });
  await openTruss(page);
  await phoneFrame(page, 402, 812, [62, 0, 34, 0]);
  await page.getByTestId('truss-level-goalpost').click();
  await page.getByTestId('truss-blueprint-btn').click();
  const measure = () => page.evaluate(() => {
    const bounds = (selector: string) => {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const stage = bounds('.tm-viewer-stage');
    const tools = bounds('.tm-viewer-top');
    const drawing = bounds('.tm-viewer-drawing');
    const truss = (window as any).__loadout.truss;
    const scene = truss.scene;
    const [x, y] = scene.projectToClient(scene.target, bounds('.tm-canvas'));
    return { stage, tools, drawing, x, y, ortho: scene.getCameraDebug().ortho };
  });
  const centred = async () => expect.poll(async () => {
    const m = await measure();
    return Math.max(Math.abs(m.x - (m.stage.left + m.stage.width / 2)), Math.abs(m.y - (m.stage.top + m.stage.height / 2)));
  }).toBeLessThan(2);

  await centred();
  const portrait = await measure();
  expect(portrait.y).toBeGreaterThan(812 / 2 + 45);
  expect(portrait.stage.top).toBeGreaterThanOrEqual(portrait.tools.bottom);
  await page.getByTestId('truss-viewer-view-front').click();
  await centred();
  expect((await measure()).ortho).toBe(true);

  await page.getByTestId('truss-viewer-drawings-toggle').click();
  for (const [w, h, t, r, b, l] of [[320, 568, 47, 0, 34, 0], [844, 390, 0, 62, 21, 62], [736, 320, 0, 62, 21, 62]]) {
    await phoneFrame(page, w, h, [t, r, b, l]);
    await centred();
    const { stage, tools, drawing } = await measure();
    expect(stage.top).toBeGreaterThanOrEqual(tools.bottom - 1);
    expect(drawing.top).toBeGreaterThanOrEqual(tools.bottom - 1);
    expect(drawing.left).toBeGreaterThanOrEqual(l);
    expect(drawing.right).toBeLessThanOrEqual(w - r);
    expect(drawing.bottom).toBeLessThanOrEqual(h - b);
    expect(stage.height).toBeGreaterThan(70);
  }
  await page.getByTestId('truss-viewer-close').click();
  await expect(page.getByTestId('truss-viewer')).toBeHidden();
  expect(await page.evaluate(() => {
    const { scene } = (window as any).__loadout.truss;
    return [scene.perspective, scene.ortho].every((camera: any) => camera.zoom === 1 && !camera.view?.enabled);
  })).toBe(true);
});

test('Blueprint Studio Import remains scrollable at keyboard-sized heights', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 812 });
  await openTruss(page);
  await page.getByTestId('truss-open-studio').click();
  await page.getByTestId('truss-studio-more').click();
  await page.getByTestId('truss-studio-import').click();
  await page.getByTestId('truss-import-text').focus();
  await phoneFrame(page, 320, 250, [47, 0, 34, 0]);
  const card = page.getByTestId('truss-import');
  expect((await card.boundingBox())!.y).toBeGreaterThanOrEqual(47);
  await expect(card.getByRole('heading')).toBeInViewport();
  const submit = page.getByTestId('truss-import-submit');
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
  await expect(submit).toBeEnabled();
});
