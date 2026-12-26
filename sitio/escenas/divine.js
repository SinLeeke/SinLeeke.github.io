/* La Divine: cada punto es una butaca real del teatro. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { PLANO, SALA, ZONAS, BUTACAS, precio, metros } from '../datos/divine.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = BUTACAS.length; let G = null;
const escena = {
  id: 'divine', n, contada: false, nombre: () => t('divine.nombre'),
  mide() { const m = this.marco, s = Math.min(m.w / PLANO.w, m.h / PLANO.h); G = { s, x: m.x + (m.w - PLANO.w * s) / 2, y: m.y + (m.h - PLANO.h * s) / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { BUTACAS.forEach((q, i) => { b.x[i] = G.x + q.x * G.s; b.y[i] = G.y + q.y * G.s; b.r[i] = 7 * G.s; b.a[i] = 1; b.c[i] = 0; }); },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('divine', { capturas: ['mapa', 'vista', 'cartelera', 'pago', 'entrada'], ancho: 1200, alto: 750 }); M.traduce(hoja); },
};
export default escena;
