# Builds the leaf atlas: colour+alpha, normal+roughness+translucency. All sources are cutouts (<work>/gen) with alpha.  python bake.py <work>
import numpy as np, sys, json
from PIL import Image
from scipy import ndimage as nd
S=sys.argv[1]; W,H=2048,3072; PAD=5
def load(k,rot=0,flip=False,spill='m',core_px=2):
    im=Image.open(f'{S}/gen/{k}.png').convert('RGBA'); a=np.asarray(im).astype(np.float32)/255
    if rot: a=np.rot90(a,rot).copy()
    if flip: a=a[:,::-1].copy()
    al=a[...,3]; m=al>0.5; lab,n=nd.label(nd.binary_dilation(m,iterations=2));
    ys,xs=np.where(al>0.3); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]; al=a[...,3]
    # colour inside only: take it from 2 px inside the outline, spread outward (kills the key colour fringe)
    core=nd.binary_erosion(al>0.85,iterations=core_px)
    thin=(al>0.6)&~nd.binary_dilation(core,iterations=3)
    rgb=a[...,:3].copy()
    if spill=='m': # despill magenta: r,b may not rise above green-ish neighbours
        g=rgb[...,1]; ex=np.clip(np.minimum(rgb[...,0],rgb[...,2])-g*0.9,0,1); rgb[...,0]-=ex; rgb[...,2]-=ex
        rgb[...,2]=np.minimum(rgb[...,2],np.maximum(rgb[...,1],rgb[...,0])*0.85)
    elif spill=='g':
        lim=np.maximum(rgb[...,0],rgb[...,2]); rgb[...,1]=np.minimum(rgb[...,1],lim*1.02)
    ok=core|thin; idx=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True); rgb=rgb[idx[0],idx[1]]
    return rgb,al
def resize(rgb,al,w,h):
    pm=np.dstack([rgb*al[...,None],al]); out=[np.asarray(Image.fromarray(pm[...,i]).resize((w,h),Image.LANCZOS)) for i in range(4)]
    a=np.clip(out[3],0,1); c=np.dstack(out[:3])/np.maximum(a[...,None],1e-3); full=[np.asarray(Image.fromarray(rgb[...,i]).resize((w,h),Image.BOX)) for i in range(3)]; c=np.where(a[...,None]>0.2,c,np.dstack(full)); return np.clip(c,0,1),a
def paste(dst,src,al):
    m=al[...,None]; dst[0][:]=dst[0]*(1-m)+src*m; dst[1][:]=1-(1-dst[1])*(1-al)
def xform(rgb,al,scale,ang,cx,cy,size): # places a copy with its base (bottom centre) at cx,cy
    h,w=al.shape; im=Image.fromarray((np.dstack([rgb*al[...,None],al])*255).astype(np.uint8),'RGBA'); k=scale*size/h; im=im.resize((max(1,int(w*k)),max(1,int(h*k))),Image.LANCZOS)
    big=Image.new('RGBA',(size,size)); big.paste(im,(int(cx-im.width/2),int(cy-im.height))); big=big.rotate(ang,center=(cx,cy),resample=Image.BICUBIC); b=np.asarray(big).astype(np.float32)/255; a=b[...,3]; return b[...,:3]/np.maximum(a[...,None],1e-3),a
def compose(parts,size,tw,seed):
    rng=np.random.default_rng(seed); c=np.zeros((size,size,3),np.float32); a=np.zeros((size,size),np.float32)
    # twig skeleton
    from PIL import ImageDraw
    sk=Image.new('L',(size,size)); d=ImageDraw.Draw(sk)
    for (x0,y0,x1,y1,w) in tw: d.line((x0*size,y0*size,x1*size,y1*size),fill=255,width=int(w*size))
    t=np.asarray(sk.filter(__import__('PIL.ImageFilter',fromlist=['x']).GaussianBlur(1))).astype(np.float32)/255; paste([c,a],np.array([.16,.115,.075],np.float32)*np.ones((size,size,3),np.float32),t)
    for (k,s,ang,x,y,tone) in parts: r,al=xform(*src[k],s,ang,x*size,y*size,size); paste([c,a],np.clip(r*tone,0,1),al)
    return c,a
