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

## 6. Lo que ya se vio en las láminas
Quien juntó las ramas miró las láminas. Rocas, los botones, Algo y Contacto quedaron en el punto justo: úsalos como medida. Esto hay que resolverlo o descartarlo con una captura:

- **Lista, tema oscuro, salto de VoyBus a UFC** (`entrega-reactivo-controles/2-lista.jpg`, tercera fila): un cuadro sale sin lista y sin color de fondo. Averigua si es la captura o un destello de verdad, y si ya pasaba en la base.
- **Panel de contacto al cerrarse** (`4-panel-antes-despues-y-hoja.jpg`, derecha): el correo se parte en dos líneas y se monta sobre "WhatsApp". Antes cabía en una. Al cerrar no puede cambiar de línea nada. Mira también el panel abierto, los otros paneles, inglés, A++ y el asa en celular, que quedó sin probar.
- **VoyBus, la línea bajo la mano:** apenas se distingue de las demás, porque el azul de la 102 manda. Tiene que entenderse cuál es. Donde se juntan muchas líneas cambia varias veces seguidas: que no parpadee.
- **UFC, los aros de las otras peleas:** se ven poco. Que se noten sin competir con la pelea elegida.
- **La Divine en celular:** revisa que fuera del foco las butacas y los letreros se sigan leyendo.
- **Fondo en celular:** casi no se nota. Decide si vale lo que cuesta.
- **Rocas en claro:** las muestras se ven menos que en oscuro.
- **Sobre mí:** las semanas que bajan de tono siguen siendo datos. Mide su contraste.

## 7. Arreglos pendientes del motor y de las pruebas
- `motor.js`: al terminar un salto lejano, `mano.calma` pasa de 0 a 1 en un solo cuadro y la reacción aparece de golpe. Propuesta sin probar: `const c = 1 - tramo(.01, .1, Math.abs(u - cerca)); mano.calma = c < mano.calma ? c : Math.min(c, mano.calma + dt / .15); if (mano.calma < c) vivo = true;`
- `golpe()` de `mano.js` mide en rectángulo y UFC necesita el octágono: si puede recibir la forma sin complicarse, evita la copia en `ufc.js`.
- **UFC en celular con la CPU a un cuarto baja de 52 a 22 cuadros por segundo con la mano encima.** Es lo más caro de todo. Arréglalo o quítale trabajo.
- `sitio.mjs` y `plano-dedo.mjs` tocan la página cuando la pantalla de carga todavía la tapa. Después de cada `goto`, espera a que `<html>` pierda la clase `cargando`. No es aflojar la prueba: una persona tampoco puede tocar antes.
- Varias esperas usan `waitForFunction` con una función que devuelve una promesa, y con el `playwright-core` nuevo terminan antes de tiempo. Cámbialas por `evaluate` en un ciclo. Afecta a `viaje` y a `visitas` ("en reposo no dibuja"). La espera del QR (1,6 s) también es corta.
- No cambies lo que una prueba exige para que pase. Si crees que exige algo equivocado, déjala fallando y explícalo.
- `visitas.mjs`: "se ve en computador oscuro", "muro con dibujos en computador" y "celular: todo a la vista" cambiaron con el fondo nuevo y no se repitieron solas. Compáralas con la base.

## Entrega
`pruebas/entrega-reactivo-final/` con 4 láminas JPG de menos de 400 KB (computador y celular, claro y oscuro, con la mano en acción) y un `LEEME.md`: qué emparejaste, qué quitaste, resultado de cada prueba, fluidez antes y después, qué no pudiste comprobar y qué tiene que decidir Juan. Junta ahí los textos que los agentes propusieron, en español y en inglés. El `LEEME.md` se sube al final.
