/* UFC: cada punto es una pelea real de 2025 o 2026 que el modelo no conocía. Las revisa una por una y las agrupa: vacías las que falló, llenas las que acertó. */
import { M, Resorte, quieto, limita, mete, tramo } from '../motor.js';
import { mezcla } from '../colores.js';
import { EVENTOS, NOMBRES, P } from '../datos/ufc.js';
import { hojaDe, dice, repite } from '../hoja.js';
import { t, idioma } from '../textos.js';
import { mano, cerca as pisa } from '../mano.js';

const n = P.length, REPO = 'https://github.com/SinLeeke/ufcpredictionmodel', MIN = 50;
const SUMA = P.reduce((s, p) => (s.push(s.at(-1) + p[4]), s), [0]); // aciertos hasta cada pelea
const ORDEN = { fecha: P.map((_, i) => i), resultado: [...P.keys()].sort((a, b) => P[a][4] - P[b][4] || a - b) }; // el orden en que se leen los puntos, de arriba hacia abajo

/* ---------- los lugares: filas que llenan un octágono de radio 1, de borde a borde y con las mismas distancias ---------- */
const COS = Math.cos(Math.PI / 8), SEN = Math.sin(Math.PI / 8), DENTRO = .9, REJA = .94, FUERA = .982;
const mitad = (y, r) => r * COS - Math.max(0, Math.abs(y) - r * SEN); // hasta dónde llega el octágono a esa altura
function reparte(ys, paso, total) {
  const filas = ys.map((y, j) => { const w = 2 * mitad(y, DENTRO) - (j & 1 && Math.abs(y) <= DENTRO * SEN ? paso : 0); return { y, w, c: 1 + w / paso }; });
  filas.forEach(f => { f.n = Math.round(f.c); }); let falta = total ? total - filas.reduce((s, f) => s + f.n, 0) : 0;
  for (; falta; falta -= Math.sign(falta)) { const d = Math.sign(falta); filas.reduce((a, b) => (b.c - b.n) * d > (a.c - a.n) * d ? b : a).n += d; }
  return filas;
}
const serie = (y, m, v) => Array.from({ length: m }, (_, i) => y + i * v), cuenta = f => f.reduce((s, q) => s + q.n, 0), ALTO = DENTRO * COS;
const lugares = filas => filas.flatMap(f => Array.from({ length: f.n }, (_, i) => [Math.fround(f.w * (i / (f.n - 1) - .5)), Math.fround(f.y)]));
const FECHA = (() => { let m = 20, e = 1e9; for (let q = 20; q < 40; q++) { const v = 2 * ALTO / (q - 1), d = Math.abs(cuenta(reparte(serie(-ALTO, q, v), v / .866)) - n); if (d < e) { e = d; m = q; } } const v = 2 * ALTO / (m - 1); return { paso: v / .866, v: lugares(reparte(serie(-ALTO, m, v), v / .866, n)) }; })();
const HUECO = .47, malas = n - SUMA[n]; // la franja del medio, donde va el resultado
const GRUPO = (() => {
  let g = null; for (let a = 5; a < 18; a++) for (let b = 8; b < 26; b++) { const v = (2 * ALTO - HUECO) / (a + b - 2), p = v / .866, e = Math.abs(cuenta(reparte(serie(-ALTO, a, v), p)) - malas) + Math.abs(cuenta(reparte(serie(ALTO - (b - 1) * v, b, v), p)) - n + malas); if (!g || e < g.e) g = { e, a, b, v, p }; }
  const { a, b, v, p } = g, y1 = -ALTO + (a - 1) * v, y2 = ALTO - (b - 1) * v, de = []; [...lugares(reparte(serie(-ALTO, a, v), p, malas)), ...lugares(reparte(serie(y2, b, v), p, n - malas))].forEach((q, j) => { de[ORDEN.resultado[j]] = q; });
  return { paso: p, v: de, y1: y1 + .05, y2: y2 - .05 };
})();
const LUGAR = { fecha: FECHA.v, resultado: GRUPO.v };

/* ---------- estado ---------- */
const AGUJERO = .62; // qué parte de una fallada va vacía
const lista = v => new Float32Array(n).fill(v);
const px = lista(0), py = lista(0), vx = lista(0), vy = lista(0), tarda = lista(0); // dónde está cada punto y a qué velocidad va
const hueco = lista(0), vista = lista(0), brillo = lista(0), chico = lista(0), lejos = lista(0), junto = lista(0); // junto: otra pelea de uno de los dos que están elegidos
FECHA.v.forEach(([x, y], i) => { px[i] = x; py[i] = y; });
const S = { tl: 0, corre: false, rev: 0, orden: 'fecha', junta: new Resorte(0, .6), sel: -1, sobre: -1, quien: -1, min: MIN, k: 0, tag: -1, tagA: new Resorte(0, .22), tDice: 0, espera: null, sucio: false };
let G = null, ui = null, marcoListo = false;

