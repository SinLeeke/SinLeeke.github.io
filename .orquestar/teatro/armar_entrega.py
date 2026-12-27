"""
Genera las 5 laminas finales de entrega en .orquestar/teatro/entrega/ en JPG de menos de 500 KB c/u:
  1. lamina_1_seis_butacas.jpg       : las 6 vistas POV principales de referencia (1080p reducidas en mosaico 3x2)
  2. lamina_2_costado_atras_arriba.jpg: miradas al costado, hacia atras, hacia arriba y giros 360° (cabina, palcos)
  3. lamina_3_antes_y_despues.jpg    : comparativa directa Antes (v0) vs Despues (Final) en 4 vistas clave
  4. recorte_100_escenario_boca.jpg  : recorte al 100% (1:1 pixel real de 1920x1080) de boca tallada, telon, tablas y piano
  5. recorte_100_butacas_palcos.jpg  : recorte al 100% (1:1 pixel real de 1920x1080) de butacas con costuras/numeros y palcos
"""

import os
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENTREGA_DIR = os.path.join(BASE_DIR, "entrega")


def guarda_jpg_bajo_500kb(im, ruta, max_bytes=485 * 1024):
    im_rgb = im.convert("RGB")
    for q in (90, 86, 82, 78, 74, 70, 66):
        im_rgb.save(ruta, format="JPEG", quality=q, optimize=True, progressive=True, subsampling=1)
        sz = os.path.getsize(ruta)
        if sz <= max_bytes:
            print(f"  Guardada {os.path.basename(ruta):36s} | {im_rgb.width}x{im_rgb.height} | q={q} | {sz/1024:.1f} KB")
            return
    # Si aun excede, reducir ligeramente escala 10%
    im_s = im_rgb.resize((int(im_rgb.width * 0.9), int(im_rgb.height * 0.9)), Image.Resampling.LANCZOS)
    im_s.save(ruta, format="JPEG", quality=72, optimize=True, progressive=True)
    print(f"  Guardada {os.path.basename(ruta):36s} | {im_s.width}x{im_s.height} | {os.path.getsize(ruta)/1024:.1f} KB")


def etiqueta(im, texto):
    out = im.copy()
    dr = ImageDraw.Draw(out)
    windir = os.environ.get("WINDIR", "")
    fp = os.path.join(windir, "Fonts", "segoeui.ttf") if windir else ""
    fnt = ImageFont.truetype(fp, 20) if os.path.isfile(fp) else ImageFont.load_default()
    bb = dr.textbbox((0, 0), texto, font=fnt)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    dr.rectangle([12, 12, 24 + tw, 22 + th], fill=(14, 9, 8))
    dr.text((18, 15 - bb[1]), texto, fill=(238, 226, 206), font=fnt)
    return out


def arma_mosaico(pares_ruta_titulo, cols, tile_w, tile_h, pad=10):
    rows = (len(pares_ruta_titulo) + cols - 1) // cols
    W = cols * tile_w + (cols + 1) * pad
    H = rows * tile_h + (rows + 1) * pad
    canvas = Image.new("RGB", (W, H), (12, 8, 7))
    for idx, (ruta, tit) in enumerate(pares_ruta_titulo):
        im = Image.open(ruta).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        im = etiqueta(im, tit)
        c = idx % cols
        r = idx // cols
        canvas.paste(im, (pad + c * (tile_w + pad), pad + r * (tile_h + pad)))
    return canvas


