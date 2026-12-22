/* Une las piezas: textos, formulario, cámara del agujero y un solo bucle de cuadros */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), raiz = document.documentElement, q = new URLSearchParams(location.search);
  const TX = {
    es: {
      titulo: 'Firma el cielo', bajada: 'Dibuja dentro del agujero, escribe algo corto o haz las dos cosas. El agujero lo lanza al cielo, junto a las otras visitas.',
      aqui: 'Dibuja aquí', deshacer: 'Deshacer', borrar: 'Borrar', mensaje: 'Mensaje', nombre: 'Nombre, si quieres', enviar: 'Enviar al cielo', enviando: 'Va saliendo…',
      nuevas: 'Ir a las más nuevas', antiguas: 'Ir a las más antiguas', ejemplo: 'Las 14 tarjetas son de ejemplo.', sinEjemplo: 'El cielo sin los ejemplos.', verVacio: 'Ver el cielo vacío', verLleno: 'Volver a los ejemplos',
      vacioT: 'Este cielo espera su primera visita', vacioP: 'Lo que dibujes o escribas queda aquí, junto al agujero.',
      vacia: 'El agujero está vacío. Dibuja algo o escribe un mensaje.', lleno: 'En esta tarjeta no cabe otro trazo. Borra alguno para seguir.', error: 'No se pudo enviar. Tu tarjeta sigue aquí, prueba de nuevo.',
      lista: 'Tarjetas de visitas, de la más nueva a la más antigua. Flechas para recorrerlas, Enter para ver cómo se dibujó.', dibujo: 'Dibujo de una visita', espera: 'Solo tú la ves. Los demás la verán cuando Juan la apruebe.',
      listo: 'Tu tarjeta ya está en el cielo. Los demás la verán cuando Juan la apruebe.', lienzo: 'Superficie para dibujar', ayuda: 'Con teclado: las flechas mueven el lápiz, espacio lo baja y lo sube, Z deshace. También puedes saltarte el dibujo y escribir un mensaje.', quedan: n => `${n} de 90`, borrado: 'Dibujo borrado', deshecho: 'Trazo deshecho',
    },
    en: {
      titulo: 'Sign the sky', bajada: 'Draw inside the hole, write something short, or do both. The hole throws it into the sky with everyone else\'s.',
      aqui: 'Draw here', deshacer: 'Undo', borrar: 'Clear', mensaje: 'Message', nombre: 'Name, if you like', enviar: 'Send to the sky', enviando: 'On its way…',
      nuevas: 'Go to the newest', antiguas: 'Go to the oldest', ejemplo: 'These 14 cards are examples.', sinEjemplo: 'The sky without the examples.', verVacio: 'See the empty sky', verLleno: 'Bring back the examples',
      vacioT: 'This sky is waiting for its first visitor', vacioP: 'Whatever you draw or write stays here, next to the hole.',
      vacia: 'The hole is empty. Draw something or write a message.', lleno: 'This card can\'t hold another stroke. Undo one to keep going.', error: 'It couldn\'t be sent. Your card is still here, try again.',
      lista: 'Visitor cards, newest to oldest. Arrow keys to move through them, Enter to watch one being drawn.', dibujo: 'A visitor\'s drawing', espera: 'Only you can see it. Others will once Juan approves it.',
      listo: 'Your card is in the sky. Others will see it once Juan approves it.', lienzo: 'Drawing surface', ayuda: 'With a keyboard: arrow keys move the pen, space puts it down and lifts it, Z undoes. You can also skip the drawing and write a message.', quedan: n => `${n} of 90`, borrado: 'Drawing cleared', deshecho: 'Stroke undone',
    },
  };
  const seccion = $('#firma'), hoyo = $('#hoyo'), lienzo = $('#trazo'), msg = $('#mensaje'), autor = $('#autor'), form = $('#form'), aviso = $('#aviso'), eco = $('#eco'), aqui = $('#aqui'), vista = $('#vista');
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), E = { tema: raiz.dataset.theme, lang: raiz.dataset.lang, quieto: raiz.dataset.motion === 'reduce', pide: () => pide() };
  const t = k => TX[E.lang][k], decir = s => { $('#voz').textContent = ''; setTimeout(() => { $('#voz').textContent = s; }, 60); };
  let R = 160, dpr = 1, enviando = false, ejemplos = !q.has('vacio'), avisoK = null, sucio = true, raf = 0, ultimo = 0, visible = true, lento = 0, tecla = false;
  const REPOSO = .98, A = { el: REPOSO, ig: 1, fl: 0, ph: 0, px: 1, py: 0, entra: 0, expulsa: 0 };
  const agujero = crearAgujero($('#agujero')), vuelo = crearVuelo($('#fx'));
  const cielo = crearCielo({ seccion, vista, lista: $('#lista'), red: $('#red'), mini: $('#mini'), estado: () => E, textos: () => TX[E.lang], alMover: (a, b) => { $('#nuevas').disabled = a; $('#antiguas').disabled = b; pide(); } });
  const sup = Luz.crearSuperficie(lienzo, { tema: () => E.tema, quieto: () => E.quieto, lleno: () => avisar('lleno'), cambia: que => { if (que === 'deshacer' || que === 'borrar') decir(t(que === 'borrar' ? 'borrado' : 'deshecho')); if (que === 'empieza') { usado = true; if (avisoK) avisar(null); } botones(); pide(); } });
  let usado = false;

  /* ---------- formulario ---------- */
  function avisar(k, bien) { avisoK = k; aviso.textContent = k ? t(k) : ''; aviso.className = 'aviso' + (bien ? ' bien' : ''); hoyo.classList.toggle('falta', k === 'vacia'); msg.toggleAttribute('aria-invalid', k === 'vacia'); }
  function botones() {
    $('#deshacer').disabled = enviando || !sup.hayHistoria; $('#borrar').disabled = enviando || sup.vacia; const texto = msg.value.trim();
    aqui.hidden = !sup.vacia || !!texto || enviando; eco.hidden = !sup.vacia || !texto || enviando; if (eco.textContent !== texto) eco.textContent = texto; eco.dataset.largo = texto.length < 9 ? 's' : texto.length < 34 ? 'm' : 'l';
    form.classList.toggle('lista', !!texto || !sup.vacia); $('#cuenta').textContent = t('quedan')(msg.value.length); $('#enviar').textContent = t(enviando ? 'enviando' : 'enviar'); $('#enviar').setAttribute('aria-disabled', enviando);
  }
  msg.addEventListener('input', () => { if (/\n/.test(msg.value)) msg.value = msg.value.replace(/\n/g, ' '); if (avisoK) avisar(null); A.fl = Math.max(A.fl, E.quieto ? 0 : .16); botones(); pide(); });
  msg.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  addEventListener('keydown', () => { tecla = true; }, true); addEventListener('pointerdown', () => { tecla = false; }, true);
  $('#deshacer').onclick = () => sup.deshacer(); $('#borrar').onclick = () => sup.borrar();
  $('#nuevas').onclick = () => cielo.paso(-1); $('#antiguas').onclick = () => cielo.paso(1);
  $('#ejemplos').onclick = async () => { if (enviando) return; ejemplos = !ejemplos; await cargar(); textos(); };
  async function cargar() { cielo.pinta(await CieloDatos.leerTarjetas({ ejemplos })); cielo.alPrincipio(); vacio(); pide(); }
  const vacio = () => { $('#vacio').hidden = cielo.cuantas > 0; seccion.classList.toggle('sin-visitas', !cielo.cuantas); };

  form.addEventListener('submit', async e => {
    e.preventDefault(); if (enviando) return;
    if (sup.vacia && !msg.value.trim()) { avisar('vacia'); if (!E.quieto) A.fl = .9; if (tecla) msg.focus(); pide(); return; }
    enviando = true; sup.activa = false; const trazos = sup.trazos.slice(), texto = sup.vacia; let nueva;
    try { nueva = await CieloDatos.crearTarjeta({ mensaje: msg.value, autor: autor.value, dibujo: sup.dato() }); } catch (_) { enviando = false; sup.activa = true; botones(); avisar('error'); return; }
    if (document.activeElement && document.activeElement !== $('#enviar')) document.activeElement.blur(); // baja el teclado del celular
    if (vista.getBoundingClientRect().top < 0 || !ancho()) (ancho() ? seccion : vista).scrollIntoView({ behavior: E.quieto ? 'auto' : 'smooth', block: 'start' });
    const li = cielo.sumar(nueva); vacio();
    const fin = () => { msg.value = ''; enviando = false; sup.activa = true; botones(); avisar('listo', true); decir(t('listo')); };
    if (E.quieto) { sup.vaciar(); fin(); pide(); return; }
    const ahora = performance.now(); A.expulsa = ahora; const h = hoyo.getBoundingClientRect();
    vuelo.lanzar({ hoyo, tarjeta: li, trazos, eco: texto ? eco : null, t: ahora, tema: E.tema, llega: () => { cielo.posar(li, performance.now()); fin(); } });
    cielo.ola(h.left + h.width / 2, h.top + h.height / 2, ahora + 380); sup.vaciar(); botones(); pide();
  });

  /* ---------- invitación: una luz dibuja sola un planeta con su anillo hasta que alguien toca ---------- */
  const GUIA = Array.from({ length: 76 }, (_, i) => { if (i < 37) { const a = 2.75 + i / 36 * 6.35; return [128 + Math.cos(a) * (33 + Math.sin(i * .4)), 98 + Math.sin(a) * (32 + Math.cos(i * .3))]; } const a = 2.45 - (i - 37) / 38 * 6.4, x = Math.cos(a) * 60, y = Math.sin(a) * 15; return [128 + x * .95 + y * .3, 98 - x * .3 + y * .95]; });
  function guia(x, w, pasada, ahora) {
    if (aqui.hidden) return false; const c = E.quieto ? 2600 : ahora % 5200, n = Math.min(GUIA.length, Math.floor(c / 1900 * GUIA.length)), va = E.quieto ? .55 : Math.max(0, 1 - Math.max(0, c - 3000) / 1300) * .9; if (n < 2 || !va) return true;
    x.save(); for (let i = 0; i < n - 1; i += 3) { const s = GUIA.slice(i, Math.min(n, i + 4)); if (s.length < 2) break; const cal = E.quieto ? .2 : .1 + .9 * Math.pow(Math.max(0, 1 - (c - i / GUIA.length * 1900) / 1500), 1.4), g = new Path2D(Luz.camino(s)); x.lineCap = 'round'; const k = Luz.calor(cal, E.tema); x.globalAlpha = va; x.strokeStyle = k[0]; x.lineWidth = w * .8; x.stroke(g); } x.restore(); return true;
  }

  /* ---------- bucle ---------- */
  const facil = k => 1 - Math.pow(1 - k, 4), tramo = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k)), io = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  function pide() { sucio = true; if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); }
  function cuadro(ahora) {
    raf = 0; const dt = ultimo ? ahora - ultimo : 16; ultimo = ahora; sucio = false;
    if (!E.quieto && dt < 150) { lento = lento * .96 + (dt > 27 ? .04 : 0); if (lento > .6) { lento = 0; agujero.bajar(R, dpr); } }
    let el = REPOSO, ig = 1;
    if (!E.quieto) {
      if (A.entra) { const k = (ahora - A.entra) / 1900; if (k < 1) { el = tramo(.13, REPOSO, io(Math.max(0, (k - .25) / .75))); ig = facil(k); } } // se presenta de canto, como en la portada, y se abre
      if (A.expulsa) { const s = ahora - A.expulsa; if (s < 2300) { el = s < 420 ? tramo(REPOSO, .4, io(s / 420)) : tramo(.4, REPOSO, io(Math.max(0, (s - 900) / 1400))); A.fl = Math.max(A.fl, s < 420 ? s / 420 : 0); } else A.expulsa = 0; }
    }
    const p = sup.punta, mueve = el !== A.el; A.fl *= Math.exp(-dt / 300); A.ph += ((p ? 1 : 0) - A.ph) * Math.min(1, dt / 140); if (p) { const l = Math.hypot(p[0] - 128, p[1] - 128) || 1; A.px = (p[0] - 128) / l; A.py = (p[1] - 128) / l; }
    A.el = el; if (E.quieto) { A.fl = 0; A.ph = 0; }
    agujero.pintar({ t: E.quieto ? 40 : ahora / 1000 + 40, el, ig, fl: Math.min(1, A.fl), claro: E.tema === 'light', px: A.px, py: A.py, ph: A.ph, mueve });
    const mov = cielo.avanzar(dt); cielo.dibujar(ahora);
    $('#lista').style.transform = `translate3d(${-cielo.cam}px,0,0)`;
    const cal = sup.pintar(ahora, (x, w, pa) => guia(x, w, pa, ahora)); const vol = vuelo.pintar(ahora);
    if ((!E.quieto || sucio || mov || vol || (cal && !E.quieto)) && visible && !document.hidden) raf = raf || requestAnimationFrame(cuadro); else ultimo = 0;
  }

  /* ---------- medidas, tema, idioma ---------- */
  const ancho = () => seccion.clientWidth >= 900;
  function medir() {
    cielo.grande = ancho(); R = hoyo.clientWidth / 2; dpr = Math.min(devicePixelRatio || 1, 2); if (!ancho()) dpr = Math.min(dpr, 1.6);
    sup.medir(hoyo.clientWidth, Math.min(devicePixelRatio || 1, 2)); agujero.medir(R, dpr); fondo();
  }
  function textos() {
    raiz.lang = E.lang; document.title = t('titulo'); document.querySelectorAll('[data-t]').forEach(n => { n.textContent = t(n.dataset.t); }); document.querySelectorAll('[data-al]').forEach(n => n.setAttribute('aria-label', t(n.dataset.al)));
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
    raiz.dataset.theme = E.tema; raiz.dataset.lang = E.lang; raiz.dataset.motion = E.quieto ? 'reduce' : 'normal'; fondo(); sup.retema(); textos();
    if (cambioL) cargar(); else cielo.tibieza(); pide();
  }
  addEventListener('message', e => { const d = e.data; if (d && typeof d === 'object' && (d.theme || d.lang || d.motion)) aplicar(d); });
  mq.addEventListener('change', () => { if (!q.get('motion')) aplicar({ motion: mq.matches ? 'reduce' : 'normal' }); });
  let esp = 0, tam = ''; new ResizeObserver(() => { const k = seccion.clientWidth + 'x' + vista.clientHeight + 'x' + hoyo.clientWidth; if (k === tam) return; clearTimeout(esp); esp = setTimeout(() => { tam = k; const g = ancho(); medir(); if (g !== eraAncho) { eraAncho = g; cargar(); } else cielo.componer(); pide(); }, 90); }).observe(seccion);
  document.addEventListener('visibilitychange', () => { ultimo = 0; pide(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; ultimo = 0; if (visible) { if (!A.entra && !E.quieto) A.entra = performance.now(); pide(); } }).observe(seccion);
  let eraAncho = ancho(); tam = seccion.clientWidth + 'x' + vista.clientHeight + 'x' + hoyo.clientWidth;
  medir(); textos(); cargar(); document.fonts.ready.then(() => { cielo.componer(); pide(); });
})();
