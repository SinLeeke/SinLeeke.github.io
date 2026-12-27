/* Intro inicial: los 746 puntos nacen de la rejilla de la trama y se ordenan en los paraderos de Antofagasta.
   Corre una vez por visita, sin hash ni movimiento reducido, dura menos de 1,5 s y se interrumpe sin salto. */
import { rejilla } from './trama.js';

const raiz = document.documentElement;
const CLAVE = 'jj-intro';
const BROTE = .14, OLA_BROTE = .09; // los puntos cobran cuerpo desde el tamaño de la trama
const VIAJE_INI = .14, OLA = .24, VIAJE_DURA = .72; // el último paradero se posa en 1,10 s
const SALE_DOM = .66, DURA = 1.28; // la interfaz entra solapada y entrega a VoyBus en 1,28 s
const MAPA_INI = .54, MAPA_FIN = 1.12;
const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mete = (a, b, k) => a + (b - a) * k;
const tramo = (a, b, v) => limita((v - a) / (b - a));
const suave = k => k * k * (3 - 2 * k);
/* Resorte crítico exacto (respuesta 0,22 s, sin rebote) para el corte sin salto */
const W_CORTE = 2 * Math.PI / .22;
function pasoResorte(r, dt) {
  const d = r.v - 1;
  if (Math.abs(d) < .001 && Math.abs(r.vel) < .001 * W_CORTE) { r.v = 1; r.vel = 0; return false; }
  const c = r.vel + W_CORTE * d, e = Math.exp(-W_CORTE * dt);
  r.v = 1 + (d + c * dt) * e;
  r.vel = (r.vel - W_CORTE * c * dt) * e;
  return true;
}

/* Curva C1 con derivada cero al partir y al posarse, arranque firme y frenado largo */
const curva = q => { const s = q * q * (3 - 2 * q); return 1 - (1 - s) ** 1.65; };
/* Empareja origen y destino por franjas a lo largo del eje principal: < 0,5 ms y sin cruces */
function franjas(x, y, n, horizontal) {
  const l = Array.from({ length: n }, (_, i) => i);
  const w = Math.ceil(Math.sqrt(n)), r = [];
  if (horizontal) {
    l.sort((a, b) => x[a] - x[b] || y[a] - y[b]);
    for (let i = 0; i < n; i += w) r.push(...l.slice(i, i + w).sort((a, b) => y[a] - y[b] || x[a] - x[b]));
  } else {
    l.sort((a, b) => y[a] - y[b] || x[a] - x[b]);
    for (let i = 0; i < n; i += w) r.push(...l.slice(i, i + w).sort((a, b) => x[a] - x[b] || y[a] - y[b]));
  }
  return r;
}

const S = {
  modo: 'no', // 'no' | 'corre' | 'corta'
  t: 0,
  t0: 0,
  saleDom: false,
  corteT: 0,
  resorte: { v: 0, vel: 0 },
  n: 0,
  gx: null, gy: null, // posición inicial de cada punto en la rejilla de #trama
  bx: null, by: null, br: null, ba: null, // posición guardada al interrumpir, para continuar sin salto
  tb: null, tv: null, // instante de brote y de despegue de cada punto
  rBase: .85,
  techo: Infinity, // desde qué alto tapa el texto
  motor: null,
  escuchando: false,
  alTerminar: null,
};

function marcaVista() { try { sessionStorage.setItem(CLAVE, '1'); } catch { /* sin permiso */ } }
function limpiaClases() { raiz.classList.remove('intro', 'intro-sale', 'intro-corta', 'intro-mide'); }

