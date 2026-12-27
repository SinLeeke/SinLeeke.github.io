"""
Butacas realistas de teatro clasico para La Divine:
- Respaldo curvo anatomico con marco perimetral de nogal veteado, panel trasero tapizado con costura
  hundida (evitando la placa lisa plastica), frente con 3 canales acolchados y ribete perimetral.
- Cojin ergonomico con costuras laterales y arrugas sutiles; variante con asiento plegado hacia arriba
  mostrando la contratapa acustica de madera y los herrajes laterales.
- Apoyabrazos de nogal esculpidos con voluta frontal y desgaste de uso, paneles laterales con moldura
  rehundida, patas de hierro fundido con platina y pernos anclados al piso.
- Plaquitas ovaladas con el numero real en blanco (1..30) en cada una de las 447 butacas.
- Generacion de mapa de normales/rugosidad dedicado (costuras, canales, pelo direccional del terciopelo
  y desgaste) desde geometria/relieve de alta resolucion.
"""

import os
import math
import random
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, sobel
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

from mat_teatro import BASE_DIR, TEX_DIR, to_bl, link_obj, proyecta_uv_caja


def asegura_textura_butaca_detalle():
    """
    Genera (si no existe o se actualiza) el mapa de normales + rugosidad de alta definicion
    para el tapizado de la butaca (costuras dobles, canales acolchados, arrugas de compresion
    de espuma y direccion del pelo del terciopelo), combinando velour_velvet CC0 con relieve
    de tapiceria de alta densidad.
    """
    out_dir = os.path.join(TEX_DIR, "butaca_tapiz")
    os.makedirs(out_dir, exist_ok=True)
    ruta_n = os.path.join(out_dir, "butaca_tapiz_nor_gl.jpg")
    ruta_r = os.path.join(out_dir, "butaca_tapiz_Rough.jpg")

    N = 1024
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N

    # Cargar micro-relieve real escaneado de velour_velvet CC0
    vel_r_path = os.path.join(TEX_DIR, "velour_velvet", "velour_velvet_Rough.jpg")
    if os.path.isfile(vel_r_path):
        vel = np.asarray(Image.open(vel_r_path).convert("L").resize((N, N), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    else:
        vel = np.full((N, N), 0.5, dtype=np.float32)

    # 1. Tres canales verticales acolchados suaves + costura doble con pespunte
    # (mapeado en UV [0..1]x[0..1] sobre el frente/respaldo y asiento)
    h = np.zeros((N, N), dtype=np.float32)
    for seam_x in (0.08, 0.36, 0.64, 0.92):
        d = np.abs(xx - seam_x)
        # Hendidura de costura de tapiceria
        groove = np.exp(-((d / 0.014) ** 2))
        # Pespunte fino a ambos lados de la costura
        stitch = 0.22 * np.exp(-(((d - 0.016) / 0.004) ** 2)) * (0.5 + 0.5 * np.sin(yy * 2.0 * np.pi * 68.0))
        h -= 0.42 * groove
        h += stitch

    # Costura perimetral superior e inferior
    for seam_y in (0.07, 0.93):
        dy = np.abs(yy - seam_y)
        h -= 0.38 * np.exp(-((dy / 0.015) ** 2))

    # Abombado suave ("pillow puff") entre costuras
    puff_x = np.sin(np.clip((xx - 0.08) / 0.84, 0.0, 1.0) * 3.0 * np.pi) ** 2
    puff_y = np.maximum(0.0, np.sin(np.clip((yy - 0.07) / 0.86, 0.0, 1.0) * np.pi)) ** 0.7
    h += 0.32 * puff_x * puff_y

    # Arrugas diagonales muy sutiles de uso en la espuma cerca de las costuras
    wrinkle1 = np.sin((xx * 18.0 + yy * 7.0) * np.pi) * np.exp(-(((yy - 0.32) / 0.14) ** 2))
    wrinkle2 = np.sin((xx * 15.0 - yy * 9.0 + 0.7) * np.pi) * np.exp(-(((yy - 0.68) / 0.16) ** 2))
    h += 0.055 * (wrinkle1 + wrinkle2) * (1.0 - puff_x * 0.5)

    # Pelo direccional peinado del terciopelo + micro-fibra CC0
    nap = 0.08 * (vel - 0.5) + 0.025 * np.sin(yy * 2.0 * np.pi * 95.0 + vel * 4.0)
    h_tot = gaussian_filter(h, sigma=1.4, mode='wrap') + nap

    gx = sobel(h_tot, axis=1, mode='wrap') / 8.0
    gy = sobel(h_tot, axis=0, mode='wrap') / 8.0
    strength = 4.5
    nx, ny, nz = -gx * strength, gy * strength, np.ones_like(h_tot)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    nor_rgb = np.stack([(nx / norm * 0.5 + 0.5) * 255.0, (ny / norm * 0.5 + 0.5) * 255.0, (nz / norm * 0.5 + 0.5) * 255.0], axis=-1)
    Image.fromarray(np.clip(nor_rgb + 0.5, 0, 255).astype(np.uint8)).save(ruta_n, quality=90)

    # Rugosidad: costuras oscuras/mates (0.96), zonas rozadas en el centro del respaldo/asiento (0.72..0.88)
    wear_center = np.exp(-(((xx - 0.5) / 0.28) ** 2 + ((yy - 0.52) / 0.30) ** 2))
    rough = np.clip(0.88 - 0.16 * wear_center + 0.14 * (vel - 0.5) - 0.10 * h, 0.62, 0.98)
    Image.fromarray(np.clip(rough * 255.0 + 0.5, 0, 255).astype(np.uint8), mode="L").save(ruta_r, quality=88)


def _construye_malla_butaca_variante(nombre_mesh, mats, asiento_levantado=False, reclinacion_extra=0.0, hundimiento=1.0):
    """
    Construye una malla detallada (~1080-1180 tris) con bordes redondeados reales, costuras fisicas,
    trasera tapizada enmarcada en nogal (adios a la placa lisa plastica!), apoyabrazos con voluta,
    costados moldurados y patas de hierro fundido ancladas al suelo.
    """
    partes = []

    def agrega_bm(sbm, mat_idx, uv_mode="box", uv_scale=1.8):
        uv_l = sbm.loops.layers.uv.get("UVMap") or sbm.loops.layers.uv.new("UVMap")
        if uv_mode == "cushion_z":
            # Proyeccion frontal XZ [0..1] para que las 3 costuras/canales de butaca_tapiz caigan exactas!
            xs = [v.co.x for v in sbm.verts]
            zs = [v.co.z for v in sbm.verts]
            xmin, xmax = min(xs), max(xs)
            zmin, zmax = min(zs), max(zs)
            dx = max(1e-4, xmax - xmin)
            dz = max(1e-4, zmax - zmin)
            for f in sbm.faces:
                f.material_index = mat_idx
                f.smooth = True
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_l].uv = ((co.x - xmin) / dx, (co.z - zmin) / dz)
        elif uv_mode == "cushion_y":
            xs = [v.co.x for v in sbm.verts]
            ys = [v.co.y for v in sbm.verts]
            xmin, xmax = min(xs), max(xs)
            ymin, ymax = min(ys), max(ys)
            dx = max(1e-4, xmax - xmin)
            dy = max(1e-4, ymax - ymin)
            for f in sbm.faces:
                f.material_index = mat_idx
                f.smooth = True
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_l].uv = ((co.x - xmin) / dx, (co.y - ymin) / dy)
        else:
            for f in sbm.faces:
                f.material_index = mat_idx
                f.smooth = True
                n = f.normal
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                for loop in f.loops:
                    co = loop.vert.co
                    if az >= ax and az >= ay:
                        loop[uv_l].uv = (co.x * uv_scale, co.y * uv_scale)
                    elif ax >= ay and ax >= az:
                        loop[uv_l].uv = (co.y * uv_scale, co.z * uv_scale)
                    else:
                        loop[uv_l].uv = (co.x * uv_scale, co.z * uv_scale)
        partes.append(sbm)

    ang_resp = math.radians(-11.0 + reclinacion_extra)
    mat_resp = Matrix.Translation((0.0, -0.175, 0.685)) @ Euler((ang_resp, 0.0, 0.0), 'XYZ').to_matrix().to_4x4()

    # 1. RESPALDO ACOLCHADO CON BORDES REDONDEADOS VERDADEROS Y 3 CANALES HUNDIDOS + PANEL TRASERO TAPIZADO
    # Usamos una rejilla cerrada de 12 x 10 x 4 para esculpir frente acolchado, bordes redondeados y trasera con rebaje!
    sbm = bmesh.new()
    bmesh.ops.create_cube(sbm, size=1.0)
    bmesh.ops.subdivide_edges(sbm, edges=list(sbm.edges), cuts=2, use_grid_fill=True)
    W_r, D_r, H_r = 0.435, 0.092, 0.62
    for v in sbm.verts:
        nx0, ny0, nz0 = v.co.x * 2.0, v.co.y * 2.0, v.co.z * 2.0  # en [-1..1]
        # Esferificar ligeramente las esquinas del cubo subdividido para bordes redondeados suaves reales!
        rx = nx0 * math.sqrt(max(0.0, 1.0 - 0.14 * ny0 * ny0 - 0.10 * nz0 * nz0))
        ry = ny0 * math.sqrt(max(0.0, 1.0 - 0.18 * nx0 * nx0 - 0.18 * nz0 * nz0))
        rz = nz0 * math.sqrt(max(0.0, 1.0 - 0.12 * nx0 * nx0 - 0.14 * ny0 * ny0))

        # Estrechar ligeramente abajo y coronar en arco clasico arriba
        t_up = (rz + 1.0) * 0.5
        taper = 0.93 + 0.09 * math.sin(t_up * math.pi * 0.85)
        x = rx * (W_r * 0.5) * taper
        z = rz * (H_r * 0.5)
        if rz > 0.0:
            z += 0.045 * (1.0 - rx * rx) * (rz ** 1.4)  # hombro curvo tipo opera

        y = ry * (D_r * 0.5)
        # En la cara delantera (ny0 > 0, hacia el escenario +Y): soporte lumbar + 3 canales acolchados!
        if ny0 > 0.2:
            lumbar = 0.018 * math.exp(-(((rz + 0.25) / 0.45) ** 2)) * (1.0 - 0.5 * rx * rx)
            # 3 canales verticales (2 costuras intermedias en rx = +-0.33)
            seams = math.exp(-(((abs(rx) - 0.34) / 0.09) ** 2))
            channel_puff = 0.014 * (1.0 - 0.75 * seams) * (1.0 - rx * rx * 0.6) * (1.0 - rz * rz * 0.6) * hundimiento
            y += lumbar + channel_puff
        # En la cara trasera (ny0 < -0.2, lo que se ve desde las filas de atras!):
        # Abombamiento suave de tapiz tensado con ligera curva concava anatomica horizontal
        elif ny0 < -0.2:
            y -= 0.010 * (1.0 - 0.7 * rx * rx) * (1.0 - 0.7 * rz * rz)

        # Curvatura envolvente horizontal (abraza la espalda)
        y += 0.036 * (rx * rx)
        v.co = Vector((x, y, z))

    agrega_bm(sbm, 0, uv_mode="cushion_z")  # mat 0 = butaca_tela (con costuras/canales!)
    bmesh.ops.transform(sbm, matrix=mat_resp, verts=sbm.verts)

    # Dos costuras/vivos verticales hundidos en el frente del respaldo (marcan 3 canales con sombra propia al mirar 180°!)
    for s_ch in (-1, 1):
        bm_ch = bmesh.new()
        bmesh.ops.create_cube(bm_ch, size=1.0)
        bmesh.ops.scale(bm_ch, vec=(0.011, 0.014, 0.46), verts=bm_ch.verts)
        for v in bm_ch.verts:
            v.co.x += s_ch * 0.074
            v.co.y += 0.048 + 0.008 * (1.0 - (v.co.z / 0.23) ** 2)
            v.co.z -= 0.01
        bmesh.ops.transform(bm_ch, matrix=mat_resp, verts=bm_ch.verts)
        agrega_bm(bm_ch, 0, uv_mode="box", uv_scale=3.0)

    # 2. MARCO PERIMETRAL Y CORONACION ESCULPIDA DE NOGAL ("CREST RAIL") ALREDEDOR DEL RESPALDO
    # En lugar de una tabla solida que tapa toda la espalda, es un arco perimetral moldurado de madera noble
    # con veta variada que deja ver el centro trasero tapizado en terciopelo!
    bm_frame = bmesh.new()
    n_arch = 11
    arch_pts = []
    # Sube desde z=-0.28 por el costado izquierdo, recorre la cresta curva superior hasta z=+0.34 y baja por el derecho
    for k in range(n_arch + 1):
        u = k / n_arch  # 0..1
        if u < 0.22:
            t = u / 0.22
            px = -0.228 * (0.94 + 0.08 * t)
            pz = -0.28 + t * 0.50
        elif u > 0.78:
            t = (1.0 - u) / 0.22
            px = 0.228 * (0.94 + 0.08 * t)
            pz = -0.28 + t * 0.50
        else:
            tu = (u - 0.22) / 0.56  # 0..1 en el arco superior
            px = -0.246 + 0.492 * tu
            arc = math.sin(tu * math.pi)
            pz = 0.22 + 0.135 * (arc ** 0.82)
        py = 0.036 * ((px / 0.23) ** 2) - 0.014
        arch_pts.append((px, py, pz, u))

    # Seccion redondeada de ebanisteria mas ancha en la coronacion superior (para la plaquita del numero!)
    rings_f = []
    n_sec_f = 5
    for (px, py, pz, u) in arch_pts:
        is_top = math.sin(max(0.0, min(1.0, (u - 0.15) / 0.70)) * math.pi)
        w_sec = 0.024 + 0.018 * is_top   # radio en X/Z
        d_sec = 0.026 + 0.008 * is_top   # radio en Y
        ring = []
        for s in range(n_sec_f):
            th = s * 2.0 * math.pi / n_sec_f
            dir_x = px / (math.hypot(px, max(0.05, pz + 0.1)) + 1e-5)
            dir_z = max(-0.2, pz) / (math.hypot(px, max(0.05, pz + 0.1)) + 1e-5)
            off_out = w_sec * math.cos(th)
            off_y = d_sec * math.sin(th) - 0.018
            ring.append(bm_frame.verts.new((px + dir_x * off_out, py + off_y, pz + dir_z * off_out)))
        rings_f.append(ring)
    for k in range(len(rings_f) - 1):
        for s in range(n_sec_f):
            sn = (s + 1) % n_sec_f
            bm_frame.faces.new((rings_f[k][s], rings_f[k + 1][s], rings_f[k + 1][sn], rings_f[k][sn]))
    # Travesano inferior trasero de nogal bajo el tapiz del respaldo
    bm_bot = bmesh.new()
    bmesh.ops.create_cube(bm_bot, size=1.0)
    bmesh.ops.scale(bm_bot, vec=(0.43, 0.032, 0.055), verts=bm_bot.verts)
    bmesh.ops.bevel(bm_bot, geom=list(bm_bot.edges), offset=0.010, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.translate(bm_bot, vec=(0.0, -0.026, -0.275), verts=bm_bot.verts)
    for v in bm_bot.verts:
        v.co.y += 0.034 * ((v.co.x / 0.22) ** 2)

    bmesh.ops.transform(bm_frame, matrix=mat_resp, verts=bm_frame.verts)
    bmesh.ops.transform(bm_bot, matrix=mat_resp, verts=bm_bot.verts)
    agrega_bm(bm_frame, 1, uv_mode="box", uv_scale=2.1)  # mat 1 = madera
    agrega_bm(bm_bot, 1, uv_mode="box", uv_scale=2.1)

    # Ribete / cordon dorado-bronce fino que enmarca el panel trasero tapizado (detalle de sastreria!)
    bm_rib = bmesh.new()
    rings_rib = []
    for (px, py, pz, u) in arch_pts[1:-1]:
        px_i, pz_i = px * 0.86, pz * 0.87 - 0.012
        py_i = 0.036 * ((px_i / 0.23) ** 2) - 0.046
        ring = [bm_rib.verts.new((px_i + 0.006 * math.cos(s * 2.0 * math.pi / 3.0), py_i + 0.006 * math.sin(s * 2.0 * math.pi / 3.0), pz_i)) for s in range(3)]
        rings_rib.append(ring)
    for k in range(len(rings_rib) - 1):
        for s in range(3):
            sn = (s + 1) % 3
            bm_rib.faces.new((rings_rib[k][s], rings_rib[k + 1][s], rings_rib[k + 1][sn], rings_rib[k][sn]))
    bmesh.ops.transform(bm_rib, matrix=mat_resp, verts=bm_rib.verts)
    agrega_bm(bm_rib, 3, uv_mode="box", uv_scale=3.0)  # mat 3 = bronce

    # 3. COJIN DEL ASIENTO (abajo ergonomico O plegado hacia arriba a 68 grados mostrando madera inferior!)
    bm_seat = bmesh.new()
    bmesh.ops.create_cube(bm_seat, size=1.0)
    bmesh.ops.subdivide_edges(bm_seat, edges=list(bm_seat.edges), cuts=1, use_grid_fill=True)
    Ws, Ds, Hs = 0.435, 0.425, 0.105
    for v in bm_seat.verts:
        nx0, ny0, nz0 = v.co.x * 2.0, v.co.y * 2.0, v.co.z * 2.0
        rx = nx0 * math.sqrt(max(0.0, 1.0 - 0.16 * ny0 * ny0 - 0.16 * nz0 * nz0))
        ry = ny0 * math.sqrt(max(0.0, 1.0 - 0.16 * nx0 * nx0 - 0.16 * nz0 * nz0))
        rz = nz0 * math.sqrt(max(0.0, 1.0 - 0.18 * nx0 * nx0 - 0.18 * ny0 * ny0))
        x = rx * (Ws * 0.5)
        y = ry * (Ds * 0.5)
        z = rz * (Hs * 0.5)
        if nz0 > 0.2:
            # Corona acolchada con ligera huella anatomica central y cascada frontal ("waterfall front")
            dome = 0.018 * (1.0 - 0.65 * rx * rx) * (1.0 - 0.65 * ry * ry)
            sit_dip = -0.010 * hundimiento * math.exp(-(rx * rx * 2.2 + (ry + 0.15) ** 2 * 2.5))
            z += dome + sit_dip
        v.co = Vector((x, y, z))

    # Contratapa inferior de madera bajo el asiento (se ve protagonica cuando el asiento esta levantado!)
    bm_under = bmesh.new()
    bmesh.ops.create_cube(bm_under, size=1.0)
    bmesh.ops.scale(bm_under, vec=(0.42, 0.39, 0.024), verts=bm_under.verts)
    bmesh.ops.translate(bm_under, vec=(0.0, 0.0, -0.056), verts=bm_under.verts)

    agrega_bm(bm_seat, 0, uv_mode="cushion_y")
    agrega_bm(bm_under, 1, uv_mode="box", uv_scale=2.0)

    if asiento_levantado:
        # Pivote trasero en (0, -0.10, 0.40), abatido +68 grados hacia el respaldo!
        piv = Matrix.Translation((0.0, -0.09, 0.42)) @ Euler((math.radians(-68.0), 0.0, 0.0), 'XYZ').to_matrix().to_4x4() @ Matrix.Translation((0.0, 0.12, 0.0))
    else:
        piv = Matrix.Translation((0.0, 0.045, 0.415)) @ Euler((math.radians(-4.5), 0.0, 0.0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm_seat, matrix=piv, verts=bm_seat.verts)
    bmesh.ops.transform(bm_under, matrix=piv, verts=bm_under.verts)

    # 4. COSTADOS ("STANDARDS"), APOYABRAZOS CON VOLUTA ESCULPIDA, HERRAJES DE BRONCE Y PATAS ANCLADAS
    for s in (-1, 1):
        # Apoyabrazos de nogal con barrido suave de 5 tramos y voluta frontal redondeada
        bm_arm = bmesh.new()
        rings_arm = []
        n_arm_len, n_arm_sec = 5, 6
        for ka in range(n_arm_len + 1):
            ny0 = -1.0 + 2.0 * (ka / n_arm_len)
            y_a = 0.025 + ny0 * 0.225
            scroll = -0.022 * max(0.0, (ny0 - 0.55) / 0.45) ** 2
            arch_arm = 0.010 * math.sin((ny0 + 1.0) * 0.5 * math.pi)
            widen_tip = 1.0 + 0.22 * max(0.0, (ny0 - 0.5) / 0.5)
            ring_a = []
            for sa in range(n_arm_sec):
                tha = sa * 2.0 * math.pi / n_arm_sec
                xa = s * 0.246 + math.cos(tha) * 0.030 * widen_tip
                za = 0.605 + math.sin(tha) * 0.022 + arch_arm + scroll
                ring_a.append(bm_arm.verts.new((xa, y_a, za)))
            rings_arm.append(ring_a)
        for ka in range(n_arm_len):
            for sa in range(n_arm_sec):
                san = (sa + 1) % n_arm_sec
                bm_arm.faces.new((rings_arm[ka][sa], rings_arm[ka + 1][sa], rings_arm[ka + 1][san], rings_arm[ka][san]))
        bm_arm.faces.new(list(reversed(rings_arm[0])))
        bm_arm.faces.new(rings_arm[-1])
        agrega_bm(bm_arm, 1, uv_mode="box", uv_scale=2.2)

        # Panel lateral de madera con moldura cajeada
        bm_side = bmesh.new()
        bmesh.ops.create_cube(bm_side, size=1.0)
        bmesh.ops.scale(bm_side, vec=(0.036, 0.34, 0.42), verts=bm_side.verts)
        bmesh.ops.bevel(bm_side, geom=list(bm_side.edges), offset=0.009, segments=1, affect='EDGES', clamp_overlap=True)
        bmesh.ops.translate(bm_side, vec=(s * 0.246, 0.015, 0.375), verts=bm_side.verts)
        agrega_bm(bm_side, 1, uv_mode="box", uv_scale=1.9)

        # Herraje pivote de bronce del mecanismo abatible
        bm_piv = bmesh.new()
        bmesh.ops.create_cone(bm_piv, cap_ends=True, cap_tris=True, segments=7, radius1=0.022, radius2=0.022, depth=0.052)
        bmesh.ops.rotate(bm_piv, matrix=Euler((0.0, math.pi / 2.0, 0.0)).to_matrix(), verts=bm_piv.verts)
        bmesh.ops.translate(bm_piv, vec=(s * 0.236, -0.06, 0.395), verts=bm_piv.verts)
        agrega_bm(bm_piv, 3, uv_mode="box", uv_scale=3.0)

        # Patas delantera y trasera de hierro fundido negro + platina atornillada al piso (z = 0.0)
        for y_leg, inc_leg in ((-0.12, -0.08), (0.14, 0.08)):
            bm_leg = bmesh.new()
            bmesh.ops.create_cube(bm_leg, size=1.0)
            bmesh.ops.scale(bm_leg, vec=(0.028, 0.048, 0.20), verts=bm_leg.verts)
            bmesh.ops.rotate(bm_leg, matrix=Euler((inc_leg, 0.0, 0.0)).to_matrix(), verts=bm_leg.verts)
            bmesh.ops.translate(bm_leg, vec=(s * 0.246, y_leg, 0.10), verts=bm_leg.verts)
            agrega_bm(bm_leg, 2, uv_mode="box", uv_scale=2.0)  # mat 2 = metal_negro

        # Zapata / platina de anclaje al suelo
        bm_foot = bmesh.new()
        bmesh.ops.create_cube(bm_foot, size=1.0)
        bmesh.ops.scale(bm_foot, vec=(0.058, 0.36, 0.018), verts=bm_foot.verts)
        bmesh.ops.translate(bm_foot, vec=(s * 0.246, 0.01, 0.009), verts=bm_foot.verts)
        agrega_bm(bm_foot, 2, uv_mode="box", uv_scale=2.0)

    # Ensamblar partes en una sola malla limpia
    final_bm = bmesh.new()
    for pbm in partes:
        tmp = bpy.data.meshes.new("_tmp_seat_part")
        pbm.to_mesh(tmp)
        pbm.free()
        final_bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)

    bmesh.ops.recalc_face_normals(final_bm, faces=final_bm.faces[:])
    mesh = bpy.data.meshes.new(nombre_mesh)
    final_bm.to_mesh(mesh)
    final_bm.free()

    mesh.materials.append(mats["butaca_tela"])  # 0
    mesh.materials.append(mats["madera"])       # 1
    mesh.materials.append(mats["metal_negro"])  # 2
    mesh.materials.append(mats["bronce"])       # 3
    return mesh


def crea_malla_butaca_lod(mats):
    """Version simple (~340 tris) para butacas lejanas (> 9 m), misma silueta y materiales."""
    bm = bmesh.new()
    partes_cfg = [
        # Respaldo tela + marco madera sup + cojin + costados
        ((0.0, -0.175, 0.69), (0.43, 0.088, 0.61), (-11.0, 0, 0), 0.025, 0),
        ((0.0, -0.20, 0.99),  (0.45, 0.052, 0.07), (-11.0, 0, 0), 0.015, 1),
        ((0.0, 0.045, 0.415), (0.43, 0.41, 0.10),  (-4.5, 0, 0),  0.022, 0),
        ((-0.246, 0.02, 0.31), (0.042, 0.38, 0.60), (0, 0, 0),    0.010, 1),
        ((0.246, 0.02, 0.31),  (0.042, 0.38, 0.60), (0, 0, 0),    0.010, 1),
    ]
    for centro, tam, rot_d, bev, m_idx in partes_cfg:
        sbm = bmesh.new()
        bmesh.ops.create_cube(sbm, size=1.0)
        bmesh.ops.scale(sbm, vec=tam, verts=sbm.verts)
        bmesh.ops.bevel(sbm, geom=list(sbm.edges), offset=bev, segments=1, affect='EDGES', clamp_overlap=True)
        xf = Matrix.Translation(centro) @ Euler([math.radians(a) for a in rot_d], 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(sbm, matrix=xf, verts=sbm.verts)
        for f in sbm.faces:
            f.material_index = m_idx
            f.smooth = True
        tmp = bpy.data.meshes.new("_tmp_lod")
        sbm.to_mesh(tmp)
        sbm.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    mesh = bpy.data.meshes.new("ButacaLodMesh")
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=2.0)
    mesh.materials.append(mats["butaca_tela"])
    mesh.materials.append(mats["madera"])
    mesh.materials.append(mats["metal_negro"])
    mesh.materials.append(mats["bronce"])
    return mesh


def crea_butacas_y_numeros(BUTACAS, mats, col_but, col_arq):
    """
    Instancia las 447 butacas EXACTAMENTE en las posiciones de divine_datos.json,
    repartiendo 3 versiones reales (estandar, usada/reclinada y con el asiento levantado)
    y colocando la plaquita ovalada con el numero exacto (1..30) en cada respaldo!
    """
    asegura_textura_butaca_detalle()
    # Conectar el mapa dedicado de costuras/canales/terciopelo al material butaca_tela
    mat_bt = mats["butaca_tela"]
    nt = mat_bt.node_tree
    img_bn = bpy.data.images.load(os.path.join(TEX_DIR, "butaca_tapiz", "butaca_tapiz_nor_gl.jpg"), check_existing=True)
    img_bn.colorspace_settings.name = 'Non-Color'
    img_br = bpy.data.images.load(os.path.join(TEX_DIR, "butaca_tapiz", "butaca_tapiz_Rough.jpg"), check_existing=True)
    img_br.colorspace_settings.name = 'Non-Color'
    for n in nt.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            if "nor_gl" in n.image.name:
                n.image = img_bn
            elif "Rough" in n.image.name:
                n.image = img_br
        elif n.type == 'MAPPING':
            n.inputs['Scale'].default_value = (1.0, 1.0, 1.0)
        elif n.type == 'NORMAL_MAP':
            n.inputs['Strength'].default_value = 0.95

    m_std = _construye_malla_butaca_variante("ButacaHeroMesh", mats, asiento_levantado=False, reclinacion_extra=0.0, hundimiento=1.0)
    m_var = _construye_malla_butaca_variante("ButacaVarMesh", mats, asiento_levantado=False, reclinacion_extra=-2.2, hundimiento=1.35)
    m_up = _construye_malla_butaca_variante("ButacaUpMesh", mats, asiento_levantado=True, reclinacion_extra=0.8, hundimiento=0.7)
    m_lod = crea_malla_butaca_lod(mats)
    # Guardar referencia a m_lod para el exportador usando fake user
    m_lod.use_fake_user = True

    rng = random.Random(1933)
    # Malla unica unificada para las 447 plaquitas numeradas en blanco (solo 447 quads = 894 tris!)
    bm_placas = bmesh.new()
    uv_pl = bm_placas.loops.layers.uv.new("UVMap")
    COLS_A, ROWS_A = 6, 5

    for idx, b in enumerate(BUTACAS):
        x, y, z = b["p"]
        loc = to_bl(x, y, z)
        # Elegir variante realista sin tocar las 6 butacas del preset de camara principal para comparacion estable
        r_pick = rng.random()
        if idx not in (0, 21, 71, 103, 130, 192, 329, 372) and r_pick < 0.16:
            mesh_use = m_up
            variant_tag = "butaca_levantada"
        elif r_pick < 0.44:
            mesh_use = m_var
            variant_tag = "butaca_var"
        else:
            mesh_use = m_std
            variant_tag = "butaca"

        obj = bpy.data.objects.new(f"Butaca_{idx:03d}_{b['zona']}_{b['fila']}{b['num']}", mesh_use)
        obj.location = loc
        if b["zona"] == "palco":
            dx = 0.0 - loc.x
            dy = 2.0 - loc.y
            yaw = math.atan2(-dx, dy) * 0.85 + rng.uniform(-0.022, 0.022)
        else:
            yaw = rng.uniform(-0.018, 0.018)
        rot_e = Euler((rng.uniform(-0.010, 0.010), rng.uniform(-0.008, 0.008), yaw), 'XYZ')
        obj.rotation_euler = rot_e
        obj["seat_index"] = idx
        obj["seat_variant"] = variant_tag
        col_but.objects.link(obj)

        # Agregar plaquita ovalada con el numero b["num"] (1..30) en AMBAS caras de la coronacion
        # superior del respaldo (trasera visible desde atras y delantera visible al girar 180 grados!)
        num_val = max(1, min(30, int(b["num"])))
        c_idx = (num_val - 1) % COLS_A
        r_idx = (num_val - 1) // COLS_A
        u0 = (c_idx + 0.10) / COLS_A
        u1 = (c_idx + 0.90) / COLS_A
        # En Pillow fila 0 esta arriba -> en Blender UV v=1 esta arriba!
        v1 = 1.0 - (r_idx + 0.20) / ROWS_A
        v0 = 1.0 - (r_idx + 0.80) / ROWS_A

        rec_extra = -2.2 if variant_tag == "butaca_var" else (0.8 if variant_tag == "butaca_levantada" else 0.0)
        mat_seat = Matrix.Translation(loc) @ rot_e.to_matrix().to_4x4()
        mat_crest = mat_seat @ Matrix.Translation((0.0, -0.175, 0.685)) @ Euler((math.radians(-11.0 + rec_extra), 0, 0), 'XYZ').to_matrix().to_4x4()

        pw, ph = 0.026, 0.017
        # Plaquita trasera (hacia -Y local, vista desde las filas posteriores) y delantera (+Y local, vista mirando hacia atras!)
        for side_y, flip_x in ((-0.068, 1.0), (0.026, -1.0)):
            p0 = mat_crest @ Vector((-pw * flip_x, side_y, 0.345 - ph))
            p1 = mat_crest @ Vector((pw * flip_x, side_y, 0.345 - ph))
            p2 = mat_crest @ Vector((pw * flip_x, side_y, 0.345 + ph))
            p3 = mat_crest @ Vector((-pw * flip_x, side_y, 0.345 + ph))
            f = bm_placas.faces.new((
                bm_placas.verts.new(p0),
                bm_placas.verts.new(p1),
                bm_placas.verts.new(p2),
                bm_placas.verts.new(p3),
            ))
            for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uv_pl].uv = uv

    mesh_pl = bpy.data.meshes.new("PlacasNumerosButacas")
    bm_placas.to_mesh(mesh_pl)
    bm_placas.free()
    obj_pl = bpy.data.objects.new("PlacasNumerosButacas", mesh_pl)
    obj_pl.data.materials.append(mats["numeros_placa"])
    link_obj(obj_pl, col_arq, "sala", lm_weight=1.2)
