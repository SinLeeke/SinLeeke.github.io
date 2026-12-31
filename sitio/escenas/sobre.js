/* Sobre mí: cada punto es una semana desde que entré a la universidad. Dan una vuelta por año alrededor de la foto y al bajar se ordenan en un calendario. */
import { Tejido, pintaLinea } from '../viaje.js';
import { mezcla } from '../colores.js';
import { M, limita, mete, tramo, suave, sale, quieto } from '../motor.js';
import { idioma } from '../textos.js';
import { mano, cerca, golpe } from '../mano.js';
const DIA = 864e5, PARTE = Date.UTC(2022, 2, 7), HOY = Math.max(Date.UTC(2026, 11, 28), Date.now()), TOPE = Date.UTC(2027, 11, 31); // la primera semana de clases de 2022 y hoy
const AYUDA = [[Date.UTC(2024, 7, 1), Date.UTC(2025, 0, 31)], [Date.UTC(2026, 8, 1), Date.UTC(2026, 11, 31)]]; // las dos ayudantías
/* Dónde parte cada mes, de 0 a 1 en el año, según sus días */
const MESES = Array.from({ length: 13 }, (_, m) => (Date.UTC(2023, m, 1) - Date.UTC(2023, 0, 1)) / DIA / 365);
/* Cada semana, de lunes a domingo, va en el mes y el año de su jueves, que es donde tiene más días. Dentro del mes, sus 4 o 5 semanas se reparten parejas y ninguna queda sobre una raya. u: su lugar en el año, de 0 a 1 */
const SEMANAS = []; for (let d = PARTE; d <= Math.min(HOY, TOPE); d += 7 * DIA) {
  const f = new Date(d + 3 * DIA), a = f.getUTCFullYear(), m = f.getUTCMonth(), dia = f.getUTCDate(), dias = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(), k = Math.ceil(dia / 7) - 1, hay = k + 1 + Math.floor((dias - dia) / 7);
  SEMANAS.push({ a: a - 2022, m, u: mete(MESES[m], MESES[m + 1], (k + .5) / hay), ayuda: AYUDA.some(([p, q]) => d + 6 * DIA >= p && d <= q) });
}
const NOMBRES = {};
const mesesDe = l => NOMBRES[l] ||= ['short', 'narrow'].map(month => {
  const fmt = new Intl.DateTimeFormat(l === 'en' ? 'en-US' : 'es-CL', { month, timeZone: 'UTC' });
  return Array.from({ length: 12 }, (_, m) => { const s = fmt.format(new Date(Date.UTC(2023, m, 15))).replace(/\.$/, ''); return s[0].toUpperCase() + s.slice(1); });
});
const n = SEMANAS.length, ANOS = SEMANAS.at(-1).a + 1; let tl = 0, puestos = false, corre = false, foto, G = null, llega = 1, marco = null, quietas = null;
/* Un punto en el borde de un cuadrado de lado 2, partiendo arriba a la izquierda y girando como un reloj */
const borde = k => { const p = (k % 1) * 4, q = p % 1 * 2 - 1; return p < 1 ? [q, -1] : p < 2 ? [1, q] : p < 3 ? [-q, 1] : [-1, -q]; };
/* Sobre qué año va la mano: del 0 (2022) al último, con decimales entre dos años. Alrededor de la foto es la distancia al centro, porque cada vuelta es un cuadrado; en el calendario, la fila. Fuera de los años, o a medio camino entre las dos formas, no hay ninguno */
const anoBajoLaMano = k => {
  if (!mano.f || !mano.calma) return -9; const x = mano.x, y = mano.y + mano.dy, { l, paso, cal } = G;
  if (k < .02) return (Math.max(Math.abs(x - G.x), Math.abs(y - G.y)) - l / 2) / paso - .9;
  return k > .98 && x > cal.x - cal.izq && x < cal.x + 52 * cal.col + 10 ? (y - cal.y) / cal.fil - .5 : -9;
};
const PESO = new Float32Array(ANOS); // cuánto se distingue cada año, de 0 a 1. Sale directo de la posición de la mano: al pasar de un año al otro, uno sube lo que el otro baja
let saliendo = false; // el motor pregunta cómo queda al terminar de leer
const leido = () => saliendo ? G.fin : Math.min(M.y, G.fin); // hasta dónde se leyó; pasado el final se sale siempre igual, o la vuelta no sería la ida al revés
const baja = () => saliendo ? 1 : G?.cal ? suave(tramo(G.desde, G.hasta, M.y)) : 0; // 0 con la foto, 1 en el calendario
export default {
  set saliendo(v) { saliendo = v; },
  id: 'sobre', n, contada: false, reacciona: true, nombre: () => '',
  mide() {
    const m = this.marco, s = document.querySelector('#sobre'), t = s.getBoundingClientRect(), c = s.querySelector('.sb-calendario').getBoundingClientRect(); foto = document.querySelector('#foto'); const f = foto.getBoundingClientRect(), l = f.width, paso = Math.max(8, Math.min((Math.min(m.w, m.h + 40) - l) / 2 / (ANOS + .6), 26));
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, fAno = Math.round(limita(rem * .94, 13, 18)), fMes = Math.round(limita(rem * .78, 11, 15)), cab = Math.round(fMes + 12), izq = Math.round(fAno * 3.1 + 12);
    G = { x: f.left + l / 2, y: f.top - t.top + l / 2, l, paso, r: limita(paso * .2, 2, 4.2), cal: { x: c.left + izq, y: c.top - t.top + cab, col: (c.width - izq) / 52, fil: (c.height - cab) / ANOS, cab, fAno, fMes, izq }, desde: s.offsetTop + Math.max(40, c.top - t.top - innerHeight * 1.02), hasta: s.offsetTop + c.top - t.top + c.height - innerHeight * .72 };
    G.rc = Math.min(G.cal.col, G.cal.fil) * .3; G.tope = [paso * .5, Math.min(G.cal.col, G.cal.fil) * .41]; /* hasta dónde crece una semana sin tocar a la de al lado */ marco = quietas = null; this.tapa();
    G.arriba = s.offsetTop; G.fin = s.offsetTop + s.offsetHeight - M.alto; G.filas = [...s.querySelectorAll('.sb-sabe :is(dl > div, h3)')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.bottom - t.top - .5, r.right]; }); // las rayas de la tabla
  },
  /* Lo que se ve donde se está leyendo: las rayas de la tabla y, si asoma, el calendario */
  aLaVista() {
    const dy = leido() - G.arriba, ve = (a, b) => b - dy > 64 && a - dy < M.alto, { y, fil } = G.cal; return { filas: G.filas.filter(q => ve(q[1], q[1])), cal: ve(y, y + fil * ANOS) };
  },
  preparaIntro() { puestos = true; }, // el nombre de la pantalla de carga se vuelve las semanas: ya están puestas y solo falta la foto
  arranca() { tl = puestos ? 1.1 : 0; corre = true; }, final() { tl = 9; corre = false; this.tapa(); },
  tapa() { if (foto) { const k = !this.contada && !corre ? 0 : sale(tramo(1.1, 1.9, tl)); foto.style.opacity = k * llega; } }, // la foto aparece cuando el marco ya está armado, sin nada encima
  avanza(dt) { if (corre) { tl += dt; this.tapa(); if (tl > 2.2) { corre = false; tl = 9; } } return corre; },
  puntos(b, fin) {
    const q = fin || puestos ? 9 : tl, k = quieto() ? Math.round(baja()) : baja(), { x, y, l, paso, r, cal, rc, tope } = G, ano = fin ? -9 : anoBajoLaMano(k), viva = !fin && mano.calma > 0 && (mano.f > 0 || mano.ondas.length > 0);
    const alcance = mete(90, cal.fil * 1.5, k); // a cuántos px de la mano empieza a crecer una semana; en el calendario, menos, para no encender los años de al lado
    const baje = document.documentElement.dataset.contrast === 'high' ? 0 : 1; let hay = 0; // con alto contraste los demás años no se aclaran
    for (let i = 0; i < ANOS; i++) hay += PESO[i] = (1 - suave(tramo(.35, .65, Math.abs(ano - i)))) * mano.f * mano.calma;
    for (let i = 0; i < n; i++) {
      const w = SEMANAS[i], v = l / 2 + paso * (w.a + .9), [bx, by] = borde(w.u), e = sale(tramo(i / n * 1.1, i / n * 1.1 + .4, q)); // aparecen en el orden en que pasaron
      const tarda = w.u * .35, j = suave(limita((k - tarda) / .65)); b.x[i] = mete(x + bx * v, cal.x + w.u * 52 * cal.col, j); b.y[i] = mete(y + by * v, cal.y + (w.a + .5) * cal.fil, j); b.r[i] = mete(r, rc, j) * e * (w.ayuda ? 1.3 : 1); b.a[i] = w.ayuda ? 1 : .72; b.c[i] = w.ayuda ? 1 : 0;
      if (viva && b.r[i]) { // la mano levanta las semanas que tiene cerca y el año entero por el que pasa; los demás años se aquietan
        const s = PESO[w.a], sube = Math.max(cerca(b.x[i], b.y[i], alcance), golpe(b.x[i], b.y[i], 50) * .6); b.r[i] = Math.max(b.r[i], Math.min(b.r[i] * (1 + .24 * s + .36 * sube), mete(tope[0], tope[1], j))); b.a[i] = mete(mete(b.a[i], 1, Math.max(s, sube)), w.ayuda ? .69 : .57, baje * limita(hay - s) * (1 - sube)); // las que bajan siguen siendo datos: ahí todavía cumplen 3:1 en los dos temas
      }
    }
  },
  /* El marco de la foto y sus cuatro esquinas; al bajar se estiran y son las rayas del calendario */
  cuadro() { const { x, y, l, paso } = G, v = l / 2 + Math.max(5, paso * .34), q = l * .11, { fondo, tinta, toque } = M.color; return [{ p: [x - v, y - v, x + v, y - v, x + v, y + v, x - v, y + v, x - v, y - v], g: 1, c: mezcla(fondo, tinta, .4), a: 1 }, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ p: [x + i * v, y + j * (v - q), x + i * v, y + j * v, x + i * (v - q), y + j * v], g: 3, c: toque, a: 1 }))]; },
  rayas() {
    const { x, y, col, fil } = G.cal, alto = document.documentElement.dataset.contrast === 'high', cAno = mezcla(M.color.fondo, M.color.tinta, alto ? .55 : .24), cMes = mezcla(M.color.fondo, M.color.tinta, alto ? .35 : .14), w = 52 * col, h = fil * ANOS;
    return [
      { p: [x - 10, y, x - 10, y + h], g: 1, c: cAno, a: 1 },
      { p: [x, y, x + w, y], g: 1, c: cAno, a: 1 },
      ...Array.from({ length: ANOS - 1 }, (_, i) => ({ p: [x, y + (i + 1) * fil, x + w, y + (i + 1) * fil], g: 1, c: cAno, a: 1 })),
      ...MESES.slice(1, 12).map(s => ({ p: [x + s * w, y, x + s * w, y + h], g: 1, c: cMes, a: tramo(.8, 1, baja()) })), // llegan al final, con los nombres, para no cruzar el texto en el camino
    ];
  },
  lineas() {
    if (baja() < .5) return this.cuadro().map((l, i) => i ? { ...l, pieza: 0 } : l);
    const { filas, cal } = this.aLaVista(), r = filas.map(([a, y, b]) => ({ p: [a, y, b, y], g: 1, c: mezcla(M.color.fondo, M.color.tinta, .22), a: 1 })); return cal || !r.length ? [...this.rayas(), ...r] : r;
  },
  piezas() {
    let x, y, w, h; const v = baja() < .5 ? null : this.aLaVista();
    if (!v) [x, y, w, h] = [G.x - G.l / 2, G.y - G.l / 2, G.l, G.l];
    else if (v.cal || !v.filas.length) [x, y, w, h] = [G.cal.x, G.cal.y, 52 * G.cal.col, G.cal.fil * ANOS];
    else { x = v.filas[0][0]; y = v.filas[0][1]; w = Math.max(...v.filas.map(q => q[2])) - x; h = Math.max(...v.filas.map(q => q[1])) - y; }
    return [{ id: 'marco', x, y, w, h: Math.max(h, 1), r: 0, f: null, b: null, a: 1 }];
  },
  /* La foto espera quieta en su lugar y aparece cuando el marco ya está armado: ni se deforma ni se tapa */
  sigue(q, cajas, tope) { const s = document.querySelector('#sobre'); s.classList.toggle('viaja', !!cajas); const entra = cajas && (M.y < tope || (M.saltando && Math.abs(M.y - tope) <= 4)); llega = entra ? tramo(.76, .98, 1 - q) : 1; foto.style.transform = cajas && M.y < tope ? `translateY(${(M.y - tope).toFixed(1)}px)` : ''; this.tapa(); },
  debajo(c, a, viaja) {
    if (viaja) return; const j = quieto() ? Math.round(baja()) : baja(); if (!j || j === 1) { const clave = `${j} ${M.color.clave} ${document.documentElement.dataset.contrast}`; if (quietas?.clave !== clave) quietas = { clave, l: j ? this.rayas() : this.cuadro() }; /* mientras la mano pasa, las rayas no cambian: no se arman en cada cuadro */ for (const l of quietas.l) pintaLinea(c, l, a); return; }
    const clave = M.color.clave; if (marco?.clave !== clave) { marco = new Tejido({ l: this.cuadro(), p: [], dy: 0 }, { l: this.rayas(), p: [], dy: 0 }); marco.clave = clave; } marco.mueve(j, j); marco.pintaLineas(c);
  },
  encima(c, a) { // los años de cada fila y los 12 meses arriba; en camino también, que se van y llegan de a poco
    const k = tramo(.8, 1, baja()); if (!k) return;
    const { x, y, col, fil, cab, fAno, fMes } = G.cal, alto = document.documentElement.dataset.contrast === 'high';
    c.globalAlpha = a * k; c.fillStyle = M.color.tinta; c.font = `600 ${fAno}px "Hanken Grotesk", sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'right';
    for (let i = 0; i < ANOS; i++) c.fillText(2022 + i, x - 18, y + (i + .5) * fil + 1);
    const [cortos, iniciales] = mesesDe(idioma()); c.font = `600 ${fMes}px "Hanken Grotesk", sans-serif`;
    const minMes = Math.min(...Array.from({ length: 12 }, (_, m) => (MESES[m + 1] - MESES[m]) * 52 * col));
    const maxCorto = Math.max(...cortos.map(s => c.measureText(s).width));
    const lista = maxCorto <= minMes - 6 ? cortos : iniciales;
    c.fillStyle = alto ? M.color.tinta : mezcla(M.color.fondo, M.color.tinta, .78); c.textAlign = 'center';
    for (let m = 0; m < 12; m++) c.fillText(lista[m], x + (MESES[m] + MESES[m + 1]) / 2 * 52 * col, y - cab / 2);
  },
};
