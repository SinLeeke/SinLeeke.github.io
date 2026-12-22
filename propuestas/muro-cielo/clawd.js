/* Clawd astronauta. Espera junto a la constelación con una estrella apagada; al enviar, recibe el dibujo hecho luz, vuela hasta su
   lugar, cuelga la estrella y vuelve. Sprite propio de 18 × 17 celdas, con los colores del Clawd del sitio.
   Vive en las coordenadas del cielo: si arrastras el muro, se va con él. */
window.crearClawd = (cv, { cielo, estado, hoja }) => {
  const x = cv.getContext('2d');
  // G vidrio, g dentro del casco, L reflejo, C piel, c mejilla, R rojo, W traje, S sombra del traje, B mochila, P y Q luces del pecho
  const FILAS = ['......GGGGGG......', '....GGggggggGG....', '...GggggggggggG...', '..GggggggggLLggG..', '..GgCCCCCCCCCCgG..', '..GgCCCCCCCCCCgG..', '..GgCCCCCCCCCCgG..', '..GgCCCCCCCCCCgG..', '..GgCcCCCCCCcCgG..', '...GCCCCCCCCCCG...', '..RRRRRRRRRRRRRR..', '.BWWWWWWWWWWWWWSB.', '.BWWPWQWWWWWWWWSB.', '.BWWWWWWWWWWWWWSB.', '..SWWWWWWWWWWWSS..', '...WW.WS..WW.WS...', '...RR.RR..RR.RR...'];
  const COL = { G: '#CBD6DE', g: '#1C1320', L: '#FFFFFF', C: '#D97757', c: '#F0A385', R: '#D81B24', W: '#F3F0EC', S: '#B7ABB0', B: '#8A7F86', P: '#FF7529', Q: '#62CBFF' };
  const ORILLA = '#1A1014', TINTA = '#0C0A12', CX = 9, CY = 8.5, MANO = [10.4, -5.6]; // MANO: dónde queda la estrella, en celdas desde el centro
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, sale = k => 1 - Math.pow(1 - k, 3);
  let W = 0, H = 0, D = 1, K = 4, p = null, ant = null, vx = 0, vy = 0, sq = 0, sqv = 0, inc = 0, saluda = 0, chispas = [], ult = 0, parpado = 0, mira = [0, 0], tarea = null, vuelta = null, caja = null, mano = null, nace = 0;

  const toca = (a, b, c, d) => { if (!caja) caja = [a, b, c, d]; else { caja[0] = Math.min(caja[0], a); caja[1] = Math.min(caja[1], b); caja[2] = Math.max(caja[2], c); caja[3] = Math.max(caja[3], d); } };
  const cuadro = (a, b, w, h, c, al = 1) => { x.globalAlpha = al; x.fillStyle = c; a = Math.round(a); b = Math.round(b); w = Math.round(w); h = Math.round(h); x.fillRect(a, b, w, h); toca(a, b, a + w, b + h); };
  const brazo = (a, b, c, d) => { const n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 2)), g = K * 2.1; for (const [m, col] of [[4, ORILLA], [0, COL.W]]) for (let i = 0; i <= n; i++) cuadro(a + (c - a) * i / n - (g + m) / 2, b + (d - b) * i / n - (g + m) / 2, g + m, g + m, col); cuadro(c - g / 2 - 1, d - g / 2 - 1, g + 2, g + 2, COL.R); };
  const ROMBO = ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'];
  function estrella(a, b, c, luz, t) { // hecha de los mismos píxeles que Clawd
    const u = K * .62, claro = estado().tema === 'light'; if (luz > 0) { const r = K * (5.4 + (estado().quieto ? 0 : Math.sin(t / 130) * .5)) * luz; x.globalAlpha = (claro ? .16 : .24) * luz; x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); toca(a - r, b - r, a + r, b + r); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cuadro(a + i * u * 5.2 - u / 2, b + j * u * 5.2 - u / 2, u, u, c, luz); }
    ROMBO.forEach((f, j) => [...f].forEach((q, i) => { if (q !== '#') return; const n = Math.abs(i - 3) + Math.abs(j - 3), X = Math.round(a + (i - 3.5) * u), Y = Math.round(b + (j - 3.5) * u), l = Math.round(a + (i - 2.5) * u) - X, m = Math.round(b + (j - 2.5) * u) - Y; if (luz < .5 && n < 2) cuadro(X, Y, l, m, claro ? '#FFFDFC' : '#160E11'); else cuadro(X, Y, l, m, luz >= .5 && n < 2 ? '#FFF7ED' : c); }));
    x.globalAlpha = 1;
  }

  /* ---------- dónde está ---------- */
  const casa = () => { const s = cielo.sitio(); return [s.x, s.y]; }, dura = d => lim(420 + d * 1.5, 560, 980);
  const enPantalla = q => [q[0] - cielo.cam + cielo.ox, q[1] + cielo.oy];
  function arco(a, b, k) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = io(k); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * Math.min(46, d * .16)]; }
  function mover(t) {
    if (tarea) {
      const s = t - tarea.t, A = 640, B = 130, fin = [tarea.a.x - MANO[0] * K, tarea.a.y - MANO[1] * K];
      if (s >= A && !tarea.recibe) { tarea.recibe = true; sqv += 7; vuela(8); }
      if (s < A + B) return tarea.de;
      if (!tarea.T) tarea.T = dura(Math.hypot(fin[0] - tarea.de[0], fin[1] - tarea.de[1])); const k = (s - A - B) / tarea.T;
      if (k < 1) return arco(tarea.de, fin, k);
      const q = s - A - B - tarea.T; if (q > 90 && !tarea.puesta) { tarea.puesta = true; sqv -= 5; saluda = 1150; tarea.pone(); }
      if (q > 1150) { vuelta = { de: fin, t, T: 0 }; tarea = null; }
      return [fin[0] + (q < 180 ? Math.sin(q / 180 * Math.PI) * 5 : 0), fin[1]];
    }
    const c = casa(); if (!vuelta) return c; if (!vuelta.T) vuelta.T = dura(Math.hypot(c[0] - vuelta.de[0], c[1] - vuelta.de[1]));
    const k = (t - vuelta.t) / vuelta.T; if (k >= 1) { vuelta = null; nace = t; return c; } return arco(vuelta.de, c, k);
  }
  const vuela = n => { if (!p || estado().quieto) return; const [a, b] = enPantalla(p); for (let i = 0; i < n; i++) chispas.push({ x: a + (i % 2 ? 7 : -7) * K, y: b + 6 * K, vx: (Math.random() - .5) * 60 - vx * 60, vy: 40 + Math.random() * 70, e: 0, v: .3 + Math.random() * .3, k: K * (.7 + Math.random() * .7) }); };

  /* ---------- pintar ---------- */
  function medir(w, h, d) { W = w; H = h; D = d; K = cielo.esGrande ? 5 : 4; cv.width = Math.round(w * d); cv.height = Math.round(h * d); caja = null; }
  function cuerpo(cx, cy, t) {
    const feliz = saluda > 0, X = c => cx + (c - CX) * K * (1 + sq * .5), Y = f => cy + (f - CY) * K * (1 - sq), ladeo = f => Math.round(inc * (CY - f) * .5), celda = (c, f, col, m = 0) => { const a = Math.round(X(c)) + ladeo(f), b = Math.round(Y(f)); cuadro(a - m, b - m, Math.round(X(c + 1)) + ladeo(f) - a + 2 * m, Math.round(Y(f + 1)) - b + 2 * m, col); };
    const vis = (f, c) => FILAS[f][c] !== '.' && !(f > 14 && !estado().quieto && Math.abs(inc) > 1 && f === 16 && (c + Math.floor(t / 90)) % 4 === 0);
    FILAS.forEach((l, f) => { for (let c = 0; c < 18; c++) if (vis(f, c)) celda(c, f, ORILLA, 2); });
    const izq = [X(2.4) + ladeo(12), Y(12.4)], der = [X(15.6) + ladeo(12), Y(12.4)];
    if (saluda) { const a = -2.2 + (estado().quieto ? 0 : Math.sin(t / 75) * .45); brazo(...izq, izq[0] + Math.cos(a) * 5 * K, izq[1] + Math.sin(a) * 5 * K); } else brazo(...izq, izq[0] - 2.6 * K, izq[1] + (Math.abs(inc) > 1 ? 1.4 : 2.6) * K);
    FILAS.forEach((l, f) => { for (let c = 0; c < 18; c++) if (vis(f, c)) celda(c, f, COL[l[c]]); });
    for (const c of [6, 11]) { // ojos
      const a = Math.round(X(c)) + ladeo(6) + (feliz ? 0 : Math.round(mira[0])), b = Math.round(Y(6)) + (feliz ? 0 : Math.round(mira[1])), e = Math.round(K), h = Math.round(K * 2);
      if (feliz) { cuadro(a - 2, b + e, 2, e, TINTA); cuadro(a, b + e - 2, e, 2, TINTA); cuadro(a + e, b + e, 2, e, TINTA); } else if (t < parpado) cuadro(a, b + h / 2, e, 2, TINTA); else { cuadro(a, b, e, h, TINTA); cuadro(a + 1, b + 1, 1, 2, '#fff', .85); }
    }
    const m = [cx + MANO[0] * K + ladeo(3), cy + MANO[1] * K]; return { m, der };
  }
  function pintar(t, { color, traz, punta }) {
    const quieto = estado().quieto, dt = Math.min(.05, ult ? (t - ult) / 1000 : .016); ult = t;
    if (caja) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect((caja[0] - 6) * D, (caja[1] - 6) * D, (caja[2] - caja[0] + 12) * D, (caja[3] - caja[1] + 12) * D); caja = null; }
    x.setTransform(D, 0, 0, D, 0, 0); const q = mover(t); ant = p || q; p = q;
    if (quieto) { vx = vy = sq = sqv = inc = 0; chispas = []; } else {
      vx = vx * .7 + (p[0] - ant[0]) / Math.max(dt, .004) / 60 * .3; vy = vy * .7 + (p[1] - ant[1]) / Math.max(dt, .004) / 60 * .3; inc += (lim(vx * .28, -2, 2) - inc) * Math.min(1, dt * 10); sqv += (-sq * 210 - sqv * 14) * dt; sq = lim(sq + sqv * dt, -.2, .28);
      if (Math.hypot(vx, vy) > 1.6 && Math.random() < dt * 60) vuela(2); else if (Math.random() < dt * 1.3) vuela(1);
      if (t > parpado + 160 && Math.random() < dt / 3) parpado = t + 130;
    }
    saluda = Math.max(0, saluda - dt * 1000);
    let [cx, cy] = enPantalla(p); if (!quieto && !tarea) { cx += Math.sin(t / 1100) * 3; cy += Math.sin(t / 700) * 5; }
    // mira la punta del lápiz mientras dibujas; si no, el puntero
    const o = punta || (tarea && !tarea.recibe ? hoja() : null); if (o) { const d = Math.hypot(o[0] - cx, o[1] - cy) || 1; mira = [mira[0] + ((o[0] - cx) / d * K * .8 - mira[0]) * .2, mira[1] + ((o[1] - cy) / d * K * .7 - mira[1]) * .2]; } else mira = [mira[0] * .94 + K * .03, mira[1] * .94];
    const [ca, cb] = [cx, cy], fuera = ca < -90 || ca > W + 90; mano = null;
    chispas = chispas.filter(c => { c.e += dt; if (c.e > c.v) return false; const k = c.e / c.v, s = c.k * (1 - k * .7); cuadro(c.x + c.vx * c.e - s / 2, c.y + c.vy * c.e - s / 2, s, s, estado().tema === 'light' ? ['#F2473F', '#DE5510', '#B8141C'][Math.min(2, k * 3 | 0)] : ['#FFD494', '#FF7529', '#C9231D'][Math.min(2, k * 3 | 0)], 1 - k * k); return true; });
    if (!fuera) {
      const { m, der } = cuerpo(ca, cb, t), lleva = tarea ? tarea.recibe && !tarea.puesta : true, late = quieto ? 0 : Math.sin(t / 420) * .5 + .5;
      if (tarea || !vuelta) { brazo(der[0], der[1], m[0] - K * 1.7, m[1] + K * 2.6); } else brazo(der[0], der[1], der[0] + 2.8 * K, der[1] + 1.2 * K);
      if (lleva && !vuelta) { const ap = tarea ? 1 : lim((t - nace) / 260, 0, 1); if (ap > .3) estrella(m[0], m[1], tarea ? tarea.color : color, tarea ? 1 : traz ? .75 : .12 + late * .2, t); }
      if (!tarea && !vuelta) mano = [m[0], m[1]];
    }
    if (tarea && !tarea.recibe) reunir(t); // el dibujo sale de la hoja, se junta y llega a sus manos
    x.globalAlpha = 1;
    if (cielo.esGrande && !tarea) { x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(cielo.ox + 6, 0, cielo.ox + 66, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, cielo.ox + 66, H); x.globalCompositeOperation = 'source-over'; }
    return !quieto;
  }
  function reunir(t) {
    const k = lim((t - tarea.t) / 640, 0, 1), h = hoja(), [cx, cy] = enPantalla(p), m = [cx + MANO[0] * K, cy + MANO[1] * K], u = io(k), a = h[0] + (m[0] - h[0]) * u, b = h[1] + (m[1] - h[1]) * u - Math.sin(Math.PI * u) * 70;
    if (tarea.trazos.length && k < .82) { const e = h[2] / Luz.AN * Math.max(.05, 1 - sale(lim(k / .8, 0, 1)) * .97); x.save(); x.translate(a, b); x.scale(e, e); x.translate(-Luz.AN / 2, -Luz.AL / 2); tarea.trazos.forEach(q => Luz.traza(x, q, estado().tema)); x.restore(); const r = h[2] * .6; toca(a - r, b - r, a + r, b + r); }
    if (k > .4 || !tarea.trazos.length) estrella(a, b, tarea.color, lim((k - .3) / .4, .2, 1), t);
  }

  return {
    medir, pintar, get ocupado() { return !!tarea; }, get mano() { return mano && [mano[0] - cielo.ox + cielo.cam, mano[1] - cielo.oy]; },
    colgar({ trazos, color, a, t, pone }) { tarea = { trazos, color, a, t, pone, de: p || casa() }; vuelta = null; saluda = 0; },
    quieta() { tarea = vuelta = null; p = null; },
    // si lo tocan, saluda
    toca(cx, cy) { if (!p || tarea) return false; const [a, b] = enPantalla(p); if (Math.abs(cx - a) > 10 * K || Math.abs(cy - b) > 10 * K) return false; saluda = 1400; sqv -= 6; vuela(6); return true; },
  };
};
