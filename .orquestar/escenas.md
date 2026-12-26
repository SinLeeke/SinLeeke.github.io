# Contrato de una escena (rediseño, rama `rediseno`)

Cada escena es un archivo en `sitio/escenas/<id>.js`. El motor (`sitio/motor.js`) mueve los puntos y abre los proyectos; no sabe nada de cada escena. `voybus.js` es el ejemplo completo y `contacto.js` el mínimo.

## Qué exporta
Un objeto con:
- `id`, `n` (cuántos puntos, máximo 746; si son menos, el motor los junta), `contada: false`, `nombre()`.
- `acomoda()` opcional: decide qué cabe, antes de que el motor mida.
- `mide()`: se llama al cargar, al cambiar tamaño, tema o idioma. `this.marco` ya trae `{x, y, w, h}` de la figura en px.
- `arranca()`: empieza la historia. Corre una vez. Si se llama a mitad de camino, parte desde lo que se ve.
- `final()`: deja la imagen terminada. Es lo que se ve con movimiento reducido.
- `avanza(dt, k)`: un paso de tiempo. `k` va de 0 (portada) a 1 (abierto). Devuelve `true` si necesita otro cuadro; en reposo devuelve `false`, para no gastar batería.
- `puntos(b, fin)`: llena `b.x, b.y, b.r, b.a` y `b.c` (0 tinta, 1 toque). Con `fin` llena la imagen terminada.
- `debajo(ctx, a)` y `encima(ctx, a)` opcionales: lo que no son puntos. `a` es la opacidad.
- `toca(x, y)`, `sobre(x, y)`, `dentro(x, y)` opcionales.
- `monta({ventana, hoja})`: arma el proyecto abierto. `ventana` es la demo a pantalla completa y `hoja` el texto que sube por encima. Se arma antes de que lo abran.
- `alAbrir()`, `abre(k)`, `alCerrar()` opcionales. La ida y la vuelta usan la misma `k`: nada de animaciones aparte.

## Reglas
- Cada punto es algo real. Un punto que no representa nada, no va.
- Inicio, desarrollo y resultado. Una línea de texto (`data-estado="<id>"`) dice qué pasa y avisa si es simulado.
- Colores solo desde `M.color` (`fondo`, `tinta`, `toque`) y `sitio/colores.js`. Un color que viene de los datos pasa por `visible()`.
- Textos solo en `sitio/textos.js`, en los dos idiomas.
- Se puede interrumpir en cualquier momento sin saltos: `Resorte` o física, no duraciones fijas.
- Si la escena muestra una app real, usa los colores y textos de esa app (como el teléfono de VoyBus).

## Lo que ya costó aprender
- Texto girado en el canvas cada cuadro baja a 17 por segundo en un celular: dibujarlo una vez y mover la imagen (`rotula` en `voybus.js`).
- Una sombra muy difuminada en algo del tamaño de la pantalla cuesta 150 ms al aparecer. Usar una línea.
- Con movimiento reducido, `transition: none`. Una duración de 0,01 ms hace que las medidas lean el valor anterior.

## Antes de entregar
`PW=<carpeta con playwright-core> QR=<carpeta con zxing-wasm> node pruebas/sitio.mjs`, `node pruebas/contraste.mjs`, `node pruebas/textos.mjs` y, sola, `PW=... node pruebas/fluidez.mjs`.
