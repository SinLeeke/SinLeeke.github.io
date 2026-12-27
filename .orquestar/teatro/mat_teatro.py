"""
Materiales PBR con origen real (Poly Haven CC0, ambientCG CC0 y texturas ornamentales propias
repetibles con relieve) y utilidades geometricas compartidas para el teatro La Divine.
"""

import os
import math
import numpy as np
from PIL import Image
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEX_DIR = os.path.join(BASE_DIR, "texturas")

_HEIGHT_CACHE = {}


def to_bl(x, y, z):
    """Convierte (x, y, z) de divine.js a (X, Y, Z) en Blender."""
    return Vector((x, -z, y))


def link_obj(obj, col, grupo_bake=None, lm_weight=1.0):
    col.objects.link(obj)
    if grupo_bake:
        obj["bake_group"] = grupo_bake
        obj["lm_weight"] = float(lm_weight)
    return obj


def carga_tex_ruta(rel_path, non_color=False):
    ruta = os.path.join(TEX_DIR, rel_path)
    if not os.path.isfile(ruta):
        return None
    img = bpy.data.images.load(ruta, check_existing=True)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    return img


def carga_tex(nombre, mapa, non_color=False):
    carpeta = os.path.join(TEX_DIR, nombre)
    if not os.path.isdir(carpeta):
        return None
    candidatos = [
        f"{nombre}_{mapa}.jpg",
        f"{nombre}_{mapa}.png",
        f"{nombre}_{mapa}.exr",
    ]
    # Soporte directo para convencion ambientCG
    for fn in os.listdir(carpeta):
        low = fn.lower()
        if mapa.lower() in ("diffuse", "color") and ("_color." in low or "_diffuse." in low):
            candidatos.append(fn)
        elif mapa.lower() in ("rough", "roughness") and ("_rough" in low):
            candidatos.append(fn)
        elif mapa.lower() in ("nor_gl", "normalgl") and ("_nor_gl" in low or "_normalgl" in low):
            candidatos.append(fn)
        elif mapa.lower() in ("height", "displacement") and ("_height" in low or "_disp" in low):
            candidatos.append(fn)
    for fn in candidatos:
        ruta = os.path.join(carpeta, fn)
        if os.path.isfile(ruta):
            img = bpy.data.images.load(ruta, check_existing=True)
            img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
            return img
    return None


def sample_height_map(rel_path):
    """Carga un mapa de altura en numpy float32 [0..1] para desplazar geometria real en BMesh."""
    if rel_path not in _HEIGHT_CACHE:
        ruta = os.path.join(TEX_DIR, rel_path)
        im = Image.open(ruta).convert("L")
        _HEIGHT_CACHE[rel_path] = np.asarray(im, dtype=np.float32) / 255.0
    return _HEIGHT_CACHE[rel_path]


def eval_height(arr, u, v, wrap_u=True, wrap_v=False):
    """Muestreo bilineal suave en coordenadas UV (v=0 abajo, v=1 arriba como en Blender)."""
    H, W = arr.shape
    uu = (u % 1.0) if wrap_u else max(0.0, min(1.0, u))
    vv = (v % 1.0) if wrap_v else max(0.0, min(1.0, v))
    fx = uu * (W - 1)
    fy = (1.0 - vv) * (H - 1)
    x0 = int(math.floor(fx))
    y0 = int(math.floor(fy))
    x1 = (x0 + 1) % W if wrap_u else min(W - 1, x0 + 1)
    y1 = (y0 + 1) % H if wrap_v else min(H - 1, y0 + 1)
    tx = fx - x0
    ty = fy - y0
    v00 = arr[y0, x0]
    v10 = arr[y0, x1]
    v01 = arr[y1, x0]
    v11 = arr[y1, x1]
    return (1.0 - ty) * ((1.0 - tx) * v00 + tx * v10) + ty * ((1.0 - tx) * v01 + tx * v11)


