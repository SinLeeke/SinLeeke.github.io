# Encargo: la vista desde cada butaca de La Divine, en tiempo real

Lee antes `AGENTS.md`, `docs/mover.md`, `docs/diseno.md`, `.orquestar/escenas.md` y `.orquestar/encargos/nube.md` (entorno y pruebas). Se parte de `claude/teatro-base` y se trabaja en `claude/teatro`. En los commits firma con el modelo que eres.

## Reparto (manda sobre el resto del encargo)

La sala la rehace otro agente en un equipo con tarjeta de video: geometría, materiales, luz y horneado. Sube a `claude/teatro-escena`, en `.orquestar/teatro/`. **Tú no edites nada de `.orquestar/teatro/`** ni hornees. Lo tuyo es el visor, la integración y las pruebas (partes 1 y 3), y de la parte 2 lo que depende del dibujo: brillo, tela, niebla, tono, grano, bordes y nitidez.

- Parte con la exportación de `.orquestar/teatro/web/`. Haz que el visor lea todo del manifiesto `sala.json` (mallas, materiales, texturas, luces, instancias, cantidad de mapas de luz), sin nada fijo en el código, porque la sala nueva va a traer más piezas.
- Antes de cada parte, y al final, haz `git fetch origin claude/teatro-escena`. Si trae una exportación nueva, intégrala con un merge, copia `web/` a `assets/teatro/` y vuelve a mirar todas las vistas. Lee `.orquestar/teatro/FORMATO.md` si existe: ahí se anotan los cambios de formato.
- Lo que veas mal en la sala va a `pruebas/teatro/para-la-escena.md`, con la butaca y hacia dónde se mira.
- Si al terminar lo tuyo la sala nueva no ha llegado, entrega con la que haya y dilo en el informe.

## Qué pidió Juan, textual

- "el see the view me gustaria que fuera mas realista, corte que fuera un escenario real no uno ficticio modelado 3d sino algo ya que parezca un escenario al que yo pueda ir (siguiendo la misma distribucion de asientos)"
- Al ver seis imágenes, una por zona: "Que sea un pov de cada asiento, parecen fotos anguladas manito"
- "y que sea en 1080p porfavor se veia en mala calida"
- Al ver esta sala: "FALTA MAS REALISMO EN LOS DETALLES NO PARECE UN ESCENARIO REAL SINO MODELADO EN 3D"
- "pero que se pueda mover la camara del pov, no me sirve que sea una imagen simplemente ahi"

Traducido: al apretar "Ver desde aquí" estás sentado en esa butaca, ves los respaldos de adelante y el escenario al tamaño, lado y altura que le tocan, puedes mirar alrededor, y se ve nítido y creíble. Reemplaza las seis imágenes de `assets/img/divine/`.

## Decisión tomada

Un visor propio en WebGL2 sobre una sala hecha en Blender, con la luz calculada en Cycles y guardada en texturas. No se cambia por imágenes sueltas ni por una librería.

## Lo que ya existe, en `.orquestar/teatro/`

| Archivo | Qué hace |
|---|---|
| `construir_teatro.py` | arma la sala completa a escala, con las 447 butacas, y guarda `teatro_divine.blend` |
| `hornear_y_exportar.py` | hornea la luz y exporta `web/`: `sala.bin`, `sala.json`, `tex_pc/` y `tex_movil/` |
| `render_butaca.py` | render de Cycles desde una butaca, para comparar |
| `divine_datos.json` | copia de los datos de `sitio/datos/divine.js`; si dudas, manda el `.js` |
| `texturas/` | Poly Haven, CC0, achicadas. La lista está en `LICENCIAS.json` |
| `web/` | una primera exportación ya horneada con tarjeta de video: parte por aquí |
| `referencia/` | renders de Cycles de esa misma escena: a eso se tiene que parecer el visor |

El formato de `sala.bin` (vértices de 24 bytes, instancias de 44, luz como `pow(tex, 2.4) * lmMax`) está explicado en los comentarios de `hornear_y_exportar.py`. **Todo ahí va en ejes de Blender:** X = x, Y = -z, Z = y de `divine.js`.

