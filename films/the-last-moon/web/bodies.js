// Moon, Earth, stars, dust, metal lettering, particle sampling: the physical vocabulary shared by all scenes.
import { THREE, G, mat, U, ADD, OVER, V, rng } from './core.js';
const NV = `out vec3 vN,vW,vL;out vec2 vUv;void main(){vUv=uv;vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const sphere = (w = 192, h = 96) => new THREE.SphereGeometry(1, w, h);

/** near side faces local +X, north is local +Y (equirect map centre) */
export function moonMat(T) {
  return mat(NV, `in vec3 vN,vW,vL;in vec2 vUv;uniform sampler2D map,nm,det;uniform vec3 sun,tint,rimC,amb;uniform float gain,bump,flat_,holo,time,clipS,diss,al,rimK;uniform sampler2D nz;uniform mat4 modelMatrix;
  void main(){ if(clipS!=0.&&vL.z*clipS>0.)discard;
   vec3 lp=normalize(vL),N0=lp;vec2 uv=vec2(atan(lp.z,-lp.x)/(2.*PI),acos(clamp(lp.y,-1.,1.))/PI);uv.x=fract(uv.x);uv.y=1.-uv.y;
   vec2 dx=dFdx(vUv),dy=dFdy(vUv);
   vec3 a=textureGrad(map,uv,dx,dy).rgb;vec3 n=textureGrad(nm,uv,dx,dy).rgb*2.-1.;
   vec3 Tn=normalize(cross(vec3(0,1,0),N0)+vec3(1e-6,0,0)),B=cross(N0,Tn);
   vec3 d1=textureGrad(det,uv*vec2(36.,18.),dx*36.,dy*18.).rgb;vec2 dn=(d1.rg-.5)*.55;
   vec3 nn=normalize(N0*max(n.z,.2)+(Tn*(n.x+dn.x)+B*(n.y-dn.y))*bump);
   mat3 M=mat3(modelMatrix);nn=normalize(M*nn);vec3 N=normalize(M*N0),E=normalize(cameraPosition-vW);
   float m0=max(dot(nn,sun),0.),g0=smoothstep(-.03,.10,dot(N,sun)),mv=max(dot(N,E),.0);
   float ls=m0/(m0+mv+.08)*1.75;float I=mix(m0*1.15,ls,flat_)*g0;
   vec3 c=a*tint*I*gain+a*amb;
   float fr=pow(1.-mv,3.2);c+=rimC*rimK*fr*(.35+.65*g0);
   if(holo>0.){vec2 g=vec2(uv.x*36.,uv.y*18.);vec2 fw=max(fwidth(vec2(vUv.x*36.,vUv.y*18.)),1e-4);vec2 q=abs(fract(g-.5)-.5)/fw;float ln=1.-min(min(q.x,q.y),1.);
     float scan=.5+.5*sin(uv.y*420.-time*5.);vec3 h=vec3(.42,.62,1.)*(ln*.75+a.r*.34*(.75+.25*scan)+pow(1.-mv,2.)*1.1)+vec3(.02,.04,.09);
     float sw=smoothstep(0.,.12,holo*1.25-(1.-lp.y)*.5);float ed=exp(-pow((holo*1.25-(1.-lp.y)*.5-.05)/.035,2.));c=mix(c,h,sw)+vec3(1.,.82,.5)*ed*1.1*step(holo,.999);}
   float A=al;if(diss>0.){float q=texture(nz,uv*vec2(6.,3.)).r*.6+texture(nz,uv*vec2(2.,1.)).b*.4;float e=q-diss;if(e<0.)discard;c+=vec3(1.,.66,.26)*3.*exp(-e*22.);}
   A*=smoothstep(0.,max(fwidth(mv),1e-4)*1.2,mv);O=vec4(c*A,A);}`,
    U({ map: T.moon, nm: T.moon_n, det: T.detail_n, nz: T.noise, sun: V(1, 0, 0), tint: V(1, .985, .95), rimC: V(.6, .75, 1), amb: V(.006, .008, .014), gain: 1.5, bump: 1.6, flat_: .75, holo: 0, time: 0, clipS: 0, diss: 0, al: 1, rimK: 0 }), { transparent: true, blending: OVER.blending, blendSrc: OVER.blendSrc, blendDst: OVER.blendDst });
}
export function earthMat(T) {
  return mat(NV, `in vec3 vN,vW;in vec2 vUv;uniform sampler2D day,lit,cld;uniform vec3 sun;uniform float gain,lights,cloudK,haze,cs;
  void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vW);float s=dot(N,sun),mv=max(dot(N,E),0.);
   float pb=smoothstep(.13,.0,min(vUv.y,1.-vUv.y))*7.;vec3 d=texture(day,vUv,pb).rgb;d*=d;float cl=texture(cld,vUv+vec2(cs,0),pb).r*cloudK;float cs2=texture(cld,vUv+vec2(cs+.0016,.0012),pb).r*cloudK;
   float dayK=smoothstep(-.10,.28,s);vec3 warm=mix(vec3(1.5,.55,.22),vec3(1.),smoothstep(-.02,.34,s));
   vec3 c=d*2.3*dayK*warm*(1.-cs2*.45);
   float oc=smoothstep(.02,.10,d.b-d.r);vec3 R=reflect(-E,N);c+=vec3(1.,.86,.65)*pow(max(dot(R,sun),0.),42.)*oc*1.4*(1.-cl);
   c=mix(c,vec3(1.05)*dayK*warm+vec3(.012,.018,.035),cl*.86);
   float L=texture(lit,vUv).r;L=L*L*1.6+L*.25;c+=vec3(1.,.66,.30)*L*lights*(1.-smoothstep(-.12,.10,s))*(1.-cl*.8);
   c+=vec3(.010,.018,.040)*(1.-dayK)*(.4+d*6.);
   float f=pow(1.-mv,3.);c+=vec3(.22,.48,1.)*f*(dayK*1.25+.05)*haze+vec3(1.,.42,.14)*f*exp(-pow((s-.02)/.10,2.))*.8*haze;
   O=vec4(c*gain,1.);}`, U({ day: T.earth_d, lit: T.earth_l, cld: T.earth_c, sun: V(1, 0, 0), gain: 1, lights: 6, cloudK: 1, haze: 1, cs: 0 }));
}
/** single-scattering limb: the shell integral is evaluated in closed form around the ray's closest approach */
export function atmoMat() {
  return mat(NV, `in vec3 vN,vW;uniform vec3 sun,ctr;uniform float R,H,k,night;
  void main(){vec3 ro=cameraPosition-ctr,rd=normalize(vW-cameraPosition);float b=dot(ro,rd);vec3 p=ro-rd*b;float rp=length(p);float h=(rp-R)/H;
   vec3 n=normalize(b<0.?p:ro);float s=dot(n,sun);float below=step(h,0.);
   float dens=h>0.?exp(-h):exp(h*2.4);float ph=.75*(1.+pow(dot(rd,sun),2.));float g=pow(max(dot(rd,sun),0.),24.);
   float lit=smoothstep(-.22,.18,s);vec3 blue=vec3(.18,.42,1.)*dens,air=vec3(.55,.75,1.)*exp(-max(h,0.)*3.)*(1.-below*.6);
   vec3 red=vec3(1.,.38,.12)*exp(-pow((s+.03)/.13,2.))*exp(-max(h,0.)*2.);
   vec3 c=(blue+air*.35)*lit*ph+red*1.1*(1.-below*.5)+vec3(1.,.8,.55)*g*dens*lit*2.;
   c+=vec3(.10,.30,.24)*night*exp(-pow((h-1.6)/.5,2.))*.35+vec3(.05,.12,.30)*night*dens*.5; O=vec4(c*k,0.);}`,
    U({ sun: V(1, 0, 0), ctr: V(0, 0, 0), R: 1, H: .018, k: 1, night: 1 }), { ...ADD, side: THREE.BackSide });
}

export function makeStars(T, n = 7000) {
  const scene = new THREE.Scene(), r = rng(42), p = new Float32Array(n * 3), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let y = r() * 2 - 1; if (r() < .35) y *= .25; const f = r() * 6.2832, q = Math.sqrt(1 - y * y); p.set([q * Math.cos(f) * 50, y * 50, q * Math.sin(f) * 50], i * 3);
    const mag = Math.pow(r(), 9), tk = r(); a.set([mag, tk, r(), r()], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
  const m = mat(`in vec4 a;out vec3 c;out float s;uniform float px,time,k,stretch;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;s=(1.5+a.x*7.5)*px;gl_PointSize=s*1.6+1.;
     float tw=1.+.25*sin(time*(1.+a.z*3.)+a.w*6.28);c=mix(mix(vec3(1.,.72,.46),vec3(1.,.95,.88),smoothstep(0.,.35,a.y)),vec3(.62,.76,1.),smoothstep(.45,1.,a.y))*(.10+a.z*.22+a.x*3.2)*tw*k;}`,
    `in vec3 c;in float s;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float g=exp(-r*5.5);O=vec4(c*g,0.);}`, U({ px: 1, time: 0, k: 1, stretch: 0 }), { ...ADD, depthTest: false });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), mat(`out vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `in vec3 d;uniform sampler2D a;uniform float k;void main(){vec3 q=normalize(d);vec2 u=vec2(atan(q.z,q.x)/(2.*PI)+.5,acos(q.y)/PI);vec2 dx=dFdx(q.xz)*.16,dy=dFdy(q.xz)*.16;vec3 c=textureGrad(a,u,dx,dy).rgb;c=c*c*(.18+2.3*c);O=vec4(c*k+vec3(.0012,.0018,.0042),1);}`, U({ a: T.sky, k: .5 }), { side: THREE.BackSide, depthTest: false, depthWrite: false }));
  sky.renderOrder = -2; pts.renderOrder = -1; const grp = new THREE.Group(); grp.add(sky, pts); scene.add(grp);
  return { scene, grp, m, sky: sky.material };
}
/** cosmic dust wrapped in a box around the camera, with analytic bokeh */
export function makeDust(n = 420, box = 6, seed = 3) {
  const r = rng(seed), p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set([r() * box, r() * box, r() * box], i * 3); a.set([r(), r(), r(), r()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
  const m = mat(`in vec4 a;out vec4 c;uniform float px,time,k,box,focus,size;uniform vec3 drift,tint;void main(){
     vec3 q=position+drift*time*(.5+a.x)+vec3(sin(time*.3+a.y*6.),cos(time*.23+a.z*6.),sin(time*.27+a.w*6.))*.12;
     q=mod(q-cameraPosition+box*.5,box)-box*.5;vec4 v=viewMatrix*vec4(q+cameraPosition,1.);gl_Position=projectionMatrix*v;float z=max(-v.z,.02);
     float coc=abs(1./z-1./focus)*26.;float s=(size*(.4+a.w)*9./z+coc)*px;s=clamp(s,1.,90.*px);gl_PointSize=s;
     float e=smoothstep(.05,.35,z)*smoothstep(box*.5,box*.3,length(q));c=vec4(tint*k*e*(.3+a.y)*min(1.,20.*px*px/(s*s)+.012),s/px);}`,
    `in vec4 c;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float d=mix(exp(-r*r*4.),smoothstep(1.,.82,r)*(.7+.3*r),smoothstep(8.,22.,c.w));O=vec4(c.rgb*d,0.);}`,
    U({ px: 1, time: 0, k: 1, box, focus: 3, size: .012, drift: V(.02, .03, .01), tint: V(.8, .88, 1) }), ADD);
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}

// ---------- lettering ----------
export function shapes(cmd, s, ox = 0, oy = 0) {
  const sp = new THREE.ShapePath();
  for (const c of cmd) { const q = c.slice(1).map((v, i) => (v + (i % 2 ? oy : ox)) * s); if (c[0] === 'M') sp.moveTo(...q); else if (c[0] === 'L') sp.lineTo(...q); else if (c[0] === 'Q') sp.quadraticCurveTo(...q); else if (c[0] === 'C') sp.bezierCurveTo(...q); else if (sp.currentPath) sp.currentPath.closePath(); }
  return sp.toShapes(false);
}
/** glyph run extruded to real bevelled geometry, centred, `w` wide */
export function letterGeo(gl, w, depth = .16, bevel = .012) {
  const s = w / gl.adv, g = new THREE.ExtrudeGeometry(shapes(gl.cmd, s, -gl.adv / 2, -330), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 3, curveSegments: 7 }); g.translate(0, 0, -depth / 2); return g;
}
export const metalMat = T => mat(NV, `in vec3 vN,vW,vL;uniform vec3 sun,c0,warmC;uniform float gain,warm,diss,al,scr,seedy,W2;uniform sampler2D nz;
  vec3 env(vec3 r,float w){float h=r.y;vec3 c=mix(vec3(.008,.012,.024),vec3(.16,.20,.30),smoothstep(-.35,1.,h));
    c+=vec3(1.,1.02,1.1)*1.7*smoothstep(.16,.0,abs(r.x*.8+h*.55-.42));c+=vec3(.7,.82,1.1)*.8*smoothstep(.10,.0,abs(r.x-h*.4+.55));c+=warmC*w*(1.1*smoothstep(-.2,.95,h)+.8*smoothstep(.22,.0,abs(r.x*.7+h*.6-.15)));return c;}
  void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vW);vec3 an=abs(normalize(cross(dFdx(vL),dFdy(vL))));vec2 q=an.z>.6?vL.xy:(an.y>.6?vL.xz:vL.yz);
   vec3 n1=texture(nz,q*.9+seedy).rgb-.5,n2=texture(nz,q*3.7+.3).rgb-.5;N=normalize(N+scr*vec3(n1.r+n2.r*.6,n1.g+n2.g*.6,0.));
   N=normalize(N+vec3(vL.x*.16,vL.y*.62,0.));float rough=sat(.5+n1.b*1.6);vec3 R=reflect(-E,N);float f=.55+.45*pow(1.-max(dot(N,E),0.),5.);
   vec3 c=env(R,warm)*f*mix(c0,warmC,warm*.75)*(1.-rough*.35);c+=mix(vec3(1.),warmC,warm)*pow(max(dot(R,sun),0.),18.)*1.5+mix(c0,warmC,warm)*max(dot(N,sun),0.)*.07;
   float A=al;if(diss>0.){float d=(vL.x/W2+.5)*.42+(vL.y+.5)*.12+texture(nz,vL.xy*.42+seedy).r*.46;float e=d-diss;if(e<0.)discard;c+=mix(vec3(.6,.8,1.2),vec3(1.3,.72,.26),warm)*2.6*exp(-e*34.);}
   O=vec4(c*gain*A,A);}`, U({ sun: V(0, .6, .8), c0: V(.86, .91, 1), warmC: V(1, .76, .42), gain: 1, warm: 0, diss: 0, al: 1, scr: .10, seedy: 0, W2: 1, nz: T.noise }), { ...OVER, depthWrite: true });

/** uniform samples over the filled glyph area plus its contour */
export function samplePoints(shp, n, r, edge = .3) {
  const g = new THREE.ShapeGeometry(shp, 8), p = g.attributes.position, ix = g.index, tri = []; let A = 0;
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); const x0 = p.getX(a), y0 = p.getY(a), x1 = p.getX(b), y1 = p.getY(b), x2 = p.getX(c), y2 = p.getY(c); A += Math.abs((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)); tri.push([A, x0, y0, x1, y1, x2, y2]); }
  const out = new Float32Array(n * 2), ct = []; for (const s of shp) { ct.push(s.getSpacedPoints(260)); for (const h of s.holes) ct.push(h.getSpacedPoints(160)); }
  for (let i = 0; i < n; i++) {
    if (r() < edge) { const c = ct[(r() * ct.length) | 0], k = (r() * (c.length - 1)) | 0, f = r(); out[i * 2] = c[k].x + (c[k + 1].x - c[k].x) * f; out[i * 2 + 1] = c[k].y + (c[k + 1].y - c[k].y) * f; continue; }
    const q = r() * A; let lo = 0, hi = tri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tri[m][0] < q) lo = m + 1; else hi = m; } const t = tri[lo]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    out[i * 2] = t[1] + (t[3] - t[1]) * u + (t[5] - t[1]) * v; out[i * 2 + 1] = t[2] + (t[4] - t[2]) * u + (t[6] - t[2]) * v;
  }
  g.dispose(); return out;
}
/** labels living inside the 3D world */
export function worldLabel(text, size, weight, colr, track = 0) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), f = () => { x.font = `${weight} ${size}px Kanit`; if ('letterSpacing' in x) x.letterSpacing = track * size + 'px'; };
  f(); const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = Math.ceil(size * 1.9); f(); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(text, 20, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(`out vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `in vec2 u;uniform sampler2D a;uniform vec3 c;uniform float k;void main(){float q=texture(a,u).a*k;O=vec4(c*q,q*.6);}`, U({ a: t, c: colr, k: 1 }), { ...OVER, side: THREE.DoubleSide }));
  m.userData.asp = c.width / c.height; m.setH = h => m.scale.set(h * m.userData.asp, h, 1); return m;
}
