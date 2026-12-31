/* Une todo: ajustes guardados, menú, CV, contacto y las escenas. */
import { M, registra, enciende, mide, quieto, repintaTema, animaTema, listaCarga, alEntrar } from './motor.js';
import { t, traduce, idioma } from './textos.js';
import { dice, repite } from './hoja.js';
import { luz, mezcla } from './colores.js';
import { cambia as mezclaTexto, reserva } from './idioma.js';
import { iniciaCarga } from './carga.js';
import voybus, { telHTML } from './escenas/voybus.js';
import contacto from './escenas/contacto.js';

const raiz = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('jj-prefs') || '{}'); } catch { /* sin permiso para guardar */ }
const guarda = () => { try { localStorage.setItem('jj-prefs', JSON.stringify(prefs)); } catch { /* sin permiso para guardar */ } };

/* ---------- CV y contacto: lo mismo en el menú y al final ---------- */
const CV = [['cv.desarrollo', 'assets/CV_JuanGomez_Desarrollo.pdf'], ['cv.datos', 'assets/CV_JuanGomez_Datos_IA.pdf']], CORREO = 'juanjose.gomezvergara@gmail.com';
const fuera = '<svg class="fuera" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';
$$('[data-cv]').forEach(e => { e.innerHTML = `<h3 data-t="cv.titulo"></h3><ul class="filas">${CV.map(([n, u]) => `<li><span data-t="${n}"></span><a href="${u}" target="_blank" rel="noopener" data-t="cv.ver" data-t-aria="cv.verVoz" data-t-cual="${n}"></a><a href="${u}" download data-t="cv.bajar" data-t-aria="cv.bajarVoz" data-t-cual="${n}"></a></li>`).join('')}</ul>`; });
const REDES = [['WhatsApp', 'https://wa.me/56941546551'], ['GitHub', 'https://github.com/SinLeeke'], ['LinkedIn', 'https://www.linkedin.com/in/juan-jos%C3%A9-g%C3%B3mez-vergara']];
$$('[data-enlaces]').forEach(e => { e.innerHTML = `<h3 data-t="menu.contacto"></h3><ul class="filas"><li><a class="correo" href="mailto:${CORREO}">${CORREO.replace("@", "@<wbr>")}</a><button type="button" class="enlace" data-copiar data-t="contacto.copiar" data-t-aria="contacto.copiarVoz"></button><span class="aviso" role="status"></span></li>${REDES.map(([n, u]) => `<li><a class="ancha" href="${u}" target="_blank" rel="noopener noreferrer">${n}${fuera}</a></li>`).join('')}</ul>`; });
$$('[data-copiar]').forEach(b => { let id; b.onclick = async () => { const a = b.nextElementSibling; try { await navigator.clipboard.writeText(CORREO); b.textContent = a.textContent = t('contacto.copiado'); a.classList.add('oculto'); b.classList.add('hecho'); } catch { b.classList.remove('hecho'); a.classList.remove('oculto'); a.textContent = t('contacto.nocopia'); } clearTimeout(id); id = setTimeout(() => { b.classList.remove('hecho'); id = setTimeout(() => { b.textContent = t('contacto.copiar'); a.textContent = ''; }, 170); }, 2230); /* el visto se va antes de que vuelva el texto */ }; });

/* ---------- ajustes: idioma, tema y accesibilidad ---------- */
const INTERRUPTOR = { contrast: ['ajustes.contraste', 'high'], links: ['ajustes.enlaces', 'ul'], spacing: ['ajustes.espacio', 'loose'], motion: ['ajustes.quieto', 'reduce'] };
$('#ajustes').innerHTML = `<h3 data-t="ajustes.titulo"></h3>
  <div class="solo-cel par"><button type="button" class="fila" data-idioma data-t-aria="menu.idiomaVoz"><span data-t="ajustes.idioma"></span><b data-t="menu.idioma"></b></button><button type="button" class="fila" data-tema><span data-t="ajustes.tema"></span><b></b></button></div>
  <div class="fila tamano" role="group" data-t-aria="ajustes.tamano"><span data-t="ajustes.tamano"></span><span><button type="button" data-size="1">A</button><button type="button" data-size="1.25">A+</button><button type="button" data-size="1.5">A++</button></span></div>
  ${Object.entries(INTERRUPTOR).map(([k, [n]]) => `<button type="button" class="fila" role="switch" data-pref="${k}"><span data-t="${n}"></span><i aria-hidden="true"></i></button>`).join('')}
  <button type="button" class="fila" id="restablecer"><span data-t="ajustes.volver"></span></button><p class="t5" data-t="ajustes.nota"></p>`;
