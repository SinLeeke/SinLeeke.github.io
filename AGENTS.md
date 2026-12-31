# Portafolio de Juan José Gómez Vergara

Un solo conjunto de puntos se reordena al bajar y forma cada proyecto. **Cada punto es algo real:** un paradero, una butaca, una pelea. Es una página estática en HTML, CSS y JavaScript, sin librerías ni compilación.

## Reglas que no se rompen

1. **`main` se publica solo.** Sin push ni merge a `main` hasta que Juan diga que sí a esa publicación. Se trabaja en `rediseno` o en una rama propia.
2. **El repo es público.** Sin claves, datos personales de otros ni rutas de un computador.
3. **No se inventa nada:** ni cifras, ni clientes, ni experiencia. Un número va con su fuente o no va.
4. **Los textos los aprueba Juan.** Si cambias uno, muéstraselo en español y en inglés.
5. **No borres `assets/agujero.js`:** lo cargan los dos juegos de `juegos/`.
6. Respuestas y comentarios en español.

## Qué leer según la tarea

| Vas a | Lee antes |
|---|---|
| mover, agrandar, recolorear o animar algo | [docs/mover.md](docs/mover.md) |
| proponer un cambio de diseño o agregar un proyecto | [docs/diseno.md](docs/diseno.md) |
| programar una escena o tocar el motor | [.orquestar/escenas.md](.orquestar/escenas.md) |
| tocar el servidor de Visitas | [nube/LEEME.md](nube/LEEME.md) |

No empieces un cambio visual sin leer `docs/mover.md`: el dibujo no está en el HTML y es fácil arreglar un tamaño y romper otro.

## Diseño en breve

- Tres colores por pantalla: `--fondo`, `--tinta` y `--toque`. Salen solo de `sitio/colores.js`, en claro y en oscuro.
- Son dos normales y uno que destaca: el toque va de un tono distinto al del fondo.
- Letra Hanken Grotesk en cinco tamaños (`--t1` a `--t5`). Espacios en múltiplos de 8 px.
- Una app se muestra con su propia interfaz, sacada de su repo.
- Dos textos vecinos se separan con una línea de 1 px o con espacio claro.
- Al bajar, lo que ya está en pantalla se transforma en lo siguiente. Nada se cambia por otra cosa con un desvanecido.
- El material de cada pantalla responde a la mano, y cada reacción significa algo. Con la mano quieta no se nota.
- Todo se puede interrumpir sin saltos, y con movimiento reducido se ve la imagen terminada.
- Contraste de 4,5:1 en texto y 3:1 en puntos y controles. Lo que se toca mide 44 px o más.
- **No va:** tarjetas repetidas, resplandores, degradados de adorno, partículas, otro efecto de fondo que no sea la trama de `trama.js`, efectos sobre la foto de Juan, música, ni girar o inclinar la página.

## Cómo se escribe

Primera persona, de tú, simple. Sin eslóganes, exclamaciones, rayas largas ni palabras de venta. Sin "no solo X, sino Y" ni listas de tres por costumbre. En VoyBus se dice "micro", no "bus". Todo va en `sitio/textos.js`, con las mismas claves en los dos idiomas.

| Así no | Así sí |
|---|---|
| Una solución innovadora para el transporte público | Pides la parada desde el teléfono y al conductor le llega el aviso |
| Un potente modelo de predicción deportiva | Le pasé 628 que no conocía y le acertó al ganador en 419 |

## Skills

Úsalas si tu herramienta las tiene. Si no, las reglas de `docs/` alcanzan.

| Skill | Cuándo |
|---|---|
| `apple-design` | antes de diseñar una pantalla, un panel o una interacción |
| `choreograph` | si se mueven dos o más cosas a la vez |
| `gestures` | si algo se arrastra, se desliza o se suelta |
| `animation-performance` | si algo se traba |
| `humanizer` | para cualquier texto que se vea en la página |
| `review-animations` y `mobile-native` | al final, antes de entregar |

No uses otras skills de estilo: traen otra dirección de arte y mezclan criterios. Si una skill contradice esta guía, manda la guía.

## Dónde está cada cosa

