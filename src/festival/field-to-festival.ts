import './field-to-festival.css';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AudioEngine } from '../game/audio';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadFleetGlb, type FleetGlb } from '../render/fleet-glb';
import { KIT_MODEL_URLS, type KitModelId } from '../truss/kit-bench';
import { FESTIVAL_MODEL_URLS } from './festival-kit';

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
// [registered model id, x, y, z, y-rotation] — every placement is a real supplied GLB.
const SPEC: Record<string, [string, number, number, number, number][]> = {
  plan: [['festival-cowshed', 0, 0, 8, 0]],
  ground: [['flooring-heavy-trackway-mat', 0, 0, 5, 0], ['flooring-heavy-trackway-mat', 0, 0, 1.5, 0], ['flooring-heavy-trackway-mat', 0, 0, -2, 0]],
  perimeter: [['review-met-barrier', -8.5, 0, 0, 0], ['review-met-barrier', -5.5, 0, 0, 0], ['review-met-barrier', -2.5, 0, 0, 0]],
  unload: [['festival-stillage', -6, 0, 3.5, 0]],
  stage: [['festival-deck-2x2', -2.5, 0, -3, 0], ['festival-deck-2x2', -.4, 0, -3, 0], ['festival-standard-3m', -3.8, 0, -5, 0], ['festival-standard-3m', .9, 0, -5, 0], ['festival-truss-4m', -1.5, 3.2, -3, Math.PI / 2]],
  lounge: [['seating-grandstand-tier-low', 5, 0, 5.5, 0], ['seating-vip-padded-chair', 4, 0, 6.5, 0], ['seating-vip-padded-chair', 5, 0, 6.5, 0], ['seating-vip-padded-chair', 6, 0, 6.5, 0]],
  production: [['festival-led-outdoor', -2.4, 3, -4, 0], ['festival-line-array', -4.4, 3.3, -1.5, 0], ['festival-line-array', 1.4, 3.3, -1.5, 0], ['festival-light-profile', -1.5, 4.2, -2, 0]],
  backline: [['band-kick', -2.4, .2, -2.3, 0], ['band-guitar', -4, .3, -1.8, 0], ['band-keyboard', .2, .4, -2.2, 0], ['band-guitar-combo', -4.8, .1, -3, 0]],
  festoon: [['festoon-pole-2p6', -7, 0, 3, 0], ['festoon-pole-2p6', 7, 0, 3, 0], ['festoon-string-5m', 0, 2.3, 3, 0]],
  marquees: [['festival-big-top', 7, 0, 8, 0], ['festival-pagoda', 9, 0, 2, 0], ['festival-camping-dome', 5, 0, 10, 0]],
  welfare: [['crew-office-cabin', -8, 0, 7, 0], ['welfare-portable-wc', -6, 0, 8, 0], ['crew-shower-cabin', -10, 0, 1, 0], ['welfare-access-wc', -4, 0, 8, 0]],
  food: [['festival-burger-van', 3, 0, 8, 0], ['festival-bar-trailer', 7, 0, 1, 0], ['festival-coffee-van', 1, 0, 8, 0]],
  power: [['power-generator-trailer', -9, 0, 5, 0], ['power-site-distro', -5, 0, 5, 0]],
  mojo: [['mojo-front-barrier', -3, 0, 2, 0], ['mojo-front-barrier', -1, 0, 2, 0], ['mojo-front-barrier', 1, 0, 2, 0], ['mojo-front-barrier', 3, 0, 2, 0]],
  show: [],
};

