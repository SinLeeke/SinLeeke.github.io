/* El mapa bajo las líneas: la costa y las calles de Antofagasta (OpenStreetMap) en los mismos metros que los paraderos.
   El mar es el fondo de la página, la tierra es una lámina encima y las calles son cortes que dejan ver el fondo. */
import { M, tramo, mete, quieto, suave, conColor } from '../motor.js';
import { mezcla } from '../colores.js';

const LADO = 2000; // las calles van en cuadras de 2 km, para dibujar solo las que se ven
let T = null, desde = 0, anterior = '';

const traza = (t, p, cierra) => { t.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) t.lineTo(p[i], p[i + 1]); if (cierra) t.closePath(); };
async function cuadras(l) {
  const g = new Map();
  let t = performance.now();
  for (let n = 0; n < l.length; n++) {
    const p = l[n]; let ultima = null;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, ay, bx, by] = [p[i - 2], p[i - 1], p[i], p[i + 1]], cx = Math.floor((ax + bx) / 2 / LADO), cy = Math.floor((ay + by) / 2 / LADO), k = `${cx},${cy}`;
      let c = g.get(k); if (!c) g.set(k, c = { t: new Path2D(), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
      if (c !== ultima) c.t.moveTo(ax, ay); c.t.lineTo(bx, by); ultima = c;
      c.x0 = Math.min(c.x0, ax, bx); c.x1 = Math.max(c.x1, ax, bx); c.y0 = Math.min(c.y0, ay, by); c.y1 = Math.max(c.y1, ay, by);
    }
    if ((n & 63) === 63 && performance.now() - t > 7) { await new Promise(r => setTimeout(r, 0)); t = performance.now(); }
  }
  return [...g.values()];
}
let pidiendo = null;
export function trae() {
  if (T) return Promise.resolve();
  return pidiendo ||= (async () => {
    const D = (await import('../datos/mapa.js')).default, tierra = new Path2D(), parques = new Path2D(), muelles = new Path2D(), [c] = D.tierra;
    traza(tierra, c); tierra.lineTo(60000, c[c.length - 1]); tierra.lineTo(60000, c[1]); tierra.closePath(); // la costa va de norte a sur; el resto se cierra por el desierto
    D.islas.forEach(p => traza(tierra, p, true)); D.parques.forEach(p => traza(parques, p, true)); D.muelles.forEach(p => traza(muelles, p));
    const chicas = await cuadras(D.chicas), grandes = await cuadras(D.grandes);
    T = { tierra, parques, muelles, chicas, grandes }; desde = performance.now(); copias.casa = copias.cerca = null; M.pide();
  })().catch(e => { pidiendo = null; throw e; });
}
/* De una pantalla a la otra no se redibuja: se mueve la copia ya hecha. La tierra se corre hacia el mar hasta taparlo y su color se va al del fondo que llega. */
export function corre(c, q, V, id) {
  if (!T) return; const W = M.ancho, H = M.altoLienzo;
  conColor(id, () => { const vista = vistaDe(), nueva = claveDe(V, vista); if (copias.casa?.clave !== nueva) copia('casa', nueva, vista, V, W, H); });
  const e = suave(tramo(0, .8, q)), ent = v => Math.round(v * M.dpr) / M.dpr, dx = V.giro ? 0 : ent(-W * .75 * e), dy = V.giro ? ent(H * .75 * e) : 0, a = 1 - suave(tramo(.3, .9, q)); if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.drawImage(copias.casa.e, dx, dy, W, H); c.fillStyle = copias.casa.tierra; if (dy) c.fillRect(0, 0, W, dy); if (dx) c.fillRect(W + dx, 0, -dx, H); c.restore();
}
const vistaDe = () => [M.ancho, M.altoLienzo, M.dpr, M.color.clave, document.documentElement.dataset.contrast].join(), claveDe = (V, vista) => [V.s, V.cx, V.cy, V.ox, V.oy, V.giro, vista].join();
function copia(sitio, clave, vista, V, W, H) {
  const q = copias[sitio] ||= { e: document.createElement('canvas') }, w = Math.round(W * M.dpr), h = Math.round(H * M.dpr); if (q.e.width !== w || q.e.height !== h) { q.e.width = w; q.e.height = h; }
  const g = q.e.getContext('2d'); g.setTransform(M.dpr, 0, 0, M.dpr, 0, 0); g.clearRect(0, 0, W, H); dibuja(g, V, W, H, 1); return Object.assign(q, { clave, vista, V: { ...V }, tierra: tonos().tierra });
}
export const tonos = () => { const { fondo, tinta } = M.color, alto = document.documentElement.dataset.contrast === 'high', claro = M.tema() === 'claro';
  return alto ? { tierra: mezcla(fondo, tinta, .08), calle: fondo, avenida: fondo, parque: mezcla(fondo, tinta, .14) }
    : claro ? { tierra: mezcla(fondo, '#FFFFFF', .72), calle: mezcla(fondo, '#FFFFFF', .1), avenida: mezcla(fondo, tinta, .04), parque: mezcla(fondo, '#FFFFFF', .3) }
      : { tierra: mezcla(fondo, tinta, .085), calle: mezcla(fondo, '#000000', .06), avenida: mezcla(fondo, '#000000', .3), parque: mezcla(fondo, tinta, .05) }; };

