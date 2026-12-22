/* La vista: entrada, dibujo y marcador. Lo que pasa en el vuelo lo decide reglas.js. */
(() => {
  const R = Reglas, K = R.K, B = K.BORDE, { T, num, frase } = Textos, $ = s => document.querySelector(s), root = document.documentElement, q = new URLSearchParams(location.search);
  const CLAVE = 'jj-juego-vuelta', FIN = .52, CADA = 2, TAU = Math.PI * 2;
  const tope = (v, a, b) => Math.max(a, Math.min(b, v)), mezcla = (a, b, u) => a + (b - a) * u;
  const escena = $('#escena'), tablero = $('#tablero'), cFondo = $('#fondo'), cFant = $('#fantasma'), cVivo = $('#vivo');
  let [cTrazo, cViejo] = document.querySelectorAll('.trazo');

  /* ---------- opciones: URL, sistema y postMessage ---------- */
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const pone = o => {
    if (o.theme === 'dark' || o.theme === 'light') root.dataset.theme = o.theme;
    if (o.lang === 'es' || o.lang === 'en') { root.dataset.lang = root.lang = o.lang; }
    if ('motion' in o) { if (o.motion === 'reduce' || mq.matches) root.dataset.motion = 'reduce'; else delete root.dataset.motion; }
  };
  pone({ theme: q.get('theme'), lang: q.get('lang'), motion: q.get('motion') });
  const claro = () => root.dataset.theme === 'light', quieto = () => root.dataset.motion === 'reduce', idioma = () => root.dataset.lang;

  /* ---------- estado ---------- */
  const E = { fase: 'inicio', tiro: { angulo: 38, fuerza: .3 }, s: null, pts: [], vueltas: 0, record: null, ultimo: null, tFin: 0, acum: 0, dedo: null, tecla: false, tocado: false, tiros: 0, modo: 'mouse' };
  const puntos = () => R.puntos(E.vueltas), recordPuntos = () => E.record ? E.record.puntos : 0;
  try { // el récord se guarda como tiro y se vuelve a simular: así también vuelve su dibujo
    const g = JSON.parse(localStorage.getItem(CLAVE));
    if (g && isFinite(g.angulo) && isFinite(g.fuerza) && Number.isInteger(g.nImpulso)) E.record = simula(g);
  } catch (e) { /* sin almacenamiento se juega igual */ }
  function simula(t) { const pts = [punto(R.lanzar(t))], s = R.tirar(t, s => { if (s.n % CADA === 0 || s.fin) pts.push(punto(s)); }); return { ...R.normal(t), nImpulso: s.nImpulso, puntos: R.puntos(R.vueltas(s)), pts }; }
  function punto(s) { return [s.x, s.y, Math.hypot(s.vx, s.vy)]; }

  /* ---------- medidas ---------- */
  let W = 0, H = 0, D = 1, S = 60, X = 0, Y = 0, TIRON = 150, TMIN = 50; const NADA = 14; // px: bajo NADA se anula; hasta TMIN es la fuerza más suave, para poder apuntarla bien
  const px = (x, y) => [X + x * S, Y + y * S];
  function mide() {
    W = escena.clientWidth; H = escena.clientHeight; D = Math.min(devicePixelRatio || 1, 2);
    const alto = W < 760 || W < H * 1.05; root.classList.toggle('alto', alto);
    if (alto) { const arriba = 152; S = Math.min((W - 12) / (2 * B), (H - arriba - 40) / (2 * B)); X = W / 2; Y = arriba + B * S; }
    else { S = (H - 24) / (2 * B); X = Math.max(W / 2, Math.min(W * .62, W - B * S - 14)); Y = H / 2; }
    TIRON = tope(S * 2.9, 120, 180); TMIN = TIRON * .36;
    const izq = alto ? 0 : Math.max(0, X - B * S), sup = alto ? Y - B * S : 0;
    tablero.style.cssText = `left:${izq}px;top:${sup}px;width:${W - izq}px;height:${H - sup}px`;
    for (const c of [cFondo, cFant, cTrazo, cViejo, cVivo]) { c.width = W * D; c.height = H * D; c.style.width = W + 'px'; c.style.height = H + 'px'; c.getContext('2d').setTransform(D, 0, 0, D, 0, 0); }
    repinta();
  }
  function repinta() { fondo(); limpia(cFant); if (E.record && E.record.pts !== E.pts) trazo(cFant, E.record.pts); limpia(cTrazo); trazo(cTrazo, E.pts); limpia(cViejo); sucio = true; }
  const limpia = c => { const x = c.getContext('2d'); x.clearRect(0, 0, W, H); return x; };

  /* ---------- colores ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const escala = (...pares) => Array.from({ length: 64 }, (_, i) => { const u = i / 63; let k = 1; while (k < pares.length - 1 && pares[k][0] < u) k++; const [a, ca] = pares[k - 1], [b, cb] = pares[k], v = (u - a) / (b - a), p = hex(ca), o = hex(cb); return p.map((c, j) => Math.round(mezcla(c, o[j], v))).join(','); });
  const LUZ = escala([0, '#9A141B'], [.25, '#EB1F1A'], [.55, '#FF7529'], [.8, '#FFD494'], [1, '#FFF7ED']), TINTA = escala([0, '#2E2A52'], [.35, '#6E1238'], [.7, '#B8141C'], [1, '#E03A1E']);
  const color = (u, a = 1) => `rgba(${(claro() ? TINTA : LUZ)[tope(u * 63 | 0, 0, 63)]},${a})`;
  const calor = r => Math.pow(tope(1 - (r - 1.05) / (B - 1.6), 0, 1), 1.15);

  /* ---------- fondo: red de estrellas quietas, repartida con la semilla en unidades del tablero ---------- */
  const rnd = R.azar(+q.get('semilla') || 7), RED = [], POLVO = Array.from({ length: 260 }, () => [(rnd() - .5) * 32, (rnd() - .5) * 26, rnd()]), HILOS = [];
  for (let i = 0; i < 900 && RED.length < 150; i++) { const x = (rnd() - .5) * 30, y = (rnd() - .5) * 24, z = .3 + rnd() * .7; if (Math.hypot(x, y) > 1.9 && RED.every(p => Math.hypot(p[0] - x, p[1] - y) > .75)) RED.push([x, y, z]); }
  RED.forEach((a, i) => RED.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.75) HILOS.push([a, b]); }));
  function fondo() {
    const c = limpia(cFondo), L = claro(); c.fillStyle = L ? '#F6F2F1' : '#0A0708'; c.fillRect(0, 0, W, H);
    const luz = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col[0]})`); g.addColorStop(1, `rgba(${col[1]})`); c.fillStyle = g; c.fillRect(0, 0, W, H); };
    if (L) Agujero.marmol(c, W, H); else { luz(X, Y, S * 7.5, ['150,24,14,.34', '60,4,10,0']); luz(W * .06, H * .1, Math.max(W, H) * .5, ['58,4,44,.5', '30,2,20,0']); }
    for (const [x, y, z] of POLVO) { const [a, b] = px(x, y); c.fillStyle = L ? `rgba(23,25,28,${.08 + z * .16})` : `rgba(243,240,236,${.06 + z * .22})`; c.fillRect(a, b, 1.2, 1.2); }
    c.lineWidth = .9; const paso = Math.max(1, S / 48);
    for (const [a, b] of HILOS) { const [x0, y0] = px(a[0], a[1]), [x1, y1] = px(b[0], b[1]); c.strokeStyle = L ? `rgba(38,30,62,${.2 * Math.min(a[2], b[2])})` : `rgba(226,120,120,${.2 * Math.min(a[2], b[2])})`; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    for (const [x, y, z] of RED) { const [a, b] = px(x, y); if (z > .85) { c.fillStyle = L ? 'rgba(184,20,28,.08)' : 'rgba(255,74,82,.1)'; c.beginPath(); c.arc(a, b, 7 * paso, 0, 7); c.fill(); } c.fillStyle = L ? `rgba(23,25,28,${.25 + .4 * z})` : `rgba(243,240,236,${.2 + .5 * z})`; c.beginPath(); c.arc(a, b, (.5 + z * 1.2) * Math.min(1.2, paso), 0, 7); c.fill(); }
    c.strokeStyle = L ? 'rgba(110,18,56,.2)' : 'rgba(255,148,120,.17)'; c.lineWidth = 1; c.beginPath(); c.arc(X, Y, B * S, 0, 7); c.stroke(); // el borde: más allá se escapa
  }

  /* ---------- el trazo ---------- */
  function tramo(c, a, b, L) {
    const x0 = X + a[0] * S, y0 = Y + a[1] * S, x1 = X + b[0] * S, y1 = Y + b[1] * S, u = calor(Math.hypot(a[0] + b[0], a[1] + b[1]) / 2);
    const w = Math.max(1, S * mezcla(.092, .02, tope((b[2] - 4) / 12, 0, 1))); // como en una foto con el lente abierto: lento deja más luz
    const raya = (g, al) => { c.lineWidth = g; c.strokeStyle = color(u, al); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
    if (L) { c.lineCap = 'butt'; raya(w * 4.5, .06); c.lineCap = 'round'; raya(w * 1.05, 1); }
    else { c.lineCap = 'butt'; raya(w * 9 + 4, .018); raya(w * 6 + 2, .024); raya(w * 3.6 + 1, .05); raya(w * 2 + .6, .13); raya(w, .8); }
  }
  function trazo(cv, pts, desde = 1) { const c = cv.getContext('2d'), L = claro(); c.globalCompositeOperation = L ? 'source-over' : 'lighter'; for (let i = Math.max(1, desde); i < pts.length; i++) tramo(c, pts[i - 1], pts[i], L); }

  /* ---------- acciones ---------- */
  function suelta() {
    if (E.fase !== 'inicio') return;
    E.tiro = R.normal(E.tiro); E.s = R.lanzar(E.tiro); E.fase = 'jugando'; E.vueltas = 0; E.acum = 0; E.tiros++; E.tocado = true; E.tecla = false; E.latigo = 0;
    if (E.record) { limpia(cFant); trazo(cFant, E.record.pts); }
    [cTrazo, cViejo] = [cViejo, cTrazo]; limpia(cTrazo); cTrazo.style.transition = 'none'; cTrazo.style.opacity = 1; void cTrazo.offsetWidth; cTrazo.style.transition = ''; cViejo.style.opacity = 0;
    E.pts = [punto(E.s)]; E.dib = 1; E.nudo = null; E.pulso = null; E.marcas = [0]; chispas.length = 0; $('#aviso').textContent = ''; textos(); despierta();
  }
  function empuja() {
    if (E.fase !== 'jugando' || !R.empujar(E.s)) return;
    E.nudo = { x: E.s.x, y: E.s.y, t: 0 }; E.pts.push(punto(E.s)); nudo(); if (E.tiros < 9) textos();
  }
  function nudo() { // donde empujaste queda una estrella de la red encendida en el dibujo
    const c = cTrazo.getContext('2d'), [x, y] = px(E.nudo.x, E.nudo.y), r = Math.max(2.6, S * .06); c.globalCompositeOperation = 'source-over';
    c.fillStyle = claro() ? 'rgba(184,20,28,.16)' : 'rgba(255,212,148,.2)'; c.beginPath(); c.arc(x, y, r * 3.2, 0, 7); c.fill(); c.fillStyle = claro() ? '#17191C' : '#FFF7ED'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  function termina() {
    const s = E.s, p = puntos(), antes = recordPuntos(), t = { ...E.tiro, nImpulso: s.nImpulso };
    E.ultimo = { puntos: p, fin: s.fin, fuerza: t.fuerza, impulso: s.impulso, antes, sin: s.impulso ? p : R.puntos(R.vueltas(R.tirar(E.tiro))) };
    if (p > antes) { E.record = { ...t, puntos: p, pts: E.pts }; limpia(cFant); try { localStorage.setItem(CLAVE, JSON.stringify(t)); } catch (e) { /* sigue en memoria */ } }
    if (s.fin === 'cae') { // lo que falta de la caída, ya sin reglas: un hilo que entra girando
      const a = Math.atan2(s.y, s.x), g = Math.sign(s.giro) || 1; E.hilo = E.pts.slice(-18).map(v => [v[0], v[1]]);
      for (let i = 1; i <= 26; i++) { const r = 1 - .92 * i / 26; E.hilo.push([Math.cos(a + g * i * .055) * r, Math.sin(a + g * i * .055) * r]); }
      destello = 1;
    }
    E.fase = 'fin'; E.tFin = 0; textos(); $('#aviso').textContent = `${num(p, idioma())} ${T[idioma()].unidad}. ${frase(E.ultimo, idioma())}`;
  }

  /* ---------- marcador ---------- */
  let escrito = '';
  function cuenta() { const n = num(puntos(), idioma()); if (n !== escrito) $('#numero').textContent = escrito = n; $('#cuenta').classList.toggle('marca', E.tiros > 0 && puntos() > 0 && (E.fase === 'jugando' ? !!E.record && puntos() > recordPuntos() : !!E.ultimo && E.ultimo.puntos > E.ultimo.antes)); }
  function textos() {
    const l = idioma(), t = T[l], p = recordPuntos(); document.title = t.titulo; $('#titulo').textContent = t.titulo; $('#titulo').classList.toggle('oculto', E.tiros > 0); $('#cuenta').hidden = !E.tiros; $('#unidad').textContent = t.unidad;
    $('#frase').textContent = !E.tiros ? t.inicio : E.fase === 'jugando' ? (E.s.impulso && E.tiros < 4 ? t.vuelo[E.modo] : '') : frase(E.ultimo, l);
    $('#record').hidden = !p; $('#recordTexto').textContent = t.record; $('#recordNumero').textContent = num(p, l); tablero.setAttribute('aria-label', t.tablero); escrito = ''; cuenta(); sucio = true;
  }

  /* ---------- entrada ---------- */
  const jalon = () => { const d = E.dedo; if (!d) return null; const dx = d.x - d.x0, dy = d.y - d.y0, m = Math.hypot(dx, dy); return m < NADA ? null : { angulo: Math.atan2(-dx, dy) * 180 / Math.PI, fuerza: tope((m - TMIN) / (TIRON - TMIN), 0, 1) }; };
  escena.addEventListener('pointerdown', e => {
    if (e.button || (e.pointerType !== 'mouse' && !tablero.contains(e.target)) || E.dedo) return;
    E.modo = e.pointerType === 'mouse' ? 'mouse' : 'dedo';
    if (E.fase === 'jugando') { empuja(); despierta(); return; }
    E.dedo = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; E.tocado = true; E.tecla = false; try { escena.setPointerCapture(e.pointerId); } catch (x) { /* puntero ya suelto */ } despierta();
  });
  escena.addEventListener('pointermove', e => { const d = E.dedo; if (!d || d.id !== e.pointerId) return; d.x = e.clientX; d.y = e.clientY; const j = jalon(); if (j) E.tiro = R.normal(j); despierta(); });
  escena.addEventListener('pointerup', e => { const d = E.dedo; if (!d || d.id !== e.pointerId) return; d.x = e.clientX; d.y = e.clientY; const j = jalon(); E.dedo = null; if (j && E.fase === 'inicio') { E.tiro = R.normal(j); suelta(); } despierta(); });
  escena.addEventListener('pointercancel', () => { E.dedo = null; despierta(); });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (f) { e.preventDefault(); if (E.fase === 'inicio') { const k = e.shiftKey ? .2 : e.repeat ? 2 : 1; E.tiro = R.normal({ angulo: E.tiro.angulo + f[0] * k, fuerza: E.tiro.fuerza + f[1] * k * .02 }); E.tecla = E.tocado = true; } }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; E.modo = 'tecla'; if (E.fase === 'jugando') empuja(); else suelta(); }
    else if (e.key === 'Escape') { E.dedo = null; E.tecla = false; } else return;
    despierta();
  });

  /* ---------- lo que se mueve ---------- */
  const chispas = []; let destello = 0, brillo = .85;
  function estrella(c, x, y, v, corona, tam = 1, giro = 0, largo = 1) {
    const L = claro(), r = Math.max(3.4, S * .085) * tam, h = r * (L ? 4.2 : 6.5), g = c.createRadialGradient(x, y, 0, x, y, h);
    c.globalCompositeOperation = L ? 'source-over' : 'lighter';
    g.addColorStop(0, L ? 'rgba(216,27,36,.42)' : 'rgba(255,180,110,.75)'); g.addColorStop(.35, L ? 'rgba(216,27,36,.12)' : 'rgba(255,90,40,.22)'); g.addColorStop(1, 'rgba(235,31,26,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, h, 0, 7); c.fill();
    c.save(); c.translate(x, y); c.rotate(giro); c.fillStyle = L ? '#17191C' : '#FFF7ED'; c.beginPath(); c.ellipse(0, 0, r * largo, r / Math.sqrt(largo), 0, 0, 7); c.fill(); c.restore();
    if (corona) { c.strokeStyle = L ? `rgba(184,20,28,${.95 * corona})` : `rgba(255,212,148,${.95 * corona})`; c.lineWidth = Math.max(1.4, S * .026); c.beginPath(); c.arc(x, y, r * 2.5 + v, 0, 7); c.stroke(); }
  }
  function honda(c, tiro, al, dedo) { // la luz se estira hacia donde tiras; al otro lado, un tramo corto del camino
    const L = claro(), [x, y] = px(K.ESTRELLA.x, K.ESTRELLA.y), a = tiro.angulo * Math.PI / 180, l = TMIN + (TIRON - TMIN) * tiro.fuerza, ux = -Math.sin(a), uy = Math.cos(a), fx = x + ux * l, fy = y + uy * l, w = Math.max(3, S * .075) * (1.25 - .6 * tiro.fuerza), u = .3 + .7 * tiro.fuerza;
    c.globalAlpha = al; c.globalCompositeOperation = L ? 'source-over' : 'lighter';
    for (const [k, o] of [[4, .14], [1, 1]]) { const g = c.createLinearGradient(x, y, fx, fy); g.addColorStop(0, color(1, o)); g.addColorStop(1, color(u, o * .8)); c.fillStyle = g; c.beginPath(); c.moveTo(x - uy * w * k, y + ux * w * k); c.lineTo(fx - uy * .8 * k, fy + ux * .8 * k); c.lineTo(fx + uy * .8 * k, fy - ux * .8 * k); c.lineTo(x + uy * w * k, y - ux * w * k); c.fill(); }
    c.fillStyle = color(u); c.beginPath(); c.arc(fx, fy, 3.6, 0, 7); c.fill();
    if (dedo) { c.strokeStyle = color(u, .8); c.lineWidth = 1.5; c.beginPath(); c.arc(fx, fy, 15, 0, 7); c.stroke(); }
    const s = R.lanzar(tiro); for (let i = 1; i <= 96 && !s.fin; i++) { R.paso(s); if (i % 12 === 0) { const [m, n] = px(s.x, s.y), v = 1 - i / 104; c.globalAlpha = al * v; c.fillStyle = L ? '#17191C' : '#FFF7ED'; c.beginPath(); c.arc(m, n, 1 + 2.2 * v, 0, 7); c.fill(); } }
    c.globalAlpha = 1;
  }
  function avanza(dt) {
    E.acum += dt; const s = E.s;
    while (E.acum >= K.PASO && !s.fin) {
      E.acum -= K.PASO; R.paso(s); if (s.n % CADA === 0 || s.fin) E.pts.push(punto(s));
      const v = R.vueltas(s); if (Math.floor(v) > Math.floor(E.vueltas)) { E.marcas.push(E.pts.length - 1); E.pulso = { a: E.marcas.at(-2), b: E.pts.length, t: 0 }; $('#numero').animate([{ color: getComputedStyle(root).getPropertyValue('--brasa') }, {}], { duration: 700, easing: 'cubic-bezier(.23,1,.32,1)' }); }
      E.vueltas = v;
    }
    trazo(cTrazo, E.pts, E.dib); E.dib = E.pts.length; cuenta();
    if (!quieto()) for (let n = Math.min(3, s.roce * 1.6 + Math.random()) | 0; n > 0 && chispas.length < 90; n--) chispas.push({ x: s.x, y: s.y, vx: s.vx * .35 + (Math.random() - .5) * 3.4, vy: s.vy * .35 + (Math.random() - .5) * 3.4, t: 0, d: .25 + Math.random() * .4 });
    if (s.fin) termina();
  }
  function vivo(t, dt) {
    const c = limpia(cVivo), L = claro(), luz = L ? 'source-over' : 'lighter', s = E.s, q0 = quieto();
    c.globalCompositeOperation = luz;
    if (E.pulso) { const p = E.pulso, u = (p.t += dt) / .75; if (u >= 1) E.pulso = null; else if (!q0) { c.lineJoin = c.lineCap = 'round'; for (const [g, o] of [[.3, .16], [.09, .75]]) { c.lineWidth = S * g; c.strokeStyle = L ? `rgba(216,27,36,${o * (1 - u) ** 2})` : `rgba(255,226,180,${o * (1 - u) ** 2})`; c.beginPath(); for (let i = p.a; i < p.b; i += 2) c.lineTo(...px(E.pts[i][0], E.pts[i][1])); c.stroke(); } } }
    for (let i = chispas.length - 1; i >= 0; i--) { const k = chispas[i]; k.t += dt; if (k.t >= k.d) { chispas.splice(i, 1); continue; } k.x += k.vx * dt; k.y += k.vy * dt; const u = 1 - k.t / k.d, [x, y] = px(k.x, k.y); c.strokeStyle = color(.35 + .6 * u, u); c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - k.vx * S * .02, y - k.vy * S * .02); c.stroke(); }
    if (E.fase === 'jugando') {
      const r = Math.hypot(s.x, s.y), v = Math.hypot(s.vx, s.vy), [x, y] = px(s.x, s.y), giro = Math.atan2(s.vy, s.vx);
      for (const p of RED) { const d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < 1.7 && r > 1.8) { c.strokeStyle = color(.35, (1 - d / 1.7) * .6); c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(...px(p[0], p[1])); c.stroke(); } }
      if (r > B * .72) { const a = Math.atan2(s.y, s.x), k = (r / B - .72) / .28; c.strokeStyle = color(.3, k); c.lineWidth = 1 + 2.4 * k; c.lineCap = 'round'; c.beginPath(); c.arc(X, Y, B * S, a - .1 - .3 * k, a + .1 + .3 * k); c.stroke(); } // aviso: se está por escapar
      estrella(c, x, y, q0 ? 0 : Math.sin(t * .012) * 1.3, s.impulso ? 1 : 0, s.impulso ? 1 : .82, giro, 1 + v * .035 + 2.4 * tope(1.7 - r, 0, .7));
    } else if (E.fase === 'fin') {
      const u = E.tFin / FIN;
      if (s.fin === 'escapa') { const [x, y] = px(s.x + s.vx * E.tFin, s.y + s.vy * E.tFin); c.globalAlpha = 1 - u; estrella(c, x, y, 0, 0, 1 - .5 * u, Math.atan2(s.vy, s.vx), 1.6); c.globalAlpha = 1; }
      else { const e = 1 - (1 - u) ** 2, n = E.hilo.length, cab = mezcla(16, n + 8, e), col = Math.max(0, cab - mezcla(7, 24, e)); c.lineCap = 'round'; for (let i = Math.ceil(col); i < Math.min(n - 1, cab); i++) { const k = (i - col) / (cab - col); c.strokeStyle = color(mezcla(1, .1, e), (1 - u * .8) * (.25 + .75 * k)); c.lineWidth = Math.max(.8, S * .13 * k * (1 - e * .75)); c.beginPath(); c.moveTo(...px(...E.hilo[i])); c.lineTo(...px(...E.hilo[i + 1])); c.stroke(); } } // la marea la estira en un hilo que se enfría al entrar
    }
    if (E.nudo && E.nudo.t < .4) { const u = (E.nudo.t += dt) / .4, [x, y] = px(E.nudo.x, E.nudo.y); if (u < 1) { c.strokeStyle = color(.75, (1 - u) ** 2); c.lineWidth = 3 * (1 - u) + .5; c.beginPath(); c.arc(x, y, S * (.2 + .75 * (1 - (1 - u) ** 3)), 0, 7); c.stroke(); } }
    if (E.fase === 'inicio') {
      const [x, y] = px(K.ESTRELLA.x, K.ESTRELLA.y), j = jalon();
      if (j || E.tecla) honda(c, E.tiro, 1);
      else if (!E.tocado) { let f = .5; if (!q0) { const m = (t / 1000) % 2.8; f = m < 1.3 ? .62 * (1 - (1 - m / 1.3) ** 3) : m < 1.95 ? .62 : 0; } if (f > .02) honda(c, { angulo: 38, fuerza: f }, .85, true); }
      estrella(c, x, y, q0 ? 0 : Math.sin(t * .004) * 1.4, 1, 1.12);
    } else if (E.latigo < .12) { E.latigo += dt; honda(c, { ...E.tiro, fuerza: E.tiro.fuerza * (1 - E.latigo / .12) }, 1 - E.latigo / .12); }
  }

  /* ---------- reloj ---------- */
  const hoyo = Agujero.crear($('#hoyo')); let sucio = true, raf = 0, ult = 0, visible = true, hoyoClave = '';
  function cuadro(t) {
    raf = 0; const dt = ult ? tope((t - ult) / 1000, 0, .05) : 0; ult = t; sucio = false;
    if (E.fase === 'jugando') avanza(dt); else if (E.fase === 'fin' && (E.tFin += dt) >= FIN) E.fase = 'inicio';
    const meta = E.fase === 'jugando' || jalon() || E.tecla ? .42 : E.tiros ? .5 : .85; brillo = quieto() ? (E.tiros ? .5 : .85) : brillo + (meta - brillo) * Math.min(1, dt * 5); destello = quieto() ? 0 : destello * Math.pow(.02, dt);
    const clave = quieto() || !hoyo.vivo ? [W, H, claro(), quieto() ? brillo : 0].join() : ''; // quieto: solo se vuelve a pintar si cambió algo
    if (!clave || clave !== hoyoClave) hoyo.pinta({ x: X, y: Y, r: S, t, claro: claro(), destello, brillo, quieto: quieto(), W, H, dpr: D }); hoyoClave = clave;
    vivo(t, dt);
    if (!quieto() || E.fase !== 'inicio' || sucio) despierta(); else ult = 0;
  }
  function despierta() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); }
  function pausa() { if (visible && !document.hidden) { ult = 0; despierta(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  document.addEventListener('visibilitychange', pausa); new IntersectionObserver(v => { visible = v.at(-1).isIntersecting; pausa(); }).observe(escena);

  const cambia = o => { const antes = claro(); pone(o); if (antes !== claro()) { repinta(); if (E.nudo) nudo(); } textos(); hoyoClave = ''; despierta(); };
  addEventListener('message', e => { if (e.data && typeof e.data === 'object') cambia(e.data); }); mq.addEventListener('change', () => cambia({ motion: q.get('motion') }));
  addEventListener('resize', () => { if (escena.clientWidth !== W || escena.clientHeight !== H) { mide(); if (E.nudo) nudo(); hoyoClave = ''; despierta(); } });

  window.Juego = { estado() { const b = escena.getBoundingClientRect(), [x, y] = px(K.ESTRELLA.x, K.ESTRELLA.y); return { fase: E.fase, puntos: puntos(), record: recordPuntos(), estrella: { x: b.left + x, y: b.top + y }, vueltas: Math.round(E.vueltas * 1000) / 1000, impulso: E.fase === 'jugando' ? E.s.impulso : true, tiro: { ...E.tiro } }; } };
  mide(); textos(); despierta();
})();
