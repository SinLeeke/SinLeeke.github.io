# Escena Rocas (`rocas`)
Una app de teléfono: le sacas una foto a una roca y te dice cuál es. 640 puntos = 640 muestras de la foto, más grandes donde la roca es más oscura. `ROCAS` trae cuatro rocas con sus puntos; las fotos sin fondo están en `sitio/img/roca-<id>.webp`. Mira `sitio/img/rocas-*.webp` para el diseño de la app: papel, tinta, verde, títulos en letra con remates (Georgia o la serif del sistema, solo en la ficha).

## Portada
La pantalla es el visor de la cámara.
1. **Enfoca**: los puntos parten corridos y grandes, como una imagen fuera de foco, y se juntan hasta dibujar la roca; el enfoque se pasa un poco y vuelve, como el de una cámara. Cuatro esquinas de visor (en `encima`) se cierran alrededor y quedan fijas. Estado `e.enfoca`.
2. **Escanea**: una línea en `toque` baja por la roca y detrás de ella aparece la foto, recortada justo hasta la línea; delante siguen los puntos. La foto se dibuja en `encima`, tapando los puntos, para que al pasar de pantalla los puntos vuelvan a verse solos. Carga la foto con `new Image()` cuando la escena se arme; si aún no llega, espera con el enfoque sin trabarse. Estado `e.escanea`.
3. **Resultado**: la línea se va, las esquinas hacen un ajuste corto y aparece el nombre junto a la roca, con tipo y categoría separados por una línea. Estado `e.fin` con `r` = `t('rocas.un.<id>')`.
Después, tocar la roca escanea la siguiente: la foto se va, los mismos puntos viajan de una roca a la otra y se repite el enfoque y el escaneo. Los puntos no pueden asomar por fuera de la foto.

## Proyecto abierto
La roca crece en el visor a la izquierda (arriba en celular). A la derecha, `.rc-panel`:
- Cuatro botones `[data-roca=<id>]` con la miniatura de la foto y `demo.roca` con su número, sin decir el nombre hasta reconocerla. Al elegir, los puntos viajan a la nueva roca, desenfocan y enfocan. `aria-pressed` en la elegida.
- `[data-rc=foto]`, el disparador: redondo como el de una cámara, con su texto `demo.foto`. Al apretar, las esquinas se cierran un poco, corre el escaneo y aparece `.rc-ficha`.
- `.rc-ficha`: la ficha de la app con el nombre grande, tipo, categoría y dureza en filas separadas por líneas (la obsidiana no tiene dureza en los datos: omite la fila). Sin porcentajes de confianza: serían inventados.
- `.rc-coleccion`: cuatro lugares. Los que faltan muestran la silueta hecha con sus propios puntos y `demo.falta`; al reconocer una, la foto viaja desde el visor hasta su lugar y queda con el nombre y `data-tiene`. `demo.van` lleva la cuenta. La primera muestra `demo.logro1` y la tercera `demo.logro3`. Repetida: `e.ya`. Con las cuatro: `e.todas`. Un botón vacía la colección.
La colección es de la visita: no guardes nada en el navegador.

## Materiales que comparte (contrato en `escenas.md`)
`lineas()`: primero el contorno de la roca, cerrado, sacado de sus propios puntos; después las cuatro esquinas del visor y la línea del escáner cuando está. `piezas()`: el visor. El contorno se arma con la curva del ecualizador de Velo y se cuadra para ser el marco de la foto de Juan.
