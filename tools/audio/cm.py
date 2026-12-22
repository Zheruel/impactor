# sequential Commons search; honours Retry-After. usage: cm.py out.json limit query...
import sys,json,urllib.parse,urllib.request,urllib.error,re,time
def get(p):
    for _ in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p),headers={'User-Agent':'asset-fetch/1.0'}),timeout=30))
        except urllib.error.HTTPError as e:
            if e.code!=429: raise
            time.sleep(int(e.headers.get('Retry-After') or 10)+1)
out={}; lim=int(sys.argv[2])
for s in sys.argv[3:]:
    n=0; cont={}
    while n<lim:
        j=get(dict(action='query',format='json',generator='search',gsrsearch='filetype:audio '+s,gsrnamespace=6,gsrlimit=50,prop='imageinfo',iiprop='url|extmetadata|size',iiextmetadatafilter='LicenseShortName|Artist|LicenseUrl|Credit',maxlag=5,**cont)) or {}
        for p in j.get('query',{}).get('pages',{}).values():
            i=p['imageinfo'][0]; m=i.get('extmetadata',{}); L=m.get('LicenseShortName',{}).get('value','?')
            if not re.match(r'CC0|CC BY \d',L): continue
            out[p['title']]=dict(q=s,lic=L,artist=re.sub('<[^>]+>','',m.get('Artist',{}).get('value','?')).strip(),credit=re.sub('<[^>]+>','',m.get('Credit',{}).get('value','?')).strip()[:200],dur=i.get('duration',0),size=i['size'],url=i['url'],page=i['descriptionurl'])
        n+=50; cont=j.get('continue') or {}
        json.dump(out,open(sys.argv[1],'w'),indent=0)
        if not cont: break
        time.sleep(1.5)
    time.sleep(1.5)
