from dsp import *; from reg import S; from r_gun import A,on,sub
# --- raw clips
BONE=[('0596',i) for i in (0,1,2,3,4,5,6,7,8,9,10,11)]; CARROT=[('1594',0),('1595',0),('1596',0),('3081',0),('3082',0),('3083',0)]
PEP=['2593','2594','2595','2596','2589','2590','2591','2592']; GRA=['2598','2599','2601','2602','2600','2597']; ZUC=['2582','2583','2584','2585','2586']
PUN=[('0444',i) for i in range(9)]+[('0806',i) for i in range(6)]; HP_=['2459','2460','2461','2463','2465','2468','2467']
def full(f,r=1.,l=None): return nrm(rs(on(C(f,l=l),.06),r))
def tk(a,l=.4,r=1.,thr=-26): return nrm(rs(on(A(a[0],a[1],l,thr),.1),r))
def crunch(i,r=.7,l=.35): return tk((CARROT+BONE)[i%18],l,r)
def bone(i,r=.75): return tk(BONE[i%12],.35,r)
def gore(i,r=.7,l=1.2): return full((GRA+PEP)[i%14],r,l)
def punch(i,r=.7): return tk(PUN[i%15],.25,r)
def thump(i,r=.8,d=.09): return nrm(decay(lp(full(['2452','2454','2455','2453','2456'][i%5],r,.21),420),d))
def steel(i,r=.7,l=.7): return full(['1771','1772','1773','1774','1775','1776','1777','1778'][i%8],r,l)
def splash(i,r=.8,l=1.): return full(['1529','1531','1533','1530','1532','1534'][i%6],r,l)
def rubble(i,r=.8,l=.7): return tk(('1635',[3,4,5,9,12,16,20,24][i%8]),l,r,-34)
def rocks(i,r=.8,l=.6): return tk(('1022',[1,4,5,8,10,12,14][i%7]),l,r,-30)
def bed(x,at,seed=0,n=6,spread=.5,r=(.6,1.1)):
    """scatter small copies of a sound after a hit"""
    g=np.random.default_rng(seed); return mix(*[(rs(x,g.uniform(*r)),-6-14*k/n-g.uniform(0,4),at+spread*(k/n)**1.2+g.uniform(0,.04)) for k in range(n)])
W=dict(flesh=[-14,-5,-5,-6,-8,-13],heavy=[-8,-3.5,-5,-8,-11,-18],bone=[-16,-7,-5,-4.5,-7,-13],iron=[-13,-5,-5,-5,-8,-15],burst=[-7,-4,-5,-7,-9,-15],stone=[-14,-6,-5,-5,-7,-12],soft=[-10,-4,-4,-8,-13,-20],wood=[-13,-4,-4,-7,-11,-18],water=[-16,-7,-5,-5,-6,-11])
@S('hitFleshLight','hits',7)
def f(i): return match(mix((punch(i,.92),0),(decay(gore(i+6,1.0,.3),.05),-3,.004),(decay(splash(i,1.4,.3),.04),-10,.01)),W['flesh'])[:int(.3*SR)]
@S('hitFleshHeavy','hits',7)
def f(i): return match(mix((punch(i+3,.62),0),(thump(i,.9),0),(decay(gore(i,.75,.5),.1),-1,.008),(decay(crunch(i+3,.6),.06),-9,.012)),W['heavy'])[:int(.5*SR)]
@S('hitBone','hits',6)
def f(i): return match(mix((bone(i*2,.66),0),(crunch(i,.8),-3,.006),(punch(i+5,.7),-4),(decay(gore(i+8,.9,.3),.05),-10,.02)),W['bone'])[:int(.4*SR)]
@S('hitIron','hits',7)
def f(i): c=nrm(decay(tk(('0706',[1,2,3,5,7,9,11][i]),.4,.8),.07)); return match(mix((decay(steel(i,.8),.09),0),(c,-2),(thump(i+2,1.1,.05),-3),(decay(rocks(i,1.1,.2),.03),-9)),W['iron'])[:int(.5*SR)]
@S('plateOff','hits',5)
def f(i):
    a=mix((decay(steel(i+3,.55),.14),0),(crunch(i,.5),-3),(thump(i,.7),-1),(tk(('1084',[1,3,4,5,7][i]),.35,.7),-5,.02)); cl=mix((decay(steel(i+5,.72,.8),.2),-7,.36+.03*i),(decay(steel(i+1,.9,.6),.12),-12,.56+.04*i),(tk(('0361',0),.8,.7),-17,.12)); return match(mix((a,0),(cl,0)),W['iron'])[:int(1.15*SR)]
