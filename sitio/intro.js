/* La entrada: los 746 puntos con que la pantalla de carga escribió el nombre se despegan y se vuelven la figura de la pantalla pedida, la portada o cualquier otra.
   Es un solo juego de puntos de principio a fin. Sale una vez por visita, dura 1,3 s y se puede cortar en cualquier momento: sigue desde donde va, sin salto.
   No dibuja nada: cambia los puntos de la escena de destino en cada cuadro, así que funciona igual si justo ahí se cambia de pantalla. */
const raiz = document.documentElement, N = 746, CLAVE = 'jj-intro';
const PAUSA = .18, OLA = .3, JUNTOS = .12, VIAJE = .8; // el nombre queda quieto un instante y se va en el mismo orden en que se escribió. Si el texto o los controles van a la derecha, las últimas letras están encima de él: ahí se van casi juntas
const CAPAS = [.66, 1.2], FONDO = [.16, 1.26], TEXTO = .68, DURA = 1.34; // lo que la figura tiene debajo y encima, la trama del fondo, y cuándo entran los textos
const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mete = (a, b, k) => a + (b - a) * k, tramo = (a, b, v) => limita((v - a) / (b - a)), suave = k => k * k * (3 - 2 * k);
const curva = q => 1 - (1 - suave(q)) ** 1.65; // parte y llega con velocidad cero: arranque firme y frenado largo
const W = 2 * Math.PI / .22; // al cortar: resorte crítico de 0,22 s

const F = () => new Float32Array(N), S = {
  modo: 'no', // 'no', 'corre' o 'corta'
  t: 0, t0: 0, id: '', k: 0, vel: 0, salio: false, ola: OLA, texto: TEXTO, motor: null, alTerminar: null, techo: Infinity, listo: false,
  de: null, // el nombre: x, y, r, c y el turno u de cada punto
  a: { x: F(), y: F(), r: F(), a: F(), h: F(), c: new Uint8Array(N) }, // cómo se ve cada punto en este cuadro
  b: null, // cómo se veía al cortar
  piso: [0, 0], // cuánto se veían las capas y la trama si hubo que partir de nuevo a medio cortar
  figura: null, // la figura a la que van, como se midió la última vez
  j: new Uint16Array(N), solo: new Uint8Array(N), // a qué punto de la escena va cada uno; solo: 1 si es el que lo representa
  otros: { x: F(), y: F(), r: F(), a: F(), h: F(), c: new Uint8Array(N), n: 0 }, // en una escena con menos puntos llegan de a varios: los que sobran se dibujan aparte hasta juntarse
};

const limpia = () => raiz.classList.remove('intro', 'intro-sale', 'intro-corta', 'intro-mide');
export const TECLA = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock']); // apretarlas solas no es pedir nada: no cortan
/* Un clic o un toque antes de que se vean los textos solo corta la entrada. Lo que hay debajo todavía no se ve: al soltar el dedo se abría un enlace que nadie eligió */
export function soloCorta(e) {
  if (e.type !== 'pointerdown') return; const pon = f => { ['mousedown', 'click'].forEach(q => f(q, traga, true)); ['pointerdown', 'pointercancel'].forEach(q => f(q, fin, true)); }, fin = () => pon(removeEventListener);
  const traga = q => { if (!q.detail) return; /* Enter en un botón también da un clic, y ese sí vale */ q.preventDefault(); q.stopPropagation(); if (q.type === 'click') fin(); }; pon(addEventListener);
}
const alTocar = e => { if (!S.salio) soloCorta(e); corta(); }, alTeclear = e => { if (!TECLA.has(e.key)) corta(); }, alSalir = () => terminaYa();
function escucha(si) { const f = si ? addEventListener : removeEventListener, op = { capture: true, passive: true }; ['pointerdown', 'wheel', 'touchmove'].forEach(q => f(q, alTocar, op)); f('keydown', alTeclear, op); f('pagehide', alSalir, op); }