/* La línea de estado cambia como mucho cuatro veces por segundo; lo último que se pidió siempre llega */
function avisa(clave, datos, ya) { const h = performance.now(); if (ya || h - S.tDice >= 250) { S.tDice = h; S.espera = null; dice('ufc', clave, datos); } else S.espera = [clave, datos]; }
const local = () => idioma() === 'en' ? 'en-US' : 'es-CL', pct = v => (v / 10).toLocaleString(local(), { minimumFractionDigits: 1 });
const filtradas = () => { let c = 0, a = 0; for (const p of P) if (p[3] >= S.min * 10) { c++; a += p[4]; } return { s: S.min, a, n: c }; };
const base = ya => S.min > MIN ? avisa('e.filtro', filtradas(), ya) : avisa('e.fin', null, ya);
const nombres = i => ({ x: NOMBRES[P[i][1]], y: NOMBRES[P[i][2]] });

function ordena(o, ya = quieto()) {
  S.orden = o; S.junta.meta = o === 'resultado' ? 1 : 0; if (ya) S.junta.fija(S.junta.meta);
  LUGAR[o].forEach(([x, y], i) => { if (ya) { px[i] = x; py[i] = y; vx[i] = vy[i] = tarda[i] = 0; } else tarda[i] = (y + 1) * .1 + (i * 7919 % 97) / 97 * .06; });
  ui?.orden.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.orden === o))); M.pide();
}
const META = [0, 0, 0, 0, 0, 0]; // se reutiliza: son 628 puntos en cada cuadro
function metas(i) { const p = P[i], ya = i < S.rev - .5; META[0] = ya && !p[4] ? 1 : 0; META[1] = ya ? 1 : 0; META[2] = S.corre && S.rev > 0 && i === Math.floor(S.rev) ? 1 : 0; META[3] = p[3] < S.min * 10 ? 1 : 0; META[4] = S.quien >= 0 && p[1] !== S.quien && p[2] !== S.quien ? 1 : 0; META[5] = S.sel >= 0 && S.quien < 0 && i !== S.sel && comparten(p, P[S.sel]) ? 1 : 0; return META; }
const comparten = (p, q) => p[1] === q[1] || p[1] === q[2] || p[2] === q[1] || p[2] === q[2];
const CAMPOS = [hueco, vista, brillo, chico, lejos, junto], PRISA = [16, 18, 9, 13, 13, 13];
const asienta = () => { for (let i = 0; i < n; i++) metas(i).forEach((m, q) => { CAMPOS[q][i] = m; }); };
function termina() { if (S.tl >= 90) return; S.tl = 99; S.corre = false; S.rev = n + 1; ordena('resultado'); } // quien toca algo no espera a que termine la historia

/* La revisión: tres peleas despacio, para leerlas, y después cada vez más rápido */
const PARTE = .7, LENTAS = 3, CADA = .6, K = 1.55, A0 = 3 / K, REVISA = LENTAS * CADA + Math.log((n + 1 - LENTAS) / A0 + 1) / K, JUNTA = PARTE + REVISA + .3, FIN = JUNTA + .55;
const revisadas = s => s <= 0 ? 0 : s < LENTAS * CADA ? Math.max(.001, s / CADA) : LENTAS + A0 * (Math.exp(K * (s - LENTAS * CADA)) - 1);

/* ---------- geometría: la jaula de la portada (k = 0) y la del proyecto abierto (k = 1) ---------- */
function mideAbierto() {
  if (!G) return; const cel = M.celular, cab = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab')) || 72, r = ui?.panel.isConnected ? ui.panel.getBoundingClientRect() : null; // si se armó otro proyecto, este panel ya no está
  if (cel) { // lo más grande que quepa sobre el panel, con la esquina de la jaula libre para el botón Volver
    const alto = M.alto - (r ? parseFloat(getComputedStyle(ui.panel).bottom) + r.height : M.alto * .5) - 12, w = M.ancho, v = document.querySelector('#volver'), libre = v?.offsetWidth ? v.offsetLeft + v.offsetWidth + v.offsetTop + v.offsetHeight + 16 : 170, tapa = l => Math.max(12, libre - w / 2 + .207 * l); let l = Math.min(w - 32, alto - 12); while (l > 80 && l + tapa(l) > alto) l -= 2;
    const al = Math.min(alto - 24, w - 28 - (v?.offsetWidth ? v.offsetLeft + v.offsetWidth : 104)); if (al > l) { G.abierto = { x: w - 16 - al / 2, y: 12 + al / 2, r: al / 2 / COS }; return; } // con la letra al máximo queda poco alto: al lado del botón cabe más grande que debajo
    G.abierto = { x: w / 2, y: tapa(l) + Math.max(l, alto - tapa(l)) / 2, r: l / 2 / COS }; return;
  }
  const izq = Math.max(24, G.portada.lado), der = (r?.width ? r.left : M.ancho * .54) - 48, top = Math.max(60, cab + 16) /* bajo el botón Volver */, bot = M.alto - M.asoma() - 16, l = Math.max(160, Math.min(der - izq, bot - top));
  G.abierto = { x: izq + (der - izq) / 2, y: top + Math.max(l, bot - top) / 2, r: l / 2 / COS };
}
const jaula = (k = S.k) => { const a = G.portada, b = G.abierto; return { x: mete(a.x, b.x, k), y: mete(a.y, b.y, k), r: mete(a.r, b.r, k) }; };
const radio = () => mete(FECHA.paso, GRUPO.paso, limita(S.junta.v)) * .36;
const ESQUINAS = Array.from({ length: 8 }, (_, i) => { const a = (i - 2.5) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; });

