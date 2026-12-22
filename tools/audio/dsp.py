import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from lib import *
from scipy.ndimage import maximum_filter1d, uniform_filter1d
rng=np.random.default_rng(7)
def st(x): x=np.asarray(x,np.float32); return x if x.ndim==2 else np.stack([x,x],1)
def mono(x): return x if x.ndim==1 else x.mean(1)
def takes(x,thr=-32,gap=.18,pre=.004,tail=-45,minlen=.02,maxlen=9):
    """events: [(start s, length s, peak dB)], thresholds relative to the file's loudest 10 ms"""
    e=db(env(x,220)); top=e.max(); on=e>top+thr; out=[]; i=0; g=int(gap*SR/220); n=len(e)
    while i<n:
        if on[i]:
            j=i; last=i
            while j<n and j-last<=g:
                if on[j]: last=j
                j+=1
            k=last
            while k<min(n,j)-1 and e[k]>top+tail: k+=1
            a=i*220/SR-pre; L=(k+1)*220/SR-a
            if L>minlen: out.append((max(0,a),min(L,maxlen),float(e[i:last+1].max())))
            i=max(j,k+1)
        else: i+=1
    return out
def F(kind,f,o=2): return sg.butter(o,np.clip(np.atleast_1d(f)/(SR/2),1e-5,.99) if kind=='band' else min(.99,f/(SR/2)),kind,output='sos')
def hp(x,f,o=2): return sg.sosfilt(F('high',f,o),x,axis=0).astype(np.float32)
def lp(x,f,o=2): return sg.sosfilt(F('low',f,o),x,axis=0).astype(np.float32)
def bp(x,a,b,o=2): return hp(lp(x,b,o),a,o)
def peq(x,f,g,q=1.):
    A=10**(g/40); w=2*np.pi*f/SR; al=np.sin(w)/(2*q); c=np.cos(w); b=np.array([1+al*A,-2*c,1-al*A]); a=np.array([1+al/A,-2*c,1-al/A]); return sg.lfilter(b/a[0],a/a[0],x,axis=0).astype(np.float32)
def shelf(x,f,g,hi=False):
    y=hp(x,f,1) if hi else lp(x,f,1); return (x+y*(10**(g/20)-1)).astype(np.float32)
def rs(x,r):
    """resample: r<1 lower and longer"""
    n=int(len(x)/r); m=max(1,n); 
    if r>1: x=lp(x,SR/2/r*.95,4)
    t=np.arange(m)*r; i=np.minimum(t.astype(int),len(x)-2); f=(t-i).astype(np.float32); f=f if x.ndim==1 else f[:,None]
    i0=np.maximum(i-1,0); i2=np.minimum(i+2,len(x)-1); a,b,c,d=x[i0],x[i],x[i+1],x[i2] # cubic
    return (b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))).astype(np.float32)
def bend(x,r0,r1,curve=1.):
    """pitch glides from r0 to r1 over the sound"""
    n=len(x); p=[];pos=0.; k=np.arange(int(n/min(r0,r1)*1.02)); rate=r0+(r1-r0)*np.clip(k/ (n/((r0+r1)/2)),0,1)**curve; pos=np.concatenate([[0],np.cumsum(rate)])[:-1]; pos=pos[pos<n-2]
    if x.ndim==1: return np.interp(pos,np.arange(n),x).astype(np.float32)
    return np.stack([np.interp(pos,np.arange(n),x[:,c]) for c in range(x.shape[1])],1).astype(np.float32)
