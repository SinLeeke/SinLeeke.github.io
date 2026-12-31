/* La Divine: cada punto es una butaca real del teatro. Se abre la cortina, se prende la luz y se venden; al abrirlo eliges la tuya y ves el escenario desde ahí. */
import { M, Resorte, quieto, limita, mete, tramo, suave, sale } from '../motor.js';
import { mezcla, paleta, COLORES, contraste } from '../colores.js';
import { PLANO, SALA, ZONAS, BUTACAS, precio, metros } from '../datos/divine.js';
import { hojaDe, dice } from '../hoja.js';
import { t, idioma } from '../textos.js';
import { mano, cerca as roza, golpe } from '../mano.js';
import * as sala3d from '../teatro/vista.js';

const n = BUTACAS.length, NEGRO = '#000000', LINEAS = 26, MITAD = LINEAS / 2, PLAZO = 600, RAD = Math.PI / 180, GIRO = 35 * RAD;
const [EX, , EW] = PLANO.escenario, EY = PLANO.escenario[1] + PLANO.escenario[3], CX = EX + EW / 2, EMBO = 14, PROSC = 8; // pilares de embocadura y arco del proscenio
const plata = v => `$${String(v).replace(/\B(?=(\d{3})+$)/g, '.')}`, alto = () => document.documentElement.dataset.contrast === 'high';

/* ---------- quién compra: el mismo orden en cada visita, de a grupos sentados juntos y más cerca del centro ---------- */
const VENTAS = (() => {
  let q = 1933; const azar = () => { q = (q + 0x6D2B79F5) | 0; let v = Math.imul(q ^ (q >>> 15), 1 | q); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
  const peso = { vip: 1.5, platea: 1.35, palco: .8, anfi: .75, galeria: .5 }, ya = new Uint8Array(n), r = []; let total = 0;
  while (total < 260) {
    const i = azar() * n | 0, b = BUTACAS[i], junto = 2 + (azar() * 3 | 0), g = []; if (azar() > peso[b.zona] * (1.05 - Math.abs(b.x - CX) / 520) / 1.5) continue;
    for (let j = i; j < n && g.length < junto && BUTACAS[j].fila === b.fila && BUTACAS[j].zona === b.zona && BUTACAS[j].lado === b.lado && !ya[j]; j++) g.push(j);
    if (g.length < 2) continue; g.forEach(j => { ya[j] = 1; }); r.push(g); total += g.length;
  }
  return r;
})();
const VENDIDAS = new Set(VENTAS.flat()), FONDO = Math.max(...BUTACAS.map(b => b.p[2]));
/* Las filas de atrás hacia adelante para dibujar la sala: lo cercano tapa lo lejano */
const filas = f => { const m = new Map(); BUTACAS.forEach((b, i) => { if (f(b)) { const c = b.p[2].toFixed(2); (m.get(c) || m.set(c, []).get(c)).push(i); } }); return [...m].sort((a, b) => a[0] - b[0]).map(v => v[1]); };
const PLATEA = filas(b => !b.lado), PALCOS = { [-1]: filas(b => b.lado < 0), 1: filas(b => b.lado > 0) };

const S = { fase: 'espera', t: 0, van: 0, cuenta: 0, tDice: 0, habla: false, sel: -1, sobre: -1, mia: -1, vence: 0, reloj: 0, vista: false, dicho: null, lengua: '' };
const cortina = new Resorte(0, 1.7), cola = new Resorte(0, 1.7), luz = new Resorte(0, 1.1); // la cola es el ruedo: la tela pesa y abajo llega después
const vista = new Resorte(0, .85), mira = new Resorte(0, .4), ojo = [0, 1, 2].map(() => new Resorte(0, .9)), llega = new Resorte(0, .45); // llega: la sala en 3D, cuando ya está lista, entra sin corte
const zum = new Resorte(1, .5), zx = new Resorte(0, .5), zy = new Resorte(0, .5); // el plano de cerca, para elegir con el dedo: cuánto se acerca y qué punto del plano queda al centro
const sale1 = new Float32Array(n), vendida = new Uint8Array(n), apaga = new Float32Array(n), brilla = new Float32Array(n), crece = new Float32Array(n); // por butaca: si ya apareció, si se vendió, cuánto se apagó, el destello y cuánto crece
const caja = { x: new Float32Array(n), y: new Float32Array(n), w: new Float32Array(n), h: new Float32Array(n), r: new Float32Array(n) };
/* El seguidor: el foco que en un teatro sigue al actor. Aquí sigue a la mano por la sala, y al elegir se queda un momento en esa butaca */
const foco = new Resorte(0, .2), fx = new Resorte(0, .16), fy = new Resorte(0, .16), LUZ = { x: 0, y: 0, rx: 1, ry: 1, a: 0 }, QUEDA = .8; let queda = 0, manoAntes = 0;
const hunde = new Float32Array(n), cae = new Float32Array(n), PESO = 2 * Math.PI / .3; let hundidas = 0; // el asiento que baja al elegirlo: cuánto y a qué velocidad
let G = null, ui = null, K = 0, C = null, haz = null, tira = null, tarima = null, telon = null, dejaCarga = null;
const BUENA = BUTACAS.reduce((m, b, i) => VENDIDAS.has(i) || b.lado ? m : m < 0 || Math.abs(b.p[0]) + Math.abs(b.p[2] - 11) * .5 < Math.abs(BUTACAS[m].p[0]) + Math.abs(BUTACAS[m].p[2] - 11) * .5 ? i : m, -1); // la mejor que queda libre: a esa butaca llega la micro
const libre = i => !vendida[i], enVista = () => vista.v * suave(tramo(0, .9, K));

/* ---------- colores: el terciopelo, el marfil y el oro de la página ---------- */
function tonos() {
  const h = alto(), clave = M.tema() + h; if (C?.clave === clave) return C;
  const [fondo, tinta, toque] = paleta('divine', M.tema(), h), rojo = h ? mezcla(fondo, tinta, .42) : COLORES.divine.claro[0], sala = h ? fondo : mezcla(fondo, NEGRO, .66), oscuro = h ? fondo : NEGRO;
  const tela = [.78, .56, .34, .14].map(v => mezcla(rojo, oscuro, v)); // cuatro bandas por pliegue, de la sombra a la luz
  haz = tira = tarima = telon = null; return C = { clave, h, fondo, tinta, toque, rojo, sala, tela, filo: mezcla(rojo, tinta, h ? .7 : .24), oro: h ? tinta : mezcla(toque, rojo, .34), muro: mezcla(sala, rojo, .3), fondoTela: [.8, .66, .54].map(v => mezcla(rojo, oscuro, v)) };
}
/* El cono de luz se calcula una vez en una imagen chica y después solo se estira */
function cono() {
  if (haz) return haz; const N = 160, e = document.createElement('canvas'), g = e.getContext('2d'), d = g.createImageData(e.width = N, e.height = N), c = mezcla(C.tinta, C.toque, .3), q = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = y / (N - 1), u = Math.abs(x / (N - 1) - .5) * 2, borde = mete(.42, 1, v), a = (1 - suave(tramo(borde * .45, borde, u))) * (1 - v) ** 1.5 * .42, i = (y * N + x) * 4; d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; d.data[i + 3] = a * 255; }
  g.putImageData(d, 0, 0); return haz = e;
}

/* ---------- textos dibujados una sola vez ---------- */
const LETRAS = new Map();
function rotulo(txt, px, color, peso = 600) {
  const k = [txt, px, color, peso].join('|'); let q = LETRAS.get(k); if (q) return q; if (LETRAS.size > 120) LETRAS.clear();
  const e = document.createElement('canvas'), g = e.getContext('2d'), f = `${peso} ${px}px "Hanken Grotesk", sans-serif`; g.font = f; const w = Math.ceil(g.measureText(txt).width) + 4, h = Math.ceil(px * 1.6);
  e.width = w * 2; e.height = h * 2; g.scale(2, 2); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(txt, w / 2, h / 2 + px * .04); LETRAS.set(k, q = { e, w, h }); return q;
}
const pega = (c, q, x, y) => c.drawImage(q.e, x - q.w / 2, y - q.h / 2, q.w, q.h);
document.fonts.addEventListener('loadingdone', () => { LETRAS.clear(); telon = null; M.pide(); });

