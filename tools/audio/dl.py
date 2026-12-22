# polite parallel download: dl.py list.json(out: [[url,path],...]) workers
import sys,json,os,time,urllib.request,urllib.error,concurrent.futures as cf
def g(a):
    u,p=a
    if os.path.exists(p) and os.path.getsize(p)>500: return 0
    for k in range(5):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=60).read(); open(p,'wb').write(d); return len(d)
        except urllib.error.HTTPError as e:
            if e.code in(429,503): time.sleep(int(e.headers.get('Retry-After') or 5*(k+1))); continue
            print(e.code,u); return -1
        except Exception as e: time.sleep(2)
    print('fail',u); return -1
L=json.load(open(sys.argv[1]))
with cf.ThreadPoolExecutor(int(sys.argv[2])) as ex: r=list(ex.map(g,L))
print(len(r),'files',sum(x for x in r if x>0)//10**6,'MB',sum(x<0 for x in r),'failed')
