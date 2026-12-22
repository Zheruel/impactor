import json,sys,re
D={}
for f in ['clap_a.json','clap_b.json','clap_c.json']: D.update(json.load(open(f)))
bad={'people talking','wind noise in the microphone','silence with background hiss','birds chirping','crickets and insects','engine or traffic noise','footsteps and handling noise','a camera or phone click','water and waves'}
rows=[]
for f,ws in D.items():
    for w in ws:
        good=sum(p for l,p in w['top'] if l not in bad); rows.append((good*min(1,w['dyn']/25),f.split('/')[-1],w))
by={}
for s,f,w in rows: by.setdefault(f,[]).append((s,w))
tax={}
for f,l in by.items():
    l.sort(key=lambda q:-q[0]); tax.setdefault(re.sub(r'_\d+\..*','',f),[]).append((l[0][0],f,l))
for t in sorted(tax):
    print('##',t)
    for s,f,l in sorted(tax[t],key=lambda q:-q[0])[:7]:
        print(f"  {s:.2f} {f}", ' || '.join(f"{w['t']:.0f}s pk{w['pk']:.0f} dyn{w['dyn']:.0f} {w['top'][0][0]} {w['top'][0][1]:.2f}, {w['top'][1][0]} {w['top'][1][1]:.2f}" for _,w in l[:3]))
