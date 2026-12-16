"""Continuous sill, fender rails and glazed cell. All edge samples in metres."""
from metal import *
from tail import joint,across,lip
nose=-1.913
# Station, width, inner return, belt, ridge, swage, roof edge, glazed height
rows=[
(nose,.971,.552,.642,.712,.612,.55,.642),
(-1.766,1.008,.572,.682,.785,.679,.56,.682),
(-1.431,1.028,.633,.715,.848,.776,.61,.715),
(-1.169,1.001,.726,.737,.827,.755,.69,.737),
(-1.019,.979,.79,.754,.801,.723,.727,.755),
(-.754,.95,.823,.755,.775,.697,.709,.902),
(-.492,.932,.823,.761,.778,.692,.654,1.064),
(-.164,.923,.816,.781,.801,.724,.597,1.208),
(.064,.923,.804,.799,.821,.747,.59,1.249),
(.32,.938,.8,.821,.853,.769,.587,1.254),
(.59,.972,.788,.844,.896,.804,.574,1.224),
(.866,1.024,.774,.876,.934,.836,.549,1.161),
(1.157,1.057,.758,.907,.969,.863,.51,1.079),
(1.411,1.064,.738,.931,.988,.883,.486,1.014),
(1.703,1.034,.717,.939,.974,.867,.473,.952),
(joint,.987,.701,across(.701/.987),.957,.882,.457,across(.457/.987))]
@lru_cache(maxsize=11000)
def section(z):return curve(rows,z,True)
def arch(z):
    d=min(abs(z+1.398),abs(z-1.395))
    if d>.39:return .149
    return .343+sqrt(max(0,.39**2-d*d))
def side(z,v):
    w,b,y,r,h,_,_=section(z)
    lo=arch(z)
    h=max(lo+.021,h)
    h=mix(lo,h,v)
    f=(1-v)
    # Twin convex reflections lead into the deep negative relief of the door.
    cut=.031*bell(z,.91,-.074)+.106*bell(z,.44,.559)
    dent=cut*sm(v,1,.64)*sm(v,-.04,.308)
    x=w-.065*f**1.68-dent-.028*bell(v,.152,.298)*bell(z,.817,.084)
    flare=sm(abs(z),.857,1.198)
    x+=flare*f**3*.067+(.017*bell(v,.14,.888)-.012*bell(v,.22,.611))*sm(v,1,.792)
    if lo>.2:
        x=w-.009*sin(v*pi)+.009*f**2
    if z>1.72:
        k=sm(z,1.744,joint)
        x=mix(x,.997+lip(h),k)
    if z< -1.742:x=mix(x,.971-.056*(1-v)**2,sm(z,-1.742,nose))
    return V(x,h,z)
def shoulder(z,u):
    w,b,y,r,h,_,_=section(z)
    end=side(z,1)
    k=sm(z,1.686,joint)
    x=mix(b,end.x,sin(pi*.5*u));a=sm(abs(z),.832,1.28)
    # Radius of the high point varies along the wheel arches.
    by=curve([(0,y),(.18,y+.143*(r-y)),(.394,r-.012),(.54,r),(.742,r-.188*(r-end.y)),(.912,r-.56*(r-end.y)),(1,end.y)],u,True)[0]
    if z>1.686:by=mix(by,across(x/.987),k)
    return V(x,by,z)
def handed(p,s):
    return V(p[0]*s,p[1],p[2])
def upright(z,h):
    return side(z,clamp((h-arch(z))/(section(z)[4]-arch(z))))
def base(z,u):
    w,b,y,r,h,_,_=section(z)
    return V(b*u,y-.014*(1-u*u)+.021*(1-u)**2,z)
