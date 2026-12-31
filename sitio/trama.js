/* El fondo: una trama de puntos muy tenues, como la de un impreso, que se mueve lento con lo propio de cada pantalla.
   En VoyBus es el oleaje; en La Divine, los pliegues del telón; en UFC, octágonos que salen de la jaula; en Velo, una onda de sonido; en Rocas, los estratos.
   Va en su propio lienzo, detrás de todo: aquí se dibuja unas 30 veces por segundo sin volver a dibujar la figura.
   La mano no pone nada encima: deforma ese mismo campo. Qué hace en cada pantalla está dicho junto a su campo.
   El color siempre se aleja del de la letra, así el texto nunca se lee peor que sin fondo. Bajo un texto, además, casi desaparece. */
import { mezcla, luz } from './colores.js';
import { mano, paso as pasoMano, RAPIDEZ } from './mano.js';

const raiz = document.documentElement, lienzo = document.querySelector('#trama'), ctx = lienzo.getContext('2d', { alpha: false });
const TAU = 2 * Math.PI, sin = Math.sin, abs = Math.abs, max = Math.max, onda = v => .5 + .5 * sin(v), limita = v => v < 0 ? 0 : v > 1 ? 1 : v, suave = k => k * k * (3 - 2 * k);
const PASO = 33, TOPE = 5600; // cada cuánto se dibuja y cuántos puntos como mucho: en una pantalla enorme se separan más

/* Lo que cada campo necesita saber de la mano. Son números sueltos y arreglos fijos: en un cuadro no se crea nada.
   hay: si alguien está tocando; en falso los campos son los de siempre. hx, hy: dónde, en px de la ventana. hf: cuánto está presente, con algo más si aprieta */
let hay = false, hx = 0, hy = 0, hf = 0, alcance = 190, lector = 0;
const { ondas } = mano, VIDA = 1.6, bulto = d => d < 1 ? (1 - d) * (1 - d) : 0, queda = o => o.fuerza * (1 - limita(o.t / VIDA)) ** 2;
const aro = (d, ancho) => { const q = 1 - abs(d) / ancho; return q > 0 ? suave(q) : 0; }; // el lomo de una onda, visto a d px de su centro
const cuadro = (x, y, m) => max(abs(x - m.x - m.w / 2), abs(y - m.y - m.h / 2)), octagono = (u, v) => max(u, v, (u + v) * .7071);

/* El rastro: por dónde pasó la mano hace poco. Lo usan la estela y el brochazo. rs: qué tan rápido iba; rc: 1 si ahí empieza otro trazo */
const N = 48, SECA = 2.1, rx = new Float32Array(N), ry = new Float32Array(N), re = new Float32Array(N).fill(9), rs = new Float32Array(N), rc = new Uint8Array(N);
let ri = 0, rastro = false, suelta = true, cresta = new Float32Array(0), surco = cresta, corrido = 0, deQuien = '', pasado = 0;
const HUELLA = { voybus: estela, visitas: brochazo };

/* Cada campo dice qué tan grande es el punto en (x, y) a los t segundos, de 0 a 1. m: la figura de esa pantalla; z: el tamaño de la onda, según la pantalla.
   da: cuánto se ha leído de la sección, para pasar de sus medidas a las de la ventana; q: el lugar del punto en la rejilla */
