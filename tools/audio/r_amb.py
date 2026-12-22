from dsp import *; from reg import S; from r_gun import shot,BACK
from r_shield import V,chain; from r_hits import steel
XF=2.
def bedn(f,a,L,r=1.,ch=2): x=nrm(C(f,a,(L+XF)*r+.1,ch)); return st(rs(x,r)[:int((L+XF)*SR)] if r!=1 else x[:int((L+XF)*SR)])
def level(x,win=2.5,amt=.6):
    """flatten slow swells so a short loop does not pump"""
    e=np.sqrt(uniform_filter1d(mono(x)**2,int(win*SR))+1e-9); return (x*((e/np.median(e))**-amt)[:,None]).astype(np.float32)
def pan(x,p): x=mono(x); a=(p+1)*np.pi/4; return np.stack([x*np.cos(a),x*np.sin(a)],1).astype(np.float32)*1.2
def place(L,ev):
    """events around the loop: (mono/stereo sound, dB, at)"""
    n=int(L*SR); y=np.zeros((n,2),np.float32)
    for x,g,t in ev: x=st(x)*10**(g/20); np.add.at(y,(int(t*SR)+np.arange(len(x)))%n,x)
    return y
def bed_(L,cont,ev=[]): return mix((loop(mix(*[(x,g) for x,g in cont]),XF)[:int(L*SR)],0),(place(L,ev),0)) if ev else loop(mix(*[(x,g) for x,g in cont]),XF)[:int(L*SR)]
def far(x,cut=900,k='open',s=5,wet=.8): x=nrm(x); return nrm(mix((lp(st(x),cut),0),(lp(nrm(conv(x*.2,ir(k,s))),cut),20*np.log10(wet))))
def horn(names,r,t): return nrm(mix(*[(fade(V(n,r*d,t),.25,1.),-2*k) for k,(n,d) in enumerate(names)]))
def drum(i): return V(['bdrum_fff_1','bdrum3_fff_1','EthnicLargeMallet_hit_ff_1','Timpani2_Hit_v4_rr1_Sum'][i%4],[.6,.55,.62,.5][i%4],1.6)
def boom(i,r): return nrm(sat(rs(nrm(mono(shot(*BACK[i%5],2.))),r),8))
W2=[-9,-4,-4,-8,-14,-24]
def bug(f,a,L,r,p,per=0,seed=0):
    """insects, slowed to sound big and strange, swelling and falling so they never sit still"""
    n=int((L+XF)*SR); x=nrm(C(f)); x=np.resize(loop(x[int(a*SR):],.5) if len(x)>(a+3)*SR else x,int(n*max(r,.2))+SR); x=nrm(hp(rs(x,r)[:n],900)); t=np.arange(n)/SR; g=np.random.default_rng(seed); m=.55+.45*np.sin(2*np.pi*t/(per or g.uniform(5,9))+g.uniform(0,6.3)); return pan(x*m.astype(np.float32),p)
def frog(k,i,r): f,q=[('0819',[0,1,2,3]),('1053',[2,5,8,11]),('0997',[3,9,14,20])][k]; return nrm(rs(on_(A_(f,q[i%4],.5 if k else .9)),r))
from r_gun import A as A_, on as on_
from r_beast import B,Q
from r_hits import gore,splash,thump,PEP,ZUC,full,rocks,rubble,bed
from r_shield import st_sub
def low_(i): return [lambda:B('howl2',0,.34,.28),lambda:B('ele',1,.36,.3),lambda:B('howl',2,.33,.27),lambda:B('eleG',0,.4,.34),lambda:B('howl2',1,.3,.36)][i%5]()
def giants(i,cut=700): return far(low_(i),cut,'open',i+3,1.)
def tread(i): return far(nrm(mix((thump(i,.32,.3),0),(st_sub(i,62),-3))),240,'open',i+9,.7)
def call(i): return far([lambda:B('howl3',0,.62,.8,.6),lambda:B('owl2',1,.42,.34),lambda:B('stag',1,.75,.6),lambda:B('coug',1,.55,.75),lambda:B('pec',2,.6)][i%5](),2600,'open',i+20,.9)
def wet(i,r=.3): return nrm(sat(full((PEP+ZUC)[i%13],r,1.2),4))
def falls(L,r=1.,a=2.):
    n=int((L+XF)*SR); x=nrm(C('0507')[int(a*SR):]); x=np.resize(loop(x,1.),int(n*r)+SR); m=nrm(rs(x,r)[:n]); lo=nrm(lp(bedn('2756',20,L,.45),500)); return mix((wide(m,23,.7),0),(lo,0))
