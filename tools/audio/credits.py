import json,re,collections
S='audio-work/'; P='docs/CREDITS.md'
u=json.load(open(S+'bake/used.json')); rows=json.load(open(S+'bake/rows.json')); b=json.load(open(S+'bsb_meta.json')); ina=json.load(open(S+'inat_used.json')); live=set(__import__('re').findall(r'^  (\w+): \[\'',open('src/audio/manifest.js').read(),16|8)); u={k:v for k,v in u.items() if k in live}; rows={k:v for k,v in rows.items() if k in live}; by=collections.defaultdict(set)
for n,fs in u.items():
    for f in fs: by[f].add(n)
def names(s): 
    g=collections.defaultdict(list)
    for n in sorted(s): g[n].append(n)
    return ', '.join(sorted(s))
fams=collections.defaultdict(set)
for f,s in by.items():
    p,q=f.split('/')[1:]; q=q.rsplit('.',1)[0]
    if p=='bsb': fams[(re.sub(r'\s*#\d+$','',b[q]['title']).strip().lower())].add(q)
def bs():
    o=[]
    for t,ids in sorted(fams.items()):
        ids=sorted(ids); used=set().union(*[by[f'raw/bsb/{i}.wav'] for i in ids]); title=re.sub(r'\s*#\d+$','',b[ids[0]]['title']).strip()
        o.append(f"| {title}: "+', '.join(f"[{i}]({b[i]['page']})" for i in ids)+f" | {names(used)} |")
    return '\n'.join(o)
def inat():
    o=[]
    for f,s in sorted(by.items()):
        if '/inat/' not in f: continue
        q=ina[f.split('/')[-1].rsplit('.',1)[0]]; a=q['author'] if q['now'][0][1]=='cc0' else re.sub(r'^\(c\) |, some rights.*','',q['now'][0][2]).replace('&amp;','&'); l='[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)' if q['now'][0][1]=='cc0' else '[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)'
        n=q['name'] or q['sci']; o.append((n,f"| [{n[0].upper()+n[1:]} (sound {q['now'][0][0]})]({q['page']}) | {a} | {l} | {names(s)} |"))
    return '\n'.join(x for _,x in sorted(o))
ffl=sorted((f.split('/')[-1][:-4],names(s)) for f,s in by.items() if '/ffl/' in f); vs=sorted((f.split('/')[-1][:-4],names(s)) for f,s in by.items() if '/vsco/' in f)
gun={'I':'Marlin 336','L':'Winchester 1894','K':'Winchester Model 12','N':'Mossberg','O':'Benelli Nova'}
gs=collections.defaultdict(lambda:[[],set()])
for f,s in by.items():
    if '/ffl/' in f: k=f.split('/')[-1][:-4]; gs[k[0]][0].append(k); gs[k[0]][1]|=s
old=open(P).read() if '## Retired' not in open(P).read() else open(S+'CREDITS.old.md').read(); open(S+'CREDITS.old.md','w').write(old)
i=old.index('## Voice'); j=old.index('## Surface textures'); head,tail=old[:i],old[j:]; ot=old[old.index('| Source | Author | Licence | Used in |'):j].strip()
pk=collections.defaultdict(list)
for n,r in rows.items(): pk[r['f']].append(n)
files='\n'.join(f"| `{f}.m4a` | {', '.join(ns)} |" for f,ns in pk.items())
new=f"""## Voice

`voice.m4a`: lines from `docs/STORY.md`, written for this game. The speaker is an invented voice, made from a written description with [Qwen3-TTS-12Hz-1.7B-VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) and kept the same from line to line with [Qwen3-TTS-12Hz-1.7B-Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base), both by the Qwen team, Apache 2.0. Then pitched down half a semitone, compressed, doubled and placed in a small metal room. No real person and no existing character was imitated.

## Sound effects

All sounds are layered from the recordings below, with pitch, length, tone and level changed, plus a few synthesised layers (sub tones, wind noise, coils, reverbs) made for this game. Licences were read again on the page of each recording in December 2026.

| File | Sounds |
|---|---|
{files}

### Guns

[The Free Firearm Sound Effects Library](https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media) by Still North Media (Ben Jaszczak and others), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Recordings | Used in |
|---|---|
"""+'\n'.join(f"| Series {k}: {', '.join(sorted(v[0]))} | {names(v[1])} |" for k,v in sorted(gs.items()))+f"""

### Animals

From [iNaturalist](https://www.inaturalist.org) observations. Changed: cleaned, pitched, stretched and layered.

| Recording | Author | Licence | Used in |
|---|---|---|---|
{inat()}

### Drums, brass, gongs and anvil

[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, Sam Gossner and others, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Sample | Used in |
|---|---|
"""+'\n'.join(f'| {a} | {n} |' for a,n in vs)+f"""

### Everything else

[BigSoundBank](https://bigsoundbank.com) by Joseph Sardin, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The number links to the page of the recording.

| Recording | Used in |
|---|---|
{bs()}

## Retired sound files

`sfx-fight.m4a`, `sfx-beasts.m4a`, `sfx-war.m4a` and `ambience.m4a` are no longer loaded by the game. Their sources, for as long as the files are in the repository:

{ot}

"""
open(P,'w').write(head+new+tail); print(len(head+new+tail),len(vs),len(ffl))
