# Encargo común de las propuestas

Sitio: el portafolio de Juan José Gómez, estudiante de Ingeniería en Computación en Antofagasta, Chile. Lo abre gente que
contrata y otros desarrolladores. Hoy se mira y se olvida: cada propuesta tiene que hacer que alguien se quede y lo recuerde.
Míralo antes de diseñar: capturas en `propuestas/base/`, código en `index.html` (no lo edites).

## El mundo del sitio (esto no se cambia)
- Un agujero negro estilo Gargantúa en vivo (WebGL, `index.html` 1692-1821) sobre una red de estrellas unidas por líneas (1401-1689).
  En tema claro es un agujero blanco sobre mármol con tinta roja.
- Letra: Archivo variable (Google Fonts, `wdth` 62-125, `wght` 400-900). Títulos en peso 900 y ancho 122-125 %, muy apretados.
  Es la única familia.
- Colores oscuro: fondo #0A0708, superficie #160E11, texto #F3F0EC, texto suave #D3C9CB, línea #3A2229, acento #FF4A52, botón #D81B24.
- Colores claro: fondo #F6F2F1, superficie #FFFDFC, texto #17191C, texto suave #3A3236, línea #DDC9CB, acento y botón #B8141C.
- Brasa del agujero, de frío a caliente: #4D030A, #EB1F1A, #FF7529, #FFD494, #FFF7ED. Es la luz del sitio: úsala para lo que está vivo.
- Curva: cubic-bezier(.23,1,.32,1). Radios de 6 y 10 px. Botones de 44 px de alto o más.

## Gusto del cliente
- Rechaza lo que "se ve muy IA" y lo que parece transición de PowerPoint: nada de girar, inclinar o sacudir tarjetas como láminas.
  Lo que se mueve es la materia o la luz.
- Prefiere ambición a prudencia, pero que se entienda sin explicación.
- Evita: etiquetas chicas en mayúsculas sobre los títulos, datos unidos con puntos medios, brillos morados, vidrio esmerilado,
  emojis, sombras grises iguales en todo y texto de relleno.

## Contrato técnico
- Entrega `propuestas/<id>/index.html`, que abre solo (CSS y JS dentro o en la misma carpeta) y se muestra dentro de un iframe.
- Sin librerías ni recursos externos, salvo Archivo desde Google Fonts. Canvas 2D o WebGL a mano. Hasta 80 KB de código propio.
- Parámetros de URL: `?theme=dark|light&lang=es|en&motion=reduce`. También escucha `postMessage({theme, lang, motion})` y cambia en vivo.
  Aplícalos como `data-theme`, `data-lang` y `data-motion` en `<html>`.
- Funciona con mouse, dedo y teclado, de 360 a 1600 px de ancho, sin scroll horizontal. Foco visible. Textos en ES y EN.
- Con movimiento reducido (parámetro o `prefers-reduced-motion`) no hay animación continua y el resultado se ve completo y quieto.
- Se detiene fuera de pantalla y con la pestaña oculta. `devicePixelRatio` con tope 2. Tiene que ir fluido en un celular modesto.
- Sin errores en la consola. Si no hay WebGL, muestra algo digno.
- Español de Chile neutro, de tú, frases cortas y directas. Inglés natural.

## Además del código
`propuestas/<id>/propuesta.md`, hasta 12 líneas y en palabras simples: la idea, por qué solo calza en este sitio, qué pasa con
mouse, dedo y teclado, qué necesitas de Juan para la versión final, y qué es lo más débil de tu propuesta.

## Cómo comprobar
`node pruebas/propuesta.mjs <id>` abre la propuesta en 1440 y 390 px, en los dos temas, en ES y EN y con movimiento reducido. Falla si
hay errores, scroll horizontal o la pantalla queda vacía, y deja capturas en `propuestas/<id>/capturas/`. Míralas y critica tu trabajo
como si fuera de otro: corrige al menos una vez antes de cerrar. Si tu entorno no deja abrir el navegador, dilo; Foreman corre la
misma prueba al final.