@S('ambJungle','amb-jungle',1,ch=2,loop=1)
def f(i):
    L=28.; ev=[(pan(giants(0),-.6),-8,3.),(pan(giants(1),.5),-10,14.5),(pan(giants(4),-.1),-11,22.)]+[(pan(tread(k),p),g,t) for k,p,g,t in((0,.3,-10,8.),(1,.35,-9,9.9),(2,.4,-10,11.8),(3,.45,-12,13.7),(0,-.7,-13,24.6),(1,-.7,-13,26.4))]
    ev+=[(pan(call(k),p),g,t) for k,p,g,t in((0,.8,-13,1.2),(1,-.8,-13,6.7),(2,.3,-15,12.4),(3,-.4,-15,18.3),(1,.7,-16,20.4),(4,-.9,-15,25.7))]+[(pan(frog(k,j,r),p),g,t) for k,j,r,p,g,t in((0,0,.55,-.5,-16,2.1),(1,0,.6,.7,-17,4.4),(1,1,.55,.6,-18,5.3),(0,1,.5,-.3,-17,9.2),(2,1,.6,.2,-18,12.9),(1,2,.6,.75,-17,16.2),(1,0,.55,.7,-18,17.),(0,2,.52,-.6,-17,21.6),(2,2,.55,.1,-18,24.))]
    ev+=[(pan(hp(rs(tk_('1843',k),.8),300),p),-20,t) for k,p,t in((3,.9,7.6),(8,-.9,15.4),(12,.5,23.2))]
    return match(bed_(L,[(level(nrm(comp(bedn('0555',1,L-3 if 0 else 24.,1.),-30,3))) if 0 else level(bedn('1450',40,L)),-9),(bug('2399',2,L,.55,-.7,7.,1),-14),(bug('1020',3,L,.6,.7,0,2),-15),(bug('3090',4,L,.5,.1,11.,3),-17),(bug('1470',4,L,.42,-.3,9.,4),-17),(nrm(lp(bedn('3218',20,L),2500)),-14)],ev),[-9,-5,-5,-6,-8,-17])
def tk_(f,i): from r_hits import tk; return tk((f,i),.9,1.,-30)
@S('ambValley','amb-valley',1,ch=2,loop=1)
def f(i):
    L=28.; fire=comp(nrm(C('2855',30,L+XF+.1,2))[:int((L+XF)*SR)],-30,4); crack=nrm(lp(rs(C('1342',20,L*.5+3),.5),900)); roar=[far(B('lionL',0,.42,.32,1.5),900,'open',3,1.),far(B('ele',0,.4,.3),800,'open',5,1.),far(B('lionL',1,.36,.3,1.5),700,'open',7,1.)]
    ev=[(pan(roar[0],-.6),-7,2.5),(pan(roar[1],.7),-9,12.),(pan(roar[2],.1),-10,21.)]+[(pan(tread(k),-.3),-12,t) for k,t in((0,6.5),(1,8.6),(2,10.7))]+[(pan(call(k),p),-17,t) for k,p,t in((1,.8,9.),(2,-.8,18.5))]+[(pan(far(boom(k,.3),300,s=k+11,wet=1.),p),-12,t) for k,p,t in((0,.5,5.),(2,-.5,16.6),(3,.2,25.4))]
    return match(bed_(L,[(level(nrm(lp(bedn('0153',52,L,.6),1200))),-13),(level(wide(nrm(C('0155',8,L+XF)),17,.6)),-12),(nrm(fire),-3),(wide(crack[:int((L+XF)*SR)],15,.5),-9),(bug('1470',4,L,.35,.6,13.,4),-24)],ev),[-8,-4.5,-4,-7,-11,-20])
@S('ambGorge','amb-gorge',1,ch=2,loop=1)
def f(i):
    L=20.; ev=[(pan(call(1),.8),-14,5.),(pan(giants(1),-.6),-9,11.)]; return match(bed_(L,[(falls(L,.7),0),(level(bedn('2754',20,L,.8)),-5),(bug('2399',8,L,.5,.6,8.,6),-24)],ev),[-7,-4,-4.5,-6,-9,-17])
