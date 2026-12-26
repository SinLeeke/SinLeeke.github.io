/* Los colores del sitio viven solo aquí: tres por pantalla (fondo, puntos y toque), en claro y en oscuro.
   pruebas/contraste.mjs mide que cumplan: 4,5:1 en texto y 3:1 en puntos y controles. */
export const COLORES = {
  voybus:   { claro: ['#DCEAF1', '#14303B', '#005BAA'], oscuro: ['#0B1C25', '#CFE1EA', '#6FB6F4'] }, // el toque es el azul oficial de la 102
  contacto: { claro: ['#DDEFE4', '#14352A', '#0A6A42'], oscuro: ['#0B1F17', '#CFE6DA', '#62D29D'] },
};
const ALTO = { claro: ['#FFFFFF', '#000000', '#003E8A'], oscuro: ['#000000', '#FFFFFF', '#8CCBFF'] }; // con "Alto contraste" activado

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const luz = c => { const [r, g, b] = (typeof c === 'string' ? rgb(c) : c).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const mezcla = (a, b, k) => { const [p, q] = [rgb(a), rgb(b)]; return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const paleta = (id, tema, alto) => (alto ? ALTO : COLORES[id] || COLORES.voybus)[tema];
/* Un color que viene de los datos (el de una línea de micro) se conserva; solo se aclara u oscurece lo justo para verse sobre el fondo. */
export const visible = (color, fondo, minimo = 3) => {
  const hacia = luz(fondo) > .4 ? '#000000' : '#FFFFFF'; let k = 0, c = color;
  while (contraste(c, fondo) < minimo && k < 1) c = mezcla(color, hacia, k += .04);
  return c;
};
export const sobre = c => contraste(c, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#000000'; // texto legible encima de un color de línea
