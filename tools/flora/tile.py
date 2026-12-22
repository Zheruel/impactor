# Tiling textures: waterfall, lava, bark, moss carpet, raw muscle.  python tile.py <work>
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
S=sys.argv[1]; LUM=np.array([.3,.55,.15],np.float32)
def tile(a,ax,k): # overlap-blend along one axis
    n=a.shape[ax]; m=int(n*k); a=np.moveaxis(a,ax,0); t=np.linspace(0,1,m).reshape(-1,*([1]*(a.ndim-1))); t=t*t*(3-2*t); b=a[:n-m].copy(); b[:m]=b[:m]*t+a[n-m:]*(1-t); return np.moveaxis(b,0,ax)
def even(a,s): # removes slow light changes, so repeats do not show
    l=a@LUM; low=nd.gaussian_filter(l,s,mode='reflect'); return a*np.clip(l.mean()/np.maximum(low,.03),.5,2)[...,None]
def surface(name,size,s0,gain,rough,nk,contrast=1.):
    a=np.asarray(Image.open(f'{S}/gen/{name}.png').convert('RGB')).astype(np.float32)/255; a=tile(tile(even(a,s0),0,.12),1,.12); a=np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((size,size),Image.LANCZOS)).astype(np.float32)/255
    m=a.mean((0,1)); a=np.clip((m+(a-m)*contrast)*np.array(gain,np.float32),0,1); l=a@LUM; k=size/1024; g=lambda v,q: nd.gaussian_filter(v,q*k,mode='wrap'); h=(l-g(l,40))*.9+(g(l,2)-g(l,18))*1.6; n=np.dstack([-nd.sobel(h,1,mode='wrap')*nk,nd.sobel(h,0,mode='wrap')*nk]); n=np.clip(n,-.95,.95)*.5+.5
    d=l-g(l,20); r=np.clip(rough-d*1.1,.08,1); cav=np.clip(.5+d*2.6,0,1); Image.fromarray((a*255+.5).astype(np.uint8)).save(f'{S}/{name}_a.png'); Image.fromarray((np.dstack([n,r])*255+.5).astype(np.uint8)).save(f'{S}/{name}_n.png'); print(name,'mean linear',(a**2.2).mean((0,1)).round(4).tolist())
f=np.asarray(Image.open(f'{S}/gen/fall.png').convert('L').resize((640,1138))).astype(np.float32)/255
low=nd.gaussian_filter(f,60); f=f*np.clip(low.mean()/np.maximum(low,.05),.5,2.2)  # even out the density
f=tile(tile(f,0,.25),1,.2); Image.fromarray((np.clip(f,0,1)*255).astype(np.uint8)).resize((512,1024),Image.LANCZOS).save(f'{S}/fall.png')
l=np.asarray(Image.open(f'{S}/gen/lava.png').convert('RGB')).astype(np.float32)/255; l=tile(tile(l,0,.06),1,.06); Image.fromarray((l*255).astype(np.uint8)).resize((768,768),Image.LANCZOS).save(f'{S}/lava.png')
surface('bark',1024,90,(1,1,1),.78,5,1.15); surface('carpet',512,60,(.8,.95,.8),.92,4,1.3); surface('meat',768,90,(.85,.8,.85),.36,5,1.2)
