/* La vista: entrada, dibujo y marcador. Lo que pasa en el vuelo lo decide reglas.js. */
(() => {
  const R = Reglas, K = R.K, B = K.BORDE, { T, num, frase } = Textos, $ = s => document.querySelector(s), root = document.documentElement, q = new URLSearchParams(location.search);
  const CLAVE = 'jj-juego-vuelta', FIN = .52, CADA = 2, TAU = Math.PI * 2;
  const tope = (v, a, b) => Math.max(a, Math.min(b, v)), mezcla = (a, b, u) => a + (b - a) * u;
  const escena = $('#escena'), tablero = $('#tablero'), cFondo = $('#fondo'), cRed = $('#red'), cFant = $('#fantasma'), cVivo = $('#vivo');
  const LOW = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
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
  const E = { fase: 'inicio', tiro: { angulo: 38, fuerza: .3 }, s: null, pts: [], vueltas: 0, record: null, ultimo: null, tFin: 0, acum: 0, dedo: null, tecla: false, tocado: false, tiros: 0, modo: 'mouse', trago: null, fuga: null, nace: 9 };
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
    if (alto) { const arriba = 152; S = Math.min((W - 12) / (2 * B), (H - arriba - 40) / (2 * B)); X = W / 2; Y = arriba + B * S + Math.max(0, H - arriba - 40 - 2 * B * S) * .4; /* más cerca del pulgar */ }
    else { S = (H - 24) / (2 * B); X = Math.max(W / 2, Math.min(W * .62, W - B * S - 14)); Y = H / 2; }
    TIRON = tope(S * 2.9, 120, 180); TMIN = TIRON * .36;
    const izq = alto ? 0 : Math.max(0, X - B * S), sup = alto ? Y - B * S : 0;
    tablero.style.cssText = `left:${izq}px;top:${sup}px;width:${W - izq}px;height:${H - sup}px`;
    for (const c of [cFondo, cRed, cFant, cTrazo, cViejo, cVivo]) { c.width = W * D; c.height = H * D; c.style.width = W + 'px'; c.style.height = H + 'px'; c.getContext('2d').setTransform(D, 0, 0, D, 0, 0); }
    repinta();
  }
  function repinta() { fondo(); red(); if (!quieto()) setTimeout(chorro, 60); limpia(cFant); if (E.record && E.record.pts !== E.pts) trazo(cFant, E.record.pts); limpia(cTrazo); trazo(cTrazo, E.pts); limpia(cViejo); sucio = true; }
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
  }
  /* la red va en su propia capa. T: lo que se acaba de tragar; una ola sale del agujero y la empuja al pasar */
  function red(T) {
    const c = limpia(cRed), L = claro(), paso = Math.max(1, S / 48), ola = T ? T.t * 13 : 0, fz = T ? .5 * T.f * Math.exp(-T.t * .9) : 0;
    const mov = (x, y) => { if (!T) return [X + x * S, Y + y * S, 0]; const d = Math.hypot(x, y) || 1, e = d - ola, k = Math.exp(-e * e / 2.6), m = fz * k * Math.sin(e * 1.9 + 1.2); return [X + x * S * (1 + m / d), Y + y * S * (1 + m / d), k * T.f * Math.exp(-T.t * 1.1)]; };
    c.lineWidth = .9; RED.forEach(p => p[3] = mov(p[0], p[1]));
    // lo que la ola no toca va junto, un trazo por nivel de luz; solo lo encendido se pinta aparte
    const gH = [[], [], [], []], gN = [[], [], [], []], vivos = [];
    for (const h of HILOS) { const [a, b] = h, z = Math.min(a[2], b[2]), k = (a[3][2] + b[3][2]) / 2; if (k > .04) { c.strokeStyle = color(.35 + k * .5, .2 * z + k * .7); c.beginPath(); c.moveTo(a[3][0], a[3][1]); c.lineTo(b[3][0], b[3][1]); c.stroke(); } else gH[z * 3.99 | 0].push(h); }
    gH.forEach((g, i) => { if (!g.length) return; const z = (i + .5) / 4; c.strokeStyle = L ? `rgba(38,30,62,${.2 * z})` : `rgba(226,120,120,${.2 * z})`; c.beginPath(); for (const [a, b] of g) { c.moveTo(a[3][0], a[3][1]); c.lineTo(b[3][0], b[3][1]); } c.stroke(); });
    c.fillStyle = L ? 'rgba(184,20,28,.08)' : 'rgba(255,74,82,.1)'; c.beginPath(); for (const n of RED) { const [, , z, [a, b, k]] = n; if (k > .1) { vivos.push(n); continue; } gN[z * 3.99 | 0].push(n); if (z > .85) { c.moveTo(a + 7 * paso, b); c.arc(a, b, 7 * paso, 0, 7); } } c.fill();
    gN.forEach((g, i) => { const z = (i + .5) / 4, r = (.5 + z * 1.2) * Math.min(1.2, paso); c.fillStyle = L ? `rgba(23,25,28,${.25 + .4 * z})` : `rgba(243,240,236,${.2 + .5 * z})`; c.beginPath(); for (const [, , , [a, b]] of g) { c.moveTo(a + r, b); c.arc(a, b, r, 0, 7); } c.fill(); });
    for (const [, , z, [a, b, k]] of vivos) { if (z > .85 || k > .3) { c.fillStyle = L ? `rgba(184,20,28,${.08 + k * .2})` : `rgba(255,74,82,${.1 + k * .2})`; c.beginPath(); c.arc(a, b, 7 * paso * (1 + k * .5), 0, 7); c.fill(); } c.fillStyle = color(.6 + k * .4); c.beginPath(); c.arc(a, b, (.5 + z * 1.2 + k * 1.4) * Math.min(1.2, paso), 0, 7); c.fill(); }
    const kb = T ? Math.exp(-((B - ola) ** 2) / 2.6) * T.f : 0, db = T ? fz * kb * Math.sin((B - ola) * 1.9 + 1.2) : 0; c.strokeStyle = kb > .04 ? color(.45, .17 + kb * .5) : L ? 'rgba(110,18,56,.2)' : 'rgba(255,148,120,.17)'; c.lineWidth = 1 + kb * 1.4; c.beginPath(); c.arc(X, Y, (B + db) * S, 0, 7); c.stroke(); // el borde: más allá se escapa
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
    E.pts = [punto(E.s)]; E.dib = 1; E.nudo = null; E.pulso = null; E.marcas = [0]; suma(26, E.s.x, E.s.y, -E.s.vx * .35, -E.s.vy * .35, 3.2, .7); $('#aviso').textContent = ''; textos(); despierta();
  }
  function empuja() {
    if (E.fase !== 'jugando' || !R.empujar(E.s)) return;
    E.nudo = { x: E.s.x, y: E.s.y, t: 0 }; destello = Math.max(destello, .3); suma(LOW ? 40 : 64, E.s.x, E.s.y, E.s.vx * .3, E.s.vy * .3, 5.5, 1.3); E.pts.push(punto(E.s)); nudo(); if (E.tiros < 9) textos();
  }
  function nudo() { // donde empujaste queda una estrella de la red encendida en el dibujo
    const c = cTrazo.getContext('2d'), [x, y] = px(E.nudo.x, E.nudo.y), r = Math.max(2.6, S * .06); c.globalCompositeOperation = 'source-over';
    c.fillStyle = claro() ? 'rgba(184,20,28,.16)' : 'rgba(255,212,148,.2)'; c.beginPath(); c.arc(x, y, r * 3.2, 0, 7); c.fill(); c.fillStyle = claro() ? '#17191C' : '#FFF7ED'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  function termina() {
    const s = E.s, p = puntos(), antes = recordPuntos(), t = { ...E.tiro, nImpulso: s.nImpulso };
    E.ultimo = { puntos: p, fin: s.fin, fuerza: t.fuerza, impulso: s.impulso, antes, sin: s.impulso ? p : R.puntos(R.vueltas(R.tirar(E.tiro))) };
    if (p > antes) { E.record = { ...t, puntos: p, pts: E.pts }; limpia(cFant); try { localStorage.setItem(CLAVE, JSON.stringify(t)); } catch (e) { /* sigue en memoria */ } }
    if (s.fin === 'cae' && !quieto()) { // lo que falta de la caída, ya sin reglas: un hilo que se enrolla en el anillo del agujero
      const a = Math.atan2(s.y, s.x), g = Math.sign(s.giro) || 1, hilo = E.pts.slice(-26).map(v => [v[0], v[1]]);
      for (let i = 1; i <= 64; i++) { const r = 1.035 - .05 * i / 64; hilo.push([Math.cos(a + g * i * .125) * r, Math.sin(a + g * i * .125) * r]); }
      E.trago = { t: 0, a, g, hilo, pts: E.pts, v: E.vueltas, f: .5 + .5 * Math.min(1, E.vueltas / 5) }; destello = 1; // mientras más vueltas dio, más fuerte
      const n = LOW ? 110 : 200; for (let i = 0; i < n; i++) { const b = a + (Math.random() - .5) * 1.5, r = 1.15 + Math.random() * .5, v = 9 + Math.random() * 6.5, d = b + g * (1.57 - Math.random() * .75); suma(1, Math.cos(b) * r, Math.sin(b) * r, Math.cos(d) * v, Math.sin(d) * v, .8, 1.7); } // lo que alcanza a salir despedido
    } else if (s.fin === 'escapa') { E.fuga = { t: 0, a: Math.atan2(s.y, s.x) }; suma(30, s.x * .985, s.y * .985, s.vx * .5, s.vy * .5, 3.5, .9); }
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
  let destello = 0, brillo = .85;
  const halos = {}; function halo(c, x, y, r, col, a) { // brillo suave ya pintado: copiarlo cuesta mucho menos que hacer un degradado por cuadro
    let h = halos[col]; if (!h) { h = halos[col] = document.createElement('canvas'); h.width = h.height = 128; const g = h.getContext('2d'), d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, `rgba(${col},1)`); d.addColorStop(.22, `rgba(${col},.42)`); d.addColorStop(.55, `rgba(${col},.1)`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }
    c.globalAlpha = tope(a, 0, 1); c.drawImage(h, x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1;
  }

  function chorro() { // un chorro ya pintado: núcleo blanco, bordes que se abren y se pierden
    const n = claro() ? 'chorroC' : 'chorroO'; if (halos[n]) return halos[n]; const h = halos[n] = document.createElement('canvas'), w = 96, a = 200; h.width = w; h.height = a; const g = h.getContext('2d'), im = g.createImageData(w, a), T = (claro() ? TINTA : LUZ).map(v => v.split(',').map(Number));
    for (let y = 0; y < a; y++) for (let x = 0; x < w; x++) { const v = 1 - y / a, d = Math.abs(x + .5 - w / 2) / (w / 2), an = .05 + .3 * v ** .8, e = Math.exp(-(d * d) / (an * an)), nu = Math.exp(-(d * d) / (an * an * .05)), k = (.42 * e + .58 * nu) * (1 - v) ** 1.25 * Math.min(1, v * 14), q1 = T[tope((.3 + .7 * nu * (1 - v * .6) + .25 * e * (1 - v)) * 63 | 0, 0, 63)], o = (y * w + x) * 4; im.data[o] = q1[0]; im.data[o + 1] = q1[1]; im.data[o + 2] = q1[2]; im.data[o + 3] = 255 * Math.min(1, k * 1.25); }
    g.putImageData(im, 0, 0); return h;
  }

  /* polvo: sigue la misma gravedad que la estrella, así que lo que ella suelta también orbita y cae */
  const polvo = [], TOPE = LOW ? 260 : 560; let gasto = 0; // gasto: ms de trabajo por cuadro, en promedio
  function suma(n, x, y, vx, vy, des, vida) { if (quieto()) return; for (const m = gasto > 8 ? TOPE * .35 : TOPE; n > 0 && polvo.length < m; n--) { const a = Math.random() * TAU, m = Math.random() * des; polvo.push({ x, y, vx: vx + Math.cos(a) * m, vy: vy + Math.sin(a) * m, t: 0, d: vida * (.45 + Math.random() * .75) }); } }
  function mueve(dt) {
    const h = dt / 2; for (let i = polvo.length - 1; i >= 0; i--) {
      const p = polvo[i]; p.t += dt; let r = 9;
      for (let j = 0; j < 2; j++) { const r2 = p.x * p.x + p.y * p.y; r = Math.sqrt(r2); const g = K.GM * ((1 - K.PRECESION) / r + K.PRECESION / 4) / r2, k = 1 - .5 * h; p.vx = (p.vx - p.x * g * h) * k; p.vy = (p.vy - p.y * g * h) * k; p.x += p.vx * h; p.y += p.vy * h; }
      if (r < 1.06 || p.t >= p.d) { if (r < 1.06) destello = Math.min(1, destello + .012); polvo[i] = polvo.at(-1); polvo.pop(); }
    }
  }
  function pintaPolvo(c) { // un solo trazo por color y edad, no uno por mota
    if (!polvo.length) return; const L = claro(), cajas = {}; for (const p of polvo) { const u = calor(Math.hypot(p.x, p.y)) * 3.99 | 0, e = Math.min(2, (1 - p.t / p.d) * 3 | 0); (cajas[u * 3 + e] ||= []).push(p); }
    c.lineCap = 'round'; c.globalCompositeOperation = L ? 'source-over' : 'lighter';
    for (const k in cajas) { const u = k / 3 | 0, e = k % 3; c.strokeStyle = color(.4 + u * .2, [.28, .6, .95][e]); c.lineWidth = Math.max(.7, S * .015) * (.7 + e * .4); c.beginPath(); for (const p of cajas[k]) { const x = X + p.x * S, y = Y + p.y * S; c.moveTo(x, y); const l = Math.min(.034, p.t + .004); c.lineTo(x - p.vx * S * l - .3, y - p.vy * S * l); } c.stroke(); }
  }

  /* la estrella: resplandor, corona de llamas, destello de telescopio y núcleo. Con velocidad las llamas se le van hacia atrás */
  function estrella(c, x, y, { tam = 1, giro = 0, v = 0, largo = 1, luz = 0, t = 0, carga = 0, al = 1 } = {}) {
    if (tam <= .02) return; const L = claro(), r = Math.max(4.6, S * .088) * tam, tt = quieto() ? 0 : t, late = quieto() ? 0 : .5 + .5 * Math.sin(t * .004); c.save(); c.translate(x, y); c.globalCompositeOperation = L ? 'source-over' : 'lighter';
    halo(c, 0, 0, r * (11 + 3 * luz + late), L ? '216,27,36' : '255,72,30', (L ? .3 : .5) * (1 + luz * .7) * al); halo(c, 0, 0, r * 5.2, L ? '184,20,28' : '255,176,96', (L ? .5 : .85) * al); c.globalAlpha = al;
    const N = 20; c.beginPath(); for (let i = 0; i < N; i++) { const a = i / N * TAU + tt * .00022, n = .5 + .5 * Math.sin(tt * .0061 + i * 2.4) * Math.sin(tt * .0037 + i * 1.7), at = Math.max(0, -Math.cos(a - giro)), l = r * (1.45 + 1.25 * n + luz * .9 + at * at * v * .3), w = .13; c.moveTo(Math.cos(a - w) * r * .9, Math.sin(a - w) * r * .9); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.lineTo(Math.cos(a + w) * r * .9, Math.sin(a + w) * r * .9); }
    const g = c.createRadialGradient(0, 0, r * .8, 0, 0, r * (3 + v * .2)); if (L) { g.addColorStop(0, '#B8141C'); g.addColorStop(.35, 'rgba(216,27,36,.75)'); g.addColorStop(1, 'rgba(235,86,56,0)'); } else { g.addColorStop(0, '#FFE3B5'); g.addColorStop(.35, 'rgba(255,117,41,.85)'); g.addColorStop(1, 'rgba(235,31,26,0)'); } c.fillStyle = g; c.fill();
    const e = r * (6.4 + 1.6 * late + 3 * luz), f = c.createRadialGradient(0, 0, 0, 0, 0, e); f.addColorStop(0, L ? 'rgba(184,20,28,.7)' : 'rgba(255,240,220,.95)'); f.addColorStop(.4, L ? 'rgba(184,20,28,.22)' : 'rgba(255,170,100,.32)'); f.addColorStop(1, 'rgba(255,90,40,0)'); c.fillStyle = f; c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, m = r * .17, k = i % 2 ? 1 : .72; c.moveTo(Math.sin(a) * m, -Math.cos(a) * m); c.lineTo(Math.cos(a) * e * k, Math.sin(a) * e * k); c.lineTo(-Math.sin(a) * m, Math.cos(a) * m); } c.fill();
    c.rotate(giro); c.scale(largo, 1 / Math.sqrt(largo)); const n = c.createRadialGradient(-r * .2, -r * .2, 0, 0, 0, r * 1.12); if (L) { n.addColorStop(0, '#4A1420'); n.addColorStop(.7, '#17191C'); n.addColorStop(1, '#6E1238'); } else { n.addColorStop(0, '#FFFFFF'); n.addColorStop(.6, '#FFF1D8'); n.addColorStop(1, '#FFB25E'); } c.globalCompositeOperation = 'source-over'; c.fillStyle = n; c.beginPath(); c.arc(0, 0, r * 1.08, 0, 7); c.fill(); c.restore();
    if (carga) { const R0 = r * 3.1; c.globalCompositeOperation = L ? 'source-over' : 'lighter'; c.lineCap = 'round'; c.lineWidth = Math.max(1.6, S * .03); c.strokeStyle = L ? 'rgba(184,20,28,.22)' : 'rgba(255,212,148,.22)'; c.beginPath(); c.arc(x, y, R0, 0, 7); c.stroke(); c.strokeStyle = L ? '#B8141C' : '#FFD494'; c.beginPath(); c.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + TAU * carga); c.stroke(); } // el empujón que te queda, y cuánto se ha cargado
  }
  function cola(c) { // cola de cometa: el último medio segundo del camino, todavía caliente
    const L = claro(), n = E.pts.length, m = Math.min(84, n - 1), r = Math.max(4.6, S * .088); if (m < 2) return; c.globalCompositeOperation = L ? 'source-over' : 'lighter'; c.lineCap = 'butt';
    for (let i = n - m; i < n; i += 2) { const k = (i - n + m) / m, a = E.pts[Math.max(0, i - 2)], b = E.pts[i], [x0, y0] = px(a[0], a[1]), [x1, y1] = px(b[0], b[1]); for (const [w, o, q1] of L ? [[3.4, .16, .7], [1.4, .85, .9]] : [[5, .1, .4], [2.4, .26, .65], [1, .85, 1]]) { c.lineWidth = r * w * (.15 + .85 * k); c.strokeStyle = color(q1 * (.55 + .45 * k), o * k * k); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } }
  }

  /* cuando se la traga: destello detrás de la sombra, hilo que se enrolla, chorros por los polos y el dibujo entero que se enciende hacia atrás */
  const DURA_TRAGO = 2.4, PASO = LOW ? 4 : 3;
  function tragada(c, T) {
    const L = claro(), t = T.t, f = T.f, luz = L ? 'source-over' : 'lighter'; c.globalCompositeOperation = luz; c.lineJoin = 'round';
    if (t < 1.15 && T.pts === E.pts) { const n = T.pts.length, cab = n * (1 - (t / 1.05) ** .8), V = Math.max(60, n * .16), i0 = Math.max(2, cab | 0), i1 = Math.min(n, cab + V | 0); c.lineCap = 'butt'; for (let i = i0; i < i1; i += PASO) { const k = 1 - (i - cab) / V, a = T.pts[Math.max(0, i - PASO)], b = T.pts[i], [x0, y0] = px(a[0], a[1]), [x1, y1] = px(b[0], b[1]); for (const [w, o] of [[.36, .16], [.12, .8]]) { c.lineWidth = Math.max(1.5, S * w) * (.4 + .6 * k); c.strokeStyle = color(.55 + .45 * k, o * k * f); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } } }
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.moveTo(X + S * .985, Y); c.arc(X, Y, S * .985, 0, TAU); c.clip('evenodd'); // la sombra sigue negra: la luz sale por detrás
    const d = Math.exp(-t * 4.2); if (d > .02) { halo(c, X, Y, S * (3 + 5 * (1 - d)), L ? '216,27,36' : '255,96,40', d * f * (L ? .55 : .9)); halo(c, X, Y, S * (1.7 + 1.5 * (1 - d)), L ? '235,86,56' : '255,226,180', d * f); }
    const j = t - .1; if (j > 0 && j < 1.5) { // chorros por los polos, con nudos de luz que suben
      const l = S * (1.8 + 5 * f) * (1 - (1 - Math.min(1, j / .5)) ** 3), al = Math.min(1, j / .07) * (1 - j / 1.5) ** 1.7 * f, ch = chorro();
      for (const s of [-1, 1]) { c.save(); c.translate(X, Y); c.rotate(s < 0 ? -.04 : Math.PI - .04); c.globalAlpha = al; c.drawImage(ch, -S * 1.5, -S * .9 - l, S * 3, l); for (let i = 0; i < 4; i++) { const k = (j * 1.3 + i * .25) % 1; halo(c, 0, -S * .9 - l * k, S * (.35 + .8 * k), L ? '184,20,28' : '255,190,120', al * (1 - k) ** 1.4 * .8); } c.restore(); } }
    c.restore(); c.globalCompositeOperation = luz;
    if (t < .95) { const u = t / .95, n = T.hilo.length, cab = Math.min(n - 1, mezcla(20, n + 20, 1 - (1 - u) ** 1.7)), col = Math.max(0, mezcla(4, n, u ** 1.35)); c.lineCap = 'round'; for (let i = Math.ceil(col); i < cab; i++) { const k = (i - col) / Math.max(1, cab - col), [x0, y0] = px(...T.hilo[i]), [x1, y1] = px(...T.hilo[i + 1]); for (const [w, o] of [[.3, .14], [.1, .95]]) { c.strokeStyle = color(1 - u * .55, o * (.2 + .8 * k) * (1 - u * u)); c.lineWidth = Math.max(1, S * w * (.35 + .65 * k) * (1 - u * .5)); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } } } // la marea la estira en un hilo
    for (const [b, o] of [[0, .5], [.09, .22]]) { const u = (t - b) / 1.15; if (u > 0 && u < 1) { c.strokeStyle = color(.75 - u * .5, o * f * (1 - u) ** 2); c.lineWidth = Math.max(.8, S * .09 * (1 - u)); c.beginPath(); c.arc(X, Y, S * (1 + (t - b) * 13), 0, 7); c.stroke(); } }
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
      const v = R.vueltas(s); if (Math.floor(v) > Math.floor(E.vueltas)) { E.marcas.push(E.pts.length - 1); E.pulso = { a: E.marcas.at(-2), b: E.pts.length, t: 0 }; destello = Math.max(destello, .45); $('#numero').animate([{ color: getComputedStyle(root).getPropertyValue('--brasa') }, {}], { duration: 700, easing: 'cubic-bezier(.23,1,.32,1)' }); }
      E.vueltas = v;
    }
    trazo(cTrazo, E.pts, E.dib); E.dib = E.pts.length; cuenta();
    if (!s.fin) { const r = Math.hypot(s.x, s.y), k = tope((3.4 - r) / 2.4, 0, 1); suma((90 + 200 * k) * (LOW ? .75 : 1) * dt + Math.random() | 0, s.x, s.y, s.vx * .86, s.vy * .86, 1.1 + 1.6 * k, 1.5); }
    if (s.fin) termina();
  }
  function vivo(t, dt) {
    const c = limpia(cVivo), L = claro(), luz = L ? 'source-over' : 'lighter', s = E.s, q0 = quieto();
    c.globalCompositeOperation = luz;
    if (E.pulso) { const p = E.pulso, u = (p.t += dt) / .75; if (u >= 1) E.pulso = null; else if (!q0) { c.lineJoin = c.lineCap = 'round'; for (const [g, o] of [[.3, .16], [.09, .75]]) { c.lineWidth = S * g; c.strokeStyle = L ? `rgba(216,27,36,${o * (1 - u) ** 2})` : `rgba(255,226,180,${o * (1 - u) ** 2})`; c.beginPath(); for (let i = p.a; i < p.b; i += 2) c.lineTo(...px(E.pts[i][0], E.pts[i][1])); c.stroke(); } } }
    pintaPolvo(c); c.globalCompositeOperation = luz; if (E.trago) tragada(c, E.trago);
    if (E.fase === 'jugando') {
      const r = Math.hypot(s.x, s.y), v = Math.hypot(s.vx, s.vy), [x, y] = px(s.x, s.y), giro = Math.atan2(s.vy, s.vx);
      for (const p of RED) { const d = Math.hypot(p[0] - s.x, p[1] - s.y); if (d < 1.7 && r > 1.8) { c.strokeStyle = color(.35, (1 - d / 1.7) * .6); c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(...px(p[0], p[1])); c.stroke(); } }
      if (r > B * .72) { const a = Math.atan2(s.y, s.x), k = (r / B - .72) / .28; c.strokeStyle = color(.3, k); c.lineWidth = 1 + 2.4 * k; c.lineCap = 'round'; c.beginPath(); c.arc(X, Y, B * S, a - .1 - .3 * k, a + .1 + .3 * k); c.stroke(); } // aviso: se está por escapar
      cola(c); estrella(c, x, y, { t, giro, v, tam: s.impulso ? 1.2 : 1.05, largo: 1 + v * .03 + 1.6 * tope(1.7 - r, 0, .7), luz: tope((2.6 - r) / 1.6, 0, 1) + (E.nudo ? Math.max(0, 1 - E.nudo.t * 2.4) : 0), carga: s.impulso ? R.carga(s) : 0 });
    } else if (E.fase === 'fin' && s.fin === 'escapa') { const u = E.tFin / FIN, [x, y] = px(s.x + s.vx * E.tFin, s.y + s.vy * E.tFin); estrella(c, x, y, { t, tam: 1 - .5 * u, giro: Math.atan2(s.vy, s.vx), v: 9, largo: 1.6, al: 1 - u }); }
    if (E.fuga) { const u = (E.fuga.t += dt) / .8; if (u >= 1 || q0) E.fuga = null; else { c.globalCompositeOperation = luz; c.lineCap = 'round'; const e = 1 - (1 - u) ** 3, a = E.fuga.a; for (const m of [-1, 1]) { c.strokeStyle = color(.75 - .5 * u, (1 - u) ** 1.5); c.lineWidth = 1 + 3 * (1 - u); c.beginPath(); c.arc(X, Y, B * S, a + m * 1.5 * e * .6, a + m * 1.5 * e, m < 0); c.stroke(); } } } // cruzó el borde
    if (E.nudo && E.nudo.t < .4) { const u = (E.nudo.t += dt) / .4, [x, y] = px(E.nudo.x, E.nudo.y); if (u < 1) { c.globalCompositeOperation = luz; halo(c, x, y, S * (.8 + 1.6 * u), L ? '216,27,36' : '255,190,120', (1 - u) ** 2 * .9); c.strokeStyle = color(.75, (1 - u) ** 2); c.lineWidth = 3 * (1 - u) + .5; c.beginPath(); c.arc(x, y, S * (.2 + 1.1 * (1 - (1 - u) ** 3)), 0, 7); c.stroke(); } }
    if (E.fase === 'inicio') {
      const [x, y] = px(K.ESTRELLA.x, K.ESTRELLA.y), j = jalon();
      if (j || E.tecla) honda(c, E.tiro, 1);
      else if (!E.tocado) { let f = .5; if (!q0) { const m = (t / 1000) % 2.8; f = m < 1.3 ? .62 * (1 - (1 - m / 1.3) ** 3) : m < 1.95 ? .62 : 0; } if (f > .02) honda(c, { angulo: 38, fuerza: f }, .85, true); }
      const fz = j || E.tecla ? E.tiro.fuerza : 0, na = q0 ? 1 : Math.min(1, (E.nace += dt) / .42), ap = 1 + 2.7 * (na - 1) ** 3 + 1.7 * (na - 1) ** 2; estrella(c, x, y, { t, tam: 1.15 * ap * (1 + .22 * fz), luz: fz * .8 + (1 - na) }); // nace con un golpe de luz y se enciende más mientras tiras
    } else if (E.latigo < .12) { E.latigo += dt; honda(c, { ...E.tiro, fuerza: E.tiro.fuerza * (1 - E.latigo / .12) }, 1 - E.latigo / .12); }
  }

  /* ---------- reloj ---------- */
  const hoyo = Agujero.crear($('#hoyo')); let sucio = true, raf = 0, ult = 0, visible = true, hoyoClave = '';
  function cuadro(t) {
    raf = 0; const ini = performance.now(), dt = ult ? tope((t - ult) / 1000, 0, .05) : 0; ult = t; sucio = false;
    if (E.fase === 'jugando') avanza(dt); else if (E.fase === 'fin' && (E.tFin += dt) >= FIN) { E.fase = 'inicio'; E.nace = 0; }
    mueve(dt); if (E.trago) { E.trago.t += dt; if (quieto() || E.trago.t >= DURA_TRAGO) { E.trago = null; red(); } else if (E.trago.t < 1.5) red(E.trago); }
    const meta = E.fase === 'jugando' || jalon() || E.tecla ? .62 : E.tiros ? .74 : .95; brillo = quieto() ? (E.tiros ? .74 : .95) : brillo + (meta - brillo) * Math.min(1, dt * 5); destello = quieto() ? 0 : destello * Math.pow(.02, dt);
    const clave = quieto() || !hoyo.vivo ? [W, H, claro(), quieto() ? brillo : 0].join() : ''; // quieto: solo se vuelve a pintar si cambió algo
    const T = E.trago, tr = T && T.t, golpe = T ? 1 - .05 * T.f * Math.exp(-(((tr - .05) / .06) ** 2)) + .1 * T.f * Math.exp(-(((tr - .27) / .13) ** 2)) : 1; let falta = false; // al tragar se encoge un poco y se hincha
    if (!clave || clave !== hoyoClave) falta = !hoyo.pinta({ x: X, y: Y, r: S, t, claro: claro(), destello, brillo, quieto: quieto(), W, H, dpr: D, trago: T, golpe }); hoyoClave = falta ? '' : clave;
    vivo(t, dt); gasto = gasto * .95 + (performance.now() - ini) * .05; // si el equipo va justo, suelta menos polvo
    if (!quieto() || E.fase !== 'inicio' || sucio || falta) despierta(); else ult = 0;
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
