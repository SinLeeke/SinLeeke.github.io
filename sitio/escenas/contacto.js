/* Contacto: los puntos forman un código QR de verdad que abre WhatsApp. Cada punto es un cuadro oscuro del código. */
import { M } from '../motor.js';
import { pintaLinea } from '../viaje.js';
import { contraste, paleta } from '../colores.js';
const Q = 25, CODIGO = 'juyyn a5u0x ekmzh ejvj1 el07x a7d4x jvfy7 t8g 5ufg4 gy49m 3pj24 etixy 8emhb e6nte 1hocc 2y586 fu5to 1s7k juh5c a59un ek3r2 eiq5h eixu2 a7fy6 ju75z'; // https://wa.me/56941546551, versión 2, corrección Q
const CUADROS = CODIGO.split(' ').flatMap((f, y) => [...parseInt(f, 36).toString(2).padStart(Q, '0')].flatMap((v, x) => v === '1' ? [[x, y]] : []));
const OJOS = [[0, 0], [18, 0], [0, 18]], ojo = (a, d) => OJOS.some(([u, v]) => a >= u && a < u + 7 && d >= v && d < v + 7); // las tres esquinas van sólidas, para que cualquier cámara las encuentre
const claro = () => contraste(M.color.fondo, '#000000') > 10;
/* Un cuadro de esquinas redondas como línea cerrada, para que calce con el que se dibuja en reposo */
const redondo = (x, y, l, r) => { const p = []; [[x + l - r, y + r, -.25], [x + l - r, y + l - r, 0], [x + r, y + l - r, .25], [x + r, y + r, .5]].forEach(([a, b, g]) => { for (let i = 0; i <= 6; i++) { const q = (g + i / 24) * 2 * Math.PI; p.push(a + Math.cos(q) * r, b + Math.sin(q) * r); } }); p.push(p[0], p[1]); return p; };
export default {
  id: 'contacto', n: CUADROS.length, contada: false, g: null,
  mide() { const m = this.marco, l = Math.min(m.w, m.h); this.g = { l, c: l / (Q + 8), x: m.x + (m.w - l) / 2, y: m.y + (m.h - l) / 2 }; }, // 4 cuadros de margen, como pide el estándar
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b) { const { c, x, y } = this.g; CUADROS.forEach(([a, d], i) => { b.x[i] = x + (a + 4.5) * c; b.y[i] = y + (d + 4.5) * c; b.r[i] = ojo(a, d) ? c * .3 : c * .5; b.a[i] = 1; b.c[i] = claro() ? 0 : 2; }); },
  // en oscuro el código va sobre claro: muchos lectores no leen un QR invertido
  /* Lo que comparte: la hoja donde va el código y sus tres esquinas, cada una con su marco y su centro */
  lineas() { const { c: q, x, y, l: lado } = this.g, c = paleta('contacto', 'claro', document.documentElement.dataset.contrast === 'high')[2]; /* el toque de claro: las esquinas siempre van sobre una hoja clara */ return [{ p: [x, y + lado / 2, x + lado, y + lado / 2], g: 1, c, a: 0 }, ...OJOS.flatMap(([u, v]) => { const a = x + (u + 6.75) * q, b = y + (v + 6.75) * q, l = 1.5 * q; return [{ p: redondo(x + (u + 4.5) * q, y + (v + 4.5) * q, 6 * q, q * .48), g: q, c, a: 1, s: 1, pieza: 0 }, { p: [a, b, a + l, b, a + l, b + l, a, b + l, a, b], g: 1.52 * q, c, a: 1, s: 1, pieza: 0 }]; })]; }, // las esquinas crecen pegadas a la hoja
  piezas() { const { l, x, y } = this.g; return [{ id: 'hoja', x, y, w: l, h: l, r: 24, f: claro() ? null : M.color.tinta, b: null, a: 1 }]; },
  debajo(c, a, viaja) { const { l, x, y } = this.g; if (viaja || claro()) return; c.fillStyle = M.color.tinta; c.beginPath(); c.roundRect(x, y, l, l, 24); c.fill(); },
  encima(c, a, viaja) { if (!viaja) this.lineas().forEach(l => pintaLinea(c, l, a)); },
};
