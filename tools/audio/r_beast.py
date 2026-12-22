from dsp import *; from reg import S; from r_gun import A,on,sub
from r_hits import *; from r_shield import V,whoosh,leather
def dn(x,amt=1.6,floor=.06,q=12):
    """take the steady background out: spectral gate against the quietest frames"""
    f,t,Z=sg.stft(x,SR,nperseg=2048,noverlap=1536); M=np.abs(Z); n=np.percentile(M,q,axis=1,keepdims=True); G=np.clip((M-amt*n*1.6)/np.maximum(M,1e-9),floor,1); G=uniform_filter1d(uniform_filter1d(G,3,0),3,1); _,y=sg.istft(Z*G,SR,nperseg=2048,noverlap=1536); return y[:len(x)].astype(np.float32)
_c={}
def clean(f,h=60,amt=1.6):
    C(f,0,.01) # note the source for the credits
    if (f,h) not in _c: _c[f,h]=dn(hp(C(f)[:SR*160],h,4),amt)
    return _c[f,h]
SRC=dict(lion=('Panthera_leo_1590302',45,[(.18,.55),(.95,.5),(1.55,.5),(2.1,.55),(2.75,.55),(6.0,.6),(6.9,.6),(7.75,.6),(8.7,.6),(9.7,.65)]),lionL=('Panthera_leo_1590301',45,[(1.15,.95),(2.35,.95),(0,.62),(3.75,.6),(4.5,.65),(5.3,.6)]),
 ele=('Elephantidae_103908',55,[(3.3,2.6),(9.75,4.),(0,3.1)]),eleG=('Elephantidae_625302',70,[(.9,2.4),(4.3,1.5),(6.5,1.3),(9.6,2.4)]),bison=('Bison_bison_2125578',70,[(2.05,1.5),(5.45,.75),(7.15,1.6),(3.0,.5)]),
 howl=('Alouatta_1740431',70,[(.0,2.5),(4.9,1.2),(6.8,3.4),(10.5,2.3)]),howl2=('Alouatta_1710834',70,[(.4,3.0),(6.3,3.6),(1.2,1.6)]),howl3=('Alouatta_1748161',70,[(.1,3.4)]),
 eseal=('Mirounga_1705591',60,[(.18,.5),(1.2,.5),(2.1,.6)]),stag=('Cervus_elaphus_1714554',110,[(15.4,1.1),(24.4,1.2),(25.8,1.0),(26.9,1.2)]),sea=('Otariidae_647569',120,[(1.35,1.),(3.4,.7),(4.2,1.1),(5.8,.8)]),
 hippo=('Hippopotamus',70,[(.4,.6),(2.0,.8),(4.0,.7),(6.0,.8)]),croc=('Crocodylia_435419',95,[(5.4,2.2),(10.9,2.3),(8.1,.9)]),croc2=('Crocodylia_435417',95,[(6.0,1.7),(2.4,1.5)]),
 pec=('Tayassuidae_1284043',90,[(.2,1.3),(2.0,1.4),(4.3,1.6),(5.9,1.4),(7.2,1.8)]),coug=('Puma_concolor_1189983',300,[(1.85,.75),(3.6,.8),(5.95,.8)]),lynx=('Lynx_131435',500,[(2.9,.55),(3.85,.55),(4.8,.55),(6.7,.55),(8.6,.55)]),
 fox=('Vulpes_vulpes_1741271',200,[(2.4,1.2),(6.85,1.1)]),pig=('Suidae_1726840',60,[(3.25,1.9),(6.0,2.2)]),bull=('taurus_1971643',90,[(8.25,1.6)]),owl=('Tyto_alba_1850520',700,[(.1,1.4),(6.0,1.6)]),owl2=('Tyto_alba_1838414',800,[(1.7,1.4),(6.0,1.4),(12.3,1.4)]),
 hiss=('Cathartidae_2164868',220,[(1.7,1.2),(3.2,1.4),(10.2,1.6)]),koala=('cinereus_1266133',90,[(48.9,3.),(52.6,1.6),(55.6,2.2)]))
