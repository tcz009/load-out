/** Two frames: the first builds every shader, so the browser only shows it when that work is over; the second proves it did. */
const DRAWN = 2;
/** Milliseconds: a gap this long is a stopped picture; it has to run this long without one; and nobody waits longer than this. */
const STOPPED = 200, STEADY = 500, LONGEST = 3500;

/** Holds a level's first spoken line until the level is on screen and moving.
 * People and kit that arrive after the first picture stop it again for about a second, so one picture is not enough. */
export class OpeningLine {
  private frames = -1;
  private last = 0;
  private shown = 0;
  private steady = 0;
  arm(): void { this.frames = 0; }
  disarm(): void { this.frames = -1; }
  /** Call after each frame is handed to the screen. */
  drew(): void { if (this.frames >= 0) this.frames += 1; }
  /** True once, on the first tick that finds the picture steady. */
  due(now = performance.now()): boolean {
    if (this.frames < DRAWN) { this.last = this.shown = this.steady = now; return false; }
    if (now - this.last > STOPPED) this.steady = now;
    this.last = now;
    if (now - this.steady < STEADY && now - this.shown < LONGEST) return false;
    this.frames = -1;
    return true;
  }
}
