// THE LAST MOON: assembles the sets on one deterministic timeline. frame(t) is a pure function of time.
import { THREE, W, H, V, Post, Captions, SILVER, GOLD, DIM, clamp, lerp, lin, ss, sm } from './core.js';
import { makeStars, makeDust } from './bodies.js';
import { lunar } from './set_lunar.js'; import { orbit } from './set_orbit.js'; import { dive, fuji } from './set_fuji.js'; import { zodiac, words, eye, cosmos } from './set_mind.js';
export const TOTAL = 114;
export const CHAPTERS = [[0, 'THE SILENCE'], [8, 'THE REVELATION'], [20, 'THE INVISIBLE FORCE'], [35, 'WHEN THE WORLD LOOKS UP'], [48, 'THE CELESTIAL OPPOSITION'], [62, 'LET GO'], [78, 'THE IMPOSSIBLE TRANSITION'], [92, 'THE FINAL SIGNATURE'], [102.6, 'CREDITS']];
const TEX = { moon: ['moon.webp', 1, 1], moon_n: ['moon_n.webp', 1, 1], terrain_h: ['terrain_h.png', 0, 0], terrain_n: ['terrain_n.webp', 0, 1], terrain_a: ['terrain_a.webp', 0, 1], detail_n: ['detail_n.webp', 0, 1, 1], fuji_h: ['fuji_h.png', 0, 0], fuji_n: ['fuji_n.webp', 0, 1], iris: ['iris.webp', 0, 1, 2], iris_h: ['iris_h.webp', 0, 1, 2], sky: ['sky.webp', 0, 1, 2], earth_d: ['earth_d.webp', 1, 1, 2], earth_l: ['earth_l.webp', 1, 1, 2], earth_c: ['earth_c.webp', 1, 1, 2], noise: ['noise.png', 0, 1, 1] };
export async function createFilm(canvas, { base = './', samples = 4, onProgress = () => {} } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.setClearColor(0, 0); r.info.autoReset = false;
  if (!r.getContext().getExtension('EXT_color_buffer_float') && !r.getContext().getExtension('EXT_color_buffer_half_float')) throw new Error('no HDR targets');
  const T = {}, names = Object.keys(TEX); let done = 0; const tick = () => onProgress(++done / (names.length + 2));
  const small = r.capabilities.maxTextureSize < 4096;
  await Promise.all([...names.map(async k => {
    const [f, flip, mip, wrap] = TEX[k], b = await (await fetch(base + 'assets/' + f)).blob(); const bmp = await createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(small ? { resizeWidth: 2048 } : {}) });
    const t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = !!mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = mip ? THREE.LinearFilter : THREE.NearestFilter; t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = wrap === 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (k === 'terrain_n' || k === 'moon') t.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; T[k] = t; tick();
  }), Promise.all([200, 300, 400, 500, 700].flatMap(w => ['thai', 'latin'].map(async s => { const f = new FontFace('Kanit', `url(${base}fonts/kanit-${s}-${w}-normal.woff2)`, { weight: String(w), unicodeRange: s === 'thai' ? 'U+0E01-0E5B,U+200C-200D,U+25CC' : 'U+0000-00FF,U+2000-206F,U+2122,U+2190-2193' }); await f.load(); document.fonts.add(f); }))).then(tick)]);
  const D = await (await fetch(base + 'assets/data.json')).json(); tick();
  const post = new Post(r, samples), stars = makeStars(T), cap = new Captions(), cam = new THREE.PerspectiveCamera(38, W / H, .1, 100), sc = new THREE.PerspectiveCamera(38, W / H, .1, 200);
  const sets = { lunar: lunar(T, D), orbit: orbit(T, D), dive: dive(T), fuji: fuji(T), zodiac: zodiac(T, D), words: words(T, D), eye: eye(T), cosmos: cosmos(T, D), credits: { scene: new THREE.Scene(), st: {}, update(t, c) { c.fov = 38; c.up.set(0, 1, 0); c.position.set(0, 0, 0); c.lookAt(1, .12 + (t - 102) * .004, .25); c.near = .1; c.far = 10; return {}; } } };
  const d1 = makeDust(300, .9, 9); d1.material.uniforms.size.value = .0011; d1.material.uniforms.focus.value = .16; d1.material.uniforms.drift.value.set(.006, .010, .004); sets.lunar.scene.add(d1);
  // [set, from, to]; overlapping spans dissolve into each other
  const cut = [['lunar', 0, 20.45], ['orbit', 20.0, 35.35], ['dive', 34.75, 37.35], ['fuji', 36.65, 48.45], ['zodiac', 48.0, 62.5], ['words', 61.6, 78.65], ['eye', 78.15, 84.25], ['cosmos', 83.65, 102.8], ['credits', 102.8, 999]];

  // ---- typography ----
  const C = (text, y, a, b, o = {}) => cap.add({ text, y, t: [a, b], size: 60, weight: 300, ...o });
  const cue = D.cues || {}; const q = (k, d) => cue[k] || d;
  let [a, b] = q('s1', [3.3, 7.5]); C('ในคืนที่โลกกำลังจะปิดฉาก', -500, a, b, { size: 64 }); C('อีกหนึ่งปี…', -604, a + .9, b, { size: 64, pal: GOLD });
  [a, b] = q('s2', [12.6, 18.4]); C('24 DECEMBER 2026', -512, 11.4, 18.5, { size: 74, weight: 200, track: .14, pal: GOLD }); C('พระจันทร์เต็มดวงครั้งสุดท้ายแห่งปี', -628, a, 18.6, { size: 56 }); C('SUPERMOON  ·  ใกล้โลกที่สุดในรอบเกือบ 9 ปี', -722, q('s2b', [15, 18.6])[0], 18.7, { size: 42, weight: 400 });
  // scene 3: live counter from the ephemeris
  C('ระยะห่าง โลก – ดวงจันทร์', 768, 21.9, 28.0, { size: 38, pal: DIM, drift: 0, grow: 0 });
  const km = C('406,435', 664, 22.0, 28.1, { size: 164, weight: 200, fixed: false, drift: 0, grow: 0, res: 1.1, rev: .9, max: 1000 }), kmu = C('กิโลเมตร', 560, 22.2, 28.0, { size: 36, pal: DIM, drift: 0, grow: 0 }), dt = C('11 DEC 2026', 492, 22.3, 28.0, { size: 46, weight: 300, track: .08, pal: GOLD, drift: 0, grow: 0, res: 1.1 });
  const td = C('แรงก่อกระแสน้ำ  ×1.00', -640, 23.6, 26.0, { size: 46, pal: GOLD, drift: 0, grow: 0, res: 1.1 }); C('เทียบกับวันที่ดวงจันทร์ไกลสุดของเดือน (แปรผันตาม 1/r³)', -712, 23.8, 26.0, { size: 32, pal: DIM, drift: 0, grow: 0 }); C('ขยายขนาดวัตถุและรูปน้ำขึ้นน้ำลงให้เห็นชัด  ·  ข้อมูลระยะ: NASA/JPL Horizons', -780, 23.0, 26.0, { size: 28, pal: DIM, drift: 0, grow: 0 });
  C('ขนาดที่มองเห็นจากโลก', 742, 29.0, 34.6, { size: 54 }); C('สัดส่วนจริงของขนาดเชิงมุม', 668, 29.3, 34.6, { size: 34, pal: DIM });
  for (const [x, p, d, k, m, s] of [[-250, DIM, '31 MAY 2026', '406,135 km', '29.41′', 0], [250, GOLD, '24 DEC 2026', '356,738 km', '33.49′', .25]]) { C(d, -352, 29.9 + s, 34.6, { x, size: 38, track: .04, pal: p, max: 460 }); C(m, -426, 30.1 + s, 34.6, { x, size: 78, weight: 200, pal: p, max: 460 }); C(k, -498, 30.3 + s, 34.6, { x, size: 36, pal: p, max: 460 }); }
  C('ใหญ่กว่า 13.8%   ·   พื้นที่สว่างมากกว่า 29.6%', -578, 31.0, 34.6, { size: 38, pal: GOLD }); [a, b] = q('s3', [31.2, 34.6]); C('ความงดงามที่ถูกกำหนดด้วยแรงโน้มถ่วง', -672, a, b, { size: 56 });
  C('เวลาที่ดวงจันทร์เต็มดวงพอดี', 742, 41.4, 46.0, { size: 46 }); C('ขณะนั้นทั้งสองเมืองเป็นช่วงเช้า  ·  ชมได้เต็มตาในค่ำคืน 24 ธันวาคม', 672, 41.8, 46.0, { size: 32, pal: DIM });
  [a, b] = q('s4', [42.0, 47.0]); C('ต่างสถานที่ ต่างเวลา', -672, a, b, { size: 58 }); C('แต่เรามองพระจันทร์ดวงเดียวกัน', -768, a + 1.6, b, { size: 58, pal: GOLD });
  C('CANCER × CAPRICORN', 742, 53.6, 60.6, { size: 76, weight: 200, track: .10, pal: GOLD }); C('โหราศาสตร์ตะวันตก (ระบบทรอปิคัล)', 660, 54.0, 60.6, { size: 34, pal: DIM });
  const mo = C('ดวงจันทร์ · ราศีกรกฎ 2°14′', 560, 54.6, 60.4, { size: 40, drift: 0, grow: 0 }), su = C('ดวงอาทิตย์ · ราศีมังกร 2°14′', -520, 54.9, 60.4, { size: 40, pal: GOLD, drift: 0, grow: 0 });
  const el = C('90°', 0, 52.4, 60.2, { x: 190, max: 380, size: 84, weight: 200, drift: 0, grow: 0, res: 1.1 });
  [a, b] = q('s5', [55.2, 60.8]); C('ความรู้สึกภายใน กับความสำเร็จภายนอก', -640, a, b, { size: 54 }); C('การตีความตามความเชื่อทางโหราศาสตร์ ไม่ใช่ข้อสรุปทางวิทยาศาสตร์', -730, 54.2, 60.9, { size: 32, pal: DIM });
  [a, b] = q('s6b', [73.4, 77.0]); C('บางสิ่งไม่จำเป็นต้องพาไปด้วย', -610, a, b, { size: 60, pal: GOLD }); C('ในปีถัดไป', -710, a + 1.5, b, { size: 60, pal: GOLD });
  [a, b] = q('s7a', [84.15, 87.9]); C('จักรวาลไม่ได้หยุดรอเรา', -520, a, b, { size: 64 }); [a, b] = q('s7b', [88.2, 93.2]); C('แต่เราเลือกได้', -500, a, b, { size: 64, pal: GOLD }); C('ว่าจะเริ่มต้นใหม่อย่างไร', -604, a + 1.9, b, { size: 64, pal: GOLD });
  [a, b] = q('s8', [95.8, 101.0]); C('ขอให้แสงสุดท้ายของปี', -470, a, b, { size: 64 }); C('นำทางสู่การเริ่มต้นครั้งใหม่', -574, a + 1.6, b, { size: 64, pal: GOLD });
  // end credits: exact wording
  for (const [i, s] of ['ดำเนินการสร้าง 9M', 'เรียบเรียง Chatgpt', 'ผลิต Claude'].entries()) C(s, 190 - i * 190, 103.6 + i * 1.7, 111.6, { size: 68, weight: 200, track: 0, pal: i % 2 ? SILVER : GOLD, rev: 1.9, exit: 1.4, drift: 6, grow: .8, glow: .5 });

  const p3 = new THREE.Vector3(), rayC = new THREE.Vector2(), rc = new THREE.Vector2(), gauss = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');
  const S = { par: { x: 0, y: 0 }, hit: null };
  function draw(name, t, rt) {
    const s = sets[name], w = rt.width, h = rt.height, px = h / 1920; const f = s.update(t, cam, S.par) || {}; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    s.scene.traverse(o => { const u = o.material && o.material.uniforms; if (u && u.px) u.px.value = px; });
    if (s.pre) s.pre(r, cam, w, h);
    r.setRenderTarget(rt); r.clear();
    if (name !== 'fuji' && name !== 'eye') {
      sc.fov = cam.fov; sc.aspect = cam.aspect; sc.quaternion.copy(cam.quaternion); sc.position.set(0, 0, 0); sc.updateProjectionMatrix(); sc.updateMatrixWorld(); stars.m.uniforms.px.value = px; stars.m.uniforms.time.value = t;
      let k = 1, sk = .55, rx = 0, ry = 0; if (name === 'lunar') { k = ss(1.2, 5, t) * lerp(.55, .85, ss(8, 11, t)); sk = .35 * ss(3, 6, t) + .25 * ss(9, 12, t); ry = 2.2; } else if (name === 'orbit') { k = .5; sk = .16; } else if (name === 'dive') { k = .8; sk = .3; } else if (name === 'zodiac') { k = lerp(.6, .42, ss(50, 54, t)); sk = .11; ry = 1; } else if (name === 'words') { k = .45; sk = .10 + .22 * ss(72, 76, t); ry = 1.4; } else if (name === 'cosmos') { k = lerp(.7, 1.05, ss(95, 99, t)); sk = lerp(.55, 1.5, ss(94, 100, t)); ry = -1.35 + t * .004; rx = .5; } else if (name === 'credits') { k = .35 * ss(102.8, 105, t) * (1 - ss(110.5, 113.2, t)); sk = .10 * ss(102.8, 105, t) * (1 - ss(110.5, 113.2, t)); }
      stars.grp.rotation.set(rx, ry, rx * .7); stars.m.uniforms.k.value = k; stars.sky.uniforms.k.value = sk; r.render(stars.scene, sc);
    }
    r.render(s.scene, cam); return f;
  }
  function project(o, rad) { o.getWorldPosition(p3); const d = p3.distanceTo(cam.position); p3.project(cam); return { x: p3.x * .5 + .5, y: p3.y * .5 + .5, z: p3.z, r: rad ? Math.tan(Math.asin(Math.min(.99, rad / d))) / Math.tan(cam.fov * Math.PI / 360) * .5 : 0 }; }
  function frame(t, w = W, h = H) {
    if (canvas.width !== w || canvas.height !== h) r.setSize(w, h, false); post.size(w, h); r.info.reset();
    const on = cut.filter(c => t >= c[1] && t < c[2]), A = on[0], B = on[1]; let f = {}, tex, dep; S.hit = null;
    const grab = n => { const s = sets[n]; if (s.moon && s.moon.visible) { const e = s.moon.matrixWorld.elements, R = Math.hypot(e[0], e[1], e[2]); return project(s.moon, R); } return n === 'eye' ? { x: .5, y: .5, z: 0, r: .2 } : null; };
    let light; f = draw(A[0], t, post.A); light = grab(A[0]); tex = post.A.texture; dep = post.A.depthTexture;
    if (B) { const f2 = draw(B[0], t, post.B), l2 = grab(B[0]), k = sm(B[1], A[2], t); const u = post.mMix.uniforms; u.a.value = post.A.texture; u.b.value = post.B.texture; u.n.value = T.noise; u.k.value = k; u.mode.value = B[0] === 'words' ? 1 : 0; post.pass(post.mMix, post.M); tex = post.M.texture; if (k > .5) { f = f2; light = l2 || light; dep = post.B.depthTexture; } }
    S.hit = light; rayC.set(light ? light.x : .5, light ? light.y : .5); const vis = light && light.z < 1 && Math.abs(light.x - .5) < 1.2 && Math.abs(light.y - .5) < 1.2;
    // ---- look ----
    const warm = ss(71.5, 76, t) * (1 - ss(77.6, 79, t)), rad = .22 * gauss(t, 9.1, .6) + .42 * gauss(t, 35.05, .34) + .12 * gauss(t, 37.0, .5) + .16 * gauss(t, 47.9, .3) + .22 * gauss(t, 77.9, .5) + .20 * gauss(t, 83.7, .5), flash = .55 * Math.exp(-Math.max(0, t - 10) * 2.6) * (t >= 10) + .5 * gauss(t, 86.05, .12) + .8 * gauss(t, 87.85, .14) + .55 * gauss(t, 90.05, .16);
    rc.set(.5, t > 34 && t < 40 ? .5 : rayC.y); if (!(vis)) rc.set(.5, .5); rc.x = clamp(rc.x, .2, .8); rc.y = clamp(rc.y, .2, .85);
    let rayK = 0; if (vis) { if (A[0] === 'fuji') rayK = .30; else if (A[0] === 'words') rayK = .55 + .6 * warm; else if (A[0] === 'cosmos') rayK = .22 * ss(94, 96, t); else if (A[0] === 'lunar') rayK = .13 * ss(9.5, 11, t) * (1 - ss(18.5, 20, t)); else if (A[0] === 'zodiac') rayK = .30 * (1 - ss(49, 51, t)); }
    const night = A[0] === 'fuji', p = { rayK, rayC, rayCol: V(lerp(.75, 1.2, warm), lerp(.88, .82, warm), lerp(1.2, .45, warm)), rad, rc, bloom: night ? .13 : A[0] === 'eye' ? .10 : A[0] === 'lunar' ? .05 : .085, ca: .007 + rad * .10, vig: night ? .42 : .55, grain: .042, seed: Math.floor(t * 24) % 997 + .37, expo: (A[0] === 'fuji' ? .98 : 1.05) * (1 + flash), sati: lerp(1, 1.06, warm), fade: ss(.9, 2.6, t) * (1 - sm(100.9, 102.7, t) * (t < 102.8)) * (1 - ss(112.6, 113.8, t)), nearZ: cam.near, farZ: cam.far, focus: f.focus || 5, ap: f.ap || 0, lift: V(lerp(.004, .016, warm), .007, lerp(.017, .006, warm)), gain: V(lerp(.985, 1.03, warm), 1, lerp(1.03, .94, warm)), refr: 0 };
    r.setRenderTarget(null); post.finish(tex, dep, p);
    // ---- live numerals ----
    if (t > 21.8 && t < 29) { const s = sets.orbit.st; cap.set(km, fmt(s.km)); const d = new Date(Date.UTC(2026, 11, 24, 1, 28) + s.hrs * 36e5); cap.set(dt, `${String(d.getUTCDate()).padStart(2, '0')} ${mon[d.getUTCMonth()]} ${d.getUTCFullYear()}`); cap.set(td, `แรงก่อกระแสน้ำ  ×${Math.pow(406435 / s.km, 3).toFixed(2)}`); }
    if (t > 52 && t < 61) { cap.set(el, `${Math.round(sets.zodiac.st.el)}°`); }
    r.setRenderTarget(null); if (cap.update(t, S.par)) { r.autoClear = false; r.render(cap.scene, cap.cam); }
    return S;
  }
  return { frame, S, sets, cap, r, D, TOTAL };
}
