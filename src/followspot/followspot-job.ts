import './followspot.css';

export interface FollowspotOptions { onExit: () => void; }
type Cue = { id: string; caption: string; duration: number; due: number };
const CUES: Cue[] = [
  { id: 'briefing', caption: 'Right, spot one. Keep it dark till I say go.', duration: 3.65, due: 0.3 },
  { id: 'standby', caption: 'Spot one, standby. Singer at the wing on your left.', duration: 3.85, due: 4.1 },
  { id: 'go', caption: 'Spot one, go.', duration: 1.54, due: 8.1 },
  { id: 'half_up', caption: 'Half up. Lovely.', duration: 1.76, due: 9.8 },
  { id: 'chorus_up', caption: 'Stay with the singer. Take it up nice and easy.', duration: 3.0, due: 15.5 },
  { id: 'fade_out', caption: 'Spot one, fade out.', duration: 1.78, due: 32 },
  { id: 'out', caption: 'And out.', duration: 1.01, due: 33.95 },
];
const GO_ANCHOR = 8.1 + 1.01;
const END_TIME = 38;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const audioUrl = (id: string) => `${import.meta.env.BASE_URL}audio/followspot/gaffer.followspot.${id}.mp3`;

export class FollowspotJob {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fader: HTMLInputElement;
  private t = 0;
  private aimX = 0;
  private aimY = 0;
  private faderValue = 0;
  private blacked = false;
  private currentCue: Cue | null = null;
  private cueCursor = 0;
  private audio: HTMLAudioElement | null = null;
  private cueRuns: Array<{ id: string; start: number; end: number }> = [];
  private good = 0;
  private onAir = 0;
  private spill = 0;
  private best = 0;
  private done = false;
  private message = '';
  private readonly signal = new AbortController();
  constructor(private host: HTMLElement, private options: FollowspotOptions) {
    try { this.best = Number(localStorage.getItem('loadout.followspot.best') || 0) || 0; } catch { /* local save is optional */ }
    this.root = document.createElement('section');
    this.root.className = 'fs-job';
    this.root.dataset.phase = 'loading';
    this.root.innerHTML = `
      <header class="fs-head"><div><small>LOAD OUT / SIDE JOB</small><h2>Followspot Operator</h2></div><button type="button" data-fs-action="exit">Back to Home</button></header>
      <div class="fs-body">
        <div class="fs-monitor"><canvas data-testid="followspot-monitor" width="640" height="360" aria-label="Operator monitor: aim the reticle and follow the singer"></canvas><p class="fs-monitor-note">Drag the monitor or use arrow keys to aim. Dark preview is still live.</p></div>
        <aside class="fs-console">
          <div class="fs-cue"><small>GAFFER · COMMS</small><p data-testid="followspot-caption" aria-live="polite">Right, spot one. Keep it dark till I say go.</p></div>
          <p class="fs-status" data-testid="followspot-phase">STANDBY · spot closed</p>
          <label class="fs-fader">Brightness <output data-testid="followspot-intensity">0%</output><input type="range" min="0" max="100" step="1" value="0" data-testid="followspot-fader" aria-label="Followspot brightness" /></label>
          <div class="fs-buttons"><button type="button" data-fs-action="blackout" data-testid="followspot-blackout">Blackout</button><button type="button" data-fs-action="restore" data-testid="followspot-restore">Restore to fader</button></div>
          <p class="fs-score" data-testid="followspot-score">Track the performer, then build the brightness only when called.</p>
          <div class="fs-buttons"><button type="button" data-fs-action="retry" data-testid="followspot-retry">Retry the cue</button><button type="button" data-fs-action="exit">Exit to Crew menu</button></div>
          <p class="fs-small">Optional hint: <em>Other one, mate. Back on the singer.</em> Best: <b data-testid="followspot-best">${this.best}%</b></p>
        </aside>
      </div>`;
    this.canvas = this.root.querySelector<HTMLCanvasElement>('.fs-monitor canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.fader = this.root.querySelector<HTMLInputElement>('[data-testid="followspot-fader"]')!;
    host.append(this.root);
    this.bind();
    this.reset();
    this.draw();
  }
  private bind(): void {
    const s = this.signal.signal;
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as Element).closest<HTMLButtonElement>('button'); if (!btn) return;
      const act = btn.dataset.fsAction ?? (btn.textContent?.includes('Exit') ? 'exit' : '');
      if (act === 'exit') this.options.onExit();
      else if (act === 'retry') this.reset();
      else if (act === 'blackout') { this.blacked = true; this.message = 'Blackout is on. Aim stays live.'; }
      else if (act === 'restore') { this.blacked = false; this.message = 'Restored to the fader.'; }
      this.render();
    }, { signal: s });
    this.fader.addEventListener('input', () => { this.faderValue = Number(this.fader.value); this.render(); }, { signal: s });
    let drag = false;
    const point = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      this.aimX = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      this.aimY = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1);
      this.draw();
    };
    this.canvas.addEventListener('pointerdown', (e) => { drag = true; try { this.canvas.setPointerCapture(e.pointerId); } catch { /* optional */ } point(e); e.preventDefault(); }, { signal: s });
    this.canvas.addEventListener('pointermove', (e) => { if (drag) point(e); }, { signal: s });
    for (const ev of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(ev, () => { drag = false; }, { signal: s });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.options.onExit(); return; }
      // Let a focused fader/button keep its own arrow-key handling.
      if ((e.target as HTMLElement | null)?.closest('input, button, select, textarea, a')) return;
      const step = e.shiftKey ? 0.035 : 0.085;
      if (e.key === 'ArrowLeft') this.aimX = clamp(this.aimX - step, -1, 1);
      else if (e.key === 'ArrowRight') this.aimX = clamp(this.aimX + step, -1, 1);
      else if (e.key === 'ArrowUp') this.aimY = clamp(this.aimY + step, -1, 1);
      else if (e.key === 'ArrowDown') this.aimY = clamp(this.aimY - step, -1, 1);
      else return;
      e.preventDefault(); e.stopImmediatePropagation(); this.draw();
    }, { signal: s, capture: true });
  }
  private reset(): void {
    this.t = 0; this.aimX = 0; this.aimY = 0; this.faderValue = 0; this.fader.value = '0'; this.blacked = false;
    this.currentCue = null; this.cueCursor = 0; this.cueRuns = []; this.good = 0; this.onAir = 0; this.spill = 0; this.done = false; this.message = '';
    this.audio?.pause(); this.audio = null;
    this.root.dataset.phase = 'briefing'; this.caption('Right, spot one. Keep it dark till I say go.');
    this.render(); this.draw();
  }
  private target(t: number): { x: number; y: number } {
    const q = t - GO_ANCHOR;
    let x = -0.55;
    if (q >= 8 && q < 18) x = 0.05;
    else if (q >= 18 && q < 22) x = 0.05 + 0.3 * ((q - 18) / 4);
    else if (q >= 22 && q < 27) x = 0.35;
    else if (q >= 27 && q < 31) x = 0.35 - 0.3 * ((q - 27) / 4);
    else if (q >= 31) x = 0.05 + 0.85 * clamp((q - 31) / 5, 0, 1);
    else if (q >= 0) x = -0.55 + 0.6 * (q / 8);
    return { x, y: 0.12 + Math.sin(q * 0.2) * 0.12 };
  }
  private caption(text: string): void { const el = this.root.querySelector<HTMLElement>('[data-testid="followspot-caption"]'); if (el) el.textContent = text; }
  update(dt: number): void {
    if (this.done) return;
    this.t += dt;
    if (this.currentCue && this.t >= this.currentCue.due + this.currentCue.duration) { this.currentCue = null; this.caption(''); this.audio?.pause(); }
    while (this.cueCursor < CUES.length && this.t >= CUES[this.cueCursor]!.due) {
      if (this.currentCue) break; // never start a new line or replace its caption while one is still speaking
      const cue = CUES[this.cueCursor++]!;
      this.currentCue = cue; this.caption(cue.caption); this.root.dataset.cue = cue.id;
      this.cueRuns.push({ id: cue.id, start: cue.due, end: cue.due + cue.duration });
      try { const a = new Audio(audioUrl(cue.id)); a.volume = 0.9; this.audio = a; void a.play().catch(() => undefined); } catch { /* captions still work without playback */ }
      if (cue.id === 'go') this.message = 'GO — track the singer and take it to half.';
      if (cue.id === 'chorus_up') this.message = 'Chorus: ease up to the bright level.';
      if (cue.id === 'fade_out') this.message = 'Fade out.';
      if (cue.id === 'out') { this.message = 'And out — beam closed.'; this.faderValue = 0; this.fader.value = '0'; }
    }
    const q = this.t - GO_ANCHOR;
    if (q >= 0 && this.t < CUES[CUES.length - 1]!.due + 1.01) {
      const target = this.target(this.t);
      const err = Math.hypot(this.aimX - target.x, this.aimY - target.y);
      this.onAir += dt;
      if (this.level() > 0.02) { if (err <= 0.24) this.good += dt; else this.spill += dt; }
    }
    if (this.t >= END_TIME) { this.done = true; this.finish(); }
    this.render(); this.draw();
  }
  private level(): number { return this.blacked || this.t < GO_ANCHOR || this.done ? 0 : this.faderValue / 100; }
  private finish(): void {
    this.root.dataset.phase = 'done';
    const pct = this.onAir <= 0 ? 0 : Math.round(100 * this.good / this.onAir);
    if (pct > this.best) { this.best = pct; try { localStorage.setItem('loadout.followspot.best', String(pct)); } catch { /* optional */ } }
    this.message = `Debrief · tracking ${pct}% · spill ${Math.round(this.spill * 10) / 10}s · best ${this.best}%`;
    const best = this.root.querySelector<HTMLElement>('[data-testid="followspot-best"]'); if (best) best.textContent = `${this.best}%`;
  }
  private render(): void {
    if (this.done) this.root.dataset.phase = 'done';
    else if (this.t < 8.1) this.root.dataset.phase = 'standby';
    else if (this.t < 32) this.root.dataset.phase = 'live';
    else this.root.dataset.phase = 'fade';
    const phase = this.root.querySelector<HTMLElement>('[data-testid="followspot-phase"]');
    if (phase) phase.textContent = this.done ? this.message : this.root.dataset.phase === 'live' ? `LIVE · ${this.blacked ? 'BLACKOUT' : Math.round(this.level() * 100) + '%'}` : this.root.dataset.phase === 'fade' ? 'EXIT FADE · follow and close the beam' : 'STANDBY · spot closed';
    const out = this.root.querySelector<HTMLElement>('[data-testid="followspot-intensity"]'); if (out) out.textContent = `${Math.round(this.level() * 100)}%`;
    const score = this.root.querySelector<HTMLElement>('[data-testid="followspot-score"]'); if (score) score.textContent = this.message || 'Track the performer, then build the brightness only when called.';
  }
  private draw(): void {
    const c = this.ctx, w = this.canvas.width, h = this.canvas.height;
    const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#07111f'); bg.addColorStop(1, '#16243c'); c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = '#213552'; c.beginPath(); c.moveTo(w * .08, h * .27); c.lineTo(w * .92, h * .27); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
    c.strokeStyle = '#365779'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(w * .08 + i * w * .84 / 6, h * .27); c.lineTo(i * w / 6, h); c.stroke(); }
    c.fillStyle = '#0e1b2d'; c.fillRect(w * .12, h * .12, w * .76, h * .06);
    for (const x of [.18, .5, .82]) { c.fillStyle = '#f4c56b'; c.beginPath(); c.arc(w * x, h * .15, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#254468'; c.fillRect(w * x - 3, h * .15, 6, h * .12); }
    const target = this.target(this.t); const tx = w * .5 + target.x * w * .43, ty = h * .5 - target.y * h * .38;
    const level = this.level();
    if (level > 0.01) { const g = c.createRadialGradient(tx, ty, 2, tx, ty, 100); g.addColorStop(0, `rgba(255,238,167,${0.65 * level})`); g.addColorStop(.3, `rgba(255,210,111,${0.28 * level})`); g.addColorStop(1, 'rgba(255,196,80,0)'); c.fillStyle = g; c.beginPath(); c.arc(tx, ty, 100, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = level > 0.02 ? '#fff2c4' : '#7f9bb9'; c.beginPath(); c.arc(tx, ty, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2f4b73'; c.beginPath(); c.ellipse(tx, ty + 22, 11, 18, 0, 0, Math.PI * 2); c.fill();
    if (this.t < 8.1) { c.strokeStyle = '#90d8fb'; c.setLineDash([4, 5]); c.strokeRect(tx - 24, ty - 24, 48, 66); c.setLineDash([]); }
    const ax = w * .5 + this.aimX * w * .43, ay = h * .5 - this.aimY * h * .38;
    c.strokeStyle = '#fff0a8'; c.lineWidth = 2; c.beginPath(); c.arc(ax, ay, 22, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(ax - 31, ay); c.lineTo(ax - 9, ay); c.moveTo(ax + 9, ay); c.lineTo(ax + 31, ay); c.moveTo(ax, ay - 31); c.lineTo(ax, ay - 9); c.moveTo(ax, ay + 9); c.lineTo(ax, ay + 31); c.stroke();
    c.fillStyle = '#bbd4f0'; c.font = '14px system-ui'; c.fillText(this.blacked ? 'BLACKOUT — aim preview only' : level > 0.02 ? `ON AIR · ${Math.round(level * 100)}%` : 'PREVIEW ONLY · closed', 16, 26);
  }
  debugState() { return { phase: this.root.dataset.phase, t: this.t, cue: this.currentCue?.id ?? null, cueRuns: this.cueRuns, aimX: this.aimX, aimY: this.aimY, fader: this.faderValue, level: this.level(), blacked: this.blacked, done: this.done, best: this.best, score: this.onAir ? Math.round(100 * this.good / this.onAir) : 0, spill: this.spill }; }
  destroy(): void { this.audio?.pause(); this.audio = null; this.signal.abort(); this.root.remove(); }
}
