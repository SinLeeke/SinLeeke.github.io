# Entrega: escena de UFC

Archivos cambiados: `sitio/escenas/ufc.js` y `sitio/escenas/ufc.css`.

## Qué hace
- **Portada.** Las 628 peleas están en la jaula en orden de fecha. El modelo revisa tres despacio, con los nombres a la vista, y después acelera. Las falladas quedan vacías. Al final se agrupan: 209 arriba, 419 abajo y el resultado en la franja. Pasar por encima o tocar un punto dice qué pelea es.
- **Proyecto abierto.** Tarjeta con el cara a cara, anterior y siguiente (también con las flechas), buscador de peleadores, orden por fecha o resultado y filtro de seguridad. Con el filtro, los números de la franja cambian a las cuentas reales. En celular también se recorre deslizando el dedo de lado sobre la jaula.
- **Materiales.** `lineas()` entrega los dos octágonos, los ocho postes y, al agruparse, los dos bordes de la franja. `piezas()` entrega el piso y la etiqueta.

## Pruebas
- `escena.mjs ufc`: 14 de 14. `sitio.mjs`: 40 de 40. `visitas.mjs`: 17 de 17. `archivo.mjs`, `seguridad.mjs` y `contraste.mjs`: bien.
- `textos.mjs`: termina en error, igual que en `rediseno`. Solo lista textos sin uso; no reconoce los que se arman por partes, como `ufc.e.fin`.
- `fluidez.mjs` (no mide UFC): en celular simulado falla igual que en `rediseno`, porque aquí no hay tarjeta gráfica. En computador pasa.
- UFC medida aparte: 60 por segundo en computador y entre 32 y 37 en celular simulado, 4 veces más lento. El código de la escena usa menos de 1 ms por cuadro; el resto es dibujado por software.
- Comprobaciones propias: ningún punto salta al interrumpir, y `lineas()` y `piezas()` dan números válidos en todo momento.

## Qué no quedó o no se pudo comprobar
- No se probó en un celular real ni con un lector de pantalla.
- La transición con líneas y piezas no se pudo ver: el motor de esta rama todavía no las usa.
- El piso va del color del fondo. `piezas()` solo permite rectángulos y un octágono con otro color saltaría al empezar el viaje.
- En computador la jaula abierta queda un poco más chica que en la portada: la hoja y la barra le quitan alto.
- Con letra A++ en computador, el panel no cabe entero y se desliza por dentro.
- En celulares bajos o angostos, buscar, ordenar y filtrar van en una fila que se desliza; el filtro queda fuera de la vista al principio.

## Para el motor (no se tocó)
Al entrar directo por `#abrir-<id>` con letra grande, en celular la página a veces queda corrida y la figura se corta arriba (Velo 63 px, UFC 42 px). `mide()` no reubica la sección si hay un proyecto abierto. Entrando con el botón no pasa.
