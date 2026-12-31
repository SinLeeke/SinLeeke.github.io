# VoyBus y Velo responden a la mano

Archivos tuyos: `sitio/escenas/voybus.js`, `voybus-mapa.js`, `velo.js`, `velo.css`, y en `sitio/estilo.css` **solo** las reglas de VoyBus que ya existen (`.vb-*` y `.tel`), porque otro agente edita el resto de ese archivo.

**VoyBus** es la primera pantalla: es la que más importa.
- Al acercar la mano, los paraderos cercanos crecen un poco y la línea que pasa por el más cercano se ve completa por encima de las demás, que bajan apenas. Así se entiende que cada punto es un paradero y por dónde anda cada micro. Al alejarse, vuelve todo.
- Al pedir la parada, **el aviso viaja**: los paraderos de esa línea se encienden uno tras otro desde donde pediste hasta la micro, y la micro acusa recibo. Es lo que hace la app contado sin palabras. Que no atrase el pedido, y si se pide otra parada a mitad de camino sigue sin saltos.
- En el teléfono, el cambio de estado de la solicitud se nota: que se vea que algo cambió, sin llamar la atención de más.

**Velo**
- Pasar la mano por las columnas las empuja hacia arriba, como si tocaras el sonido, y caen con peso. Es la lectura de un medidor: el punto más alto de cada columna baja más lento que el resto.
- La curva es una cuerda: al soltar una perilla vibra un poco y se queda donde la dejaste. Chico y una sola vez; la curva es una línea que viaja, así que `lineas()` entrega lo mismo que se ve.
- Los valores de las bandas no cambian por pasar la mano. Solo cambian al arrastrar una perilla.

Pruebas: `sitio.mjs`, `escena.mjs velo`, `archivo.mjs`, `viaje.mjs`, `fluidez.mjs`.
