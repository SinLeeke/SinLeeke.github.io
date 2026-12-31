/* VoyBus: cada punto es un paradero real de Antofagasta. Aparecen, se dibujan las 13 líneas y la 102 se detiene donde pediste la parada. Al abrirlo eliges cualquiera de las 13. */
import D from '../datos/voybus.js';
import { M, Resorte, quieto, limita, mete, tramo, suave, sale, lleva } from '../motor.js';
import { visible, sobre } from '../colores.js';
import { mano, cerca, golpe, onda } from '../mano.js';
import { t, idioma } from '../textos.js';
import { hojaDe } from '../hoja.js';
import { mapa, corre, trae, tonos } from './voybus-mapa.js';

const n = D.xy.length / 2, NOMBRE = D.nombres.split('|');
const wx = i => D.xy[2 * i], wy = i => D.xy[2 * i + 1];
const REC = D.recorridos.map(([l, s, p]) => { const v = []; let x = 0, y = 0, L = 0; const trazo = new Path2D(); for (let i = 0; i < p.length; i += 2) { const ax = x, ay = y; x = i ? x + p[i] : p[i]; y = i ? y + p[i + 1] : p[i + 1]; if (i) L += Math.hypot(x - ax, y - ay); v.push([x, y, L]); trazo[i ? 'lineTo' : 'moveTo'](x, y); } return { l, s, v, L, trazo }; });
/* La ida (0) o la vuelta (1) de una línea: por dónde va, en qué paraderos para y en qué metro del recorrido queda cada uno. Se arma la primera vez que la eligen. */
const VIAJES = [], recorre = (l, s) => VIAJES[l * 2 + s] ||= (() => {
  const ruta = REC.find(r => r.l === l && r.s === s), ids = D.paradas[l][s]; let previo = 0;
  const metro = ids.map(i => { let mejor = 1e9, s = previo; for (const alcance of [2600, 1e9]) if (mejor > 150) for (let j = 1; j < ruta.v.length; j++) { const [ax, ay, a] = ruta.v[j - 1], [bx, by, b] = ruta.v[j]; if (b < previo || a > previo + alcance) continue; const L = b - a || 1, k = limita(((wx(i) - ax) * (bx - ax) + (wy(i) - ay) * (by - ay)) / (L * L)), d = Math.hypot(ax + (bx - ax) * k - wx(i), ay + (by - ay) * k - wy(i)) + (a + L * k - previo) * .01; if (d < mejor && a + L * k >= previo) { mejor = d; s = a + L * k; } } previo = s; return s; });
  return { l, s, ruta, ids, metro, de: new Set(ids), cod: D.lineas[l][0], hacia: D.lineas[l][2].split(' - ')[1 - s] };
})();
let A = recorre(0, 0); // la línea que manda: la 102 cuenta la historia y después es la que elijas
const CASA = A.ids.findIndex(i => NOMBRE[i] === 'Maipú con Juan José Latorre'); // la parada de la historia, en pleno centro
const en = s => { const v = A.ruta.v; let a = 0, b = v.length - 1; while (b - a > 1) { const m = (a + b) >> 1; v[m][2] <= s ? a = m : b = m; } const k = (s - v[a][2]) / (v[b][2] - v[a][2] || 1); return [mete(v[a][0], v[b][0], k), mete(v[a][1], v[b][1], k)]; };
/* Los nombres de las calles salen de los paraderos: dos seguidos en la misma calle dicen por dónde va y con qué ángulo */
const CALLES = (() => { const g = new Map(); NOMBRE.forEach((x, i) => { const c = x.split(' con ')[0]; (g.get(c) || g.set(c, []).get(c)).push(i); }); const s = [];
  g.forEach((ids, c) => ids.forEach(i => { let q = -1, d = 620; ids.forEach(j => { const e = Math.hypot(wx(i) - wx(j), wy(i) - wy(j)); if (j > i && e > 90 && e < d) { d = e; q = j; } }); if (q >= 0) s.push([c, (wx(i) + wx(q)) / 2, (wy(i) + wy(q)) / 2, wx(q) - wx(i), wy(q) - wy(i), ids.length]); })); return s.sort((a, b) => b[5] - a[5]); })();
const APARECE = Array.from({ length: n }, (_, i) => tramo(-11500, 6500, wy(i)) * .75 + ((i * 7919) % 101) / 101 * .15);
const Y0 = -15989, corto = s => s.replace('Juan José Latorre', 'Latorre').replace('Av. Pedro Aguirre Cerda', 'Pedro Aguirre Cerda');

/* Qué recorridos paran en cada paradero, para saber por cuáles anda la mano */
const PARAN = REC.map(r => new Set(D.paradas[r.l][r.s]));
REC.forEach(r => { r.w = r.mira = 0; }); // w: cuánto se la está mirando, de 0 a 1. mira: lo mismo, ya apagado si la página va de viaje
const S = { tl: 0, puestos: false, corre: false, s: 0, v: 0, para: 0, pide: [], casa: false, linea: -1, dice: null, anillo: 0, donde: -1, num: 0, prox: -1, tprox: 0, hasta: -1, llega: 1, avisos: [], acuse: new Resorte(0, .3), mira: null, boton: null, tapada: false, baja: 0, duda: 0 };
const cam = { ls: new Resorte(Math.log(.4), .4), x: new Resorte(0, .55), y: new Resorte(0, .55), sigue: true }, V = { s: 1, cx: 0, cy: 0, ox: 0, oy: 0, giro: true };
let ORDEN = [...REC.filter(r => r !== A.ruta), A.ruta]; // la ruta que manda se dibuja al final, encima de las otras
let casa = null, tel = null, ui = null, k = 0, colorClave = '', col = [], colTxt = [];

const px = (x, y) => V.giro ? [V.ox + (y - V.cy) * V.s, V.oy - (x - V.cx) * V.s] : [V.ox + (x - V.cx) * V.s, V.oy + (y - V.cy) * V.s];
const mundo = (a, b, c = V) => c.giro ? [c.cx - (b - c.oy) / c.s, c.cy + (a - c.ox) / c.s] : [c.cx + (a - c.ox) / c.s, c.cy + (b - c.oy) / c.s];
let altoForm = 0;
const zona = () => M.celular ? { x: M.ancho / 2, y: M.alto * .3 } : M.alto <= 500 ? { x: (M.ancho - 344) / 2, y: (M.alto - altoForm) / 2 } /* acostado: entre las líneas y el formulario */ : { x: (M.ancho - 344) / 2, y: 72 + (M.alto - 232) / 2 }; // el centro libre del mapa abierto, sin el teléfono ni la hoja
function camara() { // de la ciudad completa a la calle: el zoom va en escala logarítmica y hacia un punto fijo
  const s1 = Math.exp(cam.ls.v), z = zona(), O = [M.ancho / 2, M.alto / 2], a = mundo(...O, casa), g = V.giro, b = g ? [cam.x.v - (O[1] - z.y) / s1, cam.y.v + (O[0] - z.x) / s1] : [cam.x.v + (O[0] - z.x) / s1, cam.y.v + (O[1] - z.y) / s1];
  V.s = Math.exp(mete(Math.log(casa.s), Math.log(s1), k)); const w = Math.abs(s1 - casa.s) < 1e-4 ? k : (1 / casa.s - 1 / V.s) / (1 / casa.s - 1 / s1);
  V.cx = mete(a[0], b[0], w); V.cy = mete(a[1], b[1], w); V.ox = O[0]; V.oy = O[1];
}
const tono = () => col[A.l]; // cada línea con su color oficial
const apunta = () => { const [x, y] = en(S.s); cam.x.meta = x; cam.y.meta = y; };

