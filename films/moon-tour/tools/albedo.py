"""low-frequency albedo at 10 px/deg from the Clementine 750 nm mosaic: data gaps filled, orbit-to-orbit stripes removed"""
import numpy as np
from scipy.ndimage import gaussian_filter,gaussian_filter1d,zoom
c=np.load('raw/g_clem.npy').astype(np.float32); ok=(c>6).astype(np.float32); c=c.reshape(2880,4,5760,4).mean((1,3)); ok=ok.reshape(2880,4,5760,4).min((1,3)); md=('nearest','wrap')
s=.45*16; a=gaussian_filter(c*ok,s,mode=md)/np.maximum(gaussian_filter(ok,s,mode=md),.02)
lat=90-(np.arange(2880)+.5)/16; hi=np.median(a[np.abs(lat)<60]); k=np.clip((np.abs(lat)-72)/8,0,1)[:,None]; a=a*(1-k)+hi*k
l=np.log(np.maximum(a,8)); v=gaussian_filter1d(l,5*16,axis=0); st=v-gaussian_filter1d(v,1.7*16,axis=1,mode='wrap'); fade=np.clip((52-np.abs(lat))/12,0,1)[:,None]
a=np.exp(l-np.clip(st,-.10,.10)*fade); print(a.min(),np.median(a),a.max(),np.abs(st).mean())
a=np.asarray(a)[:, :]; from PIL import Image
o=np.asarray(Image.fromarray(a).resize((3600,1800),Image.BOX))/95.; np.save('raw/alb.npy',o.astype(np.float32)); Image.fromarray(np.uint8(np.clip(o*1.6,0,1)*255)).resize((1400,700)).save('bk/alb2.png')
