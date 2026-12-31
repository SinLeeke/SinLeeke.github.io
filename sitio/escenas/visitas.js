/* Visitas: los puntos son la trama de una hoja donde quien pasa deja un dibujo. */
import { M, Resorte, quieto, limita, tramo, lleva } from '../motor.js';
import { contraste, mezcla } from '../colores.js';
import { PALETA, PAPEL, FINO, GORDO } from '../datos/visitas.js';
import { ANCHO, ALTO, MAX_MENSAJE, MAX_AUTOR, cabe, prepara, lee, envia } from './visitas-datos.js';
import { montaColor } from './visitas-color.js';
import { dice } from '../hoja.js';
import { t, idioma } from '../textos.js';
import { mano } from '../mano.js';

const COL = 28, FIL = 21, N = COL * FIL, CLAVE_PINCEL = 'jj-pincel'; // la hoja es de 4:3, con un punto cada 9 unidades
const GX = new Float32Array(N), GY = new Float32Array(N);
for (let i = 0; i < N; i++) { GX[i] = (i % COL + .5) * ANCHO / COL; GY[i] = ((i / COL | 0) + .5) * ALTO / FIL; }

/* ---------- lógica del pincel y la curva ---------- */
const TONOS = new Map();
PALETA.forEach((c, ci) => c.tonos.forEach((h, ri) => TONOS.set(h, [ci, ri])));
const uDeGrosor = g => ((limita(g, FINO, GORDO) - FINO) / (GORDO - FINO)) ** (1 / 1.7);
const grosorDeU = u => Math.round(FINO + (GORDO - FINO) * limita(u) ** 1.7);

function leePincel() {
  const base = { c: PALETA[0].tonos[4], g: 8, propio: false, otro: '#12ab9c', otroUsado: false, col: 0, fil: 4 };
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE_PINCEL) || 'null');
    if (!s || typeof s !== 'object') return base;
    if (typeof s.otro === 'string' && /^#[0-9a-f]{6}$/i.test(s.otro)) { base.otro = s.otro.toLowerCase(); base.otroUsado = !!s.otroUsado; }
    if (Number.isFinite(s.g)) base.g = limita(Math.round(s.g), FINO, GORDO);
    if (typeof s.c === 'string' && /^#[0-9a-f]{6}$/i.test(s.c)) {
      const h = s.c.toLowerCase(), pos = !s.propio && TONOS.get(h);
      if (pos) { base.c = h; base.propio = false; [base.col, base.fil] = pos; }
      else { base.c = base.otro = h; base.propio = true; base.otroUsado = true; }
    }
  } catch { /* sin permiso para guardar */ }
  return base;
}
function guardaPincel(p) {
  try { localStorage.setItem(CLAVE_PINCEL, JSON.stringify({ c: p.c, g: p.g, propio: p.propio, otro: p.otro, otroUsado: p.otroUsado })); }
  catch { /* sin permiso para guardar */ }
}

function camino(ctx, p) {
  ctx.beginPath();
  if (!p.length) return;
  if (p.length < 2) { ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[0][0] + .04, p[0][1]); return; }
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  const u = p[p.length - 1]; ctx.lineTo(u[0], u[1]);
}
function pintaTrazo(ctx, tr, alfa = 1) {
  if (!tr.p.length) return;
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = tr.c; ctx.lineWidth = tr.g; ctx.globalAlpha = alfa;
  camino(ctx, tr.p); ctx.stroke(); ctx.globalAlpha = 1;
}

/* Cuánto mide cada trazo sobre su propia curva, para dibujarlos a velocidad pareja. 10 es la pausa de levantar el pincel */
function preparaRepeticion(trazos) {
  let total = 0;
  const partes = trazos.map((tr, idx) => {
    if (idx) total += 10; const ini = total, p = tr.p; if (p.length < 2) return { tr, ini, fin: total += 8 };
    let [x, y] = p[0]; const va = (a, b) => { total += Math.hypot(a - x, b - y); x = a; y = b; };
    for (let i = 1; i < p.length - 1; i++) { const x0 = x, y0 = y, [cx, cy] = p[i], fx = (cx + p[i + 1][0]) / 2, fy = (cy + p[i + 1][1]) / 2; for (let k = 1; k <= 6; k++) { const q = k / 6, r = 1 - q; va(r * r * x0 + 2 * r * q * cx + q * q * fx, r * r * y0 + 2 * r * q * cy + q * q * fy); } }
    va(...p[p.length - 1]); return { tr, ini, fin: total };
  });
  return { partes, total: Math.max(1, total) };
}
/* El trazo a medias es el mismo camino con un solo guion del largo que lleva: calza justo con el terminado */
function pintaHasta(ctx, rep, avance, alfa = 1) {
  for (const { tr, ini, fin } of rep.partes) {
    if (avance <= ini) break;
    if (avance >= fin || tr.p.length < 2) { pintaTrazo(ctx, tr, alfa); continue; }
    ctx.setLineDash([Math.max(.04, avance - ini), 1e5]); pintaTrazo(ctx, tr, alfa); ctx.setLineDash([]);
  }
}

/* ---------- estado de la escena ---------- */
const pincel = leePincel();
const rotulo = new Uint8Array(N); // los puntos que quedan bajo "Dibuja aquí"
const cubierto = new Float32Array(N).fill(1), trama = Array.from({ length: N }, () => new Resorte(1, .34, 1));
let trazos = [], hist = [], vivo = null, dedoId = null, usado = false, activa = true, enviando = false, enForm = false, estadoClave = 'parte';
let muroEstado = 'trae', dibujos = [], muroPedido = false, langActual = '', temaClave = '';
let historia = null, fantasmaHecho = false, probandoId = 0, muestraTam = false;
const lapiz = { x: ANCHO / 2, y: ALTO / 2, on: false, baja: false }, raton = { x: 0, y: 0, on: false };
let ui = null, base = null, bx = null, hx = null, escX = 1, escY = 1, hechos = 0;

