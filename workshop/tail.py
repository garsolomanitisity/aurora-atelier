"""Rounded rear clip • integral floating sail, light tunnels and impact beam."""
from metal import *
joint=1.886
path=[
 (0.,0.,2.253),(.25,.343,2.246),(.47,.651,2.221),(.59,.802,2.194),
 (.685,.887,2.144),(.79,.955,2.061),(.889,.988,1.981),(1.,.997,joint)]
def bulge(h):
    return .023*bell(h,.087,.521)-.057*sm(h,.441,.16)-.016*bell(h,.071,.724)-.01*sm(h,.824,.922)
def lip(h):return mix(.96*bulge(h),-.01,sm(h,.79,.882))
@lru_cache(maxsize=1024)
def corner(q):
    x,z=curve(path,q,True)
    a,b=curve(path,q-.00021,True)
    c,d=curve(path,q+.00021,True)
    nx,nz=b-d,c-a;k=hypot(nx,nz) or 1
    return x,z,nx/k,nz/k*sm(q,1.,.896)
def point(t,h,d=0):
    x,z,nx,nz=corner(abs(t));s=sign(t)
    curveSide=sm(abs(t),.53,.99);mid=sm(abs(t),.12,.638)
    offset=mix(d,lip(h),curveSide)
    y=h+mid*(.032*sm(h,.324,.609)-.022*sm(h,.781,.909))*(1-curveSide)-.016*mid*sm(h,.47,.245)*(1-curveSide)
    return V(s*(x+nx*offset),y,z+nz*offset)
def top(t):
    p=point(t,.921,-.028)
    p.y+=.012*bell(abs(t),.143,.612)-.039*sm(abs(t),.655,1)
    return p
