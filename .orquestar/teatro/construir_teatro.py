"""
Construye el teatro completo de La Divine a escala real en Blender 5 (Cycles), 360 grados:
- Escenario con tablas reales (wood_floor_worn CC0), proscenio curvo de caoba, escalones y 7 candilejas
- Arco de proscenio dorado tallado, bambalina festoneada, telones laterales recogidos con cordones, patas y foro
- 447 butacas exactas desde divine_datos.json (malla hero con costuras, madera nogal y UV limpio para AO)
- Gradas alfombradas, barandas ornamentadas de Anfiteatro y Galeria, 2 niveles de palcos laterales con divisiones
- Muro trasero con puertas de sala y damasco, techo artesonado con cupula dorada y arana central, apliques en 360°
- Etiqueta de grupo de horneo ('escenario' / 'sala') y preparacion para hornear GI en Cycles hacia WebGL2.

Convencion de coordenadas:
  divine.js: x (izq - / der +), y (arriba +), z (escenario -8..0, sala +4..+24.7)
  Blender:   X = x, Y = -z (escenario en +Y de 0 a +8, sala en -Y de -4 a -24.7), Z = y
"""

import os
import json
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATOS_PATH = os.path.join(BASE_DIR, "divine_datos.json")
TEX_DIR = os.path.join(BASE_DIR, "texturas")
BLEND_OUT = os.path.join(BASE_DIR, "teatro_divine.blend")


def to_bl(x, y, z):
    """Convierte (x, y, z) de divine.js a (X, Y, Z) en Blender."""
    return Vector((x, -z, y))


def limpia_escena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def carga_tex(nombre, mapa, non_color=False):
    carpeta = os.path.join(TEX_DIR, nombre)
    if not os.path.isdir(carpeta):
        return None
    for ext in ("jpg", "png", "exr"):
        ruta = os.path.join(carpeta, f"{nombre}_{mapa}.{ext}")
        if os.path.isfile(ruta):
            img = bpy.data.images.load(ruta, check_existing=True)
            img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
            return img
    return None


