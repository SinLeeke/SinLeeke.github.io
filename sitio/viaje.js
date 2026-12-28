/* Las líneas y las piezas en camino entre dos pantallas. Se emparejan una vez por tramo; en cada cuadro solo se mueven según f, así que el camino de vuelta es el mismo.
   Lo que entrega cada escena (lineas y piezas) está en .orquestar/escenas.md. */
import { mezcla } from './colores.js';

const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mete = (a, b, k) => a + (b - a) * k, suave = k => k * k * (3 - 2 * k);
const PARTE = .05, TARDA = .1, OLA = .2, DURA = .56; // todo llega un poco antes del final, para que se lea lo nuevo. Cada línea parte un poco después que la de al lado, y dentro de cada una el doblez corre de una punta a la otra
const tramo = (a, b, v) => limita((v - a) / (b - a));
const TONOS = 64, LADOS = ['x', 'y', 'w', 'h'], AIRE = .2; // cuánto puede asomarse una figura de su bloque para viajar dentro de él

/* ---------- una línea medida por largo de arco: s va de 0 a 1 ---------- */
/* Una ruta trae cientos de vértices que en la pantalla caen en el mismo pixel: se quitan los que la mueven menos de medio pixel */
function afina(p) {
  const n = p.length / 2; if (n < 40) return p; const deja = new Uint8Array(n), pila = [[0, n - 1]]; deja[0] = deja[n - 1] = 1;
  while (pila.length) { const [a, b] = pila.pop(), x = p[2 * a], y = p[2 * a + 1], ex = p[2 * b] - x, ey = p[2 * b + 1] - y, l = ex * ex + ey * ey || 1; let d = .16, m = 0; for (let i = a + 1; i < b; i++) { const k = limita(((p[2 * i] - x) * ex + (p[2 * i + 1] - y) * ey) / l), e = (x + k * ex - p[2 * i]) ** 2 + (y + k * ey - p[2 * i + 1]) ** 2; if (e > d) { d = e; m = i; } } if (m) { deja[m] = 1; pila.push([a, m], [m, b]); } }
  return p.filter((_, i) => deja[i >> 1]);
}
function mideLinea({ p }) {
  p = afina(p);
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
  if (pocas.length > 1 && muchas.length % 2 === 0 && pocas.every(m => m.cierra)) for (let j = 0, k = -1; j < veces.length; j++) if (veces[j] % 2) { if (k < 0) k = j; else { veces[k]++; veces[j]--; k = -1; } } // en un contorno, tantas por un lado como por el otro
  return veces;
}
/* Dos curvas cerradas enteras: se prueba en qué punto parte la primera y en qué sentido va. Se comparan como si estuvieran en el mismo lugar, para que un marco llegue derecho y no girado */
function centra(v) { let x = 0, y = 0; for (let i = 0; i < MUESTRAS; i++) { x += v[2 * i] / MUESTRAS; y += v[2 * i + 1] / MUESTRAS; } for (let i = 0; i <= MUESTRAS; i++) { v[2 * i] -= x; v[2 * i + 1] -= y; } return v; }
function gira(a, b) {
  const junta = b.cierra ? centra : v => v, w = junta(toma(b, 0, 1)), k = Math.min(a.n - 1, 48); let d = 1e15, r; for (let i = 0; i < k; i++) { const s = a.s[Math.floor(i * (a.n - 1) / k)]; for (const [x, y] of [[s, s + 1], [s + 1, s]]) { const e = lejos(junta(toma(a, x, y)), w); if (e < d) { d = e; r = [x, y]; } } } return r;
}
/* Cada línea del lado que tiene menos se corta en pedazos del largo de las que llegan; si sobran líneas, van varias al mismo pedazo y quedan una encima de otra.
   Una curva cerrada se corta donde haga viajar menos a todas. */
