import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from dsp import *; import json,glob
m=json.load(open(ROOT+'bsb_meta.json')); ids=sys.argv[1:] or sorted(os.path.basename(f)[:4] for f in glob.glob(ROOT+'raw/bsb/*.wav'))
for i in ids:
    x=load(f'raw/bsb/{i}.wav',1); t=takes(x); f=np.fft.rfft(np.asarray(x[:SR*20])); p=np.abs(f)**2; c=(p*np.fft.rfftfreq(min(len(x),SR*20),1/SR)).sum()/p.sum()
    print(i,(m.get(i,{}).get('title') or '')[:34].ljust(34),f"{len(x)/SR:6.1f}s pk{db(np.abs(x).max()):4.0f} floor{np.percentile(db(env(x)),8)-db(env(x)).max():4.0f} c{c:5.0f} n{len(t)}",' '.join(f"{a:.2f}+{l:.2f}({k:.0f})" for a,l,k in t[:9]))
