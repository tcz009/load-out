import { GAFFER_VOICE_CLIPS, GAFFER_VOICE_COUNT } from './voice-clips';

export type SfxName =
  | 'click'
  | 'select'
  | 'place'
  | 'invalid'
  | 'rotate'
  | 'tip'
  | 'undo'
  | 'pickup'
  | 'strap'
  | 'horn'
  | 'doors'
  | 'tailLift'
  | 'wheels'
  | 'complete'
  | 'star'
  | 'rankUp'
  | 'tick'
  | 'drop';

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
}

interface ChordBar {
  root: number;
  notes: [number, number, number];
}

const PROGRESSION: ChordBar[] = [
  { root: 48, notes: [60, 64, 67] },
  { root: 43, notes: [55, 59, 62] },
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [53, 57, 60] },
  { root: 48, notes: [60, 64, 67] },
  { root: 43, notes: [55, 59, 62] },
  { root: 41, notes: [53, 57, 60] },
  { root: 43, notes: [55, 59, 62] },
];

const BPM = 116;
const STEP_SECONDS = 60 / BPM / 4;
type MusicCue = 'menu' | 'bay' | 'forklift';
const MUSIC_TRACKS: Record<MusicCue, string> = {
  menu: 'audio/music/doors-horn-lovely.mp3',
  bay: 'audio/music/doors-horn-lovely-loading-mix.m4a',
  forklift: 'audio/music/saturday-morning-swagger.m4a',
};
const MUSIC_FADE_SEC = .28;
const BAY_LOOP_SECONDS = 41.93272916666667;

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Bundled “Doors, Horn, Lovely” Suno loop, procedural fallback soundtrack, and all
 * the tactile clunks, ratchets and horns. Everything is served from this app.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicLoadStarted = false;
  private musicCue: MusicCue = 'menu';
  private playingMusicCue: MusicCue | null = null;
  private musicSourceGain: GainNode | null = null;
  private musicBuffers = new Map<MusicCue, Promise<AudioBuffer | null>>();
  private musicRequest = 0;
  private voiceActive = false;
  private nextStepTime = 0;
  private step = 0;
  private settings: AudioSettings = { musicVolume: 0.34, sfxVolume: 0.75, voiceVolume: 0.85 };
  private unlocked = false;
  private hiddenForVisibility = false;
  private currentlyPlaying = new Set<SfxName>();

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Call from a real user gesture. Safe to call repeatedly. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.noiseBuffer = this.makeNoiseBuffer();
      this.startMusic();
    }
    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.unlocked = this.ctx.state === 'running';
    } catch {
      this.unlocked = false;
    }
  }

  /** Stop the music, SFX and scheduler while the phone is locked or the app is hidden. */
  async suspendForVisibility(): Promise<void> {
    this.hiddenForVisibility = true;
    if (!this.ctx || this.ctx.state !== 'running') return;
    try {
      await this.ctx.suspend();
    } catch {
      // A browser may already have suspended it; no further action needed.
    }
  }

  /** Resume audio when the page returns. A later pointer gesture retries if a browser blocks this. */
  async resumeForVisibility(): Promise<void> {
    if (!this.hiddenForVisibility) return;
    this.hiddenForVisibility = false;
    if (!this.ctx) return;
    try {
      await this.ctx.resume();
      this.unlocked = this.ctx.state === 'running';
    } catch {
      this.unlocked = false;
    }
  }

  setSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const bedLevel = this.musicCue === 'bay' ? .48 : this.musicCue === 'forklift' ? .56 : .60;
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * bedLevel * (this.voiceActive ? .30 : 1), t, this.voiceActive ? .037 : .16);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.9, t, 0.02);
  }

  private makeNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const length = Math.floor(this.ctx.sampleRate * 1.2);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setMusicCue(cue: MusicCue): void {
    if (cue === this.musicCue) return;
    this.musicCue = cue;
    this.applyVolumes();
    if (this.musicLoadStarted) void this.selectMusic();
  }

  setVoiceActive(active: boolean): void {
    if (this.voiceActive === active) return;
    this.voiceActive = active;
    this.applyVolumes();
  }

  private startMusic(): void {
    if (!this.ctx || !this.musicGain || this.musicLoadStarted) return;
    this.musicLoadStarted = true;
    void this.selectMusic();
  }

  private loadMusic(cue: MusicCue, context: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.musicBuffers.get(cue);
    if (cached) return cached;
    const loading = (async () => {
      try {
        const response = await fetch(new URL(MUSIC_TRACKS[cue], document.baseURI));
        if (!response.ok) return null;
        return await context.decodeAudioData(await response.arrayBuffer());
      } catch {
        return null;
      }
    })();
    this.musicBuffers.set(cue, loading);
    void loading.then((buffer) => {
      if (!buffer) this.musicBuffers.delete(cue);
    });
    return loading;
  }

  /** Keep the previous bed playing during decode. If a cue is unavailable, try
   * the theme, then the offline synth. The latest screen wins a pending switch. */
  private async selectMusic(): Promise<void> {
    const ctx = this.ctx;
    const destination = this.musicGain;
    if (!ctx || !destination) return;
    const request = ++this.musicRequest;
    let cue = this.musicCue;
    if (this.playingMusicCue === cue) return;
    let buffer = await this.loadMusic(cue, ctx);
    if (request !== this.musicRequest) return;
    if (!buffer && cue !== 'menu') {
      cue = 'menu';
      buffer = await this.loadMusic(cue, ctx);
    }
    if (request !== this.musicRequest) return;
    if (!buffer) {
      if (!this.musicSource) this.startSynthMusic();
      return;
    }
    if (this.playingMusicCue === cue) return;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    const oldSource = this.musicSource;
    const oldGain = this.musicSourceGain;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    source.buffer = buffer;
    source.loop = true;
    // The AAC loop is rendered to whole bars; trim any extra codec padding.
    if (cue === 'bay') source.loopEnd = Math.min(buffer.duration, BAY_LOOP_SECONDS);
    source.connect(gain).connect(destination);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + MUSIC_FADE_SEC);
    source.start(now);
    if (oldSource && oldGain) {
      if (typeof oldGain.gain.cancelAndHoldAtTime === 'function') oldGain.gain.cancelAndHoldAtTime(now);
      else {
        const current = oldGain.gain.value;
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(current, now);
      }
      oldGain.gain.linearRampToValueAtTime(0, now + MUSIC_FADE_SEC);
      oldSource.onended = () => { oldSource.disconnect(); oldGain.disconnect(); };
      oldSource.stop(now + MUSIC_FADE_SEC + .015);
    }
    this.musicSource = source;
    this.musicSourceGain = gain;
    this.playingMusicCue = cue;
  }

  private startSynthMusic(): void {
    if (!this.ctx || !this.musicGain || this.musicTimer !== null) return;
    this.nextStepTime = this.ctx.currentTime + 0.12;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.scheduler(), 55);
  }

  private scheduler(): void {
    if (!this.ctx || !this.musicGain || this.hiddenForVisibility) return;
    while (this.nextStepTime < this.ctx.currentTime + 0.14) {
      this.scheduleMusicStep(this.step, this.nextStepTime);
      this.nextStepTime += STEP_SECONDS;
      this.step = (this.step + 1) % (PROGRESSION.length * 16);
    }
    if (this.nextStepTime < this.ctx.currentTime - 0.3) this.nextStepTime = this.ctx.currentTime + 0.05;
  }

  private scheduleMusicStep(step: number, t: number): void {
    if (!this.ctx || !this.musicGain || this.settings.musicVolume <= 0.0001) return;
    const bar = Math.floor(step / 16) % PROGRESSION.length;
    const s = step % 16;
    const chord = PROGRESSION[bar];

    if ([0, 4, 8, 12].includes(s)) this.kick(t, 0.48);
    if ([4, 12].includes(s)) this.snare(t, 0.2);
    if (s % 2 === 0) this.hat(t, s === 14 ? 0.085 : 0.045, s === 14);
    if (s === 15) this.hat(t, 0.035, true);

    const bassHits: Record<number, number> = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 12, 14: 7 };
    if (bassHits[s] !== undefined) this.bass(t, midiToHz(chord.root + bassHits[s]), 0.16, 0.16);

    const arpPattern = [0, 1, 2, 1, 0, 1, 2, 1];
    if (s % 2 === 0) {
      const note = chord.notes[arpPattern[s / 2]] + 12;
      this.pluck(t, midiToHz(note), 0.24, 0.036);
    }
    // A tiny sparkle at the top of every second bar keeps the loop moving.
    if (s === 0 && bar % 2 === 0) this.pluck(t + 0.03, midiToHz(chord.notes[2] + 24), 0.32, 0.018);
  }

  private kick(t: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g).connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  private snare(t: number, volume: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1700;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(filter).connect(g).connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.18);
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, t);
    og.gain.setValueAtTime(volume * 0.45, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(og).connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  private hat(t: number, volume: number, open = false): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.4;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (open ? 0.16 : 0.045));
    src.connect(filter).connect(g).connect(this.musicGain);
    src.start(t);
    src.stop(t + (open ? 0.18 : 0.06));
  }

  private bass(t: number, hz: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(460, t);
    filter.frequency.exponentialRampToValueAtTime(230, t + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(filter).connect(g).connect(this.musicGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private pluck(t: number, hz: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(hz * 2, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const high = this.ctx.createGain();
    high.gain.value = 0.22;
    osc.connect(g);
    osc2.connect(high).connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + duration + 0.02);
    osc2.stop(t + duration + 0.02);
  }

  // ----- Game sound effects -----------------------------------------------------

  private sfxTone(type: OscillatorType, hz: number, t: number, duration: number, volume: number, toHz?: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    if (toHz !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  private sfxNoise(t: number, duration: number, volume: number, filterType: BiquadFilterType, hz: number, q = 0.7, playbackRate = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = playbackRate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = hz;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.01);
  }

  private ping(t: number, hz: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
    this.sfxTone(type, hz, t, duration, volume);
    this.sfxTone('sine', hz * 2.01, t, duration * 0.65, volume * 0.22);
  }

  play(name: SfxName): void {
    if (!this.ctx || !this.sfxGain || this.hiddenForVisibility) return;
    try {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      return;
    }
    if (this.currentlyPlaying.has(name) && name !== 'place' && name !== 'click') return;
    this.currentlyPlaying.add(name);
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'click':
        this.ping(t, 620, 0.06, 0.055);
        break;
      case 'select':
        this.ping(t, 700, 0.09, 0.065);
        this.sfxTone('sine', 920, t + 0.025, 0.07, 0.035);
        break;
      case 'place':
        this.sfxTone('sine', 126, t, 0.16, 0.23, 58);
        this.sfxNoise(t, 0.065, 0.13, 'bandpass', 920, 1.3);
        this.ping(t + 0.015, 520, 0.08, 0.035);
        break;
      case 'drop':
        this.sfxTone('sine', 86, t, 0.2, 0.24, 45);
        this.sfxNoise(t, 0.09, 0.16, 'lowpass', 620, 0.8);
        break;
      case 'invalid':
        this.sfxTone('sawtooth', 190, t, 0.11, 0.085, 140);
        this.sfxTone('sawtooth', 140, t + 0.095, 0.15, 0.075, 105);
        break;
      case 'rotate':
        this.sfxNoise(t, 0.035, 0.085, 'bandpass', 2100, 2);
        this.sfxNoise(t + 0.055, 0.035, 0.065, 'bandpass', 2600, 2);
        this.sfxTone('triangle', 460, t, 0.05, 0.035, 620);
        break;
      case 'tip':
        this.sfxNoise(t, 0.05, 0.13, 'bandpass', 760, 1.4);
        this.sfxTone('triangle', 280, t, 0.12, 0.055, 380);
        break;
      case 'undo':
        this.sfxTone('sine', 520, t, 0.11, 0.07, 280);
        this.sfxNoise(t, 0.08, 0.04, 'bandpass', 1000, 1);
        break;
      case 'pickup':
        this.sfxNoise(t, 0.04, 0.09, 'bandpass', 1400, 1.2);
        this.sfxTone('triangle', 360, t, 0.08, 0.05, 520);
        break;
      case 'strap':
        for (let i = 0; i < 7; i += 1) {
          const ct = t + i * 0.045 + (i * i) * 0.004;
          this.sfxNoise(ct, 0.025, 0.06 + i * 0.009, 'bandpass', 1900 + i * 120, 2.2);
        }
        this.sfxTone('sine', 92, t + 0.38, 0.18, 0.18, 50);
        break;
      case 'horn':
        this.sfxTone('sawtooth', 349, t, 0.52, 0.12);
        this.sfxTone('sawtooth', 440, t, 0.52, 0.105);
        this.sfxTone('triangle', 174.5, t, 0.52, 0.07);
        this.sfxNoise(t, 0.05, 0.03, 'lowpass', 500, 0.8);
        break;
      case 'doors':
        this.sfxNoise(t, 0.09, 0.2, 'lowpass', 680, 0.9);
        this.sfxTone('sine', 85, t, 0.22, 0.25, 48);
        this.sfxNoise(t + 0.19, 0.07, 0.15, 'bandpass', 600, 1);
        this.sfxTone('sine', 88, t + 0.18, 0.26, 0.23, 42);
        this.sfxTone('triangle', 660, t + 0.2, 0.06, 0.035);
        break;
      case 'tailLift':
        this.sfxTone('sawtooth', 78, t, 0.95, 0.045, 112);
        this.sfxTone('triangle', 156, t, 0.95, 0.03, 224);
        this.sfxNoise(t, 0.05, 0.05, 'bandpass', 1500, 1.2);
        break;
      case 'wheels':
        this.sfxNoise(t, 0.3, 0.055, 'lowpass', 440, 0.7, 0.75);
        this.sfxTone('triangle', 112, t, 0.28, 0.026, 82);
        break;
      case 'complete': {
        const notes = [72, 76, 79, 84, 88, 91];
        notes.forEach((midi, i) => this.ping(t + i * 0.085, midiToHz(midi), 0.32, 0.075, 'triangle'));
        this.sfxNoise(t + 0.44, 0.45, 0.035, 'highpass', 6200, 0.6);
        this.sfxTone('triangle', midiToHz(48), t, 0.9, 0.06);
        break;
      }
      case 'star':
        this.ping(t, 1046.5, 0.22, 0.085, 'sine');
        this.ping(t + 0.09, 1318.5, 0.28, 0.065, 'sine');
        break;
      case 'rankUp': {
        const notes = [60, 64, 67, 72, 76, 79, 84];
        notes.forEach((midi, i) => this.ping(t + i * 0.095, midiToHz(midi), 0.42, 0.075, 'triangle'));
        this.sfxNoise(t + 0.7, 0.55, 0.04, 'highpass', 6000, 0.7);
        break;
      }
      case 'tick':
        this.ping(t, 920, 0.035, 0.035);
        break;
    }
    window.setTimeout(() => this.currentlyPlaying.delete(name), name === 'complete' ? 1400 : 900);
  }
}

/** Bundled Gaffer voice clips (local Pocket "me" Cockney voice). No device TTS is used. */
export class GafferVoice {
  private audio: HTMLAudioElement | null = null;
  private enabled = true;
  private volume = 0.85;
  private familyFriendly = true;
  private lastSpokenAt = -Infinity;

  constructor(private readonly onAudible: (active: boolean) => void = () => {}) {}

  configure(settings: { voiceEnabled: boolean; voiceVolume: number; familyFriendly: boolean }): void {
    this.enabled = settings.voiceEnabled;
    this.volume = settings.voiceVolume;
    this.familyFriendly = settings.familyFriendly;
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, this.volume));
    if (!this.enabled) this.cancel();
  }

  get available(): boolean {
    return GAFFER_VOICE_COUNT > 0;
  }

  get isFamilyFriendly(): boolean {
    return this.familyFriendly;
  }

  speak(text: string, options: { rate?: number; pitch?: number; force?: boolean } = {}): boolean {
    if (!this.enabled || !text.trim()) return false;
    const clip = GAFFER_VOICE_CLIPS[text];
    if (!clip) return false;
    const now = performance.now();
    if (!options.force && now - this.lastSpokenAt < 2600) return false;
    this.lastSpokenAt = now;
    try {
      this.cancel();
      if (!this.audio) {
        this.audio = new Audio();
        this.audio.preload = 'auto';
        this.audio.addEventListener('playing', () => this.onAudible(true));
        this.audio.addEventListener('pause', () => this.onAudible(false));
        this.audio.addEventListener('ended', () => this.onAudible(false));
        this.audio.addEventListener('waiting', () => this.onAudible(false));
        this.audio.addEventListener('error', () => this.onAudible(false));
      }
      this.audio.src = new URL(`audio/voice/${clip}`, document.baseURI).href;
      this.audio.volume = Math.max(0, Math.min(1, this.volume));
      void this.audio.play().catch(() => { if (this.audio?.paused) this.onAudible(false); });
      return true;
    } catch {
      return false;
    }
  }

  cancel(): void {
    this.onAudible(false);
    if (!this.audio) return;
    this.audio.pause();
    try {
      this.audio.currentTime = 0;
    } catch {
      // A not-yet-loaded media element may reject setting currentTime; nothing else to do.
    }
  }
}
