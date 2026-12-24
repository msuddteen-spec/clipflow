import os,time,numpy as np
os.environ.update(CURL_CA_BUNDLE='/root/.ccr/ca-bundle.crt',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_NUM_THREADS='2',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',VSI_CACHE='TRUE')
import rasterio
from rasterio.windows import from_bounds
d=rasterio.open('/vsicurl/https://globalnightlight.s3.amazonaws.com/composites/npp_202401_ops/DNB_npp_20240101-20240131_global_ecm-slexcl_v10_ops.avg_rade9.tif')
print(d.shape,d.dtypes,d.block_shapes,d.overviews(1),d.bounds,d.compression,flush=True)
t=time.time(); ov=d.overviews(1)
g=d.read(1,out_shape=(d.height//8,d.width//8)) if ov else None
if g is not None: np.save('raw/viirs_g.npy',g); print(g.shape,time.time()-t,flush=True)
w=from_bounds(60,-15,150,50,d.transform); f=2
a=d.read(1,window=w,out_shape=(int(w.height)//f,int(w.width)//f)) if ov else None
if a is not None: np.save('raw/viirs_asia.npy',a); print(a.shape,np.percentile(a,[1,50,90,99,99.9]),time.time()-t)
