/** Holds a level's first spoken line until the level has been on screen.
 * The first frame builds every shader, so the browser only shows it when that work is over; the second frame proves it did. */
export class OpeningLine {
  private frames = -1;
  arm(): void { this.frames = 0; }
  disarm(): void { this.frames = -1; }
  /** Call after each frame is handed to the screen. */
  drew(): void { if (this.frames >= 0) this.frames += 1; }
  /** True once, on the first tick after two frames have been drawn. */
  due(): boolean {
    if (this.frames < 2) return false;
    this.frames = -1;
    return true;
  }
}