function pone() {
  $$('[data-pref]').forEach(b => b.setAttribute('aria-checked', String(raiz.dataset[b.dataset.pref] === INTERRUPTOR[b.dataset.pref][1])));
  $$('[data-size]').forEach(b => b.setAttribute?.('aria-pressed', String(+b.dataset.size === +(raiz.dataset.size || 1)))); raiz.removeAttribute('aria-pressed');
  const oscuro = raiz.dataset.theme === 'dark'; $$('[data-tema]').forEach(b => { b.setAttribute('aria-label', t(oscuro ? 'menu.claro' : 'menu.oscuro')); const c = b.querySelector('b'); if (c) c.textContent = t(oscuro ? 'menu.claro' : 'menu.oscuro'); });
}
function habla(l) { raiz.dataset.lang = raiz.lang = l; document.title = t('titulo'); traduce(); $$('[data-copiar]').forEach(b => { b.dataset.hecho = t('contacto.copiado'); b.classList.remove('hecho'); }); repite(); pone(); }
M.traduce = traduce; M.antesDeMedir = reserva;
let transTema = null, finCambia = 0;
function cambiaTema(boton) {
  const nuevo = raiz.dataset.theme === 'dark' ? 'light' : 'dark';
  prefs.theme = nuevo; guarda();
  if (quieto()) { raiz.dataset.theme = nuevo; pone(); return; }
  if (typeof document.startViewTransition === 'function') {
    transTema?.skipTransition?.();
    const r = boton?.getBoundingClientRect?.();
    const x = r && r.width ? r.left + r.width / 2 : innerWidth / 2;
    const y = r && r.height ? r.top + r.height / 2 : 36;
    const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    raiz.style.setProperty('--tx', `${x.toFixed(1)}px`);
    raiz.style.setProperty('--ty', `${y.toFixed(1)}px`);
    raiz.style.setProperty('--tr', `${Math.ceil(rad)}px`);
    raiz.classList.remove('cambia');
    raiz.classList.add('tema-viaja');
    const vt = transTema = document.startViewTransition(() => {
      raiz.dataset.theme = nuevo;
      pone();
      repintaTema();
    });
    vt.finished.finally(() => { if (transTema === vt) { transTema = null; raiz.classList.remove('tema-viaja'); } });
    return;
  }
  const desde = M.color ? [M.color.fondo, M.color.tinta, M.color.toque] : null;
  clearTimeout(finCambia);
  raiz.classList.add('cambia');
  raiz.dataset.theme = nuevo;
  pone();
  animaTema(desde);
  finCambia = setTimeout(() => raiz.classList.remove('cambia'), 420);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-idioma],[data-tema],[data-pref],button[data-size],#restablecer'); if (!b) return;
  if (b.dataset.idioma !== undefined) { prefs.lang = idioma() === 'en' ? 'es' : 'en'; mezclaTexto(() => habla(prefs.lang)); }
  else if (b.dataset.tema !== undefined) { cambiaTema(b); return; }
  else if (b.dataset.pref) { const k = b.dataset.pref, si = INTERRUPTOR[k][1]; prefs[k] = raiz.dataset[k] = raiz.dataset[k] === si ? 'normal' : si; }
  else if (b.dataset.size) prefs.size = raiz.dataset.size = +b.dataset.size;
  else { ['size', 'contrast', 'links', 'spacing', 'motion'].forEach(k => delete prefs[k]); raiz.dataset.size = 1; raiz.dataset.links = raiz.dataset.spacing = 'normal'; raiz.dataset.contrast = matchMedia('(prefers-contrast: more)').matches ? 'high' : 'normal'; raiz.dataset.motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduce' : 'normal'; }
  guarda(); pone();
});

