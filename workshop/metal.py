"""Vela coachbuilder. Metres in game space (right, up, aft) until the Blender boundary."""
import bpy
from math import pi,tau,cos,sin,sqrt,atan2,exp,hypot,copysign
from mathutils import Vector
from collections import defaultdict
from pathlib import Path
from functools import lru_cache
import sys,json,time
ROOT=Path(__file__).resolve().parent.parent
final='final' in sys.argv
V=lambda x=0.,y=0.,z=0.:Vector((x,y,z))
X,Y,Z=V(1),V(0,1),V(0,0,1)
def blend(p):return V(p[0],-p[2],p[1])
def game(p):return V(p[0],p[2],-p[1])
def mix(a,b,t):return a*(1-t)+b*t
def clamp(x,a=0,b=1):return min(b,max(a,x))
def sm(x,a=0,b=1):
    u=clamp((x-a)/(b-a))
    return u*u*(3-2*u)
def bell(x,w,c=0):return exp(-((x-c)/w)**2)
def sign(x):return -1 if x<0 else 1
def seq(n,a=0,b=1):return [mix(a,b,i/n) for i in range(n+1)]
def sym(xs):return [-x for x in xs[:0:-1]]+list(xs)
def curve(rows,q,limit=False):
    i=next((i for i in range(1,len(rows)) if q<=rows[i][0]),len(rows)-1)
    a,b,c,d=rows[i-1],rows[i],rows[max(0,i-2)],rows[min(len(rows)-1,i+1)]
    w=b[0]-a[0];u=clamp((q-a[0])/w)
    def slope(a,b,c,j):
        if not limit:return (c[j]-a[j])/(c[0]-a[0])
        if a==b or b==c:return (c[j]-a[j])/(c[0]-a[0])
        s=(b[j]-a[j])/(b[0]-a[0]);t=(c[j]-b[j])/(c[0]-b[0])
        return 2*s*t/(s+t) if s*t>0 else 0
    return tuple(mix(a[j],b[j],sm(u))+w*u*(1-u)*((1-u)*slope(c,a,b,j)-u*slope(a,b,d,j)) for j in range(1,len(a)))
def spline(pts,q,limit=False):
    return curve([(i,*p) for i,p in enumerate(pts)],q*(len(pts)-1),limit)
