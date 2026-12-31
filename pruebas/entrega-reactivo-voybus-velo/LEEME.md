# VoyBus y Velo responden a la mano

Rama `claude/reactivo-voybus-velo`, desde `claude/reactivo-base`. Archivos tocados: `voybus.js`, `velo.js`, las reglas `.tel li` de `estilo.css` y la prueba nueva. `voybus-mapa.js` y `velo.css` no hicieron falta. Ningún texto cambió.

## Qué responde y qué significa

**VoyBus**
- **Los paraderos cercanos crecen** (hasta 1,6 veces) y **la línea que pasa por el más cercano se ve completa**, encima de las demás, que bajan. Significa: esto es un paradero y por aquí anda su micro. Si pasan varias, gana la que ya se veía y después la de la micro. Una mano que cruza rápido no prende líneas.
- **El aviso viaja.** Al pedir, los paraderos se encienden en orden hasta la micro, la placa crece un poco y sale una onda. El pedido queda hecho al instante; una segunda parada lanza su propio aviso sin cortar el primero. También pasa en la historia de la portada, que dura lo mismo.
- **El teléfono:** al cambiar el estado, la etiqueta llega 14 % más grande y se asienta en 0,3 s, mientras cambia su color.
- Con el proyecto abierto, el mouse o el foco del teclado sobre el botón de una línea muestra su recorrido antes de elegirla.

**Velo**
- **Las columnas se empujan** al pasar la mano y caen con peso; el punto más alto baja más lento, como en un medidor. Las bandas no cambian. Con una canción sonando no se empujan: ahí solo muestran lo que suena.
- **La curva es una cuerda** sujeta en las perillas: al soltar una vibra unos 4 px y se apaga. `lineas()` entrega lo mismo que se ve.

En celular vale con el dedo abajo y con la onda al tocar.

## Láminas
1. La línea bajo la mano, en claro y oscuro.
2. El aviso desde el pedido hasta la micro.
3. Las columnas de Velo, en claro y oscuro.
4. Las dos pantallas en celular.

La vibración de la cuerda y el teléfono los miré cuadro a cuadro, pero no están en las láminas.

## Lo que descarté
- Que las columnas queden arriba con la mano quieta: mostrarían un nivel falso.
- Que se empujen mientras se mueve una perilla o justo al soltarla: tapaban el valor.
- Correr los paraderos de lugar: un paradero no se mueve.
- Prender ida y vuelta juntas: cada paradero es de un sentido.
- Vibración al usar teclado o un ajuste: solo al soltar con la mano.

## Pruebas
| Prueba | Resultado |
|---|---|
| `reactivo-voybus-velo.mjs` (nueva) | 9 de 9 |
| `escena.mjs velo` | 14 de 14. En una ronda, con otra prueba corriendo a la vez, falló una; sola pasa |
| `archivo`, `textos`, `contraste`, `seguridad` | bien |
| `viaje.mjs` | 16 de 17. Falla `UFC->Velo sin cuadro brusco`, igual que en la base (+13,7 en la base, +12,5 aquí). Otras tres fallaron en rondas con más cosas corriendo y pasan solas |
| `sitio.mjs` tal como está | 12 de 45 con fallas; la base da 10. Diez son las mismas o el QR. La de "las 13 líneas" era un error mío, ya corregido. No volví a correrla sin modificar después de ese arreglo |
| `sitio.mjs` esperando a que termine la carga | 45 de 45 en una ronda y 44 de 45 en la última. La que falló, "la micro andando", es intermitente: sola pasó 3 de 3 aquí y falló 2 de 3 en la base |

**Error en la base, fuera de mis archivos:** la pantalla de carga tapa la página cerca de un segundo y `sitio.mjs` hace clic antes. Propongo agregar en `pruebas/sitio.mjs`, después de `p.goto(...)`: `await p.waitForFunction(() => !document.documentElement.classList.contains('cargando'));`. No cambié la prueba: lo comprobé en una copia fuera del repo.

## Fluidez
Cuadros por segundo, sin tarjeta gráfica, corriendo sola. Base: tres medidas. Con el cambio: las dos primeras son de una versión anterior, las tres últimas incluyen la copia de las líneas.

| | Base | Con el cambio |
|---|---|---|
| Computador · historia | 52, 53, 49 | 54, 54, 51, 51, 53 |
| Computador · abrir | 48, 50, 48 | 51, 48, 44, 48, 49 |
| Computador · la micro andando | 54, 53, 49 | 53, 49, 47, 44, 51 |
| Computador · cerrar | 39, 38, 28 | 41, 38, 38, 36, 39 |
| Computador · pasar a Contacto | 48, 48, 48 | 49, 45, 46, 46, 48 |
| Celular 4x · historia | 17, 17, 15 | 17, 17, 16, 16, 17 |
| Celular 4x · abrir | 10, 10, 6 | 10, 10, 7, 8, 8 |
| Celular 4x · la micro andando | 10, 10, 16 | 10, 10, 15, 11, 9 |
| Celular 4x · cerrar | 9, 9, 11 | 8, 9, 10, 9, 7 |
| Celular 4x · pasar a Contacto | 11, 9, 10 | 9, 10, 9, 7, 7 |

Queda en el rango de la base, con mucha variación entre medidas. En celular, abrir, cerrar y pasar a Contacto salieron algo más bajos en las últimas; con esta máquina no puedo separar eso del ruido. Conviene mirarlo en un teléfono.

- Bajar y subir con el mouse sobre el mapa: 34 a 41 en la base, 34 a 38 ahora.
- Pasear la mano por el mapa: 59 en la base, donde la figura no se dibujaba, y 48 a 50 ahora. Era 34 antes de guardar las líneas quietas en una copia.
- Con la mano quieta no se piden cuadros.

## Lo que falta o no pude comprobar
- No lo probé en un teléfono real, ni en Safari o Firefox.
- La vibración de la cuerda es muy discreta. Si se quiere más, es el `6` de `cuerda.vel` en `velo.js`.
- Donde pasan muchas líneas juntas, mover la mano cambia la línea encendida varias veces seguidas. Cruza suave, pero es lo primero que miraría si molesta.

## Skills
Leí `apple-design`, `find-animation-opportunities`, `animation-performance` y `review-animations`. Las tres últimas ya no están en el repositorio de Emil; usé las copias instaladas en el entorno. `choreograph` y `gestures` no las leí: me guié por las reglas del encargo.
