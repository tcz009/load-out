// Keeps saved people as small files in one folder. Same machine only, small lists of choices only.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { join } from 'node:path';
export const FOLDER = fileURLToPath(new URL('./saved/', import.meta.url));
export const fileName = (name) => `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'person'}.json`;
/** Only plain short words go in a file, whatever is sent. */
export const clean = (raw) => { if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.name !== 'string') throw new Error('not a person'); return Object.fromEntries(Object.entries(raw).filter(([k, v]) => /^[a-zA-Z]{1,20}$/.test(k) && (v === 1 || (typeof v === 'string' && v.length <= 40))).slice(0, 40)); };
export const saver = (folder = FOLDER) => ({ name: 'crew-builder-saver', configureServer(server) {
  server.middlewares.use('/saved-people', (req, res) => {
    const send = (code, body) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); }, own = !req.headers.origin || new URL(req.headers.origin).host === req.headers.host;
    if (!own) return send(403, { error: 'other site' });
    if (req.method === 'GET') { mkdirSync(folder, { recursive: true }); return send(200, readdirSync(folder).filter((f) => f.endsWith('.json')).sort().flatMap((f) => { try { return [JSON.parse(readFileSync(join(folder, f), 'utf8'))]; } catch { return []; } })); }
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] ?? '')) return send(405, { error: 'no' });
    let text = ''; req.setEncoding('utf8'); req.on('data', (d) => { text += d; if (text.length > 4000) { send(413, { error: 'too long' }); req.destroy(); } });
    req.on('end', () => { if (res.writableEnded) return; try { const person = clean(JSON.parse(text)); mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, fileName(person.name)), `${JSON.stringify(person, null, 1)}\n`); send(200, { saved: person.name }); } catch { send(400, { error: 'not a person' }); } });
  });
} });
