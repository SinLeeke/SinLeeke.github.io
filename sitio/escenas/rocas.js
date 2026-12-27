/* Rocas: cada punto es una muestra de la foto, más grande donde la roca es más oscura. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { pintaLinea } from '../viaje.js';
import { ROCAS } from '../datos/rocas.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
// mínimo: lo reemplaza la rama de la escena. El contorno sale de los mismos puntos: el más lejano en cada dirección, alisado.
const contornoDe = r => {
  const V = 72, l = Array(V).fill(0), { w, h, p } = r; let cx = 0, cy = 0, m = p.length / 3; for (let i = 0; i < m; i++) { cx += p[3 * i] * w / m; cy += p[3 * i + 1] * h / m; }
  for (let i = 0; i < m; i++) { const x = p[3 * i] * w - cx, y = p[3 * i + 1] * h - cy, a = Math.round((Math.atan2(y, x) / Math.PI / 2 + 1) * V) % V; l[a] = Math.max(l[a], Math.hypot(x, y)); }
  const lleno = l.map((v, i) => v || (l[(i + V - 1) % V] + l[(i + 1) % V]) / 2), liso = lleno.map((_, i) => [-2, -1, 0, 1, 2].reduce((s, d) => s + lleno[(i + d + V) % V], 0) / 5 + Math.hypot(w, h) * .025);
  return Array.from({ length: V + 1 }, (_, i) => { const a = (i % V) / V * 2 * Math.PI; return [(cx + Math.cos(a) * liso[i % V]) / w, (cy + Math.sin(a) * liso[i % V]) / h]; });
};
const n = 640; let G = null, cual = 0;
const escena = {
  id: 'rocas', n, contada: false, nombre: () => t('rocas.nombre'),
  mide() { const m = this.marco, r = ROCAS[cual], s = Math.min(m.w * .86 / r.w, m.h * .86 / r.h); G = { s, x: m.x + (m.w - r.w * s) / 2, y: m.y + (m.h - r.h * s) / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { const r = ROCAS[cual], paso = Math.sqrt(r.w * r.h / n) * G.s; for (let i = 0; i < n; i++) { const hay = i * 3 < r.p.length; b.x[i] = G.x + (hay ? r.p[3 * i] : .5) * r.w * G.s; b.y[i] = G.y + (hay ? r.p[3 * i + 1] : .5) * r.h * G.s; b.r[i] = hay ? paso * (.16 + .3 * r.p[3 * i + 2]) : 0; b.a[i] = 1; b.c[i] = 0; } },
  lineas() {
    const r = ROCAS[cual], { x, y, w, h } = this.visor(), l = Math.min(w, h) * .12, { tinta, toque } = M.color;
    return [{ p: contornoDe(r).flatMap(([u, v]) => [G.x + u * r.w * G.s, G.y + v * r.h * G.s]), g: 2, c: tinta, a: 1 }, ...[[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].map(([a, b, u, v]) => ({ p: [a, b + v * l, a, b, a + u * l, b], g: 3, c: toque, a: 1 }))];
  },
  visor() { const m = this.marco, w = Math.min(m.w, m.h) - 6; return { x: m.x + (m.w - w) / 2, y: m.y + (m.h - w) / 2, w, h: w }; },
  piezas() { return [{ id: 'visor', ...this.visor(), r: 0, f: null, b: null, a: 1 }]; },
  debajo(c, a, viaja) { if (!viaja) this.lineas().forEach(l => pintaLinea(c, l, a)); },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('rocas', { capturas: ['resultado', 'detalle', 'catalogo', 'logro', 'progreso'], ancho: 600, alto: 1299 }); M.traduce(hoja); },
};
export default escena;