Nadie ha revisado aún esta escena desde todas las butacas ni mirando hacia atrás. Espera errores: caras al revés, luz que se cuela, bordes de textura visibles, butacas mal orientadas.

La composición de las seis referencias está bien: cada butaca tiene su punto de vista. Lo que ya se ve mal:

- **Todavía parece un videojuego.** El marco dorado son tubos lisos: le faltan molduras, talla y dorado gastado. Los medallones de los palcos son óvalos lisos. Los paneles son planos.
- **Los respaldos** son placas de madera iguales, con el mismo reflejo en todas. La butaca tiene 784 triángulos: hay margen para bordes redondeados, costuras y tela con volumen, y para variar un poco cada una (tono, desgaste, asiento a medio cerrar).
- **El telón de fondo** se ve lavado por la niebla y pierde los pliegues. El piso de la sala es gris parejo, y en platea quedan líneas negras y doradas sueltas.
- **Desde VIP** el escenario vacío llena el cuadro y no se ve ningún respaldo. En la fila A es correcto; en la C deben asomar los de adelante.
- **Los mapas de luz se desperdician.** `lm_escenario` y `lm_sala` están casi vacíos: las tablas y el telón ocupan un pedacito y su luz saldrá borrosa. Reparte el espacio según el tamaño real y lo que más se mira (tablas, telón, marco, baranda), y deja las piezas mínimas con luz por vértice o en una zona chica.
- **Sobra presupuesto:** la exportación pesa 2,5 MB de los 6. Úsalo donde se nota: tablas y tela de 1024 px o más, y luz de 4096 px si hace falta.
- **La niebla de los focos** no viene en la luz horneada. Hazla en el visor, barata y sin bandas. Es también lo más lento al renderizar: sin ella, Cycles demora mucho menos.

## Orden de trabajo

Sube la rama al terminar cada parte. Si la sesión se corta, lo que quede arriba tiene que servir.

### 1. El visor
`sitio/teatro/visor.js`, en JavaScript puro, y los archivos exportados en `assets/teatro/`. Con una página suelta para probarlo, `pruebas/teatro/index.html`, que tenga un selector con las 447 butacas.

- **Luz:** la horneada, más el brillo de la madera y el bronce que cambia al mover la cabeza, el velo del terciopelo a contraluz, resplandor corto en los focos, curva de tono de cine y grano muy leve. Todo se calcula en lineal y se ve sin bandas en lo oscuro.
- **Butacas:** una sola malla repetida por instancias, con su oclusión y la luz que recibe cada una.
- **Cámara:** ojos a `SALA.ojos` del piso de tu fila, mirando al centro del escenario a 1,5 m sobre las tablas. Campo vertical de unos 50 grados, con acercamiento por rueda o pellizco hasta 25. Los palcos miran en diagonal desde su lado, con la baranda adelante. La butaca propia no se dibuja si tapa la vista.
- **Mirar:** arrastrando con mouse o dedo y con las cuatro flechas, en todas direcciones, con tope arriba y abajo y sin inclinar el horizonte. Sigue al dedo uno a uno, al soltar frena con inercia y se puede agarrar a mitad de camino. Quieto si nadie lo mueve.
- **Cambiar de butaca:** la cámara viaja de una a otra sin atravesar respaldos ni muros, y se puede interrumpir.
- **Nitidez:** se dibuja a los píxeles reales de la pantalla (hasta 1920x1080 en PC; en celular baja solo si no alcanza), con mipmaps, filtro anisotrópico y bordes suavizados.
- **Movimiento reducido:** sin inercia ni viaje; el cambio es directo.

### 2. Que parezca un lugar de verdad
Es lo que decide si sirve. Haz capturas de 1920x1080 desde VIP A1, VIP C centro, platea K en un extremo, palco izquierdo, anfiteatro N centro y galería T en un extremo; y desde dos de ellas a un costado, hacia atrás y hacia arriba. Compáralas con las de `referencia/`. Mejora la escena, vuelve a hornear y mira de nuevo: dos o tres vueltas.

Qué mirar: escala creíble, pliegues de tela, vetas y juntas en las tablas, bordes redondeados que agarran luz, sombra donde un objeto toca otro, desgaste leve, contraste entre un escenario iluminado y una sala en penumbra donde igual se distinguen las filas. Lo que delata un videojuego: superficies lisas, bordes perfectos, luz pareja, texturas que se repiten a la vista.

