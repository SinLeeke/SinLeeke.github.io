# Revisión final de las reacciones

Las seis ramas ya vienen juntas en `claude/reactivo-junta`. Parte de ahí, trabaja en `claude/reactivo-final` y lee primero `reactivo.md`, los seis encargos y los seis `LEEME.md` de `pruebas/entrega-reactivo-*`. Tú no escribiste nada de esto: míralo con ojos nuevos. Aquí sí puedes tocar todo `sitio/`.

Baja las skills como dice `reactivo.md` y usa `review-animations`, `choreograph`, `animation-performance` y `mobile-native`.

## 1. Que parezca hecho por una sola persona
Seis agentes trabajaron por separado. Recorre las nueve pantallas con la mano y compara: ¿entran y se van con la misma rapidez?, ¿el fondo y la figura responden juntos o compiten?, ¿alguna pantalla grita y otra casi no responde? Empareja fuerza, alcance y tiempos. **Si algo sobra, quítalo:** si el fondo y la figura reaccionan a la vez y cansa, baja el fondo.

## 2. Que no se rompa lo de antes
- Con la mano quieta, cada pantalla se ve igual que en `claude/reactivo-base`: compara capturas.
- Bajar, saltar, abrir y cerrar a medio camino, con la mano moviéndose encima. Nada salta al empezar ni al terminar un viaje.
- Cambio de tema y de idioma, letra A++, inglés, movimiento reducido, alto contraste y teclado.
- El QR se lee en el peor cuadro. La foto de Juan no tiene nada encima. Ningún texto cambió: compara `sitio/textos.js` con la base.
- Los seis tamaños de `docs/mover.md`.

## 3. Rendimiento
`fluidez.mjs` contra la base, dos veces cada una y alternadas. Si algo quedó más lento, arréglalo o quita esa reacción.

## 4. Pruebas
Todas, las de siempre y las seis `reactivo-*.mjs`. Las que no comparten nada córrelas a la vez, sin pasar de tres navegadores; `fluidez` va sola. La que falle se repite sola antes de darla por real.

## 5. Guías
Pon al día `docs/diseno.md`, `docs/mover.md` y `AGENTS.md` con lo que quedó: qué responde en cada pantalla y qué significa. Corto, y corrige lo que haya dejado de ser cierto.

## Entrega
`pruebas/entrega-reactivo-final/` con 4 láminas JPG de menos de 400 KB (computador y celular, claro y oscuro, con la mano en acción) y un `LEEME.md`: qué emparejaste, qué quitaste, resultado de cada prueba, fluidez antes y después, qué no pudiste comprobar y qué tiene que decidir Juan. Junta ahí los textos que los agentes propusieron, en español y en inglés. El `LEEME.md` se sube al final.
