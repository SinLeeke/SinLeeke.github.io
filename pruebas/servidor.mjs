// Servidor estático mínimo para las pruebas: el de Python rechaza conexiones con varios navegadores a la vez.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { gzipSync } from 'zlib';
import { fileURLToPath } from 'url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.json': 'application/json', '.woff2': 'font/woff2', '.webm': 'video/webm', '.mp4': 'video/mp4' };
export const servir = (dir = raiz) => new Promise(ok => {
  const s = http.createServer((q, r) => {
    let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html';
    if (!f.startsWith(dir)) { r.writeHead(403).end(); return; }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404).end(); return; } const t = TIPO[path.extname(f)] || 'application/octet-stream', z = /text|json|svg/.test(t) && /gzip/.test(q.headers['accept-encoding'] || ''); // comprime como GitHub Pages
      r.writeHead(200, { 'content-type': t, 'cache-control': 'max-age=600', ...(z ? { 'content-encoding': 'gzip' } : {}) }).end(z ? gzipSync(d) : d); });
  }).listen(0, '127.0.0.1', () => ok({ url: `http://localhost:${s.address().port}/`, cerrar: () => { s.closeAllConnections(); s.close(); } }));
});
