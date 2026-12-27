# Entrega: La Divine

Archivos cambiados: `sitio/escenas/divine.js` y `sitio/escenas/divine.css`. Nada más.

## Qué hace
- **Portada:** cortina cerrada con 26 pliegues, se abre recogiéndose hacia los lados, se prende la luz, aparecen las 447 butacas por filas y se venden 261 en grupos de 2 a 4, siempre en el mismo orden. Quedan 186. Al repetir, la cortina se cierra desde donde esté y todo parte de nuevo. Se puede elegir una butaca ahí mismo.
- **Proyecto abierto:** plano con zonas y filas, selector de zona (lleva a una butaca libre céntrica), butaca anterior y siguiente, reserva con cuenta de 10:00 y barra, soltar y vencimiento.
- **Ver desde aquí:** cada punto se vuelve el respaldo de su asiento y el escenario del plano se levanta en 3D con las medidas de `SALA`. Se mira a los lados arrastrando (35°, con resistencia) o con las flechas, y la cámara camina al cambiar de butaca.
- **Materiales:** `lineas()` entrega siempre 26 líneas. `piezas()` entrega la boca, la butaca elegida si hay una, y el escenario cuando la cortina va por más de la mitad.

## Pruebas
| Prueba | Resultado |
|---|---|
| `escena.mjs divine` | 14 de 14 bien |
| `sitio.mjs` | 40 de 40 bien (igual que antes de empezar) |
| `contraste.mjs` | 237 pares, todos cumplen |
| `visitas.mjs` | 17 de 17 bien |
| `archivo.mjs` | 16 bien, ninguna falla |
| `seguridad.mjs` | bien |
| `textos.mjs` | falla, y ya fallaba en `rediseno`: lista textos "sin uso". De esta escena quedan tres, que usa `hoja.js` armando la clave |
| `fluidez.mjs` | falla en celular 4x y ya fallaba en `rediseno` con números parecidos (mide VoyBus, no esta escena) |

Aparte revisé con guiones propios: el vencimiento (adelantando el reloj), cerrar desde la vista con una reserva puesta, tocar una vendida, arrastre y teclado en la vista, inglés, alto contraste, letra al 150 % y tamaños de 320 a 1920.

## Lo que no quedó bien o no se pudo comprobar
- **Fluidez en celular lento.** Sin tarjeta gráfica y con el procesador 4 veces más lento, la portada da unos 25 cuadros por segundo (17 mientras se abre la cortina, casi 60 en la venta), abrir 36, pasar a la vista 38 y cambiar de butaca dentro de ella 26. Velo dio 46 en su portada con la misma medida. En computador va a 60. Falta verlo en un celular de verdad.
- **Transición con los mismos materiales.** El motor de esta rama todavía no usa `lineas()` ni `piezas()`. Comprobé que siempre entregan datos válidos, pero no cómo se ven viajando.
- **Pantallas muy bajas** (844×390) y 320×640: el panel se desplaza por dentro y el plano queda chico. A 320 px el escenario pierde su rótulo porque no cabe.
- **En celular** las butacas quedan a 8 px una de otra: se elige la más cercana al dedo, y para afinar están los botones y el selector.
- No se probó con un lector de pantalla real ni con Safari o Firefox.

## Decisiones que conviene saber
- Con contraste alto la cortina va en grises, para que el menú se lea encima.
- El selector de zona, antes de elegir, muestra `e.abre` ("447 butacas en 5 zonas."), porque no hay un texto propio para eso.
- Si se reserva otra butaca, la anterior se suelta: hay una sola reserva a la vez.

Láminas (cada una en claro y oscuro): 1 portada y 2 proyecto en computador, 3 portada y 4 proyecto en celular.