const CAMPOS = {
  voybus: (x, y, t, m, z, da, q) => { // el mar entra desde el oeste, como en el mapa. La mano deja la estela de una lancha; un apretón es una gota
    const a = onda((x * .94 + y * .34 + 26 * sin(y / 150 + t * .22)) / (34 * z) - t * .8), b = onda((x * .5 - y * .86) / (58 * z) - t * .45); let v = a * a * (.72 + .28 * b); if (!hay) return v;
    if (rastro) v = v * (1 - .75 * surco[q]) + cresta[q] * (.8 + .3 * a);
    for (const o of ondas) { const d = Math.hypot(x - o.x, y - da - o.y) + 34 * (a - .5) - o.t * RAPIDEZ; v += (aro(d, 46) + .6 * aro(d + 96, 40) - .5 * aro(d + 48, 40)) * queda(o) * .9; } // las olas adelantan o atrasan el anillo
    return v;
  },
  divine: (x, y, t, m, z, da) => { // la tela se mece, no avanza. La mano la aparta y los pliegues se juntan a los lados; un apretón es un tirón que baja
    let abre = 1; if (hay) {
      const w = y - da, u = (x - hx) / alcance, v = (w - hy) / (alcance * (w < hy ? 1.3 : 2.1)), k = hf * bulto(u * u) * bulto(v * v); // cuelga de arriba: se abre más hacia abajo
      x -= alcance * 1.15 * u * k; abre = 1 - .92 * hf * bulto(u * u * 7) * bulto(v * v);
      for (const o of ondas) { const e = (x - o.x) / (alcance * 1.3), l = bulto(e * e); if (l) x += 95 * e * l * aro(w - o.y - o.t * RAPIDEZ, 150) * queda(o) * 1.6; }
    }
    const a = onda((x + 22 * sin(y / 260 + t * .5) + 12 * sin(x / 210 - t * .31)) / (19 * z)); return a * a * abre;
  },
  ufc: (x, y, t, m, z, da) => { // parten del borde de la jaula. Se cargan hacia el lado de la mano; un apretón abre otro octágono desde ahí
    const px = m.x + m.w / 2, py = m.y + m.h / 2, d = octagono(abs(x - px), abs(y - py)), borde = limita((d - Math.min(m.w, m.h) / 2) / 50); let c = d, v = 0, g = 1; if (!borde) return 0;
    if (hay) {
      const k = hf * bulto(((x - hx) ** 2 + (y - da - hy) ** 2) / (alcance * alcance * 5)), l = Math.hypot(hx - px, hy + da - py) || 1, s = 62 * z * limita(l / 160) * k / l; c = octagono(abs(x - px - (hx - px) * s), abs(y - py - (hy + da - py) * s)); g = 1 + .7 * k;
      for (const o of ondas) v += aro(octagono(abs(x - o.x), abs(y - da - o.y)) - o.t * RAPIDEZ, 48) * queda(o);
    }
    const a = onda(c / (30 * z) - t * .9); return (a ** 3 * g + v) * borde;
  },
  velo: (x, y, t, m, z, da) => { // varias pistas, cada una a su ritmo. Suben de volumen donde está la mano; un apretón es un golpe de bombo que las cruza
    const alto = 150 * z, v = (y + alto * .3) % alto / alto * 2 - 1, f = Math.floor((y + alto * .3) / alto), w = x / z + t * (f & 1 ? -26 : 20) + f * 311; let e = .1 + .8 * onda(w / 61) * onda(w / 23) * (.5 + .5 * onda(w / 190));
    if (hay) { const c = (f + .2) * alto - da; let s = hf * bulto(((x - hx) ** 2 + (c - hy) ** 2) / (alcance * alcance * 1.4)); for (const o of ondas) s += aro(Math.hypot(x - o.x, c - o.y) - o.t * RAPIDEZ, 80) * queda(o); e += (.95 - e) * limita(s) * (.45 + .55 * onda(w / 23)); } // la pista entera sube pareja: se mide desde su centro
    return limita((e - abs(v)) * 3 + .12);
  },
  rocas: (x, y, t, m, z, da) => { // capas de distinto grosor. Se pliegan sobre la mano, como en un corte de cerro; un apretón es una falla
    if (hay) {
      const w = y - da, u = (x - hx) / (alcance * 1.25), v = (w - hy) / (alcance * 1.35); let s = 84 * z * hf * bulto(u * u) * bulto(v * v);
      for (const o of ondas) { const p = x - o.x, r = w - o.y, l = bulto((p * p + r * r) / (alcance * alcance * 3.4)); if (l) s += (p + r * .35 > 0 ? 52 : -52) * z * l * suave(limita(o.t / .12)) * queda(o); }
      y += s;
    }
    const q = (y * .95 + x * .3 + 30 * sin(x / 230 + t * .16) + 12 * sin(x / 90 - t * .11)) / (30 * z) + t * .12; return onda(q) * .6 + onda(q * 1.73 + 1.3) * .5 - .15;
  },
  algo: (x, y, t, m, z, da) => { // crece desde el punto grande. Los anillos se corren hacia la mano; un apretón suelta otros, que se encuentran con ellos
    let cx = m.cx, cy = m.cy, otra = 0; if (hay) {
      const k = hf * bulto(((x - hx) ** 2 + (y - da - hy) ** 2) / (alcance * alcance * 5)), p = hx - cx, r = hy + da - cy, l = Math.hypot(p, r) || 1, s = 80 * z * limita(l / 160) * k / l; cx += p * s; cy += r * s;
      for (const o of ondas) { const d = Math.hypot(x - o.x, y - da - o.y) - o.t * RAPIDEZ; otra += sin(d / (24 * z) + 1.57) * aro(d + 60, 170) * queda(o); }
    }
    const a = max(0, onda(Math.hypot(x - cx, y - cy) / (36 * z) - t * .7) + otra * .7); return a * a;
  },
  sobre: (x, y, t, m, z, da) => { // vueltas cuadradas, como el marco de las semanas. Se abren donde está la mano; un apretón suma una vuelta
    let d = cuadro(x, y, m), v = 0, abre = 1; if (hay) {
      const k = hf * bulto(((x - hx) ** 2 + (y - da - hy) ** 2) / (alcance * alcance * 1.7)), u = (d - cuadro(hx, hy + da, m)) / alcance; if (k) { d -= alcance * .95 * u * bulto(u * u) * k; abre = 1 - .9 * k * bulto(u * u * 9); }
      const e = cuadro(x, y, m); for (const o of ondas) v += aro(e - max(cuadro(o.x, o.y + da, m), Math.min(m.w, m.h) / 2) - o.t * RAPIDEZ, 42) * queda(o);
    }
    const a = onda(d / (30 * z) - t * .55); return a ** 3 * abre + v;
  },
  visitas: (x, y, t, m, z, da, q) => { // pinceladas. La mano deja un brochazo que se seca; un apretón, una gota de pintura que se extiende
    const u = x * .82 + y * .57, v = y * .82 - x * .57 + 14 * sin(u / 120 + t * .3), f = Math.round(v / (92 * z)), a = 1 - abs(v / (92 * z) - f) * 3.2; let s = limita(a) * limita(onda(u / (120 * z) - t * .5 + f * 2.4) * 1.5 - .2); if (!hay) return s;
    if (rastro) s = max(s, cresta[q]);
    for (const o of ondas) { const p = x - o.x, r = y - da - o.y, l = Math.hypot(p, r); if (l < 130) { const g = Math.atan2(r, p), R = (86 + 9 * sin(g * 3 + o.x) + 6 * sin(g * 5 + o.y)) * (1 - Math.exp(-o.t / .16)); s = max(s, limita((R - l) / 16) * o.fuerza * suave(limita((VIDA - o.t) / .9))); } }
    return s;
  },
  contacto: (x, y, t, m, z, da) => { // la barra de un lector que pasa sobre el código. Se acerca a la altura de la mano y la sigue; un apretón es una pasada rápida
    let c = m.alto * (.5 + .56 * sin(t * .42)), v = 0; if (hay) { c += (hy + da - c) * lector; for (const o of ondas) { const p = (y - da - o.y - (o.y > H / 2 ? -900 : 900) * o.t) / (44 * z); v += .9 * Math.exp(-p * p) * queda(o); } } // parte hacia donde queda más pantalla
    const q = (y - c) / (90 * z); return .16 + .84 * Math.exp(-q * q) + v;
  },
};

