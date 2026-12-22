# ship voice through a rough copy of the live mix: music ducked to .42 as in the engine, a shot every .9 s with its tail, one roar
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from dsp import *; import soundfile as sf
from vproc import PICK
import subprocess; P='public/audio/'
subprocess.run(['ffmpeg','-y','-v','error','-ss','40','-t','8','-i',P+'music-level1.m4a','-ar','44100',ROOT+'vp/mus.wav']); mu=mono(load('vp/mus.wav',2)) if 0 else sf.read(ROOT+'vp/mus.wav',dtype='float32')[0].mean(1); os.makedirs(ROOT+'vmix',exist_ok=True); sh=[sf.read(ROOT+f'out/shotgun_{i}.wav',dtype='float32')[0] for i in range(4)]; tl=sf.read(ROOT+'out/tailOpen_0.wav',dtype='float32')[0]; ro=sf.read(ROOT+'out/warhornAlert_0.wav',dtype='float32')[0]
db_=lambda x:10**(x/20); r=[]
for t in PICK:
    if t=='tethys': continue
    v=sf.read(ROOT+f'vfinal/{t}.wav',dtype='float32')[0]; n=len(v)+SR//2; y=mu[:n]*.42; y=np.pad(y,(0,n-len(y))); y0=np.zeros(n,np.float32)
    for k in range(int(n/SR/.9)+1):
        for x,g in((mono(sh[k%4]),1),(mono(tl),db_(-9))):
            o=int((.35+k*.9)*SR); x=x[:max(0,n-o)]; y0[o:o+len(x)]+=x*g
    x=mono(ro)[:n]; y0[:len(x)]+=x*db_(-3)*.6; y=y+y0*3.16*1.78*.6*.92; w=np.pad(v,(0,n-len(v)))*2; z=lim((y+w)*.85*.72,.63); sf.write(ROOT+f'vmix/m_{t}.wav',z,SR); r.append(10*np.log10((w**2).mean()/(y**2).mean()))
print('voice against the rest, dB:',np.round(r,1))
