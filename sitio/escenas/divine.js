/* La Divine: cada punto es una butaca real del teatro. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { pintaLinea, pintaPieza } from '../viaje.js';
import { mezcla } from '../colores.js';
import { PLANO, SALA, ZONAS, BUTACAS, precio, metros } from '../datos/divine.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = BUTACAS.length; let G = null;
// mínimo: lo reemplaza la rama de la escena. Una cortina de 26 pliegues que se abre, la boca del escenario y una butaca elegida.
const PLIEGUES = 26, abre = new Resorte(0, 1.1), ELEGIDA = 60;
const escena = {
  id: 'divine', n, contada: false, nombre: () => t('divine.nombre'),
  mide() {
    const m = this.marco, x = M.celular ? 0 : m.x, w = M.ancho - x, caja = { x: x + (M.celular ? 12 : 24), y: m.y + 4, w: w - (M.celular ? 24 : 48), h: m.h - 8 }, s = Math.min(caja.w * .8 / PLANO.w, caja.h * .92 / PLANO.h);
    G = { caja, s, x: caja.x + (caja.w - PLANO.w * s) / 2, y: caja.y + (caja.h - PLANO.h * s) / 2 };
  },
  arranca() { abre.fija(0); abre.meta = 1; }, final() { abre.fija(1); }, avanza(dt) { return abre.paso(dt, .001); },
  puntos(b, fin) { const v = fin ? 1 : abre.v; BUTACAS.forEach((q, i) => { const a = tramo(.15 + Math.abs(q.x - 460) / 460 * .5, .4 + Math.abs(q.x - 460) / 460 * .5, v); b.x[i] = G.x + q.x * G.s; b.y[i] = G.y + q.y * G.s; b.r[i] = 7 * G.s * (i === ELEGIDA ? 0 : 1); b.a[i] = a; b.c[i] = 0; }); },
  lineas() { // cerrada, los pliegues van parejos de lado a lado; abierta, quedan recogidos en los costados
    const { x, y, w, h } = G.caja, claro = M.tema() === 'claro', junto = M.celular ? 2.6 : 5, c = [mezcla(M.color.fondo, claro ? '#000000' : '#A80F14', claro ? .5 : .62), mezcla(M.color.fondo, claro ? M.color.tinta : '#A80F14', claro ? .3 : .95)];
    return Array.from({ length: PLIEGUES }, (_, i) => { const lado = i < PLIEGUES / 2, q = mete(x + (i + .5) / PLIEGUES * w, lado ? x + 6 + i * junto : x + w - 6 - (PLIEGUES - 1 - i) * junto, abre.v); return { p: [q, y, q, y + h], g: M.celular ? 2 : 3, c: c[i % 2], a: 1 }; });
  },
  piezas() {
    const q = BUTACAS[ELEGIDA], r = 11 * G.s, a = tramo(.4, .8, abre.v);
    return [{ id: 'escenario', ...G.caja, r: 8, f: mezcla(M.color.fondo, '#000000', .3), b: mezcla(M.color.fondo, M.color.toque, .7), g: 2, a: 1 }, { id: 'butaca', x: G.x + q.x * G.s - r, y: G.y + q.y * G.s - r, w: 2 * r, h: 2 * r, r, f: M.color.toque, b: null, a: 1, s: 1 }];
  },
  debajo(c, a, viaja) { if (viaja) return; pintaPieza(c, this.piezas()[0], a); this.lineas().forEach(l => pintaLinea(c, l, a)); },
  encima(c, a, viaja) { if (!viaja) pintaPieza(c, this.piezas()[1], a); },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('divine', { capturas: ['mapa', 'vista', 'cartelera', 'pago', 'entrada'], ancho: 1200, alto: 750 }); M.traduce(hoja); },
};
export default escena;
