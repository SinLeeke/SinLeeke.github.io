/* El motor común: un solo conjunto de puntos que pasa de una escena a otra. No sabe nada de cada proyecto.
   El contrato de una escena está en .orquestar/escenas.md. */
import { paleta, mezcla, luz } from './colores.js';
import { Tejido } from './viaje.js';
import * as trama from './trama.js';
import * as intro from './intro.js';
import { mano, paso as pasoMano } from './mano.js';

const raiz = document.documentElement, $ = s => document.querySelector(s);
export const quieto = () => raiz.dataset.motion === 'reduce';
export const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mete = (a, b, k) => a + (b - a) * k;
export const tramo = (a, b, v) => limita((v - a) / (b - a)); // 0 antes de a, 1 después de b
export const suave = k => k * k * (3 - 2 * k);
export const sale = k => 1 - (1 - k) ** 3;

/* Resorte con la respuesta y el amortiguamiento de Apple. Se resuelve exacto en cada paso, así que cambiar la meta a mitad de camino nunca salta. */
export class Resorte {
  constructor(v, respuesta = .4, amort = 1) { this.v = this.meta = v; this.vel = 0; this.w = 2 * Math.PI / respuesta; this.z = amort; }
  fija(v) { this.v = this.meta = v; this.vel = 0; }
  paso(dt, fino = .0005) {
    const { w, z } = this, d = this.v - this.meta;
    if (Math.abs(d) < fino && Math.abs(this.vel) < fino * w) { this.v = this.meta; this.vel = 0; return false; }
    if (z >= 1) { const c = this.vel + w * d, e = Math.exp(-w * dt); this.v = this.meta + (d + c * dt) * e; this.vel = (this.vel - w * c * dt) * e; }
    else { const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt), b = (this.vel + z * w * d) / wd; this.v = this.meta + e * (d * c + b * s); this.vel = e * (this.vel * c - (z * w * b + wd * d) * s); }
    return true;
  }
}

const N = 746; // tantos puntos como paraderos; las escenas con menos los juntan de a varios
const lienzo = $('#puntos'), ctx = lienzo.getContext('2d'); // el fondo lo pinta trama.js en el lienzo de atrás, en el mismo cuadro
const W_DEDO = 2 * Math.PI / .28, W_IMAN = 2 * Math.PI / .68, DURA_VECINO = .85, DURA_LEJOS = 1.1; // al arrastrar sigue de cerca; al soltar el imán llega suave
function curvaSalto(x) { // cubic-bezier(.65, 0, .35, 1)
  if (x <= 0) return 0; if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 5; i++) { const u = 1 - t, bx = 3 * u * u * t * .65 + 3 * u * t * t * .35 + t * t * t, dx = 3 * u * u * .65 - .9 * u * t * 2 + 3 * t * t * .65; t = limita(t - (bx - x) / (dx || 1), 0, 1); }
  return t * t * (3 - 2 * t);
}
export const M = {
  ancho: 0, alto: 0, y: 0, celular: false, saltando: false, repintando: false, escenas: {}, secciones: [], abierta: null, activa: null,
  u: new Resorte(0, .68), k: new Resorte(0, .5), color: null, alCambiar: new Set(), alMedir: new Set(), alPasar: new Set(), // alPasar: en cada cuadro en que cambia por qué pantalla se va (1,5 es a medio camino entre la segunda y la tercera), también en un salto
  asoma: () => -parseFloat(getComputedStyle($('#hoja')).marginTop) || 136, // cuánto asoma la hoja con un proyecto abierto; lo decide el CSS
  tema: () => raiz.dataset.theme === 'dark' ? 'oscuro' : 'claro',
  get pedido() { return !!cuadroId; }, // hay un cuadro del motor en camino
  pide() { if (dibujando) otro = true; /* una escena puede pedirlo mientras se dibuja: sin esto quedaban dos ciclos y todo se dibujaba dos veces */ else if (!cuadroId) { antes = 0; cuadroId = requestAnimationFrame(cuadro); } },
};
let cualCorte = '', corte = 1, cuadroId = 0, antes = 0, reposo = 0, dibujando = false, otro = false, salto = null, saltoSeq = 0, tocando = false, temaAnim = null, saltoObsTema = false;

mano.alMover = () => { if (M.activa?.reacciona && mano.calma > 0) M.pide(); }; // la figura solo se vuelve a dibujar si esa escena responde a la mano; el fondo tiene su propio ritmo
let pasoU = -1; const pasa = u => { if (Math.abs(u - pasoU) < 1e-4) return; pasoU = u; M.alPasar.forEach(g => g(u)); };

/* ---------- escenas y secciones ---------- */
export function registra(escena) {
  const n = escena.n; escena.b = { x: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n), a: new Float32Array(n), c: new Uint8Array(n), h: new Float32Array(n) };
  M.escenas[escena.id] = escena;
}
/* A qué punto de la otra figura va cada uno. Se parte por franjas y se cambian parejas mientras dos caminos se crucen: así los vecinos llegan juntos y a medio camino se lee una figura que se deforma.
   OLA: la ola que la cruza en el sentido en que viaja; parte lo que va adelante, así nada se amontona ni se inclina. */
