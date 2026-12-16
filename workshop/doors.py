"""Measure clearance through the real door in a side impact.
Read only. Sample the built Blender meshes on a 1 cm / 5 mm grid.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
from metal import *
from mathutils.bvhtree import BVHTree
def subset(fn,load):
    vertices=[]; faces=[]; owners=[]
    for ob in bpy.context.scene.objects:
        if ob.type!='MESH' or not fn(ob):continue
        m=ob.data
        delta=m.shape_keys.key_blocks.get('Door') if m.shape_keys else None
        start=len(vertices)
        for i,v in enumerate(m.vertices):
            p=v.co.lerp(delta.data[i].co,load) if delta else v.co
            vertices.append(game(ob.matrix_world@p))
        m.calc_loop_triangles()
        for f in m.loop_triangles:
            faces.append(tuple(start+v for v in f.vertices));owners.append(ob.name)
    if not vertices:raise ValueError('Empty geometry')
    return BVHTree.FromPolygons(vertices,faces,all_triangles=True),owners
def series(load):
    # The damaged program collapses envelope triangles (uv.x > 4.46).
    # Include them only for intact panels, matching the game.
    a,_=subset(lambda o:o.name.startswith(('Rocker to swage','Upper fender rail')),load)
    b,names=subset(lambda o:any(k.name.startswith(('15 ','16 ')) for k in o.users_collection) or (load==0 and 'envelope' in o) or o.name.startswith(('Cabin sill','Tub')),load)
    results=[]
    for s in [-1,1]:
        bad={};lo=10.;hit=0
        for iz in range(-55,42):
            z=iz*.01
            for iy in range(66,148):
                y=.005*iy
                x=V(s*1.38,y,z)
                ext=a.ray_cast(x,-s*X,1.31)
                inner=b.ray_cast(x,-s*X,1.31)
                if None in (ext[0],inner[0]):continue
                dz=inner[3]-ext[3];lo=min(lo,dz);hit+=1
                if dz<-.0002:
                    name=names[inner[2]]
                    q=bad.setdefault(name,dict(count=0,mm=0))
                    q['count']+=1
                    if -dz*1000>q['mm']:q.update(mm=round(-dz*1000,3),y=y,z=z)
        if hit<4000:raise ValueError('No interior shell under door')
        results.append(dict(sign=s,weight=load,samples=hit,minimumMM=round(lo*1000,2),penetrations=bad))
    return results
data=[v for k in [0,.5,.85,1,1.084] for v in series(k)]
(ROOT/'workshop/doors.json').write_text(json.dumps(data,indent=2))
for item in data:print('Clearance',item)
