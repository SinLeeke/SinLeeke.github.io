# El fondo responde a la mano

Archivos: `sitio/trama.js` y `pruebas/reactivo-fondo.mjs`. No cambié textos, colores ni otros archivos.

La mano ya no pone un círculo encima: deforma el campo que estaba en cada pantalla. Sin mano, el dibujo es el mismo de antes.

| Pantalla | La mano al pasar | Un apretón |
|---|---|---|
| VoyBus | la estela de una lancha: dos crestas en V y agua lisa entre ellas. Si va lento, no hay estela | anillos de una gota, que las olas adelantan o atrasan |
| La Divine | la tela se aparta y los pliegues se juntan a los lados, más hacia abajo porque cuelga | un tirón que baja |
| UFC | los octágonos se cargan hacia ese lado | un octágono que se abre desde ahí |
| Velo | cada pista sube de volumen cerca de la mano | un golpe que cruza las pistas |
| Rocas | los estratos se pliegan sobre la mano | una falla: las capas se corren a cada lado y vuelven |
| Algo más grande | los anillos se corren hacia la mano | otros anillos, que se suman a los del centro |
| Sobre mí | las vueltas cuadradas se abren ahí | una vuelta más alrededor de la foto, nunca encima |
| Visitas | un brochazo que se seca en 2,1 s | una gota que se extiende |
| Contacto | la barra del lector va a la altura de la mano y la sigue | una pasada rápida |

## Láminas
Ocho momentos por pantalla, en dos filas: sin mano, entrando, llegando, quieta, apretando, soltando, yéndose y al final. Son recortes de la zona donde se ve la trama.
1. y 2. Computador, claro. 3. Computador, oscuro. 4. Celular, claro y oscuro.

## Lo que descarté
- La mancha que crecía bajo la mano: era igual en todas las pantallas y no significaba nada.
- Estela con cualquier movimiento: con la mano lenta parecía ruido.
- Mover los puntos de lugar: solo cambian de tamaño, como en el resto de la trama.

## Pruebas
- `reactivo-fondo.mjs`: pasa. En computador revisa las nueve pantallas, en claro y en oscuro: responde al pasar y al apretar, vuelve exacto (0 px distintos en el mismo instante) y en reposo la figura no pide cuadros. Con el dedo revisa solo VoyBus. Con movimiento reducido no cambia nada.
- `textos`, `contraste`, `seguridad` y `filos`: pasan.
- Contraste del texto suave sobre un punto, sin contar que bajo el texto la trama casi desaparece: el peor es 5,9 en claro y 6,8 en oscuro. Se pide 4,5.
- `sitio.mjs`: 11 de 45 con fallas; la base, 9 de 45. Repetí solas en las dos versiones las de teclado, QR y "VoyBus abierto": teclado pasa en ambas y las otras fallan en ambas. "Tocar un paradero" e "ida y vuelta" ya fallaban en la base.
- `viaje.mjs`: computador, 3 de 10 con fallas. Solas, "salto lejano" y "con las historias" fallan también en la base (la segunda la cortó mi límite de tiempo en las dos, así que no dice nada), y "oscuro: sin saltos" pasa en las dos. Celular, 5 de 7 con fallas en las dos, corriendo a la vez.
- `visitas.mjs`: 11 de 18 con fallas; la base, 10 de 18, corriendo a la vez. Las que cambian entre una y otra son "se ve en computador oscuro" y "muro con dibujos en computador" (solo en la nueva) y "celular: todo a la vista" (solo en la base). No las repetí solas: hay que correrlas en un computador con tarjeta de video.

## Fluidez
Sin tarjeta gráfica. Cuadros por segundo, corridas alternadas base y nueva, dos de cada una:

| | Base | Nueva |
|---|---|---|
| celular 4x · la historia | 17, 16 | 17, 17 |
| celular 4x · abrir | 10, 9 | 9, 8 |
| celular 4x · la micro andando | 10, 10 | 17, 17 |
| celular 4x · cerrar | 9, 9 | 10, 11 |
| celular 4x · pasar a Contacto | 9, 9 | 9, 10 |
| computador · la historia | 53, 52 | 51, 51 |
| computador · abrir | 47, 43 | 45, 48 |
| computador · la micro andando | 51, 45 | 56, 51 |
| computador · cerrar | 33, 26 | 39, 25 |
| computador · pasar a Contacto | 49, 47 | 47, 45 |

En dos corridas anteriores, sin alternar, la nueva dio menos que la base en casi todo (la historia en computador: 50 y 49 contra 53 y 54). Al alternarlas la diferencia baja a 1 o 2 cuadros, y dibujar el fondo sin mano cuesta lo mismo en las dos (0,9 a 2 ms en computador). No puedo descartar una diferencia chica.

Con la mano encima, dibujar el fondo cuesta hasta 2,1 ms en computador y 4,7 ms en celular 4x (VoyBus, por la estela; en la base eran 2,9). El fondo sube de 30 cuadros solo si dibujarlo toma menos de 7 ms y la página va a más de 40 por segundo. Moviendo la mano sin parar: celular 4x, 16 y 13 contra 14 y 9 de la base; computador, 48 y 50 contra 51 y 50.

## Lo que falta o no quedó del todo
- **En celular se nota poco.** La figura ocupa casi toda la pantalla y la trama asoma en los bordes. Donde más se ve es en el mar de VoyBus.
- En Visitas el brochazo se ve alrededor de la hoja y de los controles, que es donde hay fondo libre.
- En un salto directo entre VoyBus y Visitas, durante ese segundo manda el rastro de la pantalla que se va.
- No probé en un teléfono real, ni en Safari o Firefox.
- La revisión con `review-animations` la hice yo mismo sobre la diferencia: corregí el rastro, que quedaba congelado mientras había un proyecto abierto.

## Para quien mantiene las pruebas
Varias pruebas esperan las nueve escenas con `waitForFunction(() => import(...).then(...))`. Con el `playwright-core` que instalé, esa espera parece terminar antes de tiempo: en mi prueba las historias seguían corriendo, y se arregló al preguntar con `evaluate` en un ciclo. Puede explicar parte de las fallas de `viaje` y `visitas` ("en reposo no dibuja", "calza al partir"). No toqué esas pruebas.
