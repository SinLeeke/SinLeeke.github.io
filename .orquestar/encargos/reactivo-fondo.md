# Fondo: la trama responde a la mano

Archivo tuyo: `sitio/trama.js`. Nada más, salvo tu prueba y tu entrega.

La base ya trae una reacción igual para todas las pantallas (los puntos crecen cerca de la mano y un apretón suelta un anillo). Sirve para ver que todo está conectado. Tu trabajo es que **cada pantalla responda con lo suyo**, con la misma calidad que los campos que ya tiene `CAMPOS`.

Mejor que sumar una mancha encima es **deformar el campo**: correr la fase, abrir un pliegue, inclinar una capa. Así la mano mueve el mar que ya estaba y no pone un círculo encima. Puntos de partida, que puedes mejorar:

| Pantalla | La mano al pasar | Un apretón |
|---|---|---|
| voybus | la estela de una lancha: se abre en V detrás del movimiento y el oleaje la borra | una gota: anillos que se deforman con las olas |
| divine | la tela se aparta y los pliegues se juntan a los lados | un tirón que baja por el telón |
| ufc | los octágonos se cargan hacia ese lado | un octágono que se abre desde ahí |
| velo | las pistas suben de volumen donde está la mano | un golpe de bombo que cruza las pistas |
| rocas | los estratos se pliegan alrededor, como en un corte de cerro | una falla: las capas se corren a cada lado y vuelven |
| algo | los anillos del punto grande se corren hacia la mano | un segundo anillo que se encuentra con los del centro |
| sobre | las vueltas cuadradas se abren desde ahí | una vuelta más |
| visitas | un brochazo: queda pintado por donde pasó y se seca en unos dos segundos | una gota de pintura que se extiende |
| contacto | la barra del lector se acerca a la altura de la mano y la sigue | una pasada rápida del lector |

- La estela y el brochazo necesitan memoria: un arreglo chico y fijo con las últimas posiciones basta. Nada de crear objetos por cuadro.
- Al viajar entre pantallas las dos reacciones se mezclan igual que los campos (`e`).
- El texto se lee igual que hoy: `tapa()` sigue mandando y la reacción respeta el mismo tope de tamaño. Mide el contraste en el peor cuadro.
- Dentro de las figuras la trama sigue sin meterse.
- Con la mano quieta sobre la página, la deformación se queda quieta también; solo sigue el movimiento propio del campo.
- El fondo se dibuja a 30 cuadros y sube mientras la mano se mueve. En un celular lento tiene que bajar solo antes que trabar la figura: mide y decide.
