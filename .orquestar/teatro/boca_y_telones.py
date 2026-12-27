"""
Vuelta 1: Boca del escenario monumental tallada con perfil arquitectonico verdadero, relieve 3D
de hojas de acanto, enjutas barrocas, cartela de clave, entablamento con modillones, y telones
con caida pesada de tela creible, dobladillos, pasamaneria/flecos dorados y abrazaderas con borlas.
"""

import os
import math
import random
import bpy
import bmesh
from mathutils import Vector

from mat_teatro import (
    link_obj,
    proyecta_uv_caja,
    crea_caja,
    crea_cilindro,
    crea_cartela_relieve,
    sample_height_map,
    eval_height,
)


def curva_arco_intrados(A, H, R=1.70, n_recto=14, n_curva=20, n_top=32):
    """
    Devuelve lista de puntos (x, z, s_dist) a lo largo del intrados de la boca del escenario:
    jambas verticales desde z=0 hasta z=H-R, hombros curvos de radio R, y dintel rebajado suave.
    """
    pts_xz = []
    for i in range(n_recto):
        pts_xz.append((-A, (H - R) * (i / n_recto)))
    for i in range(n_curva):
        th = math.pi - (math.pi / 2.0) * (i / (n_curva - 1))
        pts_xz.append((-(A - R) + R * math.cos(th), (H - R) + R * math.sin(th)))
    for i in range(1, n_top):
        u = i / n_top
        x = -(A - R) + 2.0 * (A - R) * u
        pts_xz.append((x, H + 0.24 * math.sin(u * math.pi)))
    for i in range(n_curva):
        th = math.pi / 2.0 - (math.pi / 2.0) * (i / (n_curva - 1))
        pts_xz.append(((A - R) + R * math.cos(th), (H - R) + R * math.sin(th)))
    for i in range(1, n_recto + 1):
        pts_xz.append((A, (H - R) * (1.0 - i / n_recto)))

    out = []
    s = 0.0
    for k, (x, z) in enumerate(pts_xz):
        if k > 0:
            s += math.hypot(x - pts_xz[k - 1][0], z - pts_xz[k - 1][1])
        out.append((x, z, s))
    return out


