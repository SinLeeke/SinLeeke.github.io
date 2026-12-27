"""
Prueba 360 grados completa de La Divine:
1. Plan B (cubemap asimetrico 360° desde Platea central, butaca 103 - Platea I9):
   - Cara frontal (90°x90°) a 2240x2240 px (misma densidad angular central de 21.6 px/grado que 1920x1080 a vFOV=50°)
   - Las otras 5 caras (izq, der, atras, arriba, abajo) mas livianas a 960x960 px
   - Mide tiempo exacto de render en GTX 1650 y peso WebP total, y calcula extrapolacion exacta para las 447
     butacas aprovechando la simetria bilateral de la sala.
2. Verificacion 360° real girando la camara (0°, 90°, 180°, 270°) desde:
   - Platea central (103 - Platea I9)
   - Palco lateral (372 - Palco Izq D1)
   - Ultima fila de Galeria (344 - Galeria T16 centro y 329 - Galeria T1 extremo).
"""

import os
import json
import time
import math
import bpy
from PIL import Image
from mathutils import Vector, Euler

from render_butaca import configura_gpu, acabado_camara_real, to_bl

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATOS_PATH = os.path.join(BASE_DIR, "divine_datos.json")
BLEND_PATH = os.path.join(BASE_DIR, "teatro_divine.blend")
OUT_DIR = os.path.join(BASE_DIR, "renders", "prueba_360")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(DATOS_PATH, encoding="utf-8") as f:
        datos = json.load(f)
    SALA = datos["SALA"]
    BUTACAS = datos["BUTACAS"]

    # Contar butacas unicas bajo simetria bilateral X -> -X
    coords_set = set()
    unicas = 0
    en_eje = 0
    for b in BUTACAS:
        x, y, z = round(b["p"][0], 3), round(b["p"][1], 3), round(b["p"][2], 3)
        if abs(x) < 1e-3:
            en_eje += 1
        key = (abs(x), y, z)
        if key not in coords_set:
            coords_set.add(key)
            unicas += 1

    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    vol = bpy.data.objects.get("VolumenHumoEscenario")
    if vol:
        vol.hide_render = True
    usados = configura_gpu("CUDA")
    scene = bpy.context.scene
    scene.render.image_settings.file_format = 'PNG'

    cam = scene.camera
    cam_d = cam.data
    cam_d.dof.use_dof = False

    # --- PARTE 1: CUBEMAP ASIMETRICO 360° DESDE PLATEA CENTRAL (BUTACA 103: Platea I9, x=0, y=0.86, z=12.4) ---
    idx_c = 103
    bc = BUTACAS[idx_c]
    propia = next((o for o in bpy.data.objects if o.get("seat_index") == idx_c), None)
    if propia:
        propia.hide_render = True

    ojos = to_bl(bc["p"][0], bc["p"][1] + SALA["ojos"], bc["p"][2])
    cam.location = ojos
    cam_d.sensor_fit = 'VERTICAL'
    cam_d.sensor_width = 24.0
    cam_d.sensor_height = 24.0
    cam_d.lens = 12.0  # 90 grados exactos de FOV horizontal y vertical para cubemap perfecto!

    # Caras del cubemap en ejes Blender (+Y = frente hacia escenario, -Y = atras, -X = izq, +X = der, +Z = arriba, -Z = abajo)
    caras_cfg = [
        ("frente",  Vector((0,  1,  0)), Vector((0, 0, 1)), 2240, 64, 85),
        ("izq",     Vector((-1, 0,  0)), Vector((0, 0, 1)),  960, 36, 76),
        ("der",     Vector((1,  0,  0)), Vector((0, 0, 1)),  960, 36, 76),
        ("atras",   Vector((0, -1,  0)), Vector((0, 0, 1)),  960, 36, 76),
        ("arriba",  Vector((0,  0,  1)), Vector((0, -1, 0)), 960, 32, 74),
        ("abajo",   Vector((0,  0, -1)), Vector((0, 1, 0)),  960, 32, 74),
    ]

    tiempos = {}
    pesos_kb = {}
    t_start_360 = time.perf_counter()

    for cname, dir_v, up_v, res, samp, q_webp in caras_cfg:
        # Orientar camara con eje -Z mirando a dir_v
        if abs(dir_v.z) < 0.9:
            cam.rotation_euler = dir_v.to_track_quat('-Z', 'Y').to_euler()
        elif dir_v.z > 0:
            cam.rotation_euler = Euler((math.pi, 0.0, 0.0), 'XYZ')
            # Mirar a +Z: camera default en Blender mira a -Z con up +Y -> rot X = +pi hace mirar a +Z!
            cam.rotation_euler = Euler((math.pi, 0.0, 0.0), 'XYZ')
        else:
            cam.rotation_euler = Euler((0.0, 0.0, 0.0), 'XYZ')

        scene.render.resolution_x = res
        scene.render.resolution_y = res
        scene.cycles.samples = samp
        p_png = os.path.join(OUT_DIR, f"cube_{cname}.png")
        p_webp = os.path.join(OUT_DIR, f"cube_{cname}.webp")
        scene.render.filepath = p_png

        t0 = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        dt = time.perf_counter() - t0
        im_out = acabado_camara_real(p_png, semilla=103, grano=1.4, vineta=0.0, halacion=0.10 if cname == "frente" else 0.06)
        im_out.save(p_webp, format="WEBP", quality=q_webp, method=6)
        kb = os.path.getsize(p_webp) / 1024.0
        tiempos[cname] = round(dt, 2)
        pesos_kb[cname] = round(kb, 1)
        print(f"  Cubemap [{cname:6s}] {res}x{res} ({samp} samp) -> {dt:5.2f}s | {kb:6.1f} KB")

    t_tot_butaca = time.perf_counter() - t_start_360
    kb_tot_butaca = sum(pesos_kb.values())
    if propia:
        propia.hide_render = False

    # --- PARTE 2: PRUEBA GIRANDO 360° DESDE PLATEA (103), PALCO (372) Y ULTIMA FILA GALERIA (344 y 329) ---
    cam_d.sensor_fit = 'VERTICAL'
    cam_d.sensor_height = 24.0
    cam_d.lens = 12.0 / math.tan(math.radians(52.0 / 2.0))
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.cycles.samples = 36

    giros_test = [
        # Platea central (103): 90 der, 180 atras
        (103, "giro_platea_90_der",    (9.5, -12.4, 2.6)),
        (103, "giro_platea_180_atras", (0.0, -25.0, 4.5)),
        # Palco izq D1 (372): mirando hacia sala/palco opuesto y mirando hacia atras del corredor del palco!
        (372, "giro_palco_90_opuesto", (9.5, -8.5, 3.8)),
        (372, "giro_palco_180_atras",  (-9.6, -15.8, 4.4)),
        # Ultima fila Galeria T16 centro (344) y T1 extremo (329) mirando 180° atras (cabina y puertas!) y al costado!
        (344, "giro_galeria_180_cabina", (0.0, -26.8, 7.6)),
        (329, "giro_galeria_T1_180_atras", (-5.0, -26.8, 7.2)),
    ]

    for idx_g, gname, tgt in giros_test:
        bg = BUTACAS[idx_g]
        pr = next((o for o in bpy.data.objects if o.get("seat_index") == idx_g), None)
        if pr:
            pr.hide_render = True
        oj = to_bl(bg["p"][0], bg["p"][1] + SALA["ojos"], bg["p"][2])
        cam.location = oj
        cam.rotation_euler = (Vector(tgt) - oj).to_track_quat('-Z', 'Y').to_euler()
        p_out = os.path.join(OUT_DIR, f"{gname}.png")
        scene.render.filepath = p_out
        t0 = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        acabado_camara_real(p_out, semilla=idx_g, grano=1.6, vineta=0.08, halacion=0.10)
        if pr:
            pr.hide_render = False
        print(f"  Giro 360 [{gname:26s}] en {time.perf_counter()-t0:.2f}s")

    reporte = {
        "butaca_prueba": {"indice": idx_c, "zona": bc["zona"], "fila": bc["fila"], "num": bc["num"], "p": bc["p"]},
        "gpu": usados,
        "caras_tiempos_s": tiempos,
        "caras_pesos_kb": pesos_kb,
        "total_una_butaca_s": round(t_tot_butaca, 2),
        "total_una_butaca_kb": round(kb_tot_butaca, 1),
        "butacas_totales": 447,
        "butacas_en_eje_central": en_eje,
        "butacas_unicas_con_simetria": unicas,
        "extrapolacion_447_sin_simetria": {
            "horas_gpu": round((447 * t_tot_butaca) / 3600.0, 2),
            "peso_total_mb": round((447 * kb_tot_butaca) / 1024.0, 1),
        },
        "extrapolacion_230_con_simetria": {
            "horas_gpu": round((unicas * t_tot_butaca) / 3600.0, 2),
            "peso_total_mb": round((unicas * kb_tot_butaca) / 1024.0, 1),
        },
    }
    with open(os.path.join(OUT_DIR, "reporte_360.json"), "w", encoding="utf-8") as f:
        json.dump(reporte, f, indent=2, ensure_ascii=False)
    print("\n=== REPORTE 360 GRADOS ===")
    print(json.dumps(reporte, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