/* ---------- lo que pasa: pedir, avisar, detenerse ---------- */
const nom = j => corto(NOMBRE[A.ids[j]]), sentido = () => t(A.s ? 'voybus.pasajero.vuelta' : 'voybus.pasajero.ida');
function dice(c, d) { S.dice = [c, d]; document.querySelectorAll('[data-estado=voybus]').forEach(e => { e.textContent = t(c, { l: A.cod, s: sentido().toLowerCase(), b: A.hacia, ...(d?.j >= 0 ? { p: nom(d.j) } : d) }); }); }
const primera = () => S.pide.filter(p => p.e !== 'atendida').sort((a, b) => a.j - b.j)[0];
const sigue = () => A.metro.findIndex((s, i) => i > 0 && s > S.s + 20); // la micro parte en el primero
function proxima() { // en qué paradero va y cuál viene, como lo ve el conductor en la app
  const j = sigue(), a = j < 0 ? A.metro.length - 1 : Math.max(0, j - 1); S.prox = j; document.querySelectorAll('[data-actual]').forEach(e => { e.textContent = t('voybus.tel.actual', { p: nom(a) }); });
  const num = String(A.l + 1).padStart(2, '0'); [['bus', `BUS0${num}`], ['micro', t('voybus.tel.micro', { l: A.cod, s: sentido() })], ['ida', `${D.lineas[A.l][2]} · DEMO${num}`]].forEach(([q, x]) => document.querySelectorAll(`[data-${q}]`).forEach(e => { e.textContent = x; }));
  document.querySelectorAll('[data-avanzar]').forEach(e => { const va = S.hasta >= 0 || primera(); e.textContent = j < 0 ? t('voybus.tel.fin') : t('voybus.tel.avanzar', { p: nom(j) }); if (e.tagName === 'BUTTON') e.disabled = j < 0 || !!va; });
}
const ahora = () => new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
function pide(j) {
  if (S.pide.some(p => p.j === j && p.e !== 'atendida')) { dice('voybus.e.repetida'); return false; }
  if (!j || A.metro[j] < S.s + 12) { dice('voybus.e.atras'); return false; }
  S.hasta = -1; S.pide = [{ j, e: 'pendiente', id: ++S.num, t: 0, hora: ahora() }, ...S.pide].slice(0, 3); avisa(A.metro[j]); dice('voybus.e.pide', { j }); telefono(); proxima(); M.pide(); return true;
}
/* El aviso viaja por la línea desde donde se pidió hasta la micro. Son dos resortes: la punta sale primero y la cola la sigue, y entre las dos los paraderos están encendidos.
   Las dos van hacia donde está la micro en ese momento, así que no importa que ella ande. Cada pedido tiene el suyo. */
const BORDE = 26, avisa = m => { if (quieto()) return; if (S.avisos.length > 2) S.avisos.shift(); const m0 = m + 2 * BORDE / V.s; S.avisos.push({ de: m, punta: new Resorte(m0, .85), cola: new Resorte(m0, 1.35), llego: false }); }; // parte un poco antes, para que el paradero de al lado también se encienda
const encendido = m => { let e = 0; const b = BORDE / V.s; for (const { de, punta: { v: p }, cola: { v: c } } of S.avisos) if (m < de && m > p - b && m < c + b) e = Math.max(e, tramo(p - b, p + b, m) * (1 - tramo(c - b, c + b, m)) * limita((c - p) / b)); return e; };
function viajaAviso(dt) { // devuelve si alguno sigue en camino
  for (const a of S.avisos) {
    a.punta.meta = a.cola.meta = S.s; const fino = 1 / V.s; a.punta.paso(dt, fino); a.sigue = a.cola.paso(dt, fino);
    if (!a.llego && a.punta.v - S.s < BORDE / V.s) { a.llego = true; S.acuse.vel = 6; const [x, y] = px(...en(S.s)); onda(x, y, .6); } // la micro acusa recibo
  }
  if (S.avisos.some(a => !a.sigue)) S.avisos = S.avisos.filter(a => a.sigue); return S.acuse.paso(dt, .002) || S.avisos.length > 0;
}
/* La línea que pasa por el paradero más cercano a la mano se ve completa y las demás bajan un poco. Solo mira: no elige nada.
   Si por ahí pasan varias, gana la que ya se estaba viendo y después la de la micro, para que no salte de una a otra. Una mano que cruza rápido no prende nada. */
