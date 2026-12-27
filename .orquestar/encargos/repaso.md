# Repaso: teléfono acostado, carga, juegos y pruebas

El portafolio ya tiene todas sus demos. Este encargo cierra lo que quedó suelto. Lee antes `.orquestar/encargos/nube.md`, `.orquestar/encargos/comun.md` y los `LEEME.md` de las ramas `claude/divine`, `claude/ufc` y `claude/rocas` (en `pruebas/entrega-*/`).

## Qué hacer
1. **Teléfono acostado (844 × 390) y pantallas bajas (320 × 640, 1280 × 620).** En La Divine y en Rocas el panel del proyecto abierto se desplaza por dentro, el plano queda chico y el aviso de logro de Rocas se sale. Con el teléfono acostado pon la figura a un lado y los controles al otro, como en computador pero apretado. Revisa también VoyBus, UFC, Velo, Visitas y Contacto abiertos en esos tamaños: nada cortado, nada encima de otra cosa, botones de 44 px y texto de 14 px o más.
2. **Letra grande.** Con el ajuste de letra más grande en celular, las cinco demos abiertas se pueden usar completas.
3. **Carga.** `node pruebas/carga.mjs`, si existe, o mide con CDP simulando 4G y un procesador 4 veces más lento: LCP bajo 2,5 s y CLS bajo 0,1 en 390 y 1440. Si algo no cumple, arréglalo sin tocar el motor.
4. **Juegos y versión en inglés.** Abre las direcciones de los dos juegos que hay en el repo (búscalos: siguen en sus direcciones de siempre) y comprueba que parten, sin errores de consola. Comprueba los dos CV, los enlaces externos (que respondan) y el cambio de idioma en cada demo abierta.
5. **`pruebas/textos.mjs`** falla porque no reconoce las claves que se arman por partes (por ejemplo `ufc.demo.m${m}` o las de `sitio/hoja.js`). Enséñale a reconocerlas y borra de `sitio/textos.js` solo los textos que de verdad nadie usa, en los dos idiomas.
6. **`sitio/datos/generar-rocas.py`** divide la altura de los puntos por el ancho de la foto en vez del alto. Corrígelo. Si las fotos de origen están en el repo, vuelve a generar `sitio/datos/rocas.js` y comprueba con `escena.mjs rocas` que se vea igual; si no están, corrige solo el guion y dilo.

## Archivos
Son tuyos los `.css` de `sitio/` y `sitio/escenas/`, `sitio/textos.js`, `sitio/datos/`, y las pruebas menos `pruebas/viaje.mjs`. Otra persona está cambiando ahora `sitio/motor.js`, `sitio/viaje.js`, `sitio/colores.js` y todos los `.js` de `sitio/escenas/`: no los edites. Si el arreglo tiene que ir ahí, escribe en la entrega qué cambiar y dónde, con el código propuesto.

No cambies el sentido de ningún texto ni agregues textos nuevos sin anotarlos en la entrega: Juan los revisa todos.

Entrega en `pruebas/entrega-repaso/`: láminas en los tamaños pedidos y el `LEEME.md` con lo que pasó en cada punto. Rama `claude/repaso`.
