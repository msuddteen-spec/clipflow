// Earth -> Moon -> once around -> Earth, one unbroken shot. frame(t) is a pure function of time and frame(T) == frame(0).
// Units: lunar radii (1737.4 km). Moon at the origin, near side +X, north +Y, east longitude turns toward -Z. Sizes, distances and sun angles are to scale.
import { THREE, G, mat, U, ADD, Post, Captions, SILVER, GOLD, DIM, clamp, lerp, ss, sm, win, track, V, rng } from '../../the-last-moon/web/core.js';
import { atmoMat, makeStars, sphere } from '../../the-last-moon/web/bodies.js';
export const TOTAL = 70, KM = 1737.4, SUN_LON = 62, D_EARTH = 384400 / KM, RE = 6371 / KM;
const rad = Math.PI / 180, W = 1080, H = 1920;
export const ll = (la, lo, r = 1) => { const c = Math.cos(la * rad) * r; return V(c * Math.cos(lo * rad), Math.sin(la * rad) * r, -c * Math.sin(lo * rad)); };
const SUN = ll(0, SUN_LON), EARTH = V(D_EARTH, 0, 0), GEO = -176; // GEO: world longitude of the Greenwich meridian
const STRIP = [{ n: 'near', w: -40, e: 50, N: 22, s: -6 }, { n: 'far', w: 82, e: 172, N: -1, s: -29 }];

// ---------- flight plan ----------
// lunar orbit: time -> latitude, longitude (runs west, unwrapped), altitude
const ORB = track([[9, [6, 78, 9]], [13.2, [5, 60, 2.1]], [16.6, [2.5, 43, .42]], [19.2, [1.6, 33.5, .150]], [22.5, [1.9, 23.5, .128]], [27, [4.6, 5, .125]], [31, [7.0, -11.5, .120]], [34.4, [7.9, -26, .118]], [37.4, [4, -78, .125]], [40, [-5, -150, .125]], [42.2, [-9.3, -180, .118]], [45, [-13.6, -192, .114]], [49, [-16.4, -209, .118]], [53, [-17, -226, .122]], [57.5, [-15.2, -243, .118]], [62, [-12.5, -252, .128]], [66, [-8, -262, .4]]]);
const orb = t => { const [a, o, h] = ORB(t); return ll(a, o, 1 + h); };
// distance grows by a constant factor per second on the way out and shrinks the same way on arrival; speed is zero at both ends
const logi = (t, a, b, n) => { const u = clamp((t - a) / (b - a)), p = Math.pow(u, n), q = Math.pow(1 - u, n); return p / (p + q); };
const PARK = t => { const a = (104 + t * 1.5) * rad, d = RE * (2.30 - t * .035); return V(D_EARTH - Math.cos(a) * d, .16 * d, Math.sin(a) * d); }; // t may run negative: the shot closes on itself
function pos(t) {
  if (t < 13.6) { const k = logi(t, 3.0, 13.6, 3.1), p = PARK(t), q = orb(Math.max(t, 9)); return p.lerp(q, k); }
  if (t < 61.2) return orb(t);
  const k = logi(t, 61.2, TOTAL, 3); return orb(Math.min(t, 66)).lerp(PARK(t - TOTAL), k);
}
const fov = track([[0, 50], [5, 50], [9, 42], [13, 46], [17, 50], [31, 50], [40, 52], [46, 50], [53.6, 48], [57.4, 17], [62.2, 17], [66.5, 40], [70, 50]]);
// orientation: a frame riding the orbit (x right, y radial up, -z along the track) tilted by pitch / yaw / roll, blended with aimed frames
const PYR = track([[15, [-58, 0, 0]], [19, [-40, 0, 0]], [23, [-46, -6, 0]], [27, [-41, 0, -3]], [31, [-44, 9, 4]], [34.4, [-30, 2, 0]], [38.5, [-17, 0, -5]], [42, [-20, 0, 0]], [45.5, [-31, -7, 0]], [49, [-40, -9, -3]], [52.4, [-43, -7, 2]], [57, [-30, -1, 0]], [59.4, [-25.8, 0, 0]], [63, [-25, 0, 0]]]);
const qLook = (dir, up) => { const m = new THREE.Matrix4().lookAt(V(0, 0, 0), dir, up); return new THREE.Quaternion().setFromRotationMatrix(m); };
const qOrb = t => { const p = orb(t), v = orb(t + .05).sub(orb(t - .05)), u = p.clone().normalize(); v.addScaledVector(u, -v.dot(u)).normalize(); const [pi, ya, ro] = PYR(t); return qLook(v, u).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pi * rad, -ya * rad, -ro * rad, 'YXZ'))); };
const qPark = t => { const p = PARK(t), to = EARTH.clone().sub(p).normalize(), r = V().crossVectors(to, V(0, 1, 0)).normalize(); return qLook(to.addScaledVector(r, .085).addScaledVector(V(0, 1, 0), -.03), V(0, 1, 0)); };
const aim = (t, c, up, dy = 0) => { const d = c.clone().sub(pos(t)).normalize(); const u = up.clone().addScaledVector(d, -up.dot(d)).normalize(); return qLook(d.addScaledVector(u, dy).normalize(), u); };
function quat(t) {
  const O = V(0, 0, 0), N = V(0, 1, 0);
  if (t < 9) return qPark(t).slerp(aim(t, O, V(.25, 1, .15), 0), sm(3.2, 6.4, t));
  if (t < 19) return aim(t, O, V(.25, 1, .15)).slerp(qOrb(Math.max(t, 13)), sm(13, 18.2, t));
  if (t < 60.4) { const q = qOrb(t); return t < 54 ? q : q.slerp(aim(t, EARTH, orb(t).normalize(), -.055), sm(54, 57.3, t)); }
  // the way back keeps the Earth in frame, swings behind it through its shadow and settles on the opening pose
  const up = orb(Math.min(t, 62)).normalize().lerp(N, sm(61.4, 67.4, t)).normalize(), k = sm(65.5, 69.6, t), to = EARTH.clone().sub(pos(t)).normalize(), rt = V().crossVectors(to, up).normalize(), u2 = V().crossVectors(rt, to);
  return qLook(to.addScaledVector(rt, .085 * k).addScaledVector(u2, -.055 * (1 - sm(61.5, 65, t)) - .03 * k), up);
}
const EXPO = track([[0, 1.1], [13, 1.05], [18, .85], [24, .92], [28, 1.35], [31.5, 2.0], [33, 2.2], [43, 1.5], [46.5, 1.6], [50, 1.1], [54, .86], [58, .72], [62, .72], [66, .8], [70, 1.1]]);
// Earth above the lunar horizon through a long lens; dy lifts (+) or lowers the view in units of the view height
export const longLens = (f, dy) => t => ({ p: pos(t), q: aim(t, EARTH, orb(t).normalize(), dy * 2 * Math.tan(f * rad / 2)), fov: f });
export const camera = t => ({ p: pos(t), q: quat(t), fov: fov(t) });

