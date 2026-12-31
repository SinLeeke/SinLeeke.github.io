/* El fondo: una trama de puntos muy tenues, como la de un impreso, que se mueve lento con lo propio de cada pantalla.
   En VoyBus es el oleaje; en La Divine, los pliegues del telón; en UFC, octágonos que salen de la jaula; en Velo, una onda de sonido; en Rocas, los estratos.
   Va en su propio lienzo, detrás de todo: aquí se dibuja unas 30 veces por segundo sin volver a dibujar la figura.
   El color siempre se aleja del de la letra, así el texto nunca se lee peor que sin fondo. Bajo un texto, además, casi desaparece. */
import { mezcla, luz } from './colores.js';
import { mano, paso as pasoMano } from './mano.js';

const raiz = document.documentElement, lienzo = document.querySelector('#trama'), ctx = lienzo.getContext('2d', { alpha: false });
const TAU = 2 * Math.PI, sin = Math.sin, abs = Math.abs, max = Math.max, onda = v => .5 + .5 * sin(v), limita = v => v < 0 ? 0 : v > 1 ? 1 : v, suave = k => k * k * (3 - 2 * k);
const PASO = 33, TOPE = 5600; // cada cuánto se dibuja y cuántos puntos como mucho: en una pantalla enorme se separan más

/* Cada campo dice qué tan grande es el punto en (x, y) a los t segundos, de 0 a 1. m: la figura de esa pantalla; z: el tamaño de la onda, según la pantalla */
const CAMPOS = {
  voybus: (x, y, t, m, z) => { const a = onda((x * .94 + y * .34 + 26 * sin(y / 150 + t * .22)) / (34 * z) - t * .8), b = onda((x * .5 - y * .86) / (58 * z) - t * .45); return a * a * (.72 + .28 * b); }, // el mar entra desde el oeste, como en el mapa
  divine: (x, y, t, m, z) => { const a = onda((x + 22 * sin(y / 260 + t * .5) + 12 * sin(x / 210 - t * .31)) / (19 * z)); return a * a; }, // la tela se mece, no avanza
  ufc: (x, y, t, m, z) => { const u = abs(x - m.x - m.w / 2), v = abs(y - m.y - m.h / 2), d = max(u, v, (u + v) * .7071), a = onda(d / (30 * z) - t * .9); return a ** 3 * limita((d - Math.min(m.w, m.h) / 2) / 50); }, // parten del borde de la jaula
  velo: (x, y, t, m, z) => { const alto = 150 * z, v = (y + alto * .3) % alto / alto * 2 - 1, f = Math.floor((y + alto * .3) / alto), w = x / z + t * (f & 1 ? -26 : 20) + f * 311, e = .1 + .8 * onda(w / 61) * onda(w / 23) * (.5 + .5 * onda(w / 190)); return limita((e - abs(v)) * 3 + .12); }, // varias pistas, cada una a su ritmo
  rocas: (x, y, t, m, z) => { const q = (y * .95 + x * .3 + 30 * sin(x / 230 + t * .16) + 12 * sin(x / 90 - t * .11)) / (30 * z) + t * .12; return onda(q) * .6 + onda(q * 1.73 + 1.3) * .5 - .15; }, // capas de distinto grosor
  algo: (x, y, t, m, z) => { const a = onda(Math.hypot(x - m.cx, y - m.cy) / (36 * z) - t * .7); return a * a; }, // crece desde el punto grande
  sobre: (x, y, t, m, z) => { const a = onda(max(abs(x - m.x - m.w / 2), abs(y - m.y - m.h / 2)) / (30 * z) - t * .55); return a ** 3; }, // vueltas cuadradas, como el marco de las semanas
  visitas: (x, y, t, m, z) => { const u = x * .82 + y * .57, v = y * .82 - x * .57 + 14 * sin(u / 120 + t * .3), f = Math.round(v / (92 * z)), a = 1 - abs(v / (92 * z) - f) * 3.2; return limita(a) * limita(onda(u / (120 * z) - t * .5 + f * 2.4) * 1.5 - .2); }, // pinceladas
  contacto: (x, y, t, m, z) => { const q = (y - m.alto * (.5 + .56 * sin(t * .42))) / (90 * z); return .16 + .84 * Math.exp(-q * q); }, // la barra de un lector que pasa sobre el código
};

