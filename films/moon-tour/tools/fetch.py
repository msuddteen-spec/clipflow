"""rows of the uncompressed USGS GeoTIFFs by HTTP range, decimated on the fly"""
import sys,struct,urllib.request,numpy as np,time
from concurrent.futures import ThreadPoolExecutor
import rasterio,os
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt')
B='https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/'
def get(u,a,b):
    for k in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={a}-{b-1}'}),timeout=60).read()
        except Exception as e: err=e; time.sleep(1.5*k+.5)
    raise err
def first_offset(f):
    # strip offsets are contiguous: read the first and last from the file itself
    u=B+f; h=get(u,0,65536); big=h[2]==43 or h[3]==43; e='<' if h[:2]==b'II' else '>'
    if big: o=struct.unpack(e+'Q',h[8:16])[0]; w=(8,20,'Q')
    else: o=struct.unpack(e+'I',h[4:8])[0]; w=(2,12,'I')
    d=get(u,o,o+8192); n=struct.unpack(e+('Q' if big else 'H'),d[:w[0]])[0]
    for i in range(n):
        t=d[w[0]+i*w[1]:w[0]+(i+1)*w[1]]; tag,typ=struct.unpack(e+'HH',t[:4]); cnt=struct.unpack(e+('Q' if big else 'I'),t[4:12] if big else t[4:8])[0]; val=t[12:20] if big else t[8:12]
        if tag==273:
            p=struct.unpack(e+w[2],val)[0]; sz={3:2,4:4,16:8}[typ]; fm={3:'H',4:'I',16:'Q'}[typ]
            if cnt==1: return p,e
            a=get(u,p,p+sz*2); b=get(u,p+sz*(cnt-1),p+sz*cnt); o0,o1=struct.unpack(e+fm*2,a); return (o0,o1-o0,struct.unpack(e+fm,b)[0],cnt),e
if __name__=='__main__':
    for f in ('Lunar_Clementine_UVVIS_750nm_Global_Mosaic_118m_v2.1.tif','LolaKaguya_Topo/Lunar_LRO_LOLAKaguya_DEMmerge_60N60S_512ppd.tif','LRO_WAC_Mosaic_Global_303ppd.tif','Lunar_LRO_LOLA_Global_LDEM_118m_Mar2014.tif'): print(f,first_offset(f))
