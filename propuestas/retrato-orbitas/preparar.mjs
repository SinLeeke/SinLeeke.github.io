// Convierte la foto en el mapa que lee el shader: a la izquierda el tono, a la derecha la distancia a la silueta.
// Sólo cambia tamaño y contraste; no mueve ni inventa rasgos. Uso: node propuestas/retrato-orbitas/preparar.mjs
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';
const dir = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(pathToFileURL((process.env.PW || 'C:/Users/Juan/.agents/skills/diseno-pasadas/scripts') + '/'));
const { chromium } = require('playwright-core');
const foto = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, '../foto/juan-recorte.png')).toString('base64');
const b = await chromium.launch({ channel: 'chromium' }), p = await b.newPage();
const url = await p.evaluate(async foto => {
  const CX = 197, CY = 152, H = 130, K = 2, N = H * 2 * K, W = 400; // centro de las órbitas: la punta de la nariz
  const im = new Image(); im.src = foto; await im.decode();
  const c = document.createElement('canvas'); c.width = c.height = W;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, W, W).data, L = new Float32Array(W * W), hard = new Float32Array(W * W);
  for (let i = 0; i < W * W; i++) { hard[i] = d[i * 4 + 3] > 230 ? 1 : 0; L[i] = (.35 * d[i * 4] + .55 * d[i * 4 + 1] + .1 * d[i * 4 + 2]) / 255; }
  const blur = (src, s, w) => { // gaussiana que ignora lo transparente
    const R = Math.ceil(s * 3), g = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * s * s)));
    const pass = (v, dx, dy) => {
      const o = new Float32Array(W * W);
      for (let y = 0; y < W; y++) for (let q = 0; q < W; q++) {
        let a = 0;
        for (let k = -R; k <= R; k++) { const X = q + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < W && Y < W) a += v[Y * W + X] * g[k + R]; }
        o[y * W + q] = a;
      }
      return o;
    };
    const n = pass(pass(src.map((v, i) => v * w[i]), 1, 0), 0, 1), m = pass(pass(w, 1, 0), 0, 1);
    return n.map((v, i) => m[i] > 1e-4 ? v / m[i] : 0);
  };
  const fino = blur(L, .55, hard), medio = blur(L, 2.2, hard), ancho = blur(L, 13, hard);
  const T = fino.map((v, i) => Math.max(0, Math.min(1, v + .95 * (v - medio[i]) + .22 * (v - ancho[i]))));
  const S = new Float32Array(W * W), R = 14;
  for (let y = 0; y < W; y++) for (let q = 0; q < W; q++) {
    const me = hard[y * W + q]; let m = R;
    for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) {
      const X = Math.min(W - 1, Math.max(0, q + k)), Y = Math.min(W - 1, Math.max(0, y + j));
      if (hard[Y * W + X] !== me) m = Math.min(m, Math.hypot(j, k) - .5);
    }
    S[y * W + q] = .5 + (me ? 1 : -1) * m / R / 2;
  }
  const SS = blur(S, 1.6, new Float32Array(W * W).fill(1));
  const pesos = t => [(-t + 2 * t * t - t ** 3) / 2, (2 - 5 * t * t + 3 * t ** 3) / 2, (t + 4 * t * t - 3 * t ** 3) / 2, (-t * t + t ** 3) / 2];
  const cub = (v, X, Y) => { // Catmull-Rom
    const ix = Math.floor(X), iy = Math.floor(Y), a = pesos(X - ix), e = pesos(Y - iy); let s = 0;
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) s += a[k] * e[j] * v[Math.min(W - 1, Math.max(0, iy + j - 1)) * W + Math.min(W - 1, Math.max(0, ix + k - 1))];
    return s;
  };
  const o = document.createElement('canvas'); o.width = N * 2; o.height = N;
  const ox = o.getContext('2d'), id = ox.createImageData(N * 2, N);
  const pon = (u, y, v) => { const i = (y * N * 2 + u) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = Math.max(0, Math.min(255, v * 255)); id.data[i + 3] = 255; };
  for (let y = 0; y < N; y++) for (let q = 0; q < N; q++) {
    const X = CX - H + (q + .5) / K - .5, Y = CY - H + (y + .5) / K - .5;
    pon(q, y, cub(T, X, Y)); pon(q + N, y, cub(SS, X, Y));
  }
  ox.putImageData(id, 0, 0);
  return o.toDataURL('image/webp', .86);
}, foto);
await b.close();
fs.writeFileSync(path.join(dir, 'mapa.js'), '// generado por preparar.mjs desde propuestas/foto/juan-recorte.png\nwindow.MAPA = "' + url + '";\n');
if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
console.log((url.length / 1024).toFixed(1) + ' KB');
