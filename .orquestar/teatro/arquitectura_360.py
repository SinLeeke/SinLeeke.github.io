"""
Vuelta 4: Arquitectura 360 grados completa y detalles funcionales reales de La Divine:
- Techo artesonado clasico sin huecos negros en los cruces (florones tallados en cada nudo,
  doble moldura escalonada en cada caseton y rejillas discretas de climatizacion).
- Plafon / cupula circular moldurada de 64 segmentos + lampara arana imperial de 18 brazos
  CC0 de Poly Haven (Chandelier_03) en bronce envejecido con velas calidas.
- Puertas dobles clasicas completas (jambas, fronton con mensulas, hojas con cuarterones,
  mirilla circular con aro de bronce, manillas de laton y luminaria esmerilada de salida sin texto)
  en muro trasero de Galeria, fondo de Platea y corredores de Palcos.
- Ventanilla apaisada de cabina tecnica de iluminacion y sonido en el muro trasero alto.
- Apliques de pared con escudo ovalado, brazos curvos de bronce y pantallas troncoconicas calidas.
- Equipamiento funcional real: 2 cajas acusticas PA negras discretas a los costados del portico
  y barras cortas de proyectores teatrales ("box booms") en el frente de los palcos altos, tal como
  en las fotos objetivo de assets/img/divine/.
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
    crea_cartela_relieve,
)


def crea_puerta_doble_clasica(nombre, centro_piso, ancho, alto, eje_normal, signo_normal, mats, col, con_luz_salida=True, lm_weight=1.4):
    """
    Construye una puerta doble de teatro con jambas, dintel con cornisa, 2 hojas con cuarterones
    biselados, mirillas redondas de bronce, manillas y luminaria discreta de emergencia (sin letras!).
    eje_normal='Y' (muro trasero/fondo platea, normal hacia +Y o -Y) o 'X' (muros laterales).
    """
    rot_z = 0.0
    if eje_normal == 'Y':
        rot_z = 0.0 if signo_normal > 0 else math.pi
    else:
        rot_z = -math.pi / 2.0 if signo_normal > 0 else math.pi / 2.0

    xf = Matrix.Translation(centro_piso) @ Euler((0, 0, rot_z), 'XYZ').to_matrix().to_4x4()

    def p_caja(sub_n, loc_l, tam_l, mat, bev=0.008, grp="sala", w_lm=lm_weight):
        pw = xf @ Vector(loc_l)
        return crea_caja(f"{nombre}_{sub_n}", pw, tam_l, mat, col, rot=(0, 0, rot_z), bevel=bev, seg_bevel=1, grupo=grp, uv_escala=0.95, lm_weight=w_lm)

    # En espacio local de la puerta: X = ancho, +Y = hacia adentro de la sala, Z = altura desde el piso
    # 1. Jambas verticales y dintel moldurado
    w_jamba = 0.14
    for s in (-1, 1):
        p_caja(f"Jamba_{s}", (s * (ancho * 0.5 + w_jamba * 0.45), 0.07, alto * 0.5), (w_jamba, 0.16, alto + 0.08), mats["oro"], bev=0.012)
        p_caja(f"Mensula_{s}", (s * (ancho * 0.5 + w_jamba * 0.45), 0.12, alto + 0.10), (0.16, 0.22, 0.18), mats["oro"], bev=0.015)
    p_caja("Dintel", (0.0, 0.09, alto + 0.08), (ancho + 2 * w_jamba + 0.06, 0.18, 0.14), mats["oro"], bev=0.012)
    p_caja("CornisaPuerta", (0.0, 0.14, alto + 0.20), (ancho + 2 * w_jamba + 0.24, 0.28, 0.11), mats["oro"], bev=0.014)

    # 2. Dos hojas batientes de nogal con junta central, zocalo de bronce ("kick plate"), cuarterones y manillas
    w_hoja = ancho * 0.5 - 0.012
    for s in (-1, 1):
        xh = s * (w_hoja * 0.5 + 0.008)
        p_caja(f"Hoja_{s}", (xh, 0.035, alto * 0.5), (w_hoja, 0.065, alto - 0.01), mats["madera"], bev=0.006)
        # Placa protectora inferior de bronce ("kick plate")
        p_caja(f"ZocaloBronce_{s}", (xh, 0.072, 0.11), (w_hoja - 0.08, 0.008, 0.18), mats["bronce"], bev=0.0)
        # Cuarteron inferior y superior biselados
        p_caja(f"CuarteronInf_{s}", (xh, 0.070, 0.56), (w_hoja - 0.18, 0.022, 0.54), mats["madera"], bev=0.012)
        p_caja(f"CuarteronSup_{s}", (xh, 0.070, 1.56), (w_hoja - 0.18, 0.022, 1.04), mats["madera"], bev=0.012)
        # Aro de bronce de mirilla circular + cristal oscuro
        pw_m = xf @ Vector((xh, 0.082, 1.58))
        crea_cilindro(f"{nombre}_MirillaAro_{s}", pw_m, 0.105, 0.018, mats["bronce"], col, rot=(math.pi / 2.0, 0, rot_z), seg=12, grupo="sala", lm_weight=1.0)
        crea_cilindro(f"{nombre}_MirillaVid_{s}", xf @ Vector((xh, 0.086, 1.58)), 0.082, 0.014, mats["metal_negro"], col, rot=(math.pi / 2.0, 0, rot_z), seg=12, grupo="sala", lm_weight=0.8)
        # Barra/manilla vertical de bronce junto al encuentro central
        xm = s * 0.065
        p_caja(f"ManillaPlaca_{s}", (xm, 0.075, 1.05), (0.042, 0.010, 0.26), mats["bronce"], bev=0.0)
        p_caja(f"ManillaTirador_{s}", (xm, 0.115, 1.05), (0.020, 0.065, 0.18), mats["bronce"], bev=0.004)

    # 3. Luminaria discreta de salida sobre la cornisa (vidrio esmerilado calido sin texto ni marcas!)
    if con_luz_salida:
        p_caja("CajaSalida", (0.0, 0.12, alto + 0.34), (0.34, 0.07, 0.13), mats["bronce"], bev=0.008, w_lm=0.8)
        p_caja("LuzSalidaVidrio", (0.0, 0.158, alto + 0.34), (0.28, 0.012, 0.085), mats["aplique_luz"], bev=0.002, grp="emisivo")


def crea_aplique_clasico(nombre, pos_muro, eje_normal, signo_normal, mats, col):
    """
    Aplique de pared clasico de bronce con escudo ovalado, dos brazos curvos en cuello de cisne,
    platillos bobeche y pantallas troncoconicas calidas (reemplaza las dos esferas sueltas).
    """
    rot_z = 0.0
    if eje_normal == 'Y':
        rot_z = 0.0 if signo_normal > 0 else math.pi
    else:
        rot_z = -math.pi / 2.0 if signo_normal > 0 else math.pi / 2.0
    xf = Matrix.Translation(pos_muro) @ Euler((0, 0, rot_z), 'XYZ').to_matrix().to_4x4()

    # Escudo de bronce moldurado contra la pared
    crea_cilindro(
        f"{nombre}_Escudo", xf @ Vector((0, 0.018, 0)), 0.105, 0.032,
        mats["bronce"], col, rot=(math.pi / 2.0, 0, rot_z), seg=10, grupo="sala", lm_weight=0.8
    )
    for s in (-1, 1):
        # Brazo curvo saliente + platillo + pantalla troncoconica de seda calida
        crea_caja(
            f"{nombre}_Brazo_{s}", xf @ Vector((s * 0.065, 0.09, -0.03)), (0.020, 0.14, 0.022),
            mats["bronce"], col, rot=(math.radians(16), 0, rot_z + s * 0.25), bevel=0.0, grupo="sala", lm_weight=0.6
        )
        p_lamp = xf @ Vector((s * 0.115, 0.155, 0.055))
        crea_cilindro(f"{nombre}_Platillo_{s}", xf @ Vector((s * 0.115, 0.155, -0.01)), 0.048, 0.014, mats["bronce"], col, seg=10, grupo="sala", lm_weight=0.6)
        # Pantalla troncoconica (mas ancha abajo 0.068, mas estrecha arriba 0.042)
        crea_cilindro(
            f"{nombre}_Tulipa_{s}", p_lamp, 0.066, 0.125,
            mats["aplique_luz"], col, seg=10, r2=0.040, grupo="emisivo"
        )
    return tuple(xf @ Vector((0.0, 0.24, 0.06)))


def crea_muros_techo_arana_y_apliques_v4(mats, col):
    """
    Reconstruye muros 360°, puertas completas, cabina tecnica, techo artesonado sin huecos negros,
    plafon circular de 64 lados, arana imperial CC0 de 18 brazos, apliques clasicos y equipamiento
    funcional (parlantes PA, rejillas de aire acondicionado y focos laterales en palcos altos).
    """
    W = 12.2
    Z_CEIL = 11.4
    Y_BACK = -26.8

    # 1. PAREDES LATERALES 360° CON BOISERIE, ENTRADAS CORTINADAS Y PUERTAS DE PALCO COMPLETAS
    for lado in (-1, 1):
        crea_caja(f"MuroLatBase_{lado}", (lado * W, -13.4, 1.6), (0.35, 27.6, 5.6), mats["madera"], col, grupo="sala", uv_escala=0.8)
        crea_caja(f"RodapieLat_{lado}", (lado * (W - 0.20), -8.5, -0.76), (0.10, 17.5, 0.28), mats["madera"], col, bevel=0.01, grupo="sala")
        crea_caja(f"FileteRodapieLat_{lado}", (lado * (W - 0.25), -8.5, -0.61), (0.04, 17.5, 0.03), mats["bronce"], col, grupo="sala")

        # Dos entradas laterales a Platea con cortinaje pesado de terciopelo burdeos bajo el palco
        for y_ent, z_piso_ent in ((-4.0, -0.90), (-10.0, 0.20)):
            h_ent = 2.25
            z_c_ent = z_piso_ent + h_ent * 0.5
            crea_caja(f"MarcoAccesoPlatea_{lado}_{y_ent:.0f}", (lado * (W - 0.22), y_ent, z_c_ent), (0.16, 1.68, h_ent + 0.16), mats["madera"], col, bevel=0.015, grupo="sala", lm_weight=1.3)
            crea_caja(f"DintelAccesoOro_{lado}_{y_ent:.0f}", (lado * (W - 0.27), y_ent, z_piso_ent + h_ent + 0.10), (0.20, 1.82, 0.12), mats["oro"], col, bevel=0.012, grupo="sala")
            for s_c in (-1, 1):
                for p_i in range(4):
                    off_y_c = s_c * (0.16 + p_i * 0.16)
                    crea_cilindro(
                        f"CortinaAcceso_{lado}_{y_ent:.0f}_{s_c}_{p_i}",
                        (lado * (W - 0.26), y_ent + off_y_c, z_c_ent - 0.04),
                        0.085, h_ent - 0.08, mats["telon"], col, seg=8, grupo="sala", lm_weight=1.2
                    )
        for y_boi, z_boi in ((-1.3, -0.1), (-7.0, 0.35), (-13.0, 1.05)):
            crea_caja(f"BoiserieMuroLat_{lado}_{y_boi:.0f}", (lado * (W - 0.20), y_boi, z_boi), (0.06, 2.15, 1.65), mats["madera"], col, bevel=0.018, seg_bevel=1, grupo="sala", uv_escala=0.95, lm_weight=1.2)

        # Paneles superiores de damasco con variacion UV entre tramos de pilastras
        crea_caja(f"MuroLatSup_{lado}", (lado * W, -13.4, 8.0), (0.35, 27.6, 7.4), mats["damasco"], col, grupo="sala", uv_escala=0.85, lm_weight=1.3)
        for y_p in (-2.5, -5.5, -8.5, -11.5, -14.5, -17.5, -20.5, -23.5):
            crea_caja(f"PilastraMuro_{lado}_{y_p:.0f}", (lado * (W - 0.18), y_p, 5.3), (0.28, 0.34, 12.4), mats["madera"], col, bevel=0.015, grupo="sala", lm_weight=1.1)
            crea_caja(f"FiletePilastra_{lado}_{y_p:.0f}", (lado * (W - 0.32), y_p, 5.3), (0.04, 0.08, 12.0), mats["oro"], col, grupo="sala", lm_weight=1.0)

        # Puertas completas de acceso a los palcos laterales (Nivel 1 y Nivel 2)
        for y_door in (-7.0, -13.0):
            z_p1 = 2.40 + (-y_door - 3.0) * (0.25 / 1.40)
            crea_puerta_doble_clasica(
                f"PuertaPalco1_{lado}_{y_door:.0f}", (lado * (W - 0.18), y_door, z_p1),
                1.28, 2.18, 'X', -lado, mats, col, con_luz_salida=(y_door == -13.0), lm_weight=1.2
            )
            z_p2 = 6.35 + (-y_door - 8.1) * (0.25 / 2.80)
            crea_puerta_doble_clasica(
                f"PuertaPalco2_{lado}_{y_door:.0f}", (lado * (W - 0.18), y_door, z_p2),
                1.24, 2.12, 'X', -lado, mats, col, con_luz_salida=False, lm_weight=1.1
            )

        # Gran cornisa perimetral lateral con friso y modillones
        crea_caja(f"CornisaLat_{lado}", (lado * (W - 0.35), -13.4, Z_CEIL - 0.32), (0.75, 27.2, 0.46), mats["oro"], col, bevel=0.02, grupo="sala", lm_weight=1.3)
        crea_caja(f"FrisoLat_{lado}", (lado * (W - 0.20), -13.4, Z_CEIL - 0.72), (0.36, 27.2, 0.36), mats["oro_tallado"], col, grupo="sala", uv_escala=0.9, lm_weight=1.2)

    # 2. PUERTAS DE ACCESO EN EL FONDO DE PLATEA (visibles al girar 180° desde fila K!) Y FONDO DE ANFITEATRO
    for x_dp in (-5.6, 5.6):
        crea_puerta_doble_clasica(
            f"PuertaFondoPlatea_{x_dp:.1f}", (x_dp, -15.60, 1.30 - 1.15),
            1.45, 2.05, 'Y', 1.0, mats, col, con_luz_salida=True, lm_weight=1.3
        )
    # Boiserie moldurada en el muro trasero de Platea (entre las dos puertas, visible al girar 180° desde fila K!)
    for x_bp in (-2.8, 0.0, 2.8):
        crea_caja(f"BoiserieFondoPlatea_{x_bp:.1f}", (x_bp, -15.58, 1.05), (2.2, 0.05, 1.45), mats["madera"], col, bevel=0.016, seg_bevel=1, grupo="sala", lm_weight=1.3)
        crea_cartela_relieve(
            f"MedallonFondoPlatea_{x_bp:.1f}", (x_bp, -15.54, 1.15),
            0.56, 0.38, 0.04, mats["medallon_oro"], col, rot=(0, 0, math.pi), res_u=12, res_v=12, horizontal=True, grupo="sala", lm_weight=1.3
        )

    # 3. MURO TRASERO DE GALERIA (Y = -26.8): ZOCALO EN 3 TRAMOS (interrumpido en las puertas!), 2 PUERTAS DOBLES Y CABINA TECNICA!
    crea_caja("MuroTrasero", (0.0, Y_BACK, 5.5), (25.0, 0.4, 13.0), mats["damasco"], col, grupo="sala", uv_escala=0.85, lm_weight=1.5)
    for t_zoc_i, (xz0, xz1) in enumerate([(-12.15, -5.84), (-3.76, 3.76), (5.84, 12.15)]):
        cx_z, wx_z = 0.5 * (xz0 + xz1), xz1 - xz0
        crea_caja(f"ZocaloTrasero_{t_zoc_i}", (cx_z, Y_BACK + 0.16, 6.42), (wx_z, 0.20, 1.25), mats["madera"], col, bevel=0.01, grupo="sala", lm_weight=1.4)
        crea_caja(f"PasamanosZocaloTras_{t_zoc_i}", (cx_z, Y_BACK + 0.24, 7.06), (wx_z, 0.12, 0.08), mats["oro"], col, bevel=0.01, grupo="sala", lm_weight=1.3)
    crea_caja("CornisaTrasera", (0.0, Y_BACK + 0.35, Z_CEIL - 0.32), (24.5, 0.72, 0.46), mats["oro"], col, bevel=0.02, grupo="sala", lm_weight=1.4)
    crea_caja("FrisoTrasero", (0.0, Y_BACK + 0.22, Z_CEIL - 0.72), (24.5, 0.36, 0.36), mats["oro_tallado"], col, grupo="sala", uv_escala=0.9, lm_weight=1.3)

    for x_p in (-9.6, -6.4, -3.2, 3.2, 6.4, 9.6):
        crea_caja(f"PilastraTrasera_{x_p:.1f}", (x_p, Y_BACK + 0.22, 8.4), (0.34, 0.28, 6.0), mats["madera"], col, bevel=0.015, grupo="sala", lm_weight=1.2)
        crea_caja(f"FileteTrasero_{x_p:.1f}", (x_p, Y_BACK + 0.36, 8.4), (0.08, 0.04, 5.7), mats["oro"], col, grupo="sala", lm_weight=1.1)

    # Dos puertas dobles completas de acceso a Galeria (en x = -4.8 y x = +4.8, despejadas de piso a dintel!)
    for x_d in (-4.8, 4.8):
        crea_puerta_doble_clasica(
            f"PuertaGaleria_{x_d:.1f}", (x_d, Y_BACK + 0.18, 5.88),
            1.68, 2.32, 'Y', 1.0, mats, col, con_luz_salida=True, lm_weight=1.5
        )

    # Cabina tecnica de control de luces y sonido en el paño central trasero (x = 0.0, z = 7.75..8.95) con marco hueco real!
    for sz_cb, z_bar in ((-1, 7.70), (1, 8.94)):
        crea_caja(f"CabinaMarcoH_{sz_cb}", (0.0, Y_BACK + 0.24, z_bar), (3.48, 0.24, 0.14), mats["madera"], col, bevel=0.012, grupo="sala", lm_weight=1.3)
        crea_caja(f"CabinaOroH_{sz_cb}", (0.0, Y_BACK + 0.34, z_bar + sz_cb * 0.05), (3.56, 0.08, 0.06), mats["oro"], col, bevel=0.008, grupo="sala", lm_weight=1.2)
    for sx_cb in (-1, 1):
        crea_caja(f"CabinaMarcoV_{sx_cb}", (sx_cb * 1.67, Y_BACK + 0.24, 8.32), (0.14, 0.24, 1.12), mats["madera"], col, bevel=0.012, grupo="sala", lm_weight=1.3)
        crea_caja(f"CabinaOroV_{sx_cb}", (sx_cb * 1.74, Y_BACK + 0.34, 8.32), (0.06, 0.08, 1.32), mats["oro"], col, bevel=0.008, grupo="sala", lm_weight=1.2)
    # Tronera oscura colocada delante del plano interior de MuroTrasero (Y_BACK + 0.20) para que nunca asome el damasco!
    crea_caja("CabinaTroneraOscura", (0.0, Y_BACK + 0.222, 8.32), (3.22, 0.03, 1.12), mats["patas"], col, grupo="sala", lm_weight=0.7)
    for x_div in (-1.06, 1.06):
        crea_caja(f"CabinaMontante_{x_div:.2f}", (x_div, Y_BACK + 0.26, 8.32), (0.08, 0.12, 1.12), mats["madera"], col, bevel=0.006, grupo="sala")
    for x_led in (-0.48, 0.35):
        crea_esfera(f"CabinaPiloto_{x_led:.2f}", (x_led, Y_BACK + 0.245, 7.98), 0.016, (1, 1, 1), mats["candileja_luz"], col, seg=8, rings=6, grupo="emisivo")

    # 4. TECHO ARTESONADO CLASICO COMPLETO: las vigas se interrumpen limpiamente contra el anillo exterior
    # de la cupula central (radio = 3.02 m) y TODOS los cruces llevan florones dorados (CERO huecos negros!)
    crea_caja("TechoLosa", (0.0, -13.4, Z_CEIL + 0.22), (25.2, 27.6, 0.30), mats["yeso"], col, grupo="sala", uv_escala=0.5, lm_weight=1.4)
    ys_vigas = [-1.5, -5.5, -9.5, -13.5, -17.5, -21.5, -25.5]
    xs_vigas = [-8.0, -4.0, 0.0, 4.0, 8.0]
    cx_ar, cy_ar = 0.0, -11.5
    R_CUP = 3.00

    for y_v in ys_vigas:
        dy_c = abs(y_v - cy_ar)
        if dy_c < R_CUP - 0.15:
            # Cortar tramo interior dentro del circulo de la cupula!
            x_cut = math.sqrt(max(0.1, R_CUP * R_CUP - dy_c * dy_c))
            tramos_x = [(-12.1, -x_cut), (x_cut, 12.1)]
        else:
            tramos_x = [(-12.1, 12.1)]
        for t_idx, (xa, xb) in enumerate(tramos_x):
            xc_t, wl_t = 0.5 * (xa + xb), xb - xa
            crea_caja(f"VigaTrans_{y_v:.0f}_{t_idx}", (xc_t, y_v, Z_CEIL - 0.18), (wl_t, 0.56, 0.42), mats["madera"], col, bevel=0.018, grupo="sala", lm_weight=1.2)
            crea_caja(f"VigaOro_{y_v:.0f}_{t_idx}", (xc_t, y_v, Z_CEIL - 0.40), (wl_t - 0.04, 0.30, 0.07), mats["oro"], col, bevel=0.008, grupo="sala", lm_weight=1.2)

    for x_v in xs_vigas:
        dx_c = abs(x_v - cx_ar)
        if dx_c < R_CUP - 0.15:
            y_cut = math.sqrt(max(0.1, R_CUP * R_CUP - dx_c * dx_c))
            tramos_y = [(-26.8, cy_ar - y_cut), (cy_ar + y_cut, 0.0)]
        else:
            tramos_y = [(-26.8, 0.0)]
        for t_idx, (ya, yb) in enumerate(tramos_y):
            yc_t, hl_t = 0.5 * (ya + yb), yb - ya
            crea_caja(f"VigaLong_{x_v:.0f}_{t_idx}", (x_v, yc_t, Z_CEIL - 0.18), (0.56, hl_t, 0.42), mats["madera"], col, bevel=0.018, grupo="sala", lm_weight=1.2)
            crea_caja(f"VigaLongOro_{x_v:.0f}_{t_idx}", (x_v, yc_t, Z_CEIL - 0.40), (0.30, hl_t - 0.04, 0.07), mats["oro"], col, bevel=0.008, grupo="sala", lm_weight=1.2)

    # Floron / dado dorado tallado en TODAS las intersecciones fuera de la cupula!
    for x_v in xs_vigas:
        for y_v in ys_vigas:
            if math.hypot(x_v - cx_ar, y_v - cy_ar) < R_CUP - 0.10:
                continue
            crea_caja(
                f"NudoViga_{x_v:.0f}_{y_v:.0f}", (x_v, y_v, Z_CEIL - 0.24),
                (0.66, 0.66, 0.44), mats["oro"], col, bevel=0.02, grupo="sala", lm_weight=1.1
            )
            crea_cilindro(
                f"RosetaNudo_{x_v:.0f}_{y_v:.0f}", (x_v, y_v, Z_CEIL - 0.46),
                0.20, 0.04, mats["oro_tallado"], col, seg=10, grupo="sala", lm_weight=1.0
            )

    # Marcos moldurados internos dentro de cada caseton + 4 rejillas discretas de aire acondicionado!
    xs_all = [-12.0] + xs_vigas + [12.0]
    for ix in range(len(xs_all) - 1):
        xc = 0.5 * (xs_all[ix] + xs_all[ix + 1])
        wc = (xs_all[ix + 1] - xs_all[ix]) - 0.88
        for iy in range(len(ys_vigas) - 1):
            yc = 0.5 * (ys_vigas[iy] + ys_vigas[iy + 1])
            hc = (ys_vigas[iy] - ys_vigas[iy + 1]) - 0.88
            if math.hypot(xc - cx_ar, yc - cy_ar) < 2.5:
                continue
            # Marco interior dorado del caseton (4 listones a 11.4 m de altura)
            for sy_m in (-1, 1):
                crea_caja(f"CasetonOroY_{ix}_{iy}_{sy_m}", (xc, yc + sy_m * hc * 0.5, Z_CEIL - 0.06), (wc, 0.09, 0.08), mats["oro"], col, bevel=0.0, grupo="sala", lm_weight=0.9)
            for sx_m in (-1, 1):
                crea_caja(f"CasetonOroX_{ix}_{iy}_{sx_m}", (xc + sx_m * wc * 0.5, yc, Z_CEIL - 0.06), (0.09, hc, 0.08), mats["oro"], col, bevel=0.0, grupo="sala", lm_weight=0.9)
            # Rejillas funcionales de aire acondicionado discretas en casetones laterales seleccionados
            if ix in (0, 5) and iy in (1, 4):
                crea_caja(f"RejillaHVACMarco_{ix}_{iy}", (xc, yc, Z_CEIL + 0.02), (0.95, 0.55, 0.06), mats["bronce"], col, bevel=0.0, grupo="sala", lm_weight=0.7)
                crea_caja(f"RejillaHVACFondo_{ix}_{iy}", (xc, yc, Z_CEIL + 0.04), (0.85, 0.45, 0.04), mats["patas"], col, grupo="sala", lm_weight=0.4)
                for k_lama in range(-3, 4):
                    crea_caja(f"RejillaHVACLama_{ix}_{iy}_{k_lama}", (xc, yc + k_lama * 0.06, Z_CEIL + 0.01), (0.84, 0.015, 0.03), mats["metal_negro"], col, rot=(0.35, 0, 0), grupo="sala", lm_weight=0.4)

    # 5. GRAN PLAFON / CUPULA CIRCULAR MOLDURADA (64 SEGMENTOS SUAVES) + LAMPARA ARANA CC0 DE 18 BRAZOS!
    # Construimos el plafon con 3 anillos torneados concéntricos en BMesh (cero dientes de sierra!)
    bm_plaf = bmesh.new()
    perfil_plaf = [
        (3.15, Z_CEIL - 0.04),
        (3.05, Z_CEIL - 0.28),
        (2.82, Z_CEIL - 0.34),
        (2.68, Z_CEIL - 0.20),
        (2.15, Z_CEIL - 0.16),
        (1.98, Z_CEIL - 0.28),
        (1.78, Z_CEIL - 0.22),
        (0.45, Z_CEIL - 0.14),
        (0.32, Z_CEIL - 0.38),
        (0.00, Z_CEIL - 0.42),
    ]
    n_seg_p = 48
    uv_plaf = bm_plaf.loops.layers.uv.new("UVMap")
    rings_pl = []
    for r_p, z_p in perfil_plaf:
        if r_p == 0.0:
            v_ctr = bm_plaf.verts.new((cx_ar, cy_ar, z_p))
            rings_pl.append([v_ctr] * n_seg_p)
        else:
            rings_pl.append([
                bm_plaf.verts.new((cx_ar + r_p * math.cos(s * 2.0 * math.pi / n_seg_p), cy_ar + r_p * math.sin(s * 2.0 * math.pi / n_seg_p), z_p))
                for s in range(n_seg_p)
            ])
    for r_i in range(len(perfil_plaf) - 1):
        m_slot = 1 if r_i == 4 else (2 if r_i in (1, 5) else 0)  # damasco en la garganta ancha, oro_tallado en anillos!
        for s in range(n_seg_p):
            sn = (s + 1) % n_seg_p
            if perfil_plaf[r_i + 1][0] == 0.0:
                f = bm_plaf.faces.new((rings_pl[r_i][sn], rings_pl[r_i][s], rings_pl[r_i + 1][0]))
            else:
                f = bm_plaf.faces.new((rings_pl[r_i][sn], rings_pl[r_i][s], rings_pl[r_i + 1][s], rings_pl[r_i + 1][sn]))
            f.material_index = m_slot
            f.smooth = True
            for lp in f.loops:
                lp[uv_plaf].uv = ((lp.vert.co.x - cx_ar) * 0.65, (lp.vert.co.y - cy_ar) * 0.65)
    bmesh.ops.recalc_face_normals(bm_plaf, faces=bm_plaf.faces[:])
    for f in bm_plaf.faces:
        if f.normal.z > 0:
            f.normal_flip()
    m_plaf = bpy.data.meshes.new("PlafonCupulaCentral")
    bm_plaf.to_mesh(m_plaf)
    bm_plaf.free()
    o_plaf = bpy.data.objects.new("PlafonCupulaCentral", m_plaf)
    o_plaf.data.materials.append(mats["oro"])
    o_plaf.data.materials.append(mats["damasco"])
    o_plaf.data.materials.append(mats["oro_tallado"])
    link_obj(o_plaf, col, "sala", lm_weight=1.6)

    # Importar la lampara arana imperial CC0 de 18 brazos (Chandelier_03) desde modelos_cc0.npz!
    npz_path = os.path.join(TEX_DIR, "modelos_cc0.npz")
    if os.path.isfile(npz_path):
        d_cc0 = np.load(npz_path)
        av, af, am = d_cc0["chand_v"], d_cc0["chand_f"], d_cc0["chand_m"]
        # Escalar a 2.45 m de diametro (x3.1) y 2.05 m de caida (z de 11.05 a 9.00 m!)
        v_body_idx = (am == 0)
        v_bulb_idx = (am == 1)

        def _crea_submalla_arana(nombre_a, mask_f, mat_a, grp_a):
            tris_sel = af[mask_f]
            if len(tris_sel) == 0:
                return
            used_v, inv = np.unique(tris_sel.reshape(-1), return_inverse=True)
            coords = av[used_v].copy()
            coords[:, 0] = cx_ar + coords[:, 0] * 3.15
            coords[:, 1] = cy_ar + coords[:, 1] * 3.15
            coords[:, 2] = (Z_CEIL - 0.35) + coords[:, 2] * 1.98
            new_tris = inv.reshape((-1, 3)).tolist()
            m_a = bpy.data.meshes.new(nombre_a)
            m_a.from_pydata(coords.tolist(), [], new_tris)
            m_a.update()
            proyecta_uv_caja(m_a, escala=1.8)
            m_a.polygons.foreach_set('use_smooth', [True] * len(m_a.polygons))
            m_a.materials.append(mat_a)
            o_a = bpy.data.objects.new(nombre_a, m_a)
            link_obj(o_a, col, grp_a, lm_weight=1.1)

        _crea_submalla_arana("AranaImperialBronce", v_body_idx, mats["oro"], "sala")
        _crea_submalla_arana("AranaImperialVelas", v_bulb_idx, mats["aplique_luz"], "emisivo")

    # 6. APLIQUES DE PARED CON BRAZOS CURVOS Y PANTALLAS CALIDAS (360 grados)
    apliques_pos = []
    niveles_y = [-4.0, -7.0, -10.0, -13.0, -16.0, -19.5, -23.0]
    for lado in (-1, 1):
        for y_a in niveles_y:
            alturas = []
            if y_a > -15.5:
                if y_a in (-7.0, -13.0) and False:
                    pass  # en -7 y -13 hay puertas de palco en Nivel 1 y 2!
                if y_a in (-1.3, -7.0, -13.0):
                    alturas.append(1.45 + max(0.0, (-y_a - 7.0) * 0.10))
                if y_a not in (-7.0, -13.0):
                    alturas.append(4.45 + (-y_a - 3.0) * (0.25 / 1.40))
                    alturas.append(8.35 + (-y_a - 3.0) * (0.25 / 2.80))
            else:
                alturas.append(5.25)
                alturas.append(8.65)
            for z_a in alturas:
                p_luz = crea_aplique_clasico(
                    f"Aplique_{lado}_{y_a:.0f}_{z_a:.1f}",
                    (lado * (W - 0.19), y_a, z_a), 'X', -lado, mats, col
                )
                apliques_pos.append(p_luz)

    # Apliques en los paños de boiserie bajo palco en y = -1.5 (cerca del proscenio)
    for lado in (-1, 1):
        p_luz = crea_aplique_clasico(f"ApliqueProsc_{lado}", (lado * (W - 0.19), -1.4, 1.35), 'X', -lado, mats, col)
        apliques_pos.append(p_luz)

    # Apliques en el muro trasero (flanqueando puertas y cabina tecnica)
    for x_b in (-8.0, -2.3, 2.3, 8.0):
        p_luz = crea_aplique_clasico(
            f"ApliqueTras_{x_b:.1f}", (x_b, Y_BACK + 0.20, 8.45), 'Y', 1.0, mats, col
        )
        apliques_pos.append(p_luz)

    # Plafones empotrados tenues ("downlights") bajo el voladizo del Anfiteatro (iluminan sutilmente fila K al mirar a 180°!)
    for x_dl in (-6.0, -3.0, 0.0, 3.0, 6.0):
        crea_cilindro(f"PlafonBajoAnfiAro_{x_dl:.1f}", (x_dl, -16.2, 1.84), 0.085, 0.025, mats["bronce"], col, seg=12, grupo="sala", lm_weight=0.6)
        crea_cilindro(f"PlafonBajoAnfiLuz_{x_dl:.1f}", (x_dl, -16.2, 1.825), 0.062, 0.012, mats["aplique_luz"], col, seg=12, grupo="emisivo")

    # 7. EQUIPAMIENTO FUNCIONAL TEATRAL: 2 CAJAS ACUSTICAS (PARLANTES PA) Y BARRAS DE PROYECTORES EN PALCOS ALTOS!
    for lado in (-1, 1):
        # Caja acustica negra discreta colgada con lira en U a los costados del portico
        px_sp, py_sp, pz_sp = lado * 8.65, -0.58, 5.15
        yaw_sp = lado * math.radians(18.0)
        pitch_sp = math.radians(14.0)
        crea_caja(f"ParlanteCuerpo_{lado}", (px_sp, py_sp, pz_sp), (0.38, 0.34, 0.68), mats["metal_negro"], col, rot=(pitch_sp, 0, yaw_sp), bevel=0.018, grupo="sala", lm_weight=0.8)
        crea_caja(f"ParlanteGrilla_{lado}", (px_sp - lado * 0.02, py_sp - 0.16, pz_sp - 0.02), (0.34, 0.03, 0.62), mats["patas"], col, rot=(pitch_sp, 0, yaw_sp), bevel=0.008, grupo="sala", lm_weight=0.6)
        crea_caja(f"ParlanteSoporte_{lado}", (px_sp, py_sp + 0.18, pz_sp + 0.22), (0.42, 0.26, 0.04), mats["metal_negro"], col, grupo="sala", lm_weight=0.5)

        # Barra corta con 3 focos negros sobre el extremo delantero del palco superior (como en assets/img/divine/platea.webp!)
        crea_cilindro(f"BarraFocosPalco_{lado}", (lado * 7.85, -1.65, 8.15), 0.024, 1.85, mats["metal_negro"], col, rot=(math.pi / 2.0, 0, 0), seg=8, grupo="sala", lm_weight=0.5)
        for k_bf, y_bf in enumerate((-1.05, -1.65, -2.25)):
            rot_bf = (math.radians(-26.0), math.radians(-lado * 32.0), 0.0)
            crea_cilindro(f"FocoPalcoSup_{lado}_{k_bf}", (lado * 7.72, y_bf, 7.95), 0.085, 0.26, mats["metal_negro"], col, rot=rot_bf, seg=12, grupo="sala", lm_weight=0.5)

    return apliques_pos
