import { describe, expect, test } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { HELP_VIDEOS, helpVideoLibraryHtml, helpVideoUrl } from '../src/ui/help-videos';

describe('video help catalogue', () => {
  test('contains only unique final films with valid MP4s and posters', () => {
    expect(HELP_VIDEOS.filter(v => v.kind === 'guide')).toHaveLength(7);
    expect(HELP_VIDEOS.filter(v => v.kind === 'preview')).toHaveLength(6);
    expect(new Set(HELP_VIDEOS.map(v => v.id)).size).toBe(HELP_VIDEOS.length);
    for (const video of HELP_VIDEOS) {
      expect(video.id).toMatch(/^[a-z0-9-]+$/);
      const mp4 = new URL('../public/help-videos/' + video.id + '.mp4', import.meta.url);
      const poster = new URL('../public/help-videos/' + video.id + '.webp', import.meta.url);
      expect(statSync(mp4).size).toBeGreaterThan(100_000);
      expect(readFileSync(mp4).subarray(4,8).toString()).toBe('ftyp');
      expect(readFileSync(poster).subarray(8,12).toString()).toBe('WEBP');
      expect(helpVideoUrl(video.id, 'mp4')).toContain('help-videos/' + video.id + '.mp4');
    }
    const html = helpVideoLibraryHtml();
    expect(html).not.toMatch(/<video|<img[^>]*\ssrc=/);
    expect(html).toContain('Showcase &amp; future concepts');
  });
});