let entra = 1; export const entrada = v => { entra = v; }; // al abrir la página los puntos crecen de izquierda a derecha, mientras el nombre se vuelve la primera figura
let paso = 24, cols = 0, filas = 0, dpr = 1, W = 0, H = 0, S = [], fijo = null, reloj = 0, antes = 0, hecho = 0, visto = 0, M = null, puesto = [0, -1, 0, 0, null, null], id = 0, tonos = { clave: '' }, costo = 0, ritmo = 16, dicho = '';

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
  paso = max(W < 768 ? 13 : 15, Math.sqrt(W * H / TOPE)); cols = Math.ceil(W / paso) + 1; filas = Math.ceil(H / paso) + 1; alcance = Math.min(190, W * .4); if (cresta.length !== cols * filas) { cresta = new Float32Array(cols * filas); surco = new Float32Array(cols * filas); } const z = max(.85, Math.min(1.5, W / 1200));
  fijo = tapa(['#barra', '#lista'].flatMap(q => [...document.querySelectorAll(`${q} > *`)].map(e => e.getBoundingClientRect())), filas, 0);
  S = M.secciones.map(s => { const e = M.escenas[s.id], m = { x: 0, y: 0, w: W, h: H, ...e?.marco, alto: H }, n = Math.ceil(s.alto / paso) + filas + 1; if (s.id === 'algo') Object.assign(m, e?.centro() || { cx: W, cy: H / 2 }); return { id: s.id, tope: s.tope, m, z, n, campo: CAMPOS[s.id] || CAMPOS.voybus, tapa: null, cajas: [[...s.el.querySelectorAll('[data-texto]')].flatMap(hojas), n, s.el.getBoundingClientRect().top, NITIDA[s.id] !== undefined && s.marco.getBoundingClientRect(), NITIDA[s.id]] }; });
}
/* Con letra oscura el punto es más claro que el fondo; con letra clara, más oscuro. En el tema oscuro no hay más oscuro: ahí es apenas más claro */
const tono = (s, color) => { const { fondo, tinta } = color(s.id); return M.tema() === 'oscuro' ? mezcla(fondo, tinta, .06) : luz(tinta) > luz(fondo) ? mezcla(fondo, '#000000', .13) : mezcla(fondo, '#FFFFFF', .34); };

