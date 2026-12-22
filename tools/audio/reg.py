R={}
def S(name,pack,n,ch=1,loop=0,bed=False):
    def d(f): R[name]=dict(f=f,pack=pack,n=n,ch=ch,loop=loop,bed=bed); return f
    return d
