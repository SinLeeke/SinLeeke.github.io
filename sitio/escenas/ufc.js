/* UFC: cada punto es una pelea real de 2025 o 2026 que el modelo no conocía. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { EVENTOS, NOMBRES, P } from '../datos/ufc.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = P.length, REPO = 'https://github.com/SinLeeke/ufcpredictionmodel'; let G = null;
/* 628 lugares parejos dentro de un octágono de radio 1 con un lado plano arriba, de arriba hacia abajo */
const LUGAR = (() => { const p = 0.07188, c = Math.cos(Math.PI / 8), v = []; for (let j = -22; j < 23; j++) for (let i = -32; i < 33; i++) { const x = (i + (j & 1) / 2 + 0.25) * p, y = (j + 0) * p * .866; if (Math.abs(x) < c && Math.abs(y) < c && Math.abs(x) + Math.abs(y) < c * Math.SQRT2) v.push([x, y]); } return { p, v }; })(); // con esta separación caben justo 628
const escena = {
  id: 'ufc', n, contada: false, nombre: () => t('ufc.nombre'),
  mide() { const m = this.marco, r = Math.min(m.w, m.h) / 2 / Math.cos(Math.PI / 8); G = { r, x: m.x + m.w / 2, y: m.y + m.h / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { LUGAR.v.forEach(([x, y], i) => { b.x[i] = G.x + x * G.r; b.y[i] = G.y + y * G.r; b.r[i] = LUGAR.p * G.r * .36; b.a[i] = 1; b.c[i] = 0; }); },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('ufc', { capturas: [['octagono', 599], 'cartelera', 'analisis', 'resultados'], ancho: 1200, alto: 750, dato: `${REPO}/blob/main/modelado/evaluar_modelo.py`, repo: REPO }); M.traduce(hoja); },
};
export default escena;
