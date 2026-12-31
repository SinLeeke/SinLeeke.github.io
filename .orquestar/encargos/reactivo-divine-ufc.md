# La Divine y UFC responden a la mano

Archivos tuyos: `sitio/escenas/divine.js`, `divine.css`, `ufc.js`, `ufc.css`. La sala en 3D (`sitio/teatro/`) no se toca.

**La Divine**
- **El seguidor:** en un teatro hay un foco que sigue al actor. Aquí sigue la mano por la sala: las butacas que quedan dentro de su círculo se ven enteras y un poco más grandes, y las de afuera bajan apenas. Se logra con el tamaño y la opacidad de los puntos y, si hace falta, un óvalo de borde limpio. No es un resplandor.
- Al pasar por una butaca libre se nota cuál vas a elegir. Al elegirla, el asiento baja como uno de verdad (un resorte corto) y el foco se queda ahí un momento.
- Mientras el telón está cerrado o abriéndose, tocarlo mece la tela desde ese lugar. Los pliegues son líneas que viajan: `lineas()` entrega lo mismo que se ve.
- No cambian de lugar las 447 butacas ni cuáles están vendidas.

**UFC**
- **La lona cede:** las peleas cercanas a la mano se separan un poco, como si pisaras la lona, y vuelven. Un apretón cruza la lona en forma de octágono.
- Al elegir una pelea, las otras de esos dos peleadores se distinguen de las demás si los datos lo permiten y todavía no pasa. No inventes una relación que no esté en `datos/ufc.js`.
- Lleno es acierto y vacío es fallo: la reacción no puede confundir eso ni un instante. No cambies `b.h` ni `b.c` por cercanía.

Pruebas: `escena.mjs divine`, `escena.mjs ufc`, `plano-dedo.mjs`, `viaje.mjs`, `fluidez.mjs`.