/* ---------- paneles: en computador salen de su botón; en celular suben desde abajo y se pueden arrastrar para cerrar ---------- */
const coloca = (p, boton) => {
  if (M.celular) { p.style.left = p.style.top = p.style.bottom = ''; p.style.removeProperty('--tope'); return; }
  const r = boton.getBoundingClientRect(), w = Math.min(25 * parseFloat(getComputedStyle(raiz).fontSize), innerWidth - 32), x = Math.max(16, Math.min(r.right - w, innerWidth - w - 16)), y = r.bottom + 8, sube = p.dataset.arriba !== undefined, arriba = sube && r.top > innerHeight - r.bottom, z = innerHeight - r.top + 8;
  p.style.left = `${x}px`; p.style.top = arriba ? 'auto' : `${y}px`; p.style.bottom = arriba ? `${z}px` : ''; p.style.setProperty('--tope', `${arriba ? z : y}px`); p.style.transformOrigin = `${r.left + r.width / 2 - x}px ${arriba ? '100%' : 0}`;
  if (sube && Math.max(r.top, innerHeight - r.bottom) < 25 * parseFloat(getComputedStyle(raiz).fontSize)) { p.style.top = '16px'; p.style.bottom = ''; p.style.setProperty('--tope', '16px'); } // con letra grande no cabe ni arriba ni abajo del botón: usa toda la pantalla
};
M.panel = p => {
  const boton = $(`[popovertarget=${p.id}]`); boton.setAttribute('aria-haspopup', 'dialog');
  p.addEventListener('beforetoggle', e => { p.style.transform = p.style.transition = ''; if (e.newState === 'open') coloca(p, boton); }); // al cerrar conserva su lugar: si no, se va desde una esquina de la pantalla
  M.alMedir.add(() => { if (p.matches(':popover-open')) coloca(p, boton); }); // la letra, el idioma o la ventana mueven el botón con el panel abierto
  let y0 = 0, base = 0, hist = [], va = false; const asa = p.querySelector('.asa');
  asa.addEventListener('pointerdown', e => { if (!M.celular || !p.matches(':popover-open')) return; va = true; base = new DOMMatrix(getComputedStyle(p).transform).m42; /* si todavía viene subiendo, se toma donde está */ y0 = e.clientY - base; hist = [[e.timeStamp, y0]]; asa.setPointerCapture(e.pointerId); p.style.transition = 'none'; p.style.transform = `translateY(${base}px)`; });
  asa.addEventListener('pointermove', e => { if (!va) return; const d = e.clientY - y0; p.style.transform = `translateY(${d > 0 ? d : d * .2}px)`; hist.push([e.timeStamp, e.clientY]); if (hist.length > 5) hist.shift(); });
  const fin = e => { if (!va) return; va = false; const d = e.clientY - y0, v = (e.clientY - hist[0][1]) / Math.max(1, e.timeStamp - hist[0][0]); p.style.transition = ''; if (d + v * 240 > p.offsetHeight * .4 && v > -.1) p.hidePopover(); /* cuenta dónde iba a llegar con el impulso, no dónde se soltó */ else p.style.transform = ''; };
  asa.addEventListener('pointerup', fin); asa.addEventListener('pointercancel', fin);
}; $$('[popover]').forEach(M.panel);

/* ---------- la lista de abajo: un punto que pasa por debajo de los nombres ---------- */
const punto = $('#lista .va'), nombres = {}; let porDonde = 0;
const lugar = j => { const s = M.secciones; if (nombres[s[j].id] !== undefined) return nombres[s[j].id]; let a = j, b = j; while (a > 0 && nombres[s[a].id] === undefined) a--; while (b < s.length - 1 && nombres[s[b].id] === undefined) b++; return ((nombres[s[a].id] ?? 0) + (nombres[s[b].id] ?? 0)) / 2; }; // «Algo más grande» no está en la lista: queda entre sus dos vecinas
const pasaPunto = u => { porDonde = u; const n = M.secciones.length; if (!n) return; const i = Math.min(Math.floor(u), n - 1), a = lugar(i); punto.style.transform = `translateX(${(a + (lugar(Math.min(i + 1, n - 1)) - a) * (u - i)).toFixed(2)}px)`; };
M.alPasar.add(pasaPunto); M.alMedir.add(() => { $$('#lista a').forEach(a => { nombres[a.dataset.ir] = a.offsetLeft + a.offsetWidth / 2; }); pasaPunto(porDonde); });

