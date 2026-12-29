/** The crew builder page. Never part of the game: start it with `node scripts/crew-builder/start.mjs`. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeMojoCrew } from '../../src/barrier/mojo-crew-actor';
import { STRIDE, walkPhase } from '../../src/barrier/mojo-motion';
import { crowdFigure } from '../../src/barrier/pit-audience';
import { CREW_SKINS, CrewSkin, readCrewTemplate, type CrewSkinId } from '../../src/render/crew-skin';
import { CrowdPeople, crowdPictures, loadPeople, personTemplate } from '../../src/render/crowd-people';
import { CHOICES, idle, readRecipe, surprise, type Choice, type Part, type Recipe } from '../../src/render/people-recipe';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E, V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), stage = $('stage'), said = $('said');
const say = (text: string, long = 2500) => { said.textContent = text; clearTimeout(Number(said.dataset.t)); if (long) said.dataset.t = String(setTimeout(() => { said.textContent = ''; }, long)); };
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; stage.prepend(renderer.domElement);
// the same lamps as the crew's own viewer (scripts/crew-3d/viewer.ts)
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.05, 120), sun = new T.DirectionalLight(0xffeed1, 2.6), sky = new T.HemisphereLight(0xe1f0ff, 0x89896c, 2); sun.position.set(3, 6, 5); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, sky);
const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: 0x9aa39f, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; const lines = new T.GridHelper(200, 200, 0x7c8580, 0x8a938e); lines.position.y = 0.002; scene.add(floor, lines);
const day = (on: boolean) => { sky.intensity = on ? 2 : 0.25; sky.color.set(on ? 0xe1f0ff : 0x34466a); sun.intensity = on ? 2.6 : 0.5; sun.color.set(on ? 0xffeed1 : 0xffc890); scene.background = new T.Color(on ? 0xb3ccdc : 0x0c1422); }; day(true);

const parts = await loadPeople(new URL('./people.bin', import.meta.url).href), crew = makeMojoCrew('crew', 1), actor = crew.actors[0]; scene.add(actor.root); actor.pose(0, false, 0, 0);
let recipe = surprise(Math.random), skin: CrewSkin | null = null, free: (() => void) | null = null, move = 'stand', view = 'whole', turn = 0.35, clock = 0, phase = 0, making = false, again = false;
const rebuild = async () => {
  if (making) { again = true; return; } making = true;
  do { again = false; try { const t = await personTemplate(parts, recipe); skin?.dispose(); free?.(); skin = new CrewSkin(actor, t); free = t.free; } catch (e) { console.error(e); say('That one did not work. Try another choice.'); } } while (again);
  making = false;
};
const at = (x: number, y: number, z: number) => [V(-x, y, z), V(x, y, z)], reach = () => (skin ? skin.root.getObjectByName('head')!.getWorldPosition(V(0, 0, 0)).y : 1.5);
const act = (dt: number) => {
  clock += dt;
  if (move === 'walk') { const d = 1.4 * dt; actor.root.position.z += d; phase += walkPhase(d); actor.pose(phase, true, 0, 0, 1.2, { gait: { x: 0, z: STRIDE } }); }
  else if (move === 'clap') actor.pose(0, false, 0, 1, 1.2, { hands: at(0.045 + 0.09 * (0.5 + 0.5 * Math.sin(clock * 13)), 1.2, 0.34), clap: 1 });
  else if (move === 'up') { const y = 1.83 + 0.03 * Math.sin(clock * 5); actor.pose(0, false, 0, 1, y, { hands: at(0.34 + 0.03 * Math.sin(clock * 2.5), y, 0.12) }); }
  else actor.pose(0, false, 0, 0);
  skin?.update(dt);
};
const TALLNESS: Record<string, [number, number]> = { whole: [2.35, 0.93], face: [0.62, NaN], crowd: [11, 1.4] };
const look = () => { const w = stage.clientWidth, h = stage.clientHeight, [tall, y] = TALLNESS[view], p = actor.root.position, by = Math.max(1, (view === 'whole' ? 0.62 : 0.8) / (w / h)), up = Number.isNaN(y) ? reach() + 0.07 : y, d = (tall * by) / 2 / Math.tan(Math.PI / 12); camera.aspect = w / h; camera.position.set(p.x + Math.sin(turn) * d, up + d * 0.05, p.z + Math.cos(turn) * d); camera.lookAt(p.x, up - (view === 'whole' ? 0.1 : 0), p.z); camera.updateProjectionMatrix(); sun.position.set(p.x + 3, 6, p.z + 5); sun.target.position.copy(p); lines.position.z = floor.position.z = Math.round(p.z); };
const size = () => { renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(stage.clientWidth, stage.clientHeight, false); }; new ResizeObserver(size).observe(stage); size();
let before = 0, held = false; const frame = (now: number) => { requestAnimationFrame(frame); if (held) return; const dt = Math.min(0.05, (now - before) / 1000); before = now; act(dt); look(); renderer.render(scene, camera); }; requestAnimationFrame(frame);

// ---- the buttons
const GROUPS: [string, [Part, string][]][] = [['Body', [['build', 'Build'], ['height', 'Height'], ['skin', 'Skin tone']]], ['Face', [['face', 'Face'], ['eyes', 'Eyes'], ['beard', 'Beard']]], ['Hair', [['hair', 'Hair style'], ['hairColour', 'Hair colour']]], ['Hat', [['hat', 'Hat'], ['hatColour', 'Hat colour']]], ['Top', [['top', 'Top'], ['topColour', 'Top colour']]], ['Hi-vis', [['vest', 'Hi-vis']]], ['Trousers', [['trousers', 'Trousers'], ['trousersColour', 'Trouser colour']]], ['Boots', [['boots', 'Boots'], ['bootsColour', 'Boot colour']]], ['Kit', [['headset', 'Headset'], ['radio', 'Radio']]]];
let open = 'Body'; const tabs = $('tabs'), choices = $('choices'), name = $<HTMLInputElement>('name');
const press = (list: NodeListOf<HTMLElement> | HTMLElement[], on: (b: HTMLElement) => boolean) => list.forEach((b) => b.setAttribute('aria-pressed', String(on(b))));
const draw = () => {
  tabs.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.textContent === open))); name.value = recipe.name;
  choices.replaceChildren(...GROUPS.find(([g]) => g === open)![1].map(([part, label]) => { const f = document.createElement('fieldset'), l = document.createElement('legend'), set = document.createElement('div'); l.textContent = label; set.className = 'set'; f.disabled = idle(recipe, part);
    for (const c of CHOICES[part] as readonly (Choice & { colour?: string })[]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.part = part; b.dataset.id = c.id; b.setAttribute('aria-pressed', String(recipe[part] === c.id)); if (c.colour) { const d = document.createElement('span'); d.className = 'dot'; d.style.background = c.colour; b.append(d); } b.append(c.label); b.onclick = () => { recipe = { ...recipe, [part]: c.id }; const y = choices.scrollTop; draw(); choices.scrollTop = y; choices.querySelector<HTMLElement>(`[data-part=${part}][data-id="${c.id}"]`)?.focus({ preventScroll: true }); void rebuild(); }; set.append(b); }
    f.append(l, set); return f; }));
};
for (const [g] of GROUPS) { const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.textContent = g; b.onclick = () => { open = g; draw(); choices.scrollTop = 0; b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }; tabs.append(b); }
const wear = (r: Recipe) => { recipe = r; draw(); return rebuild(); };
$('surprise').onclick = () => void wear(surprise(Math.random)); name.oninput = () => { recipe = { ...recipe, name: name.value.trim() || 'New person' }; };
const moves = stage.querySelectorAll<HTMLElement>('[data-move]'), views = stage.querySelectorAll<HTMLElement>('[data-view]');
moves.forEach((b) => { b.onclick = () => { move = b.dataset.move!; press(moves, (o) => o === b); }; }); views.forEach((b) => { b.onclick = () => { view = b.dataset.view!; press(views, (o) => o === b); }; });
$('night').onclick = () => { const on = $('night').getAttribute('aria-pressed') !== 'true'; $('night').setAttribute('aria-pressed', String(on)); day(!on); };
let drag: number | null = null; stage.onpointerdown = (e) => { if ((e.target as HTMLElement).tagName === 'CANVAS') { drag = e.clientX; stage.setPointerCapture(e.pointerId); } }; stage.onpointermove = (e) => { if (drag !== null) { turn -= (e.clientX - drag) * 0.01; drag = e.clientX; } }; stage.onpointerup = stage.onpointercancel = () => { drag = null; };
const ask = async (path: string, body?: unknown) => { const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined); if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<unknown>; };
$('save').onclick = async () => { try { await ask('/saved-people', recipe); say(`Saved ${recipe.name}`); } catch { say('Could not save. Use Copy instead.', 5000); } };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(recipe, null, 1)); say('Copied'); } catch { say('Could not copy on this browser.', 5000); } };
$('load').onclick = async () => { const box = $('saved'), shelf = $<HTMLDialogElement>('shelf'); try { const list = (await ask('/saved-people')) as unknown[]; box.replaceChildren(...list.map((raw) => { const r = readRecipe(raw), b = document.createElement('button'); b.textContent = r.name; b.onclick = () => { shelf.close(); void wear(r); say(`Loaded ${r.name}`); }; return b; })); if (!list.length) box.textContent = 'Nobody saved yet.'; } catch { box.textContent = 'Could not open the saved people.'; } shelf.showModal(); };
$('shut').onclick = () => $<HTMLDialogElement>('shelf').close();
draw(); await rebuild();

// ---- for the picture scripts
Object.assign(window, { B: { T, parts, scene, camera, renderer, surprise, readRecipe, day, wear, actor, get skin() { return skin; }, get recipe() { return recipe; },
  /** Several people in a row, full bodies, with finished crew among them: a recipe, or a crew name. */
  async line(list: (Recipe | CrewSkinId)[], o: { w: number; h: number; yaw?: number; gap?: number; tall?: number; y?: number; far?: boolean; night?: boolean; pose?: string; time?: number; head?: boolean; cols?: number }) {
    held = true; actor.root.visible = false; day(!o.night); const cols = o.cols ?? list.length, rowsN = Math.ceil(list.length / cols), sheet = document.createElement('canvas'); sheet.width = o.w * cols; sheet.height = o.h * rowsN; const g = sheet.getContext('2d')!, size0 = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(o.w, o.h, false); const c = new T.PerspectiveCamera(12, o.w / o.h, 0.1, 80), info: unknown[] = [];
    for (const [i, who] of list.entries()) {
      const set = makeMojoCrew('crew', 1), a = set.actors[0]; scene.add(a.root); const t = typeof who === 'string' ? readCrewTemplate(await new GLTFLoader().loadAsync('/public/' + CREW_SKINS[who])) : await personTemplate(parts, who), s = new CrewSkin(a, t); (s as unknown as { lookWait: number }).lookWait = 1e9; (s as unknown as { lookYaw: number }).lookYaw = (s as unknown as { lookGoal: number }).lookGoal = 0; (s as unknown as { nextBlink: number }).nextBlink = 1e9; let ph = 0;
      for (let k = 0; k < (o.time ?? 0.8) * 60; k += 1) { const q = o.pose ?? 'stand'; if (q === 'walk') { a.root.position.z += 1.4 / 60; ph += walkPhase(1.4 / 60); a.pose(ph, true, 0, 0, 1.2, { gait: { x: 0, z: STRIDE } }); } else if (q === 'clap') a.pose(0, false, 0, 1, 1.2, { hands: at(0.045, 1.2, 0.34), clap: 1 }); else if (q === 'up') a.pose(0, false, 0, 1, 1.83, { hands: at(0.34, 1.83, 0.12) }); else a.pose(0, false, 0, 0); s.update(1 / 60); }
      if (o.far !== undefined) s.root.traverse((m) => { if (m instanceof T.Mesh && !/_Kit/.test(m.name)) m.visible = (/_Far/.test(m.name) || /_Far/.test(m.parent?.name ?? '')) === o.far; });
      const p = a.root.position, y = o.head ? s.root.getObjectByName('head')!.getWorldPosition(V(0, 0, 0)).y + 0.08 : o.y ?? 0.95, tall = o.head ? 0.5 : o.tall ?? 2.1, d = tall / 2 / Math.tan(Math.PI / 30), r = ((o.yaw ?? 0) * Math.PI) / 180; c.position.set(p.x + Math.sin(r) * d, y + (o.head ? 0 : 0.35), p.z + Math.cos(r) * d); c.lookAt(p.x, y, p.z); sun.position.set(p.x + 3, 6, p.z + 5); sun.target.position.copy(p); lines.position.z = floor.position.z = Math.round(p.z);
      s.update(1e-4); renderer.render(scene, c); g.drawImage(renderer.domElement, (i % cols) * o.w, Math.floor(i / cols) * o.h); info.push(renderer.info.render.triangles); s.dispose(); if ('free' in t) (t as { free(): void }).free(); a.root.removeFromParent(); set.dispose();
    }
    renderer.setPixelRatio(ratio); renderer.setSize(size0.x, size0.y, false); actor.root.visible = true; day(true); held = false; return sheet.toDataURL('image/jpeg', 0.9);
  },
  /** A real crowd from CrowdPeople, beside nobody else. */
  async crowd(list: Recipe[], o: { w: number; h: number; from: [number, number, number]; to: [number, number, number]; fov: number; time: number; night?: boolean; moving?: boolean; cheers?: number; rows?: number; still?: boolean }) {
    held = true; actor.root.visible = false; day(!o.night); await parts.openPictures(crowdPictures(list)); const n = list.length, rows = o.rows ?? 3, across = Math.ceil(n / rows), t0 = performance.now(), crowd = new CrowdPeople(n, (i) => list[i], parts), built = performance.now() - t0; scene.add(crowd.root); crowd.root.visible = true; const figs = list.map((_, i) => ({ ...crowdFigure(i), x: ((i % across) - (across - 1) / 2) * 0.72 + (Math.floor(i / across) % 2) * 0.3, z: -Math.floor(i / across) * 0.9, yaw: 0, shown: true, moving: !!o.moving, tall: 1 }));
    for (let t = 0; t < 40; t += 1) { figs.forEach((f, i) => { if (o.moving) f.phase += (1.4 / 60) * 5.3; crowd.pose(i, f, o.time + t / 60, o.cheers ?? 1); }); } crowd.commit();
    const size0 = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(), c = new T.PerspectiveCamera(o.fov, o.w / o.h, 0.1, 120); c.position.set(...o.from); c.lookAt(...o.to); sun.position.set(3, 6, 5); sun.target.position.set(0, 0, 0); lines.position.z = floor.position.z = 0; renderer.setPixelRatio(1); renderer.setSize(o.w, o.h, false); renderer.shadowMap.autoUpdate = true; renderer.render(scene, c); const url = renderer.domElement.toDataURL('image/jpeg', 0.9), info = { built: Math.round(built), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    crowd.dispose(); renderer.setPixelRatio(ratio); renderer.setSize(size0.x, size0.y, false); actor.root.visible = true; day(true); held = false; return { url, info };
  } } });