def stations():
    zs=set([r[0] for r in rows]+[-1.012,-1.003,-.989,-.891,-.833,-.79,-.743,-.677,-.599,-.544,-.383,-.312,-.217,-.121,-.045,0,.121,.225,.281,.363,.417,.472,.527,.65,.745,.805,.891,.928,.965,.997,1.001])
    for z in [-1.398,1.395]:
        for i in range(25):zs.add(z+.389999*cos(pi*i/24))
        zs.update((z-.39002,z+.39002))
    zs.update([i for i in seq(35,nose,joint) if not any(abs(i-z)<.042 for z in zs)])
    return sorted(zs)
def model():
    zs=stations()
    for s in [-1,1]:
        def sh(z,v):return handed(shoulder(z,v),s)
        def sd(z,v):return handed(side(z,v),s)
        flank='02 • Haunches'
        patch('Upper fender rail','Corsa',zs,[0,.061,.173,.273,.388,.48,.53,.58,.665,.728,.795,.853,.911,.956,.982,1],
              sh,area=flank,normal=V(s*.33,1,0))
        patch('Rocker to swage','Corsa',zs,[0,.019,.047,.111,.181,.26,.357,.437,.545,.641,.748,.838,.89,.941,.974,1],
            sd,area=flank,normal=X*s,shade=lambda p:.71+.29*sm(p.y,.128,.46))
        # Vertical return, lips and inner fenders follow the exact same knots as the skin.
        for hub in [-1.398,1.395]:
            stations0=[z for z in zs if abs(z-hub)<.39004]
            def edge(z,v):
                a=sd(z,0)
                return V(a.x+s*(.004*sin(v*pi)-.016*v),a.y-.009*v,z+(hub-z)*.016*v)
            patch('Rolled wheel lip','Corsa',stations0,[0,.34,.671,1],edge,normal=X*s,area=flank)
            patch('Inner arch','Intake',stations0,[0,.121,.344,.675,1],
                lambda z,v:edge(z,1).lerp(V(s*.634,arch(z)-.028-.091*sm(hub,1,-1),z),v),area=flank,rig='rib')
            patch('Wheel house','Black',stations0,1,lambda z,v:V(s*.634,.128+(arch(z)-.157-.091*sm(hub,1,-1))*v,z),
                area=flank,rig='core')
            for i in [-1,1]:
                tube('Wishbone','Cast',[(s*.356,.183,hub+i*.171),(s*.819,.277,hub)],.022,7,area=flank,rig='foot')
        features(s,sd,sh)
        greenhouse(s,sh)
        mirror(s)
    core()
    motor()
    compartment()
