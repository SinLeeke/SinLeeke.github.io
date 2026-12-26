# Portafolio

Portafolio de Juan José Gómez Vergara, estudiante de Ingeniería en Computación e Informática en la UCN.

En línea: https://sinleeke.github.io

Página estática, sin instalación ni compilación:

- `index.html` es la portada: siete escenas en un canvas que avanzan al bajar, minijuegos, experiencia, habilidades y libro de visitas. Su código está en `assets/portada/`, sin librerías.
- `demos.html` tiene las demos de los cinco proyectos. Usa GSAP, Lenis y three.js desde CDN.
- `juegos/` tiene Última vuelta y Cuota al límite.

El idioma se guarda en el navegador y lo comparten las tres partes. En la portada, el español está en el HTML y el inglés en `data-en`; en el código, los dos van juntos en `idi('español', 'inglés')`, o en `di(elemento, 'español', 'inglés')` cuando se escribe en la página. El botón los cambia sin recargar (`assets/portada/idioma.js`).

## Libro de visitas

Cada saludo es un issue de este repo. Quien firma llega a GitHub con la tarjeta escrita y la envía. Aparece en la página cuando el issue tiene la etiqueta `visita`; para quitarlo, se saca la etiqueta.

## Créditos

Las fotos de rocas son de Wikimedia Commons (créditos al pie de cada página). Clawd, el de foreman y los juegos, es la mascota de Claude Code, de Anthropic.
