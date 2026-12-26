/* Lo que Velo trae de verdad: las 10 bandas y el filtro de crates/player/src/eq.rs, y los ajustes de crates/domain/src/lib.rs. */
export const BANDAS = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000], TOPE = 12; // Hz y dB
export const AJUSTES = [['plano', 0, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], ['graves', -8, [8, 8, 8, 4, 0, -4, -6, -8, -8, -8]], ['agudos', -8, [-6, -6, -6, -2, 2, 6, 8, 8, 8, 8]], ['rock', -6, [5, 3, -3, -5, -2, 2, 5, 6, 6, 6]], ['voz', -4, [-6, -4, 0, 3, 4, 4, 2, 0, -4, -6]]]; // nombre, preamplificador y bandas
/* Cuánto sube o baja cada frecuencia, en dB, con las 10 bandas puestas así: diez filtros de campana con Q = 1, como en la app */
export function respuesta(f, bandas, fs = 48000) {
  let db = 0; const w = 2 * Math.PI * Math.min(f, fs * .49) / fs, c1 = Math.cos(w), c2 = Math.cos(2 * w), s1 = Math.sin(w), s2 = Math.sin(2 * w);
  for (let i = 0; i < 10; i++) {
    const g = bandas[i]; if (!g) continue; const A = 10 ** (g / 40), w0 = 2 * Math.PI * BANDAS[i] / fs, al = Math.sin(w0) / 2, c = -2 * Math.cos(w0);
    const m = (b0, b1, b2) => (b0 + b1 * c1 + b2 * c2) ** 2 + (b1 * s1 + b2 * s2) ** 2; db += 10 * Math.log10(m(1 + al * A, c, 1 - al * A) / m(1 + al / A, c, 1 - al / A));
  }
  return db;
}