let paso = 24, cols = 0, filas = 0, dpr = 1, W = 0, H = 0, S = [], fijo = null, reloj = 0, antes = 0, hecho = 0, M = null, puesto = [0, -1, 0, 0, null, null], id = 0, tonos = { clave: '' };

/* Cuánto se ve la trama en cada punto de la rejilla: 1 lejos del texto y casi nada debajo de él */
function tapa(rects, n, dy, figura, resta = 0) { // figura: donde los puntos ya dicen algo, la trama no se mete
  const v = new Float32Array(cols * n).fill(1), aire = 14, borde = 44;
  for (const r of figura ? [...rects, figura] : rects) {
    if (!r.width || !r.height) continue; const x0 = r.left - aire, x1 = r.right + aire, y0 = r.top - dy - aire, y1 = r.bottom - dy + aire, piso = r === figura ? resta : .22;
    for (let j = max(0, Math.floor((y0 - borde) / paso)); j < n && (j + .5) * paso < y1 + borde; j++) for (let i = max(0, Math.floor((x0 - borde) / paso)); i < cols && (i + .5) * paso < x1 + borde; i++) {
      const x = (i + .5) * paso, y = (j + .5) * paso, d = Math.hypot(max(x0 - x, 0, x - x1), max(y0 - y, 0, y - y1)) / borde, q = j * cols + i, k = piso + (1 - piso) * suave(limita(d)); if (k < v[q]) v[q] = k;
    }
  }
  return v;
}
const NITIDA = { sobre: 0, contacto: 0, velo: .4 }; // cuánto queda de la trama dentro de la figura
const hojas = e => [...e.querySelectorAll('h1,h2,h3,p,li,dt,dd,button,.boton,label')].map(q => q.getBoundingClientRect());

export function mide(motor) {
  M = motor; W = M.ancho; H = M.altoLienzo; dpr = Math.min(devicePixelRatio || 1, 2); const w = Math.round(W * dpr), h = Math.round(H * dpr); lienzo.style.width = `${W}px`; if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  paso = max(W < 768 ? 13 : 15, Math.sqrt(W * H / TOPE)); cols = Math.ceil(W / paso) + 1; filas = Math.ceil(H / paso) + 1; const z = max(.85, Math.min(1.5, W / 1200));
  fijo = tapa(['#barra', '#lista'].flatMap(q => [...document.querySelectorAll(`${q} > *`)].map(e => e.getBoundingClientRect())), filas, 0);
  S = M.secciones.map(s => { const e = M.escenas[s.id], m = { x: 0, y: 0, w: W, h: H, ...e?.marco, alto: H }, n = Math.ceil(s.alto / paso) + filas + 1; if (s.id === 'algo') Object.assign(m, e?.centro() || { cx: W, cy: H / 2 }); return { id: s.id, tope: s.tope, m, z, n, campo: CAMPOS[s.id] || CAMPOS.voybus, tapa: null, cajas: [[...s.el.querySelectorAll('[data-texto]')].flatMap(hojas), n, s.el.getBoundingClientRect().top, NITIDA[s.id] !== undefined && s.marco.getBoundingClientRect(), NITIDA[s.id]] }; });
}
/* Con letra oscura el punto es más claro que el fondo; con letra clara, más oscuro. En el tema oscuro no hay más oscuro: ahí es apenas más claro */
const tono = (s, color) => { const { fondo, tinta } = color(s.id); return M.tema() === 'oscuro' ? mezcla(fondo, tinta, .06) : luz(tinta) > luz(fondo) ? mezcla(fondo, '#000000', .13) : mezcla(fondo, '#FFFFFF', .34); };