const avance = (q, t) => { const i = PAUSA + S.de.u[q] * S.ola; return curva(tramo(i, i + VIAJE, t)); };
export const activa = () => S.modo !== 'no';
export const es = id => S.modo !== 'no' && S.id === id;
export const capas = () => S.modo === 'no' ? 1 : S.modo === 'corta' ? Math.max(suave(tramo(...CAPAS, S.t)), S.k, S.piso[0]) : suave(tramo(...CAPAS, S.t)); // cuánto se ve lo que la escena dibuja además de sus puntos
export const fondo = () => S.modo === 'no' ? 1 : S.modo === 'corta' ? Math.max(tramo(...FONDO, S.t), S.k, S.piso[1]) : tramo(...FONDO, S.t);

export function inicia(M, escena, nombre, alTerminar) {
  if (window.__introFin) { clearTimeout(window.__introFin); window.__introFin = 0; }
  S.motor = M; S.alTerminar = alTerminar; if (!nombre || !escena || raiz.dataset.motion === 'reduce') { terminaYa(); return; }
  Object.assign(S, { modo: 'corre', t: 0, t0: 0, k: 0, vel: 0, salio: false, b: null, piso: [0, 0], figura: null, id: escena.id, de: nombre, listo: false }); S.a.x.set(nombre.x); S.a.y.set(nombre.y); S.a.r.set(nombre.r); S.a.a.fill(1); S.a.h.fill(0); escucha(true);
}
/* Busca a qué punto de la figura va cada punto del nombre, sin que se crucen dos caminos. Se repite si cambia la medida */
export function mide(M, escena, rumbo) {
  if (S.modo === 'no' || escena.id !== S.id) return; const f = S.figura, { x: fx, y: fy } = escena.b, cambio = !f || fx.some((v, i) => Math.abs(v - f.x[i]) > 1 || Math.abs(fy[i] - f.y[i]) > 1);
  if (cambio) { // si se giró el teléfono o cambió la letra en pleno viaje, van desde donde están a la figura nueva; con las parejas de antes saltaban
    if (f && S.modo === 'corta') { S.piso = [capas(), fondo()]; S.b = foto(); S.k = 0; S.vel = 1.6; } else if (f && S.t > PAUSA) corta();
    const j = rumbo({ id: S.b ? 'vuelo' : 'nombre', n: N }, escena, S.b || S.de, escena.b, 0).j, visto = new Set(); S.j.set(j); S.listo = true; S.figura = { x: fx.slice(), y: fy.slice() };
    for (let q = 0; q < N; q++) { S.solo[q] = visto.has(j[q]) ? 0 : 1; visto.add(j[q]); }
  }
  const j = S.j; S.techo = M.celular && escena.id === 'voybus' && !M.abierta ? document.querySelector('#voybus .texto').getBoundingClientRect().top + 60 : Infinity; // en celular el texto lleva su propio fondo y tapa los paraderos del sur. Ese fondo aún no llega, así que esos puntos se apagan en el camino para no cruzar las letras
  const caja = M.abierta ? null : M.secciones.find(s => s.id === escena.id)?.el.querySelector('.texto')?.getBoundingClientRect(), de = S.de, dentro = (x, y) => x > caja.left - 12 && x < caja.right && y > caja.top - 12 && y < caja.bottom; S.ola = !M.celular && (M.abierta || caja?.left > M.ancho * .5) ? JUNTOS : OLA; S.texto = M.abierta ? .86 : TEXTO;
  if (caja) for (let q = 0; q < N; q++) { const x = escena.b.x[j[q]], y = escena.b.y[j[q]]; if (y <= S.techo && !dentro(x, y)) for (let t = DURA - .1; t > S.texto; t -= .03) { const p = avance(q, t); if (dentro(mete(de.x[q], x, p), mete(de.y[q], y, p))) { S.texto = t; break; } } } // el texto entra cuando ya salió de encima el último punto
}

