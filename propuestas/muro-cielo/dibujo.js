/* La luz: color según su calor, trazo suave y la superficie de dibujo dentro de la sombra */
window.Luz = (() => {
  'use strict';
  // de frío a caliente: [cuerpo, centro]
  const RAMPA = {
    dark: [['#C9231D', '#EE5A33'], ['#EB3A1F', '#FF9552'], ['#FF7529', '#FFD494'], ['#FFC27A', '#FFF7ED'], ['#FFE9CC', '#FFFFFF']],
    light: [['#8E5A5F', '#7A474C'], ['#9C2F37', '#86202A'], ['#B8141C', '#A00E16'], ['#D81B24', '#B8141C'], ['#F2473F', '#D81B24']],
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const N = 24, tabla = {};
  for (const t in RAMPA) tabla[t] = Array.from({ length: N + 1 }, (_, i) => { const x = i / N * (RAMPA[t].length - 1), a = Math.min(RAMPA[t].length - 2, x | 0), f = x - a; return [0, 1].map(k => { const p = hex(RAMPA[t][a][k]), q = hex(RAMPA[t][a + 1][k]); return `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * f)).join()})`; }); });
  const calor = (h, tema) => tabla[tema][Math.round(Math.max(0, Math.min(1, h)) * N)];

  // curva por los puntos medios: suaviza el temblor sin perder la forma
  function camino(p) {
    const f = n => n.toFixed(1);
    if (p.length < 2) return `M${f(p[0][0])} ${f(p[0][1])}h.1`;
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
    const u = p[p.length - 1]; return d + `L${f(u[0])} ${f(u[1])}`;
  }
  const FRIO = .3, ENFRIA = 2600; // calor en que descansa un trazo dentro del agujero y ms que tarda en llegar

  function pasada(x, g, claro, c, ancho) { // tres capas: halo, cuerpo y centro
    x.lineCap = x.lineJoin = 'round';
    x.globalAlpha = claro ? .1 : .16; x.strokeStyle = c[0]; x.lineWidth = ancho * (claro ? 2.1 : 3.6); x.stroke(g);
    x.globalAlpha = 1; x.lineWidth = ancho; x.stroke(g);
    x.strokeStyle = c[1]; x.lineWidth = ancho * .42; x.stroke(g);
  }

  function crearSuperficie(cv, { cambia, lleno, quieto, tema }) {
    const x = cv.getContext('2d'), base = document.createElement('canvas'), bx = base.getContext('2d');
    let L = 256, esc = 1, trazos = [], hist = [], frios = 0, vivo = null, id = null, traga = 0, tragados = [], lapiz = { x: 128, y: 128, on: false, baja: false };
    const claro = () => tema() === 'light', ancho = () => Math.max(3.2, L / 78) / esc;
    const dentro = p => { const dx = p[0] - 128, dy = p[1] - 128, r = Math.hypot(dx, dy), m = 121; return r > m ? [128 + dx * m / r, 128 + dy * m / r, p[2]] : p; };
    const recto = t => new Path2D(camino(t));
    function rehace() { bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, base.width, base.height); frios = 0; }
    function medir(lado, dpr) { L = lado; cv.width = cv.height = base.width = base.height = Math.round(lado * dpr); esc = cv.width / 256; esc && rehace(); }
    // el tramo se parte en grupos del mismo calor: el trazo se ve como metal que se enfría desde donde empezó
    function caliente(t, ahora, w, fin) {
      let i = 0; const h = k => quieto() ? FRIO : FRIO + (1 - FRIO) * Math.pow(Math.max(0, 1 - (ahora - t[k][2]) / ENFRIA), 1.5), cubo = k => Math.round(h(k) * 14);
      if (t.length < 2) { pasada(x, recto(t), claro(), calor(h(0), tema()), w); return h(0) > FRIO; }
      while (i < t.length - 1) {
        let j = i + 1; while (j < t.length - 1 && cubo(j) === cubo(i)) j++;
        const g = new Path2D(), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ini = i ? m(t[i], t[i + 1] || t[i]) : t[0]; g.moveTo(...ini);
        for (let k = i + 1; k <= j && k < t.length - 1; k++) { const q = m(t[k], t[k + 1]); g.quadraticCurveTo(t[k][0], t[k][1], q[0], q[1]); }
        if (j === t.length - 1) g.lineTo(t[j][0], t[j][1]);
        pasada(x, g, claro(), calor(h(i), tema()), w); i = j;
      }
      return h(t.length - 1) > FRIO;
    }
    function pintar(ahora, extra) { // devuelve true mientras quede algo caliente
      const w = ancho() * .78; let sigue = false;
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      while (frios < trazos.length && (quieto() || ahora - trazos[frios][trazos[frios].length - 1][2] > ENFRIA)) { bx.setTransform(esc, 0, 0, esc, 0, 0); pasada(bx, recto(trazos[frios]), claro(), calor(FRIO, tema()), w); frios++; }
      x.drawImage(base, 0, 0); x.setTransform(esc, 0, 0, esc, 0, 0);
      for (let i = frios; i < trazos.length; i++) sigue = caliente(trazos[i], ahora, w) || sigue;
      if (vivo) { caliente(vivo, ahora, w); sigue = true; }
      if (tragados.length) { // borrar: la luz cae al centro
        const k = (ahora - traga) / 420; if (k >= 1 || quieto()) tragados = []; else { sigue = true; const s = 1 - k * k; x.save(); x.translate(128, 128); x.scale(s, s); x.translate(-128, -128); x.globalAlpha = 1; tragados.forEach(t => pasada(x, recto(t), claro(), calor(FRIO + k * .6, tema()), w)); x.restore(); }
      }
      if (extra) sigue = extra(x, w, pasada) || sigue;
      if (lapiz.on) { x.globalAlpha = 1; x.strokeStyle = calor(lapiz.baja ? 1 : .6, tema())[0]; x.lineWidth = 1.5; x.beginPath(); x.arc(lapiz.x, lapiz.y, lapiz.baja ? 4 : 7, 0, 7); x.stroke(); }
      return sigue;
    }
    const guarda = () => { hist.push(trazos.slice()); if (hist.length > 60) hist.shift(); };
    function cierra() {
      if (!vivo) return; const t = vivo; vivo = null; guarda(); trazos.push(t);
      if (!CieloDatos.comprimir(trazos)) { trazos = hist.pop(); rehace(); lleno(); }
      cambia('trazo');
    }
    const de = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 256, (e.clientY - r.top) / r.height * 256, performance.now()]; };
    const suma = p => { p = dentro(p); const u = vivo[vivo.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > 1.2) vivo.push(p); };
    const api = {
      medir, pintar, activa: true,
      get vacia() { return !trazos.length && !vivo; }, get hayHistoria() { return hist.length > 0; }, get trazando() { return !!vivo; },
      get punta() { const t = vivo || (lapiz.on ? [[lapiz.x, lapiz.y]] : null); return t ? t[t.length - 1] : null; },
      get trazos() { return trazos; },
      dato: () => CieloDatos.comprimir(trazos),
      retema: rehace,
      deshacer() { if (!hist.length) return; trazos = hist.pop(); rehace(); cambia('deshacer'); },
      borrar() { if (!trazos.length) return; guarda(); tragados = trazos; traga = performance.now(); trazos = []; rehace(); cambia('borrar'); },
      vaciar() { trazos = []; hist = []; rehace(); cambia('vaciar'); },
    };
    cv.addEventListener('pointerdown', e => { if (!api.activa || e.button || id !== null) return; e.preventDefault(); id = e.pointerId; cv.setPointerCapture(id); lapiz.on = false; vivo = [dentro(de(e))]; cambia('empieza'); });
    cv.addEventListener('pointermove', e => { if (e.pointerId !== id || !vivo) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(k => suma(de(k))); cambia('sigue'); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; cierra(); }));
    // con teclado: las flechas mueven el lápiz, espacio lo baja y lo sube
    cv.addEventListener('focus', () => { if (cv.matches(':focus-visible')) { lapiz.on = true; cambia('foco'); } });
    cv.addEventListener('blur', () => { lapiz.on = lapiz.baja = false; if (id === null) cierra(); cambia('foco'); });
    cv.addEventListener('keydown', e => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], z = e.key.toLowerCase() === 'z';
      if (!api.activa || (!m && e.key !== ' ' && !z)) return; e.preventDefault(); lapiz.on = true;
      if (z) { if (!vivo) api.deshacer(); return; }
      if (m) { const s = e.shiftKey ? 2 : 7, p = dentro([lapiz.x + m[0] * s, lapiz.y + m[1] * s, performance.now()]); lapiz.x = p[0]; lapiz.y = p[1]; if (vivo) suma(p); cambia('sigue'); return; }
      if (e.repeat) return;
      if (lapiz.baja) { lapiz.baja = false; cierra(); } else { lapiz.baja = true; vivo = [[lapiz.x, lapiz.y, performance.now()]]; cambia('empieza'); }
    });
    return api;
  }
  return { calor, camino, crearSuperficie, pasada, FRIO };
})();
