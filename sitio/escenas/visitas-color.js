/* El selector de "Otro color": un campo de puntos como el de la paleta, pero con cualquier color. Se arrastra, se usa con las flechas o se escribe el código.
   Es un panel igual a los del menú, en vez del selector del sistema. El color se aplica al momento. */
import { M, limita } from '../motor.js';
import { contraste } from '../colores.js';
import { t } from '../textos.js';

const COLS = 19, FILAS = 9, ES = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
const hex = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(5)}${f(3)}${f(1)}`; };
const deHex = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b), h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, v ? d / v : 0, v]; };

/* boton: el que lo abre; lee(): el color de ahora; elige(hex): lo aplica */
export function montaColor({ boton, lee, elige }) {
  const p = document.createElement('div'); p.id = 'p-color'; p.className = 'hojita'; p.popover = 'auto'; p.setAttribute('role', 'dialog'); p.dataset.arriba = ''; p.dataset.tAria = 'visitas.otro';
  p.innerHTML = `<i class="asa" aria-hidden="true"></i><h3 data-t="visitas.otro"></h3>
    <div class="vc-campo" role="slider" tabindex="0" data-t-aria="visitas.color.campo" aria-valuemin="0" aria-valuemax="100"><canvas aria-hidden="true"></canvas><i class="vc-punta" aria-hidden="true"></i></div>
    <div class="vc-tono"><canvas aria-hidden="true"></canvas><i class="vc-punta" aria-hidden="true"></i><input type="range" min="0" max="359" step="1" data-t-aria="visitas.color.tono"></div>
    <div class="vc-fila"><i class="vc-muestra" aria-hidden="true"></i><label for="vi-otro" data-t="visitas.color.codigo"></label><input type="text" id="vi-otro" maxlength="7" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text"><button type="button" class="boton" data-t="visitas.color.listo"></button></div>`;
  document.body.append(p); boton.setAttribute('popovertarget', p.id); M.panel(p); M.traduce(p);
  const $ = s => p.querySelector(s), campo = $('.vc-campo'), tono = $('.vc-tono'), rango = $('.vc-tono input'), codigo = $('#vi-otro'), [pa, pb] = p.querySelectorAll('.vc-punta'); let H = 0, S = 1, V = 1, hecho = '', ancho = '', eje = 0; // eje: qué cambió al final en el campo, la intensidad o el brillo. Es el número que se le dice al lector de pantalla

  const puntos = (caja, cols, filas, color) => { // cada punto muestra el color que se elige ahí
    const c = caja.querySelector('canvas'), w = caja.clientWidth, h = caja.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return; c.width = Math.round(w * d); c.height = Math.round(h * d); const g = c.getContext('2d'), pw = w / cols, ph = h / filas, r = Math.min(pw, ph) * .4, fondo = M.color?.fondo || '#FFFFFF'; g.scale(d, d); g.strokeStyle = M.color?.tinta || '#000000';
    for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) { const q = color(i / (cols - 1), filas > 1 ? j / (filas - 1) : 0); g.globalAlpha = 1; g.fillStyle = q; g.beginPath(); g.arc((i + .5) * pw, (j + .5) * ph, r, 0, 6.2832); g.fill(); if (contraste(q, fondo) < 1.6) { g.globalAlpha = .34; g.beginPath(); g.arc((i + .5) * pw, (j + .5) * ph, r - .5, 0, 6.2832); g.stroke(); } }
  };
  /* Los centros del primer y del último punto son los extremos, así la punta calza justo con el color */
  const lugar = (k, n) => `${((k * (n - 1) + .5) / n * 100).toFixed(3)}%`, deLugar = (x, r, n) => limita(((x - r) * n - .5) / (n - 1));
  function pinta() {
    const c = hex(H, S, V), clave = [H, campo.clientWidth, M.color?.clave].join(); if (clave !== hecho) { hecho = clave; puntos(campo, COLS, FILAS, (x, y) => hex(H, x, 1 - y)); const w = [campo.clientWidth, M.color?.clave].join(); if (w !== ancho) { ancho = w; puntos(tono, COLS, 1, x => hex(x * 359, 1, 1)); } }
    pa.style.left = lugar(S, COLS); pa.style.top = lugar(1 - V, FILAS); pb.style.left = lugar(H / 359, COLS); p.style.setProperty('--c', c); p.style.setProperty('--h', hex(H, 1, 1));
    rango.value = Math.round(H); rango.setAttribute('aria-valuetext', `${Math.round(H)}°`); campo.setAttribute('aria-valuenow', Math.round((eje ? V : S) * 100)); campo.setAttribute('aria-valuetext', t('visitas.color.valor', { s: Math.round(S * 100), v: Math.round(V * 100) })); if (document.activeElement !== codigo) codigo.value = c.toUpperCase(); return c;
  }
  const pon = c => { const [h, s, v] = deHex(c); if (s && v) H = h; /* un gris no tiene tono: se queda el que había */ S = s; V = v; pinta(); }, cambia = () => elige(pinta());

  const arrastra = (caja, mueve) => { let id = null; caja.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; caja.setPointerCapture(id); (caja === campo ? campo : rango).focus({ preventScroll: true }); e.preventDefault(); mueve(e); }); caja.addEventListener('pointermove', e => { if (e.pointerId === id) mueve(e); }); for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) caja.addEventListener(v, e => { if (e.pointerId === id) id = null; }); };
  arrastra(campo, e => { const r = campo.getBoundingClientRect(); S = deLugar((e.clientX - r.left) / r.width, 0, COLS); V = 1 - deLugar((e.clientY - r.top) / r.height, 0, FILAS); cambia(); });
  arrastra(tono, e => { const r = tono.getBoundingClientRect(); H = 359 * deLugar((e.clientX - r.left) / r.width, 0, COLS); cambia(); });
  rango.addEventListener('input', () => { H = +rango.value; cambia(); });
  campo.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); eje = d[1] ? 1 : 0; const paso = e.shiftKey ? .1 : .02; S = limita(S + d[0] * paso); V = limita(V + d[1] * paso); cambia(); });
  codigo.addEventListener('input', () => { const m = ES.exec(codigo.value.trim()); if (!m) { codigo.setAttribute('aria-invalid', 'true'); return; } codigo.removeAttribute('aria-invalid'); const c = `#${m[1].length === 3 ? [...m[1]].map(x => x + x).join('') : m[1]}`.toLowerCase(); pon(c); elige(c); });
  codigo.addEventListener('blur', () => { codigo.removeAttribute('aria-invalid'); pinta(); }); codigo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); p.hidePopover(); } });
  $('.boton').onclick = () => p.hidePopover();
  p.addEventListener('toggle', e => { if (e.newState === 'open') { hecho = ancho = ''; pon(lee()); } }); new ResizeObserver(() => { if (p.matches(':popover-open')) pinta(); }).observe(campo); M.alCambiar.add(() => { if (p.matches(':popover-open')) pinta(); });
}
