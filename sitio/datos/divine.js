/* El plano real del teatro La Divine: 447 butacas en 5 zonas. Mismas filas, precios y medidas que src/features/seats/seatLayout.ts de la app.
   x, y: el plano visto desde arriba (920 × 620). p: la butaca en la sala, en metros (x a los lados, y altura, z distancia al escenario). */
export const PLANO = { w: 920, h: 620, escenario: [260, 10, 400, 52] };
export const SALA = { ancho: 14, fondo: 8, alto: 7, piso: -.9, ojos: 1.2 }; // el escenario ocupa z de -8 a 0 y su piso está en y = 0
export const ZONAS = [['vip', 85000], ['platea', 45000], ['palco', 65000], ['anfi', 28000], ['galeria', 18000]]; // el nombre de cada zona está en textos.js
export const BUTACAS = [];
let z0 = 4, fila = 0;
for (const [zona, letras, n0, paso, y0, sube] of [['vip', 'ABCDE', 8, 1, 95, 0], ['platea', 'FGHIJK', 14, 1, 220, 0], ['anfi', 'LMNOPQ', 16, 2, 370, 1.2], ['galeria', 'RST', 26, 2, 520, 2.6]]) {
  [...letras].forEach((l, i) => { const n = n0 + i * paso; for (let k = 0; k < n; k++) BUTACAS.push({ zona, fila: l, num: k + 1, x: 460 + (k - (n - 1) / 2) * 20, y: y0 + i * 19, p: [(k - (n - 1) / 2) * .55, SALA.piso + (fila + i) * .22 + sube, z0 + i * .9] }); });
  fila += letras.length; z0 += letras.length * .9 + 1.2;
}
for (const s of [-1, 1]) [...'ABCDEFGH'].forEach((l, i) => { const n = 4 + (i >> 1), g = Math.PI / 9; for (let j = 0; j < n; j++) BUTACAS.push({ zona: 'palco', lado: s, fila: l, num: j + 1, x: 460 + s * (270 + 7 * i + j * 19 * Math.cos(g)), y: 110 + i * 22 + j * 19 * Math.sin(g), p: [s * (8.4 + j * .5), 2.4 + i * .25, 3 + i * 1.4 + j * .35] }); });
export const precio = b => ZONAS.find(z => z[0] === b.zona)[1];
export const metros = b => Math.round(Math.hypot(b.p[0], b.p[2])); // al borde del escenario
