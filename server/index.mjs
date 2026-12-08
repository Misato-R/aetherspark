// Aetherspark local server (runs on the presenter's PC; the Android emulator reaches it at http://10.0.2.2:8787).
// No dependencies: Node 22.13+ (built-in node:sqlite). Data lives in server/data/aetherspark.db (git-ignored).
//
//   POST /v1/messages                Claude proxy (the app never holds a key; see README)
//   GET  /health                     {ok, ai, model}
//   POST /api/register               {email, password, nickname} -> {token, user}
//   POST /api/login                  {email, password}           -> {token, user}
//   GET  /api/me                                                 -> {user}
//   PUT  /api/state                  {progress, pub}             cloud save; `pub` is what friends may see
//   GET  /api/state                                              -> {progress, pub, at}
//   GET  /api/friends                                            -> [{id, nickname, code, pub, at}]
//   POST /api/friends                {code}                      add a friend by their friend code (both ways)
//   POST /api/friends/:id/cheer      {companion}                 send a cheer to a friend's companion
//   POST /api/friends/:id/visit                                  visit their island -> {pub}; they are told
//   POST /api/friends/:id/gift       {item: wood|stone}          give one material (once a day per friend)
//   GET  /api/inbox                                              -> unread cheers / visits / gifts, marks them read
//
// Privacy: memories, the behaviour log and chat never leave the phone. Only progress (companions, Spark, materials,
// bond) and a small public card are stored here.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || process.env.AI_PROXY_PORT || 8787);

// ---- AI key (never sent to the app) ----
const settings = path.resolve(here, '../../output/unity/Lumispark/UserSettings');
const readSetting = (f) => { try { return fs.readFileSync(path.join(settings, f), 'utf8').trim(); } catch { return ''; } };
const KEY = process.env.ANTHROPIC_API_KEY || readSetting('claude_api_key.txt');
const MODEL = process.env.CLAUDE_MODEL || readSetting('claude_model.txt') || 'claude-haiku-5-5';

// Deployment switches (all off by default, so local development behaves as before):
//   AI_REQUIRE_AUTH=1  /v1/messages needs a signed-in user's Bearer token
//   DATA_DIR=/data     where aetherspark.db lives (default server/data)
const AI_REQUIRE_AUTH = process.env.AI_REQUIRE_AUTH === '1';
// AI budget (protects the API bill when many people install the app). When a limit is hit the server answers 429
// and the app falls back to the companion's scripted lines, so nothing breaks.
const envNum = (k, d) => (Number(process.env[k]) > 0 ? Number(process.env[k]) : d);
const AI_USER_10MIN = envNum('AI_USER_10MIN', 15);    // per signed-in user, rolling 10 minutes
const AI_USER_DAY = envNum('AI_USER_DAY', 80);        // per signed-in user, per UTC day (kept in the database)
const AI_GLOBAL_DAY = envNum('AI_GLOBAL_DAY', 2000);  // all users together, per UTC day (kept in the database)
const AI_MAX_TOKENS = envNum('AI_MAX_TOKENS', 2000);  // cap on each reply (meal ideas ask for 2000)
const AI_MAX_BODY = envNum('AI_MAX_BODY', 60_000);    // cap on each request (characters)
const REGISTER_DAY = envNum('REGISTER_DAY', 300);     // new accounts per UTC day, all IPs together
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(here, 'data'));

// ---- database ----
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'aetherspark.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, nickname TEXT NOT NULL, salt TEXT, hash TEXT,
    code TEXT UNIQUE NOT NULL, demo INTEGER DEFAULT 0, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS tokens (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS state (user_id INTEGER PRIMARY KEY, progress TEXT, pub TEXT, at INTEGER);
  CREATE TABLE IF NOT EXISTS friends (a INTEGER, b INTEGER, at INTEGER, PRIMARY KEY (a, b));
  CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, to_id INTEGER, from_id INTEGER, kind TEXT, payload TEXT, at INTEGER, seen INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS ai_usage (day TEXT NOT NULL, user_id INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, user_id));
