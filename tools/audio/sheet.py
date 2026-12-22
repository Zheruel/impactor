# sheet.py out.png cols  file[@start[+len]] ...
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); from lib import *
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
out,cols=sys.argv[1],int(sys.argv[2]); it=sys.argv[3:]; rows=-(-len(it)//cols); W=420
fig,ax=plt.subplots(rows,cols,figsize=(cols*4.4,rows*2.3),dpi=75); ax=np.atleast_1d(ax).ravel()
for a in ax: a.axis('off')
import glob
for a,s in zip(ax,it):
    f,_,r=s.partition('@'); st,_,ln=r.partition('+'); st=float(st or 0); ln=float(ln or 14)
    p=f if '/' in f else glob.glob(f'raw/*/*{f}*')[0]; x=np.asarray(load(p,1)); T=len(x)/SR; x=x[int(st*SR):int((st+ln)*SR)]; L=len(x)/SR
    a.axis('on'); a.imshow(spec_img(x,W=W),aspect='auto',cmap='magma',extent=[st,st+L,0,1]); e=env(x,max(1,len(x)//W)); a.plot(np.linspace(st,st+L,len(e)),np.clip((db(e)+60)/60,0,1),c='#6ff',lw=.7); a.set_yticks([np.log(q/30)/np.log(400) for q in(100,1000,5000)],['100','1k','5k'],fontsize=6); a.tick_params(labelsize=6); a.set_title(f"{p.split('/')[-1][:34]} {T:.1f}s pk{db(np.abs(x).max()):.0f}",fontsize=7,pad=2)
plt.tight_layout(pad=.4); plt.savefig(out)
