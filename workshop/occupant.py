"""Cabin silhouettes in the external car. Local Y up and front at negative Z."""
from metal import *
cabin=dict(area='15 • Cockpit',rig='core')
pilot=dict(area='16 • Pilot',rig='core')
def cushion(name,mat,x,rows,sides,kw=cabin,power=.65):
    # Per ring height, centre depth, half width, half depth
    def polar(t,i):
        y,z,w,d=rows[i]
        u=cos(t);v=sin(t)
        return V(x+w*sign(u)*abs(u)**power,y,z+d*sign(v)*abs(v)**power)
    patch(name,mat,seq(sides,0,2*pi),list(range(len(rows))),polar,**kw)
def bucket(s):
    x=.343*s
    cushion('Shell • racing seat','Fibre',x,[
        (.564,.235,.192,.133),(.749,.288,.208,.097),(.844,.312,.254,.131),
        (.919,.345,.229,.09),(.942,.359,.127,.076),(1.051,.37,.112,.083),
        (1.113,.395,.105,.067),(1.138,.398,.078,.046),(1.146,.401,.013,.012)],14)
    cushion('Head restraint','Nappa',x,[
        (.895,.318,.141,.047),(.956,.314,.095,.052),(1.069,.329,.108,.066),
        (1.101,.35,.097,.059),(1.122,.365,.065,.043),(1.13,.37,.004,.003)],12)
    for side in [-1,1]:
        cushion('Shoulder bolster','Nappa',x+.188*side,[
            (.686,.19,.047,.111),(.81,.208,.067,.092),(.887,.254,.059,.095),
            (.912,.281,.043,.052),(.924,.312,.004,.003)],8)
        tube('Contrast welt','Welt',[(x+side*w,y,z) for w,y,z in
            [(.157,.691,.084),(.196,.801,.116),(.18,.858,.148),(.15,.898,.218),
             (.103,.931,.254),(.088,.974,.273),(.09,1.041,.276),(.074,1.092,.299)]],.0044,4,**cabin)
        block('Harness slot','Alloy',(x+.107*side,.892,.252),(.059,.036,.016),**cabin)
        block('Strap guide','Rubber',(x+.107*side,.892,.244),(.048,.024,.019),**cabin)
        if s>0:
            patch('Empty belt','Webbing',1,[.0,.44,.89,1.],lambda u,v:V(x+.107*side*(1.-.381*v)+(u-.5)*.034,.89-v*.306,.224-.076*v),**cabin)
    for i,mat in enumerate(['Welt','Gold','Porcelain']):
        patch('Aurora crest',mat,1,1,lambda u,v:V(x-.034+(i+u*.81)*.019+.016*v,1.025+.034*v,.257+.003*v),**cabin)
def helmet():
    x=-.343
    cushion('Pilot • shell','Porcelain',x,[
        (.874,.079,.049,.069),(.893,.069,.109,.149),(.939,.083,.132,.158),
        (1.005,.104,.139,.162),(1.069,.103,.138,.155),(1.121,.109,.119,.132),
        (1.16,.109,.077,.086),(1.176,.11,.004,.004)],20,pilot,.873)
    def skin(a,t):
        f=cos(a)
        return V(x+.144*sin(a),.964+.096*t+.036*(1-f)-.008*f*sin(t*pi),.097-.171*f-.015*(1-t))
    patch('Smoke visor','Optic',seq(16,-1.38,1.38),4,skin,normal=V(0,0,-1),**pilot)
    for y,mat,r in [(0,'Rubber',.006),(1,'Black',.007),(.926,'Welt',.004)]:
        tube('Visor seal',mat,[skin(a,y) for a in seq(15,-1.4,1.4)],r,4,**pilot)
    for i in [-1,1]:
        tube('Pivot','Alloy',[(x+i*.135,1.041,.079),(x+i*.148,1.041,.08)],.016,8,**pilot)
        tube('Crown stripe','Welt',[(x+i*.06,1.082,-.04),(x+i*.049,1.12,-.02),
           (x+i*.043,1.158,.04),(x+i*.041,1.174,.117),(x+i*.039,1.153,.197)],.009,5,**pilot)
        tube('Visor stripe','Welt',[(x+i*.009,.897,-.085),(x+i*.075,.911,-.062),
             (x+i*.124,.931,.003),(x+i*.135,.944,.049)],.007,4,**pilot)
    for j in range(-2,3):block('Mouth vent','Black',(x+j*.012,.925,-.080),(.006,.021,.016),**pilot)
    cushion('Pilot • collar','Black',x,[(.835,.093,.126,.117),(.91,.1,.102,.083)],12,pilot)
    cushion('Pilot • race suit','Nappa',x,[(.398,.112,.131,.097),(.71,.118,.211,.117),
           (.83,.147,.226,.126),(.883,.148,.182,.099),(.902,.139,.116,.091)],14,pilot)
    for s in [-1,1]:
        patch('Five point belt','Webbing',1,[0,.28,.45,.72,1.],lambda u,v:V(x+.128*s*(1-.45*v)+.047*(u-.5),
              .636+.257*sin(v*pi*.65),.135-.165*cos(v*pi*.54)),**pilot)
        tube('Sleeve','Nappa',[(x+s*.179,.803,.133),(x+s*.223,.793,.089),(x+s*.229,.666,-.003),
             (x+s*.223,.635,-.077),(x+s*.198,.718,-.178),(x+s*.161,.822,-.249)],.055,8,**pilot)
        tube('Glove','Rubber',[(x+s*.161,.798,-.241),(x+s*.168,.834,-.277),(x+s*.151,.873,-.282)],.034,7,**pilot)
        tube('Cuff','Welt',[(x+s*.181,.78,-.225),(x+s*.169,.795,-.233)],.052,6,**pilot)
