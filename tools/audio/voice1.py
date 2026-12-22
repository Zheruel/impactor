import sys,os,itertools,numpy as np,soundfile as sf,torch,re
import espeakng_loader; espeakng_loader.get_data_path=lambda:'/tmp/claude-501/ed'
from kokoro import KPipeline
O=__file__.rsplit('/',2)[0]+'/vo/'; os.makedirs(O,exist_ok=True)
KH='[Kharn](/kˈɑɹn/)'; TE='[TETHYS](/tˈɛθɪs/)'
L=dict(t01='[Impactor](/ɪmpˈæktəɹ/). You are needed.',t03=KH+'. Its kings sold it to Hell.',t05='The last king is inside. Kill him, and the pact ends.',t07='Main gun is charged. You are the round.',t11='Cyan attacks are unstable. Your shield can turn them back.')
P={'a':KPipeline(lang_code='a',repo_id='hexgrad/Kokoro-82M'),'b':KPipeline(lang_code='b',repo_id='hexgrad/Kokoro-82M')}
def vec(s): 
    v=0
    for t in s.split('+'): n,_,w=t.partition('*'); v=v+P['a'].load_voice(n)*float(w or 1)
    return v/sum(float(t.partition('*')[2] or 1) for t in s.split('+'))
V=['am_onyx','am_michael','am_fenrir','bm_george','bm_lewis','bm_daniel','am_adam','am_eric','am_onyx*.6+bm_lewis*.4','am_michael*.6+am_onyx*.4','bm_george*.5+bm_lewis*.5','am_onyx*.5+am_fenrir*.5','bm_george*.6+am_onyx*.4','bm_daniel*.5+am_michael*.5']
for v in V:
    for sp in (.86,.96):
        for k,t in L.items():
            a=np.concatenate([r.audio.numpy() for r in P['b' if v.startswith('b') else 'a'](t,voice=vec(v),speed=sp,split_pattern=None)]); sf.write(f"{O}k_{v.replace('*','').replace('.','').replace('+','_')}_{int(sp*100)}_{k}.wav",a,24000)
print('done')