def crea_boca_escenario(SALA, mats, col):
    """
    Construye el portico completo de la embocadura:
    - Plintos / basamentos escalonados de madera noble y bronce a nivel de sala y tablas
    - Moldura compuesta de 25 tramos (listeles rectos + escocias sombreadas + banda central ancha
      con relieve 3D real desplazado por talla_oro_acanto_Height.jpg)
    - Enjutas triangulares en las esquinas superiores con panel de damasco y cartelas en relieve
    - Pilastras laterales cajeadas con capiteles/mensulas y gran entablamento superior con friso
      continuo tallado y 38 modillones dorados bajo el techo.
    """
    A = SALA["ancho"] / 2.0   # 7.0 m
    H = SALA["alto"]          # 7.0 m
    PISO = SALA["piso"]       # -0.9 m
    W_EXT = A + 1.18          # 8.18 m borde exterior del marco tallado
    Z_EXT = H + 1.34          # 8.34 m borde superior del marco tallado

    arco = curva_arco_intrados(A, H, R=1.72, n_recto=18, n_curva=24, n_top=40)
    h_frieze = sample_height_map(os.path.join("talla_oro_acanto", "talla_oro_acanto_Height.jpg"))

    # Perfil seccional verdadero de arquitectura Beaux-Arts:
    # (off_n desde el intrados hacia afuera 0..1.14 m, off_y hacia la sala negativa, mat_slot, v_tex, sharp)
    # mat_slot 0 = oro (molduras), mat_slot 1 = oro_tallado (banda central con relieve 3D de acantos)
    perfil = [
        (0.00,  0.42, 0, 0.00, True),   # forro profundo hacia telon
        (0.00, -0.02, 0, 0.02, True),   # canto interior
        (0.05, -0.08, 0, 0.04, False),  # primer bocel interior
        (0.10, -0.06, 0, 0.06, True),   # listel
        (0.15, -0.14, 0, 0.09, False),  # escocia sombreada
        (0.21, -0.20, 0, 0.13, True),   # escalon vivo
        (0.25, -0.18, 1, 0.16, True),   # inicio friso tallado (ovas/perlas inf)
        (0.32, -0.19, 1, 0.25, False),
        (0.40, -0.20, 1, 0.36, False),
        (0.48, -0.205, 1, 0.47, False), # centro hojas de acanto en relieve 3D
        (0.56, -0.205, 1, 0.58, False),
        (0.64, -0.20, 1, 0.69, False),
        (0.72, -0.19, 1, 0.80, False),
        (0.79, -0.18, 1, 0.90, True),   # fin friso tallado (ovas/perlas sup)
        (0.83, -0.25, 0, 0.92, True),   # listel saliente exterior que proyecta sombra
        (0.90, -0.29, 0, 0.95, False),  # gran toro/bocel exterior
        (0.97, -0.25, 0, 0.97, True),   # filete
        (1.04, -0.15, 0, 0.98, False),  # gola reversa
        (1.10, -0.12, 0, 0.99, True),   # listel de cierre
        (1.14, -0.03, 0, 1.00, True),   # entrega al muro/enjuta
    ]

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    n_pts = len(arco)

    for idx, (x, z, s_dist) in enumerate(arco):
        if idx == 0:
            dx, dz = arco[1][0] - x, arco[1][1] - z
        elif idx == n_pts - 1:
            dx, dz = x - arco[idx - 1][0], z - arco[idx - 1][1]
        else:
            dx = arco[idx + 1][0] - arco[idx - 1][0]
            dz = arco[idx + 1][1] - arco[idx - 1][1]
        L = math.hypot(dx, dz) or 1.0
        # Normal hacia el exterior del arco en el plano XZ
        nx, nz = -dz / L, dx / L
        u_tex = s_dist / 1.15  # 1 repeticion completa del friso cada 1.15 m

        ring = []
        for (off_n, off_y, m_slot, v_tex, is_sharp) in perfil:
            disp = 0.0
            if m_slot == 1 and 0.27 <= off_n <= 0.77:
                hv = eval_height(h_frieze, u_tex, v_tex, wrap_u=True, wrap_v=False)
                disp = (hv - 0.35) * 0.042  # 4.2 cm de relieve escultorico real!
            vx = x + nx * off_n
            vy = off_y - disp
            vz = z + nz * off_n
            vert = bm.verts.new((vx, vy, vz))
            ring.append((vert, u_tex, v_tex, m_slot, is_sharp))
        rings.append(ring)

    for i in range(n_pts - 1):
        for j in range(len(perfil) - 1):
            v00, u00, vt00, ms0, sh0 = rings[i][j]
            v10, u10, vt10, _, _ = rings[i + 1][j]
            v11, u11, vt11, ms1, sh1 = rings[i + 1][j + 1]
            v01, u01, vt01, _, _ = rings[i][j + 1]
            f = bm.faces.new((v00, v10, v11, v01))
            f.material_index = 1 if (ms0 == 1 and ms1 == 1) else 0
            f.smooth = not (sh0 and sh1)
            for loop, uv in zip(f.loops, ((u00, vt00), (u10, vt10), (u11, vt11), (u01, vt01))):
                loop[uv_layer].uv = uv

    outer_ring_coords = [r[-1][0].co.copy() for r in rings]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh_arco = bpy.data.meshes.new("MarcoProscenioOro")
    bm.to_mesh(mesh_arco)
    bm.free()
    obj_arco = bpy.data.objects.new("MarcoProscenioOro", mesh_arco)
    obj_arco.data.materials.append(mats["oro"])
    obj_arco.data.materials.append(mats["oro_tallado"])
    link_obj(obj_arco, col, "escenario", lm_weight=2.2)

    # Cartela central barroca en la clave del arco (x=0, z=H+0.78)
    crea_cartela_relieve(
        "CartelaClaveProscenio", (0.0, -0.27, H + 0.78),
        1.45, 0.96, 0.085, mats["medallon_oro"], col,
        res_u=40, res_v=40, horizontal=True, grupo="escenario", lm_weight=2.2
    )

    # Enjutas triangulares (spandrels) y marco rectangular exterior que inscribe el arco curvo!
    bm_sp = bmesh.new()
    for idx in range(n_pts - 1):
        v_in0 = outer_ring_coords[idx]
        v_in1 = outer_ring_coords[idx + 1]
        # Proyectar hacia las esquinas del rectangulo W_EXT x Z_EXT
        def proy_rect(pt):
            if pt.x < -A + 0.05 and pt.z < H - 1.65:
                return Vector((-W_EXT, -0.02, pt.z))
            if pt.x > A - 0.05 and pt.z < H - 1.65:
                return Vector((W_EXT, -0.02, pt.z))
            # Mapear hombro curvo a la esquina rectangular superior correspondiente
            sx = -W_EXT if pt.x < -A + 1.8 else (W_EXT if pt.x > A - 1.8 else pt.x * (W_EXT / max(1.0, A)))
            sz = Z_EXT if abs(pt.x) < A - 0.4 else max(pt.z, min(Z_EXT, pt.z + 0.85))
            if abs(pt.x) >= A - 1.85 and pt.z >= H - 1.8:
                sx = (-1.0 if pt.x < 0 else 1.0) * W_EXT
                sz = Z_EXT
            return Vector((sx, -0.02, sz))

        p_out0 = proy_rect(v_in0)
        p_out1 = proy_rect(v_in1)
        va = bm_sp.verts.new((v_in0.x, -0.02, v_in0.z))
        vb = bm_sp.verts.new((v_in1.x, -0.02, v_in1.z))
        vc = bm_sp.verts.new(p_out1)
        vd = bm_sp.verts.new(p_out0)
        if (va.co - vd.co).length > 1e-3 or (vb.co - vc.co).length > 1e-3:
            bm_sp.faces.new((vd, vc, vb, va))
    bmesh.ops.remove_doubles(bm_sp, verts=bm_sp.verts[:], dist=0.005)
    bmesh.ops.recalc_face_normals(bm_sp, faces=bm_sp.faces[:])
    mesh_sp = bpy.data.meshes.new("EnjutasProscenio")
    bm_sp.to_mesh(mesh_sp)
    bm_sp.free()
    proyecta_uv_caja(mesh_sp, escala=0.75)
    obj_sp = bpy.data.objects.new("EnjutasProscenio", mesh_sp)
    obj_sp.data.materials.append(mats["damasco"])
    link_obj(obj_sp, col, "escenario", lm_weight=1.6)

    # Medallones tallados en las dos enjutas superiores (esquinas entre el arco y el marco recto)
    for lado in (-1, 1):
        crea_cartela_relieve(
            f"MedallonEnjuta_{lado}", (lado * (A + 0.34), -0.06, H + 0.56),
            0.92, 0.88, 0.055, mats["medallon_oro"], col,
            rot=(0, math.radians(lado * -22.0), 0), res_u=30, res_v=30,
            horizontal=False, grupo="escenario", lm_weight=1.8
        )

    # Marco exterior recto moldurado + pilastras laterales acanaladas + plintos de arranque
    W_WALL = 12.6
    for lado in (-1, 1):
        # Plinto / basamento arquitectonico que baja hasta el piso de sala (PISO = -0.90)
        crea_caja(
            f"PlintoBaseSala_{lado}", (lado * (A + 0.58), -0.18, (PISO + 0.06) / 2.0),
            (1.30, 0.52, abs(PISO) + 0.06), mats["madera"], col, bevel=0.015, grupo="escenario", lm_weight=1.5
        )
        crea_caja(
            f"PlintoZocaloBronce_{lado}", (lado * (A + 0.58), -0.19, PISO + 0.07),
            (1.34, 0.55, 0.14), mats["bronce"], col, bevel=0.012, grupo="escenario", lm_weight=1.4
        )
        # Dado moldurado de arranque del arco con aristas arquitectonicas nitidas (bevel=0.006, no cojin inflado!)
        crea_caja(
            f"PlintoDadoOro_{lado}", (lado * (A + 0.58), -0.17, 0.34),
            (1.24, 0.46, 0.68), mats["oro"], col, bevel=0.006, seg_bevel=1, grupo="escenario", lm_weight=1.8
        )
        crea_caja(
            f"PlintoTablero_{lado}", (lado * (A + 0.58), -0.405, 0.34),
            (0.92, 0.025, 0.44), mats["oro_tallado"], col, bevel=0.004, seg_bevel=1, grupo="escenario", uv_escala=0.9, lm_weight=1.8
        )
        crea_caja(
            f"PlintoCornisa_{lado}", (lado * (A + 0.58), -0.20, 0.71),
            (1.34, 0.54, 0.08), mats["oro"], col, bevel=0.006, seg_bevel=1, grupo="escenario", lm_weight=1.8
        )
        # Pilastra exterior que enmarca verticalmente el portico hasta el entablamento
        crea_caja(
            f"PilastraPortico_{lado}", (lado * (W_EXT + 0.22), -0.12, 4.15),
            (0.44, 0.28, 8.35), mats["oro"], col, bevel=0.018, grupo="escenario", lm_weight=1.5
        )
        # Acanaladuras oscuras/doradas en la pilastra (3 estrias verticales)
        for k_fl in (-0.11, 0.0, 0.11):
            crea_caja(
                f"EstriaPilastra_{lado}_{k_fl:.2f}", (lado * (W_EXT + 0.22) + k_fl, -0.25, 4.20),
                (0.045, 0.04, 7.20), mats["bronce"], col, bevel=0.008, grupo="escenario", lm_weight=1.0
            )
        # Capitel / mensula compuesta arriba de la pilastra
        crea_caja(
            f"CapitelPortico_{lado}", (lado * (W_EXT + 0.22), -0.24, Z_EXT + 0.18),
            (0.58, 0.46, 0.38), mats["oro"], col, bevel=0.022, grupo="escenario", lm_weight=1.5
        )

        # Muro lateral entre portico (8.40 m) y pared de sala (12.6 m) revestido en boiserie y damasco
        ancho_lat = W_WALL - (W_EXT + 0.40)
        x_lat = lado * ((W_EXT + 0.40) + ancho_lat / 2.0)
        crea_caja(
            f"MuroEmbocaduraInf_{lado}", (x_lat, -0.02, 1.35),
            (ancho_lat + 0.1, 0.20, 4.55), mats["madera"], col, grupo="escenario", uv_escala=0.65, lm_weight=1.2
        )
        crea_caja(
            f"MuroEmbocaduraSup_{lado}", (x_lat, -0.02, 7.50),
            (ancho_lat + 0.1, 0.20, 7.80), mats["damasco"], col, grupo="escenario", uv_escala=0.75, lm_weight=1.2
        )
        # Cuarterones de boiserie en la parte baja junto a los escalones del escenario
        crea_caja(
            f"BoiserieMarcoEmb_{lado}", (lado * 9.55, -0.13, 1.55),
            (1.55, 0.05, 2.50), mats["madera"], col, bevel=0.015, grupo="escenario", uv_escala=0.7, lm_weight=1.3
        )

    # Entablamento clasico superior sobre todo el frente (z = 8.34 .. 11.40)
    # 1. Arquitrabe escalonado
    crea_caja("ArquitrabeInf", (0.0, -0.18, Z_EXT + 0.14), (17.6, 0.38, 0.24), mats["oro"], col, bevel=0.018, grupo="escenario", lm_weight=1.6)
    crea_caja("ArquitrabeSup", (0.0, -0.24, Z_EXT + 0.34), (17.9, 0.48, 0.18), mats["oro"], col, bevel=0.018, grupo="escenario", lm_weight=1.6)

    # 2. Gran friso horizontal tallado con hojas de acanto (UV exacto para talla_oro_acanto!)
    bm_fr = bmesh.new()
    uv_fr = bm_fr.loops.layers.uv.new("UVMap")
    w_fr = 17.8
    h_fr = 0.64
    z_fr0 = Z_EXT + 0.44
    n_seg_fr = 28
    for k in range(n_seg_fr):
        u0, u1 = k / n_seg_fr, (k + 1) / n_seg_fr
        x0, x1 = -w_fr / 2.0 + w_fr * u0, -w_fr / 2.0 + w_fr * u1
        va = bm_fr.verts.new((x0, -0.16, z_fr0))
        vb = bm_fr.verts.new((x1, -0.16, z_fr0))
        vc = bm_fr.verts.new((x1, -0.16, z_fr0 + h_fr))
        vd = bm_fr.verts.new((x0, -0.16, z_fr0 + h_fr))
        f = bm_fr.faces.new((va, vb, vc, vd))
        # 14 repeticiones limpias del friso a lo largo de los 17.8 m
        for loop, uv in zip(f.loops, ((u0 * 14.0, 0.0), (u1 * 14.0, 0.0), (u1 * 14.0, 1.0), (u0 * 14.0, 1.0))):
            loop[uv_fr].uv = uv
    mesh_fr = bpy.data.meshes.new("FrisoAcantoProscenio")
    bm_fr.to_mesh(mesh_fr)
    bm_fr.free()
    obj_fr = bpy.data.objects.new("FrisoAcantoProscenio", mesh_fr)
    obj_fr.data.materials.append(mats["oro_tallado"])
    link_obj(obj_fr, col, "escenario", lm_weight=1.8)

    # 3. Cornisa saliente con 34 modillones dorados + remate hasta el techo (z = 11.40)
    z_corn = z_fr0 + h_fr + 0.16
    crea_caja("CornisaProscenio", (0.0, -0.34, z_corn), (18.4, 0.72, 0.28), mats["oro"], col, bevel=0.022, grupo="escenario", lm_weight=1.6)
    n_mod = 34
    for m_i in range(n_mod):
        mx = -8.6 + 17.2 * (m_i / (n_mod - 1))
        crea_caja(
            f"ModillonProsc_{m_i}", (mx, -0.27, z_corn - 0.18),
            (0.11, 0.34, 0.14), mats["oro"], col, bevel=0.014, grupo="escenario", lm_weight=0.8
        )
    # Atico / cierre superior entre cornisa (z ~ 9.8) y techo (z = 11.4)
    z_atico_mid = (z_corn + 0.14 + 11.42) / 2.0
    h_atico = 11.42 - (z_corn + 0.14)
    crea_caja("AticoProscenio", (0.0, -0.08, z_atico_mid), (25.0, 0.24, h_atico), mats["madera"], col, grupo="escenario", uv_escala=0.6, lm_weight=1.1)
    # Casetones / paneles de damasco en el atico
    for k_at in range(7):
        ax = -7.2 + k_at * 2.4
        crea_caja(f"PanelAtico_{k_at}", (ax, -0.21, z_atico_mid), (2.05, 0.04, h_atico - 0.34), mats["damasco"], col, grupo="escenario", uv_escala=0.8, lm_weight=1.1)
        crea_caja(f"MarcoAtico_{k_at}", (ax - 1.2, -0.23, z_atico_mid), (0.14, 0.08, h_atico - 0.18), mats["oro"], col, bevel=0.012, grupo="escenario", lm_weight=1.0)