@S('limbOff','hits',6)
def f(i): return match(mix((bone(i,.55),0),(crunch(i+2,.5,.5),-2,.02),(gore(i+6,.55,.9),0,.03),(gore(i,.7,1.),-5,.12),(thump(i,.7),-1),(bed(splash(i,1.5,.15),.3,i,5,.45),-6)),W['burst'])[:int(1.1*SR)]
@S('headPop','hits',6)
def f(i): return match(mix((punch(i,.5),1),(crunch(i,.55,.35),1),(bone(i+4,.6),-1,.01),(sat(gore(i,.62,.8),5),1,.012),(st_sub(i),-5),(bed(splash(i+1,1.5,.14),.18,i+9,7,.5),-7)),[-9,-4.5,-5,-6,-8,-13])[:int(.95*SR)]
def st_sub(i,f=95): return nrm(sub(.3,f+i*3,44,.05,.07))
@S('bodyBurst','hits',7)
def f(i): return match(mix((thump(i,.55,.16),1),(st_sub(i,110),-4),(sat(gore(i,.45,1.),7),1,.006),(sat(gore(i+3,.6,1.1),5),-2,.05),(bone(i+1,.5),-1,.01),(crunch(i+4,.45,.5),-4,.05),(bed(gore(i+7,1.,.25),.25,i,6,.7),-7),(bed(splash(i,1.2,.2),.4,i+20,6,.75),-9)),W['burst'])[:int(1.45*SR)]
@S('gorePool','hits',4)
def f(i): return match(mix((splash(i,.6,.6),-2),(bed(tk(('1384',i+1),.25,.6),.1,i,5,.6,(.6,1.)),0),(gore(i+2,.5,.7),-9)),[-14,-5,-3,-7,-11,-18])[:int(.95*SR)]
@S('boneCrack','hits',7)
def f(i): return match(mix((bone(i*2+1,.6),0),(crunch(i,.62),-1,.012+.01*(i%3)),(thump(i,1.,.04),-6)),W['bone'])[:int(.42*SR)]
@S('meatRip','hits',5)
def f(i): return match(mix((sat(full(PEP[i],.5,1.),6),0),(sat(full(ZUC[i],.55,1.),4),-2,.03),(bone(i+3,.6),-7,.1),(gore(i,.6,.7),-4,.25)),[-13,-4.5,-4,-6,-9,-15])[:int(.95*SR)]
# --- bullets on surfaces
@S('impactStone','hits',6)
def f(i): h=nrm(decay(tk(('0706',i),.2,1.1),.012)); return match(mix((decay(rocks(i,.9,.35),.07),0),(h,-5),(bed(rocks(i+2,1.3,.12),.05,i,6,.28,(.9,1.6)),-3),(decay(rubble(i,1.,.5),.12),-6,.04)),W['stone'])[:int(.55*SR)]
@S('impactMud','hits',5)
def f(i): m=tk(('0495',[2,4,5,6,7][i]),.35,.7); return match(mix((m,0),(thump(i,1.,.05),0),(decay(splash(i,.9,.4),.05),-9,.01)),W['soft'])[:int(.36*SR)]
@S('impactWood','hits',5)
def f(i): return match(mix((tk(('0536',i),.25,.85),0),(crunch(i+7,.9,.25),-6,.005),(bed(tk(('1301',[0,3,4,6,8][i]),.12,.9),.04,i,4,.2),-6)),W['wood'])[:int(.42*SR)]
@S('impactWater','hits',5)
def f(i): return match(mix((full(['1520','1521','1519','1530','1532'][i],.85,.9),0),(thump(i,1.2,.04),-5)),W['water'])[:int(.75*SR)]
# --- steps
def rat(i,l=.3): return nrm(lp(hp(tk([('0575',1),('0619',2),('0619',7),('0361',0),('0619',5),('0360',0)][i%6],l,.72,-30),350),5200,1))
@S('stepStone','hits',7)
def f(i): return match(mix((tk(('0606',[0,1,3,5,7,8,9][i]),.22,.78),0),(tk(('0514',i),.2,.7) if 0 else thump(i,1.1,.035),-3),(decay(rubble(i,1.3,.2),.04),-13,.01)),[-16,-5,-4,-7,-10,-17])[:int(.27*SR)]
@S('stepMud','hits',7)
def f(i): m=C('0495'); t=[.32,1.12,1.95,3.22,5.81,7.78,8.46][i]; y=nrm(rs(on(m[int(t*SR):int((t+.4)*SR)],.12),.82)); return match(mix((y,0),(thump(i,1.,.04),-5)),[-16,-5,-4,-7,-9,-16])[:int(.38*SR)]
@S('stepWater','hits',7)
def f(i): return match(mix((tk(('0690',[0,1,2,3,4,5,7][i]),.42,.82,-28),0),(thump(i,1.,.04),-9)),[-18,-8,-5,-5,-6,-11])[:int(.42*SR)]
@S('stepWood','hits',7)
def f(i): a=[('1516',1),('1516',2),('1517',1),('1518',1),('1518',4),('1518',7),('1516',6)][i]; return match(mix((tk(a,.3,.85),0),(thump(i,1.1,.04),-5)),[-15,-4,-4,-8,-12,-19])[:int(.3*SR)]
@S('armorRattle','hits',6)
def f(i): return match(rat(i,.28 if i<6 else .2),[-30,-14,-6,-4,-5,-11])[:int(.3*SR)]
@S('land','hits',4)
def f(i): return match(mix((thump(i,.75,.12),1),(tk(('0606',i+3),.25,.6),-2),(rat(i,.5),-5,.015),(decay(steel(i,.6),.07),-9,.01),(decay(rubble(i,.9,.4),.09),-10,.02)),[-8,-4,-5,-7,-10,-16])[:int(.65*SR)]
# --- heavy bodies
@S('beastStepStone','hits',5)
def f(i): return match(mix((thump(i,.55,.16),1),(rocks(i,.55,.4),-3),(rubble(i,.8,.6),-6,.03),(tk(('0327',0),.3,.6),-14,.02)),[-7,-3.5,-5,-8,-12,-18])[:int(.8*SR)]
@S('beastStepMud','hits',5)
def f(i): return match(mix((thump(i+1,.5,.18),1),(tk(('0495',[2,4,5,6,7][i]),.6,.5),-1),(splash(i,.55,.7),-9,.02)),[-7,-3.5,-5,-8,-12,-19])[:int(.85*SR)]
@S('beastStepWater','hits',5)
def f(i): return match(mix((full(['1519','1521','1520','1529','1533'][i],.6,1.),0),(thump(i,.5,.14),-3)),[-9,-4,-4,-6,-9,-15])[:int(1.05*SR)]
@S('beastStepWood','hits',4)
def f(i): return match(mix((thump(i,.6,.14),0),(full(['1841','1842','1841','1842'][i],[.6,.6,.5,.52][i],.5)*1.,-2),(tk(('0536',i+2),.3,.5),-3),(tk(('0538',[4,5,9,12][i]),.5,.8),-12,.05)),[-8,-3,-5,-8,-13,-20])[:int(.75*SR)]
@S('giantStep','hits',5)
def f(i): return match(mix((thump(i,.38,.3),2),(st_sub(i,72),-6),(rocks(i,.4,.5),-3),(rubble(i,.6,1.),-6,.05),(rubble(i+3,.75,.9),-10,.22)),[-5,-3.5,-6,-9,-13,-20])[:int(1.35*SR)]
