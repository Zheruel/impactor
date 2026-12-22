from dsp import *; from reg import S; from r_gun import A,on,sub,shot,BACK,NEAR
from r_hits import *; from r_shield import V,whoosh,leather,bell,chain; from r_beast import B,Q,giant
def big(i,r=.35,l=1.6): return nrm(sat(steel(i,r,l),5))
def clunk(i,r=.4): return nrm(mix((big(i,r,1.),0),(thump(i,.42,.2),0),(nrm(bp(rs(on(A(['N_13','N_14','L_3'][i%3],0,.4)),r),90,2200)),-3)))
def hallv(y,k='hall',g=-14,s=5): y=st(y) if y.ndim==1 else y; return mix((y,0),(nrm(conv(y*.2,ir(k,s))),g))
@S('gunLoad','cine',1,ch=2)
def f(i):
    y=mix((wide(nrm(rs(C('2358',1.35,1.6),.42))),-2),(wide(nrm(lp(rs(C('0779',6.5,1.7),.5),2600))),-6,.1),(wide(nrm(chain(1.1,.5,4))),-10,.1),(wide(clunk(0,.3)),2,1.35),(wide(big(6,.3)),-2,1.36),(st(st_sub(1,90)),-3,1.35),(wide(clunk(1,.5)),-2,1.95),(wide(clunk(4,.46)),-1,2.2),(wide(clunk(5,.42)),0,2.47)); return fade(match(hallv(y),[-9,-4,-4,-6,-9,-16])[:int(3.7*SR)],0,.8)
@S('gunCharge','cine',1,ch=2)
def f(i):
    T=6.; n=np.arange(int(T*SR))/SR; k=(n/T)
    def ris(name,a,b,g): x=nrm(C(name,l=6.)); x=np.resize(loop(x[int(.3*SR):],.4),int(14*SR)); return nrm(sat(bend(x,a,b,1.6)[:len(n)],g))
    def pad(x): return np.pad(x,(0,max(0,len(n)-len(x))))[:len(n)]
    a=pad(ris('BKCtbss_SusNV_E0_v3_rr1',.5,1.75,8)); b=pad(ris('BKCtbss_Trem_E0_v2_rr1',.75,2.7,7)); c=pad(ris('Tuba3_sus_F0_v1_rr1_Mid',.5,1.5,6))
    f0=55*2**(k**1.5*2.6); coil=np.sin(2*np.pi*np.cumsum(f0)/SR)*(.5+.5*np.sign(np.sin(2*np.pi*np.cumsum(3+22*k**2)/SR))); coil=nrm(hp(sat(coil.astype(np.float32),10),160))
    gr=pad(mix(*[(nrm(rs(C('0539',t,2.2),.28)),0,o) for t,o in((.3,0.),(5.2,2.1),(12.,3.9))])); m=pad(mix(*[(nrm(rs(C('0779',t,1.4),.33)),0,o) for t,o in((.07,.6),(3.4,2.6),(8.9,4.1))])); w=nrm(bp(noise(T,4),400,5000)); e=(k**2.2).astype(np.float32); s=(.25+.75*k**1.3).astype(np.float32)
    y=mix((wide(a*s),0),(wide(b*e,15,.6),-3),(wide(c*s),-3),(wide(coil*e,7,.5),-7),(wide(nrm(gr)*(.5+.5*s)),-4),(wide(nrm(lp(m,1800))*s),-7),(wide(w*e**1.4,19,.7),-9)); return fade(match(y,[-8,-4,-4,-6,-10,-18]),.05,.012)
@S('gunFire','cine',1,ch=2)
def f(i):
    T0=.52; b=[nrm(shot(*BACK[k],2.5)) for k in(0,1,2)]; n=[nrm(shot(*NEAR[k],.5)) for k in(0,2)]
    pre=mix((wide(clunk(1,.6))*.5,-9),(wide(nrm(bp(noise(T0,8),300,3000))*(np.linspace(0,1,int(T0*SR))**4).astype(np.float32)),-26))[:int(T0*SR)]
    crack=mix((decay(hp(n[0],900),.05),0),(decay(hp(n[1],1200),.04),0,.003)); body=sum_((sat(rs(b[0],.42),16),0),(sat(rs(b[1],.33),16),0,.004),(sat(rs(b[2],.6),12),-2,.002)); body=decay(body,.8,.15)
    t=np.arange(int(5.5*SR))/SR; fq=30+110*np.exp(-t/.16); sb=(np.sin(2*np.pi*np.cumsum(fq)/SR)*np.exp(-t/1.35)).astype(np.float32); sb=sat(sb,7)
    metal=mix((big(6,.25,2.),0),(big(4,.22,2.),-2,.03),(V('gong_hit_fff',.3,4.),-4)); tail=nrm(conv(mix((body*.3,0)),ir('nave',3)))
    y=mix((nrm(crack),0,T0),(nrm(body),2,T0+.001),(st(sb),-8,T0+.002),(wide(decay(metal,1.)),-6,T0+.01),(tail,-1,T0+.03),(wide(nrm(rs(C('0539',3.9,3.),.25))),-13,T0+.5)); y=match(y[int(T0*SR):],[-6,-3.5,-4.5,-6.5,-10,-17]); snap=nrm(sat(shelf(hp(nrm(crack),1500),4000,8,True),9)); tear=wide(decay(bp(noise(.5,21),1200,11000),.09),7,.7); y=mix((nrm(sat(nrm(y),5)),0),(snap,1),(nrm(tear),-7,.004)); return fade(np.concatenate([pre,y])[:int(6.2*SR)],0,2.2)
