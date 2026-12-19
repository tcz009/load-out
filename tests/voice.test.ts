import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allGafferTexts } from '../src/game/dialogue';
import { GAFFER_VOICE_CLIPS, GAFFER_VOICE_COUNT } from '../src/game/voice-clips';

const voiceDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio', 'voice');

describe('Gaffer voice clips', () => {
  it('has a bundled clip for every unique Gaffer line', () => {
    const texts = allGafferTexts();
    expect(texts).toHaveLength(GAFFER_VOICE_COUNT);
    for (const text of texts) {
      const file = GAFFER_VOICE_CLIPS[text];
      expect(file, text).toMatch(/^[a-f0-9]{12}\.m4a$/);
      const path = join(voiceDir, file);
      expect(existsSync(path), file).toBe(true);
      expect(statSync(path).size).toBeGreaterThan(1000);
    }
  });

  it('ships no orphaned clips and every clip is referenced by a line', () => {
    const files = readdirSync(voiceDir).filter((name) => name.endsWith('.m4a')).sort();
    expect(files).toEqual([...new Set(Object.values(GAFFER_VOICE_CLIPS))].sort());
  });
});
