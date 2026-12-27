# Encargo de la noche: terminar las transiciones y revisar La Divine

Lee antes `AGENTS.md`, `docs/mover.md`, `docs/diseno.md`, `.orquestar/escenas.md` y `.orquestar/encargos/nube.md` (entorno y pruebas). Se parte de `claude/noche-base`, no de `rediseno`, y se trabaja en `claude/noche`. En los commits firma con el modelo que eres.

El código ya está escrito y se ve bien en una primera mirada. Falta probarlo a fondo y corregir. No se rediseña nada.

## 1. Transiciones entre secciones (`sitio/motor.js`, `sitio/trama.js`, `pruebas/viaje.mjs`)

Pedido de Juan: "las transiciones no son suaves al cambiar de seccion son medias bruscas, tambien al apretar un seccionado que esta muy separado se cambia de pantalla muy bruscamente".

Cómo debe quedar:

- **Salto lejano** (2 o más pantallas, por la lista, el menú o un enlace): la figura de origen se transforma directo en la de destino, sin dibujar las del medio, en 1,1 s. Los textos del origen se van en el primer 30 %, la página se ubica en el destino sin que se note y los del destino llegan en el último 35 %. Fondo y colores mezclan origen con destino.
- **Entre vecinas** con clic, flechas o enlace: 0,85 s, parte y frena suave. Con rueda, touchpad o dedo el scroll es del navegador y la figura lo sigue con un resorte más largo, pero de cerca mientras el dedo arrastra. Los textos no llegan mucho antes que la figura.
- **Se interrumpe sin saltos:** otro clic a mitad de camino, rueda o dedo, Atrás y Adelante.
- **Movimiento reducido:** cambio directo.
- **No se rompe:** abrir y cerrar un proyecto, `#seccion` y `#abrir-x`, el foco, girar el celular, cambiar tema o idioma en pleno salto, y la intro.

Prueba de verdad cada punto. Mira cuadro por cuadro (unos 10) en 1440x900 y 390x844: voybus a contacto, contacto a ufc, sobre (a mitad de su lectura) a velo, ufc a velo con clic, ufc a velo con rueda, y una interrupción. Busca parpadeos, figuras del medio, textos montados, piezas que quedan pegadas y la barra que salta. Un detalle ya visto: en voybus a contacto, un recuadro celeste (la etiqueta 102) cruza hasta el código QR y se apaga ahí. Si se ve raro en movimiento, haz que se apague antes.

En `fluidez.mjs`, "celular · pasar a contacto" salía MAL (unos 12 cuadros por segundo). Mide la base sin este cambio (commit `9c5a323`) y ahora, dos veces cada una, alternadas y sin nada más corriendo.

## 2. La Divine (`sitio/escenas/divine.js`, `assets/img/divine/`)

- El escenario del plano ahora tiene más detalle y "Ver desde aquí" muestra una imagen con calidad de foto según la zona. Las imágenes son generadas: no son fotos del teatro.
- Revisa la vista desde VIP, platea adelante y atrás, anfiteatro, galería y los dos palcos, en 1440x900, 1024x768 y 390x844, claro y oscuro. Cada una tiene que calzar con el plano: distancia, altura y lado. El palco izquierdo se ve desde la izquierda.
- El paso del plano a la vista y de vuelta es una transformación que se puede interrumpir, sin corte. Mirar a los lados funciona arrastrando y con las flechas, y nunca se ve el borde de la imagen.
- Las imágenes no se piden al entrar a la página, solo en La Divine. Si fallan (bloquéalas en la prueba), se ve la sala dibujada de antes y no hay error que rompa nada.
- Las 447 butacas no cambian de lugar.
- El texto dentro del panel se lee sobre la imagen: contraste de 4,5:1.

## 3. Detalle chico

A 320 px de ancho con A++, la portada tiene 1 px de scroll horizontal, también sin intro. Encuentra la causa y arréglala.

## 4. Vuelta completa

Con todo lo anterior listo corre, de a una: `intro`, `sitio`, `viaje`, `visitas`, `accesibilidad`, `contraste`, `textos`, `seguridad`, `cielo`, `escena` con divine, ufc, velo y rocas, y al final `fluidez` sola. Lo que falle se repite solo antes de darlo por real. No cambies una prueba para que pase: si está mal la prueba, explica por qué.

## Lo que no se toca

- La animación de cambio entre claro y oscuro, las paletas, los datos, los CV, `nube/`, `cielo/` y `assets/agujero.js`.
- **Ningún texto de la página**, en ningún idioma: los aprueba Juan. Si falta uno o dejó de ser cierto, va en el informe.
- No se publica nada, no se envían dibujos al servidor real de Visitas y no se abre ningún pull request.

## Entrega

`pruebas/entrega-noche/` con 3 o 4 láminas JPG de menos de 400 KB (transiciones en PC, en celular, las vistas de La Divine) y un `LEEME.md`: qué estaba mal y cómo quedó, los números de fluidez de antes y después, el resultado de cada prueba y lo que no pudiste comprobar. El `LEEME.md` se sube al final: su llegada avisa que terminaste.
