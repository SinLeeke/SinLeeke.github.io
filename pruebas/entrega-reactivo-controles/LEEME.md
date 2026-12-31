# Los controles responden a la mano

Rama `claude/reactivo-controles`. Archivos: `sitio/estilo.css`, `sitio/sitio.js`, `index.html` (solo el punto de la lista) y la prueba nueva `pruebas/reactivo-controles.mjs`. `hoja.js` no hizo falta tocarlo. Ningún texto cambió.

## Qué responde y qué significa
- **Botón principal:** la trama del fondo aparece por dentro desde donde entró la mano y se va por donde salió: ese botón es parte de la misma pantalla. En celular vive mientras el dedo aprieta; con teclado parte del centro. No hay puntos detrás de las letras y su color siempre se aleja del de la letra, así el contraste nunca baja.
- **Lista de abajo:** un punto viaja bajo los nombres y dice por qué pantalla vas. Acompaña al color, que marca el destino al instante. «Algo más grande» queda a medio camino entre Rocas y Sobre mí.
- **Enlaces:** una línea de puntos bajo el texto, igual en todos. Las flechas se corren 2 px hacia donde apuntan, y la de «Volver», hacia atrás.
- **Copiar el correo:** se dibuja un visto junto a «Copiado». El botón reserva desde antes el ancho del texto más largo.
- **Tema:** el medio círculo gira media vuelta en los 0,5 s de la ola. La ola no se tocó.
- **Interruptores:** la perilla se estira 4 px al apretar y se devuelve sin salto si la tocas dos veces. El color ahora pasa en 0,2 s.
- **Hoja de un proyecto:** sube 8 px con el mouse cerca del borde. No lo hace si el mouse está sobre un control de la demo.

## Errores de antes que quedaron arreglados
- **Al cerrar un panel en computador, saltaba a la esquina de arriba a la izquierda** mientras se apagaba (lámina 4, izquierda antes y derecha ahora).
- En celular, tomar el asa mientras el panel venía subiendo lo hacía saltar. Este arreglo está programado, pero no lo probé con un arrastre a medio subir.

## Qué descarté
- Puntos detrás del texto del botón: se veía sucio, sobre todo en UFC oscuro.
- Un segundo punto en la lista al pasar el mouse: competía con el que dice dónde estás.
- Animar el cambio de tamaño de letra y entradas en cascada en los paneles: se usan seguido y atrasan.
- Trama en alto contraste: el fondo tampoco la dibuja ahí.

## Pruebas
| Prueba | Resultado |
|---|---|
| `reactivo-controles` | 7 de 7 |
| `accesibilidad`, `contraste`, `textos`, `seguridad`, `lectura`, `filos` | pasan |
| `sitio` | 33 de 45. **Las 12 que fallan son las mismas 12 en la base sin mis cambios** |

Después del último ajuste (el tiempo en que se va el visto) repetí `reactivo-controles`, `textos`, `seguridad` y cinco pruebas de `sitio`; el resto es de justo antes.

Las 12 de `sitio`: los seis QR, cinco de VoyBus y la de teclado. La de teclado pasa sola en las dos ramas. En la base repetí solas otras tres (un QR, arrastrar el mapa y tocar un paradero) y siguieron fallando, así que no es solo carga de la máquina. No busqué la causa: sospecho de la pantalla de carga, que las pruebas no esperan.

## Fluidez
Cuadros por segundo, cuatro corridas de cada una, sin tarjeta gráfica. Dos de cada una fueron intercaladas.

| | Base | Con los cambios |
|---|---|---|
| computador, la historia | 46, 49, 45, 48 | 46, 46, 48, 49 |
| computador, cerrar | 34, 35, 36, 36 | 33, 35, 34, 35 |
| computador, pasar a contacto | 47, 46, 45, 47 | 44, 45, 45, 46 |
| celular 4x más lento, la historia | 16, 15, 14, 15 | 13, 15, 16, 16 |
| celular 4x más lento, pasar a contacto | 5, 6, 4, 7 | 4, 5, 6, 6 |

La diferencia cae dentro de lo que varía la máquina; en «pasar a contacto» de computador el promedio baja cerca de 1. En celular esta máquina da valores muy bajos también en la base, así que no sirven para saber cómo irá en un teléfono. Con la mano quieta, la trama del botón no pide cuadros.

## Lo que falta mirar
- Safari, Firefox y un teléfono de verdad. La línea de puntos la dibuja cada navegador y puede variar un poco.
- El punto de la lista solo se ve desde 1024 px de ancho y con alto suficiente: en lo más chico la lista no se muestra, igual que antes.
- En un salto lejano, algunas capturas salen sin textos ni lista por un cuadro. Pasa igual en la base; no sé si se ve en pantalla o es de la captura. Si se ve, está en `motor.js`, donde el salto mueve el scroll (`salto.saltado = true`).
- En la nube no hay mouse de verdad: el tacto de los tiempos conviene probarlo a mano.

Láminas: 1 botón y enlaces, 2 lista en un salto de VoyBus a UFC, 3 correo e interruptores, 4 cierre del panel y hoja.
