import './field-to-festival.css';
import type { AudioEngine } from '../game/audio';

export interface FieldToFestivalOptions { onExit: () => void; }
type Group = { id: string; label: string; count: number; icon: string; note: string };
const GROUPS: Group[] = [
  { id: 'plan', label: 'Site plan', count: 1, icon: '▦', note: 'Mark the field boundary and load-in lane.' },
  { id: 'ground', label: 'Trackway & flooring', count: 3, icon: '▬', note: 'Lay the heavy trackway and pedestrian crossing.' },
  { id: 'perimeter', label: 'Heras perimeter', count: 3, icon: '▥', note: 'Unload the panel stillage and set the fence line.' },
  { id: 'unload', label: 'Telehandler delivery', count: 1, icon: '↗', note: 'Carry the heavy scaffold stillage to the build zone.' },
  { id: 'stage', label: 'Headline stage', count: 5, icon: '△', note: 'Jacks, towers, roof and main PA for the headline stage.' },
  { id: 'lounge', label: 'Seated lounge', count: 4, icon: '▤', note: 'Build the smaller stage and its seated banks.' },
  { id: 'production', label: 'LED, lights & PA', count: 4, icon: '✦', note: 'Fit the screen, side wings, flown arrays and lights.' },
  { id: 'backline', label: 'Band backline', count: 4, icon: '♬', note: 'Place the drumkit, amps, keys and front mics.' },
  { id: 'festoon', label: 'Festoon', count: 3, icon: '✺', note: 'Weighted bases, poles and the festoon runs.' },
  { id: 'marquees', label: 'Camping & marquees', count: 3, icon: '⌂', note: 'Camping tents, the big top and pagodas.' },
  { id: 'welfare', label: 'Crew & welfare', count: 4, icon: '＋', note: 'Cabins, standard and accessible toilets, showers.' },
  { id: 'food', label: 'Food & bars', count: 3, icon: '◒', note: 'Food stalls, burger van and the festival bar.' },
  { id: 'power', label: 'Power feeds', count: 2, icon: 'ϟ', note: 'Separate main and lounge stage feeds. Check before enable.' },
  { id: 'mojo', label: 'Mojo front-of-stage', count: 4, icon: '▣', note: 'Place each Mojo individually. Keep the pit visibly clear.' },
  { id: 'show', label: 'Power up & show', count: 1, icon: '★', note: 'Enable both stages and run the night show.' },
];
type Task = { group: Group; index: number };
const TASKS: Task[] = GROUPS.flatMap((group) => Array.from({ length: group.count }, (_, i) => ({ group, index: i + 1 })));
const KEY = 'loadout.field-to-festival.v1';
const MAX = TASKS.length;
const clamp = (n: number) => Math.max(0, Math.min(MAX, n));

