/* El cielo: un solo eje. Las nuevas quedan junto a Clawd y las antiguas se alejan, así que arrastrar es ir y volver en el tiempo.
   La más antigua tiene x = 0 y todo crece hacia la izquierda: una tarjeta nueva nunca cambia de lugar a las demás. */
window.crearCielo = ({ seccion, vista, lista, red, mini, estado, textos, alMover }) => {
  const x = red.getContext('2d'), mx = mini.getContext('2d'), NS = 'http://www.w3.org/2000/svg';
  let W = 0, H = 0, D = 1, ox = 0, oy = 0, vw = 0, vh = 0, grande = true, guia = null, T = [], enlaces = [], cam = 0, vel = 0, meta = null, min = 0, max = 0, ancho = 0, arrastre = null, onda = null, activa = -1, pulsos = [], sigPulso = 0, foco = null;
  const azar = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return k => { h = Math.imul(h ^ (h >>> 15), 2246822507) + k | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; };
  const r0 = azar('polvo'), polvo = Array.from({ length: 170 }, (_, i) => ({ x: r0(i), y: r0(i + 7), z: .1 + r0(i + 3) * .5, r: .5 + r0(i + 5) * .9 }));
  const tr = v => typeof v === 'string' ? v : v ? v[estado().lang] || v.es || '' : '';

  /* ---------- tarjetas ---------- */
  function figura(d, tam, eti) {
    const t = CieloDatos.decodificar(d); let a = 1e9, b = 1e9, c = -1e9, e = -1e9;
    t.forEach(q => { const r = q.g / 2; q.p.forEach(([u, v]) => { a = Math.min(a, u - r); b = Math.min(b, v - r); c = Math.max(c, u + r); e = Math.max(e, v + r); }); });
    const an = Math.max(c - a, 1), al = Math.max(e - b, 1), k = Math.min(tam / Math.max(an, al), tam / 110), m = 4 / k, s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `${a - m} ${b - m} ${an + 2 * m} ${al + 2 * m}`); s.setAttribute('width', Math.round(an * k + 8)); s.setAttribute('height', Math.round(al * k + 8)); s.setAttribute('role', 'img'); s.setAttribute('aria-label', eti);
    ['halo', 'cuerpo'].forEach(n => { const g = document.createElementNS(NS, 'g'); g.setAttribute('class', n); t.forEach(q => { const p = document.createElementNS(NS, 'path'), w = Math.max(q.g, 2.1 / k); p.setAttribute('d', Luz.camino(q.p)); p.setAttribute('pathLength', 1); p.style.setProperty('--o', q.c < 8 ? `var(--c${q.c})` : Luz.color(q.c, 'dark')); p.style.setProperty('--l', q.c < 8 ? `var(--c${q.c})` : Luz.color(q.c, 'light')); p.setAttribute('stroke-width', (n === 'halo' ? w + 7 / k : w).toFixed(1)); g.append(p); }); s.append(g); });
    return s;
  }
  const pon = (tag, clase, texto) => { const n = document.createElement(tag); n.className = clase; n.textContent = texto; return n; };
  function nodo(t) {
    const li = document.createElement('li'), msg = tr(t.mensaje), autor = tr(t.autor), n = msg.length;
    li.className = 'tarjeta ' + (t.dibujo ? 'con-dibujo' : n <= 8 ? 'grita' : n <= 34 ? 'fuerte' : 'habla') + (t.estado === 'pendiente' ? ' pendiente' : ''); li.dataset.id = t.id; li.tabIndex = -1;
    if (t.dibujo) li.append(figura(t.dibujo, grande ? (msg ? 142 : 168) : (msg ? 88 : 116), textos().dibujo));
    if (msg) li.append(pon('p', 'msg', msg)); if (autor) li.append(pon('p', 'autor', autor)); if (t.estado === 'pendiente') li.append(pon('p', 'espera', textos().espera));
    return li;
  }
  function pinta(datos) { // datos: de la más antigua a la más nueva; en el documento va primero la más nueva
    const antes = foco; T = datos.map(t => ({ t, el: nodo(t), nace: 0 })); lista.replaceChildren(...T.map(k => k.el).reverse()); foco = null;
    if (T.length) enfocable((T.find(k => k.t.id === antes) || T[T.length - 1]).t.id);
    componer();
  }
  function tibieza() { // las estrellas más nuevas brillan más
    const tema = estado().tema; T.forEach((k, i) => { const edad = T.length - 1 - i, h = k.hirviendo ? 1 : .06 + .74 * Math.exp(-edad / 4.2); k.h = h; k.el.classList.toggle('tenue', edad > 5); });
  }
  const hueco = () => grande ? 262 : 158; // el lugar de Clawd, entre el panel y la tarjeta más nueva
  function componer() {
    const s = seccion.getBoundingClientRect(), v = vista.getBoundingClientRect(); W = s.width; H = s.height; ox = v.left - s.left; oy = v.top - s.top; vw = v.width; vh = v.height;
    D = Math.min(devicePixelRatio || 1, grande ? 1.5 : 2); red.width = W * D; red.height = H * D; mini.width = mini.clientWidth * 2; mini.height = mini.clientHeight * 2;
    const arriba = grande ? 44 : 6, abajo = grande ? 92 : 68, alto = (vh - arriba - abajo) / 2, ext = [0, grande ? 90 : 46];
    T.forEach(k => { k.el.style.width = ''; });
    T.forEach(k => { let w = k.el.offsetWidth, h = k.el.offsetHeight; for (let i = 0; i < 6 && h > alto - 8 && k.el.querySelector('.msg,.espera'); i++) { w += 26; k.el.style.width = w + 'px'; h = k.el.offsetHeight; }
      const g = k.el.querySelector('svg'), sobra = h - (alto - 8); if (g && sobra > 0) { const a = +g.getAttribute('height'), e = Math.max(.45, (a - sobra) / a); g.setAttribute('width', g.getAttribute('width') * e); g.setAttribute('height', a * e); h = k.el.offsetHeight; } // si aún no cabe en su franja, cede el dibujo
      k.w = w; k.hh = h; });
    T.forEach(k => {
      const r = azar(k.t.id), c = ext[0] <= ext[1] ? 0 : 1, aire = Math.max(0, alto - k.hh); k.c = c;
      k.x = -(ext[c] + k.w); k.y = arriba + c * alto + aire * (.12 + .76 * r(1)); ext[c] += k.w + (grande ? 52 + r(2) * 44 : 26 + r(2) * 22);
      k.el.style.left = k.x + 'px'; k.el.style.top = k.y + 'px'; k.nx = k.x + 6; k.ny = k.y + 6;
      k.cajas = [...k.el.children].map(n => { const e = n.getBoundingClientRect(), l = k.el.getBoundingClientRect(); return [k.x + e.left - l.left, k.y + e.top - l.top, e.width, e.height]; });
    });
    ancho = Math.max(0, ...T.map(k => -k.x)); min = -ancho - hueco(); max = Math.max(min, (grande ? 90 : 26) - vw); cam = Math.max(min, Math.min(max, cam)); if (!T.length) cam = min;
    unir(); tibieza(); alMover(cam <= min + 2, cam >= max - 2);
  }
  // cada tarjeta se une a dos anteriores cercanas; se descartan las líneas que pasarían casi enteras por detrás de otra
  function unir() {
    const cajas = T.flatMap(k => k.cajas); enlaces = [];
    T.forEach((k, i) => {
      const op = T.slice(0, i).map((o, j) => { let v = 0; for (let s = 1; s < 24; s++) { const px = k.nx + (o.nx - k.nx) * s / 24, py = k.ny + (o.ny - k.ny) * s / 24; if (!cajas.some(c => px > c[0] - 4 && px < c[0] + c[2] + 4 && py > c[1] - 4 && py < c[1] + c[3] + 4)) v++; } const d = Math.hypot(o.nx - k.nx, o.ny - k.ny); return { a: i, b: j, d, v: v / 23, n: d * (1.9 - v / 23) }; }).sort((a, b) => a.n - b.n);
      enlaces.push(...op.filter((e, n) => n === 0 || (n < 3 && e.v > .5 && e.d < (grande ? 460 : 300))));
    });
  }

  /* ---------- cámara ---------- */
  const topa = c => Math.max(min, Math.min(max, c)), ir = c => { vel = 0; if (estado().quieto) { cam = topa(c); meta = null; } else meta = topa(c); };
  function avanzar(dt) {
    const antes = cam; dt = Math.min(dt, 48);
    if (!arrastre) {
      if (meta !== null) { cam += (meta - cam) * (1 - Math.exp(-dt / 130)); if (Math.abs(meta - cam) < .4) { cam = meta; meta = null; } }
      else if (cam < min || cam > max) { const b = topa(cam); vel *= Math.exp(-dt / 40); cam += vel * dt; cam += (b - cam) * (1 - Math.exp(-dt / 110)); if (Math.abs(b - cam) < .4 && Math.abs(vel) < .02) { cam = b; vel = 0; } }
      else if (vel) { cam += vel * dt; vel *= Math.exp(-dt / 330); if (Math.abs(vel) < .012) vel = 0; }
    }
    if (cam !== antes) alMover(cam <= min + 2, cam >= max - 2);
    return cam !== antes || meta !== null || !!vel;
  }
  vista.addEventListener('pointerdown', e => { if (e.button || !T.length || arrastre) return; meta = null; vel = 0; arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, c: topa(cam), u: e.clientX, t: performance.now(), lejos: false, el: e.target.closest('.tarjeta') }; });
  addEventListener('pointermove', e => {
    const a = arrastre; if (!a || e.pointerId !== a.id) return; const d = e.clientX - a.x, ahora = performance.now();
    if (!a.lejos) { if (Math.abs(d) < 6) return; a.lejos = true; a.x = e.clientX; a.u = e.clientX; a.t = ahora; try { vista.setPointerCapture(a.id); } catch (_) {} seccion.classList.add('arrastrando'); return; }
    let c = a.c - d; const lim = vw * .4; if (c < min) c = min - lim * (1 - 1 / ((min - c) * .55 / lim + 1)); if (c > max) c = max + lim * (1 - 1 / ((c - max) * .55 / lim + 1));
    cam = c; const dt = Math.max(1, ahora - a.t); vel = vel * .4 + (-(e.clientX - a.u) / dt) * .6; a.u = e.clientX; a.t = ahora; alMover(cam <= min + 2, cam >= max - 2);
  });
  const suelta = e => { const a = arrastre; if (!a || e.pointerId !== a.id) return; arrastre = null; seccion.classList.remove('arrastrando'); if (performance.now() - a.t > 90 || estado().quieto) vel = 0; vel = Math.max(-4, Math.min(4, vel)); if (estado().quieto) cam = topa(cam); if (!a.lejos && e.type === 'pointerup' && a.el) redibuja(a.el); alMover(cam <= min + 2, cam >= max - 2); };
  addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
  vista.addEventListener('wheel', e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0; if (!d || !T.length) return; e.preventDefault(); meta = null; vel = 0; cam = topa(cam + d); alMover(cam <= min + 2, cam >= max - 2); }, { passive: false });
  vista.addEventListener('scroll', () => { vista.scrollLeft = 0; });
  // el mapa en miniatura también se arrastra
  const salta = e => { const r = mini.getBoundingClientRect(); cam = topa(min + (e.clientX - r.left) / r.width * (max + vw - min) - vw / 2); meta = null; vel = 0; alMover(cam <= min + 2, cam >= max - 2); };
  mini.addEventListener('pointerdown', e => { if (!T.length) return; mini.setPointerCapture(e.pointerId); salta(e); }); mini.addEventListener('pointermove', e => { if (mini.hasPointerCapture(e.pointerId)) salta(e); });

  /* ---------- teclado, y volver a dibujar una tarjeta ---------- */
  function enfocable(id) { foco = id; T.forEach(k => { k.el.tabIndex = k.t.id === id ? 0 : -1; }); }
  const muestra = k => { if (k.x < cam + 90 || k.x + k.w > cam + vw - 30) ir(k.x + k.w / 2 - vw / 2); };
  lista.addEventListener('keydown', e => {
    const i = T.findIndex(k => k.el === e.target); if (i < 0) return; const n = T.length - 1;
    const j = { ArrowRight: i - 1, ArrowDown: i - 1, ArrowLeft: i + 1, ArrowUp: i + 1, Home: n, End: 0 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); redibuja(e.target); }
    if (j === undefined) return; e.preventDefault(); const k = T[Math.max(0, Math.min(n, j))]; enfocable(k.t.id); k.el.focus({ preventScroll: true });
  });
  lista.addEventListener('focusin', e => { const i = T.findIndex(k => k.el === e.target); if (i < 0) return; activa = i; if (e.target.matches(':focus-visible')) { muestra(T[i]); vista.scrollIntoView({ block: 'nearest', behavior: 'auto' }); } estado().pide(); });
  lista.addEventListener('focusout', () => { activa = -1; estado().pide(); });
  lista.addEventListener('pointerover', e => { const l = e.target.closest('.tarjeta'); activa = l ? T.findIndex(k => k.el === l) : -1; estado().pide(); }); lista.addEventListener('pointerleave', () => { activa = -1; estado().pide(); });
  function redibuja(li) { // los trazos vuelven a salir en el orden en que la persona los hizo
    const s = li.querySelector('svg'); if (!s || estado().quieto || li.classList.contains('redibuja')) return; let t = 0;
    const largos = [...s.querySelectorAll('.cuerpo path')].map(p => p.getTotalLength()), suma = largos.reduce((a, b) => a + b, 0), total = Math.min(2200, 500 + suma * 1.4);
    largos.forEach((l, i) => { const d = Math.max(60, total * l / suma); s.querySelectorAll('g').forEach(g => { g.children[i].style.animationDelay = t + 'ms'; g.children[i].style.animationDuration = d + 'ms'; }); t += d; });
    li.classList.add('redibuja'); setTimeout(() => li.classList.remove('redibuja'), t + 60);
  }

  /* ---------- la red: polvo, líneas, nudos y pulsos ---------- */
  const mod = (a, b) => ((a % b) + b) % b, borde = px => grande ? Math.max(0, Math.min(1, (px - ox - 6) / 60)) : 1;
  const empuje = (px, py, t) => { // la onda del envío corre la red y la enciende al pasar
    if (!onda) return [px, py, 0]; const r = (t - onda.t) * .95, dx = px - onda.x, dy = py - onda.y, d = Math.hypot(dx, dy) || 1, g = Math.exp(-Math.pow((d - r) / 70, 2)) * Math.max(0, 1 - r / 1500); return [px + dx / d * g * 16, py + dy / d * g * 16, g];
  };
  function dibujar(t) {
    const tema = estado().tema, claro = tema === 'light', quieto = estado().quieto; if (onda && t - onda.t > 1700) onda = null;
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    const P = T.map(k => { const sx = k.nx - cam + ox; return [...empuje(sx, k.ny + oy, t), borde(sx)]; });
    x.lineCap = 'round';
    enlaces.forEach(e => {
      const a = P[e.a], b = P[e.b]; if (Math.max(a[0], b[0]) < ox - 60 || Math.min(a[0], b[0]) > W + 60) return;
      const k = T[e.a], cre = k.nace && !quieto ? Math.max(0, Math.min(1, (t - k.nace) / 700)) : 1; if (!cre) return;
      const viva = activa === e.a || activa === e.b || cre < 1, cal = Math.max(k.h, a[2], b[2]), f = 1 - Math.pow(1 - cre, 3);
      x.setLineDash(k.t.estado === 'pendiente' && cre === 1 ? [2, 7] : []); x.strokeStyle = viva ? Luz.calor(.85, tema) : Luz.calor(.12 + cal * .6, tema); x.globalAlpha = Math.min(1, (claro ? .34 : .3) + (viva ? .5 : 0) + cal * .3); x.lineWidth = viva ? 1.6 : 1.1;
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); x.stroke();
    });
    if (guia && T.length) { // de la estrella que tiene Clawd a las dos más cercanas: ahí va la tuya
      const g = [guia[0] - cam + ox, guia[1] + oy], b = borde(g[0]); x.setLineDash([2, 7]); x.lineWidth = 1.2; x.strokeStyle = Luz.calor(.5, tema); x.globalAlpha = b * (claro ? .7 : .6);
      T.map((k, i) => ({ i, d: Math.hypot(k.nx - guia[0], k.ny - guia[1]) })).sort((a, c) => a.d - c.d).slice(0, 2).forEach(({ i }) => { const o = P[i], d = Math.hypot(o[0] - g[0], o[1] - g[1]) || 1; x.beginPath(); x.moveTo(g[0] + (o[0] - g[0]) / d * 16, g[1] + (o[1] - g[1]) / d * 16); x.lineTo(o[0], o[1]); x.stroke(); });
    }
    x.setLineDash([]);
    pulsos = pulsos.filter(p => { const e = enlaces[p.i], q = (t - p.t) / p.d; if (!e || q >= 1 || t < T[e.a].nace + 700) return false; const a = P[e.a], b = P[e.b], f = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; x.strokeStyle = Luz.calor(.95, tema); x.globalAlpha = Math.sin(q * Math.PI); x.lineWidth = 2; x.beginPath(); x.moveTo(...f(Math.max(0, q - .12))); x.lineTo(...f(q)); x.stroke(); return true; });
    if (!quieto && t > sigPulso && enlaces.length) { const i = Math.random() * enlaces.length | 0; pulsos.push({ i, t, d: 700 + enlaces[i].d * 3 }); sigPulso = t + 900 + Math.random() * 1400; }
    // como en las cartas del cielo, la línea se corta donde hay una figura o un texto
    x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; x.fillStyle = 'rgba(0,0,0,.55)';
    T.forEach(k => { if (k.x - cam > vw + 20 || k.x + k.w - cam < -20) return; k.cajas.forEach(c => [9, 5, 1].forEach(m => { x.beginPath(); x.roundRect(c[0] - cam + ox - m, c[1] + oy - m, c[2] + m * 2, c[3] + m * 2, 9); x.fill(); })); });
    if (grande) { const g = x.createLinearGradient(ox + 6, 0, ox + 66, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, ox + 66, H); }
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = claro ? '#17191C' : '#F3F0EC';
    polvo.forEach((d, i) => { if (!grande && i % 2) return; const q = empuje(mod(d.x * (W + 40) - cam * d.z * .5, W + 40) - 20, d.y * H, t); x.globalAlpha = Math.min(1, d.z * (claro ? .55 : .9) + q[2] * .7); const r = d.r * (1 + q[2] * 1.6); x.fillRect(q[0], q[1], r, r); });
    T.forEach((k, i) => {
      const [px, py, g, bo] = P[i]; if (px < -30 || px > W + 30 || !bo || k.el.classList.contains('llega')) return; const h = Math.max(k.h, g, activa === i ? .9 : 0), c = Luz.color(k.t.color, tema), r = 2.2 + h * 2.4;
      x.fillStyle = c; x.globalAlpha = bo * (claro ? .13 : .2); x.beginPath(); x.arc(px, py, r * (2.6 + h * 1.6), 0, 7); x.fill(); x.globalAlpha = bo; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    });
    x.globalAlpha = 1; miniatura(tema);
  }
  function miniatura(tema) {
    const w = mini.width, h = mini.height, tot = max + vw - min || 1, px = v => (v - min) / tot * (w - 16) + 8, py = v => 8 + v / vh * (h - 26); mx.clearRect(0, 0, w, h); if (!T.length) return;
    mx.lineWidth = 1.5; mx.strokeStyle = Luz.calor(.2, tema); mx.globalAlpha = .5; enlaces.forEach(e => { const a = T[e.a], b = T[e.b]; mx.beginPath(); mx.moveTo(px(a.nx), py(a.ny)); mx.lineTo(px(b.nx), py(b.ny)); mx.stroke(); });
    mx.globalAlpha = 1; T.forEach(k => { mx.fillStyle = Luz.color(k.t.color, tema); mx.beginPath(); mx.arc(px(k.nx), py(k.ny), 3 + k.h * 2.5, 0, 7); mx.fill(); });
    mx.fillStyle = tema === 'light' ? '#17191C' : '#F3F0EC'; const a = Math.max(0, px(cam)), b = Math.min(w, px(cam + vw)); mx.beginPath(); mx.roundRect(a, h - 6, Math.max(20, b - a), 4, 2); mx.fill();
  }

  return {
    pinta, componer, avanzar, dibujar, tibieza, get cam() { return cam; }, get cuantas() { return T.length; },
    set grande(v) { grande = v; },
    paso: s => ir((meta ?? cam) + s * vw * .72), alPrincipio: () => ir(min),
    sumar(t) { // la pone en su lugar, todavía invisible, y le hace sitio
      const quieta = estado().quieto, antes = cam, k = { t, el: nodo(t), nace: 0 }; if (!quieta) { k.el.classList.add('llega'); k.nace = Infinity; } k.hirviendo = !quieta; T.push(k); lista.prepend(k.el); enfocable(t.id); componer(); cam = T.length === 1 ? min : antes; ir(min); return k.el;
    },
    posar(el, t) { const k = T.find(q => q.el === el); if (!k) return; k.nace = t; el.classList.remove('llega'); setTimeout(() => { k.hirviendo = false; tibieza(); }, 500); redibuja(el); },
    nudo(el) { const k = T.find(q => q.el === el); return { x: k.nx, y: k.ny }; },
    sitio: () => ({ x: -ancho - hueco() * (grande ? .43 : .5), y: vh * (grande ? .46 : .43) }), get ox() { return ox; }, get oy() { return oy; }, get esGrande() { return grande; }, get alto() { return vh; }, set guia(g) { guia = g; },
    ola(px, py, t) { onda = { x: px, y: py, t }; },
  };
};