src={}
for k,o in dict(treefern={},fern={},cycad={},banana={},banana2={},monstera={},alocasia={},canopyA={},canopyB={'rot':1},grass={},ground={},creeper={},horsetail={},moss={'core_px':7},twig={'spill':'g'},web={'spill':'g'},litter={},litterB={},beard={'rot':2},ivy={}).items(): src[k]=load(k,**o)
rn=np.random.default_rng(4)
def spray(seed,kinds,s0,s1,n,ragged):
    # a round ragged tuft: side twigs leave a bent main twig, every twig ends in small sprays
    r=np.random.default_rng(seed); P=[];T=[];pts=[]
    x,y,a=.5,1.,0.
    for i in range(7):
        nx=x+np.sin(a)*.12; ny=y-np.cos(a)*.12; T.append((x,y,nx,ny,.011*(1-i/9))); x,y=nx,ny; a=np.clip(a+r.uniform(-.3,.3),-.4,.4); pts.append((x,y,a,i))
    for (x,y,a,i) in pts:
        for sd in (-1,1):
            b=a+sd*r.uniform(.7,1.25); l=r.uniform(.16,.36)*(1.15-abs(i-2.6)*.17); m=3
            cx,cy=x,y
            for k in range(m):
                nx=cx+np.sin(b)*l/m; ny=cy-np.cos(b)*l/m; T.append((cx,cy,nx,ny,.005)); cx,cy=nx,ny; b+=r.uniform(-.25,.12)*sd
                P.append((kinds[r.integers(len(kinds))],r.uniform(s0,s1),-np.degrees(b)+r.uniform(-40,40),cx,cy,r.uniform(.6,1.25)))
        P.append((kinds[r.integers(len(kinds))],r.uniform(s0,s1),-np.degrees(a)+r.uniform(-30,30),x,y,r.uniform(.7,1.2)))
    r.shuffle(P); return [(k,float(s),float(g),float(np.clip(x,.22,.78)),float(np.clip(y,.24,.95)),float(t)) for k,s,g,x,y,t in P],T
p,t=spray(3,["canopyA"],.15,.23,0,0); src['canopyD']=compose(p,1024,t,1)
p,t=spray(12,['canopyB','canopyB','canopyA'],.17,.25,0,0); src['canopyE']=compose(p,1024,t,2)
# stems: strips of bark cut from the plants themselves are too small, so grow them from noise
def stem(col,seed,w=128,h=512,fib=1.0):
    r=np.random.default_rng(seed); n=nd.gaussian_filter(r.normal(size=(h,w)),(26,1.1),mode='wrap'); n/=n.std(); m=nd.gaussian_filter(r.normal(size=(h,w)),(5,9),mode='wrap'); m/=m.std(); v=np.clip(.62+.22*n*fib+.16*m,.12,1.4); return np.clip(np.array(col,np.float32)*v[...,None],0,1).astype(np.float32),np.ones((h,w),np.float32)
src['canopyD']=(src['canopyD'][0]*np.array([.92,1.04,.8],np.float32),src['canopyD'][1]); src['canopyE']=(src['canopyE'][0]*np.array([.9,1.12,.8],np.float32),src['canopyE'][1])
_r,_a=src['web']; _l=(_r@np.array([.3,.55,.15],np.float32))[...,None]; src['web']=(np.clip(np.concatenate([.05+_l*.72,_l*.27,_l*.26],2)*(.45+_l*1.1),0,1).astype(np.float32),_a) # dark maroon, no yellow fat
# natural greens: the generated cutouts lean yellow. Per plant: red, green, blue gain and contrast around the mean.
GRADE=dict(treefern=(.62,.86,.80,1.25),fern=(.70,.92,.95,1.25),cycad=(.82,.95,1.0,1.2),banana=(.66,.86,.9,1.25),creeper=(.62,.84,.95,1.35),canopyA=(.72,.88,.95,1.3),canopyB=(.72,.95,.9,1.25),canopyD=(.80,.90,1.15,1.2),canopyE=(.78,.88,1.15,1.2),monstera=(.9,.95,1.0,1.2),alocasia=(.7,.86,.95,1.3),grass=(.66,.90,.72,1.3),ground=(.58,.80,.90,1.4),moss=(.62,.86,.80,1.35),ivy=(.72,.88,.95,1.25),beard=(.80,.92,.80,1.2),horsetail=(.40,.78,.42,1.2),litter=(.92,.86,.80,1.25),litterB=(.70,.62,.55,1.2),banana2=(.8,.72,.7,1.2))
for k,(r_,g_,b_,ct) in GRADE.items():
    c,a=src[k]; m=c[a>.5].mean(0); c=np.clip((m+(c-m)*ct)*np.array([r_,g_,b_],np.float32),0,1); src[k]=(c.astype(np.float32),a)
