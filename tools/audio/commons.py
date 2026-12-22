import sys,json,urllib.parse,urllib.request,re,concurrent.futures as cf
def get(p):
    r=urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p),headers={'User-Agent':'asset-fetch/1.0'}); return json.load(urllib.request.urlopen(r,timeout=30))
def q(s):
    import time; time.sleep(2.5)
    try: j=get(dict(action='query',format='json',generator='search',gsrsearch='filetype:audio '+s,gsrnamespace=6,gsrlimit=40,prop='imageinfo',iiprop='url|extmetadata|size|mime',iiextmetadatafilter='LicenseShortName|Artist'))
    except Exception as e: return s,[str(e)]
    o=[]
    for p in j.get('query',{}).get('pages',{}).values():
        i=p['imageinfo'][0]; m=i.get('extmetadata',{}); L=m.get('LicenseShortName',{}).get('value','?')
        if re.search(r'SA|NC|ND|GFDL|GPL',L): continue
        o.append(f"{p['title'][5:]} | {L} | {re.sub('<[^>]+>','',m.get('Artist',{}).get('value','?')).strip()[:40]} | {i.get('duration',0):.1f}s {i['size']//1000}k")
    return s,o
with cf.ThreadPoolExecutor(1) as ex:
    for s,o in ex.map(q,sys.argv[1:]): print('##',s); print('\n'.join('  '+x for x in o))
