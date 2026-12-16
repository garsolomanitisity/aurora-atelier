"""Split Y forge, carbon ceramic rotor, floating calliper and tread.
Only starboard wheels require exported buffers. Mirrors stay visible in Blender.
"""
from metal import *
def model():
    for front in (True,False):wheel(front)
def wheel(front):
    prefix='front' if front else 'back'
    area=('13 • Front' if front else '14 • Rear')+' axle'
    hub=V(.847 if front else .889,.349,-1.398 if front else 1.395)
    half=.144 if front else .156
    kw=dict(area=area,group=prefix,rig='foot')
    def p(t,r,x):
        return hub+V(half+x,r*cos(t),r*sin(t))
    def ring(name,mat,profile,n=48,**args):
        return patch(name,mat,seq(n,0,tau),list(range(len(profile))),
            lambda a,v:p(a,*profile[v][:2]),normal=lambda p:V(1,(p.y-hub.y)*.6,(p.z-hub.z)*.6),**kw,**args)
    # Smooth sidewall and shoulder. Change to tread coordinates at the bead.
    T=[(.249,-2*half,0),(.314,-2*half,0),(.341,-2*half+.012,0)]
    ring('Inner wall','Radial',T,40,atlas=lambda a,v:(0,0),shade=lambda v:.523)
    T=[(.341,-2*half+.012,2),(.347,-2*half+.024,2.068),(.35,-2*half+.048,2.127),
       (.35,-.043,2.857),(.346,-.019,2.927),(.34,-.009,3)]
    ring('ZR20 • crown','Radial',T,52,atlas=lambda a,v:(-a/tau,T[v][2]))
    T=[(.34,-.009,1),(.331,-.003,.994),(.314,.002,.89),(.287,.004,.162),(.273,.003,.087),
       (.266,.002,.008),(.264,.0,0),(.25,.002,0)]
    ring('ZR20 • script','Radial',T,56,atlas=lambda a,v:(-a/tau,T[v][2]))
    ring('Rim protector','Rubber',[(.258,.002),(.256,.004),(.252,.004)])
    ring('Forged lip','Burnished',[(.254,.003),(.251,.019),(.247,.026),(.239,.024)])
    ring('Diamond cut','Machined',[(.25,.021),(.249,.026),(.246,.027)])
    ring('Cannelure','Bronze',[(.244,.027),(.241,.026),(.239,.024)])
    ring('Inner barrel','Intake',[(.239,.024),(.236,.019),(.235,-.138)],48)
    disk('Brake shield','Intake',lambda y,z:hub+V(half-.138,.235*y,.235*z),48,normal=-X,**kw)
    ring('Brake bell','Cast',[(.107,-.067),(.099,-.062),(.095,-.04),(.035,-.039)],28)
    ring('Carbon ceramic','Ceramic',[(.214,-.084),(.213,-.066),(.21,-.063),(.105,-.065)])
    # Two-piece vented rotor. Inset holes carried by the spinning mesh.
    for r,off in [(.134,.11),(.17,.035),(.197,0)]:
        points=[];faces=[]
        for j in range(26):
            a=j*tau/26+off;k=len(points)
            for i in range(5):
                t=tau*i/5;points.append(p(a+.0041*cos(t)/r,r+.0041*sin(t),-.062))
            faces.append(tuple(range(k,k+5)))
        mesh('Radial drilling','Intake',points,faces,normal=X,**kw)
    for i in range(5):
        a=2*pi*i/5+.039
        # Tension side of spoke is concave, the leading edge carries the bright cut.
        for d in (-1,1):
            def spoke(t,u,m):
                r=.041+.202*t
                opening=d*(.171+.149*t**1.46-.078*bell(t,.205,.322))+.236*t*t
                angle=a+opening+(.014-.007*t+.008*bell(t,.103,.072))*u/r
                weight=-.031-.008*(not front)+.044*sm(t,0,.653)+.009*sin(pi*t)-.011*sm(t,.57,1)
                return p(angle,r,weight+m)
            profile=[(-1,-.027),(-1,-.006),(-.84,-.002),(-.61,.0002),(.47,.0001),(.782,-.001),(1.,-.004),(1.,-.029)]
            for material,i,j in [('Cast',0,1),('Burnished',1,3),('Bronze',3,5),('Gold',5,6),('Cast',6,7)]:
                patch('Strada fork',material,[0,.11,.31,.504,.68,.857,1],list(range(i,j+1)),
                    lambda t,h:spoke(t,*profile[h]),normal=X,**kw)
            patch('Rim support','Cast',2,1,lambda u,v:p(a+d*(.373+u*.102)+.18,.216+.028*v,-.018+.017*v),normal=X,**kw)
        b=a+pi*.2
        def bore(u,v,d):return p(b+.285*u,.042+.012*v,d)
        disk('Fastener','Black',lambda u,v:bore(u,v,-.005),10,normal=X,**kw)
        disk('Six point','Machined',lambda u,v:bore(u*.634,v*.634,-.002),6,normal=X,**kw)
    ring('Centre boss','Cast',[(.061,-.037),(.057,-.008),(.049,-.006),(.029,-.007)],28)
    ring('Clasp','Gold',[(.031,-.007),(.03,.002),(.027,.003)],24)
    ring('Cap','Black',[(.028,.003),(.002,.003)],20)
    for j,m in enumerate(('Sport','Gold','Machined')):
        patch('Crest',m,1,1,lambda u,v:hub+V(half+.004,(v-.5)*.028,(j-1)*.011+.009*u-.012*v),normal=X,**kw)
    # The rotor spins inside its calliper, which turns only with the steering knuckle.
    fixed={**kw,'group':prefix+'Brake'}
    def caliper(t,v):
        radius,depth=[(.133,-.064),(.133,-.039),(.143,-.027),(.193,-.023),(.215,-.033),(.221,-.073)][v]
        theta=(.5 if front else 1.5)*pi+(t-.5)*1.285
        return p(theta,radius-.009*(2*t-1)**4,depth-.033*(2*t-1)**6)
    patch('Six piston','Sport',13,list(range(6)),caliper,normal=X,**fixed)
    for i in range(3):
        patch('Corsa • accent','Machined',1,1,
             lambda u,v:p((.5 if front else 1.5)*pi+.088*(i-1)+.05*u+.07*v,.152+.031*v,-.021),normal=X,**fixed)
    # Keep a complete editable assembly in the file.
    for o in list(collections[area].objects):
        o['wheelOrigin']=list(hub)
        copy=o.copy();copy.data=o.data;copy.name='Port • '+o.name;copy.scale.x=-1
        copy['assembly']='guide'
        collections[area].objects.link(copy)
