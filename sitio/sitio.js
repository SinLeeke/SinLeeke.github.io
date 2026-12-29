/* Une todo: ajustes guardados, menú, CV, contacto y las escenas. */
import { M, registra, enciende, mide, quieto, repintaTema, animaTema, listaCarga } from './motor.js';
import { t, traduce, idioma } from './textos.js';
import { dice, repite } from './hoja.js';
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
$$('[data-copiar]').forEach(b => { let id; b.onclick = async () => { const a = b.nextElementSibling; try { await navigator.clipboard.writeText(CORREO); b.textContent = a.textContent = t('contacto.copiado'); a.classList.add('oculto'); } catch { a.classList.remove('oculto'); a.textContent = t('contacto.nocopia'); } clearTimeout(id); id = setTimeout(() => { b.textContent = t('contacto.copiar'); a.textContent = ''; }, 2400); }; });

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
function habla(l) { raiz.dataset.lang = raiz.lang = l; document.title = t('titulo'); traduce(); repite(); pone(); }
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
  p.addEventListener('beforetoggle', e => { p.style.transform = p.style.transition = ''; if (e.newState !== 'open') { p.style.left = p.style.top = ''; return; } coloca(p, boton); });
  M.alMedir.add(() => { if (p.matches(':popover-open')) coloca(p, boton); }); // la letra, el idioma o la ventana mueven el botón con el panel abierto
  let y0 = 0, hist = [], va = false; const asa = p.querySelector('.asa');
  asa.addEventListener('pointerdown', e => { if (!M.celular) return; va = true; y0 = e.clientY; hist = [[e.timeStamp, y0]]; asa.setPointerCapture(e.pointerId); p.style.transition = 'none'; });
  asa.addEventListener('pointermove', e => { if (!va) return; const d = e.clientY - y0; p.style.transform = `translateY(${d > 0 ? d : d * .2}px)`; hist.push([e.timeStamp, e.clientY]); if (hist.length > 5) hist.shift(); });
  const fin = e => { if (!va) return; va = false; const d = e.clientY - y0, v = (e.clientY - hist[0][1]) / Math.max(1, e.timeStamp - hist[0][0]); p.style.transition = ''; if (d + v * 240 > p.offsetHeight * .4 && v > -.1) p.hidePopover(); /* cuenta dónde iba a llegar con el impulso, no dónde se soltó */ else p.style.transform = ''; };
  asa.addEventListener('pointerup', fin); asa.addEventListener('pointercancel', fin);
}; $$('[popover]').forEach(M.panel);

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
iniciaCarga({ destino: primera, esAbrir, baseLista, alTerminar: listaCarga, alCerrar: () => { document.readyState === 'complete' ? resto() : addEventListener('load', resto, { once: true }); } });
await baseLista;
