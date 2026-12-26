# Lo común a los cuatro encargos

Es el portafolio de Juan, un estudiante de computación de Antofagasta. Un solo conjunto de puntos se reordena al bajar y forma cada proyecto. **Cada pantalla es el lugar o la app de verdad, con sus datos y colores reales, y los puntos son las cosas que hay dentro.** Quien lo mire no es técnico: en 5 segundos tiene que entender qué hace el proyecto.

Lee, en este orden: `.orquestar/escenas.md` (el contrato), `sitio/escenas/voybus.js` (el ejemplo terminado: iguala o supera su nivel), `sitio/motor.js` y tu archivo, que ya trae los datos, las posiciones y la hoja de texto.

## Qué puedes tocar
Solo `sitio/escenas/<id>.js` y `sitio/escenas/<id>.css`. Nada más: ni el motor, ni los textos, ni otra escena. Si te falta un texto o algo del motor, resuélvelo sin él y dilo al final.

## Cómo tiene que verse
- Tres colores: `M.color.fondo`, `.tinta` y `.toque`, y sus mezclas con `mezcla()` de `colores.js`. En CSS: `var(--fondo)`, `var(--tinta)`, `var(--toque)`, `var(--suave)`, `var(--raya)`. El tema claro y el oscuro tienen que verse bien los dos.
- Letra Hanken Grotesk, con los cinco tamaños que ya existen (`--t1` a `--t5`). Donde el encargo muestra la app real puedes usar la letra de esa app, si dice cuál.
- Espacios en múltiplos de 8 px. Texto con 4,5:1 de contraste; puntos y controles con 3:1. Todo lo que se toca mide 44 px o más.
- Sin tarjetas repetidas, resplandores, degradados decorativos, partículas ni efectos de fondo. Un punto que no representa nada, no va.
- Los separadores son líneas de 1 px con `var(--raya)`. No dejes textos sueltos uno al lado del otro.
- Ni rayas largas, ni exclamaciones, ni textos nuevos: todos salen de `t('<id>...')`.

## Cómo tiene que moverse
- La historia corre una vez, en menos de 9 segundos, con inicio, desarrollo y resultado. La línea de estado (`dice(id, 'e.x', datos)`) cuenta qué pasa. Cambia como mucho cuatro veces por segundo.
- Se puede interrumpir en cualquier momento sin saltos: `Resorte` o física, y siempre desde lo que se ve. Nada de duraciones fijas en lo que la persona toca. Al arrastrar, uno a uno con el dedo; al soltar, sigue con la velocidad que traía.
- Al abrir el proyecto, la figura crece desde donde está hasta su lugar con la misma `k` de 0 a 1, y vuelve por el mismo camino. Nada de animaciones aparte. Los controles llevan `data-control` para aparecer con `k`.
- `avanza()` devuelve `false` en reposo. Con movimiento reducido (`quieto()`), `final()` deja la imagen terminada y todo cambia sin desplazarse.
- Corre fluido en un celular de gama media: nada de `shadowBlur`, `filter` ni degradados creados en cada cuadro; el texto del canvas se dibuja una vez y se reutiliza.

## El proyecto abierto
`monta({ ventana, hoja })` arma `ventana` (la demo a pantalla completa) y `hoja` (ya hecha con `hojaDe`). Arriba a la izquierda está el botón Volver (44 px, a `calc(var(--cab, var(--barra)) + 8px)`; en celular a 8 px del borde): no lo tapes. La hoja asoma `8.5rem` por abajo en computador y `calc(4rem + var(--pie))` en celular: los controles van por encima. En celular la figura va arriba y los controles abajo, al alcance del pulgar. El panel lleva `data-solido` y dentro un `<p class="estado"><span data-estado="<id>" aria-live="polite"></span> ...`. `alCerrar()` deja todo como en la portada. Todo se puede usar con teclado y con lector de pantalla. Para el arrastre en la ventana mira `arrastre()` en `voybus.js`; la ventana tiene `touch-action: pan-y`.

## Skills
Usa `apple-design`, `choreograph` y `gestures`, y `animation-performance` si algo se traba. Ninguna otra de estilo.

## Antes de entregar
Corre `node pruebas/escena.mjs <id>` (usa la variable PW, ya puesta; con `FOTOS=<carpeta temporal>` guarda capturas) hasta que todo salga bien, y también `node pruebas/contraste.mjs`. **Mira tus capturas** en computador y celular, claro y oscuro, a mitad de la historia y al final, y corrige lo que se vea vacío, apretado o que no se entienda en 5 segundos. No agregues dependencias. Código con el mismo estilo del repo: español, compacto y sin comentarios obvios.
