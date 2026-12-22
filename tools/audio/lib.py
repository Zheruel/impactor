import os; [os.environ.setdefault(k,"3") for k in ("OMP_NUM_THREADS","MKL_NUM_THREADS","VECLIB_MAXIMUM_THREADS","OPENBLAS_NUM_THREADS","NUMBA_NUM_THREADS")]
import numpy as np, subprocess, os, hashlib
from scipy import signal as sg
SR=44100; ROOT='audio-work/'
os.makedirs(ROOT+'cache',exist_ok=True)
def load(p,ch=None):
    """decode anything to float32 [n] (ch=1) or [n,2]"""
    ch=ch or 2; k=ROOT+'cache/'+hashlib.md5(f'{p}|{ch}'.encode()).hexdigest()+'.npy'
    if os.path.exists(k) and 'out/' not in p and 'vo/' not in p: return np.load(k,mmap_mode='r')
    f=p if p.startswith('/') else ROOT+p
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(b,np.float32).copy(); x=x.reshape(-1,2) if ch==2 else x
    np.save(k,x); return x
def db(x): return 20*np.log10(np.maximum(np.abs(x),1e-9))
def env(x,w=441):
    m=x if x.ndim==1 else x.mean(1); n=len(m)//w; return np.sqrt((m[:n*w].reshape(n,w)**2).mean(1)+1e-14)
def spec_img(x,sr=SR,n=2048,W=360,H=150,fmax=12000,fmin=30):
    m=x if x.ndim==1 else x.mean(1); hop=max(64,len(m)//W); f,t,S=sg.spectrogram(m,sr,nperseg=n,noverlap=max(0,n-hop) if hop<n else 0,mode='psd')
    if hop>=n: pass
    L=10*np.log10(S+1e-14); ys=np.geomspace(fmin,fmax,H); idx=np.clip((ys/(sr/n)).astype(int),1,len(f)-1); I=L[idx][::-1]+np.log2(ys[::-1]/1000)[:,None]*3
    xi=np.linspace(0,I.shape[1]-1,W).astype(int); I=I[:,xi]; hi=I.max(); return np.clip((I-(hi-65))/65,0,1)
