// Scene 5 (zodiac of gold), 6 (letting go), 7 (eye -> cosmos -> 2027), 8 (final Moon).
import { THREE, mat, U, V, ADD, OVER, track, ss, sm, lin, lerp, rng, clamp, outExpo, inExpo } from './core.js';
import { moonMat, metalMat, sphere, shapes, letterGeo, samplePoints, worldLabel, makeDust, atmoMat } from './bodies.js';
const win = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x)), rad = Math.PI / 180;
const face = (o, dir) => { const x = dir.clone().normalize(), z = x.clone().cross(V(0, 1, 0)).normalize(), y = z.clone().cross(x); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };

export function zodiac(T, D) {
  const scene = new THREE.Scene(), r = rng(12), mm = moonMat(T), moon = new THREE.Mesh(sphere(192, 96), mm); scene.add(moon); face(moon, V(0, 0, 1));
  const N = 26000, A = new Float32Array(N * 3), B = new Float32Array(N * 3), S = new Float32Array(N * 4); const s = 1 / D.zupm, gl = D.zodiac.map(c => { const pts = shapes(c, s); return pts; });
  const gb = gl.map(sh => { const p = samplePoints(sh, 900, r, .55); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < 900; i++) { x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); y0 = Math.min(y0, p[i * 2 + 1]); y1 = Math.max(y1, p[i * 2 + 1]); } const m = Math.max(x1 - x0, y1 - y0); for (let i = 0; i < 900; i++) { p[i * 2] = (p[i * 2] - (x0 + x1) / 2) / m; p[i * 2 + 1] = (p[i * 2 + 1] - (y0 + y1) / 2) / m; } return p; });
  const P = (lam, R) => [Math.cos(lam * rad) * R, Math.sin(lam * rad) * R]; // ecliptic longitude runs anticlockwise
  for (let i = 0; i < N; i++) {
    let y = r() * 2 - 1, f = r() * 6.2832, q = Math.sqrt(1 - y * y); A.set([q * Math.cos(f), y, q * Math.sin(f)], i * 3);
    let x, z = (r() - .5) * .03, hot = .5, yy; const u = i / N;
    if (u < .20) { const R = [1.62, 1.58, 1.12, .84][(r() * 4) | 0]; [x, yy] = P(r() * 360, R + (r() - .5) * .006); hot = .45; }
    else if (u < .36) { const d = (r() * 360) | 0, L = d % 30 === 0 ? .46 : d % 10 === 0 ? .075 : d % 5 === 0 ? .05 : .026; [x, yy] = P(d, 1.58 - r() * L); hot = d % 30 === 0 ? .35 : .5; }
    else if (u < .92) { const k = (r() * 12) | 0, j = (r() * 900) | 0, g = gb[k], a = (k * 30 + 15) * rad, sz = .245, gx = g[j * 2] * sz, gy = g[j * 2 + 1] * sz; const c = Math.cos(a - Math.PI / 2), s2 = Math.sin(a - Math.PI / 2); x = Math.cos(a) * 1.34 + gx * c - gy * s2; yy = Math.sin(a) * 1.34 + gx * s2 + gy * c; hot = k === 3 || k === 9 ? 2.2 : .62; z = (r() - .5) * .05; }
    else { const R = .84 + Math.pow(r(), 2) * 1.3; [x, yy] = P(r() * 360, R); z = (r() - .5) * .28; hot = .18; }
    B.set([x, yy, z], i * 3); S.set([r(), r(), r(), hot], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('b', new THREE.BufferAttribute(B, 3)); g.setAttribute('s', new THREE.BufferAttribute(S, 4));
  const pm = mat(`in vec3 b;in vec4 s;out vec3 c;uniform mat4 ring;uniform float m,time,px,k,mR,ex;void main(){float t=smoothstep(0.,1.,sat_(m*1.7-s.x*.7));vec3 a=position*mR*(1.+.02*sin(time+s.y*6.));vec3 z=(ring*vec4(b,1.)).xyz;
     vec3 mid=mix(a,z,t);float w=sin(t*3.14159);vec3 sw=vec3(sin(s.y*40.+t*5.+time*.6),cos(s.z*40.+t*4.),sin(s.x*31.+t*6.));mid+=normalize(position+.3*sw)*w*(.55+.5*s.y);float an=w*1.9*(s.z-.2);mid.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*mid.xy;
     mid+=ex*(normalize(sw+vec3(0,1.2,0))*(1.+s.y*2.5)+vec3(0,2.,0)*s.x);vec4 v=modelViewMatrix*vec4(mid,1.);gl_Position=projectionMatrix*v;float tw=.6+.55*pow(.5+.5*sin(time*(1.+s.y*3.)+s.z*50.),4.);gl_PointSize=clamp((15.+11.*s.z*s.z)/-v.z*px*(1.+w*1.1),1.2*px,18.*px);c=mix(vec3(1.,.62,.24),vec3(1.,.86,.60),s.y)*(.42+s.w*1.1)*tw*k*(1.+w*1.2)*(1.-ex);}`.replace('in vec3 b;', 'float sat_(float x){return clamp(x,0.,1.);}in vec3 b;'),
    `in vec3 c;void main(){vec2 p=gl_PointCoord*2.-1.;O=vec4(c*exp(-dot(p,p)*4.6),0.);}`, U({ ring: new THREE.Matrix4(), m: 0, time: 0, px: 1, k: 0, mR: 1, ex: 0 }), ADD); const pts = new THREE.Points(g, pm); pts.frustumCulled = false; scene.add(pts);
  const grp = new THREE.Group(); scene.add(grp);
  const sunM = mat(`out vec3 n,w;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*v;}`, `in vec3 n,w;uniform sampler2D nz;uniform float time,k;void main(){vec3 N=normalize(n);float m=max(dot(N,normalize(cameraPosition-w)),0.);vec2 u=N.xy*.5;float q=texture(nz,u*1.2+time*.012).r*.5+texture(nz,u*3.-time*.02).r*.5;vec3 c=mix(vec3(1.6,.55,.12),vec3(3.4,2.2,1.),pow(m,.7)*smoothstep(.2,.8,q+m*.3));O=vec4(c*k,1.)*1.;O.a=k;}`, U({ nz: T.noise, time: 0, k: 0 }), { transparent: true }), sun = new THREE.Mesh(sphere(64, 32), sunM); sun.scale.setScalar(.125);
  const m2 = moonMat(T), mo = new THREE.Mesh(sphere(96, 48), m2); mo.scale.setScalar(.125); const e2 = new THREE.Mesh(sphere(64, 32), mat(`out vec3 n,w;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*v;}`, `in vec3 n,w;uniform float k;void main(){vec3 N=normalize(n);float f=pow(1.-max(dot(N,normalize(cameraPosition-w)),0.),2.);O=vec4((vec3(.02,.05,.13)+vec3(.28,.52,1.1)*f)*k,k);}`, U({ k: 0 }), { transparent: true })); e2.scale.setScalar(.075); scene.add(sun, mo, e2);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(`out vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `in vec2 q;uniform float k,time,g;void main(){float y=abs(q.y-.5)*2.;float a=exp(-pow((q.x-.5)*30.,2.))+.16*exp(-pow((q.x-.5)*8.,2.));float fl=.75+.25*sin(q.y*70.-time*7.);vec3 c=mix(vec3(1.4,.80,.30),vec3(.75,.90,1.35),smoothstep(.35,.65,q.y));O=vec4(c*a*fl*k*step(1.-g,1.-y+ .0001)*smoothstep(1.,.93,y),0.);}`, U({ k: 0, time: 0, g: 0 }), { ...ADD, side: THREE.DoubleSide, depthTest: false })); beam.scale.set(.22, 1.94, 1); scene.add(beam);
  // Moon's elongation from the Sun: 90 deg at First Quarter (17 Dec) -> 180 deg at Full Moon
  const sunL = 272.233, mooL = 92.233, kE = track([[51.6, 90], [56.0, 180], [62, 180]]), kRot = track([[49, -150], [53.4, -52], [56.4, -2.233], [62, -2.233]]), kTi = track([[49, -72], [53, -50], [56.4, -15], [62, -9]]);
  const st = { el: 90 };
  return { scene, st, moon, update(t, cam, par) {
    cam.fov = 38; cam.up.set(0, 1, 0); cam.position.set(par.x * .5 + .12 * Math.sin(t * .3), .12 + par.y * .4, track3(t)); cam.lookAt(0, lerp(0, -.10, ss(49, 52, t)), 0); cam.near = .1; cam.far = 50;
    const dis = lin(48.7, 50.6, t), m = lin(49.2, 52.4, t); mm.uniforms.diss.value = dis * 1.15 + (dis > 0 ? 1e-3 : 0); mm.uniforms.sun.value.set(-.2, .25, 1).normalize(); mm.uniforms.gain.value = 1.7; moon.visible = dis < 1; mm.uniforms.tint.value.set(1, lerp(.985, .82, dis), lerp(.95, .52, dis));
    const tilt = kTi(t) * rad, ro = kRot(t) * rad; const R = new THREE.Matrix4().makeRotationX(tilt).multiply(new THREE.Matrix4().makeRotationY(.10 * Math.sin(t * .4) * (1 - ss(54, 57, t)))).multiply(new THREE.Matrix4().makeRotationZ(ro)); // Cancer 2.233 deg comes to rest at the zenith
    const u = pm.uniforms; u.ring.value.copy(R); u.m.value = m; u.time.value = t; u.k.value = 1.15 * ss(48.7, 49.6, t); u.ex.value = Math.pow(lin(60.6, 62.4, t), 1.6);
    st.el = kE(t); const place = (o, lam, rr) => { const p = P(lam, rr); o.position.set(p[0], p[1], 0).applyMatrix4(R); }; const kk = ss(51.6, 52.8, t) * (1 - ss(60.8, 61.7, t)); place(sun, sunL, .98); place(mo, mooL - (180 - st.el), .98); face(mo, e2.position.clone().sub(mo.position)); m2.uniforms.sun.value.copy(sun.position).sub(mo.position).normalize(); m2.uniforms.al.value = kk; m2.uniforms.gain.value = 1.9; m2.uniforms.amb.value.set(.05, .06, .09); sunM.uniforms.k.value = kk; sunM.uniforms.time.value = t; e2.material.uniforms.k.value = kk; mo.visible = sun.visible = e2.visible = kk > 0;
    face(mo, V(-.1, 0, 1)); beam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeRotationX(tilt)); beam.material.uniforms.k.value = .9 * win(55.6, 56.3, 60.4, 61.4, t); beam.material.uniforms.g.value = outExpo(lin(55.8, 57.4, t)); beam.material.uniforms.time.value = t;
    st.sun = sun.position; return { focus: 5.2, ap: 0 };
  } };
  function track3(t) { return lerp(5.47, 9.75, sm(48.7, 53.5, t)) - lin(53.5, 61, t) * .35; }
}

export function words(T, D) {
  const scene = new THREE.Scene(), mm = moonMat(T), moon = new THREE.Mesh(sphere(192, 96), mm), r = rng(66); scene.add(moon); moon.position.set(0, 6.2, -9); face(moon, V(0, -.35, 1));
  const txt = ['ความกลัว', 'ความผิดหวัง', 'ความเสียใจ', 'สิ่งที่ควบคุมไม่ได้'], wd = [2.15, 2.5, 2.4, 2.72], ys = [1.42, .50, -.42, -1.30], tin = [62.8, 64.6, 66.4, 68.2], tout = [71.0, 71.9, 72.8, 73.7], Du = 2.3;
  const items = txt.map((s, i) => {
    const w = wd[i], m = metalMat(T); m.uniforms.W2.value = w; m.uniforms.seedy.value = i * .37; m.uniforms.scr.value = .55; m.uniforms.c0.value.set(.62, .68, .80); const o = new THREE.Mesh(letterGeo(D.glyph[s], w, .24, .014), m); scene.add(o);
    const n = 7000, sh = shapes(D.glyph[s].cmd, w / D.glyph[s].adv, -D.glyph[s].adv / 2, -330), p2 = samplePoints(sh, n, r, .35), p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let j = 0; j < n; j++) { p.set([p2[j * 2], p2[j * 2 + 1], (r() - .5) * .24], j * 3); a.set([r(), r(), r(), r()], j * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
    const pm = mat(`in vec4 a;out vec3 c;uniform sampler2D nz;uniform float t,W2,seedy,px,warm,Du;uniform vec3 to;uniform mat4 M;void main(){float d=(position.x/W2+.5)*.42+(position.y+.5)*.12+textureLod(nz,position.xy*.42+seedy,0.).r*.46;float age=t-d/1.12*Du-a.x*.10;
       vec3 q=(M*vec4(position,1.)).xyz;float life=2.6+a.y*2.0;float k=clamp(age/life,0.,1.);float e=k*k*(2.2-1.2*k);
       vec3 fl=vec3(sin(q.y*2.1+a.z*6.+age*1.3)+.6*sin(age*2.6+a.w*20.),.35*sin(age*1.9+a.x*20.),cos(q.x*2.3+a.w*6.+age*1.1))*(.10+.42*k)*smoothstep(0.,.8,age);
       vec3 path=mix(q,to+(a.xyz-.5)*vec3(1.2,1.2,1.2),e);path.x+=sin(e*3.14159)*(a.z-.5)*1.5;path+=fl*(1.-k*k);vec4 v=viewMatrix*vec4(path,1.);gl_Position=projectionMatrix*v;
       float on=step(0.,age)*smoothstep(1.,.78,k);gl_PointSize=clamp((10.+16.*a.w*a.w)/-v.z*px*4.2*(1.-.4*k),1.3*px,16.*px)*max(on,.001);
       vec3 cold=vec3(.55,.74,1.15),gold=vec3(1.25,.78,.34);c=mix(cold,gold,sat_(warm+k*.8))*on*(.24+.9*a.y*a.y)*(1.+2.4*exp(-max(age,0.)*3.));}`.replace('in vec4 a;', 'float sat_(float x){return clamp(x,0.,1.);}in vec4 a;'),
      `in vec3 c;void main(){vec2 p=gl_PointCoord*2.-1.;O=vec4(c*exp(-dot(p,p)*4.6),0.);}`, U({ nz: T.noise, t: -1, W2: w, seedy: i * .37, px: 1, warm: 0, Du, to: moon.position, M: new THREE.Matrix4() }), ADD); const pts = new THREE.Points(g, pm); pts.frustumCulled = false; scene.add(pts);
    return { o, m, pm, pts, i };
  });
  const dust = makeDust(420, 7, 21); scene.add(dust); const st = {};
  const kc = track([[61.4, [0, .1, 8.6]], [63.4, [.35, .05, 7.6]], [70, [-.35, 0, 7.3]], [74.4, [0, .5, 7.9]], [76.2, [0, 2.2, 6.2]], [78.4, [0, 5.4, -4.6]]]), kl = track([[61.4, .15], [71, .15], [74.6, .9], [76.8, 5.9], [78.4, 6.2]]);
  return { scene, st, moon, update(t, cam, par) {
    const c = kc(t), warm = ss(71.0, 75.5, t); cam.fov = 40; cam.up.set(0, 1, 0); cam.position.set(c[0] + par.x * .5, c[1] + par.y * .3, c[2]); cam.lookAt(c[0] * .2, kl(t), t > 74 ? lerp(0, -9, ss(74, 77, t)) : 0); cam.near = .1; cam.far = 60;
    mm.uniforms.sun.value.set(-.35, .25, 1).normalize(); mm.uniforms.gain.value = lerp(.9, 1.9, warm); mm.uniforms.tint.value.set(1, lerp(1, .87, warm), lerp(1.1, .66, warm)); mm.uniforms.rimK.value = .3; moon.scale.setScalar(1.25); 
    items.forEach(({ o, m, pm, i }) => {
      const a = t - tin[i], fall = clamp(a / .62), z = 1 - fall; const drop = a < 0 ? 1 : z * z * z, shock = a > .62 ? Math.exp(-(a - .62) * 5.5) * Math.sin((a - .62) * 21) : 0; o.visible = a > 0 && t < tout[i] + Du + .1;
      o.position.set(0, ys[i] + drop * 1.6 - shock * .035 + .012 * Math.sin(t * .7 + i), drop * 3.2 - .12 * Math.abs(shock)); o.rotation.set(-drop * 1.1 + shock * .05, .14 * Math.sin(t * .33 + i * .9), drop * .22 * (i & 1 ? 1 : -1) + shock * .012); o.updateMatrixWorld();
      m.uniforms.al.value = ss(0, .22, a); m.uniforms.sun.value.set(.35 * Math.sin(t * .5 + i), .72, .62).normalize(); m.uniforms.gain.value = .95 + .9 * Math.exp(-Math.max(0, a - .6) * 2.6) * (a > .6 ? 1 : 0); m.uniforms.warm.value = warm * .9; const dd = (t - tout[i]) / Du; m.uniforms.diss.value = clamp(dd, 0, 1) * 1.12; pm.uniforms.t.value = t - tout[i]; pm.uniforms.warm.value = warm; pm.uniforms.M.value.copy(o.matrixWorld);
    });
    dust.material.uniforms.time.value = t; dust.material.uniforms.k.value = .5; dust.material.uniforms.tint.value.set(1, lerp(1.1, .8, warm), lerp(1.35, .5, warm)); dust.material.uniforms.drift.value.set(.01, .10, .02); st.warm = warm; return { focus: 7, ap: 0 };
  } };
}

export function eye(T) {
  const scene = new THREE.Scene();
  // eyelashes: 150 tapered strokes painted once, then lensed by the shader
  const lc = document.createElement('canvas'); lc.width = 1536; lc.height = 1024; const x = lc.getContext('2d'), r = rng(31); x.lineCap = 'round'; x.strokeStyle = '#fff'; // coords: [-2.4,2.4] x [-1.6,1.6]
  const X = u => (u + 2.4) / 4.8 * 1536, Y = v => (1.6 - v) / 3.2 * 1024, up = u => .80 - .20 * u * u + .02 * u, lo = u => -.86 + .15 * u * u;
  const lash = (u, v, a, len, w, bend) => { let px = u, py = v, an = a; for (let i = 0; i < 26; i++) { const nx = px + Math.cos(an) * len / 26, ny = py + Math.sin(an) * len / 26; x.lineWidth = w * (1 - i / 26) + .7; x.beginPath(); x.moveTo(X(px), Y(py)); x.lineTo(X(nx), Y(ny)); x.stroke(); px = nx; py = ny; an += bend / 26; } };
  for (let i = 0; i < 118; i++) { const u = -2.1 + 4.2 * (i + r() * .9) / 118, a = -Math.PI / 2 + u * .30 + (r() - .5) * .34; lash(u, up(u) + .03, a, .30 + r() * .26, 6.5, (u < 0 ? -1 : 1) * (1.5 + r() * .7)); }
  for (let i = 0; i < 74; i++) { const u = -1.9 + 3.8 * (i + r()) / 74, a = -Math.PI / 2 + u * .42 + (r() - .5) * .4; lash(u, lo(u) - .02, a, .15 + r() * .15, 3.6, (u < 0 ? -1 : 1) * .5); }
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.NoColorSpace; lt.generateMipmaps = true; lt.minFilter = THREE.LinearMipmapLinearFilter;
  const m = mat(`out vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    `in vec2 q;uniform sampler2D ir,ih,nz,moon,sky,la;uniform float zoom,pupil,time,mr,open_,uni,fadeS,warm;uniform vec2 off,gaze,mc;
    float up(float u){return .80-.20*u*u+.02*u-(1.-open_)*1.5;} float lo(float u){return -.86+.15*u*u;}
    vec3 skyL(vec3 d){d=normalize(d);vec2 u=vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(d.y)/PI);vec3 c=textureLod(sky,u,0.).rgb;return c*c;}
    void main(){vec2 p=(q*vec2(1.,1.77778)*zoom+off);vec2 e=p-gaze;float r=length(e),px=zoom/540.;vec3 L=normalize(vec3(.12,.62,.78));
     // sclera: wet sphere with capillaries
     float R=2.05;vec3 N=normalize(vec3(p,sqrt(max(R*R-dot(p,p),.05))));float v1=texture(nz,p*.13+.1).r,v2=texture(nz,p*.31+v1*.5).g;float vein=smoothstep(.035,.0,abs(v2-.5))*smoothstep(.95,1.9,abs(p.x))*.55+smoothstep(.02,.0,abs(texture(nz,p*.7+v2*.3).r-.5))*smoothstep(1.05,1.8,abs(p.x))*.3;
     vec3 c=mix(vec3(.40,.385,.40),vec3(.46,.12,.08),vein)*(.10+.95*max(dot(N,L),0.));c*=mix(1.,.55,smoothstep(1.35,.98,r));c+=vec3(.05,.02,.015)*smoothstep(1.2,2.,abs(p.x));
     // iris: seen through the refracting cornea, fibres shaded as relief
     float edge=1.+.012*sin(atan(e.y,e.x)*7.)+.008*sin(atan(e.y,e.x)*13.+1.);
     if(r<edge+.06){vec2 rf=e*(1.-.10*(1.-r*r))+L.xy*(-.028)*(1.-r);float rr=length(rf);float a=atan(rf.y,rf.x)/(2.*PI)+.5;float ra=(rr-pupil)/(1.-pupil);vec2 uv=vec2(a,clamp(ra,0.003,.997));
       vec2 gx=vec2(1./2048.,0.),gy=vec2(0.,1./512.);vec2 ddx=dFdx(rf)*vec2(.16,1.),ddy=dFdy(rf)*vec2(.16,1.);
       vec3 I=textureLod(ir,uv,0.).rgb;I*=I;float h=textureLod(ih,uv,0.).r,hx=textureLod(ih,uv+gx*1.5,0.).r-textureLod(ih,uv-gx*1.5,0.).r,hy=textureLod(ih,uv+gy*1.5,0.).r-textureLod(ih,uv-gy*1.5,0.).r;
       vec2 er=rf/max(rr,1e-4),et=vec2(-er.y,er.x);vec3 n=normalize(vec3((-hx*et*1.0-hy*er*.8)*3.6-er*.22,1.));float d=max(dot(n,normalize(vec3(-L.x*.8,-L.y*.55+.1,.72))),0.);
       float caus=pow(max(dot(er,normalize(vec2(-.12,-1.))),0.),2.)*smoothstep(.25,.95,rr);vec3 k=I*(.20+1.25*d+caus*2.3)*mix(vec3(1.),vec3(1.15,.95,.7),warm);k*=1.-.72*smoothstep(.10,.95,e.y)*.9;k=k/(1.+k*1.5);k=mix(vec3(dot(k,vec3(.4,.5,.1))),k,.80)*vec3(1.0,.86,.86)*.86;
       k*=smoothstep(0.,.035,ra);k=mix(k,vec3(.010,.009,.012),smoothstep(.76,.97,rr/edge)*.93);c=mix(k,c,smoothstep(edge-.055,edge+.055,r));}
     // the reflected Moon, which opens into the cosmos
     vec2 mq=(p-mc)/mr;float ml=length(mq);
     vec3 cor=vec3(0);cor+=vec3(.10,.15,.28)*smoothstep(.9,.0,length((p-vec2(0.,.52))*vec2(.62,1.7)))*.22*step(r,1.1);
     c+=cor;
     if(ml<1.25){float z=sqrt(max(1.-ml*ml,0.));vec3 mn=vec3(mq,z);vec2 uv=vec2(.5+atan(mn.x,mn.z)/(2.*PI),.5+asin(clamp(mn.y,-1.,1.))/PI);vec3 M=textureLod(moon,uv,clamp(log2(px/mr*650.),0.,6.)).rgb*vec3(1.,.97,.9)*mix(.85,1.9,smoothstep(.12,.7,zoom))*smoothstep(1.,.93,ml);
       vec3 dir=normalize(vec3(mq*(.45+.55*z*z)*.55,-1.));vec3 S=skyL(dir.zyx)*1.1;vec2 g=mq*(1.+.5*(1.-z))*26./(1.+uni*2.);vec2 ci=floor(g);float st=0.;for(int i=0;i<2;i++){vec2 cc=floor(g);vec2 f=fract(g)-.5-(vec2(h12(cc+3.),h12(cc+9.))-.5)*.7;float hh=h12(cc);st+=exp(-dot(f,f)*(120.+700.*hh))*step(.55,hh)*(.4+3.*pow(h12(cc+5.),4.));g=rot(.7)*g*1.9+5.;}S+=vec3(.8,.9,1.1)*st;
       float inn=smoothstep(1.,.965,ml);float u2=smoothstep(0.,1.,sat(uni*1.6-ml*.5));vec3 K=mix(M,S*inn,u2);c=mix(c,vec3(0.),inn*u2);c=mix(c+K*(1.-u2),K,u2*inn);float ring=exp(-pow((ml-.985)/.028,2.));c+=vec3(1.1,.95,.7)*ring*u2*(1.+.6*sin(atan(mq.y,mq.x)*3.+time))*.16;}
     c+=vec3(.8,.9,1.2)*exp(-ml*ml*1.1)*.10*(1.-uni);
     // tear line, lids, skin
     float U=up(p.x),D=lo(p.x);float sh=smoothstep(U,U-.42,p.y);c*=.18+.82*sh;c*=.45+.55*smoothstep(D,D+.22,p.y);c+=vec3(.7,.8,1.)*exp(-pow((p.y-D-.035)/.012,2.))*.22*(.5+.5*texture(nz,vec2(p.x*.7,.2)).r)*smoothstep(1.6,.3,abs(p.x-.1));
     float du=p.y-U,dl=D-p.y;float sk=max(du,dl);
     if(sk>-.03){float n1=texture(nz,p*.9).r,n2=texture(nz,p*2.6).r,n3=texture(nz,p*vec2(.35,1.4)).g;float fold=exp(-pow((du-.36-.06*p.x*p.x*.4)/.05,2.));float f2=exp(-pow((dl-.30)/.07,2.))*.5;float bump=(n1-.5)*.8+(n2-.5)*.9;
       float form=du>dl?smoothstep(.0,.20,du)*smoothstep(1.35,.30,du):smoothstep(0.,.16,dl)*smoothstep(1.15,.1,dl)*.62;vec3 S=vec3(.300,.170,.115)*(.06+form*.52*(1.+bump*.5))*(1.-fold*.82)*(1.-f2*.6);S+=vec3(.55,.62,.80)*pow(sat(form*(.80+bump*.35)),5.)*.09;S*=mix(vec3(.62,.80,1.25),vec3(1.1,.95,.8),.30+warm*.4);S*=smoothstep(2.4,.7,length(p*vec2(.85,1.)));
       float rimw=smoothstep(.075,.0,abs(sk-.03));S=mix(S,vec3(.24,.115,.095)*(du>dl?.35:.75)+vec3(.25)*pow(n2,5.)*rimw,rimw*.75);c=mix(c,S,smoothstep(-.012,.012,sk));}
     vec2 lu=vec2((p.x+2.4)/4.8,(p.y+(1.-open_)*1.5+1.6)/3.2);float ls=textureLod(la,lu,clamp(log2(1./max(px*320.,1e-4))*0.+.6+abs(p.x)*.7,0.,4.)).a;c*=1.-ls*.93;c+=vec3(.10,.13,.20)*ls*.05;
     O=vec4(c*fadeS,1.);}`,
    U({ ir: T.iris, ih: T.iris_h, nz: T.noise, moon: T.moon, sky: T.sky, la: lt, zoom: 1, pupil: .3, time: 0, mr: .2, open_: 1, uni: 0, fadeS: 1, warm: .5, off: new THREE.Vector2(), gaze: new THREE.Vector2(), mc: new THREE.Vector2(0, .06) }), { depthTest: false, depthWrite: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; scene.add(q); const mr = .175, mcY = .05, st = {};
  // zoom = iris radii per half-width. begins and ends inside the reflected Moon
  const lz = track([[77.8, Math.log(mr * .66)], [78.5, Math.log(mr * .78)], [80.3, Math.log(1.42)], [81.9, Math.log(1.24)], [83.2, Math.log(.36)], [84.3, Math.log(.035)]]);
  return { scene, st, moon: null, update(t, cam, par) {
    const u = m.uniforms; u.time.value = t; u.zoom.value = Math.exp(lz(t)); const w = 1 - ss(78.4, 80.2, t) + ss(82, 83.4, t); const sac = .010 * (ss(80.7, 80.74, t) - ss(81.35, 81.39, t)); u.gaze.value.set(sac + par.x * -.03, sac * .4 + par.y * -.03); u.off.value.set(0, lerp(-.02, mcY, w)); u.mc.value.set(sac * .4, mcY);
    u.pupil.value = lerp(.40, .29, ss(79.4, 80.9, t)) + .012 * Math.sin(t * 3.1) + .20 * ss(81.8, 83.3, t); u.uni.value = ss(81.7, 83.3, t); u.mr.value = mr * (1 + .5 * ss(82, 83.6, t)); u.open_.value = 1; cam.near = .1; cam.far = 10; return { focus: 5, ap: 0 };
  } };
}

export function cosmos(T, D) {
  const scene = new THREE.Scene(), r = rng(2027), N = 30000, w = 2.02, mk = k => samplePoints(shapes(D.glyph[k].cmd, w / D.glyph[k].adv, -D.glyph[k].adv / 2, -330), N, r, .34), a = mk('2026'), b = mk('2027');
  const P0 = new Float32Array(N * 3), P1 = new Float32Array(N * 3), P2 = new Float32Array(N * 3), P3 = new Float32Array(N * 3), S = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const f = r() * 6.2832, y = r() * 2 - 1, q = Math.sqrt(1 - y * y), R = 2.2 + Math.pow(r(), .6) * 9; P0.set([q * Math.cos(f) * R, y * R * 1.5, q * Math.sin(f) * R - 3.], i * 3); const z = (r() - .5) * .30; P1.set([a[i * 2], a[i * 2 + 1], z], i * 3); P2.set([b[i * 2], b[i * 2 + 1], z], i * 3); const y2 = r() * 2 - 1, f2 = r() * 6.2832, q2 = Math.sqrt(1 - y2 * y2); P3.set([q2 * Math.cos(f2), y2, q2 * Math.sin(f2)], i * 3); S.set([r(), r(), r(), r()], i * 4); }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', P0, 3], ['p1', P1, 3], ['p2', P2, 3], ['p3', P3, 3], ['s', S, 4]]) g.setAttribute(k, new THREE.BufferAttribute(v, n));
  const m = mat(`float sat_(float x){return clamp(x,0.,1.);}float ez(float x){x=sat_(x);return x*x*x*(x*(x*6.-15.)+10.);}in vec3 p1,p2,p3;in vec4 s;out vec3 c;uniform float a,b,d,e,time,px,k,ry,mR,hot;
     vec3 swirl(vec3 p,float an){float c=cos(an),s=sin(an);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}
     void main(){float ka=ez(a*1.5-s.x*.5),kb=ez(b*1.35-s.y*.35),kd=ez(d*1.45-s.z*.45),ke=ez(e*1.5-s.x*.5);
      vec3 q0=swirl(position,time*.05+(1.-ka)*.6);vec3 q=mix(q0,p1,ka);q=mix(q,swirl(q,2.6*(s.w-.3)),sin(ka*3.14159)*.55);
      vec3 dir=normalize(vec3(p1.xy*.8,.35)+(s.xyz-.5)*1.7);vec3 burst=p1+dir*(.7+2.6*s.w*s.w)+vec3(sin(time*1.4+s.x*30.),cos(time*1.2+s.y*30.),sin(time+s.z*30.))*.10;q=mix(q,burst,kb);
      vec3 t2=p2;q=mix(q,mix(swirl(burst,1.8*(s.y-.5)*sin(kd*3.14159)),t2,kd),step(.0001,kd));
      vec3 orb=swirl(p3,time*.15)*mR+vec3(0.,.10,0.);vec3 way=vec3(sin(s.x*6.28+ke*7.),cos(s.x*6.28+ke*7.)*.8,cos(s.y*6.))*(.9+s.z)*sin(ke*3.14159)*.32;q=mix(q,orb,ke)+way;
      float fm=max(ka*(1.-kb),kd)*(1.-ke);q.xz=mat2(cos(ry*fm),-sin(ry*fm),sin(ry*fm),cos(ry*fm))*q.xz;
      vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;float tw=.65+.5*pow(.5+.5*sin(time*(1.5+s.y*4.)+s.z*60.),3.);float z=max(-v.z,.05);
      gl_PointSize=clamp((7.+15.*pow(s.w,3.))/z*px*4.6*(1.+.7*(1.-fm)),1.2*px,26.*px);vec3 sil=mix(vec3(.60,.76,1.15),vec3(1.05,1.05,1.1),s.y),gol=mix(vec3(1.2,.64,.22),vec3(1.3,1.,.62),s.y);
      c=mix(mix(vec3(.8,.9,1.1),sil,ka),gol,max(kd,kb*.7))*(.20+.75*pow(s.w,2.))*tw*k*(1.+hot)*smoothstep(.1,.8,z);}`,
    `in vec3 c;void main(){vec2 p=gl_PointCoord*2.-1.;O=vec4(c*exp(-dot(p,p)*4.8),0.);}`, U({ a: 0, b: 0, d: 0, e: 0, time: 0, px: 1, k: 1, ry: 0, mR: .92, hot: 0 }), ADD); const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  const mm = moonMat(T), moon = new THREE.Mesh(sphere(192, 96), mm); moon.scale.setScalar(.92); moon.position.y = .10; scene.add(moon); const dust = makeDust(360, 9, 5); scene.add(dust);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), mat(`out vec2 q;void main(){q=position.xy/.92;vec4 v=modelViewMatrix*vec4(0,0,0,1);v.xy+=position.xy;gl_Position=projectionMatrix*v;}`, `in vec2 q;uniform float k;void main(){float r=length(q);O=vec4((vec3(.45,.60,1.)*exp(-(r-1.)*2.2)*.16+vec3(1.,.8,.5)*exp(-(r-1.)*7.)*.10)*k*step(1.,r)*smoothstep(4.8,2.5,r),0.);}`, U({ k: 0 }), ADD)); halo.position.y = .10; scene.add(halo);
  const kz = track([[83.0, 8.6], [84.6, 6.9], [87.4, 6.3], [92, 6.05], [94.5, 6.4], [102.6, 13.5]]), st = {};
  return { scene, st, moon, update(t, cam, par) {
    const u = m.uniforms; u.time.value = t; u.a.value = lin(83.6, 86.05, t); u.b.value = outExpo(lin(87.75, 89.0, t) * .8) * lin(87.75, 87.9, t); u.d.value = lin(88.15, 90.05, t); u.e.value = lin(92.0, 94.6, t); u.ry.value = .28 * Math.sin((t - 84) * .62) ; u.hot.value = 1.5 * Math.exp(-Math.pow((t - 86.05) / .28, 2)) + 1.9 * Math.exp(-Math.pow((t - 87.85) / .20, 2)) + 1.8 * Math.exp(-Math.pow((t - 90.05) / .3, 2)); u.k.value = .80 * ss(83, 84, t) * (1 - ss(94.2, 95.6, t));
    cam.fov = 38; cam.up.set(0, 1, 0).applyAxisAngle(V(0, 0, 1), .05 * Math.sin(t * .2)); const z = kz(t); cam.position.set(par.x * .6 + .12 * Math.sin(t * .31), par.y * .4, z); const f = ss(93, 97, t); cam.lookAt(0, lerp(-.06, -.02 - .055 * z * f * .55, f), 0); cam.near = .1; cam.far = 60;
    const mk = ss(93.6, 95.2, t); moon.visible = mk > 0; mm.uniforms.al.value = mk; mm.uniforms.sun.value.set(-.42, .30, 1).normalize(); mm.uniforms.gain.value = 1.65; mm.uniforms.tint.value.set(1, .965, .90); mm.uniforms.rimK.value = .15; const ya = -.1 + (t - 94) * .006; face(moon, V(Math.sin(ya), .02, Math.cos(ya))); halo.material.uniforms.k.value = mk;
    dust.material.uniforms.time.value = t; dust.material.uniforms.k.value = .35; return { focus: 6, ap: 0 };
  } };
}
