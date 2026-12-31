# Contrato de una escena (rediseño, rama `rediseno`)

Cada escena es un archivo en `sitio/escenas/<id>.js`. El motor (`sitio/motor.js`) mueve los puntos y abre los proyectos; no sabe nada de cada escena. `voybus.js` es el ejemplo completo y `contacto.js` el mínimo.

## Qué exporta
Un objeto con:
- `id`, `n` (cuántos puntos, máximo 746; si son menos, el motor los junta), `contada: false`, `nombre()`.
- `acomoda()` opcional: decide qué cabe, antes de que el motor mida.
- `mide()`: se llama al cargar, al cambiar tamaño, tema o idioma. `this.marco` ya trae `{x, y, w, h}` de la figura en px.
- `arranca()`: empieza la historia. Corre una vez. Si se llama a mitad de camino, parte desde lo que se ve.
- `preparaIntro()` (opcional): la página se abrió directo aquí y los puntos llegan desde el nombre. Deja puestos los que la historia haría aparecer de a poco, y `arranca()` sigue desde ahí. Lo usan VoyBus y Sobre mí.
- `final()`: deja la imagen terminada. Es lo que se ve con movimiento reducido.
- `avanza(dt, k)`: un paso de tiempo. `k` va de 0 (portada) a 1 (abierto). Devuelve `true` si necesita otro cuadro; en reposo devuelve `false`, para no gastar batería.
- `puntos(b, fin)`: llena `b.x, b.y, b.r, b.a` y `b.c` (0 tinta, 1 toque). `b.h` opcional: qué parte del radio va vacía, para un aro. Con `fin` llena la imagen terminada.
- `debajo(ctx, a)` y `encima(ctx, a)` opcionales: lo que no son puntos. `a` es la opacidad.
- `toca(x, y)`, `sobre(x, y)`, `dentro(x, y)` opcionales.
- `monta({ventana, hoja})`: arma el proyecto abierto. `ventana` es la demo a pantalla completa y `hoja` el texto que sube por encima. Se arma antes de que lo abran.
- `alAbrir()`, `abre(k)`, `alCerrar()` opcionales. La ida y la vuelta usan la misma `k`: nada de animaciones aparte.

## Los materiales pasan de una pantalla a la otra
Pedido de Juan (2026-12-26): "que con los mismos materiales ya puestos en pantalla, al ir bajando se vayan reposicionando las cosas con lo mismo ya existente y haga lo nuevo". Entre dos pantallas nada se desvanece ni aparece de la nada: los puntos, las líneas y las piezas de una se mueven y se deforman hasta ser los de la siguiente. Al subir, el mismo camino al revés.
- `lineas()`: las líneas que la escena muestra en este momento, en px, con la misma referencia que `puntos`. Cada una es `{ p: [x0, y0, x1, y1, ...], g: grosor, c: '#rrggbb', a: opacidad }`. El motor (`sitio/viaje.js`) elige quién va con quién para que todas viajen poco y no se crucen: largas con largas, cortas con cortas. Si una pantalla tiene más, varias se juntan en la misma o cada una hace un pedazo; una cerrada (el último punto igual al primero) se abre por donde convenga. El orden solo dice cuál se dibuja encima.
  Lo que no es una línea suelta no se empareja, va montado: `en: 0` (el número de la línea en la lista) es una cuenta sobre ese cable, como los postes de la jaula o las perillas; `pieza: 0` va pegado a ese bloque, como las esquinas del visor o las del QR. Si las dos pantallas traen algo con `pieza`, se emparejan entre ellas.
  `tela: { w, t: [[parte del ancho, color], ...], liso }`: la línea es el filo de un pliegue de ancho `w`. En camino la tela crece desde la línea y vuelve a ella.
  Una línea con `a: 0` no se ve en reposo, pero sirve para que las de la otra pantalla tengan adónde ir (los renglones de la hoja).
  Opcionales: `s: 1` si en reposo va encima de los puntos; `h` y `ch`, ancho y color de un borde por fuera. Una línea sin largo (`punteo(x, y)`) es un punto redondo de ancho `g`.