/** A compact, resumable Field to Festival build board. One task = one placed piece. */
export class FieldToFestivalJob {
  readonly root: HTMLElement;
  private eta = 0;
  private step = 0;
  private done = 0;
  private finished = false;
  private raf = 0;
  private readonly ac = new AbortController();
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  constructor(private readonly host: HTMLElement, private readonly audio: AudioEngine, private readonly options: FieldToFestivalOptions) {
    this.root = document.createElement('section');
    this.root.className = 'f2f-job';
    this.root.setAttribute('data-testid', 'field-to-festival');
    this.root.innerHTML = `<header class="f2f-head"><div><small>LOAD OUT / FIELD TO FESTIVAL</small><h2>One field. One show.</h2></div><button type="button" data-f2f="exit">Back to Home</button></header><main class="f2f-body"><canvas class="f2f-view" data-testid="field-to-festival-view" width="900" height="560" aria-label="Festival site build illustration"></canvas><aside class="f2f-panel"><small data-testid="f2f-group"></small><h3 data-testid="f2f-task"></h3><p data-testid="f2f-note"></p><div class="f2f-bar"><i data-testid="f2f-progress"></i></div><div class="f2f-count" data-testid="f2f-count"></div><p class="f2f-comms" data-testid="f2f-gaffer" aria-live="polite"></p><button class="f2f-next" type="button" data-f2f="next" data-testid="f2f-next">Place next piece</button><div class="f2f-row"><button type="button" data-f2f="restart">Restart</button><button type="button" data-f2f="exit">Leave (saved)</button></div><details><summary>Site brief</summary><p>Game-scale site choreography only. Not real structural, rigging, sanitation or electrical guidance. Keep the pit between the Mojo line and the main stage clear; the crowd sits outside the barriers.</p></details></aside></main>`;
    this.canvas = this.root.querySelector('canvas')!; this.ctx = this.canvas.getContext('2d')!;
    host.append(this.root);
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Number.isFinite(v.step)) { this.step = clamp(Math.floor(v.step)); this.done = this.step; } } catch { /* corrupt save starts fresh */ }
    this.root.addEventListener('click', (ev) => {
      const b = (ev.target as Element).closest<HTMLElement>('[data-f2f]'); if (!b) return;
      if (b.dataset.f2f === 'exit') this.options.onExit();
      else if (b.dataset.f2f === 'restart') this.restart();
      else if (!this.finished) this.advance();
    }, { signal: this.ac.signal });
    this.root.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') this.options.onExit(); }, { signal: this.ac.signal });
    this.raf = requestAnimationFrame(this.tick);
    this.render();
    if (this.finished) this.gaffer('gaffer.festival.complete', '');
    else if (this.step === 0) {
      const seconds = this.gaffer('gaffer.festival.briefing', '');
      if (seconds > 0 && this.current()?.index === 1) this.afterVoice('gaffer.festival.plan', seconds, () => this.step === 0 && !this.finished);
    } else {
      this.gaffer('gaffer.festival.resume', '');
    }
  }
  private voiceTimer = 0;
  private said = new Set<string>();
  private cueFor(group: string) { return group === 'show' ? 'gaffer.festival.show' : `gaffer.festival.${group}`; }
  private gaffer(event: string, _text: string) {
    if (this.said.has(event)) return 0;
    try { const d = this.audio.requestVoice([event]); if (d) this.said.add(event); if (d) { const el = this.root.querySelector<HTMLElement>('[data-testid="f2f-gaffer"]'); if (el) el.textContent = d.caption; return d.seconds; } } catch { /* settings/captions are owned by the audio director */ }
    return 0;
  }
  private afterVoice(event: string, seconds: number, when: () => boolean) { clearTimeout(this.voiceTimer); this.voiceTimer = window.setTimeout(() => { if (this.root.isConnected && when()) this.gaffer(event, ''); }, seconds * 1000 + 200); }
  private store() { try { localStorage.setItem(KEY, JSON.stringify({ step: this.step, savedAt: Date.now() })); } catch { /* storage optional */ } }
  private advance() {
    if (this.finished) return;
    const task = TASKS[this.step]; if (!task) return;
    this.step += 1; this.done = this.step;
    this.audio.play('place'); this.eta = 1;
    if (this.step === 1) this.gaffer('gaffer.festival.plan', '');
    if (this.step > 0 && this.step < MAX) {
      const next = this.current();
      if (next?.index === 1) this.gaffer(this.cueFor(next.group.id), '');
    }
    if (this.step === 44) {
      this.gaffer('gaffer.festival.mojo_complete', '');
      this.afterVoice('gaffer.festival.show', 4.2, () => this.step === 44 && !this.finished);
    }
    if (this.step >= MAX) this.finish(); else this.store();
    this.render();
  }
  private finish() { this.finished = true; this.store(); this.audio.play('complete'); this.gaffer('gaffer.festival.complete', ''); }
  private restart() { this.step = 0; this.done = 0; this.finished = false; this.store(); this.render(); }
  private current() { return TASKS[this.step]; }
  private render() {
    const task = this.current();
    const g = this.root.querySelector<HTMLElement>('[data-testid="f2f-group"]'); if (g) g.textContent = task ? `STAGE ${GROUPS.indexOf(task.group) + 1}/${GROUPS.length} · ${task.group.label.toUpperCase()}` : 'SHOW READY';
    const h = this.root.querySelector<HTMLElement>('[data-testid="f2f-task"]'); if (h) h.textContent = task ? `${task.group.icon} ${task.group.label} · ${task.index}/${task.group.count}` : '★ The field is alive';
    const note = this.root.querySelector<HTMLElement>('[data-testid="f2f-note"]'); if (note) note.textContent = task ? task.group.note : 'All sites built, barriers set, feed live and the night show is running.';
    const count = this.root.querySelector<HTMLElement>('[data-testid="f2f-count"]'); if (count) count.textContent = `${this.step} / ${MAX} pieces placed` + (this.finished ? ' · SHIFT COMPLETE' : '');
    const bar = this.root.querySelector<HTMLElement>('[data-testid="f2f-progress"]'); if (bar) bar.style.width = `${Math.round(this.step / MAX * 100)}%`;
    const next = this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-next"]'); if (next) { next.disabled = this.finished; next.textContent = this.finished ? 'Show is running — the field is alive' : `Place ${task!.group.label} ${task!.index}/${task!.group.count}`; }
    this.root.dataset.stage = this.finished ? 'show' : this.current()?.group.id ?? 'done'; this.root.dataset.finished = String(this.finished); this.root.dataset.step = String(this.step);
    this.draw();
  }
  private draw() {
    const c = this.ctx, w=this.canvas.width, h=this.canvas.height, t=performance.now()/1000;
    const night = this.finished ? 1 : Math.max(0, (this.step - (MAX - 4)) / 4);
    const sky = c.createLinearGradient(0,0,0,h*.65); sky.addColorStop(0, night ? '#050b22' : '#8cbbdf'); sky.addColorStop(1, night ? '#17305a' : '#dde5c7'); c.fillStyle=sky; c.fillRect(0,0,w,h);
    c.fillStyle='#53734b'; c.beginPath(); c.moveTo(0,h*.52); c.lineTo(w,h*.45); c.lineTo(w,h); c.lineTo(0,h); c.fill();
    // stars at night
    if (night>0.2) { c.fillStyle=`rgba(255,248,208,${night})`; for(let i=0;i<45;i++) c.fillRect((i*97%w), (i*37%(h*.35)), 2,2); }
    // horizon stage modular
    c.fillStyle='#243142'; c.fillRect(w*.23,h*.32,w*.5,h*.2);
    c.fillStyle='#db4b71'; c.fillRect(w*.26,h*.28,w*.44,h*.07);
    c.fillStyle='#80d8f7'; c.fillRect(w*.31,h*.38,w*.34,h*.12);
    // main stage lights
    if (this.step >= 13) for (let i=0;i<5;i++){const x=w*(.28+i*.055); c.strokeStyle=i%2?'#ffcf55':'#5fd9ff'; c.lineWidth=7; c.beginPath(); c.moveTo(x,h*.33); c.lineTo(w*(.08+i*.15),h); c.stroke();}
    // lounge small stage right
    c.fillStyle='#273b4b'; c.fillRect(w*.78,h*.42,w*.16,h*.14); c.fillStyle='#835ba5'; c.fillRect(w*.79,h*.39,w*.14,h*.04);
    // mojo panel row with a clear pit between them and main stage
    if (this.step > 40) { for(let i=0;i<4;i++){c.fillStyle=i<this.step-40?'#cfd8e2':'#a9a9a9'; c.fillRect(w*(.28+i*.1),h*.60,w*.08,h*.16);} c.fillStyle='#1a2836'; c.fillRect(w*.27,h*.79,w*.44,h*.035); c.fillStyle='#b4e3fa'; c.font='14px system-ui'; c.fillText('CLEAR PIT',w*.43,h*.69); }
    // campsite & marquees
    for(let i=0;i<5;i++){c.fillStyle=i<Math.max(0,this.step-28)?'#ddca77':'#5c6a60'; c.beginPath(); c.arc(w*(.05+i*.07),h*.62,14,Math.PI,0); c.fill(); c.fillRect(w*(.05+i*.07)-14,h*.62,28,12);}
    c.fillStyle='#7b5dae'; c.beginPath(); c.moveTo(w*.65,h*.63); c.lineTo(w*.73,h*.51); c.lineTo(w*.81,h*.63); c.fill();
    // crowd outside the Mojo line
    if (this.step >= 44) for(let i=0;i<33;i++){const x=w*(.27+(i%16)*.028), y=h*(.86+(Math.floor(i/16))* .035); c.fillStyle=['#f0c674','#73c9e8','#de96a2'][i%3]; c.beginPath(); c.arc(x,y,5,0,Math.PI*2); c.fill();}
    if (this.finished) { c.fillStyle='rgba(255,220,120,.95)'; c.font='900 34px system-ui'; c.fillText('LIVE · COCKNEY ENTERTAINMENT', w*.22, h*.19); for(let i=0;i<4;i++){const x=w*(.3+i*.12)+Math.sin(t*2+i)*14; c.fillStyle='rgba(255,130,190,.12)'; c.beginPath(); c.moveTo(x,h*.3); c.lineTo(x-70,h); c.lineTo(x+70,h); c.fill();} }
    c.fillStyle='#eaf6ff'; c.font='700 18px system-ui'; c.fillText(this.finished ? 'Show ready — the field is alive!' : (this.current()?.group.note ?? ''), 20, 30);
  }
  private tick = () => { if (!this.root.isConnected) return; if (this.eta > 0) this.eta = Math.max(0,this.eta-.016); if (this.finished) this.draw(); this.raf=requestAnimationFrame(this.tick); };
  destroy() { cancelAnimationFrame(this.raf); clearTimeout(this.voiceTimer); this.ac.abort(); this.root.remove(); }
}
