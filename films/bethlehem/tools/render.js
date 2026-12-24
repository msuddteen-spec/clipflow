// Frame-exact offline render. node render.js out.mp4 fromFrame toFrame [w h fps samples]
// The page draws frame(t), reads the pixels back and posts them raw; ffmpeg encodes them in order.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const [out, a, b, w = 1080, h = 1920, fps = 60, smp = 4] = process.argv.slice(2).map((x, i) => i ? +x : x), W = path.join(__dirname, '../..');
const ty = { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
(async () => {
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out + '.part.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0; const t0 = Date.now();
  const s = http.createServer((q, r) => {
    if (q.method === 'POST') { const c = []; q.on('data', d => c.push(d)); q.on('end', () => { const buf = Buffer.concat(c); if (buf.length !== w * h * 4) { console.log('BAD FRAME', buf.length); process.exit(2); } n++; if (n % 60 === 0) console.log(`${n}/${b - a} ${((Date.now() - t0) / n).toFixed(0)}ms/f`); if (ff.stdin.write(buf)) r.end('ok'); else ff.stdin.once('drain', () => r.end('ok')); }); return; }
    const f = path.join(W, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(W) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': ty[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 400, height: 300 } });
  p.setDefaultTimeout(0); p.on('pageerror', e => { console.log('PAGE', e.message); process.exit(1); });
  await p.goto(`http://127.0.0.1:${s.address().port}/bethlehem/web/render.html?s=${smp}`); await p.waitForFunction(() => window.ready);
  await p.evaluate(async ({ a, b, w, h, fps }) => {
    const buf = new Uint8Array(w * h * 4), gl = film.r.getContext(); let last = null;
    for (let i = a; i < b; i++) { film.frame(i / fps, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); if (last) await last; last = fetch('/f', { method: 'POST', body: buf.slice() }).then(r => r.text()); }
    await last;
  }, { a, b, w, h, fps });
  await br.close(); s.close(); ff.stdin.end(); ff.on('close', c => { if (c || n !== b - a) { console.log('FAILED', c, n); process.exit(1); } fs.renameSync(out + '.part.mp4', out); console.log(`DONE ${out} ${n} frames ${((Date.now() - t0) / 1000).toFixed(0)}s`); });
})();
