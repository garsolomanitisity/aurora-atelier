"""Opaque inner stampings used by the camera-volume visibility pass.
Hull vertices, faces and the shipping triangles come from this one mesh.
"""
from metal import *
import bmesh
def backing(name,stations):
    bm=bmesh.new()
    vs=[]
    for z,profile in stations:
        for x,h in profile:
            for side in [-1,1]:vs.append(bm.verts.new((x*side,h,z)))
    bmesh.ops.convex_hull(bm,input=vs,use_existing_faces=False)
    bm.verts.index_update();bm.faces.index_update()
    faces=[tuple(v.index for v in f.verts) for f in bm.faces]
    used=sorted({i for f in faces for i in f})
    ids={i:j for j,i in enumerate(used)};bm.verts.ensure_lookup_table()
    ob=mesh('Bulkhead • '+name,'Black',[bm.verts[i].co.copy() for i in used],
        [tuple(ids[k] for k in f) for f in faces],area='09 • Structure',rig='core',smooth=False)
    ob['envelope']=name
    bm.free()
def model():
    # Closed, fitted backing pieces under the glass and body. Tuck inside
    # the doors and clear the maximum steering/suspension envelope.
    backing('Torsion box',[
        (-2.133,[(.491,.202),(.49,.448)]),
        (-1.786,[(.541,.166),(.536,.546)]),
        (-.924,[(.55,.164),(.55,.721)]),
        (-.381,[(.55,.744),(.448,.776)]),(.421,[(.47,.804)]),
        (.635,[(.551,.808)]),(.757,[(.553,.831)]),
        (1.76,[(.539,.166),(.55,.78)]),
        (2.071,[(.49,.214),(.504,.719)])])
    backing('Passenger cell',[
        (-.962,[(.696,.162),(.72,.65)]),
        (-.684,[(.713,.647),(.743,.751),(.643,.758)]),
        (-.089,[(.687,.182),(.706,.728),(.545,.712)]),
        (.4,[(.648,.186),(.68,.711),(.541,.703)]),
        (.702,[(.647,.231),(.677,.753),(.598,.764),(.452,.794)])])
    # This shallow liner follows the solid roof. A rear camera can
    # occlude the cabin without filling the glass area with black geometry.
    backing('Head lining',[
        (-.112,[(.528,1.183),(.519,1.198),(.38,1.205)]),
        (.075,[(.549,1.190),(.528,1.227),(.41,1.235)]),
        (.314,[(.54,1.188),(.522,1.223),(.394,1.241)]),
        (.54,[(.528,1.187),(.523,1.204),(.39,1.222)])])
    backing('Seat back',[
        (.466,[(.675,.78),(.633,.95),(.53,1.168)]),
        (.533,[(.684,.769),(.656,.912),(.53,1.182)]),
        (.655,[(.687,.807),(.622,.971),(.496,1.161)])])
    backing('Fire wall',[
        (.516,[(.575,.248),(.58,.819),(.516,1.14)]),
        (.705,[(.625,.158),(.661,.794),(.464,1.105)]),
        (.765,[(.696,.194),(.69,.795)])])
    backing('Tail brace',[
        (1.789,[(.796,.184),(.824,.806)]),
        (1.888,[(.894,.213),(.852,.83)]),
        (2.043,[(.755,.241),(.71,.778)])])
