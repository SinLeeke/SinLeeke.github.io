/* Rocas: cada punto es una muestra de la foto, más grande donde la roca es más oscura. La cámara enfoca, escanea y dice cuál es.
   Todo se guarda en medidas de la roca (su lado mayor vale 1) y se lleva a la pantalla con vista(), así la portada y el proyecto abierto son la misma figura. */
import { M, Resorte, quieto, limita, mete, tramo, suave } from '../motor.js';
import { ROCAS } from '../datos/rocas.js';
import { mezcla, luz } from '../colores.js';
import { mano, cerca } from '../mano.js';
import { hojaDe, dice } from '../hoja.js';
import { t } from '../textos.js';

const n = 640, BORDE = 180, TAU = 2 * Math.PI, NADA = -1, raiz = document.documentElement;
const S = {
  k: 0, cual: 0, sigue: NADA, pasa: false, // la roca del visor, la que viene y si ya va de camino
  corre: false, foto: false, muestra: false, escanea: false, p: 0, tFoco: 0, dicho: ['enfoca'], abierto: false, lista: false,
  foco: new Resorte(1, .62, .5), esq: new Resorte(0, .6, .78), aprieta: new Resorte(0, .34, .5), linea: new Resorte(0, .22), rev: new Resorte(0, .34), fin: new Resorte(0, .42), bw: new Resorte(.5, .45), bh: new Resorte(.5, .45),
  toque: new Resorte(0, .24), tx: new Resorte(0, .26), ty: new Resorte(0, .26), onda: null, tToque: 0, duda: 0, lejos: 0, px: 0, py: 0, // tocar para enfocar: cuánto se juntaron las esquinas y dónde
};
const RES = [S.esq, S.aprieta, S.linea, S.fin, S.bw, S.bh, S.toque, S.tx, S.ty], tengo = new Set(); // la colección es de la visita: no se guarda
let G = null, ui = null, vuelos = [], logro = '';

/* ---------- cada roca: sus puntos en orden, su contorno y su foto ---------- */
const FIG = [], FOTO = [];
/* En los datos la altura viene dividida por el ancho y recortada en 1, así que no calza con la foto. Los puntos salieron de una rejilla hexagonal: con las x se recupera la fila exacta de cada uno. */
function filas({ p }) {
  const l = [[]]; for (let i = 0, a = -1; i < p.length; a = p[i], i += 3) { if (p[i] <= a) l.push([]); l[l.length - 1].push(p[i]); }
  const g = l.reduce((a, b) => b.length > a.length ? b : a), d = Math.min(...g.slice(1).map((x, i) => x - g[i])), e = g[g.length - 1] - g[0], paso = e / Math.round(e / d); return l.flatMap((f, j) => f.map(() => paso * (.5 + j * .866)));
}
/* Los puntos se ordenan por franjas para que, al cambiar de roca, cada uno viaje a un vecino y no cruce la figura */
function figura(q) {
  if (FIG[q]) return FIG[q];
  const { w, h, p } = ROCAS[q], m = Math.max(w, h), hay = p.length / 3, alto = filas(ROCAS[q]), paso = Math.sqrt(w * h / n) / m, l = Array.from({ length: n }, (_, i) => { const u = Math.min(i, hay - 1), j = 3 * u; return [(p[j] - .5) * w / m, (alto[u] * w - h / 2) / m, paso * (.16 + .3 * p[j + 2])]; });
  l.sort((a, b) => a[1] - b[1]); const o = []; for (let i = 0; i < n; i += 32) o.push(...l.slice(i, i + 32).sort((a, b) => a[0] - b[0]));
  const f = { w: w / m, h: h / m, paso, x: Float32Array.from(o, v => v[0]), y: Float32Array.from(o, v => v[1]), r: Float32Array.from(o, v => v[2]), tope: null, bx: new Float32Array(BORDE), by: new Float32Array(BORDE), R: null };
  // el contorno: desde el centro, hasta dónde llegan los puntos en cada dirección, con un margen
  const aire = paso * 1.2, R = Float32Array.from({ length: BORDE }, (_, j) => { const c = Math.cos(j / BORDE * TAU), s = Math.sin(j / BORDE * TAU); let d = 0; for (const [x, y] of o) { const v = Math.abs(x * s - y * c); if (v < aire) d = Math.max(d, x * c + y * s + Math.sqrt(aire * aire - v * v)); } return d; });
  f.R = R.map((_, j) => { let s = 0; for (let d = -2; d <= 2; d++) s += R[(j + d + BORDE) % BORDE] * [3, 2, 1][Math.abs(d)]; return s / 9; });
  for (let j = 0; j < BORDE; j++) { f.bx[j] = f.R[j] * Math.cos(j / BORDE * TAU); f.by[j] = f.R[j] * Math.sin(j / BORDE * TAU); }
  return FIG[q] = f;
}
/* Cuánto puede medir cada punto sin asomarse por fuera de la foto recortada */
function topes(q) {
  const f = figura(q), { w, h } = ROCAS[q], m = Math.max(w, h), e = 160 / m, W = Math.round(w * e), H = Math.round(h * e), c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(FOTO[q].img, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, lleno = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[4 * ((y | 0) * W + (x | 0)) + 3] > 200;
  let s = 0, k = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { s += luz([d[i], d[i + 1], d[i + 2]]); k++; } f.clara = s / (k || 1) > .2; // si la roca es clara u oscura: sus muestras van al revés, para que se vean
  f.tope = Float32Array.from({ length: n }, (_, i) => { const x = f.x[i] * 160 + W / 2, y = f.y[i] * 160 + H / 2; for (let r = 0; r < 5; r += .5) for (let a = 0; a < 12; a++) if (!lleno(x + r * Math.cos(a / 12 * TAU), y + r * Math.sin(a / 12 * TAU))) return Math.max(0, r - .75) / 160; return 1; });
}
const trae = q => FOTO[q] ||= (() => {
  const o = { img: new Image(), lista: false, falla: false }; o.img.src = `sitio/img/roca-${ROCAS[q].id}.webp`;
  o.img.decode().then(() => { o.lista = true; topes(q); M.pide(); }, () => { o.falla = true; M.pide(); }); return o;
})();
const lista = q => { const f = trae(q); return f.lista || f.falla; }; // sin foto, el escaneo sigue y quedan los puntos

/* ---------- los puntos y el contorno que se ven: cada uno con su resorte, así cambiar de roca a mitad de camino no salta ---------- */
const V = { x: figura(0).x.slice(), y: figura(0).y.slice(), r: figura(0).r.slice(), bx: figura(0).bx.slice(), by: figura(0).by.slice(), paso: figura(0).paso }, vel = { x: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n), bx: new Float32Array(BORDE), by: new Float32Array(BORDE) };
S.bw.fija(figura(0).w / 2); S.bh.fija(figura(0).h / 2);
const DX = new Float32Array(n), DY = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.sqrt((i * .618034) % 1); DX[i] = r * Math.cos(i * 2.39996); DY[i] = r * Math.sin(i * 2.39996); } // hacia dónde se corre cada punto fuera de foco
const RITMO = [15.5, 13.6, 12, 10.6]; // no llegan todos juntos
function viaja(dt) {
  const f = figura(S.cual); let mueve = 0;
  for (const c in vel) {
    const v = V[c], u = vel[c], m = f[c], grupos = v.length === n ? 4 : 1;
    for (let g = 0; g < grupos; g++) { const w = grupos === 1 ? 13 : RITMO[g], e = Math.exp(-w * dt); for (let i = g; i < v.length; i += grupos) { const d = v[i] - m[i], q = u[i] + w * d; v[i] = m[i] + (d + q * dt) * e; u[i] = (u[i] - w * q * dt) * e; const a = Math.abs(d); if (a > mueve) mueve = a; } }
  }
  V.paso = f.paso; if (mueve < .0006) { calza(); return 0; } return mueve;
}
function calza() { const f = figura(S.cual); for (const c in vel) { V[c].set(f[c]); vel[c].fill(0); } V.paso = f.paso; S.pasa = false; }