def features(s,sd,sh):
    area='03 • Doors'
    door=dict(area=area,rig='frame')
    # Double-rolled door seams.
    ends=[]
    for i in [-1,1]:
        a=[]
        for t in seq(22):
            z=(-.852+.066*t-.062*sin(t*pi)) if i<0 else .251+.161*t-.077*sin(t*pi)
            a.append(sd(z,t)+V(s*.0009,0,0))
        for u in seq(13,.98,0):a.append(sh(z,u)+V(s*.001,.001))
        tube('Shut line','Black',a,.0045,5,**door)
        ends.append(a[0])
    # Recessed grip.
    def grip(u,v):
        p=sd(.168+.177*u,.828+.071*v)
        return p+V(s*.0038,0,0)
    patch('Handle recess','Black',8,3,grip,area=area,rig='handle',normal=X*s)
    tube('Door grip','Cast',[grip(t,.65)+X*s*.006 for t in seq(5,.087,.913)],.009,7,area=area,rig='handle')
    # Functional intake channel on an acute diagonal, below the flying upper shoulder.
    rail=fillet([(.354,.159),(.847,.116),(.914,.891),(.557,.744)],(.198,.111,.133,.16),4)
    def duct(z,v,scale,d):
        a=sd(mix(.68,z,scale),mix(.499,v,scale))
        a.x+=s*(.006+d+sm(v,.16,.786)*.012)
        return a
    band('Intake return','Fibre',rail,[(1,-.001),(.965,.018),(.945,.028),(.899,.024),(.862,.012)],duct,**door)
    def opening(u,v,d=0):
        return duct(mix(.393+.17*v,.834+.063*v,u),mix(.178-.046*u,.73+.141*u,v),1,d)
    patch('Black intake','Black',11,8,opening,normal=X*s,**door)
    for i in range(3):
        patch('Turning vane','Cast',4,7,lambda u,v:opening(.39+i*.179-.049*v+.084*u,.061+.873*v,.002+sin(pi*u)*.014),normal=X*s,**door)
    # Lower kick and independent carbon sill.
    def rocker(z,t):
        out=sd(z,.022)
        w,y=spline([(-.026,.162),(.038,.145),(.087,.126),(.09,.114),(.083,.093),(-.049,.102)],t,True)
        out.x+=s*(w+.027*sm(z,-.087,.619))
        out.y=y+.043*sm(z,.254,1.)*t*(1-t)*4
        return out
    patch('Sill','Fibre',seq(28,-1.002,.998),[0,.1,.21,.35,.42,.57,.66,.773,.86,1],rocker,
          normal=X*s,area=area,rig='sill')
    tube('Rocker accent','Burnished',[rocker(z,.39) for z in seq(24,-.99,.97)],.004,area=area,rig='sill')
    for i in range(3):
        a=.58+i*.081
        patch('Ground vane','Fibre',3,3,
            lambda u,v:rocker(a+.091*u+.111*v,.48)+V(s*(.02*u-.087*v),v*(.06+i*.039),0),
            group='sport',area=area,rig='sill')
    # Fender gills and sprint plate.
    for j in range(3):
        def slit(u,v):
            z=-.983+.022*u+.045*j+.043*(1-v)
            return sd(z,.476+.33*v)+X*s*.002
        patch('Front gill','Intake',1,6,slit,**door)
        tube('Gill chamfer','Cast',[slit(1,v) for v in seq(7)],.003,5,**door)

def canopy(z,u):
    w,b,y,r,h,rw,height=section(z)
    H=max(0,height-y)
    crown=.041*sm(H,.013,.31)
    p=V(rw*u,height+crown*(.48-.73*u*u-.55*u**8),z)
    if z<-.90:
        # Join the cowl to the top of the front lid.
        p=p.lerp(base(-1.019,u),sm(z,-.901,-1.019))
        p.z=z
    if z>1.681:p.y=mix(p.y,across(p.x/.987),sm(z,1.681,joint))
    return p
def quarter(z,v):
    w,b,y,r,h,rw,height=section(z)
    a=V(b,y,z);b=canopy(z,1)
    p=mix(a,b,v);lift=sm(height-y,.012,.312)
    p.x+=sin(pi*v)*.035*lift;p.y+=sin(pi*v)*.035*lift
    if z>1.576:
        p.y=mix(p.y,across(p.x/.987),sm(z,1.576,joint))
    if z<-.88:
        p.y=mix(p.y,base(z,clamp(p.x/section(z)[1])).y,sm(z,-.88,-1.019))
    return p
