import torch,soundfile as sf,os,time
from qwen_tts import Qwen3TTSModel
O=__file__.rsplit('/',2)[0]+'/vo/'; m=Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign',device_map='mps',dtype=torch.float32,attn_implementation='sdpa')
D=dict(d='Male, fifty-eight years old. Low, level baritone with a slightly worn edge. Close microphone, completely dry studio. Reads a status report: calm, exact, unhurried, every sentence ends on a falling tone. No emotion, no warmth, no drama. American English.',
 e='A man of sixty with a deep, quiet, steady voice. Flat affect, controlled breath, clear consonants, even rhythm. Sounds like a senior engineer stating facts. Not a narrator, not an announcer, not friendly. Neutral American accent.',
 f='Low, dark, restrained older male voice, about fifty-five. Speaks quietly and precisely with almost no pitch movement and short pauses between sentences. Dry, close, natural. Standard British English.')
R='The outer hull is sealed. Pressure is steady. The surface is hostile and the weather will not improve. Fuel is at forty percent. We hold this position until the order is given.'
t=time.time()
for d,i in D.items():
    w,sr=m.generate_voice_design(text=[R]*4,language=['English']*4,instruct=[i]*4)
    for k,x in enumerate(w): sf.write(f'{O}r_{d}{k}_ref.wav',x,sr)
    print(d,round(time.time()-t),[round(len(x)/sr,1) for x in w],flush=True)