/* El motor la llama en cada cuadro suyo, con el mismo color de fondo de ese cuadro: así el fondo y la figura cambian juntos */
export function pinta(i, j, f, fondo, color, k = 0, da = null, db = null) {
  if (!S.length) return; puesto = [i, j, f, k, da, db]; const a = S[i], b = f > 0 && j >= 0 && j !== i ? S[j] : null, clave = [M.tema(), i, b ? j : -1, S.length].join();
  if (tonos.clave !== clave) tonos = { clave, a: tono(a, color), b: b && tono(b, color) }; tonos.fondo = fondo;
  dibuja(); anda();
}
function dibuja() {
  const [i, j2, f, k, daFijo, dbFijo] = puesto, a = S[i], b = f > 0 && j2 >= 0 && j2 !== i ? S[j2] : null, e = suave(limita(f)), t = reloj, ver = 1 - k; hecho = performance.now();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = tonos.fondo; ctx.fillRect(0, 0, W, H); if (raiz.dataset.contrast === 'high' || ver < .02) return; // con alto contraste el fondo es liso
  for (const s of b ? [a, b] : [a]) s.tapa ||= tapa(...s.cajas); // se mide todo junto, pero cada rejilla se calcula recién cuando su pantalla aparece
  const da = daFijo ?? max(0, M.y - a.tope), db = b ? (dbFijo ?? max(0, M.y - b.tope)) : 0, ja = da / paso, jb = db / paso, fa = Math.floor(ja), ga = ja - fa, fb = Math.floor(jb), gb = jb - fb, R = paso * .4 * ver;
  const { x: hx, y: hy, f: hf, ondas } = mano, alcance = Math.min(210, W * .34) ** 2, fuerza = hf * (.3 + .5 * mano.v + .25 * mano.aprieta);
  ctx.fillStyle = b ? mezcla(tonos.a, tonos.b, e) : tonos.a; ctx.beginPath();
  for (let j = 0; j < filas; j++) for (let c = 0; c < cols; c++) {
    const x = (c + (j & 1) * .5) * paso, /* la rejilla no se mueve con la página: lo que corre es el campo */ y = (j + .5) * paso, qa = (j + fa) * cols + c; let v = e < 1 ? a.campo(x, y + da, t, a.m, a.z) : 0, m = (a.tapa[qa] ?? 1) * (1 - ga) + (a.tapa[qa + cols] ?? 1) * ga;
    if (b) { const qb = (j + fb) * cols + c; v += (b.campo(x, y + db, t, b.m, b.z) - v) * e; m += ((b.tapa[qb] ?? 1) * (1 - gb) + (b.tapa[qb + cols] ?? 1) * gb - m) * e; }
    if (hf > .004) { const d = ((x - hx) ** 2 + (y - hy) ** 2) / alcance; if (d < 1) v = max(v, 0) + (1 - d) ** 2 * fuerza; }
    for (const o of ondas) { const q = 1 - abs(Math.hypot(x - o.x, y - o.y) - o.t * 620) / 60; if (q > 0) v = max(v, 0) + suave(q) * o.fuerza * (1 - o.t / 1.6) ** 2 * .8; }
    const r = R * limita(v) * m * fijo[j * cols + c]; if (r > .45) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  }
  ctx.fill();
}
/* Su propio ritmo. No corre con la pestaña escondida, con un proyecto abierto, con alto contraste ni con movimiento reducido: ahí queda quieta */
const parada = () => document.hidden || raiz.dataset.motion === 'reduce' || raiz.dataset.contrast === 'high' || puesto[3] > .98;
const anda = () => { if (!id && !parada()) { antes = 0; id = requestAnimationFrame(gira); } };
document.addEventListener('visibilitychange', () => tonos.fondo && anda());
function gira(ahora) {
  id = 0; if (parada()) return; id = requestAnimationFrame(gira);
  pasoMano(ahora); if (antes && ahora - antes < (mano.viva ? 12 : PASO) - 4) return; reloj += antes ? Math.min(.1, (ahora - antes) / 1000) : 0; antes = ahora; if (!M.pedido && performance.now() - hecho > 12) dibuja(); // si el motor la dibuja en este cuadro, basta con mover el reloj: si no, un celular lento la dibujaría dos veces
}
export const estado = () => ({ reloj, parada: parada() }); // para las pruebas
export const rejilla = () => ({ paso, cols, filas }); // para que la intro nazca de los mismos puntos