def greenhouse(s,sh):
    area='01 • Cell';frame=dict(area=area,rig='roof')
    def surface(z,v):return handed(quarter(z,v),s)
    def lid(z,u):return handed(canopy(z,u),s)
    topU=[0,.162,.344,.51,.654,.795,.881,.94,.973,1]
    for a,b,mat,rig,n in [
        (-1.019,-.949,'Corsa','frame',3),
        (-.949,-.919,'Rubber','roof',2),
        (-.919,-.148,'Canopy','roof',13),
        (-.148,-.129,'Black','roof',1),
        (-.129,.537,'Corsa','roof',13),
        (.537,.578,'Fibre','deck',1),
        (.578,.747,'Optic','deck',3),
        (.747,1.714,'Canopy','deck',12),
        (1.714,1.736,'Black','deck',1),
        (1.736,joint,'Corsa','deck',6)]:
        panel=patch('Upper cell / '+mat,mat,seq(n,a,b),topU,lid,rig=rig,area=area,normal=Y)
        if a==.747:panel['hinge']=True
    # Separate A-pillar, side window, split quarter and rear flying buttress.
    def window(u,v):
        front=-.781+.635*v**1.53
        back=.913-.441*v**1.44
        return surface(mix(front,back,u),v)
    H=[0,.015,.052,.113,.172,.25,.353,.462,.577,.686,.79,.881,.93,.971,.994,1]
    for rng,mat in [((0,.016),'Black'),((.016,.682),'Canopy'),((.682,.718),'Fibre'),((.718,.979),'Canopy'),((.979,1),'Rubber')]:
        patch('Side glazing • '+mat,mat,seq(12 if mat=='Canopy' else 1,*rng),H,window,rig='sideglass',normal=X*s,area=area)
    for v in (0,1):
        tube('Glass seal','Black',[window(t,v) for t in seq(20)],.009,**frame)
    tube('Bright line','Burnished',[window(t,0)+Y*.006 for t in seq(26)],.004,**frame)
    patch('Windscreen pillar','Corsa',6,H,
        lambda u,v:surface(mix(-1.019,-.781+.635*v**1.53,u),v),normal=X*s,**frame)
    patch('Flying buttress','Corsa',18,H,
        lambda u,v:surface(mix(.913-.441*v**1.44,joint,u),v),normal=V(s,.67,.031),area=area,rig='deck')
    tube('Roof drip rail','Rubber',[lid(z,1) for z in seq(25,-.961,.55)],.009,**frame)
    tube('Engine cover trim','Fibre',[lid(z,1) for z in seq(21,.55,1.77)],.016,area=area,rig='deck')
    # Swept cooling openings with rolled leading edges.
    for j in range(6):
        z=1.021+.102*j
        def gill(u,v):
            return surface(z+.052*v+.137*u,.096+.753*u)+Y*(.009+.014*sin(v*pi))
        patch('Engine outlet','Intake',6,[0,.074,.16,.65,.926,1],gill,normal=Y,area=area,rig='deck')
        tube('Sail inlet • chamfer','Cast',[gill(t,.213) for t in seq(6)],.0033,5,area=area,rig='deck')
def mirror(s):
    kw=dict(area='03 • Doors',rig='mirror')
    tube('Forged stalk','Fibre',[(s*.789,.781,-.603),(s*.871,.786,-.59),(s*.989,.866,-.559)],lambda v:.032-.016*sin(pi*v),9,**kw)
    path=[(cos(a),sin(a)) for a in seq(24,0,tau)[:-1]]
    def place(x,y,r,z):
        return V(s*(1.032+.133*x*r-.012*y),.862+.056*y*r+.013*x,-.565+z+.032*x)
    band('Mirror','Corsa',path,[(.04,-.101),(.36,-.092),(.79,-.055),(.96,-.009),(1,.015),(1,.058)],place,**kw)
    band('Mirror rim','Rubber',path,[(1.01,.041),(1.015,.063),(.921,.067),(.912,.06)],place,**kw)
    disk('Rear view','Alloy',lambda x,y:place(x,y,.936,.062),24,**kw)
    tube('Side repeater','Day',[place(cos(a),sin(a),1.011,.036) for a in seq(6,-.31,.25)],.0033,5,**kw)
def core():
    area='09 • Structure'
    block('Tub','Intake',(0,.251,-.051),(1.122,.236,3.76),area=area,rig='core')
    block('Cabin sill','Black',(0,.438,0),(1.098,.437,1.985),area=area,rig='core')
    for i in range(-3,4):
        block('Floor stringer','Cast',(i*.191,.131,.012),(.022,.018,3.076),area=area,rig='core')
    for s in (-1,1):
        patch('Undertray','Fibre',seq(23,-1.71,1.715),2,lambda z,v:V(s*(.486+.387*v),.124+.027*v*v,z),area=area,rig='core')
        for j in range(5):
            tube('Lower arm','Cast',[(s*.57,.121,-1.31+j*.589),(s*.806,.128,-1.108+j*.589)],.014,6,area=area,rig='core')