def main(carpeta_final="v5_final_1080p"):
    os.makedirs(ENTREGA_DIR, exist_ok=True)
    dir_fin = os.path.join(BASE_DIR, "renders", carpeta_final)
    dir_v0 = os.path.join(BASE_DIR, "renders", "v0_antes")
    dir_360 = os.path.join(BASE_DIR, "renders", "prueba_360")

    # 1. Lamina de las seis butacas
    seis = [
        (os.path.join(dir_fin, "01_vip_A1.png"), "VIP A1 (indice 0)"),
        (os.path.join(dir_fin, "02_vip_C5_centro.png"), "VIP C5 centro (indice 21)"),
        (os.path.join(dir_fin, "03_platea_K1_extremo.png"), "Platea K1 extremo (indice 130)"),
        (os.path.join(dir_fin, "04_palco_izq_D1.png"), "Palco Izq D1 (indice 372)"),
        (os.path.join(dir_fin, "05_anfi_N10_centro.png"), "Anfiteatro N10 centro (indice 192)"),
        (os.path.join(dir_fin, "06_galeria_T1_extremo.png"), "Galeria T1 extremo (indice 329)"),
    ]
    m1 = arma_mosaico(seis, cols=3, tile_w=640, tile_h=360, pad=8)
    guarda_jpg_bajo_500kb(m1, os.path.join(ENTREGA_DIR, "lamina_1_seis_butacas.jpg"))

    # 2. Lamina con costado, atras, arriba y giros 360°
    miradas = [
        (os.path.join(dir_fin, "07_costado_platea.png"), "Costado (Platea G8 -> palcos y accesos)"),
        (os.path.join(dir_fin, "08_atras_platea.png"), "Atras 180° (Platea G8 -> filas y anfiteatro)"),
        (os.path.join(dir_fin, "09_arriba_techo.png"), "Arriba (Platea I9 -> artesonado y arana CC0)"),
        (os.path.join(dir_360, "giro_galeria_T1_180_atras.png"), "Ultima fila 180° (Galeria T1 -> puertas, apliques y cabina)"),
    ]
    m2 = arma_mosaico(miradas, cols=2, tile_w=820, tile_h=461, pad=8)
    guarda_jpg_bajo_500kb(m2, os.path.join(ENTREGA_DIR, "lamina_2_costado_atras_arriba.jpg"))

    # 3. Lamina de Antes y Despues
    ad = [
        (os.path.join(dir_v0,  "03_platea_K1_extremo.png"), "ANTES: Platea K1 (tubo liso, piso gris, butacas planas)"),
        (os.path.join(dir_fin, "03_platea_K1_extremo.png"), "DESPUES: Platea K1 (talla en relieve, utileria, butacas reales)"),
        (os.path.join(dir_v0,  "06_galeria_T1_extremo.png"), "ANTES: Galeria T1 (palco cortado en el aire, arana de aros)"),
        (os.path.join(dir_fin, "06_galeria_T1_extremo.png"), "DESPUES: Galeria T1 (palcos cerrados, arana CC0, cartelas 3D)"),
        (os.path.join(dir_v0,  "09_arriba_techo.png"), "ANTES: Techo (huecos negros en cruces y disco facetado)"),
        (os.path.join(dir_fin, "09_arriba_techo.png"), "DESPUES: Techo (florones tallados, cupula y Chandelier_03)"),
    ]
    m3 = arma_mosaico(ad, cols=2, tile_w=780, tile_h=439, pad=8)
    guarda_jpg_bajo_500kb(m3, os.path.join(ENTREGA_DIR, "lamina_3_antes_y_despues.jpg"))

    # 4. Recorte 100% (1:1 sin reescalar, desde 1920x1080) #1: Boca tallada, telon, tablas y piano
    im_k1 = Image.open(os.path.join(dir_fin, "03_platea_K1_extremo.png")).convert("RGB")
    # Recorte de 960x640 a escala 100% real sobre la jamba tallada izquierda, el telon con borla, escalones y piano
    c1 = im_k1.crop((310, 120, 1270, 760))
    c1 = etiqueta(c1, "Recorte 100% (1920x1080): talla de acanto, telon con borla, boiserie, tablas y piano")
    guarda_jpg_bajo_500kb(c1, os.path.join(ENTREGA_DIR, "recorte_100_escenario_boca.jpg"))

    # 5. Recorte 100% (1:1 sin reescalar, desde 1920x1080) #2: Butacas numeradas, costuras, pasamanos y cartelas
    im_n10 = Image.open(os.path.join(dir_fin, "05_anfi_N10_centro.png")).convert("RGB")
    c2 = im_n10.crop((380, 420, 1340, 1060))
    c2 = etiqueta(c2, "Recorte 100% (1920x1080): marcos de nogal veteado, plaquitas numeradas, ribetes y pasamanos")
    guarda_jpg_bajo_500kb(c2, os.path.join(ENTREGA_DIR, "recorte_100_butacas_palcos.jpg"))


if __name__ == "__main__":
    main()