/* ---------- dónde va cada cosa ---------- */
let letra = 16; const rem = () => letra, midaLetra = () => { letra = parseFloat(getComputedStyle(raiz).fontSize) || 16; }, // se mide una vez, no en cada cuadro
  propiedad = c => parseFloat(getComputedStyle(raiz).getPropertyValue(c)) || 72;
function mideAbierto() {
  if (!G) return; const cel = M.celular, z = rem(), p = ui?.panel?.offsetHeight ? ui.panel : null;
  if (cel) { const h = Math.max(150, p ? p.offsetTop : M.alto * .42); G.b = { x: 0, y: 0, w: M.ancho, h, r: 0, zx: 40, zy: 88, zw: M.ancho - 80, zh: h - 128 }; }
  else { const lado = limita(M.ancho * .05, 1.25 * z, 5 * z) - 24, y = propiedad('--cab'), w = Math.max(200, (p ? p.offsetLeft : M.ancho - 30 * z) - 32 - lado), h = Math.max(120, M.alto - y - M.asoma() - 16); const q = Math.min(56, w * .13), volver = document.querySelector('#volver'), v = M.alto <= 500 ? volver.offsetLeft + volver.offsetWidth - lado + 34 : 0 /* acostado: al lado del botón Volver */, a = Math.min(56, h * .12); G.b = { x: lado, y, w, h, r: 30, zx: Math.max(q, v), zy: a, zw: v > q ? w - v - 40 : w - 2 * q, zh: h - a - Math.min(94, h * .24) }; } // abajo queda sitio para el logro
  if (ui) { const s = ui.ventana.style; s.setProperty('--rc-x', `${G.b.x}px`); s.setProperty('--rc-w', `${G.b.w}px`); }
}
/* Cuánto sube el motor el dibujo cuando la página pasó del inicio de la sección. Abierto, el visor va fijo a la ventana, así que se le suma de vuelta. */
const corrido = () => Math.max(0, M.y - (M.secciones.find(s => s.id === 'rocas')?.tope ?? M.y));
/* El visor (x, y, w, h, r) y la roca: centro y tamaño de su lado mayor en px */
function vista(k = S.k) {
  const a = G.a, b = G.b, m = c => mete(a[c], b[c], k), v = { x: m('x'), y: m('y') + k * corrido(), w: m('w'), h: m('h'), r: m('r') }, L = mete(Math.min(a.zw, a.zh), Math.min(b.zw, b.zh), k);
  v.L = Math.max(40, L); v.cx = v.x + m('zx') + m('zw') / 2; v.cy = v.y + m('zy') + m('zh') / 2; return v;
}
const AIRE = 26; // entre la roca y las esquinas
function visor(v) { // el rectángulo de las cuatro esquinas: parte pegado al borde del visor y se cierra sobre la roca
  const e = S.esq.v, q = S.aprieta.v * 12, x0 = Math.max(v.x + 14, v.cx - S.bw.v * v.L - AIRE), x1 = Math.min(v.x + v.w - 14, v.cx + S.bw.v * v.L + AIRE), y0 = v.cy - S.bh.v * v.L - AIRE, y1 = v.cy + S.bh.v * v.L + AIRE;
  return [mete(v.x + 20, x0, e) + q, mete(v.y + 20, y0, e) + q, mete(v.x + v.w - 20, x1, e) - q, mete(v.y + v.h - 20, y1, e) - q];
}
/* Tocar para enfocar, como en la cámara de un teléfono: al apretar, las esquinas se juntan ahí, se quedan un instante y vuelven. No cambia la historia ni la espera. */
const DEDO = matchMedia('(pointer: coarse)');
const LADO = () => M.celular ? 36 : 48; // medio lado del cuadro de enfoque
function juntaEsquinas(dt, k) { // devuelve si todavía está contando
  const o = mano.ondas[mano.ondas.length - 1], T = S.toque;
  if (o && o !== S.onda && mano.calma > .9 && (k === 0 || k === 1)) {
    const v = vista(k), l = LADO() + 14, y = o.y + corrido(); if (o.x > v.x && o.x < v.x + v.w && y > v.y && y < v.y + v.h) {
      const x = limita(o.x, v.x + l, v.x + v.w - l), z = limita(y, v.y + l, v.y + v.h - l); if (T.v < .01) { S.tx.fija(x); S.ty.fija(z); } else { S.tx.meta = x; S.ty.meta = z; } // si ya estaban juntas, van de un punto al otro
      S.px = o.x; S.py = o.y; S.lejos = 1e9; S.tToque = .42; S.duda = DEDO.matches ? .07 : .001; // con el dedo espera un instante: puede que solo esté bajando la página
    }
  }
  S.onda = o || null; const d = Math.hypot(mano.x - S.px, mano.y - S.py); S.lejos = Math.min(S.lejos, d); const lejos = d - S.lejos; // la mano llega con un poco de atraso: se cuenta solo lo que se aleja
  if (S.duda > 0) { if (lejos > 4 && DEDO.matches || mano.calma < .9) S.duda = 0; else if ((S.duda -= dt) > 0) return true; else { T.w = TAU / .24; T.meta = 1; } }
  if (!T.meta) return false; if (S.tToque > 0) S.tToque -= dt;
  const corre = mano.aprieta > .5 && lejos > 8; // era un arrastre
  if (corre || mano.calma < .9 || (k > 0 && k < 1) || (S.tToque <= 0 && mano.aprieta < .5)) { T.w = TAU / .5; T.meta = 0; } return S.tToque > 0;
}
function esquinas(v) { const q = visor(v), t = S.toque.v, l = LADO(); return t < .001 ? q : [mete(q[0], S.tx.v - l, t), mete(q[1], S.ty.v - l, t), mete(q[2], S.tx.v + l, t), mete(q[3], S.ty.v + l, t)]; }
const LUPA = () => M.celular ? 84 : 120; // hasta dónde se ven las muestras alrededor de la mano
const corte = v => { const m = S.bh.v * v.L + 10; return v.cy - m + 2 * m * S.rev.v; }; // hasta dónde llega la foto: justo la línea del escáner

