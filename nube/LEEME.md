# El guardado del cielo

Un Worker de Cloudflare con una base D1. Las tarjetas llegan pendientes y nadie las ve hasta que se aprueban en `/revisar`.
Probarlo entero en este computador, sin cuenta: `node pruebas/cielo.mjs`.

## Activarlo (una sola vez, dentro de `nube/`)

1. `npx wrangler login` (Juan autoriza en el navegador)
2. `npx wrangler d1 create cielo` y copiar el id a `wrangler.jsonc`; después `npx wrangler d1 execute cielo --remote --file esquema.sql`
3. `npx wrangler turnstile widget create cielo` con el dominio `sinleeke.github.io` y modo "managed": la llave pública va en `cielo/config.js`
4. `npx wrangler deploy`, y la dirección que entrega también va en `cielo/config.js`
5. `npx wrangler secret put ROBOT_SECRETA` (la secreta de Turnstile) y `npx wrangler secret put CLAVE` (la elige y la escribe Juan, 10 letras o más)
6. Quitar `hidden` de `<section id="firma">` en `index.html` y publicar `index.html assets juegos cielo`

Para revisar: `https://cielo.<cuenta>.workers.dev/revisar` desde el celular.

## Qué se guarda

Mensaje, nombre si lo escribió, dibujo, color y fecha. Nada de la IP ni del equipo. Lo rechazado se borra a los 7 días.
