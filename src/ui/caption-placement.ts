/** Where a dialogue caption can sit without hiding anything the player needs.
 * Controls are never covered while any free strip exists; written instructions
 * are avoided next; otherwise the caption stays as low on screen as it can. */
export interface CaptionBox { left: number; right: number; top: number; bottom: number }
export interface CaptionScreen { height: number; safeTop: number; safeBottom: number; controls: readonly CaptionBox[]; text: readonly CaptionBox[] }
export const CAPTION_GAP = 8;
/** Text usually sits inside a padded panel; clear the panel edge too. */
const PANEL_GAP = 24;
const covered = (top: number, size: { left: number; right: number; height: number }, boxes: readonly CaptionBox[], gap: number) =>
  boxes.reduce((sum, b) => {
    const w = Math.min(size.right, b.right) - Math.max(size.left, b.left), h = Math.min(top + size.height + gap, b.bottom) - Math.max(top - gap, b.top);
    return w > 0 && h > 0 ? sum + w * h : sum;
  }, 0);
/** Top edge in px. `current` is kept while it still hides nothing, so a
 * caption does not hop about as the job updates around it. */
export function captionTop(size: { left: number; right: number; height: number }, screen: CaptionScreen, current?: number): number {
  const first = screen.safeTop + CAPTION_GAP, last = Math.max(first, screen.height - screen.safeBottom - 12 - size.height);
  if (current !== undefined && current >= first && current <= last && covered(current, size, [...screen.controls, ...screen.text], 0) === 0) return current;
  const places = [last, first];
  // The extra pixel keeps rounding from counting a touching edge as covered.
  for (const b of screen.controls) places.push(b.top - size.height - CAPTION_GAP - 1, b.bottom + CAPTION_GAP + 1);
  for (const b of screen.text) places.push(b.top - size.height - PANEL_GAP, b.bottom + PANEL_GAP);
  let best = last, bestControls = Infinity, bestText = Infinity;
  for (const top of places.filter((p) => p >= first && p <= last).sort((a, b) => b - a)) {
    const controls = covered(top, size, screen.controls, CAPTION_GAP), text = covered(top, size, screen.text, CAPTION_GAP);
    if (controls < bestControls || (controls === bestControls && text < bestText)) { best = top; bestControls = controls; bestText = text; }
  }
  return best;
}
