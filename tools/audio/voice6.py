import os; [os.environ.setdefault(k,"3") for k in ("OMP_NUM_THREADS","MKL_NUM_THREADS","VECLIB_MAXIMUM_THREADS","OPENBLAS_NUM_THREADS","NUMBA_NUM_THREADS")]
import sys,torch,soundfile as sf,time; sys.path.insert(0,__file__.rsplit('/',1)[0]); from lines import L
from qwen_tts import Qwen3TTSModel
O=__file__.rsplit('/',2)[0]+'/vo/'; m=Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base',device_map='mps',dtype=torch.bfloat16,attn_implementation='sdpa')
R='The outer hull is sealed. Pressure is steady. The surface is hostile and the weather will not improve. Fuel is at forty percent. We hold this position until the order is given.'
SAY={'Kharn':'Karn','TETHYS':'Tethys'}
def say(t):
    for a,b in SAY.items(): t=t.replace(a,b)
    return t
t=time.time(); K=['t04','t13','t19']
for ref in sys.argv[2:]:
    p=m.create_voice_clone_prompt(ref_audio=O+f'r_{ref}_ref.wav',ref_text=R)
    for k in range(int(sys.argv[1])):
        for g in [[i for i in K if not __import__('os').path.exists(f'{O}c_{ref}{"xyzwuv"[k]}_{i}.wav')][j:j+5] for j in (0,5,10,15)]:
            if not g: continue
            w,sr=m.generate_voice_clone(text=[say(L[i]) for i in g],language=['English']*len(g),voice_clone_prompt=p*len(g) if isinstance(p,list) else p)
            for i,x in zip(g,w): sf.write(f'{O}c_{ref}{"xyzwuv"[k]}_{i}.wav',x,sr)
            print(k,g,round(time.time()-t),flush=True)
        print(ref,k,round(time.time()-t),flush=True)
