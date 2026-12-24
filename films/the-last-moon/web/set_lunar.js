// Scenes 1-2: one unbroken move from the lunar limb, over the craters, out to the full disc above Earth.
import { THREE, mat, U, V, track, ss, sm, lerp, clamp, lin, outExpo } from './core.js';
import { moonMat, earthMat, atmoMat, sphere, letterGeo, metalMat } from './bodies.js';
export function lunar(T, D) {
  const scene = new THREE.Scene(), rad = Math.PI / 180, la = -9 * rad, lo = 9 * rad;
  const C = V(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)), A = V(0, 1, 0).cross(C).normalize(), B = C.clone().cross(A);
  const mm = moonMat(T), moon = new THREE.Mesh(sphere(320, 160), mm); scene.add(moon);
  // high-resolution terrain patch lying on the real sphere; its rim dips under the global surface
  const N = 420, g = new THREE.PlaneGeometry(1, 1, N, N);
  const tm = mat(`uniform sampler2D hm;uniform vec3 C,A,B;uniform vec2 hr;uniform float lift_;out vec2 q;out vec3 w;out float ed;
    float H(ivec2 i){vec3 t=texelFetch(hm,clamp(i,ivec2(0),ivec2(1023)),0).rgb*255.;return mix(hr.x,hr.y,(t.r*256.+t.g)/65535.);}
    void main(){q=uv;vec2 p=uv*1024.-.5;ivec2 i=ivec2(floor(p));vec2 f=fract(p);float h=mix(mix(H(i),H(i+ivec2(1,0)),f.x),mix(H(i+ivec2(0,1)),H(i+ivec2(1,1)),f.x),f.y);
     vec2 s=(uv-.5)*.5;float e=max(abs(uv.x-.5),abs(uv.y-.5))*2.;ed=smoothstep(1.,.72,e);vec3 d=normalize(C+A*s.x+B*s.y);w=d*(1.+mix(-.006,.0016+h,ed)*lift_);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `in vec2 q;in vec3 w;in float ed;uniform sampler2D nm,al,det,map;uniform vec3 C,A,B,sun;uniform float gain,blend;
     void main(){vec3 up=normalize(w),b=normalize(B-up*dot(B,up)),a=cross(b,up);
      vec3 t=texture(nm,q).rgb,d=texture(det,q*11.).rgb;vec2 g=(t.rg-.5)*2.4+(d.rg-.5)*1.05;vec3 n=normalize(a*g.x+b*g.y+up);
      float se=dot(sun,up),sh=dot(sun,b),tn=se/max(sh,.05);float hz=t.b*t.b*1.2,hd=d.b*d.b*1.2*.55;
      float vis=smoothstep(-.035,.035,tn-hz)*smoothstep(-.05,.05,tn-hd);vis=mix(vis,1.,blend);
      vec3 E=normalize(cameraPosition-w);float m0=max(dot(n,sun),0.),mv=max(dot(n,E),0.);float I=mix(m0*1.25,m0/(m0+mv+.08)*1.6,.45)*vis*smoothstep(-.01,.03,se+.01);
      vec3 lp=up;vec2 uv=vec2(fract(atan(lp.z,-lp.x)/(2.*PI)),1.-acos(lp.y)/PI);float ma=textureLod(map,uv,0.).r;
      float alb=(.34+(texture(al,q).r-.5)*.5)*mix(1.,ma/.42,.5);vec3 c=vec3(1.,.985,.955)*alb*I*gain;
      c+=vec3(.0012,.0018,.0036)*alb*2.; O=vec4(c,1.);}`,
    U({ hm: T.terrain_h, nm: T.terrain_n, al: T.terrain_a, det: T.detail_n, map: T.moon, C, A, B, hr: new THREE.Vector2(-0.005254248, 0.0042865393), lift_: 1, sun: V(0, 1, 0), gain: 2.6, blend: 0 }), { side: THREE.DoubleSide });
  const ter = new THREE.Mesh(g, tm); ter.frustumCulled = false; scene.add(ter);
  // Earth's limb, physically between us and the Moon
  const eR = 4, eC = C.clone().multiplyScalar(7.2 - 4.5).addScaledVector(B, -5.02).addScaledVector(A, .25);
  const em = earthMat(T), earth = new THREE.Mesh(sphere(256, 128), em); earth.scale.setScalar(eR); earth.position.copy(eC); scene.add(earth);
  // turn the globe so that Southeast Asia and Japan sit on the visible limb
  const ll = (la, lo) => V(-Math.cos((lo + 180) * rad) * Math.cos(la * rad), Math.sin(la * rad), Math.sin((lo + 180) * rad) * Math.cos(la * rad));
  { const p = ll(24, 118), n = V(0, 1, 0).sub(p.clone().multiplyScalar(p.y)).normalize(), e = n.clone().cross(p); const m0 = new THREE.Matrix4().makeBasis(e, n, p), P = B.clone().multiplyScalar(.80).addScaledVector(C, .60).normalize(), Nn = B.clone().multiplyScalar(.60).addScaledVector(C, -.80).normalize(), Ee = Nn.clone().cross(P); const m1 = new THREE.Matrix4().makeBasis(Ee, Nn, P); earth.quaternion.setFromRotationMatrix(m1.multiply(m0.transpose())); }
  const am = atmoMat(), atm = new THREE.Mesh(sphere(128, 64), am); atm.scale.setScalar(eR * 1.09); atm.position.copy(eC); scene.add(atm); am.uniforms.ctr.value = eC; am.uniforms.R.value = eR; am.uniforms.H.value = .055;
  // title: bevelled metal, standing 1.7 lunar radii behind the Moon, truly occluded by it
  const titles = [['THE LAST', 2.55, .10], ['MOON', 3.02, .26]].map(([s, w, d]) => { const m = metalMat(T); m.uniforms.W2.value = w; const o = new THREE.Mesh(letterGeo(D.glyph[s], w, d, .016), m); const gr = new THREE.Group(); gr.add(o); gr.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(A, B, C)); scene.add(gr); return { gr, m, o }; });
  const kS = track([[0, -.21], [2.5, -.19], [8, -.02], [9.4, 0]]), kH = track([[0, .115], [2.4, .105], [5.5, .062], [7.9, .075]]), kP = track([[0, 26.5], [2.2, 27], [4, 33], [6, 50], [8.2, 84], [9.2, 90]]), kE = track([[0, -14.2], [2.2, -13.0], [3.6, -10.6], [5.6, 9], [8, 21], [8.9, 46], [10, 74]]), kR = track([[0, .24], [3, .20], [7.5, 0]]);
  const st = { moonScreen: 1 };
  return {
    scene, st, moon,
    update(t, cam, par) {
      const s = kS(t), out = sm(7.7, 10.35, t), zoom = lin(7.7, 10.35, t);
      let h = kH(t); if (t > 7.7) { const e = Math.pow(zoom, 1.0); const k = e < .5 ? .5 * Math.pow(2, 14 * e - 7) : 1 - .5 * Math.pow(2, -14 * e + 7); h = Math.exp(lerp(Math.log(h), Math.log(6.2), clamp(k))); }
      if (t > 10.3) h += (t - 10.3) * .035;
      const P = C.clone().multiplyScalar(Math.cos(s)).addScaledVector(B, Math.sin(s)), F = B.clone().multiplyScalar(Math.cos(s)).addScaledVector(C, -Math.sin(s)), th = kP(t) * rad;
      const look = F.clone().multiplyScalar(Math.cos(th)).addScaledVector(P, -Math.sin(th)), up = F.clone().multiplyScalar(Math.sin(th)).addScaledVector(P, Math.cos(th)); up.applyAxisAngle(look, kR(t));
      cam.fov = 38; cam.position.copy(P).multiplyScalar(1 + h); const lift = .16 * out; cam.position.addScaledVector(B, lift).addScaledVector(A, .22 * Math.sin((t - 10) * .16) * out);
      cam.position.addScaledVector(A, par.x * .25 * out).addScaledVector(B, par.y * .25 * out);
      cam.up.copy(up); cam.lookAt(cam.position.clone().addScaledVector(look, 1).addScaledVector(A, -(par.x * .034 + .030 * Math.sin((t - 10) * .16)) * out)); cam.near = Math.max(.004, h * .08); cam.far = 60;
      const E = kE(t) * rad, sun = B.clone().multiplyScalar(Math.cos(E)).addScaledVector(C, Math.sin(E)).addScaledVector(A, -.32 * out).normalize();
      const tb = ss(.32, .95, h); tm.uniforms.sun.value.copy(sun); tm.uniforms.blend.value = tb; ter.visible = h < 1.1; tm.uniforms.lift_.value = 1 - 1.1 * ss(.55, 1.1, h); tm.uniforms.gain.value = lerp(9, 1.35, ss(3.2, 5.6, t)) * lerp(1, .62, ss(7.5, 9, t));
      const u = mm.uniforms; u.sun.value.copy(sun); u.gain.value = lerp(lerp(7, .8, ss(3.2, 5.6, t)), .78, out); u.bump.value = 1.7; u.flat_.value = lerp(.3, .82, out); u.time.value = t; u.holo.value = lin(18.9, 20.1, t); u.rimK.value = .10 * out; 
      const es = B.clone().multiplyScalar(.50).addScaledVector(A, -.86).addScaledVector(C, -.10 - .1 * lin(9, 20, t)).normalize(); em.uniforms.sun.value.copy(es); am.uniforms.sun.value.copy(es); em.uniforms.cs.value = t * .0004; em.uniforms.gain.value = .55; am.uniforms.k.value = .8; u.amb.value.set(.0008, .0012, .0026); earth.visible = atm.visible = h > .8 && t < 20.4;
      const sink = sm(18.6, 20.3, t); const off = B.clone().multiplyScalar(-2.6 * sink); earth.position.copy(eC).add(off); atm.position.copy(earth.position); am.uniforms.ctr.value.copy(earth.position);
      titles.forEach(({ gr, m, o }, i) => {
        const r = outExpo(lin(9.95 + i * .0, 12.0 + i * .12, t)) , ex = sm(18.0, 19.3, t); const y = lerp(-.15, i ? 1.22 : 2.18, r) + ex * .3; gr.position.copy(C).multiplyScalar(-1.7 - ex * 1.2).addScaledVector(B, y); gr.visible = t > 9.8 && t < 19.35; gr.scale.setScalar(lerp(.62, 1, r)); o.rotation.y = .16 * Math.sin((t - 10) * .30) - .10; o.rotation.x = lerp(-.7, 0, outExpo(lin(9.9, 11.7, t)));
        m.uniforms.sun.value.copy(C).multiplyScalar(.75).addScaledVector(B, .5).addScaledVector(A, Math.sin(t * .55 - 1.) * .9).normalize(); m.uniforms.gain.value = (1.25 + 1.2 * Math.exp(-Math.max(0, t - 10.) * 1.6)) ; m.uniforms.diss.value = ex * 1.12; m.uniforms.warm.value = i ? .55 : .12;
      });
      st.rim = V(0, 0, 0); return { focus: h < 1 ? h * 1.6 : 7, ap: 0 };
    },
  };
}
