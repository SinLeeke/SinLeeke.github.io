"""
Renderiza la vista en primera persona (POV) desde cualquier butaca de La Divine por su indice
(0..446) leyendo las posiciones reales de divine_datos.json y la escena teatro_divine.blend.

Ejemplos de uso:
  python render_butaca.py --indice 0 --salida renders/v1/000_vip_A1.png
  python render_butaca.py --preset prueba6 --carpeta renders/v1 --muestras 96 --webp
"""

import os
import sys
import json
import time
import math
import argparse
import numpy as np
from PIL import Image, ImageFilter
import bpy
from mathutils import Vector

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATOS_PATH = os.path.join(BASE_DIR, "divine_datos.json")
BLEND_PATH = os.path.join(BASE_DIR, "teatro_divine.blend")

# Seis butacas representativas de la prueba
PRESET_PRUEBA6 = [
    (0,   "01_vip_A1", None),
    (21,  "02_vip_C5_centro", None),
    (130, "03_platea_K1_extremo", None),
    (372, "04_palco_izq_D1", None),
    (192, "05_anfi_N10_centro", None),
    (329, "06_galeria_T1_extremo", None),
]

# Tres miradas adicionales (costado, atras, arriba) para evaluar 360 grados
PRESET_EXTRAS3 = [
    (71,  "07_costado_platea", (-9.5, -10.2, 2.5)),
    (71,  "08_atras_platea",   (0.0, -23.0, 3.6)),
    (103, "09_arriba_techo",   (0.0, -8.5, 10.6)),
]

# Control especifico de cierre delantero y trasero de palcos en los dos niveles
PRESET_PALCOS4 = [
    (329, "10_galeria_T1_mira_palco_izq", (-9.5, -14.5, 4.8)),
    (329, "11_galeria_T1_mira_palco_der", ( 9.5, -14.5, 4.8)),
    (192, "12_anfi_N10_mira_palco_izq",   (-9.5, -13.5, 4.2)),
    (192, "13_anfi_N10_mira_palco_der",   ( 9.5, -13.5, 4.2)),
]

PRESET_VUELTA9 = PRESET_PRUEBA6 + PRESET_EXTRAS3


def to_bl(x, y, z):
    return Vector((x, -z, y))


def configura_gpu(backend="CUDA"):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    # Con tarjeta de video usa la tarjeta; sin ella (la nube), el procesador
    usados = []
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = backend
        prefs.get_devices()
        for d in prefs.devices:
            d.use = (d.type == backend)
            if d.use:
                usados.append(f"{d.name} ({d.type})")
    except TypeError:
        pass
    scene.cycles.device = 'GPU' if usados else 'CPU'
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPTIX' if backend == 'OPTIX' else 'OPENIMAGEDENOISE'
    if scene.cycles.denoiser == 'OPENIMAGEDENOISE':
        scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    return usados


