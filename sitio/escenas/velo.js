/* Velo: cada columna es una frecuencia y cada punto son 1,5 dB del ecualizador. Con una canción cargada, las columnas muestran lo que suena. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { BANDAS, TOPE, AJUSTES } from '../datos/velo.js';
import { Sonido, respuesta } from './velo-sonido.js';
import { ACEPTA } from './velo-archivo.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';
const n = 640, REPO = 'https://github.com/SinLeeke/velo'; let G = null; // 40 columnas de 16 en computador, 32 de 20 en celular
const escena = {
  id: 'velo', n, contada: false, nombre: () => t('velo.nombre'),
  mide() { const m = this.marco, col = M.celular ? 32 : 40, fil = n / col; G = { col, fil, x: m.x, y: m.y, dx: m.w / col, dy: m.h / fil, fs: Array.from({ length: col }, (_, i) => 40 * (18000 / 40) ** ((i + .5) / col)) }; },
  arranca() {}, final() {}, avanza() { return false; },
  puntos(b, fin) { const { col, fil, x, y, dx, dy, fs } = G, bandas = AJUSTES[3][2]; for (let c = 0; c < col; c++) { const v = (.5 + respuesta(fs[c], bandas) / (2 * TOPE)) * fil; for (let f = 0; f < fil; f++) { const i = c * fil + f; b.x[i] = x + (c + .5) * dx; b.y[i] = y + (fil - f - .5) * dy; b.r[i] = Math.min(dx, dy) * .32; b.a[i] = f < v ? 1 : .16; b.c[i] = 0; } } },
  monta({ ventana, hoja }) { hoja.innerHTML = hojaDe('velo', { capturas: ['ahora', 'inicio', 'claro', 'ecualizador'], ancho: 1200, alto: 750, dato: `${REPO}/blob/main/crates/player/src/eq.rs`, repo: REPO, extra: [['bajar', `${REPO}/releases/latest`]] }); M.traduce(hoja); },
};
export default escena;