def motor():
    area='10 • Power unit'
    kw=dict(area=area,rig='core')
    block('Engine bed','Black',(0,.693,1.255),(1.291,.313,1.08),**kw)
    block('Plenum','Fibre',(0,.891,1.219),(.246,.105,.797),angle=.114,**kw)
    for s in (-1,1):
        block('Cam cover','Sport',(s*.302,.899,1.177),(.221,.093,.746),angle=.15,**kw)
        for i in range(5):
            z=.903+i*.129
            tube('Intake trumpet','Alloy',[(s*.061,.969-(z-1)*.158,z),(s*.135,.998-(z-1)*.158,z+.022),
                (s*.207,.96-(z-1)*.158,z+.046),(s*.242,.912-(z-1)*.158,z+.047)],.037,9,**{**kw,'group':'body' if i<4 else 'sport'})
        for i in range(3):
            tube('Cooling rib','Machined',[(s*(.284+.039*i),1.004,.828),(s*(.284+.039*i),.898,1.543)],.005,6,**kw)
    # Bevelled manifold spine. Recessed crest faces the tail of the car.
    path=fillet([(-1,-1),(1,-1),(1,1),(-1,1)],(.16,.16,.24,.24),3)
    def centre(x,z,r,d):
        q=1.171+z*.343*r
        return V(x*.084*r,.985+d-.117*(q-.901),q)
    band('Plenum fairing','Fibre',path,[(1,-.052),(1,.002),(.918,.016),(.14,.017),(.001,.017)],centre,normal=Y,**kw)
    def plate(x,z,h=.002):return V(x,1.002+h-.117*(z-.901),z)
    for k,mat in enumerate(('Sport','Gold','Machined')):
        x=(k-1)*.031
        patch('Three rays',mat,1,1,lambda u,v:plate(x+.025*(u-.5)-.021*(v-.5),1.061+.057*v,.009),normal=Y,**kw)
    # Original engraved logotype. Each stroke has a physical rim.
    letters={'A':[(0,1),(.35,0),(.66,0),(1,1),(.777,.62),(.19,.62)],
      'U':[(0,0),(0,.72),(.186,.996),(.81,.996),(1,.72),(1,0)],
      'R':[(0,1),(0,0),(.81,0),(.989,.177),(.989,.431),(.78,.575),(.075,.575),(.558,.575),(1,1)],
      'O':[(.15,0),(.86,0),(1,.16),(1,.84),(.86,1),(.15,1),(0,.84),(0,.16),(.15,0)]}
    for i,c in enumerate('AURORA'):
        tube('Power unit • '+c,'Machined',[plate(.02125*(i-2.5)+(x-.5)*.0151,1.154+y*.021,.006) for x,y in letters[c]],.00152,4,**kw)
    for s in (-1,1):
        block('Seam','Bronze',(s*.075,.963,1.185),(.004,.008,.577),angle=.117,**kw)
        for i in range(5):
            z=.948+.129*i
            base=V(s*.232,.937-(z-.948)*.158,z-.003)
            tip=base+V(-s*.03,.043,-.004)
            tube('Bell mouth','Cast',[base,tip],.043,10,**{**kw,'group':'body' if i<4 else 'sport'})
            tube('Lock band','Gold',[base+(tip-base)*.42,base+(tip-base)*.51],.044,9,**{**kw,'group':'body' if i<4 else 'sport'})
        for z in (.839,1.492):
            h=1.005-(z-.839)*.148
            p=V(.357*s,h,z)
            tube('Service plug','Cast',[p-Y*.029,p],.041,16,**kw)
            tube('Plug ring','Gold',[p,p+Y*.006],.032,14,**kw)
            tube('Drive hex','Black',[p+Y*.006,p+Y*.009],.02,6,**kw)
        for i in range(3):
            x=.444+.024*i
            path=[(s*(x-.02),.931,.797),(s*x,.972,.886),(s*(x-.028),.951,1.221),(s*(x-.037),.907,1.467),(s*(x-.083),.879,1.578)]
            tube('Braided hose','Matte' if i!=1 else 'Copper',path,.011,7,**kw)
    for i in range(2):
        s=1 if i else -1
        a=V(s*.432,.955,1.561)
        b=V(s*.371,1.029,.826)
        tube('Cross brace','Fibre',[a,b],.019,10,**kw)
        for f in [.04,.067,.911]:
            tube('Brace ferrule','Bronze',[a.lerp(b,f),a.lerp(b,f+.013)],.02,8,**kw)