/* ---------- el plano: dónde va cada cosa entre la portada (k = 0) y el proyecto abierto (k = 1) ---------- */
function encaja(x, y, w, h) { // el escenario crece hacia arriba con el alto que sobre
  const s = Math.min(w / PLANO.w, h / 610), arriba = limita(610 - h / s, -90, 10); return { s, x: x + (w - PLANO.w * s) / 2, y: y + (h - (610 - arriba) * s) / 2 - arriba * s, arriba };
}
function mideAbierto() {
  if (!G) return; tarima = null; const cab = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab')) || 72, p = ui?.panel, W = M.ancho, cel = M.celular;
  const bajo = cel || (p && p.offsetTop > M.alto * .35), izq = bajo ? W : p ? p.offsetLeft : W - 440, abajo = bajo ? (p ? p.offsetTop : M.alto - 400) : M.alto - M.asoma(), y0 = cel ? (abajo < 250 ? (W < 350 ? 54 : 32) : 64) : cab + 24, lado = cel ? 12 : 64; // en celular y en tableta vertical el panel va debajo
  G.b = encaja(lado, y0, izq - lado - (cel ? 12 : bajo ? 64 : 40), Math.max(72, abajo - y0 - (cel ? 12 : 32)));
  G.h = { x: izq / 2, y: (y0 + abajo) / 2, w: izq, h: abajo - y0 }; if (ui) { ui.plano.style.width = `${izq}px`; ui.plano.style.height = `${abajo}px`; } acomoda();
  G.v = { x: izq / 2, y: cel ? abajo / 2 : (cab + abajo) / 2, h: bajo ? abajo : M.altoLienzo, bajo, F: (cel ? abajo : abajo - cab) / 2 / Math.tan(30 * RAD) }; // 60° de campo en el espacio libre
  const pieV = bajo ? abajo : (document.querySelector('#ventana')?.clientHeight || M.alto) - M.asoma(); // la sala en 3D se centra en lo que no tapan el menú, el panel ni la hoja
  const cx3d = izq / 2, cy3d = (cab + pieV) / 2;
  sala3d.centra(cx3d, cy3d, izq, Math.max(160, pieV - cab));
  if (ui?.carga) { ui.carga.style.setProperty('--dv-cx', `${cx3d.toFixed(1)}px`); ui.carga.style.setProperty('--dv-cy', `${cy3d.toFixed(1)}px`); }
}
/* El plano de cerca. En pantallas táctiles las butacas quedan a unos 8 px una de otra: al tocar la sala se acerca hasta que cada una se puede tocar sola */
const PASO = 19, TACTIL = matchMedia('(pointer: coarse)'), deCerca = () => Math.max(1, 36 / (PASO * G.b.s)), masCerca = () => Math.max(1, 60 / (PASO * G.b.s)); // PASO: lo que separa dos butacas en el plano
const conZum = () => !!G?.h && (TACTIL.matches || M.celular) && PASO * G.b.s < 28, acercado = () => zum.v <= 1 ? 0 : limita((zum.v - 1) / (deCerca() - 1)) * K;
const medio = () => [(G.h.x - G.b.x) / G.b.s, (G.h.y - G.b.y) / G.b.s]; // el punto que queda al centro cuando se ve la sala completa
function topes(z) { const s = G.b.s * z, m = 24 / s, w = G.h.w / 2 / s, h = G.h.h / 2 / s, [x, y] = medio(), par = (lo, hi, c) => lo > hi ? [c, c] : [lo, hi]; return [par(16 + w - m, PLANO.w - 16 - w + m, x), par(G.b.arriba + h - m, 576 - h + m, y)]; }
function acerca(x, y, z = Math.max(zum.meta, deCerca())) { if (!conZum()) return; const [a, b] = topes(z); zum.meta = z; zx.meta = limita(x, ...a); zy.meta = limita(y, ...b); alejable(); M.pide(); }
function aleja() { zum.meta = 1; [zx.meta, zy.meta] = medio(); alejable(); M.pide(); }
function alejable() { if (!ui) return; ui.plano.hidden = !conZum() || S.vista; ui.plano.classList.toggle('cerca', zum.meta > 1); ui.lejos.inert = zum.meta <= 1; }
function acomoda(nuevo) { if (nuevo || !conZum() || zum.meta <= 1) { zum.fija(1); const [x, y] = medio(); zx.fija(x); zy.fija(y); } else { const z = limita(zum.meta, 1, masCerca()), [a, b] = topes(z); zum.fija(z); zx.fija(limita(zx.meta, ...a)); zy.fija(limita(zy.meta, ...b)); } alejable(); }
const abierto = () => { const { b, h } = G; if (!h || zum.v === 1) return b; const s = b.s * zum.v; return { s, x: h.x - zx.v * s, y: h.y - zy.v * s, arriba: b.arriba }; };
const plano = (e = K) => { const { a } = G, b = abierto(); return { s: mete(a.s, b.s, e), x: mete(a.x, b.x, e), y: mete(a.y, b.y, e), arriba: mete(a.arriba, b.arriba, e) }; };
const boca = () => ({ x: mete(G.boca.x, 0, K), y: G.boca.y, w: mete(G.boca.w, M.ancho, K), h: mete(G.boca.h, Math.max(M.alto, M.altoLienzo), K) });

/* ---------- la cámara sentada en la butaca ---------- */
let cam = null;
function camara() {
  const [x, y, z] = ojo.map(r => r.v), dx = -x, dy = SALA.alto * .36 - y, dz = z + SALA.fondo / 2, a = Math.atan2(dx, dz) + mira.v, p = Math.atan2(dy, Math.hypot(dx, dz)), sa = Math.sin(a), ca = Math.cos(a), sp = Math.sin(p), cp = Math.cos(p);
  cam = { x, y, z, d: [ca, 0, sa], a: [-sa * sp, cp, ca * sp], f: [sa * cp, sp, -ca * cp] };
}
const desde = (x, y, z) => { x -= cam.x; y -= cam.y; z -= cam.z; const { d, a, f } = cam; return [x * d[0] + z * d[2], x * a[0] + y * a[1] + z * a[2], x * f[0] + y * f[1] + z * f[2]]; };
/* Un plano del escenario: en el plano está acostado y al mirar desde la butaca se levanta. Lo que queda detrás de la cámara se recorta. */
const CERCA = .3;
function cara(c, pts, P, e, sitio) {
  const q = pts.map(p => { const [a, b, f] = desde(...p), [x, y] = sitio ? sitio(p) : [CX + p[0] / (SALA.ancho / 2) * EW / 2, EY + p[2] / SALA.fondo * (EY - P.arriba)]; return [a, b, f, P.x + x * P.s, P.y + y * P.s]; }), r = [];
  for (let i = 0; i < q.length; i++) { const u = q[i], v = q[(i + 1) % q.length]; if (u[2] >= CERCA || e <= 0) r.push(u); if (e > 0 && (u[2] >= CERCA) !== (v[2] >= CERCA)) { const k = (CERCA - u[2]) / (v[2] - u[2]); r.push(u.map((w, j) => mete(w, v[j], k))); } }
  r.forEach((v, i) => { const x = e > 0 ? mete(v[3], limita(G.v.x + G.v.F * v[0] / v[2], -9e3, 9e3), e) : v[3], y = e > 0 ? mete(v[4], limita(G.v.y - G.v.F * v[1] / v[2], -9e3, 9e3), e) : v[4]; c[i ? 'lineTo' : 'moveTo'](x, y); }); if (r.length) c.closePath();
}

/* ---------- lo que pasa ---------- */
const nombre = i => { const b = BUTACAS[i], s = t('divine.demo.butaca', { f: b.fila, n: b.num }); return b.lado ? `${s}, ${t(b.lado < 0 ? 'divine.demo.izq' : 'divine.demo.der')}` : s; };
function di(clave, i = -1) { // la frase se vuelve a armar si cambia el idioma
  S.dicho = [clave, i]; S.lengua = idioma(); if (i < 0) { dice('divine', `e.${clave}`, { n: clave === 'fin' ? n - S.cuenta : S.cuenta }); return; }
  const b = nombre(i), v = BUTACAS[i]; dice('divine', `e.${clave}`, { b: clave !== 'elige' && S.lengua === 'es' ? b[0].toLowerCase() + b.slice(1) : b, z: t(`divine.zonas.${v.zona}`), p: plata(precio(v)) });
}
function vende(g) { g.forEach(i => { if (i === S.sel || i === S.mia || vendida[i]) return; vendida[i] = 1; brilla[i] = .34; S.cuenta++; }); }
function vacia() { [sale1, vendida, apaga, brilla, crece].forEach(v => v.fill(0)); S.van = S.cuenta = 0; }
/* La sala en 3D: se pide recién al querer mirar desde la butaca */
function pide3d() {
  const v = document.querySelector('#ventana-dentro'); if (!v || M.abierta !== 'divine') return;
  sala3d.pide({ donde: v, etiqueta: t('divine.demo.ver'), butacas: BUTACAS, sala: SALA, butaca: () => S.sel, quieto, teclas: document.querySelector('#ventana'), avisa: () => { actualizaCarga3d(); M.pide(); } }); mideAbierto(); actualizaCarga3d();
}
function actualizaCarga3d(p = sala3d.progreso()) {
  if (!ui?.carga) return;
  const muestra = M.abierta === 'divine' && S.vista && !sala3d.lista();
  ui.carga.hidden = !muestra;
  if (!muestra) return;
  ui.carga.style.setProperty('--dv-p', limita(p).toFixed(4));
  ui.cargaPct.textContent = `${Math.round(limita(p) * 100)} %`;
}
const pon3d = () => { sala3d.muestra(llega.v * suave(tramo(.26, .88, enVista()))); if (ui?.carga && ui.carga.hidden !== !(M.abierta === 'divine' && S.vista && !sala3d.lista())) actualizaCarga3d(); };
function elige(i) { if (vendida[i]) { S.habla = true; di('ocupada', i); return; } S.sel = i; S.habla = true; di('elige', i); asienta(i); sienta(); panel(); M.pide(); }
function asienta(i) { if (quieto()) return; queda = QUEDA; cae[i] = PESO; hundidas = 1; } // baja con el peso y vuelve con un rebote corto
function sienta() { // la cámara va a la butaca elegida; si todavía se ve el plano, ya está ahí
  if (S.sel < 0) return; const p = BUTACAS[S.sel].p, a = [p[0], p[1] + SALA.ojos, p[2]]; ojo.forEach((r, j) => { r.meta = a[j]; if (vista.v < .02 || quieto()) r.fija(a[j]); });
  sala3d.sienta(S.sel, vista.v < .3);
}
const mejor = z => { let m = -1, d = 1e9; BUTACAS.forEach((b, i) => { if (!libre(i) || (z && b.zona !== z)) return; const e = Math.abs(b.p[0]) + Math.abs(b.p[2] - (z ? 0 : 11)) * .5; if (e < d) { d = e; m = i; } }); return m; };
function pasa(d) { let i = S.sel < 0 ? (d > 0 ? -1 : n) : S.sel; for (let j = 0; j < n; j++) { i = (i + d + n) % n; if (libre(i)) { elige(i); if (zum.meta > 1) acerca(BUTACAS[i].x, BUTACAS[i].y); return; } } }
function suelta(clave = 'suelta') { const i = S.mia; if (i < 0) return; S.mia = -1; clearTimeout(S.reloj); di(clave, i); panel(); M.pide(); }
function bloquea() { if (S.sel < 0) elige(mejor()); if (S.sel < 0) return; clearTimeout(S.reloj); S.mia = S.sel; S.vence = performance.now() + PLAZO * 1000; S.habla = true; di('bloquea', S.mia); panel(); corre(); if (ui) { const p = ui.panel, v = ui.plazo.offsetTop + ui.plazo.offsetHeight + 12 - p.clientHeight; if (v > p.scrollTop) p.scrollTop = v; } M.pide(); }
function corre() { // el reloj no gasta cuadros: se despierta una vez por segundo
  if (S.mia < 0) return; const q = Math.max(0, S.vence - performance.now()), s = Math.ceil(q / 1000); if (!q) { suelta('vence'); return; }
  if (ui) { ui.reloj.textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; ui.barra.style.transform = `scaleX(${(Math.max(0, s - 1) / PLAZO).toFixed(4)})`; }
  S.reloj = setTimeout(corre, q % 1000 + 12);
}
function mirar(si) { if (si && S.sel < 0) elige(mejor()); S.vista = si; vista.meta = si ? 1 : 0; if (si) pide3d(); if (si && vista.v < .02) mira.fija(0); else mira.meta = 0; if (quieto()) vista.fija(vista.meta); sienta(); panel(); alejable(); M.pide(); }

