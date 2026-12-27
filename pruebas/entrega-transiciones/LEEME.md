# Transiciones con los mismos materiales

Al bajar, las líneas y las piezas que están a la vista se mueven y se deforman hasta ser las de la pantalla siguiente. Depende solo del scroll, así que se puede parar a la mitad y volver por el mismo camino.

## Qué cambió
- `sitio/viaje.js` (nuevo): empareja las líneas y las piezas de dos pantallas y las dibuja en camino. `sitio/motor.js` lo usa.
- `voybus`, `velo`, `sobre`, `visitas` y `contacto` entregan `lineas()` y `piezas()`.
- `divine`, `ufc` y `rocas` tienen una versión mínima, marcada con `// mínimo: lo reemplaza la rama de la escena`. Esas ramas van a chocar con esta al juntarlas: queda la de ellas.
- La tierra de VoyBus se corre sobre el mar moviendo una copia del mapa, sin redibujarlo.
- El contrato quedó al día en `.orquestar/escenas.md`.

## Decisiones distintas a lo pedido
- Las líneas no se emparejan por orden, sino por cuál viaja menos. Por orden se cruzaban.
- Al salir de Sobre mí la foto ya no está a la vista, así que la hoja de Visitas sale de las rayas de la tabla que se está leyendo. Los puntos vienen del calendario y entran por el borde de arriba.
- La foto de Juan ahora tiene un marco fino con cuatro esquinas, también en reposo. Al bajar son las rayas del calendario.
- Durante el viaje la figura no sube con la página y los textos se van antes (en el primer cuarto).
- Si la tinta pasa de oscura a clara, cambia rápido, para que a la mitad se siga viendo.

## Pruebas
| Prueba | Resultado |
|---|---|
| `viaje.mjs` (nueva) | 14 de 14 |
| `sitio.mjs` | 40 de 40, igual que antes |
| `visitas.mjs` | 17 de 17 |
| `escena.mjs velo` | 14 de 14 |
| `archivo`, `seguridad`, `contraste` | bien |
| `textos.mjs` | falla, y fallaba igual antes: textos sin uso de escenas sin terminar |
| `fluidez.mjs` | en computador pasa; en celular falla, y fallaba igual antes en esta máquina sin tarjeta gráfica |

Fluidez de "pasar a contacto", que recorre los siete tramos. En celular (procesador 4 veces más lento) son dos corridas alternadas de cada versión:

| | Antes | Ahora |
|---|---|---|
| Celular, cuadros por segundo | 12 y 14 | 10 y 10 |
| Celular, peor cuadro | 133 y 167 ms | 250 y 183 ms |
| Computador, cuadros por segundo | 57 a 59 | 51 a 54 |

O sea, el viaje es algo más pesado que antes.

## Qué falta o no pude probar
- No se probó en un teléfono de verdad ni con tarjeta gráfica. Es lo primero que conviene mirar, sobre todo VoyBus a La Divine.
- `escena.mjs` no se corrió para `divine`, `ufc` y `rocas`: sus proyectos no están hechos en esta rama.
- Las láminas muestran las historias ya terminadas. Si se baja en los primeros segundos de VoyBus, las rutas que aún no se dibujaban aparecen en el camino.
- En celular, de Visitas a Contacto, la hoja parte casi fuera de la pantalla y a 0,25 se ve solo su borde de abajo.
- De La Divine a UFC, los pliegues que terminan siendo postes se ven a la mitad como rayas cortas sueltas.
