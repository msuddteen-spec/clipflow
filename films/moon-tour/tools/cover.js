// usage: node cover.js plate.png out.png   -> 1080x1920 cover (plate: LENS=6.8,0.05 node shot.js dir 1 57.98)
const { chromium } = require('playwright'), path = require('path');
(async () => { const [pl, out] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(__dirname, 'cover.html') + '?p=' + encodeURIComponent('file://' + path.resolve(pl))); await p.evaluate(() => document.fonts.ready); await p.waitForFunction('p.complete && p.naturalWidth');
  console.log(await p.evaluate(() => [...document.querySelectorAll('.l')].map(e => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return [e.id, Math.round(q.left), Math.round(q.right), Math.round(q.top), Math.round(q.bottom)].join(' '); }).join(' | ')));
  await p.screenshot({ path: out }); await b.close(); })();
