# El muro de la obra

- **La idea**: un libro de visitas armado como un muro de ladrillos de distinto ancho que se levanta hilada por hilada. Cada visita deja un mensaje corto en Archivo pesada y ancha, un pixel art 12×12 con seis colores del sitio, o ambos.
- **Por qué solo calza aquí**: reutiliza a Clawd con su casco, sprite, paleta y física de Foreman; camina por el nivel arquitectónico superior, recibe tu tarjeta y la clava a martillazos con polvo y chispas de la brasa del agujero negro, sin caja de juego pegada encima ni en oscuro ni en claro.
- **Mouse, dedo y teclado**: con mouse o pulgar se dibuja sin arrastrar la página (`touch-action: none`), con goma, deshacer y borrar; tocar a Clawd lo despierta o lo hace saludar; con teclado se recorren los ladrillos con flechas y se dibuja en la grilla con flechas, espacio y teclas 1–6.
- **Datos y moderación**: guarda solo en memoria en JSON menor a 4 KB; `leerTarjetas()` y `crearTarjeta(datos)` viven aparte en `datos.js`. Al enviar, el autor ve su ladrillo puesto con aviso claro de que los demás lo verán cuando Juan lo apruebe.
- **Qué necesito de Juan**: elegir el backend ligero (Cloudflare Worker/KV, Supabase o API propia) y cómo quiere aprobar tarjetas (panel simple o notificación por correo/Telegram) para conectar `datos.js` sin tocar la vista.
- **Lo más débil**: sin servidor real, al recargar se pierden las tarjetas nuevas; además, si llegan cientos de visitas en el futuro, hará falta paginar las hiladas antiguas para no alargar demasiado el muro.