/* Los puntos de la trama se achican cuando la tinta les pasa por encima */
function cubreSegmento(ax, ay, px, py, g) {
  const r = g / 2 + 3.2, x0 = Math.min(ax, px) - r, x1 = Math.max(ax, px) + r, y0 = Math.min(ay, py) - r, y1 = Math.max(ay, py) + r;
  const c0 = Math.max(0, Math.floor(x0 / ANCHO * COL)), c1 = Math.min(COL - 1, Math.ceil(x1 / ANCHO * COL));
  const f0 = Math.max(0, Math.floor(y0 / ALTO * FIL)), f1 = Math.min(FIL - 1, Math.ceil(y1 / ALTO * FIL));
  const dx = px - ax, dy = py - ay, L2 = dx * dx + dy * dy;
  let cambio = false;
  for (let f = f0; f <= f1; f++) for (let c = c0; c <= c1; c++) {
    const i = f * COL + c, k = L2 > 1e-4 ? limita(((GX[i] - ax) * dx + (GY[i] - ay) * dy) / L2) : 0;
    const d = Math.hypot(ax + dx * k - GX[i], ay + dy * k - GY[i]), v = tramo(g / 2 + .4, r, d);
    if (v < cubierto[i]) { cubierto[i] = v; quieto() ? trama[i].fija(v) : (trama[i].meta = v); cambio = true; }
  }
  if (cambio) M.pide();
}
function recalculaCubiertos() {
  cubierto.fill(1);
  for (const tr of trazos) {
    const p = tr.p;
    if (p.length === 1) cubreSegmento(p[0][0], p[0][1], p[0][0], p[0][1], tr.g);
    for (let i = 1; i < p.length; i++) cubreSegmento(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], tr.g);
  }
  for (let i = 0; i < N; i++) quieto() ? trama[i].fija(cubierto[i]) : (trama[i].meta = cubierto[i]);
  M.pide();
}

/* ---------- dibujo sobre #vi-hoja ---------- */
function rehaceBase() {
  if (!bx) return;
  bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, base.width, base.height); hechos = 0;
}
function pintaHoja() {
  if (!hx || !ui) return;
  const cv = ui.hoja;
  hx.setTransform(1, 0, 0, 1, 0, 0); hx.clearRect(0, 0, cv.width, cv.height);
  if (hechos < trazos.length) {
    bx.setTransform(escX, 0, 0, escY, 0, 0);
    for (; hechos < trazos.length; hechos++) pintaTrazo(bx, trazos[hechos]);
  }
  if (trazos.length) hx.drawImage(base, 0, 0);
  hx.setTransform(escX, 0, 0, escY, 0, 0);
  if (vivo) pintaTrazo(hx, vivo);
  else if (historia?.tipo === 'fantasma' && !usado && !trazos.length) {
    const { rep, t: ht, dur, salida } = historia, a = ht < dur ? .28 : .28 * (1 - tramo(dur, dur + salida, ht));
    if (a > .005) pintaHasta(hx, rep, Math.min(1, ht / dur) * rep.total, a);
  }
}
function actualizaPunta() {
  if (!ui || !escena.g) return;
  const { w, h } = escena.g, m = escena.marco, ox = (m.w - w) / 2, oy = (m.h - h) / 2;
  let px = 0, py = 0, ver = false;
  if (activa && !enForm) {
    if (muestraTam) { px = w / 2; py = h / 2; ver = true; }
    else if (lapiz.on) { px = lapiz.x / ANCHO * w; py = lapiz.y / ALTO * h; ver = true; }
    else if (raton.on) { px = raton.x / ANCHO * w; py = raton.y / ALTO * h; ver = true; }
  }
  ui.hoja.classList.toggle('con-punta', raton.on && activa && !enForm);
  ui.punta.hidden = !ver;
  if (!ver) return;
  const d = Math.max(3, pincel.g / ANCHO * w);
  ui.punta.style.width = ui.punta.style.height = `${d.toFixed(1)}px`;
  ui.punta.style.transform = `translate3d(${(ox + px).toFixed(1)}px,${(oy + py).toFixed(1)}px,0) translate(-50%,-50%)`;
}

function cancelaFantasma() {
  if (historia?.tipo === 'fantasma') { historia = null; pintaHoja(); }
}
function actualizaBotones() {
  if (!ui) return;
  const vacia = !trazos.length && !vivo;
  ui.deshacer.disabled = enviando || !hist.length;
  ui.borrar.disabled = enviando || !trazos.length;
  ui.enviar.disabled = enviando;
  ui.seguir.disabled = enviando;
  if (ui.aqui.hidden !== (!vacia || usado)) { ui.aqui.hidden = !vacia || usado; M.pide(); }
}
const callaEstado = () => { if (ui) ui.seccion.querySelector('.vi-mesa .estado').style.visibility = enForm && estadoClave === 'parte' ? 'hidden' : ''; }; // al escribir el mensaje ya no toca elegir un color
const informa = c => { estadoClave = c; dice('visitas', `e.${c}`); callaEstado(); };
function empiezaTrazo(pt) {
  cancelaFantasma();
  if (!usado) { usado = true; prepara(); }
  if (estadoClave === 'vacia' || estadoClave === 'listo') informa('parte');
  vivo = { c: pincel.c, g: pincel.g, p: [pt] };
  cubreSegmento(pt[0], pt[1], pt[0], pt[1], pincel.g);
  actualizaBotones(); pintaHoja();
}
function sumaPunto(pt) {
  if (!vivo) return;
  const l = vivo.p, u = l[l.length - 1];
  if (Math.hypot(pt[0] - u[0], pt[1] - u[1]) <= .9) return;
  l.push(pt); cubreSegmento(u[0], u[1], pt[0], pt[1], vivo.g); pintaHoja();
}
function cierraTrazo() {
  if (!vivo) return;
  const tr = vivo; vivo = null;
  const copia = trazos.slice();
  trazos.push(tr);
  if (!cabe(trazos)) {
    trazos = copia; rehaceBase(); recalculaCubiertos(); pintaHoja(); actualizaBotones();
    informa('lleno'); return;
  }
  hist.push(copia); if (hist.length > 60) hist.shift();
  pintaHoja(); actualizaBotones();
}
function deshacer() {
  if (!hist.length || enviando) return;
  trazos = hist.pop(); rehaceBase(); recalculaCubiertos(); pintaHoja(); actualizaBotones();
  if (estadoClave === 'lleno') informa('parte');
}
function borrarTodo() {
  if (!trazos.length || enviando) return;
  hist.push(trazos.slice()); if (hist.length > 60) hist.shift();
  trazos = []; rehaceBase(); recalculaCubiertos(); pintaHoja(); actualizaBotones();
  if (estadoClave === 'lleno') informa('parte');
}
function vaciarHoja() {
  trazos = []; hist = []; vivo = null; usado = false;
  rehaceBase(); recalculaCubiertos(); pintaHoja(); actualizaBotones();
}

