/**
 * Pure music-cue logic for the supplied "Night Shift" score pack.
 *
 * The engine owns the Web Audio playback; this module only plans which files
 * to try, in what order, and how to trim the AAC loop points.
 */

/** `doors`: the gates are open and the show is on. It has no tune of its own in the pack: Doors, Horn, Lovely comes on. */
export type MusicCueName = 'menu' | 'loading' | 'timed' | 'doors';
export type LegacyMusicCueName = 'bay' | 'forklift';
export type MusicCueInput = MusicCueName | LegacyMusicCueName;
export type MusicSourceKind = 'pack' | 'legacy' | 'synth';

export const MUSIC_CUE_NAMES: readonly MusicCueName[] = ['menu', 'loading', 'timed', 'doors'];

/**
 * Legacy callers: `bay` (career load screen) maps to the `loading` cue (funk
 * breaks), and the old `forklift` swagger cue maps to `menu` (UK garage). The
 * old suno files are never the primary source any more; they remain fallbacks.
 */
export const LEGACY_MUSIC_CUE_MAP: Record<LegacyMusicCueName, MusicCueName> = {
  bay: 'loading',
  forklift: 'menu',
};

export function resolveMusicCue(cue: MusicCueInput): MusicCueName {
  if (cue === 'bay') return 'loading';
  if (cue === 'forklift') return 'menu';
  return cue;
}

export function isMusicCueName(value: unknown): value is MusicCueName {
  return value === 'menu' || value === 'loading' || value === 'timed' || value === 'doors';
}

export interface MusicTrackRow {
  id: MusicCueName;
  title: string;
  bpm: number;
  genre: string;
  bars: number;
  loopStart: number;
  loopEnd: number;
  sampleRate: number;
  frames: number;
  file: string;
}

/** Directory (relative to the app base URL) that holds the supplied music pack. */
export const MUSIC_PACK_DIR = 'audio/packs/music/';
/** Directory holding the previous suno soundtrack, used only as a fallback. */
export const LEGACY_MUSIC_DIR = 'audio/music/';

export type PackName = 'gaffer' | 'yard' | 'music' | 'crew' | 'legacy-music';

const PACK_DIRS: Record<PackName, string> = {
  gaffer: 'audio/packs/gaffer/',
  yard: 'audio/packs/yard/',
  music: MUSIC_PACK_DIR,
  crew: 'audio/packs/crew/',
  'legacy-music': LEGACY_MUSIC_DIR,
};

function absoluteBase(baseUrl: string): string {
  try {
    return new URL(baseUrl).href;
  } catch {
    return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  }
}

/**
 * Resolve an asset pack directory URL against the app base URL (usually
 * `document.baseURI`). The result always ends in `/` so manifest files can be
 * appended with `new URL(file, base)`.
 */
