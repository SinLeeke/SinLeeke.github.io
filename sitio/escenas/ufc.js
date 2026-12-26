/* UFC: cada punto es una pelea real de 2025 o 2026 que el modelo no conocía. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { EVENTOS, NOMBRES, P } from '../datos/ufc.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = P.length, REPO = 'https://github.com/SinLeeke/ufcpredictionmodel'; let G = null;
/* 628 lugares parejos dentro de un octágono de radio 1 con un lado plano arriba, de arriba hacia abajo */
const LUGAR = (() => { const c = Math.cos(Math.PI / 8), dentro = (x, y) => Math.abs(x) <= c && Math.abs(y) <= c && Math.abs(x) + Math.abs(y) <= c * Math.SQRT2; let p = .08, v = []; for (let k = 0; k < 40; k++) { v = []; const a = p * .866, f = Math.floor(c / a); for (let j = -f; j <= f; j++) for (let i = -30; i <= 30; i++) { const x = (i + (j & 1) / 2) * p, y = j * a; if (dentro(x * 1.03, y * 1.03)) v.push([x, y]); } if (v.length === n) break; p *= Math.sqrt(v.length / n) ** .5; if (Math.abs(v.length - n) < 3 && v.length >= n) break; } return { p, v: v.slice(0, n) }; })();
const escena = {
  id: 'ufc', n, contada: false, nombre: () => t('ufc.nombre'),
  mide() { const m = this.marco, r = Math.min(m.w, m.h) / 2 / Math.cos(Math.PI / 8); G = { r, x: m.x + m.w / 2, y: m.y + m.h / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { LUGAR.v.forEach(([x, y], i) => { b.x[i] = G.x + x * G.r; b.y[i] = G.y + y * G.r; b.r[i] = LUGAR.p * G.r * .36; b.a[i] = 1; b.c[i] = 0; }); },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('ufc', { capturas: [['octagono', 599], 'cartelera', 'analisis', 'resultados'], ancho: 1200, alto: 750, dato: `${REPO}/blob/main/modelado/evaluar_modelo.py`, repo: REPO }); M.traduce(hoja); },
};
export default escena;
