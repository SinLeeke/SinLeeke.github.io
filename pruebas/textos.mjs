// El español y el inglés tienen las mismas claves, el HTML dice lo mismo que el diccionario y no queda ningún texto suelto. Uso: node pruebas/textos.mjs
import fs from 'fs';
globalThis.document = { documentElement: { dataset: { lang: 'es' } } };
const { TEXTOS } = await import('../sitio/textos.js'), lee = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), fallas = [];
const claves = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? claves(v, `${p}${k}.`) : [[p + k, v]]), es = new Map(claves(TEXTOS.es)), en = new Map(claves(TEXTOS.en));
for (const k of es.keys()) if (!en.has(k)) fallas.push(`falta en inglés: ${k}`); for (const k of en.keys()) if (!es.has(k)) fallas.push(`falta en español: ${k}`);
for (const [k, v] of es) { const q = s => (s?.match(/\{\w+\}/g) || []).sort().join(); if (q(v) !== q(en.get(k))) fallas.push(`datos distintos en ${k}`); }
for (const [l, m] of [['es', es], ['en', en]]) for (const [k, v] of m) { if (/[—–!¡]/.test(v)) fallas.push(`${l} ${k}: raya o exclamación`); if (l === 'es' && /\bbus(es)?\b/i.test(v)) fallas.push(`${k}: dice bus`); }
const html = lee('index.html'); for (const [, k, x] of html.matchAll(/data-t="([\w.]+)"[^>]*>([^<]*)</g)) if (x && x !== es.get(k)) fallas.push(`index.html ${k}: "${x}" no es "${es.get(k)}"`);
const codigo = html + ['sitio/sitio.js', 'sitio/hoja.js', 'sitio/motor.js', ...fs.readdirSync(new URL('../sitio/escenas', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'sitio/escenas/' + f)].map(lee).join('').replaceAll('${id}.p.', '');
for (const k of es.keys()) { const partes = k.split('.'); if (!codigo.includes(k) && !codigo.includes(partes.slice(0, -1).join('.') + '.${') && !codigo.includes(`'${partes.at(-1)}'`) && !['titulo'].includes(k)) fallas.push(`sin uso: ${k}`); }
for (const [, k] of codigo.matchAll(/data-t(?:-aria|-alt)?="([\w.]+)"/g)) if (!es.has(k)) fallas.push(`no existe: ${k}`);
console.log(fallas.length ? fallas.join('\n') : `${es.size} textos iguales en los dos idiomas`); process.exit(fallas.length ? 1 : 0);
