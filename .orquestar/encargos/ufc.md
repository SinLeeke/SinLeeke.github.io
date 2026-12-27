# Escena UFC (`ufc`)
Un modelo que predice quién gana una pelea. 628 puntos = 628 peleas reales de 2025 y 2026, en orden de fecha. Cada fila de `P`: `[evento, elegido, rival, seguridad en décimas de %, acertó 0/1, método 0 KO/TKO 1 sumisión 2 decisión, asalto, minuto]`; `EVENTOS[i]` = `[fecha, nombre]`; `NOMBRES` = nombres separados por `|`. Acertó 419 y falló 209. Dos peleas no tienen asalto ni minuto: no muestres esa parte. Mira `sitio/img/ufc-*.webp` para el diseño de la app: papel, tinta, rojo; Barlow Condensed (`sitio/fuentes/barlow-condensed-600.woff2` y `-800.woff2`) y Barlow (ya cargada en `estilo.css`).

## Portada
1. **El octágono**: la jaula dibujada en `debajo`, doble línea y un poste en cada esquina, con los 628 puntos adentro en orden de fecha, de arriba hacia abajo. Aparecen rápido. Estado `e.espera`.
2. **El modelo revisa pelea por pelea**: parte lento, para que se entienda, y acelera. La pelea que revisa se marca en `toque`; si acertó queda llena y si falló queda vacía (un círculo del color de fondo encima, en `encima`, como en `contacto.js`; deja un anillo que se vea). Estado `e.revisa` con el número de pelea y los aciertos hasta ahí.
3. **Se agrupan**: las falladas arriba y las acertadas abajo, con una franja libre que cruza el octágono, como la lona, donde va en grande el resultado en Barlow Condensed 800: `419` con `demo.acertadas` hacia las de abajo y `209` con `demo.falladas` hacia las de arriba, el 419 mandando. Hay que ver de una mirada que son dos de cada tres. Calcula los lugares del final para que los puntos llenen parejo las dos partes. Estado `e.fin`.
Después: pasar por encima o tocar un punto dice qué pelea es (`e.pelea`) con una etiqueta junto al punto.

## Proyecto abierto
El octágono crece a la izquierda (arriba en celular). A la derecha `.uf-panel`:
- `.uf-tarjeta`, con el aire del cara a cara de la app: el evento y la fecha (con `toLocaleDateString` según `idioma()`), los dos nombres grandes en mayúsculas enfrentados, a quién eligió el modelo (`demo.eligio`) con su seguridad en una barra desde el 50 %, lo que pasó (`demo.gano`, método, `demo.cuando`) y un sello Acertó o Falló con los colores de la app (`#1d6a35`/`#62c27f` y `#b8102a`/`#f2434f`), que además se distingue sin color. El ganador es el elegido si acertó y el rival si falló. Sin pelea elegida dice `demo.toca`.
- `[data-uf=antes]` y `[data-uf=despues]` recorren las peleas en el orden que se ve (también con las flechas del teclado).
- `#uf-busca`: escribes un nombre y salen hasta 6 peleadores, sin importar tildes ni mayúsculas; se elige con el mouse o con flechas y Enter (patrón combobox). Se marcan sus peleas y se muestra la última. Sin resultados, `demo.nada`.
- `#uf-filtro`, un `input type=range` de 50 a 85: las peleas con menos seguridad se achican y se apagan, y el estado dice `e.filtro` con las cuentas reales (con 70: 141 de 173).
- `[data-orden=fecha]` y `[data-orden=resultado]` con `aria-pressed`: los puntos viajan de un orden al otro.

## Materiales que comparte (contrato en `escenas.md`)
`lineas()`: la jaula, o sea los dos octágonos cerrados y los ocho postes, y la línea de la franja cuando se agrupan. `piezas()`: el piso del octágono y, si hay, la etiqueta de la pelea. La jaula se arma con los pliegues de la cortina de La Divine y se abre para ser la curva de Velo.
