"""bake.py near|far part nparts -> lit strip rows. sunlight is computed from the LOLA/Kaguya heights: normal, disk function, cast shadows"""
import sys,numpy as np
from scipy.ndimage import gaussian_filter,maximum_filter1d
which,k,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
SUN=62.; PPD=256; R=1737400.
W0,E0,N,S=dict(near=(-40,50,22,-6),far=(82,172,-1,-29))[which]
dem=np.load(f'raw/dem_{which}.npy',mmap_mode='r'); clem=np.load(f'raw/clem_{which}.npy',mmap_mode='r'); alb=np.load('raw/alb.npy').astype(np.float32)
r0=int((28-N)*PPD); r1=int((28-S)*PPD); H=r1-r0; a,b=r0+H*k//n,r0+H*(k+1)//n; pad=64; a0,b0=max(0,a-pad),min(dem.shape[0],b+pad)
h=dem[a0:b0].astype(np.float32)*.5; w=h.shape[1]; lat=28-(np.arange(a0,b0)+.5)/PPD; lon=W0+(np.arange(w)+.5)/PPD; cl=np.cos(np.radians(lat))[:,None]
bad=h<-15000
if bad.any(): h[bad]=np.median(h[~bad])
px=R*np.radians(1/PPD)
gx=np.zeros_like(h); gx[:,1:-1]=(h[:,2:]-h[:,:-2])/(2*px*cl); gy=np.zeros_like(h); gy[1:-1]=-(h[2:]-h[:-2])/(2*px)
# local sun vector (east,north,up) for a sub-solar point on the equator at SUN
d=np.radians(SUN-lon)[None,:]; sl=np.sin(np.radians(lat))[:,None]; se=np.sin(d); sn=-sl*np.cos(d); su=cl*np.cos(d); elev=np.arcsin(np.clip(su,-1,1))
q=1/np.sqrt(1+gx*gx+gy*gy); mu=(-gx*se-gy*sn+su)*q; del gx,gy
# horizon toward the sun: east along the row, or west where the sun is in the west
hz=np.full_like(h,-1.); steps=[1,2,3,4,5,6,8,10,12,15,18,22,27,33,40,48,58,70,84,100,120,145,175,210,250,300,360,430,520,620,740,880,1050,1250,1500]
def march(H_,sgn):
    out=np.full_like(H_,-1.); prev=0
    for s in steps:
        m=max(1,s-prev); prev=s; hh=maximum_filter1d(H_,m,axis=1,origin=0) if m>2 else H_
        D=s*px*cl
        sh=np.empty_like(H_)
        if sgn>0: sh[:,:-s]=hh[:,s:]; sh[:,-s:]=-1e5
        else: sh[:,s:]=hh[:,:-s]; sh[:,:s]=-1e5
        np.maximum(out,(sh-H_-D*D/(2*R))/D,out=out)
    return np.arctan(out)
hz=march(h,1 if np.mean(SUN-lon)>0 else -1); del h
sh=np.clip((elev-hz)/np.radians(.60)+.5,0,1); sh=sh*sh*(3-2*sh); del hz
# albedo: laser albedo (no stripes) below 0.7 deg, Clementine 750 nm detail above it
c=clem[a0:b0].astype(np.float32); ok=(c>6).astype(np.float32); s=.45*PPD
D=4; cs=c[:c.shape[0]//D*D,:w//D*D].reshape(-1,D,w//D,D).mean((1,3)); os_=ok[:c.shape[0]//D*D,:w//D*D].reshape(-1,D,w//D,D).mean((1,3))
lo=gaussian_filter(cs*os_,s/D,mode='nearest')/np.maximum(gaussian_filter(os_,s/D,mode='nearest'),1e-3); lo=np.kron(lo,np.ones((D,D),np.float32))
# framelet seams: what is coherent over a degree of latitude but narrower than half a degree of longitude
from scipy.ndimage import gaussian_filter1d
q0,q1=max(0,a-448),min(clem.shape[0],b+448); g=np.asarray(clem[q0:q1]).astype(np.float32); g=np.where(g>6,g,np.median(g)); g=np.log(np.maximum(g,10))[:, :w//D*D]; g=g[:g.shape[0]//D*D].reshape(-1,D,w//D,D).mean((1,3))
v=gaussian_filter1d(g,1.1*PPD/D,axis=0,mode='nearest'); st=np.clip(v-gaussian_filter1d(v,.9*PPD/D,axis=1,mode='nearest'),-.09,.09); st=np.kron(st,np.ones((D,D),np.float32))
f=np.ones_like(c); y,x=lo.shape; f[:y,:x]=c[:y,:x]/np.maximum(lo,1); f=np.where(ok>.5,f,1.); j0=a0-q0; f[:,:x]*=np.exp(-st[j0:j0+f.shape[0],:x]) if st.shape[0]>=j0+f.shape[0] else np.exp(-np.pad(st,((0,D),(0,0)),'edge')[j0:j0+f.shape[0],:x])
from scipy.ndimage import map_coordinates,zoom
yy=(90-lat)*10-.5; xx=(lon+180)*10-.5; A=map_coordinates(alb,np.meshgrid(yy,xx,indexing='ij'),order=1).astype(np.float32)
A*=np.clip(f,.25,3.)**(1.05 if which=='near' else (.30+.75*np.clip((lon-116)/10,0,1))[None,:])   # patchy framelets under the Earthrise: lean on the relief there
m=np.maximum(mu,0); L=A*(.62*2*m/(m+.55)+.38*m*1.15)*sh/ .72 + A*.004*(elev>-.02)
O=np.uint8(np.clip(np.sqrt(np.clip(L/1.4,0,1))*255+np.random.rand(*L.shape)-.5,0,255))[a-a0:b-a0]
np.save(f'bk/{which}_{k}.npy',O); print(which,k,O.shape,np.percentile(L,[5,50,95,99.5]),flush=True)
