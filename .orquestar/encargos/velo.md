# Escena Velo (`velo`)
Un cliente de Spotify para escritorio, con ecualizador de 10 bandas. **La página no trae ninguna canción** (Juan lo pidió así): no inventes música, títulos, artistas, letra ni avance. Suena solo lo que cargue quien visita.

Los puntos son el ecualizador: 40 columnas de 16 en computador y 32 de 20 en celular. Cada columna es una frecuencia, de grave a agudo, y cada punto son 1,5 dB. Con las bandas en cero, las columnas llegan justo a la mitad; si una banda sube, sus columnas crecen, y si baja, se achican. La altura sale de `respuesta(f, bandas)`, el mismo filtro del programa. Con una canción cargada y sonando, las columnas muestran lo que suena de verdad, con `mide()`.

Ya está hecho y no se toca: `velo-archivo.js` (revisa el archivo; `ACEPTA` para el input) y `velo-sonido.js` (`Sonido`: `carga(archivo)`, `quita()`, `toca()`, `para()`, `salta(s)`, `segundo()`, `dura`, `suena`, `propia`, `ecualiza(bandas, pre)`, `mide(fs, sale)`, `alTerminar`). Mira `sitio/img/velo-*.webp` para el diseño del programa; su letra es Figtree (`sitio/fuentes/figtree.woff2`).

## Portada (en silencio)
Las columnas ocupan todo el ancho, desde el pie. Ajusta tamaño y separación para que se vea lleno y parejo; los puntos apagados apenas se notan. Encima, la curva del ecualizador: una línea y 10 perillas, cada una con su frecuencia, a la altura de su banda. Una línea fina marca los 0 dB.
1. **Todo plano.** Las 10 perillas en fila y las columnas a la mitad. Estado `e.listo`.
2. **Suben los graves.** Las perillas viajan al ajuste de graves una tras otra, como si una mano pasara, y las columnas las siguen con un poco de retraso: crecen a la izquierda y bajan a la derecha. Estado `e.sube`.
3. **Pasa al ajuste Rock**, que deja una ola pareja por todo el ancho, y ahí se queda. Estado `e.ajuste` con `demo.a.rock` y al asentarse `e.fin`.
Las perillas **se arrastran ahí mismo, en la portada** (con `pointerdown` sobre el `.marco`, zona de toque de 44 px, sin bloquear el scroll vertical en celular: decide la dirección en los primeros 10 px y, si el arrastre es de una perilla, captúralo). Mientras arrastras, las columnas responden al instante y el estado dice `e.banda` con la frecuencia y los dB (`+4`, `-3`, `0`). Al soltar sigue un poco con el impulso y resiste al pasar de 12 dB. Que dé gusto moverlas es lo más importante de esta escena.

## Proyecto abierto
Las columnas crecen y ocupan el centro, con la curva y sus perillas encima, que se arrastran igual que en la portada. Con estos controles, en `.ve-panel`:
- `[data-ajuste=plano|graves|agudos|rock|voz]`: las perillas viajan a ese ajuste con resorte y el preamplificador acompaña. El que está puesto lleva `aria-pressed="true"`; al mover una banda a mano, ninguno.
- Diez `input type=range` con `data-banda="0"` a `"9"` (de -12 a 12, con nombre `demo.banda`), para teclado y lector de pantalla: pueden ir invisibles bajo las perillas del canvas, con el foco visible en la perilla.
- **La canción de la persona.** Un botón `[data-ve=tuya]` con `demo.tuya` que abre `<input type="file" id="ve-archivo" accept={ACEPTA} class="oculto">` (con `tabindex="-1"` y `aria-hidden`), y al lado, en `t5`, `demo.tuyaNota`. Al elegir: `dice('velo', 'no.abriendo')` y `await sonido.carga(archivo)`. Si falla, `dice('velo', 'no.' + error.clave)` y todo sigue como estaba (con la clave `otra` no digas nada). Si abre, suena enseguida, con el estado `e.suena`, y aparece `.ve-canta` (antes, `hidden`): botón redondo `[data-ve=suena]` con ícono de reproducir o pausa y su nombre accesible, el nombre de la canción en `.ve-titulo` (o `demo.sinTitulo` si viene vacío), `#ve-avance` (`input type=range` de 0 a `sonido.dura`, con el tiempo que va y el total; se arrastra y la canción salta al soltar) y `[data-ve=quitar]`, que hace `sonido.quita()` y deja todo como antes. El botón pasa a decir `demo.otra` y la nota pasa a `demo.tuyaSuena`. Vacía `input.value` después de cada elección.
- **El nombre va siempre con `textContent`, nunca con `innerHTML`: lo escribe un desconocido.** No agregues otra revisión del archivo ni leas sus etiquetas.
- El paso entre las dos formas de las columnas (ecualizador y sonido) es continuo, con resorte. En pausa vuelven a mostrar el ecualizador.
Al cerrar: `sonido.quita()`, silencio y nada corriendo.

## Colores
Claro: azul cobalto con puntos casi blancos y verde. Oscuro: casi negro y verde. Está en `colores.js`.

## La prueba
`node pruebas/escena.mjs velo`.