def across(x):return .921-.013*x*x+.044*bell(x,.134,.788)-.02954*sm(x,.844,1)
def model():
    boot='05 • Raised tail';fas='06 • Rear clip';lamps='07 • Prism optics'
    floor='08 • Ground effect'
    U=sym([0,.043,.102,.168,.197,.208,.228,.258,.292,.335,.388,.433,.487,.524,.559,.589,.614,.634,.656,.679,.698,.73,.769,.79,.825,.865,.90,.928,.96,1])
    def ribbon(name,mat,rows,rig='frame',u=U,area=fas,N=None,**kw):
        def pt(t,v):
            y,z=spline(rows,v,True)
            p=point(t,y,z)
            if rig=='rib':p.x*=1-.109*sm(abs(t),.445,.975)
            elif name in ('Lamp carrier','Brushed surround'):p.x*=1-.086*sm(abs(t),.703,.922)
            return p
        return patch(name,mat,u,N or len(rows)-1,pt,normal=lambda p:V(p.x*.48,.1,1),rig=rig,area=area,**kw)
    # Full-depth return at the waist. A shadowed pocket under the upper skin remains when hit.
    ribbon('Rear inner structure','Intake',[(.135,-.187),(.343,-.146),(.546,-.124),(.762,-.115),(.899,-.139)],'rib')
    ribbon('Lamp carrier','Optic',[(.619,-.039),(.657,-.026),(.726,-.029),(.792,-.028),(.817,-.036)])
    ribbon('Brushed surround','Burnished',[(.624,-.025),(.629,-.012),(.633,-.013)])
    # Scalloped rear bumper. Tapers around each exhaust pocket.
    belt=[(.402,-.048),(.425,-.037),(.442,-.011),(.469,.013),(.514,.032),(.552,.037),(.592,.013),(.612,-.013),(.627,-.02)]
    def apron(t,v):
        h,d=spline(belt,v,True);u=abs(t)
        cut=bell(u,.125,.465)
        p=point(t,h,d+.016*cut-.048*sm(u,.262,.192)*sm(h,.403,.467))
        p.y+=(.097*cut+.018*sm(u,.10,.318))*sm(v,1,.085)
        return p
    patch('Waisted impact cover','Corsa',U,14,apron,area=fas,normal=Z,
          shade=lambda p:.73+.27*sm(p.y,.44,.59))
    for s in (-1,1):
        # Painted quarter wraps across the return and tapers into the lamp channel.
        def returnPanel(u,v):
            t=mix(.759+.051*sin(v*pi),1,u)
            p=point(s*t,.147+.735*v)
            p+=V(s*.009,0,.002)*(1-u)
            return p
        patch('End cap','Corsa',10,18,returnPanel,area=fas,normal=X*s)
        tube('Quarter break','Rubber',[point(s,.146+t*.738)+X*s*.0025 for t in seq(19)],.0037,5,area=fas)
    # The dark perimeter vent sits between two true depth layers of the rear clip.
    ribbon('Rear breathing screen','Mesh',[(.201,-.115),(.324,-.111),(.502,-.122)],'rib',area=floor,atlas=lambda u,v:(u*2.17+.73,v*1.76))
    for s in (-1,1):
        def bumper(t,v):
            a=abs(t);low=.17+.224*sm(a,.71,.91)*.012
            h=mix(low,.51,v)
            return point(s*a,h,-.017+.047*sin(v*pi)**.71)
        patch('Quarter wrap','Corsa',[.606,.618,.633,.659,.702,.751,.832,.9,.964,1],8,
            lambda t,v:bumper(t+.049*(1-v),v) if t<.92 else bumper(t,v),area=fas,normal=V(s,0,.61))
        # Narrow vertical return at the inner edge.
        patch('Quarter inner return','Fibre',8,[0,1],lambda u,v:bumper(.606+.049*(1-u),u)-V(.037*s,0,.065)*v,area=fas)
        # Narrow luminous rear reflector.
        patch('Side reflector','Stop',6,1,lambda u,v:bumper(.683+.067*u,.451+.053*v)+V(.006*s,0,.008),area=lamps)
    # Deck lid and trailing lip. No flat box at the panel break.
    def cap(t,v):
        a=point(t,.804,-.052);p=top(t)
        h,d=spline([(.802,-.058),(.808,-.021),(.824,.006),(.855,.015),(.89,.014),(.911,-.002),(.921,-.028)],v,True)
        out=point(t,h,d)
        return out+(p-point(t,.921,-.028))*sm(v,.48,1)
    patch('Raised tailgate','Corsa',U,11,cap,normal=Z,area=boot,rig='deck')
    for s in (-1,1):
        # Radial crown patch with C1-shaped rails. Inner edge carries the engine window.
        def crown(u,v):
            a=top(s*u)
            x=.987*u
            b=V(s*x,across(u),joint)
            p=mix(b,a,v)
            p.y+=sin(pi*v)*(.009+.013*bell(u,.18,.68))
            return p
        patch('Sail return','Corsa',[v for v in U if v>=0],7,crown,area=boot,rig='deck',normal=Y)
    ribbon('Gurney line','Fibre',[(.921,-.029),(.929,-.017),(.93,.001),(.933,.006)],'deck',u=seq(37,-.626,.626),area=boot)
    # Recessed registration, solid frame and number face move as one rigid island.
    block('Licence seat','Rubber',(0,.526,2.244),(.592,.164,.051),rig='plate',area=fas)
    block('Tag frame','Cast',(0,.529,2.272),(.54,.137,.016),rig='plate',area=fas)
    patch('Registration','Tag',1,1,lambda u,v:V((u-.5)*.515,.472+.115*v,2.282),rig='plate',area=fas,
        normal=Z,atlas=lambda u,v:(u,v))
    for s in (-1,1):
        block('Licence diode','Day',(.166*s,.597,2.282),(.068,.004,.007),rig='plate',area=fas)
        # A line of ten physical red heat vanes under the fin.
    for j in range(-5,6):
        block('Fog diffuser','Stop',(.018*j,.282,2.212),(.011,.031,.008),rig='blade',area=floor)
    rearLights(lamps)
    diffuser(floor)
    airbrake(boot)

