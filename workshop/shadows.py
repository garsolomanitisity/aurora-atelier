"""Local contact transfer. A small Blender BVH, no Cycles render or image atlas."""
from metal import *
from mathutils.bvhtree import BVHTree
def bake():
    start=time.time()
    objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and 'assembly' in o ]
    verts=[];triangles=[]
    for ob in objs:
        if "envelope" in ob:continue
        me=ob.data
        if me.materials[0].name in ('Canopy','Tag','Day','Lamp','Rear','Stop','Reverse'):continue
        me.calc_loop_triangles()
        i=len(verts)
        verts.extend([ob.matrix_world@v.co for v in me.vertices])
        triangles.extend([(i+a,i+b,i+c) for a,b,c in (t.vertices for t in me.loop_triangles)])
    tree=BVHTree.FromPolygons(verts,triangles,all_triangles=True)
    def samples(n):
        dirs=[]
        for j in range(n):
            s=(j+.45)/n
            a=j*2.39996323
            dirs.append((cos(a)*sqrt(s),sin(a)*sqrt(s),sqrt(1-s)))
        return dirs
    rays=samples(13);small=samples(6);count=0;avg=0;weight=0
    for ob in objs:
        if ob['assembly']=='guide':continue
        me=ob.data;k=me.materials[0].name;kind=palette[k][0]
        if kind not in ('paint','trim','rubber') or k in ('Intake','Black'):continue
        trans=ob.matrix_world;transN=trans.to_3x3().inverted().transposed()
        directions=rays if kind=='paint' or k in ('Machined','Bronze','Alloy') else small
        vis=[]
        for v in me.vertices:
            p=trans@v.co;n=(transN@v.normal).normalized()
            # Correct inward-facing fins for the short-range gather.
            if n.dot(V(p.x*.83,p.y*.198,p.z-.35))<-.29:n=-n
            if n.length<.05:vis.append(1.);continue
            axis=Z if abs(n.z)<.884 else X
            a=n.cross(axis).normalized();b=n.cross(a)
            point=p+n*.0041
            occlusion=0
            for x,y,z in directions:
                length=tree.ray_cast(point,a*x+b*y+n*z,.354)[3]
                if length is not None:occlusion+=clamp(1-length/.354)**1.73
            count+=len(directions)
            dark=1-(.675 if kind=='paint' else .731)*occlusion/len(directions)
            vis.append(dark)
        # Diffuse only within the panel. No leakage between adjacent seams.
        for iteration in range(2):
            accum=[x*2.6 for x in vis];f=[2.6]*len(vis)
            for e in me.edges:
                a,b=e.vertices
                if (me.vertices[a].co-me.vertices[b].co).length>.149:continue
                accum[a]+=vis[b];accum[b]+=vis[a];f[a]+=1;f[b]+=1
            vis=[a/b for a,b in zip(accum,f)]
        avg+=sum(vis);weight+=len(vis)
        attr=me.attributes.get('Contact') or me.attributes.new('Contact','FLOAT','POINT')
        attr.data.foreach_set('value',vis)
    print('BAKE',count,'short rays, mean',round(avg/weight,3),'seconds',round(time.time()-start,3))