/* ---------- paleta, tamaño y formulario ---------- */
function sincronizaPincel() {
  if (!ui) return;
  ui.seccion.style.setProperty('--vi-pincel', pincel.c);
  ui.otroLabel.style.setProperty('--otro', pincel.otro);
  ui.otroLabel.dataset.activo = String(pincel.propio);
  ui.otroLabel.dataset.usado = String(pincel.otroUsado);
  let activoId = '';
  ui.opciones.forEach(op => {
    const es = !pincel.propio && +op.dataset.c === pincel.col && +op.dataset.r === pincel.fil;
    op.setAttribute('aria-selected', String(es));
    if (es) activoId = op.id;
  });
  if (activoId) ui.paleta.setAttribute('aria-activedescendant', activoId);
  else ui.paleta.removeAttribute('aria-activedescendant');

  ui.tamano.value = String(pincel.g);
  ui.tamano.setAttribute('aria-valuenow', String(pincel.g));
  const u = uDeGrosor(pincel.g), r = ui.grosor.clientWidth || 200, x = 15 + u * Math.max(0, r - 30);
  ui.pulgar.style.left = `${(x / r * 100).toFixed(2)}%`;
  const d = Math.round(3 + (pincel.g - FINO) / (GORDO - FINO) * 20);
  ui.pulgar.style.setProperty('--punta-pulgar', `${d}px`);
  actualizaPunta();
}
function marcaBordesPaleta() {
  if (!ui || !M.color) return;
  const f = M.color.fondo;
  if (f === temaClave) return;
  temaClave = f;
  ui.opciones.forEach(op => {
    if (contraste(op.dataset.tono, f) < 1.85) op.setAttribute('data-borde', '');
    else op.removeAttribute('data-borde');
  });
}
function eligePaleta(col, fil) {
  pincel.col = limita(col, 0, PALETA.length - 1);
  pincel.fil = limita(fil, 0, 6);
  pincel.c = PALETA[pincel.col].tonos[pincel.fil];
  pincel.propio = false;
  guardaPincel(pincel); sincronizaPincel();
}
function eligeOtro(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
  pincel.c = pincel.otro = hex.toLowerCase();
  pincel.propio = true; pincel.otroUsado = true;
  guardaPincel(pincel); sincronizaPincel();
}
function eligeGrosor(g, muestra = false) {
  pincel.g = limita(Math.round(g), FINO, GORDO);
  guardaPincel(pincel);
  if (muestra) {
    muestraTam = true; clearTimeout(probandoId);
    probandoId = setTimeout(() => { muestraTam = false; actualizaPunta(); }, 700);
  }
  sincronizaPincel();
}

function cambiaModo(formulario, devolverFoco = false) {
  enForm = formulario;
  ui.controles.classList.toggle('vi-apagado', formulario);
  ui.controles.inert = formulario;
  ui.form.classList.toggle('vi-apagado', !formulario);
  ui.form.inert = !formulario; callaEstado();
  actualizaPunta();
  if (formulario) ui.mensaje.focus();
  else if (devolverFoco) ui.dejar.focus();
}
function actualizaCuenta() {
  if (!ui) return;
  ui.cuenta.textContent = t('visitas.cuenta', { n: [...ui.mensaje.value].length, m: MAX_MENSAJE });
}

/* ---------- el muro ---------- */
function dibujaFicha(cv, d) {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(200, Math.round((cv.clientWidth || 256) * dpr)), h = Math.round(w * ALTO / ANCHO);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = PAPEL; c.fillRect(0, 0, w, h);
  c.setTransform(w / ANCHO, 0, 0, h / ALTO, 0, 0);
  for (const tr of d.trazos) pintaTrazo(c, tr);
}
function etiquetaFicha(d) {
  const quien = d.autor ? t('visitas.de', { n: d.autor }) : t('visitas.anonimo');
  return [quien, d.mensaje, d.espera ? t('visitas.espera') : '', t('visitas.repite')].filter(Boolean).join('. ');
}
/* Un dibujo del muro se vuelve a dibujar trazo por trazo, como lo hizo quien lo dejó: al pasar el mouse, al llegar con el teclado o al tocarlo.
   El dibujo terminado queda tenue debajo, así nunca hay una hoja en blanco. Si la mano se va a la mitad, lo que falta vuelve desde lo que se ve; si regresa, sigue donde iba. */
