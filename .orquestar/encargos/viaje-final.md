# Transiciones, segunda pasada: con las demos completas

El motor del viaje (`sitio/viaje.js`, `sitio/motor.js`) ya está junto con las demos completas de La Divine, UFC y Rocas. Funciona y no da errores, pero esas tres se hicieron antes de que existiera el motor, y a mitad de camino hay cosas que se ven mal. Tu trabajo es que los siete tramos se vean ordenados e intencionales en cualquier punto donde alguien se detenga.

Lee antes `.orquestar/encargos/transiciones.md` (qué pidió Juan y qué se vuelve qué), `.orquestar/escenas.md` (el contrato al día), `.orquestar/encargos/nube.md` y `comun.md`.

## Lo que se ve mal hoy (1440 × 900, claro)
1. **Los puntos parecen ruido.** En `viaje()` de `sitio/motor.js` cada punto parte en un momento al azar (`(q * 7919) % 97`), así que en `f` = 0,25 a 0,75 se pierde toda figura y queda una nube. Los vecinos tienen que moverse juntos: que el desfase dependa de dónde está o a dónde va el punto (una ola que cruza la figura, en el mismo sentido que las líneas) y que el azar sea mínimo o ninguno. Revisa también el emparejado (`ordena`): dos puntos vecinos en una figura deberían llegar cerca en la otra. A mitad de camino se tiene que leer una figura deformándose, no confeti. Es lo más importante de esta pasada.
2. **VoyBus a La Divine**: en 0,75 las rutas ya casi no se ven y no hay cortina: tela y pliegues tienen que aparecer con las líneas, no al final. El escenario viaja como un rectángulo gris vacío: que tenga su color y su luz, o que salga de la boca.
3. **La Divine a UFC**: el escenario queda como un bloque pálido flotando en medio de la jaula hasta el final; los postes rojos cruzan sueltos como palos (que salgan de las esquinas donde la baranda se dobla); la boca del escenario tiene que volverse un octágono (`corte: 1`, `r` = 0,2929 × lado en `piezas()` de `ufc.js`), y la baranda tiene que cerrar sin una punta suelta abajo a la derecha.
4. **UFC a Velo**: las falladas pierden de golpe el centro vacío; los postes se quedan atrás como manchas rojas.
5. **Velo a Rocas y Rocas a Sobre mí**: la foto de la roca se va de golpe y el contorno queda abierto con dos puntas en 0,75. El contorno se cierra antes de que lleguen los puntos o junto con ellos.
6. **Visitas a Contacto en celular**: en 0,25 solo se ve el borde de abajo de la hoja.
7. Si se baja mientras una historia todavía corre (la cortina cerrada, la revisión de UFC a medias, el escaneo a medias, las primeras rutas sin dibujar) también tiene que verse bien.

## Que ande fluido
En un celular simulado 4 veces más lento, el recorrido completo da 10 cuadros por segundo (antes de las líneas daba 12 a 14), y la portada de La Divine da 17 mientras se abre la cortina. Sin tarjeta gráfica los números son bajos, pero comparan. Mide con `node pruebas/fluidez.mjs` y con el perfil del navegador (`Profiler` por CDP) dónde se va el tiempo, y bájalo: por ejemplo la cortina y el fondo de La Divine guardados en imagen, menos vértices por línea en camino, no volver a calcular `lineas()` y `piezas()` si la escena está quieta, y no pintar lo que está fuera de la pantalla. Meta: el recorrido en celular al menos como antes de las líneas (14), y ningún cuadro sobre 120 ms en ese equipo. No cambies calidad visible por velocidad sin decirlo.

## Pruebas
Todas tienen que pasar: `viaje.mjs`, `sitio.mjs`, `visitas.mjs`, `archivo.mjs`, `seguridad.mjs`, `contraste.mjs`, y `escena.mjs` para `velo`, `divine`, `ufc` y `rocas`. Si `viaje.mjs` marca un salto real, arréglalo; no aflojes la prueba. Agrégale una pasada con las historias a medio camino.

## Archivos
Son tuyos `sitio/motor.js`, `sitio/viaje.js`, `sitio/colores.js`, los `.js` de `sitio/escenas/`, `pruebas/viaje.mjs` y `.orquestar/escenas.md`. Los `.css`, `sitio/textos.js`, `sitio/datos/` y las demás pruebas los tiene otra persona en este momento: si necesitas algo ahí, anótalo en la entrega.

Entrega en `pruebas/entrega-viaje-final/`: láminas con los siete tramos en 0,25, 0,5 y 0,75 (computador y celular, claro y oscuro) y el `LEEME.md` con la tabla de antes y después. Rama `claude/viaje-final`.