- `piezas()`: los bloques, como `{ id, x, y, w, h, r: radio, f: relleno o null, b: color del borde o null, g: grosor del borde, a: opacidad }`. Por ejemplo el teléfono, el escenario, la hoja o el marco de la foto. Estas sí se emparejan por orden, la más importante primero; la que sobra se funde con la última. El borde va por dentro. Opcionales: `s: 1` si en reposo va encima de los puntos, `fugaz: 1` en una etiqueta que, si al otro lado no tiene pareja, se apaga al partir en vez de cruzar la pantalla, y `corte: 1` si las esquinas son derechas y no redondas (así un cuadrado es un octágono, con `r` = 0,2929 × lado).
- Toda escena entrega al menos una línea y una pieza, en cualquier momento de su historia (también antes de partir y después de terminar).
- `debajo(ctx, a, viaja)` y `encima(ctx, a, viaja)`: cuando `viaja` viene, el motor está dibujando las líneas y las piezas en camino, así que la escena no las dibuja: solo lo que va dentro (letras, etiquetas), que se va en el primer cuarto y llega en el último. `viaja` es la lista de dónde va cada una de sus piezas en ese momento.
- `sigue(q, cajas, tope)` opcional: para lo que es del DOM. `q` va de 0 (en su lugar) a 1. Con `lleva()` de `motor.js` el elemento sigue a su pieza; sin `cajas`, vuelve a su lugar.
- `entre(ctx, q, cajas)` opcional: lo que vive dentro de un bloque y va debajo de los puntos, como el escenario con su luz dentro de la boca. Se dibuja después de los bloques. `q` va de 0 (en su lugar) a 1.
- `saliendo`: el motor lo pone en `true` cuando pregunta cómo queda la escena al terminar de leer su sección, sin estar ahí (lo usa `sobre`).
- Si las figuras y las líneas de las dos pantallas caben en su primera pieza, todo viaja dentro de ella: por eso la primera pieza es la que contiene la figura.
- Los puntos se emparejan sin que sus caminos se crucen (`rumbo` en `motor.js`) y parten en una ola, primero lo que va adelante. Nada de azar.
- `campo(ctx, q)` opcional: el fondo que se corre, como la tierra de VoyBus. No se redibuja en cada cuadro: se mueve una copia.
- `pintaLinea()` y `pintaPieza()` de `viaje.js` dibujan en reposo lo mismo que el motor dibuja en camino. En `puntos`, `b.c` = 2 es el color del fondo, para puntos sobre una hoja clara.
- `lineas()` y `piezas()` se llaman con los colores propios de la escena puestos en `M.color`.
- Lo que se dibuja en reposo y lo que entregan `lineas()` y `piezas()` tiene que calzar al píxel, para que no haya salto al empezar ni al terminar.
- **Saltos directos entre pantallas lejanas:** si la persona salta 2 o más pantallas desde la lista, el menú o un enlace, el motor teje el par `[origen, destino]` directamente en `1,1 s` (`cubic-bezier(.65, 0, .35, 1)`) sin pasar por las intermedias, mezclando colores y trama entre las dos. Por eso `lineas()` y `piezas()` deben poder emparejarse con cualquier otra escena, no solo con las vecinas, y `sigue()` debe tolerar `M.saltando = true` (cuando el scroll se reubica al destino en el tramo sin textos). Entre vecinas con clic o flechas el motor anima el scroll en `0,85 s` con la misma curva; con rueda o dedo el navegador manda y `M.u` sigue suave (`0,28 s` con dedo, `0,68 s` con imán).

## La mano
`sitio/mano.js` sabe dónde está el dedo o el mouse, qué tan rápido pasa y dónde apretó. Es una sola física para el fondo y las figuras. No la copies ni agregues otra.
- `reacciona: true` en la escena: el motor vuelve a dibujar la figura mientras la mano se mueve. Sin eso, solo responde el fondo.
- `cerca(x, y, r)`: de 0 a 1, qué tan cerca está la mano de ese punto. `golpe(x, y, ancho, forma)`: de 0 a 1, cuánto lo levanta la onda de un apretón. Se abre a `RAPIDEZ`, igual que en el fondo; `forma` dice cómo se mide la distancia si no es un círculo (UFC pasa su octágono). Las dos usan las medidas de `puntos()`, ya cuentan el scroll de una sección larga, valen 0 al viajar entre pantallas, vuelven de a poco al llegar (0,15 s) y son 0 con movimiento reducido.
- `onda(x, y, fuerza)`: la escena pide una onda, en px de la ventana. Solo cuando pasó algo de verdad: llegó el aviso, se vendió la butaca.
- `mano.v` es la rapidez, de 0 a 1; `mano.vx` y `mano.vy`, en px por segundo; `mano.aprieta`, de 0 a 1.
- La reacción se suma en `puntos(b)` cuando no viene `fin`. No cambia el estado ni los datos de la escena, y al irse la mano todo vuelve exacto a su lugar.
- Si mueves una línea o una pieza, `lineas()` y `piezas()` entregan lo mismo que se ve.
- `M.alPasar`: funciones que reciben por qué pantalla se va, con decimales, en cada cuadro en que cambia.

## Reglas
- Cada punto es algo real. Un punto que no representa nada, no va.
- Inicio, desarrollo y resultado. Una línea de texto (`data-estado="<id>"`) dice qué pasa y avisa si es simulado.
- Colores solo desde `M.color` (`fondo`, `tinta`, `toque`) y `sitio/colores.js`. Un color que viene de los datos pasa por `visible()`.
- Textos solo en `sitio/textos.js`, en los dos idiomas.
- Se puede interrumpir en cualquier momento sin saltos: `Resorte` o física, no duraciones fijas.
- Si la escena muestra una app real, usa los colores y textos de esa app (como el teléfono de VoyBus).

## Lo que ya costó aprender
- Texto girado en el canvas cada cuadro baja a 17 por segundo en un celular: dibujarlo una vez y mover la imagen (`rotula` en `voybus.js`).
- Una sombra muy difuminada en algo del tamaño de la pantalla cuesta 150 ms al aparecer. Usar una línea.
- Leer `scrollY` o una medida después de cambiar un color obliga a recalcular la página entera: 50 ms por cuadro en un celular. En una escena se usa `M.y`, que se lee una vez al empezar el cuadro.
- Cambiar `--fondo` en la raíz recalcula los 750 elementos. En camino los colores se ponen solo en lo que está a la vista (`tine`), y en la raíz al llegar.
- El lienzo `#puntos` es transparente. El fondo lo pinta `trama.js` en `#trama`, en el mismo cuadro. Una escena nueva agrega su campo en `CAMPOS`.
- Una escena puede volver a armar su HTML durante el cambio de idioma: `idioma.js` busca el texto de nuevo por su contenido.
- Una línea de más de 1 px con esquinas redondas cuesta mucho más que con `bevel`; en menos de 3 px no se nota.
- Con movimiento reducido, `transition: none`. Una duración de 0,01 ms hace que las medidas lean el valor anterior.

## Antes de entregar
`PW=<carpeta con playwright-core> QR=<carpeta con zxing-wasm> node pruebas/sitio.mjs`, `node pruebas/contraste.mjs`, `node pruebas/textos.mjs`, `node pruebas/reglas.mjs` y, sola, `PW=... node pruebas/fluidez.mjs`.
