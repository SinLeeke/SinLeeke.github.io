# Prueba final de `rediseno` (commit a8528f1)

No se cambió código del sitio. Las cinco demos se pueden usar de principio a fin y las pruebas del portafolio pasan, pero hay cuatro fallas que las pruebas no ven (1 a 4). La primera conviene arreglarla antes de publicar.

## Lo que falla, de más grave a menos

### 1. VoyBus ofrece paraderos que la micro ya pasó
Si se abre VoyBus mientras la historia todavía corre (a los 4 s de llegar a la pantalla), la micro avanza y la lista «¿Dónde quieres bajar?» no se actualiza. Los 24 paraderos ofrecidos contestan «La 102 ya pasó por ahí». El paradero que viene elegido se sigue rechazando durante unos 24 s, en computador y celular. Abriendo a 1,5 s solo fallan los 3 primeros. Con la historia terminada funciona bien. Se ve en `9-fallas.jpg`.

**Causa:** `sitio/escenas/voybus.js:135`. Cuando la micro cambia de paradero se llama a `proxima()` (el teléfono del conductor) y no a `pasajero()` (la lista), que solo se rehace al detenerse.

**Propuesta:**
```js
if ((S.tprox += dt) > .28 && sigue() !== S.prox) { S.tprox = 0; proxima(); pasajero(); }
```
Ojo: rehace las opciones mientras la micro anda, aunque la lista esté desplegada. No probé cómo se ve eso en un teléfono real.

### 2. Las flechas del teclado se portan mal en «Sobre mí»
- → no hace nada al entrar: recorriendo con → desde el principio, uno queda pegado ahí y no llega a Visitas ni a Contacto.
- ↑ y ← a mitad de la sección saltan a Rocas en vez de subir.
- ↓ sí funciona.

**Causa:** `sitio/motor.js:222` usa `e.key.length > 7` para elegir las flechas verticales, pero `ArrowUp` mide 7, `ArrowDown` y `ArrowLeft` 9 y `ArrowRight` 10.

**Propuesta:** en esa línea, cambiar `e.key.length > 7` por `(e.key === 'ArrowUp' || e.key === 'ArrowDown')`.

### 3. El foco queda escondido bajo el menú fijo
Con Tab, en «Sobre mí» quedan tapados 5 de 34 enlaces en computador y 6 de 34 en celular. En celular pasa también con «Ver» y «Descargar» del CV de Desarrollo en Contacto. Se ve en `9-fallas.jpg`.

**Causa:** el navegador da por visible un enlace que está dentro de la pantalla, aunque encima tenga `#lista` o `#menu`.

**Propuesta**, al final de `sitio/estilo.css`:
```css
#sobre a, [data-enlaces] :is(a, button), [data-cv] a { scroll-margin-bottom: 6rem; }
```

### 4. En un proyecto abierto, «Volver» recibe el foco detrás de la hoja
Con la hoja abajo, al volver a «Volver» con el teclado no se ve nada. Pasa en los cinco proyectos y en los dos tamaños.

**Causa:** `#hoja` (z-index 2) sube por encima de `#volver` (z-index 1) y enfocar no mueve `#proyecto`.

**Propuesta**, en `sitio/motor.js` bajo `volver.onclick` (línea 208):
```js
caja.addEventListener('focusin', e => { if (!hoja.contains(e.target) && e.target.matches(':focus-visible')) caja.scrollTop = 0; });
```

Las cuatro propuestas las probé juntas en una copia fuera del repo: cada falla desaparece y siguen pasando `sitio` (43), `viaje` (16) y `escena` de las cuatro (14 cada una).

### 5. La prueba `juego ultima-vuelta` falla
- Siempre (3 de 3): «se traba», 50 a 67 ms por cuadro en el percentil 95.
- A ratos (1 de 3): además, la partida con el dedo no termina en 60 s.

