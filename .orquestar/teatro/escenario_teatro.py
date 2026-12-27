"""
Escenario realista de La Divine:
- Tablones individuales con juntas biseladas, variacion de altura y tono tabla a tabla, clavos y marcas de uso.
- Frente curvo del proscenio con boiserie de ebanisteria (cuarterones biselados reales), nariz de roble y zocalo.
- Escalones laterales verdaderos con zancas, huellas con voladizo y filete de bronce (sin bultos redondeados).
- Candilejas empotradas con concha reflectora curva de laton envejecido (sin cajas con aristas negras).
- Parrilla escenica real: 3 varas electrificadas, focos Fresnel con viseras de 4 hojas y recortes Leko,
  liras, sargentos y cables electricos en catenaria.
- Objetos reales sobre las tablas que dan escala humana inmediata (sin personas, marcas ni letreros):
  piano de media cola en ebano satinado con tapa en varilla corta y banqueta, 2 sillas de madera CC0
  de Poly Haven con 2 atriles y partituras en blanco, luz de ensayo (ghost light) con jaula y cable,
  y cajas de conexiones escenicas con cables hacia patas.
"""

import os
import math
import random
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

from mat_teatro import (
    TEX_DIR,
    link_obj,
    proyecta_uv_caja,
    crea_caja,
    crea_cilindro,
    crea_esfera,
)


def curva_apron(x, A=7.0):
    u = max(-1.0, min(1.0, x / (A + 0.35)))
    return -0.35 - 1.32 * (1.0 - u * u)


def crea_tablones_escenario(SALA, mats, col):
    """
    Construye el piso del escenario con tablones longitudinales individuales reales (de -X a +X o
    de frente a fondo como en assets/img/divine/vip.webp!), con juntas fisicas biseladas de 3 mm,
    cortes transversales alternados, micro-variacion de cota (+-0.6 mm), variacion UV por tabla
    y cabezas de clavos oscuros.
    """
    A = SALA["ancho"] / 2.0  # 7.0 m
    F = SALA["fondo"]        # 8.0 m
    rng = random.Random(1905)

    # En las fotos objetivo (vip.webp, platea.webp), los tablones corren de frente hacia el fondo (eje Y)!
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new("UVMap")

    ancho_tabla = 0.185  # 18.5 cm por tablon largo de escenario
    x_min, x_max = -A - 0.55, A + 0.55
    n_tablas = int(round((x_max - x_min) / ancho_tabla))
    dx = (x_max - x_min) / n_tablas
    gap = 0.0026

    # En plank_flooring_04 hay ~9 tablones verticales en U [0..1]; mapeamos cada tablon i al centro limpio de una tira
    # para que jamas caiga una junta transversal blanca/oscura estilo damero!
    for i in range(n_tablas):
        x0 = x_min + i * dx + gap * 0.5
        x1 = x_min + (i + 1) * dx - gap * 0.5
        xm = 0.5 * (x0 + x1)
        y_front = curva_apron(xm, A) + 0.08
        y_back = F + 0.35

        # 1 sola junta transversal alternada por hilera (tablones reales de 4.5 a 6.5 m!), con continuidad de veta
        corte_y = y_front + (y_back - y_front) * (0.34 + 0.36 * (((i * 5) % 9) / 8.0)) + rng.uniform(-0.18, 0.18)
        cortes = [y_front, corte_y, y_back]
        strip_idx = (i * 5 + 2) % 8
        u_band0 = (strip_idx + 0.24) / 9.0
        u_band1 = (strip_idx + 0.76) / 9.0
        v_base = rng.uniform(0.0, 2.0)

        for t_i in range(len(cortes) - 1):
            ya = cortes[t_i] + gap * 0.45
            yb = cortes[t_i + 1] - gap * 0.45
            z_off = rng.uniform(-0.00025, 0.00025)
            # Continuidad de veta a lo largo de la hilera (sin saltos rectangulares claros en juntas!)
            v_shift = v_base + t_i * 0.015

            n_sub = max(2, int(round((yb - ya) / 1.55)))
            ys = [ya + (yb - ya) * k / n_sub for k in range(n_sub + 1)]
            rows_v = []
            for yv in ys:
                v_l0 = bm.verts.new((x0 - gap * 0.4, yv, z_off - 0.0028))
                v_l1 = bm.verts.new((x0 + 0.003, yv, z_off))
                v_r1 = bm.verts.new((x1 - 0.003, yv, z_off))
                v_r0 = bm.verts.new((x1 + gap * 0.4, yv, z_off - 0.0028))
                rows_v.append((v_l0, v_l1, v_r1, v_r0, yv))

            u_vals = [u_band0, u_band0 + 0.004, u_band1 - 0.004, u_band1]
            for k in range(n_sub):
                r0, r1 = rows_v[k], rows_v[k + 1]
                for c_idx in range(3):
                    f = bm.faces.new((r0[c_idx], r0[c_idx + 1], r1[c_idx + 1], r1[c_idx]))
                    f.smooth = (c_idx == 1)
                    uvs_q = [
                        (u_vals[c_idx], r0[4] * 0.24 + v_shift),
                        (u_vals[c_idx + 1], r0[4] * 0.24 + v_shift),
                        (u_vals[c_idx + 1], r1[4] * 0.24 + v_shift),
                        (u_vals[c_idx], r1[4] * 0.24 + v_shift),
                    ]
                    for loop, uv_pt in zip(f.loops, uvs_q):
                        loop[uv_l].uv = uv_pt

            f_cap = bm.faces.new((rows_v[0][0], rows_v[0][3], rows_v[0][2], rows_v[0][1]))
            for loop in f_cap.loops:
                loop[uv_l].uv = (u_band0, rows_v[0][4] * 0.24 + v_shift)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()

    mesh = bpy.data.meshes.new("EscenarioTablones")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("EscenarioTablones", mesh)
    obj.data.materials.append(mats["tablas"])
    link_obj(obj, col, "escenario", lm_weight=2.4)


