/* Los colores del sitio viven solo aquí: tres por pantalla (fondo, puntos y toque), en claro y en oscuro.
   pruebas/contraste.mjs mide que cumplan: 4,5:1 en texto y 3:1 en puntos y controles. */
/* Dos colores base y uno que destaca. Si el toque es del mismo tono que el fondo, no se nota: por eso casi siempre va del otro lado de la rueda.
   En oscuro cada pantalla conserva su tono, solo que hondo. */
export const COLORES = {
  voybus:   { claro: ['#B9E0F5', '#0B2A3A', '#123FC4'], oscuro: ['#06263A', '#DDEEF7', '#C8F477'] }, // el mar de Antofagasta con el azul y el verde lima de la app
  divine:   { claro: ['#8B0000', '#FFF6E9', '#FFD21F'], oscuro: ['#2E0206', '#FFF1E0', '#FFD21F'] }, // terciopelo, marfil y el amarillo con que la página marca tu butaca
  ufc:      { claro: ['#F2E8D5', '#141210', '#C40A26'], oscuro: ['#15100D', '#F6EEDF', '#FF4351'] }, // los de la aplicación (DESIGN.md), con el rojo más vivo
  velo:     { claro: ['#0B4FB3', '#F4F8FF', '#8DFFB4'], oscuro: ['#041838', '#F1F6FF', '#4FF08E'] }, // el azul cobalto de la canción y el verde del programa
  rocas:    { claro: ['#E9CFA6', '#241609', '#00674A'], oscuro: ['#27170A', '#FBEFDD', '#5FE3B0'] }, // arenisca y el verde de la app
  algo:     { claro: ['#00674A', '#FFFFFF', '#FFC94D'], oscuro: ['#00362A', '#EAF8F1', '#FFC94D'] }, // el toque de Rocas se toma la pantalla entera
  sobre:    { claro: ['#CBD6FF', '#141C45', '#A32E00'], oscuro: ['#141B47', '#E6EAFF', '#FF9E66'] }, // el azul del traje y el naranjo del tronco de la foto
  visitas:  { claro: ['#FFD84F', '#231B00', '#4B22B0'], oscuro: ['#372300', '#FFF3CB', '#FFCF33'] }, // la hoja va blanca en los dos, para que el dibujo no cambie
  contacto: { claro: ['#B5F0CB', '#05301F', '#A3114C'], oscuro: ['#053322', '#DFF8E9', '#FF93B5'] }, // el verde de WhatsApp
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
