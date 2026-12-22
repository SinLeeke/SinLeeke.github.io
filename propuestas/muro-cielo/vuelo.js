/* El premio: el agujero suelta la tarjeta. Cada trazo sale como un hilo de luz que da vueltas por el anillo, se estira hacia
   su lugar y ahí se vuelve a armar. Las letras del mensaje viajan como polvo encendido. */
window.crearVuelo = cv => {
  'use strict';
  const x = cv.getContext('2d'); let v = null, D = 1;
  // puntos de tinta de un texto ya puesto en la página, relativos a su tarjeta
  function letras(el, base) {
    if (!el) return []; const o = document.createElement('canvas'), c = o.getContext('2d', { willReadFrequently: true }), e = getComputedStyle(el), r = el.getBoundingClientRect(); if (!r.width) return [];
    o.width = Math.ceil(r.width); o.height = Math.ceil(r.height); c.font = `${e.fontWeight} ${e.fontSize} ${e.fontFamily}`; c.textBaseline = 'middle';
    const n = el.firstChild, s = n.data, g = document.createRange();
    for (const m of s.matchAll(/\S+/g)) { g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const q = g.getClientRects()[0]; if (!q) continue; c.save(); c.translate(q.left - r.left, q.top - r.top + q.height / 2); c.scale(q.width / (c.measureText(m[0]).width || 1), 1); c.fillText(m[0], 0, 0); c.restore(); }
    const d = c.getImageData(0, 0, o.width, o.height).data, p = [], paso = Math.max(2, Math.round(Math.sqrt(o.width * o.height / 9000)));
    for (let j = 0; j < o.height; j += paso) for (let i = 0; i < o.width; i += paso) if (d[(j * o.width + i) * 4 + 3] > 110) p.push([i + r.left - base.left, j + r.top - base.top]);
    return p;
  }
  const suave = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, DUR = 1250, COLA = 520;
  function medir() { D = Math.min(devicePixelRatio || 1, 1.5); cv.width = innerWidth * D; cv.height = innerHeight * D; }
  return {
    get activo() { return !!v; },
    lanzar({ hoyo, tarjeta, trazos, eco, t, tema, llega }) {
      medir(); cv.style.display = 'block'; const b = tarjeta.getBoundingClientRect(), h = hoyo.getBoundingClientRect(), R = h.width / 2, svg = tarjeta.querySelector('svg'), P = [], hilos = [];
      if (svg) { // de la superficie de 256 a su lugar dentro de la tarjeta
        const q = svg.getBoundingClientRect(), k = svg.viewBox.baseVal, e = q.width / k.width; let total = 0;
        trazos = trazos.map(s => s.flatMap((p, i) => { if (!i) return [p]; const o = s[i - 1], n = Math.ceil(Math.hypot(p[0] - o[0], p[1] - o[1]) / 3) || 1; return Array.from({ length: n }, (_, j) => [o[0] + (p[0] - o[0]) * (j + 1) / n, o[1] + (p[1] - o[1]) * (j + 1) / n]); })); // puntos parejos: el hilo se curva sin quiebres
        trazos.forEach(s => { total += s.length; }); const salto = Math.max(1, Math.ceil(total / 700));
        trazos.forEach(s => { const i0 = P.length; s.forEach((p, i) => { if (i % salto && i !== s.length - 1) return; P.push({ a: [(p[0] / 128 - 1) * R, (p[1] / 128 - 1) * R], b: [q.left - b.left + (p[0] - k.x) * e, q.top - b.top + (p[1] - k.y) * e] }); }); hilos.push([i0, P.length]); });
      }
      const nh = P.length, cen = { left: h.left + R, top: h.top + R }, L = letras(tarjeta.querySelector('.msg'), b), E = eco ? letras(eco, cen) : [];
      L.forEach((p, i) => { const g = i * 2.39996, k = E.length && E[Math.floor(i / L.length * E.length)]; P.push({ a: k || [Math.cos(g) * R * 1.01, Math.sin(g) * R * 1.01], b: p }); });
      P.forEach((p, i) => { p.r = Math.hypot(...p.a); p.g = Math.atan2(p.a[1], p.a[0]); p.d = (i < nh ? i / Math.max(1, nh) : ((i - nh) / Math.max(1, L.length) * .55 + (i * .618 % 1) * .45)) * COLA; if (i >= nh) p.r *= 1 + (i * .7549 % 1 - .5) * .12; });
      v = { P, hilos, nh, hoyo, tarjeta, t, tema, llega, R };
    },
    pintar(t) {
      if (!v) return false; const claro = v.tema === 'light', h = v.hoyo.getBoundingClientRect(), b = v.tarjeta.getBoundingClientRect(), cx = h.left + v.R, cy = h.top + v.R, q = t - v.t; let listos = 0;
      x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); x.globalCompositeOperation = claro ? 'source-over' : 'lighter'; x.lineCap = 'round';
      const lado = Math.sign(b.left + b.width / 2 - cx || 1);
      v.P.forEach(p => { const k = Math.max(0, Math.min(1, (q - p.d) / DUR)); if (k >= 1) listos++; const sale = Math.min(1, k * 2.4), r = p.r + (v.R * 1.24 - p.r) * (1 - Math.pow(1 - sale, 3)), g = p.g + lado * 5.6 * Math.pow(k, 1.35), u = suave(Math.max(0, (k - .26) / .74)); p.ax = p.x; p.ay = p.y; p.x = (cx + Math.cos(g) * r) * (1 - u) + (b.left + p.b[0]) * u; p.y = (cy + Math.sin(g) * r) * (1 - u) + (b.top + p.b[1]) * u; p.k = k; });
      const c = Luz.calor(1, v.tema), c2 = Luz.calor(.55, v.tema)[0];
      [[claro ? 6 : 11, c2, claro ? .12 : .16], [3.4, claro ? c[0] : c2, .9], [1.6, claro ? c[1] : c[0], 1]].forEach(([w, col, al]) => { x.lineWidth = w; x.strokeStyle = col; x.globalAlpha = al; v.hilos.forEach(([i, j]) => { x.beginPath(); x.moveTo(v.P[i].x, v.P[i].y); if (j - i < 2) x.lineTo(v.P[i].x + .1, v.P[i].y); for (let n = i + 1; n < j; n++) x.lineTo(v.P[n].x, v.P[n].y); x.stroke(); }); });
      // cada letra es una nube de estelas: la cola apunta a donde estaba hace un instante
      const dt = Math.max(4, t - (v.u || t - 16)), cola = 34 / dt; v.u = t; [[c2, .4, 1], [c[0], .9, .4]].forEach(([col, al, largo]) => { x.strokeStyle = col; x.globalAlpha = al; x.lineWidth = 1.5; x.beginPath(); for (let i = v.nh; i < v.P.length; i++) { const p = v.P[i], dx = (p.x - (p.ax ?? p.x)) * cola * largo, dy = (p.y - (p.ay ?? p.y)) * cola * largo; x.moveTo(p.x - dx, p.y - dy); x.lineTo(p.x + .1, p.y); } x.stroke(); });
      if (listos === v.P.length) { const f = v.llega; v = null; f(); setTimeout(() => { if (!v) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; } }, 90); }
      return true;
    },
  };
};