def hx(c):return ((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
# key, runtime pass, sRGB tint, metallic, roughness, trim response
palette={
 'Corsa':('paint',0xf95115,.69,.22,0),
 'Canopy':('glass',0x23405b,.41,.082,0),
 'Optic':('trim',0x111621,.61,.12,3),
 'Ruby':('trim',0x5b0910,.57,.13,3),
 'Fibre':('trim',0x222732,.52,.31,1),
 'Cast':('trim',0x464951,.69,.38,2),
 'Alloy':('trim',0x999caa,.85,.22,2),
 'Machined':('trim',0xdee0de,.92,.11,2),
 'Burnished':('trim',0x666c79,.88,.26,2),
 'Bronze':('trim',0xd09155,.87,.26,2),
 'Gold':('trim',0xf7b568,.82,.19,2),
 'Copper':('trim',0x9a5e39,.88,.26,2),
 'Intake':('trim',0x090b10,.07,.56,0),
 'Rubber':('trim',0x151821,.05,.47,0),
 'Black':('trim',0x06070b,.03,.64,0),
 'Matte':('trim',0x262a34,.05,.56,0),
 'Sport':('trim',0xe53516,.51,.25,3),
 'Ceramic':('trim',0x828084,.33,.52,0),
 'Rear':('tail',0xf81906,0,.1,0),
 'Stop':('tail',0xa90a02,0,.1,0),
 'Reverse':('tail',0x313845,.42,.18,2),
 'Day':('lit',0xe9f9ff,.01,.14,0),
 'Lamp':('lit',0xfbfcff,.01,.14,0),
 'Marker':('trim',0xff9c23,.48,.24,3),
 'Tag':('plate',0xeeeeeb,.0,.3,0),
 'Mesh':('vent',0x20242a,.24,.47,0),
 'Welt':('trim',0xde5017,.14,.47,0),
 'Nappa':('trim',0x303137,.06,.53,0),
 'Webbing':('trim',0xb53415,.13,.61,0),
 'Porcelain':('trim',0xeae6d6,.34,.23,0),
 'Radial':('rubber',0x191b20,.04,.67,0),
}
materials={};collections={}
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.threads_mode='FIXED';scene.render.threads=1
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=3
    scene.unit_settings.system='METRIC'
    scene.world=bpy.data.worlds.new('Atelier')
    scene.world.color=(.18,.21,.27)
    for name,(kind,tint,metal,rough,detail) in palette.items():
        m=bpy.data.materials.new(name);m.diffuse_color=(*[x**2.2 for x in hx(tint)],1)
        m.metallic=metal;m.roughness=rough
        m.use_nodes=True
        bs=m.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=m.diffuse_color
        bs.inputs['Metallic'].default_value=metal
        bs.inputs['Roughness'].default_value=rough
        bs.inputs['Coat Weight'].default_value=.65 if kind in ['paint','glass'] else .13
        if kind in ('tail','lit'):
            bs.inputs['Emission Color'].default_value=m.diffuse_color
            bs.inputs['Emission Strength'].default_value=2.7
        materials[name]=m
def mesh(name,mat,points,faces,*,rig='frame',area='01 • Cell',group='body',uv=None,shade=None,normal=None,rev=False,smooth=True):
    """One editable piece. Rigid and skin pieces never share a deformation frame."""
    pts=[Vector(v) for v in points]
    if normal is not None:
        score=0
        for f in faces:
            p,q,r=[pts[i] for i in f[:3]]
            n=(q-p).cross(r-p)
            score+=n.dot(normal(p) if callable(normal) else normal)
        rev=score<0
    if rev:faces=[f[::-1] for f in faces]
    m=bpy.data.meshes.new(name)
    m.from_pydata([blend(v) for v in pts],[],faces);m.update()
    if m.validate():raise ValueError('Bad faces '+name)
    o=bpy.data.objects.new(name,m)
    if area not in collections:
        c=collections[area]=bpy.data.collections.new(area);bpy.context.collection.children.link(c)
    collections[area].objects.link(o)
    m.materials.append(materials[mat])
    m.polygons.foreach_set('use_smooth',[smooth]*len(m.polygons))
    o['rail']=rig;o['assembly']=group
    if uv is not None:
        a=m.attributes.new('Atlas','FLOAT2','POINT')
        a.data.foreach_set('vector',[c for st in uv for c in st])
    if shade is not None:
        a=m.attributes.new('Seal','FLOAT','POINT')
        a.data.foreach_set('value',[shade(v) for v in pts] if callable(shade) else shade)
    return o
def patch(name,mat,us,vs,sample,*,skip=None,atlas=None,**kw):
    if isinstance(us,int):us=seq(us)
    if isinstance(vs,int):vs=seq(vs)
    n=len(us);vt=[(u,v) for v in vs for u in us]
    faces=[]
    for j in range(len(vs)-1):
        for i in range(n-1):
            if skip and skip(.5*(us[i]+us[i+1]),.5*(vs[j]+vs[j+1])):continue
            k=j*n+i;faces.append((k,k+1,k+1+n,k+n))
    if skip:
        used=sorted(set(i for f in faces for i in f));remap={k:i for i,k in enumerate(used)}
        vt=[vt[i] for i in used];faces=[tuple(remap[i] for i in f) for f in faces]
    return mesh(name,mat,[sample(u,v) for u,v in vt],faces,uv=[atlas(u,v) for u,v in vt] if atlas else None,**kw)
def tube(name,mat,line,r,n=6,*,closed=False,cap=True,**kw):
    pts=[];faces=[];path=[Vector(p) for p in line];N=len(path);up=None
    for j,p in enumerate(path):
        a=j-1 if j>0 or closed else j
        b=(j+1)%N if j+1<N or closed else j
        t=(path[b]-path[a]).normalized()
        if up is None:up=(Y if abs(t.y)<.94 else X).copy()
        u=t.cross(up).normalized();up=u.cross(t).normalized()
        d=r(j/(N-1)) if callable(r) else r
        for i in range(n):
            h=tau*i/n
            pts.append(p+u*(d*cos(h))+up*(d*sin(h)))
            if j+1<N or closed:
                p0=j*n+i;p1=j*n+(i+1)%n
                faces.append((p0,(p0+n)%(N*n),(p1+n)%(N*n),p1))
    if cap and not closed:faces.extend([list(range(n)),[n*N-1-i for i in range(n)]])
    return mesh(name,mat,pts,faces,**kw)
def block(name,mat,p,size,*,angle=0,**kw):
    # Small structural pieces, with explicitly flat faces.
    from mathutils import Matrix
    t=Matrix.Rotation(angle,3,'X')
    ps=[Vector(p)+t@V(s*size[0]*.5,h*size[1]*.5,d*size[2]*.5) for d in [-1,1] for h in [-1,1] for s in [-1,1]]
    faces=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
    return mesh(name,mat,ps,faces,smooth=False,**kw)
def fillet(pts,r=.2,n=3):
    out=[]
    for i,b in enumerate(pts):
        a=pts[i-1];c=pts[(i+1)%len(pts)]
        k=r[i] if type(r) in (tuple,list) else r
        for t in seq(n):out.append(tuple(b[j]+k*((1-t)**2*(a[j]-b[j])+t**2*(c[j]-b[j])) for j in range(len(b))))
    return out
def band(name,mat,path,profile,where,**kw):
    # A cyclic path sampled along a family of cross sections.
    nn=len(path)
    pts=[where(*v,*row) for row in profile for v in path];faces=[]
    for j in range(len(profile)-1):
        for i in range(nn):
            a=nn*j+i;b=nn*j+(i+1)%nn
            faces.append((a,b,b+nn,a+nn))
    return mesh(name,mat,pts,faces,**kw)
def disk(name,mat,where,n=32,**kw):
    p=[where(0,0)]+[where(cos(tau*i/n),sin(tau*i/n)) for i in range(n)]
    return mesh(name,mat,p,[(0,i+1,(i+1)%n+1) for i in range(n)],**kw)
