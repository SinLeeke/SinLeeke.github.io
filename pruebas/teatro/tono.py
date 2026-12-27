# Arma la tabla de tono del visor (sitio/teatro/tono.png) con la misma curva de los renders de Cycles: AgX, Medium High Contrast.
# Uso: python -I pruebas/teatro/tono.py <salida.png>   (con bpy 5.0.1)
import sys, bpy, numpy as np
N, MINEV, MAXEV = 32, -12.0, 6.0
salida = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
s.render.dither_intensity = 0.0
s.render.image_settings.file_format = 'PNG'
s.render.image_settings.color_mode = 'RGB'
s.render.image_settings.color_depth = '8'
s.render.image_settings.compression = 100
v = 2.0 ** (MINEV + (MAXEV - MINEV) * np.arange(N, dtype=np.float32) / (N - 1))
v[0] = 0.0
a = np.ones((N, N * N, 4), dtype=np.float32)
for b in range(N):
    for g in range(N):
        fila = N - 1 - g  # Blender ordena de abajo hacia arriba
        a[fila, b * N:(b + 1) * N, 0] = v
        a[fila, b * N:(b + 1) * N, 1] = v[g]
        a[fila, b * N:(b + 1) * N, 2] = v[b]
img = bpy.data.images.new("lut", N * N, N, alpha=True, float_buffer=True)
img.pixels.foreach_set(a.ravel())
img.save_render(salida, scene=s)
