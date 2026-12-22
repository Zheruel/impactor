import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from dsp import *; import soundfile as sf
PICK=dict(t01='z',t02='y',t03='y',t04='u',t05='z',t06='x',t07='y',t08='z',t10='x',t11='z',t12='y',t13='w',t14='z',t15='y',t16='x',t17='y',t18='z',t19='w',tethys='y')
def metal(seed=4,T=.32):
    """small steel room: a few dozen damped modes and very early reflections"""
    r=np.random.default_rng(seed); n=int(T*SR); t=np.arange(n)/SR; y=np.zeros(n)
    for f in np.exp(r.uniform(np.log(260),np.log(5200),70)): y+=np.sin(2*np.pi*f*t+r.uniform(0,6.28))*np.exp(-t/r.uniform(.03,.085))*(900/(f+500))
    for d,g in((.0061,.9),(.0097,-.7),(.0142,.6),(.0203,-.45)): y[int(d*SR):]+=0; y[int(d*SR)]+=g*8
    y[:int(.004*SR)]=0; return (y/np.sqrt((y**2).sum())).astype(np.float32)
def segs(x,gap=16):
    e=db(env(x,441)); on=e>e.max()-38; i=np.where(on)[0]; out=[]; s=i[0]; p=i[0]
    for k in i[1:]:
        if k-p>gap: out.append((s,p)); s=k
        p=k
    return out+[(s,p)]
def clean(t):
    x=load(f'vo/c_e2{PICK[t]}_{t}.wav',1); S=segs(x,11 if t=='t03' else 16); parts=[]
    for j,(a,b) in enumerate(S):
        lo=max(0,int((a-(3 if j==0 else 4))*441)); hi=min(len(x),int((b+9)*441)); parts.append(fade(x[lo:hi],.006,.05))
    gaps=[(S[j+1][0]-S[j][1])/100 for j in range(len(S)-1)]; y=[]
    for j,p in enumerate(parts):
        y.append(p)
        if j<len(parts)-1: y.append(np.zeros(int(max(.0,np.clip(gaps[j],.36,.5)-.13)*SR),np.float32))
    return np.concatenate(y),gaps
def proc(x,semi=-.4,dbl=-19,room=-21,top=13500):
    x=hp(x,65,2); x=rs(x,2**(semi/12)) if semi else x
    x=peq(x,230,-1.5,.9); x=peq(x,3200,2.,.8); x=comp(nrm(x,-3),-24,2.6,.006,.12); x=nrm(x,-3)
    d=rs(x,2**(-.14/12))[:len(x)]; d=lp(hp(d,140),4200); y=mix((x,0),(d,dbl,.012),(rs(d,2**(.2/12)),dbl-1,.019)) if dbl else x
    if room: w=sg.fftconvolve(hp(x,250),metal()).astype(np.float32); y=mix((y,0),(w*(np.sqrt((x**2).mean())/np.sqrt((w**2).mean()+1e-12)),room))
    y=lp(y,top,2); return y
def level(y,LV=-16.):
    if LV>-15: y=comp(y,-20,2.2,.008,.14)
    for _ in range(4): y=lim(y*10**((LV-loudk(y))/20),.84)
    return y
V=dict(A=dict(semi=0,dbl=0,room=0),B=dict(semi=0,dbl=-20,room=-20),C=dict(semi=-.5,dbl=-18,room=-18),D=dict(semi=-1.2,dbl=-14,room=-13))
if __name__=='__main__':
    os.makedirs(ROOT+'vp',exist_ok=True)
    for t in PICK:
        x,g=clean(t); print(t,round(len(x)/SR,2),[(round(g_,2)) for g_ in g],end=' | ')
        if t in('t01','t03','t05','t07','t11','t12','t18'):
            for k,o in V.items(): sf.write(ROOT+f'vp/{k}_{t}.wav',level(proc(x,**o)),SR)
    print()
    import json; os.makedirs(ROOT+'vfinal',exist_ok=True)
    for t in PICK: sf.write(ROOT+f'vfinal/{t}.wav',level(proc(fade(clean(t)[0],.004,.04),**V['C']),-13.),SR)
