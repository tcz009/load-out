import { describe, expect, it } from 'vitest';
import { captionTop, type CaptionBox, type CaptionScreen } from '../src/ui/caption-placement';
const box = (left: number, top: number, right: number, bottom: number): CaptionBox => ({ left, top, right, bottom });
const caption = { left: 30, right: 360, height: 60 };
const screen = (controls: CaptionBox[], text: CaptionBox[] = []): CaptionScreen => ({ height: 844, safeTop: 0, safeBottom: 34, controls, text });
const overlaps = (top: number, b: CaptionBox) => Math.min(caption.right, b.right) > Math.max(caption.left, b.left) && Math.min(top + caption.height, b.bottom) > Math.max(top, b.top);
describe('dialogue caption placement', () => {
  it('uses the bottom of the screen when nothing is there', () => expect(captionTop(caption, screen([]))).toBe(844 - 34 - 12 - 60));
  it('moves above a main button at the bottom of the screen', () => {
    const collect = box(16, 760, 374, 812), top = captionTop(caption, screen([collect]));
    expect(overlaps(top, collect)).toBe(false); expect(top).toBe(760 - 60 - 9);
  });
  it('finds the free strip between a header and a full control panel', () => {
    const controls = [box(280, 10, 380, 54), ...Array.from({ length: 6 }, (_, i) => box(16, 420 + i * 65, 374, 475 + i * 65))], top = captionTop(caption, screen(controls));
    controls.forEach((b) => expect(overlaps(top, b)).toBe(false)); expect(top).toBe(420 - 60 - 9);
  });
  it('also stays off written instructions when it can', () => {
    const button = box(16, 760, 374, 812), brief = box(16, 640, 374, 750), top = captionTop(caption, screen([button], [brief]));
    expect(overlaps(top, button)).toBe(false); expect(overlaps(top, brief)).toBe(false);
  });
  it('covers instructions rather than a control when there is no clear strip', () => {
    const controls = [box(0, 0, 390, 300), box(0, 400, 390, 844)], top = captionTop(caption, screen(controls, [box(0, 300, 390, 400)]));
    controls.forEach((b) => expect(overlaps(top, b)).toBe(false));
  });
  it('leaves a spot over written instructions once a better one exists', () => {
    const label = box(16, 80, 140, 120), top = captionTop(caption, screen([box(16, 760, 374, 812)], [label]), 60);
    expect(overlaps(top, label)).toBe(false);
  });
  it('stays put while still clear, and moves once a control appears under it', () => {
    expect(captionTop(caption, screen([]), 300)).toBe(300);
    const appeared = box(16, 320, 374, 370); expect(overlaps(captionTop(caption, screen([appeared]), 300), appeared)).toBe(false);
  });
});
