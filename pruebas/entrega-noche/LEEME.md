# La noche: transiciones y La Divine

Rama `claude/noche`. No se tocó `main` ni `rediseno`, no hay pull request y no cambió ningún texto, color ni dato. No se publicó nada ni se envió ningún dibujo.

Láminas: `1-transiciones-pc.jpg` (de arriba abajo: VoyBus a Contacto, Contacto a UFC, Sobre mí a Velo, UFC a Velo con clic, UFC a Velo con rueda, un salto interrumpido), `2-transiciones-celular.jpg` (lo mismo sin la rueda), `3-la-divine-computador.jpg` y `4-la-divine-celular.jpg`.

## Qué estaba mal y cómo quedó

**Transiciones**
- El recuadro celeste (la etiqueta 102) cruzaba hasta el QR o hasta la hoja de Visitas. Ahora se apaga al partir.
- En un salto lejano, el destino se armaba con el scroll del origen. A «Sobre mí» llegaba vacío y el marco de la foto aparecía de golpe.
- Al salir de «Sobre mí» a media lectura, las rayas, los meses y los años desaparecían en el primer cuadro.
- Al llegar a Visitas los puntos se borraban y volvían. Ahora la ola los infla un poco. **Ese efecto cambió de aspecto: míralo.**
- Con rueda, el texto viejo subía opaco por encima de la barra. Ahora se va con el scroll y el nuevo llega con la figura.
- En celular, el título que subía quedaba encima de la figura (la jaula de UFC). Se apaga antes.
- Con un proyecto abierto, ir a otra sección desde el menú te dejaba en VoyBus.
- Activar «movimiento reducido» en pleno salto te dejaba en el origen.
- Si la rueda cortaba un salto, la lista seguía marcando el destino.
- Flechas seguidas durante un viaje se perdían.
- El cálculo de parejas en ratos libres podía caer justo al empezar un salto.

**La Divine**
- Las siete vistas probadas (VIP, platea adelante y atrás, anfiteatro, galería y los dos palcos) calzan en altura, distancia y lado.
- Cambiar de zona dos veces seguidas daba un golpe, y una foto que llegaba tarde aparecía de una vez. Ahora las dos entran de a poco.
- Las fotos no se piden en la portada, solo al abrir. Bloqueadas, se ve la sala dibujada y no hay errores propios de la página.
- Arrastrando y con las flechas no se ve el borde. Las 447 butacas no cambiaron (el archivo de datos está igual).
- Contraste del texto del panel: 5,98 el peor en claro y 10,23 en oscuro.

**320 px con A++**: «Escríbeme» era más ancha que su columna. Ahora el título de Contacto se achica en pantallas muy angostas (bajo unos 367 px con A++).

## Fluidez
Sin tarjeta gráfica, con el procesador 4 veces más lento, cuadros por segundo. Base `9c5a323` y ahora, alternadas, dos veces cada una:

| Celular | base | ahora |
|---|---|---|
| pasar a contacto | 12 y 9 | 18 y 18 |
| la historia | 17 y 18 | 18 y 17 |
| abrir | 11 y 12 | 11 y 11 |
| la micro andando | 16 y 39 | 33 y 33 |
| cerrar | 14 y 13 | 13 y 13 |

En celular todas salen MAL aquí, también en la base. En computador todas salen bien (48 a 60).

## Pruebas, de a una
| Prueba | Resultado |
|---|---|
| intro | 14 bien |
| sitio | 45 bien |
| viaje | 17 bien |
| visitas | 18 bien |
| accesibilidad | 32 bien |
| contraste | 253 pares cumplen |
| textos | 432 iguales en los dos idiomas |
| seguridad | bien |
| escena divine, ufc, velo, rocas | 14 bien cada una |
| fluidez | ver arriba |
| **cielo** | **no terminó**: 12 pasos bien y se corta al firmar, porque aquí está bloqueado `challenges.cloudflare.com` |

- **Cambié una prueba** (`viaje.mjs`, salto lejano). Medía dónde está Contacto antes del clic; durante el salto la sección de Visitas se encoge al llegar sus dibujos (aquí, ninguno) y esa posición dejaba de existir. Fallaba igual antes de mis cambios. Ahora la mide en cada cuadro.
- **Inestable:** en esa misma prueba, «vecina UFC->Velo sin cuadro brusco» falla a veces (13,7 con tope 12, una de tres). Medido cuadro por cuadro sin carga, el cambio sube y baja parejo, sin picos.
- `cielo` se corrió en una copia aparte, con `wrangler` instalado ahí.

## Para que decidas
- **Sobre mí**, la primera vez: en un salto, la figura se deshace hacia un marco vacío y recién después aparecen las semanas y la foto. Es cómo parte su historia; no lo cambié.
- **VoyBus en celular:** al empezar a salir, las rutas del mapa cruzan un momento sobre el texto que se está yendo.
- **La Divine en computador:** en VIP la foto queda muy cerca, sin butacas a la vista, y el panel tapa el lado derecho del escenario. Platea adelante y atrás usan la misma foto, con distinto acercamiento.

## No pude comprobar
Un teléfono de verdad (tacto, inercia, fluidez con tarjeta gráfica), Safari, Firefox ni lector de pantalla. La rueda y el dedo se simularon en Chromium.
