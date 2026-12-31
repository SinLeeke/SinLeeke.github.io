/* La mano de quien visita: dónde está el dedo o el mouse, qué tan rápido pasa y dónde apretó.
   Es una sola física para el fondo y las figuras, así todo responde al mismo tiempo y con la misma suavidad. Aquí no se dibuja nada.
   Con movimiento reducido queda en cero: quien la use no tiene que preguntar. El contrato está en .orquestar/escenas.md. */
const raiz = document.documentElement, VIDA = 1.6, CUANTAS = 4, limita = v => v < 0 ? 0 : v > 1 ? 1 : v;
/* x, y: en px de la ventana, ya suavizados. f: cuánto está presente. v: rapidez, de 0 a 1. aprieta: de 0 a 1. ondas: cada apretón, con su edad t en segundos.
   calma y dy los pone el motor: calma baja a 0 al viajar entre pantallas y dy es cuánto se ha leído de una sección larga. */
export const mano = { x: 0, y: 0, vx: 0, vy: 0, v: 0, f: 0, aprieta: 0, ondas: [], calma: 1, dy: 0, viva: false, alMover: null };
let mx = 0, my = 0, esta = false, abajo = false, antes = 0;
const quieta = () => raiz.dataset.motion === 'reduce', avisa = () => { mano.viva = true; mano.alMover?.(); };

/* Un paso de tiempo. La llaman el motor y el fondo en el mismo cuadro: con la misma hora, el segundo no la mueve otra vez. Devuelve si sigue en movimiento. */
export function paso(ahora) {
  if (ahora === antes) return mano.viva; const dt = Math.min(Math.max(ahora - antes, 1) / 1000, .05), a = s => 1 - Math.exp(-dt / s), hay = esta && !quieta() ? 1 : 0; antes = ahora;
  if (quieta()) { mano.ondas.length = 0; mano.f = mano.v = mano.vx = mano.vy = mano.aprieta = 0; return mano.viva = false; }
  if (mano.f < .01) { mano.x = mx; mano.y = my; } // aparece donde está, no llega volando desde donde se fue
  const x = mano.x, y = mano.y, k = a(.055), q = a(.09); mano.x += (mx - x) * k; mano.y += (my - y) * k;
  mano.vx += ((mano.x - x) / dt - mano.vx) * q; mano.vy += ((mano.y - y) / dt - mano.vy) * q; mano.v = limita(Math.hypot(mano.vx, mano.vy) / 1400);
  mano.f += (hay - mano.f) * a(hay ? .11 : .26); const ap = abajo && hay ? 1 : 0; mano.aprieta += (ap - mano.aprieta) * a(ap ? .05 : .18);
  for (const o of mano.ondas) o.t += dt; while (mano.ondas[0]?.t > VIDA) mano.ondas.shift();
  mano.viva = mano.ondas.length > 0 || Math.abs(hay - mano.f) > .004 || Math.abs(ap - mano.aprieta) > .004 || mano.v > .003 || Math.hypot(mx - mano.x, my - mano.y) > .2;
  if (!mano.viva) { mano.f = hay; mano.aprieta = ap; mano.v = mano.vx = mano.vy = 0; if (hay) { mano.x = mx; mano.y = my; } }
  return mano.viva;
}
/* Una onda desde un punto de la ventana. También la puede pedir una escena: el aviso que llega, la butaca que se vende */
export function onda(x, y, fuerza = 1) { if (quieta()) return; if (mano.ondas.length >= CUANTAS) mano.ondas.shift(); mano.ondas.push({ x, y, t: 0, fuerza }); avisa(); }

/* Para las figuras, en las mismas medidas que puntos(): qué tan cerca está la mano, de 0 (a r px o más) a 1 (justo debajo) */
export function cerca(x, y, r) { const m = mano.f * mano.calma; if (m < .004) return 0; const dx = x - mano.x, dy = y - mano.dy - mano.y, d = (dx * dx + dy * dy) / (r * r); return d >= 1 ? 0 : m * (1 - d) * (1 - d); }
/* Cuánto levanta a ese punto el anillo de un apretón. Se abre a RAPIDEZ px por segundo en el fondo y en las figuras, así cruza la pantalla como una sola cosa.
   forma: cómo se mide la distancia. Sin decirla es un círculo; UFC pasa su octágono */
export const RAPIDEZ = 560;
export function golpe(x, y, ancho = 60, forma = Math.hypot) { let s = 0; for (const o of mano.ondas) { const d = forma(x - o.x, y - mano.dy - o.y) - o.t * RAPIDEZ, w = 1 - Math.abs(d) / ancho; if (w > 0) s += w * w * (3 - 2 * w) * o.fuerza * (1 - limita(o.t / VIDA)) ** 2; } return Math.min(1, s) * mano.calma; }

/* El mouse y el lápiz van por eventos de puntero; el dedo, por los táctiles, que siguen llegando aunque la página se esté deslizando */
const CONTROL = 'a,button,select,input,textarea,label,[role=slider],[popover],[data-solido],#vi-hoja,#hoja', va = (x, y) => { mx = x; my = y; esta = true; avisa(); };
const baja = (e, x, y) => { abajo = true; va(x, y); if (!e.target.closest?.(CONTROL)) onda(x, y); }, sube = () => { abajo = false; avisa(); }, sale = () => { esta = abajo = false; avisa(); };
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') va(e.clientX, e.clientY); }, { passive: true });
addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') baja(e, e.clientX, e.clientY); }, { passive: true });
addEventListener('pointerup', e => { if (e.pointerType !== 'touch') sube(); }, { passive: true });
raiz.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') sale(); });
addEventListener('touchstart', e => { const t = e.touches[0]; if (e.touches.length === 1) baja(e, t.clientX, t.clientY); }, { passive: true });
addEventListener('touchmove', e => { const t = e.touches[0]; va(t.clientX, t.clientY); }, { passive: true });
addEventListener('touchend', e => { if (!e.touches.length) sale(); }, { passive: true }); addEventListener('touchcancel', sale, { passive: true }); addEventListener('blur', sale);
