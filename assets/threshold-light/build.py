"""Pack measured HDR irradiance inputs and data channels for offline rendering."""
import sys, base64, hashlib, json
from pathlib import Path
import cv2
import numpy as np
src=Path(sys.argv[1])
out=Path(__file__).resolve().parent
sources={}
def load(name):
    path=src/name
    sources[name]=hashlib.sha256(path.read_bytes()).hexdigest()
    return cv2.imread(str(path),cv2.IMREAD_UNCHANGED)
def pack(rgb):
    return base64.b64encode(rgb.tobytes()).decode()
for name in ['overcast_soil_puresky','venice_sunset']:
    sky=cv2.resize(load(name+'_1k.hdr'),(128,64),interpolation=cv2.INTER_AREA)[:,:,::-1]
    # Keep highlights linear, normalized by the diffuse sky and capped for fireflies.
    sky=np.clip(sky/max(.01,np.median(sky[:25]))*.48,0,18)
    rgba=np.ones((64,128,4),dtype='<f2')
    rgba[:,:,:3]=sky
    (out/(name+'.bin')).write_bytes(rgba.tobytes())
for ch in ['diff','nor_gl','rough']:
    img=cv2.resize(load('rust_coarse_01_'+ch+'_1k.jpg'),(128,128),interpolation=cv2.INTER_AREA)
    rgba=cv2.cvtColor(img,cv2.COLOR_BGR2RGBA if img.ndim==3 else cv2.COLOR_GRAY2RGBA)
    (out/(ch+'.bin')).write_bytes(rgba.tobytes())
(out/'sources.json').write_text(json.dumps(sources,indent=2)+'\n')
