"""global 64 px/deg lit map in 8 tiles (90x90 deg + 128 px pad), 4k albedo, mesh heights. bake_global.py part nparts | join"""
import sys,numpy as np
from scipy.ndimage import gaussian_filter,maximum_filter1d,map_coordinates
SUN=62.; PPD=64; R=1737400.; px=R*np.radians(1/PPD)
if sys.argv[1]!='join':
    k,n=int(sys.argv[1]),int(sys.argv[2]); dem=np.load('raw/g_dem.npy',mmap_mode='r'); clem=np.load('raw/g_clem.npy',mmap_mode='r'); alb=np.load('raw/alb.npy').astype(np.float32); wac=np.load('raw/g_wac.npy',mmap_mode='r')
    H,W=dem.shape; a,b=H*k//n,H*(k+1)//n; a0,b0=max(0,a-96),min(H,b+96)
    P=1700; wrap=lambda m:np.concatenate([m[:,-P:],m,m[:,:P]],1)
    h=wrap(dem[a0:b0].astype(np.float32)*.5); w=h.shape[1]; lat=90-(np.arange(a0,b0)+.5)/PPD; lon=-180+(np.arange(w)-P+.5)/PPD; cl=np.maximum(np.cos(np.radians(lat)),.02)[:,None]
    gx=np.zeros_like(h); gx[:,1:-1]=(h[:,2:]-h[:,:-2])/(2*px*cl); gy=np.zeros_like(h); gy[1:-1]=-(h[2:]-h[:-2])/(2*px)
    d=np.radians(SUN-lon)[None,:]; sl=np.sin(np.radians(lat))[:,None]; se=np.sin(d); sn=-sl*np.cos(d); su=cl*np.cos(d); el=np.arcsin(np.clip(su,-1,1)); q=1/np.sqrt(1+gx*gx+gy*gy); mu=(-gx*se-gy*sn+su)*q; del gx,gy
    steps=[1,2,3,4,5,6,8,10,13,17,22,28,36,46,60,78,100,130,170,220,290,380]
    def march(sgn):
        out=np.full_like(h,-1.); prev=0
        for s in steps:
            m=max(1,s-prev); prev=s; hh=maximum_filter1d(h,m,axis=1) if m>2 else h; D=s*px*cl; t=np.roll(hh,-s*sgn,1); np.maximum(out,(t-h-D*D/(2*R))/D,out=out)
        return np.arctan(out)
    east=np.sin(np.radians(SUN-lon))>0; hz=np.where(east[None,:],march(1),march(-1)); sh=np.clip((el-hz)/np.radians(.7)+.5,0,1); sh=sh*sh*(3-2*sh); del hz
    c=wrap(clem[a0:b0].astype(np.float32)); ok=(c>6).astype(np.float32); s=.45*PPD; lo=gaussian_filter(c*ok,s)/np.maximum(gaussian_filter(ok,s),1e-3); f=np.where(ok>.5,c/np.maximum(lo,1),1.)
    f=1+(f-1)*np.clip((75-np.abs(lat))/8,0,1)[:,None]          # Clementine is poor near the poles
    A=map_coordinates(alb,np.meshgrid((90-lat)*10-.5,((lon+180)*10-.5)%3600,indexing='ij'),order=1,mode='grid-wrap').astype(np.float32); A*=np.clip(f,.25,3)**1.05
    m=np.maximum(mu,0); L=A*(.62*2*m/(m+.55)+.38*m*1.15)*sh/.72+A*.004*(el>-.02)
    s_=slice(a-a0,b-a0); O=np.uint8(np.clip(np.sqrt(np.clip(L/1.4,0,1))*255+np.random.rand(*L.shape)-.5,0,255))[s_,P:-P]; np.save(f'bk/g_{k}.npy',O); np.save(f'bk/ga_{k}.npy',A[s_,P:-P].reshape(-1,5,W//5).mean(1) if 0 else A[s_,P:-P]); print(k,O.shape,flush=True)