const par = (si, n) => si && n % 2 ? n + 1 : n;
function empareja(A, B) {
  const alReves = A.length < B.length, muchas = alReves ? B : A, pocas = alReves ? A : B, veces = reparte(muchas, pocas), media = muchas.reduce((s, m) => s + m.L, 0) / muchas.length, tomas = muchas.map(m => toma(m, 0, 1));
  const giros = pocas.some(m => m.cierra) && !muchas.every(q => q.cierra) ? 12 : 1; let mejor = null;
  for (let g = 0; g < giros; g++) {
    const partes = []; pocas.forEach((m, j) => {
      const v = veces[j], n = m.cierra && muchas.every(q => q.cierra) ? 1 : par(m.cierra && v % 2 === 0, limita(Math.floor(m.L / Math.max(1, media) / 1.5), m.cierra ? Math.min(2, v) : 1, v)), t0 = m.cierra ? cerca(m, g / giros, .5 / giros) : 0;
      const corte = Array.from({ length: n + 1 }, (_, i) => i && i < n ? cerca(m, t0 + i / n, .35 / n) : t0 + i / n); for (let q = 0; q < v; q++) { const i = Math.floor(q * n / v); partes.push({ j, t0: corte[i], t1: corte[i + 1] }); }
    });
    const pt = partes.map(p => toma(pocas[p.j], p.t0, p.t1)), costo = muchas.map((m, i) => partes.map((p, q) => Math.min(lejos(tomas[i], pt[q]), lejos(tomas[i], pt[q], true)) + (m.L - pocas[p.j].L * (p.t1 - p.t0)) ** 2 * .25)), va = asigna(costo), total = va.reduce((s, q, i) => s + costo[i][q], 0);
    if (!mejor || total < mejor.total) mejor = { total, partes, va, pt };
  }
  const l = mejor.va.map((q, i) => {
    const p = mejor.partes[q], m = muchas[i], o = pocas[p.j], entera = m.cierra && o.cierra && p.t1 - p.t0 > .999, [m0, m1] = entera ? gira(m, o) : m.cierra ? gira(m, abierta(o, p.t0, p.t1)) : lejos(tomas[i], mejor.pt[q], true) < lejos(tomas[i], mejor.pt[q]) ? [1, 0] : [0, 1], t0 = entera ? 0 : p.t0, t1 = entera ? 1 : p.t1;
    return alReves ? { ia: p.j, ib: i, a0: t0, a1: t1, b0: m0, b1: m1, entera } : { ia: i, ib: p.j, a0: m0, a1: m1, b0: t0, b1: t1, entera };
  });
  const vistos = new Set(); for (const o of l) {
    const [sale, llega] = [`${o.ia} ${o.a0}`, `${o.ib} ${o.b0}`]; o.sobraA = alReves && vistos.has(sale); o.sobraB = !alReves && vistos.has(llega); vistos.add(alReves ? sale : llega); // si varias van al mismo pedazo, una lo dibuja y las demás se adelgazan hasta perderse en ella
    if (o.b1 < o.b0) { [o.a0, o.a1] = [o.a1, o.a0]; [o.b0, o.b1] = [o.b1, o.b0]; } // el doblez corre siempre en el sentido de la línea que llega
    const a = A[o.ia], b = B[o.ib], d = Math.sqrt(lejos(toma(a, o.a0, o.a1), toma(b, o.b0, o.b1))), L = (a.L * Math.abs(o.a1 - o.a0) + b.L * (o.b1 - o.b0)) / 2; const recta = (m, s, e) => { punto(m, s); const x = Q[0], y = Q[1]; punto(m, e); return Math.hypot(Q[0] - x, Q[1] - y) > m.L * Math.abs(e - s) * .999; }; o.ola = o.entera || (recta(a, o.a0, o.a1) && recta(b, o.b0, o.b1)) /* una raya que sigue siendo raya no se inclina */ || Math.min(a.L * Math.abs(o.a1 - o.a0), b.L * (o.b1 - o.b0)) < L * .33 ? 0 : OLA * limita(L / (d * 1.4 + 1)) ** 1.5; // algo corto que va lejos viaja entero, sin estirarse
  }
  const medio = o => { const [x, y] = punto(B[o.ib], (o.b0 + o.b1) / 2); return x + y * .01; }; l.map(o => [medio(o), o]).sort((p, q) => p[0] - q[0]).forEach(([, o], q, t) => {
    const orden = t.length > 1 ? q / (t.length - 1) : .5, cierra = B[o.ib].cierra && !o.entera; if (cierra) o.ola *= .3; o.dura = cierra ? .58 : DURA; // un contorno que se arma con pedazos se cierra antes de que lleguen los puntos
    o.tarda = PARTE + orden * TARDA * (o.entera || cierra ? .5 : 1) + (o.entera ? .08 : cierra ? 0 : (OLA - o.ola) / 2);
  });
  return l;
}
const cerca = (m, t, r) => { let d = r, s = t; for (let g = Math.floor(t) - 1; g <= Math.floor(t) + 1; g++) for (let i = 0; i < m.n; i++) { const e = Math.abs(m.s[i] + g - t); if (e < d) { d = e; s = m.s[i] + g; } } return s; }; // si hay una esquina cerca, el corte va justo ahí
const abierta = (m, t0, t1) => mideLinea({ p: Array.from(toma(m, t0, t1)) });

