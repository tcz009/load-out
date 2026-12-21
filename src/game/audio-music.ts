/**
 * Pure music-cue logic for the supplied "Night Shift" score pack.
 *
 * The engine owns the Web Audio playback; this module only plans which files
 * to try, in what order, and how to trim the AAC loop points.
 */

export type MusicCueName = 'menu' | 'loading' | 'timed';
export type LegacyMusicCueName = 'bay' | 'forklift';
export type MusicCueInput = MusicCueName | LegacyMusicCueName;
export type MusicSourceKind = 'pack' | 'legacy' | 'synth';

export const MUSIC_CUE_NAMES: readonly MusicCueName[] = ['menu', 'loading', 'timed'];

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
  return value === 'menu' || value === 'loading' || value === 'timed';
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

export type PackName = 'gaffer' | 'yard' | 'music' | 'legacy-music';

const PACK_DIRS: Record<PackName, string> = {
  gaffer: 'audio/packs/gaffer/',
  yard: 'audio/packs/yard/',
  music: MUSIC_PACK_DIR,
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
