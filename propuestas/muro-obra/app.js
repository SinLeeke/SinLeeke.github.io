/* Vista e interacción de El muro de la obra */
(function () {
  'use strict';

  const { GRILLA_N, MAX_MENSAJE, PALETA_OBRA, leerTarjetas, crearTarjeta, alternarEjemplos, usaEjemplos } = window.MuroDatos;
  const $ = (id) => document.getElementById(id);

  const I18N = {
    es: {
      pageTitle: 'El muro de la obra', tituloA: 'El muro de la ', tituloB: 'obra',
      subtitulo: 'Deja un mensaje corto o un dibujo en 12 por 12. Clawd lo lleva a la hilada libre y lo clava en el muro.',
      abrirBanco: 'Poner un ladrillo', cerrarBanco: 'Cerrar editor', banco: 'Tu ladrillo', tiempo: 'Sin cuenta, en segundos',
      lblDibujo: 'Dibujo pixel art (opcional)', lblMensaje: 'Mensaje (opcional)', lblAutor: 'Firma (opcional)',
      phMensaje: 'Una línea corta para el muro...', phAutor: 'Anónimo si lo dejas vacío',
      goma: 'Goma', deshacer: 'Deshacer', borrar: 'Borrar', clavar: 'Clavar en el muro', clavando: 'Clavando ladrillo...',
      ejemplosNota: 'Las tarjetas iniciales son de ejemplo para mostrar el muro.', soloPropiasNota: 'Muro sin tarjetas de ejemplo.',
      verVacio: 'Ver muro vacío', restaurarEjemplos: 'Mostrar ejemplos', siguiente: 'Siguiente ladrillo', ponElTuyo: 'Toca aquí para poner el tuyo',
      vacioMarca: 'Hilada 01', vacioTitulo: 'La primera hilada espera tu ladrillo',
      vacioTexto: 'Todavía no hay tarjetas en el muro. Dibuja algo en la grilla o deja una línea corta y Clawd la clava aquí.', vacioCta: 'Hacer el primer ladrillo',
      errorVacio: 'Escribe un mensaje o dibuja algo en la grilla antes de clavar tu ladrillo.', errorGrande: 'La tarjeta excede el límite de tamaño.',
      pendienteTag: 'En revisión', pendienteNota: 'Los demás la verán cuando Juan la apruebe.',
      confirmacionTitulo: 'Ladrillo puesto en el muro.', confirmacionDetalle: 'Ya lo ves en su lugar; los demás lo verán cuando Juan lo apruebe.',
      clawdAria: 'Clawd con casco en la hilada activa del muro. Toca para saludarlo.', paletaAria: 'Seis colores del sitio',
      editorAria: 'Grilla de dibujo pixel art de 12 por 12',
      editorAyuda: 'Usa flechas para moverte por la grilla de 12 por 12, espacio o enter para pintar o borrar, teclas 1 a 6 para cambiar de color y Z para deshacer.',
      conDibujo: 'con dibujo pixel art', sinTexto: 'solo dibujo pixel art', anonimo: 'sin firma',
      ladrilloUno: '1 ladrillo', ladrillos: (n) => `${n} ladrillos`, hiladaAria: (n) => `Hilada ${n} del muro`,
      celdaAnuncio: (x, y, col) => col ? `Celda ${x + 1}, ${y + 1}, ${col}` : `Celda ${x + 1}, ${y + 1}, vacía`,
      limpioAnuncio: 'Grilla borrada', deshechoAnuncio: 'Último trazo deshecho'
    },
    en: {
      pageTitle: 'The site wall', tituloA: 'The site ', tituloB: 'wall',
      subtitulo: 'Leave a short line or a 12 by 12 pixel doodle. Clawd carries it to the open course and hammers it into the wall.',
      abrirBanco: 'Lay a brick', cerrarBanco: 'Close editor', banco: 'Your brick', tiempo: 'No account, under 20s',
      lblDibujo: 'Pixel art drawing (optional)', lblMensaje: 'Message (optional)', lblAutor: 'Name (optional)',
      phMensaje: 'A short line for the wall...', phAutor: 'Leave blank to stay anonymous',
      goma: 'Eraser', deshacer: 'Undo', borrar: 'Clear', clavar: 'Hammer into wall', clavando: 'Laying brick...',
      ejemplosNota: 'Starter cards are examples to show how the wall builds up.', soloPropiasNota: 'Showing the wall without example cards.',
      verVacio: 'Preview empty wall', restaurarEjemplos: 'Show examples', siguiente: 'Next brick', ponElTuyo: 'Tap here to lay yours',
      vacioMarca: 'Course 01', vacioTitulo: 'The first course awaits your brick',
      vacioTexto: 'There are no cards on the wall yet. Draw on the grid or leave a short note and Clawd will hammer it right in.', vacioCta: 'Make the first brick',
      errorVacio: 'Write a message or draw on the grid before laying your brick.', errorGrande: 'This card exceeds the size limit.',
      pendienteTag: 'Pending review', pendienteNota: 'Others will see it once Juan approves it.',
      confirmacionTitulo: 'Brick laid on the wall.', confirmacionDetalle: 'You can see it in place now; others will see it once Juan approves it.',
      clawdAria: 'Clawd in a hard hat standing on the active course. Tap to say hello.', paletaAria: 'Six site colors',
      editorAria: '12 by 12 pixel art drawing grid',
      editorAyuda: 'Use arrow keys to move on the 12 by 12 grid, space or enter to paint or erase, keys 1 to 6 to pick a color, and Z to undo.',
      conDibujo: 'with pixel art drawing', sinTexto: 'pixel art drawing only', anonimo: 'unsigned',
      ladrilloUno: '1 brick', ladrillos: (n) => `${n} bricks`, hiladaAria: (n) => `Wall course ${n}`,
      celdaAnuncio: (x, y, col) => col ? `Cell ${x + 1}, ${y + 1}, ${col}` : `Cell ${x + 1}, ${y + 1}, empty`,
      limpioAnuncio: 'Grid cleared', deshechoAnuncio: 'Last stroke undone'
    }
  };

  const root = document.documentElement;
  const elTitulo = $('t-titulo'), elSubtitulo = $('t-subtitulo'), elContador = $('muro-contador');
  const elBtnMovil = $('btn-abrir-banco'), elAvisoMuro = $('aviso-muro'), elClawdCanvas = $('clawd-canvas');
  const elHiladas = $('muro-hiladas'), elEjemplos = $('t-ejemplos'), elBtnVacio = $('btn-toggle-vacio');
  const elBanco = $('banco-obra'), elForm = $('form-ladrillo'), elPixelCanvas = $('pixel-editor'), elPixelWrap = $('pixel-wrap');
  const elPaleta = $('paleta-colores'), elBtnGoma = $('btn-goma'), elBtnDeshacer = $('btn-deshacer'), elBtnBorrar = $('btn-borrar');
  const elMensaje = $('campo-mensaje'), elAutor = $('campo-autor'), elContadorMsg = $('contador-mensaje');
  const elBtnClavar = $('btn-clavar'), elAvisoForm = $('aviso-form'), elSrLive = $('sr-live');

  let theme = root.dataset.theme === 'light' ? 'light' : 'dark';
  let lang = root.dataset.lang === 'en' ? 'en' : 'es';
  let reduce = root.dataset.motion === 'reduce';
  let tarjetas = [], ocupado = false, tarjetaAnimandoId = null, golpeActual = null, ultimaEnviada = false, bancoAbiertoMovil = false;

  let grilla = new Uint8Array(GRILLA_N * GRILLA_N), historial = [], colorActivo = 2, gomaActiva = false;
  let pintando = false, pincelActual = 2, ultimaCelda = null, snapshotAntesTrazo = null;
  let cursorTeclado = { x: 5, y: 5, visible: false };

  const clawd = window.crearClawdObra(elClawdCanvas);
  const t = () => I18N[lang] || I18N.es;
  const colorHex = (id) => { const c = PALETA_OBRA.find(p => p.id === id); return c ? (theme === 'light' ? c.light : c.dark) : null; };
  const textoCard = (v) => !v ? '' : (typeof v === 'string' ? v : (v[lang] || v.es || ''));
  const anunciar = (msg) => { elSrLive.textContent = ''; requestAnimationFrame(() => { elSrLive.textContent = msg; }); };
  const tienePixeles = () => grilla.some(v => v !== 0);

  function renderPaleta() {
    elPaleta.innerHTML = '';
    elPaleta.setAttribute('aria-label', t().paletaAria);
    PALETA_OBRA.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'swatch';
      btn.style.setProperty('--sw', theme === 'light' ? c.light : c.dark);
      btn.setAttribute('aria-label', c[lang]); btn.title = c[lang];
      btn.setAttribute('aria-pressed', String(!gomaActiva && colorActivo === c.id));
      btn.addEventListener('click', () => { colorActivo = c.id; gomaActiva = false; actualizarControlesEditor(); dibujarEditor(); clawd.atento(); });
      elPaleta.appendChild(btn);
    });
  }

  function actualizarControlesEditor() {
    elPaleta.querySelectorAll('.swatch').forEach((b, i) => {
      const c = PALETA_OBRA[i]; if (!c) return;
      b.style.setProperty('--sw', theme === 'light' ? c.light : c.dark);
      b.setAttribute('aria-label', c[lang]); b.title = c[lang];
      b.setAttribute('aria-pressed', String(!gomaActiva && colorActivo === c.id));
    });
    elBtnGoma.setAttribute('aria-pressed', String(gomaActiva));
    elBtnDeshacer.disabled = historial.length === 0 || ocupado;
    elBtnBorrar.disabled = !tienePixeles() || ocupado;
  }

  function dibujarEditor() {
    const ctx = elPixelCanvas.getContext('2d'), size = 216, cell = size / GRILLA_N, isLight = theme === 'light';
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = isLight ? '#FFFDFC' : '#160E11';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = isLight ? 'rgba(142,121,125,.24)' : 'rgba(133,104,111,.24)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRILLA_N; i++) {
      const p = i * cell + 0.5;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }
    for (let y = 0; y < GRILLA_N; y++) for (let x = 0; x < GRILLA_N; x++) {
      const c = grilla[y * GRILLA_N + x]; if (!c) continue;
      ctx.fillStyle = colorHex(c);
      ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
    }
    if (cursorTeclado.visible) {
      ctx.strokeStyle = isLight ? '#B8141C' : '#FF4A52'; ctx.lineWidth = 2;
      ctx.strokeRect(cursorTeclado.x * cell + 1.5, cursorTeclado.y * cell + 1.5, cell - 3, cell - 3);
    }
  }

  function celdaDesdeEvento(e) {
    const r = elPixelCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * GRILLA_N);
    const y = Math.floor(((e.clientY - r.top) / r.height) * GRILLA_N);
    return (x >= 0 && x < GRILLA_N && y >= 0 && y < GRILLA_N) ? { x, y } : null;
  }

  function pintarLinea(a, b, val) {
    let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y, cambio = false;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      const idx = y0 * GRILLA_N + x0;
      if (grilla[idx] !== val) { grilla[idx] = val; cambio = true; }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return cambio;
  }

  function guardarSnapshot(prev) {
    if (grilla.some((v, i) => v !== prev[i])) {
      historial.push(prev);
      if (historial.length > 40) historial.shift();
      actualizarControlesEditor();
    }
  }

  function limpiarErrorFormulario() {
    elMensaje.classList.remove('error-campo'); elPixelWrap.classList.remove('error-campo');
    if (elAvisoForm.classList.contains('error')) { elAvisoForm.textContent = ''; elAvisoForm.className = 'aviso-form'; }
  }

  elPixelCanvas.addEventListener('pointerdown', (e) => {
    if (ocupado) return;
    e.preventDefault();
    const pos = celdaDesdeEvento(e); if (!pos) return;
    elPixelCanvas.setPointerCapture(e.pointerId);
    cursorTeclado.visible = false;
    snapshotAntesTrazo = grilla.slice();
    const actual = grilla[pos.y * GRILLA_N + pos.x];
    pincelActual = (gomaActiva || e.button === 2) ? 0 : (actual === colorActivo ? 0 : colorActivo);
    pintando = true; ultimaCelda = pos;
    pintarLinea(pos, pos, pincelActual);
    limpiarErrorFormulario(); dibujarEditor(); actualizarControlesEditor(); clawd.atento();
  });

  elPixelCanvas.addEventListener('pointermove', (e) => {
    if (!pintando || ocupado) return;
    e.preventDefault();
    const pos = celdaDesdeEvento(e); if (!pos) return;
    if (pintarLinea(ultimaCelda || pos, pos, pincelActual)) dibujarEditor();
    ultimaCelda = pos;
  });

  const finTrazo = () => {
    if (!pintando) return;
    pintando = false; ultimaCelda = null;
    if (snapshotAntesTrazo) { guardarSnapshot(snapshotAntesTrazo); snapshotAntesTrazo = null; }
  };
  elPixelCanvas.addEventListener('pointerup', finTrazo);
  elPixelCanvas.addEventListener('pointercancel', finTrazo);
  elPixelCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

  elPixelCanvas.addEventListener('focus', () => { cursorTeclado.visible = true; dibujarEditor(); });
  elPixelCanvas.addEventListener('blur', () => { cursorTeclado.visible = false; dibujarEditor(); });
  elPixelCanvas.addEventListener('keydown', (e) => {
    if (ocupado) return;
    const dirs = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
    if (dirs[e.key]) {
      e.preventDefault();
      cursorTeclado.x = (cursorTeclado.x + dirs[e.key][0] + GRILLA_N) % GRILLA_N;
      cursorTeclado.y = (cursorTeclado.y + dirs[e.key][1] + GRILLA_N) % GRILLA_N;
      cursorTeclado.visible = true; dibujarEditor();
      const col = PALETA_OBRA.find(c => c.id === grilla[cursorTeclado.y * GRILLA_N + cursorTeclado.x]);
      anunciar(t().celdaAnuncio(cursorTeclado.x, cursorTeclado.y, col ? col[lang] : ''));
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const prev = grilla.slice(), idx = cursorTeclado.y * GRILLA_N + cursorTeclado.x;
      const next = gomaActiva ? 0 : (grilla[idx] === colorActivo ? 0 : colorActivo);
      grilla[idx] = next; guardarSnapshot(prev); limpiarErrorFormulario(); dibujarEditor(); actualizarControlesEditor();
      const col = PALETA_OBRA.find(c => c.id === next);
      anunciar(t().celdaAnuncio(cursorTeclado.x, cursorTeclado.y, col ? col[lang] : '')); clawd.atento();
    } else if (/^[1-6]$/.test(e.key)) { colorActivo = Number(e.key); gomaActiva = false; actualizarControlesEditor(); dibujarEditor(); }
    else if (e.key === 'e' || e.key === 'E' || e.key === '0') { gomaActiva = !gomaActiva; actualizarControlesEditor(); }
    else if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); deshacerTrazo(); }
  });

  function deshacerTrazo() {
    if (!historial.length || ocupado) return;
    grilla = historial.pop(); dibujarEditor(); actualizarControlesEditor(); anunciar(t().deshechoAnuncio);
  }
  function borrarGrilla() {
    if (!tienePixeles() || ocupado) return;
    historial.push(grilla.slice()); grilla.fill(0); dibujarEditor(); actualizarControlesEditor(); anunciar(t().limpioAnuncio);
  }
  elBtnGoma.addEventListener('click', () => { gomaActiva = !gomaActiva; actualizarControlesEditor(); });
  elBtnDeshacer.addEventListener('click', deshacerTrazo);
  elBtnBorrar.addEventListener('click', borrarGrilla);

  function renderDibujoCanvas(dibujo, tam) {
    const cv = document.createElement('canvas'); cv.width = tam; cv.height = tam;
    const ctx = cv.getContext('2d'), cell = tam / GRILLA_N;
    if (dibujo && Array.isArray(dibujo.celdas)) {
      for (const [x, y, c] of dibujo.celdas) {
        const hex = colorHex(c); if (!hex) continue;
        ctx.fillStyle = hex; ctx.fillRect(Math.round(x * cell), Math.round(y * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }
    return cv;
  }

  function capacidadHilada() {
    const w = elHiladas.clientWidth || window.innerWidth;
    return w >= 720 ? 12 : w >= 460 ? 8 : 6;
  }

  function unidadesLadrillo(card, cap) {
    const msg = textoCard(card.mensaje), hasArt = Boolean(card.dibujo && card.dibujo.celdas && card.dibujo.celdas.length);
    let u = (hasArt && !msg) ? (cap === 6 ? 2 : 3)
      : (!hasArt && msg.length <= 42) ? 4
      : !hasArt ? (cap === 6 ? 6 : 5)
      : msg.length <= 34 ? (cap === 6 ? 4 : 5) : 6;
    if (card.estado === 'pendiente' && u < 5) u = Math.min(cap, 5);
    return Math.min(cap, u);
  }

  function construirHiladas(lista, cap) {
    const hiladas = []; let actual = [], suma = 0;
    for (const card of lista) {
      const u = unidadesLadrillo(card, cap);
      if (actual.length && suma + u > cap) { hiladas.push({ items: actual, usada: suma }); actual = []; suma = 0; }
      actual.push({ card, u }); suma += u;
    }
    if (actual.length) hiladas.push({ items: actual, usada: suma });
    if (hiladas.length && cap - hiladas[hiladas.length - 1].usada < (cap === 6 ? 2 : 3)) hiladas.push({ items: [], usada: 0 });
    return hiladas;
  }

  function actualizarPosicionSlotClawd() {
    const barRect = elClawdCanvas.getBoundingClientRect(); if (!barRect.width) return;
    const obj = tarjetaAnimandoId ? elHiladas.querySelector(`[data-card-id="${tarjetaAnimandoId}"]`) : elHiladas.querySelector('.hueco-libre, .muro-vacio');
    if (obj) { const r = obj.getBoundingClientRect(); clawd.setSlot((r.left - barRect.left) + r.width / 2, r.width, true); }
    else clawd.setSlot(barRect.width * 0.5, 160, false);
  }

  function abrirEditorYEnfocar() {
    bancoAbiertoMovil = true; actualizarVisibilidadBanco();
    elBanco.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    setTimeout(() => elMensaje.focus(), reduce ? 0 : 120);
  }

  function crearNodoLadrillo(card, u) {
    const li = document.createElement('li'); li.className = 'ladrillo-item'; li.style.flex = `${u} 1 0`;
    const msg = textoCard(card.mensaje), autor = textoCard(card.autor);
    const hasArt = Boolean(card.dibujo && card.dibujo.celdas && card.dibujo.celdas.length);

    const art = document.createElement('article');
    art.className = 'ladrillo' + (hasArt && msg ? ' con-dibujo-y-texto' : hasArt ? ' solo-dibujo' : '') + (card.estado === 'pendiente' ? ' pendiente' : '');
    art.tabIndex = 0; art.dataset.cardId = card.id;
    if (card.id === tarjetaAnimandoId && golpeActual !== null) art.dataset.golpe = String(golpeActual);

    const partes = [msg || (hasArt ? t().sinTexto : '')];
    if (hasArt && msg) partes.push(t().conDibujo);
    partes.push(autor || t().anonimo);
    if (card.estado === 'pendiente') partes.push(`${t().pendienteTag}. ${t().pendienteNota}`);
    art.setAttribute('aria-label', partes.filter(Boolean).join(', '));

    if (hasArt) {
      const w = document.createElement('div'); w.className = 'ladrillo-arte'; w.setAttribute('aria-hidden', 'true');
      w.appendChild(renderDibujoCanvas(card.dibujo, msg ? 60 : 72));
      art.appendChild(w);
    }

    const cuerpo = document.createElement('div'); cuerpo.className = 'ladrillo-cuerpo';
    if (msg) { const p = document.createElement('p'); p.className = 'ladrillo-msg'; p.textContent = msg; cuerpo.appendChild(p); }
    if (autor) {
      const pie = document.createElement('div'); pie.className = 'ladrillo-pie';
      const sp = document.createElement('span'); sp.className = 'ladrillo-autor'; sp.textContent = autor;
      pie.appendChild(sp); cuerpo.appendChild(pie);
    }
    if (card.estado === 'pendiente') {
      const est = document.createElement('div'); est.className = 'estado-pendiente';
      const tag = document.createElement('span'); tag.className = 'tag-pendiente'; tag.textContent = t().pendienteTag;
      const nota = document.createElement('span'); nota.className = 'nota-pendiente'; nota.textContent = t().pendienteNota;
      est.append(tag, nota); cuerpo.appendChild(est);
    }
    if (cuerpo.childNodes.length) art.appendChild(cuerpo);

    art.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      const todos = Array.from(elHiladas.querySelectorAll('.ladrillo')), i = todos.indexOf(art);
      if (i < 0) return;
      e.preventDefault();
      todos[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + todos.length) % todos.length].focus();
    });

    li.appendChild(art);
    return li;
  }

  function renderMuro() {
    elHiladas.innerHTML = '';
    const n = tarjetas.length;
    elContador.textContent = n === 1 ? t().ladrilloUno : t().ladrillos(n);

    if (n === 0) {
      const vacio = document.createElement('div'); vacio.className = 'muro-vacio';
      const m = document.createElement('span'); m.className = 'muro-vacio-marca'; m.textContent = t().vacioMarca;
      const h3 = document.createElement('h3'); h3.textContent = t().vacioTitulo;
      const p = document.createElement('p'); p.textContent = t().vacioTexto;
      const cta = document.createElement('button'); cta.type = 'button'; cta.className = 'btn accent'; cta.textContent = t().vacioCta;
      cta.addEventListener('click', abrirEditorYEnfocar);
      vacio.append(m, h3, p, cta); elHiladas.appendChild(vacio);
      requestAnimationFrame(actualizarPosicionSlotClawd);
      return;
    }

    const cap = capacidadHilada(), hiladas = construirHiladas(tarjetas, cap);
    for (let idx = hiladas.length - 1; idx >= 0; idx--) {
      const hilada = hiladas[idx], esActiva = idx === hiladas.length - 1;
      const ol = document.createElement('ol');
      ol.className = 'hilada' + (esActiva ? ' hilada-activa' : '');
      ol.setAttribute('aria-label', t().hiladaAria(idx + 1));
      for (const entry of hilada.items) ol.appendChild(crearNodoLadrillo(entry.card, entry.u));

      if (esActiva) {
        const liH = document.createElement('li'); liH.className = 'ladrillo-item'; liH.style.flex = `${Math.max(3, cap - hilada.usada)} 1 0`;
        const hueco = document.createElement('button'); hueco.type = 'button'; hueco.className = 'hueco-libre';
        hueco.addEventListener('click', abrirEditorYEnfocar);
        const num = document.createElement('span'); num.className = 'hueco-num'; num.textContent = `#${String(n + 1).padStart(2, '0')}`;
        const lbl = document.createElement('span'); lbl.textContent = `${t().siguiente} — ${t().ponElTuyo}`;
        hueco.append(num, lbl); liH.appendChild(hueco); ol.appendChild(liH);
      }
      elHiladas.appendChild(ol);
    }
    requestAnimationFrame(actualizarPosicionSlotClawd);
  }

  function extraerDibujoActual() {
    const celdas = [];
    for (let y = 0; y < GRILLA_N; y++) for (let x = 0; x < GRILLA_N; x++) { const c = grilla[y * GRILLA_N + x]; if (c) celdas.push([x, y, c]); }
    return celdas.length ? { w: GRILLA_N, h: GRILLA_N, celdas } : null;
  }

  const actualizarContadorMensaje = () => {
    const len = elMensaje.value.length;
    elContadorMsg.textContent = `${len} / ${MAX_MENSAJE}`;
    elContadorMsg.classList.toggle('cerca', len >= MAX_MENSAJE - 10);
  };
  elMensaje.addEventListener('input', () => { actualizarContadorMensaje(); limpiarErrorFormulario(); clawd.atento(); });
  elAutor.addEventListener('input', () => clawd.atento());

  elForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (ocupado) return;
    const mensaje = elMensaje.value.trim(), autor = elAutor.value.trim(), dibujo = extraerDibujoActual();
    if (!mensaje && !dibujo) {
      elAvisoForm.textContent = t().errorVacio; elAvisoForm.className = 'aviso-form error';
      elMensaje.classList.add('error-campo'); elPixelWrap.classList.add('error-campo');
      elMensaje.focus();
      return;
    }

    limpiarErrorFormulario(); ocupado = true; elBtnClavar.disabled = true; elBtnClavar.textContent = t().clavando; actualizarControlesEditor();
    let creada;
    try { creada = (await crearTarjeta({ mensaje, autor, dibujo })).tarjeta; }
    catch (err) {
      ocupado = false; elBtnClavar.disabled = false; elBtnClavar.textContent = t().clavar; actualizarControlesEditor();
      elAvisoForm.textContent = err && err.code === 'CARD_TOO_LARGE' ? t().errorGrande : t().errorVacio;
      elAvisoForm.className = 'aviso-form error';
      return;
    }

    if (window.innerWidth < 1060) {
      bancoAbiertoMovil = false; actualizarVisibilidadBanco();
      elClawdCanvas.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }

    const hueco = elHiladas.querySelector('.hueco-libre, .muro-vacio');
    if (hueco) hueco.classList.add('recibiendo');
    const barRect = elClawdCanvas.getBoundingClientRect();
    const targetX = hueco ? (hueco.getBoundingClientRect().left - barRect.left) + hueco.getBoundingClientRect().width / 2 : barRect.width * 0.5;
    const listaNueva = await leerTarjetas();

    clawd.clavarLadrillo({
      targetX,
      onPlace() { tarjetas = listaNueva; tarjetaAnimandoId = creada.id; golpeActual = 0; renderMuro(); },
      onImpact(strike) { golpeActual = strike; const n = elHiladas.querySelector(`[data-card-id="${creada.id}"]`); if (n) n.dataset.golpe = String(strike); },
      onDone() {
        setTimeout(() => {
          const n = elHiladas.querySelector(`[data-card-id="${creada.id}"]`); if (n) delete n.dataset.golpe;
          tarjetaAnimandoId = null; golpeActual = null; actualizarPosicionSlotClawd();
        }, reduce ? 0 : 450);
        elMensaje.value = ''; elAutor.value = ''; actualizarContadorMensaje();
        grilla.fill(0); historial = []; dibujarEditor();
        ocupado = false; elBtnClavar.disabled = false; elBtnClavar.textContent = t().clavar; actualizarControlesEditor();
        ultimaEnviada = true; mostrarAvisoConfirmacion();
        anunciar(`${t().confirmacionTitulo} ${t().confirmacionDetalle}`);
      }
    });
  });

  function mostrarAvisoConfirmacion() {
    elAvisoMuro.hidden = !ultimaEnviada;
    if (!ultimaEnviada) return;
    elAvisoMuro.innerHTML = '';
    const st = document.createElement('strong'); st.textContent = t().confirmacionTitulo + ' ';
    const sp = document.createElement('span'); sp.textContent = t().confirmacionDetalle;
    elAvisoMuro.append(st, sp);
  }

  function actualizarVisibilidadBanco() {
    elBanco.classList.toggle('cerrado-movil', !bancoAbiertoMovil);
    elBtnMovil.setAttribute('aria-expanded', String(bancoAbiertoMovil));
    elBtnMovil.textContent = bancoAbiertoMovil ? t().cerrarBanco : t().abrirBanco;
  }

  elBtnMovil.addEventListener('click', () => { bancoAbiertoMovil = !bancoAbiertoMovil; actualizarVisibilidadBanco(); if (bancoAbiertoMovil) elMensaje.focus(); });
  elBtnVacio.addEventListener('click', async () => {
    if (ocupado) return;
    alternarEjemplos(!usaEjemplos()); tarjetas = await leerTarjetas(); aplicarTextos(); renderMuro();
  });

  function aplicarTextos() {
    const tr = t();
    document.title = tr.pageTitle;
    elTitulo.innerHTML = ''; elTitulo.append(document.createTextNode(tr.tituloA));
    const span = document.createElement('span'); span.textContent = tr.tituloB; elTitulo.appendChild(span);
    elSubtitulo.textContent = tr.subtitulo;
    elBtnMovil.textContent = bancoAbiertoMovil ? tr.cerrarBanco : tr.abrirBanco;
    $('t-banco').textContent = tr.banco; $('t-tiempo').textContent = tr.tiempo;
    $('t-lbl-dibujo').textContent = tr.lblDibujo; $('t-lbl-mensaje').textContent = tr.lblMensaje; $('t-lbl-autor').textContent = tr.lblAutor;
    elMensaje.placeholder = tr.phMensaje; elAutor.placeholder = tr.phAutor;
    elBtnGoma.textContent = tr.goma; elBtnDeshacer.textContent = tr.deshacer; elBtnBorrar.textContent = tr.borrar;
    elBtnClavar.textContent = ocupado ? tr.clavando : tr.clavar;
    elEjemplos.textContent = usaEjemplos() ? tr.ejemplosNota : tr.soloPropiasNota;
    elBtnVacio.textContent = usaEjemplos() ? tr.verVacio : tr.restaurarEjemplos;
    elClawdCanvas.setAttribute('aria-label', tr.clawdAria);
    elPixelCanvas.setAttribute('aria-label', tr.editorAria);
    $('pixel-ayuda').textContent = tr.editorAyuda;
    mostrarAvisoConfirmacion(); actualizarControlesEditor();
  }

  function aplicarEstado({ theme: nextTheme, lang: nextLang, motion: nextMotion }) {
    if (nextTheme === 'dark' || nextTheme === 'light') { theme = nextTheme; root.dataset.theme = theme; clawd.setTheme(theme); }
    if (nextLang === 'es' || nextLang === 'en') { lang = nextLang; root.dataset.lang = lang; root.lang = lang; clawd.setLang(lang); }
    if (nextMotion === 'reduce' || nextMotion === 'normal') { reduce = nextMotion === 'reduce'; root.dataset.motion = reduce ? 'reduce' : 'normal'; clawd.setReducedMotion(reduce); }
    aplicarTextos(); dibujarEditor(); renderMuro();
  }

  window.addEventListener('message', (e) => { if (e && e.data && typeof e.data === 'object' && (e.data.theme || e.data.lang || e.data.motion)) aplicarEstado(e.data); });
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.addEventListener) mq.addEventListener('change', () => { if (!new URLSearchParams(location.search).get('motion')) aplicarEstado({ motion: mq.matches ? 'reduce' : 'normal' }); });
  }
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { renderMuro(); clawd.resize(); }, 100); });

  (async () => {
    renderPaleta(); actualizarContadorMensaje(); actualizarVisibilidadBanco();
    tarjetas = await leerTarjetas();
    aplicarEstado({ theme, lang, motion: reduce ? 'reduce' : 'normal' });
  })();
})();