/* Dónde alumbra el seguidor. Parte de lo que se ve: si la mano se va o vuelve a medio apagar, no salta */
function sigueMano(dt) {
  const q = quieto(), P = plano(), sube = mano.f > .004 && mano.f >= manoAntes - 1e-4, x = mano.x, y = mano.y + mano.dy, hay = !q && sube && cortina.v > .5 && enSala(x, y); manoAntes = mano.f; if (q) { foco.fija(0); queda = 0; return LUZ.a = 0, false; }
  const r = Math.max(M.celular ? 60 : 56, 62 * P.s); LUZ.rx = r * 1.12; LUZ.ry = r * .92; let vivo = false;
  if (queda > 0) { queda -= dt; vivo = true; const b = BUTACAS[S.sel]; if (!b || (hay && Math.hypot(x - P.x - b.x * P.s, y - P.y - b.y * P.s) > r * 1.6)) queda = 0; } // si la mano ya se fue a otro lado, no la hace esperar
  const b = queda > 0 ? BUTACAS[S.sel] : null; if (b || hay) { const X = b ? P.x + b.x * P.s : x, Y = b ? P.y + b.y * P.s : y; if (foco.v < .02) { fx.fija(X); fy.fija(Y); } else { fx.meta = X; fy.meta = Y; } }
  foco.meta = b || hay ? 1 : 0; foco.w = 2 * Math.PI / (foco.meta ? .2 : .55); for (const [v, fino] of [[foco, .004], [fx, .05], [fy, .05]]) if (v.paso(dt, fino)) vivo = true;
  LUZ.x = fx.v; LUZ.y = fy.v; LUZ.a = foco.v * luz.v * mano.calma * (1 - tramo(0, .3, enVista())); return vivo;
}
const enSala = (x, y) => K > .5 ? x < G.h.x + G.h.w / 2 && y > G.h.y - G.h.h / 2 && y < G.h.y + G.h.h / 2 : escena.dentro(x, y) && x <= M.ancho; // no sobre el panel ni sobre el texto
/* La tela: cuánto corre la mano cada pedazo de pliegue, en px. La empuja hacia donde va, y un apretón la mece hacia afuera desde ese lugar */
const suelta1 = () => 1 - tramo(.75, .97, cortina.v), mecida = () => mano.calma > 0 && cortina.v < .97 && (mano.f > .004 || mano.ondas.length > 0);
function mece(x, y) { const c = roza(x, y, 170), g = golpe(x, y, 90, 520); if (!c && !g) return 0; const lado = limita((x - mano.x) / 60, -1, 1); return limita(c * (limita(mano.vx / 90, -7, 7) + lado * 4 * mano.aprieta) + g * 8 * lado, -8, 8); }

