/**
 * Generated fallback artwork for image slots that have no shipped file yet (or
 * whose file failed to load). The placeholder is deliberately labelled so it can
 * never be mistaken for finished art. It is a data-URI SVG, so it works offline
 * and needs no network round trip.
 */
import type { AssetEntry } from './types';

type PlaceholderEntry = Pick<AssetEntry, 'id' | 'displayName' | 'aspect' | 'category'>;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseAspect(aspect: string | undefined): [number, number] {
  const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect ?? '');
  if (!match) return [16, 9];
  const w = Number(match[1]);
  const h = Number(match[2]);
  return w > 0 && h > 0 ? [w, h] : [16, 9];
}

function wrap(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** Build the deterministic, clearly-labelled SVG for an image slot. */
export function createPlaceholderSvg(entry: PlaceholderEntry): string {
  const [aw, ah] = parseAspect(entry.aspect);
  let width = 1200;
  let height = Math.round(1200 * (ah / aw));
  if (width < height) {
    height = 1200;
    width = Math.round(1200 * (aw / ah));
  }
  height = Math.max(360, height);
  width = Math.max(360, width);
  const min = Math.min(width, height);
  const titleSize = Math.round(Math.min(58, Math.max(28, min * 0.075)));
  const small = Math.round(Math.min(24, Math.max(13, min * 0.027)));
  const finish = Math.round(Math.min(22, Math.max(12, min * 0.024)));
  const idText = escapeXml(entry.id);
  const titleLines = wrap(entry.displayName, Math.max(16, Math.floor((width - 120) / (titleSize * 0.56))));
  const titleLead = titleSize * 1.14;
  const centreY = height * 0.5;
  const titleStart = centreY - ((titleLines.length - 1) * titleLead) / 2 + titleSize * 0.12;
  const titleSvg = titleLines
    .map((line, i) => `<text x="${width / 2}" y="${Math.round(titleStart + i * titleLead)}" text-anchor="middle" font-size="${titleSize}" font-weight="900" fill="#fff8e7">${escapeXml(line)}</text>`)
    .join('');
  const labelY = Math.min(height - finish * 3.2, titleStart + (titleLines.length - 1) * titleLead + titleSize * 1.15);
  const idY = Math.min(height - finish * 2.15, labelY + small * 1.9);
  const footerY = height - finish * 0.95;
  const stripe = Math.max(24, Math.round(min / 14));

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Placeholder artwork for ${titleLines.join(' ')}">`,
    `<title>${escapeXml(entry.displayName)} — artwork slot placeholder</title>`,
    '<defs>',
    '<pattern id="lo-ph-stripes" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">',
    `<rect width="${stripe}" height="72" fill="#1a7bff" opacity="0.28"/>`,
    '</pattern>',
    '<linearGradient id="lo-ph-fade" x1="0" y1="0" x2="0" y2="1">',
    '<stop offset="0" stop-color="#0b1e4d"/><stop offset="1" stop-color="#061334"/>',
    '</linearGradient>',
    '</defs>',
    `<rect width="${width}" height="${height}" fill="url(#lo-ph-fade)"/>`,
    `<rect width="${width}" height="${height}" fill="url(#lo-ph-stripes)"/>`,
    `<rect x="14" y="14" width="${width - 28}" height="${height - 28}" rx="${Math.round(min * 0.035)}" fill="none" stroke="#ffd43b" stroke-width="6" stroke-dasharray="22 14"/>`,
    `<rect x="${Math.round(width * 0.05)}" y="${Math.round(height * 0.055)}" width="${Math.round(Math.min(width * 0.58, 24 + small * 23))}" height="${Math.round(small * 1.9)}" rx="${Math.round(small)}" fill="#ff8a22"/>`,
    `<text x="${Math.round(width * 0.05 + small * 0.8)}" y="${Math.round(height * 0.055 + small * 1.32)}" font-family="Arial, Helvetica, sans-serif" font-size="${small}" font-weight="800" letter-spacing="${Math.max(1, small * 0.1)}" fill="#0b1e4d">LOAD OUT · ARTWORK SLOT</text>`,
    titleSvg,
    `<text x="${width / 2}" y="${Math.round(labelY)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${small}" font-weight="800" letter-spacing="${Math.max(1, small * 0.12)}" fill="#ffd43b">PLACEHOLDER — ARTWORK NOT YET SUPPLIED</text>`,
    `<text x="${width / 2}" y="${Math.round(idY)}" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${Math.max(12, Math.round(small * 0.82))}" fill="#bfe6ff">${idText}</text>`,
    `<text x="${width / 2}" y="${Math.round(footerY)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${finish}" font-weight="700" fill="#fff8e7" opacity="0.82">READY AS A FALLBACK · REPLACE VIA docs/ARTWORK-REPLACEMENT-GUIDE.md</text>`,
    '</svg>',
  ].join('');
}

/** Data URI form, safe for `<img src>`, CSS `url()` and canvas. */
export function createPlaceholderDataUri(entry: PlaceholderEntry): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(createPlaceholderSvg(entry))}`;
}
