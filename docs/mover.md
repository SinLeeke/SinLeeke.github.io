# Mover cosas sin romper lo visual

Léelo antes de cambiar una posición, un tamaño, un color o una animación. Aquí el error típico es que la página se ve bien quieta, en un solo tamaño, y se rompe al bajar, al abrir un proyecto o en celular.

## Cómo está armada la pantalla

De atrás hacia adelante:

| Capa | Qué es |
|---|---|
| `#trama` (0) | canvas fijo de atrás: el color de fondo y la trama que se mueve (`sitio/trama.js`) |
| `#puntos` (0) | un solo canvas fijo y transparente: los puntos, las líneas y las piezas de **todas** las pantallas |
| `main` (1) | las secciones, con sus textos y botones. Son transparentes: detrás se ve el canvas |
| `#lista` (2) | la lista de pantallas, abajo |
| `#proyecto` (10) | el proyecto abierto. Adentro, `#ventana` es la demo, también transparente, y `#hoja` es el texto que sube por encima |
| `#barra` (20) | nombre y menú |

Dos consecuencias:

- **No le pongas fondo a `main`, a una sección, a `#proyecto` ni a `#ventana`.** Taparía el dibujo.
- **La figura no está en el HTML.** En cada sección hay un `.marco` vacío que dice dónde va. El motor lo mide y dibuja ahí.

## Qué tocar según lo que quieras mover

| Quiero mover | Dónde se hace | Qué revisar después |
|---|---|---|
| La figura en la portada | el CSS de `.marco` de esa sección. No sumes píxeles en el JavaScript | la transición que llega a esa pantalla y la que sale |
| La figura con el proyecto abierto | `mideAbierto()` de la escena; en VoyBus, `zona()` | que no quede bajo el panel, "Volver" ni la hoja |
| El título, la frase o los botones | el CSS de `.texto` | que no se monte sobre la figura con letra grande y en inglés |
| Un panel o control de la demo | el CSS de la escena, **en todos sus tamaños** | que la figura se acomode sola al espacio que queda |
| Una línea o pieza dibujada | la escena: lo que dibuja en reposo **y** lo que entregan `lineas()` y `piezas()` | que no salte al empezar ni al terminar de bajar |
| El teléfono de VoyBus o la hoja de Visitas | su CSS, sin `transform` ni `transition`: esos los pone el motor con `lleva()` | que siga pegado a su pieza al bajar |
| El orden de las pantallas | las secciones de `index.html`, la lista y el menú | todas las transiciones con vecinos nuevos: cambia quién se transforma en quién |
| Una reacción a la mano | `puntos()` de la escena, con `cerca()` y `golpe()`; en el fondo, su campo en `CAMPOS` de `trama.js` | que al irse la mano todo vuelva exacto y no se pidan más cuadros: `node pruebas/reactivo-<la que toque>.mjs` |
| Un color | `sitio/colores.js`, en claro y en oscuro | `node pruebas/contraste.mjs` |
| Cuánto asoma la hoja | `margin-top` de `#hoja` en `estilo.css` | los paneles de las cinco demos: su `bottom` y su alto máximo cuentan con esa medida (`8.5rem` en computador) |

Si algo cambia de lugar sin que cambie el tamaño de la ventana, hay que llamar a `mide()`. Si no, el dibujo queda donde estaba antes.

## Los tamaños que hay que mirar

Un mismo control tiene reglas en varios `@media`. Antes de editar, busca su clase en todo el archivo; si cambias solo la primera, se corrige en un tamaño y se rompe en otro.

| Tamaño | Qué cambia |
|---|---|
| 1440 × 900 | computador: figura grande, panel a un lado |
| 390 × 844 | celular: figura arriba, controles abajo sobre el menú |
| 844 × 390 | teléfono acostado: figura a un lado, controles al otro, sin menú al abrir |
| 1280 × 620 | pantalla baja: la hoja asoma menos y los paneles se aprietan |
| 768 × 1024 | tableta de pie |
| 320 × 640 | celular chico |

El corte entre celular y computador es 768 px con la letra normal. Con A+ y A++ sube en la misma proporción: lo calcula `cortes()`, en la cabecera de `index.html`. En el código usa siempre `M.celular`, no el ancho; el teléfono acostado es `max-height: 500px`.

Mira también con la letra al 150 %, en inglés y en tema oscuro.

## Espacios que no se ocupan

- **"Volver":** arriba a la izquierda, 44 px de alto. Ni la figura ni un control pueden quedar debajo.
- **Los costados del teléfono acostado:** usa `var(--izq)` y `var(--der)` en vez de `16px`, o la cámara tapa el control.
- **El pie en celular:** `var(--pie)` es el alto del menú, con la zona segura incluida.
- **La cabecera:** `var(--cab)` es su alto medido. No escribas un número fijo.

Usa siempre las variables de espacio (`--lado`, `--barra`, `--cab`, `--pie`, `--izq`, `--der`). Lo demás va en múltiplos de 8 px.

## Movimiento

