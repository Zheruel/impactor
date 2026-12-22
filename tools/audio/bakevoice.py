from bake import *; from vproc import PICK
ids=[t for t in PICK if t!='tethys']; rows=write('voice',1,[(t,[sf.read(ROOT+f'vfinal/{t}.wav',dtype='float32')[0]],0) for t in ids],64); json.dump({t:rows[t][0] for t in ids},open(OUT+'voice.json','w')); print({t:round(rows[t][0][1],2) for t in ids},round(os.path.getsize(OUT+'voice.m4a')/1e6,2),'MB')
