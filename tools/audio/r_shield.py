from dsp import *; from reg import S; from r_gun import A,on,sub,shot,BACK
from r_hits import *
def V(n,r=1.,l=None): return nrm(rs(on(C(n,l=l),.08),r))
def bell(i,r=.5,l=3.): return V(['2704','2707','2705','2709','2706','2703'][i%6],r,l)
def anv(i,r=.7,l=.74): return nrm(rs(on(A(['3589','3590'][i%2],[0,0,4,1,5,2,7][i%7],l,-22),.2),r))
def leather(i,r=.7,l=.5): return tk((['2974','2975','2976','2977'][i%4],0),l,r,-34)
def whoosh(i,r=.6): return full(['0572','0573','1795','1796','1797','1799','1800','1801'][i%8],r,1.2)
def wood(i,r=.55,l=.3): return tk((['0536','0705'][i%2],i),l,r)
W.update(shield=[-9,-3.5,-4.5,-7,-12,-19],bell=[-10,-3.5,-3,-8,-12,-18],air=[-18,-6,-4,-6,-10,-17])
@S('shieldRaise','gun',4)
def f(i): return match(mix((leather(i),-2),(nrm(hp(whoosh(i,.7),150))[:int(.3*SR)],-7),(wood(i,.6),-1,.13),(decay(steel(i,.6),.06),-7,.135),(rat(i,.3),-8,.1)),W['shield'])[:int(.5*SR)]
@S('shieldBlock','gun',6)
def f(i): return match(mix((sat(wood(i,.48),4),1),(thump(i,.6,.13),1),(decay(sat(steel(i,.48),4),.11),-1.5),(st_sub(i,105),-7),(crunch(i+2,.6,.2),-12,.01),(rat(i,.35),-12,.05)),W['shield'])[:int(.75*SR)]
@S('parry','gun',6)
def f(i):
    c=nrm(decay(hp(anv(i,.95),1400),.018)); return match(mix((c,1),(decay(sat(anv(i+1,.42),3),.5),0),(decay(bell(i,.36,1.8),.55),-1.5,.001),(decay(steel(i+2,.5),.08),-1),(thump(i,.6,.12),0),(st_sub(i,120),-6)),W['bell'])[:int(1.9*SR)]
@S('parryPerfect','gun',4)
def f(i):
    c=nrm(decay(hp(anv(i+2,1.),1200),.022)); g=nrm(decay(V(['gong_hit_ff','gong_hit_f','gong_hit_fff','gong_hit_ff'][i],.62,3.),.8)); t=nrm(V(['Timpani1_Hit_v3_rr1_Sum','Timpani2_Hit_v4_rr1_Sum','Timpani1_Hit_v3_rr2_Sum','Timpani2_Hit_v4_rr2_Sum'][i],.72,2.))
    y=mix((c,2),(decay(sat(anv(i,.36),4),.75),0),(decay(bell(i+1,.27,2.),.9),0,.001),(g,-3,.002),(decay(t,.45),-3),(decay(steel(i+4,.42),.1),0),(thump(i,.5,.16),1),(st_sub(i,130),-4)); y=wide(y,13,.3); r=conv(y*.3,ir('hall',80+i)); return match(mix((y,0),(nrm(r),-15,.02)),W['bell'])[:int(2.6*SR)]
R_=None
from reg import R; R['parryPerfect']['ch']=2
@S('shieldBash','gun',5)
def f(i): return match(mix((nrm(whoosh(i,.6))[:int(.14*SR)],-14),(sat(wood(i+3,.42),5),1,.002),(thump(i,.45,.2),2,.002),(punch(i,.5),0,.004),(decay(steel(i+1,.42),.12),-3,.002),(crunch(i+5,.5,.3),-5,.008),(st_sub(i,115),-4,.002)),W['heavy'])[:int(.9*SR)]
@S('shieldThrow','gun',4)
def f(i): return match(mix((sat(whoosh(i+2,.45),3),0),(whoosh(i,.62),-3,.07),(rat(i,.3),-9),(leather(i,.8,.3),-6)),W['air'])[:int(.85*SR)]
@S('shieldWhoosh','gun',1,loop=1)
def f(i):
    y=np.zeros(int(1.6*SR),np.float32); per=.2
    for k in range(8): w=fade(nrm(lp(whoosh(k%3,.62),2600)),.03,.1)[:int(.34*SR)]; o=(int(k*per*SR)+np.arange(len(w)))%len(y); np.add.at(y,o,w*(1-.18*(k%2)))
    return match(y,W['air'])
