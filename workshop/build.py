import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'workshop'))
sys.dont_write_bytecode=True
from metal import *
from rails import keys
from write import write
from importlib import import_module
start=time.time()
setup()
for piece in ('tail','cell','nose','rolling','bulkheads','occupant','cooling'):
    if (ROOT/'workshop'/(piece+'.py')).is_file():import_module(piece).model()
bpy.context.view_layer.update()
print('Formed',round(time.time()-start,3))
for o in list(bpy.context.scene.objects):
    if o.type=='MESH' and 'rail' in o:keys(o)
print('Rigged',round(time.time()-start,3))
if final:
    from shadows import bake
    bake()
bpy.context.view_layer.update()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='MATERIAL';view.shading.light='STUDIO'
            view.shading.show_cavity=True;view.shading.cavity_type='WORLD'
            view.overlay.show_floor=False;view.overlay.show_axis_x=False;view.overlay.show_axis_y=False
            r=view.region_3d;r.view_location=(0,0,.578);r.view_distance=6.08
            r.view_rotation=(-V(-3.8,-5.9,1.74)).to_track_quat('-Z','Y')
            view.lens=58
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Vela - Atelier.blend'),compress=True)
write()
print('Workshop seconds',round(time.time()-start,3))
