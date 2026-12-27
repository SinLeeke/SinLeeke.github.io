// La página suelta para probar el visor: las 447 butacas en un selector. ?i=21 elige una, ?solo esconde los mandos.
import { creaVisor } from '../../sitio/teatro/visor.js';
import { SALA, BUTACAS } from '../../sitio/datos/divine.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), sel = $('butaca');
const nombre = b => `${b.zona} ${b.lado ? (b.lado < 0 ? 'izq ' : 'der ') : ''}${b.fila}${b.num}`;
BUTACAS.forEach((b, i) => sel.add(new Option(nombre(b), i)));
if (q.has('solo')) document.documentElement.classList.add('solo');

try {
  const v = await creaVisor({ lienzo: $('vista'), base: '../../assets/teatro/', butacas: BUTACAS, sala: SALA, movil: matchMedia('(pointer: coarse)').matches || q.has('movil'), quieto: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
  const dice = () => { const n = v.info(); $('dato').textContent = `${n.ancho}×${n.alto} · ${n.triangulos.toLocaleString('es-CL')} triángulos · ${n.llamadas} llamadas · texturas ${n.texturasMB} MB`; };
  const va = i => { sel.value = i = (i + BUTACAS.length) % BUTACAS.length; v.sienta(i); };
  va(+q.get('i') || 0);
  sel.onchange = () => va(+sel.value); $('antes').onclick = () => va(+sel.value - 1); $('despues').onclick = () => va(+sel.value + 1);
  $('medir').onclick = async () => { $('dato').textContent = 'Midiendo…'; const f = await v.mide(); dice(); $('dato').textContent = `${f.toFixed(0)} cuadros por segundo · ` + $('dato').textContent; };
  await v.completo; v.pinta(); dice();
  window.visor = v;
} catch (e) { $('dato').textContent = 'No se pudo abrir: ' + e.message; console.error(e); }
