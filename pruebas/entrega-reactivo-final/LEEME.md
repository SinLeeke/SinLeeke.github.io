# Revisión final de las reacciones

Rama `claude/reactivo-final`, desde `claude/reactivo-junta`. Ningún texto cambió: `sitio/textos.js` es igual al de la base. La foto tampoco se tocó.

**Láminas:** 1 y 2 computador, 3 y 4 celular, en claro y en oscuro. Cada pantalla va dos veces: quieta y con la mano encima.

## Qué emparejé
- **Las ondas:** cada pantalla las abría a su ritmo, de 420 a 640 px por segundo. Ahora van todas a 560, en el fondo y en la figura. La barra de Contacto sigue más rápida, porque es una pasada.
- **La línea de VoyBus** se entiende a la primera: las otras bajan más y ella lleva un borde del color de la tierra. Para cambiar de línea la mano tiene que quedarse 0,14 s, así no parpadea. Si se lee el nombre de un paradero, la línea es la de ese paradero.
- **Las otras peleas de UFC** llevan el mismo aro rojo que cuando se busca a un peleador, más fino.
- **Las muestras de Rocas:** en claro eran del color de la arenisca y se perdían. Ahora son más claras, y oscuras sobre el granito.
- **Las semanas de Sobre mí** bajaban a 2,1:1. Ahora no bajan de 3:1.
- **Al llegar de un salto lejano** la reacción vuelve en 0,15 s y no de golpe.

## Qué quité
- La copia de la onda en `ufc.js`: `golpe()` ahora recibe la forma. La onda ya no empuja las peleas, solo las agranda.
- El rastro del fondo en celular (la estela y el brochazo). No se notaba y era lo más caro del fondo. Quedan la onda y lo que se deforma al pasar.

## Lo que se había visto en las láminas
- **El cuadro sin lista en oscuro es de la captura.** Entre la base y esta rama miré 364 cuadros de lo que muestra el navegador y ninguno salió vacío. Al sacar fotos sueltas salió 1 de 28, y en la base también 1 de 28.
- **El correo del panel** se partía también con el panel abierto, porque el botón reservaba el ancho de «Copiado». Ahora cabe en una línea en computador, en celular de 390 px, en inglés y en computador con A++. En celular con A++ sigue en dos, igual que en la base. El visto pasó al margen derecho.
- **El asa en celular:** tomada a medio subir no salta.
- **La Divine en celular:** los letreros no bajan. Fuera del foco, las butacas libres quedan en 4,5:1 o más. Las vendidas quedan en 3,2:1 y la peor en 2,2:1; no se pueden elegir y las dejé así.

## Pruebas
La última ronda fue completa, con tres navegadores a la vez.

| Prueba | Resultado |
|---|---|
| Las seis `reactivo-*` y la nueva `reactivo-final` | pasan |
| `visitas`, `viaje` en celular, `escena` de ufc, velo y rocas, `accesibilidad`, `lectura`, `filos`, `plano-dedo`, `textos`, `contraste`, `seguridad`, `archivo` | pasan |
| `sitio` | 43 de 45. "Teclado" y "el panel se arrastra" fallaron en la ronda y pasan solas |
| `viaje` en computador | 9 de 10. "Salto lejano" (UFC a Velo) falló en la ronda, y también en la ronda de la base. Sola pasa en las dos |
| `escena divine` | 12 de 14. "Se interrumpe" pasa sola. **"Proyecto abierto en computador" sigue fallando sola**, por un aviso de WebGL de este equipo sin tarjeta gráfica. En la base falla igual |

- **Con las esperas arregladas, casi todas las fallas de siempre desaparecen también en la base:** `sitio` pasó de unas 10 a 1 y `visitas` pasa entera. Las tres de `visitas` que había que comparar pasan en las dos.
- Las esperas están en `servidor.mjs`: `cargada()`, `escenas()` y `hasta()`. No cambié lo que exige ninguna prueba. En `reactivo-fondo` el reposo se mide cuando termina la onda, que dura 1,6 s; antes fallaba también en la rama junta.
- **Con la mano quieta se ve igual que la base** en los seis tamaños, en oscuro, inglés, A++, alto contraste y movimiento reducido. En computador oscuro cambia el ícono del tema, que ahora va girado media vuelta.
- Moví la mano sin parar mientras cambiaba de pantalla, tema e idioma y abría y cerraba proyectos: sin errores, y vuelve al reposo.
- El QR se lee apretado, con la onda y con todos los cuadros hundidos.

## Fluidez
Cuadros por segundo, dos corridas de cada una, alternadas y solas. Este equipo no tiene tarjeta gráfica: sirve para comparar.

| | Base | Ahora |
|---|---|---|
| computador: historia | 58, 55 | 56, 54 |
| computador: abrir | 52, 52 | 53, 49 |
| computador: la micro | 59, 59 | 58, 55 |
| computador: cerrar | 53, 52 | 43, 38 |
| computador: pasar a Contacto | 49, 49 | 51, 47 |
| celular 4x: historia | 18, 19 | 23, 20 |
| celular 4x: abrir | 9, 10 | 9, 9 |
| celular 4x: la micro | 13, 11 | 15, 11 |
| celular 4x: cerrar | 12, 10 | 11, 10 |
| celular 4x: pasar a Contacto | 14, 13 | 11, 8 |

- **"Cerrar" y "pasar a Contacto" salieron más bajos.** En una pareja anterior, "cerrar" dio 42 y 42 en la base contra 42 y 41. "Pasar a Contacto" lo medí aparte tres veces: la base dio 10, 22 y 13 y esta rama 20, 15 y 10. Creo que es ruido, pero no puedo asegurarlo.
- **UFC en celular con la mano encima no quedó resuelto: sube de 27 a 33, y la base da cerca de 58.** En la base la figura no se movía con la mano. Probé otras tres formas de dibujar los puntos y ninguna ayudó de forma clara. Lo que ayudó fue dibujar el fondo menos veces en un equipo lento, y eso vale para todas las pantallas. Casi todo el tiempo que queda es pintar píxeles sin tarjeta gráfica, así que hay que verlo en un teléfono.

## Lo que no pude comprobar
- Un teléfono de verdad, Safari, Firefox, un lector de pantalla y el QR con una cámara.
- Cómo se sienten los tiempos con una mano de verdad.
- `review-animations` ya no está en el repo de skills: usé `REVIEW.md` de `improve-animations`. `animation-performance` la tomé de la copia instalada.

## Qué tiene que decidir Juan
1. **Si UFC responde en celular.** Conviene probarlo en su teléfono. Si se traba, la salida es que ahí solo responda el fondo.
2. **Si VoyBus baja demasiado las otras líneas.** Es la reacción más fuerte de todas. Se regula con el `.72` de `apaga` en `voybus.js`.
3. **Si quiere explicar los aros de UFC.** Es el único texto que propusieron los agentes, y no está puesto:
   - Español: "Con un aro, las otras peleas de los dos."
   - Inglés: "Ringed: the other fights of these two."
