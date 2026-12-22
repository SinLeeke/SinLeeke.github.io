/* La vista de "Cuota al límite". Lo que pasa lo decide reglas.js; aquí se dibuja y se escucha.
   Clawd recibe rocas de luz y las tira a dos estrellas que se calientan (barato y medio) o al agujero negro (pesado), que nunca falla pero gasta cuota.
   El anillo de cada uno muestra cuánto lleva y, en claro, cuánto le sumaría la roca que Clawd tiene en las manos. */
(() => {
  const R = Reglas, { T, frase } = Textos, $ = s => document.querySelector(s), root = document.documentElement, q = new URLSearchParams(location.search), CLAVE = 'jj-juego-cuota', TAU = Math.PI * 2;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), mez = (a, b, u) => a + (b - a) * u, sale = u => 1 - (1 - u) ** 3, AG = [1, 2, 3];
  const escena = $('#escena'), cF = $('#fondo'), cV = $('#vivo'), hoyo = Agujero.crear($('#hoyo')), bot = [...document.querySelectorAll('[data-agente]')];

  /* ---------- opciones ---------- */
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const pone = o => { if (o.theme === 'dark' || o.theme === 'light') root.dataset.theme = o.theme; if (o.lang === 'es' || o.lang === 'en') root.dataset.lang = root.lang = o.lang; if ('motion' in o) { if (o.motion === 'reduce' || (o.motion !== 'normal' && mq.matches)) root.dataset.motion = 'reduce'; else delete root.dataset.motion; } };
  pone(Opciones);
  const claro = () => root.dataset.theme === 'light', quieto = () => root.dataset.motion === 'reduce', idi = () => root.dataset.lang;

  /* ---------- estado ---------- */
  let E = R.crear(+q.get('semilla') || 7), n = 0, rec = 0, recCuota = 0, vistos = 0, antes = 0, dicho = '', dichoHasta = 0, modo = matchMedia('(pointer:coarse)').matches ? 'dedo' : 'mouse';
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && g.tareas > 0) { rec = g.tareas | 0; recCuota = g.cuota | 0; } } catch (e) { /* sin almacenamiento se juega igual */ }
  let vuelos = [], polvo = [], caidas = [], luces = [], pos = new Map(), drag = null, gesto = null, susto = 0, alegria = 0, pena = 0, golpe = [0, 0, 0], niega = [0, 0, 0], cenizaDesde = [0, 0, 0], anillo = [0, 0, 100], num = 0;

  /* ---------- medidas ---------- */
  let W = 0, H = 0, D = 1, alto = false, cx = 0, xC = 0, yC = 0, k = 6, ag = [], paso = 60, uR = 3;
  function mide() {
    W = escena.clientWidth; H = escena.clientHeight; D = Math.min(devicePixelRatio || 1, 2); alto = W < 760; cx = W / 2; for (const c of [cF, cV]) { c.width = W * D; c.height = H * D; }
    const b = alto ? Math.min(W * .15, H * .074) : Math.min(W * .066, H * .105, 104); yC = H * (alto ? .355 : .44); k = alto ? (H < 700 ? 4 : lim(Math.round(W / 66), 5, 6)) : lim(Math.round(H / 118), 5, 8); uR = k * .62; paso = alto ? 60 : 92;
    ag = (alto ? [[.25, H < 700 ? .525 : .55, .92], [.75, H < 700 ? .525 : .55, 1], [.5, .825, 1.04]] : [[-1, .69, .88], [0, .69, .98], [1, .69, 1.04]]).map(([u, v, f]) => ({ x: alto ? W * u : cx + u * Math.min(W * .27, 410), y: Math.min(H * v, H - b * f - 78), r: b * f })); // en el celular van en triángulo: caben más grandes
    ag.forEach((a, i) => { const m = a.r + (alto ? 14 : 24), l = Math.max(2 * m, alto ? W * .42 : 190); bot[i].style.cssText = `left:${a.x - l / 2}px;top:${a.y - m}px;width:${l}px;height:${2 * m + 58}px`; });
    fondo();
  }

  /* ---------- colores y dibujos que se guardan hechos ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), escala = (...c) => { const p = c.map(hex); return Array.from({ length: 64 }, (_, i) => { const u = i / 63 * (p.length - 1), j = Math.min(p.length - 2, u | 0); return p[j].map((v, z) => Math.round(mez(v, p[j + 1][z], u - j))).join(','); }); };
  const CAL = { dark: escala('#3C0A12', '#8E1119', '#E8302A', '#FF8A3A', '#FFE3B5'), light: escala('#EBC9C6', '#E8958A', '#EB5638', '#D0161F', '#7A0A14') }, tinte = (u, a = 1) => `rgba(${CAL[claro() ? 'light' : 'dark'][lim(u * 63 | 0, 0, 63)]},${a})`;
  const halos = {}; function halo(x, px, py, r, col, a) { let c = halos[col]; if (!c) { c = halos[col] = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, `rgba(${col},1)`); d.addColorStop(.3, `rgba(${col},.38)`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(0, 0, 128, 128); } x.globalAlpha = lim(a, 0, 1); x.drawImage(c, px - r, py - r, 2 * r, 2 * r); x.globalAlpha = 1; }
  const ROCA = [0, 4.2, 6.6, 9.6], hechas = {};
  function roca(peso, id) { // roca en pixeles: borde irregular, cráteres y luz desde arriba a la izquierda
    const L = claro(), c0 = `${peso}-${id % 5}-${L}`; if (hechas[c0]) return hechas[c0]; const r = ROCA[peso], m = Math.ceil(r + 2), c = hechas[c0] = document.createElement('canvas'), z = R.crearRng(91 + peso * 17 + id % 5 * 7), f = [z(), z(), z()].map(v => v * TAU), cr = Array.from({ length: peso + 1 }, () => [(z() - .5) * r * 1.2, (z() - .5) * r * 1.2, r * (.16 + z() * .16)]);
    c.width = c.height = 2 * m; const x = c.getContext('2d'), P = L ? ['#FF8D5C', '#E8352A', '#B8141C', '#74101C', '#2A0A12'] : ['#FFF3DC', '#FFC87A', '#FF7529', '#B82318', '#3E0A10'];
    for (let j = 0; j < 2 * m; j++) for (let i = 0; i < 2 * m; i++) { const u = i + .5 - m, v = j + .5 - m, a = Math.atan2(v, u), d = Math.hypot(u, v), b = r * (1 + .09 * Math.sin(3 * a + f[0]) + .06 * Math.sin(5 * a + f[1]) + .04 * Math.sin(8 * a + f[2])); if (d > b) continue; let t = 1.5 + (u + v) / b * 1.15 + ((i + j) & 1 ? .16 : -.16); if (d > b - 1) t = Math.max(t, 2.8); cr.forEach(q => { const e = Math.hypot(u - q[0], v - q[1]); if (e < q[2]) t += .95; else if (e < q[2] + 1 && u + v > q[0] + q[1]) t -= .8; }); x.fillStyle = P[lim(Math.round(t), 0, 4)]; x.fillRect(i, j, 1, 1); }
    return c;
  }
  function pinta(x, peso, id, px, py, giro, esc = 1, al = 1) { const c = roca(peso, id), s = uR * esc, L = claro(); halo(x, px, py, ROCA[peso] * s * 2.1, L ? '216,27,36' : '255,117,41', (L ? .2 : .42) * al); x.save(); x.globalAlpha = al; x.translate(px, py); x.rotate(quieto() ? 0 : Math.round(giro * 8) / 8); x.imageSmoothingEnabled = false; x.scale(s, s); x.drawImage(c, -c.width / 2, -c.height / 2); x.restore(); }

  /* ---------- fondo: la red de estrellas del sitio, quieta ---------- */
  function fondo() {
    const x = cF.getContext('2d'), L = claro(), z = R.crearRng(5); x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = L ? '#F6F2F1' : '#0A0708'; x.fillRect(0, 0, W, H); const luz = (a, b, r, c0, c1) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(${c0})`); g.addColorStop(1, `rgba(${c1})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }, M = Math.max(W, H), h = ag[2];
    if (L) { luz(W * .08, H * .16, M * .5, '240,170,170,.34', '240,170,170,0'); luz(h.x, h.y, M * .42, '226,120,120,.3', '226,120,120,0'); luz(W * .42, H * .98, M * .45, '196,176,214,.3', '196,176,214,0'); } else { luz(W * .04, H * .06, M * .5, '58,4,44,.62', '30,2,20,0'); luz(h.x, h.y, M * .46, '150,30,14,.36', '60,4,10,0'); luz(ag[0].x, H, M * .36, '70,8,14,.4', '60,4,10,0'); }
    const e = []; for (let i = 0; i < 700 && e.length < W * H / 13000; i++) { const p = [z() * W, z() * H, .3 + z() * .7]; if (e.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > 46)) e.push(p); }
    x.lineWidth = .9; e.forEach((a, i) => e.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 104) { x.strokeStyle = L ? `rgba(38,30,62,${.17 * Math.min(a[2], b[2])})` : `rgba(226,120,120,${.17 * Math.min(a[2], b[2])})`; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } }));
    e.forEach(([a, b, c]) => { x.fillStyle = L ? `rgba(23,25,28,${.2 + .35 * c})` : `rgba(243,240,236,${.16 + .5 * c})`; x.beginPath(); x.arc(a, b, .5 + c * 1.1, 0, 7); x.fill(); });
    const g = x.createLinearGradient(0, 0, cx, 0); g.addColorStop(0, L ? 'rgba(184,20,28,0)' : 'rgba(255,117,41,0)'); g.addColorStop(1, L ? 'rgba(184,20,28,.75)' : 'rgba(255,148,90,.8)'); x.strokeStyle = g; x.lineWidth = 2; x.beginPath(); x.moveTo(0, yC + 1); x.lineTo(cx + k * 8, yC + 1); x.stroke();
  }

  /* ---------- los tres que reciben ---------- */
  function medidor(x, a, i, t) { // lo que lleva y, en claro, lo que sumaría la roca de ahora
    const L = claro(), r = a.r + (alto ? 9 : 14), g = alto ? 5 : 7, c = E.cruce, p = c && E.fase !== 'fin' ? R.predecir(E, i + 1, c.peso) : null, v = anillo[i] / 100, arco = (u0, u1, col, w = g) => { if (u1 - u0 < .004) return; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(a.x, a.y, r, -Math.PI / 2 + u0 * TAU, -Math.PI / 2 + u1 * TAU); x.stroke(); }, late = quieto() ? .7 : .5 + .3 * Math.sin(t / 130);
    x.lineCap = 'butt'; arco(0, 1, L ? 'rgba(110,18,56,.16)' : 'rgba(255,200,180,.14)'); const f = E.agentes[i].fuera; if (f > 0) { arco(0, 1 - f / R.TIEMPO_FUERA, L ? '#8E797D' : '#85686F'); return; }
    if (i === 2) { const d = p ? p.costoCuota / 100 : 0; arco(0, Math.max(0, v - (p && p.puede ? d : 0)), L ? '#B8141C' : '#FFD494'); if (p && p.puede) arco(Math.max(0, v - d), v, L ? `rgba(184,20,28,${late * .7})` : `rgba(255,212,148,${late * .7})`); return; }
    arco(0, v, tinte(.45 + v * .5)); if (!p || !p.deltaCalor) return; const s = p.deltaCalor / 100;
    if (p.recalienta) { x.setLineDash([g * 1.4, g]); arco(v, 1, L ? `rgba(208,22,31,${late + .15})` : `rgba(255,74,82,${late + .15})`); x.setLineDash([]); } else arco(v, v + s, L ? `rgba(184,20,28,${late * .55})` : `rgba(255,212,148,${late * .6})`);
  }
  /* la superficie de un sol: granos de gas pintados una vez por nivel de calor */
  const LADO = 176, grano = (() => { const z = R.crearRng(77), N = 32, v = Float32Array.from({ length: N * N }, z), n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w), q = (p, o) => v[((o % N) + N) % N * N + ((p % N) + N) % N]; return mez(mez(q(i, j), q(i + 1, j), a), mez(q(i, j + 1), q(i + 1, j + 1), a), b); }, m = new Float32Array(LADO * LADO); for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) { const X = i / LADO * 7, Y = j / LADO * 7, dx = n(X * .8 + 9, Y * .8), dy = n(X * .8, Y * .8 + 5); m[j * LADO + i] = .5 * n(X + dx * 2.2, Y + dy * 2.2) + .3 * n(X * 2.3 + dy * 2, Y * 2.3 + 3) + .2 * n(X * 5 + 2, Y * 5 + dx * 3); } return m; })();
  const soles = {}; function sol(u) {
    const L = claro(), q0 = Math.round(u * 9), n = q0 + (L ? 'c' : 'o'); if (soles[n]) return soles[n]; const c = soles[n] = document.createElement('canvas'), T = CAL[L ? 'light' : 'dark'].map(v => v.split(',').map(Number)); c.width = c.height = LADO; const x = c.getContext('2d'), im = x.createImageData(LADO, LADO), h = LADO / 2, w = q0 / 9;
    for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) { const d = Math.hypot(i + .5 - h, j + .5 - h) / (h - 1), o = (j * LADO + i) * 4; if (d > 1) continue; const g = grano[j * LADO + i] - .5, b = Math.sqrt(1 - d * d), v = L ? .24 + w * .5 + g * 1.05 + (1 - b) * .3 : .2 + w * .5 + g * 1.15 + b * .22 - (1 - b) * .16, t = T[lim(v * 63 | 0, 0, 63)]; im.data[o] = t[0]; im.data[o + 1] = t[1]; im.data[o + 2] = t[2]; im.data[o + 3] = 255 * lim((1 - d) * h / 1.2, 0, 1); }
    x.putImageData(im, 0, 0); return c;
  }
  function estrella(x, a, i, t) {
    const L = claro(), A = E.agentes[i], s = niega[i] > 0 && !quieto() ? Math.sin(niega[i] * 40) * 5 * niega[i] : 0, X = a.x + s, u = lim(anillo[i] / 100, 0, 1), r = a.r * (1 + golpe[i] * .1), f = A.fuera > 0;
    if (f) { // ceniza: apagada, con grietas que se van cerrando
      const g = x.createRadialGradient(X - r * .3, a.y - r * .35, r * .1, X, a.y, r); g.addColorStop(0, L ? '#C9BCBF' : '#4A3E42'); g.addColorStop(1, L ? '#9C8C90' : '#1E1719'); x.fillStyle = g; x.beginPath(); x.arc(X, a.y, r, 0, 7); x.fill(); const z = R.crearRng(31 + i); x.lineCap = 'round';
      for (let j = 0; j < 7; j++) { let b = z() * TAU, d = r * .12, m = X + Math.cos(b) * d, n0 = a.y + Math.sin(b) * d; x.strokeStyle = L ? `rgba(208,22,31,${.25 + .6 * A.fuera / 3})` : `rgba(255,90,40,${.2 + .7 * A.fuera / 3})`; x.lineWidth = Math.max(1.2, r * .045); x.beginPath(); x.moveTo(m, n0); for (let e = 0; e < 4; e++) { b += (z() - .5) * 1.1; m += Math.cos(b) * r * .2; n0 += Math.sin(b) * r * .2; if (Math.hypot(m - X, n0 - a.y) > r * .94) break; x.lineTo(m, n0); } x.stroke(); } return;
    }
    halo(x, X, a.y, r * (1.9 + u * 1.3 + golpe[i] * .7), L ? '216,27,36' : u > .6 ? '255,150,70' : '235,48,36', (L ? .2 : .4) + u * (L ? .3 : .5) + golpe[i] * .35);
    const N = 30, tt = quieto() ? 0 : t; x.beginPath(); for (let j = 0; j < N; j++) { const b = j / N * TAU + i + tt * .00006, n = .5 + .5 * Math.sin(tt * .0023 + j * 2.4 + i) * Math.sin(tt * .0014 + j * 1.3), l = r * (1.05 + (.09 + u * .34 + golpe[i] * .2) * n), w = .1; x.moveTo(X + Math.cos(b - w) * r * .96, a.y + Math.sin(b - w) * r * .96); x.quadraticCurveTo(X + Math.cos(b - w * .2) * r * 1.03, a.y + Math.sin(b - w * .2) * r * 1.03, X + Math.cos(b + .06) * l, a.y + Math.sin(b + .06) * l); x.quadraticCurveTo(X + Math.cos(b + w * .4) * r * 1.03, a.y + Math.sin(b + w * .4) * r * 1.03, X + Math.cos(b + w) * r * .96, a.y + Math.sin(b + w) * r * .96); } // llamas
    const g = x.createRadialGradient(X, a.y, r * .95, X, a.y, r * (1.2 + u * .25)); g.addColorStop(0, tinte(L ? .5 + u * .3 : .5 + u * .4, .95)); g.addColorStop(1, tinte(L ? .45 : .35 + u * .2, 0)); x.fillStyle = g; x.fill();
    x.save(); x.translate(X, a.y); x.rotate(tt * .00004 * (i ? -1 : 1) + i * 2); x.drawImage(sol(u), -r, -r, 2 * r, 2 * r); x.restore();
    x.strokeStyle = tinte(L ? .75 : .7 + u * .3, .35 + u * .5); x.lineWidth = Math.max(1, r * .035); x.beginPath(); x.arc(X, a.y, r * .985, 0, 7); x.stroke();
  }
  let trago = null; // el agujero de la portada, en chico: el disco se apaga a medida que se gasta la cuota
  function agujero(a, t, dt) {
    const v = anillo[2] / 100, s = niega[2] > 0 && !quieto() ? Math.sin(niega[2] * 40) * 5 * niega[2] : 0; if (trago && (trago.t += dt) > 2.4) trago = null;
    return hoyo.pinta({ x: a.x + s, y: a.y, r: a.r * .43, t, claro: claro(), destello: golpe[2] * .6, brillo: .22 + .72 * v, quieto: quieto(), W, H, dpr: D, trago });
  }

  /* ---------- Clawd ---------- */
  function clawd(x, t) {
    const q0 = quieto(), fin = E.fase === 'fin', carga = E.cruce && !fin, g = gesto && (t - gesto.t) / 300, tira = g !== null && g < 1 ? Math.sin(Math.min(1, g * 1.25) * Math.PI) : 0, hx = gesto ? gesto.dx : 0, salto = q0 ? 0 : (alegria > 0 ? Math.abs(Math.sin(alegria * 9)) * 3 : 0) + tira * 1.4, tiem = susto > 0 && !q0 ? Math.sin(t / 26) * .35 : 0, hunde = carga && !tira ? [0, 0, .25, .8][E.cruce.peso] : 0, X = xC + (tira * hx * 1.6 + tiem) * k, Y = yC - salto * k, L = claro();
    const caja = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(X + a * k), Math.round(Y + (b + hunde) * k), Math.ceil(w * k), Math.ceil(h * k)); }, C = ['#F0A385', '#D97757', '#B25D42', '#7A3220'], O = '#150A0E';
    const al = pena > 0 ? 0 : carga || tira ? 1 : alegria > 0 ? 1 : .18, bz = q0 ? 0 : Math.sin(t / 300) * .15, iz = [-6.6 + (carga ? 1.1 : 0) + tira * hx, mez(-4.3, -11.6, al) + bz], de = [4.6 - (carga ? 1.1 : 0) + tira * hx, mez(-4.3, -11.6, al) - bz], paso2 = i => q0 ? 0 : susto > 0 ? Math.max(0, Math.sin(t / 45 + i * 2)) * .7 : 0;
    const patas = [-4, -2, 1, 3], cuerpo = m => { patas.forEach((p, i) => caja(p - m, -2.6 - paso2(i) - m - hunde, 1 + 2 * m, 2.6 + 2 * m + (m ? -.1 : 0), m ? O : C[2])); caja(-4.5 - m, -9 - m, 9 + 2 * m, 6.6 + 2 * m, m ? O : C[1]); for (const b of [iz, de]) caja(b[0] - m, b[1] - m, 2 + 2 * m, 2 + 2 * m, m ? O : C[1]); };
    halo(x, xC, yC, k * 9, L ? '184,20,28' : '255,117,41', L ? .14 : .26); cuerpo(.55); cuerpo(0); caja(-4.5, -8, 1, 4, C[0]); caja(-5.6, -9.6, 11.2, 1.2, O); caja(-4, -12, 8, 2.8, O); caja(-5.1, -9.3, 10.2, .8, '#B8892A'); caja(-3.5, -11.5, 7, 2.2, '#F2C14E'); caja(-3.5, -11.5, 7, .6, '#FFE08A'); caja(-.6, -12, 1.2, 2.6, '#FFF1B0'); caja(3.5, -8, 1, 5.6, C[2]); caja(-4.5, -3.4, 9, 1, C[2]); for (const b of [iz, de]) caja(b[0], b[1] + 1.3, 2, .7, C[2]);
        const m = q0 ? 0 : tira ? hx * .6 : carga ? 0 : -.5, ab = susto > 0, ojo = o => { if (pena > 0) { caja(o - .5, -5.2, 2, .6, O); return; } if (alegria > 0) { caja(o - .5, -6, 2, .6, O); caja(o - .5, -5.4, .6, .6, O); caja(o + .9, -5.4, .6, .6, O); return; } if (!q0 && t % 3400 < 120) { caja(o, -5.6, 1, .5, O); return; } caja(o + m - (ab ? .4 : 0), -6.7 - (carga ? .3 : 0) - (ab ? .4 : 0), 1 + (ab ? .8 : 0), 2 + (ab ? .8 : 0), O); if (ab) caja(o + m - .1, -6.7, .6, .6, '#FFF7ED'); }; ojo(-2.6); ojo(1.6);
  }

  /* ---------- acciones ---------- */
  const di = (s, ms = 2600) => { dicho = s; dichoHasta = performance.now() + ms; textos(); };
  const chispea = (x, y, c, col, f = 1) => { if (quieto()) return; for (let i = 0; i < c && polvo.length < 170; i++) { const a = Math.random() * TAU, v = (60 + Math.random() * 190) * f; polvo.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, e: 0, d: .3 + Math.random() * .5, col, s: 2 + (Math.random() * 3 | 0) }); } };
  const mano = p => [cx, yC - (12 + ROCA[p] * .62) * k + (p === 3 ? k * .8 : 0)];
  function manda(i) {
    if (E.fase === 'fin') return; const c = E.cruce, de = c && (pos.get(c.id) || mano(c.peso)); if (E.fase === 'inicio') { antes = rec; dicho = ''; }
    const r = R.mandar(E, i), a = ag[i - 1], t = performance.now(); if (!r.ok) { if (r.motivo === 'sin_tarea') return; niega[i - 1] = 1; di(r.motivo === 'fuera' ? T[idi()].fuera(T[idi()].agentes[i - 1]) : T[idi()].sinCuota); }
    else { gesto = { dx: Math.sign(a.x - cx), t }; vuelos.push({ id: c.id, peso: c.peso, de: de.slice(), a: i - 1, t, d: r.resultado === 'recalienta' ? .2 : .32, mal: r.resultado === 'recalienta', sig: r.pesoDespues }); if (r.resultado !== 'recalienta') pos.delete(c.id); }
    lee(); textos(); despierta();
  }
  function lee() {
    const t = performance.now(), l = T[idi()]; for (const e of E.eventos.splice(0)) {
      if (e.tipo === 'prueba_ok') { const a = ag[e.agente - 1]; golpe[e.agente - 1] = 1; if (e.agente === 3) trago = { t: 0, a: -Math.PI / 2, g: 1, f: .35 + .2 * e.peso }; chispea(a.x, a.y, 5 + e.peso * 4, tinte(.8), .8); luces.push({ x: a.x, y: a.y - a.r, t, peso: e.peso }); }
      else if (e.tipo === 'recalienta') { cenizaDesde[e.agente - 1] = t; di(l.fundio(l.agentes[e.agente - 1])); }
      else if (e.tipo === 'perdida') { const p = pos.get(e.id) || mano(e.peso); caidas.push({ id: e.id, peso: e.peso, x: p[0], y: p[1], t }); pos.delete(e.id); pena = 1; di(l.perdida); }
      else if (e.tipo === 'fin') termina();
    }
  }
  function termina() {
    const c = Math.round(E.cuota), l = T[idi()]; vistos = E.puntos; if (E.puntos > rec || (E.puntos === rec && c > recCuota)) { rec = E.puntos; recCuota = c; try { localStorage.setItem(CLAVE, JSON.stringify({ tareas: rec, cuota: c })); } catch (e) { /* sigue en memoria */ } }
    alegria = E.puntos / E.totales > .7 ? 2.2 : 0; susto = 0; drag = null; textos(); $('#aviso').textContent = l.resumen(E.puntos, E.totales, c, rec); $('#otra').focus({ preventScroll: true });
  }
  function otra() { n++; E = R.crear(q.get('semilla') && n < 1 ? +q.get('semilla') : 7 + n * 131); vuelos = []; polvo = []; caidas = []; luces = []; pos.clear(); vistos = 0; antes = rec; dicho = ''; alegria = pena = susto = 0; gesto = null; $('#aviso').textContent = ''; E.fase = 'jugando'; acum = 0; textos(); bot[0].focus({ preventScroll: true }); despierta(); }

  /* ---------- textos ---------- */
  const escribe = (n0, s) => { if (n0.textContent !== s) n0.textContent = s; };
  function textos() {
    const l = T[idi()], f = E.fase, ini = f === 'inicio'; document.title = l.titulo + ' · Juan José Gómez'; escribe($('#titulo'), l.titulo); $('#titulo').hidden = !ini; $('#cuenta').hidden = ini; escribe($('#numero'), String(vistos)); escribe($('#unidad'), f === 'fin' ? l.de(E.totales) : l.unidad(vistos)); $('#otra').hidden = f !== 'fin'; escribe($('#otra'), l.otra);
    escribe($('#frase'), ini ? l.inicio[modo] : f === 'fin' ? `${frase({ puntos: E.puntos, totales: E.totales, cuota: Math.round(E.cuota), fundidos: E.recalentamientos, antes }, idi())} ${l.foreman}` : performance.now() < dichoHasta ? dicho : '');
    const s = Math.ceil(E.duracion - E.tiempo); escribe($('#lTiempo'), l.tiempo); escribe($('#tiempo'), String(s)); $('#dTiempo').classList.toggle('apura', f === 'jugando' && s <= 8); $('#dTiempo').hidden = f === 'fin'; $('#dRecord').hidden = !rec; escribe($('#lRecord'), l.record); escribe($('#record'), String(rec));
    bot.forEach((b, i) => { const A = E.agentes[i], p = E.cruce && f !== 'fin' ? R.predecir(E, i + 1, E.cruce.peso) : null, mal = i < 2 ? !!(p && p.recalienta) : !!(p && !p.puede), e = i === 2 ? (mal ? l.seco : l.cuota(Math.round(E.cuota))) : A.fuera > 0 ? l.ceniza(Math.ceil(A.fuera)) : mal ? l.funde : A.calor < 4 ? l.frio : l.calor(Math.round(A.calor)); escribe(b.querySelector('.nombre span'), l.agentes[i]); escribe(b.querySelector('.estado'), e); b.querySelector('.estado').classList.toggle('mal', mal); const v = l.aria(l.agentes[i], i + 1, e); if (b.getAttribute('aria-label') !== v) b.setAttribute('aria-label', v); });
  }

  /* ---------- un cuadro ---------- */
  let raf = 0, ult = 0, acum = 0, visible = true;
  function dibuja(t, dt) {
    const x = cV.getContext('2d'), L = claro(), q0 = quieto(), fin = E.fase === 'fin'; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    AG.forEach((_, i) => { const m = i === 2 ? E.cuota : E.agentes[i].calor; anillo[i] += (m - anillo[i]) * (q0 ? 1 : Math.min(1, dt * 14)); golpe[i] = Math.max(0, golpe[i] - dt * 3.4); niega[i] = Math.max(0, niega[i] - dt * 2.4); });
    ag.forEach((a, i) => { if (drag && drag.sobre === i + 1) { x.strokeStyle = L ? 'rgba(184,20,28,.5)' : 'rgba(255,231,196,.55)'; x.lineWidth = 2; x.beginPath(); x.arc(a.x, a.y, a.r + (alto ? 18 : 28), 0, 7); x.stroke(); } if (i < 2) estrella(x, a, i, t); else halo(x, a.x, a.y, a.r * 2.2, L ? '216,27,36' : '255,96,40', (L ? .1 : .16) + golpe[2] * .4); medidor(x, a, i, t); });
    // la fila: las próximas tres vienen por la línea de luz
    const sig = fin ? [] : R.siguientes(E, 3), c = E.cruce, borde = cx - k * 7 - 12; let X0 = borde; const metas = []; sig.forEach(s => { const r = ROCA[s.peso] * uR; X0 -= r; metas.push([s, [Math.min(X0, borde - r - s.falta * paso * .9), yC - r + 1]]); X0 -= r + 8; }); if (c && !fin) metas.push([c, mano(c.peso)]);
    const vivos = new Set(metas.map(m => m[0].id)); for (const id of pos.keys()) if (!vivos.has(id)) pos.delete(id);
    for (const [s, m] of metas) { let p = pos.get(s.id); if (!p) pos.set(s.id, p = s.rebotada ? ag[0] && [borde - 80, yC - 60] : [m[0] - (s.falta ? 0 : 60), m[1]]); const enMano = s === c, f = q0 ? 1 : Math.min(1, dt * (enMano ? 13 : 9)); if (enMano && drag) { p[0] = drag.x; p[1] = drag.y; } else { p[0] += (m[0] - p[0]) * f; p[1] += (m[1] - p[1]) * f; } if (!enMano) { if (vuelos.some(v => v.mal && v.id === s.id)) continue; pinta(x, s.peso, s.id, p[0], p[1], p[0] / (ROCA[s.peso] * uR), 1, lim((p[0] + 40) / 90, 0, 1)); } }
    if (!drag) clawd(x, t);
    if (c && !fin) { const p = pos.get(c.id), r = ROCA[c.peso] * uR, u = 1 - c.espera / c.paciencia, ti = u < .35 && !q0 ? Math.sin(t / 24) * 1.6 : 0; if (E.fase === 'jugando' && !drag) { x.lineCap = 'round'; x.lineWidth = alto ? 3 : 4; x.strokeStyle = L ? 'rgba(110,18,56,.16)' : 'rgba(255,200,180,.16)'; x.beginPath(); x.arc(p[0], p[1], r + 11, 0, 7); x.stroke(); x.strokeStyle = u < .35 ? (L ? '#D0161F' : '#FF4A52') : L ? '#17191C' : '#FFE3B5'; x.beginPath(); x.arc(p[0], p[1], r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(.001, u)); x.stroke(); } if (drag) { clawd(x, t); } pinta(x, c.peso, c.id, p[0] + ti, p[1], drag ? 0 : Math.sin(t / 500) * .12); }
    // lo que va por el aire
    vuelos = vuelos.filter(v => { const u = (t - v.t) / 1000 / v.d, a = ag[v.a]; if (u >= 1) { if (v.mal) { golpe[v.a] = 1; chispea(a.x, a.y, 34, L ? '#8E797D' : '#85686F', 1.1); chispea(a.x, a.y, 16, tinte(.6), 1.4); pos.set(v.id, [a.x, a.y - a.r]); } return false; } const e = u * u * (1.6 - .6 * u), px = mez(v.de[0], a.x, u), py = mez(v.de[1], a.y, e) - Math.sin(u * Math.PI) * 26; if (!q0 && polvo.length < 150) polvo.push({ x: px, y: py, vx: 0, vy: 0, e: 0, d: .28, col: tinte(.7), s: 2 + v.peso }); pinta(x, v.peso, v.id, px, py, t / 90, u > .75 ? 1 - (u - .75) * 2.4 : 1); return true; });
    caidas = caidas.filter(v => { const s = (t - v.t) / 1000; if (s > .9) return false; pinta(x, v.peso, v.id, v.x + s * 46, v.y - 60 * s + 900 * s * s, s * 5, 1, 1 - s / .9); return true; });
    // cada roca lista vuelve como luz al contador
    const nb = $('#cuenta').getBoundingClientRect(), eb = escena.getBoundingClientRect(), nx = nb.left - eb.left + Math.min(nb.width * .3, 60), ny = nb.top - eb.top + nb.height * .5; luces = luces.filter(v => { const u = q0 ? 1 : (t - v.t) / 620; if (u >= 1) { if (vistos < E.puntos) { vistos++; textos(); if (!q0) $('#numero').animate([{ transform: 'translateY(-7px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); } return false; } const e = u * u, px = mez(v.x, nx, e) + Math.sin(u * Math.PI) * 50, py = mez(v.y, ny, u * (.4 + .6 * u)); halo(x, px, py, 20 + v.peso * 4, L ? '216,27,36' : '255,212,148', L ? .5 : .8); x.fillStyle = L ? '#B8141C' : '#FFF7ED'; const s = 3 + v.peso; x.fillRect(px - s / 2, py - s * 1.5, s, s * 3); x.fillRect(px - s * 1.5, py - s / 2, s * 3, s); return true; });
    polvo = polvo.filter(g => { g.e += dt; const u = g.e / g.d; if (u >= 1) return false; g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= .96; g.vy = g.vy * .96 + 120 * dt * (g.vx ? 1 : 0); x.globalAlpha = 1 - u; x.fillStyle = g.col; const s = g.s * (1 - u * .5); x.fillRect(g.x - s / 2, g.y - s / 2, s, s); return true; }); x.globalAlpha = 1;
  }
  function cuadro(t) {
    raf = 0; const dt = ult ? lim((t - ult) / 1000, 0, .1) : 0; ult = t;
    if (E.fase === 'jugando') { acum += dt; while (acum >= R.DT && E.fase === 'jugando') { R.paso(E, R.DT); acum -= R.DT; } lee(); textos(); if (E.fase === 'jugando') { const c = E.cruce; susto = E.cola.length >= 2 || (c && c.espera > c.paciencia * .68) ? 1 : 0; } }
    const meta = E.fase === 'fin' && alto ? W * .78 : cx; xC = !xC || quieto() || E.fase === 'inicio' ? meta : xC + (meta - xC) * Math.min(1, dt * 7); // al final, en el celular, se corre para dejarle el lugar al botón
    pena = Math.max(0, pena - dt * 1.4); alegria = Math.max(0, alegria - dt); const listo = agujero(ag[2], t, dt); dibuja(t, dt);
    if (E.fase === 'jugando' || !quieto() || vuelos.length || luces.length || !listo) despierta(); else ult = 0;
  }
  function despierta() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); }
  function pausa() { if (visible && !document.hidden) { ult = 0; despierta(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  document.addEventListener('visibilitychange', pausa); new IntersectionObserver(v => { visible = v.at(-1).isIntersecting; pausa(); }).observe(escena);

  /* ---------- entrada ---------- */
  bot.forEach((b, i) => { b.addEventListener('click', () => manda(i + 1)); b.addEventListener('pointerdown', e => { const m = e.pointerType === 'mouse' ? 'mouse' : 'dedo'; if (m !== modo) { modo = m; textos(); } }); }); $('#otra').addEventListener('click', otra);
  const donde = e => { const r = escena.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let s = 0, m = 1e9; ag.forEach((a, i) => { const d = Math.hypot(a.x - x, a.y - y); if (d < a.r * 1.9 && d < m) { m = d; s = i + 1; } }); return { x, y, sobre: s }; };
  cV.addEventListener('pointerdown', e => { const c = E.cruce; if (!c || E.fase === 'fin' || e.button || drag) return; const p = donde(e); if (Math.hypot(p.x - cx, p.y - (yC - k * 11)) > k * 17) return; e.preventDefault(); cV.setPointerCapture(e.pointerId); drag = { id: e.pointerId, roca: c.id, ...p }; despierta(); });
  cV.addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId) { Object.assign(drag, donde(e)); if (!E.cruce || E.cruce.id !== drag.roca) drag = null; despierta(); } });
  ['pointerup', 'pointercancel'].forEach(k0 => cV.addEventListener(k0, e => { if (!drag || drag.id !== e.pointerId) return; const s = k0 === 'pointerup' ? drag.sobre : 0; if (s) manda(s); drag = null; despierta(); }));
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !'123'.includes(e.key)) return; e.preventDefault(); manda(+e.key); });

  const cambia = o => { pone(o); fondo(); textos(); despierta(); };
  addEventListener('message', e => { if (e.data && typeof e.data === 'object') cambia(e.data); }); mq.addEventListener('change', () => cambia({ motion: Opciones.motion })); addEventListener('resize', () => { mide(); despierta(); });
  window.Juego = { estado: () => ({ fase: E.fase, puntos: E.puntos, record: rec, recordCuota: recCuota, cuota: Math.round(E.cuota), quedan: +(E.duracion - E.tiempo).toFixed(1), tarea: E.cruce ? { peso: E.cruce.peso } : null, totales: E.totales }) };
  mide(); textos(); despierta(); document.fonts.ready.then(despierta);
})();
