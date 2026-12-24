import sys,numpy as np,time
from concurrent.futures import ThreadPoolExecutor
from fetch import get,B
F=dict(sldem=('LolaKaguya_Topo/Lunar_LRO_LOLAKaguya_DEMmerge_60N60S_512ppd.tif',984003,184320,61440,60.,'<i2',512),
 clem=('Lunar_Clementine_UVVIS_750nm_Global_Mosaic_118m_v2.1.tif',738071,92160,46080,90.,'u1',256),
 wac=('LRO_WAC_Mosaic_Global_303ppd.tif',873959,109164,54582,90.,'u1',109164/360),
 ldem=('Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif',738233,184320//2,46080,90.,'<i2',256))
def swath(k,N,S,wins,dec,out,chunk=64,th=10):
    f,o,w,h,top,dt,ppd=F[k]; r0=int((top-N)*ppd); r1=int((top-S)*ppd); r1=r0+(r1-r0)//(chunk)*chunk; bs=np.dtype(dt).itemsize
    A={n:np.lib.format.open_memmap(f'raw/{out}_{n}.npy','w+',np.int16 if bs==2 else np.uint8,((r1-r0)//dec,int((e-W)*ppd)//dec)) for n,(W,e) in wins.items()}
    t=time.time()
    def job(r):
        a=np.frombuffer(get(B+f,o+r*w*bs,o+(r+chunk)*w*bs),dt).reshape(chunk,w)
        for n,(W,e) in wins.items():
            c0=int((W+180)*ppd); m=A[n]; x=a[:,c0:c0+m.shape[1]*dec].astype(np.float32); x=x.reshape(chunk//dec,dec,-1,dec).mean((1,3)) if dec>1 else x; i=(r-r0)//dec; m[i:i+chunk//dec]=np.round(x)
    with ThreadPoolExecutor(th) as p:
        for i,_ in enumerate(p.map(job,range(r0,r1,chunk))):
            if i%100==0: print(k,i,(r1-r0)//chunk,round(time.time()-t),flush=True)
    print('DONE',k,out,{n:m.shape for n,m in A.items()},round(time.time()-t),flush=True)
def glob(k,st,out,th=24):
    f,o,w,h,top,dt,ppd=F[k]; bs=np.dtype(dt).itemsize; m=np.lib.format.open_memmap(f'raw/{out}.npy','w+',np.int16 if bs==2 else np.uint8,(h//st,w//st)); t=time.time()
    def job(i): a=np.frombuffer(get(B+f,o+(i*st+st//2)*w*bs,o+(i*st+st//2+1)*w*bs),dt)[:w//st*st].astype(np.float32); m[i]=np.round(a.reshape(-1,st).mean(1))
    with ThreadPoolExecutor(th) as p:
        for i,_ in enumerate(p.map(job,range(h//st))):
            if i%2000==0: print(k,i,h//st,round(time.time()-t),flush=True)
    print('DONE',k,out,m.shape,round(time.time()-t),flush=True)
WN=dict(near=(-40,50),far=(82,172))
c=sys.argv[1]
if c=='sldem': swath('sldem',28,-34,WN,2,'dem')
if c=='rest': swath('clem',28,-34,WN,1,'clem'); swath('wac',28,-34,WN,1,'wac')
if c=='glob': glob('clem',4,'g_clem'); glob('ldem',4,'g_dem'); glob('wac',6,'g_wac')