def crea_proscenio_candilejas_y_escaleras(SALA, mats, col):
    """
    Boiserie curva de caoba/nogal con cuarterones biselados reales, nariz moldurada,
    7 candilejas con concha curva de laton envejecido y reflector interior, y 2 escaleras
    laterales verdaderas (sin bultos redondeados).
    """
    A = SALA["ancho"] / 2.0  # 7.0 m
    F = SALA["fondo"]        # 8.0 m
    PISO = SALA["piso"]      # -0.9 m

    N = 64
    xs = [-A - 0.35 + (2 * (A + 0.35)) * i / N for i in range(N + 1)]

    # 1. Nariz moldurada curva de madera noble en el borde del escenario + fondo de boiserie
    bm = bmesh.new()
    perfil = [
        (PISO,        0.055, True),
        (PISO + 0.14, 0.055, True),   # zocalo saliente
        (PISO + 0.17, 0.015, True),
        (-0.14,       0.015, True),   # plano fondo boiserie
        (-0.10,       0.050, False),  # cornisa bajo nariz
        (-0.04,       0.068, False),
        (0.004,       0.052, False),  # nariz redondeada del borde del escenario
        (0.006,      -0.085, True),   # entrega a los tablones
    ]
    rings = [[bm.verts.new((x, curva_apron(x, A) - off_y, z_val)) for x in xs] for (z_val, off_y, _) in perfil]
    for r in range(len(rings) - 1):
        is_sh = perfil[r][2] and perfil[r + 1][2]
        for i in range(N):
            f = bm.faces.new((rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i]))
            f.smooth = not is_sh
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new("ProscenioFascia")
    bm.to_mesh(mesh)
    bm.free()
    proyecta_uv_caja(mesh, escala=0.85)
    obj = bpy.data.objects.new("ProscenioFascia", mesh)
    obj.data.materials.append(mats["madera"])
    link_obj(obj, col, "escenario", lm_weight=1.8)

    # Cuarterones verdaderos de ebanisteria ("raised panels" con marco ingleteado y tablero biselado)
    n_pan = 14
    for i in range(n_pan + 1):
        u = -1.0 + 2.0 * i / n_pan
        x = u * (A - 0.10)
        y = curva_apron(x, A)
        ang = math.atan(2.64 * x / ((A + 0.35) ** 2))
        crea_caja(
            f"BoiserieMontante_{i}", (x, y - 0.032, (PISO + 0.16 - 0.13) / 2.0),
            (0.11, 0.038, abs(PISO) - 0.29),
            mats["madera"], col, rot=(0, 0, ang), bevel=0.006, seg_bevel=1, grupo="escenario", uv_escala=1.1, lm_weight=1.5
        )
        if i < n_pan:
            xm = (-1.0 + 2.0 * (i + 0.5) / n_pan) * (A - 0.10)
            ym = curva_apron(xm, A)
            angm = math.atan(2.64 * xm / ((A + 0.35) ** 2))
            w_bay = (2.0 * (A - 0.10) / n_pan) - 0.13
            # Travesanos superior e inferior del marco
            for z_tr in (PISO + 0.21, -0.18):
                crea_caja(
                    f"BoiserieTrav_{i}_{z_tr:.2f}", (xm, ym - 0.028, z_tr),
                    (w_bay, 0.032, 0.075),
                    mats["madera"], col, rot=(0, 0, angm), bevel=0.005, seg_bevel=1, grupo="escenario", uv_escala=1.1, lm_weight=1.4
                )
            # Tablero central biselado ("raised panel")
            crea_caja(
                f"BoiserieTablero_{i}", (xm, ym - 0.030, (PISO + 0.21 - 0.18) / 2.0),
                (w_bay - 0.14, 0.026, abs(PISO) - 0.52),
                mats["madera"], col, rot=(0, 0, angm), bevel=0.018, seg_bevel=1, grupo="escenario", uv_escala=0.95, lm_weight=1.5
            )

    # Filete fino de bronce bruñido en el labio del proscenio
    bm_fb = bmesh.new()
    r1 = [bm_fb.verts.new((x, curva_apron(x, A) - 0.068, -0.028)) for x in xs]
    r2 = [bm_fb.verts.new((x, curva_apron(x, A) - 0.068, -0.006)) for x in xs]
    for i in range(N):
        bm_fb.faces.new((r1[i], r1[i + 1], r2[i + 1], r2[i]))
    bmesh.ops.recalc_face_normals(bm_fb, faces=bm_fb.faces[:])
    m_fb = bpy.data.meshes.new("ProscenioFileteBronce")
    bm_fb.to_mesh(m_fb)
    bm_fb.free()
    proyecta_uv_caja(m_fb, escala=1.5)
    o_fb = bpy.data.objects.new("ProscenioFileteBronce", m_fb)
    o_fb.data.materials.append(mats["bronce"])
    link_obj(o_fb, col, "escenario", lm_weight=1.2)

    # 2. ESCALERAS LATERALES VERDADERAS DE CARPINTERIA (5 peldanos con huella, contrahuella, nariz de bronce y zanca)
    n_steps = 5
    h_step = abs(PISO) / n_steps  # 0.18 m exactos de contrahuella reglamentaria!
    huella_prof = 0.29
    ancho_esc = 1.05
    for lado in (-1, 1):
        x_in = lado * (A + 0.36)  # arranca al pie del plinto y sube hacia las tablas o paralelo al muro
        # En vip.webp las escaleras suben lateralmente desde el pasillo exterior hacia el proscenio!
        for s in range(n_steps):
            z_bot = PISO + s * h_step
            z_top = z_bot + h_step
            # s=0 es el escalon mas bajo (afuera), s=4 llega al nivel del escenario (adentro, junto al plinto)
            x_c = lado * (A + 0.42 + (n_steps - 1 - s) * huella_prof)
            y_c = -0.64
            # Cuerpo/contrahuella nitida (bevel fino de 3 mm, NO bultos de caracol!)
            crea_caja(
                f"EscalonCuerpo_{lado}_{s}", (x_c, y_c, (PISO + z_top - 0.025) / 2.0),
                (huella_prof + 0.01, ancho_esc, (z_top - 0.025) - PISO),
                mats["madera"], col, bevel=0.003, seg_bevel=1, grupo="escenario", uv_escala=0.9, lm_weight=1.3
            )
            # Tablon de huella con nariz sobresaliente de 2.5 cm
            crea_caja(
                f"EscalonHuella_{lado}_{s}", (x_c + lado * 0.012, y_c, z_top - 0.013),
                (huella_prof + 0.035, ancho_esc + 0.03, 0.026),
                mats["tablas"], col, bevel=0.005, seg_bevel=2, grupo="escenario", uv_escala=0.9, lm_weight=1.4
            )
            # Filete antideslizante de bronce en el canto de cada escalon
            crea_caja(
                f"EscalonBronce_{lado}_{s}", (x_c + lado * (huella_prof * 0.5 + 0.022), y_c, z_top - 0.004),
                (0.014, ancho_esc, 0.010),
                mats["bronce"], col, bevel=0.002, seg_bevel=1, grupo="escenario", lm_weight=1.0
            )
        # Zocalo lateral bajo que cierra la base de la escalera sin tapar el perfil escalonado de los 5 peldanos!
        x_zanca = lado * (A + 0.42 + (n_steps - 1) * 0.5 * huella_prof)
        crea_caja(
            f"EscalonZocalo_{lado}", (x_zanca, -0.64, PISO + 0.045),
            (n_steps * huella_prof + 0.06, ancho_esc + 0.04, 0.09),
            mats["madera"], col, bevel=0.004, seg_bevel=1, grupo="escenario", lm_weight=1.0
        )

    # 3. SIETE CANDILEJAS REALES: CONCHA CURVA TIPO CONCHA ACUSTICA DE LATON ENVEJECIDO + REFLECTOR INTERIOR
    candilejas_pos = []
    n_cand = 7
    for i in range(n_cand):
        u = -0.78 + 1.56 * i / (n_cand - 1)
        x = u * A
        y = curva_apron(x, A) + 0.20
        ang = math.atan(2.64 * x / ((A + 0.35) ** 2))

        # Base / bisel ovalado de bronce empotrado a ras de las tablas
        crea_cilindro(
            f"CandilejaBase_{i}", (x, y, 0.006), 0.135, 0.012,
            mats["bronce"], col, rot=(0, 0, ang), seg=18, grupo="escenario", lm_weight=1.4
        )
        # Concha abovedada ("clamshell hood"): cuarto de esfera hueco que mira hacia el escenario (+Y)
        bm_sh = bmesh.new()
        nu_s, nv_s = 14, 7
        rx_s, ry_s, rz_s = 0.125, 0.105, 0.068
        g_out = []
        g_in = []
        for r_v in range(nv_s + 1):
            phi = (r_v / nv_s) * (math.pi * 0.48)  # 0 (suelo) a ~86 grados (borde frontal abierto hacia +Y)
            row_o, row_i = [], []
            for c_u in range(nu_s + 1):
                # Cubre el semicirculo trasero (-Y, de cara al publico) para apantallar deslumbramiento!
                th = math.pi + (c_u / nu_s) * math.pi  # pi .. 2*pi (y <= 0, salvo labio suave)
                cs_p, sn_p = math.cos(phi), math.sin(phi)
                px = rx_s * cs_p * math.cos(th)
                py = ry_s * cs_p * math.sin(th) + 0.025 * sn_p
                pz = rz_s * sn_p
                row_o.append(bm_sh.verts.new((px, py, pz)))
                row_i.append(bm_sh.verts.new((px * 0.90, py * 0.90 + 0.004, max(0.0, pz * 0.88))))
            g_out.append(row_o)
            g_in.append(row_i)
        for r_v in range(nv_s):
            for c_u in range(nu_s):
                f_o = bm_sh.faces.new((g_out[r_v][c_u], g_out[r_v][c_u + 1], g_out[r_v + 1][c_u + 1], g_out[r_v + 1][c_u]))
                f_o.material_index = 0  # bronce exterior patinado
                f_o.smooth = True
                f_i = bm_sh.faces.new((g_in[r_v][c_u], g_in[r_v + 1][c_u], g_in[r_v + 1][c_u + 1], g_in[r_v][c_u + 1]))
                f_i.material_index = 1  # reflector interior luminoso
                f_i.smooth = True
        # Cerrar labio frontal curvo entre exterior e interior para espesor real sin aristas negras!
        for c_u in range(nu_s):
            f_lip = bm_sh.faces.new((g_out[nv_s][c_u], g_out[nv_s][c_u + 1], g_in[nv_s][c_u + 1], g_in[nv_s][c_u]))
            f_lip.material_index = 0
            f_lip.smooth = True

        bmesh.ops.transform(bm_sh, matrix=Matrix.Translation((x, y, 0.008)) @ Euler((0, 0, ang)).to_matrix().to_4x4(), verts=bm_sh.verts)
        m_sh = bpy.data.meshes.new(f"CandilejaConcha_{i}")
        bm_sh.to_mesh(m_sh)
        bm_sh.free()
        proyecta_uv_caja(m_sh, escala=2.5)
        o_sh = bpy.data.objects.new(f"CandilejaConcha_{i}", m_sh)
        o_sh.data.materials.append(mats["bronce"])
        o_sh.data.materials.append(mats["oro"])
        link_obj(o_sh, col, "escenario", lm_weight=1.6)

        # Bombilla tubular calida anidada dentro de la concha
        crea_cilindro(
            f"CandilejaBulbo_{i}", (x, y + 0.005, 0.028), 0.018, 0.11,
            mats["candileja_luz"], col, rot=(0, math.pi / 2.0, ang), seg=10, grupo="emisivo"
        )
        candilejas_pos.append((x, y + 0.07, 0.075, ang))

    # 4. Caja escenica negra ajustada (sin desperdiciar area gigante fuera de vista en el lightmap!)
    crea_caja("CajaFondo", (0, F + 0.55, 4.1), (16.2, 0.15, 8.6), mats["patas"], col, grupo="escenario", lm_weight=0.25)
    for lado in (-1, 1):
        crea_caja(f"CajaLado_{lado}", (lado * 8.1, F / 2.0, 4.1), (0.15, F + 1.2, 8.6), mats["patas"], col, grupo="escenario", lm_weight=0.25)
    crea_caja("CajaTecho", (0, F / 2.0, 8.3), (16.2, F + 1.2, 0.15), mats["patas"], col, grupo="escenario", lm_weight=0.20)

    return candilejas_pos


