/* Sobre mí: cada punto es una semana desde que entré a la universidad. Dan una vuelta por año alrededor de la foto y al bajar se ordenan en un calendario. */
import { M, limita, mete, tramo, suave, sale, quieto } from '../motor.js';
const DIA = 864e5, PARTE = Date.UTC(2022, 2, 7), HOY = Math.max(Date.UTC(2026, 11, 28), Date.now()), TOPE = Date.UTC(2027, 11, 31); // la primera semana de clases de 2022 y hoy
const AYUDA = [[Date.UTC(2024, 7, 1), Date.UTC(2025, 0, 31)], [Date.UTC(2026, 8, 1), Date.UTC(2026, 11, 31)]]; // las dos ayudantías
const SEMANAS = []; for (let d = PARTE; d <= Math.min(HOY, TOPE); d += 7 * DIA) { const f = new Date(d), a = f.getUTCFullYear(); SEMANAS.push({ a: a - 2022, s: Math.min(51, Math.floor((d - Date.UTC(a, 0, 1)) / DIA / 7)), ayuda: AYUDA.some(([p, q]) => d + 6 * DIA >= p && d <= q) }); }
const n = SEMANAS.length, ANOS = SEMANAS.at(-1).a + 1; let tl = 0, corre = false, foto, G = null;
/* Un punto en el borde de un cuadrado de lado 2, partiendo arriba a la izquierda y girando como un reloj */
const borde = k => { const p = (k % 1) * 4, q = p % 1 * 2 - 1; return p < 1 ? [q, -1] : p < 2 ? [1, q] : p < 3 ? [-q, 1] : [-1, -q]; };
const baja = () => G?.cal ? suave(tramo(G.desde, G.hasta, scrollY)) : 0; // 0 con la foto, 1 en el calendario
export default {
  id: 'sobre', n, contada: false, nombre: () => '',
  mide() {
    const m = this.marco, s = document.querySelector('#sobre'), t = s.getBoundingClientRect(), c = s.querySelector('.sb-calendario').getBoundingClientRect(); foto = document.querySelector('#foto'); const f = foto.getBoundingClientRect(), l = f.width, paso = Math.max(8, Math.min((Math.min(m.w, m.h + 40) - l) / 2 / (ANOS + .6), 26));
    G = { x: f.left + l / 2, y: f.top - t.top + l / 2, l, paso, r: limita(paso * .2, 2, 4.2), cal: { x: c.left, y: c.top - t.top, w: c.width, h: c.height, col: c.width / 52, fil: c.height / ANOS }, desde: s.offsetTop + Math.max(40, c.top - t.top - innerHeight * 1.02), hasta: s.offsetTop + c.top - t.top + c.height - innerHeight * .72 };
    G.rc = Math.min(G.cal.col, G.cal.fil) * .32; this.tapa();
  },
  arranca() { tl = 0; corre = true; }, final() { tl = 9; corre = false; this.tapa(); },
  tapa() { if (foto) { const k = !this.contada && !corre ? 0 : sale(tramo(1.1, 1.9, tl)); foto.style.opacity = k; } }, // la foto aparece cuando el marco ya está armado, sin nada encima
  avanza(dt) { if (corre) { tl += dt; this.tapa(); if (tl > 2.2) { corre = false; tl = 9; } } return corre; },
  puntos(b, fin) {
    const q = fin ? 9 : tl, k = quieto() ? Math.round(baja()) : baja(), { x, y, l, paso, r, cal, rc } = G;
    for (let i = 0; i < n; i++) {
      const w = SEMANAS[i], v = l / 2 + paso * (w.a + .9), [bx, by] = borde((w.s + .5) / 52), e = sale(tramo(i / n * 1.1, i / n * 1.1 + .4, q)); // aparecen en el orden en que pasaron
      const tarda = (w.s / 52) * .35, j = suave(limita((k - tarda) / .65)); b.x[i] = mete(x + bx * v, cal.x + (w.s + .5) * cal.col, j); b.y[i] = mete(y + by * v, cal.y + (w.a + .5) * cal.fil, j); b.r[i] = mete(r, rc, j) * e * (w.ayuda ? 1.3 : 1); b.a[i] = w.ayuda ? 1 : .72; b.c[i] = w.ayuda ? 1 : 0;
    }
  },
  encima(c, a) { // los años, al lado de cada fila del calendario
    const k = tramo(.8, 1, baja()); if (!k) return; c.globalAlpha = a * k; c.fillStyle = M.color.tinta; c.font = '600 15px "Hanken Grotesk", sans-serif'; c.textBaseline = 'middle'; for (let i = 0; i < ANOS; i++) if (!i) { c.fillText('2022', G.cal.x, G.cal.y + .5 * G.cal.fil); } else if (M.ancho >= 768 || i === ANOS - 1) c.fillText('', 0, 0);
  },
};
