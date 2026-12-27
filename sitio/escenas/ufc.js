/* UFC: cada punto es una pelea real de 2025 o 2026 que el modelo no conocía. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { pintaLinea, pintaPieza } from '../viaje.js';
import { mezcla } from '../colores.js';
import { EVENTOS, NOMBRES, P } from '../datos/ufc.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = P.length, REPO = 'https://github.com/SinLeeke/ufcpredictionmodel'; let G = null;
/* 628 lugares parejos dentro de un octágono de radio 1 con un lado plano arriba, de arriba hacia abajo */
const LUGAR = (() => { const p = 0.07188, c = Math.cos(Math.PI / 8), v = []; for (let j = -22; j < 23; j++) for (let i = -32; i < 33; i++) { const x = (i + (j & 1) / 2 + 0.25) * p, y = (j + 0) * p * .866; if (Math.abs(x) < c && Math.abs(y) < c && Math.abs(x) + Math.abs(y) < c * Math.SQRT2) v.push([x, y]); } return { p, v }; })(); // con esta separación caben justo 628
const escena = {
  id: 'ufc', n, contada: false, nombre: () => t('ufc.nombre'),
  mide() { const m = this.marco, r = Math.min(m.w, m.h) / 2 / Math.cos(Math.PI / 8); G = { r: r * .91, R: r, x: m.x + m.w / 2, y: m.y + m.h / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { LUGAR.v.forEach(([x, y], i) => { b.x[i] = G.x + x * G.r; b.y[i] = G.y + y * G.r; b.r[i] = LUGAR.p * G.r * .36; b.a[i] = 1; b.c[i] = 0; }); },
  // mínimo: lo reemplaza la rama de la escena. La jaula con su doble línea, sus ocho postes y el piso.
  lineas() {
    const esquina = (i, r) => { const g = (i + .5) * Math.PI / 4; return [G.x + Math.cos(g) * r, G.y + Math.sin(g) * r]; }, anillo = r => Array.from({ length: 9 }, (_, i) => esquina(i, r)).flat(), { fondo, tinta } = M.color, R = G.R - 3, r = R - (M.celular ? 6 : 10);
    return [{ p: anillo(R), g: M.celular ? 2.5 : 3.5, c: tinta, a: 1 }, { p: anillo(r), g: 1.5, c: mezcla(fondo, tinta, .6), a: 1 }, ...Array.from({ length: 8 }, (_, i) => ({ p: [...esquina(i, r), ...esquina(i, R)], g: M.celular ? 6 : 9, c: tinta, a: 1 }))];
  },
  piezas() { const l = (G.R - 3) * Math.cos(Math.PI / 8); return [{ id: 'piso', x: G.x - l, y: G.y - l, w: 2 * l, h: 2 * l, r: 2 * l * (1 - Math.SQRT1_2), corte: 1, f: mezcla(M.color.fondo, M.color.tinta, .06), b: null, a: 1 }]; },
  debajo(c, a, viaja) { if (viaja) return; pintaPieza(c, this.piezas()[0], a); this.lineas().forEach(l => pintaLinea(c, l, a)); },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('ufc', { capturas: [['octagono', 599], 'cartelera', 'analisis', 'resultados'], ancho: 1200, alto: 750, dato: `${REPO}/blob/main/modelado/evaluar_modelo.py`, repo: REPO }); M.traduce(hoja); },
};
export default escena;