def compartment():
    area='10 • Power unit';kw=dict(area=area,rig='core')
    # A second perimeter on the fixed deck closes the well with the cover raised.
    for s in [-1,1]:
        def edge(z):return handed(canopy(z,.979),s)
        def bed(z,v):
            p=edge(z);p.x-=s*.033*v;p.y-=.008+(p.y-.833)*v
            return p
        patch('Hand laid carbon well','Fibre',seq(16,.729,1.739),[0,.098,.156,.772,1],bed,normal=-X*s,**kw)
        tube('Weatherstrip','Rubber',[bed(z,0) for z in seq(18,.736,1.728)],.013,7,**kw)
        moving=tube('Hatch frame','Fibre',[edge(z) for z in seq(18,.747,1.714)],.018,7,area=area,rig='deck')
        moving['hinge']=True
        tube('Steel hoop','Burnished',[(s*.41,.851,1.631),(s*.432,.914,1.52),(s*.443,1.027,.813)],.021,9,**kw)
        tube('Intake spine','Cast',[(s*.373,.934,1.51),(s*.411,.93,1.057),(s*.332,.996,.805)],.024,8,**kw)
        for i in range(6):
            z=.893+i*.114
            block('Fin','Burnished',(s*.291,.987-(z-.893)*.152,z),(.173,.012,.009),angle=.15,**kw)
            for x in (.247,.377):
                a=V(s*x,.994-(z-.893)*.155,z)
                tube('Socket head','Alloy',[a,a+Y*.009],.012,6,**kw)
        block('Fuel gallery','Cast',(s*.182,.915,1.209),(.046,.038,.737),angle=.119,**kw)
        tube('Redline','Sport',[(s*.118,1.005,.793),(s*.118,.939,1.479)],.006,5,**kw)
        for i in range(4):
            x=s*(.264+i*.032)
            path=[(x,.89,1.563),(x,.919,1.582),(x-s*.019,.912,1.638),(x-s*.051,.869,1.674)]
            tube('Loom','Rubber',path,.0125,5,**kw)
        for z in [.747,1.714]:
            path=[handed(canopy(z,t),s) for t in seq(8)]
            tube('Hatch bow','Fibre',path,.017,7,area=area,rig='deck')['hinge']=True
            tube('Lock seal','Black',[p-Y*.017 for p in path],.012,5,**kw)
    for z in [.743,1.724]:
        patch('Rear bulkhead','Matte',seq(12,-1,1),2,
            lambda u,v:V(u*section(z)[5],mix(.804,canopy(z,abs(u)).y-.009,v),z),**kw)
    for s in [-1,1]:
        tube('Latch','Machined',[(s*.258,.93,1.68),(s*.291,.93,1.68)],.009,6,**kw)
    for i in range(-3,4):
        x=i*.024
        tube('Plenum fin','Burnished',[(x,.968,1.251),(x,.936,1.522)],.0046,5,**kw)
    # Airbox jumpers and a heat-shielded front manifold under the hinged cover.
    for j in range(6):
        z=.821+.026*j
        tube('Plenum • rib','Cast',[(-.079,1.013-(z-.821)*.119,z),(.079,1.013-(z-.821)*.119,z)],.0085,5,**kw)
