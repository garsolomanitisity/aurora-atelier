"""Nose clip and bonnet with two staggered projector banks."""
from metal import *
from cell import nose,base,section,shoulder,side,handed
front='04 • Bonnet'
grille='12 • Cooling'
light='11 • Daylight'
curves=[(0,0,-2.362),(.34,.414,-2.349),(.529,.629,-2.304),(.658,.768,-2.251),(.786,.897,-2.149),(.91,.956,-2.035),(1,.971,nose)]
@lru_cache(maxsize=4096)
def loop(t):
    a,b=curve(curves,t,True)
    u,v=curve(curves,t-.0002,True);x,y=curve(curves,t+.0002,True)
    size=hypot(x-u,y-v)
    return a,b,(y-v)/size,(u-x)/size*sm(t,1,.895)
def arc(t,h,d=0):
    l=abs(t);s=sign(t)
    x,z,nx,nz=loop(l)
    depth=mix(d,-.056*(1-(h-.149)/.463)**2,sm(l,.731,1))
    return V(s*(x+nx*depth),h,z+nz*depth)
def lip(t):
    a=abs(t)
    return .441+.051*sm(a,.112,.527)+.12*sm(a,.522,1)-.016*bell(a,.088,.374)
def blade(t,v):
    u=abs(t);a=arc(t,lip(t),0)
    if u<=.455:p=base(nose,u/.455)
    else:p=shoulder(nose,(u-.455)/.545)
    p=handed(p,sign(t))
    y=mix(a.y,p.y,v)+sin(v*pi)*(.038+.037*bell(u,.125,.706))*(1-u**8)
    return V(mix(a.x,p.x,v),y,mix(a.z,p.z,v))
def pane(u,v,d=0):
    z=mix(nose,-1.019,v);f=abs(u)
    p=base(z,f);p.x*=sign(u)
    crown=.036*exp(-(f/.302)**4)+.025*bell(f,.082,.777)-.022*bell(f,.164,.481)
    p.y+=sin(pi*v)**1.184*(1-f**5)*crown+d
    return p
def lid():
    us=sym([0,.071,.166,.212,.25,.278,.296,.31,.325,.366,.438,.547,.596,.618,.633,.648,.69,.736,.781,.82,.866,.949,.979,.99])
    vs=sorted(set([.006,.014,.024,.171,.191,.2,.209,.22,.665,.678,.693,.701,.718,.977,.989,.994]+[i/23 for i in range(1,23)]))
    kw=dict(area=front,rig='bonnet')
    def top(u,v):
        f=abs(u)
        d=max(.31-f,f-.633,.2-v,v-.693)
        roll=-.007*(1-sm(d,0,.026))
        return pane(u,v,roll-.004*(1-sm(min(.99-f,v-.006,.994-v),0,.014)))
    patch('Pressed bonnet','Corsa',us,vs,top,skip=lambda u,v:.31<abs(u)<.633 and .2<v<.693,normal=Y,**kw)
    patch('Inner tray','Black',seq(16,-1.044,1.044),seq(19,-.03,1.09),
          lambda u,v:pane(u,clamp(v),-.049-.148*sm(1.-abs(u),.011,.178)*sm(min(v,1-v),.006,.132))+Z*(.894*(v-clamp(v))),area=front,rig='tray',normal=Y)
    def hem(name,U,H,depth):
        path=[(u,H[0]) for u in U]+[(U[-1],v) for v in H[1:]]+[(u,H[-1]) for u in U[-2::-1]]+[(U[0],v) for v in H[-2:0:-1]]
        band(name,'Fibre',path,[(0,),(-depth,)],lambda u,v,y:top(u,v)+Y*y,**kw)
    hem('Folded hem',us,vs,.043)
    for s in [-1,1]:
        U=sorted(u for u in us if .31<=u*s<=.633)
        H=[v for v in vs if .2<=v<=.693]
        hem('Extractor throat',U,H,.052)
        for j in range(5):
            patch('Titanium vane','Cast',U,[0,.083,.226,.792,.934,1],
                lambda u,v:pane(u,.217+.093*j+.074*v+.022*(abs(u)-.46),-.035+.034*v+.003*sin(v*pi)),
                normal=Y,**kw)
            tube('Vane chamfer','Burnished',[pane(u,.291+.093*j+.022*(abs(u)-.46),-.0012) for u in U],.0024,4,**kw)
