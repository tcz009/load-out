import {openWorkshopJob} from './helpers';
import { expect, test } from '@playwright/test';

for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
  test(`Gaffer captions leave the forklift view clear at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.waitForFunction(() => (window as any).__loadoutReady === true);
    const logo = page.locator('.menu-wordmark');
    await expect(logo).toHaveAttribute('src', /load-out-wordmark\.webp/);
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(960);
    const touchIcon = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
    expect(touchIcon).toContain('icon-180.png?v=gaffer');
    const iconWidth = await page.evaluate(async (href) => {
      const icon = new Image();
      icon.src = new URL(href!, document.baseURI).href;
      await icon.decode();
      return icon.naturalWidth;
    }, touchIcon);
    expect(iconWidth).toBe(180);
    if (height === 844) await page.screenshot({ path: info.outputPath('home.png') });
    await openWorkshopJob(page,'open-forklift-frenzy');
    // Capture the actual live comms geometry in one browser turn. On a slow
    // renderer a short line can expire between otherwise valid locator reads.
    await page.evaluate(() => {
      const target = window as any;
      target.__gafferArtProof = null;
      // What the page itself saw, so a miss says why: each change of the caption, and the longest the page stood still.
      const seen = (target.__captionSeen = { changes: [] as string[], longestStall: 0, skipped: [] as string[] }), start = performance.now();
      let last = start, was = '';
      (function beat() { const now = performance.now(); seen.longestStall = Math.max(seen.longestStall, Math.round(now - last)); last = now; window.setTimeout(beat, 20); })();
      const rect = (el: Element | null) => {
        if (!el) return null;
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x, y, width, height };
      };
      const visible = (el: Element | null) => Boolean(el && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).visibility !== 'collapse' && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0);
      const find = (selector: string) => document.querySelector(selector);
      let pending = false;
      const read = () => {
        const layer = document.querySelector<HTMLElement>('.audio-subtitle-layer'), now = `${layer?.dataset.event} ${layer?.dataset.visible}`;
        if (now !== was) { was = now; seen.changes.push(`${Math.round(performance.now() - start)} ms ${now}`); }
        if (pending) return;
        const speech = find('.audio-subtitle-layer[data-event="forklift.start"][data-visible=true]');
        if (!speech || !visible(speech)) return;
        pending = true;
        // The caption strip slides in from the side for about 200 ms. Sample the
        // first stable real frame, not its intermediate slide-in geometry.
        // A slow machine can take longer than the 200 ms, so ask the animation.
        window.setTimeout(() => void Promise.race([Promise.allSettled(speech.getAnimations().map((a) => a.finished)), new Promise((done) => window.setTimeout(done, 400))]).then(() => {
        pending = false;
        // One look is not enough: nothing else may change on the page while the caption is up, so look again until it can be measured.
        const moving = speech.getAnimations().filter((a) => a.playState === 'running').length;
        // Safari's engine on a slow machine draws so few frames that the 140 ms slide outlasts the whole line.
        // This test is about where the caption ends up, so put it there. The words, the timer and the layout stay the game's own.
        if (moving) for (const a of speech.getAnimations()) a.finish();
        if (!speech.isConnected || !visible(speech)) { seen.skipped.push(`${Math.round(performance.now() - start)} ms not visible ${getComputedStyle(speech).visibility}`); window.setTimeout(read, 60); return; }
        const subtitle = find('.audio-subtitle-layer');
        const image = subtitle?.querySelector('img') ?? null;
        // Measure the real elements, never replace the line or pause its timer.
        target.__gafferArtProof = {
          cutouts: document.querySelectorAll('.gc-layer, .ff-root video').length,
          oldPortraitHidden: !visible(image),
          oldPortraitSrc: image?.getAttribute('src') ?? '',
          radio: rect(subtitle),
          canvas: rect(find('.ff-canvas')),
          header: rect(find('.ff-gamebar')),
          controls: rect(find('.ff-controls')),
          prompt: rect(find('.ff-prompt')),
          dock: rect(find('.ff-action-dock')),
          secondary: rect(find('.ff-secondary')),
          stick: rect(find('.ff-stick')),
          objective: rect(find('.ff-objective')),
          hydraulics: rect(find('.ff-hydraulics')),
        };
        observer.disconnect();
        }), 450);
      };
      const observer = new MutationObserver(read);
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    });
    await page.locator('.ff-level[data-index="0"]').click();
    await expect.poll(() => page.evaluate(() => (window as any).__gafferArtProof), { timeout: 20_000 }).not.toBeNull().catch(async (error) => {
      throw new Error(`${error.message}\nCaption: ${JSON.stringify(await page.evaluate(() => ({ ...(window as any).__captionSeen, audio: (window as any).__loadout.getDebugState().audio })))}`);
    });
    const proof = await page.evaluate(() => (window as any).__gafferArtProof);
    expect(proof.cutouts).toBe(0);
    expect(proof.oldPortraitHidden).toBe(true);
    expect(proof.oldPortraitSrc).not.toMatch(/.+/);
    const { radio, canvas, header, controls, prompt, dock, secondary, stick, objective, hydraulics } = proof;
    expect(radio).not.toBeNull();
    expect(canvas).not.toBeNull();
    expect(header).not.toBeNull();
    expect(controls).not.toBeNull();
    expect(prompt).not.toBeNull();
    expect(dock).not.toBeNull();
    expect(radio.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    // Upright, the caption has its own strip above the yard; sideways the yard fills the screen under it.
    if (height > width) expect(radio.y + radio.height).toBeLessThanOrEqual(canvas.y + 1);
    else expect(canvas.height).toBeGreaterThanOrEqual(height - 1);
    expect(radio.y + radio.height).toBeLessThanOrEqual(controls.y);
    expect(radio.x).toBeGreaterThanOrEqual(0);
    expect(radio.x + radio.width).toBeLessThanOrEqual(width);
    if (height > width) expect(prompt.y).toBeGreaterThanOrEqual(canvas.y + canvas.height - 1);
    expect(prompt.y + prompt.height).toBeLessThanOrEqual(dock.y);
    if (width > height) {
      expect(secondary).not.toBeNull();
      expect(stick).not.toBeNull();
      expect(objective).not.toBeNull();
      // Free-camera controls intentionally moved below the Gaffer radio to
      // make room for the added camera modes; verify actual separation rather
      // than the old top-header placement.
      expect(hydraulics).not.toBeNull();
      expect(secondary.y).toBeGreaterThanOrEqual(radio.y + radio.height - 1);
      expect(secondary.y + secondary.height).toBeLessThanOrEqual(hydraulics.y);
      expect(secondary.x).toBeGreaterThanOrEqual(objective.x + objective.width);
      expect(secondary.x + secondary.width).toBeLessThanOrEqual(width);
      expect(objective.y + objective.height).toBeLessThanOrEqual(stick.y);
    }
    await page.screenshot({ path: info.outputPath('forklift.png') });
    await page.getByRole('button', { name: 'Switch camera' }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__loadout.forklift.cameraMode)).toBe('cab');
  });
}
