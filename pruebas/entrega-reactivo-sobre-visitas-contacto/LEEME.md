# Sobre mí, Visitas y Contacto responden a la mano

Rama `claude/reactivo-sobre-visitas-contacto`. Cambian `sobre.js`, `visitas.js` y `contacto.js`. No hizo falta tocar el CSS ni `visitas-color.js`. Ningún texto cambió y la foto no se tocó.

## Qué responde y qué significa

| Pantalla | Qué pasa | Qué significa |
|---|---|---|
| Sobre mí, alrededor de la foto | la vuelta por la que pasa la mano se marca entera, las otras se aclaran y las semanas cercanas crecen | cada vuelta es un año |
| Sobre mí, calendario | lo mismo con la fila de ese año | son los mismos datos, ordenados de otra forma |
| Visitas, la hoja | las marcas se apartan hasta 8 px (unos 5 en celular), más con un pincel grueso y más al apretar | el papel cede bajo el pincel |
| Visitas, el muro | al pasar el mouse, llegar con Tab o tocar, el dibujo se rehace trazo por trazo en 0,8 a 1,7 s | así lo dibujó quien lo dejó |
| Contacto | los cuadros del QR se hunden bajo la mano y más al apretar; al tocarlo sale una onda | el código es un botón |

- En el muro, el dibujo terminado queda tenue debajo, así que nunca hay una hoja en blanco. Si la mano se va, lo que falta vuelve desde lo que se ve. Si regresa, sigue donde iba. Tocar un dibujo que ya se está rehaciendo no lo reinicia: antes sí, y se veía un parpadeo.
- El trazo a medias ahora sigue la misma curva que el terminado. Antes cortaba las curvas en línea recta. También mejora el dibujo tenue que aparece en la hoja al llegar.
- **Ya existía y no lo cambié:** el pincel con su tamaño y color antes de tocar la hoja, y el control del tamaño que toma el color al momento. La prueba nueva comprueba las dos cosas.

Las láminas van en 8 cuadros: quieta, entra, encima, se mueve, aprieta, suelta, se va y quieta. En el muro en celular es un toque y lo que sigue.

## Qué descarté

- **Marcar el año con el color de toque:** ahí ese color ya significa "fui ayudante".
- **Que las esquinas del QR se movieran:** son lo que busca la cámara.
- **Agrandar los cuadros del QR:** se juntan y tapan los blancos. Achicarlos se lee mejor.
- **Que la hoja cediera también con el teclado:** el pincel avanza a saltos y se vería a tirones.
- **Encender el QR entero con el foco:** ya tiene su borde de foco. Con Enter, la onda sale del centro.

## Pruebas

| Prueba | Resultado |
|---|---|
| `reactivo-sobre-visitas-contacto` (nueva) | 20 de 20 |
| `textos`, `contraste`, `seguridad`, `accesibilidad` | pasan |
| `visitas` | 6 de 18 fallan, todas "en reposo no dibuja". En la base fallan esas 6 y una más. Mide antes de que termine la historia, porque esta máquina va lenta |
| `sitio` | 11 de 45 fallan, las mismas 11 que en la base: 5 de VoyBus y 6 del QR |
| `viaje` | 1 de 17 falla (la base, 2): "salto VoyBus->Contacto sin cuadro brusco". Es intermitente: medido solo cinco veces, la base pasó el límite de 12 en tres y esta rama en ninguna. En otras cuatro corridas sueltas esta rama falló en tres y la base en ninguna |

**El QR en `sitio.mjs`:** la foto se toma 1,6 s después de bajar, cuando aquí la página todavía no llega. Con la misma prueba y 7 s de espera se leen los 6 casos, incluido alto contraste.

**El QR en la reacción:** `zxing-wasm` lo lee apretado en cinco lugares, con la onda pasando, y con todos los cuadros hundidos a la vez, que la mano nunca logra. Eso último también visto de lejos, a un 40 % del tamaño en computador y un 25 % en celular. Todo en claro y en oscuro.

## Fluidez

`fluidez.mjs`, sola, dos veces antes y dos después. Cuadros por segundo. No hay tarjeta gráfica: sirve para comparar, no como medida real.

| | Base | Ahora |
|---|---|---|
| computador: historia | 54, 56 | 57, 55 |
| computador: abrir | 54, 53 | 49, 56 |
| computador: la micro | 60, 59 | 59, 60 |
| computador: cerrar | 40, 42 | 48, 45 |
| computador: pasar a Contacto | 47, 49 | 51, 52 |
| celular 4x: historia | 17, 18 | 19, 20 |
| celular 4x: abrir | 8, 10 | 10, 9 |
| celular 4x: la micro | 9, 10 | 14, 11 |
| celular 4x: cerrar | 10, 9 | 12, 11 |
| celular 4x: pasar a Contacto | 7, 11 | 12, 10 |

En celular 4x la prueba marca MAL en todo, antes y después.

Con la mano moviéndose sin parar (una corrida de cada una), en computador sigue en 60. En celular 4x baja, porque ahora la figura se redibuja: Sobre mí de 56 a 45, Contacto de 60 a 38 y dibujar en Visitas de 32 a 30. La tinta se pinta en el mismo evento del dedo, que tarda 1,3 ms (antes 1,2).

## Lo que queda

- **Para `sitio/motor.js`, línea 330 (no es mi archivo, lo vi leyendo el código):** al terminar un salto lejano, `mano.calma` pasa de 0 a 1 en un cuadro. Si el mouse quedó justo sobre la figura de destino, la reacción aparecería de golpe. Propongo que suba de a poco: `const c = 1 - tramo(.01, .1, Math.abs(u - cerca)); mano.calma = c < mano.calma ? c : Math.min(c, mano.calma + dt / .15); if (mano.calma < c) vivo = true;`. No lo probé.
- Mientras la mano está sobre un año, los puntos de los demás bajan de 3:1 de contraste. Vuelven al irse, y con alto contraste no se aclaran.
- En celular las semanas del calendario casi no pueden crecer sin tocarse. Ahí lo que se nota es el año entero.
- Falta probar en un teléfono de verdad, en Safari y en Firefox, y leer el QR con una cámara.
- El repo de skills ya no trae `find-animation-opportunities`, `animation-performance` ni `review-animations` con esos nombres. Usé las dos primeras desde la copia instalada en el entorno, y para la revisión, `REVIEW.md` y `RULES.md` de `improve-animations`.