function dibuja(c, V, W, H, alfa) {
  const s = V.s, o = tonos(), en = (a, b) => V.giro ? [V.cx - (b - V.oy) / s, V.cy + (a - V.ox) / s] : [V.cx + (a - V.ox) / s, V.cy + (b - V.oy) / s];
  const [ax, ay] = en(0, 0), [bx, by] = en(W, H), x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by), seVe = q => q.x1 > x0 && q.x0 < x1 && q.y1 > y0 && q.y0 < y1;
  c.save(); if (V.giro) c.transform(0, -s, s, 0, V.ox - V.cy * s, V.oy + V.cx * s); else c.transform(s, 0, 0, s, V.ox - V.cx * s, V.oy - V.cy * s);
  c.lineJoin = c.lineCap = 'round'; c.globalAlpha = alfa; c.fillStyle = o.tierra; c.fill(T.tierra); c.strokeStyle = o.tierra; c.lineWidth = Math.max(1.2 / s, 26); c.stroke(T.muelles);
  c.fillStyle = o.parque; c.fill(T.parques);
  c.strokeStyle = o.calle; c.lineWidth = Math.max(.7 / s, 8); for (const q of T.chicas) if (seVe(q)) c.stroke(q.t);
  c.strokeStyle = o.avenida; c.lineWidth = Math.max(1.3 / s, 14); for (const q of T.grandes) if (seVe(q)) c.stroke(q.t);
  c.restore();
}
/* Con la cámara quieta se guarda una copia y solo se pega. Al acercarse desde la ciudad completa se agranda esa copia,
   que ya cubre todo lo que se va a ver, y de cerca se dibujan solo las cuadras a la vista. Devuelve si falta otro cuadro. */
const copias = { casa: null, cerca: null };
function pega(c, q, V, W, H, alfa) {
  const o = q.V, r = V.s / o.s; if (r < .999 || r > 2.6 || o.giro !== V.giro) return false;
  const dx = V.giro ? V.ox + (o.cy - V.cy) * V.s - o.ox * r : V.ox + (o.cx - V.cx) * V.s - o.ox * r, dy = V.giro ? V.oy - (o.cx - V.cx) * V.s - o.oy * r : V.oy + (o.cy - V.cy) * V.s - o.oy * r;
  if (dx > 1 || dy > 1 || dx + W * r < W - 1 || dy + H * r < H - 1) return false; c.save(); c.globalAlpha = alfa; c.drawImage(q.e, dx, dy, W * r, H * r); c.restore(); return true;
}
export function mapa(c, a, V, enCasa) {
  if (!T) return false; const e = quieto() ? 1 : tramo(0, 600, performance.now() - desde), W = M.ancho, H = M.altoLienzo, vista = vistaDe(), nueva = claveDe(V, vista), sitio = enCasa ? 'casa' : 'cerca';
  let q = copias[sitio]; if (q?.clave !== nueva && nueva === anterior) q = copia(sitio, nueva, vista, V, W, H);
  anterior = nueva; const casa = copias.casa; if (q?.clave === nueva) pega(c, q, V, W, H, a * e); else if (!(casa?.vista === vista && pega(c, casa, V, W, H, a * e))) dibuja(c, V, W, H, a * e);
  return e < 1 || q?.clave !== nueva;
}
