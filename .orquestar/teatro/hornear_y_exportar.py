"""
Hornea la iluminacion global (GI directa + rebotes + sombras de contacto) en Cycles GPU
con reparto ponderado de lightmaps por importancia visual y exporta la sala completa de La Divine
en formato binario compacto + texturas WebP (PC y movil) compatible con sitio/teatro/visor.js.

Salidas en web/:
  - sala.bin             : geometria estatica (escenario, sala, emisivos), butaca hero e instancias 447 con GI 6-dir
  - sala.json            : manifiesto, offsets, rangos HDR de lightmaps, materiales PBR enriquecidos y luces especulares
  - tex_pc/*.webp        : lightmaps 2048px + AO 512px + mapas PBR (total <= 14 MB, tipico ~5-7 MB)
  - tex_movil/*.webp     : version movil optimizada (total <= 6 MB, tipico ~2.2-3.2 MB)
"""

import os
import json
import math
import time
import struct
import argparse
import numpy as np
from PIL import Image
import bpy
import bmesh
from mathutils import Vector

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BLEND_PATH = os.path.join(BASE_DIR, "teatro_divine.blend")
DATOS_PATH = os.path.join(BASE_DIR, "divine_datos.json")
TEX_DIR = os.path.join(BASE_DIR, "texturas")
WEB_DIR = os.path.join(BASE_DIR, "web")
PC_DIR = os.path.join(WEB_DIR, "tex_pc")
MOB_DIR = os.path.join(WEB_DIR, "tex_movil")

# Mapa de materiales -> ID numerico (0..14 compatibles con v1 + 15..19 nuevos con descriptores PBR para visor.js)
MAT_IDS = {
    "tablas": 0,
    "madera": 1,
    "telon": 2,
    "butaca_tela": 3,
    "foro": 4,
    "patas": 5,
    "alfombra": 6,
    "oro": 7,
    "bronce": 8,
    "damasco": 9,
    "yeso": 10,
    "metal_negro": 11,
    "aplique_luz": 12,
    "foco_lente": 13,
    "candileja_luz": 14,
    "oro_tallado": 15,
    "medallon_oro": 16,
    "pasamanos_tela": 17,
    "numeros_placa": 18,
    "marfil": 19,
}