def rearLights(area):
    # Paired, recessed, broken-ring optics. Red LEDs sit under the nickel-cut bevel.
    tail=dict(area=area,rig='tail')
    def coord(s,x,y,d):return point(s*x,y,d)
    for s in (-1,1):
        for j in (0,1):
            cx=.4+.137*j;cy=.705+.009*j
            a=.066 if j==0 else .062;b=.063-j*.006
            def light(angle,r,depth):
                u,v=cos(angle),sin(angle)
                t=cx+a*r*copysign(abs(u)**.72,u)+.012*v*r
                return coord(s,t,cy+b*r*copysign(abs(v)**.79,v),depth)
            def ring(name,mat,prof,begin=0,end=tau,n=28):
                patch(name,mat,seq(n,begin,end),list(range(len(prof))),lambda k,v:light(k,*prof[v]),**tail,normal=Z,
                      atlas=(lambda u,v:((u-begin)/(end-begin),v*.17)) if mat=='Rear' else None)
            ring('Lamp socket','Intake',[(1.13,-.035),(1.092,.003),(1.06,.012),(.77,.01)])
            ring('Glass rim','Ruby',[(1.053,.009),(.999,.017),(.922,.02),(.773,.016)])
            ring('Prism ring','Rear',[(.968,.017),(.935,.022),(.791,.022),(.745,.012)],.12,6.168)
            ring('Recessed bezel','Burnished',[(.714,.014),(.669,.012),(.566,-.009)])
            ring('Brake core','Stop',[(.575,-.01),(.412,-.003),(.296,-.006)],n=20)
            disk('Central barrel','Reverse' if j==0 else 'Optic',lambda x,y:coord(s,cx+x*a*.37,cy+y*b*.359,-.011),16,normal=Z,**tail)
        # The continuous light guide has a bevel and a thin second filament.
        for dz,mat,h,t in [(0,'Ruby',.023,0),(.006,'Rear',.009,0),(.009,'Stop',.004,-.024)]:
            patch('Spine / '+mat,mat,14,1,
              lambda u,v:coord(s,.018+.311*u,.712+.014*u+.014*sin(u*pi)+t+h*(v-.5),.006+dz),
              **dict(area=area,rig='frame'),normal=Z,atlas=lambda u,v:(u,v))
        patch('Outboard turn blade','Rear',16,1,
            lambda u,v:coord(s,.605+.152*u,.734+.028*u+.013*(v-.5)*(1-u*.53),.005),normal=Z,**tail)
        for j in range(7):
            t=.343+.0358*j
            patch('Upper micro prism','Stop',1,1,lambda u,v:coord(s,t+.028*u,.782+.011*v+.002*j,.006),**tail)
