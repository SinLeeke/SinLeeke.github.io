# Mover cosas sin romper lo visual

Léelo antes de cambiar una posición, un tamaño, un color o una animación. Aquí el error típico es que la página se ve bien quieta, en un solo tamaño, y se rompe al bajar, al abrir un proyecto o en celular.

## Cómo está armada la pantalla

De atrás hacia adelante:

| Capa | Qué es |
|---|---|
| `#puntos` (0) | un solo canvas fijo: el fondo, los puntos, las líneas y las piezas de **todas** las pantallas |
| `main` (1) | las secciones, con sus textos y botones. Son transparentes: detrás se ve el canvas |
| `#lista` (2) | la lista de pantallas, abajo |
| `#proyecto` (10) | el proyecto abierto. Adentro, `#ventana` es la demo, también transparente, y `#hoja` es el texto que sube por encima |
| `#barra` (20) | nombre y menú |

**La figura no está en el HTML.** En cada sección hay un `.marco` vacío que dice dónde va. El motor lo mide y dibuja ahí.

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

El corte entre celular y computador es 768 px. En el código es `M.celular`; el teléfono acostado es `max-height: 500px`.

Mira también con la letra al 150 %, en inglés y en tema oscuro.

## Espacios que no se ocupan

- **"Volver":** arriba a la izquierda, 44 px de alto. Ni la figura ni un control pueden quedar debajo.
- **Los costados del teléfono acostado:** usa `var(--izq)` y `var(--der)` en vez de `16px`, o la cámara tapa el control.
- **El pie en celular:** `var(--pie)` es el alto del menú, con la zona segura incluida.
- **La cabecera:** `var(--cab)` es su alto medido. No escribas un número fijo.

Usa siempre las variables de espacio (`--lado`, `--barra`, `--cab`, `--pie`, `--izq`, `--der`). Lo demás va en múltiplos de 8 px.

## Movimiento

Las reglas del motor (materiales, `Resorte`, imagen final) están en [escenas.md](../.orquestar/escenas.md). Al mover algo, cuida además esto:

1. **Reposo y camino calzan al píxel.** Lo que dibujas quieto tiene que ser igual a lo que entregan `lineas()` y `piezas()`.
2. **Abrir y cerrar dependen solo de `k`.** Si algo se mueve al abrir, calcúlalo con `mete(portada, abierto, k)`. Una animación aparte se desfasa cuando alguien cierra a la mitad.
3. **En CSS no se animan `top`, `left`, `width` ni `height`.** Usa `transform`.
4. **Los tiempos:** un botón responde en 0,16 s con `var(--sale)`; un panel de celular sube en 0,5 s con `var(--hoja)`.

## Errores que ya pasaron

| Qué se vio | Por qué | Cómo se evita |
|---|---|---|
| Al girar el teléfono con un proyecto abierto, el dibujo quedaba corrido | la portada de atrás cambió de alto | no cambies el alto de la portada mientras hay un proyecto abierto |
| Los controles de Velo tapaban las bandas con el teléfono acostado | la escena suponía que la hoja asoma siempre lo mismo | pregunta con `M.asoma()` |
| "Volver" pisaba la jaula de UFC y el visor de Rocas | la figura se calculó sin contar el botón | deja libre su esquina en `mideAbierto()` |
| A mitad de camino los puntos eran ruido | partían en desorden y se cruzaban | deja que el motor los empareje; no agregues azar |
| El foco del teclado quedaba escondido | el menú fijo tapa el enlace | revisa con Tab hasta el final de la página |

## Revisión antes de darlo por bueno

Con `node pruebas/ver.mjs` abierto:

- [ ] Se ve bien en los seis tamaños, en claro y en oscuro.
- [ ] Baja y sube despacio por la pantalla cambiada y por sus dos vecinas. Detente a la mitad: la figura se entiende y nada salta.
- [ ] Abre el proyecto, ciérralo a medio abrir y vuelve a abrirlo.
- [ ] Nada tapa a "Volver", y ningún control queda bajo la hoja ni bajo el menú.
- [ ] Pasan `reglas.mjs`, `sitio.mjs`, `viaje.mjs` y `escena.mjs <id>`. `escena.mjs` cubre `divine`, `ufc`, `velo` y `rocas`; VoyBus se prueba en `sitio.mjs` y Visitas en `visitas.mjs`.

Guarda una captura de antes y otra de después, en computador y celular, y muéstraselas a Juan.