const foto = () => ({ x: S.a.x.slice(), y: S.a.y.slice(), r: S.a.r.slice(), a: S.a.a.slice(), h: S.a.h.slice(), c: S.a.c.slice() });
export function corta() {
  if (S.modo !== 'corre') return; S.modo = 'corta'; S.k = 0; S.vel = 1.6; S.b = foto(); marca(); escucha(false); raiz.classList.remove('intro-sale'); raiz.classList.add('intro-corta'); S.motor?.pide();
}
const marca = () => { try { sessionStorage.setItem(CLAVE, '1'); } catch { /* sin permiso */ } };
function acaba() { S.modo = 'no'; marca(); escucha(false); limpia(); }
export function terminaYa() { const era = S.modo !== 'no'; if (!era && !raiz.classList.contains('intro')) return; acaba(); if (era) S.alTerminar?.(false); S.motor?.pide(); }

export function avanza(dt) {
  if (S.modo === 'no') return false;
  if (S.modo === 'corre') {
    const ahora = performance.now(); if (!S.t0) { S.t0 = ahora; performance.mark('intro'); /* para la prueba */ } S.t = Math.max(S.t + dt, (ahora - S.t0) / 1000);
    if (!S.salio && S.t >= S.texto) { S.salio = true; raiz.classList.add('intro-sale'); } if (S.t >= DURA) { acaba(); S.alTerminar?.(true); } return true;
  }
  dt = Math.min(dt, 1 / 40); const d = S.k - 1, c = S.vel + W * d, e = Math.exp(-W * dt); // si el navegador se trabó un momento, los puntos se demoran un poco más en vez de aparecer de golpe más allá
  S.k = 1 + (d + c * dt) * e; S.vel = (S.vel - W * c * dt) * e; if (Math.abs(S.k - 1) < .002) { acaba(); S.alTerminar?.(true); } return true;
}

/* Pone los puntos de la escena donde va la entrada en este cuadro */
export function aplica(escena) {
  if (S.modo === 'no' || escena.id !== S.id || !S.listo) return; const { a, de, j, b: era, t, otros } = S, b = escena.b, k = limita(S.k), papel = capas() > .5, tono = c => c === 2 && !papel ? 0 : c; otros.n = 0; // el punto del color del fondo solo se ve sobre el papel de Visitas: mientras no haya papel, va con tinta
  for (let q = 0; q < N; q++) {
    const z = j[q], tapado = b.y[z] > S.techo;
    if (era) { a.x[q] = mete(era.x[q], b.x[z], k); a.y[q] = mete(era.y[q], b.y[z], k); a.r[q] = mete(era.r[q], b.r[z], k); a.h[q] = mete(era.h[q], b.h[z], k); a.a[q] = mete(era.a[q], tapado ? 0 : b.a[z], k); a.c[q] = k < .5 ? era.c[q] : tono(b.c[z]); }
    else { const p = avance(q, t); a.x[q] = mete(de.x[q], b.x[z], p); a.y[q] = mete(de.y[q], b.y[z], p); a.r[q] = mete(de.r[q], b.r[z], p); a.h[q] = b.h[z] * p; a.a[q] = tapado ? 1 - suave(tramo(.2, .7, p)) : mete(1, b.a[z], p); a.c[q] = p < .5 ? 0 : tono(b.c[z]); }
  }
  for (let q = 0; q < N; q++) if (S.solo[q]) { const z = j[q]; b.x[z] = a.x[q]; b.y[z] = a.y[q]; b.r[z] = a.r[q]; b.a[z] = a.a[q]; b.h[z] = a.h[q]; b.c[z] = a.c[q]; } else { const n = otros.n++, llega = era ? k : avance(q, t); otros.x[n] = a.x[q]; otros.y[n] = a.y[q]; otros.r[n] = a.r[q]; otros.a[n] = a.a[q] * (1 - suave(tramo(.88, .995, llega))); /* se apaga al juntarse: dos puntos traslúcidos en el mismo lugar se ven más oscuros, y al terminar la figura se aclaraba de golpe */ otros.h[n] = a.h[q]; otros.c[n] = a.c[q]; }
}
export const sobran = () => S.modo !== 'no' && S.listo ? S.otros : null;
export const dibujados = () => S.a; // para las pruebas: dónde quedó cada punto en el último cuadro
