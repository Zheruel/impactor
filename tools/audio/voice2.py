import sys,torch,soundfile as sf,os,time,numpy as np
from qwen_tts import Qwen3TTSModel
O=__file__.rsplit('/',2)[0]+'/vo/'; os.makedirs(O,exist_ok=True)
m=Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign',device_map='mps',dtype=torch.float32,attn_implementation='sdpa')
D=dict(a='A male voice in his late fifties. Low, level and quiet, close to the microphone, very dry. Speaks calmly and exactly, at an even, unhurried pace, with short pauses and falling sentence ends. No emotion, no drama, no warmth. American English.',
 b='Older man, about sixty, deep and slightly gravelly voice, flat and controlled, like an officer reading a report. Even pace, precise consonants, falling intonation, no expression, no announcer style. Neutral English accent.',
 c='Low baritone male voice, fifty-five years old, calm, cold and matter-of-fact. Close and intimate recording, no reverb. Steady rhythm, monotone, exact diction, British English.')
T=dict(t01='Impactor. You are needed.',t03='Karn. Its kings sold it to Hell.',t05='The last king is inside. Kill him, and the pact ends.',t07='Main gun is charged. You are the round.',t11='Cyan attacks are unstable. Your shield can turn them back.')
t=time.time()
for d,ins in D.items():
    if len(sys.argv)>1 and d not in sys.argv[1]: continue
    w,sr=m.generate_voice_design(text=list(T.values()),language=['English']*5,instruct=[ins]*5)
    for k,x in zip(T,w): sf.write(f'{O}q_{d}_{k}.wav',x,sr)
    print(d,round(time.time()-t),sr,[round(len(x)/sr,1) for x in w],flush=True)
