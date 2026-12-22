import json,sys
d=json.load(open(sys.argv[1]))
for f,w in d.items():
    s={}
    for q in w:
        for l,p in q['top']: s[l]=s.get(l,0)+p/len(w)
    print(f.split('/')[-1][:-4],sorted(((round(v,2),k) for k,v in s.items()),reverse=True)[:4])
