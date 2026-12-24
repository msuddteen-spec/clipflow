"""tiles, meshes and small maps for the page: raw uint8/int16, no decoding needed"""
import sys,json,numpy as np
from scipy.ndimage import gaussian_filter,zoom
OUT='data'; import os; os.makedirs(OUT,exist_ok=True)
A={'near':(-40,50,22,-6),'far':(82,172,-1,-29)}; what=sys.argv[1]
def mean(a,k): h,w=a.shape[0]//k*k,a.shape[1]//k*k; return a[:h,:w].reshape(h//k,k,w//k,k).astype(np.float32).mean((1,3))
if what=='global':
    g=np.concatenate([np.load(f'bk/g_{k}.npy') for k in range(12)]); np.save('bk/g.npy',g); al=np.concatenate([np.load(f'bk/ga_{k}.npy') for k in range(12)]); H,W=g.shape; P=128
    gp=np.pad(np.pad(g,((0,0),(P,P)),'wrap'),((P,P),(0,0)),'edge')
    for j in range(2):
        for i in range(4): gp[j*5760:j*5760+5760+2*P,i*5760:i*5760+5760+2*P].tofile(f'{OUT}/g{j}{i}.bin')
    from PIL import Image
    a=np.asarray(Image.fromarray(al).resize((4096,2048),Image.BOX)); np.uint8(np.clip(np.sqrt(a)*255,0,255)).tofile(f'{OUT}/alb.bin')
    d=np.load('raw/g_dem.npy',mmap_mode='r'); m=np.empty((721,1441),np.float32); dd=np.pad(np.pad(d.astype(np.float32),((0,0),(8,8)),'wrap'),((8,8),(0,0)),'edge')
    m=mean(dd,16); m=m if m.shape==(721,1441) else m[:721,:1441]; np.int16(m*.5).tofile(f'{OUT}/gh.bin'); print('mesh',m.shape,m.min()*.5,m.max()*.5)
else:
    W0,E0,N,S=A[what]; L=np.concatenate([np.load(f'bk/{what}_{k}.npy') for k in range(16)]); H,W=L.shape; g=np.load('bk/g.npy',mmap_mode='r')
    # feather the outer 1.2 deg into the global map so the seam cannot be seen
    y0=(90-N)*64; x0=(W0+180)*64; gg=np.asarray(g[y0-2:y0+H//4+2,x0-2:x0+W//4+2]).astype(np.float32); F=int(1.2*256)
    ry=np.minimum(np.arange(H),H-1-np.arange(H)); rx=np.minimum(np.arange(W),W-1-np.arange(W))
    def up(r0,r1): 
        from scipy.ndimage import map_coordinates
        return map_coordinates(gg,np.meshgrid((np.arange(r0,r1)+.5)/4-.5+2,(np.arange(W)+.5)/4-.5+2,indexing='ij'),order=1)
    for r0 in range(0,H,1024):
        r1=min(H,r0+1024); k=np.clip(np.minimum(ry[r0:r1,None],rx[None,:])/F,0,1).astype(np.float32); k=k*k*(3-2*k)
        if r0==0 or r1==H: L[r0:r1]=np.uint8(L[r0:r1]*k+up(r0,r1)*(1-k)+.5)
        else:
            for c in (slice(0,F),slice(W-F,W)): L[r0:r1,c]=np.uint8(L[r0:r1,c]*k[:,c]+up(r0,r1)[:,c]*(1-k[:,c])+.5)
    p=np.pad(L,((0,0),(256,256)),'edge')
    for i in range(3): np.ascontiguousarray(p[:,i*7680:i*7680+8192]).tofile(f'{OUT}/{what}{i}.bin')
    d=np.load(f'raw/dem_{what}.npy',mmap_mode='r'); a=int((28-N)*256); d=np.asarray(d[max(0,a-8):a+H+8]).astype(np.float32)
    if d.shape[0]<H+16: d=np.pad(d,((H+16-d.shape[0],0),(0,0)),'edge')
    d=np.pad(d,((0,0),(8,8)),'edge'); m=mean(d,16)[:449,:1441]*.5; bad=m<-12000; m[bad]=np.median(m)
    G=np.fromfile(f'{OUT}/gh.bin',np.int16).reshape(721,1441).astype(np.float32); iy=(90-(N-np.arange(449)/16))*4; ix=(W0+np.arange(1441)/16+180)*4
    y=np.floor(iy).astype(int); x=np.minimum(np.floor(ix).astype(int),1439); fy=(iy-y)[:,None]; fx=(ix-x)[None,:]
    c=(G[y][:,x]*(1-fx)+G[y][:,x+1]*fx)*(1-fy)+(G[y+1][:,x]*(1-fx)+G[y+1][:,x+1]*fx)*fy
    k=np.clip(np.minimum(np.minimum(np.arange(449),448-np.arange(449))[:,None],np.minimum(np.arange(1441),1440-np.arange(1441))[None,:])/19.,0,1); m=m*k+c*(1-k); np.int16(np.round(m)).tofile(f'{OUT}/{what}h.bin'); print(what,m.shape,m.min(),m.max(),L.mean())