@S('shieldStick','gun',4)
def f(i): return match(mix((sat(wood(i+2,.6),4),1),(crunch(i+1,.6,.3),-1,.004),(gore(i+4,.7,.4),-6,.01),(decay(steel(i,.62),.16),-4),(thump(i,.8,.07),0)),W['bone'])[:int(.7*SR)]
@S('shieldCatch','gun',4)
def f(i): return match(mix((nrm(whoosh(i,.8))[:int(.1*SR)],-10),(leather(i,.6,.3),-3,.05),(wood(i+4,.52),0,.055),(decay(steel(i+2,.58),.12),-3,.055),(thump(i,.7,.1),0,.055),(rat(i,.35),-8,.09)),W['shield'])[:int(.62*SR)]
# --- finishers
@S('finGrab','gun',4)
def f(i): return match(mix((leather(i,.6,.35),-2),(punch(i,.55),0,.003),(rat(i,.35),-5,.012),(thump(i,.8,.08),0,.003),(decay(gore(i+7,.8,.4),.12),-7,.05)),W['heavy'])[:int(.5*SR)]
@S('finHit','gun',6,ch=2)
def f(i):
    y=mix((sat(punch(i,.42),5),2),(thump(i,.42,.22),2),(st_sub(i,125),-2),(sat(gore(i+2,.5,.9),6),1,.01),(crunch(i+1,.42,.5),0,.008),(bone(i+5,.5),0,.02),(decay(steel(i,.45),.1),-3),(bed(splash(i,1.2,.18),.2,i+50,7,.5),-7)); return match(wide(y,9,.3),W['burst'])[:int(1.1*SR)]
@S('finRip','gun',6,ch=2)
def f(i):
    y=mix((sat(full(PEP[i],.42,1.),7),0),(sat(full(ZUC[i%5],.46,1.2),5),-1,.04),(bone(i,.5),-3,.12),(bone(i+4,.55),-3,.24),(sat(gore(i,.5,1.2),5),0,.3),(thump(i,.6,.12),0,.3),(bed(splash(i+2,1.1,.2),.45,i+70,8,.7),-6)); return match(wide(y,10,.35),W['burst'])[:int(1.4*SR)]
@S('finGun','gun',4,ch=2)
def f(i):
    b=nrm(shot(*BACK[i],.6)); m=decay(sat(lp(rs(b,.7),1500),12),.13); y=mix((m,2),(st(nrm(decay(hp(rs(b,1.),1800),.012))),-7),(st(st_sub(i,130)),-1),(wide(sat(gore(i+3,.5,1.),6)),0,.012),(st(crunch(i,.5,.4)),-3,.015),(wide(bed(splash(i,1.2,.18),.16,i+90,8,.55)),-6)); return match(y,W['burst'])[:int(1.15*SR)]
