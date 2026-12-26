# Escena Velo (`velo`)
Un cliente de Spotify para escritorio. Los puntos son un visualizador: cada columna una frecuencia de grave a agudo, cada punto un escalón de volumen. `velo-sonido.js` ya está hecho y no se toca: `nivel(f, s)` dice cuánto suena una frecuencia en el segundo `s` (0 a 1, 40 dB de punta a punta) sin encender el audio, `respuesta(f, bandas)` da los dB que agrega el ecualizador, y `Sonido` reproduce la canción de verdad (`toca`, `para`, `salta`, `ecualiza`, `segundo`, `mide`, `alTerminar`). Mira `sitio/img/velo-*.webp` para el diseño del programa; letra Figtree (`sitio/fuentes/figtree.woff2`), carátula `sitio/img/velo-atlas.webp`.

## Portada (sin sonido)
Las columnas ocupan todo el ancho, desde el pie. Ajusta tamaño y separación para que se vea lleno y parejo; los escalones apagados apenas se notan.
1. Los puntos se ordenan en reposo, con las 10 bandas del ecualizador encima como una curva plana: una línea y 10 perillas, cada una con su frecuencia. Estado `e.listo`.
2. **Suena** desde el segundo 108: las columnas suben y bajan de verdad con `nivel()`, con ataque rápido y caída lenta. Arriba a la derecha, en `.ve-verso` (ya está en el HTML), el verso que va sonando, grande, en Figtree. En celular, solo si cabe sin apretar. Estado `e.suena`.
3. **Las perillas se mueven** hacia el ajuste de graves, una tras otra como si una mano pasara, y las columnas responden: crecen a la izquierda y bajan a la derecha. Estado `e.sube`.
4. Se calma y queda en un cuadro lindo y lleno, en reposo. Estado `e.fin`.
Las perillas **se arrastran ahí mismo, en la portada** (con `pointerdown` sobre el `.marco`, zona de toque de 44 px, sin bloquear el scroll vertical en celular: decide la dirección en los primeros 10 px y, si el arrastre es de una perilla, captúralo). Mientras arrastras, las columnas responden al instante y el estado dice `e.banda` con la frecuencia y los dB (`+4`, `-3`, `0`). Al soltar sigue un poco con el impulso y resiste al pasar de 12 dB.

## Proyecto abierto
La pantalla "Ahora suena" del programa hecha con los puntos: las columnas crecen y ocupan el centro, con la curva y sus perillas encima. Con estos controles, en `.ve-panel`:
- `[data-ve=suena]`, botón redondo grande con ícono de reproducir o pausa y su nombre accesible; al lado carátula, título, artista y álbum. Suena de verdad y las columnas salen de `Sonido.mide()`, con la misma escala que en la portada.
- `#ve-avance`, un `input type=range` de 0 a 261 con el tiempo que va y el total a los lados; se arrastra y la canción salta al soltar.
- `.ve-letra`: los versos, con el actual marcado con `aria-current="true"`, centrado y grande, los demás apagados; tocar uno salta a ese segundo. Entre estrofas queda marcado el último.
- Diez `input type=range` con `data-banda="0"` a `"9"` (de -12 a 12, con nombre `demo.banda`), para teclado y lector de pantalla: pueden ir invisibles bajo las perillas del canvas, con el foco visible en la perilla.
- `[data-ajuste=plano|graves|agudos|rock|voz]`: las perillas viajan a ese ajuste con resorte y el preamplificador acompaña.
- La nota `demo.ficticia`.
Al cerrar se calla y no queda nada corriendo. Si el navegador no deja sonar, sigue en silencio con `nivel()`.
