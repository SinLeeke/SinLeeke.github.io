# Encargo común de los dos juegos

Lee antes `propuestas/brief.md`: gusto, colores, letra y contrato técnico también valen aquí. Esto agrega lo propio de un juego.

## Para qué existe
Juan quiere que quien visite su portafolio juegue algo hecho por él y quiera repetir. Cada partida dura menos de un minuto. Un
desconocido tiene que entenderlo jugando, en 5 segundos y sin leer instrucciones: a lo más una frase corta en pantalla.

## Qué lo hace bueno
- Decisiones de verdad: jugar mejor tiene que notarse en el resultado, y ninguna jugada fija puede ganar siempre.
- Nada de azar escondido: si pierdes, viste por qué. Antes de cada consecuencia hay una señal que se puede leer.
- Cada acción responde en el mismo cuadro, con peso: la materia se estira, choca, se enciende y se enfría. Sin confeti ni sacudir la pantalla.
- El final dice qué tan cerca quedaste de tu récord, en una frase que cambia según lo que pasó. Repetir toma una sola acción.
- Se ve como parte del sitio: brasa, tinta, estrellas y Archivo. Nada de botones de arcade, corazones, monedas ni letra pixelada.

## Contrato
- Carpeta `propuestas/<id>/` con `index.html`, `reglas.js`, `balance.mjs`, `propuesta.md` y los JS o CSS que necesites. Hasta 80 KB.
- `reglas.js` es la simulación pura, sin DOM ni dibujo, con paso de tiempo fijo y semilla: la misma semilla con las mismas acciones da el
  mismo resultado en cualquier pantalla. Funciona como `<script>` y con `import` en Node, y deja todo en `globalThis.Reglas`.
- `balance.mjs` juega miles de partidas con `reglas.js` en Node, en menos de 20 segundos, imprime los números que pide tu encargo y
  termina con código 1 si alguno queda fuera de rango. Ajusta las reglas hasta que cumplan; no cambies los rangos.
- `window.Juego = { estado() }` devuelve `{ fase: 'inicio' | 'jugando' | 'fin', puntos, record, ... }` y lo que pida tu encargo.
- `?semilla=7` fija la semilla. El récord se guarda en `localStorage['jj-<id>']` y la página sigue bien si el almacenamiento falla.
- Con el dedo, jugar no desplaza la página, y fuera del tablero la página se desplaza normal. Usa Pointer Events.
- El juego se pausa si la pestaña se oculta o sale de pantalla, y sigue igual al volver.
- Con movimiento reducido se juega igual, pero sin chispas, estelas largas ni nada que se mueva mientras esperas.
- El resultado se anuncia a lectores de pantalla con `aria-live`.
- Va dentro de un iframe de 1100 x 860 y de 390 x 780: todo el juego se ve sin desplazarse.
- Sin sonido.

## Cómo comprobar
`node pruebas/propuesta.mjs <id>` revisa lo básico y `node pruebas/juego.mjs <id>` juega partidas completas con mouse, dedo y teclado, y deja
capturas en `propuestas/<id>/capturas/`. Míralas como si el juego fuera de otro: ¿se entiende qué hacer?, ¿se ve caro?, ¿dan ganas de otra?
Corrige y vuelve a mirar al menos dos veces. No edites nada fuera de tu carpeta.
