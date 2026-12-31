# La Divine y UFC responden a la mano

Rama `claude/reactivo-divine-ufc`, desde `claude/reactivo-base`. Cambian `sitio/escenas/divine.js` y `sitio/escenas/ufc.js`, y se agrega `pruebas/reactivo-divine-ufc.mjs`. Los dos CSS no hicieron falta. Ningún texto cambió.

## Qué responde y qué significa

**La Divine**
- **El seguidor.** Es el foco que en un teatro sigue al actor. Las butacas dentro del óvalo crecen un 20 % y las de afuera bajan un 20 % de opacidad. El óvalo es un tono parejo de borde limpio.
- **La butaca que vas a elegir.** La libre que está bajo el mouse crece 1,5 veces. Una vendida ya no crece, porque no se puede elegir.
- **El asiento baja.** Al elegir, la butaca se hunde unos px y vuelve con un rebote corto. El foco se queda ahí 0,8 s, o menos si la mano ya se fue a otro lado. También pasa al elegir con el teclado o por zona.
- **La tela se mece.** Con el telón cerrado o abriéndose, los pliegues siguen a la mano y un apretón los abre desde ese lugar. `lineas()` entrega lo mismo que se ve.

**UFC**
- **La lona cede.** Las peleas cercanas se separan hasta 8 px. La que está justo debajo no se mueve, y en el borde casi nada, porque ahí la lona está tensada.
- **El apretón la cruza en octágono,** solo si cae dentro de la jaula.
- **Las otras peleas de esos dos.** Al elegir una, las demás de cualquiera de los dos peleadores llevan un aro fino. Sale de `datos/ufc.js`: 607 de las 628 tienen al menos otra. Si se buscó a un peleador, mandan sus aros, como antes.
- Lleno y vacío no cambian: `b.h` no se toca y la cercanía no cambia `b.c`.

## Láminas
Cada fila va en orden: antes, entra, encima, aprieta, suelta, se va, reposo. Arriba claro, abajo oscuro.
1. `1-divine-computador.jpg` (la tercera fila es la tela)
2. `2-divine-celular.jpg`
3. `3-ufc-computador.jpg`
4. `4-ufc-celular.jpg`

## Ideas descartadas
- Una onda por las butacas al apretar: no representa nada en un teatro.
- Un aro de color en la butaca bajo el mouse: se confunde con la elegida.
- Que se mezan las cortinas ya recogidas: los pliegues quedan a 4 px o menos y no se lee como tela.
- Mover la jaula con la lona: es rígida, y sus líneas son las que viajan a las otras pantallas.
- Apagar las demás peleas al elegir una: parecería un filtro.

## Pruebas

| Prueba | Resultado |
|---|---|
| `reactivo-divine-ufc.mjs` | 13 de 13 |
| `escena.mjs ufc` | 14 de 14 |
| `escena.mjs divine` | 13 de 14. "Proyecto abierto en computador" se cayó por tiempo al correr junto a otra. Sola falla por un aviso de WebGL de este equipo sin tarjeta gráfica, igual que en la base |
| `viaje.mjs` | 16 de 17. "Salto lejano" marca a ratos un cuadro brusco de UFC a Velo. Repetida sola: falló 1 de 3 con el cambio y 1 de 3 en la base |
| `plano-dedo.mjs` | 20 fallas, las mismas en la base. Ver abajo |
| `textos`, `contraste`, `seguridad` | bien |

**`plano-dedo.mjs` toca antes de tiempo.** Su `waitForFunction` recibe una función `async` y aquí no espera, así que el toque cae en la pantalla de carga. En una copia que espera a que se vaya la clase `cargando`, pasa en los 6 tamaños con este cambio. Arreglo propuesto, justo después de `p.goto(...)`: `await p.waitForFunction(() => !document.documentElement.classList.contains('cargando'))`. No la modifiqué.

## Fluidez
Equipo sin tarjeta gráfica: solo sirve comparar. Cuadros por segundo, dos corridas de cada una.

| `fluidez.mjs` | Celular, antes | Celular, después | Computador, antes | Computador, después |
|---|---|---|---|---|
| la historia | 17, 18 | 16, 17 | 52, 54 | 55, 55 |
| abrir | 5, 8 | 7, 9 | 48, 51 | 52, 53 |
| la micro andando | 12, 10 | 16, 11 | 54, 57 | 59, 52 |
| cerrar | 7, 9 | 11, 9 | 41, 42 | 41, 34 |
| pasar a contacto | 9, 12 | 8, 12 | 47, 49 | 50, 49 |

Esa prueba recorre VoyBus y Contacto, así que medí aparte mis dos pantallas:

| | Celular, antes | Celular, después | Computador, antes | Computador, después |
|---|---|---|---|---|
| historia de La Divine | 20, 23 | 19, 21 | 58, 58 | 57, 57 |
| historia de UFC | 27, 29 | 26, 27 | 60, 59 | 60, 59 |
| mano sobre La Divine | 25, 28 | 22, 22 | 60, 60 | 60, 60 |
| mano sobre UFC | 52, 52 | 22, 23 | 60, 60 | 60, 60 |

- La historia de La Divine la repetí 5 veces alternando con la base, en celular: 21 de promedio en las dos.
- Con la mano sobre UFC, el celular simulado baja de 52 a 22. Antes la figura no se redibujaba al pasar la mano y ahora sí, a un ritmo parecido al de su historia. Falta verlo en un teléfono de verdad.
- Con la mano quieta no se piden cuadros.

## Lo que falta o no pude comprobar
- La tela se puede tocar cerca de 2 segundos por historia. Después el telón ya está abierto.
- En celular el dedo tapa parte del óvalo. Se ve mejor al soltar, cuando se queda en la butaca.
- El aro de las otras peleas no lleva explicación. Propuesta para que la apruebe Juan: "Con un aro, las otras peleas de los dos." / "Ringed: the other fights of these two."
- `golpe()` de `mano.js` solo abre círculos, así que UFC mide su octágono con `mano.ondas`. Se podría juntar si `golpe()` aceptara la forma de medir la distancia.
- Revisé el diseño con `review-animations`, `apple-design`, `find-animation-opportunities`, `animation-performance` y `choreograph`. Varias ya no están en el repo de Emil; usé las instaladas en la sesión.
- Sin probar en Safari, Firefox ni en un teléfono real.
