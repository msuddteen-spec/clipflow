// usage: node shot.js outdir scale t1 t2 ...   -> frames as png (contact checks)
// LENS=fov,dy: a clean plate through the long lens (cover art)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..'), mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
(async () => {
  const [out, sc, ...ts] = process.argv.slice(2), S = +sc; fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('console', m => { if (/error|warn/i.test(m.type())) console.log(m.type(), m.text().slice(0, 900)); }); p.on('pageerror', e => console.log('PAGEERR', e.stack.slice(0, 600)));
  await p.goto(`http://localhost:${srv.address().port}/moon-tour/web/render.html`); await p.waitForFunction('window.ready', null, { timeout: 170000 });
  for (const t of ts) { const r = await p.evaluate(async ([t, S, L]) => { const w = 1080 * S, h = 1920 * S, o = L ? { clean: true, look: film.longLens(...L) } : {}; film.frame(t, w, h, o); const a = performance.now(); film.frame(t, w, h, o); const g = film.r.getContext(), px = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const ms = performance.now() - a; const c = document.createElement('canvas'); c.width = w; c.height = h; film.frame(t, w, h, o); c.getContext('2d').drawImage(film.r.domElement, 0, 0); return [c.toDataURL('image/png'), ms, film.r.info.render.triangles]; }, [+t, S, process.env.LENS && process.env.LENS.split(',').map(Number)]); fs.writeFileSync(`${out}/${t}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log(t, Math.round(r[1]) + 'ms', r[2]); }
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
