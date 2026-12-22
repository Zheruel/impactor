import os; [os.environ.setdefault(k,"3") for k in ("OMP_NUM_THREADS","MKL_NUM_THREADS","VECLIB_MAXIMUM_THREADS","OPENBLAS_NUM_THREADS","NUMBA_NUM_THREADS")]
import sys,os,itertools,numpy as np,soundfile as sf,torch,re
import espeakng_loader; espeakng_loader.get_data_path=lambda:'/tmp/claude-501/ed'
from kokoro import KPipeline
O=__file__.rsplit('/',2)[0]+'/vo/'; os.makedirs(O,exist_ok=True)
KH='[Kharn](/kˈɑɹn/)'; TE='[TETHYS](/tˈɛθɪs/)'
P={'a':KPipeline(lang_code='a',repo_id='hexgrad/Kokoro-82M'),'b':KPipeline(lang_code='b',repo_id='hexgrad/Kokoro-82M')}
def vec(s): 
    v=0
    for t in s.split('+'): n,_,w=t.partition('*'); v=v+P['a'].load_voice(n)*float(w or 1)
    return v/sum(float(t.partition('*')[2] or 1) for t in s.split('+'))
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from lines import L
for n,v,sp in (('lew','am_onyx*.6+bm_lewis*.4',.88),('mon','am_michael*.6+am_onyx*.4',.88)):
    for k,t in L.items():
        t=t.replace('Kharn',KH).replace('TETHYS',TE).replace('Impactor','[Impactor](/ɪmpˈæktəɹ/)')
        a=np.concatenate([r.audio.numpy() for r in P['a'](t,voice=vec(v),speed=sp,split_pattern=None)]); sf.write(f"{O}c_{n}_{k}.wav",a,24000)
print('done')
