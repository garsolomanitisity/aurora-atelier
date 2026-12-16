"""Export regular or artist-edited Vela meshes. Run inside Blender via model.ps1 -Export."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from metal import *
import struct,zlib,base64,hashlib
from array import array
def write():
    # Store streams separately. Deflate sees the long runs of zero motion on rigid pieces.
    streams=defaultdict(lambda:[array('h') for i in range(10)])
    objects=sorted((o for o in bpy.context.scene.objects if o.type=='MESH' and 'assembly' in o),key=lambda o:o.name)
    total=kk=0
    # The stunt cars use an opaque rear pane. Place the hidden powertrain
    # after the shared part of each draw, so it costs no work on those cars.
    def hidden(o):
        return ('envelope' in o or 'lens' in o or any(c.name.startswith(('15 ','16 ','17 ')) for c in o.users_collection) or (any(c.name.startswith("10 ") for c in o.users_collection)
            and not o.get("hinge")))
    objects.sort(key=hidden)
    cuts={}
    islands=[];envelopes=[]
    def fixture(ob):
        # Body masks are powers of two, shared with the compact flight history.
        if ob.get("hinge"):return 128
        rail=ob['rail']
        if rail=='bonnet':return 192
        if rail=='mirror':return 1 if ob.data.vertices[0].co.x<0 else 2
        if ob['assembly']=='wing':return 4
        if rail=='blade' and ob.data.vertices[0].co.y>0:return 8
        if rail=='plate':return 16
        if rail=='nozzle':return 32 if ob.data.vertices[0].co.x<0 else 64
        return 0
    for o in objects:
        m=o.data;group=o['assembly']
        if group=='guide':continue
        if 'envelope' in o:
            pts=[[round(x*10000)*.0001 for x in game(o.matrix_world@v.co)] for v in m.vertices]
            envelopes.append([o['envelope'],pts,[list(f.vertices) for f in m.polygons]])
        material=m.materials[0].name
        kind,color,_,_,response=palette[material]
        if any(c.name.startswith('17 ') for c in o.users_collection):kind='service'
        if any(c.name.startswith("16 ") for c in o.users_collection):kind='pilot'
        wiper=(any(c.name.startswith("15 ") for c in o.users_collection) and
                o.name.split('.')[0] in ('Rivet','Blade','Wiper arm','Foil'))
        if wiper:
            kind='wiper'
            spindle=1 if sum(v.co.x for v in o.data.vertices)>.19*len(o.data.vertices) else 0
        part=streams[group,kind]
        pos,norm,tint,st,il,ir,iside,faces,*_=part
        if hidden(o):cuts.setdefault((group,kind),(len(pos)//3,len(faces)//3))
        raw=hx(color) if kind not in ['paint','glass','vent'] else (1.,1.,1.)
        t=o.matrix_world.copy();nm=t.to_3x3().inverted().transposed()
        m.calc_loop_triangles()
        smooth={};flat={};cache={}
        wheel=group not in ['body','sport','wing']
        if wheel:
            # Positions in Blender show the assembled car. The hub rotates about its local origin.
            hub=Vector(o['wheelOrigin'])
        attr=m.attributes.get('Atlas')
        seal=m.attributes.get('Seal')
        cover=m.attributes.get('Contact')
        keys=m.shape_keys.key_blocks if m.shape_keys else {}
        def setup(j,n):
            sk=keys.get(n);a=m.attributes.get('Abrasion '+str(j))
            return (sk.data if sk else None,a.data if a else None)
        jig=[setup(i,n) for i,n in enumerate(('Near left','Near right','Door'))]
        kk+=len(keys)
        def index(i,f):
            key=(i,f.index) if not f.use_smooth else i
            if key in cache:return cache[key]
            out=cache[key]=len(pos)//3
            v=m.vertices[i];p=t@v.co
            co=game(p)
            if wheel:co-=hub
            n=game(nm@(v.normal if f.use_smooth else f.normal)).normalized()
            if n.length<.5:n=game(nm@f.normal).normalized()
            pos.extend(round(x*10000) for x in co)
            norm.extend(round(x*32767) for x in n)
            ao=(seal.data[i].value if seal else 1)*(cover.data[i].value if cover else 1)
            tint.extend(round(clamp(x*ao)*255) for x in raw)
            u,vv=attr.data[i].vector if attr else (response,0.)
            if wiper:vv=spindle
            if material=='Ceramic' and wheel:u,vv=1.25,1. if group=='front' else 0.
            st.extend((round((4.5 if 'envelope' in o else u)*4096),round(vv*4096)))
            if not wheel:
                for buffer,(sk,wear) in zip((il,ir,iside),jig):
                    if sk is not None:
                        dp=game(t@sk[i].co-p)
                        buffer.extend([round(a*10000) for a in dp]+[round(10000*wear[i].value) if wear else 0])
                    else:buffer.extend((0,0,0,0))
            return out
        bit=fixture(o)
        start=len(faces)
        for tri in m.loop_triangles:
            f=m.polygons[tri.polygon_index]
            ids=[index(i,f) for i in tri.vertices]
            if len(set(ids))<3:continue
            if max(ids)>=32767:raise OverflowError('Split '+group+'/'+kind)
            faces.extend(ids)
        if bit:islands.append([group,kind,bit,start,len(faces)-start])
        total+=len(m.vertices)
    header=[];binary=bytearray()
    for (group,kind),buffers in sorted(streams.items()):
        count=len(buffers[0])//3;tri=len(buffers[7])//3
        header.append((group,kind,count,tri,*cuts.get((group,kind),())))
        for ar in buffers[:8]:binary.extend(ar.tobytes())
    (ROOT/'workshop'/'bulkheads.json').write_text(json.dumps(envelopes,separators=(',',':')))
    raw=zlib.compress(bytes(binary),6)
    manifest=dict(version=2,groups=header,islands=islands,bytes=len(binary),data=base64.b64encode(raw).decode('ascii'))
    text='// Vela • indexed Blender mesh streams and local deformation keys\nconst velaAsset='+json.dumps(manifest,separators=(',',':'))+';\n'
    (ROOT/'assets'/'vela.js').write_text(text,encoding='utf8',newline='\n')
    report=dict(components=len(objects),vertices=total,keys=kk,encodedVertices=sum(r[2] for r in header),
                triangles=sum(r[3] for r in header),rawBytes=len(binary),packedBytes=len(raw),scriptBytes=len(text.encode()),
                hash=hashlib.sha256(bytes(binary)).hexdigest())
    print('VELA',report)
    (ROOT/'workshop'/'parts.json').write_text(json.dumps({**report,'groups':header},indent=2))
if __name__=='__main__':write()