/* ---------- los hilos: cada pareja con los vértices de las dos ---------- */
function cortes(m, t0, t1, v) { // en qué u de 0 a 1 caen los vértices de m entre t0 y t1
  const lo = Math.min(t0, t1), hi = Math.max(t0, t1); for (let g = Math.floor(lo); g < hi; g++) for (let i = 0; i < m.n; i++) { const t = m.s[i] + g; if (t > lo && t < hi) v.push((t - t0) / (t1 - t0)); }
}
/* La línea sin sus quiebres. En camino el detalle se pierde primero y vuelve al final, así las calles se planchan y lo que viaja es un cable */
const LISO = 64;
function alisa(m, t0, t1) {
  let x = new Float32Array(LISO + 1), y = new Float32Array(LISO + 1); for (let i = 0; i <= LISO; i++) { punto(m, mete(t0, t1, i / LISO)); x[i] = Q[0]; y[i] = Q[1]; }
  for (let v = 0; v < 3; v++) { const nx = x.slice(), ny = y.slice(); for (let i = 1; i < LISO; i++) { const r = Math.min(6, i, LISO - i); let a = 0, b = 0; for (let j = i - r; j <= i + r; j++) { a += x[j]; b += y[j]; } nx[i] = a / (2 * r + 1); ny[i] = b / (2 * r + 1); } x = nx; y = ny; }
  return u => { const q = u * LISO, i = Math.min(LISO - 1, q | 0), k = q - i; Q[0] = mete(x[i], x[i + 1], k); Q[1] = mete(y[i], y[i + 1], k); };
}
function hila(l, la, lb, A, B, junto) { // junto: las medidas van en partes de su bloque
  const en = (V, i, z) => { if (z) { V[i] = (V[i] - z.x) / z.w; V[i + 1] = (V[i + 1] - z.y) / z.h; } };
  return l.map(o => {
    const a = A[o.ia], b = B[o.ib], p = la[o.ia], q = lb[o.ib], u = [0, 1], L = Math.max(a.L * Math.abs(o.a1 - o.a0), b.L * (o.b1 - o.b0)), k = Math.ceil(limita(L / 24, 1, 40));
    for (let i = 1; i < k; i++) u.push(i / k); cortes(a, o.a0, o.a1, u); cortes(b, o.b0, o.b1, u); u.sort((x, y) => x - y);
    const v = u.filter((x, i) => !i || x - u[i - 1] > 1e-6), n = v.length, V = new Float32Array(9 * n), sa = o.entera ? null : alisa(a, o.a0, o.a1), sb = o.entera ? null : alisa(b, o.b0, o.b1);
    v.forEach((x, i) => { // por vértice: la línea lisa que sale y la que llega, el detalle de cada una y cuándo parte
      i *= 9; punto(a, mete(o.a0, o.a1, x)); const ax = Q[0], ay = Q[1]; punto(b, mete(o.b0, o.b1, x)); const bx = Q[0], by = Q[1]; Q[0] = ax; Q[1] = ay; sa?.(x); V[i] = Q[0]; V[i + 1] = Q[1]; Q[0] = bx; Q[1] = by; sb?.(x); V[i + 2] = Q[0]; V[i + 3] = Q[1];
      V[i + 4] = ax; V[i + 5] = ay; V[i + 6] = bx; V[i + 7] = by; if (junto) { en(V, i, junto.p); en(V, i + 2, junto.q); en(V, i + 4, junto.p); en(V, i + 6, junto.q); } for (let z = 0; z < 4; z++) V[i + 4 + z] -= V[i + z]; V[i + 8] = o.tarda + x * o.ola;
    });
    let cx0 = 0, cy0 = 0, cx1 = 0, cy1 = 0; for (let i = 0; i < 9 * n; i += 9) { cx0 += V[i] / n; cy0 += V[i + 1] / n; cx1 += V[i + 2] / n; cy1 += V[i + 3] / n; }
    const l0 = a.L * Math.abs(o.a1 - o.a0), l1 = b.L * (o.b1 - o.b0), corta = l1 < l0 * .2 ? 1 : l0 < l1 * .2 ? -1 : 0, h = p.h || q.h ? tinte(p.ch || q.ch, q.ch || p.ch) : null;
    return { ia: o.ia, ib: o.ib, o, n, V, U: Float32Array.from(v), X: new Float32Array(n), Y: new Float32Array(n), dura: o.dura, t0: p.tela, t1: q.tela, e: 0, cx0, cy0, cx1, cy1, corta, c: tinte(p.c, q.c), h, s0: p.s, s1: q.s, g0: o.sobraA ? 0 : p.g, g1: o.sobraB ? 0 : q.g, a0: p.a ?? 1, a1: q.a ?? 1, h0: o.sobraA ? 0 : p.h || 0, h1: o.sobraB ? 0 : q.h || 0, t: o.tarda + o.ola / 2 };
  });
}
const fino = (a, b, k) => a * (1 - k) ** 2 + b * k * k + (a && b ? Math.min(a, b) : (a || b) * .6) * 2 * k * (1 - k); // en camino manda el grosor más delgado

