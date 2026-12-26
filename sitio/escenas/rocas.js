/* Rocas: cada punto es una muestra de la foto, más grande donde la roca es más oscura. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { ROCAS } from '../datos/rocas.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = 640; let G = null, cual = 0;
const escena = {
  id: 'rocas', n, contada: false, nombre: () => t('rocas.nombre'),
  mide() { const m = this.marco, r = ROCAS[cual], s = Math.min(m.w * .86 / r.w, m.h * .86 / r.h); G = { s, x: m.x + (m.w - r.w * s) / 2, y: m.y + (m.h - r.h * s) / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { const r = ROCAS[cual], paso = Math.sqrt(r.w * r.h / n) * G.s; for (let i = 0; i < n; i++) { const hay = i * 3 < r.p.length; b.x[i] = G.x + (hay ? r.p[3 * i] : .5) * r.w * G.s; b.y[i] = G.y + (hay ? r.p[3 * i + 1] : .5) * r.h * G.s; b.r[i] = hay ? paso * (.16 + .3 * r.p[3 * i + 2]) : 0; b.a[i] = 1; b.c[i] = 0; } },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('rocas', { capturas: ['resultado', 'detalle', 'catalogo', 'logro', 'progreso'], ancho: 600, alto: 1299 }); M.traduce(hoja); },
};
export default escena;