def model():
    lid()
    us=sym([0,.056,.128,.175,.231,.303,.367,.381,.413,.45,.455,.476,.508,.54,.582,.619,.653,.693,.721,.754,.783,.813,.841,.865,.892,.917,.939,.961,.979,.994,1])
    patch('Leading crown','Corsa',us,[0,.012,.026,.052,.094,.156,.246,.365,.518,.658,.788,.928,.977,1],
        blade,area=front,normal=Y)
    def bumper(t,v):
        a=abs(t);h=mix(.147,lip(t),v)
        x=.016*bell(h,.046,.412)-.033*bell(h,.095,.286)+.009*sm(h,.26,.146)
        return arc(t,h,x*sm(v,1.,.788))
    patch('Nose return','Corsa',us,[0,.039,.108,.235,.443,.682,.826,.906,.94,.986,1],bumper,normal=-Z,area=front)
    patch('Black absorber','Intake',us[::2],4,lambda t,v:arc(t,.131+.301*v,-.102),area=grille,rig='rib')
    for s in (-1,1):
        tube('Lower bonnet break','Intake',[blade(t,.995) for t in us if t*s>.452],.0036,5,area=front)
    def duct(points,scale=1):
        poly=fillet(points,.161,4)
        cx=sum(u for u,v in poly)/len(poly);cy=sum(v for u,v in poly)/len(poly)
        def ring(t,h,m,d):
            return arc(mix(cx,t,m)*scale,mix(cy,h,m),d)
        kw=dict(area=grille,rig='frame')
        band('Intake rim','Fibre',poly,[(1,-.017),(.987,.022),(.966,.038),(.902,.031),(.848,.019)],ring,**kw)
        band('Highlight','Cast',poly,[(.974,.034),(.966,.04),(.958,.039)],ring,**kw)
        band('Pressure duct','Black',poly,[(.91,.025),(.76,.016),(.001,.014 if scale!=1 else .005)],ring,**kw)
        if scale==1:
            patch('Central radiator','Mesh',26,5,
                lambda u,v:arc((2*u-1)*mix(.369,.27,v),.185+.191*v,.021),
                normal=-Z,atlas=lambda u,v:(u*1.96,v*.69),**kw)
        else:
            patch('Air curtain','Black',9,5,lambda u,v:arc(scale*mix(.51-.088*v,.733+.015*v,u),.191+.214*v,.023),normal=-Z,**kw)
    duct([(-.447,.158),(-.302,.406),(-.15,.409),(0,.391),(.15,.409),(.302,.406),(.447,.158)])
    for s in [-1,1]:
        lamp(s)
        duct([(.392,.395),(.516,.421),(.767,.439),(.798,.296),(.735,.177),(.494,.166)],s)
        for j in range(3):
            def slat(u,v):
                t=mix(.508-.041*j,.742+.008*j,u)
                return arc(s*t,.214+.068*j+.016*u+.015*v,.036+sin(pi*v)*.009)
            patch('Inlet fin','Fibre',9,4,slat,normal=-Z,area=grille)
            tube('Intake slash','Cast',[slat(t,.581) for t in seq(9)],.003,4,area=grille)
        for i in range(2):
            patch('Canard','Fibre',8,2,lambda u,v:arc(s*(.68+.274*u),.191+.046*i+.064*u*u,.009+.059*sin(pi*u)*v),
                normal=Y,group='sport',rig='blade',area=front)
    for h,mat in [(.126,'Fibre'),(.103,'Cast')]:
        patch('Splitter',mat,us,[0,.83,.935,1],
            lambda u,v:arc(u,h-.003*sm(v,.97,1),mix(-.257,.049+.018*bell(abs(u),.238,.368),v)),normal=Y,area=front,rig='blade')
    patch('Splitter edge','Fibre',us,[0,.13,.947,1],lambda u,v:arc(u,.102+.024*v,.048+.018*bell(abs(u),.238,.368)+.006*sin(v*pi)),normal=-Z,area=front,rig='blade')
    for j,mat in enumerate(('Sport','Gold','Machined')):
        patch('Marque',mat,1,3,lambda u,v:blade(.027*(j-1)+.021*(u-.5)+.018*(v-.5),.198+.122*v)+Y*.006,
              rig='hoodbadge',normal=Y,area=front)
def lamp(s):
    kw=dict(rig='head',area=light)
    def p(u,v,d=.011):
        a=mix(.411+.111*v,.875-.013*v,u)
        b=.022+.336*u**2.08+(.248+.133*sin(pi*u))*v
        x=blade(s*a,b)
        return x+V(.295*s,.81,-.667)*d
    patch('Headlamp bowl','Optic',22,7,p,normal=V(s*.38,.91,-.823),**kw)
    for j in [0,1]:
        tube('Bezel','Rubber',[p(t,j,.012) for t in seq(22)],.007,6,**kw)
        tube('Lens return','Rubber',[p(j,t,.012) for t in seq(8)],.007,6,**kw)
    # A clear polycarbonate face follows each projector, with the lip
    # tucked under the tangential edge of the rubber bezel.
    cap=patch('Projector lens','Canopy',24,[0,.036,.094,.22,.35,.5,.65,.78,.906,.964,1],
              lambda u,v:p(u,v,.018+.031*sm(min(u*2,1.8*v,1.8-1.8*v,2-2*u),0,.23)+.007*sin(pi*u)*sin(pi*v)),
              atlas=lambda u,v:(2.5+u,v),normal=V(s*.38,.91,-.823),**kw)
    cap['lens']=1
    # Projector lenses. Silver reveals, black body and a single lit pupil.
    for i in range(3):
        t=.209+i*.25;v=.528
        def at(angle,r,d):
            return p(t+cos(angle)*r*.094,v+sin(angle)*r*.274,d)
        for m,prof in [('Cast',[(1.057,.009),(1,.02),(.919,.024)]),
                       ('Intake',[(.931,.025),(.734,.027),(.311,.024)]),
                       ('Burnished',[(.757,.027),(.656,.029)]),
                       ('Optic',[(.668,.03),(.449,.034),(.017,.037)])]:
            patch('Projector • '+m,m,seq(18,0,tau),list(range(len(prof))),lambda u,j:at(u,*prof[j]),normal=-Z,**kw)
        disk('LED pupil','Lamp' if not i else 'Alloy',lambda x,y:p(t+.04*x,v+.108*y,.038),14,**kw)
    patch('Horizon blade','Day',23,1,lambda u,v:p(.031+u*.944,.052+.077*v,.023),**kw)
    patch('Upper fibre','Day',18,1,lambda u,v:p(.199+u*.775,.891+.053*v,.024),**kw)
    patch('Turn fang','Day',1,8,lambda u,v:p(.947+.038*u,.073+.841*v,.027),**kw)
    patch('Amber edge','Marker',1,5,lambda u,v:p(.992+.021*u,.221+.478*v,.024),**kw)
