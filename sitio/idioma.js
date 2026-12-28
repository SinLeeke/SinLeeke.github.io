/* Cambio de idioma: las letras se mezclan y se van ordenando hasta formar el texto nuevo, en cerca de un segundo.
   La página recibe el texto final de inmediato, así que las medidas y el lector de pantalla quedan bien desde el primer momento. Lo que se mezcla es un dibujo encima, con cada letra en el lugar donde va a quedar.
   Si se aprieta otra vez a mitad de camino, parte de lo que se está viendo. */
import { M, quieto } from './motor.js';
import { idioma, TEXTOS } from './textos.js';

const raiz = document.documentElement, $$ = (s, b = document) => [...b.querySelectorAll(s)];
const DURA = 1000, TIC = 45; // lo que tarda la última letra y cada cuánto cambian las que faltan
const MAYUS = 'ABCDEFGHJKLMNPQRSTUVXYZ023456789#%&/+=<>', MINUS = 'abcdefghijkmnopqrstuvxyz023456789#%&/+=<>', anchos = new Map();

let l = [], partio = 0, tic = 0, id = 0, turno = 0, lienzo = null, ctx = null, desde = 0;

/* ---------- qué texto está a la vista ---------- */
const nodos = base => { const r = [], w = document.createTreeWalker(base, NodeFilter.SHOW_TEXT, { acceptNode: n => n.data.trim() && !n.parentElement.closest('script,style,noscript,.oculto,select,textarea') ? 1 : 2 }); while (w.nextNode()) r.push(w.currentNode); return r; };
const enPantalla = r => r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
function letras(n) { // dónde queda cada letra
  const e = getComputedStyle(n.parentElement), g = document.createRange(), r = [], fuente = `${e.fontStyle} ${e.fontWeight} ${e.fontSize} ${e.fontFamily}`; let i = 0;
  for (const c of n.data) { if (c.trim()) { g.setStart(n, i); g.setEnd(n, i + c.length); const q = g.getBoundingClientRect(); r.push({ c, i, x: q.left, y: q.top, w: q.width, h: q.height }); } i += c.length; }
  return { r, fuente, color: e.color };
}
const tapado = (n, panel) => { // lo que está debajo de otra cosa cambia sin efecto: el dibujo va encima de todo
  const p = n.parentElement; if (panel && !panel.contains(p)) { if (M.celular) return true; const a = panel.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (b.right > a.left && b.left < a.right && b.bottom > a.top && b.top < a.bottom) return true; }
  else if (panel) { const a = panel.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); return b.top < a.top + 2 || b.bottom > a.bottom - 2; } // dentro de un panel con scroll, solo lo que se ve entero
  const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(), x = Math.min(innerWidth - 1, Math.max(0, b.left + Math.min(b.width / 2, 40))), y = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)), q = document.elementFromPoint(x, y); return !q || !(q.contains(p) || p.contains(q)) || (q !== p && !p.contains(q) && !!q.closest('main') && getComputedStyle(p).pointerEvents !== 'none' && q.matches('main,section,body'));
};
/* Se guarda por el camino hasta el nodo y no por el nodo: traduce() reemplaza los nodos de texto */
const clave = n => n.parentElement, indice = n => [...n.parentElement.childNodes].indexOf(n);

