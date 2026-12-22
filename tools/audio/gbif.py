import sys,json,urllib.parse,urllib.request,re,concurrent.futures as cf
def get(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=40))
def q(s):
    o=[]
    try:
        k=get('https://api.gbif.org/v1/species/match?name='+urllib.parse.quote(s)).get('usageKey')
        n=0
        for off in (0,300):
            j=get(f'https://api.gbif.org/v1/occurrence/search?taxonKey={k}&mediaType=Sound&limit=300&offset={off}'); n=j['count']
            for r in j['results']:
                for m in r.get('media',[]):
                    if m.get('type')!='Sound': continue
                    L=(m.get('license') or '')
                    if re.search(r'/by/|zero|publicdomain|CC0|CC-BY-4|CC BY 4',L) and not re.search('nc|nd|sa',L.lower().replace('license','').replace('creativecommons','').replace('occurrence','')):
                        o.append([s,L.replace('http://creativecommons.org/','').replace('https://creativecommons.org/',''),m.get('identifier'),m.get('creator') or m.get('rightsHolder') or r.get('recordedBy'),r.get('references') or m.get('references') or r.get('key'),r.get('datasetName') or r.get('publishingOrgKey'),r.get('behavior') or '',(r.get('occurrenceRemarks') or '')[:70].replace('\n',' ')])
            if j['endOfRecords']: break
    except Exception as e: return s,str(e),o
    return s,n,o
out=[]
with cf.ThreadPoolExecutor(2) as ex:
    for s,n,o in ex.map(q,sys.argv[2:]):
        print('##',s,n,len(o)); out+=o
json.dump(out,open(sys.argv[1],'w'),indent=0)