const escena = {
  id: 'divine', n, contada: false, reacciona: true, nombre: () => t('divine.nombre'),
  mide() {
    const m = this.marco, cel = M.celular, s = document.querySelector('#divine'), x = cel ? 0 : m.x - 32, fin = cel ? m.y + m.h + 8 : Math.max(M.alto, s.offsetHeight);
    const pliegue = cel ? 26 : 56, aire = cel ? 8 : 24; // lo que ocupa cada lado de la cortina recogida
    G = { boca: { x, y: 0, w: M.ancho - x, h: fin }, pliegue, a: encaja(x + pliegue + aire, m.y + (cel ? 12 : 8), M.ancho - x - 2 * (pliegue + aire), m.h - (cel ? 20 : 24)) };
    telon = tira = null; mideAbierto(); K = limita(M.k.v); tonos(); camara(); if (S.dicho && S.lengua !== idioma()) di(...S.dicho); panel();
  },
  arranca() { // si ya se vio, la cortina se cierra desde donde esté y todo parte de nuevo detrás de ella
    this.contada = true; S.habla = false; S.sel = S.sobre = -1; suelta(); S.t = 0; di('cerrada'); panel();
    if (cortina.v > .02) { S.fase = 'cierra'; [cortina, cola].forEach(r => { r.w = 2 * Math.PI / .95; r.meta = 0; }); luz.meta = 0; } else { vacia(); luz.fija(0); S.fase = 'corre'; }
  },
  final() {
    S.fase = 'fin'; cortina.fija(1); cola.fija(1); luz.fija(1); vacia(); sale1.fill(1); VENTAS.forEach(vende); brilla.fill(0); vendida.forEach((v, i) => { apaga[i] = v; });
    if (S.sel < 0 || !M.abierta) { S.sel = -1; di('fin'); } panel();
  },
  avanza(dt, k) {
    K = k; let vivo = false; const q = quieto(), va = (r, fino) => { if (q) { r.fija(r.meta); return; } if (r.paso(dt, fino)) vivo = true; };
    if (S.fase === 'cierra') { vivo = true; if (cortina.v < .012) { vacia(); luz.fija(0); cortina.fija(0); cola.fija(0); S.fase = 'corre'; S.t = .3; } }
    if (S.fase === 'corre') {
      vivo = true; const a = S.t, b = S.t += dt, cruza = v => a < v && b >= v;
      if (b > .7 && cortina.meta < 1) { cortina.w = 2 * Math.PI / 1.7; cola.w = 2 * Math.PI / 2; cortina.meta = 1; } if (b > .85) cola.meta = 1;
      if (b > 1.6) luz.meta = 1; if (cruza(1.9) && !S.habla) di('abre');
      if (b > 3.4) { const van = Math.round(VENTAS.length * mete(tramo(3.4, 7.6, b), suave(tramo(3.4, 7.6, b)), .6)); while (S.van < van) vende(VENTAS[S.van++]); if ((S.tDice += dt) > .3 && S.cuenta && !S.habla) { S.tDice = 0; di('vende'); } }
      if (b > 8.2) { S.fase = 'fin'; if (!S.habla) di('fin'); }
    }
    [cortina, cola, luz].forEach(r => va(r, .002)); llega.meta = sala3d.lista() ? 1 : 0; if (!sala3d.lista()) llega.fija(0); [vista, mira, llega, zum, ...ojo].forEach(r => va(r)); va(zx, .02); va(zy, .02); if (sigueMano(dt)) vivo = true; pon3d(); const tl = S.fase === 'corre' ? S.t : S.fase === 'fin' ? 99 : 0, ir = q ? 1 : 1 - Math.exp(-dt * 15), roce = .5 / (M.celular ? 1.3 : .75);
    if (hundidas) { hundidas = 0; const z = .5, wd = PESO * Math.sqrt(1 - z * z), e = Math.exp(-z * PESO * dt), co = Math.cos(wd * dt), se = Math.sin(wd * dt); for (let i = 0; i < n; i++) { const d = hunde[i], v = cae[i]; if (!d && !v) continue; if (q || (Math.abs(d) < .004 && Math.abs(v) < .004 * PESO)) { hunde[i] = cae[i] = 0; continue; } const b = (v + z * PESO * d) / wd; hunde[i] = e * (d * co + b * se); cae[i] = e * (v * co - (z * PESO * b + wd * d) * se); hundidas = 1; } if (hundidas) vivo = true; }
    for (let i = 0; i < n; i++) {
      if (sale1[i] < 1 && tl > 1.9 + BUTACAS[i].p[2] / FONDO * 1.1) { sale1[i] = q ? 1 : Math.min(1, sale1[i] + dt / .32); vivo = true; }
      if (brilla[i] > 0) { brilla[i] = Math.max(0, brilla[i] - dt); vivo = true; }
      const m = i === S.sel ? 1 : i === S.mia ? .8 : brilla[i] > 0 ? .5 : i === S.sobre ? vendida[i] ? 0 : roce : 0, o = vendida[i] && !brilla[i] ? 1 : 0;
      if (crece[i] !== m) { crece[i] = Math.abs(crece[i] - m) < .004 ? m : mete(crece[i], m, ir); vivo = true; } if (apaga[i] !== o) { apaga[i] = Math.abs(apaga[i] - o) < .004 ? o : mete(apaga[i], o, ir * .7); vivo = true; }
    }
    if (enVista() > 0) camara(); return vivo;
  },
  puntos(b, fin) {
    const P = plano(fin ? 0 : K), e = fin ? 0 : enVista(), grande = mete(M.celular ? 1.3 : .75, .25, acercado()), L = fin ? 0 : LUZ.a, baja = 7 * P.s;
    for (let i = 0; i < n; i++) {
      const q = BUTACAS[i], o = fin ? +VENDIDAS.has(i) : apaga[i], r = 7 * P.s * (fin ? 1 : sale(sale1[i])) * mete(1, .62, o) * (1 + (fin ? 0 : crece[i]) * grande); b.x[i] = P.x + q.x * P.s; b.y[i] = P.y + q.y * P.s; b.r[i] = r; b.a[i] = mete(1, .5, o); b.c[i] = !fin && (i === S.sel || i === S.mia || brilla[i] > 0) ? 1 : 0;
      if (hundidas && !fin) b.y[i] += hunde[i] * baja;
      if (L > 0) { const u = (b.x[i] - LUZ.x) / LUZ.rx, v = (b.y[i] - LUZ.y) / LUZ.ry, en = 1 - tramo(.72, 1.08, u * u + v * v), c = 1 - limita(crece[i] * 2); b.r[i] *= 1 + .2 * L * en * c; if (!C.h) b.a[i] *= 1 - .2 * L * (1 - en) * c; }
      if (e <= 0) continue; // desde la butaca, cada punto se vuelve el respaldo de su asiento
      const [a, h, f] = desde(q.p[0], q.p[1] + .66, q.p[2]), g = Math.max(f, CERCA), z = G.v.F / g, ei = suave(limita(e * 1.3 - .3 * (q.p[2] / FONDO)));
      const x = limita(G.v.x + a * z, -3e3, M.ancho + 3e3), y = f < CERCA ? M.alto + .4 * z + 60 : limita(G.v.y - h * z + tramo(1, .55, f) ** 2 * M.alto, -3e3, M.alto + 3e3); // lo que queda atrás sale por abajo
      caja.x[i] = b.x[i] = mete(b.x[i], x, ei); caja.y[i] = b.y[i] = mete(b.y[i], y, ei); caja.w[i] = mete(2 * r, .5 * z, ei); caja.h[i] = mete(2 * r, .72 * z, ei); caja.r[i] = mete(r, .13 * z, ei); b.a[i] = b.r[i] = 0;
    }
  },

  /* ---------- la cortina: 26 pliegues que se aprietan contra el borde que tira de ellos ---------- */
  pliegues() {
    const B = boca(), e = enVista(), borde = mete(G.pliegue, M.celular ? 14 : 44, K), medio = B.w / 2, paso = medio / MITAD, min = borde / MITAD, fuera = (borde + 8) * Math.max(e, acercado()), r = [], mano1 = mecida() ? suelta1() : 0, J = mano1 > 0 ? 18 : 5; // con la mano encima, más puntos por pliegue: la tela se curva y no se quiebra // de cerca, la cortina deja libre el ancho
    for (const lado of [-1, 1]) for (let i = 0; i <= MITAD; i++) {
      const en = o => { const punta = mete(medio, borde, o), junto = punta - (MITAD - i) * min, suelto = i * paso, d = paso * 1.5, q = Math.max(0, d - Math.abs(junto - suelto)) / d; return mete(Math.min(junto, suelto) - q * q * d / 4, junto, tramo(.7, 1, o)) * (i ? 1 : 0) * (o > 0 ? 1 : 0) + (o > 0 ? 0 : suelto); }, arriba = en(cortina.v), abajo = en(cola.v), p = [];
      for (let j = 0; j <= J; j++) { const v = j / J, x = Math.max(0, mete(arriba, abajo, v * v)) - fuera, X = lado < 0 ? B.x + x : B.x + B.w - x, Y = B.y + B.h * v; p.push(mano1 > 0 && i ? X + mece(X, Y) * mano1 * (.3 + .7 * v) : X, Y); } r.push(p);
    }
    return r;
  },
  /* El filo de cada pliegue, con su tela: en camino la tela crece desde ahí */
  lineas() {
    const T = tonos(), g = (M.celular ? 1 : 1.5) * mete(1, .5, limita(cortina.v)), L = this.pliegues(), tela = this.bandas().map(([w, v]) => [v, T.tela[w]]), r = [];
    for (let l = 0; l < 2; l++) for (let i = 1; i <= MITAD; i++) { const p = L[l * (MITAD + 1) + i - 1], q = L[l * (MITAD + 1) + i]; let w = 0; for (let z = 0; z < p.length; z += 2) w += Math.abs(q[z] - p[z]) * 2 / p.length; r.push({ p: p.map((v, z) => (v + q[z]) / 2), g, c: T.filo, a: 1, tela: { w, t: tela, liso: w < 4 ? T.tela[1] : null } }); /* liso: tan apretada que lejos de su lugar basta un tono */ }
    return r;
  },
  piezas() {
    const T = tonos(), B = boca(), i = S.sel >= 0 ? S.sel : BUENA, x = this.b.x[i], y = this.b.y[i], q = this.b.r[i]; return [{ id: 'boca', ...B, r: 0, f: mezcla(T.tela[1], T.sala, suave(limita(cortina.v))), b: null, g: 0, a: 1 }, { id: 'butaca', x: x - q, y: y - q, w: 2 * q, h: 2 * q, r: q, f: S.sel >= 0 ? T.toque : T.tinta, b: null, g: 0, a: 1 }];
  },
  suelo(c, a, P, f, g1 = 1) { // las tablas y la luz en perspectiva (respaldo si la foto aún carga)
    const T = C, A = SALA.ancho / 2, F = -SALA.fondo, pinta = (color, caras, op) => { c.fillStyle = color; c.globalAlpha = op; c.beginPath(); caras.forEach(p => cara(c, p, P, f)); c.fill(); };
    pinta(this.tabla(f), [[[-A, 0, 0], [A, 0, 0], [A, 0, F], [-A, 0, F]]], a);
    c.strokeStyle = mezcla(this.tabla(f), T.sala, .4); c.lineWidth = g1; c.globalAlpha = a; c.beginPath(); for (let i = 1; i < 14; i++) cara(c, [[-A + i, 0, 0], [-A + i, 0, F]], P, f); c.stroke();
    if (!T.h && luz.v > 0) {
      const nR = 24;
      for (let i = 0; i < nR; i++) { const u = i / (nR - 1), r = mete(6.2, 1.4, u), p = []; for (let j = 0; j < 32; j++) { const g = j / 32 * 6.2832; p.push([Math.cos(g) * r, .01, F * .48 + Math.sin(g) * r * .62]); } pinta(mezcla(T.tinta, T.toque, .2), [p], a * .038 * luz.v); }
    }
  },
  tabla(e) { return mezcla(C.sala, C.tinta, mete(.1, mete(.6, .4, e), luz.v)); },
  /* Planta arquitectónica del escenario visto desde arriba: entablado, telón de foro, patas, varas de luz, embocadura, proscenio curvo, candilejas y foco suave */
  plantaEscenario(g, q, k, prende) {
    const T = C, D = M.dpr || 1, ox = EMBO * q, w = EW * q, h = (EY - k.arriba) * q, prosc = 6.5 * q, cx = ox + w / 2;
    const trazaSilueta = () => { g.beginPath(); g.moveTo(ox, 0); g.lineTo(ox + w, 0); g.lineTo(ox + w, h); g.quadraticCurveTo(cx, h + prosc * 1.9, ox, h); g.closePath(); };
    const piso = T.h ? mezcla(T.sala, T.tinta, prende ? .18 : .08) : prende ? mezcla(mezcla(T.sala, T.tinta, .44), T.oro, .18) : mezcla(T.sala, T.tinta, .11);
    const tonoTabla = T.h ? mezcla(T.sala, T.tinta, .42) : mezcla(piso, T.sala, .36);

    g.save();
    trazaSilueta(); g.fillStyle = piso; g.fill();
    g.clip();

    /* Entablado: 26 duelas longitudinales con ligera variación y juntas escalonadas */
    const nTablas = 26, dw = w / nTablas;
    for (let i = 0; i < nTablas; i++) {
      if (i & 1) { g.fillStyle = T.h ? T.sala : mezcla(piso, T.sala, .12); g.globalAlpha = T.h ? .15 : .35; g.fillRect(ox + i * dw, 0, dw, h + prosc); }
    }
    g.globalAlpha = T.h ? .5 : .55; g.strokeStyle = tonoTabla; g.lineWidth = Math.max(.7, .75 * D);
    g.beginPath();
    for (let i = 1; i < nTablas; i++) { const tx = ox + i * dw; g.moveTo(tx, 0); g.lineTo(tx, h + prosc); }
    for (let i = 0; i < nTablas; i++) { // juntas transversales escalonadas entre duelas
      const tx = ox + i * dw, yj = ((i * 37 % 10) / 10 * .72 + .14) * h;
      g.moveTo(tx, yj); g.lineTo(tx + dw, yj);
    }
    g.stroke();

    /* Profundidad hacia hombros y foro + foco cenital elíptico continuo (sin escalones) */
    if (!T.h) {
      g.globalAlpha = 1;
      const sombI = g.createLinearGradient(ox, 0, ox + w * .22, 0); sombI.addColorStop(0, T.sala); sombI.addColorStop(1, 'transparent');
      g.fillStyle = sombI; g.globalAlpha = .58; g.fillRect(ox, 0, w * .24, h + prosc);
      const sombD = g.createLinearGradient(ox + w, 0, ox + w * .78, 0); sombD.addColorStop(0, T.sala); sombD.addColorStop(1, 'transparent');
      g.fillStyle = sombD; g.fillRect(ox + w * .76, 0, w * .24, h + prosc);
      const sombF = g.createLinearGradient(0, 0, 0, h * .34); sombF.addColorStop(0, T.sala); sombF.addColorStop(1, 'transparent');
      g.fillStyle = sombF; g.globalAlpha = .48; g.fillRect(ox, 0, w, h * .36);
      if (prende > 0) {
        const luzCol = mezcla(T.tinta, T.toque, .22), rgb = [1, 3, 5].map(i => parseInt(luzCol.slice(i, i + 2), 16)).join(',');
        const rx = w * .44, fy = h * .55;
        g.save(); g.translate(cx, fy); g.scale(1, Math.min(.7, (h * .66) / rx));
        const rad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        rad.addColorStop(0, `rgba(${rgb},.58)`); rad.addColorStop(.24, `rgba(${rgb},.44)`); rad.addColorStop(.48, `rgba(${rgb},.24)`); rad.addColorStop(.72, `rgba(${rgb},.09)`); rad.addColorStop(.9, `rgba(${rgb},.02)`); rad.addColorStop(1, `rgba(${rgb},0)`);
        g.globalAlpha = prende; g.fillStyle = rad; g.beginPath(); g.arc(0, 0, rx, 0, 6.2832); g.fill();
        const nuc = g.createRadialGradient(0, 0, 0, 0, 0, rx * .46);
        nuc.addColorStop(0, `rgba(${rgb},.28)`); nuc.addColorStop(.6, `rgba(${rgb},.08)`); nuc.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = nuc; g.beginPath(); g.arc(0, 0, rx * .46, 0, 6.2832); g.fill();
        g.restore();
      }
    }

    /* Telón de fondo (foro) plegado arriba */
    const foroH = Math.max(3 * D, Math.min(9 * q, h * .14));
    g.globalAlpha = 1; g.fillStyle = T.h ? T.tinta : T.fondoTela[0]; g.fillRect(ox, 0, w, foroH);
    if (!T.h) {
      g.strokeStyle = T.fondoTela[2]; g.lineWidth = Math.max(.8, .9 * D); g.beginPath();
      const ondas = 28; for (let i = 0; i <= ondas; i++) { const x = ox + i * w / ondas, y = foroH + Math.sin(i * Math.PI) * 1.4 * q; g[i ? 'lineTo' : 'moveTo'](x, y); }
      g.stroke();
    }

    /* Patas laterales (3 pares de bastidores/piernas de telón que marcan las entradas de cajas) */
    const patas = [[.27, .135], [.52, .105], [.76, .078]];
    const gp = Math.max(2.6 * D, 3.8 * q);
    for (const [ry, rw] of patas) {
      const py = h * ry, pw = w * rw;
      for (const s of [-1, 1]) {
        const px0 = s < 0 ? ox : ox + w - pw;
        if (!T.h) { g.fillStyle = NEGRO; g.globalAlpha = .3; g.fillRect(px0, py - gp * .85, pw, gp * .85); }
        g.globalAlpha = 1; g.fillStyle = T.h ? T.tinta : T.tela[1]; g.fillRect(px0, py - gp / 2, pw, gp);
        g.strokeStyle = T.h ? T.fondo : T.filo; g.lineWidth = Math.max(.7, .8 * D); g.strokeRect(px0 + .5, py - gp / 2 + .5, pw - 1, gp - 1);
      }
    }

    /* Dos varas de luz transversales (dejando libre el centro donde va el rótulo "Escenario") */
    const varas = h > 44 * q ? [.18, .84] : [.82];
    for (const rv of varas) {
      const vy = h * rv, x0 = ox + w * .15, x1 = ox + w * .85;
      g.globalAlpha = T.h ? .75 : .65; g.strokeStyle = T.h ? T.tinta : mezcla(T.sala, T.tinta, .36); g.lineWidth = Math.max(1, 1.3 * D);
      g.beginPath(); g.moveTo(x0, vy); g.lineTo(x1, vy); g.stroke();
      const focos = 5;
      for (let i = 0; i < focos; i++) {
        const fx = mete(x0 + w * .08, x1 - w * .08, i / (focos - 1)), rF = Math.max(1.6 * D, 2.2 * q);
        g.globalAlpha = 1; g.fillStyle = T.h ? T.tinta : mezcla(T.sala, NEGRO, .35);
        g.beginPath(); g.roundRect(fx - rF * 1.15, vy - rF * .85, rF * 2.3, rF * 1.7, rF * .5); g.fill();
        if (prende > 0) {
          g.fillStyle = T.h ? T.fondo : mezcla(T.tinta, T.toque, .45); g.globalAlpha = prende * .95;
          g.beginPath(); g.arc(fx, vy + (rv < .5 ? rF * .4 : -rF * .4), rF * .48, 0, 6.2832); g.fill();
        }
      }
    }

    /* Telón de boca recogido a los lados de la embocadura + línea sutil de bambalina */
    const tbW = w * .085, tbY = h - 2.6 * q;
    g.globalAlpha = T.h ? .55 : .32; g.strokeStyle = T.h ? T.tinta : T.filo; g.lineWidth = Math.max(.7, .8 * D);
    g.setLineDash([4 * D, 4 * D]); g.beginPath(); g.moveTo(ox + tbW, tbY); g.lineTo(ox + w - tbW, tbY); g.stroke(); g.setLineDash([]);
    g.globalAlpha = 1;
    for (const s of [-1, 1]) {
      const bx0 = s < 0 ? ox : ox + w - tbW;
      g.fillStyle = T.h ? T.tinta : T.tela[2]; g.beginPath(); g.roundRect(bx0, tbY - 3.2 * q, tbW, 5.4 * q, 2.2 * q); g.fill();
      if (!T.h) { g.strokeStyle = T.filo; g.lineWidth = Math.max(.7, .8 * D); g.stroke(); }
    }

    /* Candilejas empotradas a lo largo del borde curvo del proscenio */
    const nCand = 9;
    for (let i = 0; i < nCand; i++) {
      const u = (i + 1) / (nCand + 1), xC = ox + w * u, yC = h + prosc * 4 * u * (1 - u) * .95 - 3 * q;
      const rC = Math.max(1.3 * D, 1.8 * q);
      g.globalAlpha = .85; g.fillStyle = T.h ? T.tinta : mezcla(T.sala, NEGRO, .4); g.beginPath(); g.arc(xC, yC, rC * 1.2, 0, 6.2832); g.fill();
      if (prende > 0) {
        g.globalAlpha = prende; g.fillStyle = T.h ? T.fondo : mezcla(T.tinta, T.toque, .55); g.beginPath(); g.arc(xC, yC, rC * .65, 0, 6.2832); g.fill();
      }
    }
    g.restore();

    /* Canto dorado del proscenio curvo y borde lateral de la caja */
    g.globalAlpha = 1; g.strokeStyle = T.h ? T.tinta : mezcla(T.sala, T.oro, prende ? 1 : .42); g.lineWidth = Math.max(2 * D, 2.8 * q);
    g.beginPath(); g.moveTo(ox, h); g.quadraticCurveTo(cx, h + prosc * 1.9, ox + w, h); g.stroke();

    /* Pilares arquitectónicos de la embocadura a izquierda y derecha */
    const pilW = 11 * q, pilH = Math.min(18 * q, h * .42), pilY = h - pilH + 2 * q;
    for (const px of [ox - pilW + 2 * q, ox + w - 2 * q]) {
      g.fillStyle = T.h ? T.tinta : T.muro; g.beginPath(); g.roundRect(px, pilY, pilW, pilH, 2 * q); g.fill();
      g.strokeStyle = T.h ? T.fondo : mezcla(T.sala, T.oro, prende ? .9 : .4); g.lineWidth = Math.max(1, 1.4 * D); g.stroke();
    }
  },
  /* En camino, el escenario va dentro de la boca: su luz se prende cuando la boca ya se abrió y se apaga antes de que se vaya */
  entre(c, q, cajas) {
    if (!G || cortina.v < .001) return; const a = 1 - suave(tramo(.04, .42, q)), B = boca(), o = cajas[0], P = plano(); tonos(); if (a <= 0 || o.w < 1) return;
    c.beginPath(); c.rect(o.x, o.y, o.w, o.h); c.clip(); c.translate(o.x, o.y); c.scale(o.w / B.w, o.h / B.h); c.translate(-B.x, -B.y);
    this.tablas(c, a, P); this.alumbra(c, a, P, 0, 1 - tramo(0, .2, q));
  },
  /* El escenario a oscuras y con la luz prendida, dibujados una vez: prenderla es mostrar el segundo sobre el primero */
  tablas(c, a, P) { const fino = K === 1 && zum.v > 1.2 && zum.v === zum.meta ? zum.v : 1, pone = (v, op) => { c.globalAlpha = a * op; c.drawImage(this.tablado(v, fino), P.x + (EX - EMBO) * P.s, P.y + P.arriba * P.s, (EW + 2 * EMBO) * P.s, (EY + PROSC - P.arriba) * P.s); }; if (luz.v < 1) pone(0, 1); if (luz.v > 0) pone(1, luz.v); },
  tablado(prende, z = 1) { // z: con el plano de cerca y ya quieto, se dibuja de nuevo a ese tamaño para que quede nítido
    const k = K > 0 ? G.b : G.a, D = M.dpr || 1, clave = `${K > 0} ${tonos().clave} ${z}`; if (tarima?.clave !== clave) tarima = { clave }; if (tarima[prende]) return tarima[prende];
    const e = document.createElement('canvas'), g = e.getContext('2d'), q = Math.min(k.s * z * D, 3600 / (EW + 2 * EMBO)); e.width = Math.round((EW + 2 * EMBO) * q); e.height = Math.round((EY + PROSC - k.arriba) * q); this.plantaEscenario(g, q, k, prende); return tarima[prende] = e;
  },
  bandas: () => M.celular ? [[0, 1], [1, .75], [3, .25]] : [[0, 1], [1, 5 / 6], [2, .5], [3, 1 / 6]], // de cada pliegue, de la sombra a la luz: el tono y qué parte del ancho toma, al centro
  tela(c, a, e) {
    if (cortina.v === 1 && cola.v === 1) { // ya recogida son franjas rectas: basta una imagen de un pixel de alto, estirada
      const B = boca(), borde = mete(G.pliegue, M.celular ? 14 : 44, K), W = this.bandas(); if (!tira) { tira = document.createElement('canvas'); tira.width = MITAD * 24; tira.height = 1; const g = tira.getContext('2d'); for (let i = 0; i < MITAD; i++) for (const [w, v] of W) { g.fillStyle = C.tela[w]; g.fillRect((i + (1 - v) / 2) * 24, 0, v * 24, 1); } }
      const x = (borde + 8) * Math.max(e, acercado()); c.globalAlpha = a; c.drawImage(tira, B.x - x, B.y, borde, B.h); c.save(); c.translate(B.x + B.w + x, B.y); c.scale(-1, 1); c.drawImage(tira, 0, 0, borde, B.h); c.restore(); return;
    }
    const L = this.pliegues(), T = tonos(); c.globalAlpha = a;
    for (const [w, ancho] of this.bandas()) { c.fillStyle = T.tela[w]; const u = (1 - ancho) / 2, v = 1 - u, junta = ancho === 1 ? .4 : 0; c.beginPath(); for (let l = 0; l < 2; l++) for (let i = 0; i < MITAD; i++) { const p = L[l * (MITAD + 1) + i], q = L[l * (MITAD + 1) + i + 1]; const s = p.length; for (let z = 0; z < s; z += 2) c[z ? 'lineTo' : 'moveTo'](mete(p[z], q[z], u) , p[z + 1]); for (let z = s - 2; z >= 0; z -= 2) c.lineTo(mete(p[z], q[z], v) + (l ? -junta : junta), p[z + 1]); c.closePath(); } c.fill(); }
  },

  /* Mientras el fondo no cambia (cortina quieta, luz fija) se copia de una imagen ya hecha: en la venta solo se mueven los puntos */
  debajo(c, a, viaja) {
    if (!G || viaja) return; const fijo = v => v === 0 || v === 1, B = G.boca, D = M.dpr || 1;
    if (K > 0 || vista.v > 0 || !fijo(cortina.v) || cola.v !== cortina.v || !fijo(luz.v) || (cortina.v < 1 && mecida())) { this.fondo(c, a); return; }
    const clave = [tonos().clave, cortina.v, luz.v, D].join(); if (telon?.clave !== clave) { const e = document.createElement('canvas'), g = e.getContext('2d', { alpha: false }), x = Math.floor(B.x * D); e.width = Math.ceil((B.x + B.w) * D) - x; e.height = Math.ceil(B.h * D); g.fillStyle = C.fondo; g.fillRect(0, 0, e.width, e.height); g.setTransform(D, 0, 0, D, -x, 0); this.fondo(g, 1); telon = { clave, e, x }; }
    c.globalAlpha = a; c.drawImage(telon.e, telon.x / D, 0, telon.e.width / D, telon.e.height / D);
    if (LUZ.a > 0) { c.save(); c.beginPath(); c.rect(B.x + G.pliegue, B.y, B.w - 2 * G.pliegue, B.h); c.clip(); this.seguidor(c, a); c.restore(); }
  },
  /* El círculo del seguidor en el piso: un tono parejo y de borde limpio */
  seguidor(c, a) { if (LUZ.a <= 0 || C.h) return; c.globalAlpha = a * LUZ.a * .1; c.fillStyle = C.tinta; c.beginPath(); c.ellipse(LUZ.x, LUZ.y, LUZ.rx, LUZ.ry, 0, 0, 6.2832); c.fill(); },
  fondo(c, a) {
    const T = tonos(), B = boca(), P = plano(), e = enVista(), cerrada = cortina.v < .001;
    if (!cerrada) {
      c.fillStyle = T.sala; c.fillRect(B.x, B.y, B.w, B.h);
      c.save(); c.beginPath(); c.rect(B.x, B.y, B.w, B.h); c.clip();
      this.escenario(c, a, P, e);
      if (e > 0) this.sala(c, a, e); else this.rotulos(c, a, P); this.seguidor(c, a);
      c.restore();
    }
    if (e < 1) this.tela(c, a, e); c.globalAlpha = a;
    if (e < 1) for (const l of this.lineas()) { c.strokeStyle = l.c; c.lineWidth = l.g; c.beginPath(); for (let j = 0; j < l.p.length; j += 2) c[j ? 'lineTo' : 'moveTo'](l.p[j], l.p[j + 1]); c.stroke(); }
  },
  escenario(c, a, P, e) {
    const T = C, A = SALA.ancho / 2, H = SALA.alto, F = -SALA.fondo, f = suave(e), aire = a * suave(tramo(.15, .8, e)), pinta = (color, caras, op = 1) => { c.fillStyle = color; c.globalAlpha = op; c.beginPath(); caras.forEach(p => cara(c, p, P, f)); c.fill(); };
    if (e > 0) {
      pinta(T.muro, [[[-40, SALA.piso, 0], [40, SALA.piso, 0], [40, 30, 0], [-40, 30, 0]]], aire); pinta(mezcla(T.sala, NEGRO, T.h ? 0 : .5), [[[-A, 0, 0], [A, 0, 0], [A, H, 0], [-A, H, 0]]], aire); // la pared y el hueco de la boca
      const m = M.celular ? 42 : 84; for (let w = 0; w < 3; w++) pinta(T.fondoTela[w], Array.from({ length: m }, (_, i) => i).filter(i => [0, 1, 2, 2, 1, 0][i % 6] === w).map(i => { const x = -A + i * 2 * A / m, y = x + 2 * A / m; return [[x, 0, F], [y, 0, F], [y, H, F], [x, H, F]]; }), aire);
    }
    if (e <= 0) this.tablas(c, a, P); else this.suelo(c, a, P, f);
    if (e > 0) {
      if (!T.h) { for (let i = 1; i < 7; i++) pinta(mezcla(T.tinta, T.toque, .3), [[[-.1 * i, H, -1.4], [.1 * i, H, -1.4], [.78 * i, 0, F * .48], [-.78 * i, 0, F * .48]]], aire * .035 * luz.v); }
      const W = [0, 1, 2, 3, 2, 1], m = M.celular ? 3 : 5, V = M.celular ? 48 : 96; for (let w = 0; w < 4; w++) pinta(T.tela[w], [-1, 1].flatMap(s => Array.from({ length: m * 6 }, (_, i) => i).filter(i => W[i % 6] === w).map(i => { const x = s * (A - i * 2.1 / (m * 6)), y = s * (A - (i + 1.05) * 2.1 / (m * 6)); return [[x, 0, -.5], [y, 0, -.5], [y, H, -.5], [x, H, -.5]]; })), aire); // las cortinas a los lados
      for (let w = 0; w < 4; w++) pinta(T.tela[w], Array.from({ length: V }, (_, i) => i).filter(i => W[i % 6] === w).map(i => { const x = -A + i * 2 * A / V, y = x + 2.05 * A / V, bajo = u => H - 1.15 - .22 * Math.abs(Math.sin((u + A) / (2 * A) * 6 * Math.PI)); return [[x, bajo(x), -.3], [y, bajo(y), -.3], [y, H, -.3], [x, H, -.3]]; }), aire); // la bambalina
      const o = .32; pinta(T.oro, [[[-A - o, 0, 0], [-A, 0, 0], [-A, H, 0], [-A - o, H + o, 0]], [[A, 0, 0], [A + o, 0, 0], [A + o, H + o, 0], [A, H, 0]], [[-A - o, H + o, 0], [-A, H, 0], [A, H, 0], [A + o, H + o, 0]]], aire); // el marco
      pinta(mezcla(T.sala, T.rojo, .55), [[[-A - o, SALA.piso, .02], [A + o, SALA.piso, .02], [A + o, 0, .02], [-A - o, 0, .02]]], aire); pinta(T.oro, [[[-A - o, -.09, .03], [A + o, -.09, .03], [A + o, 0, .03], [-A - o, 0, .03]]], aire);
    }
    this.alumbra(c, a, P, e, a);
  },
  alumbra(c, a, P, e, letra) { // luz sobre la platea y nombre del escenario
    const plana = luz.v * (1 - tramo(0, .5, e)); if (plana <= 0) return; const x = P.x + CX * P.s, y = P.y + (EY + 5) * P.s, w = PLANO.w * P.s * 1.08; if (!C.h) { c.globalAlpha = a * plana; c.drawImage(cono(), x - w / 2, y, w, 600 * P.s); }
    const px = Math.min(M.celular ? 15 : Math.round(mete(15, 17, K)), Math.floor((EY - P.arriba) * P.s * .66)); c.globalAlpha = letra * plana;
    if (px > 10 && letra > 0) {
      const pisoCentro = C.h ? mezcla(C.sala, C.tinta, .18) : mezcla(mezcla(C.sala, C.tinta, .44), C.tinta, .45);
      const colTxt = contraste(C.tinta, pisoCentro) >= contraste(C.sala, pisoCentro) ? C.tinta : mezcla(C.sala, NEGRO, C.h ? 0 : .35);
      pega(c, rotulo(t('divine.demo.escenario'), px, colTxt), x, P.y + (P.arriba + EY) / 2 * P.s);
    }
  },
  /* Los nombres de las zonas y las letras de las filas, donde quepan */
  rotulos(c, a, P) {
    const v = tramo(.55, 1, K) * luz.v; if (v <= 0) return; c.globalAlpha = a * v; const z = S.sel >= 0 ? BUTACAS[S.sel].zona : '';
    [['vip', CX, 78, 33], ['platea', CX, 196, 49], ['anfi', CX, 343, 55], ['galeria', CX, 493, 55], ['palco', CX - 345, 88, 60], ['palco', CX + 345, 88, 60]].forEach(([q, x, y, hueco]) => { const E = S.etiqueta, X = P.x + x * P.s, Y = P.y + y * P.s; if (E && X > E[0] - 40 && X < E[0] + E[2] + 40 && Y > E[1] - 10 && Y < E[1] + E[3] + 10) return; const px = M.celular ? 13 : 15; if ((hueco - 14) * P.s >= px * 1.2) pega(c, rotulo(t(`divine.zonas.${q}`), px, q === z ? C.toque : C.tinta), P.x + x * P.s, P.y + y * P.s); });
    if (P.s * 19 < 15) return; c.globalAlpha = a * v * .72 * (acercado() ? tramo(15, 24, P.s * 19) : 1);
    PLATEA.forEach(f => { const p = BUTACAS[f[0]], q = BUTACAS[f.at(-1)]; for (const [b, d] of [[p, -21], [q, 21]]) pega(c, rotulo(b.fila, 13, C.tinta, 500), P.x + (b.x + d) * P.s, P.y + b.y * P.s); });
  },
  /* La sala desde la butaca: los respaldos de atrás hacia adelante y la baranda de los palcos */
  sala(c, a, e) {
    const f = suave(e), P = plano(), fila = l => {
      const g = [[], [], []]; for (const i of l) { const y = caja.y[i], h = caja.h[i]; if (y - h / 2 > M.altoLienzo || h < .4) continue; g[i === S.sel || i === S.mia || brilla[i] > 0 ? 2 : vendida[i] ? 1 : 0].push(i); }
      const d = limita(1 - (cam.z - BUTACAS[l[0]].p[2]) / 12), s = f * mete(.1, .5, d); // más cerca de ti llega menos luz
      g.forEach((q, j) => { if (!q.length) return; c.fillStyle = j === 2 ? C.toque : mezcla(j ? mezcla(C.sala, C.tinta, mete(.5, .34, f)) : C.tinta, C.sala, s); c.strokeStyle = C.sala; c.lineWidth = 2 * f; c.globalAlpha = a; c.beginPath(); q.forEach(i => { const w = caja.w[i], h = caja.h[i], r = Math.min(caja.r[i], w / 2, h / 2); c.roundRect(caja.x[i] - w / 2, caja.y[i] - h / 2, w, h, [r, r, mete(r, r * .4, f), mete(r, r * .4, f)]); }); if (f > .02) c.stroke(); c.fill(); });
    };
    const baranda = s => { const x = s * 8, z0 = 2.2, z1 = 14.6, y = z => 2.4 + (z - 3) / 1.4 * .25, sitio = p => [CX + s * (254 + (p[2] - z0) * 4), 100 + (p[2] - z0) * 14], op = a * suave(tramo(.3, .9, e)); for (const [color, b, h] of [[mezcla(C.sala, C.rojo, .62), -.35, .62], [C.oro, .62, .7]]) { c.fillStyle = color; c.globalAlpha = op; c.beginPath(); cara(c, [[x, y(z0) + b, z0], [x, y(z1) + b, z1], [x, y(z1) + h, z1], [x, y(z0) + h, z0]], P, f, sitio); c.fill(); } };
    PLATEA.forEach(fila); for (const s of cam.x < 0 ? [1, -1] : [-1, 1]) { const mio = cam.x * s > 8; if (mio) baranda(s); PALCOS[s].forEach(fila); if (!mio) baranda(s); }
  },
  encima(c, a) { // la etiqueta de la butaca elegida
    S.etiqueta = null; const i = S.sel, e = enVista(); if (i < 0 || e > .3 || cortina.v < .6) return; const v = limita(crece[i]) * (1 - tramo(0, .3, e)) * (plano(1).s < .7 ? 1 - K : 1); if (v <= 0) return; const b = BUTACAS[i], B = boca(), x = this.b.x[i], y = this.b.y[i], q = rotulo(t('divine.demo.butaca', { f: b.fila, n: b.num }), 15, C.sala), p = rotulo(plata(precio(b)), 15, C.sala), w = q.w + p.w + 48, h = 34, m = K > .5 ? 12 : 8;
    const lx = limita(x - w / 2, B.x + m, B.x + mete(B.w, Math.min(G.h.w, B.w), K) - w - m), P = plano(), arriba = y - this.b.r[i] - 10 - h, tapa = (arriba < P.y + EY * P.s && lx < P.x + (EX + EW) * P.s && lx + w > P.x + EX * P.s) || (M.celular && K > .5 && arriba < 60 && lx < 124), // tampoco se mete bajo el panel ni bajo Volver
      d = tapa ? -1 : 1, ly = tapa ? y + this.b.r[i] + 10 : arriba; // debajo si taparía el escenario
    S.etiqueta = [lx, ly, w, h]; c.globalAlpha = a * v; c.fillStyle = C.tinta; c.beginPath(); c.roundRect(lx, ly, w, h, h / 2); const by = d > 0 ? ly + h - .5 : ly + .5; c.moveTo(x - 6 * d, by); c.lineTo(x, by + 6.5 * d); c.lineTo(x + 6 * d, by); c.fill();
    pega(c, q, lx + 16 + q.w / 2, ly + h / 2); pega(c, p, lx + 32 + q.w + p.w / 2, ly + h / 2); c.fillStyle = mezcla(C.tinta, C.sala, .4); c.fillRect(lx + 24 + q.w, ly + 10, 1, h - 20);
  },

  cerca(x, y, r = M.celular ? 24 : 14, solo = false) { // solo: nada más que las libres
    let m = -1, d = r; if (enVista() > .5) { if (sala3d.lista()) return -1; for (const f of [...PLATEA, ...PALCOS[-1], ...PALCOS[1]]) for (const i of f) if (Math.abs(x - caja.x[i]) < Math.max(caja.w[i] / 2, 6) && Math.abs(y - caja.y[i]) < Math.max(caja.h[i] / 2, 6)) m = i; return m; }
    for (let i = 0; i < n; i++) { const e = Math.hypot(this.b.x[i] - x, this.b.y[i] - y); if (e < d && sale1[i] > .5 && !(solo && vendida[i])) { d = e; m = i; } } return m;
  },
  toca(x, y) { if (S.fase === 'cierra' || cortina.v < .5) return false; const i = this.cerca(x, y); if (i < 0) return false; elige(i); M.pide(); return true; },
  sobre(x, y) { const i = cortina.v < .5 ? -1 : this.cerca(x, y); if (i !== S.sobre) { S.sobre = i; M.pide(); } return i >= 0 || this.dentro(x, y); },
  dentro(x, y) { const B = boca(); return x >= B.x && y <= B.y + B.h && y > (M.celular ? this.marco.y : 72); },
};
export default escena;