1. **Nada nuevo aparece de la nada entre dos pantallas.** Si agregas una línea o un bloque, decláralo en `lineas()` o `piezas()` para que nazca de algo que ya estaba.
2. **Reposo y camino calzan al píxel.** Dibuja con `pintaLinea()` y `pintaPieza()` de `viaje.js`, que son las mismas que usa el motor en camino.
3. **Lo que la persona toca usa `Resorte`, no una duración.** Cambia `meta` y deja que siga desde donde va. `fija()` salta de golpe: es para movimiento reducido o para el primer dibujo. Con rueda o dedo el scroll sigue siendo del navegador: el resorte de `M.u` sigue de cerca al dedo (`0,28 s`) y llega suave (`0,68 s`) cuando lo suelta el imán, y los textos se van con el scroll real y llegan con `M.u`.
4. **Clic, flechas y saltos los anima el motor con `cubic-bezier(.65, 0, .35, 1)`.** Entre vecinas anima el scroll en `0,85 s` apagando `scroll-snap` mientras dura. Si el destino está a 2 o más pantallas, transforma origen en destino directamente en `1,1 s` sin pasar por las escenas del medio (los textos salen en el primer 30 %, el scroll salta en silencio y llegan los del destino en el último 35 %). Otro clic, rueda o dedo interrumpen sin saltos.
5. **Abrir y cerrar dependen solo de `k`.** Si algo se mueve al abrir, calcúlalo con `mete(portada, abierto, k)`. Una animación aparte se desfasa cuando alguien cierra a la mitad.
6. **En CSS se anima solo `transform` y `opacity`** (más el color de un control). Nunca `top`, `left`, `width` ni `height`.
7. **Los tiempos:** un botón responde en 0,16 s con `var(--sale)`; un panel de celular sube en 0,5 s con `var(--hoja)`. No agregues curvas nuevas.
8. **Los estilos al pasar el mouse** van dentro de `@media (hover: hover) and (pointer: fine)`. En celular se quedan pegados.
9. **La mano es una sola:** `sitio/mano.js`. No midas el mouse en otra parte ni le pongas otra rapidez a una onda: todas usan `RAPIDEZ`. Al viajar, la reacción se apaga con la página, y al llegar vuelve de a poco.
10. **Movimiento reducido:** `final()` deja la imagen terminada, sin nada a medio camino, y los saltos son inmediatos.

## Errores que ya pasaron

| Qué se vio | Por qué | Cómo se evita |
|---|---|---|
| Al girar el teléfono con un proyecto abierto, el dibujo quedaba corrido | la portada de atrás cambió de alto | no cambies el alto de la portada mientras hay un proyecto abierto |
| Los controles de Velo tapaban las bandas con el teléfono acostado | la escena suponía que la hoja asoma siempre lo mismo | pregunta con `M.asoma()` |
| "Volver" pisaba la jaula de UFC y el visor de Rocas | la figura se calculó sin contar el botón | deja libre su esquina en `mideAbierto()` |
| Al abrir una demo salían restos de otra | quedaba contenido del proyecto anterior | deja el estado limpio en `alCerrar()` y no guardes elementos de otra demo |
| Elegir otra micro no cambiaba nada | la línea 102 estaba escrita fija | el estado manda: la figura, el panel y la frase leen de ahí |
| A mitad de camino los puntos eran ruido | partían en desorden y se cruzaban | deja que el motor los empareje; no agregues azar |
| La pantalla se trababa al bajar | se leía una medida después de cambiar un color, y eso recalcula la página entera | en una escena usa `M.y`; no leas medidas del DOM en cada cuadro |
| El correo del panel de contacto se partía en dos líneas | el botón «Copiar» empezó a reservar el ancho de «Copiado» | el visto va en el margen, no entre el correo y el botón. Mira la fila a 390 px |
| Muchos puntos en un solo trazo del canvas pesaban | el trazo abarcaba la pantalla entera | en `pinta()` y en la trama los puntos van de a grupos chicos |
| El foco del teclado quedaba escondido | el menú fijo tapa el enlace | revisa con Tab hasta el final de la página |

## Revisión antes de darlo por bueno

Con `node pruebas/ver.mjs` abierto:

- [ ] Se ve bien en los seis tamaños, en claro y en oscuro.
- [ ] Baja y sube despacio por la pantalla cambiada y por sus dos vecinas. Detente a la mitad: la figura se entiende y nada salta.
- [ ] Abre el proyecto, ciérralo a medio abrir y vuelve a abrirlo.
- [ ] Nada tapa a "Volver", y ningún control queda bajo la hoja ni bajo el menú.
- [ ] Con letra al 150 % y en inglés no se corta ningún texto.
- [ ] Con Tab, el foco se ve siempre. Todo lo que se toca mide 44 px.
- [ ] Pasa la mano encima, aprieta y sácala: nada salta y todo vuelve a su lugar. En celular, con el dedo.
- [ ] Con movimiento reducido se ve la imagen terminada.
- [ ] Pasan `sitio.mjs`, `viaje.mjs` y `escena.mjs <id>`. `escena.mjs` cubre `divine`, `ufc`, `velo` y `rocas`; VoyBus se prueba en `sitio.mjs` y Visitas en `visitas.mjs`.

Guarda una captura de antes y otra de después, en computador y celular, y muéstraselas a Juan.