def stretch(x,k,w=2048):
    """time stretch by k (>1 longer) without changing pitch: WSOLA"""
    m=mono(x); h=w//2; win=np.hanning(w).astype(np.float32); n=int(len(x)*k); y=np.zeros((n+w,)+x.shape[1:],np.float32); s=np.zeros(n+w,np.float32); S=w//3; prev=0; o=0
    while o<n:
        t=int(o/k); lo=max(0,t-S); hi=min(len(x)-w-1,t+S)
        if hi<=lo: break
        if o==0: b=lo
        else:
            r=m[prev+h:prev+h+h]
            if len(r)<h: break
            seg=m[lo:hi+h]; c=sg.fftconvolve(seg,r[::-1],'valid'); en=np.sqrt(np.maximum(uniform_filter1d(seg**2,h)[h//2:h//2+len(c)],1e-9)); b=lo+int(np.argmax(c/en))
            b=min(b,len(x)-w-1)
        g=x[b:b+w]*(win if x.ndim==1 else win[:,None]); y[o:o+w]+=g; s[o:o+w]+=win; prev=b; o+=h
    return (y/np.maximum(s,.1) if x.ndim==1 else y/np.maximum(s,.1)[:,None])[:n]
def fade(x,i=.002,o=.03,c=1.6):
    x=np.array(x,np.float32); a=min(int(i*SR),len(x)); b=min(int(o*SR),len(x)); s=(slice(None),)+(None,)*(x.ndim-1)
    if a: x[:a]*=(np.linspace(0,1,a)[s]).astype(np.float32)
    if b: x[-b:]*=(np.linspace(1,0,b)**c)[s].astype(np.float32)
    return x
def decay(x,t,at=0): k=np.maximum(0,np.arange(len(x))/SR-at); g=np.exp(-k/t).astype(np.float32); return x*(g if x.ndim==1 else g[:,None])
def nrm(x,d=-1): return (x*10**(d/20)/(np.abs(x).max()+1e-9)).astype(np.float32)
def loud(x): e=mono(x) if x.ndim==1 else x[:,0]; w=1024; c=np.cumsum(np.concatenate([[0],e.astype(np.float64)**2])); i=np.arange(0,max(1,len(e)-w),128); return 10*np.log10(max(1e-12,((c[np.minimum(i+w,len(e))]-c[i])/w).max()))
def sat(x,g=6,mix=1.): y=np.tanh(x*10**(g/20))/np.tanh(10**(g/20)); return (x*(1-mix)+y*mix).astype(np.float32)
def lim(x,c=.86,look=64,rel=.06):
    a=np.abs(x) if x.ndim==1 else np.abs(x).max(1); a=maximum_filter1d(a,look*2+1); g=np.minimum(1,c/np.maximum(a,1e-9)); k=np.exp(-1/(rel*SR)); 
    # release smoothing in the log domain by a one-pole running minimum
    y=np.empty_like(g); v=1.
    B=32; gm=g[:len(g)//B*B].reshape(-1,B).min(1) if len(g)>=B else np.array([g.min()]); kb=k**B; o=np.empty_like(gm)
    for i,q in enumerate(gm): v=min(q,1-(1-v)*kb); o[i]=v
    s=np.interp(np.arange(len(g)),np.arange(len(o))*B+B/2,np.minimum(o,np.concatenate([o[1:],o[-1:]]))); s=uniform_filter1d(np.minimum(s,1),look).astype(np.float32)
    y=x*(s if x.ndim==1 else s[:,None]); return np.clip(y,-c*1.06,c*1.06).astype(np.float32)
def comp(x,th=-22,r=3,att=.004,rel=.09,mk=0):
    e=db(np.sqrt(uniform_filter1d((mono(x)**2),int(.006*SR))+1e-12)); g=np.minimum(0,(th-e)*(1-1/r)); a=np.exp(-32/(att*SR)); b=np.exp(-32/(rel*SR)); q=g[::32]; o=np.empty_like(q); v=0.
    for i,t in enumerate(q): v=t+(v-t)*(a if t<v else b); o[i]=v
    k=10**((np.interp(np.arange(len(x)),np.arange(len(o))*32,o)+mk)/20); return (x*(k if x.ndim==1 else k[:,None])).astype(np.float32)
def mix(*ls):
    """ls: (x, gain dB, at seconds)"""
    s=any(l[0].ndim==2 for l in ls); L=[(st(l[0]) if s else l[0],10**(l[1]/20),int((l[2] if len(l)>2 else 0)*SR)) for l in ls]; n=max(len(x)+o for x,_,o in L); y=np.zeros((n,2) if s else n,np.float32)
    for x,g,o in L: y[o:o+len(x)]+=x*g
    return y
def wide(x,ms=11,amt=.35):
    """mono to a gentle stereo that sums back cleanly"""
    m=mono(x); d=int(ms/1000*SR); s=np.concatenate([np.zeros(d,np.float32),m])[:len(m)]; s=hp(s,220)*amt; return np.stack([m+s,m-s],1).astype(np.float32)
def noise(t,seed=1): return np.random.default_rng(seed).standard_normal(int(t*SR)).astype(np.float32)*.3
def ir(kind,seed=3):
    r=np.random.default_rng(seed); P=dict(hall=(3.0,.95,5200,900,.028,[.017,.029,.041,.058,.077,.103]),nave=(3.6,1.15,4200,700,.03,[.021,.037,.055,.079,.11]),tunnel=(1.5,.42,3200,900,.004,[.006,.011,.0165,.022,.031,.043]),open=(3.0,.75,2600,350,.12,[.11,.19,.31,.47,.66]))[kind]
    T,tau,f0,f1,pre,er=P; n=int(T*SR); y=np.zeros((n,2),np.float32); t=np.arange(n)/SR
    for c in range(2):
        w=r.standard_normal(n).astype(np.float32); parts=0
        for lo,hi,k in [(90,350,1.25),(350,1200,1.),(1200,3500,.62),(3500,9000,.34)]: parts=parts+bp(w,lo,hi)*np.exp(-t/(tau*k)).astype(np.float32)*(1 if hi<=1200 else .8)
        y[:,c]=parts*np.clip((t-pre*.5)/max(.004,pre),0,1)
        for i,q in enumerate(er): o=int((q+r.uniform(-.002,.002))*SR); y[o,c]+=6*.8**i*r.choice([-1,1])
        y[:,c]=lp(y[:,c],f0,1)
    return y/np.sqrt((y**2).sum(0)).mean()
def conv(x,h): x=st(x); return np.stack([sg.fftconvolve(x[:,c],h[:,c]) for c in(0,1)],1).astype(np.float32)
def loop(x,xf=1.):
    """seamless loop: equal-power crossfade of the tail into the head"""
    n=int(xf*SR); a=np.array(x[:n]); b=x[-n:]; t=np.linspace(0,np.pi/2,n)[(slice(None),)+(None,)*(x.ndim-1)]; y=np.array(x[:-n]); y[:n]=a*np.sin(t)+b*np.cos(t); return y.astype(np.float32)
def C(f,a=0,l=None,ch=1):
    import glob; p=f if '/' in f else (glob.glob(ROOT+f'raw/bsb/{f}.wav') or glob.glob(ROOT+f'raw/ffl/{f}.wav') or glob.glob(ROOT+f'raw/vsco/{f}.wav') or glob.glob(ROOT+f'raw/*/*{f}*'))[0].replace(ROOT,'')
    USED.add(p); x=load(p,ch); return np.array(x[int(a*SR):None if l is None else int((a+l)*SR)])
USED=set()
from scipy.fft import next_fast_len
def _nfl(n):
    n=next_fast_len(n)
    while n%2: n=next_fast_len(n+1)
    return n
BANDS=[(20,80),(80,250),(250,800),(800,2500),(2500,8000),(8000,20000)]
def bands(x):
    m=mono(x); f=np.abs(np.fft.rfft(m))**2; q=np.fft.rfftfreq(len(m),1/SR); T=f[(q>=20)].sum()+1e-20; return [10*np.log10(f[(q>=a)&(q<b)].sum()/T+1e-9) for a,b in BANDS]
LOOPING=[False]
def match(x,want,lim_=12,amt=1.):
    if LOOPING[0]: LOOPING[0]=False; n=min(len(x),SR); y=match(np.concatenate([x[-n:],x]),want,lim_,amt)[n:]; LOOPING[0]=True; return y
    return match_(x,want,lim_,amt)
def match_(x,want,lim_=12,amt=1.):
    """pull the overall spectrum toward a wanted balance (dB per band), smooth EQ, bounded"""
    have=bands(x); g=np.clip([(w-h)*amt for w,h in zip(want,have)],-24,lim_); g=g-np.max([gi for gi in g if gi<lim_+1] and [0]); c=[45,145,450,1400,4500,11500]
    n=_nfl(len(x)+4096); q=np.maximum(np.fft.rfftfreq(n,1/SR),10); G=10**(np.interp(np.log(q),np.log(c),g)/20); 
    # minimum phase so nothing smears before the attack
    L=np.log(np.maximum(np.concatenate([G,G[-2:0:-1] if n%2==0 else G[:0:-1]]),1e-6)); cp=np.fft.ifft(L).real; w=np.zeros(n); w[0]=1; w[1:(n+1)//2]=2; w[n//2]=1 if n%2==0 else w[n//2]; H=np.exp(np.fft.fft(cp*w))[:len(q)]
    ap=lambda v: np.fft.irfft(np.fft.rfft(v,n)*H,n)[:len(v)].astype(np.float32); return ap(x) if x.ndim==1 else np.stack([ap(x[:,0]),ap(x[:,1])],1)
_kb=sg.butter(2,90/(SR/2),'high',output='sos')
def kw(x): return shelf(sg.sosfilt(_kb,x,axis=0).astype(np.float32),1800,4,True)
def loudk(x):
    y=kw(x); e=(y**2) if y.ndim==1 else (y**2).mean(1); w=2205; c=np.cumsum(np.concatenate([[0],e.astype(np.float64)])); i=np.arange(0,max(1,len(e)-w),128); return 10*np.log10(max(1e-12,((c[np.minimum(i+w,len(e))]-c[i])/w).max()))
def trim(x,th=-50,o=.05):
    e=db(env(mono(x),441)); k=np.where(e>e.max()+th)[0]; n=min(len(x),(k[-1]+2)*441) if len(k) else len(x); return fade(x[:n],0,min(o,n/SR*.4))
LK=-16.
def finish(x,loop=False,th=-50,LK=-16.):
    if loop:
        n=len(x); y=np.concatenate([x[-SR//2:] if n>SR//2 else x,x,x]); o=len(y)-2*n; y=hp(y,24,2)
        for _ in range(2): y=lim(y*10**((LK-loudk(y[o:o+n]))/20),.8)
        return y[o:o+n]
    x=hp(x,24,2); 
    if not loop:
        a=np.abs(mono(x)); i=int(np.argmax(a>10**(-34/20)*a.max())); x=fade(x[max(0,i-48):],.001,.001); x=trim(x,th)
    for k in range(5 if LK<-15 else 9):
        x=lim(x*10**((LK-loudk(x))/20),.8)
        if loudk(x)>LK-.7: break
        x=sat(x,4,.7)
    return lim(x*10**(min(0,LK-loudk(x))/20),.8)

def air(x,lo=1800,hi=7500,seed=1):
    """breath through a wide throat: noise that follows every flutter of the voice"""
    m=mono(x); e=np.sqrt(uniform_filter1d(m**2,int(.0035*SR))+1e-12); e=e/(e.max()+1e-9); w=bp(noise(len(m)/SR+.01,seed)[:len(m)],lo,hi,1); return nrm(w*e.astype(np.float32)**1.25)
