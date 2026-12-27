/* Las líneas y las piezas en camino entre dos pantallas. Se emparejan una vez por tramo; en cada cuadro solo se mueven según f, así que el camino de vuelta es el mismo.
   Lo que entrega cada escena (lineas y piezas) está en .orquestar/escenas.md. */
import { mezcla } from './colores.js';

const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mete = (a, b, k) => a + (b - a) * k, suave = k => k * k * (3 - 2 * k);
const TARDA = .14, OLA = .26, DURA = 1 - TARDA - OLA; // cada línea parte un poco después que la de al lado, y dentro de cada una el doblez corre de una punta a la otra
const TONOS = 64;

/* ---------- una línea medida por largo de arco: s va de 0 a 1 ---------- */
function mideLinea({ p }) {
  const n = p.length / 2, s = new Float64Array(n); let L = 0;
  for (let i = 1; i < n; i++) s[i] = L += Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
  if (L > 0) for (let i = 1; i < n; i++) s[i] /= L; else for (let i = 1; i < n; i++) s[i] = i / (n - 1);
  return { p, s, n, L, cierra: n > 3 && Math.hypot(p[0] - p[2 * n - 2], p[1] - p[2 * n - 1]) < .5 };
}
const Q = [0, 0];
function punto(m, t) { // el punto a t del largo; en una cerrada da la vuelta
  if (t < 0 || t > 1) t = m.cierra ? t - Math.floor(t) : limita(t);
  let a = 0, b = m.n - 1; while (b - a > 1) { const c = (a + b) >> 1; m.s[c] <= t ? a = c : b = c; }
  const k = b > a ? (t - m.s[a]) / (m.s[b] - m.s[a] || 1) : 0; Q[0] = mete(m.p[2 * a], m.p[2 * b], k); Q[1] = mete(m.p[2 * a + 1], m.p[2 * b + 1], k); return Q;
}
const MUESTRAS = 12;
const toma = (m, t0, t1) => { const v = new Float32Array(2 * MUESTRAS + 2); for (let i = 0; i <= MUESTRAS; i++) { punto(m, mete(t0, t1, i / MUESTRAS)); v[2 * i] = Q[0]; v[2 * i + 1] = Q[1]; } return v; };
function lejos(v, w, alReves) { // cuánto viaja una línea, al cuadrado: así prefiere que todas se muevan un poco a que una cruce la pantalla
  let d = 0; for (let i = 0; i <= MUESTRAS; i++) { const j = alReves ? MUESTRAS - i : i, x = v[2 * i] - w[2 * j], y = v[2 * i + 1] - w[2 * j + 1]; d += x * x + y * y; } return d / (MUESTRAS + 1);
}

