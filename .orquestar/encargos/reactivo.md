# La página responde a la mano: lo común a los seis encargos

Pedido de Juan (30-12-2026): la página ya le gusta. Quiere sumarle "reacciones, elementos reactivos de fondo o cualquier detalle que se vea igual de prolijo y siga la misma estética".

**La idea, una sola:** el material de cada pantalla responde a quien lo toca, y responde como lo haría esa cosa de verdad. El mar hace estela, la tela se aparta, los estratos se pliegan, el foco del teatro sigue la mano. No es un efecto puesto encima: es lo mismo que ya está en pantalla, que ahora se siente vivo.

Lee antes, enteros: `AGENTS.md`, `docs/diseno.md`, `docs/mover.md`, `.orquestar/escenas.md` (sobre todo "La mano"), `.orquestar/encargos/nube.md` y `sitio/mano.js`. Después tu encargo y tus archivos.

## Git
- Se parte de `claude/reactivo-base`, no de `rediseno`: `git fetch origin claude/reactivo-base && git checkout -b claude/reactivo-<tarea> origin/claude/reactivo-base`. Si tu rama ya existe en origin, sigue desde ella.
- Solo subes tu rama. Nunca `main` ni `rediseno`, sin pull requests. Sube cada parte que funcione. En los commits firma con el modelo que eres.
- Seis agentes trabajan a la vez, cada uno en su rama. **Toca solo los archivos de tu encargo.** `sitio/motor.js`, `sitio/mano.js`, `sitio/viaje.js`, `sitio/textos.js`, `sitio/colores.js` y los datos no se tocan. Si encuentras un error ahí, descríbelo en tu informe con la línea y el arreglo que propones.

## Skills de diseño
Son de Juan y no están en el repo. Bájalas fuera de él: `git clone --depth 1 https://github.com/emilkowalski/skills <carpeta temporal>`. Lee el `SKILL.md` de cada una cuando toque; son guías, no hay nada que ejecutar.
- Antes de diseñar: `apple-design` y `find-animation-opportunities`. La segunda enseña a descartar: úsala para quitar ideas, también de las de tu encargo si al verlas no convencen.
- Al programar: `choreograph` si se mueven varias cosas, `gestures` si algo se arrastra, `animation-performance` siempre.
- Antes de entregar: `review-animations` sobre tu diferencia, y corrige lo que marque.

Si una skill contradice las guías del repo, mandan las del repo. Si no puedes bajarlas, sigue con las reglas de aquí y dilo en el informe.

## Cómo tiene que sentirse
- **Prolijo antes que llamativo.** Con la mano quieta, la página se ve igual que hoy. Lo que se nota es que responde al instante y vuelve sin apuro.
- Entra rápido (alrededor de 0,1 s) y se va más lento (0,3 a 0,6 s). Nada parpadea, tiembla ni sigue moviéndose solo. Dos o tres reacciones bien terminadas valen más que seis.
- Movimientos chicos: un punto crece hasta 1,6 veces o se corre hasta 8 px. La figura se reconoce siempre.
- **Cada reacción significa algo** en esa pantalla. Si no puedes decir en una frase qué representa, no va.
- Todo sale del valor que se ve y se interrumpe sin saltos: `Resorte`, `cerca()`, `golpe()`. Nada de duraciones fijas en lo que toca la persona.
- La reacción nunca tapa ni atrasa lo que ya se puede hacer: elegir, arrastrar, abrir, bajar con el dedo.
- En celular no hay mouse encima: la reacción vive mientras el dedo está abajo y con la onda al soltarlo. Que valga la pena también ahí.
- Los estilos al pasar el mouse van dentro de `@media (hover: hover) and (pointer: fine)`. Con teclado, lo que se enciende con el mouse se enciende con el foco.

## Lo que no va
Resplandores, desenfoques, degradados nuevos, partículas, cursores propios, botones que persiguen el mouse, sombras nuevas, colores nuevos, sonido, vibración, nada sobre la foto de Juan, y nada que gire, incline o sacuda la página. Tampoco librerías.

**Ningún texto nuevo ni cambiado:** los aprueba Juan. Si una idea necesita uno, propónlo en tu informe en español y en inglés, y deja la idea funcionando sin él.

## Rendimiento
- La historia, el paso entre pantallas y el reposo no pueden quedar más lentos que en la base. Con la mano quieta, `avanza()` devuelve `false`.
- Nada de crear objetos, degradados o textos en cada cuadro. `cerca()` y `golpe()` por punto están bien: son 746 como mucho.
- Mide con `fluidez.mjs` antes y después, sola y dos veces cada una.

## Pruebas
Corre las que toquen tus archivos y repite sola la que falle antes de creerle. Para no esperar de más, corre a la vez las livianas (`textos`, `contraste`, `seguridad`) y deja `fluidez` siempre sola. No cambies una prueba para que pase. Escribe `pruebas/reactivo-<tarea>.mjs`, corta, que compruebe con el navegador: que la reacción aparece, que al irse la mano `puntos()` vuelve exacto a lo de antes, que en reposo no se piden cuadros y que con movimiento reducido no pasa nada.

**Mira tus capturas, y en secuencia:** 6 a 8 cuadros seguidos de la mano entrando, apretando y yéndose, en 1440 × 900 y 390 × 844, en claro y en oscuro. Que una prueba pase no dice si se ve bien. Si algo se ve a medias, quítalo.

## Entrega
`pruebas/entrega-reactivo-<tarea>/` con 2 a 4 láminas JPG de menos de 400 KB cada una y un `LEEME.md` corto: qué responde y qué significa, qué ideas descartaste y por qué, resultado de cada prueba, números de fluidez, y lo que no quedó bien o no pudiste comprobar. **El `LEEME.md` se sube al final: su llegada avisa que terminaste.** Juan no va a responder preguntas mientras trabajas.