const viajando = () => M.saltando || Math.abs(M.u.meta - Math.round(M.u.meta)) > 1e-6 || Math.abs(M.u.v - Math.round(M.u.v)) > .001;
function miraLinea(b) {
  if (quieto() || S.tl < 3.5 || viajando()) return null; if (S.boton) return S.boton;
  if (S.linea >= 0 || S.tapada || mano.f * mano.calma < .4) return null;
  if (S.donde >= 0) return A.ruta; // ahí se lee el nombre de un paradero suyo: que la línea sea la misma
  const x0 = mano.x, y0 = mano.y + mano.dy; let i = -1, d = (S.mira ? 44 : 32) ** 2; for (let q = 0; q < n; q++) { const e = (b.x[q] - x0) ** 2 + (b.y[q] - y0) ** 2; if (e < d) { d = e; i = q; } }
  if (i < 0) return null; if (S.mira && PARAN[REC.indexOf(S.mira)].has(i)) return S.mira; if (mano.v > .4) return null;
  return A.de.has(i) ? A.ruta : REC.find((_, q) => PARAN[q].has(i)) || null;
}
/* Devuelve si algo cambió. En reposo el cuadro se pide aparte: si avanza() dijera que la historia sigue, el motor botaría las parejas ya buscadas */
const ESPERA = .14; // cuánto tiene que quedarse la mano en otra línea para cambiar: donde se juntan muchas, no parpadea
function alumbra(dt, b) {
  const va = miraLinea(b); let cambio = false, baja = 0;
  if (va === S.mira) S.duda = 0; else if (!S.mira || S.boton || viajando() || quieto() || (S.duda += dt) >= ESPERA) { S.mira = va; S.duda = 0; } else cambio = true;
  for (const r of REC) {
    const meta = r === S.mira ? 1 : 0; if (r.w !== meta) { r.w += (meta - r.w) * (1 - Math.exp(-dt / (meta ? .08 : .17))); if (Math.abs(meta - r.w) < .004 || quieto()) r.w = meta; cambio = true; }
    const m = r.w * (viajando() ? mano.calma : 1); if (m !== r.mira) { r.mira = m; cambio = true; } baja = Math.max(baja, m);
  }
  S.baja = baja; return cambio;
}
const olvida = () => { if (S.donde >= 0) { S.donde = -1; M.pide(); } }; // al irse a un botón o fuera de la ventana, el paradero que se apuntaba se suelta
addEventListener('pointermove', e => { S.tapada = !!e.target.closest?.('a,button,select,input,form,.tel,.texto,#barra,#lista'); if (S.tapada) olvida(); }, { passive: true });
document.documentElement.addEventListener('pointerleave', olvida);
function telefono() {
  document.querySelectorAll('.tel ul').forEach(ul => {
    const vivo = ul.closest('[data-vivo]'), hay = new Set(S.pide.map(p => String(p.id))); ul.querySelectorAll('li').forEach(li => { if (!hay.has(li.dataset.id)) li.remove(); });
    if (!S.pide.length) { ul.innerHTML = `<li class="vacio"><b>${t('voybus.tel.vacio')}</b><span>${t('voybus.tel.vacioNota')}</span></li>`; return; } ul.querySelector('.vacio')?.remove();
    [...S.pide].reverse().forEach(p => {
      let li = ul.querySelector(`[data-id="${p.id}"]`); if (!li) { li = document.createElement('li'); li.dataset.id = p.id; li.innerHTML = '<i></i><em></em><b></b><small></small>'; if (vivo) { const b = document.createElement('button'); b.type = 'button'; b.onclick = () => { const q = S.pide.find(q => q.id === p.id); q.e = q.e === 'pendiente' ? 'reconocida' : 'atendida'; telefono(); proxima(); M.pide(); }; li.append(b); } ul.prepend(li); }
      if (li.dataset.e && li.dataset.e !== p.e) acusa(li.children[1]); li.dataset.e = p.e; ['#' + p.id, t(`voybus.tel.${p.e}`), NOMBRE[A.ids[p.j]], p.hora].forEach((x, i) => { li.children[i].textContent = x; });
      const b = li.querySelector('button'); if (b) { b.hidden = p.e === 'atendida'; b.textContent = t(p.e === 'pendiente' ? 'voybus.tel.reconocer' : 'voybus.tel.atender'); b.setAttribute('aria-label', `${b.textContent}: ${NOMBRE[A.ids[p.j]]}`); }
    });
  });
}
/* Al cambiar de estado, la etiqueta llega un poco más grande y se asienta, mientras su color cambia por CSS. Una vez, y nada más se mueve */
const acusa = e => { if (!quieto()) e.animate?.([{ transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.23, 1, .32, 1)' }); };
/* Elegir una línea, o su ida o su vuelta, cambia todo a ese recorrido: la micro, el teléfono y los paraderos. Su micro aparece en el paradero suyo más cercano a lo que estás mirando. */
const marca = () => [['linea', 'l'], ['sentido', 's']].forEach(([q, v]) => document.querySelectorAll(`[data-${q}]`).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset[q] === A[v]))));
function cambia(l, s) { S.avisos = []; A = recorre(l, s); ORDEN = [...REC.filter(r => r !== A.ruta), A.ruta]; marca(); }
function elige(l, s = A.s) {
  if (l === A.l && s === A.s && S.linea === l) { S.linea = -1; dice('voybus.e.toca'); suelta(true); M.pide(); return; } // otra vez la misma: se ven todas las líneas de nuevo
  if (l !== A.l || s !== A.s) {
    const z = zona(), [x, y] = mundo(z.x, z.y); cambia(l, s); let j = 0, d = 1e9; A.ids.slice(0, -5).forEach((i, q) => { const e = Math.hypot(wx(i) - x, wy(i) - y); if (e < d) { d = e; j = q; } });
    Object.assign(S, { tl: 99, corre: false, s: A.metro[j], v: 0, para: 0, pide: [], casa: false, hasta: -1, anillo: 0, donde: -1, llega: quieto() ? 1 : 0 }); telefono(); proxima(); pasajero();
  }
  S.linea = l; dice('voybus.e.linea'); suelta(true); M.pide();
}
function pasajero() { // las próximas paradas de esa línea, para pedir sin tocar el mapa
  if (!ui) return; const j = sigue(), fin = j < 0, g = ui.sel, v = +g.value; ui.pedir.textContent = t(fin ? 'voybus.pasajero.reiniciar' : M.celular ? 'voybus.pasajero.pedirCel' : 'voybus.pasajero.pedir'); ui.pedir.setAttribute('aria-label', t(fin ? 'voybus.pasajero.reiniciar' : 'voybus.pasajero.pedir')); g.disabled = fin; if (fin) return;
  const ids = A.ids.map((_, i) => i).slice(j, j + 24); g.innerHTML = ids.map(i => `<option value="${i}">${NOMBRE[A.ids[i]]}</option>`).join(''); g.value = ids.includes(v) ? v : ids[Math.min(4, ids.length - 1)];
}

