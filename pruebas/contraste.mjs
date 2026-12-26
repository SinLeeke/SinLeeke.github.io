// Mide los colores del sitio: 4,5:1 en texto, 3:1 en puntos, líneas y controles. Uso: node pruebas/contraste.mjs
import { COLORES, paleta, contraste, mezcla, visible, sobre } from '../sitio/colores.js';
import D from '../sitio/datos/voybus.js';
import fs from 'fs';
let mal = 0, n = 0; const pide = (que, a, b, min) => { n++; const c = contraste(a, b); if (c < min) { mal++; console.log(`MAL ${que}: ${c.toFixed(2)} (pide ${min}) ${a} sobre ${b}`); } return c; };
for (const alto of [false, true]) for (const id of Object.keys(COLORES)) for (const tema of ['claro', 'oscuro']) {
  const [f, t, q] = paleta(id, tema, alto), de = `${id} ${tema}${alto ? ' alto contraste' : ''}`, suave = mezcla(f, t, .78), tenue = mezcla(f, suave, .62);
  const r = [pide(`${de} texto`, t, f, 4.5), pide(`${de} texto suave`, suave, f, 4.5), pide(`${de} toque como texto`, q, f, 4.5), pide(`${de} texto del botón`, f, q, 4.5)];
  console.log(de.padEnd(34), 'texto', r[0].toFixed(1), 'suave', r[1].toFixed(1), 'toque', r[2].toFixed(1), 'lo que falta', contraste(tenue, f).toFixed(1), '(apagado a propósito)');
  if (id === 'voybus') { // la tierra del mapa, como en voybus-mapa.js
    const tierra = alto ? mezcla(f, t, .08) : tema === 'claro' ? mezcla(f, '#FFFFFF', .72) : mezcla(f, t, .085);
    pide(`${de} texto sobre la tierra`, t, tierra, 4.5); pide(`${de} texto suave sobre la tierra`, suave, tierra, 4.5); pide(`${de} paraderos`, mezcla(tierra, t, .72), tierra, 3);
    for (const l of D.lineas) pide(`${de} línea ${l[0]}`, visible(l[1], tierra), tierra, 3);
  }
}
for (const l of D.lineas) pide(`número de la ${l[0]}`, sobre(l[1]), l[1], 4.5);
// el teléfono usa los colores de la app: se leen del CSS
const css = fs.readFileSync(new URL('../sitio/estilo.css', import.meta.url), 'utf8'), base = {};
for (const [, sel, cuerpo] of css.matchAll(/((?:\[data-[^\]]+\]\s*)*)\.tel \{ (--papel[^}]+)\}/g)) {
  const v = { ...(sel.includes('dark') ? { ...base.claro, ...base.oscuro } : base.claro), ...Object.fromEntries([...cuerpo.matchAll(/--([\w-]+): (#\w{6})/g)].map(m => [m[1], m[2]])) }, de = `teléfono ${sel.trim() || 'claro'}`; if (!sel) base.claro = v; else if (sel.trim() === '[data-theme=dark]') base.oscuro = v;
  pide(`${de} texto`, v.t, v.papel, 4.5); pide(`${de} gris`, v.gris, v.papel, 4.5); pide(`${de} gris sobre superficie`, v.gris, v.sup, 4.5); pide(`${de} botón`, v.en, v.accion, 4.5); pide(`${de} borde`, v.borde, v.papel, 3); pide(`${de} acción`, v.accion, v.papel, 3); pide(`${de} pendiente`, v.espera, v['espera-f'], 4.5); pide(`${de} atendida`, v.bien, v['bien-f'], 4.5);
}
console.log(mal ? `${mal} de ${n} no cumplen` : `${n} pares medidos, todos cumplen`); process.exit(mal ? 1 : 0);