# Configuracion PBR en tiempo real para visor.js (sobreescribe o amplía visor.json limpiamente)
MAT_MANIFEST = {
    "tablas": {
        "id": 0,
        "col": "tablas_col",
        "nr": "tablas_nr",
        "uv": [1.0, 1.0],
        "girado": False,
        "relieve": 0.95,
        "rugosidad": 0,
        "brillo": 0.48,
        "variacion": 0.10,
    },
    "madera": {
        "id": 1,
        "col": "madera_col",
        "nr": "madera_nr",
        "uv": [1.0, 1.0],
        "relieve": 0.72,
        "rugosidad": 0,
        "brillo": 0.55,
        "variacion": 0.22,
        "luz": 1.25,
    },
    "telon": {
        "id": 2,
        "tipo": "tela",
        "color": [0.085, 0.009, 0.014],
        "borde": [0.26, 0.026, 0.035],
        "nr": "velvet_nr",
        "uv": [1.8, 1.8],
        "relieve": 0.55,
        "rugosidad": 0,
        "brillo": 0.10,
        "velo": [0.46, 0.085, 0.10],
        "variacion": 0.10,
        "relleno": None,
    },
    "butaca_tela": {
        "id": 3,
        "tipo": "tela",
        "color": [0.078, 0.009, 0.014],
        "borde": [0.24, 0.026, 0.034],
        "nr": "butaca_nr",
        "uv": [1.0, 1.0],
        "relieve": 0.95,
        "rugosidad": 0,
        "brillo": 0.12,
        "velo": [0.42, 0.08, 0.095],
        "variacion": 0.18,
    },
    "foro": {
        "id": 4,
        "tipo": "tela",
        "color": [0.048, 0.011, 0.014],
        "borde": [0.15, 0.034, 0.038],
        "nr": "velvet_nr",
        "uv": [1.4, 1.4],
        "relieve": 0.50,
        "rugosidad": 0,
        "brillo": 0.05,
        "velo": [0.26, 0.065, 0.07],
        "variacion": 0.10,
        "relleno": None,
    },
    "patas": {
        "id": 5,
        "tipo": "tela",
        "color": [0.008, 0.008, 0.010],
        "borde": [0.022, 0.022, 0.025],
        "nr": "velvet_nr",
        "uv": [1.6, 1.6],
        "relieve": 0.40,
        "rugosidad": 0,
        "brillo": 0.03,
        "velo": [0.04, 0.04, 0.045],
        "variacion": 0.05,
        "relleno": None,
    },
    "alfombra": {
        "id": 6,
        "col": "alfombra_col",
        "nr": "alfombra_nr",
        "uv": [1.4, 1.4],
        "relieve": 0.80,
        "rugosidad": 0,
        "brillo": 0.06,
        "velo": [0.35, 0.10, 0.11],
        "variacion": 0.12,
    },
    "oro": {
        "id": 7,
        "tipo": "metal",
        "color": [0.58, 0.42, 0.18],
        "nr": "metal_nr",
        "uv": [1.6, 1.6],
        "relieve": 0.35,
        "rugosidad": 0,
        "brillo": 0.55,
        "entorno": 0.42,
        "variacion": 0.16,
    },
    "bronce": {
        "id": 8,
        "tipo": "metal",
        "color": [0.52, 0.37, 0.17],
        "nr": "metal_nr",
        "uv": [1.8, 1.8],
        "relieve": 0.30,
        "rugosidad": 0.32,
        "brillo": 0.72,
        "entorno": 0.50,
        "variacion": 0.18,
    },
    "damasco": {
        "id": 9,
        "col": "damasco_col",
        "nr": "damasco_nr",
        "uv": [1.35, 1.35],
        "relieve": 0.70,
        "rugosidad": 0,
        "brillo": 0.16,
        "velo": [0.14, 0.045, 0.05],
        "variacion": 0.24,
        "luz": 1.55,
    },
    "yeso": {
        "id": 10,
        "color": [0.13, 0.078, 0.056],
        "uv": [1.0, 1.0],
        "relieve": 0.2,
        "nr": "metal_nr",
        "rugosidad": 0.78,
        "brillo": 0.15,
        "variacion": 0.18,
        "luz": 1.45,
    },
    "metal_negro": {
        "id": 11,
        "tipo": "metal",
        "color": [0.030, 0.030, 0.034],
        "nr": "metal_nr",
        "uv": [2.0, 2.0],
        "relieve": 0.20,
        "rugosidad": 0.38,
        "brillo": 0.65,
        "entorno": 0.45,
    },
    "aplique_luz": {
        "id": 12,
        "tipo": "emisor",
        "color": [1.0, 0.72, 0.38],
        "fuerza": 13.0,
    },
    "foco_lente": {
        "id": 13,
        "tipo": "emisor",
        "color": [1.0, 0.91, 0.76],
        "fuerza": 32.0,
    },
    "candileja_luz": {
        "id": 14,
        "tipo": "emisor",
        "color": [1.0, 0.76, 0.42],
        "fuerza": 16.0,
    },
    "oro_tallado": {
        "id": 15,
        "tipo": "metal",
        "color": [0.95, 0.88, 0.76],
        "previo": [0.38, 0.27, 0.11],
        "col": "talla_oro_col",
        "nr": "talla_oro_nr",
        "uv": [1.0, 1.0],
        "relieve": 1.25,
        "rugosidad": 0,
        "brillo": 0.72,
        "entorno": 0.42,
        "variacion": 0.10,
    },
    "medallon_oro": {
        "id": 16,
        "tipo": "metal",
        "color": [0.96, 0.90, 0.78],
        "previo": [0.42, 0.30, 0.12],
        "col": "medallon_col",
        "nr": "medallon_nr",
        "uv": [1.0, 1.0],
        "relieve": 1.30,
        "rugosidad": 0,
        "brillo": 0.78,
        "entorno": 0.48,
        "variacion": 0.08,
    },
    "pasamanos_tela": {
        "id": 17,
        "tipo": "tela",
        "color": [0.048, 0.007, 0.010],
        "borde": [0.16, 0.022, 0.028],
        "nr": "velvet_nr",
        "uv": [4.5, 4.5],
        "relieve": 0.70,
        "rugosidad": 0,
        "brillo": 0.08,
        "velo": [0.30, 0.06, 0.07],
        "variacion": 0.14,
    },
    "numeros_placa": {
        "id": 18,
        "tipo": "liso",
        "color": [1.0, 1.0, 1.0],
        "previo": [0.18, 0.12, 0.06],
        "col": "numeros_col",
        "nr": "numeros_nr",
        "uv": [1.0, 1.0],
        "relieve": 0.80,
        "rugosidad": 0.32,
        "f0": 0.06,
        "brillo": 0.65,
        "variacion": 0.03,
        "luz": 1.45,
    },
    "marfil": {
        "id": 19,
        "tipo": "liso",
        "color": [0.44, 0.40, 0.33],
        "uv": [1.0, 1.0],
        "relieve": 0.0,
        "rugosidad": 0.82,
        "f0": 0.03,
        "brillo": 0.15,
        "variacion": 0.08,
        "luz": 0.85,
    },
}


def configura_cycles_gpu(muestras=128):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    usados = []
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'CUDA'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = (d.type == 'CUDA')
            if d.use:
                usados.append(f"{d.name} ({d.type})")
    except TypeError:
        pass
    scene.cycles.device = 'GPU' if usados else 'CPU'
    scene.cycles.samples = muestras
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.sample_clamp_indirect = 8.0
    print(f"Cycles configurado en {scene.cycles.device}: {usados} ({muestras} muestras)")


def prepara_materiales_para_irradiancia():
    """Pone Metallic=0 temporalmente para que DIFFUSE (Direct+Indirect) capture 100% de la irradiancia en metales."""
    guardados = {}
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        for n in mat.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                val = n.inputs['Metallic'].default_value
                if val > 0.01:
                    guardados[(mat.name, n.name)] = val
                    n.inputs['Metallic'].default_value = 0.0
    return guardados


def restaura_materiales(guardados):
    for (mname, nname), val in guardados.items():
        mat = bpy.data.materials.get(mname)
        if mat and mat.node_tree:
            n = mat.node_tree.nodes.get(nname)
            if n:
                n.inputs['Metallic'].default_value = val


