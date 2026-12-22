# renders every recipe into sprite files: bake.py [pack ...]
import sys,json,importlib,subprocess,time; sys.path.insert(0,__file__.rsplit('/',1)[0]); import dsp; from dsp import *; import reg, soundfile as sf
for m in('r_gun','r_hits','r_shield','r_beast','r_intro','r_misc','r_amb'): importlib.import_module(m)
OUT=ROOT+'bake/'; os.makedirs(OUT,exist_ok=True); BASE,CLICK,GAP=.25,.1,.06
def home(n,r):
    p,c=r['pack'],r['ch']
    if p=='gun' or p=='misc': return ('sfx-gun',2) if c==2 else ('sfx-hits',1)
    if p=='cine': return 'sfx-intro',2
    if p=='amb-rain': return ('amb-rain',2) if c==2 else ('amb-thunder',1)
    return (p if p.startswith('amb') else 'sfx-'+p),c
HOT=dict(shotgun=5)
RATE={'sfx-gun':84,'sfx-hits':50,'sfx-host':48,'sfx-intro':88,'amb-thunder':40}
def write(name,ch,items,rate):
    """items: [(key, [signals], loop)] -> manifest rows"""
    parts=[np.zeros((int(BASE*SR),ch),np.float32)]; k=int(CLICK*SR); parts[0][k:k+12]=.9; pos=len(parts[0]); rows={}
    def add(x): nonlocal pos; x=x.reshape(-1,1) if x.ndim==1 else x; parts.append(np.repeat(x,ch,1) if x.shape[1]<ch else x); pos+=len(x)
    for key,xs,lp_ in items:
        rows[key]=[]
        for x in xs:
            w=int(.06*SR)
            if lp_: add(x[-w:])
            rows[key].append([round(pos/SR,5),round(len(x)/SR,5)]); add(x)
            if lp_: add(x[:w])
            add(np.zeros(int(GAP*SR),np.float32))
    y=np.concatenate(parts); sf.write(OUT+name+'.wav',y,SR,subtype='PCM_16'); subprocess.run(['ffmpeg','-y','-v','error','-i',OUT+name+'.wav',*(['-ar','32000'] if name.startswith('amb-') and name!='amb-thunder' else []),'-c:a','aac_at','-b:a',f'{rate}k','-movflags','+faststart','-map_metadata','-1',OUT+name+'.m4a'],check=True); return rows
if __name__=='__main__':
    J=OUT+'rows.json'; man=json.load(open(J)) if os.path.exists(J) else {}; U=OUT+'used.json'; used=json.load(open(U)) if os.path.exists(U) else {}; P={}
    for n,r in reg.R.items(): P.setdefault(home(n,r),[]).append(n)
    for (p,ch),names in P.items():
        if sys.argv[1:] and p not in sys.argv[1:]: continue
        t=time.time(); items=[]
        for n in names:
            r=reg.R[n]; dsp.USED.clear(); xs=[]
            dsp.LOOPING[0]=bool(r['loop'])
            for i in range(r['n']): x=finish(r['f'](i),r['loop'],LK=-16.+HOT.get(n,0)); xs.append(st(x) if ch==2 else mono(x)); 
            items.append((n,xs,r['loop'])); used[n]=sorted(dsp.USED)
        rows=write(p,ch,items,RATE.get(p,48 if p!='amb-rain' else 56))
        for n in names: man[n]=dict(f=p,v=rows[n],loop=int(bool(reg.R[n]['loop'])))
        print(p,ch,len(names),round(os.path.getsize(OUT+p+'.m4a')/1e6,2),'MB',round(time.time()-t),'s',flush=True)
        json.dump(man,open(J,'w')); json.dump(used,open(U,'w'),indent=0)