/* El motor la llama en cada cuadro suyo, con el mismo color de fondo de ese cuadro: así el fondo y la figura cambian juntos */
export function pinta(i, j, f, fondo, color, k = 0, da = null, db = null) {
  if (!S.length) return; puesto = [i, j, f, k, da, db]; const a = S[i], b = f > 0 && j >= 0 && j !== i ? S[j] : null, clave = [M.tema(), i, b ? j : -1, S.length].join();
  if (tonos.clave !== clave) tonos = { clave, a: tono(a, color), b: b && tono(b, color) }; tonos.fondo = fondo;
  // con la mano sobre la figura el motor pasa por aquí en cada cuadro: si aquí nada cambió y el equipo va justo, el fondo se dibuja menos veces y la figura manda. En un celular lento eso le da cerca de un quinto más de cuadros
  const igual = [clave, fondo, k, da, db].join(), justo = !b && !k && igual === dicho && ritmo > 20; dicho = igual; if (!justo || performance.now() - hecho > (ritmo > 28 ? 60 : PASO - 4)) dibuja(); anda();
}

/* La memoria de la mano: un paso de tiempo del rastro y de la barra del lector. Va con el tiempo real y no con los cuadros, así dura lo mismo en un celular lento */
function recuerda(id, da) {
  const ahora = performance.now(), dt = (ahora - pasado) / 1000; pasado = ahora; // sin tope: si el fondo estuvo parado con un proyecto abierto, lo pintado ya se secó
  if (raiz.dataset.motion === 'reduce') { re.fill(9); rastro = hay = false; suelta = true; lector = hf = 0; return; }
  const baja = deQuien === id ? da - corrido : 0; deQuien = id; corrido = da; rastro = false; // al leer una sección larga, lo pintado sube con ella
  for (let n = 0; n < N; n++) { re[n] += dt; ry[n] -= baja; if (re[n] < SECA) rastro = true; }
  hx = mano.x; hy = mano.y; hf = Math.min(1, mano.f * (.8 + .2 * mano.aprieta)); lector += (mano.f - lector) * (1 - Math.exp(-dt / (mano.f > lector ? .16 : .4))); if (lector < .002 && !mano.f) lector = 0;
  const o = ondas[ondas.length - 1], vuela = o && o.t < .3 && Math.hypot(o.x - hx, o.y - hy) > 90; // otro toque lejos del anterior: la mano llega de un salto y ahí no pintó
  if (mano.f < .05 || vuela) suelta = true; else if (suelta || (re[ri] > .045 && Math.hypot(hx - rx[ri], hy - ry[ri]) > 6)) { ri = (ri + 1) % N; rx[ri] = hx; ry[ri] = hy; re[ri] = 0; rs[ri] = mano.v; rc[ri] = suelta ? 1 : 0; suelta = false; rastro = true; }
  hay = rastro || hf > .004 || lector > 0 || ondas.length > 0;
}
/* Recorre el rastro por tramos y le pasa a cada pantalla los puntos que quedan cerca: es mucho menos que medir los 48 tramos en cada punto */
function deja(marca, ancho) {
  cresta.fill(0); surco.fill(0);
  for (let n = -1; n < N - 1; n++) { // el primer tramo une lo último guardado con la mano: así la punta no se queda atrás
    const p = (ri - n + N) % N, q = n < 0 ? ri : (p + N - 1) % N, vivo = n < 0; if (vivo ? suelta : rc[p] || re[q] >= SECA || re[q] < re[p]) { if (vivo) continue; if (rc[p]) continue; break; }
    const x1 = vivo ? hx : rx[p], y1 = vivo ? hy : ry[p], x0 = rx[q], y0 = ry[q], ex = x1 - x0, ey = y1 - y0, l = Math.hypot(ex, ey); if (l < .5) continue;
    const e1 = vivo ? 0 : re[p], e0 = re[q], s1 = vivo ? mano.v : rs[p], s0 = rs[q], a = ancho(e0), c0 = max(0, Math.floor((Math.min(x0, x1) - a) / paso) - 1), c1 = Math.min(cols - 1, Math.ceil((max(x0, x1) + a) / paso)), f0 = max(0, Math.floor((Math.min(y0, y1) - a) / paso) - 1), f1 = Math.min(filas - 1, Math.ceil((max(y0, y1) + a) / paso));
    for (let j = f0; j <= f1; j++) for (let c = c0; c <= c1; c++) { const x = (c + (j & 1) * .5) * paso - x0, y = (j + .5) * paso - y0, k = (x * ex + y * ey) / (l * l), g = limita(k); marca(j * cols + c, abs(x * ey - y * ex) / l, Math.hypot(x - ex * g, y - ey * g), k, e0 + (e1 - e0) * g, s0 + (s1 - s0) * g, l); }
  }
}
/* La V de la lancha: cada borde se aleja del camino a 95 px por segundo, y entre los dos el agua queda lisa. Si la mano va lento no hay estela */
function abreV(q, lado, d, k, edad, v, l) {
  const sobra = (k < 0 ? -k : k > 1 ? k - 1 : 0) * l; if (sobra > 12) return; const f = limita(v * 3 - .25) * bulto((edad / 1.9) ** 2) * (1 - sobra / 12), r = 14 + 95 * edad, c = aro(lado - r, 40) * f, s = limita((r - lado) / 20) * f; if (c > cresta[q]) cresta[q] = c; if (s > surco[q]) surco[q] = s;
}
function moja(q, lado, d, k, edad, v) { // la brocha afina si va rápido, y la pintura se seca de a poco y no pareja
  const ancho = 40 - 14 * v, s = limita((ancho - d) / 14) * suave(limita((1 - edad / SECA) * 1.9 - .45 * onda(q * 2.4))); if (s > cresta[q]) cresta[q] = s;
}
function estela() { deja(abreV, e => 56 + 95 * Math.min(e, 1.9)); }
function brochazo() { deja(moja, () => 40); }

