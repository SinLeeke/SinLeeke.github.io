/* Lo que viene: los mismos 746 puntos de todas las pantallas forman uno solo, tan grande que no cabe. Se llena desde el centro y los de afuera quedan huecos: está a medio hacer. */
import { M, limita, mete, tramo, sale } from '../motor.js';
import { pintaLinea, pintaPieza } from '../viaje.js';
import { mezcla } from '../colores.js';
import { cerca, golpe } from '../mano.js';

const n = 746, VUELTAS = 15, LLENAS = 8, TAU = 2 * Math.PI; // 746 puntos en 15 vueltas; las 8 de adentro terminan llenas
const PUNTOS = [[0, 0, 0]]; // en qué vuelta va cada uno y hacia dónde, con el radio del círculo igual a 1
for (let v = 1; v <= VUELTAS; v++) { const c = v < VUELTAS ? Math.round(v * 745 / 120) : n - PUNTOS.length; for (let i = 0; i < c; i++) { const a = (i / c + v * .0833) * TAU; PUNTOS.push([v, Math.cos(a) * v / (VUELTAS + .5), Math.sin(a) * v / (VUELTAS + .5)]); } }
let G = null, tl = 0, corre = false;
const DURA = 1.7;

const radio = m => M.celular ? Math.max(m.w * .74, m.h * .62) : Math.max(m.w * .62, m.h * .74);

const escena = {
  id: 'algo', n, contada: false, reacciona: true, nombre: () => '',
  mide() { // en computador se sale por la derecha y por abajo; en celular, por arriba y por la derecha, para no pasar por el texto
    const { cx: x, cy: y } = this.centro(); G = { r: radio(this.marco), x, y };
  },
  centro: () => { const m = escena.marco, r = radio(m); return { cx: m.x + r, cy: M.celular ? m.y + m.h - r : m.y + r }; }, // de ahí salen las ondas del fondo
  arranca() { tl = 0; corre = true; },
  final() { tl = DURA; corre = false; },
  avanza(dt) { if (corre && (tl += dt) >= DURA) { tl = DURA; corre = false; } return corre; },
  puntos(b, fin) {
    const { x, y, r } = G, q = fin ? DURA : tl, R = r * .3, ancho = r * .2, g = r / (VUELTAS + .5) * .36;
    for (let i = 0; i < n; i++) {
      const [v, u, w] = PUNTOS[i], px = x + u * r, py = y + w * r, s = v > LLENAS ? 0 : v ? sale(tramo(v * .13, v * .13 + .5, q)) : 1; // se llena de adentro hacia afuera
      const t = fin ? 0 : Math.max(Math.min(1, 1.7 * cerca(px, py, R)), Math.min(1, 1.25 * golpe(px, py, ancho, 620))), e = Math.max(s, t); // la mano llena los que tiene cerca y, al apretar, los de más afuera; después se vacían
      b.x[i] = px; b.y[i] = py; b.r[i] = g * mete(.86, 1, e) * (1 + .14 * t); b.h[i] = .74 * (1 - e); b.a[i] = 1; b.c[i] = v > 2 ? 0 : 1; /* el centro va con el toque */
    }
  },
  /* Lo que comparte: el borde del punto grande y el disco */
  lineas() { const { x, y, r } = G, p = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU - Math.PI; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } return [{ p, g: 2, c: mezcla(M.color.fondo, M.color.tinta, .5), a: 1 }]; },
  piezas() { const { x, y, r } = G; return [{ id: 'disco', x: x - r, y: y - r, w: 2 * r, h: 2 * r, r, f: mezcla(M.color.fondo, M.color.tinta, .07), b: null, a: 1 }]; },
  debajo(c, a, viaja) { if (viaja || !G) return; this.piezas().forEach(p => pintaPieza(c, p, a)); this.lineas().forEach(l => pintaLinea(c, l, a)); },
};
export default escena;
