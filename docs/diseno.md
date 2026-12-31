# Decisiones de diseño y sus razones

**Juan** marca lo que pidió él: no se cambia sin preguntarle. **Diseño** marca lo que se resolvió al construir: se puede mejorar si hay una razón mejor que la escrita aquí.

## La idea

> Un solo conjunto de puntos se reordena y forma cada proyecto. Cada punto es algo real.

**Juan** pidió una página limpia, de corte Apple, que se pueda tocar y que no se parezca a otros portafolios. Quien la mira puede no saber de computación, así que en 5 segundos tiene que entender qué hace cada proyecto.

De ahí sale la regla que ordena todo lo demás (**Diseño**): *cada pantalla es el lugar o la app de verdad, con sus datos y colores reales, y los puntos son las cosas que hay dentro*.

| Pantalla | Qué es cada punto | Qué se puede hacer |
|---|---|---|
| VoyBus | un paradero de Antofagasta (746) | elegir línea, ida o vuelta, y pedir la parada |
| La Divine | una butaca del teatro (447) | elegir, reservar y ver el escenario desde ahí |
| UFC | una pelea que el modelo no conocía (628) | buscar un peleador, filtrar y ver el resultado |
| Velo | una parte del nivel de cada frecuencia | mover las 10 bandas y cargar una canción propia |
| Rocas | una muestra de la foto de una roca | fotografiar cuatro rocas y juntarlas |
| Algo más grande | los 746 de VoyBus, juntos en un solo punto a medio llenar | nada: es un adelanto, sin detalles ni fechas |
| Sobre mí | una semana desde que entró a la universidad | ver qué usa y saltar al proyecto donde lo usó |
| Visitas | la trama de la hoja | dibujar y dejar el dibujo |
| Contacto | un cuadro del código QR | abrir WhatsApp |

La prueba para cualquier idea nueva es preguntar qué representa cada punto. Si la respuesta es "nada, se ve bien", no va.

## Contenido

- **La app se muestra con su propia interfaz (Juan).** El primer teléfono de VoyBus usaba los colores del sitio y a Juan le pareció muy simple. Desde entonces los colores, letras y textos de una app salen de su repo.
- **El mapa va debajo de las líneas (Juan).** Sin las calles y la costa, los recorridos eran rayas. Se dibuja suave, para que las líneas sigan siendo lo principal.
- **Los textos vecinos se separan con una línea de 1 px (Juan).** También sirve un espacio claro, pero nunca dos textos pegados.
- **Lo simulado se dice.** Cada escena tiene una línea que cuenta qué está pasando y avisa si los datos no son reales.
- **"Qué le falta" es una sección fija (Diseño).** Decir que el modelo no le gana a las casas de apuestas, o que el pago es de prueba, hace más creíble el resto.
- **Se presenta como "Estudiante de Ingeniería en Computación" (Juan),** sin universidad ni ciudad.
- **La foto va normal (Juan).** Se probaron efectos sobre la cara y los rechazó. No volver a proponerlos.
- **El sitio no trae música (Juan).** En Velo solo suena la canción que carga quien visita. No sale de su navegador y tiene límites de tipo, peso y duración.
- **Los dibujos de Visitas se revisan (Juan).** Ninguno aparece hasta que él lo aprueba.

## Cómo se ve

- **Tres colores por pantalla:** fondo, tinta y toque, más sus mezclas. Están en `sitio/colores.js`, en claro y en oscuro, y salen de cada proyecto: el mar y el azul de VoyBus, el terciopelo del teatro, los del predictor. Así cada pantalla tiene su carácter sin dejar de ser el mismo sitio.
- **Dos colores normales y uno que destaca (Juan).** El fondo tiene un color claro de reconocer, la letra es neutra y el toque se nota de inmediato. Por eso el toque casi siempre es de otro tono que el fondo: azul con naranjo, amarillo con violeta, verde con frambuesa. En oscuro cada pantalla conserva su color, más hondo; no se va a negro.
- **El toque es para lo que importa:** lo que se puede tocar o lo elegido. Si todo lleva color, nada destaca.
- **Una letra, Hanken Grotesk, en cinco tamaños** (`--t1` a `--t5`). Otra letra solo entra dentro de una app real que la usa.
- **Espacios en múltiplos de 8 px** y mucho aire. La figura es lo más grande de la pantalla.
- **Fuera de lugar:** tarjetas repetidas, resplandores, degradados de adorno y partículas.
- **El fondo se mueve apenas (Juan).** Es una trama de puntos que crecen y se achican en su lugar, como en una imprenta. Cada pantalla la mueve según lo que muestra: el oleaje en VoyBus, los pliegues del telón, las capas de una roca. Se deforma con la mano. Se apaga detrás del texto y dentro de las figuras. Con movimiento reducido queda quieta y con alto contraste no se dibuja.
- **Nombres directos (Juan).** Nada de llamar "la obra" a los proyectos ni metáforas parecidas.

## Cómo se mueve

