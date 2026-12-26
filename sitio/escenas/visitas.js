/* Visitas: los puntos son la trama de una hoja donde quien pasa deja un dibujo. */
import { M } from '../motor.js';
import { PALETA, PAPEL, FINO, GORDO } from '../datos/visitas.js';
import { ANCHO, ALTO, MAX_MENSAJE, MAX_AUTOR, cabe, prepara, lee, envia } from './visitas-datos.js';
import { dice } from '../hoja.js';
import { t } from '../textos.js';
const COL = 28, FIL = 21; // la hoja es de 4:3, con un punto cada 9 unidades
export default {
  id: 'visitas', n: COL * FIL, contada: false, g: null,
  mide() { const m = this.marco, w = Math.min(m.w, m.h * ANCHO / ALTO), h = w * ALTO / ANCHO; this.g = { w, h, x: m.x + (m.w - w) / 2, y: m.y + (m.h - h) / 2 }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b) { const { x, y, w, h } = this.g; for (let i = 0; i < COL * FIL; i++) { b.x[i] = x + (i % COL + .5) * w / COL; b.y[i] = y + (Math.floor(i / COL) + .5) * h / FIL; b.r[i] = w / 420; b.a[i] = .5; b.c[i] = 0; } },
  debajo(c) { const { x, y, w, h } = this.g; c.fillStyle = PAPEL; c.fillRect(x, y, w, h); },
};
