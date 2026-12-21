/** Persistent audio preferences shared by the save schema, settings UI and engine. */
export type BanterFrequency = 'off' | 'quiet' | 'normal' | 'chatty';

export interface AudioPreferences {
  masterVolume: number;
  musicVolume: number;
  /** Machinery and equipment effects bus. Kept as `sfxVolume` for save compatibility. */
  sfxVolume: number;
  /** Venue ambience bed bus. */
  ambienceVolume: number;
  voiceVolume: number;
  voiceEnabled: boolean;
  familyFriendly: boolean;
  banterFrequency: BanterFrequency;
  subtitles: boolean;
  /** True silences every bus while preserving individual volume preferences. */
  muteAll: boolean;
}

export const DEFAULT_AUDIO_PREFERENCES: AudioPreferences = {
  masterVolume: 1,
  musicVolume: 0.34,
  sfxVolume: 0.75,
  ambienceVolume: 0.65,
  voiceVolume: 0.85,
  voiceEnabled: true,
  familyFriendly: true,
  banterFrequency: 'normal',
  subtitles: true,
  muteAll: false,
};

export function isBanterFrequency(value: unknown): value is BanterFrequency {
  return value === 'off' || value === 'quiet' || value === 'normal' || value === 'chatty';
}