/* ---------- la historia ---------- */
const di = (c, q) => { S.dicho = [c, q]; const r = q === undefined ? '' : ROCAS[q].id; dice('rocas', `e.${c}`, { r: q === undefined ? '' : t(`rocas.${c === 'fin' ? 'un' : 'r'}.${r}`) }); };
/* Poner una roca frente a la cámara: la foto se recoge, los puntos viajan, se desenfoca y enfoca. Con foto, además la escanea. */
function pon(q, foto) {
  S.sigue = q; S.foto = foto; S.muestra = S.escanea = false; S.linea.meta = 0; S.fin.meta = 0; S.lista = false; trae(q);
  if (quieto()) quietas(); M.pide();
}
function llega() { // la foto ya se recogió: ahora sí cambian los puntos
  const q = S.sigue; S.sigue = NADA; S.pasa = q !== S.cual; S.cual = q; const f = figura(q); S.bw.meta = f.w / 2; S.bh.meta = f.h / 2; S.esq.meta = 1;
  if (S.foco.v < .5) { S.foco.w = TAU / .3; S.foco.z = 1; S.foco.meta = .75; S.tFoco = .3; } else enfoca();
  if (S.corre) di('enfoca');
}
const enfoca = () => { S.tFoco = 0; S.foco.w = TAU / .62; S.foco.z = .5; S.foco.meta = 0; };
function reconoce() {
  S.escanea = S.foto = false; S.muestra = true; S.lista = true; S.linea.meta = 0; S.fin.meta = 1; if (!quieto()) S.aprieta.vel += 9;
  const q = S.cual; di('fin', q); S.corre = false; if (S.abierto) suma(q); muestraUI();
}
function quietas() { // movimiento reducido: todo cambia en su lugar, sin desplazarse
  if (S.sigue !== NADA) { S.cual = S.sigue; S.sigue = NADA; } const f = figura(S.cual); calza(); S.tFoco = 0; S.foco.fija(0); S.esq.fija(1); S.aprieta.fija(0); S.toque.fija(0); S.duda = 0; S.bw.fija(f.w / 2); S.bh.fija(f.h / 2); S.linea.fija(0);
  if (S.foto && lista(S.cual)) reconoce(); S.rev.fija(S.muestra ? 1 : 0); S.fin.fija(S.muestra ? 1 : 0);
}