/* ---------- el botón principal: por dentro aparece la trama del fondo, desde donde entró la mano, y se va por donde salió ---------- */
/* Cada punto guarda su tamaño y va hacia el que le toca, así entrar y salir a mitad de camino no salta. El color se aleja del de la letra, como en trama.js: el texto nunca se lee peor. */
const PASO = 9, GRANDE = 3.2, tramas = new Map(), sinTrama = () => quieto() || raiz.dataset.contrast === 'high', hex = c => '#' + c.match(/[\d.]+/g).slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); let cuadroB = 0, antesB = 0;
function midePuntos(o) {
  const { b, c } = o, W = b.offsetWidth, H = b.offsetHeight, d = Math.min(devicePixelRatio || 1, 2), g = document.createRange(), s = getComputedStyle(b), fondo = hex(s.backgroundColor); g.selectNodeContents(b); const q = b.getBoundingClientRect(), z = W / q.width || 1, r = g.getBoundingClientRect(), T = [(r.left - q.left) * z, (r.top - q.top) * z, (r.right - q.left) * z, (r.bottom - q.top) * z], l = [];
  if (o.W !== W || o.H !== H) { o.W = W; o.H = H; c.width = Math.round(W * d); c.height = Math.round(H * d); o.d = d; o.p = null; }
  o.color = luz(hex(s.color)) > luz(fondo) ? mezcla(fondo, '#000000', .2) : mezcla(fondo, '#FFFFFF', .32);
  if (o.p) return; for (let j = 0, y = H / 2 % PASO - PASO; y < H + PASO; y += PASO, j++) for (let x = W / 2 % PASO - PASO + (j & 1) * PASO / 2; x < W + PASO; x += PASO) { const lejos = Math.min(1, Math.hypot(Math.max(T[0] - x, 0, x - T[2]), Math.max(T[1] - y, 0, y - T[3])) / 24); l.push({ x, y, v: 0, r: GRANDE * lejos }); } o.p = l; // detrás del texto no hay ninguno
}
function pintaPuntos(o) { const x = o.c.getContext('2d'); x.setTransform(o.d, 0, 0, o.d, 0, 0); x.clearRect(0, 0, o.W, o.H); x.fillStyle = o.color; x.beginPath(); for (const p of o.p) { const r = p.r * p.v; if (r > .15) { x.moveTo(p.x + r, p.y); x.arc(p.x, p.y, r, 0, 6.2832); } } x.fill(); }
function andaPuntos(ahora) {
  const dt = Math.min((ahora - (antesB || ahora - 16)) / 1000, .05); antesB = ahora; let vivo = false;
  for (const [b, o] of tramas) {
    if (sinTrama() || !b.isConnected) { suelta(o); continue; } if (!o.sigue) continue;
    o.t += dt; const alcance = o.t * (o.dentro ? 1500 : 700), k = 1 - Math.exp(-dt / (o.dentro ? .05 : .09)); let mueve = false, queda = false;
    for (const p of o.p) { const d = Math.hypot(p.x - o.x, p.y - o.y), meta = o.dentro ? (d < alcance || p.v === 1 ? 1 : p.v) : d > o.lejos - alcance ? 0 : p.v; p.v += (meta - p.v) * k; if (Math.abs(meta - p.v) < .01) p.v = meta; if (p.v !== (o.dentro ? 1 : 0)) mueve = true; if (p.v) queda = true; }
    pintaPuntos(o); o.sigue = mueve; if (mueve) vivo = true; else if (!queda) suelta(o);
  }
  cuadroB = vivo ? requestAnimationFrame(andaPuntos) : 0; if (!vivo) antesB = 0;
}
const suelta = o => { o.mira.disconnect(); o.c.remove(); tramas.delete(o.b); };
function haciaPuntos(b, dentro, e) { // e: por dónde entró o salió; con el teclado, desde el centro
  let o = tramas.get(b); if (sinTrama() || (!o && (!dentro || b.disabled || b.getAttribute('aria-disabled') === 'true')) || o?.dentro === dentro) return;
  if (!o) { o = { b, c: document.createElement('canvas') }; o.c.setAttribute('aria-hidden', 'true'); o.mira = new MutationObserver(() => { if (!o.c.isConnected && b.isConnected) { b.append(o.c); remidePuntos(o); } }); tramas.set(b, o); midePuntos(o); b.append(o.c); o.mira.observe(b, { childList: true }); } // al cambiar su texto se va todo lo que tiene adentro
  const r = b.getBoundingClientRect(), z = o.W / r.width || 1; o.x = e ? Math.max(0, Math.min(o.W, (e.clientX - r.left) * z)) : o.W / 2; o.y = e ? Math.max(0, Math.min(o.H, (e.clientY - r.top) * z)) : o.H / 2;
  o.lejos = Math.hypot(Math.max(o.x, o.W - o.x), Math.max(o.y, o.H - o.y)); o.dentro = dentro; o.t = 0; o.sigue = true; cuadroB ||= requestAnimationFrame(andaPuntos);
}
const remidePuntos = o => { const v = o.p, W = o.W; midePuntos(o); if (o.p !== v) o.p.forEach(p => { p.v = o.dentro ? 1 : 0; }); pintaPuntos(o); };
document.addEventListener('pointerover', e => { const b = e.target.closest?.('.boton'); if (b && !b.contains(e.relatedTarget)) haciaPuntos(b, true, e); });
document.addEventListener('pointerout', e => { const b = e.target.closest?.('.boton'); if (b && !b.contains(e.relatedTarget) && !b.matches(':focus-visible')) haciaPuntos(b, false, e); });
document.addEventListener('focusin', e => { if (e.target.matches('.boton:focus-visible')) haciaPuntos(e.target, true); });
document.addEventListener('focusout', e => { if (e.target.matches('.boton') && !e.target.matches(':hover')) haciaPuntos(e.target, false); });
M.alCambiar.add(() => { if (tramas.size) requestAnimationFrame(() => tramas.forEach(remidePuntos)); }); // otra pantalla u otro tema: otro color

