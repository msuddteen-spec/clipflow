import numpy as np
from scipy.ndimage import zoom,gaussian_filter
from PIL import Image
a=np.load('raw/viirs_asia.npy')  # 60..150E, 50..-15N, ~1/120 deg
h,w=a.shape; H,W=5916,8192
a=np.where(np.isfinite(a),a,0); a=np.clip(a-.75,0,None)          # remove the sensor noise floor
v=np.log1p(a*1.6)/np.log(1+1.6*260); im=Image.fromarray(np.float32(v)).resize((W,H),Image.BOX if 0 else Image.BILINEAR); v=np.asarray(im)
np.uint8(np.clip(v,0,1)*255).tofile('data/lights.bin'); Image.fromarray(np.uint8(np.clip(v[1800:5200:3,1800:6000:3],0,1)*255)).save('bk/l.png'); print(v.shape,(v>.1).mean())
