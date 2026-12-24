"""Bakes every procedural texture of THE LAST MOON. Deterministic (seeded).
usage: bake.py <moon_4k.jpg> <moon_normals.png> <earth-blue-marble.jpg> <earth-night.jpg> <clouds.png> <outdir> [which...]"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None
MA,MN,EB,EN,CL,OUT=sys.argv[1:7]; which=sys.argv[7:] or ['moon','terrain','detail','fuji','iris','sky','earth','noise']
def save(a,name,q=88):
    im=Image.fromarray(np.clip(a*255+.5,0,255).astype('uint8')); im.save(f'{OUT}/{name}',quality=q,**({'method':5} if name.endswith('webp') else {}))
def fbm(n,beta,rng,wrap=True):
    f=np.fft.fftfreq(n)[:,None]; g=np.fft.rfftfreq(n)[None]; k=np.sqrt(f*f+g*g); k[0,0]=1
    s=(rng.normal(size=k.shape)+1j*rng.normal(size=k.shape))*k**(-beta/2); s[0,0]=0
    a=np.fft.irfft2(s,s=(n,n)); return ((a-a.mean())/a.std()).astype('f4')
def craters(h,rng,N,rmin,rmax,px,p=2.0,dep=.19):
    n=h.shape[0]; u=rng.random(N); r=(rmin**(-p)+u*(rmax**(-p)-rmin**(-p)))**(-1/p); r.sort(); r=r[::-1]
    for i,R in enumerate(r):
        c=rng.random(2)*n; w=int(np.ceil(R*3)); y=np.arange(int(c[0])-w,int(c[0])+w+1); x=np.arange(int(c[1])-w,int(c[1])+w+1)
        d=np.hypot((y-c[0])[:,None],(x-c[1])[None])/R
        if R>14:
            th=np.arctan2((y-c[0])[:,None],(x-c[1])[None]); ph=rng.random(4)*6.28
            d=d*(1+.035*np.sin(3*th+ph[0])+.03*np.sin(5*th+ph[1])+.02*np.sin(9*th+ph[2])+.012*np.sin(17*th+ph[3]))
        age=rng.random()**1.3; D=dep*R*px*(1-.75*age)*(1 if R<120 else (120/R)**.45)
        flat=.35 if R>60 else 0.
        bowl=np.where(d<1,np.maximum(d*d,flat)-1,0); bowl=bowl/(1-flat) if flat else bowl
        rim=np.where(d<1,np.exp(-((d-1)/.16)**2),np.maximum(d,1)**-3.6)*np.clip((3-d)/1.2,0,1)
        z=D*(bowl*1.0+rim*.32)
        if R>70: z=z+D*.42*np.exp(-(d/.13)**2)*(1-age)
        iy=np.ix_(y%n,x%n)
        if R>30: # new crater partially resets old relief
            m=np.clip(1.15-d,0,1)*.8*(1-age*.6); loc=h[iy]; h[iy]=loc*(1-m)+loc.mean()*m+z
        else: h[iy]+=z
    return h
def normals(h,px): 
    gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px); gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px); return -gx,-gy
def horizon(h,px,maxd):
    """horizon elevation tangent toward +row direction (sun azimuth = image down = +v flipped later)"""
    out=np.full(h.shape,-1.,'f4'); d=1.
    while d<maxd:
        k=int(round(d)); out=np.maximum(out,(np.roll(h,-k,0)-h)/(k*px)); d=max(d*1.09,d+1)
    return out
def png16(h,name):
    lo,hi=h.min(),h.max(); v=((h-lo)/(hi-lo)*65535).astype('u2'); a=np.stack([v>>8,v&255,0*v],-1).astype('uint8'); Image.fromarray(a).save(f'{OUT}/{name}'); print(name,'min',lo,'max',hi)
if 'moon' in which:
    a=np.asarray(Image.open(MA).convert('RGB')).astype('f4')/255; g=a.mean(-1)
    # local contrast + tone curve so maria and rays read at full phase
    b=nd.gaussian_filter(g,40,mode=['nearest','wrap']); g2=np.clip(g+(g-b)*.55,0,1); s=np.clip((g2-.28)/.62,0,1)**1.25
    save((a*(s/np.maximum(g,1e-3))[...,None]).clip(0,1),'moon.webp',90)
    n=Image.open(MN).convert('RGB'); n.save(f'{OUT}/moon_n.webp',quality=90)
if 'terrain' in which:
    rng=np.random.default_rng(24122026); n=4096; px=.5/n
    h=fbm(n,3.7,rng)*.0013
    h=craters(h,rng,26000,2.2,330,px,p=1.72)
    h+=fbm(n,2.4,rng)*px*.10
    gx,gy=normals(h,px); hz=horizon(h,px,900)
    al=fbm(n,2.4,rng)
    small=h.reshape(1024,4,1024,4).mean((1,3)); png16(small,'terrain_h.png')
    # RG normal (x,y) scaled, B horizon tangent toward sun azimuth
    save(np.stack([gx*.5/1.2+.5,gy*.5/1.2+.5,np.clip(hz/1.2,0,1)**.5],-1),'terrain_n.webp',84)
    save(np.clip(.5+al*.11-np.clip(nd.gaussian_laplace(h,3)/px*.6,-.25,.25),0,1),'terrain_a.webp',80)
if 'detail' in which:
    rng=np.random.default_rng(7); n=1024; px=1/n
    h=fbm(n,2.6,rng)*px*2.2; h=craters(h,rng,5200,1.5,60,px,p=1.8,dep=.17); gx,gy=normals(h,px); hz=horizon(h,px,140)
    save(np.stack([gx*.5/1.2+.5,gy*.5/1.2+.5,np.clip(hz/1.2,0,1)**.5],-1),'detail_n.webp',90)
if 'fuji' in which:
    rng=np.random.default_rng(3776); n=1024; y,x=np.mgrid[0:n,0:n]/(n-1)*2-1; y=y.astype('f4');x=x.astype('f4')
    r=np.hypot(x,y); th=np.arctan2(y,x); N=fbm(n,3.0,rng); N2=fbm(n,2.4,rng)
    rr=r*(1+.05*np.sin(2*th+1)+.03*np.sin(3*th))
    cone=np.exp(-rr*4.3)*1.16; cone=np.minimum(cone,.93+.02*np.sin(th*5+1)+.012*N2)        # summit crater rim cut
    # radial gullies
    g=np.zeros_like(r)
    for k,a in [(23,.5),(41,.35),(67,.22),(113,.12)]: g+=a*np.abs(np.sin(th*k/2+N*.55+rng.random()*6+r*5))
    slope=np.clip(rr*5,0,1)*np.exp(-rr*3.2)
    h=cone-g*.030*slope*1.6+N*.008*np.clip(r*2,0,1)+N2*.0035
    hills=np.clip(fbm(n,3.4,rng)*.5+.1,0,2)*.055*np.clip((r-.42)*3,0,1); h=h+hills
    png16(h,'fuji_h.png'); gx,gy=normals(h,2/n); save(np.stack([gx*.12+.5,gy*.12+.5,np.clip(g/1.2,0,1)],-1),'fuji_n.webp',92)
if 'iris' in which:
    rng=np.random.default_rng(11); W,H=4096,1024 # polar: x angle, y radius (0 pupil edge ->1 limbus)
    H2=nd.gaussian_filter(rng.normal(size=(H,W)),(150,1.6),mode=['nearest','wrap']);H2/=H2.std()
    H1=nd.gaussian_filter(rng.normal(size=(H,W)),(90,5),mode=['nearest','wrap']);H1/=H1.std()
    L=nd.gaussian_filter(rng.normal(size=(H,W)),(40,60),mode=['nearest','wrap']);L/=L.std()
    yy,xx=np.mgrid[0:H,0:W]; rad=yy/(H-1)
    wx=(xx+(L*9+H1*2)*np.clip(rad*3+.15,0,1))%W; f=nd.map_coordinates(H2,[yy,wx],order=1,mode='grid-wrap'); f2=nd.map_coordinates(H1,[yy,wx],order=1,mode='grid-wrap')
    fib=np.clip(.5+.30*f+.22*f2,0,1.3)
    coll=np.exp(-((rad-(.27+.035*L))/.05)**2)
    cr=np.zeros((H,W),'f4')
    for i in range(170):
        c=(rng.uniform(.3,.72)*H if i<120 else rng.uniform(.05,.25)*H, rng.random()*W); ry=rng.uniform(30,105); rx=ry*rng.uniform(.28,.6)*W/6.28/H*1.1
        dx=(xx-c[1]+W/2)%W-W/2; d=np.hypot((yy-c[0])/ry,dx/rx); cr=np.maximum(cr,np.clip(1.25-d,0,1)*rng.uniform(.4,1))
    hgt=fib*(1-.65*cr)+.55*coll
    hgt*=1-.12*np.exp(-((np.sin(rad*22)-1)/.25)**2)*(rad>.55)
    base=np.array([.17,.085,.035]); mid=np.array([.62,.34,.13]); hi=np.array([1.,.78,.44])
    v=np.clip(hgt,0,1.4)[...,None]; col=base*(1-v.clip(0,1))+mid*v.clip(0,1); col+=hi*np.clip(v-.72,0,1)*.8
    inner=np.exp(-((rad-.12)/.16)**2)[...,None]; col=col*(1+inner*np.array([.5,.25,.0]))
    outer=np.clip((rad-.55)/.45,0,1)[...,None]; col=col*(1-outer*np.array([.45,.35,.22]))+outer*v*np.array([.0,.02,.05])
    col*=np.clip((1.0-rad)/.14,0,1)[...,None]**.7*.93+.07; col*=np.clip(rad/.05,0,1)[...,None]*.8+.2
    o=np.concatenate([col.clip(0,1)**(1/1.6),np.clip(hgt/1.6,0,1)[...,None]],-1)
    im=Image.fromarray((o[...,:3]*255).astype('uint8')).resize((2048,512),Image.LANCZOS); im.save(f'{OUT}/iris.webp',quality=92)
    Image.fromarray((o[...,3]*255).astype('uint8')).resize((2048,512),Image.LANCZOS).save(f'{OUT}/iris_h.webp',quality=88)
if 'sky' in which: # procedural milky way, equirect
    rng=np.random.default_rng(5); W,H=2048,1024; n=512
    k=np.fft.fftfreq(128); K=np.sqrt(k[:,None,None]**2+k[None,:,None]**2+np.fft.rfftfreq(128)[None,None]**2); K[0,0,0]=1
    def v3(b): 
        s=(rng.normal(size=K.shape)+1j*rng.normal(size=K.shape))*K**(-b/2); s[0,0,0]=0; a=np.fft.irfftn(s,s=(128,)*3,axes=(0,1,2)); return a/a.std()
    A,B,C=v3(3.4),v3(3.0),v3(2.6)
    la=(np.arange(H)+.5)/H*np.pi-np.pi/2; lo=(np.arange(W)+.5)/W*2*np.pi; la,lo=np.meshgrid(la,lo,indexing='ij')
    d=np.stack([np.cos(la)*np.cos(lo),np.sin(la),np.cos(la)*np.sin(lo)]); S=lambda V,s,o=0:nd.map_coordinates(V,(d*s+64+o),order=1,mode='grid-wrap')
    n1,n2,n3,n4=S(A,18),S(B,38,20),S(C,60,40),S(A,30,77)
    b=la+.05*n1; band=np.exp(-(b/.20)**2)*(.75+.25*n2.clip(-2,2)); core=np.exp(-(b/.30)**2-((lo-np.pi)/.55)**2)
    dust=np.clip(np.exp(-((b+.015*n4)/.075)**2)*(1.05+.6*n2+.3*n3),0,1.4)
    L=band*.55+core*1.0; L=np.clip(L*(1+.25*n3),0,None)*np.exp(-dust*1.7)
    col=L[...,None]*(np.array([.42,.56,.85])*(1-core[...,None].clip(0,1))+np.array([1.,.80,.56])*core[...,None].clip(0,1))
    neb=np.clip(n1*.5+n2*.3-.35,0,2)*np.exp(-(b/.5)**2); col+=neb[...,None]*np.array([.05,.09,.20])*.6
    star=rng.random((H,W)); st=np.where(star>.9965-.012*band.clip(0,1),rng.random((H,W))**5,0); st=nd.gaussian_filter(st,.55)*2.2; col+=st[...,None]*np.array([.85,.92,1.])
    save((col*.62).clip(0,1)**(1/2.2),'sky.webp',86)
if 'earth' in which:
    b=Image.open(EB).convert('RGB').resize((4096,2048)); b.save(f'{OUT}/earth_d.webp',quality=84)
    e=np.asarray(Image.open(EN).convert('RGB').resize((4096,2048))).astype('f4')/255
    l=np.clip(e[...,0]*1.1-e[...,2]*.75-.05,0,1); l=np.clip(l*3.2,0,1)
    c=Image.open(CL); c=c.convert('RGBA').resize((4096,2048)); c=np.asarray(c).astype('f4')/255; c=c[...,3]
    save(l,'earth_l.webp',80); save(c,'earth_c.webp',70); print('lights',l.mean(),'cloud',c.mean())
if 'noise' in which:
    rng=np.random.default_rng(9); save(np.stack([np.clip(.5+fbm(512,b,rng)*.17,0,1) for b in (2.0,2.8,3.4)],-1),'noise.png')
