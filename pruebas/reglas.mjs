// Reglas del CSS que se rompen sin que se note en una captura. No abre el navegador. Uso: node pruebas/reglas.mjs
import fs from 'fs';
const lee = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), fallas = [];
const hojas = ['sitio/estilo.css', ...fs.readdirSync(new URL('../sitio/escenas', import.meta.url)).filter(f => f.endsWith('.css')).map(f => 'sitio/escenas/' + f)];
const espacios = s => s.replace(/\s+/g, ' ').trim();

// Cada regla con su selector, sus declaraciones, los @media que la envuelven y su línea.
function reglas(archivo) {
  const css = lee(archivo).replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')), salida = [], pila = [];
  let desde = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') { pila.push({ que: espacios(css.slice(desde, i)), en: i, cuerpo: '' }); desde = i + 1; }
    else if (c === ';' || c === '}') {
      if (pila.length) pila.at(-1).cuerpo += css.slice(desde, i) + ';';
      desde = i + 1;
      if (c === '}') { const r = pila.pop(); if (!r.que.startsWith('@')) salida.push({ sel: r.que, cuerpo: r.cuerpo, dentro: pila.map(p => p.que), donde: `${archivo}:${css.slice(0, r.en).split('\n').length}` }); }
    }
  }
  return salida;
}
const todas = hojas.flatMap(reglas);
if (todas.length < 300) fallas.push(`solo se leyeron ${todas.length} reglas: revisa el lector de CSS`);

// 1. Las mezclas de color están en dos archivos y tienen que ser iguales.
const mezclas = lee('sitio/motor.js').match(/const MEZCLAS = \{([^}]*)\}/)?.[1] ?? '', raiz = todas.find(r => r.sel === ':root' && !r.dentro.length && r.cuerpo.includes('--suave'))?.cuerpo ?? '';
for (const v of ['--suave', '--raya', '--velo']) {
  const motor = mezclas.match(new RegExp(`'${v}': '([^']*)'`))?.[1], estilo = raiz.match(new RegExp(`${v}:([^;]*);`))?.[1];
  if (!motor || !estilo || espacios(motor) !== espacios(estilo)) fallas.push(`${v} no es igual en MEZCLAS (sitio/motor.js) y en :root (sitio/estilo.css): "${motor}" y "${estilo?.trim()}". Pon el mismo valor en los dos, o el color salta al terminar de bajar`);
}

// 2. Los estilos al pasar el mouse se quedan pegados en celular.
for (const r of todas) if (r.sel.includes(':hover') && !r.dentro.some(m => /\(hover: ?hover\)/.test(m) && /\(pointer: ?fine\)/.test(m))) fallas.push(`${r.donde} "${r.sel}": ponlo dentro de @media (hover: hover) and (pointer: fine), o en celular queda pegado`);

// 3. El dibujo está detrás de estas capas: con fondo, desaparece.
const secciones = [...lee('index.html').matchAll(/<section class="escena[^"]*" id="(\w+)"/g)].map(m => '#' + m[1]);
if (secciones.length < 8) fallas.push('no se encontraron las secciones en index.html');
const capas = ['main', '#contenido', '.escena', '#proyecto', '#ventana', ...secciones];
for (const r of todas) {
  const fondo = [...r.cuerpo.matchAll(/(?:^|[;\s])background(?:-color|-image)?:([^;]*);/g)].map(m => espacios(m[1])).find(v => !/^(none|transparent)( !important)?$/.test(v));
  if (!fondo) continue;
  for (const s of r.sel.split(/,(?![^(]*\))/)) {
    const ultimo = s.trim().split(/[\s>+~]+(?![^(\[]*[)\]])/).at(-1); // a quién se le aplica
    if (!ultimo.includes('::') && capas.some(c => new RegExp(`(^|[^\\w-])${c}(?![\\w-])`).test(ultimo.replace(/\[[^\]]*\]|:(not|has)\([^)]*\)/g, '')))) fallas.push(`${r.donde} "${s.trim()}" tiene fondo (${fondo}): tapa el dibujo. El color de la pantalla se cambia en sitio/colores.js`);
  }
}

// 4. Dos curvas para todo el sitio: --sale y --hoja.
for (const r of todas) for (const [, prop, valor] of r.cuerpo.matchAll(/([\w-]+):([^;]*);/g)) {
  if ((prop === '--sale' || prop === '--hoja') && r.sel === ':root') continue;
  const curva = valor.match(/cubic-bezier\([^)]*\)|\blinear\(|\bsteps\(/)?.[0] ?? (/^(transition|animation)/.test(prop) ? valor.match(/(?<![\w-])ease(-in|-out|-in-out)?(?![\w-])/)?.[0] : null);
  if (curva) fallas.push(`${r.donde} "${r.sel}" usa ${curva}: usa var(--sale) para controles o var(--hoja) para paneles que suben`);
}

console.log(fallas.length ? fallas.join('\n') : `${todas.length} reglas de CSS revisadas, todas cumplen`); process.exit(fallas.length ? 1 : 0);
