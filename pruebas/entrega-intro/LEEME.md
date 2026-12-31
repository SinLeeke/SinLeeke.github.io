# Revisión de la entrada nueva

La entrada funciona y se corta bien en todos los momentos que probé. Encontré ocho errores y están corregidos. Las pruebas que siguen en rojo también fallan en `9ae32b1`.

Rama `claude/intro-revision`, que parte de `claude/intro`. Todo se midió en Linux, con Chromium y sin tarjeta gráfica.

## Lo que arreglé

| Qué se veía | Por qué | Dónde |
|---|---|---|
| Con `#abrir-ufc`, `#abrir-velo`, `#abrir-rocas` y `#abrir-divine`, el fondo pasaba por los colores de otras pantallas mientras se escribía el nombre | el motor viajaba desde la portada por debajo | `motor.js` |
| En celular, `#contacto` se escribía sobre el amarillo de Visitas | el navegador llega a la dirección cuando el motor ya partió. Ahora, bajo la pantalla de carga no hay viaje | `motor.js` |
| Al terminar, Rocas y UFC se aclaraban de golpe | tienen menos de 746 puntos: los que sobran quedaban encima y se veían más oscuros. Ahora se apagan al juntarse | `intro.js` |
| Al girar el teléfono, achicar la ventana o agrandar la letra en pleno vuelo, los puntos saltaban hasta 325 px | cambiaba la figura y las parejas eran las de antes. Ahora siguen desde donde están | `intro.js` |
| Un toque para saltarse la entrada abría un enlace o un control que todavía no se veía, como el correo en Contacto | al soltar el dedo, lo de abajo ya recibía el clic. Ahora ese primer toque solo corta | `intro.js`, `carga.js` |
| Si se cortaba con una flecha y se volvía a VoyBus, los paraderos se borraban y aparecían de nuevo | la historia partía de cero | `voybus.js` |
| Mayús o Control cortaban el nombre a medio escribir | durante el vuelo ya se ignoraban, pero al escribir no | `carga.js` |
| Si la red se cortaba justo después del HTML, la primera pantalla quedaba en blanco | sin el CSS, el dibujo del nombre ocupaba toda la ventana | `index.html`, `estilo.css`, `generar-nombre.mjs` |

No cambié la idea, los tiempos generales, `textos.js` ni nada de la foto.

## Pruebas

«Con otras a la vez» es de a dos pruebas; «sola», sin nada más corriendo.

| Prueba | Aquí | En `9ae32b1` |
|---|---|---|
| `intro.mjs` | bien, 33 de 33 | falla 1: con su propia prueba, «termina antes de 1,8 s» |
| `sitio.mjs` | bien | bien |
| `viaje.mjs` | **falla a veces** (ver abajo) | falla a veces |
| `escena.mjs divine` | **falla 1**: avisos de WebGL | falla la misma |
| `escena.mjs` ufc, velo y rocas | bien | bien |
| `teatro.mjs` | **fallan 3** (ver abajo) | fallan las mismas 3 |
| `visitas`, `plano-dedo`, `lectura`, `filos`, `archivo` | bien | bien |
| `contraste`, `textos`, `seguridad`, `accesibilidad` | bien | bien |
| `reglas.mjs` | bien | no existía |
| `reactivo-fondo`, `-sobre-visitas-contacto`, `-final` | bien | bien |
| `reactivo-divine-ufc` | bien | falló una vez con otras a la vez; sola, bien |
| `reactivo-controles`, `-rocas-algo`, `-voybus-velo` | bien. Antes de mis arreglos fallaron una vez con otras a la vez; solas, bien | solas, bien |
| `fluidez.mjs`, computador | bien, 44 a 60 cuadros por segundo | bien, 46 a 60 |
| `fluidez.mjs`, celular con CPU 4x | **falla**: 8 a 22 | falla: 8 a 20 |