def prepara_uv_lightmap_por_objeto_y_une(nombre_out, grupo_tag, nombre_uv="UVLightmap"):
    """
    Agrupa los objetos en 4 bandas de importancia visual (lm_weight), une cada banda de una vez,
    desenvuelve con smart_project(area_weight=1.0) solo 4 veces (en 2s en vez de 180s!), escala cada
    banda por sqrt(area_3d) * peso_banda y empaqueta con pack_islands(scale=False) llenando >75% del atlas!
    """
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get("bake_group") == grupo_tag]
    if not objs:
        return None

    bandas = [(1.9, []), (1.45, []), (1.0, []), (0.45, [])]
    for o in objs:
        if o.data.users > 1:
            o.data = o.data.copy()
        w = float(o.get("lm_weight", 1.0))
        if w >= 1.75:
            bandas[0][1].append(o)
        elif w >= 1.32:
            bandas[1][1].append(o)
        elif w >= 0.75:
            bandas[2][1].append(o)
        else:
            bandas[3][1].append(o)

    banda_merges = []
    for peso_b, lista_b in bandas:
        if not lista_b:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in lista_b:
            o.select_set(True)
        bpy.context.view_layer.objects.active = lista_b[0]
        if len(lista_b) > 1:
            bpy.ops.object.join()
        ob = bpy.context.active_object
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        mesh = ob.data
        if nombre_uv not in mesh.uv_layers:
            mesh.uv_layers.new(name=nombre_uv)
        mesh.uv_layers.active = mesh.uv_layers[nombre_uv]
        mesh.uv_layers[nombre_uv].active_render = False

        area_3d = sum(p.area for p in mesh.polygons)
        target_side = max(0.05, math.sqrt(max(0.05, area_3d)) * peso_b)

        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(
            angle_limit=math.radians(74.0),
            island_margin=0.002,
            area_weight=1.0,
            correct_aspect=True,
            scale_to_bounds=True,
        )
        bpy.ops.object.mode_set(mode='OBJECT')

        uv_data = mesh.uv_layers[nombre_uv].data
        for k in range(len(uv_data)):
            uv_data[k].uv = (uv_data[k].uv.x * target_side, uv_data[k].uv.y * target_side)
        banda_merges.append(ob)

    bpy.ops.object.select_all(action='DESELECT')
    for ob in banda_merges:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = banda_merges[0]
    if len(banda_merges) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = nombre_out

    merged.data.uv_layers.active = merged.data.uv_layers[nombre_uv]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    # Empaquetado denso respetando las escalas relativas (scale=False preserva lm_weight!)
    try:
        bpy.ops.uv.pack_islands(rotate=True, scale=False, margin=0.002)
    except TypeError:
        bpy.ops.uv.pack_islands(rotate=True, margin=0.002)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Normalizar el conjunto empaquetado exactamente a [0.004 .. 0.996] sin distorsionar aspecto
    uv_all = merged.data.uv_layers[nombre_uv].data
    if len(uv_all) > 0:
        us = np.array([d.uv.x for d in uv_all], dtype=np.float32)
        vs = np.array([d.uv.y for d in uv_all], dtype=np.float32)
        umin, umax = float(us.min()), float(us.max())
        vmin, vmax = float(vs.min()), float(vs.max())
        span_u = max(1e-5, umax - umin)
        span_v = max(1e-5, vmax - vmin)
        for k in range(len(uv_all)):
            nu = 0.004 + 0.992 * ((uv_all[k].uv.x - umin) / span_u)
            nv = 0.004 + 0.992 * ((uv_all[k].uv.y - vmin) / span_v)
            uv_all[k].uv = (nu, nv)

    if "UVMap" in merged.data.uv_layers:
        merged.data.uv_layers["UVMap"].active_render = True
    return merged


