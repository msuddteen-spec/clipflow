// Shared maths, GLSL, HDR post pipeline and the caption system.
import * as THREE from 'three';
export { THREE };
export const W = 1080, H = 1920;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const lin = (a, b, x) => clamp((x - a) / (b - a));
export const ss = (a, b, x) => { const k = lin(a, b, x); return k * k * (3 - 2 * k); };
export const sm = (a, b, x) => { const k = lin(a, b, x); return k * k * k * (k * (k * 6 - 15) + 10); };
export const outExpo = k => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
export const inExpo = k => (k <= 0 ? 0 : Math.pow(2, 10 * k - 10));
export const win = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x));
export const rng = s => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** cubic Hermite track through [time, value|array] keys, C1 continuous, flat at both ends */
export function track(keys) {
  const n = keys.length, v = keys.map(k => (Array.isArray(k[1]) ? k[1] : [k[1]])), T = keys.map(k => k[0]), dim = v[0].length;
  const m = v.map((_, i) => v[0].map((__, d) => {
    if (i === 0 || i === n - 1) return 0;
    const a = (v[i][d] - v[i - 1][d]) / (T[i] - T[i - 1]), b = (v[i + 1][d] - v[i][d]) / (T[i + 1] - T[i]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b); // monotone, never overshoots
  }));
  const f = t => {
    if (t <= T[0]) return v[0]; if (t >= T[n - 1]) return v[n - 1];
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s, o = [];
    for (let d = 0; d < dim; d++) o.push((2 * s3 - 3 * s2 + 1) * v[i][d] + (s3 - 2 * s2 + s) * h * m[i][d] + (-2 * s3 + 3 * s2) * v[i + 1][d] + (s3 - s2) * h * m[i + 1][d]);
    return o;
  };
  return dim === 1 ? t => f(t)[0] : f;
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const col = h => new THREE.Color(h);

export const G = /* glsl */`
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;
const FSV = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const mat = (vs, fs, uniforms, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: `out vec4 O;\n${G}\n${fs}`, uniforms, ...o });
export const U = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation };
export const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };

export class Post {
  constructor(r, samples) {
    this.r = r; const hf = THREE.HalfFloatType, L = THREE.LinearFilter;
    const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: hf, minFilter: L, magFilter: L, depthBuffer: false, ...o });
    const full = () => { const t = rt(8, 8, { depthBuffer: true, samples }); t.depthTexture = new THREE.DepthTexture(8, 8, THREE.UnsignedIntType); return t; };
    this.A = full(); this.B = full(); this.M = rt(8, 8); this.down = Array.from({ length: 6 }, () => rt(8, 8)); this.up = Array.from({ length: 5 }, () => rt(8, 8)); this.ray = rt(8, 8);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q);
    const m = (fs, u) => mat(FSV, 'in vec2 vUv;' + fs, U(u), { depthTest: false, depthWrite: false });
    this.mDown = m(`uniform sampler2D a;uniform vec2 px;void main(){vec3 c=vec3(0);c+=texture(a,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(a,vUv+d*px).rgb*2.;}c+=(texture(a,vUv+vec2(2,0)*px).rgb+texture(a,vUv-vec2(2,0)*px).rgb+texture(a,vUv+vec2(0,2)*px).rgb+texture(a,vUv-vec2(0,2)*px).rgb);O=vec4(min(c/16.,vec3(40.)),1);}`, { a: null, px: new THREE.Vector2() });
    this.mUp = m(`uniform sampler2D a,b;uniform vec2 px;uniform float w;void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(b,vUv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y)));O=vec4(mix(texture(a,vUv).rgb,c/16.,w),1);}`, { a: null, b: null, px: new THREE.Vector2(), w: .6 });
    this.mRay = m(`uniform sampler2D a;uniform vec2 c;void main(){vec2 d=(c-vUv)/34.*.92;vec2 p=vUv+d*h12(gl_FragCoord.xy);vec3 s=vec3(0);float w=1.;for(int i=0;i<34;i++){s+=max(texture(a,p).rgb-.25,0.)*w;w*=.955;p+=d;}O=vec4(s/18.,1);}`, { a: null, c: new THREE.Vector2(.5, .5) });
    this.mMix = m(`uniform sampler2D a,b,n;uniform float k,mode;uniform vec2 asp;void main(){vec4 A=texture(a,vUv),B=texture(b,vUv);float m=k;if(mode>.5){float q=texture(n,vUv*asp*.6).g*.55+length((vUv-.5)*asp)*.7;m=smoothstep(0.,.22,k*1.35-q);}O=mix(A,B,m);}`, { a: null, b: null, n: null, k: 0, mode: 0, asp: new THREE.Vector2(1, 1.7778) });
    this.mOut = m(`uniform sampler2D a,dep,b0,b1,bl,ray;uniform vec2 px,rc;uniform vec3 rayCol,lift,gain;uniform float nearZ,farZ,focus,ap,bloom,rayK,rad,ca,vig,grain,seed,fade,expo,sati,refr;
      float Z(vec2 u){float d=texture(dep,u).r*2.-1.;return 2.*nearZ*farZ/(farZ+nearZ-d*(farZ-nearZ));}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      vec3 S(vec2 u,float coc){vec3 s=texture(a,u).rgb;if(ap>0.){vec3 m0=texture(b0,u).rgb,m1=texture(b1,u).rgb;s=coc<.5?mix(s,m0,coc*2.):mix(m0,m1,sat(coc*2.-1.));}return s;}
      void main(){vec2 u=vUv,d=u-.5;float asp=px.x/px.y;
        if(refr>0.){vec2 q=(u-rc)*vec2(1.,asp);float r=length(q);float w=exp(-pow((r-refr*.9)/.09,2.));u-=normalize(q+1e-5)*vec2(1.,1./asp)*w*.07*sat(refr*4.);}
        float coc=0.;if(ap>0.){float z=Z(u);coc=sat(abs(1./z-1./focus)*ap);}
        vec3 c;float rr=dot(d,d);
        if(rad>0.001){vec3 s=vec3(0);float j=h12(gl_FragCoord.xy+seed);for(int i=0;i<14;i++){float k=(float(i)+j)/14.;s+=S(rc+(u-rc)*(1.-rad*k),coc);}c=s/14.;}
        else if(ca>0.){vec2 o=d*rr*ca;c=vec3(S(u-o,coc).r,S(u,coc).g,S(u+o,coc).b);}else c=S(u,coc);
        c=mix(c,texture(bl,u).rgb,bloom);c+=texture(ray,u).rgb*rayCol*rayK;
        c*=expo;c*=1.-vig*smoothstep(.12,.78,length(d*vec2(.92,.98)));
        c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sati);c=pow(max(c,0.),vec3(1./2.2));
        c=c*gain+lift*(1.-c)*fade;
        float g=(h12(gl_FragCoord.xy+seed*71.3)+h12(gl_FragCoord.yx+seed*37.7+9.)-1.);c+=g*grain*(.35+.65*sqrt(sat(1.-l)))*smoothstep(-.02,.06,l+.012);
        O=vec4(c*fade+(h12(gl_FragCoord.xy+3.)-.5)/255.,1);}`,
      { a: null, dep: null, b0: null, b1: null, bl: null, ray: null, px: new THREE.Vector2(), rc: new THREE.Vector2(.5, .5), rayCol: V(1, 1, 1), lift: V(.012, .016, .03), gain: V(1, 1, 1), nearZ: .1, farZ: 100, focus: 5, ap: 0, bloom: .12, rayK: 0, rad: 0, ca: .02, vig: .5, grain: .035, seed: 0, fade: 1, expo: 1, sati: 1, refr: 0 });
  }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h;
    this.A.setSize(w, h); this.B.setSize(w, h); this.M.setSize(w, h);
    this.down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.up.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.ray.setSize(w >> 2, h >> 2);
  }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.s, this.cam); }
  /** p: look parameters; src: A target used for depth; tex: colour */
  finish(tex, depth, p) {
    let s = tex, w = this.w, h = this.h;
    this.down.forEach((t, i) => { this.mDown.uniforms.a.value = s; this.mDown.uniforms.px.value.set(1 / w, 1 / h); this.pass(this.mDown, t); s = t.texture; w = t.width; h = t.height; });
    let b = this.down[5].texture, bw = this.down[5].width, bh = this.down[5].height;
    for (let i = 4; i >= 0; i--) { const u = this.mUp.uniforms; u.a.value = this.down[i].texture; u.b.value = b; u.px.value.set(1 / bw, 1 / bh); u.w.value = i ? .62 : .72; this.pass(this.mUp, this.up[i]); b = this.up[i].texture; bw = this.up[i].width; bh = this.up[i].height; }
    if (p.rayK > 0) { this.mRay.uniforms.a.value = this.down[1].texture; this.mRay.uniforms.c.value.copy(p.rayC); this.pass(this.mRay, this.ray); }
    const o = this.mOut.uniforms; o.a.value = tex; o.dep.value = depth; o.b0.value = this.down[0].texture; o.b1.value = this.up[1].texture; o.bl.value = b; o.ray.value = this.ray.texture; o.px.value.set(1 / this.w, 1 / this.h);
    for (const k in p) if (k in o) { const x = o[k].value; if (x && x.copy) x.copy(p[k]); else o[k].value = p[k]; }
    this.pass(this.mOut, null);
  }
}

// ---------- captions: Kanit drawn by the browser's own Thai shaper, revealed by a travelling light ----------
const capMat = tex => mat(`out vec2 vUv;uniform vec4 box;uniform vec2 par;void main(){vUv=uv;vec2 p=box.xy+(uv-.5)*box.zw+par;gl_Position=vec4(p.x/540.,p.y/960.,0.,1.);}`,
  `in vec2 vUv;uniform sampler2D a;uniform float k,o,glow,flip,al;uniform vec3 c0,c1,hot;
  void main(){float x=vUv.x;float f=k*1.5;float l=smoothstep(0.,1.,sat((f-x)/.5));float bl=(1.-l);
   vec2 u=vUv+vec2(-bl*.012,bl*.10);
   vec4 t=texture(a,u);if(bl>.01){t=(t+texture(a,u+vec2(.006*bl,0))+texture(a,u-vec2(.006*bl,0))+texture(a,u+vec2(0,.05*bl))+texture(a,u-vec2(0,.05*bl)))/5.;}
   float head=exp(-pow((x-f+.22)/.10,2.))*(1.-smoothstep(1.2,1.5,f));
   float e=smoothstep(0.,1.,sat((1.5*o-(1.-x))/.5)); float vis=l*(1.-e)*al;
   float sh=.5+.5*sin(vUv.x*5.+vUv.y*1.6+k*2.);vec3 c=mix(c0,c1,sh*.65);
   float body=t.r*vis,halo=t.g*vis;
   vec3 col=c*body+hot*head*body*1.2+hot*halo*(glow+head*.8)*.35;float a2=max(body,t.b*vis*.80);
   O=vec4(col,a2);}`,
  { ...U({ a: tex, box: new THREE.Vector4(), par: new THREE.Vector2(), k: 0, o: 0, glow: .35, flip: 0, al: 1, c0: V(.93, .95, 1), c1: V(.78, .84, .95), hot: V(1, .86, .6) }) }, { ...OVER, depthTest: false });
export const SILVER = [V(.95, .97, 1), V(.76, .82, .93), V(1, .88, .64)], GOLD = [V(1, .90, .68), V(.86, .68, .40), V(1, .93, .78)], DIM = [V(.66, .73, .86), V(.56, .64, .78), V(.9, .85, .7)];
export class Captions {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.items = []; this.geo = new THREE.PlaneGeometry(1, 1); }
  paint(cv, L) {
    const p = 46, c = cv.getContext('2d', { willReadFrequently: false }), S = L.res || 1.25; let size = L.size;
    const font = () => { c.font = `${L.weight || 300} ${size * S}px Kanit`; if ('letterSpacing' in c) c.letterSpacing = `${(L.track || 0) * size * S}px`; };
    font(); let w = c.measureText(L.text).width / S; const max = L.max || 930; if (w > max) { size *= max / w; font(); w = c.measureText(L.text).width / S; }
    if (!L.fixed) { L.w = Math.ceil(w + p * 2); L.h = Math.ceil(size * 1.9 + p); cv.width = Math.ceil(L.w * S); cv.height = Math.ceil(L.h * S); } else c.clearRect(0, 0, cv.width, cv.height);
    font(); c.textBaseline = 'middle'; c.textAlign = 'left'; const x = L.fixed && L.align !== 'left' ? (cv.width - c.measureText(L.text).width) / 2 : p * S, y = cv.height / 2 + size * S * .06;
    // R = glyph, G = light halo, B = dark legibility shadow
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'lighter';
    c.shadowOffsetX = 0; c.shadowOffsetY = 0; c.shadowColor = '#0f0'; c.shadowBlur = 18 * S; c.fillStyle = '#0f0'; c.fillText(L.text, x, y);
    c.shadowColor = '#00f'; c.shadowBlur = 26 * S; c.fillStyle = '#00f'; c.fillText(L.text, x, y); c.shadowBlur = 12 * S; c.fillText(L.text, x, y);
    c.shadowBlur = 0; c.shadowColor = 'transparent'; c.fillStyle = '#f00'; c.fillText(L.text, x, y);
  }
  /** L: text,size,weight,track,x,y (px from centre, y up), t:[in,out], rev, exit, pal, align */
  add(L) {
    const cv = document.createElement('canvas'); this.paint(cv, L);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    const m = capMat(tex), pal = L.pal || SILVER; m.uniforms.c0.value = pal[0]; m.uniforms.c1.value = pal[1]; m.uniforms.hot.value = pal[2]; if (L.glow != null) m.uniforms.glow.value = L.glow;
    const q = new THREE.Mesh(this.geo, m); q.frustumCulled = false; q.visible = false; q.renderOrder = this.items.length; this.scene.add(q);
    const it = { L, m, q, cv, tex, last: L.text }; this.items.push(it); return it;
  }
  set(it, text) { if (it.last === text) return; it.last = text; it.L.text = text; it.L.fixed = true; this.paint(it.cv, it.L); it.tex.needsUpdate = true; }
  update(t, par) {
    let any = false;
    for (const { L, m, q } of this.items) {
      const [a, b] = L.t, rev = L.rev || 1.1, ex = L.exit || .7, on = t >= a && t <= b + ex; q.visible = on; if (!on) continue; any = true;
      const u = m.uniforms, k = lin(a, a + rev, t); u.k.value = 1 - Math.pow(1 - k, 1.8); u.o.value = lin(b, b + ex, t);
      const dr = L.drift === undefined ? 10 : L.drift, x = (L.x || 0) + (L.align === 'left' ? L.w / 2 - 46 : L.align === 'right' ? -L.w / 2 + 46 : 0);
      const z = 1 + (t - a) * .0035 * (L.grow === undefined ? 1 : L.grow);
      u.box.value.set(x, L.y + dr * (lin(a, b, t) - .5), L.w * z, L.h * z); u.par.value.set(par.x * -14, par.y * -14);
    }
    return any;
  }
}