/* ---------- quién va con quién ---------- */
/* Asignación de costo mínimo (método húngaro): c[i][j] es lo que cuesta que i vaya a j. Devuelve el j de cada i. */
function asigna(c) {
  const n = c.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), va = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const m = Array(n + 1).fill(1e15), ya = Array(n + 1).fill(false);
    do { ya[j0] = true; const i0 = p[j0]; let d = 1e15, j1 = 0; for (let j = 1; j <= n; j++) if (!ya[j]) { const q = c[i0 - 1][j - 1] - u[i0] - v[j]; if (q < m[j]) { m[j] = q; va[j] = j0; } if (m[j] < d) { d = m[j]; j1 = j; } } for (let j = 0; j <= n; j++) if (ya[j]) { u[p[j]] += d; v[j] -= d; } else m[j] -= d; j0 = j1; } while (p[j0]);
    do { const j1 = va[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const r = []; for (let j = 1; j <= n; j++) r[p[j] - 1] = j - 1; return r;
}
/* En cuántas partes se divide cada línea del lado que tiene menos: las largas se reparten entre las largas y las cortas entre las cortas */
function reparte(muchas, pocas) {
  const cortas = l => { const M = Math.max(...l.map(m => m.L)); return l.map(m => m.L < M * .15); }, ca = cortas(muchas), cb = cortas(pocas), suma = l => l.reduce((s, m) => s + m.L, 0) || 1, esc = suma(pocas) / suma(muchas);
  const veces = pocas.map(() => 0), falta = pocas.map(m => m.L), fila = muchas.map((_, i) => i).sort((a, b) => muchas[b].L - muchas[a].L);
  fila.forEach((a, q) => {
    const vacias = veces.filter(v => !v).length, obliga = fila.length - q <= vacias; let mejor = -1, nota = -1e15;
    const igual = pocas.some((_, j) => cb[j] === ca[a] && !(obliga && veces[j]));
    pocas.forEach((_, j) => { if ((obliga && veces[j]) || (igual && cb[j] !== ca[a])) return; const v = ca[a] ? -veces[j] * 1e6 + falta[j] : falta[j]; if (v > nota) { nota = v; mejor = j; } });
    veces[mejor]++; falta[mejor] -= muchas[a].L * esc;
  });
  return veces;
}
/* Dos curvas cerradas enteras: se prueba en qué punto parte la primera y en qué sentido va. Se comparan como si estuvieran en el mismo lugar, para que un marco llegue derecho y no girado */
function centra(v) { let x = 0, y = 0; for (let i = 0; i < MUESTRAS; i++) { x += v[2 * i] / MUESTRAS; y += v[2 * i + 1] / MUESTRAS; } for (let i = 0; i <= MUESTRAS; i++) { v[2 * i] -= x; v[2 * i + 1] -= y; } return v; }
function gira(a, b) {
  const junta = b.cierra ? centra : v => v, w = junta(toma(b, 0, 1)), k = Math.min(a.n - 1, 48); let d = 1e15, r; for (let i = 0; i < k; i++) { const s = a.s[Math.floor(i * (a.n - 1) / k)]; for (const [x, y] of [[s, s + 1], [s + 1, s]]) { const e = lejos(junta(toma(a, x, y)), w); if (e < d) { d = e; r = [x, y]; } } } return r;
}
/* Cada línea del lado que tiene menos se corta en pedazos del largo de las que llegan; si sobran líneas, van varias al mismo pedazo y quedan una encima de otra.
   Una curva cerrada se corta donde haga viajar menos a todas. */
function empareja(A, B) {
  const alReves = A.length < B.length, muchas = alReves ? B : A, pocas = alReves ? A : B, veces = reparte(muchas, pocas), media = muchas.reduce((s, m) => s + m.L, 0) / muchas.length, tomas = muchas.map(m => toma(m, 0, 1));
  const giros = pocas.some(m => m.cierra) && !muchas.every(q => q.cierra) ? 12 : 1; let mejor = null;
  for (let g = 0; g < giros; g++) {
    const partes = []; pocas.forEach((m, j) => {
      const v = veces[j], n = m.cierra && muchas.every(q => q.cierra) ? 1 : limita(Math.floor(m.L / Math.max(1, media) / 1.5), m.cierra ? Math.min(2, v) : 1, v), t0 = m.cierra ? cerca(m, g / giros, .5 / giros) : 0;
      const corte = Array.from({ length: n + 1 }, (_, i) => i && i < n ? cerca(m, t0 + i / n, .35 / n) : t0 + i / n); for (let q = 0; q < v; q++) { const i = Math.floor(q * n / v); partes.push({ j, t0: corte[i], t1: corte[i + 1], juntas: Math.floor(((i + 1) * v - 1) / n) - Math.ceil(i * v / n) + 1 }); }
    });
    const pt = partes.map(p => toma(pocas[p.j], p.t0, p.t1)), costo = muchas.map((m, i) => partes.map((p, q) => Math.min(lejos(tomas[i], pt[q]), lejos(tomas[i], pt[q], true)) + (m.L - pocas[p.j].L * (p.t1 - p.t0)) ** 2 * .25)), va = asigna(costo), total = va.reduce((s, q, i) => s + costo[i][q], 0);
    if (!mejor || total < mejor.total) mejor = { total, partes, va, pt };
  }
  const l = mejor.va.map((q, i) => {
    const p = mejor.partes[q], m = muchas[i], o = pocas[p.j], entera = m.cierra && o.cierra && p.t1 - p.t0 > .999, [m0, m1] = entera ? gira(m, o) : m.cierra ? gira(m, abierta(o, p.t0, p.t1)) : lejos(tomas[i], mejor.pt[q], true) < lejos(tomas[i], mejor.pt[q]) ? [1, 0] : [0, 1], t0 = entera ? 0 : p.t0, t1 = entera ? 1 : p.t1;
    return alReves ? { ia: p.j, ib: i, a0: t0, a1: t1, b0: m0, b1: m1, ja: p.juntas, jb: 1, entera } : { ia: i, ib: p.j, a0: m0, a1: m1, b0: t0, b1: t1, ja: 1, jb: p.juntas, entera };
  });
  for (const o of l) {
    if (o.b1 < o.b0) { [o.a0, o.a1] = [o.a1, o.a0]; [o.b0, o.b1] = [o.b1, o.b0]; } // el doblez corre siempre en el sentido de la línea que llega
    const a = A[o.ia], b = B[o.ib], d = Math.sqrt(lejos(toma(a, o.a0, o.a1), toma(b, o.b0, o.b1))), L = (a.L * Math.abs(o.a1 - o.a0) + b.L * (o.b1 - o.b0)) / 2; o.ola = o.entera || Math.min(a.L * Math.abs(o.a1 - o.a0), b.L * (o.b1 - o.b0)) < L * .33 ? 0 : OLA * limita(L / (d * 1.4 + 1)) ** 1.5; // algo corto que va lejos viaja entero, sin estirarse
  }
  const medio = o => punto(B[o.ib], (o.b0 + o.b1) / 2)[0]; l.map(o => [medio(o), o]).sort((p, q) => p[0] - q[0]).forEach(([, o], q, t) => { o.tarda = (t.length > 1 ? q / (t.length - 1) * TARDA : TARDA / 2) * (o.entera ? .6 : 1) + (o.entera ? .1 : (OLA - o.ola) / 2); });
  return l;
}
const cerca = (m, t, r) => { let d = r, s = t; for (let g = Math.floor(t) - 1; g <= Math.floor(t) + 1; g++) for (let i = 0; i < m.n; i++) { const e = Math.abs(m.s[i] + g - t); if (e < d) { d = e; s = m.s[i] + g; } } return s; }; // si hay una esquina cerca, el corte va justo ahí
const abierta = (m, t0, t1) => mideLinea({ p: Array.from(toma(m, t0, t1)) });

/* ---------- los hilos: cada pareja con los vértices de las dos ---------- */
function cortes(m, t0, t1, v) { // en qué u de 0 a 1 caen los vértices de m entre t0 y t1
  const lo = Math.min(t0, t1), hi = Math.max(t0, t1); for (let g = Math.floor(lo); g < hi; g++) for (let i = 0; i < m.n; i++) { const t = m.s[i] + g; if (t > lo && t < hi) v.push((t - t0) / (t1 - t0)); }
}
const partida = (a, m) => m > 1 ? 1 - (1 - a) ** (1 / m) : a; // varias líneas una encima de otra suman juntas la misma opacidad
/* La línea sin sus quiebres. En camino el detalle se pierde primero y vuelve al final, así las calles se planchan y lo que viaja es un cable */
const LISO = 64;
function alisa(m, t0, t1) {
  let x = new Float32Array(LISO + 1), y = new Float32Array(LISO + 1); for (let i = 0; i <= LISO; i++) { punto(m, mete(t0, t1, i / LISO)); x[i] = Q[0]; y[i] = Q[1]; }
  for (let v = 0; v < 3; v++) { const nx = x.slice(), ny = y.slice(); for (let i = 1; i < LISO; i++) { const r = Math.min(6, i, LISO - i); let a = 0, b = 0; for (let j = i - r; j <= i + r; j++) { a += x[j]; b += y[j]; } nx[i] = a / (2 * r + 1); ny[i] = b / (2 * r + 1); } x = nx; y = ny; }
  return u => { const q = u * LISO, i = Math.min(LISO - 1, q | 0), k = q - i; Q[0] = mete(x[i], x[i + 1], k); Q[1] = mete(y[i], y[i + 1], k); };
}
function hila(l, la, lb, A, B) {
  return l.map(o => {
    const a = A[o.ia], b = B[o.ib], p = la[o.ia], q = lb[o.ib], u = [0, 1], L = Math.max(a.L * Math.abs(o.a1 - o.a0), b.L * (o.b1 - o.b0)), k = Math.ceil(limita(L / 24, 1, 40));
    for (let i = 1; i < k; i++) u.push(i / k); cortes(a, o.a0, o.a1, u); cortes(b, o.b0, o.b1, u); u.sort((x, y) => x - y);
    const v = u.filter((x, i) => !i || x - u[i - 1] > 1e-6), n = v.length, V = new Float32Array(9 * n), sa = o.entera ? null : alisa(a, o.a0, o.a1), sb = o.entera ? null : alisa(b, o.b0, o.b1);
    v.forEach((x, i) => { // por vértice: la línea lisa que sale y la que llega, el detalle de cada una y cuándo parte
      i *= 9; punto(a, mete(o.a0, o.a1, x)); const ax = Q[0], ay = Q[1]; punto(b, mete(o.b0, o.b1, x)); const bx = Q[0], by = Q[1]; Q[0] = ax; Q[1] = ay; sa?.(x); V[i] = Q[0]; V[i + 1] = Q[1]; Q[0] = bx; Q[1] = by; sb?.(x); V[i + 2] = Q[0]; V[i + 3] = Q[1];
      V[i + 4] = ax - V[i]; V[i + 5] = ay - V[i + 1]; V[i + 6] = bx - V[i + 2]; V[i + 7] = by - V[i + 3]; V[i + 8] = o.tarda + x * o.ola;
    });
    let cx0 = 0, cy0 = 0, cx1 = 0, cy1 = 0; for (let i = 0; i < 9 * n; i += 9) { cx0 += V[i] / n; cy0 += V[i + 1] / n; cx1 += V[i + 2] / n; cy1 += V[i + 3] / n; }
    const l0 = a.L * Math.abs(o.a1 - o.a0), l1 = b.L * (o.b1 - o.b0), corta = l1 < l0 * .2 ? 1 : l0 < l1 * .2 ? -1 : 0, h = p.h || q.h ? tinte(p.ch || q.ch, q.ch || p.ch) : null;
    return { ia: o.ia, ib: o.ib, n, V, cx0, cy0, cx1, cy1, corta, c: tinte(p.c, q.c), h, s0: p.s, s1: q.s, g0: p.g, g1: q.g, a0: partida(p.a ?? 1, o.ja), a1: partida(q.a ?? 1, o.jb), h0: p.h || 0, h1: q.h || 0, t: o.tarda + o.ola / 2 };
  });
}
const fino = (a, b, k) => a * (1 - k) ** 2 + b * k * k + Math.min(a, b) * 2 * k * (1 - k); // en camino manda el grosor más delgado

/* ---------- las piezas ---------- */
/* Un rectángulo con las esquinas redondas (corte 0) o cortadas derechas (corte 1), que es como un cuadrado se vuelve octágono */
export function contorno(c, x, y, w, h, r, corte = 0) {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); const e = (x0, y0, ex, ey, x1, y1) => { const j = .5523; c.bezierCurveTo(mete(x0 + (ex - x0) * j, mete(x0, x1, 1 / 3), corte), mete(y0 + (ey - y0) * j, mete(y0, y1, 1 / 3), corte), mete(x1 + (ex - x1) * j, mete(x1, x0, 1 / 3), corte), mete(y1 + (ey - y1) * j, mete(y1, y0, 1 / 3), corte), x1, y1); };
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); e(x + w - r, y, x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); e(x + w, y + h - r, x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); e(x + r, y + h, x, y + h, x, y + h - r); c.lineTo(x, y + r); e(x, y + r, x, y, x + r, y); c.closePath();
}
export function pintaPieza(c, { x, y, w, h, r = 0, f, b, g = 0, a = 1, corte = 0 }, alfa = 1) {
  if (a * alfa <= .003 || w < .2 || h < .2) return; c.globalAlpha = a * alfa;
  if (b && g > .05) { c.fillStyle = b; c.beginPath(); contorno(c, x, y, w, h, r, corte); if (!f || a * alfa < 1) contorno(c, x + g, y + g, w - 2 * g, h - 2 * g, r - g, corte); c.fill('evenodd'); }
  if (f) { const q = b ? g : 0; c.fillStyle = f; c.beginPath(); contorno(c, x + q, y + q, w - 2 * q, h - 2 * q, r - q, corte); c.fill(); }
}
export function pintaLinea(c, { p, g, c: color, a = 1, h, ch }, alfa = 1) {
  c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i] + (p.length === 4 && p[2] === p[0] && p[3] === p[1] ? .04 : 0), p[i + 1]);
  if (h) { c.globalAlpha = alfa * a; c.strokeStyle = ch; c.lineWidth = h; c.stroke(); } c.globalAlpha = alfa * a; c.strokeStyle = color; c.lineWidth = g; c.stroke();
}
export const punteo = (x, y) => [x, y, x, y]; // una perilla o un punto suelto: una línea sin largo, con la punta redonda
/* El color entre dos, guardado: solo se vuelve a mezclar cuando cambia de tono */
function tinte(c0, c1) { let q = -1, c = c0; return v => { if (v !== q) { q = v; c = mezcla(c0, c1, v / TONOS); } return c; }; }
/* Por orden: la más importante primero. La que sobra sale de la última del otro lado: parte como un pedazo suyo, del mismo color, y se separa */
const pedazo = (z, de, fondo) => { const w = Math.min(z.w, de.w * .3), h = z.h * w / (z.w || 1); return { ...z, x: de.x + (de.w - w) / 2, y: de.y + (de.h - h) / 2, w, h, r: (z.r || 0) * w / (z.w || 1), f: de.f || fondo, b: null, a: de.a ?? 1 }; };
function amarra(pa, pb, fa, fb) {
  const n = Math.max(pa.length, pb.length); return Array.from({ length: n }, (_, i) => {
    const p = pa[i] || pedazo(pb[i], pa.at(-1), fa), q = pb[i] || pedazo(pa[i], pb.at(-1), fb);
    return { ia: i < pa.length ? i : -1, ib: i < pb.length ? i : -1, p, q, f: p.f || q.f ? [p.f || fa, q.f || fb] : null, b: p.b || q.b ? tinte(p.b || q.b, q.b || p.b) : null, g0: p.b ? p.g || 0 : 0, g1: q.b ? q.g || 0 : 0, t: n > 1 ? i / (n - 1) * .1 : 0, o: { x: 0, y: 0, w: 0, h: 0, r: 0, corte: 0, g: 0, f: null, b: null, a: 1, k: 0 } };
  });
}