@S('finBlow','gun',3,ch=2)
def f(i):
    t=V(['Timpani1_Hit_v3_rr1_Sum','Timpani1_Hit_v3_rr2_Sum','Timpani2_Hit_v4_rr1_Sum'][i],[.62,.62,.53][i],3.); d=V(['bdrum_fff_1','bdrum_fff_2','bdrum3_fff_1'][i],.7,2.); e=V(['EthnicLargeMallet_hit_ff_1','EthnicLargeMallet_hit_ff_2','EthnicLargeHand_hit_ff_1'][i],.6,1.5)
    tu=V('Tuba3_sus_F0_v1_rr1_Mid',.84,2.4); tb=V('BKCtbss_SusNV_E0_v3_rr1',.89,2.4); g=V('gong_hit_f',.4,3.)
    y=mix((wide(t),0),(wide(d),1),(wide(sat(e,3)),-1),(wide(fade(decay(sat(tu,5),.7),.01,.4)),-5),(wide(fade(decay(sat(tb,7),.6),.005,.4)),-6),(wide(decay(g,.9)),-8)); r=nrm(conv(y*.2,ir('nave',7+i))); return fade(match(mix((y,0),(r,-9,.03)),[-6,-2.5,-6,-12,-19,-30])[:int(2.8*SR)],0,1.)
# --- player
@S('pain','gun',5)
def f(i):
    v=C('0486'); a=[(.05,.62),(1.3,.62),(4.0,.62),(5.2,.62),(7.25,.62)][i]; y=nrm(on(v[int(a[0]*SR):int(sum(a)*SR)],.1)); y=comp(sat(rs(y,.86),4),-20,3); return match(mix((fade(y,.004,.2),0),(punch(i,.6),-4),(decay(leather(i,.7,.3),.1),-12)),[-18,-4,-2.5,-6,-11,-20])[:int(.62*SR)]
@S('heartbeat','gun',1,loop=1)
def f(i):
    y=np.zeros(int(.92*SR),np.float32); a=nrm(decay(lp(V('bdrum_muted_fff_1',.55,.4),180),.06)); b=nrm(decay(lp(V('bdrum_muted_fff_2',.68,.4),200),.05)); s=nrm(decay(lp(thump(0,.6),150),.07))
    for x,g,o in ((a,1,.02),(s,.5,.02),(b,.62,.27),(s,.3,.27)): x=fade(x[:int(.24*SR)],.004,.08); o=int(o*SR); y[o:o+len(x)]+=x*g
    return match(y,[-4,-2,-12,-30,-50,-60],amt=.6)
# --- world
@S('totemHum','gun',1,ch=2,loop=1)
def f(i):
    c=np.concatenate([nrm(C('BKCtbss_Trem_E0_v2_rr1',l=6.))]); c2=nrm(C('BKCtbss_SusNV_G0_v3_rr1',l=6.)); h=C('Alouatta_1740431',0,2.6); h=np.tile(1,1)*0+0 if 0 else stretch(nrm(rs(h,.42)),1.3)
    L=int(7.2*SR); pad=lambda x: np.resize(loop(x,.5),L); y=mix((wide(pad(rs(c,.62)),17,.6),0),(wide(pad(rs(c2,.45)),23,.6),-3),(wide(lp(hp(pad(h),90),900),29,.7),-5)); n=np.arange(L)/SR; y*=(1+.25*np.sin(2*np.pi*n/7.2*3))[:,None].astype(np.float32); return match(loop(y,1.2),[-10,-3,-4,-9,-19,-30])
@S('totemBreak','gun',2,ch=2)
def f(i):
    r=nrm(C('0580',[.26,4.6][i],2.8)); y=mix((wide(sat(rocks(i*2,.42,.8),6)),1),(st(thump(i,.4,.3)),2),(st(st_sub(i,110)),-3),(wide(crunch(i*3,.4,.6)),-1),(wide(rs(r,.8)),-3,.08),(wide(bed(rubble(i,.8,.5),.25,i,9,1.4)),-3),(wide(fade(stretch(nrm(rs(C('Alouatta_1710834',1.2,1.8),.5)),1.0),.05,1.2)),-5,.1),(st(V('gong_hit_ff_hard' if 0 else 'gong_hit_ff',.45,3.)),-8)); return fade(match(y,W['burst'])[:int(3.2*SR)],0,1.1)