def proyecta_uv_caja(mesh, escala=1.0):
    """Genera UVMap metrico uniforme (triplanar por cara) para texturas tileables nitidas en WebGL2."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * escala, co.y * escala
            elif ax >= ay and ax >= az:
                u, v = co.y * escala, co.z * escala
            else:
                u, v = co.x * escala, co.z * escala
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def crea_materiales():
    """Materiales PBR fisicos con texturas CC0 de Poly Haven."""
    mats = {}

    def nuevo(nombre):
        m = bpy.data.materials.new(nombre)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        out.location = (600, 0)
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.location = (250, 0)
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
        return m, nt, bsdf, out

    def agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV', rot=(0, 0, 0)):
        tc = nt.nodes.new('ShaderNodeTexCoord')
        tc.location = (-950, 0)
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.location = (-750, 0)
        mp.inputs['Scale'].default_value = escala
        mp.inputs['Rotation'].default_value = rot
        nt.links.new(tc.outputs[coord], mp.inputs['Vector'])
        return mp

    def nodo_tex(nt, img, vec_out, loc, box=False):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        t.location = loc
        if box:
            t.projection = 'BOX'
            t.projection_blend = 0.25
        nt.links.new(vec_out, t.inputs['Vector'])
        return t

    # 1. Tablas del escenario (wood_floor_worn CC0)
    m, nt, bsdf, _ = nuevo("tablas")
    mp = agrega_mapping(nt, escala=(3.8, 2.8, 1.0), coord='UV', rot=(0, 0, math.pi / 2))
    img_d = carga_tex("wood_floor_worn", "Diffuse", False)
    img_r = carga_tex("wood_floor_worn", "Rough", True)
    img_n = carga_tex("wood_floor_worn", "nor_gl", True)
    if img_d:
        td = nodo_tex(nt, img_d, mp.outputs['Vector'], (-480, 220))
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (-200, 220)
        hsv.inputs['Hue'].default_value = 0.492
        hsv.inputs['Saturation'].default_value = 1.12
        hsv.inputs['Value'].default_value = 0.68
        nt.links.new(td.outputs['Color'], hsv.inputs['Color'])
        nt.links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])
    if img_r:
        tr = nodo_tex(nt, img_r, mp.outputs['Vector'], (-480, -40))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -40)
        mr.inputs['To Min'].default_value = 0.20
        mr.inputs['To Max'].default_value = 0.68
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    if img_n:
        tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -320))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -320)
        nm.inputs['Strength'].default_value = 0.85
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.50
    bsdf.inputs['Coat Weight'].default_value = 0.14
    bsdf.inputs['Coat Roughness'].default_value = 0.32
    mats["tablas"] = m

    # 2. Madera oscura caoba/nogal (dark_wood CC0)
    m, nt, bsdf, _ = nuevo("madera")
    mp = agrega_mapping(nt, escala=(0.55, 0.55, 0.55), coord='Object')
    img_d = carga_tex("dark_wood", "Diffuse", False)
    img_r = carga_tex("dark_wood", "Rough", True)
    img_n = carga_tex("dark_wood", "nor_gl", True)
    if img_d:
        td = nodo_tex(nt, img_d, mp.outputs['Vector'], (-480, 200), box=True)
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (-180, 200)
        hsv.inputs['Hue'].default_value = 0.486
        hsv.inputs['Saturation'].default_value = 1.24
        hsv.inputs['Value'].default_value = 0.36
        nt.links.new(td.outputs['Color'], hsv.inputs['Color'])
        nt.links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (0.09, 0.036, 0.020, 1.0)
    if img_r:
        tr = nodo_tex(nt, img_r, mp.outputs['Vector'], (-480, -40), box=True)
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -40)
        mr.inputs['To Min'].default_value = 0.24
        mr.inputs['To Max'].default_value = 0.56
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    if img_n:
        tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -300), box=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -300)
        nm.inputs['Strength'].default_value = 0.55
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Coat Weight'].default_value = 0.16
    bsdf.inputs['Coat Roughness'].default_value = 0.28
    mats["madera"] = m

    def crea_terciopelo(nombre, col_centro, col_borde, escala_tex=2.5, variacion_inst=False):
        m, nt, bsdf, _ = nuevo(nombre)
        mp = agrega_mapping(nt, escala=(escala_tex, escala_tex, escala_tex), coord='Object')
        img_r = carga_tex("velour_velvet", "Rough", True)
        img_n = carga_tex("velour_velvet", "nor_gl", True)

        lw = nt.nodes.new('ShaderNodeLayerWeight')
        lw.location = (-500, 380)
        lw.inputs['Blend'].default_value = 0.42
        ramp_v = nt.nodes.new('ShaderNodeValToRGB')
        ramp_v.location = (-260, 380)
        ramp_v.color_ramp.elements[0].position = 0.12
        ramp_v.color_ramp.elements[0].color = (*col_centro, 1.0)
        ramp_v.color_ramp.elements[1].position = 0.85
        ramp_v.color_ramp.elements[1].color = (*col_borde, 1.0)
        nt.links.new(lw.outputs['Facing'], ramp_v.inputs['Fac'])

        col_out = ramp_v.outputs['Color']
        if variacion_inst:
            oi = nt.nodes.new('ShaderNodeObjectInfo')
            oi.location = (-260, 140)
            mr_val = nt.nodes.new('ShaderNodeMapRange')
            mr_val.location = (-80, 140)
            mr_val.inputs['To Min'].default_value = 0.88
            mr_val.inputs['To Max'].default_value = 1.12
            nt.links.new(oi.outputs['Random'], mr_val.inputs['Value'])
            hsv = nt.nodes.new('ShaderNodeHueSaturation')
            hsv.location = (80, 260)
            nt.links.new(col_out, hsv.inputs['Color'])
            nt.links.new(mr_val.outputs['Result'], hsv.inputs['Value'])
            col_out = hsv.outputs['Color']

        nt.links.new(col_out, bsdf.inputs['Base Color'])
        if img_r:
            tr = nodo_tex(nt, img_r, mp.outputs['Vector'], (-480, -40), box=True)
            mr = nt.nodes.new('ShaderNodeMapRange')
            mr.location = (-160, -40)
            mr.inputs['To Min'].default_value = 0.72
            mr.inputs['To Max'].default_value = 0.94
            nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
            nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
        else:
            bsdf.inputs['Roughness'].default_value = 0.85
        if img_n:
            tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -300), box=True)
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nm.location = (-140, -300)
            nm.inputs['Strength'].default_value = 0.45
            nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
        bsdf.inputs['Specular IOR Level'].default_value = 0.16
        bsdf.inputs['Sheen Weight'].default_value = 0.95
        bsdf.inputs['Sheen Roughness'].default_value = 0.48
        bsdf.inputs['Sheen Tint'].default_value = (
            min(1.0, col_borde[0] * 1.45 + 0.15),
            min(1.0, col_borde[1] * 1.3 + 0.05),
            min(1.0, col_borde[2] * 1.3 + 0.05),
            1.0,
        )
        return m

    mats["telon"] = crea_terciopelo("telon", (0.11, 0.011, 0.016), (0.35, 0.036, 0.046), 1.8)
    mats["butaca_tela"] = crea_terciopelo("butaca_tela", (0.12, 0.012, 0.018), (0.36, 0.040, 0.050), 3.4, True)
    mats["foro"] = crea_terciopelo("foro", (0.055, 0.014, 0.017), (0.16, 0.038, 0.042), 1.2)
    mats["patas"] = crea_terciopelo("patas", (0.008, 0.008, 0.010), (0.024, 0.023, 0.026), 1.5)

    # 7. Alfombra roja (dirty_carpet CC0)
    m, nt, bsdf, _ = nuevo("alfombra")
    mp = agrega_mapping(nt, escala=(0.9, 0.9, 0.9), coord='Object')
    img_d = carga_tex("dirty_carpet", "Diffuse", False)
    img_n = carga_tex("dirty_carpet", "nor_gl", True)
    if img_d:
        td = nodo_tex(nt, img_d, mp.outputs['Vector'], (-480, 200), box=True)
        mix_t = nt.nodes.new('ShaderNodeMix')
        mix_t.data_type = 'RGBA'
        mix_t.blend_type = 'MULTIPLY'
        mix_t.location = (-160, 200)
        mix_t.inputs['Factor'].default_value = 0.92
        mix_t.inputs['B'].default_value = (0.36, 0.048, 0.058, 1.0)
        nt.links.new(td.outputs['Color'], mix_t.inputs['A'])
        nt.links.new(mix_t.outputs['Result'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (0.18, 0.024, 0.028, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.92
    bsdf.inputs['Sheen Weight'].default_value = 0.45
    if img_n:
        tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -280), box=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -280)
        nm.inputs['Strength'].default_value = 0.70
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["alfombra"] = m

    # 8. Oro antiguo patinado (metal_plate_02 CC0 + AO en hendiduras)
    m, nt, bsdf, _ = nuevo("oro")
    mp = agrega_mapping(nt, escala=(1.4, 1.4, 1.4), coord='Object')
    img_r = carga_tex("metal_plate_02", "Rough", True)
    img_n = carga_tex("metal_plate_02", "nor_gl", True)
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.location = (-420, 320)
    ao.inputs['Distance'].default_value = 0.18
    ao.samples = 16
    ramp_ao = nt.nodes.new('ShaderNodeValToRGB')
    ramp_ao.location = (-180, 320)
    ramp_ao.color_ramp.elements[0].position = 0.25
    ramp_ao.color_ramp.elements[0].color = (0.18, 0.11, 0.035, 1.0)
    ramp_ao.color_ramp.elements[1].position = 0.88
    ramp_ao.color_ramp.elements[1].color = (0.76, 0.54, 0.22, 1.0)
    nt.links.new(ao.outputs['AO'], ramp_ao.inputs['Fac'])
    nt.links.new(ramp_ao.outputs['Color'], bsdf.inputs['Base Color'])
    # Nota: en Cycles para que el horneo difuso capture bien el brillo calido del oro,
    # usamos Metallic=0.72 (el reflejo especular real se calcula en tiempo real en WebGL2!)
    bsdf.inputs['Metallic'].default_value = 0.72
    if img_r:
        tr = nodo_tex(nt, img_r, mp.outputs['Vector'], (-480, -20), box=True)
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -20)
        mr.inputs['To Min'].default_value = 0.24
        mr.inputs['To Max'].default_value = 0.52
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = 0.34
    if img_n:
        tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -260), box=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-180, -260)
        nm.inputs['Strength'].default_value = 0.45
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["oro"] = m

    # 9. Bronce / laton
    m, nt, bsdf, _ = nuevo("bronce")
    bsdf.inputs['Base Color'].default_value = (0.65, 0.46, 0.20, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.82
    bsdf.inputs['Roughness'].default_value = 0.25
    mats["bronce"] = m

    # 10. Damasco burdeos (floral_jacquard CC0 + painted_plaster_wall CC0)
    m, nt, bsdf, _ = nuevo("damasco")
    mp = agrega_mapping(nt, escala=(1.6, 1.6, 1.6), coord='Object')
    img_d = carga_tex("floral_jacquard", "Diffuse", False)
    img_n = carga_tex("floral_jacquard", "nor_gl", True)
    img_p = carga_tex("painted_plaster_wall", "Rough", True)
    if img_d:
        td = nodo_tex(nt, img_d, mp.outputs['Vector'], (-480, 220), box=True)
        ramp_d = nt.nodes.new('ShaderNodeValToRGB')
        ramp_d.location = (-180, 220)
        ramp_d.color_ramp.elements[0].position = 0.2
        ramp_d.color_ramp.elements[0].color = (0.15, 0.028, 0.032, 1.0)
        ramp_d.color_ramp.elements[1].position = 0.85
        ramp_d.color_ramp.elements[1].color = (0.33, 0.072, 0.072, 1.0)
        nt.links.new(td.outputs['Color'], ramp_d.inputs['Fac'])
        nt.links.new(ramp_d.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = (0.24, 0.048, 0.048, 1.0)
    if img_p:
        tp = nodo_tex(nt, img_p, mp.outputs['Vector'], (-480, -30), box=True)
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -30)
        mr.inputs['To Min'].default_value = 0.48
        mr.inputs['To Max'].default_value = 0.82
        nt.links.new(tp.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    if img_n:
        tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -280), box=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -280)
        nm.inputs['Strength'].default_value = 0.45
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Sheen Weight'].default_value = 0.25
    mats["damasco"] = m

    # 11. Yeso oscuro arquitectonico (painted_plaster_wall CC0)
    m, nt, bsdf, _ = nuevo("yeso")
    mp = agrega_mapping(nt, escala=(0.45, 0.45, 0.45), coord='Object')
    img_r = carga_tex("painted_plaster_wall", "Rough", True)
    img_n = carga_tex("painted_plaster_wall", "nor_gl", True)
    bsdf.inputs['Base Color'].default_value = (0.11, 0.052, 0.038, 1.0)
    if img_r:
        tr = nodo_tex(nt, img_r, mp.outputs['Vector'], (-480, -20), box=True)
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -20)
        mr.inputs['To Min'].default_value = 0.55
        mr.inputs['To Max'].default_value = 0.88
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    if img_n:
        tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-480, -280), box=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -280)
        nm.inputs['Strength'].default_value = 0.35
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["yeso"] = m

    # 12. Metal oscuro (focos y patas de butaca)
    m, nt, bsdf, _ = nuevo("metal_negro")
    bsdf.inputs['Base Color'].default_value = (0.032, 0.032, 0.035, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.80
    bsdf.inputs['Roughness'].default_value = 0.42
    mats["metal_negro"] = m

    # 13-15. Materiales emisivos (apliques, focos, candilejas, arana)
    m, nt, bsdf, _ = nuevo("aplique_luz")
    bsdf.inputs['Base Color'].default_value = (1.0, 0.88, 0.68, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.74, 0.40, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 22.0
    mats["aplique_luz"] = m

    m, nt, bsdf, _ = nuevo("foco_lente")
    bsdf.inputs['Base Color'].default_value = (1.0, 0.95, 0.85, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.88, 0.68, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 60.0
    mats["foco_lente"] = m

    m, nt, bsdf, _ = nuevo("candileja_luz")
    bsdf.inputs['Base Color'].default_value = (1.0, 0.85, 0.55, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.72, 0.36, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 34.0
    mats["candileja_luz"] = m

    # 16. Neblina volumetrica SOLO sobre el escenario (para renders de referencia Cycles)
    m = bpy.data.materials.new("humo")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (1.0, 0.91, 0.78, 1.0)
    vol.inputs['Anisotropy'].default_value = 0.52
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 0.35
    ns.inputs['Detail'].default_value = 3.0
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.25
    mr.inputs['From Max'].default_value = 0.75
    mr.inputs['To Min'].default_value = 0.004
    mr.inputs['To Max'].default_value = 0.011
    nt.links.new(tc.outputs['Object'], ns.inputs['Vector'])
    nt.links.new(ns.outputs['Fac'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], vol.inputs['Density'])
    nt.links.new(vol.outputs['Volume'], out.inputs['Volume'])
    mats["humo"] = m

    return mats


def link_obj(obj, col, grupo_bake=None):
    col.objects.link(obj)
    if grupo_bake:
        obj["bake_group"] = grupo_bake
    return obj


def crea_caja(nombre, centro, tam, mat, col, rot=(0, 0, 0), bevel=0.0, grupo="sala", uv_escala=0.6):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=tam, verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    mesh = bpy.data.meshes.new(nombre)
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=uv_escala)
    mesh.polygons.foreach_set('use_smooth', [bevel > 0] * len(mesh.polygons))
    obj = bpy.data.objects.new(nombre, mesh)
    obj.location = centro
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col, grupo)


def crea_esfera(nombre, centro, radio, escala, mat, col, rot=(0, 0, 0), seg=14, rings=8, grupo="sala"):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=radio)
    bmesh.ops.scale(bm, vec=escala, verts=bm.verts)
    mesh = bpy.data.meshes.new(nombre)
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=1.2)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(nombre, mesh)
    obj.location = centro
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col, grupo)


def crea_cilindro(nombre, centro, radio, profundidad, mat, col, rot=(0, 0, 0), seg=16, grupo="sala"):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=radio, radius2=radio, depth=profundidad)
    mesh = bpy.data.meshes.new(nombre)
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=1.0)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(nombre, mesh)
    obj.location = centro
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col, grupo)


def crea_escenario(SALA, mats, col):
    """Escenario con tablas, proscenio curvo de caoba, escalones laterales y 7 candilejas."""
    A = SALA["ancho"] / 2.0  # 7.0 m
    F = SALA["fondo"]        # 8.0 m
    PISO = SALA["piso"]      # -0.9 m

    def curva_apron(x):
        u = max(-1.0, min(1.0, x / (A + 0.35)))
        return -0.35 - 1.32 * (1.0 - u * u)

    # 1. Piso del escenario (tablas con UV metrico exacto para veta nitida a 25°)
    bm = bmesh.new()
    N = 48
    xs = [-A - 0.35 + (2 * (A + 0.35)) * i / N for i in range(N + 1)]
    front_v = [bm.verts.new((x, curva_apron(x), 0.0)) for x in xs]
    back_v = [bm.verts.new((x, F + 0.5, 0.0)) for x in xs]
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for i in range(N):
        f = bm.faces.new((front_v[i], front_v[i + 1], back_v[i + 1], back_v[i]))
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_layer].uv = (co.x / 3.2, co.y / 3.2)
    mesh = bpy.data.meshes.new("EscenarioPiso")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("EscenarioPiso", mesh)
    obj.data.materials.append(mats["tablas"])
    link_obj(obj, col, "escenario")

    # 2. Frente curvo de madera caoba del proscenio
    bm = bmesh.new()
    perfil = [
        (PISO, 0.06),
        (PISO + 0.10, 0.06),
        (PISO + 0.13, 0.02),
        (PISO + 0.16, 0.0),
        (-0.14, 0.0),
        (-0.10, 0.045),
        (-0.04, 0.055),
        (0.0, 0.04),
        (0.015, 0.01),
        (0.015, -0.05),
    ]
    rings = [[bm.verts.new((x, curva_apron(x) - off_y, z_val)) for x in xs] for z_val, off_y in perfil]
    for r in range(len(rings) - 1):
        for i in range(N):
            bm.faces.new((rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]))
    mesh = bpy.data.meshes.new("ProscenioFascia")
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=0.6)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new("ProscenioFascia", mesh)
    obj.data.materials.append(mats["madera"])
    link_obj(obj, col, "escenario")

    # Pilastras y marcos en la fascia curva
    n_pan = 12
    for i in range(n_pan + 1):
        u = -1.0 + 2.0 * i / n_pan
        x = u * (A - 0.15)
        y = curva_apron(x)
        ang = math.atan(2.64 * x / ((A + 0.35) ** 2))
        crea_caja(
            f"ProscenioPilastra_{i}",
            (x, y - 0.02, PISO / 2.0),
            (0.085, 0.055, abs(PISO) - 0.22),
            mats["madera"], col, rot=(0, 0, ang), bevel=0.008, grupo="escenario"
        )
        if i < n_pan:
            xm = (-1.0 + 2.0 * (i + 0.5) / n_pan) * (A - 0.15)
            ym = curva_apron(xm)
            angm = math.atan(2.64 * xm / ((A + 0.35) ** 2))
            ancho_p = (2.0 * (A - 0.15) / n_pan) - 0.18
            for z_bar in (PISO + 0.20, -0.18):
                crea_caja(
                    f"ProscenioMarco_{i}_{z_bar:.2f}",
                    (xm, ym - 0.015, z_bar),
                    (ancho_p, 0.035, 0.032),
                    mats["madera"], col, rot=(0, 0, angm), bevel=0.005, grupo="escenario"
                )

    # Filete de bronce en el borde del proscenio
    bm = bmesh.new()
    r1 = [bm.verts.new((x, curva_apron(x) - 0.048, -0.025)) for x in xs]
    r2 = [bm.verts.new((x, curva_apron(x) - 0.048, 0.004)) for x in xs]
    for i in range(N):
        bm.faces.new((r1[i], r1[i + 1], r2[i + 1], r2[i]))
    mesh = bpy.data.meshes.new("ProscenioFileteBronce")
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=1.0)
    obj = bpy.data.objects.new("ProscenioFileteBronce", mesh)
    obj.data.materials.append(mats["bronce"])
    link_obj(obj, col, "escenario")

    # Escalones laterales
    for lado in (-1, 1):
        for s in range(4):
            h_step = abs(PISO) / 4.0
            z_top = PISO + (s + 1) * h_step
            x_c = lado * (A + 0.45 + (3 - s) * 0.32)
            crea_caja(
                f"EscalonProsc_{lado}_{s}",
                (x_c, -0.55, (PISO + z_top) / 2.0),
                (0.36, 1.35, z_top - PISO),
                mats["madera"], col, bevel=0.008, grupo="escenario"
            )

    # 3. Candilejas (7 capuchas de bronce + lente emisiva)
    candilejas_pos = []
    n_cand = 7
    for i in range(n_cand):
        u = -0.78 + 1.56 * i / (n_cand - 1)
        x = u * A
        y = curva_apron(x) + 0.22
        ang = math.atan(2.64 * x / ((A + 0.35) ** 2))
        crea_caja(
            f"CandilejaCapucha_{i}", (x, y - 0.04, 0.042), (0.24, 0.14, 0.085),
            mats["bronce"], col, rot=(0.18, 0, ang), bevel=0.012, grupo="escenario"
        )
        crea_caja(
            f"CandilejaLente_{i}", (x, y + 0.03, 0.038), (0.19, 0.025, 0.052),
            mats["candileja_luz"], col, rot=(0.15, 0, ang), grupo="emisivo"
        )
        candilejas_pos.append((x, y + 0.08, 0.08, ang))

    # 4. Caja escenica
    crea_caja("CajaFondo", (0, F + 0.7, 4.5), (18.0, 0.3, 12.0), mats["patas"], col, grupo="escenario")
    for lado in (-1, 1):
        crea_caja(f"CajaLado_{lado}", (lado * 8.8, F / 2.0, 4.5), (0.3, F + 2.0, 12.0), mats["patas"], col, grupo="escenario")
    crea_caja("CajaTecho", (0, F / 2.0, 10.2), (18.0, F + 2.0, 0.3), mats["patas"], col, grupo="escenario")

    return candilejas_pos


def crea_proscenio_y_telones(SALA, mats, col):
    """Arco de proscenio dorado tallado, bambalina festoneada, telones laterales, patas y foro."""
    A = SALA["ancho"] / 2.0  # 7.0
    H = SALA["alto"]         # 7.0
    F = SALA["fondo"]        # 8.0
    PISO = SALA["piso"]      # -0.9

    def borde_arco():
        R = 1.25
        pts = []
        for i in range(10):
            pts.append((-A, 0.0 + (H - R) * i / 10.0))
        for i in range(12):
            th = math.pi - (math.pi / 2.0) * i / 11.0
            pts.append((-(A - R) + R * math.cos(th), (H - R) + R * math.sin(th)))
        for i in range(1, 20):
            u = i / 20.0
            x = -(A - R) + 2.0 * (A - R) * u
            pts.append((x, H + 0.22 * math.sin(u * math.pi)))
        for i in range(12):
            th = math.pi / 2.0 - (math.pi / 2.0) * i / 11.0
            pts.append(((A - R) + R * math.cos(th), (H - R) + R * math.sin(th)))
        for i in range(1, 11):
            pts.append((A, (H - R) * (1.0 - i / 10.0)))
        return pts

    arco_pts = borde_arco()

    # Muro de embocadura
    bm = bmesh.new()
    W_WALL = 12.6
    H_WALL = 11.6
    inner_f = [bm.verts.new((x, -0.02, z)) for (x, z) in arco_pts]
    inner_b = [bm.verts.new((x, 0.45, z)) for (x, z) in arco_pts]
    for i in range(len(arco_pts) - 1):
        bm.faces.new((inner_f[i], inner_f[i + 1], inner_b[i + 1], inner_b[i]))
    outer_pts = []
    for (x, z) in arco_pts:
        if x <= -A + 0.01 and z < H - 1.25:
            outer_pts.append((-W_WALL, z))
        elif x >= A - 0.01 and z < H - 1.25:
            outer_pts.append((W_WALL, z))
        else:
            ox = max(-W_WALL, min(W_WALL, x * (W_WALL / A)))
            outer_pts.append((ox, H_WALL))
    outer_f = [bm.verts.new((x, -0.02, z)) for (x, z) in outer_pts]
    for i in range(len(arco_pts) - 1):
        bm.faces.new((outer_f[i], outer_f[i + 1], inner_f[i + 1], inner_f[i]))
    for lado in (-1, 1):
        v1 = bm.verts.new((lado * A, -0.02, PISO))
        v2 = bm.verts.new((lado * W_WALL, -0.02, PISO))
        v3 = bm.verts.new((lado * W_WALL, -0.02, 0.0))
        v4 = bm.verts.new((lado * A, -0.02, 0.0))
        bm.faces.new((v1, v2, v3, v4) if lado > 0 else (v2, v1, v4, v3))
    mesh = bpy.data.meshes.new("MuroProscenio")
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=0.45)
    obj = bpy.data.objects.new("MuroProscenio", mesh)
    obj.data.materials.append(mats["yeso"])
    link_obj(obj, col, "escenario")

    # Marco dorado tallado multi-moldura del arco de proscenio
    perfil_marco = [
        (0.00, 0.25), (0.00, -0.04), (0.07, -0.10), (0.14, -0.08),
        (0.24, -0.22), (0.38, -0.28), (0.52, -0.24), (0.60, -0.15),
        (0.68, -0.18), (0.76, -0.13), (0.86, -0.22), (0.96, -0.18), (1.02, -0.02),
    ]
    bm = bmesh.new()
    rings = []
    n_p = len(arco_pts)
    for idx, (x, z) in enumerate(arco_pts):
        if idx == 0:
            dx, dz = arco_pts[1][0] - x, arco_pts[1][1] - z
        elif idx == n_p - 1:
            dx, dz = x - arco_pts[idx - 1][0], z - arco_pts[idx - 1][1]
        else:
            dx = arco_pts[idx + 1][0] - arco_pts[idx - 1][0]
            dz = arco_pts[idx + 1][1] - arco_pts[idx - 1][1]
        L = math.hypot(dx, dz) or 1.0
        nx, nz = -dz / L, dx / L
        orn = 0.022 * math.sin(idx * 2.3) * math.cos(idx * 0.7)
        ring = []
        for off_n, off_y in perfil_marco:
            bump_y = orn if (0.20 <= off_n <= 0.56 or 0.80 <= off_n <= 0.96) else 0.0
            ring.append(bm.verts.new((x + nx * off_n, off_y - bump_y, z + nz * off_n)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for j in range(len(perfil_marco) - 1):
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]))
    mesh = bpy.data.meshes.new("MarcoProscenioOro")
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=1.4)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new("MarcoProscenioOro", mesh)
    obj.data.materials.append(mats["oro"])
    link_obj(obj, col, "escenario")

    for lado in (-1, 1):
        crea_caja(f"PlintoArco_{lado}", (lado * (A + 0.52), -0.18, 0.25), (1.12, 0.42, 0.55), mats["oro"], col, bevel=0.02, grupo="escenario")
        crea_caja(f"PanelMuroLat_{lado}", (lado * 9.8, -0.05, 3.2), (3.8, 0.08, 6.4), mats["madera"], col, bevel=0.01, grupo="escenario")

    crea_caja("CornisaProscenio", (0.0, -0.26, H + 1.48), (17.2, 0.58, 0.34), mats["oro"], col, bevel=0.025, grupo="escenario")
    crea_caja("FrisoProscenio", (0.0, -0.14, H + 1.85), (17.6, 0.30, 0.45), mats["damasco"], col, grupo="escenario")
    crea_caja("CornisaAltaProscenio", (0.0, -0.32, H + 2.22), (18.0, 0.72, 0.28), mats["oro"], col, bevel=0.02, grupo="escenario")

    # 3. TELON PRINCIPAL RECOGIDO A LOS LADOS (pliegues suaves optimizados para tiempo real + Cycles)
    for lado in (-1, 1):
        bm = bmesh.new()
        nu, nv = 40, 28
        grid = []
        uv_layer = bm.loops.layers.uv.new("UVMap")
        for j in range(nv + 1):
            v = j / nv
            z = 7.15 * (1.0 - v)
            if v < 0.70:
                t = v / 0.70
                inner_off = 3.25 * (1.0 - 0.68 * (t ** 1.35))
            else:
                t = (v - 0.70) / 0.30
                inner_off = 3.25 * (0.32 + 0.14 * math.sin(t * math.pi * 0.65))
            pinch = math.exp(-((v - 0.70) / 0.085) ** 2)
            row = []
            for i in range(nu + 1):
                u = i / nu
                x_base = lado * (A + 0.15 - u * inner_off)
                n_folds = 10.0
                fold_amp = (0.14 + 0.07 * u) * (1.0 - 0.48 * pinch) * (0.85 + 0.25 * v)
                phase = u * n_folds * 2.0 * math.pi + 0.35 * math.sin(v * 3.5 + u * 4.0)
                y_fold = 0.58 + fold_amp * math.sin(phase) + 0.032 * math.sin(u * 21.0 + v * 4.0)
                if v > 0.94:
                    y_fold -= (v - 0.94) * 1.1 * (0.5 + 0.5 * math.sin(phase))
                x_shift = lado * 0.028 * math.cos(phase) * (1.0 - pinch)
                row.append(bm.verts.new((x_base + x_shift, y_fold, z)))
            grid.append(row)
        for j in range(nv):
            for i in range(nu):
                f_v = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
                f = bm.faces.new(f_v if lado < 0 else tuple(reversed(f_v)))
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_layer].uv = (co.x * 1.4, co.z * 1.4)
        mesh = bpy.data.meshes.new(f"TelonLado_{lado}")
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(f"TelonLado_{lado}", mesh)
        obj.data.materials.append(mats["telon"])
        link_obj(obj, col, "escenario")

        # Cordon dorado
        bm = bmesh.new()
        n_c = 20
        rad = 0.044
        pts_c = [
            Vector((lado * (A + 0.12 - 1.08 * (k / n_c)), 0.36 + 0.36 * math.sin((k / n_c) * math.pi), 2.15 - 0.18 * math.sin((k / n_c) * math.pi)))
            for k in range(n_c + 1)
        ]
        rings_c = [
            [bm.verts.new((pt.x, pt.y + rad * math.cos(s * 2.0 * math.pi / 8.0), pt.z + rad * math.sin(s * 2.0 * math.pi / 8.0))) for s in range(8)]
            for pt in pts_c
        ]
        for k in range(n_c):
            for s in range(8):
                sn = (s + 1) % 8
                bm.faces.new((rings_c[k][s], rings_c[k + 1][s], rings_c[k + 1][sn], rings_c[k][sn]))
        mesh = bpy.data.meshes.new(f"CordonTelon_{lado}")
        bm.to_mesh(mesh)
        bm.free()
        proyecta_uv_caja(mesh, escala=2.0)
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(f"CordonTelon_{lado}", mesh)
        obj.data.materials.append(mats["oro"])
        link_obj(obj, col, "escenario")

    # 4. BAMBALINA FESTONEADA SUPERIOR (5 festones drapeados + faldilla plisada)
    n_swags = 5
    swag_w = (2.0 * A) / n_swags
    for s in range(n_swags):
        x0 = -A + s * swag_w
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        nu, nv = 22, 16
        grid = []
        caida = 1.48 if s in (1, 2, 3) else 1.25
        for j in range(nv + 1):
            v = j / nv
            row = []
            for i in range(nu + 1):
                u = i / nu
                x = x0 + u * swag_w
                arch_top = 0.22 * math.sin(((x + A) / (2.0 * A)) * math.pi)
                z_top = H + 0.12 + arch_top
                sag = math.sin(u * math.pi) ** 0.85
                z = z_top - v * (0.38 + caida * sag)
                fold_v = math.sin(v * 6.5 * math.pi) * (0.095 * sag + 0.025)
                y = 0.38 + fold_v - 0.06 * math.sin(v * math.pi)
                row.append(bm.verts.new((x, y, z)))
            grid.append(row)
        for j in range(nv):
            for i in range(nu):
                f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_layer].uv = (co.x * 1.4, co.z * 1.4)
        mesh = bpy.data.meshes.new(f"BambalinaFeston_{s}")
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(f"BambalinaFeston_{s}", mesh)
        obj.data.materials.append(mats["telon"])
        link_obj(obj, col, "escenario")

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    nu, nv = 64, 6
    grid = []
    for j in range(nv + 1):
        v = j / nv
        z = 7.35 - v * 1.65
        grid.append([bm.verts.new((-A + 2.0 * A * (i / nu), 0.78 + 0.075 * math.sin((i / nu) * 24.0 * 2.0 * math.pi), z)) for i in range(nu + 1)])
    for j in range(nv):
        for i in range(nu):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for loop in f.loops:
                loop[uv_layer].uv = (loop.vert.co.x * 1.4, loop.vert.co.z * 1.4)
    mesh = bpy.data.meshes.new("BambalinaFaldilla")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new("BambalinaFaldilla", mesh)
    obj.data.materials.append(mats["telon"])
    link_obj(obj, col, "escenario")

    # 5. PATAS LATERALES NEGRAS (3 pares)
    for k, (py, pw) in enumerate([(1.7, 1.85), (3.8, 1.55), (5.8, 1.35)]):
        for lado in (-1, 1):
            bm = bmesh.new()
            uv_layer = bm.loops.layers.uv.new("UVMap")
            nu, nv = 14, 8
            grid = [
                [bm.verts.new((lado * (A + 0.4 - (i / nu) * pw), py + 0.065 * math.sin((i / nu) * 5.0 * 2.0 * math.pi + k), 7.6 * (1.0 - j / nv))) for i in range(nu + 1)]
                for j in range(nv + 1)
            ]
            for j in range(nv):
                for i in range(nu):
                    f_v = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
                    f = bm.faces.new(f_v if lado < 0 else tuple(reversed(f_v)))
                    for loop in f.loops:
                        loop[uv_layer].uv = (loop.vert.co.x * 1.2, loop.vert.co.z * 1.2)
            mesh = bpy.data.meshes.new(f"Pata_{k}_{lado}")
            bm.to_mesh(mesh)
            bm.free()
            mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
            obj = bpy.data.objects.new(f"Pata_{k}_{lado}", mesh)
            obj.data.materials.append(mats["patas"])
            link_obj(obj, col, "escenario")

    # 6. TELON DE FORO (pliegues profundos reales)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    nu, nv = 96, 12
    grid = []
    for j in range(nv + 1):
        v = j / nv
        z = 7.8 * (1.0 - v)
        row = []
        for i in range(nu + 1):
            u = i / nu
            x = -7.6 + 15.2 * u
            fold = 0.13 * math.sin(u * 30.0 * 2.0 * math.pi + 0.4 * math.sin(u * 9.0)) + 0.035 * math.sin(u * 60.0 * 2.0 * math.pi)
            hem = -0.06 * max(0.0, (v - 0.92) / 0.08)
            row.append(bm.verts.new((x, F - 0.45 + fold + hem, z)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for loop in f.loops:
                loop[uv_layer].uv = (loop.vert.co.x * 1.0, loop.vert.co.z * 1.0)
    mesh = bpy.data.meshes.new("TelonForo")
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new("TelonForo", mesh)
    obj.data.materials.append(mats["foro"])
    link_obj(obj, col, "escenario")

    # 7. Barra de focos cenitales + 5 carcasas de Fresnel visibles
    crea_caja("VaraFocos", (0.0, 1.55, 6.22), (10.5, 0.06, 0.06), mats["metal_negro"], col, grupo="escenario")
    focos_pos = []
    for i, fx in enumerate([-3.4, -1.7, 0.0, 1.7, 3.4]):
        crea_cilindro(
            f"FocoCarcasa_{i}", (fx, 1.55, 5.95), 0.11, 0.30,
            mats["metal_negro"], col, rot=(math.radians(-22), math.radians(fx * 3.0), 0), seg=14, grupo="escenario"
        )
        crea_cilindro(
            f"FocoLente_{i}", (fx, 1.60, 5.81), 0.085, 0.02,
            mats["foco_lente"], col, rot=(math.radians(-22), math.radians(fx * 3.0), 0), seg=14, grupo="emisivo"
        )
        focos_pos.append((fx, 1.62, 5.75))

    return focos_pos


def crea_malla_butaca(mats):
    """
    Malla hero optimizada (~900 tris) de butaca clasica de teatro con:
    - Respaldo curvo acolchado en terciopelo + ribete de costura + carcasa/coronacion de nogal
    - Cojin de asiento redondeado en terciopelo
    - Apoyabrazos esculpidos de nogal + paneles laterales + pies metalicos
    - Incluye UVMap (tileable) y UVAO (no solapado) para hornear AO en Cycles.
    """
    partes = []

    def sub_caja(centro, tam, mat_idx, rot=(0, 0, 0), bevel=0.015, seg=2, curva_x=0.0, taper_top=1.0, sub_cuts=0):
        sbm = bmesh.new()
        bmesh.ops.create_cube(sbm, size=1.0)
        if sub_cuts > 0:
            bmesh.ops.subdivide_edges(sbm, edges=list(sbm.edges), cuts=sub_cuts, use_grid_fill=True)
        bmesh.ops.scale(sbm, vec=tam, verts=sbm.verts)
        if bevel > 0 and sub_cuts == 0:
            bmesh.ops.bevel(sbm, geom=list(sbm.edges), offset=bevel, segments=seg, affect='EDGES', clamp_overlap=True)
        for v in sbm.verts:
            if taper_top != 1.0:
                t_z = (v.co.z / (tam[2] * 0.5) + 1.0) * 0.5
                v.co.x *= 1.0 + (taper_top - 1.0) * (t_z ** 2)
                if v.co.z > 0:
                    ux = abs(v.co.x) / (tam[0] * 0.5 + 1e-5)
                    v.co.z -= 0.042 * (ux ** 2.2) * (v.co.z / (tam[2] * 0.5))
            if abs(curva_x) > 1e-4:
                ux = v.co.x / (tam[0] * 0.5 + 1e-5)
                v.co.y += curva_x * (ux ** 2)
                uz = v.co.z / (tam[2] * 0.5 + 1e-5)
                puff = max(0.0, 1.0 - 0.55 * ux * ux - 0.45 * uz * uz)
                v.co.y += (0.020 if v.co.y > 0 else -0.008) * puff
        mat_xform = Matrix.Translation(centro) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(sbm, matrix=mat_xform, verts=sbm.verts)
        for f in sbm.faces:
            f.material_index = mat_idx
            f.smooth = True
        partes.append(sbm)

    # Respaldo acolchado en terciopelo (curvado y abombado)
    sub_caja((0.0, -0.18, 0.65), (0.455, 0.095, 0.60), 0, rot=(math.radians(-10.0), 0, 0), curva_x=0.044, taper_top=0.92, sub_cuts=3)
    # Carcasa / borde superior de madera caoba detras del respaldo
    sub_caja((0.0, -0.226, 0.655), (0.474, 0.032, 0.618), 1, rot=(math.radians(-10.0), 0, 0), curva_x=0.046, taper_top=0.92, sub_cuts=3)
    # Cojin del asiento
    sub_caja((0.0, 0.05, 0.41), (0.45, 0.43, 0.118), 0, rot=(math.radians(-4.0), 0, 0), bevel=0.036, seg=2)
    # Base de madera bajo el cojin
    sub_caja((0.0, 0.04, 0.342), (0.44, 0.38, 0.03), 1, bevel=0.006, seg=1)
    # Apoyabrazos de madera caoba + costados + pies
    for s in (-1, 1):
        sub_caja((s * 0.245, 0.03, 0.60), (0.058, 0.44, 0.046), 1, rot=(math.radians(-2.0), 0, 0), bevel=0.016, seg=2)
        sub_caja((s * 0.245, 0.01, 0.30), (0.040, 0.34, 0.56), 1, bevel=0.008, seg=1)
        sub_caja((s * 0.245, 0.02, 0.025), (0.054, 0.42, 0.05), 2, bevel=0.005, seg=1)

    final_bm = bmesh.new()
    for sbm in partes:
        tmp = bpy.data.meshes.new("_tmp_b")
        sbm.to_mesh(tmp)
        sbm.free()
        final_bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)

    mesh = bpy.data.meshes.new("ButacaHeroMesh")
    final_bm.to_mesh(mesh)
    final_bm.free()
    proyecta_uv_caja(mesh, escala=2.2)
    mesh.materials.append(mats["butaca_tela"])
    mesh.materials.append(mats["madera"])
    mesh.materials.append(mats["metal_negro"])
    return mesh


def crea_butacas(BUTACAS, mats, col):
    """Instancia exactamente las 447 butacas desde divine_datos.json."""
    mesh_butaca = crea_malla_butaca(mats)
    rng = random.Random(1933)

    for idx, b in enumerate(BUTACAS):
        x, y, z = b["p"]
        loc = to_bl(x, y, z)
        obj = bpy.data.objects.new(f"Butaca_{idx:03d}_{b['zona']}_{b['fila']}{b['num']}", mesh_butaca)
        obj.location = loc
        if b["zona"] == "palco":
            dx = 0.0 - loc.x
            dy = 2.0 - loc.y
            yaw = math.atan2(-dx, dy) * 0.85 + rng.uniform(-0.015, 0.015)
        else:
            yaw = rng.uniform(-0.012, 0.012)
        obj.rotation_euler = (rng.uniform(-0.008, 0.008), rng.uniform(-0.006, 0.006), yaw)
        obj["seat_index"] = idx
        col.objects.link(obj)


def crea_pisos_y_balcones(BUTACAS, SALA, mats, col):
    """Gradas, barandas ornamentadas, 2 pisos de palcos laterales y sofito inferior."""
    PISO = SALA["piso"]

    filas_centro = {}
    for b in BUTACAS:
        if b["zona"] != "palco":
            filas_centro.setdefault((b["zona"], b["fila"]), []).append(b)

    crea_caja("PisoOrquesta", (0.0, -2.0, PISO - 0.15), (24.4, 4.4, 0.30), mats["alfombra"], col, grupo="sala")

    for (zona, fila), items in filas_centro.items():
        y_h = items[0]["p"][1]
        z_d = items[0]["p"][2]
        y_bl = -z_d
        prof = 0.92
        y_center = y_bl
        if fila == "F":
            crea_caja("PasilloVIPPlatea", (0.0, -8.65, -0.02 - 0.15), (24.4, 1.35, 0.30), mats["alfombra"], col, grupo="sala")
        if fila == "L":
            prof = 1.45
            y_center = y_bl + 0.25
        elif fila == "R":
            prof = 1.45
            y_center = y_bl + 0.25
        elif fila == "T":
            prof = 2.6
            y_center = y_bl - 0.8

        espesor = 0.45 if zona in ("anfi", "galeria") else (y_h - PISO + 0.30)
        crea_caja(f"Grada_{zona}_{fila}", (0.0, y_center, y_h - espesor / 2.0), (24.4, prof, espesor), mats["alfombra"], col, grupo="sala")
        crea_caja(f"CantoGrada_{zona}_{fila}", (0.0, y_bl + 0.46, y_h - 0.015), (15.8, 0.025, 0.03), mats["bronce"], col, grupo="sala")

    # Sofitos / techos bajos bajo Anfiteatro y Galeria (importantes al mirar atras!)
    crea_caja("LosaAnfi", (0.0, -18.5, 2.35), (24.4, 6.4, 0.35), mats["madera"], col, rot=(math.radians(-13.5), 0, 0), grupo="sala")
    crea_caja("LosaGaleria", (0.0, -24.2, 5.10), (24.4, 5.2, 0.35), mats["madera"], col, rot=(math.radians(-12.5), 0, 0), grupo="sala")
    # Cierre trasero bajo Anfiteatro (muro de acceso a platea detras de fila K)
    crea_caja("MuroFondoPlatea", (0.0, -15.65, 0.8), (24.4, 0.35, 2.8), mats["madera"], col, grupo="sala")
    crea_caja("MuroFondoAnfi", (0.0, -22.3, 4.1), (24.4, 0.35, 2.8), mats["madera"], col, grupo="sala")

    def crea_baranda_frontal(nombre, y_pos, z_piso, ancho, altura_topo, con_riel_bronce=False):
        z_top = z_piso + altura_topo
        h_frente = 1.15
        z_bot = z_top - h_frente
        crea_caja(f"{nombre}_Cuerpo", (0.0, y_pos, (z_bot + z_top) / 2.0), (ancho, 0.24, h_frente), mats["madera"], col, bevel=0.01, grupo="sala")
        crea_caja(f"{nombre}_Terciopelo", (0.0, y_pos, z_top + 0.045), (ancho + 0.04, 0.30, 0.11), mats["butaca_tela"], col, bevel=0.042, grupo="sala")
        crea_caja(f"{nombre}_OroSup", (0.0, y_pos + 0.14, z_top - 0.05), (ancho + 0.02, 0.09, 0.09), mats["oro"], col, bevel=0.015, grupo="sala")
        crea_caja(f"{nombre}_OroInf", (0.0, y_pos + 0.14, z_bot + 0.05), (ancho + 0.02, 0.11, 0.10), mats["oro"], col, bevel=0.015, grupo="sala")
        n_bays = 10
        bw = ancho / n_bays
        for i in range(n_bays):
            bx = -ancho / 2.0 + (i + 0.5) * bw
            crea_caja(f"{nombre}_Damasco_{i}", (bx, y_pos + 0.125, (z_bot + z_top) / 2.0), (bw - 0.24, 0.03, h_frente - 0.26), mats["damasco"], col, grupo="sala")
            crea_caja(f"{nombre}_Pil_{i}", (bx - bw / 2.0, y_pos + 0.135, (z_bot + z_top) / 2.0), (0.14, 0.06, h_frente - 0.14), mats["oro"], col, bevel=0.012, grupo="sala")
            crea_esfera(f"{nombre}_Medallon_{i}", (bx, y_pos + 0.15, (z_bot + z_top) / 2.0), 0.18, (1.45, 0.28, 0.95), mats["oro"], col, seg=12, rings=8, grupo="sala")
        if con_riel_bronce:
            z_rail = z_top + 0.24
            crea_caja(f"{nombre}_RielBronce", (0.0, y_pos, z_rail), (ancho, 0.032, 0.032), mats["bronce"], col, bevel=0.012, grupo="sala")
            for i in range(n_bays + 1):
                px = -ancho / 2.0 + i * bw
                crea_caja(f"{nombre}_PosteBronce_{i}", (px, y_pos, z_top + 0.14), (0.028, 0.028, 0.20), mats["bronce"], col, bevel=0.006, grupo="sala")

    crea_baranda_frontal("BarandaAnfi", -15.62, 2.72, 16.4, 0.64, con_riel_bronce=False)
    crea_baranda_frontal("BarandaGaleria", -22.25, 5.44, 19.6, 0.62, con_riel_bronce=True)

    # Palcos laterales (Nivel 1 real + Nivel 2 decorativo)
    pend = 0.25 / 1.40
    ang_palco = math.atan(pend)

    def z_palco(z_div):
        return 2.40 + (z_div - 3.0) * pend

    def remate_palco(nombre, lado, y_fin, z_top, h):
        """La baranda dobla en la punta de atras y llega al muro: sin esto la losa queda cortada en el aire."""
        x_in, x_out = 7.76, 12.05
        cx, ancho, z_c = lado * (x_in + x_out) / 2.0, x_out - x_in, z_top - h / 2.0
        crea_caja(f"{nombre}Cuerpo_{lado}", (cx, y_fin, z_c), (ancho, 0.24, h), mats["madera"], col, bevel=0.01, grupo="sala")
        crea_caja(f"{nombre}Velvet_{lado}", (cx - lado * 0.02, y_fin, z_top + 0.05), (ancho + 0.04, 0.32, 0.12), mats["butaca_tela"], col, bevel=0.045, grupo="sala")
        crea_caja(f"{nombre}OroSup_{lado}", (cx, y_fin - 0.14, z_top - 0.05), (ancho, 0.10, 0.09), mats["oro"], col, bevel=0.015, grupo="sala")
        crea_caja(f"{nombre}OroInf_{lado}", (cx, y_fin - 0.14, z_top - h + 0.05), (ancho, 0.12, 0.11), mats["oro"], col, bevel=0.015, grupo="sala")
        for k in range(2):
            xv = lado * (x_in + (k + 0.5) * ancho / 2.0)
            crea_caja(f"{nombre}Damasco_{lado}_{k}", (xv, y_fin - 0.12, z_c), (ancho / 2.0 - 0.26, 0.04, h - 0.26), mats["damasco"], col, grupo="sala")
            crea_caja(f"{nombre}Pilastra_{lado}_{k}", (lado * (x_in + 0.08 + k * ancho / 2.0), y_fin - 0.14, z_c), (0.16, 0.08, h - 0.10), mats["oro"], col, bevel=0.015, grupo="sala")
            crea_esfera(f"{nombre}Medallon_{lado}_{k}", (xv, y_fin - 0.16, z_c), 0.20, (1.45, 0.28, 0.95), mats["oro"], col, seg=12, rings=8, grupo="sala")

    for lado in (-1, 1):
        z_start, z_end = 0.2, 16.0  # adelante llega hasta el muro del escenario; atras lo cierra remate_palco
        z_mid = (z_start + z_end) / 2.0
        h_mid = z_palco(z_mid)
        largo = math.hypot(z_end - z_start, z_palco(z_end) - z_palco(z_start))
        crea_caja(f"PisoPalco_{lado}", (lado * 10.1, -z_mid, h_mid - 0.18), (4.4, largo, 0.36), mats["alfombra"], col, rot=(-ang_palco, 0, 0), grupo="sala")
        crea_caja(f"TechoBajoPalco_{lado}", (lado * 10.1, -z_mid, h_mid - 0.42), (4.4, largo, 0.16), mats["madera"], col, rot=(-ang_palco, 0, 0), grupo="sala")

        h_bar = 1.15
        z_top_mid = h_mid + 0.72
        z_c_bar = z_top_mid - h_bar / 2.0
        crea_caja(f"BarandaPalcoCuerpo_{lado}", (lado * 7.88, -z_mid, z_c_bar), (0.24, largo, h_bar), mats["madera"], col, rot=(-ang_palco, 0, 0), bevel=0.01, grupo="sala")
        crea_caja(f"BarandaPalcoVelvet_{lado}", (lado * 7.88, -z_mid, z_top_mid + 0.05), (0.32, largo + 0.06, 0.12), mats["butaca_tela"], col, rot=(-ang_palco, 0, 0), bevel=0.045, grupo="sala")
        in_x = lado * 7.74
        crea_caja(f"BarandaPalcoOroSup_{lado}", (in_x, -z_mid, z_top_mid - 0.05), (0.10, largo, 0.09), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.015, grupo="sala")
        crea_caja(f"BarandaPalcoOroInf_{lado}", (in_x, -z_mid, z_top_mid - h_bar + 0.05), (0.12, largo, 0.11), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.015, grupo="sala")

        n_vanos = 6
        for k in range(n_vanos):
            zv = z_start + (k + 0.5) * (z_end - z_start) / n_vanos
            hv = z_palco(zv) + 0.72 - h_bar / 2.0
            vano_l = largo / n_vanos
            crea_caja(f"PalcoDamasco_{lado}_{k}", (lado * 7.76, -zv, hv), (0.04, vano_l - 0.26, h_bar - 0.26), mats["damasco"], col, rot=(-ang_palco, 0, 0), grupo="sala")
            zp = z_start + k * (z_end - z_start) / n_vanos
            hp = z_palco(zp) + 0.72 - h_bar / 2.0
            crea_caja(f"PalcoPilastra_{lado}_{k}", (lado * 7.74, -zp, hp), (0.08, 0.16, h_bar - 0.10), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.015, grupo="sala")
            crea_esfera(f"PalcoMedallon_{lado}_{k}", (lado * 7.72, -zv, hv), 0.20, (0.28, 1.45, 0.95), mats["oro"], col, rot=(-ang_palco, 0, 0), seg=12, rings=8, grupo="sala")

        remate_palco("RematePalco", lado, -z_end, z_palco(z_end) + 0.72, h_bar + 0.10)

        # Nivel 2 de palcos superiores decorativos
        h_n2 = 6.35
        largo_2 = largo + 0.3
        z_fin_2 = z_mid + largo_2 / 2.0 * math.cos(ang_palco * 0.5)
        remate_palco("RematePalco2", lado, -z_fin_2, h_n2 + 0.775 + (z_fin_2 - z_mid) * pend * 0.5, 1.25)
        crea_caja(f"PisoPalco2_{lado}", (lado * 10.1, -z_mid, h_n2 - 0.15), (4.4, largo_2, 0.30), mats["alfombra"], col, rot=(-ang_palco * 0.5, 0, 0), grupo="sala")
        crea_caja(f"BarandaPalco2Cuerpo_{lado}", (lado * 7.98, -z_mid, h_n2 + 0.20), (0.24, largo_2, 1.15), mats["madera"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.01, grupo="sala")
        crea_caja(f"BarandaPalco2Velvet_{lado}", (lado * 7.98, -z_mid, h_n2 + 0.80), (0.30, largo_2, 0.11), mats["butaca_tela"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.04, grupo="sala")
        crea_caja(f"BarandaPalco2OroSup_{lado}", (lado * 7.84, -z_mid, h_n2 + 0.72), (0.10, largo_2, 0.09), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.015, grupo="sala")
        crea_caja(f"BarandaPalco2OroInf_{lado}", (lado * 7.84, -z_mid, h_n2 - 0.32), (0.12, largo_2, 0.11), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.015, grupo="sala")
        for k in range(n_vanos):
            zv = z_start + (k + 0.5) * (z_end - z_start) / n_vanos
            hv2 = h_n2 + 0.20 + (zv - z_mid) * pend * 0.5
            crea_caja(f"Palco2Damasco_{lado}_{k}", (lado * 7.86, -zv, hv2), (0.04, largo / n_vanos - 0.26, 0.88), mats["damasco"], col, rot=(-ang_palco * 0.5, 0, 0), grupo="sala")
            crea_esfera(f"Palco2Medallon_{lado}_{k}", (lado * 7.82, -zv, hv2), 0.19, (0.28, 1.4, 0.9), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), seg=12, rings=8, grupo="sala")

        # Cortinaje lateral junto a los palcos cerca del proscenio
        crea_caja(f"CortinaPalco_{lado}", (lado * 8.25, -2.0, 4.4), (0.28, 0.75, 2.8), mats["telon"], col, bevel=0.08, grupo="sala")


def crea_muros_techo_arana_y_apliques(mats, col):
    """Paredes 360°, muro trasero con puertas y arcos, techo artesonado con arana central y apliques."""
    W = 12.2
    Z_CEIL = 11.4
    Y_BACK = -26.8

    # Paredes laterales izquierda y derecha + puertas/arcos de acceso
    for lado in (-1, 1):
        crea_caja(f"MuroLatBase_{lado}", (lado * W, -13.4, 1.6), (0.35, 27.6, 5.6), mats["madera"], col, grupo="sala")
        crea_caja(f"MuroLatSup_{lado}", (lado * W, -13.4, 8.0), (0.35, 27.6, 7.4), mats["damasco"], col, grupo="sala")
        for y_p in (-2.5, -5.5, -8.5, -11.5, -14.5, -17.5, -20.5, -23.5):
            crea_caja(f"PilastraMuro_{lado}_{y_p:.0f}", (lado * (W - 0.18), y_p, 5.3), (0.28, 0.34, 12.4), mats["madera"], col, bevel=0.015, grupo="sala")
            crea_caja(f"FiletePilastra_{lado}_{y_p:.0f}", (lado * (W - 0.32), y_p, 5.3), (0.04, 0.08, 12.0), mats["oro"], col, grupo="sala")
        # Puertas laterales con marco dorado en el corredor de palcos
        for y_door in (-7.0, -13.0):
            z_d = 2.40 + (-y_door - 3.0) * (0.25 / 1.40) + 1.15
            crea_caja(f"PuertaPalco_{lado}_{y_door:.0f}", (lado * (W - 0.20), y_door, z_d), (0.10, 1.35, 2.25), mats["madera"], col, bevel=0.015, grupo="sala")
            crea_caja(f"DintelPalco_{lado}_{y_door:.0f}", (lado * (W - 0.25), y_door, z_d + 1.18), (0.16, 1.55, 0.14), mats["oro"], col, bevel=0.012, grupo="sala")
        crea_caja(f"CornisaLat_{lado}", (lado * (W - 0.35), -13.4, Z_CEIL - 0.35), (0.75, 27.2, 0.55), mats["oro"], col, bevel=0.03, grupo="sala")

    # Muro trasero 360° detras de Galeria T (con pilastras, zocalo, 3 puertas dobles y cornisa!)
    crea_caja("MuroTrasero", (0.0, Y_BACK, 5.5), (25.0, 0.4, 13.0), mats["damasco"], col, grupo="sala")
    crea_caja("ZocaloTrasero", (0.0, Y_BACK + 0.15, 6.2), (24.5, 0.22, 1.6), mats["madera"], col, grupo="sala")
    crea_caja("CornisaTrasera", (0.0, Y_BACK + 0.35, Z_CEIL - 0.35), (24.5, 0.72, 0.55), mats["oro"], col, bevel=0.03, grupo="sala")
    for x_p in (-9.6, -6.4, -3.2, 0.0, 3.2, 6.4, 9.6):
        crea_caja(f"PilastraTrasera_{x_p:.1f}", (x_p, Y_BACK + 0.22, 8.2), (0.34, 0.28, 6.4), mats["madera"], col, bevel=0.015, grupo="sala")
        crea_caja(f"FileteTrasero_{x_p:.1f}", (x_p, Y_BACK + 0.36, 8.2), (0.08, 0.04, 6.0), mats["oro"], col, grupo="sala")
    # 3 puertas dobles clasicas de acceso a Galeria
    for x_d in (-4.8, 0.0, 4.8):
        crea_caja(f"PuertaGaleria_{x_d:.1f}", (x_d, Y_BACK + 0.22, 7.05), (1.75, 0.12, 2.35), mats["madera"], col, bevel=0.015, grupo="sala")
        crea_caja(f"MarcoPuertaGal_{x_d:.1f}", (x_d, Y_BACK + 0.28, 8.30), (2.05, 0.20, 0.18), mats["oro"], col, bevel=0.015, grupo="sala")

    # Techo artesonado clasico con vigas y casetones
    crea_caja("TechoLosa", (0.0, -13.4, Z_CEIL + 0.25), (25.2, 27.6, 0.35), mats["yeso"], col, grupo="sala")
    for y_v in (-1.5, -5.5, -9.5, -13.5, -17.5, -21.5, -25.5):
        crea_caja(f"VigaTrans_{y_v:.0f}", (0.0, y_v, Z_CEIL - 0.18), (24.2, 0.55, 0.42), mats["madera"], col, bevel=0.02, grupo="sala")
        crea_caja(f"VigaOro_{y_v:.0f}", (0.0, y_v, Z_CEIL - 0.40), (24.0, 0.32, 0.08), mats["oro"], col, bevel=0.01, grupo="sala")
    for x_v in (-8.0, -4.0, 0.0, 4.0, 8.0):
        crea_caja(f"VigaLong_{x_v:.0f}", (x_v, -13.4, Z_CEIL - 0.18), (0.55, 26.8, 0.42), mats["madera"], col, bevel=0.02, grupo="sala")
        crea_caja(f"VigaLongOro_{x_v:.0f}", (x_v, -13.4, Z_CEIL - 0.40), (0.32, 26.6, 0.08), mats["oro"], col, bevel=0.01, grupo="sala")

    # GRAN ROSETON DORADO Y ARANA CENTRAL DE TECHO (a Z = 9.3..11.2, sobre el centro de la sala!)
    # Nunca bloquea la vista al escenario desde Galeria T (ojos en 7.08 mirando a 7.2) y hace espectacular mirar arriba!
    cx, cy = 0.0, -11.5
    # Roseton circular dorado en el techo
    crea_cilindro("RosetonTecho", (cx, cy, Z_CEIL - 0.12), 2.55, 0.22, mats["oro"], col, seg=28, grupo="sala")
    crea_cilindro("RosetonCentro", (cx, cy, Z_CEIL - 0.24), 1.65, 0.18, mats["damasco"], col, seg=24, grupo="sala")
    # Cadena / vastago central de bronce
    crea_cilindro("AranaVastago", (cx, cy, 10.25), 0.055, 1.9, mats["bronce"], col, seg=10, grupo="sala")
    # Dos anillos concentricos de bronce con bombillas calidas estilo teatro clasico
    apliques_pos = []
    for ring_idx, (rad_r, z_r, n_bulbs) in enumerate([(1.45, 9.65, 12), (0.85, 9.25, 8)]):
        # Anillo hecho de segmentos cortos
        for k in range(n_bulbs):
            a0 = k * 2.0 * math.pi / n_bulbs
            a1 = (k + 1) * 2.0 * math.pi / n_bulbs
            am = (a0 + a1) * 0.5
            seg_len = 2.0 * rad_r * math.sin(math.pi / n_bulbs) + 0.04
            crea_caja(
                f"AranaAro_{ring_idx}_{k}",
                (cx + rad_r * math.cos(am), cy + rad_r * math.sin(am), z_r),
                (0.06, seg_len, 0.09), mats["oro"], col, rot=(0, 0, am), bevel=0.01, grupo="sala"
            )
            # Brazo radial al vastago
            if k % 2 == 0:
                crea_caja(
                    f"AranaBrazo_{ring_idx}_{k}",
                    (cx + rad_r * 0.5 * math.cos(a0), cy + rad_r * 0.5 * math.sin(a0), z_r + 0.18),
                    (rad_r, 0.035, 0.035), mats["bronce"], col, rot=(0, math.radians(-14), a0), grupo="sala"
                )
            # Tulipa calida brillante
            bx, by = cx + rad_r * math.cos(a0), cy + rad_r * math.sin(a0)
            crea_esfera(f"AranaLuz_{ring_idx}_{k}", (bx, by, z_r + 0.13), 0.065, (0.85, 0.85, 1.4), mats["aplique_luz"], col, seg=10, rings=6, grupo="emisivo")

    # APLIQUES DE PARED DE BRONCE CON DOBLE BOMBILLA (laterales + muro trasero)
    niveles_y = [-4.0, -7.0, -10.0, -13.0, -16.0, -19.5, -23.0]
    for lado in (-1, 1):
        for y_a in niveles_y:
            alturas = []
            if y_a > -15.5:
                alturas.append(1.15)
                alturas.append(4.45 + (-y_a - 3.0) * (0.25 / 1.40))
                alturas.append(8.35 + (-y_a - 3.0) * (0.25 / 2.80))
            else:
                alturas.append(5.2)
                alturas.append(8.6)
            for z_a in alturas:
                x_wall = lado * (W - 0.24)
                crea_caja(f"ApliquePlaca_{lado}_{y_a:.0f}_{z_a:.1f}", (x_wall, y_a, z_a), (0.06, 0.16, 0.34), mats["bronce"], col, bevel=0.012, grupo="sala")
                for dy_b in (-0.11, 0.11):
                    crea_esfera(
                        f"ApliqueTulipa_{lado}_{y_a:.0f}_{z_a:.1f}_{dy_b:.2f}",
                        (x_wall - lado * 0.14, y_a + dy_b, z_a + 0.08),
                        0.068, (0.85, 0.85, 1.35), mats["aplique_luz"], col, seg=10, rings=6, grupo="emisivo"
                    )
                apliques_pos.append((x_wall - lado * 0.26, y_a, z_a + 0.08))

    # Apliques en el muro trasero (detras de Galeria T, visibles al girar 180°)
    for x_b in (-8.0, -2.4, 2.4, 8.0):
        z_a = 8.45
        crea_caja(f"ApliqueTrasPlaca_{x_b:.1f}", (x_b, Y_BACK + 0.24, z_a), (0.16, 0.06, 0.34), mats["bronce"], col, bevel=0.012, grupo="sala")
        for dx_b in (-0.11, 0.11):
            crea_esfera(
                f"ApliqueTrasTulipa_{x_b:.1f}_{dx_b:.2f}",
                (x_b + dx_b, Y_BACK + 0.38, z_a + 0.08),
                0.068, (0.85, 0.85, 1.35), mats["aplique_luz"], col, seg=10, rings=6, grupo="emisivo"
            )
        apliques_pos.append((x_b, Y_BACK + 0.50, z_a + 0.08))

    return apliques_pos


def crea_iluminacion(focos_pos, candilejas_pos, apliques_pos, mats, col):
    """Iluminacion fisica teatral en Cycles para renders directos y horneo de GI."""
    world = bpy.data.worlds.new("MundoTeatro")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.008, 0.004, 0.003, 1.0)
    bg.inputs["Strength"].default_value = 0.04

    # Volumen sutil sobre el escenario (se oculta al hornear lightmaps y se enciende en renders Cycles)
    vol_obj = crea_caja("VolumenHumoEscenario", (0.0, 3.6, 3.3), (13.4, 7.6, 6.4), mats["humo"], col, grupo="volumen")

    # 1. Cinco focos cenitales teatrales
    energias_foco = [1700.0, 2700.0, 3600.0, 2700.0, 1700.0]
    for i, (fx, fy, fz) in enumerate(focos_pos):
        ldata = bpy.data.lights.new(f"LuzFoco_{i}", type='SPOT')
        ldata.energy = energias_foco[i]
        ldata.color = (1.0, 0.87, 0.68)
        ldata.shadow_soft_size = 0.16
        ldata.spot_size = math.radians(54.0 if i == 2 else 48.0)
        ldata.spot_blend = 0.72
        lobj = bpy.data.objects.new(f"LuzFoco_{i}", ldata)
        lobj.location = (fx, fy, fz)
        target = Vector((fx * 0.55, 3.6, 0.0))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    # 2. Dos focos frontales suaves sobre el arco dorado y los telones laterales
    for s in (-1, 1):
        ldata = bpy.data.lights.new(f"LuzProscenioFront_{s}", type='SPOT')
        ldata.energy = 1550.0
        ldata.color = (1.0, 0.82, 0.58)
        ldata.shadow_soft_size = 0.65
        ldata.spot_size = math.radians(70.0)
        ldata.spot_blend = 0.82
        lobj = bpy.data.objects.new(f"LuzProscenioFront_{s}", ldata)
        lobj.location = (s * 4.2, -5.8, 7.8)
        target = Vector((s * 2.4, 1.0, 2.2))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    # 3. Siete candilejas calidas bajas
    for i, (cx, cy, cz, ang) in enumerate(candilejas_pos):
        ldata = bpy.data.lights.new(f"LuzCandileja_{i}", type='SPOT')
        ldata.energy = 95.0
        ldata.color = (1.0, 0.72, 0.38)
        ldata.shadow_soft_size = 0.08
        ldata.spot_size = math.radians(105.0)
        ldata.spot_blend = 0.85
        lobj = bpy.data.objects.new(f"LuzCandileja_{i}", ldata)
        lobj.location = (cx, cy, cz + 0.05)
        target = Vector((cx * 0.85, cy + 2.8, 0.25))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    # 4. Apliques de pared reales
    for i, (ax, ay, az) in enumerate(apliques_pos):
        ldata = bpy.data.lights.new(f"LuzAplique_{i}", type='POINT')
        ldata.energy = 145.0
        ldata.color = (1.0, 0.73, 0.40)
        ldata.shadow_soft_size = 0.14
        lobj = bpy.data.objects.new(f"LuzAplique_{i}", ldata)
        lobj.location = (ax, ay, az)
        col.objects.link(lobj)

    # 5. Luz calida de la arana central + tenue luz de sala sobre anfiteatro/galeria
    for idx, (lx, ly, lz, en, rad) in enumerate([
        (0.0, -11.5, 9.1, 1400.0, 1.2),   # arana central
        (0.0, -11.5, 10.6, 550.0, 1.6),   # rebote hacia techo artesonado desde la arana
        (0.0, -21.0, 10.0, 620.0, 2.2),   # zona trasera galeria/anfiteatro
    ]):
        ldata = bpy.data.lights.new(f"LuzSala_{idx}", type='POINT')
        ldata.energy = en
        ldata.color = (1.0, 0.78, 0.48)
        ldata.shadow_soft_size = rad
        lobj = bpy.data.objects.new(f"LuzSala_{idx}", ldata)
        lobj.location = (lx, ly, lz)
        col.objects.link(lobj)


def configura_render():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'GPU'
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 4
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_indirect = 8.0
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015

    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.20
    scene.view_settings.gamma = 1.0

    cam_data = bpy.data.cameras.new("CamaraButaca")
    cam_data.sensor_fit = 'VERTICAL'
    cam_data.sensor_height = 24.0
    cam_data.lens = 12.0 / math.tan(math.radians(50.0 / 2.0))
    cam_data.clip_start = 0.10
    cam_data.clip_end = 100.0
    cam_data.dof.use_dof = False
    cam_obj = bpy.data.objects.new("CamaraButaca", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj


def main():
    with open(DATOS_PATH, encoding="utf-8") as f:
        datos = json.load(f)
    SALA = datos["SALA"]
    BUTACAS = datos["BUTACAS"]

    limpia_escena()
    mats = crea_materiales()

    col_esc = bpy.data.collections.new("Escenario")
    col_arq = bpy.data.collections.new("Arquitectura")
    col_but = bpy.data.collections.new("Butacas")
    col_luz = bpy.data.collections.new("Iluminacion")
    for c in (col_esc, col_arq, col_but, col_luz):
        bpy.context.scene.collection.children.link(c)

    candilejas_pos = crea_escenario(SALA, mats, col_esc)
    focos_pos = crea_proscenio_y_telones(SALA, mats, col_esc)
    crea_butacas(BUTACAS, mats, col_but)
    crea_pisos_y_balcones(BUTACAS, SALA, mats, col_arq)
    apliques_pos = crea_muros_techo_arana_y_apliques(mats, col_arq)
    crea_iluminacion(focos_pos, candilejas_pos, apliques_pos, mats, col_luz)
    configura_render()

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"Escena 360 guardada en: {BLEND_OUT} ({len(BUTACAS)} butacas, {len(apliques_pos)} apliques)")


if __name__ == "__main__":
    main()