const grosor = h => h.t1 ? mete(h.g0, h.g1, limita(2 * h.e)) : h.t0 ? mete(h.g0, h.g1, limita(2 * h.e - 1)) : fino(h.g0, h.g1, h.e); // con tela, el cuerpo lo pone la tela y la línea es solo su filo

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
const pedazo = (z, de, fondo) => { const w = z.w < de.w * .05 ? .1 : Math.min(z.w, de.w * .3), h = z.h * w / (z.w || 1); return { ...z, x: de.x + (de.w - w) / 2, y: de.y + (de.h - h) / 2, w, h, r: (z.r || 0) * w / (z.w || 1), f: de.f || fondo, b: null, a: de.a ?? 1 }; };
/* Un bloque del color del fondo sigue siendo el fondo mientras el fondo cambia */
function relleno(p, q, fa, fb) {
  if (p !== fa) return tinte(p, q); if (q === fb) return null; const t = tinte(fa, fb); let kf = -1, kt = -1, c; return (v, w) => { if (v !== kt || w !== kf) { kt = v; kf = w; c = mezcla(t(w), q, v / TONOS); } return c; };
}
function amarra(pa, pb, fa, fb) {
  const n = Math.max(pa.length, pb.length); return Array.from({ length: n }, (_, i) => {
    const p = pa[i] || pedazo(pb[i], pa.at(-1), fa), q = pb[i] || pedazo(pa[i], pb.at(-1), fb);
    return { ia: i < pa.length ? i : -1, ib: i < pb.length ? i : -1, p, q, f: relleno(p.f || fa, q.f || fb, fa, fb),  b: p.b || q.b ? tinte(p.b || q.b, q.b || p.b) : null, g0: p.b ? p.g || 0 : 0, g1: q.b ? q.g || 0 : 0, t: n > 1 ? i / (n - 1) * .06 : 0, o: { x: 0, y: 0, w: 0, h: 0, r: 0, corte: 0, g: 0, f: null, b: null, a: 1, k: 0 } };
  });
}