/* Dibujar letras giradas en cada cuadro es lo más caro del mapa. Cada texto se dibuja una vez y después solo se mueve su imagen. */
const LETRAS = new Map(), ANCHOS = new Map(), regla = document.createElement('canvas').getContext('2d'), letra = (peso, px) => `${peso} ${px}px "Hanken Grotesk", sans-serif`;
const largo = (txt, peso = 600) => { const k = peso + txt; let w = ANCHOS.get(k); if (w === undefined) { regla.font = letra(peso, 15); ANCHOS.set(k, w = regla.measureText(txt).width); } return w; };
let nuevas = 0; // de a dos por cuadro: como van apareciendo de a poco, no se nota
function rotula(c, txt, peso, color, halo = '', px = 15) {
  const k = [txt, peso, color, halo, px].join('|'); let q = LETRAS.get(k);
  if (!q) { if (halo && !M.repintando && ++nuevas > 2) return; if (LETRAS.size > 160) LETRAS.clear(); const e = document.createElement('canvas'), w = Math.ceil(largo(txt, peso) * px / 15) + 12, h = Math.ceil(px * 1.7); e.width = w * 2; e.height = h * 2; const g = e.getContext('2d'); g.scale(2, 2); g.font = letra(peso, px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (halo) { g.lineWidth = 5; g.strokeStyle = halo; g.strokeText(txt, w / 2, h / 2); } g.fillStyle = color; g.fillText(txt, w / 2, h / 2); LETRAS.set(k, q = { e, w, h }); }
  c.drawImage(q.e, -q.w / 2, -q.h / 2, q.w, q.h);
}
document.fonts.addEventListener('loadingdone', () => { LETRAS.clear(); ANCHOS.clear(); M.pide(); });

/* Los colores de las 13 líneas, sobre la tierra de ese momento */
const tine = () => { if (colorClave !== M.color.fondo) { colorClave = M.color.fondo; col = D.lineas.map(l => visible(l[1], tonos().tierra)); } };
const hasta = (r, m) => { const p = []; for (let j = 0; j < r.v.length; j++) { const [x, y, s] = r.v[j]; if (s > m && j) { const [ax, ay, a] = r.v[j - 1], q = (m - a) / (s - a || 1); p.push(...px(mete(ax, x, q), mete(ay, y, q))); break; } p.push(...px(x, y)); } if (p.length < 4) p.push(p[0], p[1]); return p; }; // el recorrido dibujado hasta el metro m, en px
/* Cuánto se ve de cada recorrido: lo mismo para dibujarlo y para entregarlo a la pantalla siguiente */
const asoma = r => suave(tramo(1 + r.l * .07, 2.1 + r.l * .07, S.tl));
const trazoDe = r => ({ g: mete(M.celular ? 1.4 : 2, M.celular ? 3 : 3.5, k) * mete(1, 1.8, r.gordo || 0), a: mete(.16, r === A.ruta ? 1 : mete(1, mete(.66, .85, k), suave(tramo(3, 3.5, S.tl))), r.luz ?? 1) * bajaDe(r) });
const grueso = r => trazoDe(r).g * mete(1, 1.9, r.mira), miradas = () => S.baja > 0 ? REC.filter(r => r.mira > 0).sort((a, b) => (a === S.mira) - (b === S.mira)) : []; // la que se mira va por encima de todas
const placa = () => { const [x, y] = px(...en(S.s)), e = S.tl > 3.1 ? sale(tramo(3.1, 3.5, S.tl)) * mete(.4, 1, sale(S.llega)) * (1 + S.acuse.v) : 0, w = mete(M.celular ? 40 : 48, 64, k) * e, h = mete(M.celular ? 22 : 26, 34, k) * e; return { x, y, w, h, e }; };
/* Las líneas del mapa. Trazarlas todas es lo que más pesa, así que quietas se guardan en una copia: con la mano encima solo se dibuja de nuevo la que se mira */
const enMundo = c => { const s = V.s; if (V.giro) c.transform(0, -s, s, 0, V.ox - V.cy * s, V.oy + V.cx * s); else c.transform(s, 0, 0, s, V.ox - V.cx * s, V.oy - V.cy * s); c.lineJoin = c.lineCap = 'round'; };
const recorrido = (c, a) => { c.strokeStyle = tono(); c.globalAlpha = a; c.lineWidth = mete(M.celular ? 3 : 4.5, 8, k) / V.s; c.setLineDash([Math.max(1, S.s), A.ruta.L * 2]); c.stroke(A.ruta.trazo); }; // lo que ya recorrió la micro
const HALO = 6, apaga = () => document.documentElement.dataset.contrast === 'high' ? .4 : .72; // las demás bajan bastante (menos con alto contraste) y la que se mira lleva un borde del color de la tierra: el azul de la 102 no la tapa
const bajaDe = r => S.linea >= 0 && r === A.ruta ? 1 : 1 - apaga() * S.baja * (1 - r.mira); // cuánto se apaga una línea mientras se mira otra. La elegida no se apaga
function trazaLineas(c, a, foco) {
  c.save(); enMundo(c);
  for (const r of ORDEN) { const q = asoma(r), z = trazoDe(r); if (q <= 0) continue; c.strokeStyle = col[r.l]; c.lineWidth = z.g / V.s; c.globalAlpha = a * z.a; c.setLineDash(q < 1 ? [r.L * q, r.L] : []); c.stroke(r.trazo); }
  if (foco > 0) recorrido(c, a * foco * bajaDe(A.ruta)); c.restore();
}
const copiaL = { e: null, clave: '', vista: '' };
function copiaLineas() { // se arma recién cuando dos cuadros seguidos piden lo mismo: con la micro andando no vale la pena
  const clave = [M.ancho, M.altoLienzo, M.dpr, M.color.clave, V.s, V.ox, V.oy, V.cx, V.cy, A.l, A.s, S.s].join(); if (copiaL.clave === clave) return copiaL.e; if (copiaL.vista !== clave) { copiaL.vista = clave; return null; }
  const e = copiaL.e ||= document.createElement('canvas'), w = Math.round(M.ancho * M.dpr), h = Math.round(M.altoLienzo * M.dpr), g = e.getContext('2d'), baja = S.baja, m = REC.map(r => r.mira); if (e.width !== w || e.height !== h) { e.width = w; e.height = h; }
  S.baja = 0; REC.forEach(r => { r.mira = 0; }); g.setTransform(M.dpr, 0, 0, M.dpr, 0, 0); g.clearRect(0, 0, M.ancho, M.altoLienzo); trazaLineas(g, 1, 1); S.baja = baja; REC.forEach((r, i) => { r.mira = m[i]; }); copiaL.clave = clave; return e;
}
const crece = (b, i, r, e, cuanto = 1.6) => { b.r[i] = Math.max(b.r[i], r * mete(1, cuanto, e)); };
const escena = {
  id: 'voybus', reacciona: true, n, contada: false, nombre: () => t('voybus.nombre'),
  acomoda() { // el teléfono de la portada se muestra solo si cabe sin tapar el texto
    const s = document.querySelector('#voybus'), rem = parseFloat(getComputedStyle(document.documentElement).fontSize); s.classList.remove('sin-tel');
    const c = s.querySelector('.vb-casa').getBoundingClientRect(), x = s.querySelector('.texto').getBoundingClientRect(), h = s.querySelector('h1').getBoundingClientRect();
    s.classList.toggle('sin-tel', M.celular ? c.bottom > h.top - 8 || M.ancho < 340 : x.width < 21 * rem || c.top < s.querySelector('.marco').getBoundingClientRect().top + 8 || M.alto < 560);
  },
  mide() {
    const m = this.marco, cel = M.celular; V.giro = !cel;
    casa = cel ? { giro: false, s: (m.h - 40) / 9800, cx: 900, cy: -3300, ox: m.x + m.w * .7, oy: m.y + (m.h - 40) / 2 } : { giro: true, s: Math.min(m.w / 15800, m.h / 4700), cx: 250, cy: -2700, ox: m.x + m.w / 2, oy: m.y + m.h / 2 };
    if (!cam.lista) { cam.ls.fija(Math.log(cel ? .27 : .4)); cam.lista = true; } colorClave = ''; k = limita(M.k.v); camara();
    if (S.dice) dice(...S.dice); telefono(); pasajero(); proxima(); if (ui) ui.H = null;
    const c = document.querySelector('#voybus .vb-casa'), q = c.firstElementChild, t = c.parentElement.getBoundingClientRect(), v = c.style.transform; c.style.transform = ''; const r = q.getBoundingClientRect(), z = getComputedStyle(q); c.style.transform = v;
    tel = r.width ? { x: r.left, y: r.top - t.top, w: r.width, h: r.height, r: parseFloat(z.borderRadius), g: parseFloat(z.paddingLeft), b: z.getPropertyValue('--caja').trim().toLowerCase(), f: z.getPropertyValue('--papel').trim().toLowerCase() } : null; // el teléfono de la portada, para que el lienzo pueda tomar su lugar
  },
  preparaIntro() { S.puestos = true; },
  arranca(puestos = S.puestos && !S.tl) { // de cero, y si se corta a la mitad parte desde lo que se ve. Si la entrada ya puso los paraderos y se cortó yéndose a otra pantalla, al volver siguen puestos
    cambia(0, 0); S.avisos = []; Object.assign(S, { llega: 1, puestos: !!puestos, tl: puestos ? 1 : S.tl > 3 ? 2.7 : 0, corre: true, s: 0, v: 0, para: 0, pide: [], casa: true, hasta: -1, linea: -1, anillo: 0 }); this.contada = true; telefono(); dice(puestos ? 'voybus.e.lineas' : S.tl ? 'voybus.e.parte' : 'voybus.e.paraderos', !puestos && S.tl ? { j: 0 } : null);
  },
  final() { cambia(0, 0); Object.assign(S, { llega: 1, puestos: false, linea: -1, tl: 99, corre: false, s: A.metro[CASA], v: 0, para: 0, casa: false, hasta: -1, anillo: 0, pide: [{ j: CASA, e: 'atendida', id: ++S.num, t: 9, hora: ahora() }] }); apunta(); cam.x.fija(cam.x.meta); cam.y.fija(cam.y.meta); telefono(); dice('voybus.e.para', { j: CASA }); pasajero(); proxima(); },
  pausa() {},
  avanza(dt, kk) {
    k = kk; let vivo = false; if (!S.corre && S.tl < 90 && !this.contada) return false;
    const antes = S.tl; if (S.tl < 90) { S.tl += dt; vivo = S.tl < 4 || S.casa; if (S.tl > 4 && !S.casa) S.tl = 99; }
    if (alumbra(dt, this.b)) { if (viajando()) vivo = true; else M.pide(); }
    const cruza = v => antes < v && S.tl >= v; if (S.corre) { if (cruza(1)) dice('voybus.e.lineas'); if (cruza(3)) dice('voybus.e.parte', { j: 0 }); }
    if (S.casa && !S.pide.length && S.tl > 3.4 && S.s > A.metro[CASA] * .34) pide(CASA);
    // la micro acelera y frena de verdad, así que una parada nueva a mitad de camino no la hace saltar
    const pp = primera(), p = S.hasta >= 0 && !(pp?.j <= S.hasta) ? { j: S.hasta, solo: true } : pp, meta = p ? A.metro[p.j] : S.casa ? A.metro[CASA] : null, lento = k > .5, vm = lento ? 760 : 4600, ac = lento ? 900 : 4200;
    if (S.para > 0) { S.para -= dt; vivo = true; if (S.para <= 0) pasajero(); }
    else if (meta !== null && S.tl > 3.4) { const d = meta - S.s, tope = Math.min(vm, Math.sqrt(2 * ac * Math.max(0, d)) + 12); S.v += limita(tope - S.v, -ac * 3 * dt, ac * dt); S.s = Math.min(meta, S.s + S.v * dt); vivo = true; if (meta - S.s < .8 && p) { S.v = 0; S.para = 1.1; S.anillo = p.solo ? 0 : 1; p.e = 'atendida'; S.casa = false; S.corre = false; S.hasta = -1; dice(p.solo ? 'voybus.e.quedo' : 'voybus.e.para', { j: p.j }); telefono(); proxima(); } }
    if (viajaAviso(dt)) vivo = true;
    for (const q of S.pide) if (q.e === 'pendiente') { q.t += dt; vivo = true; if (q.t > 1.3 && !q.av) { q.av = true; dice('voybus.e.llega'); } if (q.t > (k > .5 ? 4 : 2.2)) { q.e = 'reconocida'; telefono(); } }
    if ((S.tprox += dt) > .28 && sigue() !== S.prox) { S.tprox = 0; proxima(); if (document.activeElement !== ui?.sel) pasajero(); } // el letrero cambia como mucho cuatro veces por segundo; la lista de paraderos no, mientras alguien la usa
    if (S.llega < 1) { S.llega = Math.min(1, S.llega + dt / .35); vivo = true; }
    for (const r of REC) { // la elegida se prende y las demás se apagan de a poco
      const luz = S.linea < 0 ? 1 : r.l !== S.linea ? 0 : r === A.ruta ? 1 : .5, gordo = S.linea >= 0 && r === A.ruta ? 1 : 0, p = quieto() ? 1 : dt / .3, va = (v, m) => v < m ? Math.min(m, v + p) : Math.max(m, v - p);
      if (r.luz !== luz || r.gordo !== gordo) { r.luz = va(r.luz ?? luz, luz); r.gordo = va(r.gordo ?? gordo, gordo); vivo = true; }
    }
    if (S.anillo > 0) { S.anillo = Math.max(0, S.anillo - dt / .9); vivo = true; }
    if (cam.sigue && S.s > 0) apunta(); const lim = [cam.x.paso(dt, .3), cam.y.paso(dt, .3), cam.ls.paso(dt, .0008)]; if (k > .001 && lim.some(Boolean)) vivo = true;
    camara(); if (S.mapa || nuevas > 2) vivo = true; return vivo;
  },
  puntos(b, fin) {
    const tl = fin ? 99 : S.tl, r0 = mete(M.celular ? 1.7 : 2.5, M.celular ? 4 : 5, k), foco = suave(tramo(3, 3.5, tl)), pedidas = new Set(S.pide.filter(p => p.e !== 'atendida').map(p => A.ids[p.j])), sel = S.linea >= 0, hay = !fin && (mano.f * mano.calma > .004 || mano.ondas.length > 0), R = M.celular ? 64 : 78, mira = !fin && S.mira && PARAN[REC.indexOf(S.mira)], bajan = 1 - (apaga() - .22) * S.baja;
    for (let i = 0; i < n; i++) {
      const [x, y] = px(wx(i), wy(i)), a = S.puestos || fin ? 1 : sale(tramo(APARECE[i], APARECE[i] + .35, tl)), suya = A.de.has(i); b.x[i] = x; b.y[i] = y;
      b.r[i] = r0 * a * (suya ? 1.15 : 1) * (pedidas.has(i) ? 1.9 : 1) * (i === S.donde ? 1.6 : 1); b.a[i] = suya ? 1 : mete(1, sel ? .4 : .72, foco); b.c[i] = pedidas.has(i) || i === S.donde ? 1 : 0;
      if (hay) { const e = Math.min(1, cerca(x, y, R) + .7 * golpe(x, y)); if (e > 0) crece(b, i, r0 * a * (suya ? 1.15 : 1), e); } // los paraderos que la mano tiene cerca
      if (S.baja > 0 && !fin) b.a[i] = mira?.has(i) ? mete(b.a[i], 1, S.mira.mira) : b.a[i] * bajan; // los de esa línea quedan y los demás bajan con sus líneas
    }
    if (!fin && S.avisos.length) for (let j = 0; j < A.ids.length; j++) { const e = encendido(A.metro[j]); if (e > .01) { const i = A.ids[j]; crece(b, i, r0 * 1.15, e, 1.8); if (e > .3) b.c[i] = 1; } }
  },
  /* Los materiales que pasan a la pantalla siguiente: los recorridos, el teléfono y la micro */
  lineas() {
    tine(); const l = ORDEN.filter(r => asoma(r) > 0).map(r => ({ p: hasta(r, r.L * asoma(r)), c: col[r.l], ...trazoDe(r) })), foco = suave(tramo(3, 3.5, S.tl));
    if (foco > 0) l.push({ p: hasta(A.ruta, Math.max(1, S.s)), g: mete(M.celular ? 3 : 4.5, 8, k), c: tono(), a: foco * bajaDe(A.ruta) });
    for (const r of miradas()) l.push({ p: hasta(r, r.L), g: grueso(r), c: col[r.l], a: r.mira, pieza: 0, h: grueso(r) + HALO, ch: tonos().tierra }); // va pegada a la primera pieza y no se empareja: así mirar una línea no cambia el viaje de las demás
    return l.length ? l : ORDEN.map(r => ({ p: hasta(r, r.L), c: col[r.l], g: M.celular ? 1.4 : 2, a: 0 })); // si se baja antes de que se dibujen, salen de sus calles
  },
  piezas() {
    tine(); const q = placa(), micro = { id: 'micro', x: q.x - q.w / 2, y: q.y - q.h / 2, w: q.w, h: q.h, r: q.h / 2.6, f: tono(), b: null, a: q.e, s: 1, fugaz: 1 };
    return tel ? [{ id: 'telefono', ...tel, a: 1, s: 1 }, micro] : [micro];
  },
  /* La tierra también es material: se corre hasta tapar el mar y va tomando el color de la pantalla siguiente */
  campo(c, q) { S.mapa = false; nuevas = 0; corre(c, q, V, this.id); },
  sigue(q, cajas, tope) { const c = document.querySelector('#voybus .vb-casa'); c.parentElement.classList.toggle('viaja', !!cajas); if (!cajas) lleva(c); else if (tel) lleva(c, tel, cajas[0], tope, 1 - tramo(.02, .24, q), true); },
  debajo(c, a, viaja) { // el mapa y encima las líneas, cada una en su color oficial
    if (viaja) return; tine();
    S.mapa = mapa(c, a, V, k < .0005);
    const s = V.s, foco = suave(tramo(3, 3.5, S.tl)), quietas = k < .0005 && S.tl >= 99 && S.linea < 0 && !REC.some(r => (r.luz ?? 1) < 1 || r.gordo) && copiaLineas();
    if (quietas) { c.save(); c.globalAlpha = a * (1 - apaga() * S.baja); c.drawImage(quietas, 0, 0, M.ancho, M.altoLienzo); c.restore(); } else trazaLineas(c, a, foco);
    const l = miradas(); if (!l.length) return; c.save(); enMundo(c);
    for (const r of l) { c.globalAlpha = a * r.mira; c.strokeStyle = tonos().tierra; c.lineWidth = (grueso(r) + HALO) / s; c.stroke(r.trazo); c.strokeStyle = col[r.l]; c.lineWidth = grueso(r) / s; c.stroke(r.trazo); }
    if (A.ruta.mira > 0) recorrido(c, a * foco * A.ruta.mira); c.restore();
  },
  encima(c, a, viaja) {
    nuevas = 0; if (viaja) tine();
    const cajas = [], choca = q => cajas.some(o => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1]), W = M.ancho, H = M.altoLienzo, { fondo, tinta } = M.color;
    c.lineJoin = 'round';
    const halo = tonos().tierra, pega = (txt, x, y, peso, color, op = 1, giro = 0) => { c.save(); c.translate(x, y); c.rotate(giro); c.globalAlpha = a * op; rotula(c, txt, peso, color, halo); c.restore(); };
    const { x: mx, y: my, w: mw, h: mh, e } = placa(), hay = S.tl > 3.1;
    if (hay) cajas.push([mx - mw / 2 - 6, my - mh / 2 - 6, mx + mw / 2 + 6, my + mh / 2 + 6]);
    // el nombre de la parada pedida, o de la que estás apuntando
    const rot = i => { const [x, y] = px(wx(i), wy(i)), txt = k > .5 ? NOMBRE[i] : corto(NOMBRE[i]); const w = largo(txt) + 24, al = V.giro ? 0 : 1, lx = limita(x - al * (w / 2 + mw / 2 + 8), w / 2 + 8, W - w / 2 - 8), cy = y + (al && lx + w / 2 < x - mw / 2 ? 0 : mh / 2 + 26); if (k < .5 && tel && lx - w / 2 < tel.x + tel.w && lx + w / 2 > tel.x && cy - 15 < tel.y + tel.h && cy + 15 > tel.y) return () => {}; /* con la letra al máximo caería detrás del teléfono, que ya dice qué parada es */ cajas.push([lx - w / 2 - 4, cy - 18, lx + w / 2 + 4, cy + 18]); // siempre hacia el mar, donde no tapa nada
      return () => { c.globalAlpha = a; c.fillStyle = tinta; c.beginPath(); c.roundRect(lx - w / 2, cy - 15, w, 30, 15); c.fill(); c.save(); c.translate(lx, cy + 1); rotula(c, txt, 600, fondo); c.restore(); }; };
    const rotulos = [], u = S.pide[0]; if (S.donde >= 0) rotulos.push(rot(S.donde)); else if (u && hay) rotulos.push(rot(A.ids[u.j]));
    const calles = tramo(.16, .26, V.s) * tramo(.3, .9, k); // al acercarse aparecen los nombres de las calles
    if (calles > 0) { const ya = new Map(); for (const [txt, x, y, dx, dy] of CALLES) {
      const [sx, sy] = px(x, y); if (sx < -60 || sx > W + 60 || sy < 40 || sy > H) continue; let g = V.giro ? Math.atan2(-dx, dy) : Math.atan2(dy, dx); if (g > 1.58) g -= Math.PI; if (g < -1.56) g += Math.PI;
      const v = ya.get(txt); if (v && v.some(q => Math.hypot(q[0] - sx, q[1] - sy) < 420)) continue; const w = largo(txt, 500), ax = Math.abs(Math.cos(g)) * w / 2 + 12, ay = Math.abs(Math.sin(g)) * w / 2 + 12, ox = Math.sin(g) * 16, oy = -Math.cos(g) * 16, q = [sx + ox - ax, sy + oy - ay, sx + ox + ax, sy + oy + ay]; if (choca(q)) continue;
      cajas.push(q); (v || ya.set(txt, []).get(txt)).push([sx, sy]); pega(txt, sx + ox, sy + oy, 500, tinta, calles * .86, g); } }
    rotulos.forEach(g => g());
    if (S.anillo > 0 && !quieto()) { c.globalAlpha = a * S.anillo; c.strokeStyle = tono(); c.lineWidth = 2; c.beginPath(); c.arc(mx, my, mw / 2 + (1 - S.anillo) * 34, 0, 6.2832); c.stroke(); c.globalAlpha = a; }
    if (hay) { c.globalAlpha = a * e; c.fillStyle = tono(); c.strokeStyle = fondo; c.lineWidth = 3; c.beginPath(); c.roundRect(mx - mw / 2, my - mh / 2, mw, mh, mh / 2.6); if (!viaja) { c.stroke(); c.fill(); } const o = viaja && viaja.at(-1); c.save(); c.translate(o ? o.x + o.w / 2 : mx, (o ? o.y + o.h / 2 : my) + 1); const z = mete(15, 17, k) * e / 17; c.scale(z, z); rotula(c, A.cod, 700, sobre(tono()), '', 17); c.restore(); }
  },
  /* tocar un paradero de la línea elegida pide la parada */
  cerca(x, y, r = 24) { let mejor = -1, d = r; A.ids.forEach((i, j) => { const [a, b] = px(wx(i), wy(i)), e = Math.hypot(a - x, b - y); if (e < d) { d = e; mejor = j; } }); return mejor; },
  toca(x, y) { if (S.tl < 3.4) return false; const j = this.cerca(x, y); if (j < 0) return false; cam.sigue = true; pide(j); return true; },
  sobre(x, y) { const j = S.tl > 3.4 ? this.cerca(x, y, 18) : -1, i = j < 0 ? -1 : A.ids[j]; if (i !== S.donde) { S.donde = i; M.pide(); } return j >= 0 || this.dentro(x, y); },
  dentro(x, y) { const m = this.marco; if (x < m.x || x > m.x + m.w || y < m.y || y > m.y + m.h) return false; let d = 1e9; for (let i = 0; i < n; i++) d = Math.min(d, Math.hypot(this.b.x[i] - x, this.b.y[i] - y)); return d < 48; },
};
export default escena;