const TENUE = .2;
function repite(li, btn) {
  const cv = li._cv, bajo = new Resorte(1, .3); let raf = 0, antes = 0, va = 0, dura = 1, rep = null, copia = null, encima = false, foco = false;
  const termina = () => { cancelAnimationFrame(raf); raf = 0; li._anda = false; rep = copia = null; bajo.fija(1); dibujaFicha(cv, li._d); };
  const paso = ahora => {
    if (quieto() || !li.isConnected) { termina(); return; }
    const dt = antes ? Math.min((ahora - antes) / 1000, .12) : 1 / 60, w = cv.width, h = cv.height, c = cv.getContext('2d'); antes = ahora;
    va = Math.min(1, va + dt / dura); bajo.paso(dt, .004); if (va >= 1 || bajo.meta === 1 && bajo.v === 1) { termina(); return; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = PAPEL; c.fillRect(0, 0, w, h); c.globalAlpha = limita(bajo.v); c.drawImage(copia, 0, 0, w, h); c.globalAlpha = 1;
    c.setTransform(w / ANCHO, 0, 0, h / ALTO, 0, 0); pintaHasta(c, rep, va * rep.total);
    raf = requestAnimationFrame(paso);
  };
  const parte = () => {
    if (quieto()) return; bajo.meta = TENUE; if (raf) return; // ya se está dibujando: sigue donde iba
    dibujaFicha(cv, li._d); copia = document.createElement('canvas'); copia.width = cv.width; copia.height = cv.height; copia.getContext('2d').drawImage(cv, 0, 0);
    rep = preparaRepeticion(li._d.trazos); dura = limita(.6 + rep.total / 700, .8, 1.7); va = antes = 0; li._anda = true; raf = requestAnimationFrame(paso);
  };
  const suelta = () => { if (!encima && !foco) bajo.meta = 1; };
  btn.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { encima = true; parte(); } });
  btn.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') { encima = false; suelta(); } });
  btn.addEventListener('focus', () => { if (btn.matches(':focus-visible')) { foco = true; parte(); } });
  btn.addEventListener('blur', () => { foco = false; suelta(); });
  btn.onclick = parte;
}
function creaItemMuro(d) {
  const li = document.createElement('li'), btn = document.createElement('button'), cv = document.createElement('canvas');
  li.dataset.id = d.id; btn.type = 'button'; btn.className = 'vi-ficha'; btn.setAttribute('aria-label', etiquetaFicha(d));
  btn.append(cv); li.append(btn);
  if (d.mensaje) { const p = document.createElement('p'); p.className = 'vi-dicho'; p.textContent = d.mensaje; li.append(p); }
  if (d.autor || d.espera) {
    const meta = document.createElement('p'); meta.className = 'vi-meta';
    if (d.autor) { const a = document.createElement('span'); a.className = 'vi-autor'; a.textContent = d.autor; meta.append(a); }
    if (d.espera) { const e = document.createElement('span'); e.className = 'vi-espera'; e.textContent = t('visitas.espera'); meta.append(e); }
    li.append(meta);
  }
  li._d = d; li._cv = cv; repite(li, btn);
  return li;
}
function pintaSin() {
  if (!ui) return;
  delete ui.sin.dataset.t; ui.muro.classList.toggle('vi-solo', !dibujos.length && muroEstado !== 'trae');
  if (dibujos.length) { ui.sin.hidden = true; return; }
  ui.sin.hidden = false;
  ui.sin.replaceChildren();
  const txt = document.createElement('span');
  txt.textContent = t(`visitas.${muroEstado === 'caido' ? 'caido' : muroEstado === 'sin' ? 'sin' : 'trae'}`);
  ui.sin.append(txt);
  if (muroEstado === 'caido') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'enlace'; b.dataset.vi = 'reintenta'; b.textContent = t('visitas.reintenta');
    b.onclick = () => cargaMuro(true);
    ui.sin.append(b);
  }
}
function pintaMuro() {
  if (!ui) return;
  pintaSin();
  const existentes = new Map([...ui.lista.children].map(li => [li.dataset.id, li]));
  const items = dibujos.map(d => {
    const viejo = existentes.get(d.id);
    if (viejo) { viejo._d = d; actualizaTextosItem(viejo); return viejo; }
    return creaItemMuro(d);
  });
  ui.lista.replaceChildren(...items);
  requestAnimationFrame(() => items.forEach(li => { if (!li._pintado) { dibujaFicha(li._cv, li._d); li._pintado = true; } }));
}
function actualizaTextosItem(li) {
  const d = li._d;
  li.querySelector('.vi-ficha')?.setAttribute('aria-label', etiquetaFicha(d));
  const esp = li.querySelector('.vi-espera');
  if (esp) esp.textContent = t('visitas.espera');
}
async function cargaMuro(forzar = false) {
  if (muroPedido && !forzar) return;
  muroPedido = true;
  if (forzar) { muroEstado = 'trae'; pintaSin(); }
  try {
    const l = await lee(), ya = new Set(l.map(d => d.id)), locales = dibujos.filter(d => !ya.has(d.id));
    dibujos = [...locales, ...l];
    muroEstado = dibujos.length ? 'listo' : 'sin';
    pintaMuro();
    if (escena.contada && !fantasmaHecho) intentaFantasma();
  } catch {
    muroEstado = dibujos.length ? 'listo' : 'caido';
    pintaSin();
  }
}

function vuelaAlMuro(origenRect, li) {
  const btn = li.querySelector('.vi-ficha');
  if (quieto() || !origenRect.width || !btn) return;
  const dest = btn.getBoundingClientRect();
  const caja = document.createElement('div'), copia = document.createElement('canvas');
  caja.className = 'vi-vuelo';
  caja.style.left = `${origenRect.left}px`; caja.style.top = `${origenRect.top}px`;
  caja.style.width = `${origenRect.width}px`; caja.style.height = `${origenRect.height}px`;
  copia.width = ui.hoja.width; copia.height = ui.hoja.height;
  const cx = copia.getContext('2d');
  cx.fillStyle = PAPEL; cx.fillRect(0, 0, copia.width, copia.height); cx.drawImage(ui.hoja, 0, 0);
  caja.append(copia); document.body.append(caja);
  const enVista = dest.width > 0 && dest.top < innerHeight + 240 && dest.bottom > -120;
  if (enVista) btn.style.opacity = '0';
  requestAnimationFrame(() => {
    const dx = (enVista ? dest.left : origenRect.left) - origenRect.left;
    const dy = (enVista ? dest.top : Math.min(innerHeight + 40, dest.top)) - origenRect.top;
    const sx = (enVista ? dest.width : origenRect.width * .42) / origenRect.width;
    const sy = (enVista ? dest.height : origenRect.height * .42) / origenRect.height;
    caja.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    if (!enVista) caja.style.opacity = '0';
  });
  const limpia = () => { btn.style.opacity = ''; caja.remove(); };
  caja.addEventListener('transitionend', limpia, { once: true });
  setTimeout(limpia, 620);
}

