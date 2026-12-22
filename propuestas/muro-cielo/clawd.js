/* Clawd astronauta. Está armado por piezas (mochila, piernas, torso, cabeza, casco, brazos) que se dibujan en un lienzo chico, pixel por
   pixel: cada pieza sabe su forma y hacia dónde mira, así que se sombrea sola, gira en cualquier ángulo y se tiñe con la luz de la estrella.
   Brazos, piernas y cabeza son resortes: si lo agarras y lo zamarreas, se le sacuden, se marea y se le caen chispas de estrella.
   Vive en las coordenadas del cielo: si arrastras el muro, se va con él. Medidas del cuerpo en celdas, con el centro en (0, 0). */
window.crearClawd = (cv, { cielo, estado, hoja, boton }) => {
  const x = cv.getContext('2d'), N = 88, O = 44, buf = document.createElement('canvas'); buf.width = buf.height = N;
  const bx = buf.getContext('2d'), im = bx.createImageData(N, N), px = new Uint32Array(im.data.buffer), vidrio = new Uint8Array(N * N);
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, sale = k => 1 - Math.pow(1 - k, 3), PI2 = Math.PI * 2;

  /* ---------- colores: 4 tonos por material, y cada tono con 3 niveles de luz de la estrella ---------- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), u32 = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, mez = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), de = h => u32(rgb(h));
  const MAT = { T: ['#FFFFFF', '#EEE8E6', '#C6BAC1', '#8B7C87'], C: ['#F7AC8A', '#E68A66', '#D97757', '#A44B2D'], R: ['#FF8278', '#EC3B41', '#C1131C', '#790A13'], M: ['#DCE3E8', '#A9B1BB', '#737A87', '#454855'] }, FONDO = de('#1F131C'), ORILLA = de('#140B10'), TINTA = de('#0C0A12'), BLANCO = de('#FFFFFF');
  let LUT = {}, borde = {}, luzDe = '';
  function luces(c) { if (c === luzDe) return; luzDe = c; const l = rgb(c); for (const m in MAT) { LUT[m] = [0, .34, .62].flatMap(k => MAT[m].map(h => u32(mez(rgb(h), l, k)))); borde[m] = u32(mez(rgb(MAT[m][3]), [20, 11, 16], .45)); } }

  /* ---------- dibujar piezas ---------- */
  let ang = 0, giro = 0, sq = 0, est = [0, 0], brilla = 0;
  const gira = (a, b, t = ang + giro) => { const c = Math.cos(t), s = Math.sin(t), X = a * (1 + sq * .5), Y = b * (1 - sq); return [X * c - Y * s, X * s + Y * c]; }, P = (a, b) => { const q = gira(a, b); return [O + q[0], O + q[1]]; };
  // caja redondeada con su orilla; `modo`: 'v' pinta el vidrio, 'd' solo dentro del vidrio, un número es un color plano
  function pieza(p, w, h, r, t, mat, modo) {
    const ca = Math.cos(t), sa = Math.sin(t), R = Math.hypot(w, h) + 2, i0 = Math.max(0, p[0] - R | 0), i1 = Math.min(N - 1, p[0] + R | 0), j0 = Math.max(0, p[1] - R | 0), j1 = Math.min(N - 1, p[1] + R | 0), plano = typeof modo === 'number', L = LUT[mat];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = i + .5 - p[0], dy = j + .5 - p[1], u = dx * ca + dy * sa, v = dy * ca - dx * sa, qx = Math.abs(u) - w + r, qy = Math.abs(v) - h + r, d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r, k = j * N + i;
      if (d > (plano ? 0 : 1) || modo === 'd' && !vidrio[k]) continue;
      if (plano) { px[k] = modo; continue; } if (d > 0) { px[k] = px[k] && mat ? borde[mat] : ORILLA; continue; }
      if (modo === 'v') { px[k] = FONDO; vidrio[k] = 1; continue; }
      let nx = u / w, ny = v / h; nx *= Math.abs(nx); ny *= Math.abs(ny); const sx = nx * ca - ny * sa, sy = nx * sa + ny * ca, l = -sx * .52 - sy * .84 + ((i + j) & 1 ? .035 : -.035);
      let q = l > .5 ? 0 : l > -.16 ? 1 : l > -.62 ? 2 : 3; if (brilla > 0) { const ex = est[0] - i, ey = est[1] - j, e2 = ex * ex + ey * ey, s = brilla * (.4 + Math.max(0, (sx * ex + sy * ey) / Math.sqrt(e2 + 1))) / (1 + e2 / 300) + ((i + j) & 1 ? .03 : -.03); q += s > .52 ? 8 : s > .25 ? 4 : 0; }
      px[k] = L[q];
    }
  }
  // dibujo de letras y ojos: un patrón que también puede girar
  function sello(f, p, t, col, dentro) {
    const w = f[0].length, h = f.length, ca = Math.cos(t), sa = Math.sin(t), R = Math.hypot(w, h) / 2 + 1; if (!t) p = [Math.round(p[0] - w / 2) + w / 2, Math.round(p[1] - h / 2) + h / 2];
    for (let j = Math.max(0, p[1] - R | 0); j <= Math.min(N - 1, p[1] + R); j++) for (let i = Math.max(0, p[0] - R | 0); i <= Math.min(N - 1, p[0] + R); i++) { const dx = i + .5 - p[0], dy = j + .5 - p[1], c = (f[Math.floor(dy * ca - dx * sa + h / 2)] || '')[Math.floor(dx * ca + dy * sa + w / 2)]; if (c && col[c] && (!dentro || vidrio[j * N + i])) px[j * N + i] = col[c]; }
  }
  const tubo = (a, b, r, mat) => pieza([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + r, r, r, Math.atan2(b[1] - a[1], b[0] - a[0]), mat);

  const espejo = f => f.map(l => [...l].reverse().join(''));
  const OJO = {
    normal: ['o#', '##', '##', '##', '##'], feliz: ['.###.', '#...#', '#...#'], linea: ['####'], susto: ['.###.', '#oo##', '#oo##', '#####', '#####', '.###.'], aprieta: ['##..', '..##', '..##', '##..'], enojo: ['##...', '####.', '.####', '.####', '.###.'],
    espiral: ['..####.', '.#....#', '#..##.#', '#.#.#.#', '#.#...#', '#..###.', '.#.....'], estrella: ['..#..', '..#..', '#####', '.###.', '.#.#.'],
  };
  const ESTRELLA = ['.....#.....', '.....#.....', '....#+#....', '....#+#....', '..##+++##..', '##+++*+++##', '..##+++##..', '....#+#....', '....#+#....', '.....#.....', '.....#.....'], CORTA = ['...........', '...........', '.....#.....', '...##+##...', '...#+++#...', '..#++*++#..', '...#+++#...', '...##+##...', '.....#.....', '...........', '...........'], CHICA = ['..#..', '.#+#.', '#+*+#', '.#+#.', '..#..'];

  /* ---------- estado ---------- */
  let W = 0, H = 0, D = 1, cel = 4, K = 3, p = null, v = [0, 0], ac = [0, 0], angv = 0, sqv = 0, modo = 'casa', desde = 0, ida = null, tarea = null, acto = null, agarre = null, ult = 0, caja = null, mano = null, nace = 0;
  let mareo = 0, golpe = 0, topo = 0, parpado = 0, activo = 0, proximo = 0, empuje = 0, molesto = 0, cola = [], vistaEn = null, polvo = [], sacudio = 0, pAnt = null;
  const res = (hx, hy, l) => ({ h: [hx, hy], l, x: hx, y: hy, vx: 0, vy: 0 }), MI = res(-8.4, 5.6, 12.4), MD = res(8.4, 5.6, 12.4), PIES = [-7, -2.5, 2.5, 7].map(a => res(a, 14.4, 6.6)), CAB = { x: 0, y: 0, vx: 0, vy: 0 };
  const quieto = () => estado().quieto, toca = (a, b, c, d) => { if (!caja) caja = [a, b, c, d]; else { caja[0] = Math.min(caja[0], a); caja[1] = Math.min(caja[1], b); caja[2] = Math.max(caja[2], c); caja[3] = Math.max(caja[3], d); } };
  const casa = () => { const s = cielo.sitio(); return [s.x, s.y]; }, enPantalla = q => [q[0] - cielo.cam + cielo.ox, q[1] + cielo.oy], enCielo = (a, b) => [a - cielo.ox + cielo.cam, b - cielo.oy];
  const dura = d => lim(460 + d * 1.5, 640, 1080), dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), LLEVA = [20, -5.6]; // LLEVA: la estrella en su mano, con el cuerpo derecho
  const arco = (a, b, k) => { const u = io(k), d = dist(a, b); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * Math.min(54, d * .17)]; };
  const pasa = (m, t) => { modo = m; desde = t; };

  /* ---------- polvo de estrella, humo de los propulsores y letras ---------- */
  const brasa = () => estado().tema === 'light' ? ['#F2473F', '#DE5510', '#B8141C'] : ['#FFE2B0', '#FF7529', '#C9231D'];
  const echa = (a, b, vx, vy, dur, extra) => { if (!quieto() && polvo.length < 260) polvo.push({ x: a, y: b, vx, vy, e: 0, d: dur, ...extra }); };
  function chorro(n, f) { const [a, b] = enPantalla(p), abajo = gira(0, 1); for (let i = 0; i < n; i++) { const q = gira(i % 2 ? 8.4 : -8.4, 18), s = (110 + Math.random() * 130) * f; echa(a + q[0] * K, b + q[1] * K, abajo[0] * s + (Math.random() - .5) * 46, abajo[1] * s + (Math.random() - .5) * 46, .25 + Math.random() * .4, { humo: 1, k: 1 + Math.random() * 1.6 }); } }
  function chispea(n, f = 1) { const [a, b] = enPantalla(p), c = Luz.PALETA[estado().tema]; for (let i = 0; i < n; i++) { const t = Math.random() * PI2, s = (70 + Math.random() * 170) * f; echa(a + Math.cos(t) * 13 * K, b + Math.sin(t) * 13 * K, Math.cos(t) * s, Math.sin(t) * s, .6 + Math.random() * .7, { col: c[1 + Math.random() * 7 | 0], cruz: Math.random() < .55 }); } }

  /* ---------- moverse ---------- */
  const ACTOS = { saluda: 1700, pirueta: 1050, malabar: 1900, cosquillas: 1500, baile: 2500, patalea: 1600, curiosea: 1900, enojo: 1200 };
  const haz = (n, t) => { acto = { n, t }; if (n === 'pirueta') { sqv -= 4; chorro(quieto() ? 0 : 10, 1); } };
  function mover(t, dt) {
    if (modo === 'agarrado') {
      const G = 520, a0 = agarre.v; agarre.p = agarre.p.map((q, i) => q + (agarre.a[i] - q) * (quieto() ? 1 : Math.min(1, dt * 30))); const vn = agarre.p.map((q, i) => (q - agarre.u[i]) / dt / K); agarre.u = agarre.p.slice(); agarre.v = vn.map((q, i) => a0[i] + (q - a0[i]) * Math.min(1, dt * 45));
      const a = agarre.v.map((q, i) => lim((q - a0[i]) / dt, -9000, 9000)), fz = Math.hypot(...a), g = gira(...agarre.g), r = [-g[0], -g[1]]; angv += (r[0] * (G - a[1]) + r[1] * a[0]) / (r[0] ** 2 + r[1] ** 2 + 110) * dt; angv *= Math.exp(-dt * 3.2); angv = lim(angv, -24, 24); ang += angv * dt;
      mareo = Math.min(1.25, mareo + lim((fz - 1500) / 6000, 0, 1) * dt * 1.9);
      if (a0[0] * vn[0] + a0[1] * vn[1] < 0 && fz > 2200 && t - sacudio > 80) { sacudio = t; agarre.n++; chispea(2 + lim(mareo * 5, 0, 5)); golpe = t + 110; sqv += 3; }
      const n = gira(...agarre.g); return [agarre.p[0] - n[0] * K, agarre.p[1] - n[1] * K];
    }
    if (modo === 'suelto') {
      const f = Math.exp(-dt * 1.1), q = [p[0] + v[0] * K * dt, p[1] + v[1] * K * dt], s = enPantalla(q), m = 16 * K, x0 = cielo.esGrande ? cielo.ox + 20 : 0; v = [v[0] * f, v[1] * f]; ang += angv * dt; angv *= Math.exp(-dt * .7);
      const choca = (i, d) => { q[i] += d; if (v[i] * d > 0) return; const fz = Math.abs(v[i]); v[i] *= -.66; angv = angv * -.5 + (i ? v[0] : -v[1]) * .03; if (fz > 25) { sqv += lim(fz * .05, 1, 8); golpe = t + 260; mareo = Math.min(1.25, mareo + .16); chispea(5, .7); } };
      if (s[0] < x0 + m) choca(0, x0 + m - s[0]); if (s[0] > W - m) choca(0, W - m - s[0]); if (s[1] < cielo.oy + m) choca(1, cielo.oy + m - s[1]); if (s[1] > cielo.oy + cielo.alto - m) choca(1, cielo.oy + cielo.alto - m - s[1]);
      if (t - desde > 1150) { pasa('vuelve', t); ida = { de: q, T: 0 }; ang = Math.atan2(Math.sin(ang), Math.cos(ang)); } return q;
    }
    if (modo === 'tarea') {
      const s = t - tarea.t, A = 640, B = 260, fin = [tarea.a.x - LLEVA[0] * K, tarea.a.y - LLEVA[1] * K];
      if (s >= A && !tarea.recibe) { tarea.recibe = t; sqv += 8; const h = hacia(); tarea.emp = [-h[0] * 11, -h[1] * 11]; chispea(9, .8); }
      if (s < A + B) { const k = tarea.recibe ? (s - A) / B : 0, e = Math.sin(Math.PI * Math.min(1, k)) * 1; return tarea.recibe ? [tarea.de[0] + tarea.emp[0] * e, tarea.de[1] + tarea.emp[1] * e] : tarea.de; }
      if (!tarea.T) { tarea.T = dura(dist(tarea.de, fin)); chorro(22, 1.5); sqv -= 7; } const k = (s - A - B) / tarea.T; if (k < 1) return arco(tarea.de, fin, k);
      const q = s - A - B - tarea.T; if (q > 150 && !tarea.puesta) { tarea.puesta = t; sqv += 6; chispea(14); tarea.pone(); } if (q > 1750) { ida = { de: fin, T: 0 }; tarea = null; pasa('vuelve', t); } return [fin[0] + (q < 200 ? Math.sin(q / 200 * Math.PI) * 7 : 0), fin[1]];
    }
    const c = casa(); if (modo === 'vuelve') { if (!ida.T) { ida.T = dura(dist(ida.de, c)) * (mareo > .4 ? 1.35 : 1); chorro(12, 1.2); } const k = (t - desde) / ida.T; if (k < 1) return arco(ida.de, c, k); pasa('casa', t); if (!nace) nace = t; if (molesto) { molesto = 0; haz('enojo', t); } }
    return p && dist(p, c) < 40 ? [p[0] + (c[0] - p[0]) * Math.min(1, dt * 8), p[1] + (c[1] - p[1]) * Math.min(1, dt * 8)] : c;
  }
  const hacia = () => { const h = hoja(), [a, b] = enPantalla(p), d = Math.hypot(h[0] - a, h[1] - b) || 1; return [(h[0] - a) / d, (h[1] - b) / d]; };

  // qué hace con cada mano y cada pie: devuelve metas en celdas, con el cuerpo derecho
  function pose(t, traz) {
    const s = (f, a = 1, d = 0) => quieto() ? 0 : Math.sin(t / f + d) * a, r = { i: [-13.4 + s(900, 1), 12 + s(640, 1.4)], d: [17.5, .9 + s(760, .8, 1)], pies: [0, 1, 2, 3].map(i => [PIES[i].h[0] * 1.08, 20.4 + s(520, .9, i * 1.7)]), k: 150, cara: 'normal', giro: 0, inc: s(1700, .05), cab: [0, 0], sube: 0 };
    const rapido = Math.hypot(...v), corre = (modo === 'vuelve' || modo === 'tarea') && rapido > 26, abajo = i => [PIES[i].h[0] * .9 + s(70, 1.2, i * 2), 21];
    if (corre) { r.inc = lim(v[0] / 210, -1, 1) * .85; r.pies = [0, 1, 2, 3].map(abajo); r.i = [-12, 14 + s(90, 1)]; }
    if (modo === 'agarrado') { const f = 26 + mareo * 10; r.k = 30; r.i = [-15 + s(f * 2, 3), -1 + s(f * 1.7, 6)]; r.d = [15 + s(f * 1.9, 3, 1), s(f * 1.6, 6, 2)]; r.pies = r.pies.map((q, i) => [q[0] + s(f * 2.1, 2.5, i * 2), 20]); r.cara = 'susto'; }
    else if (modo === 'suelto') { r.k = 22; r.i = [-18, 2]; r.d = [18, 0]; r.pies = r.pies.map((q, i) => [q[0] * 1.5, 20]); r.cara = 'susto'; }
    else if (modo === 'tarea') {
      if (!tarea.recibe) { const h = hacia(), c = [h[0] * 13, 6 + h[1] * 10], n = [-h[1] * 4, h[0] * 4]; r.i = [c[0] - 2 + n[0], c[1] + n[1]]; r.d = [c[0] + 4 - n[0], c[1] - n[1]]; r.inc = h[0] * .16; r.k = 260; r.cara = 'estrella'; }
      else if (!tarea.puesta) { r.d = [17.5, .9]; r.k = 200; r.cara = corre ? 'normal' : 'estrella'; }
      else { const q = t - tarea.puesta; r.cara = 'feliz'; if (q > 160) { r.i = [-14 + s(80, 2.5), -7]; r.d = [14 + s(80, 2.5, 1), -7]; r.sube = -Math.abs(s(150, 5)); r.pies = r.pies.map((u, i) => [u[0] + s(110, 2, i * 3), u[1] - 1]); } if (q > 420 && q < 1250) r.giro = io((q - 420) / 830) * PI2; }
    }
    else if (acto && modo === 'casa') {
      const e = t - acto.t, k = e / ACTOS[acto.n]; if (k >= 1) { acto = null; giro = 0; return pose(t, traz); }
      if (acto.n === 'saluda') { r.i = [-15 + s(85, 3.4), -7.5 + s(85, 1, 2)]; r.cara = 'feliz'; r.inc = -.09; r.sube = quieto() ? 0 : -Math.sin(Math.min(1, k * 3) * Math.PI) * 6; }
      if (acto.n === 'pirueta') { r.giro = io(k) * PI2; r.sube = -Math.sin(k * Math.PI) * 13; r.i = [-15, -3]; r.cara = 'feliz'; r.pies = [0, 1, 2, 3].map(i => [PIES[i].h[0] * .7, 18.5]); }
      if (acto.n === 'cosquillas') { r.i = [-3.5 + s(60, 1.4), 10]; r.d = [5 + s(60, 1.4, 1), 10.5]; r.inc = s(42, .13); r.cara = 'feliz'; r.sube = -Math.abs(s(70, 2.4)); r.pies = r.pies.map((u, i) => [u[0] + s(48, 2.2, i * 2), u[1] - Math.abs(s(48, 2, i))]); }
      if (acto.n === 'baile') { const c = s(170, 1); r.i = [-15, 1 - c * 8.5]; r.d = [15.5, 1 + c * 8.5]; r.inc = c * .2; r.cara = k % .5 < .4 ? 'feliz' : 'normal'; r.sube = -Math.abs(s(170, 4)); r.pies = r.pies.map((u, i) => [u[0] + c * 2, u[1] - (i % 2 ? 1 : -1) * c * 2]); }
      if (acto.n === 'malabar') { const c = k * 3 % 1, b = lim((c - .16) / .68, 0, 1); r.d = [16.5, 2.6 + (c < .16 ? c * 16 : c > .84 ? (1 - c) * 16 : 0)]; r.tira = 4 * b * (1 - b) * 21; r.mira = [.7, -1]; r.cara = k > .9 ? 'feliz' : 'normal'; }
      if (acto.n === 'patalea') { r.pies = r.pies.map((u, i) => [u[0] * 1.15, 20 + s(95, 2.6, i * 1.6)]); r.i = [-14 + s(150, 3), 6 + s(150, 4, 1)]; r.inc = s(300, .12); }
      if (acto.n === 'curiosea') { const c = k < .5 ? -1 : 1; r.mira = [c * 1.3, k < .5 ? .3 : -.5]; r.inc = c * .1; if (k > .5) r.i = [-11.5, -7]; }
      if (acto.n === 'enojo') { r.cara = 'enojo'; r.i = [-10.5, 9]; r.inc = 0; r.cab = [s(48, 1.5), 0]; r.sube = -Math.abs(s(120, 1.5)); }
    }
    if (dormido(t)) { r.cara = 'linea'; r.i = [-14.5, 8 + s(1300, 1.6)]; r.d = [16.5, 5 + s(1300, 1.4, 1)]; r.inc = .16 + s(1900, .06); r.cab = [.8, 1.7 + s(1300, .5)]; r.k = 40; }
    else if (modo === 'casa' && !acto && traz) { r.i = [-13.5 + s(200, 1), 4 + s(200, 1.5)]; r.inc = hacia()[0] * .08; }
    if (mareo > .5 && modo !== 'agarrado') { r.inc += s(210, .2) * lim(mareo, 0, 1); r.cab = [s(210, 2, 1), s(150, .8)]; r.k = 60; }
    if (mareo > .5) r.cara = 'espiral'; if (t < golpe) r.cara = 'aprieta'; if (r.cara === 'normal' && t < parpado) r.cara = 'linea'; return r;
  }
  const dormido = t => modo === 'casa' && !acto && !quieto() && t - activo > 24000;

  /* ---------- resortes ---------- */
  function resorte(m, meta, k, dt, g) {
    const c = 2 * .42 * Math.sqrt(k), h = gira(...m.h), w2 = Math.min(angv * angv, 260) * .8; m.vx += m.x * w2 * dt; m.vy += m.y * w2 * dt; m.vx += ((meta[0] - m.x) * k - m.vx * c - ac[0] * .16) * dt; m.vy += ((meta[1] - m.y) * k - m.vy * c - ac[1] * .16 + g) * dt; m.x += m.vx * dt; m.y += m.vy * dt;
    const dx = m.x - h[0], dy = m.y - h[1], d = Math.hypot(dx, dy); if (d > m.l) { const f = m.l / d, vr = (m.vx * dx + m.vy * dy) / d; m.x = h[0] + dx * f; m.y = h[1] + dy * f; if (vr > 0) { m.vx -= vr * dx / d; m.vy -= vr * dy / d; } }
  }
  function fisica(r, dt) {
    const g = modo === 'agarrado' ? 260 : 0, pasos = Math.max(1, Math.ceil(dt / .009)); for (let i = 0; i < pasos; i++) {
      const h = dt / pasos; resorte(MI, gira(...r.i), r.k, h, g); resorte(MD, gira(...r.d), r.k, h, g); PIES.forEach((m, j) => resorte(m, gira(...r.pies[j]), r.k * .8, h, g));
      CAB.vx += ((r.cab[0] - CAB.x) * 190 - CAB.vx * 13 - ac[0] * .05) * h; CAB.vy += ((r.cab[1] - CAB.y) * 190 - CAB.vy * 13 - ac[1] * .05) * h; CAB.x += CAB.vx * h; CAB.y += CAB.vy * h;
      for (const [e, w, l] of [['x', 'vx', 2.6], ['y', 'vy', 2.6]]) if (Math.abs(CAB[e]) > l) { if (Math.abs(CAB[w]) > 60) topo = 1; CAB[e] = l * Math.sign(CAB[e]); CAB[w] *= -.4; } // la cabeza choca con el vidrio
      sqv += (-sq * 230 - sqv * 13) * h; sq = lim(sq + sqv * h, -.24, .26);
    }
  }
  function asienta(r) { [[MI, r.i], [MD, r.d], ...PIES.map((m, i) => [m, r.pies[i]])].forEach(([m, q]) => { const h = gira(...m.h), t = gira(...q), d = dist(h, t), f = Math.min(1, m.l / d); m.x = h[0] + (t[0] - h[0]) * f; m.y = h[1] + (t[1] - h[1]) * f; m.vx = m.vy = 0; }); CAB.x = CAB.y = sq = sqv = 0; }

  /* ---------- pintar el cuerpo en el lienzo chico ---------- */
  function brazo(m, lado) { // hombro, codo y guante
    const a = gira(...m.h), b = [m.x, m.y], d = Math.max(.01, dist(a, b)), alto = Math.sqrt(Math.max(0, 6.2 ** 2 - (d / 2) ** 2)) * lado, c = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / d * alto, (a[1] + b[1]) / 2 + (b[0] - a[0]) / d * alto], f = q => [O + q[0], O + q[1]], t = Math.atan2(b[1] - c[1], b[0] - c[0]);
    tubo(f(a), f(c), 2.5, 'T'); tubo(f(c), f(b), 2.4, 'T'); pieza(f([b[0] - Math.cos(t) * 2, b[1] - Math.sin(t) * 2]), 1.1, 3, .8, t, 'M'); pieza(f([b[0] + Math.cos(t) * .8, b[1] + Math.sin(t) * .8]), 2.9, 2.8, 1.9, t, 'R');
  }
  function cuerpo(r, t, color, lleva) {
    const A = ang + giro, q3 = quieto(); px.fill(0); vidrio.fill(0); const lado = Math.cos(A) < 0 ? -1 : 1, orb = mareo > .4 && !q3 ? [0, 1, 2, 3].map(i => { const a = t / 260 + i * PI2 / 4; return [P(Math.cos(a) * 19, -22 + Math.sin(a) * 4.6), Math.sin(a) < 0, i]; }) : [], C = Luz.PALETA[estado().tema];
    const orbita = atras => orb.forEach(([o, z, i]) => { if (z === atras) sello(CHICA, o, 0, { '#': de(C[1 + i * 2]), '+': de(C[1 + i * 2]), '*': BLANCO }); }); orbita(true);
    if (empuje > .04) for (const l of [-8.4, 8.4]) { const L = (3 + empuje * 12) * (q3 ? 1 : .8 + Math.random() * .4); [['#C9231D', 2.7, 1], ['#FF7529', 2, .78], ['#FFE2B0', 1.1, .5]].forEach(([c, w, f]) => { const a = P(l, 16.5), b = P(l, 16.5 + L * f); pieza([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w, L * f / 2 + w * .6, w, A, 0, de(c)); }); }
    pieza(P(0, 7.4), 11.4, 7.8, 2.6, A, 'M'); for (const l of [-8.4, 8.4]) pieza(P(l, 15.6), 2.3, 1.5, .5, A, 'M');
    PIES.forEach((m, i) => { const a = gira(...m.h), b = [m.x, m.y], s = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2; tubo([O + a[0], O + a[1]], [O + b[0], O + b[1]], 1.9, 'T'); pieza([O + b[0], O + b[1]], 2.4, 1.9, 1, s, 'R'); });
    pieza(P(0, 9.4), 8.8, 6.6, 3.4, A, 'T'); pieza(P(0, 3.6), 8.2, 1.4, 1, A, 'R'); pieza(P(0, 9.6), 4.6, 2.7, .9, A, 'M');
    const luz = i => q3 || Math.floor(t / 340) % 3 === i, F = { a: de(luz(0) ? '#FFB45E' : '#9A4A1C'), b: de(luz(1) ? '#8FE0FF' : '#2B6B8C'), c: de(luz(2) ? '#8CF0B4' : '#27704A'), n: de('#2A2A35') }; sello(['nnnnnnn', 'aanbbnc', 'aanbbnn'], P(0, 9.6), A, F);
    // casco, y Clawd adentro
    for (const l of [-15.2, 15.2]) pieza(P(l, -8.4), 1.7, 3.6, 1.2, A, 'M'); tubo(P(15.4, -12), P(16.6, -20), .5, 'M'); pieza(P(16.7, -21), 1.5, 1.5, 1.5, A, 0, de(q3 || t % 1500 < 260 ? '#FF6B62' : '#8E0C14'));
    pieza(P(0, -9), 14.8, 12.8, 9.6, A, 'T'); pieza(P(0, -20.3), 2.3, 1.9, 1, A, 'R'); pieza(P(0, -8.4), 12.6, 9.8, 7.4, A, 0, 'v');
    const M = r.mira || mirar(t), hx = CAB.x + M[0] * .7, hy = CAB.y + M[1] * .5, cab = (a, b) => { const q = gira(a, b - 7.6); return [O + q[0] + hx, O + q[1] + hy]; };
    for (const l of [-9.4, 9.4]) pieza(cab(l, 1.4), 1.6, 1.8, .6, A, 'C', 'd'); pieza(cab(0, 0), 8.6, 6.5, 1.8, A, 'C', 'd');
    const cara = r.cara, ox = cara === 'normal' || cara === 'susto' ? M[0] * 1.3 : 0, oy = cara === 'normal' || cara === 'susto' ? M[1] * 1.1 : 0;
    for (const l of [-1, 1]) { const f = OJO[cara], q = cab(l * 4 + ox, -.4 + oy); sello(l > 0 && (cara === 'aprieta' || cara === 'enojo') ? espejo(f) : f, q, cara === 'espiral' ? t / 120 * l : A, { '#': cara === 'estrella' ? BLANCO : TINTA, o: BLANCO }, true); if (cara === 'feliz' || cara === 'linea' && dormido(t)) sello(['##'], cab(l * 6.6, 3), A, { '#': de('#FFB9A0') }, true); }
    // reflejos del vidrio: se deslizan al girar y toman el color de la estrella
    const ca = Math.cos(A), sa = Math.sin(A), c0 = P(0, -8.4), des = lim(Math.sin(A) * 5 + v[0] * .02, -7, 7), bl = [255, 255, 255], le = rgb(color); for (let k = 0; k < N * N; k++) if (vidrio[k]) { const dx = k % N + .5 - c0[0], dy = (k / N | 0) + .5 - c0[1], u = dx * ca + dy * sa, w = dy * ca - dx * sa, d = u + w * .8 + des, c = px[k], q = [c & 255, c >> 8 & 255, c >> 16 & 255]; if (w < 4 && (d > -14.5 && d < -11 || d > -9.6 && d < -8.4)) px[k] = u32(mez(q, bl, .34)); else if (brilla > .2 && u > 7 && Math.abs(w) < 7 && u + Math.abs(w) * .5 > 10.4) px[k] = u32(mez(q, le, .5 * brilla)); }
    if (topo > .5) sello(['#..#', '.##.', '.##.', '#..#'], [c0[0] + Math.sign(CAB.x) * 11, c0[1] + CAB.y * 3], 0, { '#': BLANCO });
    brazo(MI, lado); brazo(MD, -lado); orbita(false);
    if (lleva > .02) { const p2 = [O + est0[0], O + est0[1]], enc = brilla > .45, n = de(color), claro = estado().tema === 'light'; sello(lleva < .6 ? CHICA : enc && !q3 && Math.floor(t / 190) % 2 || lleva < 1 ? CORTA : ESTRELLA, p2, 0, enc ? { '#': n, '+': u32(mez(rgb(color), [255, 247, 237], .55)), '*': BLANCO } : { '#': u32(mez(rgb(color), claro ? [246, 242, 241] : [10, 7, 8], .12)), '+': u32(mez(rgb(color), claro ? [255, 253, 252] : [20, 11, 14], .5)), '*': u32(mez(rgb(color), claro ? [255, 253, 252] : [20, 11, 14], .75)) }); }
    bx.putImageData(im, 0, 0);
  }
  let est0 = [0, 0], ojos = [0, 0], punta = null;
  function mirar(t) { // la punta del lápiz mientras dibujas; si no, el puntero; si no, al frente
    const o = punta || (vistaEn && t - vistaEn[2] < 3500 ? vistaEn : null); let m = [0, 0]; if (o && p) { const [a, b] = enPantalla(p), dx = o[0] - a, dy = o[1] - b + 8 * K, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 60); m = [dx / d * f, dy / d * f]; }
    ojos = quieto() ? m : [ojos[0] + (m[0] - ojos[0]) * .16, ojos[1] + (m[1] - ojos[1]) * .16]; return ojos;
  }

  /* ---------- un cuadro ---------- */
  function medir(w, h, d) { W = w; H = h; D = d; cel = Math.max(1, Math.round((cielo.esGrande ? 3.15 : 2.5) * d)); K = cel / d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); caja = null; }
  function pintar(t, { color, traz, punta: pt }) {
    const q3 = quieto(), dt = lim(ult ? (t - ult) / 1000 : .016, .001, .04); ult = t; punta = pt; if (pt) activo = t; if (!activo) activo = t; if (!nace && modo === 'casa') nace = t;
    if (caja) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect((caja[0] - 8) * D, (caja[1] - 8) * D, (caja[2] - caja[0] + 16) * D, (caja[3] - caja[1] + 16) * D); caja = null; }
    if (!proximo) proximo = t + 5000; if (!q3 && modo === 'casa' && !acto && !traz && mareo < .3 && t > proximo && !dormido(t)) { haz(['patalea', 'curiosea', 'malabar', 'curiosea', 'pirueta'][Math.random() * 5 | 0], t); proximo = t + 7000 + Math.random() * 6000; }
    const ant = p || mover(t, dt), n = mover(t, dt); p = n; const vn = [(p[0] - ant[0]) / dt / K, (p[1] - ant[1]) / dt / K]; if (modo !== 'suelto') { const s = Math.min(1, dt * 40), v0 = v; v = v.map((q, i) => q + (vn[i] - q) * s); ac = v.map((q, i) => lim((q - v0[i]) / dt, -7000, 7000)); } else ac = [0, 0];
    const c = tarea ? tarea.color : color; luces(c); topo *= Math.exp(-dt * 9); if (modo !== 'agarrado') mareo = Math.max(0, mareo - dt * (modo === 'casa' ? .34 : .1));
    const r = pose(t, traz); giro = q3 ? 0 : r.giro; if (q3) { ang = angv = 0; v = [0, 0]; polvo = []; asienta(r); } else { if (modo !== 'agarrado' && modo !== 'suelto') { angv += ((r.inc - ang) * 95 - angv * 13) * dt; ang += angv * dt; } fisica(r, dt); }
    const rap = Math.hypot(...v), pide = modo === 'vuelve' || modo === 'tarea' && tarea.T && !tarea.puesta ? lim(rap / 150, .25, 1) : acto && acto.n === 'pirueta' ? .8 : modo === 'casa' && Math.sin(t / 900) > .93 ? .22 : 0; empuje = q3 ? 0 : empuje + (pide - empuje) * Math.min(1, dt * 14); if (empuje > .35 && Math.random() < dt * 80 * empuje) chorro(2, .6 + empuje * .5);
    if (t > parpado + 200 && Math.random() < dt / 2.8) parpado = t + 120; if (dormido(t) && Math.random() < dt * .9) { const [a, b] = enPantalla(p); echa(a + 15 * K, b - 20 * K, 10, -22, 2.2, { z: 1, col: c }); }
    // la estrella en la mano: sigue al guante, salta en el malabar y se funde con su lugar al colgarla
    const cod = gira(17.5, .9), sigue = [MD.x + gira(2.5, 0)[0], MD.y - 6.5 - (r.tira || 0)]; let lleva = tarea ? (tarea.recibe && !tarea.puesta ? 1 : 0) : modo === 'vuelve' && !nace ? 0 : q3 ? 1 : lim((t - nace) / 320, 0, 1); est0 = sigue;
    if (tarea && tarea.recibe) { const k = lim((t - tarea.recibe) / 160, 0, 1), h = hacia(); est0 = [h[0] * 16 + (sigue[0] - h[0] * 16) * sale(k), h[1] * 16 + (sigue[1] - h[1] * 16) * sale(k)]; if (tarea.T) { const s = t - tarea.t - 900 - tarea.T, f = lim(s / 130, 0, 1), m = [(tarea.a.x - p[0]) / K, (tarea.a.y - p[1]) / K]; est0 = est0.map((q, i) => q + (m[i] - q) * f); } }
    est = [O + est0[0], O + est0[1]]; const pulso = q3 ? .5 : Math.sin(t / 420) * .5 + .5; brilla = !lleva ? 0 : tarea ? 1 : traz ? .8 : .1 + pulso * .18; if (tarea && !tarea.recibe) { const k = lim((t - tarea.t) / 640, 0, 1), h = hacia(); est = [O + h[0] * 26 * (1.6 - k * .8), O + h[1] * 26 * (1.6 - k * .8)]; brilla = k * k; }
    let [cx, cy] = enPantalla(p); cy += r.sube * K; if (!q3 && modo === 'casa') { cx += Math.sin(t / 1100) * 3; cy += Math.sin(t / 760) * 5; }
    x.setTransform(D, 0, 0, D, 0, 0); const u = K; polvo = polvo.filter(g => {
      g.e += dt; const k = g.e / g.d; if (k >= 1) return false; const f = Math.exp(-g.e * (g.z ? 0 : 2.2)), X = g.x + g.vx * (g.z ? g.e : (1 - f) / 2.2) + (g.z ? Math.sin(g.e * 3) * 5 : 0), Y = g.y + g.vy * (g.z ? g.e : (1 - f) / 2.2), pon = (i, j, w, h) => { const a = Math.round(X / u + i) * u, b = Math.round(Y / u + j) * u; x.fillRect(a, b, w * u, h * u); toca(a, b, a + w * u, b + h * u); };
      x.globalAlpha = g.humo ? 1 - k * k : k > .6 ? (1 - k) / .4 : 1; x.fillStyle = g.col || brasa()[Math.min(2, k * 3 | 0)]; if (g.z) { ['###', '.#.', '###'].forEach((l, j) => [...l].forEach((q, i) => { if (j === 1 ? i === 1 : q === '#') pon(i, j, 1, 1); })); } else if (g.cruz && k < .75) { pon(-1, 0, 3, 1); pon(0, -1, 1, 3); } else { const w = g.humo ? Math.max(1, Math.round(g.k * (1 - k * .5))) : 1; pon(0, 0, w, w); } return true;
    }); x.globalAlpha = 1;
    const fuera = cx < -44 * K || cx > W + 44 * K; mano = null; if (!fuera) {
      cuerpo(r, t, c, lleva);
      if (brilla > .05 && lleva) { const a = cx + est0[0] * K, b = cy + est0[1] * K, R = K * (13 + pulso * 1.5) * (tarea ? 1.25 : 1), g = x.createRadialGradient(a, b, 0, a, b, R), al = (estado().tema === 'light' ? .3 : .42) * brilla, [m0, m1, m2] = rgb(c); g.addColorStop(0, `rgba(${m0},${m1},${m2},${al})`); g.addColorStop(.45, `rgba(${m0},${m1},${m2},${al * .35})`); g.addColorStop(1, `rgba(${m0},${m1},${m2},0)`); x.fillStyle = g; x.fillRect(a - R, b - R, 2 * R, 2 * R); toca(a - R, b - R, a + R, b + R); }
      x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; const a = Math.round(cx * D - O * cel), b = Math.round(cy * D - O * cel); x.drawImage(buf, a, b, N * cel, N * cel); x.setTransform(D, 0, 0, D, 0, 0); toca(a / D, b / D, (a + N * cel) / D, (b + N * cel) / D);
      if (!tarea && lleva && !agarre && modo === 'casa') mano = [cx + est0[0] * K, cy + est0[1] * K];
    }
    if (tarea && !tarea.recibe) reunir(t); x.globalAlpha = 1;
    if (cielo.esGrande && modo === 'casa' && cx < cielo.ox + 40 * K) { x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(cielo.ox + 6, 0, cielo.ox + 66, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, cielo.ox + 66, H); x.globalCompositeOperation = 'source-over'; }
    const ver = !fuera && !tarea && (!cielo.esGrande || cx > cielo.ox + 20 || !!agarre); boton.style.visibility = ver ? '' : 'hidden'; boton.style.transform = `translate(${Math.round(cx - 17 * K)}px,${Math.round(cy - 23 * K)}px)`; boton.style.width = 34 * K + 'px'; boton.style.height = 46 * K + 'px'; pAnt = [cx, cy];
    return !q3;
  }
  function reunir(t) { // el dibujo sale de la hoja, se encoge hasta ser luz y llega a sus manos
    const k = lim((t - tarea.t) / 640, 0, 1), h = hoja(), [cx, cy] = enPantalla(p), g = hacia(), m = [cx + g[0] * 16 * K, cy + g[1] * 16 * K], u = io(k), a = h[0] + (m[0] - h[0]) * u, b = h[1] + (m[1] - h[1]) * u - Math.sin(Math.PI * u) * 70;
    if (tarea.trazos.length && k < .82) { const e = h[2] / Luz.AN * Math.max(.05, 1 - sale(lim(k / .8, 0, 1)) * .97); x.save(); x.translate(a, b); x.scale(e, e); x.translate(-Luz.AN / 2, -Luz.AL / 2); tarea.trazos.forEach(q => Luz.traza(x, q, estado().tema)); x.restore(); const r = h[2] * .6; toca(a - r, b - r, a + r, b + r); }
    if (k > .3 || !tarea.trazos.length) { const f = lim((k - .3) / .4, .2, 1), R = 12 * K * f, c = rgb(tarea.color), gr = x.createRadialGradient(a, b, 0, a, b, R); gr.addColorStop(0, `rgba(${c},.6)`); gr.addColorStop(1, `rgba(${c},0)`); x.fillStyle = gr; x.fillRect(a - R, b - R, 2 * R, 2 * R); toca(a - R, b - R, a + R, b + R); CORTA.forEach((l, j) => [...l].forEach((q, i) => { if (q === '.') return; x.fillStyle = q === '#' ? tarea.color : '#FFF7ED'; x.fillRect(Math.round(a / K + i - 5.5) * K, Math.round(b / K + j - 5.5) * K, K, K); })); if (Math.random() < .5) echa(a, b, (Math.random() - .5) * 80, (Math.random() - .5) * 80, .5, { col: tarea.color, cruz: Math.random() < .4 }); }
  }

  const ORDEN = ['saluda', 'pirueta', 'malabar', 'cosquillas', 'baile'];
  return {
    medir, pintar, get ocupado() { return !!tarea; }, get mano() { return mano && enCielo(...mano); }, get estado() { return { modo, mareo, ang, acto: acto && acto.n, x: pAnt && pAnt[0], y: pAnt && pAnt[1], polvo: polvo.length, dormido: dormido(ult) }; },
    colgar({ trazos, color, a, t, pone }) { agarre = null; acto = null; mareo = Math.min(mareo, .3); activo = t; nace = 0; tarea = { trazos, color, a, t, pone, de: p || casa() }; pasa('tarea', t); },
    quieta() { tarea = acto = agarre = null; p = null; modo = 'casa'; },
    mira(a, b) { vistaEn = [a, b, performance.now()]; if (pAnt && Math.hypot(a - pAnt[0], b - pAnt[1]) < 260) activo = vistaEn[2]; },
    // un toque: cada vez hace algo distinto
    toca() { if (tarea) return; const t = performance.now(), d = dormido(t); activo = t; if (modo !== 'casa') return; if (!cola.length) cola = ORDEN.slice(); sqv -= 6; if (!d) chispea(6, .8); haz(d ? 'saluda' : cola.shift(), t); proximo = t + 9000; if (quieto()) setTimeout(() => estado().pide(), ACTOS.saluda + 40); },
    agarra(a, b) { if (tarea || !p) return false; const t = performance.now(), q = enCielo(a, b), A = -(ang + giro), dx = (q[0] - p[0]) / K, dy = (q[1] - p[1]) / K; ang += giro; giro = 0; acto = null; activo = t; agarre = { a: q, p: q, u: q.slice(), v: [0, 0], n: 0, g: quieto() ? [dx, dy] : [dx * Math.cos(A) - dy * Math.sin(A), dx * Math.sin(A) + dy * Math.cos(A)] }; angv = 0; sqv -= 3; pasa('agarrado', t); return true; },
    lleva(a, b) { if (agarre) { agarre.a = enCielo(a, b); activo = performance.now(); } },
    suelta() { if (!agarre) return; const t = performance.now(), f = agarre; agarre = null; ang = Math.atan2(Math.sin(ang), Math.cos(ang)); if (quieto()) { p = null; pasa('casa', t); return; } molesto = f.n > 7; const s = Math.hypot(...f.v), m = Math.min(1, 330 / (s || 1)); v = f.v.map(q => q * m); angv = lim(angv + v[0] * .02, -14, 14); pasa('suelto', t); },
    deja() { if (!agarre) return; agarre = null; ang = Math.atan2(Math.sin(ang), Math.cos(ang)); pasa('casa', performance.now()); this.toca(); }, // fue un toque, no un agarrón
    // con el teclado: las flechas lo zamarrean
    empuja(dx, dy) { if (tarea) return; const t = performance.now(); activo = t; if (quieto()) { this.toca(); return; } mareo = Math.min(1.25, mareo + .13); golpe = t + 160; chispea(4); acto = null; v = [v[0] * .5 + dx * 170, v[1] * .5 + dy * 170]; angv = lim(angv + (dx || .5) * 7, -14, 14); sqv += 4; pasa('suelto', t); },
  };
};
