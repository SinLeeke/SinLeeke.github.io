# Lo que hoy funciona (21-12-2026)

Medido sobre la versión publicada (`origin/main`, 5b5238e). Se prueba con `node pruebas/inventario.mjs`; al final debe dar lo mismo o más.

Resultado inicial: 63 de 64 puntos, 0 errores en la consola.

## General
- Intro de carga: sale una vez por sesión y se salta con tecla, toque o botón.
- "Saltar al contenido" con el primer Tab.
- Menú a Sobre mí, Proyectos, Experiencia y Habilidades; borde de la barra al bajar.
- Español e inglés en todo el sitio, también dentro de las demos. Queda guardado.

## Tema y fondo
- Agujero negro en vivo y red de estrellas (oscuro); mármol y agujero blanco (claro).
- Explosión al pasar a claro y absorción al pasar a oscuro. Dos cambios seguidos no lo traban. Queda guardado.
- Sin WebGL el sitio sigue en pie.

## Accesibilidad
- Panel con tamaño de texto (3), alto contraste, subrayar enlaces, más espacio, reducir movimiento y restablecer.
- Se cierra con Escape (devuelve el foco) o tocando afuera.
- Con movimiento reducido no hay intro, nada queda escondido y el tema cambia al instante.

## Las 5 demos
- UFC: la pelea arma el octágono, se cierra; Monte Carlo llega a 10.000 y se repite.
- Velo: dos capturas, ecualizador de 10 bandas que mueve el visualizador, barras y ondas, pausa.
- La Divine: sala 3D, vista desde cada asiento, elegir, bloquear, pagar, y se liberan si no pagas.
- Rocas: reconoce con confianza, cuota de 10 usos y cuenta que conserva el progreso.
- VoyBus: la parada llega al conductor, se marca atendida; mapa, líneas, oscuro y claro.

## Otros
- Clawd saluda, sigue el puntero, salta, se cansa y duerme.
- Marquesina de tecnologías, título líquido de la portada e iris de Experiencia.
- Los dos CV, correo, WhatsApp, GitHub y LinkedIn.
- A 390 px: menú, Escape, botón de tema fuera del menú y sin scroll horizontal en los dos temas e idiomas.

## Lo que ya fallaba
- La pestaña "Monte Carlo en vivo" no se alcanza con el teclado (las flechas no hacen nada).

## Carga antes de empezar
Mediana de 5 primeras visitas, `node pruebas/carga.mjs . 5`.

| | Celular 390 (4G lenta, CPU 4x más lenta) | Escritorio 1440 |
|---|---|---|
| LCP | 1.016 ms | 324 ms |
| Portada a la vista (después de la intro) | 4.195 ms | 2.700 ms |
| Carga completa | 4.339 ms | 553 ms |
| Bloqueo del hilo principal | 1.089 ms | 164 ms |
| Saltos de diseño (CLS) | 0,088 | 0,049 |
| Peso y peticiones | 766 KB, 24 | 766 KB, 24 |