def perfil_pliegue_tela(phase, peso=1.0):
    """
    Funcion de onda asimetrica de tela pesada (crestas amplias redondeadas hacia el espectador,
    valles profundos estrechos hacia atras, evitando la onda sinusoidal plastica).
    """
    s1 = math.sin(phase)
    s2 = 0.28 * math.cos(2.0 * phase)
    s3 = -0.11 * math.sin(3.0 * phase + 0.4)
    return (s1 + s2 + s3) * peso


def crea_telones_y_foro(SALA, mats, col):
    """
    Telones principales, bambalina drapeada con cascadas y flecos dorados, faldilla plisada,
    patas de molton negro, bambalinas tecnicas y telon de foro con peso real.
    """
    A = SALA["ancho"] / 2.0  # 7.0 m
    H = SALA["alto"]         # 7.0 m
    F = SALA["fondo"]        # 8.0 m

    # 1. TELONES PRINCIPALES LATERALES RECOGIDOS CON PESO, QUIEBRE EN EL PISO Y BORLA TRENZADA
    for lado in (-1, 1):
        rng = random.Random(1890 + (0 if lado < 0 else 77))
        # Amplitudes y desfases ligeramente distintos por pliegue para romper simetria mecanica
        n_folds = 11
        amp_harm = [rng.uniform(0.82, 1.22) for _ in range(n_folds + 2)]
        pha_harm = [rng.uniform(-0.28, 0.28) for _ in range(n_folds + 2)]

        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        nu, nv = 46, 30
        grid = []

        v_tie = 0.69  # altura de la abrazadera (z ~ 2.22 m sobre las tablas)
        for j in range(nv + 1):
            v = j / nv
            # Caida vertical desde z=7.25 hasta z=0.005 (apoyando con quiebre en las tablas!)
            z = 7.25 * (1.0 - v)
            if z < 0.14:
                # Quiebre suave ("break") al apoyarse sobre el entarimado
                z = max(0.004, z * 0.85)

            if v <= v_tie:
                t = v / v_tie
                # Catenaria elegante del borde interior del telon abierto
                inner_span = 3.55 * (1.0 - 0.69 * (t ** 1.42))
            else:
                t = (v - v_tie) / (1.0 - v_tie)
                # Faldon inferior que abre ligeramente y cae con aplomo
                inner_span = 3.55 * (0.31 + 0.16 * (math.sin(t * math.pi * 0.58) ** 0.85))

            pinch = math.exp(-((v - v_tie) / 0.075) ** 2)
            # Abombamiento por gravedad ("blousing") justo encima de la abrazadera
            blouse = 0.11 * math.exp(-((v - (v_tie - 0.08)) / 0.07) ** 2)
            # Quiebre hacia adelante/atras en los ultimos 18 cm al rozar las tablas
            floor_break = max(0.0, (v - 0.965) / 0.035)

            row = []
            for i in range(nu + 1):
                u = i / nu
                # Agrupar mas tela cerca de la abrazadera y del borde interior
                u_warp = u + 0.045 * math.sin(u * math.pi) * pinch
                x_base = lado * (A + 0.22 - u_warp * inner_span)

                f_pos = u * n_folds
                f_idx = min(n_folds, int(f_pos))
                f_frac = f_pos - f_idx
                local_amp = amp_harm[f_idx] * (1.0 - f_frac) + amp_harm[f_idx + 1] * f_frac
                local_pha = pha_harm[f_idx] * (1.0 - f_frac) + pha_harm[f_idx + 1] * f_frac

                phase = f_pos * 2.0 * math.pi + local_pha + 0.32 * math.sin(v * 3.2 + u * 2.5)
                amp = (0.14 + 0.075 * u) * local_amp * (1.0 - 0.54 * pinch) * (0.78 + 0.30 * v)
                wave = perfil_pliegue_tela(phase, amp)
                micro = 0.018 * math.sin(u * 37.0 + v * 6.0) * (1.0 - 0.4 * pinch)

                y_pos = 0.62 + wave + micro - blouse * (0.4 + 0.6 * u) - 0.09 * floor_break * math.cos(phase)
                x_shift = lado * (0.034 * math.cos(phase) * (1.0 - 0.6 * pinch) + 0.04 * blouse * u)
                row.append(bm.verts.new((x_base + x_shift, y_pos, z)))
            grid.append(row)

        for j in range(nv):
            for i in range(nu):
                q = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
                f = bm.faces.new(q if lado < 0 else tuple(reversed(q)))
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_layer].uv = (co.x * 0.85, co.z * 0.85)

        # Dobladillo inferior grueso y cenefa dorada en el bajo del telon
        hem_edges = []
        for i in range(nu):
            for e in grid[nv][i].link_edges:
                if grid[nv][i + 1] in e.verts:
                    hem_edges.append(e)
        if hem_edges:
            ext = bmesh.ops.extrude_edge_only(bm, edges=hem_edges)
            for g in ext["geom"]:
                if isinstance(g, bmesh.types.BMVert):
                    g.co.y += 0.045
                    g.co.z = max(0.002, g.co.z)

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        for f in bm.faces:
            if f.normal.y > 0.15:
                f.normal_flip()
        mesh = bpy.data.meshes.new(f"TelonLado_{lado}")
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(f"TelonLado_{lado}", mesh)
        obj.data.materials.append(mats["telon"])
        link_obj(obj, col, "escenario", lm_weight=2.0)

        # ABRAZADERA TRENZADA DORADA + BORLA COLGANTE ("TASSEL")
        z_tie = 7.25 * (1.0 - v_tie)
        span_tie = 3.55 * 0.31
        bm_c = bmesh.new()
        n_c = 28
        pts_c = []
        for k in range(n_c + 1):
            tk = k / n_c
            ang_wrap = tk * math.pi
            xk = lado * (A + 0.20 - tk * (span_tie + 0.14))
            yk = 0.60 - 0.24 * math.sin(ang_wrap)
            zk = z_tie + 0.14 * (1.0 - tk) - 0.11 * math.sin(ang_wrap)
            pts_c.append(Vector((xk, yk, zk)))

        rings_c = []
        for k, pt in enumerate(pts_c):
            twist = k * 0.85
            ring = []
            for s in range(10):
                a = s * 2.0 * math.pi / 10.0
                # Seccion lobulada de cordon trenzado de 3 cabos!
                r_braid = 0.038 * (1.0 + 0.22 * math.cos(3.0 * a + twist))
                ring.append(bm_c.verts.new((pt.x, pt.y + r_braid * math.cos(a), pt.z + r_braid * math.sin(a))))
            rings_c.append(ring)
        for k in range(n_c):
            for s in range(10):
                sn = (s + 1) % 10
                bm_c.faces.new((rings_c[k][s], rings_c[k + 1][s], rings_c[k + 1][sn], rings_c[k][sn]))
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces[:])
        mesh_c = bpy.data.meshes.new(f"AbrazaderaTelon_{lado}")
        bm_c.to_mesh(mesh_c)
        bm_c.free()
        proyecta_uv_caja(mesh_c, escala=3.0)
        mesh_c.polygons.foreach_set('use_smooth', [True] * len(mesh_c.polygons))
        obj_c = bpy.data.objects.new(f"AbrazaderaTelon_{lado}", mesh_c)
        obj_c.data.materials.append(mats["oro"])
        link_obj(obj_c, col, "escenario", lm_weight=1.2)

        # Borla colgante vertical desde el nudo interior de la abrazadera
        pt_borla = pts_c[int(n_c * 0.72)]
        crea_cilindro(f"BorlaCabeza_{lado}", (pt_borla.x, pt_borla.y - 0.02, pt_borla.z - 0.08), 0.052, 0.10, mats["oro"], col, seg=12, r2=0.036, grupo="escenario", lm_weight=1.0)
        crea_cilindro(f"BorlaFaldon_{lado}", (pt_borla.x, pt_borla.y - 0.02, pt_borla.z - 0.25), 0.068, 0.26, mats["oro"], col, seg=14, r2=0.042, grupo="escenario", lm_weight=1.0)

    # 2. BAMBALINA SUPERIOR IMPERIAL: 5 FESTONES EN CATENARIA + COLAS PLISADAS ("JABOTS") + FLECO DORADO
    n_swags = 5
    swag_w = (2.0 * A) / n_swags
    for s in range(n_swags):
        x0 = -A + s * swag_w
        caida = 1.56 if s == 2 else (1.44 if s in (1, 3) else 1.28)
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        nu, nv = 32, 22
        grid = []
        borde_inf = []
        for j in range(nv + 1):
            v = j / nv
            row = []
            for i in range(nu + 1):
                u = i / nu
                x = x0 + u * swag_w
                arch_top = 0.24 * math.sin(((x + A) / (2.0 * A)) * math.pi)
                z_top = H + 0.16 + arch_top
                # Curva catenaria pesada real en lugar de seno simple
                u_c = (u - 0.5) * 2.0
                sag = max(0.0, 1.0 - (math.cosh(u_c * 1.35) - 1.0) / (math.cosh(1.35) - 1.0))
                # 6 pliegues internos concentricos dentro de cada feston
                pleat = perfil_pliegue_tela(v * 5.5 * 2.0 * math.pi + 0.4 * sag, 0.072 * sag + 0.018)
                z = z_top - v * (0.34 + caida * sag) + 0.025 * pleat
                y = 0.42 + pleat - 0.08 * math.sin(v * math.pi) * sag
                vert = bm.verts.new((x, y, z))
                row.append(vert)
                if j == nv:
                    borde_inf.append(Vector((x, y, z)))
            grid.append(row)

        for j in range(nv):
            for i in range(nu):
                f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                for loop in f.loops:
                    loop[uv_layer].uv = (loop.vert.co.x * 0.9, loop.vert.co.z * 0.9)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        for f in bm.faces:
            if f.normal.y > 0:
                f.normal_flip()
        mesh = bpy.data.meshes.new(f"BambalinaFeston_{s}")
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(f"BambalinaFeston_{s}", mesh)
        obj.data.materials.append(mats["telon"])
        link_obj(obj, col, "escenario", lm_weight=1.8)

        # Pasamaneria / cordon y fleco fino discreto en bronce viejo (3.6 cm, senorial, sin tira amarilla gruesa!)
        bm_fl = bmesh.new()
        uv_fl = bm_fl.loops.layers.uv.new("UVMap")
        h_fleco = 0.036
        top_v = [bm_fl.verts.new((p.x, p.y - 0.008, p.z + 0.006)) for p in borde_inf]
        bot_v = [bm_fl.verts.new((p.x, p.y - 0.007 + 0.005 * math.sin(k * 3.7), p.z - h_fleco)) for k, p in enumerate(borde_inf)]
        for k in range(len(borde_inf) - 1):
            f = bm_fl.faces.new((bot_v[k], bot_v[k + 1], top_v[k + 1], top_v[k]))
            if f.normal.y > 0:
                f.normal_flip()
            u0, u1 = k * 0.25, (k + 1) * 0.25
            for loop, uv in zip(f.loops, ((u0, 0.0), (u1, 0.0), (u1, 0.14), (u0, 0.14))):
                loop[uv_fl].uv = uv
        mesh_fl = bpy.data.meshes.new(f"FlecoFeston_{s}")
        bm_fl.to_mesh(mesh_fl)
        bm_fl.free()
        obj_fl = bpy.data.objects.new(f"FlecoFeston_{s}", mesh_fl)
        obj_fl.data.materials.append(mats["bronce"])
        link_obj(obj_fl, col, "escenario", lm_weight=1.2)

    # Colas plisadas en cascada ("jabots") en las 4 uniones entre festones
    for j_idx in range(1, n_swags):
        xj = -A + j_idx * swag_w
        arch_top = 0.24 * math.sin(((xj + A) / (2.0 * A)) * math.pi)
        z_top = H + 0.15 + arch_top
        bm_j = bmesh.new()
        uv_j = bm_j.loops.layers.uv.new("UVMap")
        nu_j, nv_j = 14, 12
        g_j = []
        for r in range(nv_j + 1):
            vr = r / nv_j
            row = []
            for c in range(nu_j + 1):
                uc = (c / nu_j - 0.5) * 2.0
                w_j = 0.32 * (1.0 - 0.35 * vr)
                # Mas largo en el centro del jabot (punta en V invertida / cascada)
                drop = 1.45 - 0.42 * abs(uc)
                zj = z_top - vr * drop
                yj = 0.34 + 0.055 * math.cos(uc * 3.5 * math.pi)
                row.append(bm_j.verts.new((xj + uc * w_j, yj, zj)))
            g_j.append(row)
        for r in range(nv_j):
            for c in range(nu_j):
                f = bm_j.faces.new((g_j[r][c], g_j[r][c + 1], g_j[r + 1][c + 1], g_j[r + 1][c]))
                for loop in f.loops:
                    loop[uv_j].uv = (loop.vert.co.x, loop.vert.co.z)
        bmesh.ops.recalc_face_normals(bm_j, faces=bm_j.faces[:])
        mj = bpy.data.meshes.new(f"BambalinaJabot_{j_idx}")
        bm_j.to_mesh(mj)
        bm_j.free()
        mj.polygons.foreach_set('use_smooth', [True] * len(mj.polygons))
        oj = bpy.data.objects.new(f"BambalinaJabot_{j_idx}", mj)
        oj.data.materials.append(mats["telon"])
        link_obj(oj, col, "escenario", lm_weight=1.4)

    # Faldilla plisada trasera de terciopelo con cenefa dorada inferior (como en assets/img/divine/vip.webp!)
    bm_fal = bmesh.new()
    uv_fal = bm_fal.loops.layers.uv.new("UVMap")
    nu_f, nv_f = 96, 10
    rng_f = random.Random(1912)
    amps_f = [rng_f.uniform(0.8, 1.25) for _ in range(32)]
    g_f = []
    for j in range(nv_f + 1):
        v = j / nv_f
        z = 7.35 - v * 1.92
        row = []
        for i in range(nu_f + 1):
            u = i / nu_f
            x = -A + 2.0 * A * u
            fp = u * 28.0
            fi = min(30, int(fp))
            amp_l = amps_f[fi] * (1.0 - (fp - fi)) + amps_f[fi + 1] * (fp - fi)
            wave = perfil_pliegue_tela(fp * 2.0 * math.pi, 0.085 * amp_l * (0.65 + 0.35 * v))
            row.append(bm_fal.verts.new((x, 0.82 + wave, z)))
        g_f.append(row)
    for j in range(nv_f):
        for i in range(nu_f):
            f = bm_fal.faces.new((g_f[j][i], g_f[j][i + 1], g_f[j + 1][i + 1], g_f[j + 1][i]))
            for loop in f.loops:
                loop[uv_fal].uv = (loop.vert.co.x * 0.9, loop.vert.co.z * 0.9)
    bmesh.ops.recalc_face_normals(bm_fal, faces=bm_fal.faces[:])
    for f in bm_fal.faces:
        if f.normal.y > 0:
            f.normal_flip()
    m_fal = bpy.data.meshes.new("BambalinaFaldilla")
    bm_fal.to_mesh(m_fal)
    bm_fal.free()
    m_fal.polygons.foreach_set('use_smooth', [True] * len(m_fal.polygons))
    o_fal = bpy.data.objects.new("BambalinaFaldilla", m_fal)
    o_fal.data.materials.append(mats["telon"])
    link_obj(o_fal, col, "escenario", lm_weight=1.6)

    # 3. PATAS LATERALES DE MOLTON NEGRO (3 pares con pliegues irregulares y espesor) + BAMBALINAS NEGRAS
    for k, (py, pw) in enumerate([(1.95, 1.95), (4.05, 1.65), (6.05, 1.45)]):
        # Bambalina tecnica negra superior (oculta el techo de caja escenica como en un teatro real!)
        crea_caja(
            f"BambalinaNegra_{k}", (0.0, py - 0.12, 7.55),
            (15.6, 0.08, 1.85), mats["patas"], col, grupo="escenario", lm_weight=0.5
        )
        for lado in (-1, 1):
            rng_p = random.Random(300 + k * 17 + (0 if lado < 0 else 5))
            ph_off = rng_p.uniform(0, 6.28)
            bm_p = bmesh.new()
            uv_p = bm_p.loops.layers.uv.new("UVMap")
            nu_p, nv_p = 18, 14
            gp = []
            for j in range(nv_p + 1):
                v = j / nv_p
                z = 7.75 * (1.0 - v)
                row = []
                for i in range(nu_p + 1):
                    u = i / nu_p
                    xp = lado * (A + 0.55 - u * pw)
                    yp = py + perfil_pliegue_tela(u * 5.5 * 2.0 * math.pi + ph_off + 0.3 * v, 0.075 * (0.75 + 0.3 * v))
                    row.append(bm_p.verts.new((xp, yp, max(0.003, z))))
                gp.append(row)
            for j in range(nv_p):
                for i in range(nu_p):
                    q = (gp[j][i], gp[j][i + 1], gp[j + 1][i + 1], gp[j + 1][i])
                    f = bm_p.faces.new(q if lado < 0 else tuple(reversed(q)))
                    for loop in f.loops:
                        loop[uv_p].uv = (loop.vert.co.x, loop.vert.co.z)
            bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces[:])
            mp_m = bpy.data.meshes.new(f"Pata_{k}_{lado}")
            bm_p.to_mesh(mp_m)
            bm_p.free()
            mp_m.polygons.foreach_set('use_smooth', [True] * len(mp_m.polygons))
            op = bpy.data.objects.new(f"Pata_{k}_{lado}", mp_m)
            op.data.materials.append(mats["patas"])
            link_obj(op, col, "escenario", lm_weight=0.8)

    # 4. TELON DE FORO AL FONDO: PLIEGUES APERIODICOS IRREGULARES CON CAIDA PESADA, PANOS Y NORMALES HACIA -Y!
    rng_foro = random.Random(1933)
    n_knots = 30
    raw_widths = [rng_foro.uniform(0.50, 1.70) for _ in range(n_knots)]
    cum_phase = [0.0]
    for w_k in raw_widths:
        cum_phase.append(cum_phase[-1] + w_k)
    tot_w = cum_phase[-1]
    n_pleats_foro = 24.0
    cum_phase = [c / tot_w * n_pleats_foro for c in cum_phase]
    amps_foro = [rng_foro.uniform(0.52, 1.48) for _ in range(n_knots + 1)]

    bm_fo = bmesh.new()
    uv_fo = bm_fo.loops.layers.uv.new("UVMap")
    nu_fo, nv_fo = 112, 20
    g_fo = []
    for j in range(nv_fo + 1):
        v = j / nv_fo
        z = 7.95 * (1.0 - v)
        puddle = max(0.0, (v - 0.93) / 0.07)
        sag_weight = 0.55 + 0.55 * (v ** 0.75)
        row = []
        for i in range(nu_fo + 1):
            u = i / nu_fo
            x = -7.7 + 15.4 * u
            pos_k = u * n_knots
            ki = min(n_knots - 1, int(pos_k))
            kf = pos_k - ki
            fp = cum_phase[ki] * (1.0 - kf) + cum_phase[ki + 1] * kf
            amp_l = amps_foro[ki] * (1.0 - kf) + amps_foro[ki + 1] * kf

            drift = 0.44 * math.sin(v * 2.1 + ki * 1.3) * (v ** 0.8) + 0.18 * (v - 0.5) * math.cos(ki * 2.1)
            phase = fp * 2.0 * math.pi + drift
            amp = 0.19 * amp_l * sag_weight
            wave = perfil_pliegue_tela(phase, amp)
            macro_bow = -0.14 * math.sin(u * math.pi) * math.sin(v * math.pi * 0.85)
            sec = 0.038 * math.sin(fp * 5.7 * math.pi + v * 3.8) + 0.018 * math.cos(u * 43.0 - v * 5.0)
            puddle_kick = -0.11 * (puddle ** 1.4) * (0.35 + 0.65 * math.cos(phase + 0.5))
            y = F - 0.46 + wave + sec + macro_bow + puddle_kick
            x_pull = 0.032 * math.sin(phase) * sag_weight
            row.append(bm_fo.verts.new((x + x_pull, y, max(0.002, z))))
        g_fo.append(row)

    for j in range(nv_fo):
        for i in range(nu_fo):
            f = bm_fo.faces.new((g_fo[j][i], g_fo[j + 1][i], g_fo[j + 1][i + 1], g_fo[j][i + 1]))
            for loop in f.loops:
                loop[uv_fo].uv = (loop.vert.co.x * 0.75, loop.vert.co.z * 0.75)

    bmesh.ops.recalc_face_normals(bm_fo, faces=bm_fo.faces[:])
    for f in bm_fo.faces:
        if f.normal.y > 0:
            f.normal_flip()
    m_fo = bpy.data.meshes.new("TelonForo")
    bm_fo.to_mesh(m_fo)
    bm_fo.free()
    m_fo.polygons.foreach_set('use_smooth', [True] * len(m_fo.polygons))
    o_fo = bpy.data.objects.new("TelonForo", m_fo)
    o_fo.data.materials.append(mats["foro"])
    link_obj(o_fo, col, "escenario", lm_weight=2.2)

    return []