/* Elige 746 celdas reales de la rejilla de #trama formando un bloque simétrico orientado como la ciudad */
function armaRejilla(M, b) {
  const n = b.x.length, W = M.ancho, H = M.altoLienzo;
  if (!n || !W || !H) return;
  const g = rejilla();
  let paso = g.paso || (W < 768 ? 13 : 15);
  const horiz = W >= H;
  const coef = 3.708; // área de la superelipse p=4 relativa a a*b

  /* Semiejes en px que caben con aire dentro del viewport */
  let a, bEje;
  if (horiz) {
    const ratio = Math.min(2.3, Math.max(1.6, W / H * 1.35));
    bEje = Math.sqrt(n / (coef * ratio)) * paso;
    a = bEje * ratio;
    const tope = Math.min((W * .76) / (2 * a), (H * .64) / (2 * bEje), 1);
    if (tope < 1) { paso *= tope; a *= tope; bEje *= tope; }
  } else {
    const ratio = Math.min(2.1, Math.max(1.45, H / W * .82));
    a = Math.sqrt(n / (coef * ratio)) * paso;
    bEje = a * ratio;
    const tope = Math.min((W * .76) / (2 * a), (H * .62) / (2 * bEje), 1);
    if (tope < 1) { paso *= tope; a *= tope; bEje *= tope; }
  }

  /* Centro óptico alineado con una fila de la trama */
  const filaC = Math.round((H * (horiz ? .45 : .44)) / paso - .5);
  const cy = (filaC + .5) * paso;
  const cx = Math.round(W / 2 / paso) * paso;

  /* Celdas candidatas alrededor del centro, con techo y piso planos (sin puntitos sueltos en los extremos) */
  const c0 = Math.max(0, Math.floor((cx - a * 1.25) / paso) - 1);
  const c1 = Math.ceil((cx + a * 1.25) / paso) + 1;
  const j0 = Math.max(0, Math.floor((cy - bEje * 1.1) / paso) - 1);
  const j1 = Math.ceil((cy + bEje * 1.1) / paso) + 1;
  const cand = [];
  for (let j = j0; j <= j1; j++) {
    const y = (j + .5) * paso, dy = Math.abs(y - cy) / bEje;
    if (dy > .94) continue;
    const dy4 = dy * dy * dy * dy;
    const despl = (j & 1) * .5;
    for (let c = c0; c <= c1; c++) {
      const x = (c + despl) * paso, dx = Math.abs(x - cx) / a;
      if (dx > 1.25) continue;
      const d = dx * dx * dx * dx + dy4;
      cand.push([d, x, y]);
    }
  }
  cand.sort((p, q) => p[0] - q[0] || p[2] - q[2] || p[1] - q[1]);

  const ox = new Float32Array(n), oy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = cand[i] || [0, cx, cy];
    ox[i] = p[1]; oy[i] = p[2];
  }

  /* Emparejamiento por franjas entre la rejilla y los 746 paraderos de VoyBus */
  const oa = franjas(ox, oy, n, horiz), ob = franjas(b.x, b.y, n, horiz);
  const gx = new Float32Array(n), gy = new Float32Array(n), tb = new Float32Array(n), tv = new Float32Array(n);
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < n; i++) {
    const v = horiz ? ox[i] : oy[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo || 1;
  for (let k = 0; k < n; k++) {
    const src = oa[k], dst = ob[k];
    const x = ox[src], y = oy[src];
    gx[dst] = x; gy[dst] = y;
    const rad = limita(Math.hypot((x - cx) / a, (y - cy) / bEje));
    tb[dst] = rad * OLA_BROTE;
    const eje = ((horiz ? x : y) - lo) / span;
    tv[dst] = VIAJE_INI + eje * OLA;
  }

  /* En celular el texto lleva su propio fondo y tapa los paraderos del sur. Aquí ese fondo aún no llega, así que esos puntos se apagan en el camino para no cruzar las letras */
  S.techo = M.celular ? document.querySelector('#voybus .texto').getBoundingClientRect().top + scrollY + 60 : Infinity;
  S.n = n; S.gx = gx; S.gy = gy; S.tb = tb; S.tv = tv;
  S.rBase = Math.max(.75, paso * .055);
}

/* Listeners de interrupción en captura: nunca bloquean ni pierden el primer gesto */
const IGNORA_TECLA = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock']);
const enPuntero = () => corta();
const enRueda = () => corta();
const enToque = () => corta();
const enScroll = () => { if (scrollY > 2) corta(); };
const enTecla = e => { if (!IGNORA_TECLA.has(e.key)) corta(); };
const enSalida = () => terminaYa();

function escucha(si) {
  if (si === S.escuchando) return;
  S.escuchando = si;
  const op = { capture: true, passive: true }, opTecla = { capture: true };
  const f = si ? addEventListener : removeEventListener;
  f('pointerdown', enPuntero, op);
  f('wheel', enRueda, op);
  f('touchmove', enToque, op);
  f('scroll', enScroll, op);
  f('keydown', enTecla, opTecla);
  f('pagehide', enSalida, op);
}

export function inicia(M, alTerminar) {
  if (window.__introFin) { clearTimeout(window.__introFin); window.__introFin = 0; }
  S.motor = M; S.alTerminar = alTerminar;
  if (!raiz.classList.contains('intro')) return false;
  if (raiz.dataset.motion === 'reduce' || location.hash.length > 1 || scrollY > 4) {
    limpiaClases(); return false;
  }
  S.modo = 'corre'; S.t = 0; S.t0 = 0; S.saleDom = false; S.corteT = 0;
  S.bx = S.by = S.br = null;
  escucha(true);
  return true;
}

export function mide(M, b) {
  if (S.modo === 'no' || !b) return;
  armaRejilla(M, b);
}

export const activa = () => S.modo !== 'no';

export function mapa() {
  if (S.modo === 'no') return 1;
  if (S.modo === 'corta') return Math.max(suave(tramo(MAPA_INI, MAPA_FIN, S.t)), S.resorte.v);
  return suave(tramo(MAPA_INI, MAPA_FIN, S.t));
}

export function corta() {
  if (S.modo !== 'corre') return;
  S.modo = 'corta';
  S.corteT = 0;
  marcaVista();
  escucha(false);
  raiz.classList.remove('intro-sale');
  raiz.classList.add('intro-corta');
  /* El resorte parte desde 0 (las posiciones actuales en pantalla) hacia 1 (destino real) con impulso suave */
  S.resorte.v = 0;
  S.resorte.vel = 1.6;
  S.bx = null; // se captura en el próximo aplica() con las posiciones exactas de presentación
  S.motor?.pide();
}

export function terminaYa() {
  if (S.modo === 'no' && !raiz.classList.contains('intro')) return;
  const era = S.modo !== 'no';
  S.modo = 'no';
  marcaVista();
  escucha(false);
  limpiaClases();
  if (era) S.alTerminar?.(false);
  S.motor?.pide();
}

function concluye(porTiempo) {
  S.modo = 'no';
  marcaVista();
  escucha(false);
  limpiaClases();
  S.alTerminar?.(porTiempo);
}

export function avanza(dt) {
  if (S.modo === 'no') return false;
  if (S.modo === 'corre') {
    const ahora = performance.now();
    if (!S.t0) { S.t0 = ahora; performance.mark('intro'); } // la marca es para la prueba
    S.t = Math.max(S.t + dt, (ahora - S.t0) / 1000);
    if (!S.saleDom && S.t >= SALE_DOM) {
      S.saleDom = true;
      raiz.classList.add('intro-sale');
    }
    if (S.t >= DURA) {
      concluye(true);
      return true; // un cuadro más para que VoyBus arranque en S.tl = 1
    }
    return true;
  }
  /* Modo 'corta': el resorte lleva los puntos desde donde iban hasta su destino sin salto */
  S.corteT += dt;
  const sigue = pasoResorte(S.resorte, dt);
  if (!sigue && S.corteT >= .25) {
    concluye(true);
    return true;
  }
  return true;
}

/* Modifica el buffer b de VoyBus in-place con las posiciones de la intro en este cuadro */
export function aplica(b) {
  if (S.modo === 'no' || !S.gx) return;
  const n = Math.min(S.n, b.x.length);
  if (S.modo === 'corre') {
    const t = S.t;
    for (let i = 0; i < n; i++) {
      const brote = suave(tramo(S.tb[i], S.tb[i] + BROTE, t));
      const p = curva(tramo(S.tv[i], S.tv[i] + VIAJE_DURA, t));
      const rFin = b.r[i], yFin = b.y[i];
      b.x[i] = mete(S.gx[i], b.x[i], p);
      b.y[i] = mete(S.gy[i], b.y[i], p);
      b.r[i] = mete(S.rBase, rFin, brote);
      b.a[i] = yFin > S.techo ? 1 - suave(tramo(.2, .7, p)) : 1;
      b.c[i] = 0;
    }
    return;
  }
  /* Al primer cuadro de 'corta', capturamos el valor exacto de presentación en S.t */
  if (!S.bx) {
    S.bx = new Float32Array(n); S.by = new Float32Array(n); S.br = new Float32Array(n); S.ba = new Float32Array(n);
    const t = S.t;
    for (let i = 0; i < n; i++) {
      const brote = suave(tramo(S.tb[i], S.tb[i] + BROTE, t));
      const p = curva(tramo(S.tv[i], S.tv[i] + VIAJE_DURA, t));
      S.bx[i] = mete(S.gx[i], b.x[i], p);
      S.by[i] = mete(S.gy[i], b.y[i], p);
      S.br[i] = mete(S.rBase, b.r[i], brote);
      S.ba[i] = 1 - suave(tramo(.2, .7, p));
    }
  }
  const k = limita(S.resorte.v);
  for (let i = 0; i < n; i++) {
    const yFin = b.y[i];
    b.x[i] = mete(S.bx[i], b.x[i], k);
    b.y[i] = mete(S.by[i], b.y[i], k);
    b.r[i] = mete(S.br[i], b.r[i], k);
    if (yFin > S.techo) b.a[i] = S.ba[i] * (1 - k);
  }
}
