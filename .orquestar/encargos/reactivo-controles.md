# Botones, menú, paneles y la hoja de un proyecto

Archivos tuyos: `sitio/estilo.css` (menos las reglas `.vb-*`, `.tel` y `.sb-*`, que son de otros), `sitio/sitio.js`, `sitio/hoja.js` e `index.html`. Si cambias el script de la cabecera corre `node pruebas/seguridad.mjs --pon`; mejor no lo cambies.

Todo lo que se toca responde hoy al apretar, pero casi nada dice "te vi" al pasar el mouse, y varios cambios de estado son un salto. Que los controles hablen el mismo idioma que el resto: **puntos**.

- **La lista de abajo:** un solo punto que viaja por debajo de los nombres. Sigue a `M.alPasar`, así que a medio camino entre dos pantallas está a medio camino entre dos nombres, y en un salto lejano va directo. "Algo más grande" no está en la lista: el punto pasa entre Rocas y Sobre mí sin perderse. Reemplaza o acompaña al cambio de color de hoy, lo que se lea mejor. La lista también es el foco del teclado: que no lo tape.
- **El botón principal** (`.boton`): al pasar el mouse, por dentro aparece la misma trama de puntos del fondo, creciendo desde donde entró el mouse, y se va por donde salió. Tenue: el texto mantiene 4,5:1 en el peor cuadro, en las nueve pantallas y en los dos temas. Pruébalo y míralo de cerca; si queda sucio, cámbialo por algo más simple del mismo idioma.
- **Los enlaces** ("Ver de nuevo", "Copiar", "Ver", "Descargar"): una respuesta al pasar el mouse, la misma para todos. Las flechas de los enlaces que salen del sitio se corren 2 px hacia donde apuntan, y la de "Volver", hacia atrás.
- **Copiar el correo:** al copiar se confirma con un visto que se dibuja, junto al texto que ya existe. Que nada cambie de ancho.
- **Tema:** el medio círculo del botón gira media vuelta al cambiar, a la par de la ola que ya cruza la página. Esa ola no se toca: a Juan le gusta.
- **Interruptores de Ajustes:** la perilla se estira un poco al apretar, como los de un teléfono, y cambia sin salto si la tocas dos veces seguidas.
- **La hoja de un proyecto abierto:** cuando el mouse se acerca al borde que asoma, sube 8 px para avisar que hay más. Nada de textos que aparecen uno por uno al leer.
- **Paneles** (Proyectos, CV, Contacto, Ajustes): se abren seguido, así que no les agregues entradas en cascada. Solo revisa que abrir, cerrar y volver a abrir a mitad de camino no salte.

Pruebas: `sitio.mjs`, `accesibilidad.mjs`, `contraste.mjs`, `textos.mjs`, `seguridad.mjs`, `lectura.mjs`, `filos.mjs`. Mira también con letra A++, en inglés, en 320 × 640 y en 844 × 390.
