import type { VisemePlan, VisemeSegment } from './gaffer-speech';

/**
 * Lines a caption plan up with the recording it belongs to. The plan knows which mouth shapes come and in what order; the
 * sound shows when: vowels are loud, shut lips and pauses are quiet, and s and f hiss. The best fit over the whole line
 * gives each shape its real place, so lips meet on the m that is heard. No words are recognised and nothing leaves the page.
 */
const HOP = 0.01;
/** How loud (0 to 1) and how hissy (0 to 1) each shape sounds, and how sure that is. */
const SOUNDS: Record<string, readonly [loud: number, hiss: number, sure: number]> = {
  pause: [0, 0, 3], gap: [0, 0, 2.5], M: [0.55, 0, 1], PB: [0.15, 0.05, 1.6], F: [0.4, 0.4, 1], T: [0.3, 0.25, 0.7], N: [0.6, 0, 0.8], S: [0.5, 0.95, 2], L: [0.7, 0.05, 0.8], R: [0.72, 0.05, 0.8], W: [0.65, 0, 0.8], H: [0.4, 0.25, 0.6], vowel: [0.95, 0.03, 1.4],
};
const soundOf = (s: VisemeSegment) => SOUNDS[s.kind === 'pause' ? 'pause' : s.kind === 'gap' ? 'gap' : s.kind === 'vowel' ? 'vowel' : s.viseme === 'M' && /^[PB]/i.test(s.phoneme || s.text) ? 'PB' : /^(N|NG)$/.test(s.phoneme) ? 'N' : s.viseme] ?? SOUNDS.T;

/** Loudness and hiss of the sound, one pair for every hundredth of a second, against the line's own loud parts. */
export function listen(samples: Float32Array, rate: number): { loud: Float32Array; hiss: Float32Array } {
  const hop = Math.round(rate * HOP), n = Math.floor(samples.length / hop), loud = new Float32Array(n), hiss = new Float32Array(n), db = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let all = 1e-9, edge = 1e-9; const from = Math.max(1, (i - 0.5) * hop | 0), to = Math.min(samples.length, (i + 1.5) * hop | 0);
    for (let k = from; k < to; k++) { const d = samples[k] - samples[k - 1]; all += samples[k] ** 2; edge += d * d; }
    db[i] = 10 * Math.log10(all / (to - from) + 1e-9); hiss[i] = Math.min(1, Math.max(0, (Math.sqrt(edge / all) * (rate / 24000) - 0.35) / 0.75));
  }
  // Quiet is the recording's own background, never silence itself.
  const order = [...db].sort((a, b) => a - b), top = order[Math.floor(n * 0.93)] ?? 0, floor = Math.max(top - 38, Math.min(top - 12, (order[Math.floor(n * 0.08)] ?? 0) + 3));
  for (let i = 0; i < n; i++) { loud[i] = Math.min(1, Math.max(0, (db[i] - floor) / (top - floor))); if (loud[i] < 0.12) hiss[i] = 0; }
  return { loud, hiss };
}

export function alignSpeech(plan: VisemePlan, samples: Float32Array, rate: number): VisemePlan {
  const { loud, hiss } = listen(samples, rate), n = loud.length, still: VisemeSegment = { start: 0, end: 0, duration: 0, viseme: 'rest', kind: 'pause', text: '', phoneme: '', wordIndex: -1, closure: true };
  if (!plan.segments.length || n < 5) return plan;
  const parts = [{ ...still }, ...plan.segments.filter((s, i) => i < plan.segments.length - 1 || s.kind !== 'pause'), { ...still }], spoken = loud.reduce((t, v) => t + (v > 0.2 ? HOP : 0), 0);
  const planned = parts.reduce((t, s) => t + (s.kind === 'pause' ? 0 : s.duration), 0), pace = Math.max(0.3, spoken / planned);
  // Cost of the sound so far against each part, so any stretch is one subtraction.
  const sums = parts.map((s) => { const [l, h, sure] = soundOf(s), c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + sure * ((loud[i] - l) ** 2 + 0.6 * loud[i] * (hiss[i] - h) ** 2); return c; });
  let best = new Float64Array(n + 1).fill(Infinity); best[0] = 0; const from: Int32Array[] = [];
  parts.forEach((s, p) => {
    const next = new Float64Array(n + 1).fill(Infinity), back = new Int32Array(n + 1), pause = s.kind === 'pause', want = Math.max(1.5, (s.duration * pace) / HOP), least = pause || s.kind === 'gap' ? 0 : s.closure ? 4 : 2, most = pause ? n : Math.min(n, Math.ceil(want * 4 + 4));
    const length = Array.from({ length: most + 1 }, (_, d) => (pause ? 0 : s.kind === 'gap' ? 0.04 * d : 0.9 * Math.log((d + 0.5) / want) ** 2));
    for (let e = 0; e <= n; e++) for (let d = least; d <= Math.min(most, e); d++) { const cost = best[e - d] + sums[p][e] - sums[p][e - d] + length[d]; if (cost < next[e]) { next[e] = cost; back[e] = d; } }
    best = next; from.push(back);
  });
  if (!Number.isFinite(best[n])) return plan;
  const segments: VisemeSegment[] = new Array(parts.length); let e = n;
  for (let p = parts.length - 1; p >= 0; p--) { const d = from[p][e]; segments[p] = { ...parts[p], start: (e - d) * HOP, end: e * HOP, duration: d * HOP }; e -= d; }
  return { ...plan, duration: samples.length / rate, segments: segments.filter((s) => s.duration > 0) };
}
