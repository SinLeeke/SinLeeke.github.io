# Sobre mí, Visitas y Contacto responden a la mano

Archivos tuyos: `sitio/escenas/sobre.js`, `visitas.js`, `visitas-color.js`, `visitas.css`, `contacto.js`. El calendario de Sobre mí tiene su CSS en `sitio/estilo.css`: ahí puedes tocar **solo** las reglas `.sb-*`, porque otro agente edita el resto de ese archivo. No envíes nada al servidor real de Visitas.

**Sobre mí** (cada punto es una semana y cada vuelta un año)
- Cerca de la mano, las semanas crecen y la vuelta completa de ese año se distingue de las otras. En el calendario de más abajo, pasar por un año lo destaca igual. Son los mismos datos: que se note.
- **La foto no se toca,** ni con sombra, ni con escala, ni con nada encima.

**Visitas**
- Las marcas de la hoja en blanco se apartan un poco bajo el pincel, como si la hoja cediera. El trazo no se atrasa ni un cuadro: dibujar va primero.
- Antes de tocar la hoja con el mouse se ve el tamaño y el color con que va a pintar, si es que hoy no pasa. En celular no hace falta.
- Al elegir un color, el control del tamaño lo toma en el momento.
- Los dibujos del muro se guardan como trazos: al pasar el mouse, al enfocarlos con teclado o al tocarlos, **el dibujo se vuelve a dibujar solo,** trazo por trazo, en menos de dos segundos. Se interrumpe sin saltos y con movimiento reducido no pasa. Si hoy al tocar pasa otra cosa, eso se mantiene.

**Contacto**
- El QR responde suave a la mano y a un apretón, **y se puede leer siempre**, en claro y en oscuro: compruébalo con `zxing-wasm` en el peor cuadro de la reacción, no solo en reposo. Si un cambio lo pone en duda, hazlo más chico.
- El QR es un enlace: tocarlo sigue abriendo WhatsApp al primer toque.

Pruebas: `visitas.mjs`, `sitio.mjs`, `accesibilidad.mjs`, `viaje.mjs`, `fluidez.mjs`.