# single dead leaves, stood upright, cut from the sheet of debris
def single(k,n):
    c,a=src[k]; lab,m=nd.label(nd.binary_dilation(a>.5,iterations=2)); o=[]
    for i,sl in enumerate(nd.find_objects(lab),1):
        al=np.where(lab[sl]==i,a[sl],0); ys,xs=np.where(al>.5)
        if len(ys)<3000: continue
        w=np.linalg.eigh(np.cov(np.stack([xs,ys]))); fill=len(ys)/(4*np.pi*np.sqrt(max(np.linalg.det(np.cov(np.stack([xs,ys]))),1)));
        if w[0][1]/max(w[0][0],1)>12 or fill<.8: continue # twigs and fronds
        o.append((len(ys),c[sl],al,np.degrees(np.arctan2(w[1][1,1],w[1][0,1]))))
    o.sort(key=lambda q:-q[0]); out=[]
    for _,c_,al,ang in o[:n]:
        im=Image.fromarray((np.dstack([c_*al[...,None],al])*255).astype(np.uint8),'RGBA').rotate(ang+90,expand=True,resample=Image.BICUBIC); b=np.asarray(im).astype(np.float32)/255; al=b[...,3]; ys,xs=np.where(al>.4); b=b[ys.min():ys.max()+1,xs.min():xs.max()+1]; al=b[...,3]; rgb=b[...,:3]/np.maximum(al[...,None],1e-3); ix=nd.distance_transform_edt(al<.8,return_distances=False,return_indices=True); out.append((rgb[ix[0],ix[1]],al))
    return out
for i,q in enumerate(single('litterB',2)): src['dead'+'AB'[i]]=q
# patches that lie on the ground fade out over a wide ragged rim (the shader dithers this alpha)
def rim(k,px,seed):
    c,a=src[k]; h,w=a.shape; y,x=np.mgrid[0:h,0:w]; n=nd.gaussian_filter(np.random.default_rng(seed).normal(size=(h,w)),14); n/=n.std(); d=nd.distance_transform_edt(np.pad(nd.binary_closing(a>.5,iterations=6),1))[1:-1,1:-1]; lum=(c@np.array([.3,.55,.15],np.float32)); lum=(lum-nd.gaussian_filter(lum,12))/.08
    src[k]=(c,(a*np.clip(d/px+.12*n+.10*np.clip(lum,-1,1)-.10,0,1)).astype(np.float32))
rim('moss',min(src['moss'][1].shape)*.26,1); rim('litter',min(src['litter'][1].shape)*.20,2)
src['stemG']=stem((.28,.36,.13),5); src['stemB']=stem((.21,.15,.1),6,fib=1.5)
_n=np.random.default_rng(8).normal(size=(256,192)); _s=sum(nd.gaussian_filter(_n,g,mode='wrap')/nd.gaussian_filter(_n,g,mode='wrap').std()*k for g,k in ((22,.10),(6,.09),(1.3,.10))); src['stone']=(np.clip(np.array([.34,.35,.34],np.float32)*(1+_s)[...,None],0,1).astype(np.float32),np.ones((256,192),np.float32))
L=dict(treefern=(0,0,480,1024),fern=(480,0,352,1024),cycad=(832,0,464,1024),banana=(1296,0,528,1024),creeper=(1824,0,224,1024),
 canopyD=(0,1024,512,512),canopyE=(512,1024,512,512),monstera=(1024,1024,512,512),moss=(1536,1024,512,512),
 alocasia=(0,1536,448,512),grass=(448,1536,512,512),ground=(960,1536,448,512),banana2=(1408,1536,256,512),horsetail=(1664,1536,128,512),stemG=(1792,1536,128,512),stemB=(1920,1536,128,512),
 canopyA=(0,2048,512,512),canopyB=(512,2048,512,512),twig=(1024,2048,512,512),web=(1536,2048,512,512),
 litter=(0,2560,512,512),litterB=(512,2560,512,512),beard=(1024,2560,384,512),ivy=(1408,2560,448,512),deadA=(1856,2560,96,256),deadB=(1952,2560,96,256),stone=(1856,2816,192,256))
