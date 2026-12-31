# Rocas y "Algo más grande" responden a la mano

Cambian `sitio/escenas/rocas.js`, `rocas.css` y `algo.js`. La prueba nueva es `pruebas/reactivo-rocas-algo.mjs`. Ningún texto cambió.

## Qué responde y qué significa

**Rocas**
- **Tocar para enfocar.** Al apretar dentro del visor, las cuatro esquinas se juntan en ese punto, esperan 0,4 s y vuelven. Si se mantiene apretado, se quedan ahí. Es el gesto de enfocar de un teléfono. Juntas toman el color de toque y un filo del color del fondo, porque sin eso no se veían sobre el basalto.
- **Las muestras sobre la foto.** Cerca de la mano aparecen los puntos que la app mira, encima de la foto y más grandes donde la roca es más oscura. Al alejarse queda la foto limpia. En celular se ve arrastrando el dedo de lado.
- **El obturador.** El botón de la foto baja en 0,06 s y vuelve en 0,24 s.
- **Enfocar y pasar a la siguiente van juntos.** Las esquinas marcan el punto mientras la foto se recoge, y se abren cuando se forma la roca nueva. El cambio parte en el mismo momento que antes.
- **Con el dedo, el enfoque espera 0,07 s** y se cancela si el dedo se mueve. Sin esa espera, las esquinas saltaban cada vez que alguien bajaba la página.

**Algo más grande**
- Los aros cerca de la mano se llenan y se vacían al alejarse. Un apretón los llena en una onda hacia afuera y se devuelve solo. Los que ya estaban llenos crecen hasta un 14 %, para que el centro también responda.
- Nunca queda lleno entero: la mano alcanza un 30 % del radio y la onda es una franja.
- Responde hasta los bordes de la pantalla, también arriba en celular.

## Láminas

Cuadros en orden: quieta, la mano entra, aprieta, se va, y cómo queda. Claro arriba y oscuro abajo.
- `1-rocas-computador.jpg`, `2-rocas-celular.jpg`, `3-algo-computador.jpg`, `4-algo-celular.jpg`

## Lo que descarté
- **Desenfocar la imagen al tocar:** con el proyecto abierto atrasaba la foto.
- **Una onda de puntos sobre la foto al apretar:** competía con las esquinas y con la foto que se recoge.
- **Un destello del visor al sacar la foto:** parpadea.
- **Mostrar un pedazo de foto antes de sacarla:** adelanta el resultado.

## Pruebas

| Prueba | Resultado |
|---|---|
| `reactivo-rocas-algo.mjs` | 7 de 7 |
| `escena.mjs rocas` | 14 de 14 |
| `textos`, `contraste`, `seguridad` | pasan |
| `viaje.mjs` | 16 de 17 |
| `sitio.mjs` | 36 de 45 |

- **`viaje.mjs`:** falla "salto lejano directo", por un cuadro brusco entre UFC y Velo. Falla igual en la base.
- **`sitio.mjs`:** fallan 4 de VoyBus, 4 del QR y "tocar un paradero pide la parada". Las repetí en la base y en esta rama, y fallan en las dos: al repetirlas, las 6 del QR. No busqué la causa, porque son de otras pantallas.
- Después de esas dos corridas completas hice un retoque chico en `rocas.js`. Con él repetí mi prueba, `escena.mjs rocas`, las fallas de arriba y las 8 de `viaje.mjs` que comparan la ida, la vuelta y el calce. Esas 8 pasan.

## Fluidez

Sin tarjeta gráfica, así que los números son bajos en las dos. Cuadros por segundo, medidos de forma intercalada, dos veces cada una:

| | Base | Esta rama |
|---|---|---|
| Celular: historia | 15 y 17 | 18 y 17 |
| Celular: abrir | 6 y 9 | 10 y 9 |
| Celular: micro andando | 12 y 18 | 9 y 17 |
| Celular: cerrar | 9 y 10 | 9 y 11 |
| Celular: pasar a contacto | 8 y 9 | 11 y 11 |
| Computador: historia | 48 y 52 | 49 y 50 |
| Computador: abrir | 51 y 48 | 47 y 48 |
| Computador: micro andando | 53 y 51 | 55 y 55 |
| Computador: cerrar | 28 y 39 | 38 y 40 |
| Computador: pasar a contacto | 48 y 46 | 46 y 45 |

La diferencia entre las dos cabe en lo que varía cada una. Otra pareja de corridas de esta rama, no intercalada, dio algo menos (15 y 17 en la historia de celular, 8 y 3 al abrir).

Con el mouse moviéndose sin parar en computador sí cuesta más, porque ahora la figura se vuelve a dibujar: Rocas pasa de 59 a 46 por segundo y Algo de 60 a 50 (una medición de cada una). Con la mano quieta no se pide ningún cuadro.

## Lo que no pude comprobar
- Un teléfono de verdad, Safari y Firefox. Falta sentir la espera de 0,07 s con un dedo real.
- En rocas claras, como el granito, las muestras deberían notarse menos que en el basalto. Las láminas solo muestran el basalto.
