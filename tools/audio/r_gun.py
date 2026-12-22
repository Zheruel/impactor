from dsp import *; from reg import S
A=lambda f,i,l,thr=-24,pre=.002,ch=1,gap=.3: (lambda x,t: x[max(0,int((t[i%len(t)][0]+.004-pre)*SR)):int((t[i%len(t)][0]+l)*SR)])(C(f,ch=ch),takes(C(f,ch=1),thr,gap,pre=.004))
def on(x,k=.25):
    """drop everything before the first strong sample"""
    a=np.abs(mono(x)); i=int(np.argmax(a>k*a.max())); return x[max(0,i-40):]
NEAR=[('N_28',0),('N_30',0),('K_20',0),('O_19',0),('N_28',1),('K_22',1),('N_30',1),('O_21',0)]
BACK=[('K_18',0),('K_21',0),('O_20',0),('N_29',0),('K_18',1),('K_21',1),('O_20',1),('N_29',1)]
def shot(f,i,l=3.2,ch=2): return on(A(f,i,l,-20,ch=ch))
def sub(t=.55,f0=118,f1=36,k=.045,d=.15,seed=0):
    n=np.arange(int(t*SR))/SR; f=f1+(f0-f1)*np.exp(-n/k); y=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-n/d); return fade(sat(y.astype(np.float32),5),.0015,.1)
LEV=[('L_10',0),('I_9',0),('L_11',0),('I_10',0),('L_10',1)]
@S('shotgun','gun',8,ch=2)
def f(i):
    n=nrm(shot(*NEAR[i],.5)); b=nrm(shot(*BACK[i],1.2)); r=[.80,.84,.78,.86,.82,.88,.79,.85][i]
    crack=decay(hp(n,1500),.035); snap=decay(bp(n,350,5200),.05)
    body=decay(sat(bp(rs(b,r),55,6500),13),.2,.02); grit=decay(sat(bp(rs(b,r*.62),45,2400),16),.24,.02)
    drum=decay(lp(rs(nrm(on(C(['bdrum_fff_1','bdrum_fff_2','bdrum_muted_fff_1','bdrum3_fff_1'][i%4],l=1.2,ch=2))),.8),240),.2)
    mech=nrm(hp(rs(on(A(['L_9','I_8','N_18','L_9'][i%4],0,.25,ch=2)),.8),500)); clunk=nrm(bp(rs(on(A(['N_14','L_3','I_4','N_13'][i%4],0,.35,ch=2)),.62),140,3200))
    y=mix((crack,2.5),(snap,1.5),(body,3.5,.0004),(grit,2.5,.002),(st(sub(seed=i,f0=150+i*4,f1=46,d=.075+.008*(i%3))),-3,.001),(drum,-6,.002),(mech,-15,.018),(clunk,-13,.075+.006*(i%3)))
    y=match(y,[-7,-3.5,-4,-6,-9.5,-17]); y=sat(y/np.abs(y).max(),7); y=match(y,[-7,-3.5,-4.5,-6,-10,-18]); return fade(y[:int(.72*SR)],0,.3)
def dry(i): b=nrm(shot(*BACK[i],.35)); return fade(decay(sat(bp(rs(b,.8),90,6000),8),.09),0,.1)
@S('tailOpen','gun',4,ch=2,loop=0)
def f(i):
    b=nrm(shot(*[('K_18',1),('O_20',0),('K_21',1),('N_29',1)][i],2.6)); far=nrm(shot(*[('O_17',1),('K_18',0),('N_26',0),('O_15',1)][i],2.4))
    a=fade(stretch(rs(b[int(.045*SR):],.72),1.25),.05,.5); c=fade(rs(far[int(.05*SR):],.56),.09,.6)
    r=conv(dry(i),ir('open',11+i)); y=mix((nrm(lp(hp(a,95),4200,1)),0,.03),(nrm(lp(hp(c,70),2200,1)),-1,.05),(nrm(lp(r,1500)),-4,.06))
    return fade(comp(decay(y,1.05,.25),-26,2.2,.02,.3)[:int(3.1*SR)],.02,1.1)
@S('tailHall','gun',4,ch=2)
def f(i): y=conv(mix((dry(i),0),(dry(i+3),-5,.004)),ir('hall',31+i)); return fade(comp(shelf(hp(y,80),2500,-1,True),-24,1.8,.01,.25)[:int(3.1*SR)],.012,1.)
@S('tailTunnel','gun',4,ch=2)
def f(i):
    y=conv(dry(i),ir('tunnel',51+i)); y=peq(peq(y,148+i*6,5,2.5),310+i*9,3.5,3); d=int((.0125+.0007*i)*SR); z=y.copy(); 
    for k in range(1,9): z[d*k:]+=y[:-d*k]*(.62**k)*(-1)**k
    return fade(comp(hp(lp(z,4200,1),70),-22,2,.005,.12)[:int(1.75*SR)],.004,.6)
