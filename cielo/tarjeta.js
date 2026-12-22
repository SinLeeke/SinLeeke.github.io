/* Qué es una tarjeta válida. Lo usan la página del cielo, la de revisar y el servidor, así las tres dicen lo mismo.
   dibujo = {w:256, h:192, trazos:[[color, grosor, x, y, dx, dy, dx, dy…]…]}: enteros, grosor de 2 a 44, cada punto como diferencia con el anterior. */
(() => {
  'use strict';
  const ANCHO = 256, ALTO = 192, MAX_MENSAJE = 90, MAX_AUTOR = 24, TOPE = 4096;
  const bytes = o => new TextEncoder().encode(JSON.stringify(o)).length, tope = (v, m) => Math.max(0, Math.min(m, Math.round(v)));

  function codificar({ c, g, p }) {
    const r = [c, g]; let x = 0, y = 0;
    p.forEach(q => { const a = tope(q[0], ANCHO), b = tope(q[1], ALTO); if (r.length > 2 && a === x && b === y) return; r.push(a - x, b - y); x = a; y = b; });
    return r;
  }
  const decodificar = d => (d && d.trazos || []).map(t => { const p = []; let x = 0, y = 0; for (let i = 2; i < t.length; i += 2) p.push([x += t[i], y += t[i + 1]]); return { c: t[0], g: t[1], p }; });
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
  // sin saltos de línea, letras invisibles ni marcas que den vuelta el texto (la 200D se queda: une emojis)
  const texto = (v, n) => [...String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\s]+/g, ' ').replace(/[\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').trim()].slice(0, n).join('');
  // recibe lo que mandó alguien y devuelve la tarjeta limpia; lanza VACIA o GRANDE
  function validar(datos) {
    const d = datos && typeof datos === 'object' ? datos : {}, t = { mensaje: texto(d.mensaje, MAX_MENSAJE), autor: texto(d.autor, MAX_AUTOR), dibujo: limpiar(d.dibujo), color: esColor(d.color) ? d.color : 2 };
    if (t.dibujo) t.color = dominante(t.dibujo);
    if (!t.mensaje && !t.dibujo) throw Object.assign(new Error('vacía'), { code: 'VACIA' });
    if (bytes(t) >= TOPE) throw Object.assign(new Error('muy grande'), { code: 'GRANDE' });
    return t;
  }
  globalThis.Tarjeta = { ANCHO, ALTO, MAX_MENSAJE, MAX_AUTOR, TOPE, bytes, codificar, decodificar, dominante, validar };
})();
