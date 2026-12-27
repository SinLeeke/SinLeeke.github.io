# Arma las láminas de la entrega a partir de las capturas. Uso: python -I laminas.py <carpeta de fotos.mjs> <carpeta de sitio-fotos.mjs> <salida>
import sys, os
from PIL import Image, ImageDraw
fotos, sitio, salida = sys.argv[1:4]
os.makedirs(salida, exist_ok=True)

def guarda(hoja, nombre):
    q = 90
    while True:
        hoja.save(os.path.join(salida, nombre), quality=q)
        if os.path.getsize(os.path.join(salida, nombre)) < 400_000 or q < 36: break
        q -= 6

def rejilla(lista, ancho, alto, cols, nombre):
    hoja = Image.new('RGB', (ancho * cols + 8 * (cols - 1), (alto + 8) * ((len(lista) + cols - 1) // cols) - 8), (128, 128, 128))
    d = ImageDraw.Draw(hoja)
    for k, (archivo, texto) in enumerate(lista):
        x, y = (k % cols) * (ancho + 8), (k // cols) * (alto + 8)
        hoja.paste(Image.open(os.path.join(fotos, archivo)).convert('RGB').resize((ancho, alto), Image.LANCZOS), (x, y))
        d.text((x + 8, y + 8), texto, fill=(255, 255, 255))
    guarda(hoja, nombre)

rejilla([('0.png', 'VIP A1'), ('21.png', 'VIP C centro'), ('130.png', 'Platea K1'), ('372.png', 'Palco izquierdo D1'), ('192.png', 'Anfiteatro N centro'), ('329.png', 'Galeria T1')], 800, 450, 2, '1-seis-butacas.jpg')
rejilla([('130_90.png', 'Platea K1, a la derecha'), ('192_90.png', 'Anfi N, a la derecha'), ('130_180.png', 'Platea K1, atras'), ('192_180.png', 'Anfi N, atras'), ('130_0_55.png', 'Platea K1, arriba'), ('192_0_55.png', 'Anfi N, arriba')], 800, 450, 2, '2-costado-atras-arriba.jpg')
for nombre, i in (('captura-platea-K1.jpg', '130'), ('captura-anfi-N10.jpg', '192')):
    Image.open(os.path.join(fotos, i + '.png')).convert('RGB').save(os.path.join(salida, nombre), quality=92)

tiras = []
for tema in ('light', 'dark'):
    ims = [Image.open(os.path.join(sitio, f'{w}-{tema}.png')).convert('RGB') for w in (375, 768, 1024, 1440)]
    ims = [i.resize((int(i.width * 700 / i.height), 700), Image.LANCZOS) for i in ims]
    t = Image.new('RGB', (sum(i.width for i in ims) + 36, 700), (128, 128, 128)); x = 0
    for i in ims: t.paste(i, (x, 0)); x += i.width + 12
    tiras.append(t)
hoja = Image.new('RGB', (tiras[0].width, 1412), (128, 128, 128)); hoja.paste(tiras[0], (0, 0)); hoja.paste(tiras[1], (0, 712))
guarda(hoja, '4-en-el-sitio.jpg')
