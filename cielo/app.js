/* Une las piezas: textos, hoja, formulario, Clawd y un solo bucle de cuadros */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), raiz = document.documentElement;
  const TX = {
    es: {
      titulo: 'Firma el cielo', bajada: 'Dibuja, escribe algo corto o haz las dos cosas. Clawd lo cuelga en el cielo como una estrella más.',
      aqui: 'Dibuja aquí', deshacer: 'Deshacer', borrar: 'Borrar', mensaje: 'Mensaje', nombre: 'Nombre, si quieres', enviar: 'Enviar al cielo', enviando: 'Va volando…', colores: 'Color', grosor: 'Grosor del pincel', otro: 'Crear mi color', campo: 'Gama de colores', viveza: 'De gris a vivo', mios: 'Mis colores', clawd: 'Clawd astronauta: tócalo, o agárralo y zamarréalo. Con teclado, Enter y las flechas.', usar: 'Usar', propio: 'Mi color', tono: (h, l) => `Tono ${h}, claridad ${l} %`, nColor: ['Tinta', 'Ámbar', 'Naranja', 'Rojo', 'Rosado', 'Violeta', 'Celeste', 'Verde'],
      nuevas: 'Ir a las más nuevas', antiguas: 'Ir a las más antiguas', caido: 'No pude traer las estrellas de los demás. Igual puedes hacer la tuya.', reintenta: 'Probar de nuevo',
      vacioT: 'Este cielo espera su primera visita', vacioP: 'Clawd ya tiene lista tu estrella.',
      vacia: 'La hoja está vacía. Dibuja algo o escribe un mensaje.', lleno: 'En esta tarjeta no cabe otro trazo. Borra alguno para seguir.', error: 'No se pudo enviar. Tu tarjeta sigue aquí, prueba de nuevo.', MUCHAS: 'Enviaste varias seguidas. Espera un minuto y prueba de nuevo.', ROBOT: 'No se pudo comprobar que eres una persona. Recarga la página o prueba con otro navegador.', LLENO: 'Hay demasiadas tarjetas esperando revisión. Prueba mañana.',
      lista: 'Tarjetas de visitas, de la más nueva a la más antigua. Flechas para recorrerlas, Enter para ver cómo se dibujó.', dibujo: 'Dibujo de una visita', espera: 'Solo tú la ves. Los demás la verán cuando Juan la apruebe.',
      listo: 'Tu estrella ya está en el cielo. Los demás la verán cuando Juan la apruebe.', lienzo: 'Hoja para dibujar', ayuda: 'Con teclado: las flechas mueven el lápiz, espacio lo baja y lo sube, Z deshace. También puedes saltarte el dibujo y escribir un mensaje.', quedan: n => `${n} de 90`, borrado: 'Dibujo borrado', deshecho: 'Trazo deshecho',
    },
    en: {
      titulo: 'Sign the sky', bajada: 'Draw, write something short, or do both. Clawd hangs it in the sky as one more star.',
      aqui: 'Draw here', deshacer: 'Undo', borrar: 'Clear', mensaje: 'Message', nombre: 'Name, if you like', enviar: 'Send to the sky', enviando: 'On its way…', colores: 'Color', grosor: 'Brush size', otro: 'Make my color', campo: 'Full color range', viveza: 'From gray to vivid', mios: 'My colors', clawd: 'Clawd the astronaut: tap it, or grab it and shake it. On a keyboard, use Enter and the arrow keys.', usar: 'Use', propio: 'My color', tono: (h, l) => `Hue ${h}, lightness ${l}%`, nColor: ['Ink', 'Amber', 'Orange', 'Red', 'Pink', 'Violet', 'Sky blue', 'Green'],
      nuevas: 'Go to the newest', antiguas: 'Go to the oldest', caido: 'I couldn\'t load everyone else\'s stars. You can still make yours.', reintenta: 'Try again',
      vacioT: 'This sky is waiting for its first visitor', vacioP: 'Clawd has your star ready.',
      vacia: 'The page is empty. Draw something or write a message.', lleno: 'This card can\'t hold another stroke. Undo one to keep going.', error: 'It couldn\'t be sent. Your card is still here, try again.', MUCHAS: 'You sent several in a row. Wait a minute and try again.', ROBOT: 'Couldn\'t confirm you\'re a person. Reload the page or try another browser.', LLENO: 'Too many cards are waiting for review. Try tomorrow.',
      lista: 'Visitor cards, newest to oldest. Arrow keys to move through them, Enter to watch one being drawn.', dibujo: 'A visitor\'s drawing', espera: 'Only you can see it. Others will once Juan approves it.',
      listo: 'Your star is in the sky. Others will see it once Juan approves it.', lienzo: 'Drawing page', ayuda: 'With a keyboard: arrow keys move the pen, space puts it down and lifts it, Z undoes. You can also skip the drawing and write a message.', quedan: n => `${n} of 90`, borrado: 'Drawing cleared', deshecho: 'Stroke undone',
    },
  };
  const seccion = $('#firma'), hoja = $('#hoja'), lienzo = $('#trazo'), msg = $('#mensaje'), autor = $('#autor'), form = $('#form'), aviso = $('#aviso'), aqui = $('#aqui'), vista = $('#vista');
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), E = { tema: raiz.dataset.theme, lang: raiz.dataset.lang, quieto: raiz.dataset.motion === 'reduce', pide: () => pide() };
  const t = k => TX[E.lang][k], decir = s => { $('#voz').textContent = ''; setTimeout(() => { $('#voz').textContent = s; }, 60); };
  let enviando = false, avisoK = null, sucio = true, raf = 0, ultimo = 0, visible = true, tecla = false, usado = false; const pincel = { c: 2, g: 6 }; let probando = 0;
  const cielo = crearCielo({ seccion, vista, lista: $('#lista'), red: $('#red'), mini: $('#mini'), estado: () => E, textos: () => TX[E.lang], alMover: (a, b) => { $('#nuevas').disabled = a; $('#antiguas').disabled = b; pide(); } });
  const sup = Luz.crearSuperficie(lienzo, { tema: () => E.tema, quieto: () => E.quieto, pincel: () => pincel, lleno: () => avisar('lleno'), cambia: que => { if (que === 'deshacer' || que === 'borrar') decir(t(que === 'borrar' ? 'borrado' : 'deshecho')); if (que === 'empieza') { usado = true; CieloDatos.prepara(); anotar(); if (avisoK) avisar(null); } if (que !== 'punta') botones(); pide(); } });
  const centro = () => { const s = seccion.getBoundingClientRect(), r = lienzo.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + r.height / 2, r.width]; }; // la hoja, en coordenadas de la sección
  const bc = $('#clawd'), clawd = crearClawd($('#fx'), { cielo, estado: () => E, hoja: centro, boton: bc });

  /* ---------- colores y grosor ---------- */
  const guardado = k => { try { return JSON.parse(localStorage.getItem('jj-muro-' + k)); } catch (_) { return null; } }, guarda = (k, v) => { try { localStorage.setItem('jj-muro-' + k, JSON.stringify(v)); } catch (_) { /* sin almacenamiento, dura lo que dure la visita */ } };
  let mios = (guardado('colores') || []).filter(n => n >= Luz.PROPIO && n <= Luz.PROPIO + 0xFFFFFF).slice(0, 4);
  const mezcla = { h: 200, s: 100, l: 62 }, mas = document.createElement('button'), gama = $('#gama'), campo = $('#campo'), gota = $('#gota');
  $('#colores').append(...Luz.PALETA.dark.map((_, i) => { const l = document.createElement('label'), r = document.createElement('input'); l.className = 'opcion'; r.type = 'radio'; r.name = 'color'; r.value = i; l.style.cssText = `--c:var(--c${i})`; l.append(r, document.createElement('span')); return l; }), mas);
  mas.type = 'button'; mas.id = 'mas'; mas.className = 'mas'; mas.append(document.createElement('i')); mas.setAttribute('aria-controls', 'gama'); mas.setAttribute('aria-expanded', false); mas.dataset.al = 'otro';
  function elige() {
    const p = pincel.c >= Luz.PROPIO, c = Luz.color(pincel.c, E.tema); document.querySelectorAll('[name=color]').forEach(r => { r.checked = +r.value === pincel.c; }); mas.setAttribute('aria-pressed', p); if (p) mas.style.setProperty('--propio', c); else if (mios[0]) mas.style.setProperty('--propio', Luz.color(mios[0], E.tema));
    hoja.style.setProperty('--pincel', c); hoja.style.setProperty('--punta', Math.max(1.5, pincel.g / Luz.GORDO * 11).toFixed(1));
  }
  // la barra avanza más lento en lo fino, donde un poco se nota más
  const aGrosor = v => Math.round(Luz.FINO + (Luz.GORDO - Luz.FINO) * Math.pow(v / 100, 1.7)), deGrosor = g => Math.round(100 * Math.pow((g - Luz.FINO) / (Luz.GORDO - Luz.FINO), 1 / 1.7));
  $('#grosor').value = deGrosor(pincel.g);
  $('#grosor').addEventListener('input', e => { pincel.g = aGrosor(+e.target.value); e.target.setAttribute('aria-valuetext', pincel.g); probando = performance.now(); elige(); pide(); });
  $('#colores').addEventListener('change', e => { pincel.c = +e.target.value; abrir(false); elige(); pide(); });
  const tintas = () => { Luz.PALETA[E.tema].forEach((c, i) => raiz.style.setProperty('--c' + i, c)); elige(); };

  // la gama completa: tono a lo ancho, claridad a lo alto y una barra de gris a vivo
  const css = (h, s, l) => `hsl(${h} ${s}% ${l}%)`, aNumero = ({ h, s, l }) => { const a = s / 100 * Math.min(l / 100, 1 - l / 100), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return Luz.PROPIO + (f(0) << 16 | f(8) << 8 | f(4)); };
  function deNumero(n) { const b = n - Luz.PROPIO, [r, g, z] = [b >> 16, b >> 8, b].map(v => (v & 255) / 255), M = Math.max(r, g, z), m = Math.min(r, g, z), d = M - m, l = (M + m) / 2; if (d) { mezcla.h = Math.round(60 * (M === r ? ((g - z) / d + 6) % 6 : M === g ? (z - r) / d + 2 : (r - g) / d + 4)); mezcla.s = Math.round(100 * d / (1 - Math.abs(2 * l - 1))); } else mezcla.s = 0; mezcla.l = Math.round(l * 100); }
  function pintaGama() {
    const w = campo.width = Math.max(2, Math.round(campo.clientWidth / 2)), h = campo.height = Math.max(2, Math.round(campo.clientHeight / 2)), x = campo.getContext('2d'), a = x.createLinearGradient(0, 0, w, 0), b = x.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i <= 24; i++) a.addColorStop(i / 24, css(i * 15, mezcla.s, 50)); x.fillStyle = a; x.fillRect(0, 0, w, h);
    b.addColorStop(0, '#fff'); b.addColorStop(.5, 'rgba(255,255,255,0)'); b.addColorStop(.5, 'rgba(0,0,0,0)'); b.addColorStop(1, '#000'); x.fillStyle = b; x.fillRect(0, 0, w, h); mueveGota();
  }
  function mueveGota() {
    const { h, s, l } = mezcla; gota.style.transform = `translate(${h / 360 * campo.clientWidth}px,${(1 - l / 100) * campo.clientHeight}px)`; gama.style.setProperty('--gota', Luz.color(pincel.c >= Luz.PROPIO ? pincel.c : aNumero(mezcla), E.tema)); gama.style.setProperty('--v0', css(h, 0, l)); gama.style.setProperty('--v1', css(h, 100, l));
    $('#viveza').value = s; campo.setAttribute('aria-valuenow', h); campo.setAttribute('aria-valuetext', t('tono')(h, l));
  }
  function mezclar(c) { Object.assign(mezcla, c); pincel.c = aNumero(mezcla); mueveGota(); elige(); pide(); }
  function anotar() { if (pincel.c < Luz.PROPIO || mios[0] === pincel.c) return; mios = [pincel.c, ...mios.filter(n => n !== pincel.c)].slice(0, 4); guarda('colores', mios); pintaMios(); }
  function pintaMios() { $('#mios').replaceChildren(...mios.map((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', Luz.color(n, E.tema)); b.setAttribute('aria-label', `${t('propio')} ${i + 1}`); b.onclick = () => { deNumero(n); pincel.c = n; pintaGama(); elige(); pide(); }; return b; })); }
  function abrir(si, foco) {
    if (gama.hidden === !si) return; gama.hidden = !si; mas.setAttribute('aria-expanded', si); if (!si) { anotar(); if (foco) mas.focus(); return; }
    if (pincel.c < Luz.PROPIO) { if (mios[0]) { deNumero(mios[0]); pincel.c = mios[0]; } else mezclar({}); } else deNumero(pincel.c); pintaMios(); pintaGama(); elige(); if (foco) campo.focus();
  }
  mas.onclick = e => abrir(gama.hidden, !e.detail); $('#listo').onclick = e => abrir(false, !e.detail);
  gama.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); abrir(false, true); } });
  addEventListener('pointerdown', e => { if (!gama.hidden && !hoja.contains(e.target)) abrir(false); });
  $('#viveza').addEventListener('input', e => { mezclar({ s: +e.target.value }); pintaGama(); });
  const pica = e => { const r = campo.getBoundingClientRect(), u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), v = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); mezclar({ h: Math.round(u * 360) % 360, l: Math.round(100 - v * 100) }); };
  campo.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); campo.setPointerCapture(e.pointerId); gota.classList.toggle('dedo', e.pointerType === 'touch'); pica(e); });
  campo.addEventListener('pointermove', e => { if (campo.hasPointerCapture(e.pointerId)) pica(e); }); ['pointerup', 'pointercancel'].forEach(n => campo.addEventListener(n, () => gota.classList.remove('dedo')));
  campo.addEventListener('keydown', e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(false, true); } if (!m) return; e.preventDefault(); const k = e.shiftKey ? 1 : 5; mezclar({ h: (mezcla.h + m[0] * k + 360) % 360, l: Math.max(0, Math.min(100, mezcla.l + m[1] * k)) }); });
  // mientras mueves la barra, el papel muestra el pincel a tamaño real
  function muestra(x, ahora) { const k = (ahora - probando) / 900; if (!probando || k > 1) { probando = 0; return false; } x.globalAlpha = Math.min(1, (1 - k) * 2.5); x.fillStyle = Luz.color(pincel.c, E.tema); x.beginPath(); x.arc(Luz.AN / 2, Luz.AL / 2, pincel.g / 2, 0, 7); x.fill(); x.globalAlpha = 1; return true; }

  /* ---------- formulario ---------- */
  function avisar(k, bien) { avisoK = k; aviso.textContent = k ? t(k) : ''; aviso.className = 'aviso' + (bien ? ' bien' : ''); form.parentNode.classList.toggle('falta', k === 'vacia'); msg.toggleAttribute('aria-invalid', k === 'vacia'); }
  function botones() {
    $('#deshacer').disabled = enviando || !sup.hayHistoria; $('#borrar').disabled = enviando || sup.vacia; const texto = msg.value.trim();
    aqui.hidden = !sup.vacia || usado && !!texto || enviando;
    form.classList.toggle('lista', !!texto || !sup.vacia); $('#cuenta').textContent = t('quedan')(msg.value.length); $('#enviar').textContent = t(enviando ? 'enviando' : 'enviar'); $('#enviar').setAttribute('aria-disabled', enviando);
  }
  msg.addEventListener('focus', () => CieloDatos.prepara(), { once: true });
  msg.addEventListener('input', () => { if (/\n/.test(msg.value)) msg.value = msg.value.replace(/\n/g, ' '); if (avisoK) avisar(null); botones(); pide(); });
  msg.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  addEventListener('keydown', () => { tecla = true; }, true); addEventListener('pointerdown', () => { tecla = false; }, true);
  $('#deshacer').onclick = () => sup.deshacer(); $('#borrar').onclick = () => sup.borrar();
  $('#nuevas').onclick = () => cielo.paso(-1); $('#antiguas').onclick = () => cielo.paso(1);
  $('#reintenta').onclick = () => cargar();
  let caido = false; async function cargar() { let l = []; caido = false; try { l = await CieloDatos.leerTarjetas(); } catch (_) { caido = true; } cielo.pinta(l); cielo.alPrincipio(); vacio(); pide(); }
  const vacio = () => { $('#caido').hidden = !caido || cielo.cuantas > 0; $('#vacio').hidden = caido || cielo.cuantas > 0; seccion.classList.toggle('sin-visitas', !cielo.cuantas); };

  form.addEventListener('submit', async e => {
    e.preventDefault(); if (enviando) return;
    if (sup.vacia && !msg.value.trim()) { avisar('vacia'); if (tecla) msg.focus(); pide(); return; }
    enviando = true; sup.activa = false; const trazos = sup.trazos.slice(); let nueva;
    try { nueva = await CieloDatos.crearTarjeta({ mensaje: msg.value, autor: autor.value, dibujo: sup.dato(), color: pincel.c }); } catch (x) { enviando = false; sup.activa = true; botones(); avisar(TX.es[x.code] && x.code === x.code.toUpperCase() ? x.code : 'error'); return; }
    if (document.activeElement && document.activeElement !== $('#enviar')) document.activeElement.blur(); // baja el teclado del celular
    if (vista.getBoundingClientRect().top < 0 || !ancho()) (ancho() ? seccion : vista).scrollIntoView({ behavior: E.quieto ? 'auto' : 'smooth', block: 'start' });
    const ahora = performance.now(), li = cielo.sumar(nueva), a = cielo.nudo(li); vacio();
    const fin = () => { msg.value = ''; enviando = false; sup.activa = true; botones(); avisar('listo', true); decir(t('listo')); pide(); };
    if (E.quieto) { sup.vaciar(); clawd.quieta(); fin(); return; }
    clawd.colgar({ trazos, color: Luz.color(nueva.color, E.tema), a, t: ahora, pone: () => { const m = performance.now(); cielo.posar(li, m); cielo.ola(a.x - cielo.cam + cielo.ox, a.y + cielo.oy, m); fin(); } });
    sup.vaciar(); botones(); pide();
  });
  /* ---------- Clawd: un toque lo hace reaccionar; si lo agarras, lo llevas y lo zamarreas ---------- */
  let ag = null; const donde = e => { const s = seccion.getBoundingClientRect(); return [e.clientX - s.left, e.clientY - s.top]; };
  bc.addEventListener('pointerdown', e => { if (e.button || ag) return; const q = donde(e); if (!clawd.agarra(...q)) return; e.preventDefault(); bc.setPointerCapture(e.pointerId); bc.classList.add('agarrado'); ag = { id: e.pointerId, q, t: performance.now(), lejos: false }; pide(); });
  bc.addEventListener('pointermove', e => { if (!ag || e.pointerId !== ag.id) return; const q = donde(e); if (Math.hypot(q[0] - ag.q[0], q[1] - ag.q[1]) > 7) ag.lejos = true; clawd.lleva(...q); pide(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => bc.addEventListener(n, e => { if (!ag || e.pointerId !== ag.id) return; const toque = !ag.lejos && performance.now() - ag.t < 420; ag = null; bc.classList.remove('agarrado'); if (toque) clawd.deja(); else clawd.suelta(); pide(); }));
  bc.addEventListener('click', e => { if (!e.detail) { clawd.toca(); pide(); } }); // Enter o espacio
  bc.addEventListener('keydown', e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return; e.preventDefault(); clawd.empuja(...m); pide(); });
  seccion.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !ag) clawd.mira(...donde(e)); });

  /* ---------- invitación: un planeta con su anillo se dibuja solo, con dos pinceles y dos colores, hasta que alguien toca ---------- */
  const giro = (n, a, l, f) => Array.from({ length: n }, (_, i) => f(a + i / (n - 1) * l)), GUIA = [{ c: 2, g: 6, p: giro(38, 2.75, 6.4, k => [128 + Math.cos(k) * 34, 80 + Math.sin(k) * 33]) }, { c: 1, g: 3, p: giro(40, 2.5, 6.3, k => [128 + Math.cos(k) * 60 + Math.sin(k) * 5, 80 - Math.cos(k) * 18 + Math.sin(k) * 14]) }];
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
    const cal = sup.pintar(ahora, x => muestra(x, ahora) || guia(x, ahora));
    if ((!E.quieto || sucio || mov) && (vivo || mov || cal || sucio) && visible && !document.hidden) raf = raf || requestAnimationFrame(cuadro); else ultimo = 0;
  }

  /* ---------- medidas, tema, idioma ---------- */
  const ancho = () => seccion.clientWidth >= 900;
  function medir() {
    cielo.grande = ancho(); const d = Math.min(devicePixelRatio || 1, 2); sup.medir(lienzo.clientWidth, d); fondo(); $('#fx').style.height = seccion.clientHeight + 'px'; clawd.medir(seccion.clientWidth, seccion.clientHeight, ancho() ? Math.min(d, 1.5) : d);
  }
  function textos() {
    raiz.lang = E.lang; document.title = t('titulo') + ' · Juan José Gómez'; document.querySelectorAll('[data-t]').forEach(n => { n.textContent = t(n.dataset.t); }); document.querySelectorAll('[data-al]').forEach(n => n.setAttribute('aria-label', t(n.dataset.al)));
    document.querySelectorAll('[name=color]').forEach((n, i) => n.setAttribute('aria-label', t('nColor')[i])); pintaMios();
    if (avisoK) aviso.textContent = t(avisoK); botones();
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
    raiz.dataset.theme = E.tema; raiz.dataset.lang = E.lang; raiz.dataset.motion = E.quieto ? 'reduce' : 'normal'; tintas(); fondo(); sup.retema(); textos(); if (!gama.hidden) pintaGama();
    if (cambioL) cargar(); else cielo.tibieza(); pide();
  }
  addEventListener('message', e => { const d = e.data; if (d && typeof d === 'object' && (d.theme || d.lang || d.motion)) aplicar(d); });
  mq.addEventListener('change', () => { if (!Opciones.motion) aplicar({ motion: mq.matches ? 'reduce' : 'normal' }); });
  let esp = 0, tam = ''; new ResizeObserver(() => { const k = seccion.clientWidth + 'x' + vista.clientHeight + 'x' + lienzo.clientWidth; if (k === tam) return; clearTimeout(esp); esp = setTimeout(() => { tam = k; const g = ancho(); medir(); if (g !== eraAncho) { eraAncho = g; cargar(); } else cielo.componer(); pide(); }, 90); }).observe(seccion);
  document.addEventListener('visibilitychange', () => { ultimo = 0; pide(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; ultimo = 0; if (visible) pide(); }).observe(seccion);
  let eraAncho = ancho(); tam = seccion.clientWidth + 'x' + vista.clientHeight + 'x' + lienzo.clientWidth;
  tintas(); medir(); textos(); cargar(); document.fonts.ready.then(() => { cielo.componer(); pide(); });
})();