def posiciona_camara(butaca, sala, vfov_deg=52.0, target_y=2.8, target_z=1.35, target_override=None):
    """
    Ubica la camara a la altura de los ojos de una persona sentada (p[1] + SALA.ojos),
    mirando al centro del escenario (y si hay filas adelante, bajando lo justo como en visor.js
    para que en fila C asomen naturalmente los respaldos delanteros!), con horizonte nivelado.
    """
    scene = bpy.context.scene
    cam = scene.camera
    cam_data = cam.data

    x, y, z = butaca["p"]
    ojos = to_bl(x, y + sala["ojos"], z)
    if target_override is not None:
        objetivo = Vector(target_override)
        direccion = objetivo - ojos
        cam.location = ojos
        cam.rotation_euler = direccion.to_track_quat('-Z', 'Y').to_euler()
    else:
        objetivo = Vector((0.0, target_y, target_z))
        d = objetivo - ojos
        yaw = math.atan2(d.x, d.y)
        pitch = math.atan2(d.z, math.hypot(d.x, d.y))
        # Igual que orienta(i) en visor.js: si no es palco ni fila A, asegurar que asome la fila delantera!
        if not butaca.get("lado") and butaca.get("fila") != "A":
            pitch_max = -math.atan2(0.68, 1.6) + math.radians(vfov_deg * 0.5 - 3.0)
            pitch = min(pitch, pitch_max)
        dir_vec = Vector((math.sin(yaw) * math.cos(pitch), math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
        cam.location = ojos
        cam.rotation_euler = dir_vec.to_track_quat('-Z', 'Y').to_euler()
        direccion = d

    cam_data.sensor_fit = 'VERTICAL'
    cam_data.sensor_height = 24.0
    cam_data.lens = 12.0 / math.tan(math.radians(vfov_deg / 2.0))
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = max(2.5, direccion.length)
    cam_data.dof.aperture_fstop = 5.6
    return ojos, direccion.length


def acabado_camara_real(ruta_png, semilla=0, grano=2.0, vineta=0.12, halacion=0.14):
    """
    Postproceso fotografico sutil (no artificial):
    - Halacion suave en altas luces (apliques y focos cenitales)
    - Vineta optica natural muy leve de lente full-frame
    - Micrograno de sensor/pelicula para quitar aspecto plastico del denoiser
    """
    img = Image.open(ruta_png).convert("RGB")
    arr = np.asarray(img, dtype=np.float32) / 255.0
    h, w, _ = arr.shape

    # 1. Halacion / bloom optico sutil solo en luces muy brillantes
    if halacion > 0:
        lum = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
        mask = np.clip((lum - 0.78) / 0.22, 0.0, 1.0)[..., None]
        bright = Image.fromarray((np.clip(arr * mask, 0, 1) * 255).astype(np.uint8))
        glow1 = np.asarray(bright.filter(ImageFilter.GaussianBlur(radius=14)), dtype=np.float32) / 255.0
        glow2 = np.asarray(bright.filter(ImageFilter.GaussianBlur(radius=38)), dtype=np.float32) / 255.0
        arr = arr + (glow1 * 0.65 + glow2 * 0.45) * halacion

    # 2. Vineta optica suave
    if vineta > 0:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        nx = (xx / (w - 1) - 0.5) * 2.0
        ny = (yy / (h - 1) - 0.5) * 2.0
        r2 = nx * nx * 0.75 + ny * ny * 0.75
        v_fac = 1.0 - vineta * np.clip(r2, 0.0, 1.6) ** 1.35
        arr = arr * v_fac[..., None]

    # 3. Grano fotografico de luminancia muy fino
    if grano > 0:
        rng = np.random.default_rng(1933 + semilla)
        noise = rng.normal(0.0, grano / 255.0, size=(h, w, 1)).astype(np.float32)
        # Mas visible en medios tonos, menos en negro puro o blanco puro
        lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        peso = (4.0 * lum * (1.0 - lum))[..., None]
        arr = arr + noise * (0.45 + 0.55 * peso)

    out = Image.fromarray((np.clip(arr, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8))
    out.save(ruta_png)
    return out


def renderiza_lista(indices_nombres, args):
    with open(DATOS_PATH, encoding="utf-8") as f:
        datos = json.load(f)
    SALA = datos["SALA"]
    BUTACAS = datos["BUTACAS"]

    bpy.ops.wm.open_mainfile(filepath=args.blend)
    if getattr(args, "sin_humo", False):
        vol = bpy.data.objects.get("VolumenHumoEscenario")
        if vol:
            vol.hide_render = True
    usados = configura_gpu(args.backend)
    scene = bpy.context.scene
    scene.render.resolution_x = args.ancho
    scene.render.resolution_y = args.alto
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.cycles.samples = args.muestras

    print(f"GPU activa: {usados} | {args.ancho}x{args.alto} | {args.muestras} muestras | vFOV={args.vfov}")

    resultados = []
    for item in indices_nombres:
        if len(item) == 3:
            idx, nombre_base, target_ov = item
        else:
            idx, nombre_base = item
            target_ov = None
        b = BUTACAS[idx]
        # Ocultar la propia butaca durante su toma por si se mira hacia atras/abajo
        propia = next((o for o in bpy.data.objects if o.get("seat_index") == idx), None)
        prev_hide = propia.hide_render if propia else False
        if propia:
            propia.hide_render = True
        ojos, dist = posiciona_camara(b, SALA, vfov_deg=args.vfov, target_override=target_ov)

        if args.salida and len(indices_nombres) == 1:
            ruta_png = os.path.abspath(args.salida)
            os.makedirs(os.path.dirname(ruta_png), exist_ok=True)
        else:
            os.makedirs(args.carpeta, exist_ok=True)
            ruta_png = os.path.abspath(os.path.join(args.carpeta, f"{nombre_base}.png"))

        scene.render.filepath = ruta_png
        t0 = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        dt = time.perf_counter() - t0
        if propia:
            propia.hide_render = prev_hide

        img_final = acabado_camara_real(
            ruta_png,
            semilla=idx,
            grano=args.grano,
            vineta=args.vineta,
            halacion=args.halacion,
        )

        webp_bytes = 0
        ruta_webp = None
        if args.webp:
            ruta_webp = os.path.splitext(ruta_png)[0] + ".webp"
            img_final.save(ruta_webp, format="WEBP", quality=args.calidad_webp, method=6)
            webp_bytes = os.path.getsize(ruta_webp)

        info = {
            "indice": idx,
            "nombre": nombre_base,
            "zona": b["zona"],
            "fila": b["fila"],
            "num": b["num"],
            "lado": b.get("lado"),
            "p": b["p"],
            "segundos": round(dt, 2),
            "png": ruta_png,
            "webp": ruta_webp,
            "webp_kb": round(webp_bytes / 1024.0, 1) if webp_bytes else None,
        }
        resultados.append(info)
        print(
            f"[{idx:3d}] {nombre_base:24s} ({b['zona']} {b['fila']}{b['num']}) "
            f"| {dt:5.2f}s | webp={info['webp_kb']} KB"
        )

    return resultados


def main():
    ap = argparse.ArgumentParser(description="Render POV por butaca de La Divine (Blender Cycles)")
    ap.add_argument("--indice", type=int, default=None, help="Indice de una butaca (0..446)")
    ap.add_argument("--indices", type=str, default=None, help="Lista separada por comas de indices")
    ap.add_argument("--preset", type=str, default=None, choices=["prueba6", "extras3", "vuelta9", "palcos4", "tanda1", "tanda2", "tanda3"], help="Conjunto predefinido")
    ap.add_argument("--sin-humo", action="store_true", help="Desactiva volumen de humo para vueltas rapidas")
    ap.add_argument("--salida", type=str, default=None, help="Ruta PNG de salida (si es 1 butaca)")
    ap.add_argument("--carpeta", type=str, default=os.path.join(BASE_DIR, "renders", "v1"))
    ap.add_argument("--blend", type=str, default=BLEND_PATH)
    ap.add_argument("--ancho", type=int, default=1600)
    ap.add_argument("--alto", type=int, default=900)
    ap.add_argument("--muestras", type=int, default=96)
    ap.add_argument("--vfov", type=float, default=52.0)
    ap.add_argument("--backend", type=str, default="CUDA", choices=["CUDA", "OPTIX"])
    ap.add_argument("--webp", action="store_true", help="Guarda tambien version WebP")
    ap.add_argument("--calidad-webp", type=int, default=84)
    ap.add_argument("--grano", type=float, default=1.8)
    ap.add_argument("--vineta", type=float, default=0.10)
    ap.add_argument("--halacion", type=float, default=0.14)
    ap.add_argument("--reporte", type=str, default=None, help="Guardar JSON de tiempos y pesos")
    args = ap.parse_args()

    if args.preset == "prueba6":
        lista = PRESET_PRUEBA6
    elif args.preset == "extras3":
        lista = PRESET_EXTRAS3
    elif args.preset == "vuelta9":
        lista = PRESET_VUELTA9
    elif args.preset == "palcos4":
        lista = PRESET_PALCOS4
    elif args.preset == "tanda1":
        lista = PRESET_VUELTA9[:3]
    elif args.preset == "tanda2":
        lista = PRESET_VUELTA9[3:6]
    elif args.preset == "tanda3":
        lista = PRESET_VUELTA9[6:]
    elif args.indices:
        lista = [(int(s), f"butaca_{int(s):03d}") for s in args.indices.split(",")]
    elif args.indice is not None:
        lista = [(args.indice, f"butaca_{args.indice:03d}")]
    else:
        ap.error("Especifica --indice, --indices o --preset prueba6")

    res = renderiza_lista(lista, args)
    if args.reporte:
        with open(args.reporte, "w", encoding="utf-8") as f:
            json.dump(res, f, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    main()