/* ---------- lo que va montado ---------- */
/* Un poste o una perilla (en: la línea) viaja sobre su cable como una cuenta; lo que está pegado a un bloque (pieza: cuál) va con él. Lo que no tiene pareja se hunde al partir o brota al llegar. */
const centro = p => { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } return [2 * x / p.length, 2 * y / p.length]; };
function posa(o, m, hilos, lado) { // en qué hilo va y a qué altura de él
  const [x, y] = centro(o.p); let d = 1e15, t = 0; for (let i = 1; i < m.n; i++) { const ax = m.p[2 * i - 2], ay = m.p[2 * i - 1], ex = m.p[2 * i] - ax, ey = m.p[2 * i + 1] - ay, k = limita(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)), e = (ax + k * ex - x) ** 2 + (ay + k * ey - y) ** 2; if (e < d) { d = e; t = mete(m.s[i - 1], m.s[i], k); } }
  for (const h of hilos) { const [t0, t1] = lado ? [h.o.b0, h.o.b1] : [h.o.a0, h.o.a1]; for (let g = -2; g <= 2; g++) { const u = (t + g - t0) / (t1 - t0 || 1); if (u >= -1e-4 && u <= 1.0001) { punto(m, t); return { o, h, u: limita(u), d: o.p.map((v, i) => v - Q[i & 1]) }; } } } return null;
}
function cuentas(la, lb, A, B, na, nb, hilos) {
  const de = (l, m, n, lado) => l.filter(o => o.en !== undefined).map(o => posa(o, m[n.get(l[o.en])], hilos.filter(h => (lado ? h.ib : h.ia) === n.get(l[o.en])), lado)).filter(Boolean), pa = de(la, A, na, 0), pb = de(lb, B, nb, 1), r = [], libres = new Set(pb);
  for (const p of pa.sort((x, y) => x.u - y.u)) { let q = null, d = .3; for (const z of libres) if (z.h === p.h && Math.abs(z.u - p.u) < d) { d = Math.abs(z.u - p.u); q = z; } libres.delete(q); r.push({ p, q, c: tinte(p.o.c, q ? q.o.c : p.o.c), ch: q?.o.h || p.o.h ? tinte(p.o.ch || q.o.ch, q?.o.ch || p.o.ch) : null }); }
  for (const q of libres) r.push({ p: null, q, c: tinte(q.o.c, q.o.c), ch: q.o.h ? tinte(q.o.ch, q.o.ch) : null }); return r;
}
function sobreHilo({ X, Y, U, n }, u) { let i = 1; while (i < n - 1 && U[i] < u) i++; const k = limita((u - U[i - 1]) / (U[i] - U[i - 1] || 1)); Q[0] = mete(X[i - 1], X[i], k); Q[1] = mete(Y[i - 1], Y[i], k); }

