# Transiciones: los mismos materiales hacen lo nuevo

Es el portafolio de Juan, un estudiante de computación. Al bajar, un solo conjunto de 746 puntos ya viaja de una pantalla a la otra (`viaje()` en `sitio/motor.js`). Pero todo lo demás, que son las líneas de las micros, el mapa, el teléfono, la curva del ecualizador, la hoja y los marcos, se desvanece y lo nuevo aparece. Juan lo pidió así: "con los mismos materiales ya puestos en pantalla, al ir bajando se vayan reposicionando las cosas con lo mismo ya existente y haga lo nuevo".

Lee primero `.orquestar/escenas.md` (el contrato, con `lineas()` y `piezas()`), `.orquestar/encargos/comun.md` (cómo se ve y cómo se mueve), `sitio/motor.js`, `sitio/sitio.js`, `sitio/estilo.css`, `index.html` y todas las escenas.

## Qué construir
1. **El motor** (`sitio/motor.js`): mientras el scroll va entre dos pantallas, toma las líneas y las piezas de las dos, las empareja y las dibuja en camino. Todo depende solo de la posición del scroll (`f`), igual que los puntos: se puede parar a la mitad, devolver y arrastrar con el dedo.
   - Cada línea se interpola por largo de arco, usando los vértices de las dos juntas, para que en `f = 0` y en `f = 1` calce exacto con lo que dibuja la escena. Las curvas intermedias tienen que verse como un cable que se dobla, sin cruzarse consigo mismo ni achicarse a un nudo en el medio: prueba el sentido de cada línea (y en las cerradas, el punto de partida) y elige el que menos viaja.
   - No parten todas juntas: un desfase corto por línea, como ya hacen los puntos.
   - Las piezas interpolan posición, tamaño, radio, relleno y borde. Lo que va dentro de una pieza (la pantalla del teléfono, por ejemplo) se va en el primer cuarto y lo nuevo llega en el último, pero el bloque nunca desaparece. Si la pieza es un elemento del DOM (`.vb-casa`, `#foto`, la hoja de Visitas), el lienzo toma su lugar justo en el mismo sitio y el DOM vuelve al llegar.
   - Prepara el emparejado una vez por tramo y por cambio de tamaño, no en cada cuadro. Nada de crear objetos en cada cuadro si se puede evitar.
   - Los colores van con los del fondo, que ya se mezclan. Una línea cambia de su color al de la otra con `mezcla()`.
   - Con movimiento reducido se queda como hoy: un cambio suave sin desplazamiento.
2. **Las escenas que ya están**: `voybus`, `velo`, `sobre`, `visitas` y `contacto` entregan `lineas()` y `piezas()`, y respetan `viaja`. `divine`, `ufc` y `rocas` las están haciendo otras personas en sus propias ramas: agrégales aquí solo una versión mínima de `lineas()` y `piezas()` con lo que describe la lista de abajo, para poder probar todo el recorrido. Marca esa parte con un comentario `// mínimo: lo reemplaza la rama de la escena`.
3. **El terreno de VoyBus** (el mapa) también es material: la tierra y el mar no se esfuman, se corren y se vuelven el campo de color de la siguiente. Resuélvelo sin redibujar el mapa entero en cada cuadro.

## Qué se vuelve qué
- **VoyBus a La Divine**: las 26 rutas se enderezan, quedan verticales y son los pliegues de la cortina cerrada. El teléfono se agranda y es la boca del escenario. La placa de la micro es la primera butaca elegida. Los paraderos son las butacas, que esperan detrás de la cortina.
- **La Divine a UFC**: los pliegues se doblan y forman la jaula del octágono, con su doble línea y sus postes. La boca del escenario es el piso. Las butacas son las peleas.
- **UFC a Velo**: la jaula se corta en una esquina, se abre y queda extendida como la curva del ecualizador y su línea de 0 dB. Las peleas son las columnas.
- **Velo a Rocas**: la curva se cierra sobre sí misma y dibuja el contorno de la roca y las cuatro esquinas del visor de la cámara.
- **Rocas a Sobre mí**: el contorno se cuadra y es el marco de la foto; después, las líneas del calendario.
- **Sobre mí a Visitas**: el marco es la hoja de papel, y los puntos su trama.
- **Visitas a Contacto**: la hoja se cuadra y es el fondo del QR; los puntos son sus cuadros.
Puedes cambiar un emparejado si encuentras uno que se entienda mejor, pero cada cosa tiene que venir de algo que ya estaba en pantalla.

## Cómo tiene que verse
Detente en `f` = 0,25, 0,5 y 0,75 de cada tramo: la pantalla tiene que verse intencional y ordenada, no como un enredo. Juan rechaza lo que "parece transición de PowerPoint": nada de girar, inclinar ni sacudir. Lo que se mueve es la materia. Tiene ambición alta y no le sirven los retoques tímidos.
La foto de Juan va limpia: ni se deforma ni se tapa. Solo su marco participa.

## No romper
Abrir y cerrar proyectos (`k`), el tacto en cada escena, el salto desde la lista y las flechas, el QR legible en los dos temas y en alto contraste, `document.hidden`, cambio de tamaño y giro del teléfono, el texto agrandado, y `avanza()` en reposo sin dibujar. VoyBus puede llegar a la transición con cualquiera de sus 13 líneas elegida.

## Pruebas
Escribe `pruebas/viaje.mjs`: para cada tramo, en computador y celular, claro y oscuro, comprueba que en `f` = 0 y 1 lo dibujado calza con el reposo (diferencia de píxeles muy chica), que no hay un salto grande entre cuadros vecinos al recorrer `f`, que ir y volver da la misma imagen, que con movimiento reducido no hay desplazamiento, y guarda capturas con `FOTOS`. Compara `fluidez.mjs` antes y después.

La entrega está explicada en `.orquestar/encargos/nube.md`. Tu rama es `claude/transiciones`.