/* ---------- la leyenda de la portada: se dibuja una vez y se reutiliza ---------- */
let ley = { clave: '' };
function leyenda(ancho) {
  const r = ROCAS[S.cual], { tinta, fondo } = M.color, z = rem() / 16, clave = [r.id, ancho | 0, z, tinta, fondo, raiz.dataset.lang].join(); if (ley.clave === clave) return ley;
  const e = document.createElement('canvas'), g = e.getContext('2d'), fam = '"Hanken Grotesk", "Hanken respaldo", system-ui, sans-serif', A = `600 ${(M.celular ? 26 : 36) * z}px ${fam}`, B = `500 ${(M.celular ? 15 : 17) * z}px ${fam}`, nom = t(`rocas.r.${r.id}`), a = t(`rocas.tipo.${r.tipo}`), b = t(`rocas.cat.${r.cat}`);
  g.font = A; const wn = g.measureText(nom).width; g.font = B; const wa = g.measureText(a).width, wb = g.measureText(b).width, s = Math.min(1, ancho / (wn + wa + wb + 58)), h = 56 * z;
  e.width = Math.ceil(ancho * 2); e.height = Math.ceil(h * 2); g.scale(2 * s, 2 * s); const W = ancho / s, y = h / s / 2 + 8 * z;
  g.fillStyle = tinta; g.font = A; g.fillText(nom, 0, y); g.font = B; g.fillStyle = mezcla(tinta, fondo, .2); g.textAlign = 'right'; g.fillText(b, W, y); g.fillText(a, W - wb - 25, y); g.fillStyle = mezcla(fondo, tinta, .36); g.fillRect(W - wb - 13, y - 14 * z, 1 / s, 18 * z);
  return ley = { clave, e, w: ancho, h };
}
document.fonts?.addEventListener('loadingdone', () => { ley.clave = ''; M.pide(); });

