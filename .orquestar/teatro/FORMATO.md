# Formato de la sala exportada

Lo escribe quien hace la sala y lo lee quien hace el visor. Cada cambio de formato se anota aquí en el mismo commit.

- **Topes nuevos de descarga** (reemplazan los del encargo): 14 MB en PC y 6 MB en celular, contando todo. Juan pidió no escatimar en realismo. Se baja solo al pedir la vista. Primero llega lo que se ve de frente y después el resto.
- Versión 1: la que describen los comentarios de `hornear_y_exportar.py`.
- **Actualización compatible con `visor.js` (sin romper el esquema binario v1)**:
  - `sala.bin` mantiene intactos los vértices de 24 bytes (`<3f3bB2h2H`), las mallas `escenario`, `sala`, `emisivos` y `butaca`, y las 447 instancias de 44 bytes (`<6f18BH`) en las posiciones exactas de `sitio/datos/divine.js`.
  - `lm_escenario.webp` y `lm_sala.webp` ahora usan empaquetado UV ponderado por área e importancia visual (`lm_weight`), con todas las normales de telón de boca, bambalinas y telón de foro orientadas hacia la sala (`-Y`). Ya no necesitan luz artificial de `relleno`: en `sala.json -> materiales` se envía `"relleno": null` para `telon`, `foro` y `patas`.
  - `sala.json -> materiales` usa el formato de objetos descriptores que ya soporta `sitio/teatro/visor.js` (`{ id, tipo, col, nr, color, uv, relieve, ... }`), agregando los materiales `15` (`oro_tallado`: `talla_oro_col` + `talla_oro_nr`), `16` (`medallon_oro`: `medallon_col` + `medallon_nr`), `17` (`pasamanos_tela`), `18` (`numeros_placa`: `numeros_col` + `numeros_nr`, plaquitas con los números reales 1..30 en `mallas.sala`) y `19` (`marfil`), además del mapa de costuras y canales `butaca_nr` en `butaca_tela`.
