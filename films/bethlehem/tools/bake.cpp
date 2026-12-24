// Light baker: per-vertex irradiance (rgb) + dominant direction, direct light from many small lamps + moon + sky + diffuse bounces.
// g++ -O3 -march=native -fopenmp bake.cpp -o bake ; ./bake scene.bin baked.bin [bounces gatherRays]
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstdint>
#include <omp.h>
using namespace std; typedef uint32_t u32;
struct V{float x,y,z;}; static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};} static inline V operator*(V a,float k){return{a.x*k,a.y*k,a.z*k};} static inline V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static inline V nor(V a){float l=sqrtf(dot(a,a));return l>0?a*(1/l):a;} static inline float lum(V c){return .2126f*c.x+.7152f*c.y+.0722f*c.z;}
struct Vert{V p,n;float u,v,m;}; struct Light{V p,c;float r,range;}; struct Tri{V a,e1,e2;u32 id;}; struct Node{V lo;u32 l;V hi;u32 n;};
vector<Vert> vt;vector<u32> ix;vector<Light> L;vector<Tri> T;vector<Node> N;vector<u32> ord;vector<V> cen,blo,bhi;
static V vmin(V a,V b){return{min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};} static V vmax(V a,V b){return{max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};} static float ar(V lo,V hi){V d=hi-lo;return d.x*d.y+d.y*d.z+d.z*d.x;}
static float ax(V a,int k){return k==0?a.x:k==1?a.y:a.z;}
u32 build(u32 b,u32 e){u32 id=N.size();N.push_back({});V lo{1e30f,1e30f,1e30f},hi=lo*-1,cl=lo,ch=hi;for(u32 i=b;i<e;i++){u32 t=ord[i];lo=vmin(lo,blo[t]);hi=vmax(hi,bhi[t]);cl=vmin(cl,cen[t]);ch=vmax(ch,cen[t]);}N[id].lo=lo;N[id].hi=hi;
 if(e-b<=4){N[id].l=b;N[id].n=e-b;return id;} V d=ch-cl;int k=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2);const int B=16;float w=ax(d,k);u32 mid=(b+e)/2;
 if(w>1e-6f){V bl[B],bh[B];u32 c[B]={0};for(int i=0;i<B;i++){bl[i]={1e30f,1e30f,1e30f};bh[i]=bl[i]*-1;}auto bin=[&](u32 t){return min(B-1,(int)((ax(cen[t],k)-ax(cl,k))/w*B));};for(u32 i=b;i<e;i++){u32 t=ord[i];int q=bin(t);c[q]++;bl[q]=vmin(bl[q],blo[t]);bh[q]=vmax(bh[q],bhi[t]);}
  float best=1e30f;int bs=-1;for(int s=1;s<B;s++){V l1{1e30f,1e30f,1e30f},h1=l1*-1,l2=l1,h2=h1;u32 n1=0,n2=0;for(int i=0;i<s;i++)if(c[i]){l1=vmin(l1,bl[i]);h1=vmax(h1,bh[i]);n1+=c[i];}for(int i=s;i<B;i++)if(c[i]){l2=vmin(l2,bl[i]);h2=vmax(h2,bh[i]);n2+=c[i];}if(!n1||!n2)continue;float co=ar(l1,h1)*n1+ar(l2,h2)*n2;if(co<best){best=co;bs=s;}}
  if(bs>0)mid=partition(ord.begin()+b,ord.begin()+e,[&](u32 t){return bin(t)<bs;})-ord.begin();}
 if(mid==b||mid==e){mid=(b+e)/2;} build(b,mid);u32 r=build(mid,e);N[id].l=r;N[id].n=0;return id;}
