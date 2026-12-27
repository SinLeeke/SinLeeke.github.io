# Entrega: escena Rocas

Solo cambian `sitio/escenas/rocas.js` y `sitio/escenas/rocas.css`.

## Qué hace
- **Portada**: los puntos parten fuera de foco, se juntan y se pasan un poco; las cuatro esquinas se cierran sobre la roca; la línea baja y la foto aparece justo hasta ella; al final sale el nombre con tipo y categoría. Tocar la roca pasa a la siguiente con los mismos puntos.
- **Proyecto abierto**: visor a la izquierda (arriba en celular), cuatro rocas sin nombre hasta reconocerlas, disparador, ficha y colección. La foto viaja del visor a su lugar. Logros en la primera y la tercera; aviso si se repite o si están las cuatro; botón para vaciar. No se guarda nada en el navegador.
- En celular la ficha toma el lugar de los controles, y "Probar con otra" vuelve a la cámara. En computador la ficha está siempre: antes de la foto dice "Roca n" con las filas en blanco, para que nada salte al llegar el resultado.
- **Materiales**: `lineas()` entrega el contorno cerrado, las cuatro esquinas y la línea del escáner cuando está; `piezas()`, el visor. La escena dibuja con esas mismas funciones, así que calzan. Con `viaja` no se dibujan.

## Pruebas (Chromium en Linux, sin tarjeta gráfica)
| Prueba | Resultado |
| --- | --- |
| `escena.mjs rocas` | 14 de 14 bien |
| `sitio.mjs` | 40 de 40 bien (igual que antes del cambio) |
| `contraste.mjs` | 237 pares, todos cumplen |
| `seguridad.mjs` | 5 de 5 bien |
| `textos.mjs` | Falla, y ya fallaba en `rediseno`: textos sin uso. Con esta escena la lista es más corta |
| `fluidez.mjs` | Computador bien. "Celular 4x más lento" falla, y también falla en `rediseno`. Mide VoyBus, no esta escena |

Medidas aparte, hechas con scripts que no están en el repo:
- Contorno contra foto en las cuatro rocas: 0 % de la foto queda fuera y ningún punto se asoma.
- Interrumpir todo (tocar, repetir, abrir, volver, cambiar en pleno escaneo): los puntos y el contorno no saltan.
- Celular con procesador 4x más lento, sin tarjeta gráfica: historia 46 a 48 cuadros por segundo; abrir 27 a 31. Velo, en la misma tanda: 47 y 35.

## Para quien toca los otros archivos
1. **`sitio/datos/generar-rocas.py` guarda mal la altura de los puntos**: divide `y` por el ancho (`y/A`) en vez del alto (`y/H`), y en `rocas.js` lo que pasa de 1 quedó aplastado. Sin corregir, 95 de los 640 puntos de la obsidiana caen fuera de la foto. La escena recupera la fila desde las `x` (`filas()`), y sigue sirviendo si se regeneran los datos.
2. **Motor**: con un proyecto abierto, si cambia el alto de las secciones, `mide()` no vuelve a alinear el scroll y el dibujo queda corrido (visto en celular con letra A++). La escena lo compensa con `corrido()`; si el motor lo arregla alineando el scroll, vale 0 y no molesta.

## Lo que no quedó bien o no se pudo comprobar
- No se probó en un teléfono real, ni en Safari o Firefox, ni con un lector de pantalla.
- El viaje de líneas y piezas entre pantallas depende del motor nuevo: aquí solo se comprobó que se entregan y que coinciden con lo dibujado, no la transición.
- Teléfono acostado (844×390): se puede usar, pero el visor queda muy bajo, el logro se sale un poco y el panel se desplaza.
- Celular con letra A++: el panel también se desplaza para leer el aviso completo.
- Las fotos de granito y arenisca miden unos 430 px: abiertas en pantallas de alta densidad se ven algo blandas.
- La letra con remates de las capturas es la de Linux; con Georgia instalada se ve distinta.