@S('shotgunLever','gun',5,ch=2)
def f(i):
    x=hp(C(LEV[i][0],ch=2),110); t=takes(C(LEV[i][0]),-24,.4); s=t[LEV[i][1]%len(t)]; y=nrm(x[int(s[0]*SR):int((s[0]+.78)*SR)]); y=rs(y,[.84,.88,.82,.86,.8][i]); y=comp(sat(y,5),-20,2.5,.002,.05); e=env(mono(y),441); 
    a=int(np.argmax(e[:len(e)//2])*441); b=int((len(e)//2+np.argmax(e[len(e)//2:]))*441); th=lambda k:nrm(decay(bp(rs(on(C(k)),.7),60,900),.06))
    heavy=nrm(bp(rs(on(A(['N_13','N_14'][i%2],0,.4)),.55),120,2600)); z=mix((nrm(y),0),(st(th(['3295','3296','3297'][i%3])),-7,a/SR),(st(th(['1773','1771','1775'][i%3])),-4,b/SR),(st(heavy),-8,max(0,b/SR-.05)))
    return fade(match(z,[-18,-7,-5,-5,-6,-10])[:int(.95*SR)],.002,.16)
@S('shellIn','gun',6)
def f(i):
    y=hp(on(A(['K_13','L_15','K_13','L_15','K_13','L_15'][i],i//2,.42),.12),90); y=nrm(rs(y,[.82,.86,.88,.8,.84,.9][i])); k=int(np.argmax(env(y,220))*220)/SR
    return fade(lim(mix((sat(y,4),0),(nrm(decay(bp(rs(on(C(['3295','3297'][i%2])),.95),80,700),.05)),-6,k))*.85),.002,.08)
@S('reloadStart','gun',3)
def f(i): y=nrm(rs(hp(on(A(['L_1','I_1','L_2'][i],0,.6),.1),100),[.78,.82,.8][i])); return fade(lim(mix((sat(y,5),0),(nrm(decay(bp(rs(on(C('1772')),.7),70,800),.08)),-7,.05))[:int(.55*SR)]),.002,.12)
@S('reloadEnd','gun',3)
def f(i): y=nrm(rs(hp(on(A(['L_4','I_4','I_3'][i],0,.6),.1),90),[.76,.8,.78][i])); k=int(np.argmax(env(y,220))*220)/SR; return fade(lim(mix((sat(y,6),0),(nrm(bp(rs(on(A('N_14',0,.4)),.55),110,2500)),-5,k),(nrm(decay(bp(rs(on(C('1774')),.62),55,700),.1)),-4,k))[:int(.62*SR)]),.002,.14)
@S('dryFire','gun',4)
def f(i): y=nrm(rs(hp(on(A(['L_9','I_8','N_18','N_18'][i],[0,0,0,1][i],.25)),120),[.86,.9,.84,.88][i])); return fade(lim(mix((y,0),(nrm(decay(lp(rs(y,.5),900),.03)),-8))*.9),.001,.08)
CASE=['1367','1368','1369','1370','1371','1355']
@S('shellDropStone','hits',6)
def f(i): y=nrm(on(C(CASE[i]),.1)); y=rs(y,[.52,.56,.5,.58,.54,.4][i]); return fade(lim(mix((lp(hp(y,220),6800,1),0),(nrm(decay(bp(rs(y,.6),180,900),.04)),-9))),.001,.15)[:int(.85*SR)]
@S('shellDropMud','hits',4)
def f(i): m=nrm(decay(lp(rs(on(A('0495',[2,4,5,6][i],.2)),.8),1800),.04)); y=nrm(decay(lp(hp(rs(on(C(CASE[i])),.5),300),2500),.03)); return fade(lim(mix((m,0),(y,-9))),.001,.06)[:int(.22*SR)]
@S('shellDropWater','hits',4)
def f(i): w=nrm(on(A(['1384','1534','1384','1531'][i],[2,0,6,0][i],.4))); y=nrm(decay(hp(rs(on(C(CASE[i])),.5),600),.02)); return fade(lim(mix((hp(rs(w,.9),180),0),(y,-12))),.001,.12)[:int(.42*SR)]
