# Pruebas finales de la entrada

## Después de `2bc69fb`

`2bc69fb` arregla lo que decía, pero rompió una cosa: si cambiabas el tamaño de la ventana mientras avanzabas, la página te devolvía al inicio de la sección. Ya está arreglado en `sitio/motor.js`, con una prueba nueva en `sitio.mjs`.

**Qué pasaba:** con AvPág mientras se arrastra el borde de la ventana, la página se quedaba en UFC 3 de 3 veces. En `af0e252` llegaba a Velo las 3. Con el dedo también tiraba hacia atrás, y con la rueda hasta 840 px.

**El arreglo:** si hubo rueda, dedo o una tecla de moverse en los últimos 400 ms, no se usa la sección recordada. Con Ctrl no cuenta, porque es zoom. La prueba nueva cambia el tamaño en cuatro momentos, con AvPág y con la rueda: pasa 3 de 3 con el arreglo y en `af0e252`, y falla 3 de 3 en `2bc69fb`.

### Pruebas, con el arreglo puesto

`sitio` fue entera y sola. Las demás, de a dos.

| Prueba | Resultado | Antes |
|---|---|---|
| `sitio` | bien, 50 de 50 | en `2bc69fb`, sin la prueba nueva, bien 48 de 48 |
| `viaje` | **falla 1 de 17**: cuadro brusco de UFC a Velo. Sola, falla 2 de 2 | ya fallaba: 2 de 2 en `af0e252` y 2 de 2 en `2bc69fb` |
| `intro`, `lectura`, `plano-dedo`, `filos`, `accesibilidad`, `visitas` | bien | no las corrí |
| `escena` ufc, velo y rocas | bien | no las corrí |
| `reglas`, `textos`, `seguridad` | bien | no las corrí |

### Moverse justo cuando la página se mide de nuevo

Usé una sonda que hace el gesto en varios momentos y anota cada vez que `mide()` mueve la página hacia atrás después del gesto. Con el arreglo fueron 167 casos.

| Cuándo | Con qué | Resultado |
|---|---|---|
| al armarse las demás pantallas, entre 60 ms antes y 50 ms después; celular y computador | rueda abajo y arriba, dedo, AvPág, flecha | bien, con la salvedad de Contacto de más abajo |
| justo después de girar, también con CPU 4x y con movimiento reducido | rueda, dedo, flecha | bien |
| un solo cambio de tamaño de la ventana | rueda, AvPág, flecha | bien |
| varios cambios seguidos, como al arrastrar el borde | rueda, dedo, AvPág, flecha | `2bc69fb` tiraba atrás en 10 casos; con el arreglo, en 0. Con la rueda o el dedo puede terminar en UFC igual que en `af0e252`: ahí la devuelve el imán del navegador |
| girar a mitad de un viaje, entre vecinas y lejano, también con CPU 6x | nada, o rueda enseguida | llega a su destino; con la rueda sigue de largo |
| girar con UFC o Rocas abierto | nada | la página de atrás sigue en su sección |
| mostrar y esconder la barra del navegador, 54 px | nada, rueda, dedo | bien; a mitad de Sobre mí tampoco se mueve |
| girar a mitad de Sobre mí, 900 px más abajo del inicio | nada, rueda, dedo | no vuelve al inicio, pero queda en otra parte: ver la tabla de abajo |

**Salvedad de Contacto:** si bajas con la rueda justo cuando Visitas se acorta, la página a veces vuelve 155 px al inicio de Contacto y la misma rueda la baja de nuevo. Termina en el mismo lugar que los demás casos. Viene de la corrección del recorte, que ya estaba en `af0e252`, así que no la toqué. Pero ahí no la vi ocurrir.

### Cada dirección, al llegar y al girar

Las nueve pantallas con `#` y las cinco con `#abrir-`, con letra normal y al 150 %, con y sin CPU 4x: 56 cargas en 390×844, giradas a 844×390 y de vuelta. Quedan en su lugar 55 de 56. En `af0e252` eran 36 de 56. La que falla es `#sobre`, al girar.

### Lo que sigue corrido

Los cuatro casos que había aquí eran `#contacto` con la letra al 150 %, `#sobre`, `#ufc` y `#divine` al girar. `2bc69fb` los arregló, salvo los 12 px de `#sobre`. La tabla al día está arriba.

**Segunda revisión, sobre `f11e466`:** no pude repetir los 12 px de `#sobre` en 120 giros, con la letra normal y al 150 %, con y sin CPU 4x, girando entre 0 y 1,5 s después de la entrada. No cambié el motor por eso. Las catorce direcciones, dos veces cada una con CPU 4x, quedan en su lugar al llegar y al girar: 56 medidas de 56. `sitio` pasa 50 de 50 e `intro` 35 de 35, las dos a la vez.

## Lo que no pude comprobar

- Safari, Firefox y un teléfono de verdad. El giro lo simulé cambiando el tamaño de la ventana: un teléfono puede dejar la página en otro lugar.
- La fluidez real: sin tarjeta gráfica los números solo sirven para comparar versiones.
