/* Contacto: los puntos forman un código QR de verdad que abre WhatsApp. Cada punto es un cuadro oscuro del código. */
import { M } from '../motor.js';
import { contraste } from '../colores.js';
const Q = 25, CODIGO = 'juyyn a5u0x ekmzh ejvj1 el07x a7d4x jvfy7 t8g 5ufg4 gy49m 3pj24 etixy 8emhb e6nte 1hocc 2y586 fu5to 1s7k juh5c a59un ek3r2 eiq5h eixu2 a7fy6 ju75z'; // https://wa.me/56941546551, versión 2, corrección Q
const CUADROS = CODIGO.split(' ').flatMap((f, y) => [...parseInt(f, 36).toString(2).padStart(Q, '0')].flatMap((v, x) => v === '1' ? [[x, y]] : []));
const OJOS = [[0, 0], [18, 0], [0, 18]], ojo = (a, d) => OJOS.some(([u, v]) => a >= u && a < u + 7 && d >= v && d < v + 7); // las tres esquinas van sólidas, para que cualquier cámara las encuentre
export default {
  id: 'contacto', n: CUADROS.length, contada: false, g: null,
  mide() { const m = this.marco, l = Math.min(m.w, m.h); this.g = { l, c: l / (Q + 8), x: m.x + (m.w - l) / 2, y: m.y + (m.h - l) / 2 }; }, // 4 cuadros de margen, como pide el estándar
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b) { const { c, x, y } = this.g; CUADROS.forEach(([a, d], i) => { b.x[i] = x + (a + 4.5) * c; b.y[i] = y + (d + 4.5) * c; b.r[i] = ojo(a, d) ? c * .3 : c * .5; b.a[i] = 1; b.c[i] = 0; }); },
  // en oscuro el código va sobre claro: muchos lectores no leen un QR invertido
  debajo(c, a) { const { l, x, y } = this.g; if (contraste(M.color.fondo, '#000000') > 10) return; c.fillStyle = M.color.tinta; c.beginPath(); c.roundRect(x, y, l, l, 24); c.fill(); },
  encima(c, a) { const { c: q, x, y } = this.g, claro = contraste(M.color.fondo, '#000000') > 10; if (!claro) { c.fillStyle = M.color.fondo; CUADROS.forEach(([u, v]) => { if (ojo(u, v)) return; c.beginPath(); c.arc(x + (u + 4.5) * q, y + (v + 4.5) * q, q * .5, 0, 6.2832); c.fill(); }); }
    c.strokeStyle = c.fillStyle = claro ? M.color.tinta : M.color.fondo; c.lineWidth = q; for (const [u, v] of OJOS) { c.beginPath(); c.roundRect(x + (u + 4.5) * q, y + (v + 4.5) * q, 6 * q, 6 * q, q * .48); c.stroke(); c.beginPath(); c.roundRect(x + (u + 6) * q, y + (v + 6) * q, 3 * q, 3 * q, q * .7); c.fill(); } },
};