/* ---------- la hoja de un proyecto abierto: con el mouse cerca del borde que asoma, sube 8 px ---------- */
{ const caja = $('#proyecto'), hoja = $('#hoja'), fina = matchMedia('(hover: hover) and (pointer: fine)'); let si = false, y = -1;
  const mira = e => { if (e) y = e.pointerType === 'mouse' && !e.target.closest?.('#ventana :is(button, a, input, select, [data-control])') ? e.clientY : -1; const cerca = y >= 0 && M.abierta && M.k.v > .98 && !quieto() && fina.matches && caja.scrollTop < 8 && y > hoja.offsetTop - (si ? 88 : 56); if (cerca !== si) caja.classList.toggle('asoma', si = cerca); };
  caja.addEventListener('pointermove', mira, { passive: true }); caja.addEventListener('scroll', () => mira(), { passive: true }); raiz.addEventListener('pointerleave', () => { y = -1; mira(); }); $('#volver').addEventListener('click', () => { y = -1; mira(); }); }

/* ---------- escenas ---------- */
$('.vb-casa').innerHTML = telHTML(false); $('.vb-casa').onclick = () => $('#voybus [data-abrir]').click(); // tocar el teléfono también abre el proyecto
/* VoyBus es lo primero que se ve. Las demás escenas llegan cuando la página ya se puede usar, o antes si la dirección apunta a una de ellas. */
const LUEGO = { divine: 1, ufc: 1, velo: 1, rocas: 1, algo: 0, sobre: 0, visitas: 0 }, traidas = {}; // 1: trae su propio CSS; el de Sobre mí y el de Visitas van en la portada porque cambian el alto de la página
const estilo = id => new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `sitio/escenas/${id}.css`; l.onload = l.onerror = ok; document.head.append(l); });
const trae = id => traidas[id] ||= Promise.all([import(`./escenas/${id}.js`), LUEGO[id] && estilo(id)]).then(([m]) => m.default).catch(() => { delete traidas[id]; if (id === 'sobre') $('#foto').style.opacity = 1; });
const suma = async ids => { const l = (await Promise.all(ids.map(trae))).filter(e => e && !M.escenas[e.id]); l.forEach(registra); return l.length; }; // se registran juntas y se miden enseguida: nunca se dibuja una sin medir
M.trae = id => id in LUEGO ? suma([id]).then(n => n && mide()) : null;
Object.entries({ divine: 'e.cerrada', ufc: 'e.espera', velo: 'e.listo', rocas: 'e.enfoca', visitas: 'e.parte' }).forEach(([id, c]) => dice(id, c));
habla(idioma()); [voybus, contacto].forEach(registra);
const esAbrir = /^#abrir-/.test(location.hash), primera = location.hash.replace(/^#(abrir-)?/, '');
const baseLista = (primera in LUEGO ? suma([primera]) : Promise.resolve()).then(() => enciende());
const resto = () => (window.requestIdleCallback || setTimeout)(() => suma(Object.keys(LUEGO)).then(n => n && mide()), { timeout: 900 });
iniciaCarga({ destino: primera, esAbrir, baseLista, alTerminar: listaCarga, alCerrar: () => { // las demás pantallas se bajan desde ya, pero se arman cuando termina la entrada
  Object.keys(LUEGO).forEach(id => { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = `sitio/escenas/${id}.js`; document.head.append(l); });
  alEntrar(() => { document.readyState === 'complete' ? resto() : addEventListener('load', resto, { once: true }); });
} });
await baseLista;