/* ---------- el tejido de un tramo ---------- */
export class Tejido {
  /* a y b: { l: líneas, p: piezas, dy: cuánto está corrida la escena, fondo, alto: el de la pantalla } */
  constructor(a, b, parejas) { if (parejas) { this.parejas = parejas.l; this.na = parejas.na; this.nb = parejas.nb; } this.teje(a, b); }
  teje(a, b) {
    const corre = (l, dy) => dy ? l.map(o => ({ ...o, p: o.p.map((v, i) => i & 1 ? v + dy : v) })) : l, ta = corre(a.l, a.dy), tb = corre(b.l, b.dy), pega = l => l.some(o => o.pieza !== undefined), sueltos = pega(ta) && pega(tb), suelta = l => l.filter(o => o.en === undefined && (sueltos || o.pieza === undefined)), la = suelta(ta), lb = suelta(tb), A = la.map(mideLinea), B = lb.map(mideLinea);
    if (!this.parejas || this.na !== la.length || this.nb !== lb.length) { this.parejas = empareja(A, B); this.na = la.length; this.nb = lb.length; }
    const mueve = (l, dy) => dy ? l.map(o => ({ ...o, y: o.y + dy })) : l, pa = mueve(a.p, a.dy), pb = mueve(b.p, b.dy); this.piezas = amarra(pa, pb, a.fondo, b.fondo);
    const cabe = (l, z) => z && z.w > 1 && z.h > 1 && l.every(({ p }) => p.every((v, i) => i & 1 ? v > z.y - z.h * AIRE && v < z.y + z.h * (1 + AIRE) : v > z.x - z.w * AIRE && v < z.x + z.w * (1 + AIRE))); this.junto = cabe(la, pa[0]) && cabe(lb, pb[0]) ? { p: pa[0], q: pb[0], o: this.piezas[0].o } : null;
    this.hilos = hila(this.parejas, la, lb, A, B, this.junto); this.ida = [...this.hilos].sort((p, q) => p.ia - q.ia); this.llega = [...this.hilos].sort((p, q) => p.ib - q.ib); this.telas = this.hilos.filter(h => h.t0 || h.t1);
    const lugar = l => new Map(l.map((o, i) => [o, i])); this.cuentas = cuentas(ta, tb, A, B, lugar(la), lugar(lb), this.hilos);
   
    this.cajasA = a.p.map((_, i) => this.piezas.find(z => z.ia === i).o); this.cajasB = b.p.map((_, i) => this.piezas.find(z => z.ib === i).o);
    this.pegadas = [[ta, pa, this.cajasA], [tb, pb, this.cajasB]].flatMap(([l, p, o], llega) => (sueltos ? [] : l).filter(q => q.pieza !== undefined).map(q => ({ q, llega, de: p[q.pieza], o: o[q.pieza], m: centro(q.p) })));
    const z = pa[0], seVe = a.alto && z ? limita((Math.min(a.alto, z.y + z.h) - Math.max(0, z.y)) / Math.max(1, Math.min(z.h, a.alto))) : 1; this.prisa = 1 + 1 * tramo(.7, .2, seVe); // si lo que sale quedó casi fuera de la pantalla, entra antes
  }
  tiempo(f) { return this.prisa > 1 ? 1 - (1 - f) ** this.prisa : f; }
  /* f: cuánto va del camino; kt: cuánto va el cambio de color, el mismo para la tinta y los bloques, así lo de encima siempre se distingue */
  mueve(f, kt) {
    const q = Math.round(kt * TONOS), fino4 = v => Math.round(v * TONOS * 4) / 4, qp = fino4(kt), qf = fino4(suave(f)); /* un bloque es grande: su color cambia en pasos más finos que el de una línea */ f = this.f = this.tiempo(f); this.q = q;
    for (const z of this.piezas) { const { p, q: d, o } = z, e = suave(limita((f - PARTE - z.t) / .75)); o.k = e; for (const k of LADOS) o[k] = mete(p[k], d[k], e); o.r = mete(p.r || 0, d.r || 0, e); o.corte = mete(p.corte || 0, d.corte || 0, e); o.g = mete(z.g0, z.g1, e); o.a = mete(p.a ?? 1, d.a ?? 1, e) * (z.ib < 0 && p.fugaz ? 1 - suave(tramo(0, .3, f)) : z.ia < 0 && d.fugaz ? suave(tramo(.7, 1, f)) : 1); /* una etiqueta sin pareja no cruza la pantalla: se apaga al partir */ o.f = z.f && z.f(qp, qf); o.b = z.b && z.b(q); }
    for (const h of this.hilos) {
      const { n, V, X, Y, cx0, cy0, cx1, cy1, corta, dura } = h; h.e = suave(limita((f - h.t) / dura));
      for (let i = 0, j = 0; i < n; i++, j += 9) { const e = suave(limita((f - V[j + 8]) / dura)), d = 1 - e, d3 = d * d * d, e3 = e * e * e, wa = corta > 0 ? d3 : corta < 0 ? 1 - e3 : d, wb = 1 - wa; /* una larga que termina corta se encoge al partir y viaja chica, en vez de cruzar la pantalla como un palo */
        X[i] = cx0 * d + cx1 * e + (V[j] - cx0) * wa + (V[j + 2] - cx1) * wb + V[j + 4] * d3 + V[j + 6] * e3; Y[i] = cy0 * d + cy1 * e + (V[j + 1] - cy0) * wa + (V[j + 3] - cy1) * wb + V[j + 5] * d3 + V[j + 7] * e3; }
      if (this.junto) { const { o } = this.junto; for (let i = 0; i < n; i++) { X[i] = o.x + X[i] * o.w; Y[i] = o.y + Y[i] * o.h; } }
    }
  }
  pintaPiezas(c, arriba) { // la que en reposo va encima de los puntos (s) baja o sube de capa sin salto
    for (const z of this.piezas) { if (!arriba) { if (!z.p.s || this.f > .04) pintaPieza(c, z.o, z.p.s ? limita((this.f - .04) / .1) : 1); continue; } const t = mete(z.p.s ? 1 : 0, z.q.s ? 1 : 0, suave(limita((this.f - .12) / (z.p.s ? .2 : .8)))); if (t > .003) pintaPieza(c, z.o, t); }
  }
  /* La tela crece desde cada línea hasta juntarse con la de al lado, y al irse se recoge en ella. tela: { w: ancho del pliegue, t: [[qué parte del ancho, color], ...] de la sombra a la luz, liso: un solo tono para cuando es muy angosta } */
  pintaTelas(c) {
    if (!this.telas.length) return; c.lineCap = 'butt'; c.lineJoin = 'bevel'; c.globalAlpha = 1;
    for (const [lado, k] of [['t0', 1], ['t1', 0]]) { const l = this.telas.filter(h => h[lado]); for (let v = 0; v < (l[0]?.[lado].t.length || 0); v++) for (const h of l) { const { w, t, liso } = h[lado], e = k ? 1 - h.e : h.e, solo = liso && e < .93, g = w * t[v][0] * e ** 1.5; if (g < .4 || (solo && v) || (!v && g < grosor(h) + .2)) continue; /* todavía cabe bajo su propia línea */ c.strokeStyle = solo ? liso : t[v][1]; c.lineWidth = g; this.traza(c, h); c.stroke(); } }
  }
  traza(c, { n, X, Y, e }) { // lejos de su lugar la línea ya es lisa: los vértices muy juntos no se notan y son lo que más cuesta
    const m = 5 * limita(5 * Math.min(e, 1 - e) - .1); let x = X[0], y = Y[0]; c.beginPath(); c.moveTo(x, y); for (let i = 1; i < n; i++) if (i === n - 1 || Math.abs(X[i] - x) + Math.abs(Y[i] - y) >= m) c.lineTo(x = X[i], y = Y[i]);
  }
  pintaLineas(c, arriba = false) {
    const { f, q } = this; c.lineCap = c.lineJoin = 'round';
    for (const h of f < .5 ? this.ida : this.llega) {
      const em = h.e, a = mete(h.a0, h.a1, em), g = grosor(h); if (a <= .003 || g < .12 || !!(f < .5 ? h.s0 : h.s1) !== arriba) continue;
      this.traza(c, h); c.lineTo(h.X[h.n - 1] + .02, h.Y[h.n - 1]);
      c.globalAlpha = a; if (h.h) { const v = fino(h.h0, h.h1, em); if (v > .1) { c.strokeStyle = h.h(q); c.lineWidth = v; c.stroke(); } }
      c.strokeStyle = h.c(q); c.lineWidth = g; c.lineJoin = g < 3 ? 'bevel' : 'round'; /* en algo tan delgado no se nota, y cuesta la mitad */ c.stroke();
    }
    c.lineJoin = 'round';
    const e = suave(tramo(PARTE, .85, f)), va = suave(tramo(.02, .36, f)), viene = suave(tramo(.5, .82, f));
    for (const { p, q: d, c: color, ch } of this.cuentas) { // las cuentas, sobre su cable
      if (!!(f < .5 ? (p || d).o.s : (d || p).o.s) !== arriba) continue; const k = p && d ? 1 : p ? 1 - va : viene; if (k < .01) continue; const h = (p || d).h; sobreHilo(h, p && d ? mete(p.u, d.u, e) : (p || d).u); const x = Q[0], y = Q[1], o = p && d ? null : (p || d).o, m = (a, b) => o ? (a ?? b) * k : mete(a, b, e), P = p?.d || d.d, D = d?.d || p.d, z = (l, i) => l[i];
      c.beginPath(); c.moveTo(x + m(z(P, 0), z(D, 0)), y + m(z(P, 1), z(D, 1))); c.lineTo(x + m(P.at(-2), D.at(-2)) + .04, y + m(P.at(-1), D.at(-1))); c.globalAlpha = o ? o.a : mete(p.o.a, d.o.a, e);
      if (ch) { const g = o ? (o.h || 0) * k : mete(p.o.h || p.o.g, d.o.h || d.o.g, e); if (g > .1) { c.strokeStyle = ch(q); c.lineWidth = g; c.stroke(); } } c.strokeStyle = color(q); c.lineWidth = o ? o.g * k : mete(p.o.g, d.o.g, e); c.stroke();
    }
    for (const { q: l, llega, de, o, m } of this.pegadas) { // lo pegado a un bloque
      if (!!l.s !== arriba) continue; const k = llega ? viene : 1 - va; if (k < .01) continue; const sx = o.w / (de.w || 1), sy = o.h / (de.h || 1), x = o.x + (m[0] - de.x) * sx, y = o.y + (m[1] - de.y) * sy, s = k * Math.min(sx, sy);
      c.beginPath(); for (let i = 0; i < l.p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](x + (l.p[i] - m[0]) * s, y + (l.p[i + 1] - m[1]) * s); c.globalAlpha = l.a ?? 1; c.strokeStyle = l.c; c.lineWidth = l.g * s; c.stroke();
    }
    c.globalAlpha = 1;
  }
}