/* ---------- el proyecto abierto ---------- */
const REPO = 'https://github.com/Hunter-G23/VoyBusProyect';
/* La pantalla del conductor de la app, con sus colores, su letra y sus textos (VoyBusProyect/front/src/Driver.tsx) */
export const telHTML = vivo => { const boton = vivo ? '<button type="button" class="tel-boton" data-avanzar></button>' : '<span class="tel-boton" data-avanzar></span>';
  return `<div class="tel" ${vivo ? 'data-vivo role="group" data-t-aria="voybus.tel.rol"' : 'aria-hidden="true"'} data-solido><div class="tel-pantalla">
    <div class="tel-barra"><svg class="tel-logo" viewBox="28 20 200 212" aria-hidden="true"><path fill-rule="evenodd" d="M72 24h112a40 40 0 0 1 40 40v112a24 24 0 0 1-24 24v16a16 16 0 0 1-16 16h-16a16 16 0 0 1-16-16v-16h-48v16a16 16 0 0 1-16 16H72a16 16 0 0 1-16-16v-16a24 24 0 0 1-24-24V64a40 40 0 0 1 40-40ZM158 56l-86 86h50l-24 41.57 86-86h-50Z"/></svg><b>voybus</b><span class="tel-lugar">Antofagasta</span><svg class="tel-yo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16"/><path d="M16 7a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2ZM7.5 24.5c0-4 3.800-6.5 8.5-6.5s8.5 2.5 8.5 6.5z"/></svg></div>
    <h3 data-t="voybus.tel.titulo"></h3><ul aria-live="${vivo ? 'polite' : 'off'}"></ul>
    <div class="tel-servicio"><svg class="tel-micro" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h14v13H5zM5 7.5h14M5 13h14M12 7.5V13M7 17.5v2M17 17.5v2M8 15.25h.01M16 15.25h.01"/></svg><b data-bus></b><span data-micro></span><small data-ida></small><span data-actual></span>${boton}</div>
  </div></div>`; };