const rumbos = new Map(), PARTE = .13, OLA = .09, DURA = .58;
const franjas = (x, y) => { const l = Array.from({ length: N }, (_, q) => q).sort((p, q) => x[p] - x[q] || y[p] - y[q]), w = Math.ceil(Math.sqrt(N)), r = []; for (let q = 0; q < N; q += w) r.push(...l.slice(q, q + w).sort((p, z) => y[p] - y[z] || x[p] - x[z])); return r; };
/* Si la figura es otra (las peleas por fecha y no por resultado), hay que buscar de nuevo. Se mira solo al empezar el tramo, para que ir y volver sea el mismo camino. */
const igual = (f, b, n) => { let d = 0; for (let i = 0; i < n; i++) d += Math.abs(f[i] - b.x[i]) + Math.abs(f[n + i] - b.y[i]); return d / n < 12; }, copiaDe = (b, n) => { const f = new Float32Array(2 * n); f.set(b.x); f.set(b.y, n); return f; };
function rumbo(ea, eb, a, b, da, mira) { // da: cuánto está corrida la que se va
  const clave = `${ea.id} ${eb.id}`; { const r = rumbos.get(clave); if (r && (!mira || (igual(r.fa, a, ea.n) && igual(r.fb, b, eb.n)))) return r; }
  const F = () => new Float32Array(N), ax = F(), ay = F(), bx = F(), by = F(), t = F(), i = new Uint16Array(N), j = new Uint16Array(N), de = q => q * ea.n / N | 0, a_ = q => q * eb.n / N | 0;
  for (let q = 0; q < N; q++) { ax[q] = a.x[de(q)]; ay[q] = a.y[de(q)]; bx[q] = b.x[a_(q)]; by[q] = b.y[a_(q)]; }
  const oa = franjas(ax, ay), ob = franjas(bx, by), va = new Uint16Array(N); oa.forEach((q, z) => { va[q] = ob[z]; });
  for (let vez = 0, cambia = true; cambia && vez < 14; vez++) { cambia = false; for (let p = 1; p < N; p++) { const x = ax[p], y = ay[p]; let u = bx[va[p]], v = by[va[p]]; for (let q = 0; q < p; q++) { const z = va[q]; if ((x - ax[q]) * (u - bx[z]) + (y - ay[q]) * (v - by[z]) < -1e-3) { va[q] = va[p]; va[p] = z; u = bx[z]; v = by[z]; cambia = true; } } } }
  const lado = v => { let lo = 1e9, hi = -1e9; for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } return q => (q - lo) / (hi - lo || 1); }, media = v => v.reduce((s, q) => s + q, 0) / N, dx = media(bx) - media(ax), dy = media(by) - media(ay) - da, baja = Math.abs(dy) > Math.abs(dx), la = lado(baja ? ay : ax), lb = lado(baja ? by : bx), alReves = (baja ? dy : dx) > 0;
  for (let q = 0; q < N; q++) { i[q] = de(q); j[q] = a_(va[q]); const v = baja ? (la(ay[q]) + lb(by[va[q]])) / 2 : (la(ax[q]) + lb(bx[va[q]])) / 2; t[q] = PARTE + (alReves ? 1 - v : v) * OLA; }
  const r = { i, j, t, fa: copiaDe(a, ea.n), fb: copiaDe(b, eb.n) }; rumbos.set(clave, r); return r;
}
/* Si se está justo al inicio de una sección, cuál es, según la última medida. Se anota al girar el teléfono, porque el navegador mueve la página antes de que se alcance a medir de nuevo */
let alGirar = null, gesto = -1e9; const alInicio = y => M.secciones.find(s => Math.abs(s.tope - y) <= 2)?.el;
/* Quien acaba de mover la rueda, el dedo o una tecla ya se está yendo, aunque la página todavía no se haya movido: no se lo devuelve al inicio. Con Ctrl es zoom, y ahí sí se queda en su sección */
const mueve = e => { if (e.ctrlKey || e.metaKey || e.type === 'keydown' && !/^(Arrow|Page|Home|End|Tab| )/.test(e.key)) return; gesto = performance.now(); alGirar = null; }, sinGesto = () => performance.now() - gesto > 400;
export function mide() {
  M.antesDeMedir?.();
  const enIntro = raiz.classList.contains('intro'); if (enIntro) raiz.classList.add('intro-mide');
  const cual = [raiz.dataset.size, innerHeight > 500, document.styleSheets.length].join(); if (cual !== cualCorte) { cualCorte = cual; corte = window.cortes?.() || 1; } // va antes de medir nada: con la letra grande cambia el diseño entero. Recorre todo el CSS, así que solo si algo cambió
  for (const e of enCamino) e.sigue?.(0, null, 0); enCamino = []; // lo que va en camino vuelve a su lugar, para medirlo ahí
  // lo de arriba se encogió y el navegador recortó el scroll: donde se estaba ya no existe (Contacto, al llegar los dibujos de Visitas). Según llegue antes la medida o el cuadro, ese lugar está en M.y o en M.yAntes. El largo es el de la página y no scrollHeight: al leer, el lienzo va puesto más abajo y lo estira, así que parecía que nada se había encogido
  const largo = Math.round(document.body.getBoundingClientRect().height), fondo = largo - innerHeight, era = M.y > fondo + 1 ? M.y : M.yAntes, recortado = era > fondo + 1 && scrollY >= fondo - 1;
  const puesta = !M.abierta && !salto && (alGirar || sinGesto() && Math.abs(scrollY - M.y) <= 1 && alInicio(M.y) || [...document.querySelectorAll('section[data-escena]')].find(el => Math.abs(el.offsetTop - scrollY) <= 2) // si se está justo al inicio de una sección, ahí se queda aunque cambie lo de arriba
    || recortado && alInicio(era)); alGirar = null;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  M.ancho = raiz.clientWidth - (raiz.classList.contains('abierto') ? parseFloat(raiz.style.getPropertyValue('--sb')) || 0 : 0); M.alto = innerHeight; M.celular = M.ancho < 768 * corte;
  const alto = lienzo.clientHeight; const lw = Math.round(M.ancho * dpr), lh = Math.round(alto * dpr); lienzo.style.width = `${M.ancho}px`; if (lienzo.width !== lw || lienzo.height !== lh) { lienzo.width = lw; lienzo.height = lh; } M.dpr = dpr; M.altoLienzo = alto; M.fondo = Math.max(0, document.body.offsetHeight - alto);
  raiz.style.setProperty('--cab', `${$('#barra').offsetHeight}px`); Object.values(M.escenas).forEach(e => e.acomoda?.(M));
  if (puesta && Math.abs(puesta.offsetTop - scrollY) > 2) scrollTo({ top: puesta.offsetTop, behavior: 'instant' });
  M.secciones = [...document.querySelectorAll('section[data-escena]')].map(el => ({ el, id: el.dataset.escena, tope: el.offsetTop, alto: el.offsetHeight, texto: [...el.querySelectorAll('[data-texto]')], marco: el.querySelector('.marco') }));
  for (const s of M.secciones) { // el rectángulo de la figura lo decide el CSS, con la sección puesta en su lugar
    const e = M.escenas[s.id]; if (!e) continue; const r = s.marco.getBoundingClientRect(), t = s.el.getBoundingClientRect();
    e.marco = { x: r.left, y: r.top - t.top, w: r.width, h: r.height }; conColor(s.id, () => { e.mide?.(M); }); // con sus colores
  }
  if (M.abierta) scrollTo({ top: M.secciones.find(s => s.id === M.abierta).tope, behavior: 'instant' }); // al girar el teléfono con un proyecto abierto, la página de atrás sigue en su sección
  trama.mide(M); tejido = null; parejas.clear(); rumbos.clear(); tejidos.clear(); midePuntosIntro(); if (enIntro) raiz.classList.remove('intro-mide');
  if (salto?.tipo === 'lejos') { if (salto.saltado) scrollTo({ top: M.secciones[salto.b].tope, behavior: 'instant' }); if (!salto.fantasma) { const sA = M.secciones[salto.a]; salto.dyA = -Math.max(0, Math.min(salto.yOrig, sA.tope + sA.alto - M.alto) - sA.tope); } M.y = scrollY; } else if (salto?.tipo === 'vecino') { salto.y1 = M.secciones[salto.b].tope; M.y = scrollY; } else M.u.fija(posicion());
  M.pide();
  M.alMedir.forEach(g => g());
}
/* En qué escena va el scroll: 0 la primera, 1 la segunda, y con decimales entre medio */
function posicion() { const y = scrollY; if (y !== M.y) M.yAntes = M.y; M.y = y; /* se lee una vez por cuadro y antes de cambiar nada: después obliga a recalcular la página entera */let u = 0; for (let j = 1; j < M.secciones.length; j++) u += tramo(M.secciones[j].tope - M.alto, M.secciones[j].tope, y); return u; }