def proyecta_uv_caja(mesh, escala=1.0, rot_uv=0.0):
    """Genera UVMap metrico uniforme (triplanar por cara) consistente entre Cycles y WebGL2."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    ca, sa = math.cos(rot_uv), math.sin(rot_uv)
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u0, v0 = co.x * escala, co.y * escala
            elif ax >= ay and ax >= az:
                u0, v0 = co.y * escala, co.z * escala
            else:
                u0, v0 = co.x * escala, co.z * escala
            u = u0 * ca - v0 * sa
            v = u0 * sa + v0 * ca
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def crea_caja(nombre, centro, tam, mat, col, rot=(0, 0, 0), bevel=0.0, seg_bevel=1, grupo="sala", uv_escala=0.6, lm_weight=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=tam, verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg_bevel, affect='EDGES', clamp_overlap=True)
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
    return link_obj(obj, col, grupo, lm_weight=lm_weight)


def crea_cilindro(nombre, centro, radio, profundidad, mat, col, rot=(0, 0, 0), seg=16, r2=None, grupo="sala", uv_escala=1.0, lm_weight=1.0):
    bm = bmesh.new()
    rad2 = radio if r2 is None else r2
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=radio, radius2=rad2, depth=profundidad)
    mesh = bpy.data.meshes.new(nombre)
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=uv_escala)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(nombre, mesh)
    obj.location = centro
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col, grupo, lm_weight=lm_weight)


def crea_esfera(nombre, centro, radio, escala, mat, col, rot=(0, 0, 0), seg=14, rings=10, grupo="sala", lm_weight=1.0):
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
    return link_obj(obj, col, grupo, lm_weight=lm_weight)


def crea_cartela_relieve(nombre, centro, ancho, alto, espesor_relieve, mat, col, rot=(0, 0, 0), res_u=38, res_v=38, horizontal=True, grupo="sala", lm_weight=1.4):
    """
    Construye una cartela / medallon barroco 3D esculpido con relieve verdadero a partir de
    medallon_cartela_oro_Height.jpg y recortado exactamente por su silueta de hojas de acanto
    (medallon_cartela_oro_Mask.png), eliminando los ovalos lisos artificiales.
    """
    h_arr = sample_height_map(os.path.join("medallon_cartela_oro", "medallon_cartela_oro_Height.jpg"))
    m_arr = sample_height_map(os.path.join("medallon_cartela_oro", "medallon_cartela_oro_Mask.png"))

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    grid_front = [[None] * (res_u + 1) for _ in range(res_v + 1)]
    grid_mask = [[0.0] * (res_u + 1) for _ in range(res_v + 1)]

    for j in range(res_v + 1):
        v = j / res_v
        for i in range(res_u + 1):
            u = i / res_u
            # Si horizontal=True (antepechos alargados de palcos), rotamos el muestreo 90 grados para que
            # las volutas de acanto se extiendan a lo ancho como en las fotos objetivo
            su, sv = (v, 1.0 - u) if horizontal else (u, v)
            hv = eval_height(h_arr, su, sv, wrap_u=False, wrap_v=False)
            mv = eval_height(m_arr, su, sv, wrap_u=False, wrap_v=False)
            grid_mask[j][i] = mv
            px = (u - 0.5) * ancho
            pz = (v - 0.5) * alto
            # La cara frontal mira hacia -Y local (hacia la sala cuando rot=(0,0,0))
            py = -(0.004 + hv * espesor_relieve) * min(1.0, mv * 2.2)
            vert = bm.verts.new((px, py, pz))
            grid_front[j][i] = (vert, (su, sv))

    # Crear solo los quads dentro de la silueta del medallon (recorte limpio de hojas de acanto!)
    for j in range(res_v):
        for i in range(res_u):
            m_avg = 0.25 * (grid_mask[j][i] + grid_mask[j][i + 1] + grid_mask[j + 1][i + 1] + grid_mask[j + 1][i])
            if m_avg < 0.16:
                continue
            v00, uv00 = grid_front[j][i]
            v10, uv10 = grid_front[j][i + 1]
            v11, uv11 = grid_front[j + 1][i + 1]
            v01, uv01 = grid_front[j + 1][i]
            # Normal hacia -Y: orden (v00, v01, v11, v10) -> ( +Z x +X ) = -Y
            f = bm.faces.new((v00, v01, v11, v10))
            for loop, uv in zip(f.loops, (uv00, uv01, uv11, uv10)):
                loop[uv_layer].uv = uv

    # Eliminar vertices huerfanos fuera de la mascara y extruir un faldon trasero sutil para cerrar bordes
    verts_usados = {v for f in bm.faces for v in f.verts}
    for v in list(bm.verts):
        if v not in verts_usados:
            bm.verts.remove(v)

    borde_edges = [e for e in bm.edges if e.is_boundary]
    if borde_edges:
        uv_por_vert = {}
        for f in bm.faces:
            for loop in f.loops:
                uv_por_vert[loop.vert] = Vector(loop[uv_layer].uv)
        res_ext = bmesh.ops.extrude_edge_only(bm, edges=borde_edges)
        verts_ext = [g for g in res_ext["geom"] if isinstance(g, bmesh.types.BMVert)]
        faces_ext = [g for g in res_ext["geom"] if isinstance(g, bmesh.types.BMFace)]
        for v in verts_ext:
            v.co.y = 0.005
        for f in faces_ext:
            uv_ref = next((uv_por_vert[lp.vert] for lp in f.loops if lp.vert in uv_por_vert), Vector((0.5, 0.5)))
            for lp in f.loops:
                lp[uv_layer].uv = uv_por_vert.get(lp.vert, uv_ref)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(nombre)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))

    obj = bpy.data.objects.new(nombre, mesh)
    obj.location = centro
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, col, grupo, lm_weight=lm_weight)


def crea_materiales():
    """Conjunto completo de materiales PBR envejecidos y creibles para Cycles y WebGL2."""
    mats = {}

    def nuevo(nombre):
        m = bpy.data.materials.new(nombre)
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        out.location = (700, 0)
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.location = (320, 0)
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
        return m, nt, bsdf, out

    def agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV', rot=(0, 0, 0), loc_offset=(0, 0, 0)):
        tc = nt.nodes.new('ShaderNodeTexCoord')
        tc.location = (-1100, 0)
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.location = (-880, 0)
        mp.inputs['Scale'].default_value = escala
        mp.inputs['Rotation'].default_value = rot
        mp.inputs['Location'].default_value = loc_offset
        nt.links.new(tc.outputs[coord], mp.inputs['Vector'])
        return tc, mp

    def nodo_tex(nt, img, vec_out, loc, box=False, ext='REPEAT'):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        t.location = loc
        t.extension = ext
        if box:
            t.projection = 'BOX'
            t.projection_blend = 0.25
        nt.links.new(vec_out, t.inputs['Vector'])
        return t

    img_pat_d = carga_tex("desgaste_patina", "Diffuse", False)
    img_pat_r = carga_tex("desgaste_patina", "Rough", True)

    # 1. TABLAS DEL ESCENARIO: combinacion de plank_flooring_04 + wood_floor_worn + desgaste_patina
    # (sin naranjo saturado: roble/pino viejo encerado con marcas de uso, juntas oscuras y brillo irregular)
    m, nt, bsdf, _ = nuevo("tablas")
    tc, mp = agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV')
    _, mp_wear = agrega_mapping(nt, escala=(0.23, 0.23, 1.0), coord='UV', rot=(0, 0, 0.37))

    img_pf_d = carga_tex("plank_flooring_04", "Diffuse", False)
    img_pf_r = carga_tex("plank_flooring_04", "Rough", True)
    img_pf_n = carga_tex("plank_flooring_04", "nor_gl", True)
    img_wf_d = carga_tex("wood_floor_worn", "Diffuse", False)

    if img_pf_d and img_wf_d:
        t1 = nodo_tex(nt, img_pf_d, mp.outputs['Vector'], (-580, 320))
        t2 = nodo_tex(nt, img_wf_d, mp_wear.outputs['Vector'], (-580, 80))
        mix_w = nt.nodes.new('ShaderNodeMix')
        mix_w.data_type = 'RGBA'
        mix_w.blend_type = 'OVERLAY'
        mix_w.location = (-260, 240)
        mix_w.inputs['Factor'].default_value = 0.52
        nt.links.new(t1.outputs['Color'], mix_w.inputs['A'])
        nt.links.new(t2.outputs['Color'], mix_w.inputs['B'])

        col_src = mix_w.outputs['Result']
        if img_pat_d:
            tp = nodo_tex(nt, img_pat_d, mp_wear.outputs['Vector'], (-580, -160))
            mix_p = nt.nodes.new('ShaderNodeMix')
            mix_p.data_type = 'RGBA'
            mix_p.blend_type = 'MULTIPLY'
            mix_p.location = (-80, 240)
            mix_p.inputs['Factor'].default_value = 0.35
            nt.links.new(col_src, mix_p.inputs['A'])
            nt.links.new(tp.outputs['Color'], mix_p.inputs['B'])
            col_src = mix_p.outputs['Result']

        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (100, 240)
        hsv.inputs['Hue'].default_value = 0.502
        hsv.inputs['Saturation'].default_value = 0.78
        hsv.inputs['Value'].default_value = 0.74
        nt.links.new(col_src, hsv.inputs['Color'])
        # Suavizar extremos claros/oscuros para que no haya tablones blancos tipo damero!
        mix_clamp = nt.nodes.new('ShaderNodeMix')
        mix_clamp.data_type = 'RGBA'
        mix_clamp.location = (220, 240)
        mix_clamp.inputs['Factor'].default_value = 0.28
        mix_clamp.inputs['B'].default_value = (0.16, 0.105, 0.072, 1.0)
        nt.links.new(hsv.outputs['Color'], mix_clamp.inputs['A'])
        nt.links.new(mix_clamp.outputs['Result'], bsdf.inputs['Base Color'])

    if img_pf_r:
        tr = nodo_tex(nt, img_pf_r, mp.outputs['Vector'], (-580, -380))
        r_out = tr.outputs['Color']
        if img_pat_r:
            tpr = nodo_tex(nt, img_pat_r, mp_wear.outputs['Vector'], (-580, -600))
            mix_r = nt.nodes.new('ShaderNodeMix')
            mix_r.data_type = 'RGBA'
            mix_r.blend_type = 'ADD'
            mix_r.location = (-260, -440)
            mix_r.inputs['Factor'].default_value = 0.28
            nt.links.new(r_out, mix_r.inputs['A'])
            nt.links.new(tpr.outputs['Color'], mix_r.inputs['B'])
            r_out = mix_r.outputs['Result']
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-40, -400)
        mr.inputs['To Min'].default_value = 0.38
        mr.inputs['To Max'].default_value = 0.78
        nt.links.new(r_out, mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])

    if img_pf_n:
        tn = nodo_tex(nt, img_pf_n, mp.outputs['Vector'], (-580, -840))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-80, -720)
        nm.inputs['Strength'].default_value = 1.05
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])

    bsdf.inputs['Specular IOR Level'].default_value = 0.46
    bsdf.inputs['Coat Weight'].default_value = 0.08
    bsdf.inputs['Coat Roughness'].default_value = 0.38
    mats["tablas"] = m

    # 2. MADERA NOBLE NOGAL/CAOBA CON VETA RICA, VARIACION POR BUTACA Y DESGASTE (american_walnut_veneer + desgaste_patina)
    m, nt, bsdf, _ = nuevo("madera")
    _, mp = agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV')
    _, mp_pat = agrega_mapping(nt, escala=(0.28, 0.28, 1.0), coord='UV', rot=(0, 0, 0.42))
    img_aw_d = carga_tex("american_walnut_veneer", "Diffuse", False)
    img_aw_r = carga_tex("american_walnut_veneer", "Rough", True)
    img_aw_n = carga_tex("american_walnut_veneer", "nor_gl", True)

    if img_aw_d:
        # Desfasar UV por instancia con ObjectInfo.Random para que cada respaldo de butaca muestre distinta veta!
        oi_w = nt.nodes.new('ShaderNodeObjectInfo')
        oi_w.location = (-1100, 260)
        comb_w = nt.nodes.new('ShaderNodeCombineXYZ')
        comb_w.location = (-900, 260)
        nt.links.new(oi_w.outputs['Random'], comb_w.inputs['X'])
        nt.links.new(oi_w.outputs['Random'], comb_w.inputs['Y'])
        add_uv = nt.nodes.new('ShaderNodeVectorMath')
        add_uv.operation = 'ADD'
        add_uv.location = (-720, 140)
        nt.links.new(mp.outputs['Vector'], add_uv.inputs[0])
        nt.links.new(comb_w.outputs['Vector'], add_uv.inputs[1])

        td = nodo_tex(nt, img_aw_d, add_uv.outputs['Vector'], (-540, 240))
        # Aumentar contraste natural de la veta del nogal antes del tinte caoba
        ramp_veta = nt.nodes.new('ShaderNodeValToRGB')
        ramp_veta.location = (-320, 240)
        ramp_veta.color_ramp.elements[0].position = 0.22
        ramp_veta.color_ramp.elements[0].color = (0.045, 0.018, 0.010, 1.0)
        elem_m = ramp_veta.color_ramp.elements.new(0.56)
        elem_m.color = (0.145, 0.062, 0.032, 1.0)
        ramp_veta.color_ramp.elements[2].position = 0.88
        ramp_veta.color_ramp.elements[2].color = (0.28, 0.135, 0.072, 1.0)
        nt.links.new(td.outputs['Color'], ramp_veta.inputs['Fac'])
        col_w = ramp_veta.outputs['Color']

        if img_pat_d:
            tp = nodo_tex(nt, img_pat_d, mp_pat.outputs['Vector'], (-540, 20))
            mix_p = nt.nodes.new('ShaderNodeMix')
            mix_p.data_type = 'RGBA'
            mix_p.blend_type = 'OVERLAY'
            mix_p.location = (-80, 200)
            mix_p.inputs['Factor'].default_value = 0.28
            nt.links.new(col_w, mix_p.inputs['A'])
            nt.links.new(tp.outputs['Color'], mix_p.inputs['B'])
            col_w = mix_p.outputs['Result']

        # Variacion de tono por instancia (0.82 .. 1.18)
        mr_w = nt.nodes.new('ShaderNodeMapRange')
        mr_w.location = (-80, 420)
        mr_w.inputs['To Min'].default_value = 0.82
        mr_w.inputs['To Max'].default_value = 1.18
        nt.links.new(oi_w.outputs['Random'], mr_w.inputs['Value'])
        hsv_w = nt.nodes.new('ShaderNodeHueSaturation')
        hsv_w.location = (110, 280)
        nt.links.new(col_w, hsv_w.inputs['Color'])
        nt.links.new(mr_w.outputs['Result'], hsv_w.inputs['Value'])
        nt.links.new(hsv_w.outputs['Color'], bsdf.inputs['Base Color'])

    if img_aw_r:
        tr = nodo_tex(nt, img_aw_r, mp.outputs['Vector'], (-540, -140))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -140)
        # Barniz antiguo satinado-mate (0.34 .. 0.68), sin reflejo redondo de plastico!
        mr.inputs['To Min'].default_value = 0.34
        mr.inputs['To Max'].default_value = 0.68
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])

    if img_aw_n:
        tn = nodo_tex(nt, img_aw_n, mp.outputs['Vector'], (-540, -380))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -380)
        nm.inputs['Strength'].default_value = 0.85
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])

    bsdf.inputs['Specular IOR Level'].default_value = 0.42
    bsdf.inputs['Coat Weight'].default_value = 0.03
    bsdf.inputs['Coat Roughness'].default_value = 0.42
    mats["madera"] = m

    # 3-6. TERCIOPELOS TEATRALES PESADOS (carmesi sangre de toro profundo, sin rojo saturado de plastico)
    def crea_terciopelo(nombre, col_sombra, col_medio, col_sheen, escala_tex=2.4, variacion_inst=False):
        m, nt, bsdf, _ = nuevo(nombre)
        _, mp = agrega_mapping(nt, escala=(escala_tex, escala_tex, escala_tex), coord='UV')
        _, mp_w = agrega_mapping(nt, escala=(0.42, 0.42, 0.42), coord='UV')
        img_r = carga_tex("velour_velvet", "Rough", True)
        img_n = carga_tex("velour_velvet", "nor_gl", True)

        lw = nt.nodes.new('ShaderNodeLayerWeight')
        lw.location = (-640, 420)
        lw.inputs['Blend'].default_value = 0.38
        ramp_v = nt.nodes.new('ShaderNodeValToRGB')
        ramp_v.location = (-400, 420)
        ramp_v.color_ramp.elements[0].position = 0.08
        ramp_v.color_ramp.elements[0].color = (*col_sombra, 1.0)
        ramp_v.color_ramp.elements[1].position = 0.86
        ramp_v.color_ramp.elements[1].color = (*col_medio, 1.0)
        nt.links.new(lw.outputs['Facing'], ramp_v.inputs['Fac'])

        # Modular con AO real para oscurecer el fondo de los pliegues y costuras!
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao.location = (-400, 180)
        ao.inputs['Distance'].default_value = 0.28
        ao.samples = 8
        ramp_ao = nt.nodes.new('ShaderNodeValToRGB')
        ramp_ao.location = (-180, 180)
        ramp_ao.color_ramp.elements[0].position = 0.10
        ramp_ao.color_ramp.elements[0].color = (0.28, 0.24, 0.24, 1.0)
        ramp_ao.color_ramp.elements[1].position = 0.88
        ramp_ao.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        nt.links.new(ao.outputs['AO'], ramp_ao.inputs['Fac'])

        mix_ao = nt.nodes.new('ShaderNodeMix')
        mix_ao.data_type = 'RGBA'
        mix_ao.blend_type = 'MULTIPLY'
        mix_ao.location = (20, 320)
        mix_ao.inputs['Factor'].default_value = 0.85
        nt.links.new(ramp_v.outputs['Color'], mix_ao.inputs['A'])
        nt.links.new(ramp_ao.outputs['Color'], mix_ao.inputs['B'])
        col_out = mix_ao.outputs['Result']

        if img_pat_d:
            tp = nodo_tex(nt, img_pat_d, mp_w.outputs['Vector'], (-640, -10))
            mix_p = nt.nodes.new('ShaderNodeMix')
            mix_p.data_type = 'RGBA'
            mix_p.blend_type = 'OVERLAY'
            mix_p.location = (160, 320)
            mix_p.inputs['Factor'].default_value = 0.14
            nt.links.new(col_out, mix_p.inputs['A'])
            nt.links.new(tp.outputs['Color'], mix_p.inputs['B'])
            col_out = mix_p.outputs['Result']

        if variacion_inst:
            oi = nt.nodes.new('ShaderNodeObjectInfo')
            oi.location = (-140, 20)
            mr_val = nt.nodes.new('ShaderNodeMapRange')
            mr_val.location = (20, 20)
            mr_val.inputs['To Min'].default_value = 0.84
            mr_val.inputs['To Max'].default_value = 1.14
            nt.links.new(oi.outputs['Random'], mr_val.inputs['Value'])
            hsv = nt.nodes.new('ShaderNodeHueSaturation')
            hsv.location = (180, 140)
            nt.links.new(col_out, hsv.inputs['Color'])
            nt.links.new(mr_val.outputs['Result'], hsv.inputs['Value'])
            col_out = hsv.outputs['Color']

        nt.links.new(col_out, bsdf.inputs['Base Color'])
        if img_r:
            tr = nodo_tex(nt, img_r, mp.outputs['Vector'], (-520, -220))
            mr = nt.nodes.new('ShaderNodeMapRange')
            mr.location = (-160, -220)
            mr.inputs['To Min'].default_value = 0.76
            mr.inputs['To Max'].default_value = 0.96
            nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
            nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
        else:
            bsdf.inputs['Roughness'].default_value = 0.88
        if img_n:
            tn = nodo_tex(nt, img_n, mp.outputs['Vector'], (-520, -480))
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nm.location = (-140, -480)
            nm.inputs['Strength'].default_value = 0.55
            nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
        bsdf.inputs['Specular IOR Level'].default_value = 0.12
        bsdf.inputs['Sheen Weight'].default_value = 0.88
        bsdf.inputs['Sheen Roughness'].default_value = 0.52
        bsdf.inputs['Sheen Tint'].default_value = (*col_sheen, 1.0)
        return m

    mats["telon"] = crea_terciopelo("telon", (0.075, 0.008, 0.012), (0.23, 0.024, 0.032), (0.42, 0.085, 0.10), 1.8)
    mats["butaca_tela"] = crea_terciopelo("butaca_tela", (0.068, 0.008, 0.013), (0.21, 0.024, 0.032), (0.38, 0.085, 0.10), 1.0, True)
    # Pasamanos tapizados de barandas: burdeos vino oscuro mucho menos saturado, pelo fino y roce mate
    mats["pasamanos_tela"] = crea_terciopelo("pasamanos_tela", (0.042, 0.006, 0.009), (0.145, 0.020, 0.026), (0.28, 0.065, 0.075), 4.8, False)
    mats["foro"] = crea_terciopelo("foro", (0.042, 0.010, 0.013), (0.135, 0.030, 0.034), (0.25, 0.07, 0.08), 1.3)
    mats["patas"] = crea_terciopelo("patas", (0.007, 0.007, 0.009), (0.020, 0.020, 0.023), (0.05, 0.05, 0.055), 1.6)

    # 7. ALFOMBRA TEATRAL CARMESI/BURDEOS PROFUNDA (acg_carpet012 + desgaste de pasillos)
    m, nt, bsdf, _ = nuevo("alfombra")
    _, mp = agrega_mapping(nt, escala=(1.4, 1.4, 1.4), coord='UV')
    _, mp_w = agrega_mapping(nt, escala=(0.22, 0.22, 1.0), coord='UV')
    img_cp_d = carga_tex("acg_carpet012", "Color", False) or carga_tex("dirty_carpet", "Diffuse", False)
    img_cp_n = carga_tex("acg_carpet012", "NormalGL", True) or carga_tex("dirty_carpet", "nor_gl", True)
    img_cp_r = carga_tex("acg_carpet012", "Roughness", True)
    if img_cp_d:
        td = nodo_tex(nt, img_cp_d, mp.outputs['Vector'], (-540, 220))
        ramp_c = nt.nodes.new('ShaderNodeValToRGB')
        ramp_c.location = (-260, 220)
        ramp_c.color_ramp.elements[0].position = 0.15
        ramp_c.color_ramp.elements[0].color = (0.085, 0.012, 0.016, 1.0)
        ramp_c.color_ramp.elements[1].position = 0.90
        ramp_c.color_ramp.elements[1].color = (0.245, 0.036, 0.044, 1.0)
        nt.links.new(td.outputs['Color'], ramp_c.inputs['Fac'])
        col_c = ramp_c.outputs['Color']
        if img_pat_d:
            tp = nodo_tex(nt, img_pat_d, mp_w.outputs['Vector'], (-540, -20))
            mix_p = nt.nodes.new('ShaderNodeMix')
            mix_p.data_type = 'RGBA'
            mix_p.blend_type = 'MULTIPLY'
            mix_p.location = (20, 220)
            mix_p.inputs['Factor'].default_value = 0.30
            nt.links.new(col_c, mix_p.inputs['A'])
            nt.links.new(tp.outputs['Color'], mix_p.inputs['B'])
            col_c = mix_p.outputs['Result']
        nt.links.new(col_c, bsdf.inputs['Base Color'])
    if img_cp_r:
        tr = nodo_tex(nt, img_cp_r, mp.outputs['Vector'], (-540, -260))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -260)
        mr.inputs['To Min'].default_value = 0.84
        mr.inputs['To Max'].default_value = 0.98
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = 0.92
    bsdf.inputs['Sheen Weight'].default_value = 0.42
    bsdf.inputs['Sheen Tint'].default_value = (0.38, 0.08, 0.10, 1.0)
    if img_cp_n:
        tn = nodo_tex(nt, img_cp_n, mp.outputs['Vector'], (-540, -500))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -500)
        nm.inputs['Strength'].default_value = 0.85
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["alfombra"] = m

    # 8. ORO ARQUITECTONICO ENVEJECIDO CON PATINA Y POLVO EN HUECOS (acg_metal048c + AO + Normal.Z)
    m, nt, bsdf, _ = nuevo("oro")
    _, mp = agrega_mapping(nt, escala=(1.2, 1.2, 1.2), coord='UV')
    img_m_d = carga_tex("acg_metal048c", "Color", False)
    img_m_r = carga_tex("acg_metal048c", "Roughness", True) or carga_tex("metal_plate_02", "Rough", True)
    img_m_n = carga_tex("acg_metal048c", "NormalGL", True) or carga_tex("metal_plate_02", "nor_gl", True)

    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.location = (-560, 380)
    ao.inputs['Distance'].default_value = 0.22
    ao.samples = 12
    ramp_ao = nt.nodes.new('ShaderNodeValToRGB')
    ramp_ao.location = (-300, 380)
    ramp_ao.color_ramp.elements[0].position = 0.18
    # Patina sepia/tierra sombra en huecos (nada de amarillo chillon!)
    ramp_ao.color_ramp.elements[0].color = (0.11, 0.072, 0.028, 1.0)
    elem_mid = ramp_ao.color_ramp.elements.new(0.55)
    elem_mid.color = (0.44, 0.31, 0.135, 1.0)
    ramp_ao.color_ramp.elements[2].position = 0.92
    ramp_ao.color_ramp.elements[2].color = (0.68, 0.51, 0.24, 1.0)
    nt.links.new(ao.outputs['AO'], ramp_ao.inputs['Fac'])

    col_gold = ramp_ao.outputs['Color']
    if img_m_d:
        tmd = nodo_tex(nt, img_m_d, mp.outputs['Vector'], (-560, 120))
        mix_g = nt.nodes.new('ShaderNodeMix')
        mix_g.data_type = 'RGBA'
        mix_g.blend_type = 'OVERLAY'
        mix_g.location = (-40, 280)
        mix_g.inputs['Factor'].default_value = 0.35
        nt.links.new(col_gold, mix_g.inputs['A'])
        nt.links.new(tmd.outputs['Color'], mix_g.inputs['B'])
        col_gold = mix_g.outputs['Result']

    # Polvo sutil depositado en caras superiores dentro de hendiduras
    geom = nt.nodes.new('ShaderNodeNewGeometry')
    geom.location = (-560, 620)
    sep_xyz = nt.nodes.new('ShaderNodeSeparateXYZ')
    sep_xyz.location = (-360, 620)
    nt.links.new(geom.outputs['Normal'], sep_xyz.inputs['Vector'])
    mr_up = nt.nodes.new('ShaderNodeMapRange')
    mr_up.location = (-180, 620)
    mr_up.inputs['From Min'].default_value = 0.45
    mr_up.inputs['From Max'].default_value = 0.95
    mr_up.inputs['To Min'].default_value = 0.0
    mr_up.inputs['To Max'].default_value = 0.22
    nt.links.new(sep_xyz.outputs['Z'], mr_up.inputs['Value'])

    mix_dust = nt.nodes.new('ShaderNodeMix')
    mix_dust.data_type = 'RGBA'
    mix_dust.location = (130, 340)
    mix_dust.inputs['B'].default_value = (0.24, 0.20, 0.16, 1.0)
    nt.links.new(mr_up.outputs['Result'], mix_dust.inputs['Factor'])
    nt.links.new(col_gold, mix_dust.inputs['A'])
    nt.links.new(mix_dust.outputs['Result'], bsdf.inputs['Base Color'])

    bsdf.inputs['Metallic'].default_value = 0.78
    if img_m_r:
        tr = nodo_tex(nt, img_m_r, mp.outputs['Vector'], (-560, -140))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -140)
        mr.inputs['To Min'].default_value = 0.28
        mr.inputs['To Max'].default_value = 0.62
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = 0.40
    if img_m_n:
        tn = nodo_tex(nt, img_m_n, mp.outputs['Vector'], (-560, -380))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-160, -380)
        nm.inputs['Strength'].default_value = 0.45
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["oro"] = m

    # 9. ORO TALLADO BARROCO CON HOJAS DE ACANTO Y PATINA PROFUNDA (talla_oro_acanto)
    m, nt, bsdf, _ = nuevo("oro_tallado")
    _, mp = agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV')
    img_ta_d = carga_tex("talla_oro_acanto", "Diffuse", False)
    img_ta_r = carga_tex("talla_oro_acanto", "Rough", True)
    img_ta_n = carga_tex("talla_oro_acanto", "nor_gl", True)

    if img_ta_d:
        td = nodo_tex(nt, img_ta_d, mp.outputs['Vector'], (-560, 260))
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (-260, 260)
        hsv.inputs['Hue'].default_value = 0.496
        hsv.inputs['Saturation'].default_value = 0.86
        hsv.inputs['Value'].default_value = 0.78
        nt.links.new(td.outputs['Color'], hsv.inputs['Color'])

        ao_t = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao_t.location = (-260, 460)
        ao_t.inputs['Distance'].default_value = 0.16
        ao_t.samples = 10
        mix_ao = nt.nodes.new('ShaderNodeMix')
        mix_ao.data_type = 'RGBA'
        mix_ao.blend_type = 'MULTIPLY'
        mix_ao.location = (40, 300)
        mix_ao.inputs['Factor'].default_value = 0.65
        nt.links.new(hsv.outputs['Color'], mix_ao.inputs['A'])
        nt.links.new(ao_t.outputs['AO'], mix_ao.inputs['B'])
        nt.links.new(mix_ao.outputs['Result'], bsdf.inputs['Base Color'])

    bsdf.inputs['Metallic'].default_value = 0.74
    if img_ta_r:
        tr = nodo_tex(nt, img_ta_r, mp.outputs['Vector'], (-560, -40))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -40)
        mr.inputs['To Min'].default_value = 0.26
        mr.inputs['To Max'].default_value = 0.74
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    if img_ta_n:
        tn = nodo_tex(nt, img_ta_n, mp.outputs['Vector'], (-560, -320))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-160, -320)
        nm.inputs['Strength'].default_value = 1.35
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["oro_tallado"] = m

    # 10. MEDALLON / CARTELA BARROCA EN BRONCE DORADO TALLADO (medallon_cartela_oro)
    m, nt, bsdf, _ = nuevo("medallon_oro")
    _, mp = agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV')
    img_mc_d = carga_tex("medallon_cartela_oro", "Diffuse", False)
    img_mc_r = carga_tex("medallon_cartela_oro", "Rough", True)
    img_mc_n = carga_tex("medallon_cartela_oro", "nor_gl", True)
    if img_mc_d:
        td = nodo_tex(nt, img_mc_d, mp.outputs['Vector'], (-520, 220), ext='EXTEND')
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (-180, 220)
        hsv.inputs['Saturation'].default_value = 0.90
        hsv.inputs['Value'].default_value = 0.85
        nt.links.new(td.outputs['Color'], hsv.inputs['Color'])
        nt.links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value = 0.76
    if img_mc_r:
        tr = nodo_tex(nt, img_mc_r, mp.outputs['Vector'], (-520, -40), ext='EXTEND')
        nt.links.new(tr.outputs['Color'], bsdf.inputs['Roughness'])
    if img_mc_n:
        tn = nodo_tex(nt, img_mc_n, mp.outputs['Vector'], (-520, -300), ext='EXTEND')
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -300)
        nm.inputs['Strength'].default_value = 1.35
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["medallon_oro"] = m

    # 11. BRONCE / LATON PATINADO (candilejas, barandas, apliques, herrajes)
    m, nt, bsdf, _ = nuevo("bronce")
    _, mp = agrega_mapping(nt, escala=(1.6, 1.6, 1.6), coord='UV')
    ao_b = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao_b.location = (-440, 220)
    ao_b.inputs['Distance'].default_value = 0.14
    ramp_b = nt.nodes.new('ShaderNodeValToRGB')
    ramp_b.location = (-180, 220)
    ramp_b.color_ramp.elements[0].position = 0.15
    ramp_b.color_ramp.elements[0].color = (0.14, 0.095, 0.045, 1.0)
    ramp_b.color_ramp.elements[1].position = 0.90
    ramp_b.color_ramp.elements[1].color = (0.58, 0.42, 0.20, 1.0)
    nt.links.new(ao_b.outputs['AO'], ramp_b.inputs['Fac'])
    nt.links.new(ramp_b.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value = 0.86
    if img_m_r:
        tr = nodo_tex(nt, img_m_r, mp.outputs['Vector'], (-480, -60))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -60)
        mr.inputs['To Min'].default_value = 0.22
        mr.inputs['To Max'].default_value = 0.52
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = 0.30
    mats["bronce"] = m

    # 12. DAMASCO FRANCES CARMESI DE OPERA CON VARIACION MACRO ANTI-REPETICION (damasco_opera + ruido mundo + desgaste)
    m, nt, bsdf, _ = nuevo("damasco")
    tc_d, mp = agrega_mapping(nt, escala=(1.35, 1.35, 1.35), coord='UV')
    img_do_d = carga_tex("damasco_opera", "Diffuse", False) or carga_tex("floral_jacquard", "Diffuse", False)
    img_do_r = carga_tex("damasco_opera", "Rough", True)
    img_do_n = carga_tex("damasco_opera", "nor_gl", True) or carga_tex("floral_jacquard", "nor_gl", True)
    if img_do_d:
        td = nodo_tex(nt, img_do_d, mp.outputs['Vector'], (-580, 240))
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.location = (-320, 240)
        hsv.inputs['Saturation'].default_value = 0.86
        hsv.inputs['Value'].default_value = 0.68
        nt.links.new(td.outputs['Color'], hsv.inputs['Color'])

        # Ruido 3D a gran escala en coordenadas Object/World para romper toda repeticion de lejos!
        ns_mac = nt.nodes.new('ShaderNodeTexNoise')
        ns_mac.location = (-580, 500)
        ns_mac.inputs['Scale'].default_value = 0.22
        ns_mac.inputs['Detail'].default_value = 4.0
        ns_mac.inputs['Roughness'].default_value = 0.6
        nt.links.new(tc_d.outputs['Object'], ns_mac.inputs['Vector'])
        ramp_mac = nt.nodes.new('ShaderNodeValToRGB')
        ramp_mac.location = (-340, 500)
        ramp_mac.color_ramp.elements[0].position = 0.22
        ramp_mac.color_ramp.elements[0].color = (0.56, 0.50, 0.50, 1.0)
        ramp_mac.color_ramp.elements[1].position = 0.80
        ramp_mac.color_ramp.elements[1].color = (1.16, 1.08, 1.06, 1.0)
        nt.links.new(ns_mac.outputs['Fac'], ramp_mac.inputs['Fac'])

        mix_mac = nt.nodes.new('ShaderNodeMix')
        mix_mac.data_type = 'RGBA'
        mix_mac.blend_type = 'MULTIPLY'
        mix_mac.location = (-100, 320)
        mix_mac.inputs['Factor'].default_value = 0.92
        nt.links.new(hsv.outputs['Color'], mix_mac.inputs['A'])
        nt.links.new(ramp_mac.outputs['Color'], mix_mac.inputs['B'])

        ao_d = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao_d.location = (-100, 520)
        ao_d.inputs['Distance'].default_value = 0.42
        mix_ao = nt.nodes.new('ShaderNodeMix')
        mix_ao.data_type = 'RGBA'
        mix_ao.blend_type = 'MULTIPLY'
        mix_ao.location = (120, 300)
        mix_ao.inputs['Factor'].default_value = 0.68
        nt.links.new(mix_mac.outputs['Result'], mix_ao.inputs['A'])
        nt.links.new(ao_d.outputs['AO'], mix_ao.inputs['B'])
        nt.links.new(mix_ao.outputs['Result'], bsdf.inputs['Base Color'])
    if img_do_r:
        tr = nodo_tex(nt, img_do_r, mp.outputs['Vector'], (-520, -40))
        nt.links.new(tr.outputs['Color'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = 0.68
    if img_do_n:
        tn = nodo_tex(nt, img_do_n, mp.outputs['Vector'], (-520, -300))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -300)
        nm.inputs['Strength'].default_value = 0.75
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Sheen Weight'].default_value = 0.32
    bsdf.inputs['Sheen Tint'].default_value = (0.45, 0.12, 0.14, 1.0)
    mats["damasco"] = m

    # 13. YESO / ESTUCO ENVEJECIDO CALIDO (sofitos moldurados y casetones)
    m, nt, bsdf, _ = nuevo("yeso")
    _, mp = agrega_mapping(nt, escala=(0.55, 0.55, 0.55), coord='UV')
    img_pl_r = carga_tex("painted_plaster_wall", "Rough", True)
    img_pl_n = carga_tex("painted_plaster_wall", "nor_gl", True)
    ao_y = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao_y.location = (-440, 220)
    ao_y.inputs['Distance'].default_value = 0.35
    ramp_y = nt.nodes.new('ShaderNodeValToRGB')
    ramp_y.location = (-180, 220)
    ramp_y.color_ramp.elements[0].position = 0.10
    ramp_y.color_ramp.elements[0].color = (0.055, 0.032, 0.024, 1.0)
    ramp_y.color_ramp.elements[1].position = 0.90
    ramp_y.color_ramp.elements[1].color = (0.165, 0.108, 0.080, 1.0)
    nt.links.new(ao_y.outputs['AO'], ramp_y.inputs['Fac'])
    nt.links.new(ramp_y.outputs['Color'], bsdf.inputs['Base Color'])
    if img_pl_r:
        tr = nodo_tex(nt, img_pl_r, mp.outputs['Vector'], (-480, -40))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -40)
        mr.inputs['To Min'].default_value = 0.62
        mr.inputs['To Max'].default_value = 0.92
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    if img_pl_n:
        tn = nodo_tex(nt, img_pl_n, mp.outputs['Vector'], (-480, -300))
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -300)
        nm.inputs['Strength'].default_value = 0.45
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["yeso"] = m

    # 14. METAL NEGRO / HIERRO FUNDIDO Y LACADO (focos, varas, patas de butaca, piano, atriles)
    m, nt, bsdf, _ = nuevo("metal_negro")
    _, mp = agrega_mapping(nt, escala=(1.8, 1.8, 1.8), coord='UV')
    bsdf.inputs['Base Color'].default_value = (0.026, 0.026, 0.029, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.82
    if img_m_r:
        tr = nodo_tex(nt, img_m_r, mp.outputs['Vector'], (-480, -40))
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.location = (-160, -40)
        mr.inputs['To Min'].default_value = 0.28
        mr.inputs['To Max'].default_value = 0.56
        nt.links.new(tr.outputs['Color'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = 0.38
    mats["metal_negro"] = m

    # 15. PLAQUITAS NUMERADAS DE BUTACA (1..30)
    m, nt, bsdf, _ = nuevo("numeros_placa")
    _, mp = agrega_mapping(nt, escala=(1.0, 1.0, 1.0), coord='UV')
    img_nb_d = carga_tex("numeros_butaca", "Diffuse", False)
    img_nb_n = carga_tex("numeros_butaca", "nor_gl", True)
    if img_nb_d:
        td = nodo_tex(nt, img_nb_d, mp.outputs['Vector'], (-480, 180), ext='EXTEND')
        nt.links.new(td.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.32
    bsdf.inputs['Specular IOR Level'].default_value = 0.55
    if img_nb_n:
        tn = nodo_tex(nt, img_nb_n, mp.outputs['Vector'], (-480, -140), ext='EXTEND')
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.location = (-140, -140)
        nm.inputs['Strength'].default_value = 0.90
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    mats["numeros_placa"] = m

    # 16. PAPEL PERGAMINO / MARFIL ENVEJECIDO (partituras sin quemarse bajo focos de 5400W y teclas de piano)
    m, nt, bsdf, _ = nuevo("marfil")
    bsdf.inputs['Base Color'].default_value = (0.34, 0.30, 0.24, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.86
    mats["marfil"] = m

    # 17-19. EMISIVOS CALIBRADOS (temperaturas de color distintas y realistas)
    # Apliques con pantalla plisada de seda calida (~2400K)
    m, nt, bsdf, _ = nuevo("aplique_luz")
    bsdf.inputs['Base Color'].default_value = (0.96, 0.84, 0.64, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.71, 0.36, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 14.0
    mats["aplique_luz"] = m

    # Lentes Fresnel de escenario (~3200K tungsteno halogeno teatral, mas blanco-calido que los apliques!)
    m, nt, bsdf, _ = nuevo("foco_lente")
    bsdf.inputs['Base Color'].default_value = (1.0, 0.97, 0.90, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.91, 0.76, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 55.0
    mats["foco_lente"] = m

    # Candilejas bajas y luz de ensayo (~2600K)
    m, nt, bsdf, _ = nuevo("candileja_luz")
    bsdf.inputs['Base Color'].default_value = (1.0, 0.86, 0.58, 1.0)
    bsdf.inputs['Emission Color'].default_value = (1.0, 0.74, 0.40, 1.0)
    bsdf.inputs['Emission Strength'].default_value = 22.0
    mats["candileja_luz"] = m

    # 20. BRUMA ESCENICA LOCALIZADA (SOLO conos altos de los focos, nunca lava el telon de foro!)
    m = bpy.data.materials.new("humo")
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (0.95, 0.90, 0.82, 1.0)
    vol.inputs['Anisotropy'].default_value = 0.68
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    # Cae a 0 cerca del suelo y hacia el fondo para que el telon de foro quede 100% nitido y profundo!
    mr_z = nt.nodes.new('ShaderNodeMapRange')
    mr_z.inputs['From Min'].default_value = 0.25
    mr_z.inputs['From Max'].default_value = 0.85
    mr_z.inputs['To Min'].default_value = 0.0005
    mr_z.inputs['To Max'].default_value = 0.0042
    nt.links.new(sep.outputs['Z'], mr_z.inputs['Value'])
    nt.links.new(mr_z.outputs['Result'], vol.inputs['Density'])
    nt.links.new(vol.outputs['Volume'], out.inputs['Volume'])
    mats["humo"] = m

    return mats
