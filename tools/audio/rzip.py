# list / extract members of a remote zip by HTTP range. rzip.py url outdir regex [list]
import sys,io,re,os,zipfile,urllib.request,concurrent.futures as cf
class R(io.RawIOBase):
    def __init__(s,u):
        s.u=u; s.p=0; r=urllib.request.urlopen(urllib.request.Request(u,method='HEAD',headers={'User-Agent':'asset-fetch/1.0'}),timeout=40); s.u=r.geturl(); s.n=int(r.headers['Content-Length'])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def read(s,n=-1):
        if n<0: n=s.n-s.p
        n=min(n,s.n-s.p)
        if n<=0: return b''
        d=urllib.request.urlopen(urllib.request.Request(s.u,headers={'User-Agent':'asset-fetch/1.0','Range':f'bytes={s.p}-{s.p+n-1}'}),timeout=120).read(); s.p+=len(d); return d
    def readinto(s,b): d=s.read(len(b)); b[:len(d)]=d; return len(d)
f=io.BufferedReader(R(sys.argv[1]),1<<20); z=zipfile.ZipFile(f); L=[i for i in z.infolist() if re.search(sys.argv[3],i.filename) and '__MACOSX' not in i.filename and not i.is_dir()]
if len(sys.argv)>4:
    for i in L: print(i.file_size//1000,'k',i.compress_size//1000,'k',i.filename)
    sys.exit()
def g(i):
    p=os.path.join(sys.argv[2],os.path.basename(i.filename))
    if os.path.exists(p): return
    zz=zipfile.ZipFile(io.BufferedReader(R(sys.argv[1]),1<<20)); open(p,'wb').write(zz.read(i)); print(p,flush=True)
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(g,L))