/* ---------- color ---------- */
/* Si la tinta pasa de oscura a clara, cruza rápido y cuando el fondo ya está del lado oscuro: así a mitad de camino se sigue viendo */
const claro = l => luz(l[0]) > luz(l[1]);
const giraTinta = (a, b, f) => claro(a) === claro(b) ? suave(f) : suave(claro(a) ? tramo(.54, .68, f) : tramo(.32, .46, f));
const suColor = id => { const [fondo, tinta, toque] = paleta(id, M.tema(), raiz.dataset.contrast === 'high'); return { fondo, tinta, toque, clave: [fondo, tinta, toque].join() }; };
/* Hace algo con los colores propios de una escena, aunque en pantalla se estén mezclando */
export const conColor = (id, g) => { const antes = M.color; M.color = suColor(id); try { return g(M.color); } finally { M.color = antes; } };
/* Cambiar un color en la raíz recalcula el estilo de toda la página. En camino se cambia solo en lo que está a la vista, y en la raíz al llegar. */
const MEZCLAS = { '--suave': 'color-mix(in srgb, var(--tinta) 78%, var(--fondo))', '--raya': 'color-mix(in srgb, var(--tinta) 22%, var(--fondo))', '--velo': 'color-mix(in srgb, var(--fondo) 82%, transparent)' }; // las mismas de estilo.css
const TONOS = ['--fondo', '--tinta', '--toque'], tenidos = new Set();
function tine(l, c) {
  for (const e of tenidos) if (!l?.includes(e)) { [...TONOS, ...Object.keys(MEZCLAS), 'color'].forEach(v => e.style.removeProperty(v)); tenidos.delete(e); }
  if (!l) { TONOS.forEach((v, j) => raiz.style.setProperty(v, c[j])); return; }
  for (const e of l) { TONOS.forEach((v, j) => e.style.setProperty(v, c[j])); if (!tenidos.has(e)) { tenidos.add(e); for (const v in MEZCLAS) e.style.setProperty(v, MEZCLAS[v]); e.style.color = 'var(--tinta)'; } }
}
let iba = null; const filos = document.querySelectorAll('.filo'); // de ahí saca Safari el color de sus barras: sitio/estilo.css
function colores(i, j, f, palA) {
  const alto = raiz.dataset.contrast === 'high', tema = M.tema(), a = palA || paleta(M.secciones[i].id, tema, alto), s = j >= 0 && j !== i ? M.secciones[j] : null;
  const b = s && f > 0 ? paleta(s.id, tema, alto) : a, kt = giraTinta(a, b, f);
  let c = f > 0 && s ? a.map((v, z) => mezcla(v, b[z], z ? kt : suave(f))) : a;
  if (temaAnim) {
    const q = temaAnim.p, ktt = giraTinta(temaAnim.de, c, q);
    c = temaAnim.de.map((v, z) => mezcla(v, c[z], z ? ktt : suave(q)));
  }
  const clave = c.join(), va = !M.abierta && f > 0 && f < 1 && s && !document.querySelector('[popover]:popover-open');
  if (M.color?.clave === clave && va === iba) return; iba = va; M.color = { fondo: c[0], tinta: c[1], toque: c[2], clave };
  document.body.style.background = c[0]; raiz.style.backgroundColor = c[0]; filos.forEach(e => { e.style.backgroundColor = c[0]; }); tine(va ? [...document.querySelectorAll('#barra, #menu, #lista'), M.secciones[i].el, s.el] : null, c);
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = c[0]; }); M.alCambiar.forEach(g => g());
}
/* Repinta todo síncronamente dentro de View Transitions para que el lienzo y el DOM entren juntos al nuevo tema */
export function repintaTema() {
  saltoObsTema = true; temaAnim = null; M.color = null; M.repintando = true;
  try {
    mide();
    if (cuadroId) { cancelAnimationFrame(cuadroId); cuadroId = 0; }
    const sigue = dibuja(performance.now());
    if (sigue) cuadroId = requestAnimationFrame(cuadro);
  } finally { M.repintando = false; }
}
/* Respaldo sin View Transitions: mezcla los colores del lienzo y de la raíz en 0,42 s */
export function animaTema(desde) {
  if (!desde || quieto()) { M.color = null; mide(); return; }
  saltoObsTema = true;
  temaAnim = { de: desde, t0: 0, p: 0, dura: .42 };
  M.color = null; mide(); M.pide();
}

