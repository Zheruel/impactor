import numpy as np, sys
from PIL import Image
S=sys.argv[1]
def tile(a,ax,k): # overlap-blend along one axis
    n=a.shape[ax]; m=int(n*k); a=np.moveaxis(a,ax,0); t=np.linspace(0,1,m).reshape(-1,*([1]*(a.ndim-1))); t=t*t*(3-2*t); b=a[:n-m].copy(); b[:m]=b[:m]*t+a[n-m:]*(1-t); return np.moveaxis(b,0,ax)
f=np.asarray(Image.open(f'{S}/gen/fall.png').convert('L').resize((640,1138))).astype(np.float32)/255
from scipy import ndimage as nd
low=nd.gaussian_filter(f,60); f=f*np.clip(low.mean()/np.maximum(low,.05),.5,2.2)  # even out the density
f=tile(tile(f,0,.25),1,.2); Image.fromarray((np.clip(f,0,1)*255).astype(np.uint8)).resize((512,1024),Image.LANCZOS).save(f'{S}/fall.png')
l=np.asarray(Image.open(f'{S}/gen/lava.png').convert('RGB')).astype(np.float32)/255; l=tile(tile(l,0,.06),1,.06); Image.fromarray((l*255).astype(np.uint8)).resize((768,768),Image.LANCZOS).save(f'{S}/lava.png')