const fieldTemplates = new Map<string, T.Group>(); let fieldLoad: Promise<void> | null = null;
/** Only the 31 distinct gems used by the festival build — not the whole 145-asset catalogue. */
async function loadFieldTemplates() { if (fieldLoad) return fieldLoad; fieldLoad = (async () => { const loader = new GLTFLoader(); const ids = [...new Set(Object.values(SPEC).flat().map((s) => s[0]))].filter((id) => id !== 'mojo-front-barrier'); await Promise.all(ids.map(async (id) => { try { const g = (await loader.loadAsync(FESTIVAL_MODEL_URLS[id])).scene; g.name = `field:${id}`; g.traverse((m) => { const mesh = m as T.Mesh; if (mesh.isMesh) { mesh.castShadow = false; mesh.receiveShadow = false; } }); fieldTemplates.set(id, g); } catch (e) { console.warn('Festival model unavailable', id, e); } })); const mojoUrl = KIT_MODEL_URLS['mojo-front-barrier']; try { const root = (await loader.loadAsync(mojoUrl)).scene; root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(root), centre = b.getCenter(new T.Vector3()); root.position.x -= centre.x; root.position.z -= centre.z; root.position.y -= b.min.y; root.traverse((m) => { const mesh = m as T.Mesh; if (mesh.isMesh) { mesh.castShadow = false; mesh.receiveShadow = false; } }); fieldTemplates.set('mojo-front-barrier', root); } catch (e) { console.warn('Mojo model unavailable', e); } })(); return fieldLoad; }
type Placed = { group: T.Group; from: T.Vector3; age: number };
export class FieldToFestivalJob {
  readonly root: HTMLElement;
  private eta = 0; private holding: Task | null = null; private marker?: T.Mesh; private targetButton?: HTMLButtonElement; private step = 0; private done = 0; private finished = false; private raf = 0;
  private readonly ac = new AbortController();
  private readonly viewEl: HTMLElement;
  private readonly scene = new T.Scene(); private readonly camera = new T.PerspectiveCamera(46, 16 / 10, .1, 220);
  private renderer?: T.WebGLRenderer; private controls?: OrbitControls; private observer?: ResizeObserver;
  private hemi?: T.HemisphereLight; private sun?: T.DirectionalLight; private spots: T.SpotLight[] = []; private stars?: T.Points;
  private tele?: FleetGlb; private crowd = new T.Group(); private crowdBodies: T.Mesh[] = []; private placed: Placed[] = []; private world = new T.Group(); private last = { t: 0 };
  constructor(private readonly host: HTMLElement, private readonly audio: AudioEngine, private readonly options: FieldToFestivalOptions) {
    this.root = document.createElement('section'); this.root.className = 'f2f-job'; this.root.setAttribute('data-testid', 'field-to-festival');
    this.root.innerHTML = `<header class="f2f-head"><div><small>LOAD OUT / FIELD TO FESTIVAL</small><h2>One field. One show.</h2></div><button type="button" data-f2f="exit">Back to Home</button></header><main class="f2f-body"><div class="f2f-view" data-testid="field-to-festival-view" aria-label="3D festival site build"><div class="f2f-drive" data-testid="f2f-drive" hidden><b>Drive the T9 to the landing ring</b><div class="f2f-pad"><button type="button" data-f2f="drive" data-dir="up" aria-label="Drive telehandler forward">▲</button><div><button type="button" data-f2f="drive" data-dir="left" aria-label="Drive telehandler left">◀</button><button type="button" data-f2f="drive" data-dir="down" aria-label="Drive telehandler back">▼</button><button type="button" data-f2f="drive" data-dir="right" aria-label="Drive telehandler right">▶</button></div></div></div></div><aside class="f2f-panel"><small data-testid="f2f-group"></small><h3 data-testid="f2f-task"></h3><p data-testid="f2f-note"></p><div class="f2f-bar"><i data-testid="f2f-progress"></i></div><div class="f2f-count" data-testid="f2f-count"></div><p class="f2f-comms" data-testid="f2f-gaffer" aria-live="polite"></p><button class="f2f-next" type="button" data-f2f="next" data-testid="f2f-next">Place next piece</button><div class="f2f-row"><button type="button" data-f2f="restart">Restart</button><button type="button" data-f2f="exit">Leave (saved)</button></div><p class="f2f-hint">Drag to orbit · pinch or wheel to zoom · right-drag or two-finger drag to pan.</p><details><summary>Site brief</summary><p>Game-scale site choreography only. Not real structural, rigging, sanitation or electrical guidance. Keep the pit between the Mojo line and the main stage clear; the crowd sits outside the barriers.</p></details></aside></main>`;
    this.viewEl = this.root.querySelector('.f2f-view')!; host.append(this.root);
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Number.isFinite(v.step)) { this.step = clamp(Math.floor(v.step)); this.done = this.step; } } catch { /* corrupt save starts fresh */ }
    this.root.addEventListener('click', (ev) => { const b = (ev.target as Element).closest<HTMLElement>('[data-f2f]'); if (!b) return; if (b.dataset.f2f === 'drive') { this.drive(b.dataset.dir ?? ''); return; }
      if (b.dataset.f2f === 'exit') this.options.onExit(); else if (b.dataset.f2f === 'restart') this.restart(); else if (b.dataset.f2f === 'place') this.placeHeld(); else if (!this.finished) this.pickup(); }, { signal: this.ac.signal });
    this.root.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') this.options.onExit(); }, { signal: this.ac.signal });
    void this.init(); this.raf = requestAnimationFrame(this.tick); this.render();
    if (this.finished) this.gaffer('gaffer.festival.complete', '');
    else if (this.step === 0) { const seconds = this.gaffer('gaffer.festival.briefing', ''); if (seconds > 0 && this.current()?.index === 1) this.afterVoice('gaffer.festival.plan', seconds, () => this.step === 0 && !this.finished); }
    else this.gaffer('gaffer.festival.resume', '');
  }
  private ready?: Promise<void>; private modelReady = false;
  private init() {
    this.ready = (async () => {
      await loadFieldTemplates(); if (!this.root.isConnected) return;
      this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); this.renderer.outputColorSpace = T.SRGBColorSpace; this.renderer.toneMapping = T.ACESFilmicToneMapping; this.renderer.shadowMap.enabled = false;
      this.viewEl.append(this.renderer.domElement); this.renderer.domElement.setAttribute('aria-label', 'Field to Festival 3D scene'); this.renderer.domElement.setAttribute('data-testid', 'field-to-festival-canvas');
      this.camera.position.set(11, 12, 19); this.scene.add(this.world);
      this.scene.background = new T.Color('#84b5dc'); this.scene.fog = new T.Fog('#84b5dc', 46, 110);
      this.hemi = new T.HemisphereLight(0xeaf4ff, 0x466033, 2.4); this.scene.add(this.hemi);
      this.sun = new T.DirectionalLight(0xfff0d1, 2.8); this.sun.position.set(-8, 17, 9);  this.scene.add(this.sun);
      const grass = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ color: '#597d45', roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; this.world.add(grass);
      const lane = new T.Mesh(new T.PlaneGeometry(5, 28), new T.MeshStandardMaterial({ color: '#718068', roughness: .95 })); lane.position.set(0, .01, 2); lane.rotation.x = -Math.PI / 2; lane.receiveShadow = true; this.world.add(lane);
      const back = new T.Mesh(new T.PlaneGeometry(30, 7), new T.MeshStandardMaterial({ color: '#303e4a' })); back.position.set(-1, .02, -7.5); back.rotation.x = -Math.PI / 2; this.world.add(back);
      this.stars = new T.Points(new T.BufferGeometry().setFromPoints(Array.from({ length: 180 }, (_, i) => new T.Vector3(Math.sin(i * 1.71) * 50, 12 + (Math.sin(i * 5.3) + 1) * 15, Math.cos(i * 1.71) * 50))), new T.PointsMaterial({ color: '#fff4b9', size: .17, transparent: true, opacity: 0, depthWrite: false })); this.scene.add(this.stars);
      for (const [i, col] of ['#ff4b9d', '#59d9ff', '#ffd36b'].entries()) { const l = new T.SpotLight(col, 0, 34, .34, .5, 1.1); l.position.set(-3 + i * 2.6, 4.6, -3); l.target.position.set(-3 + i * 3, .4, 4.5); this.scene.add(l, l.target); this.spots.push(l); }
      this.controls = new OrbitControls(this.camera, this.renderer.domElement); this.controls.target.set(0, 1.8, -1); this.controls.enableDamping = true; this.controls.maxPolarAngle = Math.PI * .47; this.controls.minDistance = 8; this.controls.maxDistance = 45; this.controls.update();
      this.marker = new T.Mesh(new T.RingGeometry(.72, 1.0, 40), new T.MeshBasicMaterial({ color: '#ffe16a', transparent: true, opacity: .95, side: T.DoubleSide, depthTest: false })); this.marker.rotation.x = -Math.PI / 2; this.marker.renderOrder = 4; this.marker.visible = false; this.world.add(this.marker);
      this.targetButton = document.createElement('button'); this.targetButton.type = 'button'; this.targetButton.className = 'f2f-target'; this.targetButton.dataset.f2f = 'place'; this.targetButton.dataset.testid = 'f2f-target'; this.targetButton.textContent = 'PLACE HERE'; this.targetButton.setAttribute('aria-label', 'Place the held piece at the highlighted 3D target'); this.targetButton.hidden = true; this.viewEl.append(this.targetButton);
      for (let i = 0; i < 44; i++) { const col = ['#f0c674', '#73c9e8', '#de96a2', '#d69865'][i % 4]; const body = new T.Mesh(new T.CapsuleGeometry(.22, .64, 4, 8), new T.MeshStandardMaterial({ color: col, roughness: .8 })); body.position.set(-4.1 + (i % 16) * .52 + Math.sin(i * 3.1) * .17, .82, 4.7 + Math.floor(i / 16) * .62); this.crowd.add(body); this.crowdBodies.push(body); const head = new T.Mesh(new T.SphereGeometry(.18, 10, 8), new T.MeshStandardMaterial({ color: '#d7a77d' })); head.position.set(body.position.x, body.position.y + .62, body.position.z); this.crowd.add(head); } this.crowd.visible = false; this.world.add(this.crowd);
      this.resize(); this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(this.viewEl);
      for (const t of TASKS.slice(0, this.step)) this.addModel(t, true);
      this.modelReady = true; this.render();
      void loadFleetGlb('T9').then((fleet) => { if (!this.root.isConnected) { fleet.dispose(); return; } this.tele = fleet; fleet.root.position.set(-8, 0, 6.4); fleet.root.rotation.y = .55; this.world.add(fleet.root); }).catch(() => { /* optional vehicle art */ });
      this.last.t = performance.now() / 1000;
    })();
  }
  private modelFor(task: Task) { const entry = SPEC[task.group.id]?.[task.index - 1]; const base = entry ? fieldTemplates.get(entry[0]) : undefined; if (!base) return undefined; const g = base.clone(true); g.position.set(entry![1], entry![2], entry![3]); g.rotation.y = entry![4]; g.userData.group = task.group.id; g.traverse((m) => { const mesh = m as T.Mesh; if (mesh.isMesh) { mesh.castShadow = false; mesh.receiveShadow = false; } }); return g; }
  private addModel(task: Task, instant = false) { const g = this.modelFor(task); if (!g) return; this.world.add(g); const target = g.position.clone(); g.position.y = instant ? target.y : target.y + 3.8; this.placed.push({ group: g, from: target, age: instant ? 1 : 0 }); if (!instant) this.root.dataset.animating = '1'; }
  private resize() { if (!this.renderer) return; const w = Math.max(1, this.viewEl.clientWidth), h = Math.max(1, this.viewEl.clientHeight); this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  private voiceTimer = 0; private said = new Set<string>();
  private cueFor(group: string) { return group === 'show' ? 'gaffer.festival.show' : `gaffer.festival.${group}`; }
  private gaffer(event: string, _text: string) { if (this.said.has(event)) return 0; try { const d = this.audio.requestVoice([event]); if (d) this.said.add(event); if (d) { const el = this.root.querySelector<HTMLElement>('[data-testid="f2f-gaffer"]'); if (el) el.textContent = d.caption; return d.seconds; } } catch { /* settings owned by audio director */ } return 0; }
  private afterVoice(event: string, seconds: number, when: () => boolean) { clearTimeout(this.voiceTimer); this.voiceTimer = window.setTimeout(() => { if (this.root.isConnected && when()) this.gaffer(event, ''); }, seconds * 1000 + 200); }
  private store() { try { localStorage.setItem(KEY, JSON.stringify({ step: this.step, savedAt: Date.now() })); } catch { /* storage optional */ } }
  private pickup() { if (this.finished || this.holding) return; const task = TASKS[this.step]; if (!task || !this.modelReady) return; this.holding = task; this.audio.play('pickup'); const entry = SPEC[task.group.id]?.[task.index - 1]; if (this.marker) { this.marker.position.set(entry?.[1] ?? 0, (entry?.[2] ?? 0) + .2, entry?.[3] ?? 0); this.marker.visible = true; } this.root.dataset.holding = task.group.id; this.render(); }
  private drive(dir: string) { if (this.holding?.group.id !== 'unload' || !this.tele) return; const r = this.tele.root, step = 1.2; const dx = dir === 'left' ? -step : dir === 'right' ? step : 0, dz = dir === 'up' ? -step : dir === 'down' ? step : 0; r.position.x = Math.max(-15, Math.min(15, r.position.x + dx)); r.position.z = Math.max(-10, Math.min(15, r.position.z + dz)); r.rotation.y = Math.atan2(dx, dz); this.audio.play('click'); this.root.dataset.teleAt = `${r.position.x.toFixed(1)},${r.position.z.toFixed(1)}`; }
  private placeHeld() { if (!this.holding) return; const task = this.holding; this.holding = null; if (this.marker) this.marker.visible = false; if (this.targetButton) this.targetButton.hidden = true; delete this.root.dataset.holding; this.step += 1; this.done = this.step; this.audio.play('place'); this.eta = 1; this.addModel(task); if (this.step === 1) this.gaffer('gaffer.festival.plan', ''); if (this.step > 0 && this.step < MAX) { const next = this.current(); if (next?.index === 1) this.gaffer(this.cueFor(next.group.id), ''); } if (this.step === 44) { this.gaffer('gaffer.festival.mojo_complete', ''); this.afterVoice('gaffer.festival.show', 4.2, () => this.step === 44 && !this.finished); } if (this.step >= MAX) this.finish(); else this.store(); this.render(); }

  private finish() { this.finished = true; this.store(); this.audio.play('complete'); this.gaffer('gaffer.festival.complete', ''); this.camera.position.set(0, 15, 24); this.controls?.target.set(0, 1.8, -2); }
  private restart() { this.holding = null; if (this.marker) this.marker.visible = false; if (this.targetButton) this.targetButton.hidden = true; delete this.root.dataset.holding; this.step = 0; this.done = 0; this.finished = false; this.said.clear(); this.store(); for (const p of this.placed) p.group.removeFromParent(); this.placed = []; this.root.dataset.finished = 'false'; this.root.dataset.stage = 'plan'; this.camera.position.set(11, 12, 19); this.controls?.target.set(0, 1.8, -1); if (this.hemi) this.hemi.intensity = 2.4; if (this.sun) this.sun.intensity = 2.8; if (this.stars) (this.stars.material as T.PointsMaterial).opacity = 0; for (const s of this.spots) s.intensity = 0; this.render(); }
  private current() { return TASKS[this.step]; }
  private render() { const task = this.current(); const g = this.root.querySelector<HTMLElement>('[data-testid="f2f-group"]'); if (g) g.textContent = task ? `STAGE ${GROUPS.indexOf(task.group) + 1}/${GROUPS.length} · ${task.group.label.toUpperCase()}` : 'SHOW READY'; const h = this.root.querySelector<HTMLElement>('[data-testid="f2f-task"]'); if (h) h.textContent = task ? `${task.group.icon} ${task.group.label} · ${task.index}/${task.group.count}` : '★ The field is alive'; const note = this.root.querySelector<HTMLElement>('[data-testid="f2f-note"]'); if (note) note.textContent = task ? task.group.note : 'All sites built, barriers set, feed live and the night show is running.'; const count = this.root.querySelector<HTMLElement>('[data-testid="f2f-count"]'); if (count) count.textContent = `${this.step} / ${MAX} pieces placed` + (this.finished ? ' · SHIFT COMPLETE' : ''); const bar = this.root.querySelector<HTMLElement>('[data-testid="f2f-progress"]'); if (bar) bar.style.width = `${Math.round(this.step / MAX * 100)}%`; const driveUi = this.root.querySelector<HTMLElement>('[data-testid="f2f-drive"]'); if (driveUi) driveUi.hidden = this.holding?.group.id !== 'unload'; const next = this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-next"]'); if (next) { next.disabled = this.finished || !this.modelReady || !!this.holding; next.textContent = this.finished ? 'Show is running — the field is alive' : !this.modelReady ? 'Loading the 3D festival…' : this.holding ? 'Piece in hand — tap PLACE HERE in the scene' : `Pick up ${task!.group.label} ${task!.index}/${task!.group.count}`; } this.root.dataset.stage = this.finished ? 'show' : this.current()?.group.id ?? 'done'; this.root.dataset.finished = String(this.finished); this.root.dataset.step = String(this.step); }
  private tick = () => { if (!this.root.isConnected) { cancelAnimationFrame(this.raf); return; } const now = performance.now() / 1000, dt = Math.min(.05, now - this.last.t); this.last.t = now; if (this.eta > 0) this.eta = Math.max(0, this.eta - dt); for (const p of this.placed) { if (p.age < 1) { p.age = Math.min(1, p.age + dt * 2.2); const e = p.age * p.age * (3 - 2 * p.age); p.group.position.y = p.from.y + 3.8 * (1 - e); p.group.scale.y = .7 + .3 * e; if (p.age === 1) p.group.scale.y = 1; } } if (this.finished) { this.root.dataset.showTime = String((Number(this.root.dataset.showTime) || 0) + dt); const t = now; this.hemi!.intensity = 1.25; this.sun!.intensity = .85; this.scene.background = new T.Color('#142647'); this.scene.fog = new T.Fog('#142647', 42, 105); (this.stars!.material as T.PointsMaterial).opacity = 1; for (let i = 0; i < this.spots.length; i++) { const s = this.spots[i]; s.intensity = 240; s.angle = .34 + Math.sin(t * 1.8 + i) * .09; s.color.setHSL((t * .08 + i * .27) % 1, .9, .6); s.target.position.x = -3 + i * 3 + Math.sin(t * .7 + i) * 3; } } if (this.tele) { this.tele.root.position.y = Math.sin(now * .8) * .015; } this.crowd.visible = this.step >= 44 && !this.finished ? true : this.finished; if (this.crowd.visible) for (let i = 0; i < this.crowdBodies.length; i++) this.crowdBodies[i].position.y = .82 + Math.abs(Math.sin(now * 3.1 + i * .62)) * .12; if (this.marker && this.marker.visible) { const pulse = 1 + Math.sin(now * 5) * .12; this.marker.scale.setScalar(pulse); this.marker.rotation.z = now * .6; const p = this.marker.position.clone(); p.y += .5; p.project(this.camera); if (this.targetButton) { const x = p.z < 1 ? Math.max(9, Math.min(91, (p.x * .5 + .5) * 100)) : 50; const y = p.z < 1 ? Math.max(12, Math.min(88, (-p.y * .5 + .5) * 100)) : 42; const far = this.holding?.group.id === 'unload' && !!this.tele && (Math.hypot(this.tele.root.position.x - this.marker.position.x, this.tele.root.position.z - this.marker.position.z) > 2.6); this.targetButton.hidden = far; this.targetButton.style.left = `${x}%`; this.targetButton.style.top = `${y}%`; } } this.controls?.update(); this.renderer?.render(this.scene, this.camera); this.raf = requestAnimationFrame(this.tick); };
  destroy() { cancelAnimationFrame(this.raf); clearTimeout(this.voiceTimer); this.observer?.disconnect(); this.controls?.dispose(); this.tele?.dispose(); this.renderer?.dispose(); this.renderer?.forceContextLoss(); this.ac.abort(); this.root.remove(); }
}
