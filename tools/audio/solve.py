import re,sys
S='audio-work/'; M='src/audio/mix.js'
w=open(S+'tools/target.txt').read().split(); T=dict(zip(w[::2],map(float,w[1::2]))); meas={}
for l in open(S+sys.argv[1]):
    m=re.match(r'(\w+)(?: x\d+)? +pk +(-?[\d.]+).*?loud +(-?[\d.]+)',l)
    if m: meas[m[1]]=float(m[3])
shift=float(sys.argv[2]); step=float(sys.argv[3]); s=open(M).read(); off=[]
for n,t in T.items():
    if n not in meas: print('not measured',n); continue
    d=t-meas[n]; off.append((abs(d+(5 if n=='shotgun' and shift else 0)*0),n,round(d,1)))
    def r(m): return f"{m[1]}{round((float(m[2])+shift+d*step-(5 if n=='shotgun' and shift else 0))*2)/2:g}"
    s,k=re.subn(rf"(\b{n}: \[)(-?[\d.]+)",r,s,count=1); assert k==1,n
if '--dry' not in sys.argv: open(M,'w').write(s)
print('furthest from target:',sorted(off,reverse=True)[:14])