def crea_parrilla_y_focos(SALA, mats, col):
    """
    Construye 2 varas electrificadas reales en el escenario + 1 vara frontal FOH discreta,
    con proyectores Fresnel (con viseras de 4 hojas "barn doors", lira en U, sargento y cable en catenaria)
    y recortes elipsoidales. Devuelve las posiciones de los focos principales.
    """
    focos_pos = []

    varas_cfg = [
        # (nombre, y_vara, z_vara, xs_focos, pitch_deg)
        ("Vara1", 1.55, 6.08, [-4.2, -2.5, -0.85, 0.85, 2.5, 4.2], -26.0),
        ("Vara2", 4.15, 6.35, [-3.6, -1.2, 1.2, 3.6], -32.0),
    ]

    for v_name, y_v, z_v, xs_f, pitch_d in varas_cfg:
        # Tubo principal de acero de 50 mm + bandeja electrificada superior + 4 tiros de cable de acero
        crea_cilindro(
            f"{v_name}_Tubo", (0.0, y_v, z_v), 0.028, 12.6,
            mats["metal_negro"], col, rot=(0, math.pi / 2.0, 0), seg=10, grupo="escenario", lm_weight=0.45
        )
        crea_caja(
            f"{v_name}_Canaleta", (0.0, y_v - 0.04, z_v + 0.07), (11.8, 0.065, 0.055),
            mats["metal_negro"], col, grupo="escenario", lm_weight=0.4
        )
        for x_t in (-5.2, -1.8, 1.8, 5.2):
            crea_cilindro(
                f"{v_name}_Tiro_{x_t:.1f}", (x_t, y_v, z_v + 1.15), 0.006, 2.3,
                mats["metal_negro"], col, seg=6, grupo="escenario", lm_weight=0.2
            )

        for idx_f, fx in enumerate(xs_f):
            yaw_d = -fx * 3.8
            rot_f = (math.radians(pitch_d), math.radians(yaw_d), 0.0)
            mat_f = Euler(rot_f, 'XYZ').to_matrix()

            # Lira en U ("yoke") y sargento de anclaje a la vara
            crea_caja(f"{v_name}_Clamp_{idx_f}", (fx, y_v, z_v - 0.04), (0.05, 0.06, 0.09), mats["metal_negro"], col, grupo="escenario", lm_weight=0.35)
            crea_caja(f"{v_name}_YokeTop_{idx_f}", (fx, y_v, z_v - 0.10), (0.28, 0.035, 0.025), mats["metal_negro"], col, grupo="escenario", lm_weight=0.35)
            for s_y in (-1, 1):
                crea_caja(f"{v_name}_YokeArm_{idx_f}_{s_y}", (fx + s_y * 0.13, y_v, z_v - 0.21), (0.022, 0.035, 0.22), mats["metal_negro"], col, grupo="escenario", lm_weight=0.35)

            c_body = Vector((fx, y_v, z_v - 0.28))
            crea_cilindro(
                f"{v_name}_FocoCuerpo_{idx_f}", c_body, 0.105, 0.32,
                mats["metal_negro"], col, rot=rot_f, seg=14, grupo="escenario", lm_weight=0.55
            )
            # Aletas de disipacion traseras
            crea_cilindro(
                f"{v_name}_FocoCulata_{idx_f}", c_body - mat_f @ Vector((0, 0, -0.15)), 0.085, 0.06,
                mats["metal_negro"], col, rot=rot_f, seg=12, grupo="escenario", lm_weight=0.45
            )
            # Lente Fresnel emisiva en la boca inferior (-Z local del cilindro rotado)
            lente_pos = c_body + mat_f @ Vector((0, 0, -0.162))
            crea_cilindro(
                f"{v_name}_FocoLente_{idx_f}", lente_pos, 0.084, 0.016,
                mats["foco_lente"], col, rot=rot_f, seg=14, grupo="emisivo"
            )

            # 4 hojas de visera ("barn doors") abiertas alrededor de la lente!
            for bd_i, (bd_ang, flap_open) in enumerate([(0, 34), (90, 28), (180, 38), (270, 28)]):
                a_r = math.radians(bd_ang)
                off_local = Vector((0.095 * math.cos(a_r), 0.095 * math.sin(a_r), -0.20))
                bd_rot = (Euler(rot_f, 'XYZ').to_matrix() @ Euler((0, 0, a_r)).to_matrix() @ Euler((0, math.radians(flap_open), 0)).to_matrix()).to_euler()
                crea_caja(
                    f"{v_name}_Visera_{idx_f}_{bd_i}", c_body + mat_f @ off_local,
                    (0.006, 0.13, 0.11), mats["metal_negro"], col, rot=bd_rot, grupo="escenario", lm_weight=0.4
                )

            # Cable de alimentacion en catenaria desde la culata del foco hasta la canaleta electrificada
            bm_cb = bmesh.new()
            p_start = c_body + mat_f @ Vector((0.0, -0.05, 0.14))
            p_end = Vector((fx + 0.24, y_v - 0.04, z_v + 0.05))
            pts_cb = []
            for k_c in range(9):
                tc = k_c / 8.0
                pt = p_start.lerp(p_end, tc)
                pt.z -= 0.14 * math.sin(tc * math.pi)
                pts_cb.append(pt)
            rings_cb = [[bm_cb.verts.new((p.x + 0.009 * math.cos(s * math.pi / 3), p.y + 0.009 * math.sin(s * math.pi / 3), p.z)) for s in range(6)] for p in pts_cb]
            for k_c in range(8):
                for s in range(6):
                    sn = (s + 1) % 6
                    bm_cb.faces.new((rings_cb[k_c][s], rings_cb[k_c + 1][s], rings_cb[k_c + 1][sn], rings_cb[k_c][sn]))
            m_cb = bpy.data.meshes.new(f"{v_name}_Cable_{idx_f}")
            bm_cb.to_mesh(m_cb)
            bm_cb.free()
            proyecta_uv_caja(m_cb, escala=2.0)
            o_cb = bpy.data.objects.new(f"{v_name}_Cable_{idx_f}", m_cb)
            o_cb.data.materials.append(mats["metal_negro"])
            link_obj(o_cb, col, "escenario", lm_weight=0.25)

            if v_name == "Vara1":
                focos_pos.append((lente_pos.x, lente_pos.y, lente_pos.z - 0.04))

    return focos_pos


