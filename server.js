'use strict';
/* Сервер игры «Мохнолапы»: отдаёт файлы и соединяет игроков. Комнаты живут в памяти, на диск ничего не пишется. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), net = require('net'), { WebSocketServer } = require('ws');
const PORT = +process.env.PORT || 8080, DIR = path.join(__dirname, 'game');
const MAX = 8, MANUAL = 10, LAST = 40, NEAR = 25, TOTAL = 64;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
/* только заранее прочитанные файлы: по адресу нельзя выйти из папки */
const FILES = new Map(fs.readdirSync(DIR).filter(n => TYPES[path.extname(n)]).map(n => { const b = fs.readFileSync(path.join(DIR, n)); return ['/' + n, { b, t: TYPES[path.extname(n)], e: '"' + sha(b).slice(0, 20) + '"' }]; }));
FILES.set('/', FILES.get('/index.html'));
/* отпечаток ключа владельца; самого ключа на сервере нет */
const ADMIN = /MH\.ADMIN = '([0-9a-f]{64})'/.exec(FILES.get('/config.js').b.toString())[1];
const isKey = k => crypto.timingSafeEqual(Buffer.from(sha('mohnolapy:' + k)), Buffer.from(ADMIN));

const rooms = new Map(), all = new Set();
const end = (res, code, text = '', type = 'text/plain; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(text); };
/* домашний интернет: последний адрес в X-Forwarded-For ставит сам вход кластера, подделать его нельзя. Внутренние адреса не годятся: они у всех одинаковые */
const home = req => { const a = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim().replace(/^::ffff:/i, '').toLowerCase(); if (net.isIPv4(a)) return /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(a) ? '' : a; if (!net.isIPv6(a) || !/^[23]/.test(a)) return ''; const [l, r] = a.split('::'), h = l.split(':'); if (r !== undefined) { const q = r ? r.split(':') : []; while (h.length + q.length < 8) h.push('0'); h.push(...q); } return h.slice(0, 4).map(x => parseInt(x, 16).toString(16)).join(':'); };
let tries = 0; setInterval(() => { tries = 0; }, 60000).unref();
const server = http.createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/owner' && req.method === 'POST') {
    /* владелец со своего компьютера выдаёт права шлему по номеру с панели */
    if (++tries > 20) return end(res, 429); let s = ''; req.on('data', d => { s += d; if (s.length > 200) req.destroy(); }); req.on('end', () => { const [k, n] = s.split(' '); if (!isKey(k || '')) return end(res, 403); if (n === '*') { /* без номера: только если из того же дома в игре ровно один шлем */ const h = home(req), l = [...all].filter(x => h && x.home === h); if (l.length !== 1) return end(res, 409, (h ? 'home' : 'nohome') + ' ' + l.length + ' ' + all.size); send(l[0], 'O' + k); return end(res, 200, 'ok'); } const c = [...all].find(x => x.num === n); if (!c) return end(res, 404); send(c, 'O' + k); end(res, 200, 'ok'); }); return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(res, 405);
  if (p === '/servers') { const n = Array(LAST + 1).fill(0); for (const [k, r] of rooms) if (k[0] !== 'd') n[parseInt(k)] += r.length; return end(res, 200, JSON.stringify(n), 'application/json'); }
  const f = FILES.get(p); if (!f) return end(res, 404);
  const h = { 'Content-Type': f.t, 'Cache-Control': 'no-cache', ETag: f.e, 'X-Content-Type-Options': 'nosniff' };
  if (req.headers['if-none-match'] === f.e) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, Object.assign(h, { 'Content-Length': f.b.length })); res.end(req.method === 'HEAD' ? undefined : f.b);
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 });
const ROOM = /^([0-4]|d[0-9]{4})-((?:lobby|hunt|rand|water|walk|race)-(?:lobby|island|mine|school|back|castle|water))$/;
/* drop: устаревшее положение или голос можно пропустить, если связь не успевает */
function send(c, s, drop) { const q = c.ws.bufferedAmount; if (drop && q > 20000) return; if (q > 5e5) return c.ws.terminate(); if (c.ws.readyState === 1) c.ws.send(s); }
const others = (r, me, s, drop) => { for (const x of r) if (x !== me) send(x, s, drop); };
function enter(r, me, name) { let i = 1; while (r.some(x => x.id === i)) i++; me.id = i; send(me, 'I' + i + ':' + name.split('-')[0] + ':' + r.map(x => x.id + (x.adm ? '*' : '')).join(',')); send(me, 'N' + me.num); for (const x of r) send(x, 'J' + i); r.push(me); rooms.set(name, r); }
function pick(code, tail, fresh, me) {
  if (code[0] === 'd') {
    const mine = [...rooms].filter(([k, r]) => k.startsWith(code + '-') && r.length), name = code + '-' + tail, r = rooms.get(name) || [];
    if (r.length >= 2 || fresh && mine.reduce((a, x) => a + x[1].length, 0) >= 2) return null;
    enter(r, me, name); if (fresh && mine.length && mine[0][0] !== name) send(me, 'G' + mine[0][0].slice(6)); return [name, r];
  }
  let from = +code, to = MANUAL;
  if (!from) { from = MANUAL + 1; to = LAST; let best = NEAR + 1; for (let n = MANUAL + 1; n <= LAST; n++) { const q = rooms.get(n + '-' + tail); if (!q || !q.length || q.length >= MAX) continue; const d = Math.abs((q.reduce((a, x) => a + x.skill, 0) / q.length | 0) - me.skill); if (d < best) { best = d; from = to = n; } } if (best > NEAR) for (let n = MANUAL + 1; n <= LAST; n++) if (!rooms.has(n + '-' + tail)) { from = n; break; } }
  for (let n = from; n <= to; n++) { const name = n + '-' + tail, r = rooms.get(name) || []; if (r.length < MAX) { enter(r, me, name); return [name, r]; } } return null;
}
server.on('upgrade', (req, sock, head) => {
  sock.on('error', () => { }); let u, m, same = false; try { u = new URL(req.url, 'http://x'); m = ROOM.exec(u.searchParams.get('room') || ''); same = new URL(req.headers.origin).host === req.headers.host; } catch (e) { }
  if (!m || !same || u.pathname !== '/net' || all.size >= TOTAL) { sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return; }
  wss.handleUpgrade(req, sock, head, ws => {
    const sk = parseInt(u.searchParams.get('skill')), me = { ws, id: 0, adm: false, alive: true, num: '', home: home(req), skill: Math.max(0, Math.min(100, Number.isFinite(sk) ? sk : 30)) };
    do me.num = String(crypto.randomInt(1000, 10000)); while ([...all].some(x => x.num === me.num));
    ws.on('error', () => { }); const at = pick(m[1], m[2], u.searchParams.get('new') === '1', me); if (!at) { ws.send('F'); ws.close(); return; } all.add(me); const [name, room] = at; let t0 = Date.now(), cnt = 0;
    ws.on('pong', () => { me.alive = true; });
    ws.on('message', (b, bin) => {
      if (bin) return ws.terminate(); const now = Date.now(); if (now - t0 > 1000) { t0 = now; cnt = 0; } if (++cnt > 120) return; const s = b.toString(); if (s.length < 2) return; const d = s.slice(1);
      switch (s[0]) {
        case 'S': others(room, me, 'S' + me.id + ':' + d, true); break;
        case 'V': if (s.length < 1500) others(room, me, 'V' + me.id + ':' + d, true); break;
        case 'E': others(room, me, 'E' + me.id + ':0:' + d); break;
        case 'A': if (me.adm) others(room, me, 'E' + me.id + ':1:' + d); break;
        case 'P': { const i = d.indexOf(':'), x = i > 0 && room.find(q => q.id === +d.slice(0, i)); if (x) send(x, 'P' + me.id + ':' + (me.adm ? 1 : 0) + ':' + d.slice(i + 1)); break; }
        case 'K': if (!me.adm && isKey(d)) { me.adm = true; others(room, me, 'K' + me.id); } break;
      }
    });
    ws.on('close', () => { all.delete(me); const i = room.indexOf(me); if (i >= 0) room.splice(i, 1); if (!room.length) rooms.delete(name); others(room, me, 'L' + me.id); });
  });
});
setInterval(() => { for (const c of all) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; c.ws.ping(); } }, 20000).unref();
process.on('SIGTERM', () => process.exit(0));
server.listen(PORT, () => console.log('Mohnolapy: port ' + PORT));