| Archivo | Qué hay |
|---|---|
| `index.html` | la estructura y los textos en español, para leer antes de que llegue el código |
| `sitio/motor.js` | scroll, resortes, puntos, colores en camino, abrir y cerrar |
| `sitio/trama.js` | el fondo que se mueve, con un movimiento por pantalla |
| `sitio/mano.js` | dónde está el dedo o el mouse: con eso responden el fondo y las figuras |
| `sitio/idioma.js` | el efecto de letras al cambiar de idioma |
| `sitio/viaje.js` | líneas y piezas que se transforman entre pantallas |
| `sitio/escenas/` | una por pantalla. `voybus.js` es el ejemplo completo y `contacto.js` el mínimo |
| `sitio/estilo.css` | variables, estructura, VoyBus y Contacto. Las demás demos y Visitas tienen su CSS en `escenas/` |
| `sitio/hoja.js` | el texto de un proyecto abierto, igual para todos |
| `sitio/datos/` | datos reales y los guiones `generar-*`. No se editan a mano: se cambia el guion |
| `nube/`, `cielo/` | el servidor de Visitas y lo que comparte con la página de revisión |
| `.orquestar/` | contrato de las escenas, historia de decisiones y encargos |

Son del sitio anterior: `propuestas/` y las pruebas `recorrido`, `inventario`, `juegos-portada`, `transicion` y `cielo`.

## Cuidados

- Si cambias el script de la cabecera de `index.html`, corre `node pruebas/seguridad.mjs --pon`. Si no, el navegador lo bloquea.
- Si cambias `--suave`, `--raya` o `--velo` en `estilo.css`, cámbialos también en `MEZCLAS` de `motor.js`.
- Al publicar va también `cielo/`: la página donde Juan aprueba los dibujos carga archivos de ahí.
- La página de prueba se publica con `node pruebas/publica.mjs`, que usa lo que está en el último commit. `--seco` arma todo sin publicar.
- La imagen del enlace es `assets/vista-previa.png` y sale de `node sitio/datos/generar-og.mjs`. Vuelve a generarla si cambia la primera pantalla.
- Los 419 aciertos de 628 promedian las dos esquinas de cada pelea. El README del modelo muestra otra cifra porque no las promedia.

## Pruebas

Necesitan `playwright-core` y `zxing-wasm` en una carpeta fuera del repo:

```sh
export PW=<carpeta con playwright-core> QR=<carpeta con zxing-wasm>
node pruebas/ver.mjs          # abre el sitio en http://localhost:8321
node pruebas/sitio.mjs        # lo recorre como una persona
node pruebas/viaje.mjs        # el paso de una pantalla a otra
node pruebas/escena.mjs ufc   # una demo: divine, ufc, velo o rocas
node pruebas/visitas.mjs      # dibujar y enviar, con un servidor de mentira
node pruebas/plano-dedo.mjs   # La Divine con el dedo: acercar, arrastrar, pellizcar
node pruebas/lectura.mjs     # la hoja y el teléfono no se separan de su dibujo al bajar
node pruebas/filos.mjs       # el color que toman las barras de Safari
node pruebas/contraste.mjs
node pruebas/textos.mjs
node pruebas/seguridad.mjs
node pruebas/accesibilidad.mjs # el panel y las secciones con todo al máximo
node pruebas/reactivo-fondo.mjs # la mano sobre el fondo. Hay otras seis: controles, divine-ufc, rocas-algo, sobre-visitas-contacto, voybus-velo y final, que mira lo que cruza a todas
node pruebas/fluidez.mjs      # sola, sin nada más corriendo
```

En una prueba nueva, después de cada `goto` usa `cargada(p)`, y para esperar algo que devuelve una promesa usa `hasta()`. Las dos están en `servidor.mjs`.

Corre las que toquen tu cambio. `sitio.mjs`, `viaje.mjs` y `escena.mjs` son pesadas: las tres aceptan parte del nombre de una prueba para correr solo esa.

## Cuándo está listo

1. Pasan las pruebas de lo que cambiaste.
2. Miraste capturas en 1440 y 390 px, en claro y en oscuro, a mitad de la historia y a mitad de una transición. Que una prueba pase no dice si se ve bien.
3. Dices qué falló y qué no pudiste comprobar.

Falta probar en Safari, en Firefox y con lector de pantalla.
