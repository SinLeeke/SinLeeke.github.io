# Pone lado a lado los renders de Cycles (.orquestar/teatro/referencia) y las capturas del visor. Uso: python -I comparar.py <carpeta de capturas> <salida.jpg>
import sys, os
from PIL import Image, ImageDraw
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.orquestar', 'teatro', 'referencia')
PARES = [('vip-A1', '0'), ('vip-C5', '21'), ('platea-K1', '130'), ('palco-izq-D1', '372'), ('anfi-N10', '192'), ('galeria-T1', '329')]
capturas, salida = sys.argv[1], sys.argv[2]
ancho, alto = 960, 540
pares = [p for p in PARES if os.path.exists(os.path.join(capturas, p[1] + '.png'))]
hoja = Image.new('RGB', (ancho * 2, alto * len(pares)))
d = ImageDraw.Draw(hoja)
for k, (ref, i) in enumerate(pares):
    hoja.paste(Image.open(os.path.join(raiz, ref + '.jpg')).convert('RGB').resize((ancho, alto)), (0, k * alto))
    hoja.paste(Image.open(os.path.join(capturas, i + '.png')).convert('RGB').resize((ancho, alto)), (ancho, k * alto))
    d.text((8, k * alto + 8), ref + '  Cycles', fill=(255, 255, 255)); d.text((ancho + 8, k * alto + 8), 'visor', fill=(255, 255, 255))
q = 88
while True:
    hoja.save(salida, quality=q)
    if os.path.getsize(salida) < 400_000 or q < 40: break
    q -= 6