export function packBase(baseUrl: string, pack: PackName): string {
  const base = absoluteBase(baseUrl);
  const url = new URL(PACK_DIRS[pack], base);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

/** Join a manifest-relative path to a directory base URL that ends in `/`. */
export function joinPackUrl(base: string, file: string): string {
  const dir = base.endsWith('/') ? base : `${base}/`;
  return new URL(file, dir).href;
}

export interface LegacyMusicTrack {
  file: string;
  loopStart: number;
  loopEnd: number | null;
}

/**
 * The previous suno soundtrack, kept only as a fallback. `loading` keeps the
 * old loading-mix loop trimming; the others loop the whole decoded buffer.
 */
export const LEGACY_MUSIC_TRACKS: Partial<Record<MusicCueName, LegacyMusicTrack>> = {
  menu: { file: 'doors-horn-lovely.mp3', loopStart: 0, loopEnd: null },
  loading: {
    file: 'doors-horn-lovely-loading-mix.m4a',
    loopStart: 0,
    loopEnd: 41.93272916666667,
  },
};

export interface MusicAttempt {
  kind: 'pack' | 'legacy';
  /** The logical cue the app asked for. */
  logicalCue: MusicCueName;
  /** Which manifest id (pack) or legacy cue key produced this attempt. */
  trackCue: MusicCueName;
  title: string;
  /** App-root-relative path used for debug output, e.g. `audio/packs/music/menu.m4a`. */
  file: string;
  /** Absolute URL to fetch. */
  url: string;
  loopStart: number;
  /** Desired loop end (seconds) from the manifest, or null to loop the whole buffer. */
  loopEnd: number | null;
  /** Lift for a track mastered quieter than the pack (1 when absent). */
  level?: number;
}

/**
 * Ordered list of fetch attempts for a cue: the supplied pack track first,
 * then the old suno soundtrack(s), then (handled by the engine) the synth.
 * Nothing is fetched here; the engine walks the list lazily.
 */
export function planMusicAttempts(
  cue: MusicCueInput,
  tracks: readonly MusicTrackRow[],
  baseUrl: string,
): MusicAttempt[] {
  const logicalCue = resolveMusicCue(cue);
  const attempts: MusicAttempt[] = [];
  const packBaseUrl = packBase(baseUrl, 'music');
  const legacyBaseUrl = packBase(baseUrl, 'legacy-music');
  const track = tracks.find((row) => row && row.id === logicalCue);
  if (track && typeof track.file === 'string' && track.file) {
    attempts.push({
      kind: 'pack',
      logicalCue,
      trackCue: logicalCue,
      title: track.title,
      file: `${MUSIC_PACK_DIR}${track.file}`,
      url: joinPackUrl(packBaseUrl, track.file),
      loopStart: Number.isFinite(track.loopStart) ? Math.max(0, track.loopStart) : 0,
      loopEnd:
        typeof track.loopEnd === 'number' && Number.isFinite(track.loopEnd) && track.loopEnd > 0
          ? track.loopEnd
          : null,
    });
  }
  const legacyOrder: MusicCueName[] = logicalCue === 'loading' ? ['loading', 'menu'] : ['menu'];
  for (const legacyCue of legacyOrder) {
    const legacy = LEGACY_MUSIC_TRACKS[legacyCue];
    if (!legacy) continue;
    attempts.push({
      kind: 'legacy',
      logicalCue,
      trackCue: legacyCue,
      title: `Legacy: ${legacy.file}`,
      file: `${LEGACY_MUSIC_DIR}${legacy.file}`,
      url: joinPackUrl(legacyBaseUrl, legacy.file),
      loopStart: legacy.loopStart,
      loopEnd: legacy.loopEnd,
    });
  }
  return attempts;
}

/**
 * What comes on after a cue's own track, so nobody sits through one tune for a
 * whole job. Two of these are the earlier soundtrack, brought back into use.
 */
const SPARE = {
  // Levels bring them to the pack's -12 dB; the ends leave off the silence after each one's last note.
  horn: { file: 'doors-horn-lovely.mp3', title: 'Doors, Horn, Lovely', loopEnd: 42.8, level: 2.1 },
  swagger: { file: 'saturday-morning-swagger.m4a', title: 'Saturday Morning Swagger', loopEnd: 34.2, level: 1.5 },
} as const;
export const MUSIC_RUNNING_ORDER: Record<MusicCueName, readonly (MusicCueName | keyof typeof SPARE)[]> = {
  menu: ['menu', 'horn', 'loading', 'swagger'],
  // One feel for the whole job: these three run at 112 to 116 beats a minute. The 134 garage tune stays on the front page.
  loading: ['loading', 'swagger', 'horn'],
  timed: ['timed', 'horn', 'swagger'],
  doors: ['horn', 'swagger'],
};
/** A track plays right through until it has had at least this long, then the next comes on. */
export const MUSIC_TURN_SECONDS = 100;

export function musicTurnPasses(loopSeconds: number): number {
  return loopSeconds > 0 ? Math.max(1, Math.ceil(MUSIC_TURN_SECONDS / loopSeconds)) : 1;
}

/** The track for a later turn of a cue, or null when it is the cue's own track's go. */
export function planMusicTurn(
  cue: MusicCueInput,
  turn: number,
  tracks: readonly MusicTrackRow[],
  baseUrl: string,
): MusicAttempt | null {
  const logicalCue = resolveMusicCue(cue);
  const order = MUSIC_RUNNING_ORDER[logicalCue];
  const pick = order[turn % order.length];
  if (pick === logicalCue) return null;
  if (pick === 'horn' || pick === 'swagger') {
    const { file, title, loopEnd, level } = SPARE[pick];
    return {
      kind: 'legacy', logicalCue, trackCue: 'menu', title,
      file: `${LEGACY_MUSIC_DIR}${file}`, url: joinPackUrl(packBase(baseUrl, 'legacy-music'), file),
      loopStart: 0, loopEnd, level,
    };
  }
  const own = planMusicAttempts(pick, tracks, baseUrl)[0];
  return own?.kind === 'pack' ? { ...own, logicalCue } : null;
}

export interface ResolvedMusicLoop {
  loopStart: number;
  loopEnd: number;
  /** True when the manifest end trimmed encoder padding / trailing samples. */
  trimmed: boolean;
}

/**
 * Resolve the actual loop points against the decoded buffer duration. The
 * manifest `loopEnd` is from the source master; an AAC encoder may decode a
 * little longer or shorter, so clamp to the decoded buffer and fall back to a
 * whole-buffer loop if the range would be empty.
 */
export function resolveMusicLoop(
  attempt: Pick<MusicAttempt, 'loopStart' | 'loopEnd'>,
  bufferDuration: number,
): ResolvedMusicLoop {
  const duration = Number.isFinite(bufferDuration) && bufferDuration > 0 ? bufferDuration : 0;
  const requestedStart =
    typeof attempt.loopStart === 'number' && Number.isFinite(attempt.loopStart) && attempt.loopStart > 0
      ? attempt.loopStart
      : 0;
  const requestedEnd =
    typeof attempt.loopEnd === 'number' && Number.isFinite(attempt.loopEnd) && attempt.loopEnd > 0
      ? attempt.loopEnd
      : null;
  let start = requestedStart < duration ? requestedStart : 0;
  let end = requestedEnd === null ? duration : Math.min(requestedEnd, duration);
  if (!(end > start + 0.05)) {
    start = 0;
    end = duration;
  }
  const trimmed = requestedEnd !== null && requestedEnd < duration - 0.005;
  return { loopStart: start, loopEnd: end, trimmed };
}

/** Validate the supplied tracks.json structure (files are checked by tests). */
export function validateMusicTracks(tracks: readonly MusicTrackRow[]): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const row of tracks) {
    if (!row || typeof row.id !== 'string' || !row.id) {
      issues.push('track row without id');
      continue;
    }
    if (seen.has(row.id)) issues.push(`duplicate track id ${row.id}`);
    seen.add(row.id);
    if (!isMusicCueName(row.id)) issues.push(`unexpected track id ${row.id}`);
    if (typeof row.file !== 'string' || !row.file) issues.push(`${row.id}: missing file`);
    if (typeof row.loopEnd !== 'number' || !Number.isFinite(row.loopEnd) || row.loopEnd <= 0) {
      issues.push(`${row.id}: invalid loopEnd`);
    }
    if (typeof row.loopStart !== 'number' || !Number.isFinite(row.loopStart) || row.loopStart < 0) {
      issues.push(`${row.id}: invalid loopStart`);
    }
    if (
      typeof row.loopEnd === 'number' &&
      typeof row.loopStart === 'number' &&
      row.loopEnd <= row.loopStart
    ) {
      issues.push(`${row.id}: loopEnd must be after loopStart`);
    }
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Loop seam mitigation
// ---------------------------------------------------------------------------

/**
 * Seam "bridge" window in milliseconds.
 *
 * Measured on the supplied AAC loops (CoreAudio decode, 44.1 kHz stereo):
 * the raw loop jump |x[0] - x[loopEnd-1]| is 0.037 / 0.007 / 0.022 for
 * menu / loading / timed (-28.5 / -42.7 / -33.0 dBFS). That is below each
 * track's 99.9th-percentile adjacent-sample difference (0.29-0.33), so it is
 * not a hard digital click, but menu/timed have a visible slope break and the
 * last 10 ms are 9-15 dB quieter than the downbeat.
 *
 * Rather than shortening the loop period (an overlap crossfade) or fading the
 * downbeat in (a dip), the last 8 ms of the loop body are morphed into the
 * first sample of the head: the tail texture is weighted out with a cosine
 * window while a smooth ramp moves from the tail's starting sample to the
 * head's first sample. The head, the loop period and the manifest loopEnd are
 * left untouched; the boundary jump becomes exactly zero. Pure DSP lives in
 * `applySeamBridgeToChannels` (unit-tested). Real listening remains unverified.
 */
export const SEAM_BRIDGE_MS = 8;

export function seamBridgeFrames(sampleRate: number, ms = SEAM_BRIDGE_MS): number {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) return 0;
  return Math.max(2, Math.round((sampleRate * ms) / 1000));
}

