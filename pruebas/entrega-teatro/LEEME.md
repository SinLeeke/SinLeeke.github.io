# La vista desde cada butaca de La Divine

Rama `claude/teatro`. No se tocó `main` ni `rediseno`, no hay pull request, no se publicó nada ni se envió ningún dibujo. No cambió ningún texto, posición de butaca, dato, paleta ni la animación de claro y oscuro. La política de seguridad de `index.html` quedó igual.

**La sala nueva de la otra sesión no llegó** (en `claude/teatro-escena` solo había `FORMATO.md`). Todo lo de aquí es con la primera exportación. `claude/noche` sí llegó y está integrada.

## ¿Parece un teatro al que irías o un videojuego?

Todavía un videojuego, o más bien un render. Desde platea, anfiteatro, galería y palcos se lee enseguida como un teatro: telón, marco dorado, palcos, filas y escenario iluminado, casi igual que los renders de Cycles. No pasa por una foto. Falta, casi todo en la escena:

- El marco dorado es un tubo liso, los medallones son óvalos planos y las candilejas son cajas.
- El escenario está vacío. Desde VIP se ve un telón de fondo liso, tablas y poco más.
- Las butacas son todas iguales: sin costuras, ribetes ni desgaste.
- La luz horneada es pobre en los telones. Les puse una luz a mano en el visor para que no salieran negros.
- El piso de la sala es gris parejo y en platea quedan líneas sueltas.

El detalle, butaca por butaca, está en `pruebas/teatro/para-la-escena.md`.

## Cómo se prueba

- En el sitio: `node pruebas/ver.mjs`, abrir La Divine y apretar «Ver desde aquí».
- Suelta: con el mismo servidor, `pruebas/teatro/index.html`. Tiene las 447 butacas y el botón **«Medir cuadros por segundo»**: úsalo en tu PC.
- Mirar: arrastrar o flechas. Acercar: rueda, pellizco o `+` y `-`.

Láminas: `1-seis-butacas.jpg`, `2-costado-atras-arriba.jpg`, `3-visor-y-cycles.jpg`, `4-en-el-sitio.jpg` (375, 768, 1024 y 1440 px, claro y oscuro) y dos capturas de 1920×1080.

## Qué quedó hecho

- `sitio/teatro/visor.js` (WebGL2 sin librerías): luz horneada, brillo que cambia al moverse, velo de la tela, niebla de los focos, resplandor, tono AgX de Blender y grano. Viaje entre butacas, inercia, topes y movimiento reducido.
- Lee mallas, instancias, luces y mapas de luz de `sala.json`. El aspecto de cada material está en `sitio/teatro/visor.json`, porque el manifiesto de hoy no trae texturas ni colores.
- En La Divine el plano se transforma en la vista y de vuelta. Debajo queda la sala dibujada mientras carga, sin WebGL2, sin red o si se pierde el contexto. Se baja solo al pedir la vista y al salir suelta la memoria de video.
- Fuera las seis fotos de `assets/img/divine/` y su código.

## Pesos y cifras

| | |
|---|---|
| Descarga en PC | 2,7 MB (tope nuevo 14) |
| Descarga en celular | 2,1 MB (tope nuevo 6) |
| Código propio | 64 KB de esos |
| Triángulos | 401.356 |
| Llamadas de dibujo | 39 |
| Texturas en video | 55 MB |
| Lienzos intermedios a 1080p | unos 110 MB (suavizado ×4) |

Sobra presupuesto de descarga. Lo tiene que usar la sala.

Texturas: Poly Haven, todas CC0 (wood_floor_worn, dark_wood, velour_velvet, dirty_carpet, floral_jacquard, metal_plate_02, painted_plaster_wall). Autores y enlaces en `assets/teatro/LICENCIAS.json`. La tabla de tono `sitio/teatro/tono.png` la genera `pruebas/teatro/tono.py`.

## Pruebas

| Prueba | Resultado |
|---|---|
| `teatro.mjs` | todo bien, **115 s** (se pedía cerca de un minuto; sin tarjeta de video el dibujo es lento) |
| `sitio` | 45 bien |
| `viaje` | 17 bien |
| `accesibilidad` | 32 bien |
| `contraste` | 253 pares cumplen |
| `textos` | 432 iguales en los dos idiomas |
| `seguridad` | bien |
| `escena divine` | 13 bien y **1 MAL**: «abierto en computador» |

Ese MAL es un aviso `GPU stall due to ReadPixels` que la prueba cuenta como error. Este Chromium sin tarjeta de video lo da hasta con un lienzo WebGL vacío. Las comprobaciones de la prueba pasan. No toqué `escena.mjs`; en tu PC no debería salir.

`teatro.mjs` abre las 447 vistas: ninguna en negro ni dentro de un objeto, y desde todas se ve el escenario. **En 56 butacas de palco la baranda o las filas de adelante tapan el piso del escenario**; se ve solo a la altura de una persona. El viaje entre butacas se probó en 119 pares, sin atravesar nada.

## Para que decidas

- **El campo de visión.** Usé los 50° pedidos. Desde las primeras filas de platea, en el sitio, el marco dorado queda justo fuera del cuadro. Con 58° entraría y se leería más como teatro.
- **En celular** arrastrar sobre la sala mueve la cámara. Para bajar al texto se usa la franja que asoma o el panel.
- **La rueda** acerca. Hacia abajo, sin acercamiento que quitar, sigue bajando la página.
- No hace falta ningún texto nuevo: el lienzo usa «Ver desde aquí» como nombre.

## Cuando llegue la sala nueva

1. `git merge origin/claude/teatro-escena` y `cp -r .orquestar/teatro/web/. assets/teatro/`.
2. Quitar los `relleno` de `visor.json` y volver a ajustar `velo` y `luz`: están calibrados para esta exportación.
3. Un material nuevo necesita su entrada en `visor.json`; sin ella sale pardo liso.
4. Con más peso habrá que mostrar la sala antes de que lleguen todas las texturas. Hoy espera a tenerlas, y `FORMATO.md` pide que llegue primero lo de enfrente.
5. `node pruebas/teatro.mjs` y `pruebas/teatro/fotos.mjs`.

## No pude comprobar

Cuadros por segundo con tarjeta de video, un teléfono de verdad (pellizco, inercia, memoria), Safari, Firefox ni lector de pantalla. No horneé ni rendericé nada nuevo en Cycles: comparé con las seis referencias.