/* ---------- el proyecto abierto ---------- */
const flecha = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d < 0 ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'}"/></svg>`;
escena.monta = ({ ventana, hoja }) => {
  ventana.innerHTML = `<div class="dv-carga" hidden aria-live="polite"><span class="dv-carga-txt" data-t="divine.demo.cargando"></span><b class="dv-carga-pct">0 %</b><i><i></i></i></div><div class="dv-plano" hidden><button type="button" class="dv-lejos" data-dv="lejos" data-control data-t-aria="divine.demo.plano" inert><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.5 10.5h6"/></svg></button></div><div class="dv-panel" data-control data-solido>
    <header><h3 data-t="divine.demo.obra"></h3><p class="t5" data-t="divine.demo.obraNota"></p></header>
    <div class="dv-butaca"><p class="dv-cual"></p><p class="dv-donde t5"></p><div class="dv-pasa"><button type="button" data-dv="antes" data-t-aria="divine.demo.antes">${flecha(-1)}</button><button type="button" data-dv="despues" data-t-aria="divine.demo.despues">${flecha(1)}</button></div></div>
    <div class="dv-datos"><label><span class="t5" data-t="divine.demo.zona"></span><select><option value="" disabled hidden data-t="divine.e.abre"></option>${ZONAS.map(([z]) => `<option value="${z}" data-t="divine.zonas.${z}"></option>`).join('')}</select></label><div><span class="t5" data-t="divine.demo.precio"></span><b class="dv-precio"></b></div></div>
    <div class="dv-botones"><button type="button" class="dv-ver"></button><button type="button" class="boton"></button></div>
    <div class="dv-pie"><ul class="dv-leyenda t5"><li data-t="divine.demo.libre"></li><li data-t="divine.demo.vendida"></li><li data-t="divine.demo.tuya"></li></ul><div class="dv-plazo" hidden><span class="t5" data-t="divine.demo.queda"></span><span class="dv-reloj" role="timer" aria-live="off"></span><i><i></i></i></div></div>
    <p class="estado"><span data-estado="divine" aria-live="polite"></span> <span class="dv-guia" data-t="divine.demo.guia" hidden></span> <span class="dv-nota" data-t="divine.simulada"></span></p></div>`;
  hoja.innerHTML = hojaDe('divine', { capturas: ['mapa', 'vista', 'cartelera', 'pago', 'entrada'], ancho: 1200, alto: 750 });
  const $ = s => ventana.querySelector(s); ui = { carga: $('.dv-carga'), cargaPct: $('.dv-carga-pct'), plano: $('.dv-plano'), lejos: $('.dv-lejos'), guia: $('.dv-guia'), nota: $('.dv-nota'), panel: $('.dv-panel'), cual: $('.dv-cual'), donde: $('.dv-donde'), zona: $('select'), precio: $('.dv-precio'), ver: $('.dv-ver'), toma: $('.dv-botones .boton'), leyenda: $('.dv-leyenda'), plazo: $('.dv-plazo'), reloj: $('.dv-reloj'), barra: $('.dv-plazo i i') };
  M.traduce(ventana); M.traduce(hoja); if (S.dicho) di(...S.dicho); panel();
  dejaCarga?.(); dejaCarga = sala3d.escuchaCarga(p => actualizaCarga3d(p));
  $('[data-dv=antes]').onclick = () => pasa(-1); $('[data-dv=despues]').onclick = () => pasa(1); ui.zona.onchange = () => { const i = mejor(ui.zona.value); if (i >= 0) { elige(i); acerca(BUTACAS[i].x, BUTACAS[i].y); } };
  ui.ver.onclick = () => mirar(!S.vista); ui.toma.onclick = () => S.mia >= 0 && S.mia === S.sel ? suelta() : bloquea();
  ui.lejos.onclick = aleja; toque(ui.plano);
  new ResizeObserver(() => { mideAbierto(); M.pide(); }).observe(ui.panel); gira(document.querySelector('#ventana'));
};
function panel() {
  if (!ui) return; const i = S.sel, b = BUTACAS[i], mia = i >= 0 && i === S.mia, pon = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  pon(ui.cual, b ? t('divine.demo.butaca', { f: b.fila, n: b.num }) : t('divine.demo.elige')); ui.donde.replaceChildren(...(b ? [b.lado && t(b.lado < 0 ? 'divine.demo.izq' : 'divine.demo.der'), t('divine.demo.metros', { m: metros(b) })] : []).filter(Boolean).map((x, j) => Object.assign(document.createElement('span'), { textContent: j || !b.lado ? x : x[0].toUpperCase() + x.slice(1) })));
  ui.zona.value = b ? b.zona : ''; pon(ui.precio, b ? plata(precio(b)) : ''); ui.precio.parentElement.hidden = !b;
  ui.ver.dataset.dv = S.vista ? 'plano' : 'ver'; pon(ui.ver, t(`divine.demo.${S.vista ? 'plano' : 'ver'}`)); ui.toma.dataset.dv = mia ? 'soltar' : 'bloquear'; pon(ui.toma, t(`divine.demo.${mia ? 'soltar' : 'bloquear'}`));
  ui.guia.hidden = !S.vista; ui.nota.dataset.t = S.vista ? 'divine.demo.recreada' : 'divine.simulada'; pon(ui.nota, t(ui.nota.dataset.t));
  actualizaCarga3d();
  ui.leyenda.hidden = S.mia >= 0; ui.plazo.hidden = S.mia < 0;
}
/* Mirar alrededor: la sala sigue al dedo uno a uno; pasado el borde se resiste y al soltar vuelve con el impulso que traía */
const goma = v => { const d = Math.abs(v) - GIRO; return d <= 0 ? v : Math.sign(v) * (GIRO + d * .5 / (1 + d * 3)); }, tirante = v => { const d = Math.abs(v) - GIRO; return d <= 0 ? v : Math.sign(v) * (GIRO + d / Math.max(.05, .5 - 3 * d)); };
function gira(v) {
  if (v.dataset.divine) return; v.dataset.divine = '1'; let g = null; const mio = e => M.abierta === 'divine' && !e.target.closest('button,select,a,label,.dv-panel,.dv-sala,.dv-plano');
  v.addEventListener('pointerdown', e => { if (g || !mio(e) || e.button) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, va: false, hist: [] }; });
  v.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) { if (e.pointerType === 'mouse' && M.abierta === 'divine') { const i = mio(e) ? escena.cerca(e.clientX, e.clientY) : -1; v.style.cursor = i >= 0 ? 'pointer' : S.vista && mio(e) ? 'grab' : ''; if (i !== S.sobre) { S.sobre = i; M.pide(); } } return; }
    if (!g.va) { if (!S.vista || Math.abs(e.clientX - g.x) < 8) return; g.va = true; g.x = e.clientX; g.de = tirante(mira.v); v.setPointerCapture(g.id); v.style.cursor = 'grabbing'; }
    mira.fija(goma(g.de - (e.clientX - g.x) / G.v.F)); g.hist.push([e.timeStamp, mira.v]); if (g.hist.length > 6) g.hist.shift(); M.pide();
  });
  const fin = e => {
    if (!g || e.pointerId !== g.id) return; const { va, hist, x, y } = g; g = null; v.style.cursor = '';
    if (!va) { if (e.type === 'pointerup' && Math.hypot(e.clientX - x, e.clientY - y) < 10) escena.toca(e.clientX, e.clientY); return; }
    const [t0, m0] = hist[0], dt = (e.timeStamp - t0) / 1000, vel = !quieto() && dt > .01 && dt < .25 ? limita((mira.v - m0) / dt, -5, 5) : 0; mira.vel = vel; mira.meta = limita(mira.v + vel * .22, -GIRO, GIRO); if (quieto()) mira.fija(mira.meta); M.pide();
  };
  v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin); v.addEventListener('pointerleave', () => { if (S.sobre >= 0 && !g) { S.sobre = -1; M.pide(); } });
  document.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || M.abierta !== 'divine' || !S.vista || sala3d.lista() || e.target.closest('select,ul')) return; e.preventDefault(); mira.meta = limita(mira.meta + d * 9 * RAD, -GIRO, GIRO); M.pide(); });
}
/* El plano con el dedo: tocar la sala la acerca y deja elegida la libre más cercana; de cerca se elige justa, se arrastra uno a uno y al soltar sigue con su impulso. Dos dedos acercan y alejan */
function toque(v) {
  const dedos = new Map(), FLOJO = .35, suelto = (c, [lo, hi]) => c < lo ? lo - (lo - c) * FLOJO : c > hi ? hi + (c - hi) * FLOJO : c, firme = (c, [lo, hi]) => c < lo ? lo - (lo - c) / FLOJO : c > hi ? hi + (c - hi) / FLOJO : c; // pasado el borde cede un tercio, y se puede agarrar de vuelta sin salto
  let g = null;
  const mano = () => { const q = [...dedos.values()], x = q.reduce((a, d) => a + d.x, 0) / q.length, y = q.reduce((a, d) => a + d.y, 0) / q.length; return { x, y, d: q.length > 1 ? Math.max(24, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y)) : 0 }; };
  const agarra = va => { const m = mano(), s = G.b.s * zum.v, [a, b] = topes(zum.v), cx = firme(zx.v, a), cy = firme(zy.v, b); g = { ...g, va, m, z: zum.v, px: cx + (m.x - G.h.x) / s, py: cy + (m.y - G.h.y) / s, hist: [] }; };
  const mueve = t => {
    const m = mano(), max = masCerca(); let z = g.z; if (m.d && g.m.d) { z = g.z * m.d / g.m.d; z = z < 1 ? 1 - (1 - z) * FLOJO : z > max ? max + (z - max) * FLOJO : z; }
    const s = G.b.s * z, [a, b] = topes(z); zum.fija(z); zx.fija(suelto(g.px - (m.x - G.h.x) / s, a)); zy.fija(suelto(g.py - (m.y - G.h.y) / s, b)); g.hist.push([t, zx.v, zy.v]); if (g.hist.length > 6) g.hist.shift(); M.pide();
  };
  v.addEventListener('pointerdown', e => {
    if (M.abierta !== 'divine' || S.vista || e.button || e.target.closest('button') || dedos.size > 1) return; dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 1) { g = { va: false, x: e.clientX, y: e.clientY }; return; } dedos.forEach((_, id) => { try { v.setPointerCapture(id); } catch {} }); agarra(true);
  });
  v.addEventListener('pointermove', e => {
    const d = dedos.get(e.pointerId); if (!d || !g) return; d.x = e.clientX; d.y = e.clientY;
    if (!g.va) { if (zum.v <= 1.01 || Math.hypot(d.x - g.x, d.y - g.y) < 8) return; v.setPointerCapture(e.pointerId); agarra(true); } mueve(e.timeStamp);
  });
  const fin = e => {
    if (!dedos.delete(e.pointerId) || !g) return; if (dedos.size) { agarra(true); return; } const { va, hist, x, y } = g; g = null;
    if (!va) { if (e.type === 'pointerup' && Math.hypot(e.clientX - x, e.clientY - y) < 10) toca(e.clientX, e.clientY); return; }
    if (zum.v < mete(1, deCerca(), .3)) { aleja(); return; }
    const z = limita(zum.v, 1, masCerca()), [a, b] = topes(z), h = hist?.[0], dt = h ? (e.timeStamp - h[0]) / 1000 : 0, va2 = !quieto() && dt > .01 && dt < .2, vx = va2 ? (zx.v - h[1]) / dt : 0, vy = va2 ? (zy.v - h[2]) / dt : 0;
    zum.meta = z; zx.vel = vx; zy.vel = vy; zx.meta = limita(zx.v + vx * .2, ...a); zy.meta = limita(zy.v + vy * .2, ...b); alejable(); M.pide();
  };
  v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin);
  const toca = (x, y) => {
    if (S.fase === 'cierra' || cortina.v < .5) return; const lejos = zum.meta <= 1, i = escena.cerca(x, y, 24, lejos), P = plano(); if (i >= 0) elige(i);
    if (lejos && (i >= 0 || y > P.y + EY * P.s)) acerca(...(i >= 0 ? [BUTACAS[i].x, BUTACAS[i].y] : [(x - P.x) / P.s, (y - P.y) / P.s]));
  };
}
escena.alAbrir = () => { S.sobre = -1; mideAbierto(); sienta(); sala3d.precarga().catch(() => {}); if (S.vista) pide3d(); panel(); };
escena.alCerrar = () => { clearTimeout(S.reloj); acomoda(true); const algo = S.sel >= 0 || S.mia >= 0 || S.habla; S.sel = S.mia = S.sobre = -1; S.vista = false; vista.fija(0); mira.fija(0); llega.fija(0); sala3d.suelta(); S.habla = false; if (algo && S.fase === 'fin') di('fin'); panel(); M.pide(); };
/* Para las pruebas */
export const estadoDivine = () => ({ ...S, k: K, vista: vista.v, mira: mira.v / RAD, zum: zum.v, vendidas: S.cuenta, x: escena.b.x, y: escena.b.y });
