"""blender -b MASTER.blend --python look.py -- PACKET OUT.png view,view.. : clay or coat beside the reference at the same scale."""
import bpy, sys, numpy as np, math as m
from mathutils import Vector
P, out, views = sys.argv[sys.argv.index('--')+1:][:3]
s = bpy.context.scene; coat = 'Coat' in bpy.data.objects['Master'].data.color_attributes and 'clay' not in out
s.render.engine = 'BLENDER_WORKBENCH'; d = s.display.shading; d.light = 'STUDIO'; d.show_cavity = not coat; d.color_type = 'VERTEX' if coat else 'SINGLE'; d.single_color = (.6,.53,.48)
baked = bool(bpy.data.objects['Master'].data.materials) and 'clay' not in out; coat = coat or baked
if coat:                                                        # soft daylight like the references, no gloss
    s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = 8
    if not baked:
        mt = bpy.data.materials.new('Coat'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Coat'
        nt.links.new(at.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .85; bs.inputs['Specular IOR Level'].default_value = .12
        ob = bpy.data.objects['Master']; ob.data.materials.clear(); ob.data.materials.append(mt)
    for e, r in ((2.0,(.35,-.35,.3)),): li = bpy.data.lights.new('l','SUN'); li.energy = e; li.angle = .5; lo = bpy.data.objects.new('l',li); lo.rotation_euler = r; s.collection.objects.link(lo)
s.view_settings.view_transform = 'Standard'; w = bpy.data.worlds.new('w'); s.world = w; w.color = (.24,.215,.22)
if coat: w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.27,.24,.25,1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
W, H = 768, 512; s.render.resolution_x, s.render.resolution_y = W, H
c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o
# reference, crop (x,y,w), azimuth, elevation, target px, field width px
V = dict(side=('side',(0,0,1536),-90,1,(768,361),1536), quarter=('quarter',(0,0,1536),-46,5,(770,361),1420), front=('front',(0,0,1536),0,3.5,(950,372),1230), rear=('rear',(0,0,1536),-141,9,(790,350),1500),
         headside=('side',(1080,120,390),-90,1,(1275,618),390), headquarter=('quarter',(990,100,420),-38,5,(1258,618),400), headfront=('front',(530,20,480),0,3.5,(1300,612),390),
         headrear=('rear',(850,60,420),-141,9,(1190,600),420), pawfront=('front',(470,780,600),0,6,(1000,70),520),
         paws=('side',(480,700,660),-90,1,(810,63),660))
V['ear'] = ('front',(585,30,150),0,3.5,(1190,665),390)
tiles = []
if '--drink' in sys.argv:                                       # show the reduced model at the water
    import os; ob = bpy.data.objects['Master']; f = bpy.data.filepath; ob.data.vertices.foreach_set('co', np.load(f[:-6]+'.npz')['drink'].astype('f').ravel()); ob.data.update()
    if 'Whiskers' in bpy.data.objects: bpy.data.objects['Whiskers'].hide_render = True
if coat: hl = bpy.data.lights.new('h','SUN'); hl.energy = 1.1; hl.angle = .8; head = bpy.data.objects.new('h',hl); s.collection.objects.link(head)
for v in views.split(','):
    ref, (cx,cy,cw), az, el, t, field = V[v]; az, el = m.radians(az), m.radians(el); D = 42
    c.sensor_fit = 'HORIZONTAL'; c.angle = 2*m.atan(field/100/2/D); T = Vector(((t[0]-800)/100, 0, t[1]/100))
    q = Vector((m.cos(az)*m.cos(el), m.sin(az)*m.cos(el), m.sin(el))); o.location = T+q*D; o.rotation_euler = q.to_track_quat('Z','Y').to_euler()
    if coat: head.rotation_euler = o.rotation_euler
    f = f'{out[:-4]}-{v}.png'; s.render.filepath = f; bpy.ops.render.render(write_still=True)
    def px(path, box=None):
        g = bpy.data.images.load(path, check_existing=False); a = np.empty(g.size[0]*g.size[1]*4,'f'); g.pixels.foreach_get(a); a = a.reshape(g.size[1], g.size[0], 4)[::-1]
        if box: x0,y0,ww = box; hh = ww*H//W; yy = (np.arange(H)*hh/H+y0).astype(int).clip(0,a.shape[0]-1); xx = (np.arange(W)*ww/W+x0).astype(int).clip(0,a.shape[1]-1); a = a[yy][:,xx]
        return a
    tiles.append(np.concatenate([px(f'{P}/{ref}.png',(cx,cy,cw)), px(f)], 1))
a = np.concatenate(tiles, 0)[::-1]; g = bpy.data.images.new('b', a.shape[1], a.shape[0]); g.pixels.foreach_set(a.astype('f').ravel()); g.filepath_raw = out; g.file_format = 'PNG'; g.save()