- **`viaje.mjs`:** el paso de UFC a Velo marca un cuadro brusco en algunas corridas de las dos versiones. En la última corrida, con otras a la vez, fallaron además VoyBus → Contacto y la vuelta de VoyBus a La Divine en celular oscuro. Las repetí solas tres veces en cada versión y no volvieron a fallar.
- **`teatro.mjs`:** «nada se baja antes de pedir la vista» ya no vale, porque el teatro se baja desde la carga desde antes de este cambio. No la toqué. Las otras dos son un clic en «Ver desde aquí» que no alcanza a entrar en 30 s. Abriendo la página aparte, ese clic funciona en las dos versiones.
- **`escena.mjs divine`:** el aviso «GPU stall due to ReadPixels» viene de dibujar 3D sin tarjeta gráfica.

### La prueba que cambié

«Cortar no da saltos», en `intro.mjs`, fallaba a veces sin que hubiera un salto: medía los puntos de un cuadro con el tiempo de otro. También dejaba pasar saltos de verdad, porque no comparaba el cuadro del corte con los anteriores. Corregí las dos cosas con el mismo límite. Para comprobarla puse un salto a propósito, y lo detecta en los cortes a mitad de camino y al llegar.

Agregué ocho pruebas: dos con la letra en pleno vuelo, dos con el color del fondo, dos con el toque que corta, una al volver a VoyBus y una con Mayús. Al correrlas sin su arreglo fallaron seis: no comprobé así el fondo de `#contacto`, y la de la letra a mitad de camino pasa igual.

## Tiempos

| Medida (mediana de 5) | Aquí | `9ae32b1` |
|---|---|---|
| Computador: primer texto | 128 ms (68 a 128) | 56 ms (48 a 132) |
| Computador: LCP | 128 ms | 2308 ms |
| Computador: entrada terminada | 2,3 s | 2,7 s |
| Celular, 4G lenta y CPU 4x: LCP | 856 ms | 844 ms |
| Celular, 4G lenta y CPU 4x: entrada terminada | 4,2 s | 5,9 s |
| Celular, 4G lenta y CPU 4x: bloqueo | 433 ms (332 a 493) | 346 ms (323 a 433) |
| Saltos de diseño (CLS) | 0 | 0 |

Los rangos del primer texto y del bloqueo se cruzan: con cinco corridas no se puede decir que hayan empeorado.

## Lo que traté de romper

- **Cortes en la portada:** clic, rueda, Tab, flecha, Enter y Esc en computador, y toque en celular, en diez momentos cada uno. Termina en unos 0,3 s, sin saltos, y el foco queda en un lugar válido.
- **Cambios en pleno vuelo:** ventana, giro, letra, tema, idioma, contraste, movimiento reducido, ir a otra pantalla y abrir un proyecto. Con movimiento reducido los puntos llegan de inmediato, que es lo que corresponde.
- **Direcciones:** sin nada, las que llevan `#`, las cinco con `#abrir-` y `#nada`, que abre la portada. Los cortes en estas direcciones los probé en menos momentos y con una muestra de gestos.
- **Pantallas:** las seis pedidas. Oscuro, alto contraste e inglés con letra al 150 % los miré por muestra, no en todas las combinaciones.
- **Carga:** recargar, volver con atrás, 4G lenta, sin red, código que llega a los 7,5 s, almacenamiento bloqueado y ahorro de datos. `intro` y `cargando` siempre se van y no hay errores del sitio en la consola.

## Lo que quedó y es de gusto

- Sin código, el nombre tenue se queda unos 6 s antes de mostrar los textos. En `9ae32b1` la espera era la misma.
- En celular con letra al 150 %, el título se cruza un instante con el menú de abajo mientras los dos aparecen.
- En VoyBus abierto casi todos los puntos salen de la pantalla, porque el mapa está muy cerca. Ahí se entiende menos que el nombre se vuelve la figura.
- Enter durante la entrada abre el proyecto de esa pantalla. Un clic ya no: solo corta.

## Lo que no pude comprobar

- Safari, Firefox, un teléfono de verdad y un lector de pantalla.
- La fluidez real del vuelo: sin tarjeta gráfica los números no sirven.
- La pestaña escondida la simulé deteniendo los cuadros. Funcionó, pero no es lo mismo que una pestaña de verdad.
- La skill `review-animations` no estaba disponible. Apliqué `interrupt-ui` y `mobile-native`.

## Láminas

1. `1-portada.jpg`: la portada en 1440 y 390.
2. `2-arreglos.jpg`: antes y después de tres arreglos.
3. `3-tamanos.jpg`: tamaños, temas, idioma y letra.
