/* Datos del cielo, solo en memoria. La vista usa leerTarjetas() y crearTarjeta(datos): para conectar un servidor se cambia
   el interior de esas dos funciones. Una tarjeta es {id, mensaje, autor, dibujo, color, estado, ejemplo, creada};
   dibujo = {w:256, h:192, trazos:[[color, grosor, x, y, dx, dy, dx, dy…]…]}: enteros, grosor de 2 a 44, cada punto como diferencia con el anterior. */
window.CieloDatos = (() => {
  'use strict';
  const ANCHO = 256, ALTO = 192, MAX_MENSAJE = 90, MAX_AUTOR = 24, TOPE = 4096;
  const bytes = o => new TextEncoder().encode(JSON.stringify(o)).length;

  /* ---------- trazos ---------- */
  // Ramer-Douglas-Peucker, pero sin dejar tramos más largos que `paso`: así la curva suavizada no se come las esquinas
  function simplificar(p, eps, paso) {
    if (p.length < 3) return p;
    const deja = new Uint8Array(p.length), pila = [[0, p.length - 1]]; deja[0] = deja[p.length - 1] = 1;
    while (pila.length) {
      const [a, b] = pila.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy); let m = 0, k = -1;
      for (let i = a + 1; i < b; i++) {
        const ex = p[i][0] - p[a][0], ey = p[i][1] - p[a][1], d = l ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey);
        if (d > m) { m = d; k = i; }
      }
      if (k > 0 && m > eps) { deja[k] = 1; pila.push([a, k], [k, b]); }
    }
    const r = [p[0]]; let ult = p[0], prev = p[0];
    for (let i = 1; i < p.length; i++) {
      if (!deja[i] && Math.hypot(p[i][0] - ult[0], p[i][1] - ult[1]) > paso && prev !== ult) { r.push(prev); ult = prev; }
      if (deja[i]) { r.push(p[i]); ult = p[i]; }
      prev = p[i];
    }
    return r;
  }
  function codificar({ c, g, p }) {
    const r = [c, g]; let x = 0, y = 0;
    p.forEach(q => { const a = Math.max(0, Math.min(ANCHO, Math.round(q[0]))), b = Math.max(0, Math.min(ALTO, Math.round(q[1]))); if (r.length > 2 && a === x && b === y) return; r.push(a - x, b - y); x = a; y = b; });
    return r;
  }
  const decodificar = d => (d && d.trazos || []).map(t => { const p = []; let x = 0, y = 0; for (let i = 2; i < t.length; i += 2) p.push([x += t[i], y += t[i + 1]]); return { c: t[0], g: t[1], p }; });
  // aprieta el dibujo hasta que la tarjeta quepa en 4 KB; null si ni así cabe
  function comprimir(trazos) {
    if (!trazos.length) return null;
    for (let eps = .7, paso = 14; eps < 5; eps *= 1.35, paso *= 1.25) {
      const d = { w: ANCHO, h: ALTO, trazos: trazos.map(t => codificar({ ...t, p: simplificar(t.p, eps, paso) })) };
      if (bytes(d) < TOPE - 640) return d; // 640: mensaje y nombre con tildes, id y fecha
    }
    return null;
  }
  const esColor = c => Number.isInteger(c) && (c >= 0 && c < 8 || c >= 0x1000000 && c <= 0x1FFFFFF); // de la fila, o inventado
  function limpiar(d) {
    if (!d || !Array.isArray(d.trazos)) return null;
    const ok = decodificar({ trazos: d.trazos.filter(t => Array.isArray(t) && t.length > 3 && t.length % 2 === 0 && t.every(Number.isInteger) && esColor(t[0]) && t[1] >= 2 && t[1] <= 44) });
    return ok.length ? { w: ANCHO, h: ALTO, trazos: ok.map(codificar) } : null;
  }
  // el color que más se nota en el dibujo: con ese brilla su estrella
  function dominante(d) {
    const s = {}; decodificar(d).forEach(({ c, g, p }) => { let l = 6; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); s[c] = (s[c] || 0) + l * Math.sqrt(g); });
    const k = Object.keys(s).sort((a, b) => s[b] - s[a]); return +(k.find(c => c !== '0') ?? k[0] ?? 2);
  }

  /* ---------- dibujos de muestra: hechos por código, con pulso de persona ---------- */
  let sem = 7; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const pulso = (p, f = 2.4) => { const a = az() * 6, b = az() * 6; return p.map(([x, y], i) => [x + Math.sin(i * .21 + a) * f + (az() - .5) * f * .25, y + Math.cos(i * .17 + b) * f + (az() - .5) * f * .25]); };
  const ar = (cx, cy, rx, ry, a = -1.7, b = 4.75, f) => { const n = Math.max(6, Math.round((rx + ry) * Math.abs(b - a) / 16)); return pulso(Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; }), f ?? Math.min(2.6, rx * .1)); };
  const li = (...v) => { const r = []; for (let i = 0; i < v.length - 2; i += 2) { const n = Math.max(1, Math.round(Math.hypot(v[i + 2] - v[i], v[i + 3] - v[i + 1]) / 11)); for (let k = i ? 1 : 0; k <= n; k++) r.push([v[i] + (v[i + 2] - v[i]) * k / n, v[i + 1] + (v[i + 3] - v[i + 1]) * k / n]); } return pulso(r, 1.7); };
  const onda = (y, x0, x1, h) => pulso(Array.from({ length: 26 }, (_, i) => [x0 + (x1 - x0) * i / 25, y + Math.sin(i * .95) * h]), 1.2);
  const D = {
    gato: [ar(128, 144, 72, 60), li(72, 106, 64, 48, 110, 88), li(148, 86, 192, 46, 188, 110), ar(104, 134, 5, 8), ar(154, 133, 5, 8), li(120, 154, 136, 154, 128, 163, 120, 154), li(128, 163, 118, 177, 104, 172), li(128, 163, 140, 177, 152, 170), li(32, 138, 78, 148), li(30, 166, 78, 161), li(180, 148, 226, 136), li(178, 161, 228, 168)],
    juego: [li(100, 36, 94, 218), li(162, 40, 158, 216), li(38, 98, 220, 94), li(36, 160, 222, 163), li(110, 110, 146, 148), li(147, 111, 112, 146), ar(66, 64, 18, 19), li(176, 48, 208, 80), li(209, 47, 175, 81), ar(65, 194, 19, 17)],
    espiral: [pulso(Array.from({ length: 100 }, (_, i) => { const a = i * .33, r = 6 + i * .92; return [120 + Math.cos(a) * r, 128 + Math.sin(a) * r * .8]; }), 1.8), li(196, 206, 214, 180, 210, 214, 232, 188)],
    dino: [li(26, 178, 56, 156, 86, 124, 116, 104, 146, 96, 156, 60, 178, 42, 216, 44, 226, 62, 198, 76, 180, 84, 186, 112, 178, 150, 172, 170, 174, 210, 152, 210, 148, 176, 112, 180, 108, 212, 86, 212, 84, 178, 56, 180, 26, 178), ar(188, 57, 4, 4), li(182, 116, 202, 122, 196, 134), li(80, 128, 82, 106, 98, 114, 104, 90, 122, 100, 130, 78, 146, 90)],
    mar: [ar(174, 82, 30, 29), li(174, 40, 175, 24), li(206, 54, 220, 42), li(216, 84, 236, 84), li(142, 54, 130, 42), li(132, 86, 112, 88), onda(150, 22, 234, 8), onda(180, 34, 226, 9), onda(208, 20, 220, 7), li(58, 138, 70, 152, 104, 150, 116, 134, 58, 138), li(86, 136, 86, 92, 112, 126, 88, 128)],
    pez: [ar(114, 134, 68, 42, -.1, 6.3), li(180, 130, 226, 94, 220, 172, 180, 138), ar(78, 124, 5, 6), li(48, 146, 64, 150, 74, 144), ar(34, 88, 9, 9), ar(22, 58, 6, 6), li(116, 116, 128, 134, 114, 152)],
    ovni: [ar(128, 76, 36, 32, 3.0, 6.4), ar(128, 90, 86, 20), ar(82, 92, 4, 4), ar(128, 98, 4, 4), ar(174, 92, 4, 4), li(94, 112, 60, 224), li(162, 112, 198, 222), ar(128, 150, 10, 10), li(128, 160, 128, 192), li(108, 158, 128, 174, 150, 156), li(112, 214, 128, 192, 146, 212)],
    lengua: [ar(128, 128, 88, 84), ar(98, 104, 6, 10), li(144, 106, 156, 96, 170, 106), ar(128, 138, 46, 34, .1, 3.05), li(134, 172, 134, 204, 146, 212, 160, 202, 158, 162), li(146, 172, 147, 194)],
    mono: [ar(112, 62, 28, 27), ar(103, 58, 3, 3), ar(121, 57, 3, 3), ar(112, 64, 13, 10, .3, 2.9), li(112, 90, 110, 166), li(110, 112, 72, 140, 66, 166), li(111, 112, 158, 98, 178, 56), li(178, 56, 166, 38), li(178, 56, 180, 32), li(178, 56, 194, 38), li(110, 166, 84, 224, 72, 224), li(110, 166, 138, 222, 152, 220), li(202, 66, 214, 58), li(204, 82, 218, 82)],
  };
  // color de cada trazo, en orden; los contornos van con pincel mediano y los detalles con el fino
  const COLOR = { gato: '222774220000', juego: '0000336336', espiral: '46', dino: '7072', mar: '11111166603', pez: '2200663', ovni: '60333117777', lengua: '100144', mono: '10013111116600' };
  const GRUESO = { gato: '111000000000', juego: '1111111111', espiral: '10', dino: '1111', mar: '11111122211', pez: '1111111', ovni: '11111000000', lengua: '111121', mono: '10001111111100' };
  const dibujo = n => D[n] ? { w: ANCHO, h: ALTO, trazos: D[n].map((p, i) => codificar({ c: +COLOR[n][i], g: [3, 6, 12, 24][GRUESO[n][i]], p: p.map(q => [128 + (q[0] - 128) * .82, q[1] * .82]) })) } : null;
  // de la más antigua a la más nueva: [mensaje es, en, dibujo, nombre es, en]
  const MUESTRAS = [
    ['Hola, soy la primera. Dejé la puerta abierta.', 'Hi, I\'m the first one. I left the door open.'],
    ['', '', 'gato'],
    ['Saludos desde el bus, vamos pasando Calama', 'Greetings from the bus, just going past Calama', '', 'asiento 23', 'seat 23'],
    ['Te toca', 'Your turn', 'juego'],
    ['Estaba probando el lápiz', 'Just testing the pen', 'espiral'],
    ['Mi hijo dice que es un dinosaurio', 'My kid says it\'s a dinosaur', 'dino'],
    ['hola', 'hello'],
    ['El champú decía: aplicar, enjuagar, repetir. Sigo en la ducha.', 'The shampoo said lather, rinse, repeat. I\'m still in the shower.', '', 'ayuda', 'help'],
    ['Aquí está nublado, así que lo arreglé', 'It\'s cloudy here, so I fixed it', 'mar'],
    ['glu', 'blub', 'pez'],
    ['Vine a ver una cosa y ya no me acuerdo cuál', 'I came here to check something and forgot what', '', 'pestaña 37', 'tab 37'],
    ['Vi uno igual en el desierto y nadie me cree', 'Saw one just like it in the desert. Nobody believes me', 'ovni'],
    ['', '', 'lengua', 'yo, un lunes', 'me, on a Monday'],
    ['Primera vez que firmo el cielo', 'First time I\'ve ever signed the sky', 'mono'],
  ].map((m, i) => ({ id: 'ej-' + String(i + 1).padStart(2, '0'), mensaje: { es: m[0], en: m[1] }, autor: { es: m[3] || '', en: m[4] || '' }, dibujo: dibujo(m[2]), estado: 'aprobada', ejemplo: true })).map((t, i) => ({ ...t, color: t.dibujo ? dominante(t.dibujo) : [1, 2, 3][i % 3] }));

  /* ---------- lo único que cambia al conectar un servidor ---------- */
  const propias = [];
  const copia = o => JSON.parse(JSON.stringify(o));
  // de la más antigua a la más nueva → GET /tarjetas
  async function leerTarjetas({ ejemplos = true } = {}) { return copia(ejemplos ? MUESTRAS.concat(propias) : propias); }
  // queda pendiente hasta que Juan la apruebe → POST /tarjetas (el servidor debe repetir esta validación)
  async function crearTarjeta(datos) {
    const texto = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
    const t = { id: 'v-' + Date.now().toString(36) + propias.length, mensaje: texto(datos.mensaje, MAX_MENSAJE), autor: texto(datos.autor, MAX_AUTOR), dibujo: limpiar(datos.dibujo), color: esColor(datos.color) ? datos.color : 2, estado: 'pendiente', ejemplo: false, creada: new Date().toISOString() };
    if (t.dibujo) t.color = dominante(t.dibujo);
    if (!t.mensaje && !t.dibujo) throw Object.assign(new Error('vacía'), { code: 'VACIA' });
    if (bytes(t) >= TOPE) throw Object.assign(new Error('muy grande'), { code: 'GRANDE' });
    propias.push(t); return copia(t);
  }
  return { MAX_MENSAJE, MAX_AUTOR, TOPE, bytes, comprimir, decodificar, dominante, leerTarjetas, crearTarjeta };
})();
