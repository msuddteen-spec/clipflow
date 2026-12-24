// Scene 4: fall through the atmosphere, through cloud, to Fuji, a mirror lake and a Christmas shoreline.
import { THREE, mat, U, V, ADD, OVER, track, ss, sm, lin, lerp, rng, clamp } from './core.js';
import { earthMat, atmoMat, moonMat, sphere, worldLabel, makeDust } from './bodies.js';
export function dive(T) {
  const scene = new THREE.Scene(), em = earthMat(T), am = atmoMat(), rad = Math.PI / 180; scene.add(new THREE.Mesh(sphere(256, 128), em)); const a = new THREE.Mesh(sphere(128, 64), am); a.scale.setScalar(1.09); scene.add(a); am.uniforms.H.value = .014;
  const ll = (la, lo) => V(-Math.cos((lo + 180) * rad) * Math.cos(la * rad), Math.sin(la * rad), Math.sin((lo + 180) * rad) * Math.cos(la * rad));
  const J = ll(35.4, 138.7), N = V(0, 1, 0).addScaledVector(J, -J.y).normalize(), E = N.clone().cross(J); const kh = track([[34.6, 2.9], [35.6, 1.9], [36.6, .62], [37.6, .14]]), kq = track([[34.6, -.62], [36.8, -.18], [38, 0]]);
  return { scene, update(t, cam, par) {
    const q = kq(t), P = J.clone().multiplyScalar(Math.cos(q)).addScaledVector(N, Math.sin(q)).addScaledVector(E, .35 * (1 - ss(34.6, 37, t))).normalize(); cam.fov = 40; cam.position.copy(P).multiplyScalar(1 + kh(t)); cam.up.copy(N).applyAxisAngle(J, lerp(.55, 0, sm(34.6, 37.6, t))); cam.lookAt(J.clone().multiplyScalar(lerp(.75, 1, ss(34.6, 36.6, t)))); cam.near = .01; cam.far = 12;
    const s = E.clone().multiplyScalar(.93).addScaledVector(J, -.26).addScaledVector(N, -.18).normalize(); em.uniforms.sun.value.copy(s); am.uniforms.sun.value.copy(s); em.uniforms.lights.value = 9 * (1 - ss(36.0, 36.9, t)); em.uniforms.cs.value = .012 + t * .0006; am.uniforms.k.value = 1.1; return { ap: 0, focus: 2 };
  } };
}
export function fuji(T) {
  const scene = new THREE.Scene(), moonDir = V(0, .305, -1).normalize(), key = V(-.55, .62, .28).normalize(), r = rng(1224), water = new THREE.Scene();
  const skyM = mat(`out vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    `in vec3 d;uniform sampler2D nz;uniform vec3 md;uniform float time,k;void main(){vec3 q=normalize(d);float h=max(q.y,0.);float g=dot(q,md);float hz=exp(-h*7.);
      vec3 c=mix(vec3(.004,.008,.026),vec3(.030,.062,.150),hz);c+=vec3(.30,.20,.13)*exp(-h*26.)*.16;c+=vec3(.34,.50,.95)*(pow(max(g,0.),60.)*.17+pow(max(g,0.),700.)*.38);
      vec2 u=q.xz/(h+.16);float n=texture(nz,u*.075+vec2(time*.0022,0.)).g*.62+texture(nz,u*.21-vec2(time*.003,.1)).g*.38;float cl=smoothstep(.47,.70,n)*smoothstep(.015,.10,h)*smoothstep(.62,.22,h);float lit=.12+1.35*pow(max(g,0.),26.);c=mix(c,vec3(.20,.29,.50)*lit+vec3(.012,.018,.04),cl*.72);
      float st=0.;vec2 sp=vec2(atan(q.x,-q.z),q.y)*150.;vec2 ci=floor(sp);float hh=h12(ci);if(hh>.965){vec2 f=fract(sp)-.5-(vec2(h12(ci+7.),h12(ci+3.))-.5)*.6;st=exp(-dot(f,f)*70.)*(.3+2.*pow(h12(ci+1.),6.))*(.75+.25*sin(time*2.+hh*900.));}
      c+=vec3(.75,.86,1.)*st*(1.-cl)*smoothstep(.02,.2,h)*(1.-.92*pow(max(g,0.),30.));O=vec4(c*k,1.);}`, U({ nz: T.noise, md: moonDir, time: 0, k: 1 }), { side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyM); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const mm = moonMat(T), moon = new THREE.Mesh(sphere(192, 96), mm); moon.position.copy(moonDir).multiplyScalar(60); moon.scale.setScalar(4.55); scene.add(moon); moon.renderOrder = -5;
  { const x = moonDir.clone().negate(), z = x.clone().cross(V(0, 1, 0)).normalize(), y = z.clone().cross(x); moon.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); mm.uniforms.sun.value.copy(x).add(V(-.2, .25, 0)).normalize(); mm.uniforms.gain.value = 1.7; mm.uniforms.amb.value.set(.02, .03, .06); }
  // Fuji: baked height field, moonlit snow, forested skirt
  const fm = mat(`uniform sampler2D hm,nz;out vec3 w;out vec2 q;out float hh;float H(ivec2 i){vec3 t=texelFetch(hm,clamp(i,ivec2(0),ivec2(1023)),0).rgb*255.;return mix(-.0141,.9498,(t.r*256.+t.g)/65535.);}
     void main(){q=uv;vec2 p=uv*1024.-.5;ivec2 i=ivec2(floor(p));vec2 f=fract(p);float h=mix(mix(H(i),H(i+ivec2(1,0)),f.x),mix(H(i+ivec2(0,1)),H(i+ivec2(1,1)),f.x),f.y);hh=h;
      vec3 v=vec3((uv.x-.5)*30.,h*4.1-.09,(uv.y-.5)*30.-14.);float shore=smoothstep(-2.4,.2,v.z);v.y=mix(v.y,-.25,shore);vec4 m=modelMatrix*vec4(v,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}`,
    `in vec3 w;in vec2 q;in float hh;uniform sampler2D nm,nz;uniform vec3 key,md;uniform float flipY;void main(){ if(w.y*flipY<-.02)discard;
      vec3 t=texture(nm,q).rgb;vec2 g=(t.rg-.5)*8.3*.137*2.;vec3 n=normalize(vec3(g.x*1.9,1.,g.y*1.9));vec3 E=normalize(cameraPosition-w);
      float nn=texture(nz,q*5.).r*.6+texture(nz,q*17.).r*.4;float sl=n.y;float snow=smoothstep(.40,.56,hh+(nn-.5)*.34+(t.b-.5)*.22);
      vec3 rock=mix(vec3(.030,.034,.045),vec3(.075,.078,.09),nn),sn=vec3(.74,.82,.97);vec3 al=mix(rock,sn,snow);
      float d=max(dot(n,key),0.),wr=max(dot(n,key)*.5+.5,0.);float rim=pow(1.-max(dot(n,E),0.),3.)*max(dot(n,md)+.35,0.);
      vec3 c=al*(vec3(.62,.76,1.12)*d*1.15+vec3(.05,.085,.19)*wr)+vec3(.5,.66,1.)*rim*.32*(.3+snow);
      float z=length(cameraPosition-w);float fog=1.-exp(-max(z-9.,0.)*.030);float low=exp(-max(w.y,0.)*2.1);c=mix(c,vec3(.030,.056,.125)+vec3(.10,.065,.04)*exp(-w.y*5.)*.6,sat(fog*(.35+low*.75)));O=vec4(c,1.);}`,
    U({ hm: T.fuji_h, nm: T.fuji_n, nz: T.noise, key, md: moonDir, flipY: 1 }), { side: THREE.DoubleSide });
  const fg = new THREE.PlaneGeometry(1, 1, 420, 420), mt = new THREE.Mesh(fg, fm); mt.frustumCulled = false; scene.add(mt);
  // the town: dark massing with lit windows, warm lamps, fairy-light trees
  const bn = 260, bg = new THREE.BoxGeometry(1, 1, 1); bg.translate(0, .5, 0); const bm = mat(`in vec4 s;out vec3 p,n;out float sd;void main(){p=position;n=normal;sd=s.x;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);p*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));gl_Position=projectionMatrix*viewMatrix*w;}`,
    `in vec3 p,n;in float sd;uniform float time;void main(){vec2 u=abs(n.x)>.5?p.zy:p.xy;vec2 c=u*vec2(44.,46.);vec2 i=floor(c),f=fract(c);float on=step(.52,h12(i+sd*91.));float w=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8)*step(abs(n.y),.5);vec3 k=mix(vec3(1.,.68,.17),vec3(1.,.82,.36),h12(i+3.+sd));vec3 b=vec3(.010,.014,.026)+vec3(.05,.07,.12)*max(n.y,0.);O=vec4(b+k*w*on*1.7,1.);}`, U({ time: 0 }));
  const sd = new Float32Array(bn * 4), town = new THREE.InstancedMesh(bg, bm, bn), M = new THREE.Matrix4(); for (let i = 0; i < bn; i++) { const x = (r() - .5) * 11, z = -1.5 - r() * 2.0; const h = .05 + Math.pow(r(), 3) * .24; M.makeRotationY((r() - .5) * .8).scale(V(.10 + r() * .16, h, .1 + r() * .12)); M.setPosition(x, -.02 + (-z - 1.5) * .025, z); town.setMatrixAt(i, M); sd[i * 4] = r(); } bg.setAttribute('s', new THREE.InstancedBufferAttribute(sd, 4)); town.frustumCulled = false; scene.add(town);
  const lp = [], lc = [], PAL = [[1, .62, .24], [1, .8, .5], [1, .22, .14], [.25, .9, .42], [.35, .6, 1], [1, .86, .62]]; const L = (x, y, z, c, s, f) => { lp.push(x, y, z); lc.push(...c, s + (f ? 100 : 0)); };
  for (let i = 0; i < 520; i++) { const z = -1.35 - Math.pow(r(), 1.6) * 5.2; L((r() - .5) * (11 - z * 1.2), .02 + (-z - 1.3) * .03 + r() * .05, z, PAL[r() < .85 ? (r() < .5 ? 0 : 1) : 5], .5 + r() * 1.1, 0); }
  for (let i = 0; i < 230; i++) { const u = i / 229, x = (u - .5) * 9.6; const sg = (u * 16) % 1; L(x, .15 - .20 * sg * (1 - sg) + .02, -1.16 + .05 * Math.sin(x * 2), PAL[[0, 2, 3, 4, 1][i % 5]], .62, 1); }
  for (const [tx, tz, th] of [[-1.72, -1.0, 1.02], [1.52, -1.05, .78], [2.6, -1.3, .60], [-3.0, -1.4, .70], [.62, -1.35, .42]]) { const N = Math.floor(430 * th); for (let i = 0; i < N; i++) { const u = Math.pow(r(), .62), a = u * 46 + r() * .5, rr = th * .33 * u * (.9 + .1 * r()); L(tx + Math.cos(a) * rr, .03 + th * (1 - u), tz + Math.sin(a) * rr, PAL[[0, 1, 2, 3, 4, 5, 0, 1][(r() * 8) | 0]], .48 + r() * .3, 1); } L(tx, .06 + th, tz, [1.6, 1.25, .7], 3.4, 0); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('c', new THREE.Float32BufferAttribute(lc, 4));
  const lm = mat(`in vec4 c;out vec3 k;uniform float time,px,on;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float f=step(50.,c.w),s=mod(c.w,100.);float id=h11(position.x*91.+position.y*57.+position.z*13.);float tw=mix(.92+.08*sin(time*3.+id*40.),.35+.95*pow(.5+.5*sin(time*(1.4+id*1.2)+id*40.),2.),f);gl_PointSize=max(s*62.*px/-v.z,1.8*px);k=c.rgb*tw*(1.1+s*.45)*smoothstep(0.,1.,on*1.6-id*.6);}`.replace('out vec3 k;', 'out vec3 k;float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}'),
    `in vec3 k;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);O=vec4(k*(exp(-r*16.)*2.2+exp(-r*3.4)*.20),0.);}`, U({ time: 0, px: 1, on: 1 }), ADD); const lights = new THREE.Points(lg, lm); lights.frustumCulled = false; scene.add(lights);
  // holographic clocks (hands and numerals are the verified instant 01:28 UTC)
  const clocks = [['BANGKOK', 'UTC+7', '08:28', 8, 28, -.50], ['TOKYO', 'UTC+9', '10:28', 10, 28, .50]].map(([city, z, s, hh, mi, x]) => {
    const g = new THREE.Group(); const m = mat(`out vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `in vec2 q;uniform float k,ah,am,time;float seg(vec2 p,vec2 b,float w){float h=sat(dot(p,b)/dot(b,b));return smoothstep(w,w*.35,length(p-b*h));}
       void main(){float r=length(q),a=atan(q.x,q.y),w=fwidth(r);float ap=smoothstep(0.,1.,k*2.-fract(a/(2.*PI)+1.));float l=smoothstep(w*1.8,0.,abs(r-.96))*1.1+smoothstep(w*1.5,0.,abs(r-.72))*.35+smoothstep(w*1.4,0.,abs(r-1.04))*.35*step(.5,fract(a*9.+time*.12));
        float t60=abs(fract(a/(2.*PI)*60.+.5)-.5)/60.*6.283*r;float t12=abs(fract(a/(2.*PI)*12.+.5)-.5)/12.*6.283*r;l+=smoothstep(.008,.002,t60)*step(.87,r)*step(r,.93)*.7+smoothstep(.016,.006,t12)*step(.80,r)*step(r,.93)*1.3;l*=ap;
        vec2 dh=vec2(sin(ah),cos(ah))*.44,dm=vec2(sin(am),cos(am))*.66;float hd=seg(q,dh,.030)*1.5+seg(q,dm,.018)*1.5+smoothstep(.06,.04,r);vec3 c=vec3(.42,.68,1.25)*l+vec3(1.35,1.0,.56)*hd*sat(k*2.-.6);
        float disc=smoothstep(1.02,.94,r);float scan=.82+.18*sin(q.y*170.-time*9.);c=(c+vec3(.05,.10,.24)*disc*(.6+.4*r))*scan;O=vec4(c*k,disc*k*.42);}`, U({ k: 0, ah: 0, am: 0, time: 0 }), OVER);
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), m); dial.scale.setScalar(.44); g.add(dial);
    const l1 = worldLabel(city, 60, 400, V(.85, .93, 1.15), .16), l2 = worldLabel(s, 120, 300, V(1.45, 1.12, .66), .02), l3 = worldLabel(z + '  ·  24 DEC', 44, 300, V(.8, .95, 1.3), .08); l1.setH(.18); l1.position.y = .66; l2.setH(.40); l2.position.y = -.70; l3.setH(.13); l3.position.y = -.93; g.add(l1, l2, l3); g.position.set(x, 1.5, 5.1); g.scale.setScalar(.70); scene.add(g); return { g, m, ls: [l1, l2, l3], hh, mi, x };
  });
  const snow = makeDust(620, 7, 77); snow.material.uniforms.drift.value.set(-.22, -.42, .05); snow.material.uniforms.size.value = .016; snow.material.uniforms.tint.value.set(.75, .86, 1.1); scene.add(snow);
  // lake: half-resolution planar mirror, wave-slope distortion, moon glitter path
  const RT = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), mc = new THREE.PerspectiveCamera();
  const wm = mat(`out vec3 w;out vec4 c;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;c=projectionMatrix*viewMatrix*v;gl_Position=c;}`,
    `in vec3 w;in vec4 c;uniform sampler2D rf,nz;uniform float time;uniform vec3 md;uniform mat4 tm;void main(){vec4 rc=tm*vec4(w,1.);vec2 s=rc.xy/rc.w*.5+.5;float z=length(cameraPosition-w);
      vec2 a=texture(nz,w.xz*vec2(.16,.34)+vec2(time*.012,time*.020)).rg-.5,b=texture(nz,w.xz*vec2(.55,1.25)+vec2(-time*.028,time*.035)).gr-.5,d=texture(nz,w.xz*vec2(1.9,4.1)+vec2(time*.06,-time*.05)).rg-.5;
      vec2 sl=a*.9+b*.62+d*.34;float at=1./(1.+z*.055);vec2 o=vec2(sl.x*.030,sl.y*.095)*at;vec3 r=vec3(0);for(int i=0;i<5;i++){float k=float(i)-2.;r+=texture(rf,clamp(s+o+vec2(0.,k*.010*at*(1.+abs(sl.y)*3.)),.002,.998)).rgb;}r/=5.;
      vec3 E=normalize(cameraPosition-w);vec3 n=normalize(vec3(sl.x*.34,1.,sl.y*.42));float f=.10+.90*pow(1.-max(dot(E,vec3(0,1,0)),0.),3.2);vec3 h=normalize(E+md);float gl=pow(max(dot(n,h),0.),420.);
      vec3 col=r*f*.92+vec3(.004,.010,.022)*(1.-f)+vec3(.80,.90,1.15)*gl*.9*smoothstep(.0,.6,f+.3);O=vec4(col,1.);}`, U({ rf: RT.texture, nz: T.noise, time: 0, md: moonDir, tm: new THREE.Matrix4() }));
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), wm); lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0, 10.8); scene.add(lake);
  // cloud deck crossed by the camera
  const cm = mat(`out vec2 q;void main(){q=uv;gl_Position=vec4(position.xy*2.,0.,1.);}`, `in vec2 q;uniform sampler2D nz;uniform float time,k,z;void main(){vec2 p=(q-.5)*vec2(.5625,1.);float a=0.;vec3 c=vec3(0);for(int i=0;i<6;i++){float f=fract(float(i)/6.+z);float s=mix(1.6,.12,f);vec2 u=rot(float(i)*1.9)*p*s+vec2(float(i)*.37,float(i)*.61);float n=texture(nz,u*.55).b*.55+texture(nz,u*1.3).g*.32+texture(nz,u*3.1).g*.13;float d=smoothstep(.62-k*.42,.95-k*.42,n)*smoothstep(0.,.25,f)*smoothstep(1.,.72,f);vec3 l=mix(vec3(.020,.036,.090),vec3(.19,.26,.44),smoothstep(.35,.75,n+q.y*.22));a+=(1.-a)*d*.75;c+=(1.-a)*d*l*.9;}
     float v=sat(k*1.6-.75);c=mix(c,vec3(.10,.145,.27)*(.55+.7*q.y)*(.6+.8*texture(nz,p*.8+z*.3).b),v*.62);a=max(a,v);O=vec4(c,a);}`, U({ nz: T.noise, time: 0, k: 0, z: 0 }), { ...OVER, depthTest: false }); const cloud = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cm); cloud.frustumCulled = false; cloud.renderOrder = 50; scene.add(cloud);
  const ky = track([[37.4, 5.4], [39.4, 1.55], [41, 1.28], [46.4, 1.16], [48.2, 1.5]]), kz = track([[37.4, 12.2], [39.4, 10.6], [46.4, 9.5], [48.2, 9.0]]), kp = track([[37.4, -.18], [39.4, .115], [41.0, .150], [46.0, .158], [47.9, .297]]), kf = track([[45.9, 44], [48.0, 16]]);
  const st = {};
  return { scene, st, moon, cloudOnly: cm,
    update(t, cam, par) {
      cam.fov = kf(t); cam.up.set(0, 1, 0); cam.position.set(.22 * Math.sin((t - 39) * .22) + par.x * .30, ky(t) + par.y * .12, kz(t)); const p = kp(t); const aim = V(par.x * -.02, Math.tan(p), -1).normalize(); if (t > 46.2) { const m = moon.position.clone().sub(cam.position).normalize(); aim.lerp(m, sm(46.2, 47.9, t)).normalize(); } cam.lookAt(cam.position.clone().add(aim)); cam.near = .1; cam.far = 140;
      for (const m of [skyM, bm, lm, wm, cm]) m.uniforms.time.value = t; mm.uniforms.time.value = t; lm.uniforms.on.value = lin(38.8, 41.2, t); cm.uniforms.z.value = (t - 36.6) * .62; cm.uniforms.k.value = win2(36.3, 37.0, 37.3, 39.7, t); cloud.visible = t < 40.1;
      sky.position.copy(cam.position);
      clocks.forEach(({ g, m, ls, hh, mi, x }, i) => { const k = ss(40.6 + i * .3, 42.0 + i * .3, t) * (1 - ss(46.0, 46.9, t)), w = 1 - Math.pow(1 - lin(40.8 + i * .3, 43.0, t), 3); g.visible = k > 0; m.uniforms.k.value = k; m.uniforms.time.value = t; const tot = (hh * 60 + mi) * w; m.uniforms.am.value = tot / 60 * 6.28318; m.uniforms.ah.value = tot / 720 * 6.28318; ls.forEach((l, j) => l.material.uniforms.k.value = ss(41.4 + j * .18 + i * .3, 42.3 + j * .18 + i * .3, t) * (1 - ss(46.0, 46.8, t))); g.rotation.y = (i ? -1 : 1) * (.26 + .05 * Math.sin(t * .8 + i)); g.position.x = x + cam.position.x * .9; g.position.y = 1.56 + .02 * Math.sin(t * .9 + i * 2); });
      snow.material.uniforms.time.value = t; snow.material.uniforms.focus.value = 5; snow.material.uniforms.k.value = .55 * ss(38.6, 40.5, t); return { focus: 9, ap: 0 };
    },
    pre(r, cam, w, h) { // mirrored render
      RT.setSize(w >> 1, h >> 1); mc.copy(cam); const f = new THREE.Vector3(); cam.getWorldDirection(f); mc.position.set(cam.position.x, -cam.position.y, cam.position.z); mc.up.set(0, -1, 0); mc.lookAt(mc.position.clone().add(V(f.x, -f.y, f.z))); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mc.matrixWorldInverse.copy(mc.matrixWorld).invert();
      wm.uniforms.tm.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse); // lake points are looked up through the mirrored camera
      lake.visible = false; const cv = cloud.visible; cloud.visible = false; snow.visible = false; r.setRenderTarget(RT); r.clear(); r.render(scene, mc); lake.visible = true; cloud.visible = cv; snow.visible = true;
    } };
}
const win2 = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x));