/* ---------- el tejido de un tramo ---------- */
export class Tejido {
  /* a y b: { l: líneas, p: piezas, dy: cuánto está corrida la escena, fondo } */
  constructor(a, b, parejas) { if (parejas) { this.parejas = parejas.l; this.na = parejas.na; this.nb = parejas.nb; } this.teje(a, b); }
  teje(a, b) {
    const corre = (l, dy) => dy ? l.map(o => ({ ...o, p: o.p.map((v, i) => i & 1 ? v + dy : v) })) : l, la = corre(a.l, a.dy), lb = corre(b.l, b.dy), A = la.map(mideLinea), B = lb.map(mideLinea);
    if (!this.parejas || this.na !== la.length || this.nb !== lb.length) { this.parejas = empareja(A, B); this.na = la.length; this.nb = lb.length; }
    this.hilos = hila(this.parejas, la, lb, A, B); this.ida = [...this.hilos].sort((p, q) => p.ia - q.ia); this.llega = [...this.hilos].sort((p, q) => p.ib - q.ib);
    const mueve = (l, dy) => dy ? l.map(o => ({ ...o, y: o.y + dy })) : l; this.piezas = amarra(mueve(a.p, a.dy), mueve(b.p, b.dy), a.fondo, b.fondo);
    this.cajasA = a.p.map((_, i) => this.piezas.find(z => z.ia === i).o); this.cajasB = b.p.map((_, i) => this.piezas.find(z => z.ib === i).o);
  }
  /* f: cuánto va del camino; kt: cuánto va el cambio de color */
  mueve(f, kt) {
    const q = Math.round(kt * TONOS), kf = suave(f); this.f = f; // el relleno va con el fondo; las líneas y los bordes, con la tinta
    this.q = q;
    for (const z of this.piezas) { const { p, q: d, o } = z, e = suave(limita((f - z.t) / .8)); o.k = e; for (const k of ['x', 'y', 'w', 'h']) o[k] = mete(p[k], d[k], e); o.r = mete(p.r || 0, d.r || 0, e); o.corte = mete(p.corte || 0, d.corte || 0, e); o.g = mete(z.g0, z.g1, e); o.a = mete(p.a ?? 1, d.a ?? 1, e); o.f = z.f && mezcla(z.f[0], z.f[1], kf); o.b = z.b && z.b(q); }
  }
  pintaPiezas(c, arriba) { // la que en reposo va encima de los puntos (s) baja o sube de capa sin salto
    for (const z of this.piezas) { if (!arriba) { if (!z.p.s || this.f > .04) pintaPieza(c, z.o, z.p.s ? limita((this.f - .04) / .1) : 1); continue; } const t = mete(z.p.s ? 1 : 0, z.q.s ? 1 : 0, suave(limita((this.f - .12) / (z.p.s ? .2 : .8)))); if (t > .003) pintaPieza(c, z.o, t); }
  }
  pintaLineas(c, arriba = false) {
    const { f, q } = this; c.lineCap = c.lineJoin = 'round';
    for (const h of f < .5 ? this.ida : this.llega) {
      const { n, V, cx0, cy0, cx1, cy1, corta } = h, em = suave(limita((f - h.t) / DURA)), a = mete(h.a0, h.a1, em); if (a <= .003 || !!(f < .5 ? h.s0 : h.s1) !== arriba) continue;
      c.beginPath(); for (let i = 0, j = 0; i < n; i++, j += 9) { const e = suave(limita((f - V[j + 8]) / DURA)), d = 1 - e, d3 = d * d * d, e3 = e * e * e, wa = corta > 0 ? d3 : corta < 0 ? 1 - e3 : d, wb = 1 - wa, /* una larga que termina corta se encoge al partir y viaja chica, en vez de cruzar la pantalla como un palo */
        x = cx0 * d + cx1 * e + (V[j] - cx0) * wa + (V[j + 2] - cx1) * wb + V[j + 4] * d3 + V[j + 6] * e3, y = cy0 * d + cy1 * e + (V[j + 1] - cy0) * wa + (V[j + 3] - cy1) * wb + V[j + 5] * d3 + V[j + 7] * e3; i ? c.lineTo(x + (i === n - 1 ? .02 : 0), y) : c.moveTo(x, y); }
      c.globalAlpha = a; if (h.h) { const g = fino(h.h0, h.h1, em); if (g > .1) { c.strokeStyle = h.h(q); c.lineWidth = g; c.stroke(); } }
      c.strokeStyle = h.c(q); c.lineWidth = fino(h.g0, h.g1, em); c.stroke();
    }
    c.globalAlpha = 1;
  }
}
