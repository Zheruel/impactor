import os; [os.environ.setdefault(k,"3") for k in ("OMP_NUM_THREADS","MKL_NUM_THREADS","VECLIB_MAXIMUM_THREADS","OPENBLAS_NUM_THREADS","NUMBA_NUM_THREADS")]
import sys,glob,os,numpy as np,torch,librosa,json,warnings; warnings.filterwarnings('ignore')
from transformers import pipeline
torch.set_num_threads(3)
fs=[f for a in sys.argv[2:] for f in sorted(glob.glob(a))]
mos=torch.hub.load('tarepan/SpeechMOS:v1.2.0','utmos22_strong',trust_repo=True).eval()
asr=pipeline('automatic-speech-recognition','openai/whisper-large-v3-turbo',device='mps',dtype=torch.float16)
xs=[librosa.load(f,sr=16000)[0] for f in fs]; tx=[r['text'].strip() for r in asr([dict(raw=x,sampling_rate=16000) for x in xs],batch_size=16,generate_kwargs=dict(language='en'))]
rows=[]
for f,x,t in zip(fs,xs,tx):
    with torch.no_grad(): m=float(mos(torch.tensor(x)[None],16000))
    y,_=librosa.effects.trim(x,top_db=35); f0,v,_=librosa.pyin(y,fmin=45,fmax=260,sr=16000,frame_length=1024); q=f0[~np.isnan(f0)]; st=12*np.log2(q/np.median(q)) if len(q) else np.array([0])
    k=max(3,len(q)//10); end=float(np.median(st[-k:]))
    rows.append(dict(f=os.path.basename(f),mos=round(m,2),f0=round(float(np.median(q))) if len(q) else 0,sd=round(float(st.std()),1),end=round(end,1),dur=round(len(y)/16000,2),t=t))
json.dump(rows,open(sys.argv[1],'w'),indent=0)
g={}
for r in rows: g.setdefault(r['f'].rsplit('_',1)[0],[]).append(r)
for k,l in sorted(g.items(),key=lambda q:-np.mean([r['mos'] for r in q[1]])): print(f"{k:34} mos {np.mean([r['mos'] for r in l]):.2f} (min {min(r['mos'] for r in l):.2f}) f0 {np.mean([r['f0'] for r in l]):.0f} sd {np.mean([r['sd'] for r in l]):.1f} end {np.mean([r['end'] for r in l]):+.1f} dur {sum(r['dur'] for r in l):.1f} | "+' / '.join(r['t'] for r in l if r['f'][-7:-4] in('t01','t03','t07')))
