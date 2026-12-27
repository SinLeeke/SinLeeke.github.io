# Lo que se ve mal en la sala y es de la escena

Visto con el visor y la exportación de `.orquestar/teatro/web/` (la única que hay). "Butaca n" es el índice en `BUTACAS`; los ángulos son respecto de la vista inicial.

| Butaca y hacia dónde | Qué se ve | Qué pasa |
|---|---|---|
| todas, al escenario | el telón de fondo salía negro | en `lm_escenario` el foro quedó en cero: parece horneado por la cara de atrás (normales). El visor le pone una luz a mano (`relleno` en `sitio/teatro/visor.json`); con un horneado bueno hay que quitarla |
| todas, al escenario | el telón de boca salía casi negro | le tocó muy poca luz en el horneado. Mismo parche (`relleno`) |
| todas | grano de colores y cantos oscuros en muros, piso y piezas chicas | `lm_sala` y `lm_escenario` tienen islas de pocos píxeles. El visor lo disimula con cinco muestras |
| 130 (platea K1), al frente y abajo | líneas negras y doradas sueltas en el piso | geometría de los escalones |
| 0 y 21 (VIP), zoom 25° a las candilejas | las candilejas son cajas con aristas negras | les falta forma y reflector |
| 21 (VIP C5), 35° a la izquierda | el marco dorado es un tubo liso y el telón recogido son tiras planas | falta moldura, talla y volumen de tela |
| 130, 192, 372, al frente | medallones de palcos ovalados y lisos, paneles planos | falta relieve |
| 130 (platea K1), 180° | un canto ciego a muy corta distancia, con un medallón encima | el frente del anfiteatro queda muy cerca de la fila K y no tiene detalle por debajo |
| 329 (galería T1), 180° | pared lisa | el muro de atrás no tiene nada |
| 192 (anfi N10), 180° | las butacas de frente son terciopelo parejo, sin costuras ni diferencias entre asientos | la malla no trae ribetes ni variación |
| 130, 90° a la derecha o izquierda, y arriba | la cara de abajo de los balcones es yeso gris plano | falta cornisa o artesonado |