`);

const now = () => Date.now();
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const newCode = () => { for (;;) { const c = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, '').slice(0, 6).toUpperCase(); if (c.length === 6 && !db.prepare('SELECT 1 FROM users WHERE code=?').get(c)) return c; } };
const userOut = (u) => ({ id: u.id, nickname: u.nickname, email: u.email, code: u.code });
const issue = (uid) => { const t = crypto.randomBytes(24).toString('base64url'); db.prepare('INSERT INTO tokens VALUES (?,?,?)').run(t, uid, now()); return t; };
const linkFriends = (a, b) => { const st = db.prepare('INSERT OR IGNORE INTO friends VALUES (?,?,?)'); st.run(a, b, now()); st.run(b, a, now()); };
const pushEvent = (to, from, kind, payload = {}) => db.prepare('INSERT INTO events (to_id, from_id, kind, payload, at) VALUES (?,?,?,?,?)').run(to, from, kind, JSON.stringify(payload), now());

// ---- demo friends (clearly marked; they answer cheers so a single-phone demo shows the loop) ----
const DEMO = [
  { nickname: '小林（示例）', code: 'DEMO01', pub: { active: 'van', guardian: 'dina', evolved: false, companions: ['lumi', 'van'], lvl: 3, today: 14, week: 96, sparks: 230, mats: { wood: 4, stone: 2 }, houses: 1, line: ['今天也一起走走吧。', 'Let us walk a bit today too.'] } },
  { nickname: 'Alex (demo)', code: 'DEMO02', pub: { active: 'dina', guardian: 'kiri', evolved: true, companions: ['lumi', 'dina', 'kiri'], lvl: 4, today: 0, week: 52, sparks: 120, mats: { wood: 7, stone: 5 }, houses: 2, line: ['Dina 又睡着了。', 'Dina fell asleep again.'] } },
];
for (const d of DEMO) {
  let u = db.prepare('SELECT * FROM users WHERE code=?').get(d.code);
  if (!u) { db.prepare('INSERT INTO users (nickname, code, demo, created) VALUES (?,?,1,?)').run(d.nickname, d.code, now()); u = db.prepare('SELECT * FROM users WHERE code=?').get(d.code); }
  db.prepare('INSERT OR REPLACE INTO state VALUES (?,?,?,?)').run(u.id, '{}', JSON.stringify(d.pub), now());
}
const isDemo = (id) => !!db.prepare('SELECT demo FROM users WHERE id=?').get(id)?.demo;

// ---- http ----
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
async function body(req, max = 300_000) {
  let b = '';
  for await (const c of req) { b += c; if (b.length > max) throw Object.assign(new Error('too large'), { code: 413 }); }
  try { return b ? JSON.parse(b) : {}; } catch { throw Object.assign(new Error('bad json'), { code: 400 }); }
}
function auth(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const row = t && db.prepare('SELECT u.* FROM tokens k JOIN users u ON u.id=k.user_id WHERE k.token=?').get(t);
  if (!row) throw Object.assign(new Error('sign in first'), { code: 401 });
  return row;
}
// ---- in-memory rate limits (reset when the server restarts) ----
const hits = new Map(); // key -> timestamps
function limit(key, max, windowMs) {
  const t = now(), arr = (hits.get(key) || []).filter((x) => t - x < windowMs);
  if (arr.length >= max) { hits.set(key, arr); throw Object.assign(new Error('too many requests, try again later'), { code: 429 }); }
  arr.push(t); hits.set(key, arr);
}
setInterval(() => { const t = now(); for (const [k, a] of hits) if (!a.some((x) => t - x < 86_400_000)) hits.delete(k); }, 600_000).unref();
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
const authLimit = (req) => limit(`auth:${clientIp(req)}`, 20, 3_600_000); // register + login: 20 per hour per IP

const friendOf = (me, id) => {
  if (!db.prepare('SELECT 1 FROM friends WHERE a=? AND b=?').get(me.id, id)) throw Object.assign(new Error('not a friend'), { code: 404 });
  return db.prepare('SELECT * FROM users WHERE id=?').get(id);
};

async function ai(req, res) {
  if (!KEY) return send(res, 503, { error: { type: 'no_key', message: 'server has no key' } });
  const uid = AI_REQUIRE_AUTH ? auth(req).id : 0; // 401 without a valid token
  const j = await body(req, AI_MAX_BODY);
  if (AI_REQUIRE_AUTH) limit(`ai10m:${uid}`, AI_USER_10MIN, 600_000);
  const day = new Date().toISOString().slice(0, 10);
  const total = db.prepare('SELECT COALESCE(SUM(n),0) AS n FROM ai_usage WHERE day=?').get(day).n;
  if (total >= AI_GLOBAL_DAY) return send(res, 429, { error: { type: 'daily_budget', message: 'AI is resting for today' } });
  const mine = db.prepare('SELECT n FROM ai_usage WHERE day=? AND user_id=?').get(day, uid)?.n ?? 0;
  if (AI_REQUIRE_AUTH && mine >= AI_USER_DAY) return send(res, 429, { error: { type: 'user_daily_limit', message: 'daily limit reached' } });
  db.prepare('INSERT INTO ai_usage (day, user_id, n) VALUES (?,?,1) ON CONFLICT(day, user_id) DO UPDATE SET n=n+1').run(day, uid);
  j.model = MODEL;
  j.max_tokens = Math.min(Number(j.max_tokens) || AI_MAX_TOKENS, AI_MAX_TOKENS);
  delete j.tools; delete j.mcp_servers; delete j.stream; // plain text replies only
  const t0 = now();
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2026-10-21' },
      body: JSON.stringify(j), signal: AbortSignal.timeout(30_000),
    });
    const text = await r.text();
    console.log(`[ai] ${MODEL} HTTP ${r.status} in ${((now() - t0) / 1000).toFixed(1)} s`);
    res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(text);
  } catch (e) { send(res, 502, { error: { type: 'proxy', message: e.message } }); }
}

const routes = [
  ['GET', /^\/health$/, () => ({ ok: true, ai: !!KEY, model: MODEL })],
  ['POST', /^\/api\/register$/, async (req) => {
    authLimit(req);
    limit('register:all', REGISTER_DAY, 86_400_000);
    const { email = '', password = '', nickname = '' } = await body(req);
    const e = String(email).trim().toLowerCase(), n = String(nickname).trim().slice(0, 16);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw Object.assign(new Error('email'), { code: 400 });
    if (String(password).length < 8) throw Object.assign(new Error('password'), { code: 400 });
    if (!n) throw Object.assign(new Error('nickname'), { code: 400 });
    if (db.prepare('SELECT 1 FROM users WHERE email=?').get(e)) throw Object.assign(new Error('taken'), { code: 409 });
    const salt = crypto.randomBytes(16).toString('hex');
    const r = db.prepare('INSERT INTO users (email, nickname, salt, hash, code, created) VALUES (?,?,?,?,?,?)').run(e, n, salt, hashPw(String(password), salt), newCode(), now());
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
    for (const d of DEMO) linkFriends(u.id, db.prepare('SELECT id FROM users WHERE code=?').get(d.code).id); // demo friends to start with
    return { token: issue(u.id), user: userOut(u) };
  }],
  ['POST', /^\/api\/login$/, async (req) => {
    authLimit(req);
    const { email = '', password = '' } = await body(req);
    const u = db.prepare('SELECT * FROM users WHERE email=?').get(String(email).trim().toLowerCase());
    if (!u || !u.salt || !crypto.timingSafeEqual(Buffer.from(u.hash, 'hex'), Buffer.from(hashPw(String(password), u.salt), 'hex'))) throw Object.assign(new Error('wrong'), { code: 401 });
    return { token: issue(u.id), user: userOut(u) };
  }],
  ['GET', /^\/api\/me$/, (req) => ({ user: userOut(auth(req)) })],
  ['PUT', /^\/api\/state$/, async (req) => {
    const me = auth(req); const { progress = {}, pub = {} } = await body(req);
    db.prepare('INSERT OR REPLACE INTO state VALUES (?,?,?,?)').run(me.id, JSON.stringify(progress), JSON.stringify(pub), now());
    return { ok: true };
  }],
  ['GET', /^\/api\/state$/, (req) => {
    const me = auth(req); const s = db.prepare('SELECT * FROM state WHERE user_id=?').get(me.id);
    return s ? { progress: JSON.parse(s.progress || '{}'), pub: JSON.parse(s.pub || '{}'), at: s.at } : { progress: null };
  }],
  ['GET', /^\/api\/friends$/, (req) => {
    const me = auth(req);
    return db.prepare('SELECT u.id, u.nickname, u.code, u.demo, s.pub, s.at FROM friends f JOIN users u ON u.id=f.b LEFT JOIN state s ON s.user_id=u.id WHERE f.a=? ORDER BY s.at DESC')
      .all(me.id).map((r) => ({ id: r.id, nickname: r.nickname, code: r.code, demo: !!r.demo, pub: JSON.parse(r.pub || '{}'), at: r.at }));
  }],
  ['POST', /^\/api\/friends$/, async (req) => {
    const me = auth(req); const { code = '' } = await body(req);
    const u = db.prepare('SELECT * FROM users WHERE code=?').get(String(code).trim().toUpperCase());
    if (!u || u.id === me.id) throw Object.assign(new Error('no such code'), { code: 404 });
    linkFriends(me.id, u.id);
    pushEvent(u.id, me.id, 'friend');
    return { ok: true, friend: { id: u.id, nickname: u.nickname } };
  }],
  ['POST', /^\/api\/friends\/(\d+)\/cheer$/, async (req, m) => {
    const me = auth(req); const f = friendOf(me, Number(m[1])); const { companion = '' } = await body(req);
    pushEvent(f.id, me.id, 'cheer', { companion });
    if (isDemo(f.id)) setTimeout(() => pushEvent(me.id, f.id, 'cheer', { back: true }), 4000); // demo friend cheers back
    return { ok: true };
  }],
  ['POST', /^\/api\/friends\/(\d+)\/visit$/, (req, m) => {
    const me = auth(req); const f = friendOf(me, Number(m[1]));
    pushEvent(f.id, me.id, 'visit');
    const s = db.prepare('SELECT pub FROM state WHERE user_id=?').get(f.id);
    return { nickname: f.nickname, pub: JSON.parse(s?.pub || '{}') };
  }],
  ['POST', /^\/api\/friends\/(\d+)\/gift$/, async (req, m) => {
    const me = auth(req); const f = friendOf(me, Number(m[1])); const { item = 'wood' } = await body(req);
    const day = new Date().toDateString();
    const last = db.prepare("SELECT at FROM events WHERE from_id=? AND to_id=? AND kind='gift' ORDER BY at DESC LIMIT 1").get(me.id, f.id);
    if (last && new Date(last.at).toDateString() === day) throw Object.assign(new Error('once a day'), { code: 429 });
    const it = item === 'stone' ? 'stone' : 'wood';
    pushEvent(f.id, me.id, 'gift', { item: it });
    if (isDemo(f.id)) setTimeout(() => pushEvent(me.id, f.id, 'gift', { item: it === 'wood' ? 'stone' : 'wood', back: true }), 5000); // demo friend returns the favour
    return { ok: true };
  }],
  ['GET', /^\/api\/inbox$/, (req) => {
    const me = auth(req);
    const rows = db.prepare('SELECT e.*, u.nickname FROM events e JOIN users u ON u.id=e.from_id WHERE e.to_id=? AND e.seen=0 ORDER BY e.at').all(me.id);
    if (rows.length) db.prepare('UPDATE events SET seen=1 WHERE to_id=? AND seen=0').run(me.id);
    return rows.map((r) => ({ id: r.id, kind: r.kind, from: r.nickname, fromId: r.from_id, at: r.at, ...JSON.parse(r.payload || '{}') }));
  }],
];

http.createServer(async (req, res) => {
  const url = (req.url || '').split('?')[0];
  try {
    if (req.method === 'POST' && url === '/v1/messages') return await ai(req, res);
    for (const [method, re, fn] of routes) {
      const m = url.match(re);
      if (m && req.method === method) return send(res, 200, await fn(req, m));
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, e.code && Number.isInteger(e.code) ? e.code : 500, { error: e.message });
  }
}).listen(PORT, () => console.log(`[server] http://localhost:${PORT}  ai: ${KEY ? MODEL : 'no key (scripted lines)'}${AI_REQUIRE_AUTH ? ' (sign-in required)' : ''}  db: ${path.join(DATA_DIR, 'aetherspark.db')}`));
