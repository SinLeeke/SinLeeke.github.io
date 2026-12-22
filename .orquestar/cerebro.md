# Cerebro: portafolio SinLeeke.github.io (rama `profesionalizar`)

Solo lo que no se deduce del código.

## Estado
- 2026-12-21: base = `origin/main` (lo publicado, 2.510 líneas). Paso 1: propuestas de 5 ideas en `propuestas/`. PARADA hasta que Juan elija.

## Decisiones
- Se renueva, no se rehace: se quedan agujero negro, red de estrellas, 5 demos, Clawd, negro con rojo, tema claro/oscuro, ES/EN, accesibilidad y los CV.
- La rama `rediseno` (index de 248 líneas) es un diseño descartado. No copiar de ahí.
- Solo el jefe (Opus) toca `index.html`. Las propuestas viven en `propuestas/<id>/` y no se publican.
- Juan ya tiene práctica, así que el sitio deja de decir que la busca. Al 2026-12-21 no hay empresa ni problemática definida: no nombrarla ni suponer nada hasta que él lo diga.
- Cifras: solo las que salen de un repo o de una corrida de pruebas, con su fuente. Si no hay, va sin número.

## Gusto de Juan (dicho por él)
- 2026-12-21: su foto queda normal en Sobre mí, como estaba. Nada de efectos sobre su cara. La idea 5 (Solo yo) se cierra.
- 2026-12-21: no llamar "la obra" a sus proyectos ni a nada del sitio; le suena raro.
- Nada de girar, inclinar ni sacudir la página o las tarjetas como láminas: "parece transición de PowerPoint".
- Lo que se mueve es la materia o la luz. Ambición alta; los retoques tímidos no le sirven.

## Comprobar
- `PW=<carpeta con node_modules de playwright-core> node pruebas/inventario.mjs`: 64 puntos de lo que ya funcionaba (63 OK al partir; las flechas en las pestañas de UFC nunca funcionaron).
- `node pruebas/carga.mjs . 5`: carga. Correr sola, sin nada más usando el equipo.
- En Windows usar `py`, no `python`.