def B(k,i=0,r=1.,r2=None,s=1.,a=.012,o=.12,g=0):
    f,h,t=SRC[k]; t0,l=t[i%len(t)]; x=clean(f,h)[int(t0*SR):int((t0+l)*SR)]; x=fade(x,a,min(o,l*.4)); x=bend(x,r,r2) if r2 else rs(x,r)
    if s!=1: x=stretch(x,s)
    return nrm(sat(nrm(x),g) if g else x)
def Z(i,r=1.,l=None,r2=None,thr=-26):
    T=[('2106',10),('2107',0),('2107',2),('2108',1),('2108',3),('2110',0),('2111',0),('2112',0),('2108',0),('2107',3),('2106',4),('2108',2),('2109',0),('2108',8)]; f,k=T[i%14]; f_=['2106','2107','2108','2109','2110','2111','2112']; x=C(f); t=takes(x,-32,.18); a=t[k%len(t)]; L=min(a[1],l or 9); y=fade(x[int(a[0]*SR):int((a[0]+L)*SR)],.008,min(.15,L*.3)); return nrm(bend(y,r,r2) if r2 else rs(y,r))
def Q(f,r=1.,a=0,l=None,r2=None,g=0): x=on(C(f,a,l),.05); x=fade(x,.004,.06); x=bend(x,r,r2) if r2 else rs(x,r); return nrm(sat(nrm(x),g) if g else x)
def mx(lead,*o): return mix(lead,*[(l[0],l[1]-(3.5 if (l[2] if len(l)>2 else 0)<.13 else 0),*(l[2:])) for l in o])
def snap(i,r=.7): return nrm(mix((crunch(i,r,.12),0),(bone(i,r),-3,.004),(thump(i,1.,.03),-3)))
def F_(x,want,n,o=.2,g=3):
    y=match(sat(nrm(x),g*.55),want); h=max(-30,want[4]); have=bands(y)[4]
    if have<h-2: a=air(nrm(x),seed=int(n*1000)%97); y=mix(nrm(y),(a*1.)[:len(y)] if 0 else (a,-9)) if 0 else mix((nrm(y),0),(match(a,[-60,-50,-22,-3,-3,-9]),-7)); y=match(y,want)
    return fade(y[:int(n*SR)],0,o)
