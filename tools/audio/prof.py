# per-second loudness strip of the beds, to pick clean stretches
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from dsp import *
for a in sys.argv[1:]:
    x=C(a,0,150.); y=kw(x); n=SR; q=[10*np.log10((y[i:i+n]**2).mean()+1e-12) for i in range(0,len(y)-n,n)]; p=[20*np.log10(np.abs(y[i:i+n]).max()+1e-9) for i in range(0,len(y)-n,n)]
    print(a,'rms',' '.join(f'{v:.0f}' for v in q)); print('   crest',' '.join(f'{b-c:.0f}' for b,c in zip(p,q)))