def diffuser(area):
    floor=dict(area=area,rig='blade')
    def base(x,v):
        u=abs(x)
        return V(x,.112+.082*sm(u,.82,.26)+.054*v+.017*bell(u,.051,.466),
            1.593+(.736-.19*u*u-.116*u**6)*v)
    patch('Venturi plane','Fibre',seq(32,-.962,.962),[0,.65,.893,.969,.992,1],base,normal=Y,**floor)
    patch('Lower lip','Cast',seq(48,-.962,.962),[0,.23,.76,1],
        lambda u,v:base(u,1)+V(0,-.024*v,.009*sin(v*pi)),normal=Z,**floor)
    patch('Return flange','Fibre',seq(48,-.962,.962),1,
        lambda u,v:base(u,1)+V(0,-.024,-.098*v),normal=-Y,**floor)
    for i in [-4,-3,-2,-1,1,2,3,4]:
        x=[0,.073,.224,.397,.833][abs(i)]*sign(i)
        def fin(u,v,flip=0):
            y=base(x,.334+.664*u)
            y.x+=.021*sign(x)*u+.006*flip
            y.y=mix(y.y+.008,.079+.044*sm(u,.816,1),v)
            y.z-=.056*v*u
            return y
        for s in [-1,1]:
            patch('Venturi strake','Fibre',6,1,lambda u,v:fin(u,v,s),**floor)
        patch('Fin tip','Burnished',1,1,lambda u,v:fin(1,v,2*u-1),**floor)
        patch('Strake cap','Cast',6,1,lambda u,v:fin(u,1,2*v-1),**floor)
    for s in [-1,1]:
        # Angle-cut titanium exits with two visible barrels each.
        pts=fillet([(-1,-.72),(-.69,-1),(.66,-1),(1,-.38),(.91,.79),(.44,1),(-.72,.938),(-1,.38)],.34,3)
        def tip(x,y,r,d):
            u=.658+.17*x*r
            return V(s*u,.36+.097*y*r+.036*(u-.658),2.296-.184*u*u+d+.015*y)
        kw=dict(rig='nozzle',area=area)
        band('Heat shield','Cast',pts,[(1.104,-.118),(1.091,-.029),(1.046,-.009),(.913,-.018)],tip,**kw)
        band('Hot end','Alloy',pts,[(1,-.047),(.96,.009),(.942,.021),(.886,.021),(.869,.01)],tip,**kw)
        band('Lip • polished','Machined',pts,[(.949,.021),(.944,.024),(.899,.024)],tip,**kw)
        band('Oxide','Copper',pts,[(.878,.012),(.855,-.007)],tip,**kw)
        band('Exhaust well','Black',pts,[(.86,.001),(.849,-.079),(.001,-.084)],tip,**kw)
        for d in (-1,1):
            disk('Exit shadow','Black',lambda x,y:tip(.395*d+.371*x,.59*y,1,-.039),20,**kw)
            def tubePt(t,r,dep):return tip(.395*d+.371*cos(t)*r,.59*sin(t)*r,1,dep)
            for mat,prof in [('Burnished',[(1.,-.053),(.99,-.012),(.922,-.013)]),('Intake',[(.94,-.013),(.877,-.098)])]:
                patch('Twin pipes',mat,seq(20,0,tau),list(range(len(prof))),lambda t,k:tubePt(t,*prof[k]),**kw)
        for j in range(4):
            patch('Central louvre','Cast',9,1,lambda u,v:V(s*(.142+.307*u),.289+.047*j+.011*v,2.189-.023*u*u-.012*v),area=area,rig='rib')
def airbrake(area):
    # The wing pivots as a rigid assembly. The pylons stay with the lid.
    for s in (-1,1):
        def upright(u,v):
            return V(s*(.496+.091*v+.015*sin(u*pi)),.91+.179*v,1.858+.104*v+.167*u-.104*v*u)
        for d in [-1,1]:
            patch('Rear pedestal','Fibre',3,3,lambda u,v:upright(u,v)+X*(.014*d),normal=X*d,group='sport',rig='deck',area=area)
            patch('Pylon radius','Burnished',2,4,lambda u,v:upright((d+1)/2,v)+X*(.014*(2*u-1)),group='sport',rig='deck',area=area)
        block('Pedestal socket','Fibre',(.493*s,.942,1.932),(.091,.027,.231),rig='deck',group='sport',area=area)
    def foil(x,v):
        q=abs(x)
        return V(x,1.09+.054*q**3+.051*v*v-.021*sin(v*pi),1.812+.119*q*q+(.314-.089*q*q)*v)
    wing=dict(group='wing',rig='wing',area=area)
    for d in [-1,1]:
        patch('Carbon airfoil','Fibre',seq(28,-.936,.936),[0,.014,.051,.23,.516,.836,.96,1],
             lambda u,v:foil(u,v)+Y*(.004+.013*sin(pi*v)**.71)*d,normal=Y*d,**wing)
        patch('Trailing edge','Burnished',seq(28,-.936,.936),1,
             lambda u,v:foil(u,(d+1)/2)+Y*(.005*(2*v-1)),**wing)
        def fence(u,v):
            return V(d*(.929+.008*u),1.036+.074*u+.121*v,1.895+.287*u+.024*v)
        patch('Fence','Fibre',5,3,fence,normal=X*d,**wing)
        tube('Edge piping','Cast',[fence(u,1) for u in seq(4)],.004,**wing)
        for j,mat in enumerate(('Sport','Gold','Machined')):
            patch('Signature',mat,1,1,lambda u,v:fence(.25+.137*j+.09*u-.081*v,.318+.477*v)+X*(d*.002),**wing)