struct Hit{float t,u,v;u32 id;};
static inline bool boxhit(const Node&n,V o,V inv,float tm){float a=(n.lo.x-o.x)*inv.x,b=(n.hi.x-o.x)*inv.x,c=(n.lo.y-o.y)*inv.y,d=(n.hi.y-o.y)*inv.y,e=(n.lo.z-o.z)*inv.z,f=(n.hi.z-o.z)*inv.z;float t0=max(max(min(a,b),min(c,d)),max(min(e,f),0.f)),t1=min(min(max(a,b),max(c,d)),min(max(e,f),tm));return t0<=t1;}
template<bool ANY> bool trace(V o,V d,float tm,Hit&h){V inv{1/(fabsf(d.x)>1e-9f?d.x:1e-9f),1/(fabsf(d.y)>1e-9f?d.y:1e-9f),1/(fabsf(d.z)>1e-9f?d.z:1e-9f)};u32 st[64];int sp=0;st[sp++]=0;bool hit=false;h.t=tm;while(sp){u32 i=st[--sp];const Node&n=N[i];if(!boxhit(n,o,inv,h.t))continue;if(n.n){for(u32 k=n.l;k<n.l+n.n;k++){const Tri&t=T[k];V p=cross(d,t.e2);float det=dot(t.e1,p);if(fabsf(det)<1e-12f)continue;float id=1/det;V s=o-t.a;float u=dot(s,p)*id;if(u<0||u>1)continue;V q=cross(s,t.e1);float v=dot(d,q)*id;if(v<0||u+v>1)continue;float tt=dot(t.e2,q)*id;if(tt>1e-4f&&tt<h.t){if(ANY)return true;h={tt,u,v,t.id};hit=true;}}}else{st[sp++]=n.l;st[sp++]=i+1;}}return hit;}
struct Rng{uint64_t s;float f(){s^=s<<13;s^=s>>7;s^=s<<17;return (s>>40)*(1.f/16777216.f);}};
static const float ALB[24][3]={{.62,.53,.40},{.50,.42,.32},{.50,.43,.35},{.58,.42,.27},{.66,.61,.52},{.26,.16,.09},{.52,.42,.24},{.62,.57,.50},{.36,.10,.07},{.60,.42,.16},{.34,.36,.38},{.30,.24,.18},{.55,.47,.36},{.42,.38,.33},{.1,.14,.25},{.5,.35,.15},{.22,.14,.08},{.50,.43,.35},{.05,.05,.05},{.05,.08,.04},{.5,.35,.12},{.35,.25,.12}};
int main(int c,char**a){FILE*f=fopen(a[1],"rb");u32 h[4];if(!f||fread(h,4,4,f)!=4)return 1;vt.resize(h[0]);ix.resize(h[1]*3);L.resize(h[2]);if(fread(vt.data(),36,h[0],f)!=h[0]||fread(ix.data(),4,ix.size(),f)!=ix.size()||fread(L.data(),32,h[2],f)!=h[2])return 2;fclose(f);int bn=c>3?atoi(a[3]):2,gr=c>4?atoi(a[4]):64;
 u32 nt=h[1],nv=h[0];cen.resize(nt);blo.resize(nt);bhi.resize(nt);ord.resize(nt);for(u32 i=0;i<nt;i++){V p=vt[ix[i*3]].p,q=vt[ix[i*3+1]].p,r=vt[ix[i*3+2]].p;blo[i]=vmin(p,vmin(q,r));bhi[i]=vmax(p,vmax(q,r));cen[i]=(blo[i]+bhi[i])*.5f;ord[i]=i;}N.reserve(nt);build(0,nt);T.resize(nt);for(u32 k=0;k<nt;k++){u32 i=ord[k];V p=vt[ix[i*3]].p;T[k]={p,vt[ix[i*3+1]].p-p,vt[ix[i*3+2]].p-p,i};}double t0=omp_get_wtime();fprintf(stderr,"bvh %zu nodes\n",N.size());
 // light grid for culling
 vector<V> E(nv),D(nv),G(nv,{0,0,0});const V moon=nor({-.46f,.62f,-.63f});const V mc{.30f,.40f,.62f};const V sky{.016f,.024f,.046f};
 #pragma omp parallel for schedule(dynamic,512)
 for(u32 i=0;i<nv;i++){Rng R{(i+1)*0x9E3779B97F4A7C15ull};for(int k=0;k<4;k++)R.f();V n=vt[i].n,p=vt[i].p+n*.012f,e{0,0,0},dd{0,0,0};static thread_local vector<pair<float,u32>> cand;cand.clear();float tot=0;
  for(u32 l=0;l<L.size();l++){V d=L[l].p-p;float r2=dot(d,d),rg=L[l].range;if(r2>rg*rg)continue;float r=sqrtf(r2),co=dot(d,n)/r;if(co<=0)continue;float w=1-r/rg;float I=lum(L[l].c)*co/max(r2,L[l].r*L[l].r)*w*w;if(I<2e-5f)continue;cand.push_back({I,l});tot+=I;}
  if(cand.size()){auto one=[&](u32 l,float pw){const Light&q=L[l];V j{R.f()*2-1,R.f()*2-1,R.f()*2-1};V d=q.p+nor(j)*q.r-p;float r2=dot(d,d),r=sqrtf(r2);V w=d*(1/r);float co=dot(w,n);if(co<=0)return;Hit h;if(r>q.r*1.2f&&trace<true>(p,w,r-q.r*1.1f,h))return;float k=max(0.f,1-r/q.range);V g=q.c*(co/max(r2,q.r*q.r)*k*k*pw);e=e+g;dd=dd+w*lum(g);};
   sort(cand.begin(),cand.end(),[](auto&x,auto&y){return x.first>y.first;});u32 top=min<size_t>(cand.size(),12);float rest=tot;for(u32 k=0;k<top;k++){int ns=k<4?8:4;for(int s=0;s<ns;s++)one(cand[k].second,1.f/ns);rest-=cand[k].first;}
   if(cand.size()>top&&rest>0){const int S=32;float step=rest/S,x=step*R.f(),ac=0;u32 k=top;for(int s=0;s<S;s++){float tg=x+s*step;while(k<cand.size()-1&&ac+cand[k].first<tg){ac+=cand[k].first;k++;}one(cand[k].second,step/cand[k].first);}}}
  if(p.y>-1&&dot(n,moon)>0){int S=6;for(int s=0;s<S;s++){V w=nor(moon+V{R.f()-.5f,R.f()-.5f,R.f()-.5f}*.05f);Hit h;if(!trace<true>(p,w,1e4f,h)){V g=mc*(dot(n,w)/S);e=e+g;dd=dd+w*lum(g);}}}
  E[i]=e;D[i]=dd;}
 fprintf(stderr,"direct %.1fs\n",omp_get_wtime()-t0);vector<V> S=E,I(nv,{0,0,0});
 for(int b=0;b<bn;b++){int g=b==0?gr:gr/2;
  #pragma omp parallel for schedule(dynamic,512)
  for(u32 i=0;i<nv;i++){Rng R{(i+7)*0xD1B54A32D192ED03ull+b};for(int k=0;k<4;k++)R.f();V n=vt[i].n,p=vt[i].p+n*.012f,t=nor(cross(fabsf(n.y)<.9f?V{0,1,0}:V{1,0,0},n)),q=cross(n,t),e{0,0,0},dd{0,0,0};float o1=R.f(),o2=R.f();
   for(int s=0;s<g;s++){float u=fmodf((s+.5f)/g+o1,1.f),v=fmodf(s*.61803399f+o2,1.f),r=sqrtf(u),ph=6.2831853f*v;V w=nor(t*(r*cosf(ph))+q*(r*sinf(ph))+n*sqrtf(max(0.f,1-u)));Hit h;V L1;if(trace<false>(p,w,2000,h)){u32*x=&ix[h.id*3];if(dot(vt[x[0]].n,w)>.05f)continue;float k=1-h.u-h.v;V ir=S[x[0]]*k+S[x[1]]*h.u+S[x[2]]*h.v;const float*al=ALB[(int)vt[x[0]].m];L1=ir*V{al[0],al[1],al[2]};L1=vmin(L1,V{6,6,6});}else L1=b==0?sky*max(.35f,1-w.y*.4f):V{0,0,0};L1=L1*(1.f/g);e=e+L1;dd=dd+w*lum(L1);}
   I[i]=e;D[i]=D[i]+dd;}
  for(u32 i=0;i<nv;i++){G[i]=G[i]+I[i];S[i]=I[i];}fprintf(stderr,"bounce %d %.1fs\n",b,omp_get_wtime()-t0);}
 // light smoothing of the indirect part along the mesh
 for(int it=0;it<3;it++){vector<V> A(nv,{0,0,0});vector<float> W(nv,0);for(u32 k=0;k<nt;k++){u32*x=&ix[k*3];for(int i=0;i<3;i++)for(int j=1;j<3;j++){A[x[i]]=A[x[i]]+G[x[(i+j)%3]];W[x[i]]+=1;}}for(u32 i=0;i<nv;i++)if(W[i]>0)G[i]=G[i]*.4f+A[i]*(.6f/W[i]);}
 FILE*o=fopen(a[2],"wb");for(u32 i=0;i<nv;i++){V e=E[i]+G[i];float l=max(lum(e),1e-9f);V d=D[i]*(1/l);float r[6]={e.x,e.y,e.z,d.x,d.y,d.z};fwrite(r,4,6,o);}fclose(o);fprintf(stderr,"done %.1fs\n",omp_get_wtime()-t0);}
