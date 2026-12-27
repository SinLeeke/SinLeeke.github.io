# Transiciones, segunda pasada

Láminas: los siete tramos en 0,25, 0,5 y 0,75, en computador y celular, claro y oscuro.

## Qué cambió
- **Puntos.** Se emparejan sin que sus caminos se crucen y parten en una ola, sin azar. Cuando la figura cabe en su bloque, viaja dentro de él. Si la figura es otra (las peleas por fecha y no por resultado), se empareja de nuevo.
- **VoyBus a La Divine.** La tela crece desde cada ruta. El escenario va dentro de la boca, con sus tablas y su luz. La placa de la micro llega a una butaca.
- **La Divine a UFC.** La boca se vuelve un octágono, la baranda cierra completa y los postes salen de sus esquinas.
- **UFC a Velo.** Las falladas conservan su centro vacío mientras viajan. Los postes corren por el cable y son las perillas.
- **Velo a Rocas y Rocas a Sobre mí.** El contorno ya está cerrado en 0,75. La foto de la roca se recoge hacia arriba y deja ver los puntos.
- **Sobre mí a Visitas a Contacto.** Los renglones quedan derechos. En celular la hoja entra antes. Las esquinas del QR crecen pegadas a la hoja.
- **Historias a medio camino.** Prueba nueva en `viaje.mjs`: 15 casos en computador y celular, en tema claro.

## Fluidez
Celular simulado, procesador 4 veces más lento, sin tarjeta gráfica. Antes es `rediseno`. Se midió alternando las dos versiones; la misma versión varía cerca de 30 % entre corridas.

| | Antes | Ahora |
|---|---|---|
| Recorrido completo, cuadros por segundo (3 corridas) | 8,4 · 6,5 · 7,3 | 14,6 · 14,8 · 12,5 |
| Cuadros sobre 120 ms en el recorrido | 133 de 244 | 20 de 450 |
| Peor cuadro del recorrido | 283 ms | 217 ms |
| VoyBus a La Divine, cuadros por segundo | 5,6 · 7,3 · 5,8 | 10,0 · 11,0 · 8,3 |
| La Divine, la cortina se cierra y se abre (4 corridas) | 16 a 18 | 20 a 25 |

Lo que más pesaba: recalcular el estilo de toda la página en cada cuadro para cambiar tres colores, redibujar el mapa al entrar y al volver, y dos ciclos de dibujo a la vez cuando una escena pedía un cuadro mientras se dibujaba otro.

Para ganar velocidad, en camino las líneas de menos de 3 px van con esquinas en bisel y con menos vértices, y la cortina recogida del celular usa un solo tono. En reposo se ve igual que antes.

## Pruebas
- Bien: `viaje` (16), `sitio` (42), `visitas` (17), `archivo`, `seguridad`, `contraste`, y `escena` de `velo`, `divine`, `ufc` y `rocas` (14 cada una). Antes de este cambio, `viaje` fallaba en 4 de 14.
- Falla: `textos.mjs`, por textos sin uso de Rocas. Falla igual en `rediseno`; `textos.js` no estaba asignado.
- `fluidez.mjs` marca MAL en celular antes y después: pide 34 ms por cuadro, y esta máquina no tiene tarjeta gráfica.

## Lo que no quedó
- **Ningún cuadro sobre 120 ms: no se cumple.** Quedan 20 de 450, la mitad en VoyBus a La Divine, donde se dibujan 27 rutas a la vez.
- La meta de 14 cuadros por segundo se alcanzó en dos de tres corridas.
- En 0,5 de La Divine a UFC la baranda todavía está abierta arriba y abajo: se está cerrando.
- En celular, 0,25 de Visitas a Contacto muestra solo la parte de abajo de la hoja, más que antes.
- Sin probar: un celular de verdad, Safari y Firefox, y las tarjetas de otros visitantes en el paso a Contacto (la prueba no trae dibujos aprobados).

## Para quien tiene los CSS
`--suave`, `--raya` y `--velo` están repetidas en `MEZCLAS` (`sitio/motor.js`). Si cambian en `estilo.css`, hay que cambiarlas ahí también.