/**
 * Build a seam-bridged copy of one channel for a loop region [0, loopFrames).
 * The returned array has exactly `min(input.length, loopFrames)` samples:
 * everything is copied unchanged except the last `bridgeFrames` samples,
 * which blend the original tail out while ramping to input[0]; the final
 * sample is set to input[0], so a wrap to sample 0 is continuous (jump = 0).
 */
export function applySeamBridgeToChannels(
  input: Float32Array,
  loopFrames: number,
  bridgeFrames: number,
): Float32Array {
  const frames = Math.min(input.length, Math.max(0, Math.floor(loopFrames)));
  const out = new Float32Array(frames);
  if (frames <= 0) return out;
  out.set(input.subarray(0, frames));
  bridgeChannelInPlace(out, frames, bridgeFrames);
  return out;
}

/** Only use on a private channel before the buffer is published to any source. */
function bridgeChannelInPlace(input: Float32Array, frames: number, bridgeFrames: number): void {
  // Require a real window and enough loop body; never bridge a tiny buffer.
  const x = Math.min(Math.floor(bridgeFrames), Math.floor(frames / 4));
  if (x < 2 || frames < 8) return;
  const start = frames - x;
  const a = input[start];
  const b = input[0];
  for (let i = 0; i < x; i += 1) {
    const s = i / (x - 1);
    const w = Math.cos((s * Math.PI) / 2);
    const target = a + (b - a) * s;
    input[start + i] = input[start + i] * w + target * (1 - w);
  }
  input[frames - 1] = b;
}