escena.monta = ({ ventana, hoja }) => {
  ventana.innerHTML = `<div class="vb-lineas" data-control role="group" data-t-aria="voybus.pasajero.lineas">${D.lineas.map((l, i) => `<button type="button" data-linea="${i}" aria-pressed="false" style="--l:${l[1]};--lt:${sobre(l[1])}">${l[0]}</button>`).join('')}</div>
    <div class="vb-tel">${telHTML(true)}</div>
    <div class="vb-zoom" data-control><button type="button" data-zoom="1" data-t-aria="voybus.pasajero.acercar">+</button><button type="button" data-zoom="-1" data-t-aria="voybus.pasajero.alejar">−</button></div>
    <button type="button" class="vb-seguir" data-t="voybus.pasajero.seguir" hidden></button>
    <form class="vb-pasajero" data-control data-solido><div class="vb-cabeza"><label for="vb-donde" data-t="voybus.pasajero.donde"></label><div class="vb-sentido" role="group" data-t-aria="voybus.pasajero.sentido"><button type="button" data-sentido="0" data-t="voybus.pasajero.ida"></button><button type="button" data-sentido="1" data-t="voybus.pasajero.vuelta"></button></div></div><div class="vb-fila"><select id="vb-donde"></select><button class="boton" type="submit"></button></div><p class="estado"><span data-estado="voybus" aria-live="polite"></span> <span data-t="voybus.simulada"></span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" data-t="voybus.osm"></a></p></form>`;
  hoja.innerHTML = hojaDe('voybus', { capturas: ['mapa', 'lineas', 'vincular', 'conductor', 'qr', 'monitoreo'], dato: `${REPO}/blob/main/backend/src/database/data/antofagasta.json`, repo: REPO });
  ui = { sel: ventana.querySelector('select'), pedir: ventana.querySelector('form .boton'), seguir: ventana.querySelector('.vb-seguir'), tel: ventana.querySelector('.vb-tel'), H: null };
  M.traduce(ventana); M.traduce(hoja); telefono(); proxima(); pasajero(); if (S.dice) dice(...S.dice);
  ventana.querySelector('form').onsubmit = e => { e.preventDefault(); if (sigue() < 0) { S.s = 0; S.v = 0; S.pide = []; S.hasta = -1; telefono(); proxima(); dice('voybus.e.toca'); pasajero(); } else pide(+ui.sel.value); suelta(true); M.pide(); };
  ventana.querySelector('button[data-avanzar]').onclick = () => { S.hasta = sigue(); suelta(true); proxima(); dice('voybus.e.avanza', { j: S.hasta }); M.pide(); };
  ventana.querySelectorAll('[data-linea]').forEach(b => { b.onclick = () => { S.boton = null; elige(+b.dataset.linea); const q = b.parentElement; q.scrollTo({ left: b.offsetLeft - (q.clientWidth - b.offsetWidth) / 2, behavior: quieto() ? 'instant' : 'smooth' }); };
    const mira = si => { const r = REC.find(r => r.l === +b.dataset.linea && r.s === A.s); if (si) S.boton = r; else if (S.boton?.l === r.l) S.boton = null; M.pide(); }; // con el mouse encima o con el foco del teclado se ve por dónde anda esa micro, antes de elegirla
    b.onpointermove = e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && S.boton?.l !== +b.dataset.linea) mira(true); }; /* con el mouse quieto no: al elegir, la fila se desliza y le queda otro botón debajo */ b.onpointerleave = () => mira(false); b.onfocus = () => { if (b.matches(':focus-visible')) mira(true); }; b.onblur = () => mira(false); });
  ventana.querySelectorAll('[data-sentido]').forEach(b => { b.onclick = () => { if (+b.dataset.sentido !== A.s) elige(A.l, +b.dataset.sentido); }; }); marca();
  const zoom = (d, x, y) => { const s = limita(Math.exp(cam.ls.meta) * d, M.celular ? .06 : .1, 1.4), z = zona(); if (x !== undefined) { const [a, b] = mundo(x, y), r = V.s / s, [ca, cb] = mundo(z.x, z.y); cam.x.meta = a + (ca - a) * r; cam.y.meta = b + (cb - b) * r; suelta(false); } cam.ls.meta = Math.log(s); M.pide(); };
  ventana.querySelectorAll('[data-zoom]').forEach(b => { b.onclick = () => zoom(+b.dataset.zoom > 0 ? 1.6 : 1 / 1.6); });
  ui.seguir.onclick = () => { suelta(true); M.pide(); };
  const f = ventana.querySelector('form'); new ResizeObserver(() => { altoForm = f.offsetHeight; ventana.style.setProperty('--vb-form', `${altoForm}px`); M.pide(); }).observe(f); // en celular el teléfono va justo encima del formulario
  arrastre(document.querySelector('#ventana'), zoom);
};
const suelta = s => { cam.sigue = s; if (ui) ui.seguir.hidden = s; if (s) apunta(); };
/* Arrastrar el mapa: el dedo manda uno a uno, y al soltar sigue con la velocidad que traía */
function arrastre(v, zoom) {
  if (v.dataset.listo) return; v.dataset.listo = '1'; const dedos = new Map(); let ini = null, hist = [], movio = false, d0 = 0;
  const lee = e => { dedos.set(e.pointerId, [e.clientX, e.clientY]); };
  v.addEventListener('pointerdown', e => { if (M.abierta !== 'voybus' || e.target.closest('button,select,form,a,.tel') || e.button) return; lee(e); movio = false; hist = [[e.timeStamp, e.clientX, e.clientY]]; ini = { p: [e.clientX, e.clientY], w: mundo(e.clientX, e.clientY) }; if (dedos.size === 2) { const [a, b] = [...dedos.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  v.addEventListener('pointermove', e => {
    if (!dedos.has(e.pointerId)) { if (e.pointerType === 'mouse' && M.abierta === 'voybus') { const o = !e.target.closest('button,select,form,a,.tel') && escena.cerca(e.clientX, e.clientY, 22), i = o === false || o < 0 ? -1 : A.ids[o]; v.style.cursor = i >= 0 ? 'pointer' : 'grab'; if (i !== S.donde) { S.donde = i; M.pide(); } } return; }
    lee(e); const [a, b] = [...dedos.values()];
    if (b) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (Math.abs(d - d0) > 4) { zoom(d / d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d0 = d; movio = true; } return; }
    if (!movio && Math.hypot(e.clientX - ini.p[0], e.clientY - ini.p[1]) < 8) return; if (!movio) { movio = true; v.setPointerCapture(e.pointerId); suelta(false); v.style.cursor = 'grabbing'; ini.w = mundo(e.clientX, e.clientY); }
    const w = mundo(e.clientX, e.clientY); cam.x.fija(limita(cam.x.v + ini.w[0] - w[0], -6400, 3200)); cam.y.fija(limita(cam.y.v + ini.w[1] - w[1], Y0, 12200)); hist.push([e.timeStamp, e.clientX, e.clientY]); if (hist.length > 6) hist.shift(); M.pide();
  });
  const fin = e => { if (!dedos.delete(e.pointerId)) return; v.style.cursor = ''; if (e.type === 'pointerup' && !movio) { if (!escena.toca(e.clientX, e.clientY)) dice('voybus.e.toca'); M.pide(); return; }
    const [t0, x0, y0] = hist[0], dt = (e.timeStamp - t0) / 1000; if (movio && !dedos.size && dt > .01 && dt < .25 && !quieto()) { const vx = (e.clientX - x0) / dt / V.s, vy = (e.clientY - y0) / dt / V.s, [ax, ay] = V.giro ? [vy, -vx] : [-vx, -vy]; cam.x.vel = ax; cam.y.vel = ay; cam.x.meta = limita(cam.x.v + ax * .24, -6400, 3200); cam.y.meta = limita(cam.y.v + ay * .24, Y0, 12200); } M.pide(); };
  v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin);
  v.addEventListener('wheel', e => { if (!e.ctrlKey || M.abierta !== 'voybus') return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .01), e.clientX, e.clientY); }, { passive: false });
}
escena.alAbrir = () => { S.donde = -1; if (S.tl > 3.4) apunta(); if (M.k.v < .02) { cam.x.fija(cam.x.meta); cam.y.fija(cam.y.meta); cam.ls.fija(Math.log(M.celular ? .27 : .4)); } suelta(true); };
escena.alCerrar = () => { S.boton = null; S.linea = -1; S.donde = -1; const c = document.querySelector('#voybus .vb-casa'); if (c) c.style.visibility = ''; };
/* El teléfono del conductor es el mismo en la portada y en el proyecto: viaja de un lugar al otro con la misma k */
escena.abre = q => {
  if (!ui) return; const c = document.querySelector('#voybus .vb-casa'); if (c.style.transform) lleva(c); if (M.celular || getComputedStyle(c).display === 'none') { c.style.visibility = ''; ui.tel.style.transform = ''; ui.tel.style.opacity = tramo(.5, 1, q); return; }
  if (!ui.H) { ui.tel.style.transform = ''; const h = c.getBoundingClientRect(), o = ui.tel.getBoundingClientRect(); ui.H = [h.left - o.left, h.top - o.top]; }
  c.style.visibility = 'hidden'; ui.tel.style.opacity = 1; ui.tel.style.transform = q < 1 ? `translate(${(ui.H[0] * (1 - q)).toFixed(1)}px,${(ui.H[1] * (1 - q)).toFixed(1)}px)` : '';
};
M.alCambiar.add(() => { colorClave = ''; });
/* El mapa pesa más que el resto de la escena, así que llega después de que la página ya se puede leer y usar */
const luego = () => (window.requestIdleCallback || setTimeout)(() => trae().catch(() => {}), { timeout: 1500 }); document.readyState === 'complete' ? luego() : addEventListener('load', luego, { once: true });
export { S as estadoVoybus, recorre as viajeVoybus, idioma };
/* Para las pruebas: dónde está la cámara y en qué punto de la pantalla queda una parada que todavía no pasa */
export const camaraVoybus = () => { const j = sigue() + 1; return { linea: A.cod, sentido: A.s, micro: px(...en(S.s)), x: cam.x.v, y: cam.y.v, s: V.s, adelante: px(wx(A.ids[j]), wy(A.ids[j])) }; };