/* ---------- traducción dinámica ---------- */
function traduceTodo() {
  if (!ui) return;
  langActual = idioma();
  ui.opciones.forEach(op => {
    const c = PALETA[+op.dataset.c], n = +op.dataset.r + 1;
    op.setAttribute('aria-label', t('visitas.tono', { c: t(`visitas.c.${c.nombre}`), n }));
  });
  actualizaCuenta();
  pintaSin();
  [...ui.lista.children].forEach(actualizaTextosItem);
}

/* ---------- armado de controles y eventos ---------- */
function monta() {
  if (ui) return;
  const seccion = document.querySelector('#visitas'), marco = seccion.querySelector('.marco'), hoja = seccion.querySelector('#vi-hoja');
  const util = seccion.querySelector('.vi-util'), aqui = seccion.querySelector('.vi-aqui'), sin = seccion.querySelector('.vi-sin'), lista = seccion.querySelector('.vi-lista');
  base = document.createElement('canvas'); bx = base.getContext('2d'); hx = hoja.getContext('2d', { willReadFrequently: true });

  const punta = document.createElement('i'); punta.className = 'vi-punta'; punta.setAttribute('aria-hidden', 'true'); punta.hidden = true;
  marco.append(punta);

  const gota = document.createElement('i'); gota.className = 'vi-gota'; gota.setAttribute('aria-hidden', 'true'); gota.hidden = true;
  seccion.append(gota);

  let htmlTonos = '';
  for (let r = 0; r < 7; r++) for (let c = 0; c < PALETA.length; c++) {
    const hex = PALETA[c].tonos[r];
    htmlTonos += `<span class="vi-tono" id="vi-t-${c}-${r}" role="option" data-tono="${hex}" data-c="${c}" data-r="${r}" aria-selected="false" style="--c:${hex}"></span>`;
  }
  util.innerHTML = `<div class="vi-controles">
      <div class="vi-paleta" role="listbox" tabindex="0" data-t-aria="visitas.paleta">${htmlTonos}</div>
      <div class="vi-fila-pincel">
        <button type="button" class="vi-otro"><i class="vi-otro-muestra" aria-hidden="true"></i><span class="vi-otro-txt" data-t="visitas.otro"></span></button>
        <div class="vi-grosor">
          <svg class="vi-cuna" viewBox="0 0 200 28" preserveAspectRatio="none" aria-hidden="true"><path d="M12 12.5 Q112 11.2 184 3 A11 11 0 0 1 184 25 Q112 16.8 12 15.5 A1.5 1.5 0 0 1 12 12.5 Z"/></svg>
          <span class="vi-pulgar" aria-hidden="true"><i></i></span>
          <input type="range" id="vi-tamano" min="${FINO}" max="${GORDO}" step="1" value="${pincel.g}" data-t-aria="visitas.tamano">
        </div>
      </div>
      <div class="vi-acciones">
        <span class="vi-par"><button type="button" class="enlace" data-vi="deshacer" data-t="visitas.deshacer" aria-keyshortcuts="Control+Z Meta+Z" disabled></button><button type="button" class="enlace" data-vi="borrar" data-t="visitas.borrar" disabled></button></span>
        <button type="button" class="boton" data-vi="dejar" data-t="visitas.dejar"></button>
      </div>
    </div>
    <form class="vi-form vi-apagado" novalidate inert>
      <div class="vi-campo">
        <div class="vi-rotulo"><label for="vi-mensaje" data-t="visitas.mensaje"></label><span class="vi-cuenta" aria-hidden="true"></span></div>
        <input type="text" id="vi-mensaje" maxlength="${MAX_MENSAJE}" autocomplete="off">
      </div>
      <div class="vi-campo">
        <label class="vi-rotulo" for="vi-nombre" data-t="visitas.nombre"></label>
        <input type="text" id="vi-nombre" maxlength="${MAX_AUTOR}" autocomplete="name">
      </div>
      <p class="t5 vi-nota" data-t="visitas.nota"></p>
      <div class="vi-robot"></div>
      <div class="vi-form-acciones">
        <button type="submit" class="boton" data-vi="enviar" data-t="visitas.enviar"></button>
        <button type="button" class="enlace" data-vi="seguir" data-t="visitas.seguir"></button>
      </div>
    </form>`;

  ui = {
    seccion, marco, hoja, aqui, sin, lista, muro: seccion.querySelector('.vi-muro'), punta, gota,
    controles: util.querySelector('.vi-controles'),
    paleta: util.querySelector('.vi-paleta'),
    opciones: [...util.querySelectorAll('.vi-tono')],
    otroLabel: util.querySelector('.vi-otro'),
    grosor: util.querySelector('.vi-grosor'),
    pulgar: util.querySelector('.vi-pulgar'),
    tamano: util.querySelector('#vi-tamano'),
    deshacer: util.querySelector('[data-vi=deshacer]'),
    borrar: util.querySelector('[data-vi=borrar]'),
    dejar: util.querySelector('[data-vi=dejar]'),
    form: util.querySelector('.vi-form'),
    mensaje: util.querySelector('#vi-mensaje'),
    nombre: util.querySelector('#vi-nombre'),
    cuenta: util.querySelector('.vi-cuenta'),
    robot: util.querySelector('.vi-robot'),
    enviar: util.querySelector('[data-vi=enviar]'),
    seguir: util.querySelector('[data-vi=seguir]'),
  };

  M.traduce?.(util);
  traduceTodo();
  sincronizaPincel();
  actualizaBotones();

  /* eventos de la hoja */
  const coord = e => {
    const r = hoja.getBoundingClientRect();
    return [limita((e.clientX - r.left) / (r.width || 1) * ANCHO, .5, ANCHO - .5), limita((e.clientY - r.top) / (r.height || 1) * ALTO, .5, ALTO - .5)];
  };
  hoja.addEventListener('pointerdown', e => {
    if (!activa || enForm || e.button || dedoId !== null) return;
    e.preventDefault(); dedoId = e.pointerId; hoja.setPointerCapture(dedoId);
    lapiz.on = lapiz.baja = false;
    const pt = coord(e);
    if (e.pointerType !== 'touch') { raton.x = pt[0]; raton.y = pt[1]; raton.on = true; }
    empiezaTrazo(pt); actualizaPunta();
  });
  hoja.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') { const pt = coord(e); raton.x = pt[0]; raton.y = pt[1]; raton.on = true; actualizaPunta(); }
    if (e.pointerId !== dedoId || !vivo) return;
    const l = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (l.length ? l : [e]).forEach(k => sumaPunto(coord(k)));
  });
  hoja.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'touch') { raton.on = false; actualizaPunta(); }
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => hoja.addEventListener(ev, e => {
    if (e.pointerId !== dedoId) return;
    dedoId = null; cierraTrazo();
  }));

  hoja.addEventListener('focus', () => {
    cancelaFantasma();
    if (hoja.matches(':focus-visible')) { lapiz.on = true; actualizaPunta(); }
  });
  hoja.addEventListener('blur', () => {
    lapiz.on = lapiz.baja = false;
    if (dedoId === null) cierraTrazo();
    actualizaPunta();
  });
  hoja.addEventListener('keydown', e => {
    if (!activa || enForm || e.ctrlKey || e.metaKey || e.altKey) return;
    const mov = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const esZ = e.key === 'z' || e.key === 'Z';
    if (!mov && e.key !== ' ' && !esZ) return;
    e.preventDefault(); cancelaFantasma(); lapiz.on = true;
    if (esZ) { if (!vivo) deshacer(); actualizaPunta(); return; }
    if (mov) {
      const paso = e.shiftKey ? 2 : 7;
      lapiz.x = limita(lapiz.x + mov[0] * paso, 1, ANCHO - 1);
      lapiz.y = limita(lapiz.y + mov[1] * paso, 1, ALTO - 1);
      if (vivo) sumaPunto([lapiz.x, lapiz.y]);
      actualizaPunta(); return;
    }
    if (e.repeat) return;
    if (lapiz.baja) { lapiz.baja = false; cierraTrazo(); }
    else { lapiz.baja = true; empiezaTrazo([lapiz.x, lapiz.y]); }
    actualizaPunta();
  });

  /* eventos de la paleta: un solo control que sigue al arrastre y al teclado */
  let palId = null;
  const picaPaleta = e => {
    const r = ui.paleta.getBoundingClientRect();
    const c = limita(Math.floor((e.clientX - r.left) / (r.width || 1) * PALETA.length), 0, PALETA.length - 1);
    const f = limita(Math.floor((e.clientY - r.top) / ((r.height - 12) || 1) * 7), 0, 6);
    eligePaleta(c, f);
    if (e.pointerType === 'touch' || M.celular && palId !== null && e.pointerType !== 'mouse') {
      ui.gota.hidden = false;
      ui.gota.style.transform = `translate3d(${e.clientX.toFixed(1)}px,${Math.max(28, e.clientY - 52).toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  };
  ui.paleta.addEventListener('pointerdown', e => {
    if (e.button) return;
    palId = e.pointerId; ui.paleta.setPointerCapture(palId);
    const op = e.target.closest('.vi-tono');
    if (op) eligePaleta(+op.dataset.c, +op.dataset.r); else picaPaleta(e);
    if (e.pointerType === 'touch') {
      ui.gota.hidden = false;
      ui.gota.style.transform = `translate3d(${e.clientX.toFixed(1)}px,${Math.max(28, e.clientY - 52).toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  });
  ui.paleta.addEventListener('pointermove', e => { if (e.pointerId === palId) picaPaleta(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => ui.paleta.addEventListener(ev, e => {
    if (e.pointerId !== palId) return;
    palId = null; ui.gota.hidden = true;
  }));
  ui.paleta.addEventListener('click', e => {
    const op = e.target.closest('.vi-tono');
    if (op) eligePaleta(+op.dataset.c, +op.dataset.r);
  });
  ui.paleta.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    if (pincel.propio) eligePaleta(pincel.col, pincel.fil);
    else eligePaleta(pincel.col + d[0], pincel.fil + d[1]);
  });

  /* otro color y tamaño */
  montaColor({ boton: ui.otroLabel, lee: () => pincel.c, elige: eligeOtro }); // parte del color que tiene el pincel

  let tamId = null;
  const arrastraTam = e => {
    const r = ui.grosor.getBoundingClientRect(), u = limita((e.clientX - r.left - 15) / Math.max(1, r.width - 30));
    eligeGrosor(grosorDeU(u), e.pointerType === 'touch' || M.celular);
  };
  ui.tamano.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); tamId = e.pointerId; ui.tamano.setPointerCapture(tamId); ui.tamano.focus({ preventScroll: true });
    arrastraTam(e);
  });
  ui.tamano.addEventListener('pointermove', e => { if (e.pointerId === tamId) arrastraTam(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => ui.tamano.addEventListener(ev, e => { if (e.pointerId === tamId) tamId = null; }));
  ui.tamano.addEventListener('input', e => eligeGrosor(+e.target.value, M.celular));
  ui.tamano.addEventListener('change', e => eligeGrosor(+e.target.value, false));

  /* acciones y formulario */
  ui.deshacer.onclick = () => deshacer();
  /* Ctrl+Z, o Cmd+Z en Mac, desde cualquier parte de la sección con la hoja a la vista. En un campo de texto deshace lo escrito, como siempre */
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
    if (!activa || enForm || M.abierta || document.querySelector('[popover]:popover-open') || M.activa !== M.escenas.visitas || e.target.closest?.('textarea,input:not([type=range])')) return;
    const c = hoja.getBoundingClientRect(); if (c.bottom < 0 || c.top > innerHeight) return;
    if (vivo || !hist.length) return; // con un trazo a medias se espera a que termine
    e.preventDefault(); deshacer();
  });
  ui.borrar.onclick = () => borrarTodo();
  ui.dejar.onclick = () => {
    if (!trazos.length) { informa('vacia'); return; }
    if (estadoClave === 'vacia') informa('parte');
    prepara(); cambiaModo(true);
  };
  ui.seguir.onclick = () => cambiaModo(false, true);
  ui.mensaje.addEventListener('input', () => {
    if (/\n/.test(ui.mensaje.value)) ui.mensaje.value = ui.mensaje.value.replace(/\n+/g, ' ');
    actualizaCuenta();
  });
  ui.form.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !enviando) { e.preventDefault(); e.stopPropagation(); cambiaModo(false, true); }
  });
  ui.form.addEventListener('submit', async e => {
    e.preventDefault();
    if (enviando) return;
    if (!trazos.length) { cambiaModo(false); informa('vacia'); return; }
    enviando = true; activa = false; actualizaBotones(); informa('envia');
    let nuevo;
    try {
      nuevo = await envia({ trazos: trazos.slice(), mensaje: ui.mensaje.value, autor: ui.nombre.value }, ui.robot);
    } catch (err) {
      enviando = false; activa = true; actualizaBotones();
      const c = ['RED', 'MUCHAS', 'ROBOT', 'LLENO'].includes(err?.clave) ? err.clave : 'RED';
      informa(c); return;
    }
    const origenRect = hoja.getBoundingClientRect();
    dibujos = [nuevo, ...dibujos.filter(d => d.id !== nuevo.id)];
    muroEstado = 'listo';
    pintaMuro();
    const primero = ui.lista.firstElementChild;
    if (primero) vuelaAlMuro(origenRect, primero);
    ui.mensaje.value = ''; actualizaCuenta();
    enviando = false; activa = true;
    vaciarHoja(); cambiaModo(false);
    informa('listo');
  });

  /* cargar el muro una sola vez cuando la sección se acerca a la pantalla */
  new IntersectionObserver((ent, obs) => {
    if (!ent.some(x => x.isIntersecting)) return;
    obs.disconnect(); cargaMuro();
  }, { rootMargin: '600px 0px' }).observe(seccion);
}

