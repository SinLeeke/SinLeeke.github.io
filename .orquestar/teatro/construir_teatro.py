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
import sys
import json
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from mat_teatro import (
    to_bl,
    link_obj,
    proyecta_uv_caja,
    crea_caja,
    crea_esfera,
    crea_cilindro,
    crea_cartela_relieve,
    crea_materiales as crea_materiales_v2,
)
from boca_y_telones import crea_boca_escenario, crea_telones_y_foro
from butacas_teatro import crea_butacas_y_numeros
from escenario_teatro import (
    crea_tablones_escenario,
    crea_proscenio_candilejas_y_escaleras,
    crea_parrilla_y_focos,
    crea_utileria_escala_escenario,
)
from arquitectura_360 import crea_muros_techo_arana_y_apliques_v4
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


def crea_pasamanos_tapizado(nombre, centro, largo, ancho_sec, alto_sec, eje_largo, mat, col, rot=(0, 0, 0), n_vanos=6, grupo="sala", lm_weight=1.6):
    """
    Construye un pasamanos mullido de terciopelo envejecido (no plastico liso):
    - Costuras transversales hundidas cada ~1.05 m (uniones reales de panos de tapiceria)
    - Zonas levemente aplastadas y deformadas en el centro de cada vano donde apoyan los codos
    - Perfil ovalado acolchado con pliegue/vivo inferior donde abraza la madera.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_seg = max(12, int(round(largo / 0.38)))
    n_ring = 7
    paso_costura = max(0.85, largo / max(2, n_vanos * 2))
    rings = []
    pos_list = []

    for i in range(n_seg + 1):
        u = i / n_seg
        pos_l = (u - 0.5) * largo
        pos_list.append(pos_l)
        # Costura hundida periodica
        fase_c = (pos_l / paso_costura) % 1.0
        dist_c = min(fase_c, 1.0 - fase_c)
        seam_pinch = 0.085 * math.exp(-((dist_c / 0.055) ** 2))
        # Zona aplastada suave por apoyo de codos en el centro de cada vano
        fase_v = (u * n_vanos) % 1.0
        elbow_flat = 0.065 * math.sin(fase_v * math.pi) ** 2 + 0.015 * math.sin(pos_l * 4.3)

        ring = []
        # Duplicamos el vertice de cierre del anillo en s==n_ring solo para UV continua sin desdoblar las 4 caras!
        for s in range(n_ring):
            th = s * 2.0 * math.pi / n_ring
            cs, sn = math.cos(th), math.sin(th)
            rw = (ancho_sec * 0.5) * (1.0 - seam_pinch + 0.04 * elbow_flat * (1.0 if sn > 0 else 0.0))
            rh = (alto_sec * 0.5) * (1.0 - seam_pinch - 0.12 * elbow_flat * max(0.0, sn))
            if sn < -0.3:
                rw *= 0.88
            if eje_largo == 'X':
                pt = (pos_l, rw * cs, rh * sn)
            else:
                pt = (rw * cs, pos_l, rh * sn)
            ring.append(bm.verts.new(pt))
        rings.append(ring)

    for i in range(n_seg):
        u0, u1 = pos_list[i] * 1.8, pos_list[i + 1] * 1.8
        for s in range(n_ring):
            sn = (s + 1) % n_ring
            v0 = abs(2.0 * (s / n_ring) - 1.0) * 0.9
            v1 = abs(2.0 * (sn / n_ring) - 1.0) * 0.9
            f = bm.faces.new((rings[i][s], rings[i + 1][s], rings[i + 1][sn], rings[i][sn]))
            for lp, uv_c in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                lp[uv_layer].uv = uv_c
    # Tapas en los dos extremos
    for cap_vs, u_cap in ((list(reversed(rings[0])), pos_list[0] * 1.8), (rings[-1], pos_list[-1] * 1.8)):
        fc = bm.faces.new(cap_vs)
        for k_l, lp in enumerate(fc.loops):
            lp[uv_layer].uv = (u_cap, abs(2.0 * (k_l / n_ring) - 1.0) * 0.9)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(nombre)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(nombre, mesh)
    obj.location = centro
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    return link_obj(obj, col, grupo, lm_weight=lm_weight)


def crea_panel_damasco_moldurado(nombre, centro, tam, mat_dam, mat_oro, col, rot=(0, 0, 0), eje_frente='Y', signo_frente=1.0, seed=0, grupo="sala", lm_weight=1.4):
    """Panel de damasco con desfase UV propio (anti-repeticion) y junquillo interior biselado dorado."""
    obj = crea_caja(nombre, centro, tam, mat_dam, col, rot=rot, grupo=grupo, uv_escala=0.95, lm_weight=lm_weight)
    # Desfasar UV de este panel para que ningun pano vecino tenga el mismo motivo centrado
    rng_p = random.Random(700 + seed)
    du, dv = rng_p.uniform(0.0, 1.0), rng_p.uniform(0.0, 1.0)
    uv_d = obj.data.uv_layers["UVMap"].data
    for k in range(len(uv_d)):
        uv_d[k].uv = (uv_d[k].uv.x + du, uv_d[k].uv.y + dv)
    return obj


def crea_pisos_y_balcones(BUTACAS, SALA, mats, col):
    """
    Gradas con tarima central de madera bajo las butacas y pasillos laterales de alfombra burdeos
    limpia (sin lineas negras ni doradas sueltas!), barandas con pasamanos de terciopelo con costuras,
    cartelas barrocas esculpidas en relieve 3D, y palcos laterales cerrados adelante (z_start=0.2)
    y atras (remate_palco hasta el muro lateral) en ambos niveles.
    """
    PISO = SALA["piso"]

    filas_centro = {}
    for b in BUTACAS:
        if b["zona"] != "palco":
            filas_centro.setdefault((b["zona"], b["fila"]), []).append(b)

    # PisoOrquesta termina justo antes de GradaAlfombra_vip_A (y = -3.47) y 3 mm mas bajo para evitar Z-fighting coplanar!
    crea_caja("PisoOrquesta", (0.0, -1.65, PISO - 0.153), (24.4, 3.70, 0.30), mats["alfombra"], col, grupo="sala", uv_escala=0.85)

    for idx_f, ((zona, fila), items) in enumerate(filas_centro.items()):
        y_h = items[0]["p"][1]
        z_d = items[0]["p"][2]
        y_bl = -z_d
        prof = 1.06  # solape limpio entre gradas para que nunca aparezcan rendijas negras en el piso!
        y_center = y_bl
        if fila == "F":
            # Pasillo transversal ancho entre VIP (fila E en -7.6, h=-0.02) y Platea (fila F en -9.7, h=+0.20)
            crea_caja("PasilloVIPPlatea", (0.0, -8.65, -0.02 - 0.45), (24.4, 1.85, 0.90), mats["alfombra"], col, bevel=0.008, seg_bevel=1, grupo="sala", uv_escala=0.85, lm_weight=1.2)
            # Peldano intermedio suave en el pasillo transversal (h = +0.09 m)
            crea_caja("PeldanoPasilloPlatea", (0.0, -9.05, 0.09 - 0.25), (24.4, 0.75, 0.50), mats["alfombra"], col, bevel=0.008, seg_bevel=1, grupo="sala", uv_escala=0.85, lm_weight=1.1)
        if fila == "L":
            prof = 1.55
            y_center = y_bl + 0.25
        elif fila == "R":
            prof = 1.55
            y_center = y_bl + 0.25
        elif fila == "T":
            prof = 2.75
            y_center = y_bl - 0.85

        espesor = 0.45 if zona in ("anfi", "galeria") else (y_h - PISO + 0.30)
        # Ancho exacto del bloque de butacas de esta fila (sin invadir los pasillos laterales con lineas sueltas!)
        xs_fila = [it["p"][0] for it in items]
        ancho_butacas = (max(xs_fila) - min(xs_fila)) + 0.68

        # 1. Peldano completo de alfombra burdeos limpia de pared a pared (con ligero bisel para no crear cantos negros!)
        crea_caja(
            f"GradaAlfombra_{zona}_{fila}", (0.0, y_center, y_h - espesor / 2.0),
            (24.4, prof, espesor), mats["alfombra"], col, bevel=0.008, seg_bevel=1, grupo="sala", uv_escala=0.85, lm_weight=1.1
        )
        # 2. Tarima de madera noble SOLO debajo del bloque de butacas + junquillo de bronce exacto al borde de la tarima!
        crea_caja(
            f"TarimaMadera_{zona}_{fila}", (0.0, y_center, y_h - 0.008),
            (ancho_butacas, prof - 0.04, 0.020), mats["madera"], col, bevel=0.004, seg_bevel=1, grupo="sala", uv_escala=0.95, lm_weight=1.2
        )
        crea_caja(
            f"CantoTarima_{zona}_{fila}", (0.0, y_bl + 0.44, y_h - 0.004),
            (ancho_butacas + 0.02, 0.018, 0.016), mats["bronce"], col, bevel=0.0, grupo="sala", lm_weight=0.9
        )
        # Pequeñas luces bajas calidas de cortesia de escalon en los dos costados de la tarima (visibles en penumbra!)
        if idx_f % 2 == 0:
            for s_st in (-1, 1):
                crea_caja(
                    f"LuzEscalon_{zona}_{fila}_{s_st}",
                    (s_st * (ancho_butacas * 0.5 + 0.012), y_bl + 0.22, y_h - 0.045),
                    (0.012, 0.08, 0.022), mats["candileja_luz"], col, grupo="emisivo"
                )

    # Sofitos / techos bajos casetonados bajo Anfiteatro y Galeria (con molduras para que al mirar atras o a 180° desde K1 se vea arquitectura real!)
    crea_caja("LosaAnfi", (0.0, -18.5, 2.35), (24.4, 6.4, 0.35), mats["madera"], col, rot=(math.radians(-13.5), 0, 0), grupo="sala", uv_escala=0.8)
    crea_caja("CornisaBajoAnfi", (0.0, -15.68, 1.56), (16.6, 0.28, 0.16), mats["oro"], col, bevel=0.015, grupo="sala", lm_weight=1.3)
    for k_ca in range(7):
        cx_a = -7.2 + k_ca * 2.4
        crea_caja(f"VigaSofitoAnfi_{k_ca}", (cx_a, -18.5, 2.16), (0.22, 6.2, 0.14), mats["oro"], col, rot=(math.radians(-13.5), 0, 0), bevel=0.01, grupo="sala")
    crea_caja("LosaGaleria", (0.0, -24.2, 5.10), (24.4, 5.2, 0.35), mats["madera"], col, rot=(math.radians(-12.5), 0, 0), grupo="sala", uv_escala=0.8)
    crea_caja("CornisaBajoGal", (0.0, -22.28, 4.30), (19.8, 0.28, 0.16), mats["oro"], col, bevel=0.015, grupo="sala", lm_weight=1.3)
    # Cierres traseros alineados debajo de las barandas (sin tapar los medallones del anfiteatro!)
    crea_caja("MuroFondoPlatea", (0.0, -15.78, 0.62), (24.4, 0.35, 2.25), mats["madera"], col, grupo="sala", uv_escala=0.8)
    crea_caja("MuroFondoAnfi", (0.0, -22.42, 3.65), (24.4, 0.35, 2.10), mats["madera"], col, grupo="sala", uv_escala=0.8)

    def crea_baranda_frontal(nombre, y_pos, z_piso, ancho, altura_topo, con_riel_bronce=False):
        z_top = z_piso + altura_topo
        h_frente = 1.15
        z_bot = z_top - h_frente
        z_mid_b = (z_bot + z_top) / 2.0
        crea_caja(f"{nombre}_Cuerpo", (0.0, y_pos, z_mid_b), (ancho, 0.24, h_frente), mats["madera"], col, bevel=0.01, grupo="sala", lm_weight=1.5)
        crea_pasamanos_tapizado(
            f"{nombre}_Terciopelo", (0.0, y_pos, z_top + 0.048), ancho + 0.04, 0.31, 0.115,
            'X', mats["pasamanos_tela"], col, n_vanos=10, grupo="sala", lm_weight=1.7
        )
        crea_caja(f"{nombre}_OroSup", (0.0, y_pos + 0.14, z_top - 0.05), (ancho + 0.02, 0.09, 0.09), mats["oro"], col, bevel=0.012, grupo="sala", lm_weight=1.5)
        crea_caja(f"{nombre}_OroInf", (0.0, y_pos + 0.14, z_bot + 0.05), (ancho + 0.02, 0.11, 0.10), mats["oro"], col, bevel=0.012, grupo="sala", lm_weight=1.5)
        n_bays = 10
        bw = ancho / n_bays
        for i in range(n_bays):
            bx = -ancho / 2.0 + (i + 0.5) * bw
            crea_panel_damasco_moldurado(
                f"{nombre}_Damasco_{i}", (bx, y_pos + 0.125, z_mid_b), (bw - 0.24, 0.03, h_frente - 0.26),
                mats["damasco"], mats["oro"], col, seed=i * 13, grupo="sala", lm_weight=1.5
            )
            # Marco interior dorado del panel
            crea_caja(f"{nombre}_MarcoSup_{i}", (bx, y_pos + 0.142, z_top - 0.14), (bw - 0.22, 0.025, 0.028), mats["oro"], col, bevel=0.0, grupo="sala")
            crea_caja(f"{nombre}_MarcoInf_{i}", (bx, y_pos + 0.142, z_bot + 0.14), (bw - 0.22, 0.025, 0.028), mats["oro"], col, bevel=0.0, grupo="sala")
            crea_caja(f"{nombre}_Pil_{i}", (bx - bw / 2.0, y_pos + 0.135, z_mid_b), (0.14, 0.06, h_frente - 0.14), mats["oro"], col, bevel=0.010, grupo="sala", lm_weight=1.4)
            # Cartela barroca en relieve 3D real mirando hacia el escenario (+Y -> rot Z = pi)
            crea_cartela_relieve(
                f"{nombre}_Medallon_{i}", (bx, y_pos + 0.145, z_mid_b),
                0.68, 0.46, 0.052, mats["medallon_oro"], col,
                rot=(0, 0, math.pi), res_u=10, res_v=10, horizontal=True, grupo="sala", lm_weight=1.6
            )
        crea_caja(f"{nombre}_PilFin", (ancho / 2.0, y_pos + 0.135, z_mid_b), (0.14, 0.06, h_frente - 0.14), mats["oro"], col, bevel=0.010, grupo="sala")
        if con_riel_bronce:
            z_rail = z_top + 0.24
            crea_caja(f"{nombre}_RielBronce", (0.0, y_pos, z_rail), (ancho, 0.032, 0.032), mats["bronce"], col, bevel=0.008, grupo="sala")
            for i in range(n_bays + 1):
                px = -ancho / 2.0 + i * bw
                crea_caja(f"{nombre}_PosteBronce_{i}", (px, y_pos, z_top + 0.14), (0.028, 0.028, 0.20), mats["bronce"], col, bevel=0.0, grupo="sala")

    crea_baranda_frontal("BarandaAnfi", -15.62, 2.72, 24.0, 0.64, con_riel_bronce=False)
    crea_baranda_frontal("BarandaGaleria", -22.25, 5.44, 24.0, 0.62, con_riel_bronce=True)

    # Palcos laterales (Nivel 1 real + Nivel 2 decorativo) cerrados adelante (z_start=0.2) y atras (remate_palco)!
    pend = 0.25 / 1.40
    ang_palco = math.atan(pend)

    def z_palco(z_div):
        return 2.40 + (z_div - 3.0) * pend

    def remate_palco(nombre, lado, y_fin, z_top, h):
        """La baranda dobla la esquina en la punta de atras y llega al muro lateral (x de 7.76 a 12.05), tapando el canto de la losa."""
        x_in, x_out = 7.76, 12.05
        cx, ancho, z_c = lado * (x_in + x_out) / 2.0, x_out - x_in, z_top - h / 2.0
        crea_caja(f"{nombre}Cuerpo_{lado}", (cx, y_fin, z_c), (ancho, 0.26, h), mats["madera"], col, bevel=0.01, grupo="sala", lm_weight=1.5)
        crea_pasamanos_tapizado(
            f"{nombre}Velvet_{lado}", (cx - lado * 0.02, y_fin, z_top + 0.05), ancho + 0.08, 0.32, 0.12,
            'X', mats["pasamanos_tela"], col, n_vanos=2, grupo="sala", lm_weight=1.6
        )
        crea_caja(f"{nombre}OroSup_{lado}", (cx, y_fin - 0.14, z_top - 0.05), (ancho + 0.04, 0.10, 0.09), mats["oro"], col, bevel=0.012, grupo="sala", lm_weight=1.4)
        crea_caja(f"{nombre}OroInf_{lado}", (cx, y_fin - 0.14, z_top - h + 0.05), (ancho + 0.04, 0.12, 0.11), mats["oro"], col, bevel=0.012, grupo="sala", lm_weight=1.4)
        # Esquinero vertical dorado en el quiebre (7.76, y_fin) para que la esquina quede solida y sin grieta!
        crea_caja(f"{nombre}EsquinaOro_{lado}", (lado * 7.76, y_fin - 0.02, z_c), (0.16, 0.26, h + 0.02), mats["oro"], col, bevel=0.014, grupo="sala", lm_weight=1.5)
        for k in range(2):
            xv = lado * (x_in + (k + 0.5) * ancho / 2.0)
            crea_panel_damasco_moldurado(
                f"{nombre}Damasco_{lado}_{k}", (xv, y_fin - 0.125, z_c), (ancho / 2.0 - 0.26, 0.04, h - 0.26),
                mats["damasco"], mats["oro"], col, seed=50 + k + (10 if lado > 0 else 0), grupo="sala", lm_weight=1.4
            )
            crea_caja(f"{nombre}Pilastra_{lado}_{k}", (lado * (x_in + 0.08 + k * ancho / 2.0), y_fin - 0.14, z_c), (0.16, 0.08, h - 0.10), mats["oro"], col, bevel=0.012, grupo="sala")
            # Cartela en relieve mirando hacia atras (-Y, hacia anfiteatro y galeria -> rot=(0,0,0))
            crea_cartela_relieve(
                f"{nombre}Medallon_{lado}_{k}", (xv, y_fin - 0.148, z_c),
                0.72, 0.48, 0.052, mats["medallon_oro"], col,
                rot=(0, 0, 0), res_u=10, res_v=10, horizontal=True, grupo="sala", lm_weight=1.5
            )

    for lado in (-1, 1):
        z_start, z_end = 0.2, 16.0  # adelante llega hasta el muro del escenario; atras lo cierra remate_palco
        z_mid = (z_start + z_end) / 2.0
        h_mid = z_palco(z_mid)
        largo = math.hypot(z_end - z_start, z_palco(z_end) - z_palco(z_start))
        crea_caja(f"PisoPalco_{lado}", (lado * 10.1, -z_mid, h_mid - 0.18), (4.4, largo, 0.36), mats["alfombra"], col, rot=(-ang_palco, 0, 0), grupo="sala", uv_escala=0.85)
        # Sofito casetonado bajo el palco (madera oscura + moldura dorada perimetral en vez de yeso gris plano!)
        crea_caja(f"TechoBajoPalco_{lado}", (lado * 10.1, -z_mid, h_mid - 0.42), (4.4, largo, 0.16), mats["madera"], col, rot=(-ang_palco, 0, 0), grupo="sala", uv_escala=0.85, lm_weight=1.3)
        crea_caja(f"CornisaSofitoPalco_{lado}", (lado * 8.02, -z_mid, h_mid - 0.51), (0.22, largo, 0.08), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.010, grupo="sala", lm_weight=1.3)

        h_bar = 1.15
        z_top_mid = h_mid + 0.72
        z_c_bar = z_top_mid - h_bar / 2.0
        crea_caja(f"BarandaPalcoCuerpo_{lado}", (lado * 7.88, -z_mid, z_c_bar), (0.24, largo, h_bar), mats["madera"], col, rot=(-ang_palco, 0, 0), bevel=0.01, grupo="sala", lm_weight=1.6)
        crea_pasamanos_tapizado(
            f"BarandaPalcoVelvet_{lado}", (lado * 7.88, -z_mid, z_top_mid + 0.05), largo + 0.04, 0.32, 0.12,
            'Y', mats["pasamanos_tela"], col, rot=(-ang_palco, 0, 0), n_vanos=7, grupo="sala", lm_weight=1.8
        )
        in_x = lado * 7.74
        crea_caja(f"BarandaPalcoOroSup_{lado}", (in_x, -z_mid, z_top_mid - 0.05), (0.10, largo, 0.09), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.012, grupo="sala", lm_weight=1.5)
        crea_caja(f"BarandaPalcoOroInf_{lado}", (in_x, -z_mid, z_top_mid - h_bar + 0.05), (0.12, largo, 0.11), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.012, grupo="sala", lm_weight=1.5)

        n_vanos = 7
        rot_cartela_p1 = (Euler((-ang_palco, 0, 0), 'XYZ').to_matrix() @ Euler((0, 0, math.pi / 2.0 if lado < 0 else -math.pi / 2.0), 'XYZ').to_matrix()).to_euler()
        for k in range(n_vanos):
            zv = z_start + (k + 0.5) * (z_end - z_start) / n_vanos
            hv = z_palco(zv) + 0.72 - h_bar / 2.0
            vano_l = largo / n_vanos
            crea_panel_damasco_moldurado(
                f"PalcoDamasco_{lado}_{k}", (lado * 7.76, -zv, hv), (0.04, vano_l - 0.24, h_bar - 0.26),
                mats["damasco"], mats["oro"], col, rot=(-ang_palco, 0, 0), seed=100 + k * 7 + (3 if lado > 0 else 0), grupo="sala", lm_weight=1.6
            )
            zp = z_start + k * (z_end - z_start) / n_vanos
            hp = z_palco(zp) + 0.72 - h_bar / 2.0
            crea_caja(f"PalcoPilastra_{lado}_{k}", (lado * 7.74, -zp, hp), (0.08, 0.16, h_bar - 0.10), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.012, grupo="sala", lm_weight=1.5)
            # Cartela barroca en relieve 3D real!
            crea_cartela_relieve(
                f"PalcoMedallon_{lado}_{k}", (lado * 7.735, -zv, hv),
                0.76, 0.48, 0.055, mats["medallon_oro"], col,
                rot=rot_cartela_p1, res_u=11, res_v=11, horizontal=True, grupo="sala", lm_weight=1.7
            )
            # Viga transversal de madera + marco dorado de caseton en el sofito debajo de cada pilastra!
            crea_caja(
                f"VigaSofitoPalco_{lado}_{k}", (lado * 10.0, -zp, hp - h_bar / 2.0 - 0.15),
                (4.1, 0.22, 0.12), mats["madera"], col, rot=(-ang_palco, 0, 0), bevel=0.0, grupo="sala", lm_weight=1.1
            )
            crea_caja(
                f"FileteSofitoPalco_{lado}_{k}", (lado * 10.0, -zp, hp - h_bar / 2.0 - 0.215),
                (3.9, 0.08, 0.03), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.0, grupo="sala", lm_weight=1.0
            )
            # Marco rectangular dorado rehundido en el centro de cada caseton del sofito + mensula curva junto a la baranda
            crea_caja(
                f"CasetonSofitoPalco_{lado}_{k}", (lado * 9.95, -zv, hv - h_bar / 2.0 - 0.16),
                (3.2, vano_l - 0.55, 0.04), mats["yeso"], col, rot=(-ang_palco, 0, 0), bevel=0.0, grupo="sala", lm_weight=1.1
            )
            crea_caja(
                f"MensulaPalco_{lado}_{k}", (lado * 8.15, -zp, hp - h_bar / 2.0 - 0.24),
                (0.55, 0.14, 0.22), mats["oro"], col, rot=(-ang_palco, 0, 0), bevel=0.018, grupo="sala", lm_weight=1.2
            )

        remate_palco("RematePalco", lado, -z_end, z_palco(z_end) + 0.72, h_bar + 0.35)

        # Nivel 2 de palcos superiores: largo propio que llega exacto al muro del escenario sin atravesarlo, y remate trasero completo!
        h_n2 = 6.35
        largo_2 = largo
        z_fin_2 = z_mid + largo_2 / 2.0 * math.cos(ang_palco * 0.5)
        remate_palco("RematePalco2", lado, -z_fin_2, h_n2 + 0.80 + (z_fin_2 - z_mid) * pend * 0.5, 1.45)

        crea_caja(f"PisoPalco2_{lado}", (lado * 10.1, -z_mid, h_n2 - 0.15), (4.4, largo_2, 0.30), mats["alfombra"], col, rot=(-ang_palco * 0.5, 0, 0), grupo="sala")
        crea_caja(f"TechoBajoPalco2_{lado}", (lado * 10.1, -z_mid, h_n2 - 0.36), (4.4, largo_2, 0.14), mats["madera"], col, rot=(-ang_palco * 0.5, 0, 0), grupo="sala", lm_weight=1.2)
        crea_caja(f"CornisaSofitoPalco2_{lado}", (lado * 8.10, -z_mid, h_n2 - 0.44), (0.20, largo_2, 0.08), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.01, grupo="sala")
        crea_caja(f"BarandaPalco2Cuerpo_{lado}", (lado * 7.98, -z_mid, h_n2 + 0.20), (0.24, largo_2, 1.15), mats["madera"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.01, grupo="sala", lm_weight=1.4)
        crea_pasamanos_tapizado(
            f"BarandaPalco2Velvet_{lado}", (lado * 7.98, -z_mid, h_n2 + 0.80), largo_2 + 0.04, 0.30, 0.11,
            'Y', mats["pasamanos_tela"], col, rot=(-ang_palco * 0.5, 0, 0), n_vanos=7, grupo="sala", lm_weight=1.5
        )
        crea_caja(f"BarandaPalco2OroSup_{lado}", (lado * 7.84, -z_mid, h_n2 + 0.72), (0.10, largo_2, 0.09), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.012, grupo="sala", lm_weight=1.4)
        crea_caja(f"BarandaPalco2OroInf_{lado}", (lado * 7.84, -z_mid, h_n2 - 0.32), (0.12, largo_2, 0.11), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.012, grupo="sala", lm_weight=1.4)

        rot_cartela_p2 = (Euler((-ang_palco * 0.5, 0, 0), 'XYZ').to_matrix() @ Euler((0, 0, math.pi / 2.0 if lado < 0 else -math.pi / 2.0), 'XYZ').to_matrix()).to_euler()
        for k in range(n_vanos):
            zv = z_start + (k + 0.5) * (z_end - z_start) / n_vanos
            hv2 = h_n2 + 0.20 + (zv - z_mid) * pend * 0.5
            crea_panel_damasco_moldurado(
                f"Palco2Damasco_{lado}_{k}", (lado * 7.86, -zv, hv2), (0.04, largo_2 / n_vanos - 0.24, 0.88),
                mats["damasco"], mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), seed=200 + k * 11, grupo="sala", lm_weight=1.4
            )
            zp2 = z_start + k * (z_end - z_start) / n_vanos
            hp2 = h_n2 + 0.20 + (zp2 - z_mid) * pend * 0.5
            crea_caja(f"Palco2Pilastra_{lado}_{k}", (lado * 7.84, -zp2, hp2), (0.08, 0.15, 1.02), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.012, grupo="sala")
            crea_cartela_relieve(
                f"Palco2Medallon_{lado}_{k}", (lado * 7.835, -zv, hv2),
                0.72, 0.45, 0.050, mats["medallon_oro"], col,
                rot=rot_cartela_p2, res_u=10, res_v=10, horizontal=True, grupo="sala", lm_weight=1.5
            )
            # Vigas transversales bajo Palco2 (visibles al girar 180° sentado en el palco inferior!)
            crea_caja(
                f"VigaSofitoPalco2_{lado}_{k}", (lado * 10.0, -zp2, hp2 - 0.62),
                (4.1, 0.20, 0.10), mats["madera"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.0, grupo="sala", lm_weight=1.0
            )
            crea_caja(
                f"FileteSofitoPalco2_{lado}_{k}", (lado * 10.0, -zp2, hp2 - 0.68),
                (3.9, 0.07, 0.025), mats["oro"], col, rot=(-ang_palco * 0.5, 0, 0), bevel=0.0, grupo="sala", lm_weight=0.9
            )

        # Cortinaje drapeado real junto al palco de proscenio
        crea_caja(f"CortinaPalco_{lado}", (lado * 8.28, -1.15, 4.15), (0.24, 0.65, 2.75), mats["telon"], col, bevel=0.07, grupo="sala")


def crea_muros_techo_arana_y_apliques(mats, col):
    """Paredes 360°, muro trasero con puertas y arcos, techo artesonado con arana central y apliques."""
    W = 12.2
    Z_CEIL = 11.4
    Y_BACK = -26.8

    # Paredes laterales izquierda y derecha + puertas/arcos de acceso
    for lado in (-1, 1):
        # Paredes laterales izquierda y derecha + rodapie, boiserie y vanos de acceso con cortinaje pesado bajo los palcos!
        crea_caja(f"MuroLatBase_{lado}", (lado * W, -13.4, 1.6), (0.35, 27.6, 5.6), mats["madera"], col, grupo="sala", uv_escala=0.8)
        crea_caja(f"RodapieLat_{lado}", (lado * (W - 0.20), -8.5, -0.76), (0.10, 17.5, 0.28), mats["madera"], col, bevel=0.01, grupo="sala")
        crea_caja(f"FileteRodapieLat_{lado}", (lado * (W - 0.25), -8.5, -0.61), (0.04, 17.5, 0.03), mats["bronce"], col, grupo="sala")
        # Dos entradas de sala cortinadas con terciopelo burdeos bajo el palco (en y=-4.0 y y=-10.0, entre pilastras!)
        for y_ent, z_piso_ent in ((-4.0, -0.90), (-10.0, 0.20)):
            h_ent = 2.25
            z_c_ent = z_piso_ent + h_ent * 0.5
            crea_caja(f"MarcoAccesoPlatea_{lado}_{y_ent:.0f}", (lado * (W - 0.22), y_ent, z_c_ent), (0.16, 1.68, h_ent + 0.16), mats["madera"], col, bevel=0.015, grupo="sala", lm_weight=1.3)
            crea_caja(f"DintelAccesoOro_{lado}_{y_ent:.0f}", (lado * (W - 0.27), y_ent, z_piso_ent + h_ent + 0.10), (0.20, 1.82, 0.12), mats["oro"], col, bevel=0.012, grupo="sala")
            # Cortina pesada de terciopelo dividida al centro del vano
            for s_c in (-1, 1):
                for p_i in range(4):
                    off_y_c = s_c * (0.16 + p_i * 0.16)
                    crea_cilindro(
                        f"CortinaAcceso_{lado}_{y_ent:.0f}_{s_c}_{p_i}",
                        (lado * (W - 0.26), y_ent + off_y_c, z_c_ent - 0.04),
                        0.085, h_ent - 0.08, mats["telon"], col, seg=10, grupo="sala", lm_weight=1.2
                    )
        # Cuarterones de boiserie en los paños entre pilastras bajo el palco
        for y_boi, z_boi in ((-1.3, -0.1), (-7.0, 0.35), (-13.0, 1.05)):
            crea_caja(f"BoiserieMuroLat_{lado}_{y_boi:.0f}", (lado * (W - 0.20), y_boi, z_boi), (0.06, 2.15, 1.65), mats["madera"], col, bevel=0.018, seg_bevel=1, grupo="sala", uv_escala=0.95, lm_weight=1.2)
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
                if y_a in (-7.0, -13.0):
                    alturas.append(1.35 + max(0.0, (-y_a - 7.0) * 0.12))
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


def crea_iluminacion(focos_pos, candilejas_pos, apliques_pos, ghost_pos, mats, col):
    """
    Iluminacion fisica teatral calibrada en Cycles:
    - Escenario encendido como foco magnetico de la sala: temperatura halogena teatral blanco-calida (3200K, sin naranjo!),
      caida natural hacia los bordes, contraluz/bano suave sobre el telon de foro para revelar sus pliegues pesados,
      y focos frontales FOH que iluminan los pliegues del telon de boca y el relieve de hojas de acanto del marco.
    - Sala en penumbra noble (2500K-2700K) pero con legibilidad clara de maderas, costuras y filas incluso en celular (390x330).
    """
    world = bpy.data.worlds.new("MundoTeatro")
    bpy.context.scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.012, 0.007, 0.005, 1.0)
    bg.inputs["Strength"].default_value = 0.06

    # Volumen muy tenue localizado SOLO bajo los conos altos de los focos (nunca lava el foro!)
    crea_caja("VolumenHumoEscenario", (0.0, 2.7, 4.4), (9.6, 3.2, 2.8), mats["humo"], col, grupo="volumen")

    # 1. Seis focos cenitales principales de Vara 1 (blanco calido 3250K, iluminan tablas, piano, sillas y atriles!)
    energias_foco = [2600.0, 4200.0, 5400.0, 5400.0, 4200.0, 2600.0]
    for i, (fx, fy, fz) in enumerate(focos_pos):
        en = energias_foco[i] if i < len(energias_foco) else 3200.0
        ldata = bpy.data.lights.new(f"LuzFoco_{i}", type='SPOT')
        ldata.energy = en
        ldata.color = (1.0, 0.91, 0.78)  # 3250K halogeno teatral limpio, cero naranjo!
        ldata.shadow_soft_size = 0.22
        ldata.spot_size = math.radians(64.0 if i in (2, 3) else 56.0)
        ldata.spot_blend = 0.76
        lobj = bpy.data.objects.new(f"LuzFoco_{i}", ldata)
        lobj.location = (fx, fy, fz)
        target = Vector((fx * 0.58, 3.25, 0.0))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    # 1b. Baño rasante superior desde Vara 2 sobre el telon de foro y fondo de tablas (revela los pliegues irregulares!)
    for idx_b, bx_f in enumerate([-3.4, -1.1, 1.1, 3.4]):
        ldata = bpy.data.lights.new(f"LuzForoRasante_{idx_b}", type='SPOT')
        ldata.energy = 2100.0 if abs(bx_f) < 2.0 else 1500.0
        ldata.color = (1.0, 0.88, 0.72)
        ldata.shadow_soft_size = 0.35
        ldata.spot_size = math.radians(68.0)
        ldata.spot_blend = 0.82
        lobj = bpy.data.objects.new(f"LuzForoRasante_{idx_b}", ldata)
        lobj.location = (bx_f, 4.2, 5.95)
        target = Vector((bx_f * 0.9, 7.45, 2.2))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    # 2. Cuatro recortes frontales de sala (FOH) que bañan la talla dorada de la boca y los telones recogidos!
    for idx_p, (sx, ty, tz, en_p) in enumerate([
        (-4.6, 0.4, 2.6, 2600.0),
        ( 4.6, 0.4, 2.6, 2600.0),
        (-2.2, 0.5, 5.4, 2100.0),
        ( 2.2, 0.5, 5.4, 2100.0),
    ]):
        ldata = bpy.data.lights.new(f"LuzProscenioFront_{idx_p}", type='SPOT')
        ldata.energy = en_p
        ldata.color = (1.0, 0.86, 0.66)
        ldata.shadow_soft_size = 0.55
        ldata.spot_size = math.radians(68.0)
        ldata.spot_blend = 0.84
        lobj = bpy.data.objects.new(f"LuzProscenioFront_{idx_p}", ldata)
        lobj.location = (sx, -6.2, 8.2)
        target = Vector((sx * 0.75, ty, tz))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    # 3. Siete candilejas calidas bajas + luz de ensayo ("ghost light")
    for i, (cx, cy, cz, ang) in enumerate(candilejas_pos):
        ldata = bpy.data.lights.new(f"LuzCandileja_{i}", type='SPOT')
        ldata.energy = 155.0
        ldata.color = (1.0, 0.78, 0.48)
        ldata.shadow_soft_size = 0.09
        ldata.spot_size = math.radians(110.0)
        ldata.spot_blend = 0.88
        lobj = bpy.data.objects.new(f"LuzCandileja_{i}", ldata)
        lobj.location = (cx, cy, cz + 0.04)
        target = Vector((cx * 0.88, cy + 3.0, 0.45))
        lobj.rotation_euler = (target - lobj.location).to_track_quat('-Z', 'Y').to_euler()
        col.objects.link(lobj)

    if ghost_pos:
        lg = bpy.data.lights.new("LuzEnsayoGhost", type='POINT')
        lg.energy = 110.0
        lg.color = (1.0, 0.80, 0.50)
        lg.shadow_soft_size = 0.06
        og = bpy.data.objects.new("LuzEnsayoGhost", lg)
        og.location = ghost_pos
        col.objects.link(og)

    # 4. Apliques de pared reales (2500K calido ambar suave)
    for i, (ax, ay, az) in enumerate(apliques_pos):
        ldata = bpy.data.lights.new(f"LuzAplique_{i}", type='POINT')
        ldata.energy = 150.0
        ldata.color = (1.0, 0.75, 0.44)
        ldata.shadow_soft_size = 0.16
        lobj = bpy.data.objects.new(f"LuzAplique_{i}", ldata)
        lobj.location = (ax, ay, az)
        col.objects.link(lobj)

    # 5. Penumbra legible de sala (arana central + relleno suave bajo/sobre balcones para movil 390x330)
    for idx, (lx, ly, lz, en, rad, col_l) in enumerate([
        (0.0, -11.5, 8.95, 1450.0, 1.3, (1.0, 0.80, 0.54)),  # arana central
        (0.0, -11.5, 10.1,  220.0, 2.2, (1.0, 0.78, 0.50)),  # rebote suave hacia cupula y techo artesonado (sin quemar plafon!)
        (0.0, -20.5, 9.8,   740.0, 2.4, (1.0, 0.80, 0.54)),  # anfiteatro y galeria
        (0.0, -6.5,  5.5,   420.0, 2.8, (1.0, 0.86, 0.68)),  # rebote escenico suave sobre VIP y platea delantera
        (0.0, -13.5, 1.8,   280.0, 2.2, (1.0, 0.76, 0.48)),  # penumbra bajo anfiteatro (evita negro empastado en fila K)
    ]):
        ldata = bpy.data.lights.new(f"LuzSala_{idx}", type='POINT')
        ldata.energy = en
        ldata.color = col_l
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
    mats = crea_materiales_v2()

    col_esc = bpy.data.collections.new("Escenario")
    col_arq = bpy.data.collections.new("Arquitectura")
    col_but = bpy.data.collections.new("Butacas")
    col_luz = bpy.data.collections.new("Iluminacion")
    for c in (col_esc, col_arq, col_but, col_luz):
        bpy.context.scene.collection.children.link(c)

    crea_tablones_escenario(SALA, mats, col_esc)
    candilejas_pos = crea_proscenio_candilejas_y_escaleras(SALA, mats, col_esc)
    crea_boca_escenario(SALA, mats, col_esc)
    crea_telones_y_foro(SALA, mats, col_esc)
    focos_pos = crea_parrilla_y_focos(SALA, mats, col_esc)
    ghost_pos = crea_utileria_escala_escenario(mats, col_esc)
    crea_butacas_y_numeros(BUTACAS, mats, col_but, col_arq)
    crea_pisos_y_balcones(BUTACAS, SALA, mats, col_arq)
    apliques_pos = crea_muros_techo_arana_y_apliques_v4(mats, col_arq)
    crea_iluminacion(focos_pos, candilejas_pos, apliques_pos, ghost_pos, mats, col_luz)
    configura_render()

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print(f"Escena 360 guardada en: {BLEND_OUT} ({len(BUTACAS)} butacas, {len(apliques_pos)} apliques)")


if __name__ == "__main__":
    main()
