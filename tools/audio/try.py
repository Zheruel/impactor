# render recipes to wav + sheet: try.py module out.png names...
import sys,importlib,time; sys.path.insert(0,__file__.rsplit('/',1)[0]); from dsp import *; import reg, soundfile as sf
from concurrent.futures import ProcessPoolExecutor
mod=sys.argv[1]; importlib.import_module(mod); names=sys.argv[3:] or list(reg.R)
def one(a):
    try: return one_(a)
    except Exception as e:
        import traceback; return a[0],a[1],0,0,0,0,[traceback.format_exc().splitlines()[-1][:60]]+[l.strip()[:90] for l in traceback.format_exc().splitlines() if 'r_' in l and 'line' in l][-1:],0
def one_(a):
    n,i=a; t=time.time(); y=reg.R[n]['f'](i); y=finish(y,reg.R[n]['loop']); os.makedirs(ROOT+'out',exist_ok=True); sf.write(ROOT+f'out/{n}_{i}.wav',y,SR); m=mono(y); e=db(env(m,441)); f=np.abs(np.fft.rfft(m))**2; q=np.fft.rfftfreq(len(m),1/SR)
    return n,i,len(y)/SR,db(np.abs(y).max()),loudk(y),(f*q).sum()/f.sum(),[int(10*np.log10(f[(q>=a)&(q<b)].sum()/f.sum()+1e-9)) for a,b in((20,80),(80,250),(250,800),(800,2500),(2500,8000),(8000,20000))],time.time()-t
if __name__=='__main__':
    J=[(n,i) for n in names for i in range(reg.R[n]['n'])]
    with ProcessPoolExecutor(1) as ex: r=list(ex.map(one,J))
    for n,i,d,p,l,c,b,t in r: print(f"{n:16}{i} {d:5.2f}s pk{p:6.1f} loud{l:6.1f} cent{c:6.0f} bands{b} {t:.1f}s{'  DULL-LEVEL' if l<-17.5 else ''}")
    if sys.argv[2]!='-':
        import subprocess; subprocess.run([sys.executable,ROOT+'tools/sheet.py',ROOT+sys.argv[2],'8']+[ROOT+f'out/{n}_{i}.wav' for n,i in J])
