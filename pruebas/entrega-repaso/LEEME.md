# Entrega: repaso final

Todo está en `claude/repaso`. Cambian los `.css` de `sitio/`, `sitio/textos.js`, `sitio/datos/generar-rocas.py`, `pruebas/textos.mjs` y `pruebas/juego.mjs`. No se tocó ningún `.js` del motor ni de las escenas.

Láminas: 1 acostado (844×390), 2 angosto (320×640), 3 bajo (1280×620), 4 letra A++ en celular (390×844 y 320×640). En las tres primeras: VoyBus, La Divine, UFC, Velo, Rocas, Visitas y Contacto.

## 1. Teléfono acostado y pantallas bajas
- **844×390:** figura a un lado y controles al otro en VoyBus, La Divine, UFC y Rocas. Ningún panel se desplaza por dentro y el aviso de logro de Rocas queda dentro del visor.
- Con un proyecto abierto acostado **se esconde el menú de arriba** y la hoja asoma menos. El menú vuelve al tocar Volver.
- **Velo acostado es la excepción:** las bandas cruzan toda la pantalla, así que los controles van en una franja abajo. Con una canción cargada la franja tapa el borde inferior de las bandas.
- **UFC acostado:** Volver queda muy pegado a la jaula.
- **Visitas acostado:** la hoja a la izquierda, los colores a la derecha y el título más abajo.
- **1280×620:** los paneles caben enteros. La hoja asoma menos.
- **320×640:** en UFC la fila de buscar y ordenar, y en Velo la de ajustes, se deslizan de lado (ya era así): a primera vista se ven cortadas. En VoyBus, después de arrastrar el mapa, el botón para volver a la micro puede quedar sobre el teléfono del conductor (no lo medí).
- La paleta de Visitas sigue con casillas de menos de 44 px (se usa arrastrando).
- No revisé teléfonos acostados de menos de 768 px de ancho (por ejemplo 667×375): usan el diseño de celular en vertical.

## 2. Letra grande en celular
Las cinco demos se usan completas, pero **el panel se desliza por dentro** y la hoja casi no asoma. A 320×640 con A++ la figura queda chica y en VoyBus y UFC hay que deslizar bastante.
Acostado con A++ se puede usar, peor: VoyBus queda apretado (las líneas y el formulario se deslizan) y en Velo los controles tapan parte de las bandas.

Arreglado de paso: al abrir un proyecto cambiaba el alto del menú y el dibujo quedaba corrido (hasta 168 px). Y UFC lanzaba un error de `arc` con radio negativo.

## 3. Carga (`node pruebas/carga.mjs`, servidor local, mediana de 5)
| | Celular 390, 4G lenta, CPU 4× | Escritorio 1440 |
|---|---|---|
| LCP | 680 ms | 68 ms |
| CLS | 0 | 0 |
| Peso | 575 KB | 629 KB |

Cumple. Son números de emulación, no de la página publicada.

## 4. Juegos, CV, enlaces e inglés
- **Juegos** (`juegos/cuota-al-limite/`, `juegos/ultima-vuelta/`): los dos parten y se juegan con mouse, dedo y teclado. `juego.mjs cuota-al-limite` pasa. `juego.mjs ultima-vuelta` falla solo por fluidez (p95 33 a 50 ms), sin tarjeta gráfica. En Última vuelta a 1440 la consola avisa `GPU stall due to ReadPixels`, del navegador sin tarjeta.
- **CV:** los dos responden, son PDF de una página.
- **Enlaces:** 10 responden. **No pude comprobar** WhatsApp, LinkedIn ni OpenStreetMap: la red de esta sesión no los permite.
- **Inglés:** en las cinco demos, Visitas y Contacto no queda texto de la interfaz en español (quedan nombres de calles y de la obra). Vuelve al español sin errores.
- `pruebas/juegos-portada.mjs` es de la sección Juegos de la portada anterior y no la corrí.

## 5. Textos
`textos.mjs` pasa (426 textos). Las 24 claves que marcaba sí se usaban. Solo sobraba `cerrar`, borrado en los dos idiomas. No agregué ni cambié textos.

## 6. Rocas
Corregido el guion (`y/H`). **No regeneré `rocas.js`:** en el repo faltan las fotos de basalto y obsidiana. Además el guion escribe `rocas.json`, y el paso que lo convierte en `rocas.js` no está. La escena recupera las filas desde las `x`, así que se ve igual.

## Pruebas
| Prueba | Resultado |
|---|---|
| `sitio.mjs` | 42 de 42 |
| `escena.mjs` divine, ufc, velo, rocas | 14 de 14 cada una |
| `visitas.mjs` | 17 de 17 (servidor de pruebas) |
| `contraste.mjs` | 237 pares, todos cumplen |
| `archivo.mjs`, `seguridad.mjs`, `textos.mjs` | bien |
| `viaje.mjs` | 4 de 14 fallan, igual que en `rediseno` sin estos cambios (mismos números) |
| `fluidez.mjs` | computador bien; celular 4× falla, igual que en `rediseno` |

Todo en Chromium sin tarjeta gráfica. No probé en un teléfono real, Safari, Firefox ni lector de pantalla.

## Para quien toca los `.js`
1. **`motor.js`, `mide()`:** no vuelve a alinear el scroll con un proyecto abierto. Al final de la función:
   ```js
   if (M.abierta) scrollTo({ top: M.secciones.find(s => s.id === M.abierta).tope, behavior: 'instant' });
   ```
2. **`velo.js`, `mideAbierto()`,** para que las bandas no queden bajo los controles con el teléfono acostado (propuesta sin probar):
   ```js
   const bajo = !cel && M.alto <= 500;
   const top1 = cel ? 64 : bajo ? 64 : Math.max(120, (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab')) || 72) + 52);
   const hojaAsoma = cel ? 128 : bajo ? 24 : 144;
   // y el alto mínimo: Math.max(bajo ? 100 : 136, bot1 - top1 - 28)
   ```
3. **`ufc.js`, `divine.js`, `rocas.js`, `velo.js`:** suponen que la hoja asoma `8.5rem` (144 px en Velo). En pantallas bajas ahora asoma menos; leer `-parseFloat(getComputedStyle(document.querySelector('#hoja')).marginTop)` dejaría las figuras más grandes.
