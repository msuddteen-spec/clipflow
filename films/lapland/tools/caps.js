// Kanit captions, shaped by Chromium.  usage: node caps.js out.bin
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const SILVER = [[.95, .97, 1], [.76, .82, .93], [1, .88, .64]], GOLD = [[1, .90, .68], [.86, .68, .40], [1, .93, .78]], L = [];
const C = (text, y, a, b, o = {}) => L.push({ text, y, x: 0, t: [a, b], size: 60, weight: 400, rev: 1.1, exit: .7, glow: .35, pal: SILVER, ...o });
const two = (y, a, b, t1, t2, s = 66) => { C(t1, y, a, b, { size: s, weight: 500 }); C(t2, y - 80, a + .15, b, { size: 44, weight: 400, pal: GOLD }); };
C('แลปแลนด์', -560, .5, 3.8, { size: 132, weight: 700, rev: 1.2, glow: .5 }); C('ฟินแลนด์', -676, .9, 3.8, { size: 54, weight: 300, pal: GOLD });
two(-590, 9.4, 13.7, 'หมู่บ้านซานตาคลอส', 'เมืองโรวาเนียมิ'); two(-590, 21.2, 25.8, 'ที่ทำการซานตาคลอส', 'เปิดมาตั้งแต่ ค.ศ. 1985'); two(-590, 28.9, 33.4, 'เส้นอาร์กติกเซอร์เคิล', '66°32′35″ เหนือ'); two(-590, 44.0, 48.4, 'ห้องหลังคากระจก', 'นอนดูแสงเหนือได้จากบนเตียง');
C('ราตรีสวัสดิ์ แลปแลนด์', -590, 55.4, 58.5, { size: 80, weight: 500, pal: GOLD, rev: 1.4, glow: .6 });
(async () => {
  const fd = path.resolve(process.env.KANIT || __dirname + '/../../the-last-moon/web/fonts'), b = await chromium.launch(), p = await b.newPage(); let css = '';
  for (const w of [300, 400, 500, 700]) for (const [s, r] of [['thai', 'U+0E01-0E5B,U+200C-200D,U+25CC'], ['latin', 'U+0000-00FF,U+2000-206F,U+2032-2033']]) { const f = `${fd}/kanit-${s}-${w}-normal.woff2`; css += `@font-face{font-family:Kanit;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')});unicode-range:${r}}`; }
  await p.setContent(`<style>${css}</style><body>`); const out = [], u = Buffer.alloc(4); u.writeUInt32LE(L.length); out.push(u);
  for (const l of L) {
    const r = await p.evaluate(async L => {
      for (const s of [L.text]) await document.fonts.load(`${L.weight} 60px Kanit`, s); if (!document.fonts.check(`${L.weight} 60px Kanit`, L.text)) throw Error('Kanit missing');
      const m = 46, S = 1.25, cv = document.createElement('canvas'), c = cv.getContext('2d'), font = () => { c.font = `${L.weight} ${L.size * S}px Kanit`; }; font(); const w = c.measureText(L.text).width / S, W = Math.ceil(w + m * 2), H = Math.ceil(L.size * 1.9 + m); cv.width = Math.ceil(W * S); cv.height = Math.ceil(H * S); font(); c.textBaseline = 'middle'; const x = m * S, y = cv.height / 2 + L.size * S * .06;
      c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'lighter'; const g = (k, s) => { c.shadowColor = k; c.shadowBlur = s * S; c.fillStyle = k; c.fillText(L.text, x, y); }; g('#0f0', 18); g('#00f', 26); g('#00f', 12); c.shadowBlur = 0; c.shadowColor = 'transparent'; c.fillStyle = '#f00'; c.fillText(L.text, x, y);
      const d = c.getImageData(0, 0, cv.width, cv.height).data, o = new Uint8Array(cv.width * cv.height * 3); for (let i = 0; i < cv.width * cv.height; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = d[i * 4 + j]; let s = ''; for (let i = 0; i < o.length; i += 30000) s += String.fromCharCode(...o.subarray(i, i + 30000)); return { W, H, tw: cv.width, th: cv.height, px: btoa(s) };
    }, l);
    if (r.W - 92 > 960) throw Error('too wide: ' + l.text); out.push(Buffer.from(new Float32Array([l.x, l.y, r.W, r.H, ...l.t, l.rev, l.exit, ...l.pal[0], ...l.pal[1], ...l.pal[2], l.glow, r.tw, r.th]).buffer), Buffer.from(r.px, 'base64')); console.log(l.text, r.W, r.H, l.t.join('-'));
  }
  fs.writeFileSync(process.argv[2], Buffer.concat(out)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