@S('ambGate','amb-gate',1,ch=2,loop=1)
def f(i):
    L=28.; br=[far(nrm(mix((lp(B('lionL',k,.24,.2,1.6),380),0),(nrm(bp(noise(5.,k+3),120,900)*np.hanning(int(5.*SR)).astype(np.float32)),-3))),700,'hall',k+3,1.1) for k in(0,1)]
    ev=[(st(br[0]),-6,1.),(st(br[1]),-7,14.5)]+[(pan(call(k),p),-17,t) for k,p,t in((0,.9,8.),(1,-.9,19.))]+[(pan(giants(2,450),-.8),-13,22.)]+[(pan(frog(1,k,.55),p),-20,t) for k,p,t in((0,.6,6.),(1,.6,7.),(2,-.6,20.))]
    return match(bed_(L,[(nrm(lp(bedn('3218',20,L,.9),3500)),-7),(nrm(lp(bedn('2754',60,L,.6),900)),-9),(level(nrm(lp(bedn('1450',40,L),1600))),-9),(lp(bug('2399',2,L,.5,-.7,9.,1),2600),-20),(lp(bug('1020',3,L,.5,.7,0,2),2600),-21)],ev),[-8,-4.5,-4,-6.5,-11,-20])
def drips(L,seed,h,lo=.35,hi=1.5,wetg=-8):
    ev=[]; g=np.random.default_rng(seed); T={k:takes(C(k),-26,.2,maxlen=.7) for k in('1384','1385','1387')}
    for t in np.cumsum(g.uniform(lo,hi,60)):
        if t>L: break
        k=['1384','1385','1387'][int(g.integers(3))]; a=T[k][int(g.integers(len(T[k])))]; x=nrm(rs(C(k,a[0],a[1]),g.uniform(.5,1.05))); d=g.uniform(0,1); ev+=[(pan(mono(x),g.uniform(-.9,.9)),-10-14*d,float(t)),(conv(x*.25,h)*.9,wetg-7*d,float(t))]
    return ev
def slab(i,h): return nrm(conv(nrm(mix((lp(nrm(C('0580',[1.,6.,12.][i%3],3.)),1200),0),(thump(i,.4,.2),-6)))*.3,h))
@S('ambTemple','amb-temple',1,ch=2,loop=1)
def f(i):
    L=28.; h=ir('nave',9); ev=drips(L,8,h,.9,2.8,-7)+[(pan(nrm(conv(lp(wet(k,.26),1500)*.3,h)),p),g,t) for k,p,g,t in((1,.6,-14,4.),(5,-.6,-15,11.5),(8,.1,-13,18.),(3,-.8,-16,24.))]+[(slab(0,h),-14,7.5),(slab(1,h),-16,21.)]+[(far(low_(3),380,'nave',8,1.3),-12,13.)]
    return match(bed_(L,[(level(nrm(lp(bedn('1716',26,L,.6),900))),-7),(level(nrm(lp(bedn('1714',20,L,.6),700))),-10),(nrm(lp(bedn('3132',10,L,.6,1),1400)),-17)],ev),[-9,-4,-4,-8,-14,-24])
@S('ambCistern','amb-cistern',1,ch=2,loop=1)
def f(i):
    L=26.; h=ir('hall',12); ev=drips(L,5,h)+[(pan(nrm(conv(lp(wet(k,r),1800)*.3,h)),p),g,t) for k,r,p,g,t in((0,.24,-.5,-11,2.),(6,.3,.6,-13,6.),(9,.22,.2,-11,10.5),(2,.28,-.8,-13,15.),(11,.25,.7,-12,19.),(4,.23,0,-12,23.))]
    n=int((L+XF)*SR); t=np.arange(n)/SR; pulse=st(nrm(lp(noise(L+XF+.01,6)[:n],130,3)*(.35+.65*np.maximum(0,np.sin(2*np.pi*t/3.5))**3).astype(np.float32)))
    return match(bed_(L,[(bedn('2136',4,L),-8),(nrm(lp(bedn('3132',10,L,.55,1),900)),-12),(pulse,-7)],ev),[-9,-5,-4,-5.5,-9,-18])
@S('ambHigh','amb-high',1,ch=2,loop=1)
def f(i):
    L=24.; ev=[(pan(giants(0,500),-.6),-10,4.),(pan(giants(3,450),.6),-12,15.)]+[(pan(far(rs(C('3181',3,9.),.8),500),.2),-10,9.)]
    return match(bed_(L,[(level(bedn('0153',0,L,1.)),0),(level(wide(nrm(C('0155',8,L+XF)),17,.6)),1),(level(bedn('1452',60,L)),-4)],ev),[-8,-5,-4,-6,-10,-18])
