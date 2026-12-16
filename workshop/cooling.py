"""Vela service compartment. All dimensions in metres, no baked renders."""
from metal import *
from nose import pane
area='17 • Front service'
def model():
    # Hidden beneath the moving bonnet. Use a separate trim range so an
    # intact car can omit this entire assembly on the road.
    bay=dict(area=area,rig='tray')
    hood=dict(area=area,rig='bonnet')
    def pin(name,mat,p,r,h,n=12):
        tube(name,mat,[p,p+Y*h],r,n,**bay)
    def brace(name,mat,path,r,n=7):
        tube(name,mat,[V(*p) for p in path],r,n,**bay)
    def screw(p):
        pin('Hex bolt','Alloy',p,.009,.006,6)
        pin('Drive','Rubber',p+.005*Y,.0046,.002,6)
    # Heat shielding below the hood. Leave the louvres open. Flanged
    # returns and a blackening strip preserve the thickness at the edges.
    for s in [-1,1]:
        def rib(t):
            return pane(s*mix(.846,.744,t),.061+.878*t,-.017)
        tube('Pressed flank','Fibre',[rib(i) for i in seq(12)],.014,6,**hood)
        tube('Pressed diagonal','Matte',[pane(s*(.043+.767*t),.118+.715*t,-.025)
              for t in seq(12)],.012,6,**hood)
        # Dampers, locknuts and the tower cap. The nested bores line up
        # with the wheel plane. Both tips of the cross brace are exposed.
        pivot=V(.519*s,.595,-1.398)
        pin('Tower','Cast',pivot,.09,.077,16)
        pin('Annulus','Alloy',pivot+.076*Y,.074,.011,16)
        pin('Damper collar','Black',pivot+.087*Y,.043,.008)
        pin('Adjuster','Sport',pivot+.095*Y,.026,.009)
        pin('Piston nut','Bronze',pivot+.104*Y,.013,.009,6)
        for i in range(3):
            t=i*tau/3
            screw(pivot+V(.058*cos(t),.086,.058*sin(t)))
        # Heat exchangers and apertures sit below the five bonnet blades.
        middle=.296*s
        block('Matrix bed','Intake',V(middle,.531,-1.553),(.31,.143,.483),angle=-.087,**bay)
        for i in range(22):
            h=.584+i*.0018
            block('Core fin','Burnished' if i%5==0 else 'Cast',V(middle,h,-1.762+.02*i),(.25,.012,.005),**bay)
        for side in [-1,1]:
            block('Radiator box rail','Nappa',V(middle+side*.137,.579,-1.55),(.036,.08,.493),angle=-.087,**bay)
        for z in [-1.787,-1.318]:
            block('Cross seal','Cast',V(middle,.609+.086*(z+1.54),z),(.31,.028,.024),**bay)
        # Braided coolant line with two clamps and an anodised coupling.
        brace('Inlet','Rubber',[(.446*s,.616,-1.66),(.481*s,.616,-1.692),(.496*s,.598,-1.767),
              (.47*s,.586,-1.812),(.4*s,.585,-1.835),(.284*s,.58,-1.835)],.022)
        for x in [.393,.346]:
            brace('Hose clamp','Alloy',[(x*s,.585,-1.835),((x-.011)*s,.585,-1.835)],.025,8)
        brace('Joint','Copper',[(.291*s,.58,-1.835),(.237*s,.58,-1.835)],.026,8)
        brace('Brace','Burnished',[(.518*s,.665,-1.352),(.447*s,.68,-1.307),(.23*s,.681,-1.251),(.022*s,.683,-1.281)],.026,8)
        brace('Casting spine','Fibre',[(.447*s,.681,-1.307),(.23*s,.684,-1.251),(.022*s,.686,-1.281)],.027)
        brace('Brake line','Alloy',[(.418*s,.564,-1.65),(.495*s,.598,-1.593),(.535*s,.62,-1.557),(.527*s,.63,-1.514),(.397*s,.657,-1.308),(.33*s,.676,-1.248),(.33*s,.622,-1.21)],.006,5)
        block('Side housing','Matte',V(.454*s,.579,-1.185),(.348,.143,.177),angle=-.08,**bay)
        block('Side cover','Fibre',V(.454*s,.66,-1.185),(.333,.023,.166),angle=-.08,**bay)
        cap=V(.493*s,.671,-1.187)
        pin('Service cap','Black',cap,.057,.019)
        pin('Service collar','Bronze' if s==1 else 'Sport',cap+Y*.019,.05,.009)
        pin('Cap top','Cast',cap+Y*.028,.036,.005,6)
        for x in [.321,.593]:
            screw(V(x*s,.672,-1.146))
    # Spine, latch, release cable and a colour-coded expansion cap.
    block('Central tray','Matte',V(0,.53,-1.527),(.278,.145,.684),angle=-.088,**bay)
    block('Radiator header','Cast',V(0,.622,-1.495),(.224,.039,.51),angle=-.073,**bay)
    block('Cross brace lock','Alloy',V(0,.67,-1.281),(.111,.044,.088),**bay)
    for x in (-.028,.028):screw(V(x,.692,-1.281))
    for j in range(6):
        x=-.081+.0324*j
        block('Cooling rib','Burnished',V(x,.641,-1.497),(.014,.012,.251),angle=-.074,**bay)
    pin('Fluid spout','Rubber',V(0,.614,-1.698),.057,.024)
    pin('Cap','Gold',V(0,.638,-1.698),.051,.012)
    pin('Raised cap','Black',V(0,.65,-1.698),.032,.008,7)
    block('Latch bed','Fibre',V(0,.558,-1.841),(.372,.079,.088),**bay)
    block('Latch','Alloy',V(0,.603,-1.839),(.137,.014,.038),**bay)
    brace('Receiver','Burnished',[(-.031,.609,-1.842),(-.031,.624,-1.842),(.031,.624,-1.842),(.031,.609,-1.842)],.0065)
    brace('Release','Sport',[(-.025,.597,-1.81),(-.146,.594,-1.81),(-.208,.58,-1.832),(-.457,.568,-1.839)],.005)
    # A shallow box beneath the windscreen joins the damper pods.
    block('Cowl','Nappa',V(0,.582,-1.117),(.59,.228,.134),**bay)
    block('Cowl cover','Fibre',V(0,.701,-1.115),(.559,.014,.141),**bay)
    for j in range(11):
        block('Vent slot','Rubber',V(.041*j-.205,.71,-1.117),(.021,.005,.077),angle=0,**bay)
    for s in (-1,1):
        brace('Coolant feed','Rubber',[(.323*s,.597,-1.183),(.266*s,.644,-1.19),
             (.158*s,.659,-1.194),(.116*s,.634,-1.229),(.079*s,.594,-1.341)],.015)
        brace('Seal','Copper',[(.221*s,.651,-1.191),(.236*s,.648,-1.191)],.018,8)
    for j in [-1,1]:
        screw(V(j*.055,.61,-1.842))
        tube('Rear flange','Matte',[pane(j*t,.95,-.022) for t in seq(8,0,.84)],.015,6,**hood)
