# Pruebas finales de la entrada

`af0e252` no rompió nada y arregla lo que decía: con `#contacto` en un celular lento, la página quedaba corrida 155 px en `7432ce4` y ahora queda en 0. No toqué `sitio/` ni las pruebas.

Encontré dos casos en que la página queda corrida. Los dos ya estaban en `7432ce4`, así que no los arreglé. Están en «Lo que sigue corrido».

Todo se midió en Linux, con Chromium y sin tarjeta gráfica.

## Pruebas

La primera vuelta fue de a dos pruebas a la vez, y `fluidez.mjs` sola. Lo que falló lo repetí aquí y en `7432ce4`.

| Prueba | Resultado | En `7432ce4` |
|---|---|---|
| `intro` | bien, 34 de 34 | no la corrí |
| `visitas`, `plano-dedo`, `lectura`, `filos`, `archivo` | bien | no las corrí |
| `contraste`, `textos`, `reglas`, `seguridad`, `accesibilidad` | bien | no las corrí |
| `escena` ufc, velo y rocas | bien | no las corrí |
| las siete `reactivo-*` | bien | no las corrí |
| `sitio` | **falló 1, una vez**: «abrir, cerrar y abrir rápido». Esa prueba sola, bien 2 de 2 | sola, bien 2 de 2 |
| `viaje` | **falla 1 casi siempre**: cuadro brusco de UFC a Velo. Sola, falló 7 de 8 | falla la misma: 6 de 8 |
| `escena divine` | **falla 1**: avisos de WebGL por dibujar sin tarjeta gráfica | falla la misma, 2 de 2 |
| `teatro` | **fallan 3** | fallan las mismas 3, 2 de 2 |
| `fluidez`, computador | **falla a veces**: «cerrar», 1 de 3 | falla a veces: 1 de 3, en «cerrar» y «pasar a contacto» |
| `fluidez`, celular con CPU 4x | **falla**: 6 a 18 cuadros por segundo | falla: 6 a 18 |

- **`sitio`:** falló con otra prueba pesada corriendo a la vez. No volví a correrla entera, y no comprobé si en `7432ce4` falla igual con la máquina ocupada.
- **`sitio`, `viaje` y `escena divine`:** en las repeticiones corrí solo la prueba que había fallado.
- **`teatro`:** cada repetición fue con las dos versiones a la vez, no sola.

## La medida nueva

Comparé el largo que usa `mide()` con el real, sin los lienzos, en 54 combinaciones: celular parado y acostado, computador y zoom del navegador al 67, 110 y 150 %, con la letra normal, al 125 % y al 150 %, en Contacto, con el panel de ajustes abierto y con un proyecto abierto. Coincide en todas. El zoom lo simulé cambiando el tamaño de la ventana y la densidad de la pantalla.

Con CPU 4x, `#contacto` también queda en su lugar con la letra al 125 %, con el teléfono acostado, con el panel abierto y con la página ampliada con los dedos.

## Cada dirección, en 390×844 con CPU 4x

Las nueve pantallas con `#` y las cinco con `#abrir-`, tres veces cada una:

- **Al llegar:** las 42 cargas quedan al inicio de su sección, con menos de 2 px de diferencia.
- **Al girar el teléfono después:** 33 de 42 bien. Las otras 9 son tres direcciones que fallan siempre.

## Lo que sigue corrido

| Cuándo | Cuánto | Qué se ve | En `7432ce4` |
|---|---|---|---|
| `#contacto` en celular con la letra al 150 %, también sin CPU lenta | 336 px | el código QR queda cortado arriba; el título y los datos sí se ven | igual |
| `#sobre`, al girar el teléfono | 2095 px | aparece en la lista de herramientas y no al inicio | igual |
| `#ufc`, al girar el teléfono | 53 px | el título y la parte de arriba del dibujo quedan cortados | igual |
| `#divine`, al girar el teléfono | 8 px | casi no se nota | igual |

En el primero, Visitas se acorta 336 px cuando llega. Con esa letra Contacto es más larga que la pantalla, así que el navegador no recorta el scroll, y `mide()` solo corrige cuando hay recorte.

## Lo que no pude comprobar

- Safari, Firefox y un teléfono de verdad. El giro lo simulé cambiando el tamaño de la ventana: un teléfono puede dejar la página en otro lugar.
- La fluidez real: sin tarjeta gráfica los números solo sirven para comparar versiones.
