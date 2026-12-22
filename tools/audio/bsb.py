# fetch chosen BigSoundBank sounds through the site's own download form, waiting the 5 s it asks for; keeps each page's licence line
import re,sys,os,json,time,subprocess,threading,concurrent.futures as cf
urls={re.search(r's(\d{4})\.html',u)[1]:u.strip() for u in open('bsburls.txt') if re.search(r's\d{4}\.html',u)}
ids=[]
for t in open(sys.argv[1]).read().split():
    a,_,b=t.partition('-'); ids+= [f'{i:04d}' for i in range(int(a),int(b or a)+1)]
ids=[i for i in dict.fromkeys(ids) if i in urls]; MF='bsb_meta.json'; meta=json.load(open(MF)) if os.path.exists(MF) else {}; lk=threading.Lock()
def curl(*a): return subprocess.run(['curl','-s','-L','-m','90','-A','asset-fetch/1.0',*a],capture_output=True).stdout
def g(i):
    p=f'raw/bsb/{i}.wav'
    if os.path.exists(p) and i in meta: return
    h=curl(urls[i]).decode('utf8','ignore'); lic=re.search(r"License</h2><p[^>]*><strong>([^<]*)",h); t=re.search(r"<title>([^<]*?) — ",h); d=re.search(r"itemprop='description'>(.*?)</section>",h,re.S)
    if not lic or 'CC0' not in lic[1]: print('NO LICENCE',i,urls[i],lic and lic[1],flush=True); return
    jar=f'/tmp/bsb_{os.getpid()}_{i}'; o=curl('-c',jar,'--data',f'id={i}&format=wav&button=Download','https://bigsoundbank.com/download.php').decode('utf8','ignore')
    f=re.search(r'<form[^>]*id=["\']dl-form["\'][^>]*>(.*?)</form>',o,re.S)
    if not f: print('no form',i,flush=True); return
    act=re.search(r'action=["\']([^"\']+)',f[0]); q=dict(re.findall(r'name=["\']([^"\']+)["\'][^>]*value=["\']([^"\']*)',f[0])); time.sleep(5)
    u=act[1] if act else 'https://bigsoundbank.com/download.php'; u=u if u.startswith('http') else 'https://bigsoundbank.com'+u
    a=['-b',jar,'-o',p]; m='post' if re.search('method=["\']post',f[0],re.I) else 'get'
    if m=='get': a.append('-G')
    for k,v in q.items(): a+=['--data-urlencode',f'{k}={v}']
    curl(*a,u); os.path.exists(jar) and os.remove(jar)
    ok=os.path.exists(p) and open(p,'rb').read(4)==b'RIFF'
    if not ok: print('bad',i,u,q,flush=True); os.path.exists(p) and os.rename(p,p+'.bad'); return
    with lk: meta[i]=dict(title=t and t[1],lic=lic[1].strip(),page=urls[i],desc=d and re.sub('<[^>]+>','',d[1]).strip()[:200]); json.dump(meta,open(MF,'w'),indent=0)
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(g,ids))
print('done',len(meta))
