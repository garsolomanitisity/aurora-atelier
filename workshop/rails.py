"""Deformation jigs. Each layer is authored in metres along chassis coordinates.
The three displacements are independent. Nose and tail never occupy the same vertex.
Rigid pieces share fixed anchors and axes so a lens can skew without turning soft.
"""
from metal import *
from mathutils import Matrix
def anchor(r,p):
    w,h,z=p;s=sign(w);a=abs(w);rear=z>0
    if r=='head':return V(s*.737,.541,-2.121)
    if r=='tail':return V(s*.707,.726,2.172)
    if r=='nozzle':return V(s*.677,.36,2.209)
    if r=='plate':return V(0,.531,2.205)
    if r=='hoodbadge':return V(0,.526,-2.267)
    if r=='script':return V(0,.824,2.237)
    if r=='mirror':return V(s*.806,.791,-.614)
    if r=='handle':return V(s*.901,.697,.206)
    return None
@lru_cache(maxsize=150)
def rigid(r,s,j):
    end=j<2
    k=1-j*2
    m=Matrix.Identity(3)
    if not end:
        if r=='mirror':
            m=Matrix.Rotation(-s*.885,3,'Y')@Matrix.Rotation(-s*.514,3,'Z')
            return V(-s*.069,-.056,.025),m,.93
        if r=='handle':return V(-s*.11,-.018,.062),Matrix.Rotation(s*.238,3,'Y'),.65
        return V(),m,0
    bias=.16 if k==s else 1.
    # k=1 denotes the left rail, s=1 the right half in this coordinate basis.
    if r in ('plate','script','hoodbadge'):
        if r=='plate':return V(-k*.021,-.045,-.133),Matrix.Rotation(-k*.21,3,'Z')@Matrix.Rotation(k*.197,3,'Y')@Matrix.Rotation(.138,3,'X'),.56
        if r=='script':return V(-k*.008,.023,-.111),Matrix.Rotation(k*.193,3,'Y')@Matrix.Rotation(-k*.044,3,'Z'),.41
        return V(-k*.012,-.025,.142),Matrix.Rotation(-k*.163,3,'Y')@Matrix.Rotation(-k*.056,3,'Z'),.47
    if r in ('tail','head','nozzle'):
        f=1 if r=='head' else -1
        m=Matrix.Rotation(-s*f*bias*.256,3,'Y')@Matrix.Rotation(s*bias*.185,3,'Z')@Matrix.Rotation(.116*bias,3,'X')
        offset=V(-.057*s, -.053 if r=='nozzle' else .024, f*(.224 if r=='nozzle' else .253))*bias
        return offset,m,bias
    return V(),m,0
def rail(r,p,j,an):
    x,h,z=p;u=abs(x);v=abs(z);s=sign(x);f=sign(z)
    if an is not None:
        a,m,d=rigid(r,s,j);q=p-an
        return p+a+m@q-q,d
    if r in ('centre','foot','core'):return p,0
    if j==2:
        # An intrusion beam and trim move inward together. Let the lower
        # edge move farther while the upper bead stays by the glass.
        if r=='doorCard':
            t=sm(h,.783,.646)
            return p+V(-s*(.033+.093*t),-.013*t,.009*t),.22+.34*t
        if u<.435 or v>1.765:return p,0
        span=sm(u,.44,.882)*sm(v,1.586,.765)
        door=sm(h,.148,.292)*sm(h,.87,.606)
        crease=max(0,1-abs(h-.457+z*.182)/.221)
        pinch=max(0,1-abs(z-.057-h*.08)/.382)
        if r in ('sideglass','roof'):return p+V(-s*.034,-.015,.015)*(span*door),span*door*.87
        if r=='sill':
            t=.031+.082*max(0,1-abs(z-.13)/.91)
            return p+V(-s*t,-.019*(1-z),.016)*span,span
        t=(.028+door*(.057+.109*pinch+.058*crease))*span
        return p+V(-s*t,(.048*crease-.037*pinch+.012*z)*door*span,(.029+.028*crease)*door*span),span*door
    k=2*j-1
    if v<.856:return p,0
    lat=.105+.895*sm(x*k,-.562,.562)
    d=lat*sm(v,1.278,2.24)
    if r in ('bonnet','tray'):
        t=clamp((v-1.037)/1.124)
        lift=sm(t,0,.7)
        ridge=max(0,1-abs(t-.477-.142*k*x)/.293)**1.48
        arc=max(0,1-abs(t-.747+.147*k*x)/.149)
        dh=.252*ridge+.037*lift-.055*arc
        if r=='tray':dh=-.026*lift
        return p+V(-k*.043*lift,dh,.296*sm(t,.18,.93))*lat,lat*lift
    if r=='wing':
        # The end stops fold down, the central spar bends little.
        d=.14+.83*sm(k*x,-.735,.735)
        return p+V(-k*.041,.023-.184*sm(k*x,.08,.9),-.246-.023*x*x)*d,d*.67
    if r=='deck':
        t=sm(v,1.24,2.22)
        kink=max(0,1-abs(z-1.887+k*x*.21)/.177)
        return p+V(-k*.032*t,.099*kink+.045*t,-.224*t)*lat,.88*lat*t
    if r in ('sill','sideglass','roof'):return p,0
    if r=='blade':
        t=sm(v,1.33,2.22)*lat
        kink=max(0,1-abs(x-k*.407)/.261)
        return p+V(-s*.045,.121*kink-.089*u,-f*.256)*t,t
    # Two hard folds travel across the pressed bumper and turn into the wheel lip.
    t=sm(v,1.35,2.236)*lat
    crease=max(0,1-abs(h-.39-.126*u+.11*(v-2.))/ .121)
    shoulder=max(0,1-abs(v-1.722-.226*(h-.441)+.209*(1-u))/.169)
    buckle=sm(h,.56,.82)*sm(h,1.146,.88)
    dz=(.268+.065*crease+.038*sm(u,.36,.82)-.032*buckle)*t
    dx=-s*(.076+.072*crease)*t*u
    dy=(-.044+.093*buckle+.071*crease)*t
    dy+=.115*shoulder*buckle*lat*sm(u,.418,.887)
    if r=='rib':return p+V(dx*.46,dy*.37,-f*dz*.83),t*.59
    return p+V(dx,dy,-f*dz),max(t,d,lat*shoulder*buckle*.72)
def keys(o):
    r=o['rail']
    if r in ('centre','foot','core'):return
    me=o.data;pts=[game(v.co) for v in me.vertices];centres=[anchor(r,p) for p in pts]
    for j,name in enumerate(['Near left','Near right','Door']):
        data=[];wear=[]
        for p,an in zip(pts,centres):
            q,d=rail(r,p,j,an)
            data.extend(blend(q));wear.append(d)
        if not max(wear):continue
        if me.shape_keys is None:o.shape_key_add(name='Basis')
        sk=o.shape_key_add(name=name,from_mix=False)
        sk.data.foreach_set('co',data)
        me.attributes.new('Abrasion '+str(j),'FLOAT','POINT').data.foreach_set('value',wear)
