"""
Hornea la iluminacion global (GI directa + rebotes + sombras de contacto) en Cycles GPU
y exporta la sala completa de La Divine en formato binario compacto + texturas WebP (PC y movil)
para el visor WebGL2 en JavaScript puro.

Salidas en web/:
  - sala.bin             : geometria estatica (escenario, sala, emisivos), butaca hero e instancias 447 con GI 6-dir
  - sala.json            : manifiesto, offsets, rangos HDR de lightmaps, luces especulares y licencias
  - tex_pc/*.webp        : lightmaps 2048px + AO 512px + mapas PBR CC0 1024px (total <= 6 MB)
  - tex_movil/*.webp     : version movil a mitad de resolucion (total <= 3 MB)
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
TEX_DIR = os.path.join(BASE_DIR, "texturas")
WEB_DIR = os.path.join(BASE_DIR, "web")
PC_DIR = os.path.join(WEB_DIR, "tex_pc")
MOB_DIR = os.path.join(WEB_DIR, "tex_movil")

# Mapa fijo de materiales -> ID numerico para el shader WebGL2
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
}


def configura_cycles_gpu(muestras=96):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    # Con tarjeta de video usa la tarjeta; sin ella (la nube), el procesador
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
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.sample_clamp_indirect = 8.0


def prepara_materiales_para_irradiancia():
    """
    Pone Metallic=0 temporalmente en materiales metalicos para que Cycles DIFFUSE
    (Direct+Indirect sin Color) hornee 100% de la irradiancia entrante real en oro y bronce.
    """
    guardados = {}
    for mat in bpy.data.materials:
        if not mat.use_nodes:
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
        if mat and mat.use_nodes:
            n = mat.node_tree.nodes.get(nname)
            if n:
                n.inputs['Metallic'].default_value = val


def une_objetos_grupo(nombre_out, grupo_tag):
    """Une todos los objetos estaticos con bake_group == grupo_tag en una sola malla con transform aplicada."""
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.get("bake_group") == grupo_tag]
    if not objs:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = nombre_out
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return merged


def genera_uv_lightmap(obj, nombre_uv="UVLightmap", margen=0.010, angulo_deg=66.0):
    """Crea una capa UV no solapada (Smart UV Project) dedicada al lightmap/AO."""
    mesh = obj.data
    if nombre_uv not in mesh.uv_layers:
        mesh.uv_layers.new(name=nombre_uv)
    mesh.uv_layers.active = mesh.uv_layers[nombre_uv]
    mesh.uv_layers[nombre_uv].active_render = False  # mantener UVMap para texturas base

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(angulo_deg),
        island_margin=margen,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=True,
    )
    bpy.ops.object.mode_set(mode='OBJECT')


def hornea_imagen_en_objeto(obj, nombre_img, res_x, res_y, uv_name, bake_type='DIFFUSE', pass_direct=True, pass_indirect=True, margin=16):
    """Hornea Cycles sobre obj usando uv_name en una imagen float32 y devuelve array numpy (H, W, 3)."""
    img = bpy.data.images.new(nombre_img, width=res_x, height=res_y, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'

    # Agregar nodo Image Texture activo en todos los materiales del objeto
    nodos_tmp = []
    for slot in obj.material_slots:
        mat = slot.material
        if not mat or not mat.use_nodes:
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
        scene.render.bake.use_pass_direct = pass_direct
        scene.render.bake.use_pass_indirect = pass_indirect
        scene.render.bake.use_pass_color = False
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'} if (pass_direct and pass_indirect) else {'DIRECT'})
    elif bake_type == 'AO':
        bpy.ops.object.bake(type='AO')
    dt = time.perf_counter() - t0
    print(f"  Horneado {nombre_img} ({res_x}x{res_y}, {bake_type}) en {dt:.1f}s")

    # Leer pixeles float32 (Blender ordena de abajo hacia arriba -> volteamos verticalmente para WebGL/PIL)
    pix = np.empty(res_x * res_y * 4, dtype=np.float32)
    img.pixels.foreach_get(pix)
    arr = pix.reshape((res_y, res_x, 4))[:, :, :3]
    arr = np.flipud(arr).copy()

    # Limpiar nodos temporales e imagen
    for nt, tn in nodos_tmp:
        nt.nodes.remove(tn)
    bpy.data.images.remove(img)
    return arr


def guarda_lightmap_hdr_webp(arr_linear, nombre_base, calidad_pc=92, calidad_mob=88, gamma=2.4):
    """
    Codifica lightmap lineal HDR en WebP RGB sin bandas usando curva gamma=2.4 y rango maximo calibrado.
    Devuelve max_val para decodificar en el shader: lm = pow(tex.rgb, 2.4) * max_val.
    """
    arr = np.nan_to_num(arr_linear, nan=0.0, posinf=0.0, neginf=0.0)
    arr = np.maximum(arr, 0.0)
    # Usar percentil 99.9 para que un pixel suelto no desperdicie rango dinamico
    nonzero = arr[arr > 1e-4]
    p999 = float(np.percentile(nonzero, 99.9)) if nonzero.size > 0 else 2.0
    max_val = max(2.0, min(18.0, p999 * 1.15))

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
    """
    Hornea irradiancia GI real de Cycles en 6 direcciones (+X,-X,+Y,-Y,+Z,-Z) en la posicion exacta
    de las 447 butacas usando una sola malla de sondas cubicas (447 x 6 caras = 2682 caras en 512x384).
    """
    # Ocultar temporalmente las butacas para que las sondas capturen la luz limpia de la sala
    # (la auto-oclusion detallada de cada silla ya viene del mapa ao_butaca!)
    for o in butaca_objs:
        o.hide_render = True

    n_seats = len(butaca_objs)
    tile = 8
    cols = 64  # 64 * 8 = 512 px
    total_faces = n_seats * 6
    rows = math.ceil(total_faces / cols)
    W = cols * tile
    H = rows * tile

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVSonda")
    # Normales exactas en orden fijo: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
    s = 0.03
    caras_def = [
        ((s, -s, -s), (s, s, -s), (s, s, s), (s, -s, s)),       # +X
        ((-s, s, -s), (-s, -s, -s), (-s, -s, s), (-s, s, s)),   # -X
        ((s, s, -s), (-s, s, -s), (-s, s, s), (s, s, s)),       # +Y
        ((-s, -s, -s), (s, -s, -s), (s, -s, s), (-s, -s, s)),   # -Y
        ((-s, -s, s), (s, -s, s), (s, s, s), (-s, s, s)),       # +Z
        ((-s, s, -s), (s, s, -s), (s, -s, -s), (-s, -s, -s)),   # -Z
    ]

    for i, obj in enumerate(butaca_objs):
        c = obj.location + Vector((0.0, 0.0, 0.62))
        for d_idx, quad in enumerate(caras_def):
            f_idx = i * 6 + d_idx
            col_i = f_idx % cols
            row_i = f_idx // cols
            # Dejar 1 px de margen interno en cada tile de 8x8
            u0 = (col_i * tile + 1.5) / W
            u1 = ((col_i + 1) * tile - 1.5) / W
            v0 = (row_i * tile + 1.5) / H
            v1 = ((row_i + 1) * tile - 1.5) / H
            verts = [bm.verts.new(c + Vector(p)) for p in quad]
            f = bm.faces.new(verts)
            uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    mesh = bpy.data.meshes.new("SondasButacasMesh")
    bm.to_mesh(mesh)
    bm.free()

    mat_sonda = bpy.data.materials.new("MatSondaBlanca")
    mat_sonda.use_nodes = True
    bsdf = mat_sonda.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    mesh.materials.append(mat_sonda)

    sonda_obj = bpy.data.objects.new("SondasButacas", mesh)
    # Las sondas no proyectan sombra ni bloquean rayos entre si
    sonda_obj.visible_shadow = False
    sonda_obj.visible_diffuse = False
    sonda_obj.visible_glossy = False
    bpy.context.scene.collection.objects.link(sonda_obj)

    arr = hornea_imagen_en_objeto(sonda_obj, "SondasGI", W, H, "UVSonda", bake_type='DIFFUSE', margin=1)
    # Voltear de vuelta a origen inferior (v=0 abajo) para leer por row_i directo
    arr_uv = np.flipud(arr)

    gi_all = np.zeros((n_seats, 6, 3), dtype=np.float32)
    for i in range(n_seats):
        for d_idx in range(6):
            f_idx = i * 6 + d_idx
            col_i = f_idx % cols
            row_i = f_idx // cols
            # Promediar centro 4x4 del tile de 8x8
            patch = arr_uv[row_i * tile + 2 : row_i * tile + 6, col_i * tile + 2 : col_i * tile + 6, :]
            gi_all[i, d_idx] = np.maximum(0.0, np.nan_to_num(patch.mean(axis=(0, 1)), nan=0.0))

    # Limpiar sondas y restaurar visibilidad de butacas
    bpy.data.objects.remove(sonda_obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    bpy.data.materials.remove(mat_sonda)
    for o in butaca_objs:
        o.hide_render = False

    max_gi = float(max(1.5, np.percentile(gi_all, 99.8) * 1.15))
    gi_enc = np.power(np.clip(gi_all / max_gi, 0.0, 1.0), 1.0 / 2.4)
    gi_u8 = np.clip(gi_enc * 255.0 + 0.5, 0, 255).astype(np.uint8)
    print(f"  GI 6-direcciones horneada para {n_seats} butacas (max_gi={max_gi:.2f})")
    return gi_u8, round(max_gi, 4)


def hornea_ao_butaca(mesh_butaca):
    """Hornea AO de alta calidad (512x512) de la butaca hero con un plano de suelo local."""
    # Crear copia aislada lejos de la sala para AO limpio
    temp_obj = bpy.data.objects.new("ButacaAO_Temp", mesh_butaca.copy())
    temp_obj.location = (0.0, 50.0, 0.0)
    bpy.context.scene.collection.objects.link(temp_obj)

    # Plano de suelo local para sombra de contacto en las patas
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.2)
    m_fl = bpy.data.meshes.new("_TmpFloorAO")
    bm.to_mesh(m_fl)
    bm.free()
    fl_obj = bpy.data.objects.new("_TmpFloorAO", m_fl)
    fl_obj.location = (0.0, 50.0, 0.0)
    bpy.context.scene.collection.objects.link(fl_obj)

    genera_uv_lightmap(temp_obj, nombre_uv="UVAO", margen=0.02, angulo_deg=66.0)
    # Copiar UVAO de vuelta a la malla hero original
    if "UVAO" not in mesh_butaca.uv_layers:
        mesh_butaca.uv_layers.new(name="UVAO")
    uv_src = temp_obj.data.uv_layers["UVAO"].data
    uv_dst = mesh_butaca.uv_layers["UVAO"].data
    for i in range(len(uv_src)):
        uv_dst[i].uv = uv_src[i].uv

    # Configurar distancia AO realista (0.45 m para pliegues y contacto con apoyabrazos)
    bpy.context.scene.world.light_settings.distance = 0.45 if hasattr(bpy.context.scene.world, "light_settings") else 0.45
    arr = hornea_imagen_en_objeto(temp_obj, "AOButaca", 512, 512, "UVAO", bake_type='AO', margin=12)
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
    """
    Prepara las texturas CC0 tileables optimizadas para PC (1024px) y Movil (512px) en WebP.
    Empaca Normal(XY) + Roughness(Z) en un solo mapa RGB (_nr.webp) para ahorrar 50% de peso y samplers!
    """
    def carga_im(nombre, mapa):
        carpeta = os.path.join(TEX_DIR, nombre)
        for ext in ("jpg", "png"):
            p = os.path.join(carpeta, f"{nombre}_{mapa}.{ext}")
            if os.path.isfile(p):
                return Image.open(p)
        raise FileNotFoundError(f"Falta {nombre}_{mapa}")

    def guarda_par(im, nombre_out, res_pc=1024, q_pc=84, q_mob=80):
        im_pc = im.resize((res_pc, res_pc), Image.Resampling.LANCZOS)
        p_pc = os.path.join(PC_DIR, f"{nombre_out}.webp")
        im_pc.save(p_pc, format="WEBP", quality=q_pc, method=6)

        im_mob = im.resize((res_pc // 2, res_pc // 2), Image.Resampling.LANCZOS)
        p_mob = os.path.join(MOB_DIR, f"{nombre_out}.webp")
        im_mob.save(p_mob, format="WEBP", quality=q_mob, method=6)
        print(f"  PBR {nombre_out:18s} | PC={os.path.getsize(p_pc)/1024:5.1f} KB | Movil={os.path.getsize(p_mob)/1024:5.1f} KB")

    def empaca_nr(nombre, res_pc=1024, r_min=0.2, r_max=0.8):
        im_n = carga_im(nombre, "nor_gl").convert("RGB").resize((res_pc, res_pc), Image.Resampling.LANCZOS)
        im_r = carga_im(nombre, "Rough").convert("L").resize((res_pc, res_pc), Image.Resampling.LANCZOS)
        na = np.asarray(im_n, dtype=np.uint8)
        ra = np.asarray(im_r, dtype=np.float32) / 255.0
        ra_m = np.clip((r_min + ra * (r_max - r_min)) * 255.0, 0, 255).astype(np.uint8)
        packed = np.stack([na[:, :, 0], na[:, :, 1], ra_m], axis=-1)
        return Image.fromarray(packed, mode="RGB")

    # 1. Tablas del escenario (1024px PC: maxima nitidez para zoom 25°!)
    im_wf = carga_im("wood_floor_worn", "Diffuse").convert("RGB")
    arr = np.asarray(im_wf, dtype=np.float32) / 255.0
    # Tinte miel-nogal calido fiel al render Cycles
    arr = np.clip(arr * np.array([0.86, 0.74, 0.62], dtype=np.float32), 0, 1)
    guarda_par(Image.fromarray((arr * 255).astype(np.uint8)), "tablas_col", 1024, q_pc=86, q_mob=82)
    guarda_par(empaca_nr("wood_floor_worn", 1024, 0.22, 0.68), "tablas_nr", 1024, q_pc=84, q_mob=80)

    # 2. Madera caoba/nogal (512px PC / 256px movil)
    im_dw = carga_im("dark_wood", "Diffuse").convert("RGB")
    arr = np.asarray(im_dw, dtype=np.float32) / 255.0
    arr = np.clip(arr * np.array([0.52, 0.34, 0.25], dtype=np.float32), 0, 1)
    guarda_par(Image.fromarray((arr * 255).astype(np.uint8)), "madera_col", 512, q_pc=84, q_mob=80)
    guarda_par(empaca_nr("dark_wood", 512, 0.24, 0.56), "madera_nr", 512, q_pc=82, q_mob=78)

    # 3. Terciopelo (solo normal + rough, color va en shader Fresnel!)
    guarda_par(empaca_nr("velour_velvet", 512, 0.74, 0.94), "velvet_nr", 512, q_pc=82, q_mob=78)

    # 4. Alfombra roja
    im_cp = carga_im("dirty_carpet", "Diffuse").convert("RGB")
    arr = np.asarray(im_cp, dtype=np.float32) / 255.0
    arr = np.clip(arr * np.array([0.58, 0.17, 0.19], dtype=np.float32), 0, 1)
    guarda_par(Image.fromarray((arr * 255).astype(np.uint8)), "alfombra_col", 512, q_pc=82, q_mob=78)
    guarda_par(empaca_nr("dirty_carpet", 512, 0.85, 0.96), "alfombra_nr", 512, q_pc=80, q_mob=76)

    # 5. Damasco burdeos
    im_dj = carga_im("floral_jacquard", "Diffuse").convert("RGB")
    arr = np.asarray(im_dj, dtype=np.float32) / 255.0
    lum = arr.mean(axis=2, keepdims=True)
    col = np.array([0.16, 0.032, 0.036]) * (1.0 - lum) + np.array([0.36, 0.085, 0.085]) * lum
    guarda_par(Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)), "damasco_col", 512, q_pc=84, q_mob=80)
    guarda_par(empaca_nr("floral_jacquard", 512, 0.48, 0.80), "damasco_nr", 512, q_pc=82, q_mob=78)

    # 6. Metal / Oro antiguo / Yeso micro-relieve
    guarda_par(empaca_nr("metal_plate_02", 512, 0.24, 0.54), "metal_nr", 512, q_pc=82, q_mob=78)


def serializa_malla(obj, uv2_name="UVLightmap"):
    """
    Triangula la malla evaluada y empaqueta vertices (24 bytes c/u) e indices (uint32).
    Formato vertice (24 bytes):
      float32 x, y, z (12B)
      int8 nx, ny, nz (3B) + uint8 mat_id (1B)
      int16 uv1_u, uv1_v (escala * 1024) (4B)
      uint16 uv2_u, uv2_v (normalizado 0..65535) (4B)
    """
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(deps)
    mesh = eval_obj.to_mesh()

    # Triangular con bmesh preservando UVs, normales y material_index
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()

    uv1_layer = mesh.uv_layers.get("UVMap") or (mesh.uv_layers[0] if len(mesh.uv_layers) else None)
    uv2_layer = mesh.uv_layers.get(uv2_name) or uv1_layer

    # Mapear slots de material de la malla a MAT_IDS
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

            key = (
                round(co.x, 4), round(co.y, 4), round(co.z, 4),
                nx, ny, nz, mat_id, u1_i, v1_i, u2_i, v2_i
            )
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
    if use_u16:
        ibuf = np.array(indices, dtype=np.uint16).tobytes()
    else:
        ibuf = np.array(indices, dtype=np.uint32).tobytes()

    return bytes(vbuf), ibuf, len(verts_list), len(indices), (2 if use_u16 else 4)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--muestras", type=int, default=64, help="Muestras Cycles para horneo de lightmaps")
    ap.add_argument("--res-lm", type=int, default=2048, help="Resolucion de lightmaps PC (movil es la mitad)")
    args = ap.parse_args()

    os.makedirs(PC_DIR, exist_ok=True)
    os.makedirs(MOB_DIR, exist_ok=True)

    t_total = time.perf_counter()
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    configura_cycles_gpu(args.muestras)

    # Ocultar volumen de humo durante el horneo difuso
    vol = bpy.data.objects.get("VolumenHumoEscenario")
    if vol:
        vol.hide_render = True

    # Recolectar las 447 butacas en orden exacto de seat_index (0..446)
    butaca_objs = sorted(
        [o for o in bpy.data.objects if "seat_index" in o],
        key=lambda o: o["seat_index"]
    )
    print(f"Butacas encontradas: {len(butaca_objs)}")

    # Unir mallas estaticas por grupo de horneo
    m_esc = une_objetos_grupo("MallaEscenario", "escenario")
    m_sala = une_objetos_grupo("MallaSala", "sala")
    m_emis = une_objetos_grupo("MallaEmisivos", "emisivo")

    print("Generando UVs no solapadas para lightmaps...")
    genera_uv_lightmap(m_esc, "UVLightmap", margen=0.008)
    genera_uv_lightmap(m_sala, "UVLightmap", margen=0.008)

    # Hornear AO de la butaca hero
    print("Horneando AO de la butaca hero...")
    bpy.context.scene.cycles.samples = max(32, args.muestras // 2)
    hornea_ao_butaca(butaca_objs[0].data)

    # Preparar materiales para horneo puro de irradiancia
    guardados = prepara_materiales_para_irradiancia()

    print("Horneando GI 6-direcciones en las 447 butacas...")
    bpy.context.scene.cycles.samples = max(48, args.muestras)
    gi_u8, max_gi = hornea_gi_447_butacas(butaca_objs)

    print(f"Horneando lightmap de Escenario ({args.res_lm}px, {args.muestras} muestras)...")
    bpy.context.scene.cycles.samples = args.muestras
    arr_esc = hornea_imagen_en_objeto(m_esc, "LM_Escenario", args.res_lm, args.res_lm, "UVLightmap", bake_type='DIFFUSE', margin=16)
    max_esc = guarda_lightmap_hdr_webp(arr_esc, "lm_escenario", calidad_pc=92, calidad_mob=88)

    print(f"Horneando lightmap de Sala ({args.res_lm}px, {args.muestras} muestras)...")
    arr_sala = hornea_imagen_en_objeto(m_sala, "LM_Sala", args.res_lm, args.res_lm, "UVLightmap", bake_type='DIFFUSE', margin=16)
    max_sala = guarda_lightmap_hdr_webp(arr_sala, "lm_sala", calidad_pc=92, calidad_mob=88)

    restaura_materiales(guardados)

    print("Empacando texturas PBR CC0 tileables (PC + Movil)...")
    empaca_texturas_pbr()

    # Serializar geometria compacta en sala.bin
    print("Exportando sala.bin...")
    blob = bytearray()

    def agrega_bloque(data_bytes):
        # Alinear a 4 bytes
        while len(blob) % 4 != 0:
            blob.append(0)
        off = len(blob)
        blob.extend(data_bytes)
        return off, len(data_bytes)

    manifest_meshes = {}
    for clave, obj, uv2 in [
        ("escenario", m_esc, "UVLightmap"),
        ("sala", m_sala, "UVLightmap"),
        ("emisivos", m_emis, "UVMap"),
        ("butaca", butaca_objs[0], "UVAO"),
    ]:
        # Para la butaca hero exportamos en espacio local (sin transform de la instancia 0)
        if clave == "butaca":
            tmp = bpy.data.objects.new("_ButacaLocal", obj.data)
            bpy.context.scene.collection.objects.link(tmp)
            vb, ib, vc, ic, isz = serializa_malla(tmp, uv2)
            bpy.data.objects.remove(tmp, do_unlink=True)
        else:
            vb, ib, vc, ic, isz = serializa_malla(obj, uv2)
        vo, vl = agrega_bloque(vb)
        io, il = agrega_bloque(ib)
        manifest_meshes[clave] = {
            "vOffset": vo, "vBytes": vl, "vCount": vc,
            "iOffset": io, "iBytes": il, "iCount": ic, "iStride": isz,
        }
        print(f"  Malla {clave:10s}: {vc:6d} verts, {ic//3:6d} tris ({(vl+il)/1024:.1f} KB)")

    # Instancias de las 447 butacas: 44 bytes c/u (pos 3f, rot 3f, gi6 18B, seed H)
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

    # Extraer luces principales para reflejos especulares dinamicos en WebGL2 (brillo que cambia al mover la cabeza!)
    focos_spec = []
    for o in bpy.data.objects:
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
        "materiales": MAT_IDS,
    }
    json_path = os.path.join(WEB_DIR, "sala.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    # Reporte de pesos totales PC vs Movil
    def suma_dir(d):
        return sum(os.path.getsize(os.path.join(d, fn)) for fn in os.listdir(d) if os.path.isfile(os.path.join(d, fn)))

    b_base = os.path.getsize(bin_path) + os.path.getsize(json_path)
    b_pc = b_base + suma_dir(PC_DIR)
    b_mob = b_base + suma_dir(MOB_DIR)
    print(f"\n=== EXPORTACION COMPLETA en {time.perf_counter()-t_total:.1f}s ===")
    print(f"sala.bin + sala.json : {b_base/1024/1024:.2f} MB")
    print(f"Total PC             : {b_pc/1024/1024:.2f} MB (tope 6.00 MB)")
    print(f"Total Movil (50%)    : {b_mob/1024/1024:.2f} MB (tope 3.00 MB)")


if __name__ == "__main__":
    main()