/* ---------- dibujo de puntos: un trazo por color y nivel de opacidad ---------- */
const TINTAS = ['tinta', 'toque', 'fondo']; // el color de un punto: 0, 1 o 2
const X = new Float32Array(N), Y = new Float32Array(N), R = new Float32Array(N), A = new Float32Array(N), H = new Float32Array(N), C = new Uint8Array(N), nivel = new Uint8Array(N);
function pinta(x, y, r, a, c, n, dy = 0, alfa = 1, h) { // h: qué parte del radio va vacía
  const hay = new Set(); for (let i = 0; i < n; i++) { const v = r[i] < .15 ? 0 : Math.round(limita(a[i] * alfa) * 16); nivel[i] = v ? v * 3 + c[i] : 0; if (v) hay.add(nivel[i]); }
  for (const q of hay) {
    ctx.globalAlpha = (q / 3 | 0) / 16; ctx.fillStyle = M.color[TINTAS[q % 3]]; ctx.beginPath();
    for (let i = 0; i < n; i++) if (nivel[i] === q) { ctx.moveTo(x[i] + r[i], y[i] + dy); ctx.arc(x[i], y[i] + dy, r[i], 0, 6.2832); const v = h[i] * r[i]; if (v > .1) { ctx.moveTo(x[i] + v, y[i] + dy); ctx.arc(x[i], y[i] + dy, v, 6.2832, 0, true); } }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
/* Lo que comparten dos escenas. Se empareja al empezar el tramo y solo se vuelve a medir si alguna de las dos sigue contando su historia. */
const firma = (...l) => l.map(({ l, p, dy, fondo }) => [dy, fondo, ...l.map(o => [o.c, o.g, o.a, o.p.reduce((s, v, i) => s + v * (i % 7 + 1), 0)]), ...p.flatMap(o => [o.x, o.y, o.w, o.h, o.r, o.f, o.b, o.a])].join()).join('|'); // para saber si lo que hay en pantalla sigue siendo lo mismo
const tejidos = new Map(), corta = s => s.alto <= M.alto + 8; // los ya armados; de una sección larga no, porque lo que se ve depende de hasta dónde se leyó
let tejido = null, enCamino = [], movida = false; const parejas = new Map(); // quién va con quién no cambia mientras no cambie la medida: al volver a pasar no se busca de nuevo
const comparte = e => e.lineas && e.piezas, dyFin = s => -Math.max(0, Math.min(M.y, s.tope + s.alto - M.alto) - s.tope); // de una sección larga se sale desde su final
/* y: en qué scroll se pregunta. En un salto lejano cada lado tiene el suyo: lo que entrega Sobre mí depende de hasta dónde se leyó */
const enScroll = (y, g) => { if (y === undefined) return g(); const antes = M.y; M.y = y; try { return g(); } finally { M.y = antes; } };
const de = (s, dy, y) => enScroll(y, () => s.escena && !M.escenas[s.id] ? { l: s.escena.lineas(), p: s.escena.piezas(), dy, fondo: s.fondo || M.color.fondo, alto: M.altoLienzo } : conColor(s.id, ({ fondo }) => { const e = M.escenas[s.id]; return { l: e.lineas(), p: e.piezas(), dy, fondo, alto: M.altoLienzo }; }));
const alSalir = (s, g) => { const e = M.escenas[s.id]; e.saliendo = true; try { return g(e); } finally { e.saliendo = false; } }; // como queda la escena al terminar de leer su sección
const sueltos = (s, e) => conColor(s.id, () => { const b = { x: new Float32Array(e.n), y: new Float32Array(e.n), r: new Float32Array(e.n), a: new Float32Array(e.n), c: new Uint8Array(e.n), h: new Float32Array(e.n) }; e.puntos(b, e.contada); return b; });
function teje(a, b, vivas, ya, yb) {
  const clave = `${a.id} ${b.id}`; if (tejido?.clave === clave && !vivas && !movida && tejido.da === a.dy && tejido.db === b.dy /* en una sección larga lo que sale depende de hasta dónde se leyó */) return tejido; movida = vivas; const ea = a.escena || M.escenas[a.id], eb = b.escena || M.escenas[b.id];
  const x = de(a, a.dy, ya), y = de(b, b.dy, yb), hecho = tejidos.get(clave); if (!vivas && tejido?.clave !== clave && hecho?.firma === firma(x, y)) { tejido = hecho; tejido.da = a.dy; tejido.db = b.dy; rumbo(ea, eb, ea.b, eb.b, a.dy, true); return tejido; }
  if (tejido?.clave === clave) tejido.teje(x, y); else { tejido = new Tejido(x, y, parejas.get(clave)); tejido.clave = clave; rumbo(ea, eb, ea.b, eb.b, a.dy, true); } tejido.da = a.dy; tejido.db = b.dy; parejas.set(clave, { l: tejido.parejas, na: tejido.na, nb: tejido.nb }); if (vivas || !corta(a) || !corta(b)) tejidos.delete(clave); else { tejido.firma = firma(x, y); tejidos.set(clave, tejido); } return tejido;
}
/* Buscar las parejas es lo único que pesa. Se hace en los ratos libres, de a un tramo, para que al bajar ya estén. */
let libre0 = 0;
function adelanta() {
  if (libre0 || quieto() || M.abierta) return; const falta = M.secciones.findIndex((s, j) => { const q = M.secciones[j + 1]; return q && [s, q].every(v => M.escenas[v.id] && comparte(M.escenas[v.id])) && !parejas.has(`${s.id} ${q.id}`); }); if (falta < 0) return;
  libre0 = 1; (window.requestIdleCallback || setTimeout)(() => { libre0 = 0; const a = M.secciones[falta], b = M.secciones[falta + 1]; if (!b || tejido || salto || M.abierta) return; const clave = `${a.id} ${b.id}`, [x, y] = alSalir(a, () => [de(a, dyFin(a)), de(b, dyFin(b))]), t = new Tejido(x, y); parejas.set(clave, { l: t.parejas, na: t.na, nb: t.nb }); alSalir(a, e => rumbo(e, M.escenas[b.id], sueltos(a, e), sueltos(b, M.escenas[b.id]), dyFin(a))); if (corta(a) && corta(b)) { t.clave = clave; t.firma = firma(x, y); tejidos.set(clave, t); } adelanta(); }, { timeout: 3000 });
}
/* Lleva un elemento de la página a donde va su pieza. casa: dónde está en su sección, en reposo; sin caja, vuelve a su lugar */
/* suelto: el elemento ya va suelto en su sección (absolute), así que en camino se fija a la pantalla como el lienzo. En el celular el scroll le llega tarde al código, y compensarlo a mano deja al elemento corrido de su pieza. */
const FIJA = ['position', 'left', 'top', 'right', 'bottom', 'width', 'height', 'margin'], fijos = new Map();
export function lleva(el, casa, caja, tope, op = 1, suelto = false) {
  if (!caja) { const f = fijos.get(el); if (f) { FIJA.forEach((v, i) => { el.style[v] = f.antes[i]; }); fijos.delete(el); } el.style.transform = el.style.pointerEvents = el.style.opacity = el.style.transition = ''; return; }
  let f = fijos.get(el); if (suelto && !f) { const r = el.getBoundingClientRect(); f = { x: r.left - casa.x, y: r.top + scrollY - tope - casa.y, antes: FIJA.map(v => el.style[v]) }; fijos.set(el, f); ['fixed', '0', '0', 'auto', 'auto', `${r.width}px`, `${r.height}px`, '0'].forEach((v, i) => { el.style[FIJA[i]] = v; }); }
  const s = caja.w / casa.w; el.style.transition = 'none'; /* va pegado al scroll, sin atraso */ el.style.transformOrigin = '0 0'; el.style.transform = `translate(${(caja.x + (f ? f.x : -casa.x)).toFixed(2)}px,${(caja.y + (f ? f.y : M.y - casa.y - tope)).toFixed(2)}px)${Math.abs(s - 1) > 1e-4 ? ` scale(${s.toFixed(4)})` : ''}`; el.style.opacity = op.toFixed(3); el.style.pointerEvents = op > .6 ? '' : 'none';
}
/* p, q y o: el bloque donde van los puntos en una pantalla, en la otra y ahora. Si las dos figuras caben en su bloque, viajan dentro de él y nunca se asoman. */
function viaje(ea, eb, f, da, db, junto) {
  const { i: I, j: J, t: T } = rumbo(ea, eb, ea.b, eb.b, da), a = ea.b, b = eb.b; let bajo = -1e9; for (let i = 0; i < ea.n; i++) if (a.y[i] > bajo) bajo = a.y[i];
  if (junto && bajo + da < junto.p.y) { // la figura quedó arriba de la pantalla, pero su bloque nace de otro que sí se ve (un dibujo del muro que se vuelve el código): los puntos brotan dentro de él y crecen con él, en vez de llegar por su cuenta
    const { q: z, o } = junto, s = o.w / z.w, crece = suave(tramo(.25, .85, f)); for (let q = 0; q < N; q++) { const j = J[q]; X[q] = o.x + (b.x[j] - z.x) / z.w * o.w; Y[q] = o.y + (b.y[j] + db - z.y) / z.h * o.h; R[q] = b.r[j] * s * crece; A[q] = b.a[j]; H[q] = b.h[j]; C[q] = b.c[j]; } pinta(X, Y, R, A, C, N, 0, 1, H); return;
  }
  if (!junto && bajo + da < -24) { da = -24 - bajo; f = 1 - (1 - f) ** 1.9; } // si la figura quedó arriba de la pantalla, entra entera desde el borde, y antes
  for (let q = 0; q < N; q++) { const i = I[q], j = J[q], e = suave(limita((f - T[q]) / DURA)); X[q] = mete(a.x[i], b.x[j], e); Y[q] = mete(a.y[i] + da, b.y[j] + db, e); R[q] = mete(a.r[i], b.r[j], e); A[q] = mete(a.a[i], b.a[j], e); H[q] = mete(a.h[i], b.h[j], e); C[q] = e < .5 ? a.c[i] : b.c[j]; }
  if (junto) { const { p, q: z, o } = junto; for (let q = 0; q < N; q++) { const i = I[q], j = J[q], e = suave(limita((f - T[q]) / DURA)); X[q] = o.x + mete((a.x[i] - p.x) / p.w, (b.x[j] - z.x) / z.w, e) * o.w; Y[q] = o.y + mete((a.y[i] + da - p.y) / p.h, (b.y[j] + db - z.y) / z.h, e) * o.h; } }
  pinta(X, Y, R, A, C, N, 0, 1, H);
}

/* Captura el cuadro visual actual para redirigir un salto a mitad de camino sin saltos */
function capturaFantasma(fActual) {
  const id = `__salto${++saltoSeq}`, b = { x: X.slice(), y: Y.slice(), r: R.slice(), a: A.slice(), c: C.slice(), h: H.slice() };
  const lin = tejido ? tejido.hilos.map(h => {
    const p = new Array(2 * h.n); for (let i = 0; i < h.n; i++) { p[2 * i] = h.X[i]; p[2 * i + 1] = h.Y[i]; }
    return { p, g: Math.max(.2, mete(h.g0, h.g1, h.e)), c: h.c(tejido.q), a: mete(h.a0, h.a1, h.e), s: fActual < .5 ? h.s0 : h.s1 };
  }) : [{ p: [M.ancho / 2, M.alto / 2, M.ancho / 2, M.alto / 2], g: 1, c: M.color.tinta, a: 0 }];
  const pz = tejido ? tejido.piezas.map((z, idx) => ({ id: `p${idx}`, ...z.o })) : [{ id: 'p0', x: M.ancho / 2, y: M.alto / 2, w: 1, h: 1, r: 0, f: null, b: null, a: 0 }];
  return { id, n: N, b, avanza: () => false, puntos: () => {}, lineas: () => lin, piezas: () => pz };
}
function limpiaFantasmas() { for (const m of [parejas, rumbos, tejidos]) for (const k of m.keys()) if (k.startsWith('__salto')) m.delete(k); }
function finSalto() {
  if (!salto) return;
  raiz.style.scrollSnapType = '';
  for (const e of enCamino) e.sigue?.(0, null, 0); enCamino = []; tejido = null;
  if (salto.fantasma) limpiaFantasmas();
  salto = null; M.saltando = false;
}
function cortaSaltoPorUsuario() {
  if (!salto) return;
  const eraLejos = salto.tipo === 'lejos';
  finSalto();
  if (eraLejos) M.u.fija(posicion());
  M.activa = null; // la lista marcaba el destino: el próximo cuadro vuelve a marcar donde de verdad se quedó
  M.pide();
}

/* Mientras se lee una sección, el lienzo va en la página y no fijo: así el teléfono lo mueve junto con el texto, aunque el código se entere tarde del scroll. En camino vuelve a quedar fijo. Devuelve cuánto se corre lo que se dibuja. */
let enPagina = false;
function posa(lee) {
  if (lee !== enPagina) { enPagina = lee; lienzo.style.position = lee ? 'absolute' : ''; lienzo.style.bottom = lee ? 'auto' : ''; if (!lee) lienzo.style.transform = ''; }
  if (!lee) return 0; const y = Math.round(limita(M.y, 0, M.fondo)); lienzo.style.transform = `translateY(${y}px)`; return M.y - y;
}
/* Al entrar leyendo en una sección larga ya no queda viaje: a 60 % de la pantalla del borde por donde se llegó (o al 80 % de lo que hay que leer, si es menos), se terminó. Si no, un deslizón largo sigue transformando lo que ya pasó. */
function apura() {
  const { u } = M, j = Math.round(u.meta), s = M.secciones[j], d = u.v - u.meta, largo = s.alto - M.alto; if (!d || Math.abs(u.meta - j) > 1e-6 || largo <= 8) return;
  const deja = 1 - tramo(0, Math.min(M.alto * .6, largo * .8), d < 0 ? M.y - s.tope : s.tope + largo - M.y); if (Math.abs(d) <= deja) return;
  if (!deja) { u.fija(u.meta); return; } u.v = u.meta + Math.sign(d) * deja; u.vel = Math.sign(u.vel) * Math.min(Math.abs(u.vel), u.w * deja);
}

/* ---------- el cuadro ---------- */
function cuadro(ahora) { dibujando = true; otro = false; let sigue = false; try { sigue = dibuja(ahora); } finally { dibujando = false; } if (sigue || otro) cuadroId = requestAnimationFrame(cuadro); }
function dibuja(ahora) { // devuelve si hace falta otro cuadro
  cuadroId = 0; const dt = antes ? Math.min((ahora - antes) / 1000, .05) : 1 / 60; antes = ahora; let vivo = false;
  if (!M.secciones.length) return false; const conMano = pasoMano(ahora);
  if (temaAnim) {
    if (quieto()) temaAnim = null;
    else { if (!temaAnim.t0) temaAnim.t0 = ahora; temaAnim.p = limita((ahora - temaAnim.t0) / 1000 / temaAnim.dura); if (temaAnim.p >= 1) temaAnim = null; else vivo = true; }
  }
  if (quieto()) M.k.fija(M.k.meta); else vivo = M.k.paso(dt, .0008) || vivo;
  const max = M.secciones.length - 1, k = limita(M.k.v);

  /* Salto lejano directo: transforma origen en destino sin pasar por las escenas del medio */
  if (salto?.tipo === 'lejos') {
    if (!salto.t0) salto.t0 = ahora;
    const raw = limita((ahora - salto.t0) / 1000 / salto.dura), f = salto.f = curvaSalto(raw);
    M.saltando = true;
    const iA = salto.a, iB = salto.b, sOrig = M.secciones[iA], sDest = M.secciones[iB];
    const corteScroll = salto.fantasma ? .22 : .32;
    if (f >= corteScroll && !salto.saltado) {
      salto.saltado = true;
      scrollTo({ top: sDest.tope, behavior: 'instant' });
      M.y = scrollY; M.u.fija(iB);
    }
    colores(iA, iB, f, salto.colorA);
    { const s = salto.saltado ? sDest : sOrig; raiz.classList.toggle('corrida', !M.abierta && s.alto > M.alto + 8 && !salto.saltado && M.y > s.tope + 8); raiz.classList.toggle('pasa-bajo', !M.abierta && s.alto > M.alto + 8); }
    if (intro.activa()) intro.avanza(dt); posa(false); mano.calma = 0; pasa(mete(iA, iB, f));
    const sa = salto.fantasma ? { id: salto.fantasma.id, el: sOrig.el, tope: sOrig.tope, alto: sOrig.alto, escena: salto.fantasma, fondo: salto.colorA[0], dy: 0 } : sOrig;
    const pares = [[sa, 1 - f], [sDest, f]].filter(p => p[0] && p[1] > .001);
    ctx.setTransform(M.dpr, 0, 0, M.dpr, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, M.ancho, M.altoLienzo);
    trama.entrada(intro.fondo()); trama.pinta(iA, iB, f, M.color.fondo, suColor, k, -salto.dyA, -salto.dyB);
    let vivas = false; const yReal = M.y;
    for (const p of pares) {
      const esA = p[0] === sa, e = p[0].escena = esA && salto.fantasma ? salto.fantasma : M.escenas[p[0].id];
      p.dy = p[0].dy = esA ? (salto.fantasma ? 0 : salto.dyA) : salto.dyB;
      if (!e) continue;
      M.y = esA ? salto.yOrig : sDest.tope;
      vivas = e.avanza(dt, k) || vivas; e.puntos(e.b); intro.aplica(e);
    }
    M.y = yReal; vivo = vivas || vivo;
    const [pa, pb] = pares, va = pb && [pa, pb].every(p => p[0].escena && comparte(p[0].escena)) ? teje(pa[0], pb[0], vivas, salto.yOrig, sDest.tope) : null;
    for (const e of enCamino) if (!va || !pares.some(p => p[0].escena === e)) e.sigue?.(0, null, 0); enCamino = va ? pares.map(p => p[0].escena) : []; if (!va) tejido = null;
    const capa = (nombre, p) => { const e = p[0].escena; let a = va ? tramo(.75, 1, p[1]) : pares.length > 1 ? tramo(.6, 1, p[1]) : 1; if (intro.es(e?.id)) a *= intro.capas(); if (e?.[nombre] && a > 0) { M.y = p[0] === sa ? salto.yOrig : sDest.tope; ctx.save(); ctx.translate(0, p.dy); ctx.globalAlpha = a; e[nombre](ctx, a, va && p.cajas); ctx.restore(); M.y = yReal; } };
    if (va) {
      const alto = raiz.dataset.contrast === 'high', tema = M.tema(), pal = [salto.colorA || paleta(sOrig.id, tema, alto), paleta(sDest.id, tema, alto)];
      va.mueve(f, giraTinta(...pal, f)); pa.cajas = va.cajasA; pb.cajas = va.cajasB;
      for (const p of pares) { const e = p[0].escena; M.y = p[0] === sa ? salto.yOrig : sDest.tope; e.campo?.(ctx, 1 - p[1]); e.sigue?.(1 - p[1], p.cajas, p[0].tope); M.y = yReal; }
    }
    pares.forEach(p => capa('debajo', p));
    if (va) { va.pintaPiezas(ctx, false); for (const p of pares) if (p[0].escena.entre) { ctx.save(); p[0].escena.entre(ctx, 1 - p[1], p.cajas); ctx.restore(); } va.pintaTelas(ctx); va.pintaLineas(ctx); }
    if (pb && pa[0].escena && pb[0].escena) viaje(pa[0].escena, pb[0].escena, va ? va.tiempo(f) : f, pa.dy, pb.dy, va?.junto);
    else for (const p of pares) { const e = p[0].escena; if (e) pinta(e.b.x, e.b.y, e.b.r, e.b.a, e.b.c, e.n, p.dy, p[1], e.b.h); }
    if (va) { va.pintaLineas(ctx, true); va.pintaPiezas(ctx, true); }
    pares.forEach(p => capa('encima', p));
    /* Textos: los del origen se van en el primer 30 %, el scroll salta en silencio y los del destino llegan en el último 35 % */
    M.secciones.forEach((s, j) => {
      let op = 0;
      if (j === iA && !salto.saltado && (!salto.fantasma || salto.textoSale === iA)) op = suave(1 - tramo(0, salto.fantasma ? .2 : .3, f));
      else if (j === iB && salto.saltado) op = suave(tramo(.65, 1, f));
      const a = op.toFixed(3);
      if (s.op !== a) { s.op = a; s.texto.forEach(e => { if (e.dataset.pieza !== undefined && !quieto()) return; e.style.opacity = a === '1.000' ? '' : a; e.style.pointerEvents = op > .5 ? '' : 'none'; }); }
    });
    proyecto(k);
    if (raw >= 1) {
      if (!salto.saltado) { scrollTo({ top: sDest.tope, behavior: 'instant' }); M.y = scrollY; }
      const dest = iB; finSalto(); M.u.fija(dest);
      const act = M.escenas[sDest.id]; if (M.activa !== act) { M.activa?.pausa?.(); M.activa = act; reposo = 0; marcaLista(sDest.id); }
      return true; // un cuadro final en reposo para fijar colores en la raíz y arrancar la escena destino
    }
    return true;
  }

  /* Viaje entre vecinas animado por el motor (clic, flechas o enlace) */
  if (salto?.tipo === 'vecino') {
    if (!salto.t0) salto.t0 = ahora;
    const raw = limita((ahora - salto.t0) / 1000 / salto.dura), q = curvaSalto(raw);
    scrollTo({ top: mete(salto.y0, salto.y1, q), behavior: 'instant' });
    M.u.fija(posicion());
    if (raw >= 1) { scrollTo({ top: salto.y1, behavior: 'instant' }); finSalto(); M.u.fija(posicion()); }
    else vivo = true;
  } else {
    M.u.w = tocando ? W_DEDO : W_IMAN;
    M.u.meta = posicion(); if (quieto() || raiz.classList.contains('cargando')) M.u.fija(M.u.meta); /* bajo la pantalla de carga no hay viaje: el navegador llega a la dirección con # cuando el motor ya partió, y el fondo pasaba por los colores del camino */ else { vivo = M.u.paso(dt) || vivo; apura(); }
  }

  const u = limita(M.u.v, 0, max), i = Math.min(Math.floor(u), Math.max(0, max - 1)), f = max ? u - i : 0;
  const cerca = Math.round(u), firme = !salto && Math.abs(M.u.meta - Math.round(M.u.meta)) < .02 && Math.abs(u - cerca) < .02, act = M.escenas[M.secciones[cerca].id];
  colores(i, i + 1, f); { const s = M.secciones[cerca]; raiz.classList.toggle('corrida', !M.abierta && s.alto > M.alto + 8 && M.y > s.tope + 8); raiz.classList.toggle('pasa-bajo', !M.abierta && s.alto > M.alto + 8); } // al leer una sección larga, el menú y la lista llevan fondo; donde el texto puede pasar bajo la lista, ella siempre
  if (intro.activa()) { if (!intro.es(M.abierta || M.secciones[cerca].id) || Math.abs(M.u.meta - cerca) > .02) intro.corta(); vivo = intro.avanza(dt) || vivo; }
  pasa(u); { const c = 1 - tramo(.01, .1, Math.abs(u - cerca)); mano.calma = Math.min(c, mano.calma + dt / .15); if (mano.calma < c) vivo = true; } /* se va con la página y vuelve de a poco: al terminar un salto, la reacción no aparece de golpe */ mano.dy = Math.max(0, M.y - M.secciones[cerca].tope); if (conMano && act?.reacciona && mano.calma > 0) vivo = true;
  // la historia parte cuando la escena ya está en su lugar, y solo la primera vez
  if (M.activa !== act) { M.activa?.pausa?.(); M.activa = act; reposo = 0; if (!salto) marcaLista(M.secciones[cerca].id); }
  if (firme && act && !act.contada && !raiz.classList.contains('cargando') && !intro.activa()) { reposo += dt; if (reposo > .08 || quieto()) { act.contada = true; quieto() ? act.final() : act.arranca(); (window.requestIdleCallback || setTimeout)(() => { if (!M.abierta && caja.hidden) prepara(act.id); }, { timeout: 2000 }); } else vivo = true; }

  const pares = [[M.secciones[i], 1 - f], [M.secciones[i + 1], f]].filter(p => p[0] && p[1] > (Math.abs(M.u.meta - cerca) > 1e-6 ? 0 : .001)); // apenas se mueve la página ya es un viaje: si no, el primer cuadro sube con ella y el siguiente vuelve
  const corre = posa(pares.length === 1 && !salto && !M.abierta && !k); ctx.setTransform(M.dpr, 0, 0, M.dpr, 0, corre * M.dpr); ctx.globalAlpha = 1; ctx.clearRect(0, -corre, M.ancho, M.altoLienzo); trama.entrada(intro.fondo()); trama.pinta(i, i + 1, f, M.color.fondo, suColor, k);
  let vivas = false; for (const p of pares) { const e = p[0].escena = M.escenas[p[0].id]; p.dy = p[0].dy = pares.length > 1 && !quieto() ? dyFin(p[0]) : -Math.max(0, M.y - p[0].tope); if (!e) continue; vivas = e.avanza(dt, k) || vivas; e.puntos(e.b); intro.aplica(e); } vivo = vivas || vivo;
  const [pa, pb] = pares, va = pb && !quieto() && [pa, pb].every(p => p[0].escena && comparte(p[0].escena)) ? teje(pa[0], pb[0], vivas) : null;
  for (const e of enCamino) if (!va || !pares.some(p => p[0].escena === e)) e.sigue?.(0, null, 0); enCamino = va ? pares.map(p => p[0].escena) : []; if (!va) tejido = null;
  if (vivas && !pb) for (const c of parejas.keys()) if (c.split(' ').includes(pa[0].id)) { parejas.delete(c); rumbos.delete(c); tejidos.delete(c); } // la historia cambió lo que hay: se vuelven a buscar cuando descanse
  // en camino, lo que va dentro de las piezas se va en el primer cuarto y llega en el último
  const capa = (nombre, p) => { const e = p[0].escena; let a = va ? tramo(.75, 1, p[1]) : pares.length > 1 ? tramo(.6, 1, p[1]) : 1; if (intro.es(e?.id)) a *= intro.capas(); if (e?.[nombre] && a > 0) { ctx.save(); ctx.translate(0, p.dy); ctx.globalAlpha = a; e[nombre](ctx, a, va && p.cajas); ctx.restore(); } };
  if (va) { const pal = [paleta(pa[0].id, M.tema(), raiz.dataset.contrast === 'high'), paleta(pb[0].id, M.tema(), raiz.dataset.contrast === 'high')]; va.mueve(f, giraTinta(...pal, f)); pa.cajas = va.cajasA; pb.cajas = va.cajasB; for (const p of pares) { const e = p[0].escena; e.campo?.(ctx, 1 - p[1]); e.sigue?.(1 - p[1], p.cajas, p[0].tope); } }
  pares.forEach(p => capa('debajo', p)); if (va) { va.pintaPiezas(ctx, false); for (const p of pares) if (p[0].escena.entre) { ctx.save(); p[0].escena.entre(ctx, 1 - p[1], p.cajas); ctx.restore(); } va.pintaTelas(ctx); va.pintaLineas(ctx); }
  if (pb && pa[0].escena && pb[0].escena) { if (quieto()) for (const p of pares) { const e = p[0].escena; pinta(e.b.x, e.b.y, e.b.r, e.b.a, e.b.c, e.n, p.dy, tramo(.5, 1, p[1]), e.b.h); } else viaje(pa[0].escena, pb[0].escena, va ? va.tiempo(f) : f, pa.dy, pb.dy, va?.junto); }
  else for (const p of pares) { const e = p[0].escena; if (e) pinta(e.b.x, e.b.y, e.b.r, e.b.a, e.b.c, e.n, p.dy, p[1], e.b.h); }
  { const s = intro.sobran(); if (s?.n) pinta(s.x, s.y, s.r, s.a, s.c, s.n, 0, 1, s.h); }
  if (va) { va.pintaLineas(ctx, true); va.pintaPiezas(ctx, true); } pares.forEach(p => capa('encima', p));

  // los textos se van con el scroll real (van en la página: si no, suben opacos sobre la barra) y no llegan antes que la figura (M.u)
  M.secciones.forEach((s, j) => { const a = String(suave(tramo(quieto() ? .62 : M.celular && (Math.max(u, M.u.meta) > j || M.escenas[s.id]?.pegado) ? .88 : .74, 1, 1 - Math.max(Math.abs(u - j), Math.abs(M.u.meta - j)))).toFixed(3)); if (s.op !== a) { s.op = a; s.texto.forEach(e => { if (e.dataset.pieza !== undefined && !quieto()) return; e.style.opacity = a === '1.000' ? '' : a; e.style.pointerEvents = a > .5 ? '' : 'none'; }); } }); // en celular el texto va bajo la figura: el que sube hacia ella se apaga antes
  proyecto(k);
  if (!vivo && !pb && !salto) adelanta(); return vivo;
}

/* ---------- abrir y cerrar un proyecto: la misma cantidad k va y vuelve por el mismo camino ---------- */
const caja = $('#proyecto'), hoja = $('#hoja'), ventana = $('#ventana'), portada = $('#contenido'), lista = $('#lista'), volver = $('#volver'); let vuelve = null, opk = '', montada = null;
/* El proyecto se arma antes de que lo pidan, para que abrirlo sea solo movimiento */
const prepara = id => { const e = M.escenas[id]; if (!e?.monta || montada === id) return; $('#ventana-dentro').replaceChildren(); hoja.replaceChildren(); /* que no quede nada del proyecto anterior */ e.monta({ ventana: $('#ventana-dentro'), hoja }); montada = id; };
function proyecto(k) {
  const id = M.abierta || caja.dataset.id; if (!id) return;
  if (!M.abierta && k < .002) { M.escenas[id].alCerrar?.(); caja.hidden = true; delete caja.dataset.id; portada.inert = lista.inert = false; portada.style.opacity = lista.style.opacity = ''; raiz.classList.remove('abierto'); opk = ''; vuelve?.focus({ preventScroll: true }); vuelve = null; return; }
  M.escenas[id].abre?.(k);
  const o = k.toFixed(4); if (o === opk) return; opk = o;
  portada.style.opacity = lista.style.opacity = 1 - tramo(0, .4, k);
  hoja.style.transform = k < 1 ? `translateY(${((1 - k) * M.alto).toFixed(1)}px)` : '';
  ventana.querySelectorAll('[data-control]').forEach(e => { e.style.opacity = tramo(.5, 1, k); });
}
export function abrir(id, { historia = true, desde = document.activeElement } = {}) {
  if (salto) finSalto();
  marcaLista(id);
  if (intro.activa() && !quieto()) { intro.corta(); if (id === 'voybus' && M.escenas.voybus && !M.escenas.voybus.contada) M.escenas.voybus.arranca(true); }
  const e = M.escenas[id]; if (!e && M.trae) { M.trae(id)?.then(() => abrir(id, { historia, desde })); return; } if (!e?.monta || M.abierta === id) return;
  prepara(id); caja.dataset.id = id;
  const s = M.secciones.find(s => s.id === id); if (Math.abs(scrollY - s.tope) > 2) scrollTo({ top: s.tope, behavior: 'instant' });
  vuelve = desde && desde !== document.body ? desde : s.el.querySelector('[data-abrir]');
  M.abierta = id; M.k.meta = 1; if (caja.hidden) { caja.hidden = false; caja.scrollTop = 0; } caja.setAttribute('aria-label', e.nombre()); portada.inert = lista.inert = true; raiz.style.setProperty('--sb', `${innerWidth - raiz.clientWidth}px`); raiz.classList.add('abierto'); e.alAbrir?.();
  if (historia) history.pushState({ abierta: id }, '', `#abrir-${id}`);
  volver.focus({ preventScroll: true }); M.pide();
}
let volviendo = false; // el 'atrás' que pide cerrar() llega un poco después: si mientras tanto se abrió otro proyecto, no debe cerrarlo
export function cerrar({ historia = true } = {}) {
  if (!M.abierta) return; const id = M.abierta; M.abierta = null; M.k.meta = 0;
  if (historia) { if (history.state?.abierta) { volviendo = true; history.back(); } else history.replaceState(null, '', `#${id}`); } M.pide();
}
addEventListener('popstate', () => { if (salto && !volviendo) finSalto(); /* el 'atrás' de cerrar() llega cuando ya partió el salto del menú: no lo corta */ if (volviendo) { volviendo = false; const v = M.abierta && `#abrir-${M.abierta}`; if (v && location.hash !== v) history.pushState({ abierta: M.abierta }, '', v); return; } const id = (location.hash.match(/^#abrir-(.+)/) || [])[1]; if (id) abrir(id, { historia: false }); else cerrar({ historia: false }); });
volver.onclick = () => cerrar();
caja.addEventListener('focusin', e => { if (!$('#hoja').contains(e.target) && e.target.matches(':focus-visible')) caja.scrollTop = 0; }); // con teclado, lo que está detrás de la hoja se vuelve a ver al enfocarlo
document.addEventListener('click', e => { const b = e.target.closest('[data-abrir]'); if (b) { e.preventDefault(); abrir(b.dataset.abrir, { desde: b }); } const v = e.target.closest('[data-otra-vez]'), s = v && M.escenas[v.dataset.otraVez]; if (s) { quieto() ? s.final() : s.arranca(); M.pide(); } });

/* ---------- moverse: lista, flechas, Enter y Esc ---------- */
export const ir = id => {
  if (intro.activa()) intro.corta();
  const dest = M.secciones.findIndex(s => s.id === id); if (dest < 0) return;
  const s = M.secciones[dest];
  if (!M.escenas[id] && M.trae) { M.trae(id)?.then(() => ir(id)); return; }
  if (M.abierta) cerrar();
  if (quieto()) { finSalto(); scrollTo({ top: s.tope, behavior: 'instant' }); M.u.fija(dest); marcaLista(id); M.pide(); return; }
  if (salto) {
    if (salto.b === dest) return;
    if (salto.tipo === 'vecino' && Math.abs(dest - M.u.v) <= 1.05) {
      salto = { tipo: 'vecino', a: Math.round(M.u.v), b: dest, y0: scrollY, y1: s.tope, t0: 0, dura: DURA_VECINO * Math.max(.35, Math.abs(dest - M.u.v)) };
      marcaLista(id); M.pide(); return;
    }
    const fAct = salto.tipo === 'lejos' ? salto.f : Math.abs(M.u.v - Math.round(M.u.v));
    if (fAct > .02 && fAct < .98 && tejido) {
      const fan = capturaFantasma(salto.tipo === 'lejos' ? salto.f : M.u.v - Math.floor(M.u.v));
      const colorA = [M.color.fondo, M.color.tinta, M.color.toque];
      const yaOculto = salto.tipo === 'lejos' && (salto.saltado || salto.f >= .3);
      const aPrev = salto.tipo === 'lejos' ? (salto.f < .5 ? salto.a : salto.b) : Math.round(M.u.v);
      for (const e of enCamino) e.sigue?.(0, null, 0); enCamino = []; tejido = null;
      raiz.style.scrollSnapType = 'none';
      if (yaOculto) { scrollTo({ top: s.tope, behavior: 'instant' }); M.y = scrollY; }
      salto = { tipo: 'lejos', a: aPrev, b: dest, t0: 0, dura: DURA_LEJOS, f: 0, saltado: yaOculto, dyA: 0, dyB: 0, yOrig: M.y, fantasma: fan, colorA, textoSale: yaOculto ? -1 : aPrev };
      marcaLista(id); M.pide(); return;
    }
    finSalto();
  }
  const orig = limita(Math.round(M.u.v), 0, M.secciones.length - 1), dist = Math.abs(dest - orig);
  marcaLista(id);
  if (dist >= 2) {
    const sA = M.secciones[orig], y0 = scrollY; M.y = y0;
    const dyA = -Math.max(0, y0 - sA.tope);
    raiz.style.scrollSnapType = 'none';
    salto = { tipo: 'lejos', a: orig, b: dest, t0: 0, dura: DURA_LEJOS, f: 0, saltado: false, dyA, dyB: 0, yOrig: y0, fantasma: null, colorA: null, textoSale: orig };
    M.pide(); return;
  }
  if (Math.abs(scrollY - s.tope) <= 2) { M.u.fija(dest); M.pide(); return; }
  raiz.style.scrollSnapType = 'none';
  salto = { tipo: 'vecino', a: orig, b: dest, y0: scrollY, y1: s.tope, t0: 0, dura: dist ? DURA_VECINO : .6 };
  M.pide();
};
const marcaLista = id => document.querySelectorAll('[data-ir]').forEach(a => a.dataset.ir === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
document.addEventListener('click', e => { const a = e.target.closest('[data-ir]'); if (!a) return; e.preventDefault(); a.closest('[popover]')?.hidePopover(); ir(a.dataset.ir); });
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[popover]:popover-open')) return;
  if (e.key === 'Escape' && M.abierta) { e.preventDefault(); cerrar(); return; }
  const en = e.target.closest?.('input,select,textarea,button,a,[role=slider]');
  if (M.abierta || e.target.closest?.('input,select,textarea,[role=slider]')) return;
  if (e.key === 'Enter' && !en) { const id = M.secciones[Math.round(M.u.meta)]?.id; if (M.escenas[id]?.monta) { e.preventDefault(); abrir(id); } return; }
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
  const j = salto ? salto.b : Math.round(M.u.meta), s = M.secciones[j]; if (!salto && /Up|Down/.test(e.key) && s.alto > M.alto + 8 && (d > 0 ? scrollY + M.alto < s.tope + s.alto - 4 : scrollY > s.tope + 4)) return; // una sección larga se lee con el scroll normal
  const q = M.secciones[limita(j + d, 0, M.secciones.length - 1)]; if (q !== s) { e.preventDefault(); ir(q.id); }
});

/* ---------- tocar la figura desde la portada ---------- */
const libre = e => !e.target.closest('a,button,select,input,[data-solido]') && !M.abierta && M.activa;
portada.addEventListener('click', e => { if (!libre(e)) return; const s = M.secciones[Math.round(M.u.v)]; if (Math.abs(M.u.v - Math.round(M.u.v)) > .05) return; if (!M.activa.toca?.(e.clientX, e.clientY + Math.max(0, scrollY - s.tope)) && M.activa.dentro?.(e.clientX, e.clientY)) abrir(s.id, { desde: null }); M.pide(); });
portada.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const v = libre(e) && M.activa.sobre?.(e.clientX, e.clientY); portada.style.cursor = v ? 'pointer' : ''; });

/* ---------- arranque ---------- */
const trasEntrada = []; export const alEntrar = g => intro.activa() ? trasEntrada.push(g) : g(); // cuando la entrada termine o se corte: lo que cambia el alto de la página o pesa no puede llegar en pleno viaje
const midePuntosIntro = () => { const e = Object.values(M.escenas).find(e => intro.es(e.id)); if (e) conColor(e.id, () => { e.puntos(e.b); intro.mide(M, e, rumbo); }); };
/* La pantalla de carga terminó. nombre: los puntos con que lo escribió, donde están; sin él se muestra la página y ya. ya: alguien hizo algo y no hay que hacerlo esperar */
export function listaCarga(nombre, ya) {
  const e = nombre && M.secciones.length ? M.escenas[M.abierta || M.secciones[Math.round(posicion())].id] : null, portada = e?.id === 'voybus' && !M.abierta && !e.contada; if (e && !M.abierta && !e.contada) e.preparaIntro?.();
  intro.inicia(M, e, nombre, puestos => { trasEntrada.splice(0).forEach(g => g()); if (portada && !e.contada && !quieto() && !M.abierta && M.u.meta < .02) { e.contada = true; e.arranca(puestos); (window.requestIdleCallback || setTimeout)(() => { if (!M.abierta && caja.hidden) prepara('voybus'); }, { timeout: 2000 }); } });
  midePuntosIntro(); if (ya) intro.corta(); M.pide();
}
export function enciende() {
  mide(); let w = innerWidth, h = innerHeight, id = 0;
  addEventListener('scroll', M.pide, { passive: true });
  addEventListener('wheel', cortaSaltoPorUsuario, { passive: true }); ['wheel', 'touchmove', 'keydown'].forEach(t => addEventListener(t, mueve, { passive: true, capture: true }));
  addEventListener('touchstart', () => { tocando = true; cortaSaltoPorUsuario(); }, { passive: true });
  addEventListener('touchend', () => { tocando = false; M.pide(); }, { passive: true });
  addEventListener('touchcancel', () => { tocando = false; M.pide(); }, { passive: true });
  addEventListener('resize', () => { if (M.celular && innerWidth === w && Math.abs(innerHeight - h) < 140) return; w = innerWidth; h = innerHeight; if (sinGesto()) alGirar ||= alInicio(M.y); clearTimeout(id); id = setTimeout(mide, 60); }); // la barra del navegador del celular no cuenta
  document.fonts.load('600 15px "Hanken Grotesk"').then(M.pide); let largo = portada.offsetHeight; new ResizeObserver(() => { if (Math.abs(portada.offsetHeight - largo) > 1) { largo = portada.offsetHeight; mide(); } }).observe(portada); // al llegar la letra o cambiar un texto
  new MutationObserver(l => { if (saltoObsTema && l.every(m => m.attributeName === 'data-theme')) { saltoObsTema = false; return; } saltoObsTema = false; M.color = null; if (l.some(m => m.attributeName === 'data-motion') && quieto()) { intro.terminaYa(); if (salto) { const b = salto.b; finSalto(); scrollTo({ top: M.secciones[b].tope, behavior: 'instant' }); M.u.fija(b); } /* a medio salto se llega igual */ Object.values(M.escenas).forEach(e => { if (e.contada) e.final(); }); } requestAnimationFrame(mide); }).observe(raiz, { attributes: true, attributeFilter: ['data-theme', 'data-contrast', 'data-motion', 'data-lang', 'data-spacing', 'data-size'] });
  const id0 = (location.hash.match(/^#abrir-(.+)/) || [])[1]; if (id0 && M.escenas[id0]) { M.escenas[id0].contada = true; M.escenas[id0].final(); abrir(id0, { historia: false }); M.k.fija(1); M.u.fija(posicion()); /* parte ahí mismo: si no, el color del fondo pasa por el de las pantallas de arriba mientras se escribe el nombre */ }
}