/* ---------- dibujar ---------- */
const ancho = (f, c) => { let m = anchos.get(f); if (!m) { if (anchos.size > 40) anchos.clear(); anchos.set(f, m = new Map()); } let w = m.get(c); if (w === undefined) { ctx.font = f; m.set(c, w = ctx.measureText(c).width); } return w; };
const FINAS = 'ijltfr1!:;/|', fina = (f, q) => q.w < ancho(f, 'r') * 1.12;
function azar(f, q) { // una letra al azar que quepa donde va la de verdad; si es angosta, otra angosta
  const s = fina(f, q) ? FINAS : q.c === q.c.toLowerCase() && q.c !== q.c.toUpperCase() ? MINUS : MAYUS; let c = s[Math.random() * s.length | 0]; for (let v = 0; v < 12 && ancho(f, c) > q.w * 1.08 + .5; v++) { const o = s[Math.random() * s.length | 0]; if (ancho(f, o) < ancho(f, c)) c = o; } return c;
}
function pinta(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, lienzo.width, lienzo.height); const d = lienzo.width / innerWidth; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.textBaseline = 'alphabetic';
  for (const o of l) {
    ctx.font = o.fuente; ctx.fillStyle = o.color; const sube = o.sube ??= (m => m.fontBoundingBoxAscent + 0)(ctx.measureText('Hg')), alto = o.alto ??= (m => m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)(ctx.measureText('Hg')); let puesta = -1;
    for (const q of o.r) {
      const lista = t >= q.fin; q.ve = lista ? q.c : t < q.parte ? q.de : q.ve && Math.random() < .45 && q.mezclada ? q.ve : (q.mezclada = true, azar(o.fuente, q)); if (!q.ve || q.y > innerHeight || q.y + q.h < 0) continue;
      const a = lista ? 1 : t < q.parte ? 1 : .72; if (a !== puesta) { ctx.globalAlpha = o.a * a; puesta = a; }
      ctx.fillText(q.ve, lista ? q.x : q.x + (q.w - ancho(o.fuente, q.ve)) / 2, q.y + (q.h - alto) / 2 + sube); if (lista) continue; ctx.font = o.fuente;
    }
  }
  ctx.globalAlpha = 1;
}
const suelta = o => { if (!l.some(q => q !== o && q.p === o.p)) o.p.removeAttribute('data-mezcla'); }; // un mismo elemento puede tener dos textos
export function termina() { cancelAnimationFrame(id); id = 0; turno++; document.querySelectorAll('[data-mezcla]').forEach(e => e.removeAttribute('data-mezcla')); l = []; lienzo?.remove(); }
function anda(ahora) {
  id = requestAnimationFrame(anda); const t = ahora - partio; if (t >= DURA || Math.abs(scrollY - desde) > 1) { termina(); return; }
  l.forEach(o => { if (o.p.isConnected) return; const n = nodos(o.caja).find(n => n.data === o.texto && !n.parentElement.hasAttribute('data-mezcla')); if (n) { o.n = n; o.p = n.parentElement; o.p.setAttribute('data-mezcla', ''); } }); // la escena volvió a armar ese pedazo entero
  if (ahora - tic < TIC) return; tic = ahora;
  l = l.filter(o => { // si el texto cambió por su cuenta o se movió, manda la página
    if (!o.n.isConnected) o.n = [...o.p.childNodes].find(n => n.nodeType === 3 && n.data === o.texto) || o.n; // la escena volvió a escribir lo mismo
    if (!o.n.isConnected || o.n.data !== o.texto) { suelta(o); return false; }
    const b = o.p.getBoundingClientRect(); if (Math.abs(b.left - o.bx) > .5 || Math.abs(b.top - o.by) > .5) { const v = letras(o.n); v.r.forEach((q, i) => Object.assign(o.r[i], { x: q.x, y: q.y, w: q.w, h: q.h })); o.bx = b.left; o.by = b.top; } return true;
  });
  pinta(t);
}

