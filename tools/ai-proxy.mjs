// Local Claude proxy for the V4.1 demo (runs on the presenter's PC, next to Metro).
// The Android emulator reaches it at http://10.0.2.2:8787. The app never holds the key: this script reads it from
// the same file the Unity build uses (output/unity/Lumispark/UserSettings/claude_api_key.txt) or ANTHROPIC_API_KEY.
// POST /v1/messages  -> forwarded to api.anthropic.com with the key and the headers the Unity client uses.
// GET  /health       -> {ok, model} so the app can show whether AI is on.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const settings = path.resolve(here, '../../output/unity/Lumispark/UserSettings');
const read = (f) => { try { return fs.readFileSync(path.join(settings, f), 'utf8').trim(); } catch { return ''; } };
const KEY = process.env.ANTHROPIC_API_KEY || read('claude_api_key.txt');
const MODEL = read('claude_model.txt') || 'claude-haiku-5-5';
const PORT = Number(process.env.AI_PROXY_PORT || 8787);

if (!KEY) console.warn('[ai-proxy] no key found: the app will use its scripted lines.');

http.createServer(async (req, res) => {
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: !!KEY, model: MODEL });
  if (req.method !== 'POST' || req.url !== '/v1/messages') return send(404, { error: 'not found' });
  if (!KEY) return send(503, { error: { type: 'no_key', message: 'proxy has no key' } });
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 200_000) return send(413, { error: 'too large' }); }
  let j; try { j = JSON.parse(body); } catch { return send(400, { error: 'bad json' }); }
  j.model = MODEL;                                  // the PC decides the model, not the app
  j.max_tokens = Math.min(Number(j.max_tokens) || 1024, 4000);
  const t0 = Date.now();
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2026-10-21' },
      body: JSON.stringify(j),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await r.text();
    console.log(`[ai-proxy] ${MODEL} HTTP ${r.status} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(text);
  } catch (e) {
    console.warn('[ai-proxy] failed:', e.message);
    send(502, { error: { type: 'proxy', message: e.message } });
  }
}).listen(PORT, () => console.log(`[ai-proxy] listening on ${PORT}, model ${MODEL}, key ${KEY ? 'found' : 'MISSING'}`));
