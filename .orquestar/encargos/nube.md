# Trabajar en la nube

El sitio es estático, sin paso de build. Se parte siempre de la rama `rediseno`.

## Git
- `git fetch origin rediseno && git checkout -b claude/<tarea> origin/rediseno`.
- **Nunca** `main` ni `rediseno`: `main` se publica solo. Sin pull requests. Solo se sube tu rama `claude/<tarea>`.
- Haz commit y sube la rama seguido (cada parte que funcione), para no perder nada si la sesión se corta. Los commits terminan con `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- El repo es público: nada de datos personales, claves ni rutas de la máquina.

## Pruebas
1. En una carpeta fuera del repo: `npm init -y && npm i playwright-core zxing-wasm && npx playwright-core install --with-deps chromium`. Si la descarga está bloqueada, busca un Chromium ya instalado (`ls /opt/pw-browsers ~/.cache/ms-playwright; which chromium google-chrome`) o instálalo con `apt-get`, y pasa su ruta en `NAVEGADOR`.
2. `export PW=<esa carpeta> QR=<esa carpeta>`. Se corre desde la raíz: `node pruebas/sitio.mjs`, `node pruebas/escena.mjs <id>`, `node pruebas/visitas.mjs`, `node pruebas/archivo.mjs`, `node pruebas/seguridad.mjs`, `node pruebas/contraste.mjs`, `node pruebas/textos.mjs`, `node pruebas/reglas.mjs`, `node pruebas/fluidez.mjs`.
3. Antes de cambiar nada, corre `sitio.mjs` una vez: así sabes qué falla por la máquina y no por ti. Sin tarjeta gráfica, `fluidez.mjs` da números bajos: compáralos con los de antes de tu cambio, no con 60.
4. **Mira tus capturas** con la herramienta de leer imágenes. Una prueba que pasa no dice si se ve bien.

## Al terminar
Deja en `pruebas/entrega-<tarea>/` entre 2 y 4 láminas en JPG de menos de 400 KB cada una (varias capturas juntas), y un `LEEME.md` corto: qué hiciste, qué probaste con su resultado, y qué no quedó bien o no pudiste probar. Sin adornos: lo que falló se dice.