/* pone(): deja la página en el idioma nuevo. Aquí se compara lo que se veía con lo que queda */
export function cambia(pone) {
  if (quieto() || document.hidden) { termina(); pone(); return; }
  const antes = new Map(), habia = new Set(), eran = new Map(l.map(o => [o.p, o])); for (const n of nodos(document.body)) { const p = clave(n), o = eran.get(p); if (!antes.has(p)) antes.set(p, []); antes.get(p)[indice(n)] = o && o.n === n ? [...n.data].map((c, i, t) => { const q = o.porIndice.get(i); return q ? q.ve || '' : c; }).join('') || n.data : n.data; }
  antes.forEach(v => v.forEach(x => habia.add(x))); termina(); const yo = ++turno; pone();
  // el motor vuelve a medir en el próximo cuadro; recién después las letras están en su lugar
  queueMicrotask(() => requestAnimationFrame(ahora => {
    if (yo !== turno) return; const panel = document.querySelector('[popover]:popover-open'); desde = scrollY;
    l = nodos(document.body).filter(n => { const v = antes.get(clave(n))?.[indice(n)]; if (v === undefined ? habia.has(n.data) : v === n.data) return false; /* lo que la escena armó de nuevo no tiene letras de antes: parte mezclado */ const g = document.createRange(); g.selectNodeContents(n); return enPantalla(g.getBoundingClientRect()) && !tapado(n, panel); }).map(n => {
      const p = n.parentElement, v = letras(n), viejo = [...antes.get(clave(n))?.[indice(n)] || ''], b = p.getBoundingClientRect(), z = Math.max(1, v.r.length - 1); let a = 1; for (let e = p; e && e !== document.body; e = e.parentElement) a *= +getComputedStyle(e).opacity;
      const porIndice = new Map(); let j = 0; const orden = new Map([...n.data].map(c => { const k = j; j += c.length; return k; }).map((k, i) => [k, i]));
      v.r.forEach((q, i) => { const k = orden.get(q.i); q.de = (viejo[k] || '').trim(); q.ve = q.de; q.parte = viejo.length ? Math.random() * 170 : 0; q.fin = 240 + 540 * i / z + Math.random() * (DURA - 800); porIndice.set(k, q); }); // de izquierda a derecha, con algo de azar
      return { n, p, caja: p.closest('section, [popover]') || document.body, texto: n.data, ...v, a, porIndice, bx: b.left, by: b.top };
    }).filter(o => o.a > .05);
    if (!l.length) return; lienzo ||= Object.assign(document.createElement('canvas'), { id: 'mezcla' }); lienzo.setAttribute('aria-hidden', 'true'); ctx ||= lienzo.getContext('2d'); const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
    (panel || document.body).append(lienzo); l.forEach(o => o.p.setAttribute('data-mezcla', '')); partio = tic = ahora; pinta(0); id = requestAnimationFrame(anda);
  }));
}
addEventListener('resize', termina);
new MutationObserver(termina).observe(raiz, { attributes: true, attributeFilter: ['data-theme', 'data-contrast', 'data-motion', 'data-size', 'data-spacing', 'data-links'] });
document.addEventListener('toggle', termina, true); document.addEventListener('visibilitychange', termina); document.addEventListener('scroll', e => { if (e.target !== document) termina(); }, true);

/* ---------- que nada salte: cada texto de la portada guarda el lugar del idioma en que ocupa más ---------- */
const ALTO = '.escena .texto > [data-t], .escena .estado > [data-t]:not([data-estado]), .sb-parte > [data-t], .sb-camino li > *, .sb-sabe dl > div, .sb-sabe section > p, #contacto .t3', ANCHO = '#menu > *, #lista > a, .acciones > .boton';
let medida = '';
export function reserva() {
  const k = [$$('.escena [data-t]').length, innerWidth, raiz.dataset.size, raiz.dataset.spacing, document.fonts.status, document.fonts.check('600 15px "Hanken Grotesk"')].join(); if (k === medida) return; medida = k;
  const otro = idioma() === 'en' ? 'es' : 'en', dice = e => e.dataset.t.split('.').reduce((o, c) => o?.[c], TEXTOS[otro]), altos = $$(ALTO), largos = $$(ANCHO), todos = [...new Set([...altos, ...largos].flatMap(e => [e, ...$$('[data-t]', e)]).filter(e => e.dataset.t))], era = todos.map(e => e.textContent);
  altos.forEach(e => { e.style.minHeight = ''; }); largos.forEach(e => { e.style.minWidth = ''; }); const mide = () => [altos.map(e => e.getBoundingClientRect().height), largos.map(e => e.getBoundingClientRect().width)], a = mide();
  todos.forEach(e => { e.textContent = dice(e) ?? e.textContent; }); const b = mide(); todos.forEach((e, i) => { e.textContent = era[i]; });
  altos.forEach((e, i) => { if (a[0][i] && Math.abs(a[0][i] - b[0][i]) > .5) e.style.minHeight = `${Math.max(a[0][i], b[0][i]).toFixed(2)}px`; }); largos.forEach((e, i) => { if (a[1][i] && Math.abs(a[1][i] - b[1][i]) > .1) e.style.minWidth = `${Math.max(a[1][i], b[1][i]).toFixed(2)}px`; });
}
