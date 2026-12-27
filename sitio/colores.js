/* Los colores del sitio viven solo aquí: tres por pantalla (fondo, puntos y toque), en claro y en oscuro.
   pruebas/contraste.mjs mide que cumplan: 4,5:1 en texto y 3:1 en puntos y controles. */
export const COLORES = {
  voybus:   { claro: ['#DCEAF1', '#14303B', '#005BAA'], oscuro: ['#0B1C25', '#CFE1EA', '#6FB6F4'] }, // el toque es el azul oficial de la 102
  divine:   { claro: ['#8B0000', '#F5F0E8', '#E6C229'], oscuro: ['#0B0304', '#F5F0E8', '#E6C229'] }, // terciopelo, marfil y el amarillo con que la página marca tu butaca
  ufc:      { claro: ['#ECE6DB', '#141210', '#B8102A'], oscuro: ['#0E0D0C', '#EFE9DF', '#F2434F'] }, // los de la aplicación (DESIGN.md)
  velo:     { claro: ['#0E57AA', '#F4F7FB', '#A8F5C0'], oscuro: ['#020408', '#F4F7FB', '#4FED8A'] }, // el azul cobalto de la canción y el verde del programa
  rocas:    { claro: ['#E6E1D8', '#1C1A17', '#0F6B52'], oscuro: ['#121110', '#F3EFE9', '#5CCFA6'] }, // el cuaderno de la app
  sobre:    { claro: ['#E8EAF1', '#1B2438', '#2B4FA0'], oscuro: ['#0E121C', '#D9DEEA', '#9DB6F2'] },
  visitas:  { claro: ['#F5E6AE', '#2A230C', '#8A3B00'], oscuro: ['#17140A', '#F0E7CB', '#F2B84B'] }, // la hoja va blanca en los dos, para que el dibujo no cambie
  contacto: { claro: ['#DDEFE4', '#14352A', '#0A6A42'], oscuro: ['#0B1F17', '#CFE6DA', '#62D29D'] },
};
const ALTO = { claro: ['#FFFFFF', '#000000', '#003E8A'], oscuro: ['#000000', '#FFFFFF', '#8CCBFF'] }; // con "Alto contraste" activado

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const luz = c => { const [r, g, b] = (typeof c === 'string' ? rgb(c) : c).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
/* Devuelve el color en mayúsculas, como los de arriba: el mismo escrito distinto hacía redibujar el mapa entero */
export const mezcla = (a, b, k) => { const [p, q] = [rgb(a), rgb(b)]; return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('').toUpperCase(); };
export const paleta = (id, tema, alto) => (alto ? ALTO : COLORES[id] || COLORES.voybus)[tema];
/* Un color que viene de los datos (el de una línea de micro) se conserva; solo se aclara u oscurece lo justo para verse sobre el fondo. */
export const visible = (color, fondo, minimo = 3) => {
  const hacia = luz(fondo) > .4 ? '#000000' : '#FFFFFF'; let k = 0, c = color;
  while (contraste(c, fondo) < minimo && k < 1) c = mezcla(color, hacia, k += .04);
  return c;
};
export const sobre = c => contraste(c, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#000000'; // texto legible encima de un color de línea
