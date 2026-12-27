# Cerebro: portafolio SinLeeke.github.io

## Rediseño (desde el 2026-12-26, rama `rediseno`)
Reemplaza lo de abajo donde se contradigan. Lo de `profesionalizar` queda como historia.
- Un solo conjunto de puntos forma cada proyecto. Contrato en `escenas.md`. Código en `sitio/`, sin paso de build.
- Fuera de la página: agujero negro, red, intro y juegos (Juan: "yo los dejaría fuera"). `juegos/` y `assets/agujero.js` siguen en sus direcciones.
- `main` se publica solo. Nada de push ni merge hasta que Juan diga.
- Paso 2 hecho: motor, menú con CV y contacto, VoyBus completo. A Juan le gustó ("vas bien encaminado") y pidió mapa bajo las líneas, el teléfono con el diseño real de la app y textos con separadores. Hecho.
- Paso 3 en curso (Juan: "si tienes otra dirección de arte que quieras imponer, tú hazlo"). Regla: cada pantalla es el lugar o la app de verdad, con sus datos y colores reales, y los puntos son las cosas que hay dentro.
- Al cerrar el 2026-12-26: Sobre mí está completo. La Divine, UFC, Velo y Rocas tienen figura, textos, datos y hoja, pero les falta la historia y la demo: su estado inicial no cambia y "Ver de nuevo" no hace nada. La ola a Carbon se detuvo a los 8 minutos sin haber escrito nada; se relanza con los mismos encargos, uno por escena (dificultad multi, modelo antigravity:gemini-4-carbon-high, verificar `node pruebas/escena.mjs <id>`).
- La presentación dice "Estudiante de Ingeniería en Computación", sin universidad ni ciudad (pedido de Juan).
- 2026-12-26, tarde: Velo no trae ninguna canción (Juan escuchó una hecha en código y pidió no poner ninguna): las columnas muestran el ecualizador, y solo suena la que cargue quien visita, con límites (`velo-archivo.js`, `velo-sonido.js`, `pruebas/archivo.mjs`). También pidió una sección Visitas para dibujar con pincel de tamaño variable y paleta grande (`visitas-datos.js`, `datos/visitas.js`, `pruebas/visitas.mjs`). El servidor de `nube/` ya está en línea y vacío; se aprueba en `/revisar`, que carga `cielo/tarjeta.js` y `cielo/dibujo.js` desde el sitio publicado: hay que publicar `cielo/`. `index.html` lleva un candado (CSP): si cambia el script de la cabecera, `node pruebas/seguridad.mjs --pon`. Para verlo: `node pruebas/ver.mjs`.
- 2026-12-26, noche: Visitas y Velo terminadas. En VoyBus cada línea tiene su micro, su ruta y sus paraderos. Al pasar de un proyecto a otro se vacía la ventana. Juan pidió que las líneas y las piezas también se transformen al bajar (`encargos/transiciones.md`) y que el trabajo pesado se haga en la nube, porque las pruebas le pegaban el computador: subir la rama `rediseno` al repo público está autorizado por él; `main` sigue sin tocarse. Cómo se trabaja allá: `encargos/nube.md`.
- Encargos por escena en `encargos/`; se prueban con `pruebas/escena.mjs`. Las escenas llegan después de VoyBus (`sitio.js`, LUEGO) y se registran ya medidas.
- UFC: son 419 aciertos de 628, no 416. Sale de `modelado/evaluar_modelo.py` promediando las dos esquinas; el README público del modelo dice 0,662 porque no las promedia.
- El plano de La Divine y las 628 peleas estaban en el computador de Juan: ya no hay nada provisorio.
- `assets/og.png` se genera con `sitio/datos/generar-og.mjs`.
- El mapa sale de OpenStreetMap (`sitio/datos/generar-mapa.mjs`) y lleva su crédito. Los recorridos calzan con las calles a 1,3 m de mediana.
- Colores de `sitio/colores.js`: propios, porque `muestra-puntos.html` no estaba en el repo.
- Las demos anteriores (UFC, Velo, La Divine, Rocas) están en `git show profesionalizar:index.html`.
- `pruebas/recorrido.mjs`, `inventario.mjs`, `juegos-portada.mjs` y `cielo.mjs` son del sitio anterior.
- La rama vieja `rediseno` se llama ahora `rediseno-descartado-20-12`.

# Antes: rama `profesionalizar`

Solo lo que no se deduce del código.

## Estado
- 2026-12-21: base = `origin/main` (lo publicado, 2.510 líneas). Paso 1: propuestas de 5 ideas en `propuestas/`. Juan eligió el mismo día (abajo).

## Decisiones
- Se renueva, no se rehace: se quedan agujero negro, red de estrellas, 5 demos, Clawd, negro con rojo, tema claro/oscuro, ES/EN, accesibilidad y los CV.
- La rama `rediseno` (index de 248 líneas) es un diseño descartado. No copiar de ahí.
- Solo el jefe (Opus) toca `index.html`. Las propuestas viven en `propuestas/<id>/` y no se publican.
- Juan ya tiene práctica, así que el sitio deja de decir que la busca. Al 2026-12-21 no hay empresa ni problemática definida: no nombrarla ni suponer nada hasta que él lo diga.
- Cifras: solo las que salen de un repo o de una corrida de pruebas, con su fuente. Si no hay, va sin número.

## Elecciones de Juan (2026-12-21)
- Frase: "Estudio Ingeniería en Computación en Antofagasta y hago apps web, móviles y modelos de datos."
- Juegos para prototipar: Cuota al límite (Gemini 4 Neon) y Última vuelta (Opus).
- Con número: UFC, Velo, La Divine, rocas y VoyBus. foreman va sin número. La Divine: eran 4, se queda "equipo de 4".
- Muro: El cielo, con el panel que se desliza a la derecha. No le gusta dibujar dentro del agujero: quiere pinceles de varios tamaños, colores y a Clawd astronauta poniendo la estrella nueva.
- Muro aprobado ("está perfecto, es justo lo que me imaginaba"). Pidió además: gama completa para crear su color, barra de grosor y un Clawd astronauta espectacular que se toca, se agarra y se zamarrea.
- Tarjetas en Cloudflare; Juan aprueba cada una y hay freno a los robots.
- Cierre: "¿Tienes algún trabajo?" o algo así. CV nuevos sin "Práctica".
- Cambio de tema: no le gustan las animaciones de hoy. Esa parte, y solo esa, con Opus en esfuerzo máximo (`propuestas/transicion/`).

## Gusto de Juan (dicho por él)
- 2026-12-21: su foto queda normal en Sobre mí, como estaba. Nada de efectos sobre su cara. La idea 5 (Solo yo) se cierra.
- 2026-12-21: no llamar "la obra" a sus proyectos ni a nada del sitio; le suena raro.
- Nada de girar, inclinar ni sacudir la página o las tarjetas como láminas: "parece transición de PowerPoint".
- Lo que se mueve es la materia o la luz. Ambición alta; los retoques tímidos no le sirven.

## Comprobar
- `PW=<carpeta con node_modules de playwright-core> node pruebas/inventario.mjs`: 64 puntos de lo que ya funcionaba (63 OK al partir; las flechas en las pestañas de UFC nunca funcionaron).
- `node pruebas/carga.mjs . 5`: carga. Correr sola, sin nada más usando el equipo.
- En Windows usar `py`, no `python`.