function dibuja() {
  const [i, j2, f, k, daFijo, dbFijo] = puesto, a = S[i], b = f > 0 && j2 >= 0 && j2 !== i ? S[j2] : null, e = suave(limita(f)), t = reloj, ver = 1 - k; hecho = performance.now();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = tonos.fondo; ctx.fillRect(0, 0, W, H); if (raiz.dataset.contrast === 'high' || ver < .02) return; // con alto contraste el fondo es liso
  for (const s of b ? [a, b] : [a]) s.tapa ||= tapa(...s.cajas); // se mide todo junto, pero cada rejilla se calcula recién cuando su pantalla aparece
  const da = daFijo ?? max(0, M.y - a.tope), db = b ? (dbFijo ?? max(0, M.y - b.tope)) : 0, ja = da / paso, jb = db / paso, fa = Math.floor(ja), ga = ja - fa, fb = Math.floor(jb), gb = jb - fb, R = paso * .4 * ver;
  recuerda(a.id, da); if (M.celular) rastro = false; /* en un celular la figura llena la pantalla y el dedo tapa su propio rastro: no se notaba y era lo más caro del fondo. Quedan la onda y lo que se deforma al pasar */ if (rastro) (HUELLA[a.id] || (b && HUELLA[b.id]))?.(); // ninguna pantalla con rastro es vecina de otra; en un salto directo entre las dos, manda la que se va
  ctx.fillStyle = b ? mezcla(tonos.a, tonos.b, e) : tonos.a; ctx.beginPath();
  for (let j = 0; j < filas; j++) for (let c = 0; c < cols; c++) {
    const x = (c + (j & 1) * .5) * paso, /* la rejilla no se mueve con la página: lo que corre es el campo */ y = (j + .5) * paso, qa = (j + fa) * cols + c; let v = e < 1 ? a.campo(x, y + da, t, a.m, a.z, da, j * cols + c) : 0, m = (a.tapa[qa] ?? 1) * (1 - ga) + (a.tapa[qa + cols] ?? 1) * ga;
    if (b) { const qb = (j + fb) * cols + c; v += (b.campo(x, y + db, t, b.m, b.z, db, j * cols + c) - v) * e; m += ((b.tapa[qb] ?? 1) * (1 - gb) + (b.tapa[qb + cols] ?? 1) * gb - m) * e; }
    const r = R * limita(v) * m * fijo[j * cols + c] * (entra < 1 ? suave(limita(entra * 1.8 - x / W * .8)) : 1); if (r > .45) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  }
  ctx.fill(); costo += (performance.now() - hecho - costo) * .15;
}
/* Su propio ritmo. No corre con la pestaña escondida, con un proyecto abierto, con alto contraste ni con movimiento reducido: ahí queda quieta */
const parada = () => document.hidden || raiz.dataset.motion === 'reduce' || raiz.dataset.contrast === 'high' || puesto[3] > .98;
const anda = () => { if (!id && !parada()) { antes = visto = 0; id = requestAnimationFrame(gira); } };
document.addEventListener('visibilitychange', () => tonos.fondo && anda());
function gira(ahora) {
  id = 0; if (parada()) return; id = requestAnimationFrame(gira);
  pasoMano(ahora); if (visto) ritmo += (Math.min(100, ahora - visto) - ritmo) * .15; visto = ahora;
  if (antes && ahora - antes < (mano.viva && costo < 7 && ritmo < 24 ? 12 : PASO) - 4) return; // sube a la par de la mano solo si al equipo le sobra: en un celular lento el fondo sigue a 30 y la figura manda
  reloj += antes ? Math.min(.1, (ahora - antes) / 1000) : 0; antes = ahora; if (!M.pedido && performance.now() - hecho > 12) dibuja(); // si el motor la dibuja en este cuadro, basta con mover el reloj: si no, un celular lento la dibujaría dos veces
}
export const estado = () => ({ reloj, parada: parada(), hay, rastro, costo }); // para las pruebas
export const congela = t => { reloj = t; dibuja(); }; // para las pruebas: el mismo instante dos veces tiene que dar el mismo dibujo