/* ---------- la historia ---------- */
function intentaFantasma() {
  if (fantasmaHecho || quieto() || usado || trazos.length || vivo) return;
  const ap = dibujos.find(d => !d.espera && d.trazos?.length);
  if (!ap) return;
  fantasmaHecho = true;
  historia = { tipo: 'fantasma', rep: preparaRepeticion(ap.trazos), t: 0, dur: 1.7, salida: .35 };
  M.pide();
}

const escena = {
  id: 'visitas', n: N, contada: false, reacciona: true, pegado: true /* sus controles van justo bajo la hoja: en celular se asoman cuando ella ya casi llegó */, g: null, nombre: () => t('visitas.titulo'),
  mide() {
    monta();
    const m = this.marco, w = Math.min(m.w, m.h * ANCHO / ALTO), h = w * ALTO / ANCHO;
    const ox = (m.w - w) / 2, oy = (m.h - h) / 2;
    this.g = { w, h, x: m.x + ox, y: m.y + oy };

    ui.hoja.style.left = `${ox}px`; ui.hoja.style.top = `${oy}px`;
    ui.hoja.style.width = `${w}px`; ui.hoja.style.height = `${h}px`;
    ui.aqui.style.left = `${ox}px`; ui.aqui.style.right = `${ox}px`;
    ui.aqui.style.bottom = `${Math.max(12, oy + 14)}px`;
    if (!ui.aqui.hidden) { const q = ui.aqui, x0 = (q.offsetLeft - ox) / w * ANCHO - 1, x1 = x0 + q.offsetWidth / w * ANCHO + 2, y0 = (q.offsetTop - oy) / h * ALTO, y1 = y0 + q.offsetHeight / h * ALTO; for (let i = 0; i < N; i++) rotulo[i] = GX[i] > x0 && GX[i] < x1 && GY[i] > y0 && GY[i] < y1; }

    const dpr = Math.min(devicePixelRatio || 1, 2), cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
    if (ui.hoja.width !== cw || ui.hoja.height !== ch) {
      ui.hoja.width = base.width = cw; ui.hoja.height = base.height = ch;
      escX = cw / ANCHO; escY = ch / ALTO;
      rehaceBase(); pintaHoja();
    }
    if (idioma() !== langActual) traduceTodo();
    marcaBordesPaleta();
    sincronizaPincel();
    for (const li of ui.lista.children) if (!li._anda) dibujaFicha(li._cv, li._d); // la que se está dibujando toma la medida nueva al terminar
  },
  arranca() {
    monta();
    if (!usado && !trazos.length) informa('parte');
    const ap = !quieto() && !usado && !trazos.length && !vivo && dibujos.find(d => !d.espera && d.trazos?.length);
    if (ap) {
      fantasmaHecho = true;
      historia = { tipo: 'fantasma', rep: preparaRepeticion(ap.trazos), t: 0, dur: 1.7, salida: .35 };
    } else {
      historia = { tipo: 'trama', t: 0, dur: .82 };
    }
  },
  final() {
    monta();
    historia = null; fantasmaHecho = true;
    for (let i = 0; i < N; i++) trama[i].fija(cubierto[i]);
    if (!usado && !trazos.length) informa('parte');
    pintaHoja();
  },
  avanza(dt) {
    let sigue = false;
    if (historia) {
      historia.t += dt;
      if (historia.tipo === 'trama') {
        if (historia.t < historia.dur) sigue = true; else historia = null;
      } else {
        pintaHoja();
        if (historia.t < historia.dur + historia.salida) sigue = true;
        else { historia = null; pintaHoja(); }
      }
    }
    if (!quieto()) for (let i = 0; i < N; i++) if (trama[i].paso(dt, .002)) sigue = true;
    return sigue;
  },
  puntos(b, fin) {
    const { x, y, w, h } = this.g, r0 = Math.max(1.1, w / 420), tono = contraste(M.color.tinta, PAPEL) >= 3 ? 0 : 2, tr = !fin && historia?.tipo === 'trama' ? historia : null;
    /* La hoja cede bajo el pincel: las marcas de alrededor se apartan, más con un pincel grueso y más al apretar. No toca el trazo, que se pinta aparte apenas llega el evento */
    const cede = !fin && activa && !enForm ? mano.f * mano.calma * (.6 + .4 * mano.aprieta) * Math.min(8, w / COL * .42) * 6.75 : 0, R = pincel.g / ANCHO * w / 2 + Math.max(48, w * .11), mx = mano.x, my = mano.y + mano.dy; // 6,75 lleva la curva d(1 - d)² a un máximo de 1
    for (let i = 0; i < N; i++) {
      const col = i % COL, fil = (i / COL) | 0;
      const ent = tr ? 1 + .5 * Math.sin(Math.PI * tramo((col / COL + fil / FIL) * .22, (col / COL + fil / FIL) * .22 + .36, tr.t)) : 1; // la ola los infla y vuelven: al llegar ya se veían y no se borran
      const esc = rotulo[i] && !ui.aqui.hidden ? 0 : (fin ? cubierto[i] : trama[i].v) * ent;
      b.x[i] = x + (col + .5) * w / COL;
      b.y[i] = y + (fil + .5) * h / FIL;
      if (cede) { const dx = b.x[i] - mx, dy = b.y[i] - my, d = Math.sqrt(dx * dx + dy * dy) / R; if (d < 1) { const s = cede * (1 - d) * (1 - d) / R; b.x[i] += dx * s; b.y[i] += dy * s; } }
      b.r[i] = r0 * esc;
      b.a[i] = .5 * esc;
      b.c[i] = tono;
    }
  },
  /* Lo que comparte: la hoja con su borde. Si al bajar la hoja ya no se ve, son los dibujos del muro que están a la vista. */
  hojas() {
    const s = ui.seccion, r = s.getBoundingClientRect(), va = Math.max(0, Math.min(M.y - s.offsetTop, s.offsetHeight - M.alto)), vista = q => q.y + q.h > va + 80 && q.y < va + M.alto - 40; if (va <= 4 || vista(this.g)) return []; // desde donde se quedó leyendo, que no siempre es el final
    return [...ui.lista.querySelectorAll('.vi-ficha')].map(el => { const v = el.style.transform; el.style.transform = ''; const q = el.getBoundingClientRect(); el.style.transform = v; return { el, x: q.left, y: q.top - r.top, w: q.width, h: q.height }; }).filter(q => vista(q) && q.x < M.ancho - q.w * .3 && q.x + q.w > q.w * .3).slice(0, 6);
  },
  /* Los renglones: en reposo no se ven, porque cada uno es una fila de la trama */
  lineas() { const { x, y, w, h } = this.hojas()[0] || this.g, c = mezcla(M.color.fondo, M.color.tinta, .24); return Array.from({ length: 8 }, (_, i) => ({ p: [x, y + (i + .5) * h / 8, x + w, y + (i + .5) * h / 8], g: 1, c, a: 0 })); },
  piezas() { const l = this.hojas(), eran = this.fichas || []; if (ui && (!l.length !== !eran.length || eran.some(f => !l.some(q => q.el === f.el)))) [ui.hoja, ui.aqui, ...eran.map(f => f.el)].forEach(e => lleva(e)); /* cambió lo que viaja: lo de antes vuelve a su lugar */ this.fichas = l; return (l.length ? l : [this.g]).map(({ x, y, w, h }) => ({ id: 'hoja', x, y, w, h, r: 0, f: PAPEL, b: l.length ? null : mezcla(M.color.fondo, M.color.tinta, .24), g: 1, a: 1 })); },
  sigue(q, cajas, tope) {
    if (!ui) return; if (!cajas) { [ui.hoja, ui.aqui, ...(this.fichas || []).map(f => f.el)].forEach(e => lleva(e)); return; }
    const op = 1 - tramo(.02, .24, q); if (this.fichas?.length) { this.fichas.forEach((f, i) => lleva(f.el, f, cajas[i], tope, op)); return; }
    lleva(ui.hoja, this.g, cajas[0], tope, op, true); lleva(ui.aqui, this.g, { ...cajas[0], w: this.g.w }, tope, op, true);
  },
  debajo(c, a, viaja) {
    if (viaja) return;
    const { x, y, w, h } = this.g;
    c.fillStyle = PAPEL; c.fillRect(x, y, w, h);
    c.strokeStyle = mezcla(M.color.fondo, M.color.tinta, .24); c.lineWidth = 1;
    c.strokeRect(x + .5, y + .5, w - 1, h - 1);
  },
};
M.alCambiar.add(() => { temaClave = ''; marcaBordesPaleta(); });
export default escena;