- **Los mismos materiales forman lo siguiente (Juan).** Al bajar, los puntos, las líneas y las piezas que ya están en pantalla se mueven y se deforman hasta ser lo nuevo. La boca del teatro se vuelve el octágono, los postes de la jaula se vuelven las perillas del ecualizador y la hoja de Visitas se vuelve el QR. No se cambia una figura por otra con un desvanecido. Al subir, se recorre el mismo camino al revés.
- **La figura se tiene que leer a mitad de camino (Diseño).** En la primera versión los puntos partían en desorden y a la mitad solo se veía ruido. Ahora los vecinos viajan juntos, los caminos no se cruzan y la partida es una ola en el sentido del viaje.
- **El rebote es raro y chico,** y nunca va en un panel que se abre con un botón.
- **Cada historia corre una vez,** con inicio, desarrollo y resultado. Después la pantalla queda quieta y no gasta batería.
- **Al cambiar de idioma las letras se mezclan y se ordenan (Juan)** en cerca de un segundo. El texto final está puesto desde el primer momento, así que nada se corre ni confunde a un lector de pantalla. Con movimiento reducido cambia directo.
- **La página responde a la mano (Juan).** El material de cada pantalla cede como lo haría esa cosa de verdad, y con la mano quieta todo se ve igual que sin ella. La tabla de abajo dice qué responde y qué significa.
- **La página no se gira, inclina ni sacude (Juan):** "parece transición de PowerPoint". Se mueve lo que está dentro.

## La entrada

- **El nombre se vuelve la página (Diseño).** «Juan José» se escribe con los 746 puntos mientras la página carga, y esos mismos puntos se despegan y forman la pantalla pedida: los paraderos en la portada, las butacas si la dirección es la de La Divine abierta, el marco de la foto en Sobre mí. Es una sola animación con un solo juego de puntos.
- **Lo que había antes no convenció a Juan.** Era un anillo con un porcentaje que podía ser de cualquier página, y después otra animación con otros puntos. No volver al anillo, al contador ni a dos animaciones pegadas.
- **Escribir el nombre es la barra de progreso.** Avanza con lo que va llegando, sin números. Un texto dice qué falta solo si pasan casi dos segundos.
- **Nunca hace esperar.** Con todo cargado dura unos dos segundos, y un clic, una tecla o bajar la página la cortan sin salto. Al recargar en la misma pestaña no se repite, y con movimiento reducido no sale.
- **El nombre completo y la frase están en la barra desde el primer instante.** Son lo único que no se mueve.

## Qué responde a la mano

| Pantalla | La figura | El fondo |
|---|---|---|
| VoyBus | los paraderos cercanos crecen y se ve entera la línea que pasa por ahí; las demás bajan. Al pedir, el aviso viaja por los paraderos hasta la micro | la estela de una lancha; un apretón, una gota |
| La Divine | un foco sigue la mano, la butaca elegida se hunde y la tela cerrada se mece | la tela se aparta |
| UFC | la lona cede. Al elegir una pelea, las otras de esos dos llevan un aro fino | los octágonos se cargan hacia la mano |
| Velo | las columnas se empujan y caen con peso; la curva vibra al soltar una perilla | cada pista sube de volumen |
| Rocas | las esquinas enfocan donde se toca y aparecen las muestras que mira la app: claras en una roca oscura, oscuras en una clara | los estratos se pliegan; un apretón, una falla |
| Algo más grande | los aros se llenan y se vacían | los anillos se corren hacia la mano |
| Sobre mí | se marca el año por el que pasa la mano; los otros bajan, pero no de 3:1 | las vueltas se abren |
| Visitas | la hoja cede bajo el pincel; un dibujo del muro se rehace trazo por trazo | un brochazo que se seca; un apretón, una gota |
| Contacto | los cuadros del QR se hunden, menos las tres esquinas. Se lee igual | la barra del lector sigue la mano |

- **Entra en cerca de 0,1 s y se va en 0,3 a 0,6 s.** Las ondas se abren a la misma rapidez en el fondo y en la figura, así son una sola cosa. La excepción es la barra de Contacto, que es una pasada y no una onda.
- **Lo que baja sigue siendo un dato.** Las semanas no bajan de 3:1. Las líneas y los paraderos de VoyBus sí, mientras la mano está encima: ahí la tarea es seguir una sola línea.
- **En celular el fondo no guarda el rastro del dedo:** la figura llena la pantalla y el dedo lo tapa. Quedan la onda y lo que se deforma al pasar.
- **Los controles usan lo mismo:** la trama del fondo por dentro del botón principal, una línea de puntos bajo los enlaces y un punto que recorre la lista de abajo.
- **No va:** nada sobre la foto, un cursor propio, ni una reacción que tape o atrase lo que ya se puede hacer.

## Celular y accesibilidad

- En celular la figura va arriba y los controles abajo, cerca del pulgar. Acostado, la figura va a un lado y los controles al otro.
- La cámara del teléfono no puede tapar nada: usa `--izq` y `--der`.
- El QR va oscuro sobre claro también en tema oscuro, porque muchos lectores no leen uno invertido.

## Lo que quedó fuera

El agujero negro, la red de fondo, la introducción de entonces y los juegos eran del sitio anterior y no calzaban con esta idea. **Los juegos siguen vivos en `juegos/`,** con sus direcciones de siempre, y cargan `assets/agujero.js`: no lo borres.

## Para agregar un proyecto

1. Busca qué objeto o lugar lo explica en 5 segundos y qué dato real es cada punto.
2. Saca del repo del proyecto sus colores, letra, textos y datos.
3. Escribe la historia en tres momentos: cómo parte, qué pasa y en qué termina.
4. Elige una sola cosa que la persona pueda hacer con sus manos, y que sea lo que hace el proyecto.
5. Piensa de qué líneas y piezas de la pantalla anterior nace la tuya, y en qué se convierten después.
6. Copia la forma de `voybus.js`, cumple el contrato de `escenas.md` y agrega sus colores y textos.
7. Escribe la hoja: qué problema resuelve, qué hizo Juan, cómo se usa, qué le falta, tecnologías y de dónde sale el dato.