def windscreen():
    from cell import canopy,section
    def at(x,z,lift=0.):
        p=canopy(z,abs(x)/section(z)[5])
        return V(x,p.y+.009+lift,z-.004)
    wiper=dict(area='15 • Cockpit',rig='roof')
    for a,b,pin in [(-.719,.089,.098),(.025,.635,.651)]:
        def blade(t):return a+(b-a)*t,-.803-.083*t+.009*sin(pi*t)
        tube('Blade','Rubber',[at(*blade(t)) for t in seq(14)],.008,5,**wiper)
        tube('Foil','Cast',[at(*blade(t),.006) for t in seq(10)],.004,5,**wiper)
        tube('Wiper arm','Matte',[at(pin,-.916,.006),at(pin-.115,-.889,.013),at(*blade(.551),.013)],.009,5,**wiper)
        tube('Rivet','Black',[at(*blade(.55)),at(*blade(.55),.023)],.012,7,**wiper)
    # Curved top of the gauge pack, instrument depression and a dash seam.
    patch('Gauge hood','Rubber',seq(12,-1,1),seq(4),lambda u,v:
          V(-.343+.244*u,.833+.063*max(0.,1-u*u)-.041*v,-.401-.206*v+.025*u*u),normal=Y,**cabin)
    tube('Dash stitch','Welt',[(-.343+.244*u,.834+.063*max(0.,1-u*u),-.401+.025*u*u)
         for u in seq(12,-1,1)],.0024,4,**cabin)
    for j in range(2):
        block('De-mister','Rubber',((1 if j else -1)*.321,.778,-.721),(.546,.012,.044),**cabin)
        for k in [-1,0,1]:
            block('Deflector','Matte',((1 if j else -1)*.321,.784,-.721+.009*k),(.521,.005,.005),**cabin)
def model():
    windscreen()
    for s in [-1,1]:
        bucket(s)
        # The black inner door top blocks sight lines through the sill.
        trim={**cabin,'rig':'doorCard'}
        block('Inner return','Nappa',(s*.749,.715,.007),(.107,.143,1.13),**trim)
        tube('Door line','Burnished',[(s*.797,.772,-.484),(s*.783,.792,-.059),(s*.774,.818,.493)],.007,5,**trim)
    block('Upper fascia','Matte',(0,.717,-.636),(1.531,.118,.458),**cabin)
    block('Gauge binnacle','Nappa',(-.343,.799,-.482),(.426,.111,.145),**cabin)
    block('Dash mirror','Rubber',(0,1.076,-.249),(.208,.061,.067),**cabin)
    block('Stem','Black',(0,1.117,-.242),(.027,.063,.021),**cabin)
    tube('Steering wheel','Rubber',[(-.343+.182*sin(a),.787+.181*cos(a),-.275-.023*cos(a))
         for a in seq(30,0,2*pi)[:-1]],.019,6,closed=True,**cabin)
    tube('12 o’clock','Gold',[(-.36,.967,-.299),(-.326,.967,-.299)],.02,8,**cabin)
    block('Paddles','Cast',(-.343,.782,-.299),(.262,.092,.051),**cabin)
    helmet()