/* ---------- escena ---------- */
const traza = (c, p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const escena = {
  id: 'rocas', n, contada: false, reacciona: true, nombre: () => t('rocas.nombre'),
  mide() {
    midaLetra(); const m = this.marco, cel = M.celular, z = rem() / 16, pie = (cel ? 68 : 96) * z, p = Math.min(cel ? 44 : 68, m.w * .13), sube = Math.max(cel ? 14 : 0, m.h - m.w * 1.3); trae(0); // en celular el menú se difumina sobre el borde; en una tableta el visor no se estira
    G = { a: { x: m.x, y: m.y + sube, w: m.w, h: m.h - sube, r: cel ? 24 : 32, zx: p, zy: p, zw: m.w - 2 * p, zh: Math.max(80, m.h - sube - p - pie - (cel ? 28 : 36)), pie, m: cel ? 20 : 32 } };
    mideAbierto(); if (S.dicho[1] !== undefined) di(...S.dicho); muestraUI(); vuelos.forEach(apunta);
  },
  arranca() { S.corre = true; di('enfoca'); pon(S.cual, true); },
  final() { S.corre = false; S.sigue = NADA; S.foto = false; S.escanea = false; S.muestra = S.lista = true; S.foco.fija(0); trae(S.cual); quietas(); S.rev.fija(1); S.fin.fija(1); di('fin', S.cual); },
  avanza(dt, k) {
    S.k = k; let vivo = false; if (!G) return false;
    if (quieto()) { quietas(); if (vuelos.length) aterriza(); return false; }
    if (S.sigue !== NADA && S.rev.v < .015 && S.linea.v < .3) { S.rev.fija(0); llega(); vivo = true; }
    if (S.tFoco > 0 && (S.tFoco -= dt) <= 0) enfoca(); if (S.tFoco > 0) vivo = true;
    vivo = S.foco.paso(dt, .002) || vivo; const lejos = S.pasa ? viaja(dt) : 0; if (S.pasa) vivo = true;
    const nitida = S.sigue === NADA && lejos < .004 && !S.tFoco && Math.abs(S.foco.v) < .02 && Math.abs(S.foco.vel) < .25;
    if (S.foto && nitida && !S.escanea && S.rev.v < .01 && lista(S.cual)) { S.escanea = true; S.p = 0; S.linea.meta = 1; if (S.corre || S.abierto) di('escanea'); }
    if (S.escanea) { // la línea parte y frena suave; la foto aparece justo hasta ella
      vivo = true; if (S.linea.v > .5) S.p = Math.min(1, S.p + dt / (S.abierto ? 1.35 : 1.9)); const q = mete(S.p, suave(S.p), .6); S.rev.vel = (q - S.rev.v) / Math.max(dt, .001); S.rev.v = S.rev.meta = q; if (S.p >= 1) { S.rev.fija(1); reconoce(); }
    } else { S.rev.meta = S.muestra && nitida ? 1 : S.muestra && S.rev.v > .01 ? 1 : 0; vivo = S.rev.paso(dt, .001) || vivo; }
    vivo = juntaEsquinas(dt, k) || vivo; for (const r of RES) vivo = r.paso(dt, .001) || vivo;
    return vuela(dt) || vivo;
  },
  puntos(b, fin) {
    const v = vista(fin ? 0 : S.k), f = figura(S.cual), F = fin ? f : V, d = fin ? 0 : S.foco.v, q = Math.abs(d), L = v.L * (1 + .05 * d), corre = f.paso * 1.35 * d * L, bola = f.paso * .62 * L, hasta = fin ? -1e9 : corte(v), foto = !fin && f.tope && FOTO[S.cual]?.lista && !S.pasa, lee = S.linea.v > .3 && !fin ? f.paso * L * .95 : 0;
    const lupa = fin ? 0 : LUPA();
    for (let i = 0; i < n; i++) {
      const x = v.cx + F.x[i] * L + DX[i] * corre, y = v.cy + F.y[i] * L + DY[i] * corre; let r = mete(F.r[i] * L, bola, Math.min(1, q)); if (lupa) r *= 1 + .22 * cerca(x, y, lupa) * Math.max(0, 1 - q); if (foto && y < hasta + r) r = Math.min(r, f.tope[i] * L);
      b.x[i] = x; b.y[i] = y; b.r[i] = r; b.a[i] = 1 - .62 * Math.min(1, q); b.c[i] = lee && y > hasta && y < hasta + lee ? 1 : 0;
    }
  },
  lineas() {
    const v = vista(), { tinta, toque, fondo } = M.color, d = S.foco.v, f = S.fin.v, L = v.L * (1 + .05 * d), p = []; for (let j = 0; j <= BORDE; j++) { const i = j % BORDE; p.push(v.cx + V.bx[i] * L, v.cy + V.by[i] * L); }
    const [x0, y0, x1, y1] = esquinas(v), l = Math.min(M.celular ? 26 : 36, (x1 - x0) / 4, (y1 - y0) / 4), r = l * .4, g = mete(M.celular ? 2.5 : 3, M.celular ? 3 : 3.5, S.k), arco = (x, y, a, b) => { const q = [x, y + b * l]; for (let i = 0; i <= 6; i++) { const w = i / 6 * Math.PI / 2; q.push(x + a * r * (1 - Math.cos(w)), y + b * r * (1 - Math.sin(w))); } q.push(x + a * l, y); return q; };
    const j = limita(2.5 * S.toque.v), o = [{ p, g: mete(1.5, 2.5, limita(f)), c: mezcla(mezcla(tinta, fondo, .3), toque, limita(f)), a: 1 - .7 * limita(Math.abs(d)) }];
    for (const q of [arco(x0, y0, 1, 1), arco(x1, y0, -1, 1), arco(x1, y1, -1, -1), arco(x0, y1, 1, -1)]) o.push({ p: q, g, c: j ? mezcla(tinta, toque, j) : tinta, a: 1, pieza: 0, h: j && g + 6 * j, ch: fondo }); // las esquinas van con el visor; juntas toman el toque y un filo del fondo, para leerse sobre la foto y los puntos
    if (S.linea.v > .01) { const y = corte(v), [a, , b] = visor(v); o.push({ p: [a + 10, y, b - 10, y], g: 3, c: toque, a: limita(S.linea.v) }); } return o;
  },
  piezas() { const v = vista(), { fondo, tinta } = M.color, z = M.tema() === 'oscuro' ? .13 : .07; return [{ id: 'visor', x: v.x, y: v.y, w: v.w, h: v.h, r: Math.max(0, v.r), f: mezcla(fondo, tinta, z), b: mezcla(fondo, tinta, .26), g: 1, a: 1 }]; },
  debajo(c, a, viaja) { if (viaja || !G) return; for (const p of this.piezas()) { c.globalAlpha = a * p.a; c.fillStyle = p.f; c.strokeStyle = p.b; c.lineWidth = p.g; c.beginPath(); c.roundRect(p.x, p.y, p.w, p.h, p.r); c.fill(); c.stroke(); } },
  encima(c, a, viaja) { // en camino, la foto se recoge hacia arriba y deja los puntos, como el escáner al revés
    if (!G) return; const v = vista(), llega = viaja ? suave(a) : 1, dx = viaja ? viaja[0].x + viaja[0].w / 2 - v.x - v.w / 2 : 0, dy = viaja ? viaja[0].y + viaja[0].h / 2 - v.y - v.h / 2 : 0, f = figura(S.cual), o = FOTO[S.cual];
    if (S.rev.v > .001 && o?.lista && !S.pasa) { const w = f.w * v.L, h = f.h * v.L, m = S.bh.v * v.L + 10, y = mete(v.cy - m, corte(v), llega); c.save(); c.translate(dx, dy); c.globalAlpha = viaja ? 1 : a; if (S.rev.v < 1 || llega < 1) { c.beginPath(); c.rect(v.x, v.y, v.w, Math.max(0, y - v.y)); c.clip(); } c.drawImage(o.img, v.cx - w / 2, v.cy - h / 2, w, h); this.muestras(c, viaja ? 1 : a, y); c.restore(); }
    if (!viaja) { c.lineJoin = c.lineCap = 'round'; for (const l of this.lineas()) { c.globalAlpha = a * l.a; if (l.h) { c.strokeStyle = l.ch; c.lineWidth = l.h; traza(c, l.p); } c.strokeStyle = l.c; c.lineWidth = l.g; traza(c, l.p); } }
    const q = limita(S.fin.v) * (1 - tramo(0, .35, S.k)); if (q > .01) { const m = G.a.m, e = leyenda(G.a.w - 2 * m); c.globalAlpha = a * q; c.drawImage(e.e, v.x + m, v.y + v.h - G.a.pie / 2 - e.h / 2 - 4 + (1 - S.fin.v) * 10, e.w, e.h); } c.globalAlpha = 1;
  },
  /* Cerca de la mano, encima de la foto aparecen los puntos que la app mira: más grandes donde la roca es más oscura. En una roca oscura van claras y en una clara, oscuras. Con el tema claro lo más claro es la arenisca, que sobre el basalto se perdía: se aclara a la mitad, como la trama del fondo. */
  muestras(c, a, hasta) {
    if (mano.f * mano.calma < .004) return; const { x, y, r } = this.b, { fondo, tinta } = M.color, R = LUPA(), tope = figura(S.cual).paso * vista().L * .4; /* que no se junten en una mancha */ c.globalAlpha = a; const claro = luz(fondo) > luz(tinta); c.fillStyle = figura(S.cual).clara ? claro ? tinta : fondo : claro ? mezcla(fondo, '#FFFFFF', .5) : tinta; c.beginPath();
    for (let i = 0; i < n; i++) { if (y[i] > hasta) continue; const q = cerca(x[i], y[i], R); if (q < .02) continue; const s = Math.min(r[i], tope) * Math.min(1, q * 2.2); c.moveTo(x[i] + s, y[i]); c.arc(x[i], y[i], s, 0, TAU); } c.fill();
  },
  enRoca(x, y) { if (!G) return false; const v = vista(), dx = (x - v.cx) / v.L, dy = (y - v.cy) / v.L, j = Math.round((Math.atan2(dy, dx) + TAU) / TAU * BORDE) % BORDE; return Math.hypot(dx, dy) < figura(S.cual).R[j] + .02; },
  toca(x, y) { if (!this.enRoca(x, y)) return false; const q = (S.sigue === NADA ? S.cual : S.sigue) + 1; S.corre = true; if (!quieto()) S.aprieta.vel += 7; pon(q % ROCAS.length, true); trae((q + 1) % ROCAS.length); return true; },
  sobre(x, y) { return this.dentro(x, y); },
  dentro(x, y) { const m = this.marco; return x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h; },
};
export default escena;

/* ---------- el proyecto abierto ---------- */
const COPA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.5h8v5a4 4 0 0 1-8 0zM6 5H3.5v1A2.5 2.5 0 0 0 6 8.5M14 5h2.5v1A2.5 2.5 0 0 1 14 8.5M10 12.5v2.5M6.5 16.5h7"/></svg>';
escena.monta = ({ ventana, hoja }) => {
  const foto = r => `<img src="sitio/img/roca-${r.id}.webp" width="${r.w}" height="${r.h}" alt="" decoding="async" draggable="false">`;
  ventana.innerHTML = `<p class="rc-logro" data-control hidden>${COPA}<span></span></p>
    <div class="rc-panel" data-control data-solido>
      <div class="rc-mesa">
        <div class="rc-camara"><div class="rc-rocas" role="group" data-t-aria="rocas.demo.elegir">${ROCAS.map((r, i) => `<button type="button" data-roca="${r.id}" aria-pressed="false">${foto(r)}<span></span></button>`).join('')}</div><button type="button" class="rc-foto" data-rc="foto"><i aria-hidden="true"></i><span data-t="rocas.demo.foto"></span></button></div>
        <div class="rc-ficha"><div class="rc-nombre"><h2></h2><button type="button" class="enlace" data-rc="otra" data-t="rocas.demo.otra"></button></div><dl>${['tipo', 'cat', 'dureza'].map(c => `<div data-fila="${c}"><dt data-t="rocas.demo.${c}"></dt><dd></dd></div>`).join('')}</dl></div>
      </div>
      <section class="rc-coleccion"><div class="rc-cabeza"><h2 data-t="rocas.demo.coleccion"></h2><p data-van></p><button type="button" class="enlace" data-rc="vaciar" data-t="rocas.demo.vaciar"></button></div><ul>${ROCAS.map(r => `<li data-lugar="${r.id}"><div><canvas width="176" height="176" aria-hidden="true"></canvas>${foto(r)}</div><span></span></li>`).join('')}</ul></section>
      <p class="estado"><span data-estado="rocas" aria-live="polite"></span> <span data-t="rocas.simulada"></span></p>
    </div>`;
  hoja.innerHTML = hojaDe('rocas', { capturas: ['resultado', 'detalle', 'catalogo', 'logro', 'progreso'], ancho: 600, alto: 1299 });
  const $ = s => ventana.querySelector(s), $$ = s => [...ventana.querySelectorAll(s)];
  ui = { ventana, panel: $('.rc-panel'), rocas: $$('[data-roca]'), foto: $('[data-rc=foto]'), otra: $('[data-rc=otra]'), vaciar: $('[data-rc=vaciar]'), ficha: $('.rc-ficha'), nombre: $('.rc-ficha h2'), filas: Object.fromEntries($$('[data-fila]').map(e => [e.dataset.fila, e])), van: $('[data-van]'), lugares: $$('[data-lugar]'), logro: $('.rc-logro') };
  M.traduce(ventana); M.traduce(hoja); di(...S.dicho); siluetas(); muestraUI(); mideAbierto();
  ui.rocas.forEach((b, i) => { b.onclick = () => { di('elige'); if (S.cual === i && S.sigue === NADA && !S.muestra && !S.escanea) { if (!quieto()) S.foco.vel += 6; S.foto = false; M.pide(); return; } pon(i, false); logro = ''; muestraUI(); }; });
  ui.foto.onclick = dispara; ui.otra.onclick = () => { const l = ROCAS.map((_, j) => (S.cual + 1 + j) % ROCAS.length); di('elige'); logro = ''; pon(l.find(j => !tengo.has(j) && !vuelos.some(v => v.q === j)) ?? l[0], false); muestraUI(); ui.foto.focus({ preventScroll: true }); };
  ui.vaciar.onclick = () => { aterriza(); tengo.clear(); logro = ''; di('elige'); if (S.lista) pon(S.cual, false); muestraUI(); ui.foto.focus({ preventScroll: true }); };
  new ResizeObserver(() => { mideAbierto(); vuelos.forEach(apunta); M.pide(); }).observe(ui.panel);
  const v = document.querySelector('#ventana'); if (v && !v.dataset.rocas) { v.dataset.rocas = '1'; const sirve = e => M.abierta === 'rocas' && !e.target.closest('.rc-panel,button,a'); // tocar la roca también es sacar la foto
    v.addEventListener('click', e => { if (sirve(e) && escena.enRoca(e.clientX, e.clientY + corrido())) dispara(); }); v.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') v.style.cursor = sirve(e) && escena.enRoca(e.clientX, e.clientY + corrido()) ? 'pointer' : ''; }); }
};
function dispara() {
  if (S.escanea || S.foto) return; logro = ''; if (S.sigue !== NADA) S.foto = true; else if (S.muestra || S.rev.v > .01) pon(S.cual, true); else S.foto = true;
  if (quieto()) quietas(); else S.aprieta.vel += 9; muestraUI(); M.pide();
}
/* Los lugares vacíos muestran la roca hecha con sus propios puntos */
function siluetas() { ui?.lugares.forEach((li, q) => { const c = li.querySelector('canvas'), g = c.getContext('2d'), f = figura(q); g.clearRect(0, 0, 176, 176); g.fillStyle = mezcla(M.color?.fondo || '#E6E1D8', M.color?.tinta || '#1C1A17', .56); g.beginPath(); for (let i = 0; i < n; i++) { const x = 88 + f.x[i] * 170, y = 88 + f.y[i] * 170, r = f.paso * 170 * .4; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); }); }
let colorPuesto = ''; M.alCambiar.add(() => { if (M.activa === escena && colorPuesto !== M.color.clave) { colorPuesto = M.color.clave; siluetas(); } });
function muestraUI() {
  if (!ui) return; const q = S.sigue === NADA ? S.cual : S.sigue, r = ROCAS[q], si = S.lista && S.sigue === NADA, tenia = document.activeElement;
  ui.panel.toggleAttribute('data-lista', si);
  ui.rocas.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === q)); b.lastElementChild.textContent = tengo.has(i) || (si && i === q) ? t(`rocas.r.${ROCAS[i].id}`) : t('rocas.demo.roca', { n: i + 1 }); });
  ui.nombre.textContent = si ? t(`rocas.r.${r.id}`) : t('rocas.demo.roca', { n: q + 1 }); ui.ficha.setAttribute('aria-hidden', String(!si));
  for (const [c, e] of Object.entries(ui.filas)) { e.hidden = c === 'dureza' && !r.dureza; e.lastElementChild.textContent = !si ? '' : c === 'dureza' ? r.dureza : t(`rocas.${c}.${r[c]}`); }
  ui.van.textContent = t('rocas.demo.van', { n: tengo.size }); ui.vaciar.style.visibility = tengo.size ? '' : 'hidden';
  ui.lugares.forEach((li, i) => { li.toggleAttribute('data-tiene', tengo.has(i)); li.lastElementChild.textContent = tengo.has(i) ? t(`rocas.r.${ROCAS[i].id}`) : t('rocas.demo.falta'); });
  ui.logro.hidden = !logro; if (logro) ui.logro.lastElementChild.textContent = t(`rocas.demo.${logro}`);
  if (si && tenia === ui.foto && getComputedStyle(ui.foto).visibility === 'hidden') ui.otra.focus({ preventScroll: true }); // en celular la ficha toma el lugar de la cámara
}
/* La foto viaja desde el visor hasta su lugar en la colección */
function suma(q) {
  if (tengo.has(q)) { di(tengo.size === ROCAS.length ? 'todas' : 'ya', q); return; } if (vuelos.some(v => v.q === q)) return;
  if (quieto() || !ui || !FOTO[q]?.lista) { guarda(q); return; }
  const v = vista(), f = figura(q), e = ui.lugares[q].querySelector('img').cloneNode(); e.className = 'rc-vuela'; e.style.width = `${f.w * v.L}px`; e.style.height = `${f.h * v.L}px`; ui.ventana.append(e);
  const o = { q, e, w: f.w * v.L, espera: .3, x: new Resorte(v.cx, .5, .92), y: new Resorte(v.cy - corrido(), .58, .86), s: new Resorte(1, .5) }; e.style.visibility = 'hidden'; apunta(o); vuelos.push(o);
}
function apunta(o) { const a = ui.lugares[o.q].firstElementChild.getBoundingClientRect(), b = ui.ventana.getBoundingClientRect(), f = figura(o.q); o.x.meta = a.left - b.left + a.width / 2; o.y.meta = a.top - b.top + a.height / 2; o.s.meta = a.width * f.w / o.w; }
function vuela(dt) {
  if (!vuelos.length) return false;
  for (const o of [...vuelos]) {
    if (o.espera > 0) { o.espera -= dt; if (o.espera > 0) continue; apunta(o); o.e.style.visibility = ''; }
    const lejos = [o.x, o.y, o.s].map(r => { r.paso(dt, .001); return Math.abs(r.v - r.meta); }), va = lejos[0] > .8 || lejos[1] > .8 || lejos[2] > .012; o.e.style.transform = `translate(${o.x.v.toFixed(2)}px,${o.y.v.toFixed(2)}px) translate(-50%,-50%) scale(${o.s.v.toFixed(4)})`;
    if (!va) { o.e.remove(); vuelos = vuelos.filter(w => w !== o); guarda(o.q); }
  }
  return true;
}
function aterriza() { const l = vuelos; vuelos = []; l.forEach(o => { o.e.remove(); tengo.add(o.q); }); if (l.length) muestraUI(); }
function guarda(q) { tengo.add(q); logro = tengo.size === 1 ? 'logro1' : tengo.size === 3 ? 'logro3' : ''; if (S.abierto && S.lista && S.cual === q && S.sigue === NADA) tengo.size === ROCAS.length ? di('todas') : di('suma', q); muestraUI(); }

escena.alAbrir = () => { S.abierto = true; S.corre = false; mideAbierto(); ROCAS.forEach((_, i) => trae(i)); logro = ''; di('elige'); pon(S.sigue === NADA ? S.cual : S.sigue, false); muestraUI(); };
/* Al volver, la misma roca queda reconocida, como en la portada */
function vuelve() { S.abierto = false; S.foto = S.escanea = false; S.linea.meta = 0; if (S.sigue !== NADA) { S.sigue === S.cual ? S.sigue = NADA : llega(); } if (S.foco.meta) enfoca(); S.muestra = S.lista = true; S.fin.meta = S.esq.meta = 1; aterriza(); di('fin', S.cual); if (quieto()) quietas(); }
escena.abre = () => { if (!M.abierta && S.abierto) vuelve(); };
escena.alCerrar = () => { if (S.abierto) vuelve(); aterriza(); logro = ''; muestraUI(); };