/** Validate all channel views before writing. Leave any AAC padding past loopEnd alone. */
export function bridgeDecodedMusic(buffer: AudioBuffer, loopEnd: number): boolean {
  const { sampleRate, length, duration, numberOfChannels } = buffer;
  if (!(sampleRate > 0 && length > 0 && numberOfChannels > 0 && loopEnd > 0)) return false;
  if (Math.abs(length - Math.round(duration * sampleRate)) > 1) return false;
  const frames = Math.min(length, Math.round(loopEnd * sampleRate));
  const windowFrames = seamBridgeFrames(sampleRate);
  if (frames < 4 * windowFrames) return false;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    if (channel.length < frames) return false;
    channels.push(channel);
  }
  for (const channel of channels) bridgeChannelInPlace(channel, frames, windowFrames);
  return true;
}

export interface SeamMeasurement {
  loopFrames: number;
  bridgeFrames: number;
  /** |x[0] - x[loopFrames - 1]|: the sample step if the loop wraps here. */
  seamJump: number;
  seamJumpDbfs: number;
  /** Largest adjacent-sample step inside the bridged tail window. */
  maxAdjacentInBridge: number;
  /** Largest adjacent-sample step anywhere in the loop region. */
  maxAdjacentFull: number;
  headFirstSample: number;
  tailLastSample: number;
}

export function measureSeam(input: Float32Array, loopFrames: number, bridgeFrames = 0): SeamMeasurement {
  const frames = Math.min(input.length, Math.max(0, Math.floor(loopFrames)));
  if (frames < 2) {
    return {
      loopFrames: frames,
      bridgeFrames: 0,
      seamJump: 0,
      seamJumpDbfs: -240,
      maxAdjacentInBridge: 0,
      maxAdjacentFull: 0,
      headFirstSample: frames ? input[0] : 0,
      tailLastSample: frames ? input[frames - 1] : 0,
    };
  }
  const seamJump = Math.abs(input[0] - input[frames - 1]);
  let maxFull = 0;
  for (let i = 1; i < frames; i += 1) {
    const d = Math.abs(input[i] - input[i - 1]);
    if (d > maxFull) maxFull = d;
  }
  const x = Math.min(Math.max(0, Math.floor(bridgeFrames)), frames - 1);
  let maxBridge = 0;
  for (let i = Math.max(1, frames - x); i < frames; i += 1) {
    const d = Math.abs(input[i] - input[i - 1]);
    if (d > maxBridge) maxBridge = d;
  }
  return {
    loopFrames: frames,
    bridgeFrames: x,
    seamJump,
    seamJumpDbfs: 20 * Math.log10(Math.max(seamJump, 1e-12)),
    maxAdjacentInBridge: maxBridge,
    maxAdjacentFull: maxFull,
    headFirstSample: input[0],
    tailLastSample: input[frames - 1],
  };
}