Para hornear: Python 3.11 y `bpy==5.0.1` desde PyPI (con `uv` o `venv`, fuera del repo). Sin tarjeta de video los guiones usan el procesador: parte con 512 px y 16 muestras para probar, y deja lo grande para el final, en segundo plano. Si `bpy` no se puede instalar, sigue con la exportación que ya viene, mejora lo que se pueda en el visor y anótalo.

### 3. Dentro de La Divine
Cuando lo anterior se vea bien:

- Si `origin/claude/noche` ya tiene `pruebas/entrega-noche/LEEME.md`, intégrala primero a tu rama con un merge: otra sesión corrigió ahí transiciones y La Divine. Si todavía no está, sigue sin ella y vuelve a mirar al final.
- "Ver desde aquí" abre el visor en la butaca elegida. El plano se transforma en la vista y de vuelta, como manda `docs/mover.md`, y se puede interrumpir. Sin corte ni pantalla negra mientras carga: hasta que la sala esté lista se ve la sala dibujada de antes.
- La sala se baja solo al pedir la vista, una vez. Si falla la descarga o no hay WebGL2, queda la sala dibujada y nada se rompe. Si se pierde el contexto de WebGL, se recupera.
- Al salir de La Divine deja de dibujar y suelta la memoria de video.
- El panel, el precio y los botones siguen funcionando y se leen encima con contraste de 4,5:1. Los controles miden 44 px o más y todo se puede usar con teclado.
- Quita las seis imágenes por zona y su código cuando el visor las reemplace del todo.

## Topes

- Descarga: 6 MB en PC y 3 MB en celular, contando todo.
- Dibuja solo cuando algo se mueve. La meta es 60 cuadros por segundo en una GTX 1650 a 1080p y 30 en un celular medio. En la nube no se puede medir: informa triángulos, llamadas de dibujo y memoria de texturas, y deja en `pruebas/teatro/` un botón que mida los cuadros por segundo, para probarlo en el PC.
- Cumple la política de seguridad de `index.html`: sin `eval`, sin `blob:`, sin WebAssembly, sin pedidos a otros sitios. Shaders como texto. Si necesitas cambiarla, no la aflojes: dilo en el informe.

## Lo que no se toca

- Las posiciones de las 447 butacas ni `sitio/datos/divine.js`.
- Los textos de la página, en ningún idioma: los aprueba Juan. Si falta uno, propónlo en el informe en español y en inglés.
- La animación de cambio entre claro y oscuro, las paletas, los datos, los CV, `nube/`, `cielo/` y `assets/agujero.js`.
- `main`, `rediseno` y las otras ramas. Sin pull requests, sin publicar, sin enviar dibujos al servidor de Visitas.
- Sin marcas, letreros, personas ni música. Solo material CC0 o hecho por ti, anotado en `LICENCIAS.json`.

## Pruebas

Una prueba nueva, `pruebas/teatro.mjs`: abre las 447 vistas y comprueba que ninguna queda dentro de un objeto ni en negro, que arrastrar y las flechas mueven la cámara, que respeta los topes, que sin WebGL2 queda la sala dibujada y que no hay errores de consola. Que termine en alrededor de un minuto; si no alcanza, muestrea las butacas y di cuántas.

Después de integrar: `escena divine`, `contraste`, `textos`, `seguridad`, `accesibilidad`, `viaje`, `sitio`. Captura La Divine a 375, 768, 1024 y 1440 px, en claro y oscuro, y míralas.

## Entrega

`pruebas/entrega-teatro/` con 4 láminas JPG de menos de 400 KB (las seis butacas; costado, atrás y arriba; visor al lado de Cycles; la vista dentro del sitio en PC y celular), dos capturas sueltas de 1920x1080 y un `LEEME.md`: cómo se abre la prueba, pesos, triángulos, texturas y licencias, resultado de cada prueba, cómo se vuelve a generar todo, qué no pudiste comprobar, y tu respuesta honesta a esta pregunta: ¿parece un teatro al que irías o un videojuego? Si es lo segundo, qué falta.

El `LEEME.md` se sube al final: su llegada avisa que terminaste.
