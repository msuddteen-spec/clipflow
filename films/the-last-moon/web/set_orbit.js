// Scene 3: the Earth-Moon system driven by the real hourly ephemeris (11-24 Dec 2026), tidal field lines, apparent-size comparison.
import { THREE, mat, U, V, ADD, OVER, track, ss, sm, lin, lerp, rng } from './core.js';
import { moonMat, earthMat, sphere } from './bodies.js';
export const KM = 60000;
export function orbit(T, D) {
  const scene = new THREE.Scene(), e = D.eph, n = e.length, L1 = e[n - 1][2]; // [hours from full, km, moon lon, sun lon]
  const az = l => (l - L1) * Math.PI / 180;           // full Moon direction = -Z
  const at = i => { const k = Math.min(n - 1.0001, Math.max(0, i)), a = k | 0, f = k - a; let d = e[a + 1][2] - e[a][2]; if (d < -180) d += 360; return [lerp(e[a][0], e[a + 1][0], f), lerp(e[a][1], e[a + 1][1], f), e[a][2] + d * f]; };
  const dir = l => V(-Math.sin(az(l)), 0, -Math.cos(az(l)));
  let iA = 0; for (let i = 0; i < n; i++) if (e[i][1] > e[iA][1]) iA = i;   // apogee, 11 Dec
  // orbit ribbon from ephemeris samples
  const R = 720, p = [], u = [], ix = []; for (let i = 0; i <= R; i++) { const s = at(i / R * (n - 1)), d = dir(s[2]), r = s[1] / KM; for (const w of [-1, 1]) { p.push(d.x * r, 0, d.z * r); u.push(i / R, w); } if (i < R) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); og.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); og.setIndex(ix);
  const om = mat(`out vec2 q;uniform float wd;void main(){q=uv;vec4 v=modelViewMatrix*vec4(position,1.);vec4 v2=modelViewMatrix*vec4(position*1.001,1.);vec2 d=normalize(v2.xy-v.xy+1e-6);v.xy+=d*uv.y*wd*-v.z;gl_Position=projectionMatrix*v;}`,
    `in vec2 q;uniform float pr,k,i0;void main(){float g=exp(-q.y*q.y*9.)+.10*exp(-q.y*q.y*1.6);float done=step(i0,q.x)*step(q.x,pr);float h=exp(-max(pr-q.x,0.)*26.)*done;float dash=step(.45,fract(q.x*150.));
     vec3 c=mix(vec3(.16,.24,.42)*mix(.55,1.,dash),vec3(1.,.80,.46)*(.55+h*3.),done);O=vec4(c*g*k*smoothstep(0.,.03,q.x),0.);}`, U({ pr: 0, k: 0, i0: iA / (n - 1), wd: .0032 }), { ...ADD, side: THREE.DoubleSide, depthTest: true });
  const ob = new THREE.Mesh(og, om); ob.frustumCulled = false; scene.add(ob);
  // gravitational potential sheet: height ~ -GM/r of both bodies (vertical scale exaggerated)
  const gm = mat(`uniform vec3 mp;out vec3 w;out float dep;void main(){vec3 q=vec3(position.x,0.,-position.y);float a=length(q.xz),b=length(q.xz-mp.xz);dep=1.55/(a+.62)+.42/(b+.40);q.y=-dep*.95-.55;w=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    `in vec3 w;in float dep;uniform float k,time;void main(){vec2 g=w.xz*1.25;vec2 f=max(fwidth(g),1e-4);vec2 q=abs(fract(g-.5)-.5)/f;float l=1.-min(min(q.x,q.y)/1.15,1.);float r=length(w.xz);float fade=smoothstep(11.5,4.,r);
     float pulse=exp(-pow((fract(r*.11-time*.16)-.5)*7.,2.));vec3 c=mix(vec3(.05,.10,.26),vec3(.30,.50,1.),sat(dep*.42));O=vec4(c*l*fade*k*(.45+pulse*.9),0.);}`, U({ mp: V(0, 0, 0), k: 0, time: 0 }), { ...ADD, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(26, 26, 200, 200), gm); sheet.frustumCulled = false; scene.add(sheet);
  // tidal acceleration field a = GMr/d^3 (2x,-y,-z): exact streamlines x=x0 e^2s, r=r0 e^-s, beads travel along them
  const F = new THREE.Group(), r = rng(8), P = [], a = []; const lines = 84, beads = 46;
  for (let i = 0; i < lines; i++) { const ph = r() * 6.283, sgn = i & 1 ? 1 : -1, x0 = .10 + .34 * r(), r0 = 2.35; for (let j = 0; j < beads; j++) { P.push(x0 * sgn, r0 * Math.cos(ph), r0 * Math.sin(ph)); a.push(j / beads, r(), i, 0); } }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('a', new THREE.Float32BufferAttribute(a, 4));
  const fm = mat(`in vec4 a;out vec4 c;uniform float time,k,pw,px;void main(){float s=fract(a.x+time*.085)*1.32;vec3 q=vec3(position.x*exp(2.*s),position.yz*exp(-s));float rr=length(q);vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;
     float lo=mix(1.,.04+.96*smoothstep(-.60,-.44,gl_Position.y/gl_Position.w),smoothstep(23.2,23.8,time)*(1.-smoothstep(26.2,26.8,time))); // keep the caption area clear
     float acc=length(vec3(2.*q.x,-q.yz));float e=smoothstep(1.04,1.22,rr)*smoothstep(3.6,2.1,rr);gl_PointSize=clamp((10.+20.*acc*.3)/-v.z*6.*px,1.5*px,22.*px);float ax=abs(q.x)/rr;c=vec4(mix(vec3(.24,.46,1.),vec3(1.,.74,.36),smoothstep(.35,.9,ax))*(.25+acc*.32)*k*pw*e*lo,1.);}`,
    `in vec4 c;void main(){vec2 p=gl_PointCoord*2.-1.;O=vec4(c.rgb*exp(-dot(p,p)*5.),0.);}`, U({ time: 0, k: 0, pw: 1, px: 1 }), ADD);
  const fp = new THREE.Points(fg, fm); fp.frustumCulled = false; F.add(fp);
  // equilibrium-tide shell: P2(cos) deformation, exaggerated
  const bm = mat(`uniform float am;out vec3 n,w;out float b;void main(){float c=normalize(position).x;b=(3.*c*c-1.)*.5;vec3 q=position*(1.05+am*b);vec4 v=modelMatrix*vec4(q,1.);w=v.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*v;}`,
    `in vec3 n,w;in float b;uniform float k;void main(){vec3 E=normalize(cameraPosition-w);float f=pow(1.-abs(dot(normalize(n),E)),2.2);O=vec4(vec3(.12,.36,1.)*(f*1.1+sat(b)*.12)*k,0.);}`, U({ am: .13, k: 0 }), ADD);
  F.add(new THREE.Mesh(sphere(96, 48), bm)); scene.add(F);
  const em = earthMat(T), earth = new THREE.Mesh(sphere(128, 64), em); scene.add(earth); em.uniforms.sun.value = V(0, .0, 1); em.uniforms.lights.value = 3;
  // the Moon, and its twin at the 31 May distance for the size comparison
  const mR = .5, mk = () => { const m = moonMat(T), o = new THREE.Mesh(sphere(192, 96), m); scene.add(o); return o; }, moon = mk(), may = mk();
  const ring = (rr, c) => { const m = mat(`out vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `in vec2 q;uniform float k,s;uniform vec3 c;void main(){float r=length(q),w=fwidth(r);float l=smoothstep(w*1.6,0.,abs(r-1.));float a=atan(q.y,q.x);float d=mix(1.,step(.5,fract(a*24.)),s);float tk=smoothstep(w*1.5,0.,abs(fract(a/PI*36.+.5)-.5)*.08)*step(1.02,r)*step(r,1.05);O=vec4(c*(l*d+tk*.6)*k,0.);}`, U({ k: 0, s: 0, c }), { ...ADD, depthTest: false }); const o = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), m); o.scale.setScalar(rr); scene.add(o); return o; };
  const rD = ring(mR * 1.004, V(1.2, .92, .5)), rM = ring(mR * 1.004 * 29.4127 / 33.4855, V(.5, .72, 1.2)); rM.material.uniforms.s.value = 1;
  const sepM = mat(`out vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `in vec2 q;uniform float k;void main(){O=vec4(vec3(1.,.86,.6)*exp(-pow((q.x-.5)*9.,2.))*smoothstep(0.,.2,q.y)*smoothstep(1.,.8,q.y)*k,0.);}`, U({ k: 0 }), { ...ADD, depthTest: false }), sep = new THREE.Mesh(new THREE.PlaneGeometry(.03, 1.4), sepM); scene.add(sep);
  const kI = track([[20.2, iA], [21.6, iA + (n - 1 - iA) * .05], [27.4, n - 1]]);
  const kd = track([[19.8, -3.6], [20.4, -3.7], [22.7, -13.2], [25.2, -10.6], [28.2, -3.95], [35.5, -3.75]]), kH = track([[20.0, 0], [22.7, 24], [25.2, 11.5], [28.2, 0]]), kT = track([[20.0, 0], [22.7, 57], [25.2, 45], [28.2, 0]]), kC = track([[20.4, 0], [22.8, .24], [25.4, .72], [28.0, 1]]);
  const st = { km: 0, hrs: 0 }, a0 = az(at(iA)[2]);
  return {
    scene, st, moon,
    update(t, cam, par) {
      const s = at(kI(t)), d = dir(s[2]), r = s[1] / KM; st.km = s[1]; st.hrs = s[0];
      const mp = d.clone().multiplyScalar(r); moon.position.copy(mp);
      // tidal locking: the near side (+X local) always faces Earth
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().negate(), V(0, 1, 0), V(0, 1, 0).cross(d))); moon.quaternion.copy(q); may.quaternion.copy(q); may.position.copy(mp);
      const psi = a0 * (1 - kC(t)), F0 = V(-Math.sin(psi), 0, -Math.cos(psi)), th = kT(t) * Math.PI / 180, H = kH(t), k = kd(t);
      const base = lerp(1, 0, ss(20.4, 22.4, t)) + ss(26, 28.2, t); // blend: distance measured from the Moon at both ends, from Earth in the overview
      cam.fov = 38; cam.position.copy(F0).multiplyScalar(k + r * base); cam.position.y = H + par.y * .4 * (1 - base * .8); cam.position.addScaledVector(V(-F0.z, 0, F0.x), par.x * .5 * (1 - base * .8) + .10 * Math.sin((t - 28) * .5) * ss(28, 30, t));
      const look = F0.clone().multiplyScalar(Math.cos(th)).addScaledVector(V(0, 1, 0), -Math.sin(th)); cam.up.copy(F0).multiplyScalar(Math.sin(th)).addScaledVector(V(0, 1, 0), Math.cos(th));
      const cmp = sm(27.2, 28.8, t); if (cmp > 0) look.lerp(mp.clone().add(V(0, -.16, 0)).sub(cam.position).normalize(), cmp).normalize(); else if (t < 20.6) look.lerp(mp.clone().add(V(0, .075, 0)).sub(cam.position).normalize(), 1 - ss(20.2, 20.6, t)).normalize();
      cam.lookAt(cam.position.clone().add(look)); cam.near = .2; cam.far = 90;
      const sys = win_(20.3, 21.5, 26.6, 28.0, t); om.uniforms.pr.value = kI(t) / (n - 1); om.uniforms.k.value = 1.25 * sys; gm.uniforms.k.value = .55 * sys; gm.uniforms.mp.value.copy(mp); gm.uniforms.time.value = t;
      F.quaternion.setFromUnitVectors(V(1, 0, 0), d); fm.uniforms.time.value = t; const tide = win_(22.6, 24.0, 26.8, 27.8, t); fm.uniforms.k.value = 1.5 * tide; fm.uniforms.pw.value = Math.pow(e[iA][1] / s[1], 3); bm.uniforms.k.value = tide * .9; bm.uniforms.am.value = .10 * Math.pow(e[iA][1] / s[1], 3);
      earth.rotation.y = -s[0] / 24 * 6.2832 * .25; earth.visible = t > 20.3 && t < 28; em.uniforms.sun.value.set(0, .15, 1).normalize();
      const split = sm(29.0, 30.4, t), re = ss(27.0, 28.4, t); for (const o of [moon, may]) { const u = o.material.uniforms; u.holo.value = lin(1.12, .0, re) * .999 + (re === 0 ? .001 : 0); if (re >= 1) u.holo.value = 0; u.time.value = t; u.sun.value.copy(d).negate().add(V(.35, .32, 0)).normalize(); u.gain.value = 1.5; u.flat_.value = .82; }
      const S = lerp(1, 29.4127 / 33.4855, split); moon.scale.setScalar(mR); may.scale.setScalar(mR * S); may.visible = t > 28.95; moon.material.uniforms.clipS.value = may.visible ? CL : 0; may.material.uniforms.clipS.value = -CL; may.material.uniforms.tint.value.set(.72, .84, 1.08);
      const fc = cam.position; for (const o of [rD, rM, sep]) { o.position.copy(mp); o.lookAt(fc); o.position.addScaledVector(fc.clone().sub(mp).normalize(), .02); }
      rD.material.uniforms.k.value = split * .9; rM.material.uniforms.k.value = split * .8; sepM.uniforms.k.value = split * .55 * (1 - ss(34, 35, t));
      return { focus: 6, ap: 0 };
    },
  };
}
const CL = 1, win_ = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x));