def lava(L,seed=0):
    """thick rock: boiling water and bursting bubbles slowed far down, over fire"""
    g=np.random.default_rng(seed); ev=[]; T=takes(C('1074'),-24,.12,maxlen=.5)
    for t in np.cumsum(g.uniform(.12,.7,200)):
        if t>L: break
        a=T[int(g.integers(len(T)))]; x=nrm(rs(C('1074',a[0],a[1]),g.uniform(.12,.3))); ev.append((pan(sat(fade(x,.01,.1),5),g.uniform(-.8,.8)),float(g.uniform(-18,-7)),float(t)))
    n=int((L+XF)*SR); b=nrm(C('0149')); b=np.resize(loop(b,.5),int(n*.22)+SR); b=nrm(rs(b,.22)[:n]); fr=nrm(np.resize(loop(nrm(C('1342',10,40.)),.6),int(n*.5)+SR)); fr=nrm(lp(rs(fr,.5)[:n],1800)); return [(wide(sat(b,5),19,.5),0),(level(wide(fr,15,.5)),-3)],ev
@S('ambCrater','amb-crater',1,ch=2,loop=1)
def f(i):
    L=24.; n=int((L+XF)*SR); c,ev=lava(L,4); rum=st(nrm(lp(noise(L+XF+.01,12)[:n],75,3))); ev+=[(st(far(rs(C('3181',3,8.),.5),160,'nave',4,.6)),-7,3.),(st(far(rs(C('3182',2,8.),.45),150,'nave',4,.6)),-8,14.),(st(slab(1,ir('nave',9))),-15,9.5)]
    return match(bed_(L,c+[(rum,-2),(level(nrm(lp(bedn('0153',52,L,.6),900))),-9)],ev),[-5,-3.5,-5,-8,-13,-21])
@S('rainLight','amb-rain',1,ch=2,loop=1)
def f(i): L=11.; return match(loop(level(mix((nrm(comp(bedn('0740',32,L),-34,4)),0),(wide(nrm(comp(C('1290',10,L+XF),-34,4)),19,.6)[:int((L+XF)*SR)],-3))),XF),[-22,-13,-7,-5,-5,-9])
@S('rainHeavy','amb-rain',1,ch=2,loop=1)
def f(i): L=11.; return match(loop(level(mix((nrm(comp(bedn('0124',9,L),-34,4)),0),(wide(nrm(comp(C('1289',12,L+XF),-36,5)),23,.6)[:int((L+XF)*SR)],0),(wide(nrm(comp(C('1290',30,L+XF),-36,5)),13,.6)[:int((L+XF)*SR)],-2),(nrm(comp(bedn('0124',16,L,.6),-34,4)),-3))),XF),[-15,-8,-5,-5,-7,-12])
TH=[('3115',0,9.),('3182',0,10.),('3183',0,10.),('3180',0,9.),('3116',0,10.)]
@S('thunderNear','amb-rain',3)
def f(i):
    k=['3115','3113','3114'][i]; x=nrm(C(k,0,9.)); e=db(env(mono(x),441)); a=max(0,(int(np.argmax(e>e.max()-10))*441-int(.03*SR))); x=x[a:]; g=np.random.default_rng(i+3); n=len(x)
    # the close strike: tearing cracks built from real shots, the recorded roll after it
    cr=place(1.4,[(bp(mono(shot(*BACK[int(g.integers(5))],.35)),300,9000),float(g.uniform(-16,-1)-14*t),float(t)) for t in np.sort(g.uniform(0,.55,16))]+[(hp(mono(shot(*BACK[i],.6)),200),2,.02)])[:int(1.4*SR)]; cr=mono(nrm(decay(sat(cr,10),.3)))
    y=mix((sat(shelf(x,900,9,True),9),0,.02),(cr,2),(lp(sat(rs(x,.6),8),300),-3,.03)); return fade(match(y,[-7,-3,-4,-7,-11,-18])[:int(5.5*SR)],.001,2.8)
@S('thunderFar','amb-rain',4)
def f(i):
    k,a,l=TH[i]; x=nrm(C(k,a,l)); e=db(env(mono(x),2205)); o=max(0,int(np.argmax(e>e.max()-10))*2205-int(.35*SR)); x=rs(x[o:],.8); return fade(match(lp(x,700,1),[-6,-3,-6,-14,-28,-45])[:int(7.5*SR)],.25,3.5)