/* ---------- letras: cada texto se dibuja una vez y después solo se mueve su imagen ---------- */
const LETRAS = new Map();
function letra(txt, px, color, peso = 800, borde = 0) {
  const k = [txt, px, color, peso, borde].join('|'); let q = LETRAS.get(k); if (q) return q; if (LETRAS.size > 120) LETRAS.clear();
  const e = document.createElement('canvas'), g = e.getContext('2d'), f = `${peso} ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.font = f; const w = g.measureText(txt).width, z = 4; e.width = Math.ceil((w + z * 2) * 2); e.height = Math.ceil((px * 1.1 + z * 2) * 2); g.scale(2, 2); g.font = f; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  if (borde) { g.strokeStyle = color; g.lineWidth = borde; g.strokeText(txt, z, z + px * .85); } else { g.fillStyle = color; g.fillText(txt, z, z + px * .85); }
  LETRAS.set(k, q = { e, w, z, px }); return q;
}
const pega = (c, q, x, y, s = 1) => c.drawImage(q.e, x - q.z * s, y - (q.z + q.px * .85) * s, q.e.width / 2 * s, q.e.height / 2 * s); // x: borde izquierdo, y: línea base
const limpiaLetras = () => { LETRAS.clear(); M.pide(); }; document.fonts?.addEventListener('loadingdone', limpiaLetras); M.alCambiar.add(() => LETRAS.clear());

/* La etiqueta junto al punto: quiénes pelearon y si acertó */
function etiqueta() {
  if (S.tag < 0 || S.tagA.v < .01) return null; const { x, y, r } = jaula(), i = S.tag, d = nombres(i), dos = t('ufc.e.pelea', d).replace(/\.$/, '').slice(d.x.length).trim(), f = M.color.fondo, q1 = letra(d.x.toUpperCase(), 18, f), q2 = letra(dos, 16, f, 600);
  const w = Math.ceil(Math.max(q1.w, q2.w) + 56), h = 56, cx = x + px[i] * r, cy = y + py[i] * r, sep = radio() * r * 1.5 + 10, abajo = cy - sep - h < (S.k > .5 ? 8 : G.portada.top - 8);
  return { i, q1, q2, w, h, x: limita(cx - w / 2, 8, M.ancho - w - 8), y: abajo ? cy + sep : cy - sep - h, a: S.tagA.v };
}
const SELLO = { claro: ['#B8102A', '#1D6A35'], oscuro: ['#F2434F', '#62C27F'] }; // los de la aplicación
function marca(c, x, y, l, si) { c.beginPath(); if (si) { c.moveTo(x - l, y); c.lineTo(x - l * .25, y + l * .75); c.lineTo(x + l, y - l * .75); } else { c.moveTo(x - l * .75, y - l * .75); c.lineTo(x + l * .75, y + l * .75); c.moveTo(x + l * .75, y - l * .75); c.lineTo(x - l * .75, y + l * .75); } c.stroke(); }

/* ---------- elegir una pelea ---------- */
function cerca(x, y, tol) { const j = jaula(), u = (x - j.x) / j.r, v = (y - j.y) / j.r; let m = -1, d = (tol / j.r) ** 2; for (let i = 0; i < n; i++) { const e = (px[i] - u) ** 2 + (py[i] - v) ** 2; if (e < d) { d = e; m = i; } } return m; }
const enJaula = (x, y) => { const j = jaula(), u = Math.abs(x - j.x) / j.r, v = Math.abs(y - j.y) / j.r; return v < COS && u < mitad(v, 1); };
const alcance = min => Math.max(min, FECHA.paso * jaula().r * .8);
function apunta(i) { if (i === S.sobre) return; S.sobre = i; if (i >= 0) avisa('e.pelea', nombres(i)); else if (S.sel >= 0) avisa('e.pelea', nombres(S.sel)); else base(); M.pide(); }
function elige(i, { deQuien = false } = {}) {
  if (i < 0) return; termina(); if (i !== S.sel || deQuien) { S.sel = i; S.sucio = true; if (!deQuien && S.quien >= 0 && P[i][1] !== S.quien && P[i][2] !== S.quien) suelta(); }
  avisa('e.pelea', nombres(i)); tarjeta(); M.pide();
}
function suelta() { S.quien = -1; if (ui) ui.busca.value = ''; }
function pasa(d) { const o = ORDEN[S.tl < 90 ? 'resultado' : S.orden].filter(i => P[i][3] >= S.min * 10), a = o.indexOf(S.sel); elige(a >= 0 ? o[(a + d + o.length) % o.length] : o.at(d > 0 ? 0 : -1)); }
function limpia() { // todo vuelve a como estaba en la portada
  if (!S.sucio) return; S.sucio = false; S.sel = S.sobre = -1; S.min = MIN; suelta(); if (S.tl >= 90 && S.orden !== 'resultado') ordena('resultado'); if (quieto()) asienta(); if (S.tl >= 90) avisa('e.fin', null, true); cierraLista(); filtro(); tarjeta(); M.pide();
}

/* ---------- la lona ----------
   Cede bajo la mano: las peleas cercanas se separan, menos la que está justo debajo, y en el borde casi nada porque ahí está tensada a la jaula.
   Un apretón la cruza en forma de octágono, el de la jaula. golpe() de mano.js solo abre círculos, así que aquí se mide con los mismos apretones. */
const octo = (x, y) => { const a = Math.abs(x), b = Math.abs(y); return Math.max(a, b, (a + b) * Math.SQRT1_2); }, ANILLO = .17, CRUZA = 1.7, VIDA = 1.1; // en radios de la jaula: ancho del anillo y cuánto avanza por segundo
const pasos = []; // los apretones que cayeron dentro de la jaula
function pisadas() { pasos.length = 0; if (mano.calma > 0) for (const o of mano.ondas) if (o.t < VIDA && enJaula(o.x, o.y + mano.dy)) pasos.push(o); return pasos.length; }

/* ---------- la escena ---------- */
const escena = {
  id: 'ufc', n, contada: false, reacciona: true, nombre: () => t('ufc.nombre'),
  mide() {
    const m = this.marco, l = Math.min(m.w, m.h), lado = parseFloat(getComputedStyle(document.querySelector('#ufc')).paddingLeft) || 24; G = { portada: { x: m.x + m.w / 2, y: m.y + m.h / 2, r: l / 2 / COS, lado, top: m.y } }; G.abierto = G.portada; mideAbierto(); S.k = limita(M.k.v);
    if (!marcoListo) { marcoListo = true; document.fonts?.load('800 100px "Barlow Condensed"', '419'); document.fonts?.load('600 16px "Barlow Condensed"', 'a'); document.querySelector('#ufc .marco').addEventListener('pointerleave', () => { if (!M.abierta) apunta(-1); }); }
    LETRAS.clear(); tarjeta(); filtro();
  },
  arranca() { S.tl = 0; S.corre = true; S.rev = 0; S.sel = S.sobre = -1; S.min = MIN; suelta(); ordena('fecha'); avisa('e.espera', null, true); filtro(); tarjeta(); },
  final() { S.tl = 99; S.corre = false; S.rev = n + 1; S.tag = -1; S.tagA.fija(0); ordena('resultado', true); asienta(); base(true); },
  avanza(dt, k) {
    S.k = k; let vivo = false;
    if (S.corre) {
      vivo = true; S.tl += dt; const antes = S.rev; S.rev = Math.min(n + 1, revisadas(S.tl - PARTE)); const i = Math.min(n, Math.floor(S.rev + .5)); if (S.rev > 0) for (let j = Math.floor(antes); j < Math.min(n, S.rev); j++) brillo[j] = 1; // al ir rápido también se marcan las que pasó en este cuadro
     
      if (S.rev > 0 && S.tl < JUNTA && performance.now() - S.tDice >= 250) avisa('e.revisa', { i: limita(Math.floor(S.rev) + 1, 1, n), a: SUMA[i] });
      if (S.tl >= JUNTA && S.orden !== 'resultado') ordena('resultado'); if (S.tl >= FIN) { S.tl = 99; S.corre = false; avisa('e.fin', null, true); }
    }
    const w = 2 * Math.PI / .62, ya = quieto(), cae = Math.exp(-w * dt), L = LUGAR[S.orden], va = PRISA.map(p => 1 - Math.exp(-p * dt));
    for (let i = 0; i < n; i++) {
      const mx = L[i][0], my = L[i][1], dx = px[i] - mx, dy = py[i] - my;
      if (dx || dy) { if (ya) { px[i] = mx; py[i] = my; vx[i] = vy[i] = 0; } else {
        vivo = true; if (tarda[i] > 0 && !vx[i] && !vy[i]) tarda[i] -= dt; else { const cx = vx[i] + w * dx, cy = vy[i] + w * dy; px[i] = mx + (dx + cx * dt) * cae; py[i] = my + (dy + cy * dt) * cae; vx[i] = (vx[i] - w * cx * dt) * cae; vy[i] = (vy[i] - w * cy * dt) * cae; if (Math.abs(px[i] - mx) + Math.abs(py[i] - my) < 6e-4 && Math.abs(vx[i]) + Math.abs(vy[i]) < .004) { px[i] = mx; py[i] = my; vx[i] = vy[i] = 0; } } } }
      const m = metas(i); for (let q = 0; q < 6; q++) { const c = CAMPOS[q], d = m[q] - c[i]; if (!d) continue; vivo = true; c[i] = ya || Math.abs(d) < .01 ? m[q] : q === 2 && d > 0 ? 1 : c[i] + d * va[q]; }
    }
    if (ya) S.junta.fija(S.junta.meta); else vivo = S.junta.paso(dt, .001) || vivo;
    const lento = S.corre && S.rev > 0 && S.rev < LENTAS + .6, tag = S.sobre >= 0 ? S.sobre : lento ? Math.min(LENTAS - 1, Math.floor(S.rev)) : k < .5 && !S.corre ? S.sel : -1; // con el proyecto abierto, la elegida se lee en la tarjeta
    S.tagA.meta = tag >= 0 && !(lento && S.rev > LENTAS + .2) ? 1 : 0; if (tag >= 0) S.tag = tag; if (ya) S.tagA.fija(S.tagA.meta); else vivo = S.tagA.paso(dt, .004) || vivo;
    if (S.espera) { if (performance.now() - S.tDice >= 250) avisa(...S.espera, true); else vivo = true; }
    return vivo;
  },
  puntos(b, fin) {
    const { x, y, r } = jaula(fin ? 0 : S.k), r0 = (fin ? GRUPO.paso * .36 : radio()) * r, hay = !fin && (pisadas() > 0 || mano.f * mano.calma > .004), paso = r0 / .36, cede = Math.min(8, paso * .3), ancho = Math.max(80, paso * 5), mx = mano.x, my = mano.y + mano.dy;
    for (let i = 0; i < n; i++) {
      if (fin) { b.x[i] = x + GRUPO.v[i][0] * r; b.y[i] = y + GRUPO.v[i][1] * r; b.r[i] = r0; b.a[i] = 1; b.c[i] = 0; b.h[i] = P[i][4] ? 0 : AGUJERO; continue; }
      const es = i === S.sel || i === S.sobre; b.x[i] = x + px[i] * r; b.y[i] = y + py[i] * r; b.c[i] = es || brillo[i] > .3 ? 1 : 0; b.h[i] = AGUJERO * hueco[i]; // las falladas: un aro
      b.r[i] = es ? r0 * 1.3 : r0 * mete(.84, 1, vista[i]) * (1 + .4 * brillo[i]) * mete(1, .5, chico[i]); b.a[i] = es ? 1 : Math.max(brillo[i], mete(.5, 1, vista[i])) * mete(1, .36, Math.max(chico[i], lejos[i]));
      if (!hay) continue; const X = b.x[i], Y = b.y[i], c = pisa(X, Y, ancho), tensa = 1 - .75 * tramo(.55, .86, octo(px[i], py[i])); let dx = 0, dy = 0, alza = 0;
      if (c) { const f = 3.5 * c * (.75 + .25 * mano.aprieta) * cede / ancho; dx = (X - mx) * f; dy = (Y - my) * f; }
      for (const o of pasos) { const u = X - o.x, v = Y - o.y - mano.dy, d = octo(u, v), w = 1 - Math.abs(d / r - o.t * CRUZA) / ANILLO; if (w <= 0) continue; const s = w * w * (3 - 2 * w) * o.fuerza * (1 - o.t / VIDA) * mano.calma, l = Math.hypot(u, v) || 1; alza += s; dx += u / l * s * cede * .5; dy += v / l * s * cede * .5; }
      const l = Math.hypot(dx, dy), tope = l > cede ? cede / l : 1; b.x[i] = X + dx * tope * tensa; b.y[i] = Y + dy * tope * tensa; b.r[i] *= 1 + .16 * Math.min(1, alza); // crece entero: lo lleno sigue lleno y lo vacío, igual de vacío
    }
  },
  /* La jaula: la baranda, la línea de adentro y un poste en cada esquina. Cuando se agrupan, también los bordes de la franja. */
  lineas() {
    const { x, y, r } = jaula(), { fondo, tinta, toque } = M.color, oct = q => [...ESQUINAS, ESQUINAS[0]].flatMap(([a, b]) => [x + a * q * r, y + b * q * r]), g = limita(S.junta.v), raya = mezcla(fondo, tinta, .5);
    const l = [{ p: oct(FUERA), g: Math.max(3.5, r * .022), c: tinta, a: 1 }, { p: oct(REJA), g: 1.25, c: raya, a: 1 }, ...ESQUINAS.map(([a, b]) => ({ p: [x + a * .967 * r, y + b * .967 * r, x + a * .995 * r, y + b * .995 * r], g: Math.max(6, r * .038), c: toque, a: 1, en: 0 }))]; // los postes van en la baranda
    if (g > .02) for (const v of [GRUPO.y1, GRUPO.y2]) { const w = mitad(v, REJA) * r * g; l.push({ p: [x - w, y + v * r, x + w, y + v * r], g: 1.25, c: raya, a: g, pieza: 0 }); } // van con el piso
    return l;
  },
  piezas() { // el piso es del color del fondo; con las esquinas cortadas es un octágono
    const { x, y, r } = jaula(), l = r * COS * REJA, e = etiqueta(), v = [{ id: 'piso', x: x - l, y: y - l, w: 2 * l, h: 2 * l, r: .2929 * 2 * l, corte: 1, f: M.color.fondo, b: null, g: 0, a: 1 }];
    if (e) v.push({ id: 'etiqueta', x: e.x, y: e.y, w: e.w, h: e.h, r: 4, f: M.color.tinta, b: null, g: 0, a: e.a }); return v;
  },
  debajo(c, a, viaja) {
    if (viaja) return; c.lineCap = c.lineJoin = 'round';
    for (const l of this.lineas()) { c.globalAlpha = a * l.a; c.strokeStyle = l.c; c.lineWidth = l.g; c.beginPath(); for (let i = 0; i < l.p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](l.p[i], l.p[i + 1]); c.stroke(); }
  },
  encima(c, a, viaja) {
    const { x, y, r } = jaula(), { fondo, tinta, toque } = M.color, { b } = this;
    const g = tramo(.8, 1, S.junta.v);
    if (g > 0) { // el resultado en la lona: 419 llenas hacia abajo, 209 vacías hacia arriba
      const f = filtradas(), R = G.portada.r, s = r / R, z = v => Math.round(R * v), sube = (1 - g) * .03 * r, y1 = y + GRUPO.y1 * r, y2 = y + GRUPO.y2 * r, alto = y2 - y1;
      const si = letra(String(f.a), z(.4), tinta), no = letra(String(f.n - f.a), z(.2), tinta, 800, Math.max(1.5, R * .007)), siT = letra(t('ufc.demo.acertadas'), z(.105), tinta, 600), noT = letra(t('ufc.demo.falladas'), z(.105), tinta, 600);
      const aire = r * .06, corte = r * .22, ancho = (si.w + siT.w + Math.max(no.w, noT.w)) * s + aire * .6 + corte, x0 = x - ancho / 2, pie = y1 + (alto + si.px * .7 * s) / 2 + sube, x1 = x0 + si.w * s + aire * .6, x2 = x0 + ancho - Math.max(no.w, noT.w) * s, xc = x2 - corte / 2, cima = pie - si.px * .7 * s;
      c.globalAlpha = a * g; pega(c, si, x0, pie, s); pega(c, siT, x1, pie, s); pega(c, no, x2, cima + no.px * .7 * s, s); pega(c, noT, x2, pie, s);
      c.strokeStyle = tinta; c.globalAlpha = a * g * .5; c.lineWidth = 1.25; c.beginPath(); c.moveTo(xc + alto * .09, cima); c.lineTo(xc - alto * .09, pie); c.stroke();
    }
    c.lineCap = c.lineJoin = 'round'; c.globalAlpha = a; c.strokeStyle = toque;
    for (let i = 0; i < n; i++) { // la elegida y las del peleador buscado: un aro, con aire para que no choque con las vecinas
      const es = i === S.sel || i === S.sobre; if (!es && !(S.quien >= 0 && (P[i][1] === S.quien || P[i][2] === S.quien))) continue; const q = b.r[i], arco = v => { c.beginPath(); c.arc(b.x[i], b.y[i], v, 0, 6.2832); };
      c.fillStyle = fondo; arco(q + 5); c.fill(); c.fillStyle = es ? toque : tinta; arco(q); c.fill(); if (hueco[i] > .02) { c.fillStyle = fondo; arco(q * AGUJERO * hueco[i]); c.fill(); } c.lineWidth = 2; arco(q + 4); c.stroke();
    }
    const aire = Math.min(3, radio() * r * .43); c.strokeStyle = tinta; c.lineWidth = M.celular ? 1.25 : 1.5; for (let i = 0; i < n; i++) if (junto[i] > .02 && i !== S.sobre) { c.globalAlpha = a * junto[i]; c.beginPath(); c.arc(b.x[i], b.y[i], b.r[i] + aire * junto[i], 0, 6.2832); c.stroke(); } // las otras peleas de esos dos: un aro fino que cabe entre las vecinas
    const e = !viaja && etiqueta(); if (!e) return; c.globalAlpha = a * e.a; c.fillStyle = tinta; c.beginPath(); c.roundRect(e.x, e.y, e.w, e.h, 4); c.fill(); pega(c, e.q1, e.x + 40, e.y + 25); pega(c, e.q2, e.x + 40, e.y + 44);
    if (e.i >= S.rev - .5) { c.fillStyle = SELLO[M.tema() === 'claro' ? 'oscuro' : 'claro'][0]; c.beginPath(); c.arc(e.x + 21, e.y + 28, 6, 0, 6.2832); c.fill(); } else { c.strokeStyle = SELLO[M.tema() === 'claro' ? 'oscuro' : 'claro'][P[e.i][4]]; c.lineWidth = 3; marca(c, e.x + 21, e.y + 28, 8, P[e.i][4]); }
  },
  toca(x, y) { if (S.tl < 90) return false; const i = cerca(x, y, alcance(14)); if (i < 0) return false; if (i === S.sel) { S.sel = -1; S.sobre = -1; base(); tarjeta(); } else elige(i); return true; },
  sobre(x, y) { const i = S.tl < 90 ? -1 : cerca(x, y, alcance(0)); if (S.tl >= 90) apunta(i); return i >= 0 || enJaula(x, y); },
  dentro: enJaula,

  monta({ ventana, hoja }) {
    const flecha = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
    ventana.innerHTML = `<div class="uf-panel" data-control data-solido>
        <div class="uf-tarjeta">
          <div class="uf-evento"><p><b data-uf-evento></b><span data-uf-fecha></span><span data-uf-numero></span><span class="uf-toca" data-t="ufc.demo.toca"></span></p><div class="uf-pasos"><button type="button" data-uf="antes" data-t-aria="ufc.demo.antes">${flecha('M10 3 5 8l5 5')}</button><button type="button" data-uf="despues" data-t-aria="ufc.demo.despues">${flecha('m6 3 5 5-5 5')}</button></div></div>
          <div class="uf-pelea">
            <p class="uf-cara"><b data-uf-x></b><i aria-hidden="true"></i><b data-uf-y></b></p>
            <div class="uf-dijo"><p><span data-t="ufc.demo.eligio"></span> <b data-uf-elegido></b></p><p class="uf-seguro" data-uf-seguro></p><div class="uf-barra" aria-hidden="true"><i></i></div><p class="uf-escala" aria-hidden="true"><span>50 %</span><span>100 %</span></p></div>
            <div class="uf-paso"><p class="uf-sello"><svg viewBox="0 0 16 16" aria-hidden="true"><path data-uf-marca /></svg><span></span></p><p class="uf-real"><span data-t="ufc.demo.paso"></span><b data-uf-gano></b><span data-uf-como></span></p></div>
          </div>
        </div>
        <div class="uf-usa">
          <div class="uf-busca"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM13 13l4 4"/></svg><input id="uf-busca" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="uf-lista" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" data-t-aria="ufc.demo.busca"></div>
          <div class="uf-orden" role="group" data-t-aria="ufc.demo.ordena"><button type="button" data-orden="fecha" data-t="ufc.demo.porFecha"></button><button type="button" data-orden="resultado" data-t="ufc.demo.porResultado"></button></div>
          <div class="uf-minimo"><label for="uf-filtro" data-t="ufc.demo.filtro"></label><output for="uf-filtro"></output><input id="uf-filtro" type="range" min="${MIN}" max="85" step="1" value="${S.min}"></div>
        </div>
        <ul id="uf-lista" role="listbox" data-t-aria="ufc.demo.busca" hidden></ul><p class="uf-nada" role="status" hidden></p>
        <p class="estado"><span data-estado="ufc" aria-live="polite"></span> <span data-t="ufc.real"></span></p>
      </div>`;
    hoja.innerHTML = hojaDe('ufc', { capturas: [['octagono', 599], 'cartelera', 'analisis', 'resultados'], ancho: 1200, alto: 750, dato: `${REPO}/blob/main/modelado/evaluar_modelo.py`, repo: REPO });
    const q = s => ventana.querySelector(s);
    ui = { panel: q('.uf-panel'), toca: q('.uf-toca'), pelea: q('.uf-pelea'), evento: q('[data-uf-evento]'), fecha: q('[data-uf-fecha]'), numero: q('[data-uf-numero]'), x: q('[data-uf-x]'), y: q('[data-uf-y]'), elegido: q('[data-uf-elegido]'), seguro: q('[data-uf-seguro]'), barra: q('.uf-barra i'), sello: q('.uf-sello'), marca: q('[data-uf-marca]'), gano: q('[data-uf-gano]'), como: q('[data-uf-como]'), busca: q('#uf-busca'), lista: q('#uf-lista'), nada: q('.uf-nada'), orden: [...ventana.querySelectorAll('[data-orden]')], filtro: q('#uf-filtro'), valor: q('output'), activa: -1 };
    M.traduce(ventana); M.traduce(hoja); repite(); tarjeta(); filtro(); ui.orden.forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.orden === S.orden)); b.onclick = () => { termina(); S.sucio = true; ordena(b.dataset.orden); }; });
    q('[data-uf=antes]').onclick = () => pasa(-1); q('[data-uf=despues]').onclick = () => pasa(1);
    ui.filtro.oninput = () => { termina(); S.min = +ui.filtro.value; S.sucio = true; if (quieto()) asienta(); filtro(); base(); M.pide(); };
    buscador(); const panel = ui.panel, usa = q('.uf-usa'); new ResizeObserver(() => { if (!panel.isConnected) return; panel.style.setProperty('--sobre', `${panel.getBoundingClientRect().bottom - usa.getBoundingClientRect().top + 8}px`); mideAbierto(); M.pide(); }).observe(panel); enlaza(document.querySelector('#ventana'));
  },
  alAbrir() { S.sobre = -1; mideAbierto(); },
  abre() { if (!M.abierta) limpia(); },
  alCerrar() { limpia(); S.sobre = -1; },
};
export default escena;

/* ---------- el proyecto abierto ---------- */
function tarjeta() {
  if (!ui) return; const hay = S.sel >= 0; ui.toca.hidden = hay; ui.pelea.classList.toggle('vacia', !hay); ui.pelea.setAttribute('aria-hidden', String(!hay)); ui.busca.placeholder = t('ufc.demo.busca');
  if (!hay) { ui.evento.textContent = ui.fecha.textContent = ui.numero.textContent = ''; ui.barra.style.transform = ''; return; }
  const [ev, , , s, si, m, asalto, minuto] = P[S.sel], { x, y } = nombres(S.sel), [f, nombre] = EVENTOS[ev], [a, me, d] = f.split('-').map(Number), pon = (e, v) => { e.textContent = v; };
  pon(ui.evento, nombre); pon(ui.fecha, new Date(a, me - 1, d).toLocaleDateString(local(), { day: 'numeric', month: M.celular ? 'short' : 'long', year: 'numeric' })); pon(ui.numero, t('ufc.demo.de', { i: S.sel + 1 })); pon(ui.x, x); pon(ui.y, y); pon(ui.elegido, x); pon(ui.seguro, t('ufc.demo.seguro', { s: pct(s) }));
  ui.barra.style.transform = `scaleX(${(s - 500) / 500})`; ui.sello.dataset.si = si; pon(ui.sello.lastElementChild, t(si ? 'ufc.demo.acerto' : 'ufc.demo.fallo')); ui.marca.setAttribute('d', si ? 'M2.5 8.5 6 12l7.5-8' : 'M3.5 3.5l9 9M12.5 3.5l-9 9');
  pon(ui.gano, t('ufc.demo.gano', { x: si ? x : y })); pon(ui.como, t(`ufc.demo.m${m}`) + (asalto && minuto ? `, ${t('ufc.demo.cuando', { r: asalto, m: minuto })}` : ''));
}
function filtro() { if (!ui) return; ui.filtro.value = S.min; ui.valor.textContent = `${S.min} %`; ui.filtro.setAttribute('aria-valuetext', `${S.min} %`); ui.filtro.style.setProperty('--va', `${(S.min - MIN) / 35 * 100}%`); }

/* Buscar un peleador: sin tildes ni mayúsculas, con el mouse o con las flechas y Enter */
const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), LLANOS = NOMBRES.map(llano);
function cierraLista() { if (!ui) return; ui.lista.hidden = ui.nada.hidden = true; ui.activa = -1; ui.busca.setAttribute('aria-expanded', 'false'); ui.busca.removeAttribute('aria-activedescendant'); }
function buscador() {
  const { busca, lista: l, nada } = ui, activa = i => { ui.activa = i; [...l.children].forEach((o, j) => o.setAttribute('aria-selected', String(j === i))); if (i >= 0) busca.setAttribute('aria-activedescendant', `uf-o${i}`); else busca.removeAttribute('aria-activedescendant'); };
  const toma = o => { if (!o) return; const q = +o.dataset.quien; busca.value = NOMBRES[q]; S.quien = q; S.sucio = true; cierraLista(); let u = -1; P.forEach((p, i) => { if (p[1] === q || p[2] === q) u = i; }); elige(u, { deQuien: true }); if (quieto()) asienta(); };
  const muestra = () => {
    const v = llano(busca.value); if (S.quien >= 0) { S.quien = -1; if (quieto()) asienta(); M.pide(); } if (!v) { cierraLista(); return; }
    const van = LLANOS.map((s, i) => [s.startsWith(v) ? 0 : s.includes(` ${v}`) ? 1 : s.includes(v) ? 2 : 3, i]).filter(p => p[0] < 3).sort((a, b) => a[0] - b[0]).slice(0, 6);
    l.replaceChildren(...van.map(([, i], j) => Object.assign(document.createElement('li'), { id: `uf-o${j}`, role: 'option', textContent: NOMBRES[i] }))); [...l.children].forEach((o, j) => { o.dataset.quien = van[j][1]; });
    l.hidden = !van.length; nada.hidden = !!van.length; nada.textContent = van.length ? '' : t('ufc.demo.nada'); busca.setAttribute('aria-expanded', String(!!van.length)); activa(-1);
  };
  busca.oninput = muestra; busca.onfocus = () => busca.select(); busca.onblur = cierraLista;
  busca.onkeydown = e => {
    const m = l.hidden ? 0 : l.children.length, d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); if (!m) { if (S.quien < 0) muestra(); return; } activa(ui.activa < 0 ? (d > 0 ? 0 : m - 1) : (ui.activa + d + m) % m); } else if (e.key === 'Enter') { e.preventDefault(); if (m) toma(l.children[Math.max(0, ui.activa)]); }
    else if (e.key === 'Escape' && (m || !nada.hidden)) { e.preventDefault(); cierraLista(); }
  };
  l.onpointerdown = e => e.preventDefault(); /* que el campo no pierda el foco */ l.onclick = e => toma(e.target.closest('li')); l.onpointermove = e => { const i = [...l.children].indexOf(e.target.closest('li')); if (e.pointerType === 'mouse' && i !== ui.activa) activa(i); };
}

/* Tocar o recorrer los puntos: con el mouse encima se lee la etiqueta; con el dedo de lado se pasa de pelea en pelea */
function enlaza(v) {
  if (v.dataset.ufc) return; v.dataset.ufc = '1'; let g = null; const libre = e => M.abierta === 'ufc' && !e.target.closest('[data-solido],button,a,input');
  v.addEventListener('pointerdown', e => { g = libre(e) && !e.button && enJaula(e.clientX, e.clientY) ? { id: e.pointerId, x: e.clientX, y: e.clientY, va: false } : null; });
  v.addEventListener('pointermove', e => {
    if (M.abierta !== 'ufc') return; if (g?.id === e.pointerId && (g.va || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8)) { if (!g.va) { g.va = true; v.setPointerCapture(e.pointerId); } const i = cerca(e.clientX, e.clientY, 40); if (i >= 0 && i !== S.sel) { S.sobre = -1; elige(i); } return; }
    if (e.pointerType !== 'mouse' || S.tl < 90) return; const i = libre(e) ? cerca(e.clientX, e.clientY, alcance(0)) : -1; v.style.cursor = i >= 0 ? 'pointer' : ''; apunta(i);
  });
  const fin = e => { if (g?.id !== e.pointerId) return; const { va } = g; g = null; if (e.type === 'pointerup' && !va) { const i = cerca(e.clientX, e.clientY, alcance(18)); if (i >= 0) elige(i); } }; v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin); v.addEventListener('pointerleave', () => { if (M.abierta === 'ufc') apunta(-1); });
}
addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || M.abierta !== 'ufc' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,.capturas,[popover]')) return; e.preventDefault(); pasa(d); });
