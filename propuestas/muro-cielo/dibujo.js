/* La hoja: colores, pincel, trazo suave y deshacer. Un trazo es {c, g, p}: color, grosor y puntos [x, y, momento] en una hoja de 256 × 192.
   c de 0 a 7 es un color de la fila; desde PROPIO en adelante es uno inventado por la persona (PROPIO + 0xRRGGBB). */
window.Luz = (() => {
  'use strict';
  const AN = 256, AL = 192, PROPIO = 0x1000000, FINO = 2, GORDO = 44;
  // el color se guarda como número: en claro cada uno pasa a su versión oscura para que se lea sobre papel
  const PALETA = { dark: ['#F3F0EC', '#FFC24B', '#FF7529', '#FF4148', '#FF86B4', '#B49AFF', '#62CBFF', '#62D98F'], light: ['#17191C', '#C87A00', '#DE5510', '#C2131B', '#D3357C', '#6A48D6', '#0B7DBB', '#1C8A4C'] };
  // un color inventado se muestra tal cual; solo si casi no se ve sobre este papel, se aclara u oscurece lo justo
  const vistos = {}, brilloDe = p => p.map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  function propio(n, tema) {
    const k = tema + n; if (vistos[k]) return vistos[k]; const b = n - PROPIO; let p = [b >> 16 & 255, b >> 8 & 255, b & 255]; const osc = tema === 'dark', mal = () => osc ? brilloDe(p) < .062 : brilloDe(p) > .56;
    for (let i = 0; i < 40 && mal(); i++) p = p.map(v => osc ? v + (255 - v) * .05 : v * .96); return vistos[k] = '#' + p.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  const color = (i, tema) => i >= PROPIO ? propio(i, tema) : PALETA[tema][i] || PALETA[tema][2];
  // la brasa del sitio, de fría a caliente: la usan las estrellas y las líneas de la constelación
  const RAMPA = { dark: ['#C9231D', '#EB3A1F', '#FF7529', '#FFC27A', '#FFE9CC'], light: ['#8E5A5F', '#9C2F37', '#B8141C', '#D81B24', '#F2473F'] };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), N = 24, tabla = {};
  for (const t in RAMPA) tabla[t] = Array.from({ length: N + 1 }, (_, i) => { const x = i / N * 4, a = Math.min(3, x | 0), p = hex(RAMPA[t][a]), q = hex(RAMPA[t][a + 1]); return `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * (x - a))).join()})`; });
  const calor = (h, tema) => tabla[tema][Math.round(Math.max(0, Math.min(1, h)) * N)];

  // curva por los puntos medios: suaviza el temblor sin perder la forma
  function camino(p) {
    const f = n => n.toFixed(1); if (p.length < 2) return `M${f(p[0][0])} ${f(p[0][1])}h.1`;
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
    const u = p[p.length - 1]; return d + `L${f(u[0])} ${f(u[1])}`;
  }
  function traza(x, t, tema, alfa = 1) {
    const g = new Path2D(camino(t.p)); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = color(t.c, tema);
    if (tema === 'dark') { x.globalAlpha = .13 * alfa; x.lineWidth = t.g + 7; x.stroke(g); }
    x.globalAlpha = alfa; x.lineWidth = t.g; x.stroke(g); x.globalAlpha = 1;
  }

  const FRESCO = 620; // ms en que un trazo recién hecho todavía brilla
  function crearSuperficie(cv, { cambia, lleno, quieto, tema, pincel }) {
    const x = cv.getContext('2d'), base = document.createElement('canvas'), bx = base.getContext('2d');
    let esc = 1, trazos = [], hist = [], hechos = 0, vivo = null, id = null, idos = null, raton = null; const lapiz = { x: AN / 2, y: AL / 2, on: false, baja: false };
    const dentro = (a, b) => [Math.max(1, Math.min(AN - 1, a)), Math.max(1, Math.min(AL - 1, b)), performance.now()];
    function rehace() { bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, base.width, base.height); hechos = 0; }
    function medir(ancho, dpr) { cv.width = base.width = Math.round(ancho * dpr); cv.height = base.height = Math.round(ancho * dpr * AL / AN); esc = cv.width / AN; rehace(); }
    function brillo(t, ahora) { // lo recién dibujado se ve encendido y se apaga desde donde empezó
      const p = t.p; if (quieto() || ahora - p[p.length - 1][2] > FRESCO) return false; x.strokeStyle = '#FFF7ED'; x.lineWidth = t.g * .5; x.lineCap = 'round';
      for (let i = Math.max(1, p.length - 60); i < p.length; i++) { const a = 1 - (ahora - p[i][2]) / FRESCO; if (a <= 0) continue; x.globalAlpha = a * a * .85; const u = p[Math.max(0, i - 2)], v = p[i - 1], w = p[i]; x.beginPath(); if (i > 1) x.moveTo((u[0] + v[0]) / 2, (u[1] + v[1]) / 2); else x.moveTo(v[0], v[1]); if (i > 1) x.quadraticCurveTo(v[0], v[1], (v[0] + w[0]) / 2, (v[1] + w[1]) / 2); else x.lineTo((v[0] + w[0]) / 2, (v[1] + w[1]) / 2); if (i === p.length - 1) x.lineTo(w[0], w[1]); x.stroke(); }
      x.globalAlpha = 1; return true;
    }
    function pintar(ahora, extra) { // devuelve true mientras algo siga cambiando solo
      let sigue = false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      bx.setTransform(esc, 0, 0, esc, 0, 0); for (; hechos < trazos.length; hechos++) traza(bx, trazos[hechos], tema());
      x.drawImage(base, 0, 0); x.setTransform(esc, 0, 0, esc, 0, 0);
      if (idos) { const k = (ahora - idos.t) / 200; if (k >= 1 || quieto()) idos = null; else { idos.trazos.forEach(t => traza(x, t, tema(), 1 - k)); sigue = true; } }
      if (vivo) { traza(x, vivo, tema()); sigue = true; } const u = vivo || trazos[trazos.length - 1]; if (u) sigue = brillo(u, ahora) || sigue;
      if (extra) sigue = extra(x) || sigue;
      const m = lapiz.on ? lapiz : raton; // la punta muestra el tamaño y el color de lo que va a salir
      if (m && api.activa) { const { c, g } = pincel(), r = g / 2; x.lineWidth = 1.2; x.strokeStyle = color(c, tema()); x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(m.x, m.y, Math.max(r, 2.2), 0, 7); x.globalAlpha = lapiz.on && lapiz.baja ? 1 : .3; x.fill(); x.globalAlpha = 1; x.stroke(); if (lapiz.on) { x.beginPath(); x.arc(m.x, m.y, Math.max(r, 2.2) + 4, 0, 7); x.stroke(); } }
      return sigue;
    }
    const guarda = () => { hist.push(trazos.slice()); if (hist.length > 60) hist.shift(); };
    function cierra() { if (!vivo) return; const t = vivo; vivo = null; guarda(); trazos.push(t); if (!CieloDatos.comprimir(trazos)) { trazos = hist.pop(); rehace(); lleno(); } cambia('trazo'); }
    const de = e => { const r = cv.getBoundingClientRect(); return dentro((e.clientX - r.left) / r.width * AN, (e.clientY - r.top) / r.height * AL); };
    const suma = p => { const l = vivo.p, u = l[l.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > 1.2) l.push(p); };
    const nuevo = p => { const { c, g } = pincel(); return { c, g, p: [p] }; };
    const api = {
      medir, pintar, activa: true, retema: rehace,
      get vacia() { return !trazos.length && !vivo; }, get hayHistoria() { return hist.length > 0; }, get trazos() { return trazos; },
      get punta() { if (vivo) return vivo.p[vivo.p.length - 1]; return lapiz.on ? [lapiz.x, lapiz.y] : null; },
      dato: () => CieloDatos.comprimir(trazos),
      deshacer() { if (!hist.length) return; trazos = hist.pop(); rehace(); cambia('deshacer'); },
      borrar() { if (!trazos.length) return; guarda(); idos = { trazos, t: performance.now() }; trazos = []; rehace(); cambia('borrar'); },
      vaciar() { trazos = []; hist = []; rehace(); cambia('vaciar'); },
    };
    cv.addEventListener('pointerdown', e => { if (!api.activa || e.button || id !== null) return; e.preventDefault(); id = e.pointerId; cv.setPointerCapture(id); lapiz.on = false; vivo = nuevo(de(e)); cambia('empieza'); });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { const p = de(e); raton = { x: p[0], y: p[1] }; cambia('punta'); }
      if (e.pointerId !== id || !vivo) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (l.length ? l : [e]).forEach(k => suma(de(k))); cambia('sigue');
    });
    cv.addEventListener('pointerleave', () => { raton = null; cambia('punta'); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; cierra(); }));
    // con teclado: las flechas mueven el lápiz, espacio lo baja y lo sube
    cv.addEventListener('focus', () => { if (cv.matches(':focus-visible')) { lapiz.on = true; cambia('foco'); } });
    cv.addEventListener('blur', () => { lapiz.on = lapiz.baja = false; if (id === null) cierra(); cambia('foco'); });
    cv.addEventListener('keydown', e => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], z = e.key.toLowerCase() === 'z';
      if (!api.activa || (!m && e.key !== ' ' && !z)) return; e.preventDefault(); lapiz.on = true;
      if (z) { if (!vivo) api.deshacer(); return; }
      if (m) { const s = e.shiftKey ? 2 : 7, p = dentro(lapiz.x + m[0] * s, lapiz.y + m[1] * s); lapiz.x = p[0]; lapiz.y = p[1]; if (vivo) suma(p); cambia('sigue'); return; }
      if (e.repeat) return;
      if (lapiz.baja) { lapiz.baja = false; cierra(); } else { lapiz.baja = true; vivo = nuevo(dentro(lapiz.x, lapiz.y)); cambia('empieza'); }
    });
    return api;
  }
  return { AN, AL, PROPIO, FINO, GORDO, PALETA, color, calor, camino, traza, crearSuperficie };
})();
