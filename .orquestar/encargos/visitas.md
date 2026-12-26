# Escena Visitas (`visitas`)
Quien pasa por el sitio deja un dibujo. Los puntos son la trama de la hoja (28 × 21, hoja de 4:3). La hoja es **blanca siempre**, en claro y en oscuro, para que el dibujo se vea igual para todos. No es un proyecto: no tiene `monta` ni se abre. El HTML ya está en `index.html` (no lo toques): `.vi-mesa` es la primera pantalla y `.vi-muro` va debajo. Arma los controles dentro de `.vi-util`.

Ya está hecho y no se toca: `sitio/datos/visitas.js` (`PALETA`: 13 colores de 7 tonos, `PAPEL`, `FINO` 2, `GORDO` 44) y `sitio/escenas/visitas-datos.js` (`cabe(trazos)`, `prepara()`, `lee()`, `envia({ trazos, mensaje, autor }, caja)`). Un trazo es `{ c: '#rrggbb', g, p: [[x, y], ...] }` en una hoja de 256 × 192. En `cielo/dibujo.js` y `cielo/app.js` está la versión anterior, ya probada, del trazo suave, el teclado y la barra de grosor: **aprovecha esa lógica** (curva por puntos medios, `getCoalescedEvents`, historia de deshacer), pero no su aspecto.

## La hoja (`#vi-hoja`)
- Se dibuja con ratón, dedo y lápiz, sin retraso y con la curva suavizada. Solo el primer dedo dibuja. `touch-action: none` en la hoja y nada más: el resto de la página se sigue desplazando.
- El lienzo ocupa justo la hoja, con la misma medida que `this.g`, y se ve nítido (`devicePixelRatio`, tope 2). Al cambiar tamaño, tema o idioma el dibujo se conserva.
- **El color se ve tal cual se eligió.** Sin halos ni brillos.
- El cursor es la punta: un círculo del tamaño y el color reales del pincel, con un borde que se note sobre blanco y sobre el color. En celular aparece en la hoja mientras se mueve la barra de tamaño.
- Los puntos de la trama se achican al pasarles el pincel por encima y vuelven si se deshace (`Resorte`). Es el detalle de la escena: que la tinta los cubra, sin explosiones ni ondas.
- Teclado: flechas mueven (con Shift, de a poco), espacio empieza y termina el trazo, Z deshace.
- Después de cada trazo, si `cabe()` da falso, quítalo y di `e.lleno`. Al primer trazo llama `prepara()` y esconde `.vi-aqui`.

## Los controles (`.vi-util`)
En este orden, en una sola pieza ordenada con líneas de 1 px entre grupos, sin tarjeta:
1. **La paleta**, `.vi-paleta`: 13 columnas (una por color) por 7 filas (de claro a oscuro) de puntos redondos, uno por tono: es la continuación natural de los puntos del sitio. Es **un solo control** que se recorre arrastrando el dedo o el ratón, y elige el tono más cercano al instante: `role="listbox"`, `tabindex="0"`, `aria-activedescendant`, y cada punto `role="option"` con `data-tono="<hex>"`, `aria-selected` y nombre `t('visitas.tono', { c, n })`. Flechas para moverse. El elegido crece y lleva un anillo de `--tinta`. En celular, al arrastrar, una gota grande del color sale arriba del dedo para que se vea. Los tonos muy claros llevan un borde fino para notarse sobre el fondo.
2. En una fila: **Otro color** (`#vi-otro`, `input type=color`, con un círculo que muestra el color inventado; si se usa, la paleta queda sin elegido) y **el tamaño** (`#vi-tamano`, `input type=range` de 2 a 44, con la pista en forma de cuña de fina a gorda en el color elegido, más lenta en lo fino como en `cielo/app.js`; el pulgar muestra la punta). El `value` del control es el grosor real.
3. **Deshacer** `[data-vi=deshacer]` y **Borrar todo** `[data-vi=borrar]` (clase `enlace`, apagados si no hay qué), y el botón principal **Dejar mi dibujo** `[data-vi=dejar]` (clase `boton`).
Al apretar Dejar mi dibujo con la hoja vacía dice `e.vacia`. Con dibujo, los controles se cambian en el mismo lugar por un formulario corto: `#vi-mensaje` (`maxlength` MAX_MENSAJE, con la cuenta `visitas.cuenta`), `#vi-nombre` (MAX_AUTOR), la nota `visitas.nota`, `<div class="vi-robot">` (la caja para `envia`), **Enviar** `[data-vi=enviar]` y **Seguir dibujando** `[data-vi=seguir]`. Enter envía. El foco pasa al mensaje, y vuelve al botón al seguir dibujando. El alto de `.vi-util` no salta al cambiar.
Al enviar: `e.envia`, botón apagado, un solo envío a la vez. Si falla, `e.<clave>` y nada se pierde. Si llega, `e.listo`, el dibujo viaja desde la hoja hasta su lugar en el muro (una sola pieza, sin rebote; con movimiento reducido aparece ahí), la hoja queda limpia y vuelven los controles.
Colores y tamaño se recuerdan en `localStorage` (`jj-pincel`), con cuidado si no se puede guardar. Parte con el rojo de la paleta en el tono 5 y tamaño 8.

## El muro (`.vi-muro`)
- `lee()` se llama cuando la sección se acerca a la pantalla, una vez. Alto fijo desde el principio, para que nada salte al llegar los dibujos.
- `.vi-lista`: una tira que se recorre de lado (scroll normal con `scroll-snap`), del más nuevo al más antiguo. Cada dibujo es su hoja blanca de 4:3 con el dibujo (un `canvas` o `svg` por dibujo, hecho una vez), y debajo mensaje y autor. Sin tarjeta ni sombra: las hojas y una línea entre ellas. **Mensaje y autor siempre con `textContent`**: los escribe gente desconocida.
- Cada hoja es un botón: al tocarla, el dibujo se traza de nuevo en su orden, en unos 2 segundos (`visitas.repite` en su nombre accesible, con `visitas.de` o `visitas.anonimo`). Si espera revisión, lo dice con `visitas.espera`.
- `.vi-sin` muestra `trae` mientras busca, `sin` si no hay ninguno, y `caido` con un botón `[data-vi=reintenta]` si falla. Si hay dibujos, se esconde.
- Sin dibujos, el muro es solo el título y esa línea, y se ve a propósito, no roto. **No inventes dibujos de ejemplo.**

## La historia
`arranca()`: si hay dibujos aprobados, el más nuevo se traza solo en la hoja, tenue, y se borra al terminar o apenas alguien toca. Si no hay, la trama se forma y queda `e.parte`. Nunca pisa un dibujo en curso.

## Diseño
- Computador (1440 × 900): la hoja a la izquierda, lo más grande que quepa; a la derecha título, frase y controles. Todo en una pantalla.
- Celular (390 × 844): la hoja arriba a todo el ancho, la paleta y el tamaño justo debajo, al alcance del pulgar. El título y la frase no pueden empujar la hoja: van chicos o después. La hoja, la paleta, el tamaño y los tres botones caben juntos en la primera pantalla, por encima del menú de abajo.
- Tiene que dar ganas de dibujar: la hoja y la paleta mandan, todo lo demás es callado.

## La prueba
`node pruebas/visitas.mjs` (en vez de `escena.mjs`). En ella el servidor es de mentira y guarda en memoria.