ROUGH=dict(banana=.34,banana2=.5,monstera=.3,alocasia=.33,canopyA=.42,canopyD=.45,canopyE=.5,canopyB=.5,cycad=.4,fern=.5,treefern=.6,creeper=.42,grass=.55,ground=.65,moss=.95,horsetail=.6,stemG=.45,stemB=.9,twig=.85,web=.22,litter=.62,litterB=.6,beard=.9,ivy=.36,deadA=.55,deadB=.55,stone=.6)
TRANS=dict(banana=1,banana2=.8,monstera=.7,alocasia=.75,canopyA=.7,canopyD=.7,canopyE=.75,canopyB=.75,cycad=.5,fern=.8,treefern=.9,creeper=.7,grass=.85,ground=.7,moss=.35,horsetail=.6,stemG=.05,stemB=.03,twig=.03,web=.35,litter=.04,litterB=.06,beard=.6,ivy=.55,deadA=.25,deadB=.25,stone=.03)
NK=dict(banana=2.2,banana2=2.4,monstera=2.2,alocasia=2.6,moss=3.5,stemB=5,stemG=3,web=4,twig=3,litter=4.5,litterB=3,beard=3,ivy=3.2,stone=4)
A=np.zeros((H,W,4),np.float32); N=np.zeros((H,W,4),np.float32); N[...,0:2]=.5; N[...,2]=.6; N[...,3]=.5; rects={}; means={}
for k,(x,y,w,h) in L.items():
    solid=k.startswith(('stem','stone')); p=0 if solid else PAD; c,a=resize(*src[k],w-2*p,h-2*p); al=np.pad(a,p); col=np.dstack([np.pad(c[...,i],p,mode='edge') for i in range(3)])
    if k=='banana2': pass
    if k=='ground': al=al*np.clip((np.arange(h)[:,None]*0+1),0,1)
    if not solid:
        ok=al>(.5 if k not in('moss','litter') else .04); idx=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True); col=col[idx[0],idx[1]]; # bleed colour through the empty area
        far=nd.distance_transform_edt(~ok); mean=col[ok].mean(0); f=np.clip(far/40,0,1)[...,None]; col=col*(1-f)+mean*f
    A[y:y+h,x:x+w,:3]=col; A[y:y+h,x:x+w,3]=al; lum=col@np.array([.3,.55,.15],np.float32); means[k]=[float(v) for v in (col[al>.5]**2.2).mean(0)]
    d1=lum-nd.gaussian_filter(lum,14); hgt=nd.gaussian_filter(d1,.8)*1.0+nd.gaussian_filter(lum,4)*.8; wid=nd.gaussian_filter((al>.5).astype(np.float32),3); hgt=hgt+wid*.10
    gx=nd.sobel(hgt,1); gy=nd.sobel(hgt,0); s=NK.get(k,2.2); n=np.dstack([-gx*s,gy*s]); n=np.clip(n,-.9,.9); N[y:y+h,x:x+w,0:2]=n*.5+.5
    N[y:y+h,x:x+w,2]=np.clip(ROUGH[k]+(lum-lum.mean())*-.25+d1*-.4,.12,1); thick=np.clip(1-(nd.gaussian_filter(lum,1.5)-nd.gaussian_filter(lum,12))*2.2,.45,1.1); N[y:y+h,x:x+w,3]=np.clip(TRANS[k]*thick,.04,1)
    rects[k]=[x/W,1-(y+h)/H,w/W,h/H]
# alpha: a soft edge that survives the mips. coverage per mip is measured so the shader can keep it constant.
a=A[...,3]; cov0=(a>.5).mean(); scale=[]; m=a
for i in range(9):
    lo,hi=.2,6.
    for _ in range(18):
        mid=(lo+hi)/2; lo,hi=(mid,hi) if (np.clip(m*mid,0,1)>.5).mean()<cov0 else (lo,mid)
    scale.append(round(lo,3)); hh,ww=m.shape; m=m[:hh//2*2,:ww//2*2].reshape(hh//2,2,ww//2,2).mean((1,3))
Image.fromarray((np.clip(A,0,1)*255+.5).astype(np.uint8),'RGBA').save(f'{S}/atlas_a.png'); Image.fromarray((np.clip(N,0,1)*255+.5).astype(np.uint8),'RGBA').save(f'{S}/atlas_n.png')
print(json.dumps(dict(rects={k:[round(v,6) for v in r] for k,r in rects.items()},scale=scale,means={k:[round(v,4) for v in m] for k,m in means.items()})))
