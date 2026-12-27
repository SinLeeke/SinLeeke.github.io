// El español y el inglés tienen las mismas claves, el HTML dice lo mismo que el diccionario y no queda ningún texto suelto. Uso: node pruebas/textos.mjs
import fs from 'fs';
globalThis.document = { documentElement: { dataset: { lang: 'es' } } };
const { TEXTOS } = await import('../sitio/textos.js'), lee = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), fallas = [];
const claves = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? claves(v, `${p}${k}.`) : [[p + k, v]]), es = new Map(claves(TEXTOS.es)), en = new Map(claves(TEXTOS.en));
for (const k of es.keys()) if (!en.has(k)) fallas.push(`falta en inglés: ${k}`); for (const k of en.keys()) if (!es.has(k)) fallas.push(`falta en español: ${k}`);
for (const [k, v] of es) { const q = s => (s?.match(/\{\w+\}/g) || []).sort().join(); if (q(v) !== q(en.get(k))) fallas.push(`datos distintos en ${k}`); }
for (const [l, m] of [['es', es], ['en', en]]) for (const [k, v] of m) { if (/[—–!¡]/.test(v)) fallas.push(`${l} ${k}: raya o exclamación`); if (l === 'es' && /\bbus(es)?\b/i.test(v)) fallas.push(`${k}: dice bus`); }
const html = lee('index.html'); for (const [, k, x] of html.matchAll(/data-t="([\w.]+)"[^>]*>([^<]*)</g)) if (x && x !== es.get(k)) fallas.push(`index.html ${k}: "${x}" no es "${es.get(k)}"`);
/* Las claves usadas: las escritas enteras y las que se arman por partes. */
const lista = dir => fs.readdirSync(new URL('../' + dir, import.meta.url)).filter(f => f.endsWith('.js')).map(f => `${dir}/${f}`);
const archivos = Object.fromEntries(['index.html', ...lista('sitio'), ...lista('sitio/escenas'), ...lista('sitio/datos')].filter(f => f !== 'sitio/textos.js').map(f => [f, lee(f)])), codigo = Object.values(archivos).join('\n');
const deEscena = id => Object.entries(archivos).filter(([f]) => new RegExp(`sitio/escenas/${id}[.-]`).test(f)).map(([, x]) => x).join('\n'), dicho = (x, v) => new RegExp(`['"\`](e\\.)?${v}['"\`]`).test(x);
const escapa = s => s.replace(/[.*+?^()|[\]\\{}$]/g, '\\$&'), moldes = []; // `rocas.r.${id}` sirve para rocas.r.lo-que-sea; `no.${x}` sin escena delante, no
for (const [, m] of codigo.matchAll(/[`"]([a-z]+\.(?:[\w.]|\$\{[^{}`]*\})*?\$\{[^{}`]*\}(?:[\w.]|\$\{[^{}`]*\})*)[`"]/g)) {
  const partes = m.split(/\$\{([^{}]*)\}/); if (/^[a-z]+\.e\.$/.test(partes[0])) continue; // las frases de estado se miran abajo, una por una
  moldes.push(new RegExp('^' + partes.map((x, i) => i % 2 ? '[\\w-]+' : escapa(x)).join('') + '$'));
}
const usada = k => {
  const [id, grupo, ...resto] = k.split('.'), suyo = deEscena(id);
  if (new RegExp(`['"\`]${escapa(k)}['"\`]`).test(codigo)) return true;
  if (grupo === 'e') return dicho(suyo, resto[0]); // dice('<id>', `e.${c}`): la frase tiene que aparecer en su escena
  if (suyo.includes(`hojaDe('${id}'`)) { // la hoja del proyecto: <id>.nombre, <id>.frase y <id>.p.*
    if (!resto.length && (grupo === 'nombre' || grupo === 'frase')) return true;
    if (grupo === 'p') return resto[0] === 'capturas' ? dicho(suyo, resto[1]) : archivos['sitio/hoja.js'].includes('${p}' + resto[0]) || dicho(archivos['sitio/hoja.js'] + suyo, resto[0]);
  }
  return moldes.some(m => m.test(k));
};
for (const k of es.keys()) if (!usada(k)) fallas.push(`sin uso: ${k}`);
for (const [, k] of codigo.matchAll(/data-t(?:-aria|-alt)?="([\w.]+)"/g)) if (!es.has(k)) fallas.push(`no existe: ${k}`);
console.log(fallas.length ? fallas.join('\n') : `${es.size} textos iguales en los dos idiomas`); process.exit(fallas.length ? 1 : 0);