def chain(t,r=.6,seed=0):
    g=np.random.default_rng(seed); y=np.zeros(int((t+1)*SR),np.float32); k=0.; n=0
    while k<t: x=tk(('0359',[2,3,4,5][n%4]) if n%3==0 else ('0619',[0,2,5,7][n%4]),.35,r*g.uniform(.85,1.12),-32); o=int(k*SR); x=x[:len(y)-o]; y[o:o+len(x)]+=x*g.uniform(.5,1); k+=g.uniform(.09,.15); n+=1
    return y
def grind(a,l,r,cut=2600): return nrm(sat(lp(hp(rs(C('0580',a,l),r),45),cut),6))
def tear(i,r=.4): return nrm(sat(mix((full(PEP[i%8],r,1.2),0),(full(ZUC[i%5],r*1.1,1.2),-1,.06),(wood(i,.38,.5),-2,.02),(crunch(i+3,.42,.5),-5,.1)),5))
@S('gateOpen','gun',1,ch=2)
def f(i):
    T=4.4; n=int(T*SR); k=np.linspace(0,1,n); e=(np.clip(k*9,0,1)*np.clip((1-k)*7,0,1)).astype(np.float32); pad=lambda x: np.resize(loop(x,.3),n)*e
    y=mix((wide(pad(grind(1.,8.,.55)),17,.5),0),(wide(pad(grind(8.,8.,.36,1400)),23,.5),0),(st(thump(1,.4,.3)),1),(wide(crunch(2,.4,.6)),-2),(wide(tear(0,.42)),-3,.15),(wide(tear(3,.36)),-4,1.1),(wide(tear(5,.45)),-5,2.2),(wide(tear(2,.38)),-6,3.1),(wide(bed(rubble(1,.7,.5),.5,3,12,3.6)),-7),(st(thump(3,.34,.4)),3,T-.1),(wide(rocks(2,.42,.9)),-1,T-.09),(st(st_sub(0,85)),-3,T-.1)); r=nrm(conv(y*.2,ir('open',5))); return fade(match(mix((y,0),(r,-12)),[-6,-3.5,-4.5,-7,-11,-19])[:int(5.4*SR)],0,.8)
@S('gateClose','gun',1,ch=2)
def f(i):
    n=int(1.25*SR); e=np.linspace(.3,1,n).astype(np.float32); y=mix((wide(np.resize(grind(4.,4.,.62),n)*e,17,.5),-3),(wide(np.resize(grind(12.,4.,.4,1400),n)*e,23,.5),-3),(st(thump(2,.32,.45)),4,1.2),(st(st_sub(0,95)),0,1.2),(wide(sat(rocks(1,.4,1.),6)),1,1.2),(wide(sat(rocks(4,.5,.8),5)),-3,1.24),(wide(crunch(5,.36,.6)),-2,1.21),(wide(tear(4,.34)),-4,1.45),(wide(tear(1,.4)),-6,2.),(wide(bed(rubble(2,.75,.5),1.35,4,10,1.3)),-6)); r=nrm(conv(y*.2,ir('open',6))); return fade(match(mix((y,0),(r,-9)),[-6,-3.5,-5,-7,-11,-19])[:int(3.6*SR)],0,1.)
@S('secretFound','gun',1,ch=2)
def f(i):
    b=V('2705',.38,3.5); h=[V(n,r,3.) for n,r in(('BKCtbss_SusNV_A#0_v3_rr1'.replace('#','s'),1.),('MOHorn_sus_As1_v3_1',.5),('MOHorn_sus_As1_v3_1',.75))]
    y=mix((wide(decay(b,1.2)),0),(wide(fade(h[0],.25,1.)),-6),(wide(fade(h[1],.4,1.2)),-7,.05),(wide(fade(h[2],.6,1.2)),-10,.35),(wide(nrm(rs(C('0580',20.1,1.6),.8))),-14)); r=nrm(conv(y*.2,ir('nave',21))); return fade(match(mix((y,0),(r,-6)),[-14,-3,-3,-8,-15,-24])[:int(3.8*SR)],0,1.6)