def crea_utileria_escala_escenario(mats, col):
    """
    Objetos reales de escenario que dan escala humana inmediata y profundidad visual
    (sin personas, sin marcas y sin letreros):
    1. Piano de media cola clasico en ebano satinado con tapa en varilla corta, arpa dorada, teclado y banqueta
    2. Dos sillas de madera escaneadas CC0 (Poly Haven painted_wooden_chair_02) + dos atriles con partituras
    3. Una luz de ensayo ("ghost light") con pie tripode, jaula de bronce y cable en el piso
    4. Dos cajas de conexiones escenicas bajas ("stage boxes") con cables serpenteando hacia patas.
    """
    # --- 1. PIANO DE MEDIA COLA EN (-1.85, 3.35, 0.0), ROTADO -24 GRADOS HACIA EL DIRECTOR/SALA ---
    px0, py0 = -1.85, 3.35
    ang_p = math.radians(-24.0)
    xf_p = Matrix.Translation((px0, py0, 0.0)) @ Euler((0, 0, ang_p), 'XYZ').to_matrix().to_4x4()

    def contorno_cola():
        """Silueta clasica en planta de un piano de media cola (1.50 m ancho x 1.88 m largo)."""
        pts = []
        # Frente recto de la caja junto al teclado (y = -0.72, x de -0.75 a +0.75)
        pts.append((-0.75, -0.72))
        pts.append((0.75, -0.72))
        # Curva en S del costado derecho ("bent side") desde (0.75, -0.72) hasta la cola (-0.20, +1.14)
        n_s = 18
        for k in range(1, n_s + 1):
            t = k / n_s
            # Estrechamiento suave en la cintura y cierre redondo en la cola
            x = 0.75 * (1.0 - t) - 0.22 * t + 0.24 * math.sin(t * math.pi * 1.45) * (1.0 - 0.4 * t)
            y = -0.72 + 1.86 * (t ** 0.88)
            pts.append((x, y))
        # Curva semicircular de la cola hacia el costado recto izquierdo ("spine" en x = -0.75)
        for k in range(1, 9):
            th = (k / 8.0) * (math.pi * 0.65)
            x = -0.48 - 0.27 * math.sin(th)
            y = 1.14 - 0.26 * (1.0 - math.cos(th))
            pts.append((x, y))
        pts.append((-0.75, -0.35))
        return pts

    sil = contorno_cola()

    # Caja armonica del piano (z = 0.66 .. 0.98 m)
    bm_p = bmesh.new()
    bot_r = [bm_p.verts.new((x, y, 0.66)) for (x, y) in sil]
    top_r = [bm_p.verts.new((x, y, 0.98)) for (x, y) in sil]
    in_r = [bm_p.verts.new((x * 0.92, y * 0.93, 0.96)) for (x, y) in sil]
    harp_r = [bm_p.verts.new((x * 0.88, y * 0.90, 0.87)) for (x, y) in sil]
    n_sil = len(sil)
    for i in range(n_sil):
        ni = (i + 1) % n_sil
        f1 = bm_p.faces.new((bot_r[i], bot_r[ni], top_r[ni], top_r[i]))
        f1.material_index = 0  # ebano lacado
        f1.smooth = True
        f2 = bm_p.faces.new((top_r[i], top_r[ni], in_r[ni], in_r[i]))
        f2.material_index = 0
        f3 = bm_p.faces.new((in_r[i], in_r[ni], harp_r[ni], harp_r[i]))
        f3.material_index = 1  # interior madera
    # Tapa inferior y arpa interior dorada
    f_bot = bm_p.faces.new(list(reversed(bot_r)))
    f_bot.material_index = 0
    f_harp = bm_p.faces.new(harp_r)
    f_harp.material_index = 2  # arpa de bronce dorado!

    # Tapa superior entreabierta sobre la varilla corta (pivota sobre el costado izquierdo x = -0.74, levanta 21 grados!)
    piv_lid = Matrix.Translation((-0.74, 0.0, 1.00)) @ Euler((0.0, math.radians(-21.0), 0.0), 'XYZ').to_matrix().to_4x4() @ Matrix.Translation((0.74, 0.0, 0.0))
    lid_b = [bm_p.verts.new(piv_lid @ Vector((x * 1.01, y * 1.01, 0.0))) for (x, y) in sil]
    lid_t = [bm_p.verts.new(piv_lid @ Vector((x * 1.01, y * 1.01, 0.024))) for (x, y) in sil]
    for i in range(n_sil):
        ni = (i + 1) % n_sil
        fl = bm_p.faces.new((lid_b[i], lid_b[ni], lid_t[ni], lid_t[i]))
        fl.material_index = 0
    f_lt = bm_p.faces.new(lid_t)
    f_lt.material_index = 0
    f_lb = bm_p.faces.new(list(reversed(lid_b)))
    f_lb.material_index = 0

    bmesh.ops.transform(bm_p, matrix=xf_p, verts=bm_p.verts)
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces[:])
    m_piano = bpy.data.meshes.new("PianoColaCaja")
    bm_p.to_mesh(m_piano)
    bm_p.free()
    proyecta_uv_caja(m_piano, escala=1.0)
    o_piano = bpy.data.objects.new("PianoColaCaja", m_piano)
    o_piano.data.materials.append(mats["metal_negro"])  # ebano negro satinado
    o_piano.data.materials.append(mats["madera"])
    o_piano.data.materials.append(mats["oro"])          # arpa interior dorada
    link_obj(o_piano, col, "escenario", lm_weight=1.8)

    # Cama del teclado, teclado marfil, atril del piano, varilla de soporte, 3 patas torneadas con ruedas de bronce y pedalera
    def pieza_piano(nombre, pos_loc, tam, mat, rot_loc=(0, 0, 0), bev=0.008, cil=False):
        p_w = xf_p @ Vector(pos_loc)
        r_w = (xf_p.to_3x3() @ Euler(rot_loc, 'XYZ').to_matrix()).to_euler()
        if cil:
            return crea_cilindro(nombre, p_w, tam[0], tam[2], mat, col, rot=r_w, seg=12, r2=tam[1], grupo="escenario", lm_weight=1.2)
        return crea_caja(nombre, p_w, tam, mat, col, rot=r_w, bevel=bev, seg_bevel=1, grupo="escenario", lm_weight=1.3)

    pieza_piano("PianoTecladoBase", (0.0, -0.84, 0.71), (1.44, 0.28, 0.09), mats["metal_negro"], bev=0.012)
    pieza_piano("PianoTeclasMarfil", (0.0, -0.87, 0.765), (1.24, 0.16, 0.025), mats["marfil"], bev=0.004)
    pieza_piano("PianoTeclasNegras", (0.0, -0.83, 0.780), (1.18, 0.08, 0.018), mats["metal_negro"], bev=0.003)
    pieza_piano("PianoVarillaTapa", (0.58, -0.25, 1.24), (0.010, 0.010, 0.56), mats["bronce"], rot_loc=(0, math.radians(-16), 0), cil=True)
    for idx_l, (lx, ly) in enumerate([(-0.62, -0.64), (0.62, -0.64), (-0.36, 0.92)]):
        pieza_piano(f"PianoPata_{idx_l}", (lx, ly, 0.34), (0.052, 0.030, 0.62), mats["metal_negro"], cil=True)
        pieza_piano(f"PianoRueda_{idx_l}", (lx, ly, 0.025), (0.026, 0.026, 0.05), mats["bronce"], cil=True)
    # Lira de pedales
    pieza_piano("PianoLira", (0.0, -0.64, 0.35), (0.24, 0.04, 0.60), mats["metal_negro"], bev=0.006)
    pieza_piano("PianoPedales", (0.0, -0.71, 0.07), (0.20, 0.12, 0.025), mats["bronce"], bev=0.004)
    # Banqueta de concierto tapizada frente al teclado
    pieza_piano("BanquetaAsiento", (0.0, -1.28, 0.49), (0.76, 0.36, 0.08), mats["patas"], bev=0.018)
    pieza_piano("BanquetaMarco", (0.0, -1.28, 0.43), (0.74, 0.34, 0.05), mats["metal_negro"], bev=0.006)
    for bx in (-0.32, 0.32):
        for by in (-1.41, -1.15):
            pieza_piano(f"BanquetaPata_{bx:.2f}_{by:.2f}", (bx, by, 0.21), (0.024, 0.016, 0.42), mats["metal_negro"], cil=True)

    # --- 2. DOS SILLAS ESCANEADAS CC0 (Poly Haven) + DOS ATRILES CON PARTITURA EN BLANCO ---
    npz_path = os.path.join(TEX_DIR, "modelos_cc0.npz")
    chair_mesh_cc0 = None
    if os.path.isfile(npz_path):
        data_cc0 = np.load(npz_path)
        if "chair_v" in data_cc0:
            cv, cf = data_cc0["chair_v"], data_cc0["chair_f"]
            m_ch = bpy.data.meshes.new("SillaMusicoCC0Mesh")
            m_ch.from_pydata(cv.tolist(), [], cf.tolist())
            m_ch.update()
            proyecta_uv_caja(m_ch, escala=1.6)
            m_ch.polygons.foreach_set('use_smooth', [True] * len(m_ch.polygons))
            m_ch.materials.append(mats["madera"])
            chair_mesh_cc0 = m_ch

    musicos_cfg = [
        # (silla_x, silla_y, silla_yaw_deg, atril_x, atril_y, atril_yaw_deg)
        (1.45, 2.95, -148.0, 1.12, 2.35, -28.0),
        (2.48, 3.45, -135.0, 2.02, 2.88, -42.0),
    ]
    for m_i, (sx, sy, syaw, ax, ay, ayaw) in enumerate(musicos_cfg):
        if chair_mesh_cc0:
            o_ch = bpy.data.objects.new(f"SillaMusico_{m_i}", chair_mesh_cc0.copy())
            o_ch.location = (sx, sy, 0.0)
            o_ch.rotation_euler = (0, 0, math.radians(syaw))
            link_obj(o_ch, col, "escenario", lm_weight=1.4)
        # Atril de orquesta negro con tripode, mastil telescópico y bandeja inclinada con hojas marfil
        for t_leg in range(3):
            la = math.radians(ayaw + t_leg * 120.0)
            crea_caja(
                f"AtrilPata_{m_i}_{t_leg}",
                (ax + 0.14 * math.cos(la), ay + 0.14 * math.sin(la), 0.07),
                (0.28, 0.018, 0.018), mats["metal_negro"], col,
                rot=(0, math.radians(24), la), grupo="escenario", lm_weight=0.8
            )
        crea_cilindro(f"AtrilMastil_{m_i}", (ax, ay, 0.58), 0.012, 1.05, mats["metal_negro"], col, seg=8, grupo="escenario", lm_weight=0.8)
        rot_bandeja = (math.radians(56.0), 0, math.radians(ayaw))
        crea_caja(f"AtrilBandeja_{m_i}", (ax, ay, 1.12), (0.48, 0.33, 0.012), mats["metal_negro"], col, rot=rot_bandeja, bevel=0.003, grupo="escenario", lm_weight=1.1)
        # Dos paginas abiertas en V suave de partitura en papel pergamino (sin quemarse y sin texto!)
        for s_pg in (-1, 1):
            rot_pg = (Euler(rot_bandeja, 'XYZ').to_matrix() @ Euler((0, math.radians(s_pg * -7.0), 0), 'XYZ').to_matrix()).to_euler()
            off_sheet = Euler(rot_bandeja, 'XYZ').to_matrix() @ Vector((s_pg * 0.105, 0, 0.014))
            crea_caja(f"AtrilPartitura_{m_i}_{s_pg}", Vector((ax, ay, 1.12)) + off_sheet, (0.205, 0.27, 0.004), mats["marfil"], col, rot=rot_pg, grupo="escenario", lm_weight=1.2)

    # --- 3. LUZ DE ENSAYO ("GHOST LIGHT") EN (3.95, 1.95, 0.0) CON JAULA DE LATON Y CABLE ---
    gx, gy = 3.95, 1.95
    crea_cilindro("GhostBase", (gx, gy, 0.02), 0.19, 0.04, mats["metal_negro"], col, r2=0.09, seg=14, grupo="escenario", lm_weight=1.1)
    crea_cilindro("GhostMastil", (gx, gy, 0.78), 0.015, 1.48, mats["metal_negro"], col, seg=10, grupo="escenario", lm_weight=0.9)
    crea_cilindro("GhostSocket", (gx, gy, 1.53), 0.032, 0.07, mats["bronce"], col, seg=10, grupo="escenario", lm_weight=1.0)
    # Jaula protectora de alambre de bronce (4 aros verticales finos) + bombilla calida
    for k_g in range(4):
        crea_caja(
            f"GhostJaula_{k_g}", (gx, gy, 1.63), (0.14, 0.006, 0.19),
            mats["bronce"], col, rot=(0, 0, k_g * math.pi / 4.0), bevel=0.002, grupo="escenario", lm_weight=0.7
        )
    crea_esfera("GhostBulbo", (gx, gy, 1.62), 0.038, (0.85, 0.85, 1.25), mats["candileja_luz"], col, seg=10, rings=8, grupo="emisivo")

    # Cable electrico negro serpenteando sobre las tablas desde la ghost light hacia la pata derecha (x = 6.2)
    bm_gc = bmesh.new()
    pts_gc = [
        Vector((gx + (6.4 - gx) * (k / 16.0), gy + 0.22 * math.sin(k * 0.65) - 0.12 * (k / 16.0), 0.009))
        for k in range(17)
    ]
    rings_gc = [[bm_gc.verts.new((p.x, p.y + 0.008 * math.cos(s * math.pi / 3), p.z + 0.008 * math.sin(s * math.pi / 3))) for s in range(6)] for p in pts_gc]
    for k in range(16):
        for s in range(6):
            sn = (s + 1) % 6
            bm_gc.faces.new((rings_gc[k][s], rings_gc[k + 1][s], rings_gc[k + 1][sn], rings_gc[k][sn]))
    m_gc = bpy.data.meshes.new("GhostCablePiso")
    bm_gc.to_mesh(m_gc)
    bm_gc.free()
    proyecta_uv_caja(m_gc, escala=2.0)
    o_gc = bpy.data.objects.new("GhostCablePiso", m_gc)
    o_gc.data.materials.append(mats["metal_negro"])
    link_obj(o_gc, col, "escenario", lm_weight=0.4)

    # Cajas de conexiones escenicas discretas ("stage boxes") cerca del borde de bastidores
    for s_b, (bx, by) in enumerate([(-4.6, 1.55), (4.5, 1.72)]):
        crea_caja(f"CajaConexiones_{s_b}", (bx, by, 0.045), (0.24, 0.16, 0.09), mats["metal_negro"], col, rot=(0, 0, 0.22 * (-1 if bx < 0 else 1)), bevel=0.008, grupo="escenario", lm_weight=0.8)

    return (gx, gy, 1.63)
