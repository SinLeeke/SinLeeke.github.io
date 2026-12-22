/* Une las piezas: textos, hoja, formulario, Clawd y un solo bucle de cuadros */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), raiz = document.documentElement, q = new URLSearchParams(location.search);
  const TX = {
    es: {
      titulo: 'Firma el cielo', bajada: 'Dibuja, escribe algo corto o haz las dos cosas. Clawd lo cuelga en el cielo como una estrella más.',
      aqui: 'Dibuja aquí', deshacer: 'Deshacer', borrar: 'Borrar', mensaje: 'Mensaje', nombre: 'Nombre, si quieres', enviar: 'Enviar al cielo', enviando: 'Va volando…', colores: 'Color', grosores: 'Tamaño del pincel', nColor: ['Tinta', 'Ámbar', 'Naranja', 'Rojo', 'Rosado', 'Violeta', 'Celeste', 'Verde'], nGrosor: ['Fino', 'Mediano', 'Grueso', 'Muy grueso'],
      nuevas: 'Ir a las más nuevas', antiguas: 'Ir a las más antiguas', ejemplo: 'Las 14 tarjetas son de ejemplo.', sinEjemplo: 'El cielo sin los ejemplos.', verVacio: 'Ver el cielo vacío', verLleno: 'Volver a los ejemplos',
      vacioT: 'Este cielo espera su primera visita', vacioP: 'Clawd ya tiene lista tu estrella.',
      vacia: 'La hoja está vacía. Dibuja algo o escribe un mensaje.', lleno: 'En esta tarjeta no cabe otro trazo. Borra alguno para seguir.', error: 'No se pudo enviar. Tu tarjeta sigue aquí, prueba de nuevo.',
      lista: 'Tarjetas de visitas, de la más nueva a la más antigua. Flechas para recorrerlas, Enter para ver cómo se dibujó.', dibujo: 'Dibujo de una visita', espera: 'Solo tú la ves. Los demás la verán cuando Juan la apruebe.',
      listo: 'Tu estrella ya está en el cielo. Los demás la verán cuando Juan la apruebe.', lienzo: 'Hoja para dibujar', ayuda: 'Con teclado: las flechas mueven el lápiz, espacio lo baja y lo sube, Z deshace. También puedes saltarte el dibujo y escribir un mensaje.', quedan: n => `${n} de 90`, borrado: 'Dibujo borrado', deshecho: 'Trazo deshecho',
    },
    en: {
      titulo: 'Sign the sky', bajada: 'Draw, write something short, or do both. Clawd hangs it in the sky as one more star.',
      aqui: 'Draw here', deshacer: 'Undo', borrar: 'Clear', mensaje: 'Message', nombre: 'Name, if you like', enviar: 'Send to the sky', enviando: 'On its way…', colores: 'Color', grosores: 'Brush size', nColor: ['Ink', 'Amber', 'Orange', 'Red', 'Pink', 'Violet', 'Sky blue', 'Green'], nGrosor: ['Fine', 'Medium', 'Thick', 'Extra thick'],
      nuevas: 'Go to the newest', antiguas: 'Go to the oldest', ejemplo: 'These 14 cards are examples.', sinEjemplo: 'The sky without the examples.', verVacio: 'See the empty sky', verLleno: 'Bring back the examples',
      vacioT: 'This sky is waiting for its first visitor', vacioP: 'Clawd has your star ready.',
      vacia: 'The page is empty. Draw something or write a message.', lleno: 'This card can\'t hold another stroke. Undo one to keep going.', error: 'It couldn\'t be sent. Your card is still here, try again.',
      lista: 'Visitor cards, newest to oldest. Arrow keys to move through them, Enter to watch one being drawn.', dibujo: 'A visitor\'s drawing', espera: 'Only you can see it. Others will once Juan approves it.',
      listo: 'Your star is in the sky. Others will see it once Juan approves it.', lienzo: 'Drawing page', ayuda: 'With a keyboard: arrow keys move the pen, space puts it down and lifts it, Z undoes. You can also skip the drawing and write a message.', quedan: n => `${n} of 90`, borrado: 'Drawing cleared', deshecho: 'Stroke undone',
    },
  };
  const seccion = $('#firma'), hoja = $('#hoja'), lienzo = $('#trazo'), msg = $('#mensaje'), autor = $('#autor'), form = $('#form'), aviso = $('#aviso'), aqui = $('#aqui'), vista = $('#vista');
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), E = { tema: raiz.dataset.theme, lang: raiz.dataset.lang, quieto: raiz.dataset.motion === 'reduce', pide: () => pide() };
  const t = k => TX[E.lang][k], decir = s => { $('#voz').textContent = ''; setTimeout(() => { $('#voz').textContent = s; }, 60); };
  let enviando = false, ejemplos = !q.has('vacio'), avisoK = null, sucio = true, raf = 0, ultimo = 0, visible = true, tecla = false, usado = false; const pincel = { c: 2, g: 1 };
  const cielo = crearCielo({ seccion, vista, lista: $('#lista'), red: $('#red'), mini: $('#mini'), estado: () => E, textos: () => TX[E.lang], alMover: (a, b) => { $('#nuevas').disabled = a; $('#antiguas').disabled = b; pide(); } });
  const sup = Luz.crearSuperficie(lienzo, { tema: () => E.tema, quieto: () => E.quieto, pincel: () => pincel, lleno: () => avisar('lleno'), cambia: que => { if (que === 'deshacer' || que === 'borrar') decir(t(que === 'borrar' ? 'borrado' : 'deshecho')); if (que === 'empieza') { usado = true; if (avisoK) avisar(null); } if (que !== 'punta') botones(); pide(); } });
  const centro = () => { const s = seccion.getBoundingClientRect(), r = lienzo.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + r.height / 2, r.width]; }; // la hoja, en coordenadas de la sección
  const clawd = crearClawd($('#fx'), { cielo, estado: () => E, hoja: centro });

  /* ---------- colores y pinceles ---------- */
  const opcion = (nombre, i, medida) => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); l.className = 'opcion'; r.type = 'radio'; r.name = nombre; r.value = i; l.style.cssText = medida; l.append(r, s); return l; };
  $('#colores').append(...Luz.PALETA.dark.map((_, i) => opcion('color', i, `--c:var(--c${i})`))); $('#grosores').append(...Luz.GROSOR.map((_, i) => opcion('grosor', i, `--d:${[5, 9, 15, 23][i]}px`)));
  const elige = () => { $(`[name=color][value="${pincel.c}"]`).checked = true; $(`[name=grosor][value="${pincel.g}"]`).checked = true; hoja.style.setProperty('--pincel', `var(--c${pincel.c})`); };
  hoja.addEventListener('change', e => { if (e.target.name === 'color') pincel.c = +e.target.value; else if (e.target.name === 'grosor') pincel.g = +e.target.value; else return; elige(); pide(); });
  const tintas = () => Luz.PALETA[E.tema].forEach((c, i) => raiz.style.setProperty('--c' + i, c));

  /* ---------- formulario ---------- */
  function avisar(k, bien) { avisoK = k; aviso.textContent = k ? t(k) : ''; aviso.className = 'aviso' + (bien ? ' bien' : ''); form.parentNode.classList.toggle('falta', k === 'vacia'); msg.toggleAttribute('aria-invalid', k === 'vacia'); }
  function botones() {
    $('#deshacer').disabled = enviando || !sup.hayHistoria; $('#borrar').disabled = enviando || sup.vacia; const texto = msg.value.trim();
    aqui.hidden = !sup.vacia || usado && !!texto || enviando;
    form.classList.toggle('lista', !!texto || !sup.vacia); $('#cuenta').textContent = t('quedan')(msg.value.length); $('#enviar').textContent = t(enviando ? 'enviando' : 'enviar'); $('#enviar').setAttribute('aria-disabled', enviando);
  }
  msg.addEventListener('input', () => { if (/\n/.test(msg.value)) msg.value = msg.value.replace(/\n/g, ' '); if (avisoK) avisar(null); botones(); pide(); });
  msg.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  addEventListener('keydown', () => { tecla = true; }, true); addEventListener('pointerdown', () => { tecla = false; }, true);
  $('#deshacer').onclick = () => sup.deshacer(); $('#borrar').onclick = () => sup.borrar();
  $('#nuevas').onclick = () => cielo.paso(-1); $('#antiguas').onclick = () => cielo.paso(1);
  $('#ejemplos').onclick = async () => { if (enviando) return; ejemplos = !ejemplos; await cargar(); textos(); };
  async function cargar() { cielo.pinta(await CieloDatos.leerTarjetas({ ejemplos })); cielo.alPrincipio(); vacio(); pide(); }
  const vacio = () => { $('#vacio').hidden = cielo.cuantas > 0; seccion.classList.toggle('sin-visitas', !cielo.cuantas); };

  form.addEventListener('submit', async e => {
    e.preventDefault(); if (enviando) return;
    if (sup.vacia && !msg.value.trim()) { avisar('vacia'); if (tecla) msg.focus(); pide(); return; }
    enviando = true; sup.activa = false; const trazos = sup.trazos.slice(); let nueva;
    try { nueva = await CieloDatos.crearTarjeta({ mensaje: msg.value, autor: autor.value, dibujo: sup.dato(), color: pincel.c }); } catch (_) { enviando = false; sup.activa = true; botones(); avisar('error'); return; }
    if (document.activeElement && document.activeElement !== $('#enviar')) document.activeElement.blur(); // baja el teclado del celular
    if (vista.getBoundingClientRect().top < 0 || !ancho()) (ancho() ? seccion : vista).scrollIntoView({ behavior: E.quieto ? 'auto' : 'smooth', block: 'start' });
    const ahora = performance.now(), li = cielo.sumar(nueva), a = cielo.nudo(li); vacio();
    const fin = () => { msg.value = ''; enviando = false; sup.activa = true; botones(); avisar('listo', true); decir(t('listo')); pide(); };
    if (E.quieto) { sup.vaciar(); clawd.quieta(); fin(); return; }
    clawd.colgar({ trazos, color: Luz.color(nueva.color, E.tema), a, t: ahora, pone: () => { const m = performance.now(); cielo.posar(li, m); cielo.ola(a.x - cielo.cam + cielo.ox, a.y + cielo.oy, m); fin(); } });
    sup.vaciar(); botones(); pide();
  });
  vista.addEventListener('click', e => { const s = seccion.getBoundingClientRect(); if (clawd.toca(e.clientX - s.left, e.clientY - s.top)) pide(); });

  /* ---------- invitación: un planeta con su anillo se dibuja solo, con dos pinceles y dos colores, hasta que alguien toca ---------- */
  const giro = (n, a, l, f) => Array.from({ length: n }, (_, i) => f(a + i / (n - 1) * l)), GUIA = [{ c: 2, g: 1, p: giro(38, 2.75, 6.4, k => [128 + Math.cos(k) * 34, 80 + Math.sin(k) * 33]) }, { c: 1, g: 0, p: giro(40, 2.5, 6.3, k => [128 + Math.cos(k) * 60 + Math.sin(k) * 5, 80 - Math.cos(k) * 18 + Math.sin(k) * 14]) }];
  function guia(x, ahora) {
    if (usado || aqui.hidden || !sup.vacia) return false; const c = E.quieto ? 2600 : ahora % 6000, va = E.quieto ? .5 : Math.min(1, Math.max(0, 1 - (c - 4200) / 900)) * .6; let n = c / 1900 * 78; if (va <= 0) return true;
    GUIA.forEach(g => { const m = Math.min(g.p.length, Math.floor(n)); n -= g.p.length; if (m > 1) Luz.traza(x, { ...g, p: g.p.slice(0, m) }, E.tema, va); }); return true;
  }

  /* ---------- bucle ---------- */
  function pide() { sucio = true; if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); }
  function cuadro(ahora) {
    raf = 0; const dt = ultimo ? ahora - ultimo : 16; ultimo = ahora; sucio = false;
    const mov = cielo.avanzar(dt), p = sup.punta, h = centro(), vivo = clawd.pintar(ahora, { color: Luz.color(pincel.c, E.tema), traz: !sup.vacia || !!msg.value.trim(), punta: p && [h[0] + (p[0] / Luz.AN - .5) * h[2], h[1] + (p[1] / Luz.AL - .5) * h[2] * .75] });
    cielo.guia = clawd.mano; cielo.dibujar(ahora); $('#lista').style.transform = `translate3d(${-cielo.cam}px,0,0)`;
    const cal = sup.pintar(ahora, x => guia(x, ahora));
    if ((!E.quieto || sucio || mov) && (vivo || mov || cal || sucio) && visible && !document.hidden) raf = raf || requestAnimationFrame(cuadro); else ultimo = 0;
  }

  /* ---------- medidas, tema, idioma ---------- */
  const ancho = () => seccion.clientWidth >= 900;
  function medir() {
    cielo.grande = ancho(); const d = Math.min(devicePixelRatio || 1, 2); sup.medir(lienzo.clientWidth, d); fondo(); $('#fx').style.height = seccion.clientHeight + 'px'; clawd.medir(seccion.clientWidth, seccion.clientHeight, ancho() ? Math.min(d, 1.5) : d);
  }
  function textos() {
    raiz.lang = E.lang; document.title = t('titulo'); document.querySelectorAll('[data-t]').forEach(n => { n.textContent = t(n.dataset.t); }); document.querySelectorAll('[data-al]').forEach(n => n.setAttribute('aria-label', t(n.dataset.al)));
    document.querySelectorAll('[name=color]').forEach((n, i) => n.setAttribute('aria-label', t('nColor')[i])); document.querySelectorAll('[name=grosor]').forEach((n, i) => n.setAttribute('aria-label', t('nGrosor')[i]));
    $('#notaEj').textContent = t(ejemplos ? 'ejemplo' : 'sinEjemplo'); $('#ejemplos').textContent = t(ejemplos ? 'verVacio' : 'verLleno'); if (avisoK) aviso.textContent = t(avisoK); botones();
  }
  // en claro, el mármol del sitio: vetas finas y rubor, pintado una sola vez a media resolución
  let pintado = '';
  function fondo() {
    const c = $('#fondo'), w = Math.round(seccion.clientWidth / 2), h = Math.round(seccion.clientHeight / 2), k = E.tema + w + 'x' + h; if (k === pintado) return; pintado = k; if (E.tema !== 'light') { c.width = c.height = 1; return; }
    c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, az = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
    const M = 64, tb = new Float32Array(M * M).map((_, i) => az(i % M, i / M | 0)), n = (a, b) => { const i = Math.floor(a), j = Math.floor(b); let f = a - i, g = b - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const p = (i & 63) + (j & 63) * M, r = (i + 1 & 63) + (j & 63) * M, s = (i & 63) + (j + 1 & 63) * M, u = (i + 1 & 63) + (j + 1 & 63) * M; return (tb[p] + (tb[r] - tb[p]) * f) * (1 - g) + (tb[s] + (tb[u] - tb[s]) * f) * g; }, fb = (a, b) => n(a, b) * .6 + n(a * 2.1 + 5, b * 2.1) * .28 + n(a * 4.3, b * 4.3 + 9) * .12;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = i / 170 + j / 520, b = j / 120, u = fb(a, b), v = fb(a + 7, b + 3), m = fb(a + u * 3.4, b + v * 3.4), s = Math.abs(m * 2.6 % 1 - .5), ve = (Math.max(0, 1 - s / .034) * .8 + .2 * Math.max(0, 1 - s / .09)) * Math.max(0, v - .4) * 1.5, ru = Math.max(0, Math.min(1, (u - .5) * 3.2)), o = (j * w + i) * 4;
      d[o] = 246 + 2 * ru - ve * 88; d[o + 1] = 242 - 20 * ru - ve * 96; d[o + 2] = 241 - 18 * ru - ve * 82; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  }
  function aplicar(c) {
    const l = c.lang === 'es' || c.lang === 'en' ? c.lang : E.lang, cambioL = l !== E.lang; E.lang = l; if (c.theme === 'dark' || c.theme === 'light') E.tema = c.theme; if (c.motion) E.quieto = c.motion === 'reduce';
    raiz.dataset.theme = E.tema; raiz.dataset.lang = E.lang; raiz.dataset.motion = E.quieto ? 'reduce' : 'normal'; tintas(); fondo(); sup.retema(); textos();
    if (cambioL) cargar(); else cielo.tibieza(); pide();
  }
  addEventListener('message', e => { const d = e.data; if (d && typeof d === 'object' && (d.theme || d.lang || d.motion)) aplicar(d); });
  mq.addEventListener('change', () => { if (!q.get('motion')) aplicar({ motion: mq.matches ? 'reduce' : 'normal' }); });
  let esp = 0, tam = ''; new ResizeObserver(() => { const k = seccion.clientWidth + 'x' + vista.clientHeight + 'x' + lienzo.clientWidth; if (k === tam) return; clearTimeout(esp); esp = setTimeout(() => { tam = k; const g = ancho(); medir(); if (g !== eraAncho) { eraAncho = g; cargar(); } else cielo.componer(); pide(); }, 90); }).observe(seccion);
  document.addEventListener('visibilitychange', () => { ultimo = 0; pide(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; ultimo = 0; if (visible) pide(); }).observe(seccion);
  let eraAncho = ancho(); tam = seccion.clientWidth + 'x' + vista.clientHeight + 'x' + lienzo.clientWidth;
  tintas(); elige(); medir(); textos(); cargar(); document.fonts.ready.then(() => { cielo.componer(); pide(); });
})();