No es algo que traiga esta rama: `juegos/` es igual al de `main`, y la portada nueva no enlaza los juegos. Lo más probable es que el tiempo por cuadro se deba a que la máquina no tiene tarjeta gráfica, pero no lo comprobé en una con tarjeta.

## Cosas menores (decides tú)
- **La Divine:** con una butaca reservada, al pasar a otra sigue el reloj «Tiempo para pagar» sin decir de cuál es. Si se reserva la segunda, la primera se suelta sin avisar.
- **UFC:** al subir la seguridad mínima, la ficha sigue mostrando una pelea que el filtro dejó fuera (52,5 % con filtro de 76 %).
- **UFC:** antes de elegir una pelea, la ficha vacía con barras grises parece que estuviera cargando.
- **Velo en celular:** «Voz hablada» sale cortado en el borde. La fila se desliza y se puede tocar.

## Pruebas
| Prueba | Resultado |
|---|---|
| `sitio`, `viaje`, `visitas`, `textos`, `contraste`, `seguridad`, `archivo`, `carga` | bien |
| `juego cuota-al-limite` | bien |
| `juego ultima-vuelta` | **falla** (punto 5) |
| `escena` velo, divine, ufc, rocas | 14 de 14 cada una |

## Uso a mano (390 y 1440)
- **VoyBus:** pedir, reconocer, atender, cambiar de línea, ida y vuelta, acercar, arrastrar y volver a la micro: bien, salvo el punto 1.
- **La Divine:** elegir, ver desde la butaca, mirar alrededor, reservar, soltar y elegir zona: bien.
- **UFC:** buscar, ver la pelea, pasar de una a otra, filtrar, ordenar y tocar un punto: bien.
- **Velo:** mover una banda, ajustes, cargar un audio generado, pausar, saltar y quitar: bien.
- **Rocas:** las cuatro fotografiadas y la colección vaciada: bien.

## Teclado y movimiento reducido
- Los cinco proyectos abren con Enter, el foco pasa a «Volver», y con Esc o con «Volver» regresa al botón desde donde se abrió.
- Los cuatro paneles del menú se abren y se cierran devolviendo el foco.
- La hoja se puede leer con AvPág y Fin.
- Las fallas de foco y flechas son los puntos 2, 3 y 4.
- Con movimiento reducido las ocho pantallas quedan quietas y terminadas, en claro y oscuro, en los dos tamaños.

## Carga (4G simulado, procesador 4 veces más lento, mediana de 5)
| Tamaño | Parte en | LCP | CLS |
|---|---|---|---|
| 390 × 844 | claro | 764 ms | 0 |
| 390 × 844 | oscuro (del sistema) | 756 ms | 0 |
| 390 × 844 | oscuro (guardado, sistema claro) | 768 ms | 0 |
| 1440 × 900 | claro | 788 ms | 0,005 |
| 1440 × 900 | oscuro (del sistema) | 784 ms | 0,005 |
| 1440 × 900 | oscuro (guardado, sistema claro) | 768 ms | 0,005 |

En oscuro no apareció ningún cuadro claro al partir (como máximo 2 % de píxeles claros, que son el texto y los puntos).

## Láminas
- `1`, `3`, `5`, `7`: las ocho pantallas de la portada en reposo.
- `2`, `4`, `6a`, `6b`, `8a`, `8b`: los cinco proyectos abiertos, la demo y la hoja.
- `9-fallas.jpg`: los puntos 1 y 3.

## Lo que no pude comprobar
- Teléfonos ni computadores reales: todo fue en Chromium, con el celular emulado y sin tarjeta gráfica. Nada en Safari ni Firefox.
- Lector de pantalla.
- Que el audio se oiga bien: el navegador estaba en silencio.
- Fluidez real (`fluidez.mjs` no estaba en la lista y sin tarjeta gráfica no dice mucho).
- Usar cada demo entera solo con teclado: revisé que se llega a los controles y que se ve el foco, no cada acción.
- El servidor real de Visitas: no se le envió nada. El envío se probó con el servidor falso.
