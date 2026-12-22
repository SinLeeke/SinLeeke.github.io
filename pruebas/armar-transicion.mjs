// Arma propuestas/<id>/index.html: tu sitio real con la animación de propuestas/<id>/transicion.js en el botón de tema.
// Uso: node pruebas/armar-transicion.mjs <id>. No toca index.html.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const id = process.argv[2], raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let h = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const cambia = (a, b) => { if (h.split(a).length !== 2) { console.log(`No encontré una sola vez: ${a}`); process.exit(1); } h = h.replace(a, () => b); };
cambia('<head>', '<head>\n<base href="../../">\n<!-- generado por pruebas/armar-transicion.mjs: no editar -->');
cambia("setAttribute('aria-expanded', 'false'); } bhMorph(() => {", "setAttribute('aria-expanded', 'false'); } (window.Transicion ? window.Transicion.cambiar : bhMorph)(() => {");
cambia('function bhMorph(fn) {', `document.write('<script src="propuestas/${id}/transicion.js"><\\/script>');\nfunction bhMorph(fn) {`);
fs.writeFileSync(path.join(raiz, 'propuestas', id, 'index.html'), h);
console.log(`Listo propuestas/${id}/index.html`);