def sum_(*a): return nrm(mix(*a))
@S('roundFlight','cine',1,ch=2,loop=1)
def f(i):
    L=int(5.*SR); w=nrm(C('0153',2.,9.,2)); w=rs(w,1.5)[:L]; r=np.zeros(L,np.float32); g=np.random.default_rng(3); k=0.
    while k<4.9: x=nrm(decay(steel(int(g.integers(8)),g.uniform(.42,.72),.4),.075)); o=(int(k*SR)+np.arange(len(x)))%L; np.add.at(r,o,x*g.uniform(.25,1)); k+=g.uniform(.07,.15)
    n=np.arange(L)/SR; lo=nrm(lp(noise(5.01,9)[:L],90,3)); hi=nrm(bp(noise(5.01,11)[:L],900,6500)); hi*=(.75+.25*np.sin(2*np.pi*n*3.2)).astype(np.float32); pad=lambda x:np.concatenate([x,np.zeros((L-len(x),)+x.shape[1:],np.float32)]) if len(x)<L else x[:L]
    y=mix((st(pad(w)),0),(wide(sat(r,6),13,.5),-1),(wide(sat(lo,8)),-2),(wide(hi,17,.7),-15)); return match(loop(y,1.),[-5,-4,-5,-6,-10,-19])
@S('flakBurst','cine',3)
def f(i):
    b=nrm(mono(shot(*BACK[i+1],1.8))); y=mix((sat(bp(rs(b,[.5,.44,.55][i]),45,4500),14),0),(decay(hp(nrm(mono(shot(*NEAR[i],.3))),1500),.03),-4),(st_sub(i,100),-3),(bed(steel(i+2,1.4,.25),.1,i,9,.7,(.8,1.8)),-10),(fade(rs(b[int(.1*SR):],.4),.05,.8),-5,.08)); return fade(match(y,[-7,-3.5,-5,-7,-10,-17])[:int(1.9*SR)],0,.8)
@S('punchThrough','cine',1,ch=2)
def f(i):
    y=mix((wide(nrm(sat(shot(*BACK[0],1.2,1),12))*1.),-2),(st(giant(1)),2),(st(st_sub(2,120)),-1),(wide(sat(gore(1,.32,1.2),8)),1,.02),(wide(crunch(4,.3,.5)),0,.03),(wide(bone(3,.35)),-1,.12),(wide(sat(gore(4,.38,1.2),7)),0,.22),(wide(B('howl2',1,.5,.36,.35,g=8)),-3,.1),(wide(B('ele',1,.55,.4,.3,g=8)),-3,.12),(wide(big(6,.3)),-5,.05),(wide(bone(7,.4)),-1,.5),(wide(sat(gore(6,.42,1.),7)),1,.62),(st(giant(3)),0,.62),(wide(nrm(whoosh(1,.35))),-4,.66),(wide(bed(splash(1,.8,.4),.75,3,9,1.)),-5)); return fade(match(y,[-6,-3.5,-5,-7,-9,-15])[:int(2.5*SR)],0,.7)
@S('sabotOff','cine',1,ch=2)
def f(i): y=mix((wide(clunk(4,.62)),1),(wide(big(5,.5)),0,.01),(wide(big(7,.62)),-3,.09),(wide(nrm(whoosh(2,.55))),-3,.05),(wide(nrm(whoosh(4,.4))),-5,.16),(wide(decay(bell(1,.45,1.5),.4)),-9,.01),(wide(steel(3,.9)),-12,.4)); return fade(match(y,[-11,-4,-4,-6,-9,-15])[:int(1.5*SR)],0,.6)
@S('landHit','cine',1,ch=2)
def f(i):
    t=np.arange(int(3.5*SR))/SR; sb=sat((np.sin(2*np.pi*np.cumsum(32+100*np.exp(-t/.12))/SR)*np.exp(-t/.8)).astype(np.float32),6); b=nrm(shot(*BACK[4],2.4))
    y=mix((sat(rs(b,.38),14),1),(decay(hp(nrm(shot(*NEAR[5],.3)),1000),.04),-2),(st(giant(0)),2),(st(sb),-2),(wide(sat(rocks(1,.35,.9),6)),0,.005),(wide(big(6,.3)),-5,.01),(wide(sat(tk(('0495',5),.7,.35),5)),-2,.02),(wide(nrm(rs(C('1519',.13,1.6),.5))),-4,.05),(wide(nrm(rs(C('1634',5.74,1.8),.6))),-3,.25),(wide(bed(rocks(3,.8,.4),.5,2,14,2.2,(.5,1.4))),-4),(wide(bed(splash(3,.8,.4),.7,4,9,1.8)),-9)); y=hallv(y,'open',-9,9); return fade(sat(nrm(match(y,[-4.5,-3.5,-5,-7,-10,-17])),3)[:int(4.4*SR)],0,1.6)
