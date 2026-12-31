// Escribe «Juan José» con 746 puntos, los mismos que después forman cada proyecto, y lo deja en la pantalla de carga de index.html.
// Va en el HTML para que se vea desde el primer instante, sin esperar la letra ni el código. sitio/carga.js lee de ahí dónde va cada punto.
// Uso: PW=<carpeta con playwright-core> node sitio/datos/generar-nombre.mjs [--ver lamina.png]
import { createRequire } from 'module'; import { pathToFileURL, fileURLToPath } from 'url'; import fs from 'fs';
const { chromium } = createRequire(process.env.PW ? pathToFileURL(process.env.PW + '/') : import.meta.url)('playwright-core');
const aqui = f => fileURLToPath(new URL(f, import.meta.url)), letra = fs.readFileSync(aqui('../fuentes/hanken-grotesk.woff2')).toString('base64');
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), p = await b.newPage();
await p.setContent(`<style>@font-face{font-family:H;src:url(data:font/woff2;base64,${letra});font-weight:400 700}</style>`);
const hecho = await p.evaluate(async () => {
  const N = 746, P = 400; await document.fonts.load('700 100px H');
  /* La rejilla es la del fondo: filas alternadas, corridas media celda. Se prueba con distintos tamaños y corrimientos y gana el que deja las letras más limpias con 746 puntos justos. */
  const arma = (lineas, pesos, seps) => {
    let gana = null;
    for (const peso of pesos) for (const sep of seps) {
      const e = document.createElement('canvas'); e.width = 2600; e.height = 520 + (lineas.length - 1) * P; const q = e.getContext('2d', { willReadFrequently: true }), W = e.width, H = e.height; q.font = `${peso} ${P}px H`; q.letterSpacing = `${sep}px`; lineas.forEach((l, i) => q.fillText(l, 40, 420 + i * P));
      const d = q.getImageData(0, 0, W, H).data, I = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { s += d[(y * W + x) * 4 + 3] / 255; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s; } }
      const cubre = (x, y, r) => { const a = Math.max(0, Math.round(x - r)), z = Math.min(W, Math.round(x + r)), c = Math.max(0, Math.round(y - r)), f = Math.min(H, Math.round(y + r)); return (I[f * (W + 1) + z] - I[c * (W + 1) + z] - I[f * (W + 1) + a] + I[c * (W + 1) + a]) / ((z - a) * (f - c) || 1); };
      for (let s = 15.5; s <= 19; s += .25) for (let oy = 0; oy < s; oy += s / 8) for (let ox = 0; ox < s; ox += s / 8) {
        const l = []; for (let j = 0; (j + .5) * s + oy < H; j++) for (let c = 0; c * s + ox < W; c++) { const k = cubre((c + (j & 1) * .5) * s + ox, (j + .5) * s + oy, s * .42); if (k > .05) l.push([k, 2 * c + (j & 1), j]); }
        if (l.length < N) continue; l.sort((m, n) => n[0] - m[0]); const corte = l[N - 1][0]; if (corte < .36 || corte > .6) continue;
        const v = l.slice(0, N), hay = new Set(v.map(m => m[1] + 4096 * m[2])), vecinos = m => [[2, 0], [-2, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].reduce((n, [x, y]) => n + hay.has(m[1] + x + 4096 * (m[2] + y)), 0), solos = v.reduce((n, m) => n + (vecinos(m) < 2 ? 1 : vecinos(m) < 3 ? .12 : 0), 0);
        const cuenta = []; v.forEach(m => { cuenta[m[2]] = (cuenta[m[2]] || 0) + 1; }); let flecos = 0; cuenta.forEach((n, j) => { if ((cuenta[j + 1] || 0) < 5 && n < .55 * (cuenta[j - 1] || 0)) flecos += 4; }); // una última fila de dos o tres puntos bajo cada letra se ve como un error
        const huecos = l.slice(N).reduce((n, m) => n + (vecinos(m) >= 5 ? 1 : 0), 0), nota = v.reduce((n, m) => n + m[0], 0) / N * 60 - l.slice(N).reduce((n, m) => n + m[0], 0) * .12 - solos * 1.4 - huecos * 2 - flecos; if (!gana || nota > gana.nota) gana = { nota, peso, sep, s, corte, solos, huecos, v };
      }
    }
    const { v } = gana, x0 = Math.min(...v.map(m => m[1])), y0 = Math.min(...v.map(m => m[2])), filas = new Map(); let ancho = 0, alto = 0;
    for (const [, x, y] of v) { const X = x - x0 + 1, Y = 2 * (y - y0) + 1; ancho = Math.max(ancho, X + 1); alto = Math.max(alto, Y + 1); filas.set(Y, [...(filas.get(Y) || []), X]); }
    /* Cada tramo seguido es una raya con guiones de largo cero y punta redonda: 746 círculos en 3 KB. La medida es media celda. */
    let t = ''; for (const [y, l] of [...filas].sort((m, n) => m[0] - n[0])) { l.sort((m, n) => m - n); for (let i = 0; i < l.length;) { let j = i; while (l[j + 1] === l[j] + 2) j++; t += `M${l[i]} ${y}h${l[j] - l[i] || '.1'}`; i = j + 1; } }
    delete gana.v; return { ancho, alto, t, ...gana };
  };
  return [arma(['Juan José'], [600, 700], [0, 6, 12, 18]), arma(['Juan', 'José'], [600, 700], [0, 6, 12, 18])];
});
const [una, dos] = hecho; for (const { t, ...r } of hecho) { const n = [...t.matchAll(/h([\d.]+)/g)].reduce((s, m) => s + Math.round(m[1] / 2) + 1, 0); console.log(n, 'puntos', JSON.stringify(r), t.length, 'letras'); if (n !== 746) throw Error('no son 746'); }
const f = aqui('../../index.html'); let html = fs.readFileSync(f, 'utf8'); const pon = (clase, r) => { const re = new RegExp(`(<svg class="cg-n ${clase}"[^>]*? viewBox=")[^"]*("[^>]*><path d=")[^"]*(")`); if (!re.test(html)) throw Error(`falta el svg .${clase} en index.html`); html = html.replace(re, `$10 0 ${r.ancho} ${r.alto}$2${r.t}$3`); };
const ver = process.argv.indexOf('--ver'); if (ver > 0) { const s = (r, w) => `<svg viewBox="0 0 ${r.ancho} ${r.alto}" width="${w}" style="display:block;margin:0 0 40px"><path d="${r.t}" fill="none" stroke="#0B2A3A" stroke-width="1.64" stroke-linecap="round" stroke-dasharray="0 1.999"/></svg>`; await p.setViewportSize({ width: 1240, height: 720 }); await p.setContent(`<body style="margin:40px;background:#B9E0F5">${s(una, 1150)}${s(dos, 340)}`); await p.screenshot({ path: process.argv[ver + 1] }); } else { pon('en-una', una); pon('en-dos', dos); fs.writeFileSync(f, html); }
await b.close();