def hornea_imagen_en_objeto(obj, nombre_img, res_x, res_y, uv_name, bake_type='DIFFUSE', margin=10):
    """Hornea Cycles sobre obj usando uv_name en float32 y devuelve array numpy (H, W, 3) + % de cobertura."""
    img = bpy.data.images.new(nombre_img, width=res_x, height=res_y, alpha=True, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'

    nodos_tmp = []
    for slot in obj.material_slots:
        mat = slot.material
        if not mat or not mat.node_tree:
            continue
        nt = mat.node_tree
        tex_node = nt.nodes.new('ShaderNodeTexImage')
        tex_node.image = img
        tex_node.select = True
        nt.nodes.active = tex_node
        nodos_tmp.append((nt, tex_node))

    obj.data.uv_layers.active = obj.data.uv_layers[uv_name]
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    scene = bpy.context.scene
    scene.render.bake.margin = margin
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_clear = True
    scene.render.bake.use_selected_to_active = False

    t0 = time.perf_counter()
    if bake_type == 'DIFFUSE':
        scene.render.bake.use_pass_direct = True
        scene.render.bake.use_pass_indirect = True
        scene.render.bake.use_pass_color = False
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    elif bake_type == 'AO':
        bpy.ops.object.bake(type='AO')
    dt = time.perf_counter() - t0

    pix = np.empty(res_x * res_y * 4, dtype=np.float32)
    img.pixels.foreach_get(pix)
    rgba = pix.reshape((res_y, res_x, 4))
    cov = float((rgba[:, :, 3] > 0.01).mean() * 100.0)
    arr = np.flipud(rgba[:, :, :3]).copy()
    print(f"  Horneado {nombre_img} ({res_x}x{res_y}, {bake_type}) en {dt:.1f}s | cobertura util+margen={cov:.1f}%")

    for nt, tn in nodos_tmp:
        nt.nodes.remove(tn)
    bpy.data.images.remove(img)
    return arr


def guarda_lightmap_hdr_webp(arr_linear, nombre_base, calidad_pc=92, calidad_mob=86, gamma=2.4):
    arr = np.nan_to_num(arr_linear, nan=0.0, posinf=0.0, neginf=0.0)
    arr = np.maximum(arr, 0.0)
    nonzero = arr[arr > 1e-4]
    p999 = float(np.percentile(nonzero, 99.92)) if nonzero.size > 0 else 2.0
    max_val = max(2.0, min(22.0, p999 * 1.12))

    enc = np.power(np.clip(arr / max_val, 0.0, 1.0), 1.0 / gamma)
    u8 = np.clip(enc * 255.0 + 0.5, 0, 255).astype(np.uint8)
    im_pc = Image.fromarray(u8, mode="RGB")

    ruta_pc = os.path.join(PC_DIR, f"{nombre_base}.webp")
    im_pc.save(ruta_pc, format="WEBP", quality=calidad_pc, method=6)

    im_mob = im_pc.resize((im_pc.width // 2, im_pc.height // 2), Image.Resampling.LANCZOS)
    ruta_mob = os.path.join(MOB_DIR, f"{nombre_base}.webp")
    im_mob.save(ruta_mob, format="WEBP", quality=calidad_mob, method=6)

    print(
        f"  Guardado {nombre_base}.webp: max_hdr={max_val:.2f} | "
        f"PC={os.path.getsize(ruta_pc)/1024:.1f} KB | Movil={os.path.getsize(ruta_mob)/1024:.1f} KB"
    )
    return round(max_val, 4)


def hornea_gi_447_butacas(butaca_objs):
    for o in butaca_objs:
        o.hide_render = True

    n_seats = len(butaca_objs)
    tile = 8
    cols = 64
    rows = math.ceil((n_seats * 6) / cols)
    W, H = cols * tile, rows * tile

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVSonda")
    s = 0.03
    caras_def = [
        ((s, -s, -s), (s, s, -s), (s, s, s), (s, -s, s)),
        ((-s, s, -s), (-s, -s, -s), (-s, -s, s), (-s, s, s)),
        ((s, s, -s), (-s, s, -s), (-s, s, s), (s, s, s)),
        ((-s, -s, -s), (s, -s, -s), (s, -s, s), (-s, -s, s)),
        ((-s, -s, s), (s, -s, s), (s, s, s), (-s, s, s)),
        ((-s, s, -s), (s, s, -s), (s, -s, -s), (-s, -s, -s)),
    ]

    for i, obj in enumerate(butaca_objs):
        c = obj.location + Vector((0.0, 0.0, 0.66))
        for d_idx, quad in enumerate(caras_def):
            f_idx = i * 6 + d_idx
            col_i, row_i = f_idx % cols, f_idx // cols
            u0, u1 = (col_i * tile + 1.5) / W, ((col_i + 1) * tile - 1.5) / W
            v0, v1 = (row_i * tile + 1.5) / H, ((row_i + 1) * tile - 1.5) / H
            f = bm.faces.new([bm.verts.new(c + Vector(p)) for p in quad])
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_layer].uv = uv

    mesh = bpy.data.meshes.new("SondasButacasMesh")
    bm.to_mesh(mesh)
    bm.free()

    mat_sonda = bpy.data.materials.new("MatSondaBlanca")
    bsdf = mat_sonda.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    mesh.materials.append(mat_sonda)

    sonda_obj = bpy.data.objects.new("SondasButacas", mesh)
    sonda_obj.visible_shadow = False
    sonda_obj.visible_diffuse = False
    sonda_obj.visible_glossy = False
    bpy.context.scene.collection.objects.link(sonda_obj)

    arr = hornea_imagen_en_objeto(sonda_obj, "SondasGI", W, H, "UVSonda", bake_type='DIFFUSE', margin=1)
    arr_uv = np.flipud(arr)

    gi_all = np.zeros((n_seats, 6, 3), dtype=np.float32)
    for i in range(n_seats):
        for d_idx in range(6):
            f_idx = i * 6 + d_idx
            col_i, row_i = f_idx % cols, f_idx // cols
            patch = arr_uv[row_i * tile + 2 : row_i * tile + 6, col_i * tile + 2 : col_i * tile + 6, :]
            gi_all[i, d_idx] = np.maximum(0.0, np.nan_to_num(patch.mean(axis=(0, 1)), nan=0.0))

    bpy.data.objects.remove(sonda_obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    bpy.data.materials.remove(mat_sonda)
    for o in butaca_objs:
        o.hide_render = False

    # Piso minimo muy tenue de penumbra para que en celular 390x330 ninguna fila se empaste en negro absoluto
    gi_all = np.maximum(gi_all, np.array([0.022, 0.014, 0.010], dtype=np.float32))
    max_gi = float(max(1.5, np.percentile(gi_all, 99.8) * 1.15))
    gi_enc = np.power(np.clip(gi_all / max_gi, 0.0, 1.0), 1.0 / 2.4)
    gi_u8 = np.clip(gi_enc * 255.0 + 0.5, 0, 255).astype(np.uint8)
    print(f"  GI 6-direcciones horneada para {n_seats} butacas (max_gi={max_gi:.2f})")
    return gi_u8, round(max_gi, 4)


def hornea_ao_butaca(mesh_butaca):
    temp_obj = bpy.data.objects.new("ButacaAO_Temp", mesh_butaca.copy())
    temp_obj.location = (0.0, 55.0, 0.0)
    bpy.context.scene.collection.objects.link(temp_obj)

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.3)
    m_fl = bpy.data.meshes.new("_TmpFloorAO")
    bm.to_mesh(m_fl)
    bm.free()
    fl_obj = bpy.data.objects.new("_TmpFloorAO", m_fl)
    fl_obj.location = (0.0, 55.0, 0.0)
    bpy.context.scene.collection.objects.link(fl_obj)

    if "UVAO" not in temp_obj.data.uv_layers:
        temp_obj.data.uv_layers.new(name="UVAO")
    temp_obj.data.uv_layers.active = temp_obj.data.uv_layers["UVAO"]
    temp_obj.data.uv_layers["UVAO"].active_render = False
    bpy.ops.object.select_all(action='DESELECT')
    temp_obj.select_set(True)
    bpy.context.view_layer.objects.active = temp_obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(68.0), island_margin=0.015, area_weight=0.8, correct_aspect=True, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')

    if "UVAO" not in mesh_butaca.uv_layers:
        mesh_butaca.uv_layers.new(name="UVAO")
    uv_src = temp_obj.data.uv_layers["UVAO"].data
    uv_dst = mesh_butaca.uv_layers["UVAO"].data
    for i in range(len(uv_src)):
        uv_dst[i].uv = uv_src[i].uv

    arr = hornea_imagen_en_objeto(temp_obj, "AOButaca", 512, 512, "UVAO", bake_type='AO', margin=10)
    gray = np.clip(arr.mean(axis=2) * 255.0 + 0.5, 0, 255).astype(np.uint8)
    im_pc = Image.fromarray(gray, mode="L")
    im_pc.save(os.path.join(PC_DIR, "ao_butaca.webp"), format="WEBP", quality=90, method=6)
    im_mob = im_pc.resize((256, 256), Image.Resampling.LANCZOS)
    im_mob.save(os.path.join(MOB_DIR, "ao_butaca.webp"), format="WEBP", quality=86, method=6)

    bpy.data.objects.remove(temp_obj, do_unlink=True)
    bpy.data.objects.remove(fl_obj, do_unlink=True)
    bpy.data.meshes.remove(m_fl)
    print(f"  AO Butaca guardado: PC={os.path.getsize(os.path.join(PC_DIR, 'ao_butaca.webp'))/1024:.1f} KB")


def empaca_texturas_pbr():
    """Empaca todas las texturas PBR (originales mejoradas + nuevas tallas, cartelas, costuras y numeros) en WebP."""
    def busca_archivo(carpeta_nom, claves):
        cdir = os.path.join(TEX_DIR, carpeta_nom)
        for fn in os.listdir(cdir):
            low = fn.lower()
            if any(k in low for k in claves) and low.endswith((".jpg", ".png")):
                return Image.open(os.path.join(cdir, fn))
        raise FileNotFoundError(f"No se encontro {claves} en {carpeta_nom}")

    def guarda_par(im, nombre_out, res_pc=1024, q_pc=85, q_mob=80):
        im_pc = im.resize((res_pc, res_pc), Image.Resampling.LANCZOS)
        p_pc = os.path.join(PC_DIR, f"{nombre_out}.webp")
        im_pc.save(p_pc, format="WEBP", quality=q_pc, method=6)

        im_mob = im.resize((max(128, res_pc // 2), max(128, res_pc // 2)), Image.Resampling.LANCZOS)
        p_mob = os.path.join(MOB_DIR, f"{nombre_out}.webp")
        im_mob.save(p_mob, format="WEBP", quality=q_mob, method=6)
        print(f"  PBR {nombre_out:18s} | PC={os.path.getsize(p_pc)/1024:5.1f} KB | Movil={os.path.getsize(p_mob)/1024:5.1f} KB")

    def empaca_nr_imgs(im_n, im_r, res_pc=1024, r_min=0.2, r_max=0.85):
        na = np.asarray(im_n.convert("RGB").resize((res_pc, res_pc), Image.Resampling.LANCZOS), dtype=np.uint8)
        ra = np.asarray(im_r.convert("L").resize((res_pc, res_pc), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
        ra_m = np.clip((r_min + ra * (r_max - r_min)) * 255.0, 0, 255).astype(np.uint8)
        return Image.fromarray(np.stack([na[:, :, 0], na[:, :, 1], ra_m], axis=-1), mode="RGB")

    # 1. Tablas del escenario (plank_flooring_04 + desgaste_patina, tono madera vieja natural sin naranjo)
    im_pf = np.asarray(busca_archivo("plank_flooring_04", ["diffuse"]).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    im_pt = np.asarray(busca_archivo("desgaste_patina", ["diffuse"]).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    tab_c = np.clip(im_pf * (0.72 + 0.35 * im_pt) * np.array([0.88, 0.78, 0.68]), 0, 1)
    guarda_par(Image.fromarray((tab_c * 255).astype(np.uint8)), "tablas_col", 1024, q_pc=86, q_mob=82)
    guarda_par(empaca_nr_imgs(busca_archivo("plank_flooring_04", ["nor_gl"]), busca_archivo("plank_flooring_04", ["rough"]), 1024, 0.26, 0.78), "tablas_nr", 1024)

    # 2. Madera noble nogal/caoba con veta rica (american_walnut_veneer)
    im_aw = np.asarray(busca_archivo("american_walnut_veneer", ["diffuse"]).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    lum_w = np.clip((im_aw.mean(axis=2, keepdims=True) - 0.18) / 0.64, 0.0, 1.0)
    mad_c = np.array([0.055, 0.022, 0.012]) * (1.0 - lum_w) + np.array([0.29, 0.14, 0.075]) * (lum_w ** 0.9)
    guarda_par(Image.fromarray((np.clip(mad_c, 0, 1) * 255).astype(np.uint8)), "madera_col", 1024, q_pc=84, q_mob=80)
    guarda_par(empaca_nr_imgs(busca_archivo("american_walnut_veneer", ["nor_gl"]), busca_archivo("american_walnut_veneer", ["rough"]), 1024, 0.34, 0.68), "madera_nr", 1024)

    # 3. Terciopelo general + tapiz de butaca con costuras/canales/pelo direccional
    guarda_par(empaca_nr_imgs(busca_archivo("velour_velvet", ["nor_gl"]), busca_archivo("velour_velvet", ["rough"]), 512, 0.74, 0.95), "velvet_nr", 512)
    guarda_par(empaca_nr_imgs(busca_archivo("butaca_tapiz", ["nor_gl"]), busca_archivo("butaca_tapiz", ["rough"]), 1024, 0.64, 0.98), "butaca_nr", 1024, q_pc=85, q_mob=80)

    # 4. Alfombra burdeos profunda (acg_carpet012)
    im_cp = np.asarray(busca_archivo("acg_carpet012", ["color"]).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    lum_cp = im_cp.mean(axis=2, keepdims=True)
    alf_c = np.array([0.075, 0.011, 0.015]) * (1.0 - lum_cp) + np.array([0.24, 0.036, 0.044]) * lum_cp
    guarda_par(Image.fromarray((np.clip(alf_c, 0, 1) * 255).astype(np.uint8)), "alfombra_col", 512, q_pc=83, q_mob=78)
    guarda_par(empaca_nr_imgs(busca_archivo("acg_carpet012", ["normalgl"]), busca_archivo("acg_carpet012", ["rough"]), 512, 0.84, 0.97), "alfombra_nr", 512)

    # 5. Damasco de opera carmesi (damasco_opera)
    im_dm = np.asarray(busca_archivo("damasco_opera", ["diffuse"]).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    guarda_par(Image.fromarray((np.clip(im_dm * 0.76, 0, 1) * 255).astype(np.uint8)), "damasco_col", 1024, q_pc=84, q_mob=80)
    guarda_par(empaca_nr_imgs(busca_archivo("damasco_opera", ["nor_gl"]), busca_archivo("damasco_opera", ["rough"]), 1024, 0.44, 0.86), "damasco_nr", 1024)

    # 6. Metal / Oro antiguo patinado (acg_metal048c)
    guarda_par(empaca_nr_imgs(busca_archivo("acg_metal048c", ["normalgl"]), busca_archivo("acg_metal048c", ["rough"]), 512, 0.26, 0.62), "metal_nr", 512)

    # 7. Friso de talla dorada con hojas de acanto (talla_oro_acanto)
    im_ta = np.asarray(busca_archivo("talla_oro_acanto", ["diffuse"]).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    guarda_par(Image.fromarray((np.clip(im_ta * 0.84, 0, 1) * 255).astype(np.uint8)), "talla_oro_col", 1024, q_pc=86, q_mob=82)
    guarda_par(empaca_nr_imgs(busca_archivo("talla_oro_acanto", ["nor_gl"]), busca_archivo("talla_oro_acanto", ["rough"]), 1024, 0.24, 0.74), "talla_oro_nr", 1024, q_pc=85, q_mob=80)

    # 8. Cartela / medallon barroco (medallon_cartela_oro)
    im_mc = np.asarray(busca_archivo("medallon_cartela_oro", ["diffuse"]).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    guarda_par(Image.fromarray((np.clip(im_mc * 0.88, 0, 1) * 255).astype(np.uint8)), "medallon_col", 512, q_pc=85, q_mob=80)
    guarda_par(empaca_nr_imgs(busca_archivo("medallon_cartela_oro", ["nor_gl"]), busca_archivo("medallon_cartela_oro", ["rough"]), 512, 0.24, 0.76), "medallon_nr", 512)

    # 9. Atlas de plaquitas numeradas 1..30 (numeros_butaca)
    im_nb = busca_archivo("numeros_butaca", ["diffuse"]).convert("RGB")
    im_nb_r = Image.fromarray(np.full((512, 512), 90, dtype=np.uint8), mode="L")
    guarda_par(im_nb, "numeros_col", 512, q_pc=88, q_mob=84)
    guarda_par(empaca_nr_imgs(busca_archivo("numeros_butaca", ["nor_gl"]), im_nb_r, 512, 0.28, 0.45), "numeros_nr", 512)


def serializa_malla(obj, uv2_name="UVLightmap"):
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(deps)
    mesh = eval_obj.to_mesh()

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()

    uv1_layer = mesh.uv_layers.get("UVMap") or (mesh.uv_layers[0] if len(mesh.uv_layers) else None)
    uv2_layer = mesh.uv_layers.get(uv2_name) or uv1_layer

    slot_to_id = []
    for slot in obj.material_slots:
        mname = slot.material.name.split(".")[0] if slot.material else "yeso"
        slot_to_id.append(MAT_IDS.get(mname, 10))
    if not slot_to_id:
        slot_to_id = [10]

    vert_map = {}
    verts_list = []
    indices = []

    verts = mesh.vertices
    loops = mesh.loops
    uv1_data = uv1_layer.data if uv1_layer else None
    uv2_data = uv2_layer.data if uv2_layer else None

    for poly in mesh.polygons:
        mat_id = slot_to_id[poly.material_index] if poly.material_index < len(slot_to_id) else 10
        use_smooth = poly.use_smooth
        p_norm = poly.normal
        for li in poly.loop_indices:
            vi = loops[li].vertex_index
            v = verts[vi]
            co = v.co
            n = v.normal if use_smooth else p_norm
            nx = max(-127, min(127, int(round(n.x * 127.0))))
            ny = max(-127, min(127, int(round(n.y * 127.0))))
            nz = max(-127, min(127, int(round(n.z * 127.0))))

            if uv1_data:
                u1, v1 = uv1_data[li].uv.x, 1.0 - uv1_data[li].uv.y
            else:
                u1, v1 = 0.0, 0.0
            u1_i = max(-32767, min(32767, int(round(u1 * 1024.0))))
            v1_i = max(-32767, min(32767, int(round(v1 * 1024.0))))

            if uv2_data:
                u2 = max(0.0, min(1.0, uv2_data[li].uv.x))
                v2 = max(0.0, min(1.0, 1.0 - uv2_data[li].uv.y))
            else:
                u2, v2 = 0.0, 0.0
            u2_i = int(round(u2 * 65535.0))
            v2_i = int(round(v2 * 65535.0))

            key = (round(co.x, 4), round(co.y, 4), round(co.z, 4), nx, ny, nz, mat_id, u1_i, v1_i, u2_i, v2_i)
            idx = vert_map.get(key)
            if idx is None:
                idx = len(verts_list)
                vert_map[key] = idx
                verts_list.append((co.x, co.y, co.z, nx, ny, nz, mat_id, u1_i, v1_i, u2_i, v2_i))
            indices.append(idx)

    eval_obj.to_mesh_clear()

    vbuf = bytearray(len(verts_list) * 24)
    for i, item in enumerate(verts_list):
        struct.pack_into("<3f3bB2h2H", vbuf, i * 24, *item)

    use_u16 = len(verts_list) < 65536
    ibuf = np.array(indices, dtype=np.uint16 if use_u16 else np.uint32).tobytes()
    return bytes(vbuf), ibuf, len(verts_list), len(indices), (2 if use_u16 else 4)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--muestras", type=int, default=128, help="Muestras Cycles para horneo de lightmaps")
    ap.add_argument("--res-lm", type=int, default=2048, help="Resolucion de lightmaps PC (movil es la mitad)")
    args = ap.parse_args()

    os.makedirs(PC_DIR, exist_ok=True)
    os.makedirs(MOB_DIR, exist_ok=True)

    t_total = time.perf_counter()
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    configura_cycles_gpu(args.muestras)

    vol = bpy.data.objects.get("VolumenHumoEscenario")
    if vol:
        vol.hide_render = True

    butaca_objs = sorted(
        [o for o in bpy.data.objects if "seat_index" in o],
        key=lambda o: o["seat_index"]
    )
    print(f"Butacas encontradas: {len(butaca_objs)}")
    assert len(butaca_objs) == 447, f"Deben ser 447 butacas exactas, hay {len(butaca_objs)}"

    # Elegir la malla estandar ButacaHeroMesh para la instancia WebGL2 (preservando orden 0..446 para pruebas/teatro.mjs!)
    hero_mesh = bpy.data.meshes.get("ButacaHeroMesh") or butaca_objs[0].data

    print("Generando UVs ponderadas por importancia visual y uniendo grupos...")
    m_esc = prepara_uv_lightmap_por_objeto_y_une("MallaEscenario", "escenario", "UVLightmap")
    m_sala = prepara_uv_lightmap_por_objeto_y_une("MallaSala", "sala", "UVLightmap")

    # Unir emisivos (no necesitan lightmap)
    emis_objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get("bake_group") == "emisivo"]
    bpy.ops.object.select_all(action='DESELECT')
    for o in emis_objs:
        if o.data.users > 1:
            o.data = o.data.copy()
        o.select_set(True)
    bpy.context.view_layer.objects.active = emis_objs[0]
    bpy.ops.object.join()
    m_emis = bpy.context.active_object
    m_emis.name = "MallaEmisivos"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    print("Horneando AO de la butaca hero...")
    bpy.context.scene.cycles.samples = max(48, args.muestras // 2)
    hornea_ao_butaca(hero_mesh)

    guardados = prepara_materiales_para_irradiancia()

    print("Horneando GI 6-direcciones en las 447 butacas...")
    bpy.context.scene.cycles.samples = max(64, args.muestras)
    gi_u8, max_gi = hornea_gi_447_butacas(butaca_objs)

    print(f"Horneando lightmap de Escenario ({args.res_lm}px, {args.muestras} muestras)...")
    bpy.context.scene.cycles.samples = args.muestras
    arr_esc = hornea_imagen_en_objeto(m_esc, "LM_Escenario", args.res_lm, args.res_lm, "UVLightmap", bake_type='DIFFUSE', margin=10)
    max_esc = guarda_lightmap_hdr_webp(arr_esc, "lm_escenario", calidad_pc=92, calidad_mob=86)

    print(f"Horneando lightmap de Sala ({args.res_lm}px, {args.muestras} muestras)...")
    arr_sala = hornea_imagen_en_objeto(m_sala, "LM_Sala", args.res_lm, args.res_lm, "UVLightmap", bake_type='DIFFUSE', margin=10)
    max_sala = guarda_lightmap_hdr_webp(arr_sala, "lm_sala", calidad_pc=92, calidad_mob=86)

    restaura_materiales(guardados)

    print("Empacando texturas PBR (PC + Movil)...")
    empaca_texturas_pbr()

    print("Exportando sala.bin...")
    blob = bytearray()

    def agrega_bloque(data_bytes):
        while len(blob) % 4 != 0:
            blob.append(0)
        off = len(blob)
        blob.extend(data_bytes)
        return off, len(data_bytes)

    manifest_meshes = {}
    total_tris_visibles = 0
    for clave, obj_or_mesh, uv2 in [
        ("escenario", m_esc, "UVLightmap"),
        ("sala", m_sala, "UVLightmap"),
        ("emisivos", m_emis, "UVMap"),
        ("butaca", hero_mesh, "UVAO"),
    ]:
        if clave == "butaca":
            tmp = bpy.data.objects.new("_ButacaLocal", obj_or_mesh)
            bpy.context.scene.collection.objects.link(tmp)
            vb, ib, vc, ic, isz = serializa_malla(tmp, uv2)
            bpy.data.objects.remove(tmp, do_unlink=True)
            total_tris_visibles += (ic // 3) * len(butaca_objs)
        else:
            vb, ib, vc, ic, isz = serializa_malla(obj_or_mesh, uv2)
            total_tris_visibles += (ic // 3)
        vo, vl = agrega_bloque(vb)
        io, il = agrega_bloque(ib)
        manifest_meshes[clave] = {
            "vOffset": vo, "vBytes": vl, "vCount": vc,
            "iOffset": io, "iBytes": il, "iCount": ic, "iStride": isz,
        }
        print(f"  Malla {clave:10s}: {vc:6d} verts, {ic//3:6d} tris, stride={isz} ({(vl+il)/1024:.1f} KB)")

    # Instancias de las 447 butacas en orden exacto 0..446 (44 bytes c/u)
    inst_buf = bytearray(len(butaca_objs) * 44)
    for i, o in enumerate(butaca_objs):
        p = o.location
        r = o.rotation_euler
        g = gi_u8[i].reshape(-1).tolist()
        seed = (i * 2654435761) & 0xFFFF
        struct.pack_into("<6f18BH", inst_buf, i * 44, p.x, p.y, p.z, r.x, r.y, r.z, *g, seed)
    inst_off, inst_len = agrega_bloque(bytes(inst_buf))

    bin_path = os.path.join(WEB_DIR, "sala.bin")
    with open(bin_path, "wb") as f:
        f.write(blob)

    focos_spec = []
    for o in sorted(bpy.data.objects, key=lambda x: x.name):
        if o.type == 'LIGHT' and o.name.startswith(("LuzFoco_", "LuzCandileja_", "LuzSala_")):
            focos_spec.append({
                "nombre": o.name,
                "pos": [round(o.location.x, 3), round(o.location.y, 3), round(o.location.z, 3)],
                "color": [round(c, 3) for c in o.data.color],
                "energia": round(float(o.data.energy), 1),
            })

    manifest = {
        "version": 1,
        "bin": "sala.bin",
        "binBytes": len(blob),
        "lmGamma": 2.4,
        "lmMax": {
            "escenario": max_esc,
            "sala": max_sala,
            "butacas": max_gi,
        },
        "mallas": manifest_meshes,
        "instancias": {
            "count": len(butaca_objs),
            "stride": 44,
            "offset": inst_off,
            "bytes": inst_len,
        },
        "lucesSpec": focos_spec,
        "materiales": MAT_MANIFEST,
    }
    json_path = os.path.join(WEB_DIR, "sala.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    def suma_dir(d):
        return sum(os.path.getsize(os.path.join(d, fn)) for fn in os.listdir(d) if os.path.isfile(os.path.join(d, fn)))

    b_base = os.path.getsize(bin_path) + os.path.getsize(json_path)
    b_pc = b_base + suma_dir(PC_DIR)
    b_mob = b_base + suma_dir(MOB_DIR)
    print(f"\n=== EXPORTACION COMPLETA en {time.perf_counter()-t_total:.1f}s ===")
    print(f"Triangulos visibles  : {total_tris_visibles:,d} (tope ~600,000)")
    print(f"sala.bin + sala.json : {b_base/1024/1024:.2f} MB")
    print(f"Total PC             : {b_pc/1024/1024:.2f} MB (tope 14.00 MB)")
    print(f"Total Movil          : {b_mob/1024/1024:.2f} MB (tope 6.00 MB)")


if __name__ == "__main__":
    main()
