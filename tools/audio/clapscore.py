# window-wise zero-shot labels. clapscore.py out.json labels.txt files...
import sys,json,numpy as np,torch,glob
sys.path.insert(0,__file__.rsplit('/',1)[0]); from lib import *
from transformers import ClapModel,ClapProcessor
import librosa
N='laion/larger_clap_general'; M=ClapModel.from_pretrained(N).to('mps').eval(); P=ClapProcessor.from_pretrained(N)
labs=[l.strip() for l in open(sys.argv[2]) if l.strip()]
def feat(o): return o if torch.is_tensor(o) else (o.pooler_output if hasattr(o,'pooler_output') else o[0])
with torch.no_grad(): T=feat(M.get_text_features(**P(text=labs,return_tensors='pt',padding=True).to('mps'))); T=torch.nn.functional.normalize(T,dim=-1)
out={}; W,H=4.0,3.0
items=[]
for f in sys.argv[3:]:
    try: x=load(f,1)
    except Exception as e: continue
    if len(x)<2000: continue
    x=np.asarray(x[:SR*150]); e=env(x)
    for s in np.arange(0,max(0.01,len(x)/SR-1),H):
        w=x[int(s*SR):int((s+W)*SR)]; pk=np.abs(w).max()+1e-9; items.append((f,float(s),librosa.resample(np.ascontiguousarray(w/pk*.7),orig_sr=SR,target_sr=48000),float(db(pk)),float(np.percentile(db(env(w)),95)-np.percentile(db(env(w)),10)),float(np.percentile(db(e),5))))
print(len(items),'windows',flush=True)
B=24
for i in range(0,len(items),B):
    b=items[i:i+B]; inp=P(audio=[q[2] for q in b],sampling_rate=48000,return_tensors='pt',padding=True)
    with torch.no_grad(): A=torch.nn.functional.normalize(feat(M.get_audio_features(**{k:v.to('mps') for k,v in inp.items()})),dim=-1); S=(A@T.T).cpu().numpy(); Q=torch.softmax(torch.tensor(S)*30,-1).numpy()
    for q,s,p in zip(b,S,Q):
        o=np.argsort(-p)[:4]; out.setdefault(q[0],[]).append(dict(t=q[1],pk=round(q[3],1),dyn=round(q[4],1),floor=round(q[5],1),top=[[labs[j],round(float(p[j]),2)] for j in o]))
json.dump(out,open(sys.argv[1],'w'))