// ---------- surface ----------
const MV = `in vec2 ll;out vec2 vL;out vec3 vN;void main(){vL=ll;vN=normalize(position);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const moonM = (tex, box, alb, cutout) => mat(MV, `in vec2 vL;in vec3 vN;uniform sampler2D L,A;uniform vec4 box,c0,c1;uniform float ex,es;
 bool hit(vec4 c){return vL.x>c.x+.06&&vL.x<c.y-.06&&vL.y<c.z-.06&&vL.y>c.w+.06;}
 void main(){${cutout ? 'if(hit(c0)||hit(c1))discard;' : ''}
  float l=texture(L,vec2((vL.x-box.x)/box.y,(box.z-vL.y)/box.w)).r;l=pow(l,2.3);float a=texture(A,vec2(vL.x/360.+.5,.5-vL.y/180.)).r;a*=a;
  vec3 tint=mix(vec3(.97,.985,1.03),vec3(1.05,1.,.93),smoothstep(.14,.42,a));
  vec3 c=l*ex*tint+a*es*vec3(.42,.62,1.)*max(vN.x,0.);O=vec4(c,1.);}`,
  U({ L: tex, A: alb, box: new THREE.Vector4(...box), c0: new THREE.Vector4(-40, 50, 22, -6), c1: new THREE.Vector4(82, 172, -1, -29), ex: 1, es: .02 }));
/** heights: Int16 metres, nx columns; a block of the grid as one culled mesh with a full and a light index */
function block(h, nx, i0, i1, j0, j1, lonOf, latOf, strides) {
  const w = i1 - i0 + 1, n = w * (j1 - j0 + 1), P = new Float32Array(n * 3), Q = new Float32Array(n * 2); let k = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++, k++) { const lo = lonOf(i), la = latOf(j), r = 1 + h[j * nx + i] / 1737400, c = Math.cos(la * rad) * r; P[k * 3] = c * Math.cos(lo * rad); P[k * 3 + 1] = Math.sin(la * rad) * r; P[k * 3 + 2] = -c * Math.sin(lo * rad); Q[k * 2] = lo; Q[k * 2 + 1] = la; }
  const pa = new THREE.BufferAttribute(P, 3), qa = new THREE.BufferAttribute(Q, 2);
  return strides.map(s => { const I = new Uint32Array((i1 - i0) / s * (j1 - j0) / s * 6); let m = 0; for (let j = 0; j < j1 - j0; j += s) for (let i = 0; i < i1 - i0; i += s) { const a = j * w + i, b = a + s, c = a + s * w, d = c + s; I.set([a, c, b, b, c, d], m); m += 6; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('ll', qa); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; });
}
const raw = async (f, T = Uint8Array) => new T(await (await fetch(f)).arrayBuffer());
function r8(r, d, w, h, wrap) { const t = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (wrap) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; r.initTexture(t); t.image = { data: null, width: w, height: h }; return t; }

const NV = `out vec3 vN,vW,vL;out vec2 vUv;void main(){vUv=uv;vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const earthM = T => mat(NV, `in vec3 vN,vW;in vec2 vUv;uniform sampler2D day,cld,asia,lit,nz;uniform vec3 sun;uniform float cs,near;
 void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vW);float s=dot(N,sun),mv=max(dot(N,E),0.);
  vec2 q=vec2((vUv.x*360.-180.-60.)/90.,(50.-(vUv.y*180.-90.))/65.);
  vec3 d=texture(day,vUv).rgb;d*=d;float n=texture(nz,vUv*vec2(46.,23.)).r*.6+texture(nz,vUv*vec2(120.,60.)).g*.4;
  float cl=texture(cld,vUv+vec2(cs,0)).r;cl=sat(cl*(1.+(n-.5)*1.1*near));float c2=texture(cld,vUv+vec2(cs+.0016,.0012)).r;
  float dk=smoothstep(-.10,.28,s);vec3 warm=mix(vec3(1.5,.55,.22),vec3(1.),smoothstep(-.02,.34,s));
  vec3 c=d*2.3*dk*warm*(1.-c2*.45);float oc=smoothstep(.02,.10,d.b-d.r);vec3 R=reflect(-E,N);c+=vec3(1.,.86,.65)*pow(max(dot(R,sun),0.),42.)*oc*1.2*(1.-cl);
  c=mix(c,vec3(1.05)*dk*warm,cl*.86);
  float ml=max(-N.x,0.)*.011+.0045;c+=(d*3.+vec3(.05,.07,.12))*ml*vec3(.55,.75,1.25)*(1.-dk);c+=cl*ml*vec3(.55,.75,1.2)*(1.-dk);
  float a=0.;float in_=smoothstep(0.,.03,q.x)*smoothstep(1.,.97,q.x)*smoothstep(0.,.03,q.y)*smoothstep(1.,.97,q.y);
  if(in_>0.){a=texture(asia,q).r;a=(exp(a*6.04)-1.)/1.6/40.;a=a/(1.+a*.10);}
  float g=texture(lit,vUv).r;g=g*g*1.5+g*.15;float L=mix(g,a,in_);
  c+=mix(vec3(1.,.55,.20),vec3(1.,.82,.56),sat(L*.7))*L*3.2*(1.-smoothstep(-.14,.06,s))*(1.-cl*.72);
  float f=pow(1.-mv,3.);c+=vec3(.22,.48,1.)*f*(dk*1.25+.035)+vec3(1.,.42,.14)*f*exp(-pow((s-.02)/.10,2.))*.8;O=vec4(c,1.);}`,
  U({ day: T.earth_d, cld: T.earth_c, asia: T.asia, lit: T.earth_l, nz: T.noise, sun: SUN, cs: 0, near: 1 }));

export async function createFilm(canvas, { base = '../../the-last-moon/web/', data = '../data/', samples = 4 } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.setClearColor(0, 0);
  const T = {};
  const img = async (k, f, flip, wrap) => { const b = await createImageBitmap(await (await fetch(base + 'assets/' + f)).blob(), { imageOrientation: flip ? 'flipY' : 'none', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; if (wrap) t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; T[k] = t; };
  await Promise.all([img('earth_d', 'earth_d.webp', 1), img('earth_l', 'earth_l.webp', 1), img('earth_c', 'earth_c.webp', 1), img('sky', 'sky.webp', 0), img('noise', 'noise.png', 0, 1),
    ...[200, 300, 400, 500, 700].flatMap(w => ['thai', 'latin'].map(async s => { const f = new FontFace('Kanit', `url(${base}fonts/kanit-${s}-${w}-normal.woff2)`, { weight: String(w), unicodeRange: s === 'thai' ? 'U+0E01-0E5B,U+200C-200D,U+25CC' : 'U+0000-00FF,U+2000-206F' }); await f.load(); document.fonts.add(f); }))]);
  const alb = r8(r, await raw(data + 'alb.bin'), 4096, 2048, 1); T.asia = r8(r, await raw(data + 'lights.bin'), 8192, 5916);
  // Moon
  const moon = new THREE.Scene(), mats = [], hi = [], lo = [], strips = [];
  const gh = await raw(data + 'gh.bin', Int16Array);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    const m = moonM(r8(r, await raw(`${data}g${j}${i}.bin`), 6016, 6016), [-180 + i * 90 - 2, 94, 90 - j * 90 + 2, 94], alb, 1); mats.push(m);
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const [f, c] = block(gh, 1441, i * 360 + a * 120, i * 360 + a * 120 + 120, j * 360 + b * 120, j * 360 + b * 120 + 120, x => x / 4 - 180, y => 90 - y / 4, [1, 3]); const F = new THREE.Mesh(f, m), C = new THREE.Mesh(c, m); hi.push(F); lo.push(C); moon.add(F, C); }
  }
  for (const S of STRIP) { const h = await raw(`${data}${S.n}h.bin`, Int16Array);
    for (let i = 0; i < 3; i++) { const m = moonM(r8(r, await raw(`${data}${S.n}${i}.bin`), 8192, 7168), [S.w + i * 30 - 1, 32, S.N, 28], alb, 0); mats.push(m);
      for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) { const [f] = block(h, 1441, i * 480 + a * 80, i * 480 + a * 80 + 80, b * 112, b * 112 + 112, x => S.w + x / 16, y => S.N - y / 16, [1]); const M = new THREE.Mesh(f, m); strips.push(M); moon.add(M); } } }
  // Earth
  const earth = new THREE.Scene(), em = earthM(T), eb = new THREE.Mesh(sphere(256, 128), em); eb.scale.setScalar(RE); eb.position.copy(EARTH); eb.rotation.y = GEO * rad; earth.add(eb);
  const am = atmoMat(), at = new THREE.Mesh(sphere(192, 96), am); at.scale.setScalar(RE * 1.06); at.position.copy(EARTH); earth.add(at); am.uniforms.sun.value.copy(SUN); am.uniforms.ctr.value.copy(EARTH); am.uniforms.R.value = RE; am.uniforms.H.value = RE * .0085;
  // Sun: disc at its true half-degree size, inner corona before it clears the limb, glare after
  const spr = (fs, u) => { const m = mat(`uniform vec3 dir;uniform float size;out vec2 p;void main(){p=position.xy;vec4 v=viewMatrix*vec4(dir,0.);v.xyz=normalize(v.xyz);vec3 a=normalize(cross(v.xyz,vec3(0,1,0))),b=cross(a,v.xyz);gl_Position=projectionMatrix*vec4((v.xyz+(a*p.x+b*p.y)*size)*20.,1.);}`, 'in vec2 p;' + fs, U({ dir: SUN, k: 1, size: .5, ...u }), { ...ADD, depthTest: false }); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; return q; };
  const back = new THREE.Scene(), disc = spr(`uniform float k,size;void main(){float a=length(p)*size/.0087266;O=vec4(vec3(1.,.96,.88)*60.*smoothstep(1.04,.96,a)*k,0.);}`, { size: .012 }), coro = spr(`uniform float k,size;void main(){float a=length(p)*size;float f=smoothstep(1.,.6,length(p));O=vec4((vec3(1.,.93,.82)*exp(-a*30.)*.55+vec3(.7,.8,1.)*exp(-a*9.)*.10)*k*f,0.);}`, { size: .42 }); back.add(coro, disc);
  const front = new THREE.Scene(), glare = spr(`uniform float k,size,sp;void main(){float a=length(p)*size,an=atan(p.y,p.x);float f=smoothstep(1.,.3,length(p));float st=.6+.4*sin(an*6.+.4)*sin(an*14.+1.7);
    O=vec4((vec3(1.,.92,.78)*(exp(-a*26.)*1.5+exp(-a*7.)*.30*st)+vec3(1.,.75,.5)*exp(-abs(p.y)*size*420.)*exp(-abs(p.x)*size*5.)*.35)*k*f,0.);}`, { size: .8 }); front.add(glare);
  // dust that only shows as streaks at speed
  const rn = rng(5), nD = 420, dp = new Float32Array(nD * 6 * 3), dq = new Float32Array(nD * 6 * 2); for (let i = 0; i < nD; i++) { const a = rn() * 6.283, b = .25 + rn() * 1.6, z = rn(), s = rn(); for (let j = 0; j < 6; j++) { dp.set([Math.cos(a) * b, Math.sin(a) * b, z], (i * 6 + j) * 3); dq.set([[0, 1, 0, 1, 1, 0][j], [-1, -1, 1, -1, 1, 1][j]], (i * 6 + j) * 2); } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('q', new THREE.BufferAttribute(dq, 2));
  const dm = mat(`in vec2 q;uniform float trav,len,k;out float e;out float al;void main(){float z=fract(position.z-trav);float zz=.35+z*9.;vec3 a=vec3(position.xy*1.5,-zz),b=vec3(position.xy*1.5,-zz-len);vec4 A=projectionMatrix*vec4(a,1.),B=projectionMatrix*vec4(b,1.);vec2 d=normalize((B.xy/B.w-A.xy/A.w)*vec2(.5625,1.)+1e-6);vec4 P=mix(A,B,q.x);P.xy+=vec2(-d.y/.5625,d.x)*q.y*.0011*P.w;gl_Position=P;e=q.y;al=smoothstep(0.,.25,z)*smoothstep(1.,.6,z)*k*(1.-q.x*.8);}`,
    `in float e,al;void main(){O=vec4(vec3(.62,.78,1.)*max(al,0.)*max(1.-e*e,0.),0.);}`, U({ trav: 0, len: .3, k: 0 }), { ...ADD, depthTest: false }); const dust = new THREE.Mesh(dg, dm); dust.frustumCulled = false; front.add(dust);

  const post = new Post(r, samples), stars = makeStars(T), cap = new Captions(), cam = new THREE.PerspectiveCamera(50, W / H, .02, 400);
  // ---------- type ----------
  const C = (text, y, a, b, o = {}) => cap.add({ text, y, t: [a, b], size: 60, weight: 300, drift: 0, grow: 0, ...o });
  C('ทัวร์รอบดวงจันทร์', -440, .15, 3.7, { size: 116, weight: 500, max: 960, rev: .8 }); C('ออกเดินทางจากโลก', -556, .5, 3.7, { size: 50, pal: GOLD, rev: .8 });
  C('ห่างจากโลก', -560, 6.3, 12.3, { size: 40, pal: DIM }); const km = C('384,400 กม.', -660, 6.3, 12.3, { size: 104, weight: 200, max: 960, res: 1.1 });
  C('ด้านไกลของดวงจันทร์', 470, 36.4, 41.0, { size: 82, weight: 400 }); C('ด้านที่มองจากโลกไม่เห็น', 366, 37.0, 41.0, { size: 48, pal: GOLD });
  C('โลกขึ้นเหนือขอบฟ้าดวงจันทร์', 610, 58.0, 62.0, { size: 62, weight: 400 });
  // labels pinned to the ground: dot, stem, two lines of type
  const pin = (la, lo, a, b, h, A, B, o = {}) => ({ p: ll(la, lo, 1 + (o.z || 0) / KM), a, b, h, c: [C(A, 0, a + .15, b, { size: 54, weight: 400, rev: .7, exit: .45, max: 700 }), C(B, 0, a + .3, b, { size: 36, pal: GOLD, rev: .7, exit: .45, max: 700 })] });
  const pins = [pin(5.5, 25, 14.7, 17.0, 330, 'ทะเลแห่งความสงบ', 'Mare Tranquillitatis', { z: -1 }), pin(.674, 23.473, 17.6, 20.5, 330, 'จุดลงจอดอะพอลโล 11', '20 กรกฎาคม 1969', { z: -1.9 }), pin(9.62, -20.08, 28.2, 31.6, 330, 'หลุมโคเปอร์นิคัส', 'กว้าง 96 กม.', { z: -2 }),
    pin(-19.66, 149.35, 44.9, 47.9, 330, 'หลุมกาการิน', 'กว้าง 262 กม. · ด้านไกล', { z: -1 }), pin(-20.38, 128.97, 49.2, 52.3, 330, 'หลุมไซออลคอฟสกี', 'กว้าง 184 กม. · ด้านไกล', { z: -2 })];
  const lm = mat(`out vec2 p;uniform vec4 box;void main(){p=position.xy;gl_Position=vec4((box.xy+position.xy*box.zw)/vec2(540.,960.),0.,1.);}`, `in vec2 p;uniform float k,mode;uniform vec4 box;void main(){float a;if(mode<.5){a=smoothstep(1.,.2,abs(p.x))*step((p.y+1.)*.5,k)*.85;}else{float r=length(p)*box.z;a=(smoothstep(7.5,6.,r)+smoothstep(1.6,.4,abs(r-15.-10.*(1.-k)))*.8)*k;}O=vec4(vec3(1.,.93,.78)*a,a*.9);}`, U({ box: new THREE.Vector4(), k: 0, mode: 0 }), { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  for (const p of pins) { p.l = [0, 1].map(i => { const m = lm.clone(); m.uniforms.mode.value = i; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -1; cap.scene.add(q); return q; }); }

  const rayC = new THREE.Vector2(), rc = new THREE.Vector2(.5, .5), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), S = {};
  function body(scene, near, far) { cam.near = near; cam.far = far; cam.updateProjectionMatrix(); r.render(scene, cam); }
  function frame(t, w = W, h = H, o = {}) {   // o.look(t) -> {p,q,fov}: a still from another lens; o.clean: no type
    if (canvas.width !== w || canvas.height !== h) r.setSize(w, h, false); post.size(w, h); t = Math.min(t, TOTAL - 1e-6);
    const c = (o.look || camera)(t); cam.position.copy(c.p); cam.quaternion.copy(c.q); cam.fov = c.fov; cam.updateMatrixWorld(true);
    const rm = c.p.length(), de = c.p.distanceTo(EARTH), ev = V(D_EARTH, 0, 0).sub(c.p).normalize();
    const dark = win(33.4, 36.4, 41.6, 43.2, t), up = c.p.clone().normalize(), dip = Math.acos(clamp(1 / rm)), el = Math.asin(clamp(SUN.dot(up), -1, 1)) + dip, eS = Math.acos(clamp(SUN.dot(ev), -1, 1)) - Math.asin(clamp(RE * 1.004 / de)), vis = ss(-.0045, .0045, el) * ss(-.0045, .0045, eS);
    // exposure opens toward the terminator, closes when the sun clears the limb
    const ex = EXPO(t);
    for (const m of mats) { m.uniforms.ex.value = ex; m.uniforms.es.value = .035 + .05 * dark; }
    r.setRenderTarget(post.A); r.clear();
    const st = lerp(.30, 1.25, Math.max(dark, win(4.5, 7, 12, 15, t) * .8)); stars.grp.position.copy(c.p); stars.m.uniforms.k.value = st; stars.m.uniforms.px.value = h / 1920 * .95; stars.m.uniforms.time.value = 0; stars.sky.uniforms.k.value = lerp(.12, .015, win(44, 50, 69.2, 69.9, t)) + .48 * dark + .14 * win(4.5, 7, 12, 15, t);
    body(stars.scene, 1, 400);
    disc.material.uniforms.k.value = 1; coro.material.uniforms.k.value = win(37.5, 41.3, 43, 46, t) * 1.6; if (t > 36) body(back, .1, 100);
    const far = rm > de; const E = () => { em.uniforms.cs.value = .012 + t * .00004; em.uniforms.near.value = ss(60, 12, de); const n = Math.max(.05, (de - RE * 1.07) * .5); am.uniforms.k.value = lerp(1, .75, ss(20, 60, de)); body(earth, n, de + RE * 2); };
    const M = () => { const coarse = rm > 2.6; hi.forEach(m => (m.visible = !coarse)); lo.forEach(m => (m.visible = coarse)); body(moon, Math.max(.01, (rm - 1.012) * .5), rm + 1.2); };
    if (far) { M(); r.clearDepth(); E(); } else { E(); r.clearDepth(); M(); }
    // sun on screen
    const sp = SUN.clone().multiplyScalar(1000).add(c.p).project(cam), ahead = SUN.dot(V(0, 0, -1).applyQuaternion(c.q)) > 0; rayC.set(sp.x * .5 + .5, sp.y * .5 + .5);
    const g = ahead && t < 61 ? vis * (1 - ss(1.2, 2.2, Math.max(Math.abs(sp.x), Math.abs(sp.y)))) : 0; glare.material.uniforms.k.value = g * (1 + 1.4 * Math.exp(-Math.max(0, el) * 40)); glare.visible = g > 0;
    const v = t => pos(t + .02).sub(pos(t - .02)).length() / .04, sp2 = v(t), rush = clamp(win(4.6, 7, 11, 13.6, t) + win(62.2, 64.6, 66.4, 68.2, t)); dm.uniforms.k.value = rush * .55; dust.visible = rush > 0; let tr = 0; tr = (t < 30 ? logi(t, 3.0, 13.6, 3.1) : logi(t, 61.2, TOTAL, 3)) * 9; dm.uniforms.trav.value = tr % 1; dm.uniforms.len.value = clamp(sp2 * .02, .02, 1.6);
    body(front, .05, 100);
    rc.set(.5, .5); const f = { rayK: g * .13, rayC, rayCol: V(1, .92, .8), rad: .055 * rush * clamp(sp2 / 60), rc, bloom: lerp(.055, .09, vis * g), ca: .008 + .03 * rush, vig: .42, grain: .034, seed: Math.floor(t * 24) % 997 + .37, expo: 1 + .4 * g * win(41, 42, 42.4, 44, t), sati: 1.04, fade: 1 };
    r.setRenderTarget(null); post.finish(post.A.texture, post.A.depthTexture, f);
    // type
    const kmv = Math.max(0, (de - RE) * KM); if (t > 6 && t < 15) cap.set(km, `${Math.round(kmv).toLocaleString('en-US')} กม.`);
    for (const p of pins) {
      const on = t >= p.a && t <= p.b + .5, s = p.p.clone().project(cam), k = ss(p.a, p.a + .45, t) * (1 - ss(p.b, p.b + .45, t)), x = s.x * 540, y = s.y * 960; p.xy = [x, y]; p.l.forEach(q => (q.visible = on)); if (!on) continue;
      const tx = clamp(x, -250, 250), top = Math.min(y + p.h, 760); p.l[0].material.uniforms.box.value.set(x, (y + 17 + top) / 2, 1.6, Math.max(1, (top - y - 17) / 2)); p.l[0].material.uniforms.k.value = k; p.l[1].material.uniforms.box.value.set(x, y, 30, 30); p.l[1].material.uniforms.k.value = k;
      p.c[0].L.x = p.c[1].L.x = tx; p.c[0].L.y = top + 92; p.c[1].L.y = top + 34;
    }
    if (o.clean) return S;
    r.setRenderTarget(null); cap.update(t, { x: 0, y: 0 }); r.render(cap.scene, cap.cam);
    Object.assign(S, { t, rm, de, sp2, vis, g, sun: [sp.x, sp.y], pins: pins.map(p => p.xy), orb: ORB(t) }); return S;
  }
  return { frame, S, r, camera, longLens, pins, TOTAL };
}