w=dict(man=[-24,-8,-3,-5,-9,-15],raptor=[-26,-10,-4.5,-4,-7,-13],hex=[-26,-11,-5,-4,-6,-11],horn=[-11,-3.5,-3.5,-7,-12,-20],tank=[-9,-3,-4,-8,-14,-22],giant=[-6.5,-3,-4.5,-9,-15,-23],king=[-7,-3.5,-4,-7,-11,-18])
# thrall ------------------------------------------------ rotten human throats over hog and cat
@S('thrallIdle','host',4)
def f(i): return F_(mx((Z([11,3,8,9][i],.82,1.1),0),(B('pec',i,.7,s=.8),-13,.05)),w['man'],1.15)
@S('thrallAlert','host',5)
def f(i): return F_(mx((Z([5,0,1,7,4][i],[.95,1.,.9,.92,1.02][i],1.05),0),(B('coug',i,.72,.6),-5,.02),(B('pec',i+1,.8),-10)),w['man'],1.05)
@S('thrallAttack','host',5)
def f(i): return F_(mx((Z([6,3,4,0,1][i],1.08,.6,1.2),0),(B('lion',i,1.35),-7),(B('pec',i,1.1),-6)),w['man'],.62,.12,6)
@S('thrallHurt','host',5)
def f(i): return F_(mx((Z([6,8,3,11,4][i],1.18,.38,.95),0),(gore(i,1.,.2),-14),(B('pec',i+2,1.2),-9)),w['man'],.36,.12,5)
@S('thrallDeath','host',6)
def f(i): return F_(mx((Z([7,4,1,5,8,9][i],1.02,.95,.66),0),(Q(['1280','3177','3178','1281','1280','3177'][i],.8,0,.9),-8,.2),(B('coug',i,.7,.45),-10)),w['man'],1.0,.3)
# gorehound -------------------------------------------- cat, lynx, sea lion, cougar
@S('raptorIdle','host',4)
def f(i): return F_(mx((B('pec',i,.95),0),(Q(['1886','1887','1885','1888'][i],.95,.3*i,1.),1,.02),(B('hiss',i,1.),-9,.1)),w['raptor'],1.)
@S('raptorAlert','host',5)
def f(i): return F_(mx((B('sea',i,1.12,.9),0),(B('coug',i,1.,.82),-1,.02),(B('lynx',i,.62),-7,.05),(Q(['1881','1883','1882','1884','1881'][i],.8,g=6),-4)),w['raptor'],1.05,.25,5)
@S('raptorAttack','host',5)
def f(i): return F_(mx((Q(['1882','1884','1883','1881','1882'][i],[.86,.8,.9,.84,.76][i],g=8),0),(B('lion',i+2,1.5),-4),(B('hiss',i,1.1),-14),(snap(i,.9),-1,.24+.02*i)),w['raptor'],.62,.12,6)
@S('raptorHurt','host',5)
def f(i): return F_(mx((B('fox',i,1.05,.8),0) if i%2 else (B('sea',i,1.45,1.),0),(B('coug',i+1,1.5,1.1),-5),(Q(['1881','1883','1882','1884','1881'][i],[1.1,1.2,1.,.95,1.3][i],0,.4),-2)),w['raptor'],.42,.14,4)
@S('raptorDeath','host',4)
def f(i): return F_(mx((B('fox',i,.95,.55,1.15),0),(B('coug',i+1,.95,.5,1.3),-3),(Q('1883',.8,r2=.45),-5,.1),(Q('3177',1.1,0,.8),-9,.45)),w['raptor'],1.25,.4,4)
# hexfrill --------------------------------------------- owl, vulture, peccary rattle
def rattle(i,n=.8): y=B('pec',i,1.3); return nrm(np.resize(y,int(n*SR))*(.55+.45*np.sign(np.sin(2*np.pi*(26+3*i)*np.arange(int(n*SR))/SR))).astype(np.float32))
@S('spitterIdle','host',3)
def f(i): return F_(mx((lp(rattle(i,1.),4500),-3),(B('hiss',i,.8),-3,.05),(B('croc',i,1.5),-3)),w['hex'],1.1,.3)
@S('spitterAlert','host',4)
def f(i): return F_(mx((B('owl',i,.62,.5),0),(B('owl2',i,.5,.42),-2,.03),(B('stag',i,1.2,.9),-4),(rattle(i+1,.9),-7,.1),(B('croc2',i,1.6),-6)),w['hex'],1.4,.35,6)
@S('spitterAttack','host',4)
def f(i): return F_(mx((B('hiss',i,1.3,.8),-4),(B('croc',i,1.7,1.2),0),(gore(i+3,.8,.5),-1,.16),(whoosh(i,.9),-3,.12),(B('owl2',i,.7),-7)),w['hex'],.75,.2,5)
@S('spitterHurt','host',4)
def f(i): return F_(mx((B('owl',i,.95,.7),0),(B('stag',i+1,1.7,1.2),-2),(rattle(i,.4),-9)),w['hex'],.45,.15,5)
@S('spitterDeath','host',3)
def f(i): return F_(mx((B('owl2',i,.62,.32,1.2),0),(B('stag',i,1.1,.6,1.3),-2),(Q('3177',1.,0,1.2),-6,.5),(rattle(i,1.2),-10,.2)),w['hex'],1.6,.5,4)
# warhorn ---------------------------------------------- bison, lion, stag
@S('warhornIdle','host',3)
def f(i): return F_(mx((B('bison',i,.68),0),(Q(['0285','0286','1543'][i],.55),-3,.1)),w['horn'],1.3,.3)
@S('warhornAlert','host',3)
def f(i): return F_(mx((B('lionL',i,.62,.5,1.25,g=6),0),(B('bison',i*2,.62,.5,1.1),-1,.05),(B('howl2',i,.72,s=.7),-5,.05),(B('stag',i,.6,.5,1.4),-3)),w['horn'],2.1,.6,6)
@S('warhornAttack','host',4)
def f(i): return F_(mx((B('lion',i*2,.72,.8,g=6),0),(B('eseal',i,.7),-1),(B('bison',3,.8),-3)),w['horn'],.72,.2,6)
@S('warhornCharge','host',2)
def f(i): return F_(mx(*[(B('lion',k+i*3,.6+.05*k,g=6),-5+k*1.4,.0+k*.47) for k in range(4)],(B('bison',i*2,.6,.85,1.4),-2),(B('howl3',0,.55,.8,.8),-7,.1),(Q('0286',.5),-6,.0)),w['horn'],2.4,.4,6)
@S('warhornSweep','host',3)
def f(i): return F_(mx((sat(whoosh(i+2,.32),6),0),(whoosh(i,.45),-2,.12),(B('lion',i+4,.7,.6,g=6),-3,.1),(chainy(i),-10,.05)),[-12,-4,-3.5,-6,-10,-17],1.15,.35,4)
def chainy(i): return nrm(rat(i+1,.6))
@S('warhornSlam','host',3)
def f(i): return F_(mx((giant(i),1),(rocks(i,.45,.8),-1),(steel(i+4,.38),-4),(B('lion',i+1,.62,.5,g=6),-6),(bed(rubble(i,.9,.4),.2,i,9,.9),-5)),[-6,-3.5,-5,-7,-10,-16],1.7,.6,5)
def giant(i): return nrm(mix((thump(i,.36,.35),0),(st_sub(i,95),-5)))
@S('warhornHurt','host',4)
def f(i): return F_(mx((B('lion',i+3,.92,.7,g=5),0),(B('eseal',i,.95),-2),(B('stag',i,.9,.7),-5)),w['horn'],.55,.18,5)
@S('warhornDeath','host',2)
def f(i): return F_(mx((B('lionL',i,.6,.36,1.7,g=5),0),(B('bison',i*2,.6,.4,1.4),-2,.2),(B('howl2',i,.6,.36,.9),-5,.1),(Q('3177',.6,0,1.4),-7,1.2),(giant(i),-1,1.9),(steel(2,.4),-8,1.92)),w['horn'],2.9,.7,5)
# bastion ---------------------------------------------- hippo, cow, elephant rumble
@S('ankyIdle','host',3)
def f(i): return F_(mx((B('eleG',i+1,.6),0),(B('hippo',i,.55),-3,.1)),w['tank'],1.5,.4)
@S('ankyAlert','host',3)
def f(i): return F_(mx((Q(['2384','2385','2382'][i],.5,r2=.42,g=7),0),(B('hippo',i,.5,s=1.4),-1),(B('ele',i,.5,.42,.7),-3,.05),(Q(['1551','1549','1550'][i],.45,[1.8,1.6,1.9][i],1.3,g=6),-3)),w['tank'],2.3,.6,6)
@S('ankyAttack','host',3)
def f(i): return F_(mx((sat(whoosh(i,.36),5),0),(B('hippo',i+1,.62,g=6),-1),(Q(['2383','2386','2384'][i],.6,.5,.7,g=5),-3)),w['tank'],.95,.3,5)
@S('ankyHurt','host',4)
def f(i): return F_(mx((B('hippo',i,.75,.6,g=5),0),(Q(['2386','2383','2385','2382'][i],.72,.5,.6,r2=.55,g=5),-1)),w['tank'],.6,.2,5)
@S('ankyDeath','host',2)
def f(i): return F_(mx((Q(['2385','2383'][i],.48,r2=.3,g=6),0),(B('ele',i,.45,.28),-3),(B('eleG',i,.5),-4,1.),(giant(i),1,2.3),(steel(5,.36),-4,2.33),(bed(steel(i,.5,.6),2.4,i,6,.7),-9)),w['tank'],3.4,.8,5)
# behemoth --------------------------------------------- elephant, howler, brass
def brass(r=.6,n=2.5): return nrm(mix((V('Tuba3_sus_F0_v3_rr1_Mid',r,n) if 0 else V('Tuba3_sus_As0_v3_rr1_Mid' if 0 else 'Tuba3_sus_F1_v3_rr1_Mid',r,n),0),(V('tenortbn_sus_F1_v3_1',r,n),-4)))
@S('behemothIdle','host',2)
def f(i): return F_(mx((B('eleG',i*3,.42),0),(B('croc',i,.55),-4,.2)),w['giant'],2.2,.6)
@S('behemothAlert','host',2)
def f(i): return F_(mx((B('ele',i,.46,.38,.8,g=6),0),(B('howl2',i,.42,s=.75,g=5),-1,.08),(B('lionL',i,.45,.38,1.5),-3,.1),(fade(brass(.42),.1,1.),-6,.1),(giant(i),-3)),w['giant'],3.8,1.2,6)
@S('behemothAttack','host',3)
def f(i): return F_(mx((B('ele',i,.55,.5,.45,g=6),0),(B('lion',i,.5,g=6),-1),(B('howl',1,.5),-4),(whoosh(i,.3),-4,.1)),w['giant'],1.3,.4,6)
@S('behemothHurt','host',3)
def f(i): return F_(mx((B('ele',i+1,.68,.5,.3,g=5),0),(B('lionL',i+1,.55),-2)),w['giant'],1.,.35,5)
@S('behemothDeath','host',1)
def f(i): return F_(mx((B('ele',1,.5,.26,.9,g=5),0),(B('howl2',1,.4,.24,.8),-2,.2),(B('lionL',0,.42,.28,2.),-3,.3),(B('eleG',0,.36),-5,2.4),(giant(0),2,3.9),(giant(1),0,4.12),(wood8(),-2,3.92),(bed(rubble(1,.6,.7),4.0,3,10,1.2),-6)),w['giant'],5.8,1.4,5)
def wood8(): return nrm(mix((rs(on(C('2750',24.,4.)),.7)[:int(2*SR)],0),(steel(6,.33),-3)))
# king ------------------------------------------------- lion, crocodile, elephant, howler
@S('rexIdle','host',2)
def f(i): return F_(mx((B('croc',i,.5),0),(B('lion',i,.45),-5,.3),(Q(['0286','1543'][i],.42),-6,.9)),w['king'],2.,.6)
@S('rexRoar','host',2)
def f(i): return F_(mx((B('lionL',i,.5,.4,2.1,g=7),0),(B('ele',i,.62,.46,.95,g=6),-1,.0),(B('howl3',0,.48,.4,.75,g=5),-2,.1),(B('croc',i,.45),-2,.5),(B('coug',i,.42,.3,1.6),-9,.06),(giant(i),-3)),w['king'],4.1,1.3,7)
@S('rexAttack','host',3)
def f(i): return F_(mx((B('lion',i*2,.55,g=7),0),(B('croc2',i,.6),-2),(B('ele',2,.7,.6,.25),-4),(sat(snap(i,.45),4),2,.42),(giant(i),-4,.42)),w['king'],1.15,.35,6)
@S('rexHurt','host',3)
def f(i): return F_(mx((B('lionL',i,.72,.5,g=6),0),(B('ele',i,.8,.55,.35,g=5),-2),(B('coug',i,.5,.35),-8)),w['king'],1.2,.4,6)
@S('rexDeath','host',1)
def f(i): return F_(mx((B('lionL',0,.48,.28,2.8,g=6),0),(B('ele',1,.55,.26,1.,g=5),-1,.1),(B('howl2',1,.42,.22,.9),-3,.4),(B('croc',1,.4),-2,3.),(Q('3177',.45,0,1.8),-6,3.4),(giant(0),3,4.7),(giant(2),1,4.95),(steel(4,.3),-3,4.72),(bed(rubble(2,.55,.8),4.8,8,12,1.5),-5)),w['king'],6.6,1.6,6)
# a far crowd of them: twenty throats, no single voice stands out
@S('swarmBed','host',1,loop=1)
def f(i):
    g=np.random.default_rng(5); L=int(9*SR); y=np.zeros(L,np.float32)
    for k in range(46): x=[lambda:Z(k,g.uniform(.8,1.15),1.2),lambda:B('pec',k,g.uniform(.7,1.1)),lambda:B('coug',k,.75),lambda:Q('1887',.8,g.uniform(0,2),1.2)][k%4](); o=(int(g.uniform(0,L))+np.arange(len(x)))%L; np.add.at(y,o,fade(x,.05,.2)*g.uniform(.15,.7))
    return match(lp(y,3600),[-24,-7,-3,-5,-10,-18])
