/* El visor dentro de La Divine: se baja al pedir la vista (o se precarga al inicio), va encima de la sala dibujada y se suelta al salir.
   Si algo falla (sin WebGL2, sin red), no pasa nada: debajo sigue la sala dibujada. */
const BASE = new URL('../../assets/teatro/', import.meta.url).href;
let actual = null, pct = 0, pidioPre = null; // { lienzo, visor, lista, perdido }
const oyentes = new Set();
const notifica = p => { if (p > pct) { pct = p; oyentes.forEach(f => f(pct)); } };

export const lista = () => !!actual?.lista && !actual.perdido;
export const visor = () => actual?.visor ?? null;
export const progreso = () => pct;
export function escuchaCarga(fn) { oyentes.add(fn); fn(pct); return () => oyentes.delete(fn); }

export function precarga(onProgreso) {
  if (onProgreso) oyentes.add(onProgreso);
  if (pidioPre) { onProgreso?.(pct); return pidioPre; }
  pidioPre = import('./visor.js').then(m => {
    if (!m.puede()) return;
    return m.precarga({ base: BASE, movil: matchMedia('(pointer: coarse)').matches, onProgreso: notifica });
  }).catch(() => { pidioPre = null; });
  return pidioPre;
}

export function pide({ donde, etiqueta, butacas, sala, butaca, quieto, teclas, avisa }) {
  if (actual?.lienzo.isConnected) { actual.lienzo.setAttribute('aria-label', etiqueta); return; }
  suelta();
  const lienzo = document.createElement('canvas'), velo = document.createElement('div'), yo = actual = { lienzo, velo, visor: null, lista: false, perdido: false, butaca: butaca() };
  lienzo.className = 'dv-sala'; lienzo.tabIndex = -1; lienzo.setAttribute('role', 'img'); lienzo.setAttribute('aria-label', etiqueta);
  velo.className = 'dv-velo'; velo.setAttribute('aria-hidden', 'true'); donde.prepend(lienzo, velo);
  const falla = () => { if (actual === yo) suelta(); avisa(); };
  import('./visor.js').then(async m => {
    if (actual !== yo || !m.puede()) return falla();
    m.precarga({ base: BASE, movil: matchMedia('(pointer: coarse)').matches, onProgreso: notifica }).catch(() => {});
    const v = await m.creaVisor({ lienzo, base: BASE, butacas, sala, teclas, quieto, movil: matchMedia('(pointer: coarse)').matches, alPerder: si => { yo.perdido = si; avisa(); }, alFallar: falla });
    if (actual !== yo) { v.destruye(); return; }
    yo.visor = v; if (yo.marco) v.centra(...yo.marco); if (butaca() >= 0) v.sienta(butaca(), { directo: true });
    await v.completo; if (actual !== yo) return;
    notifica(1); yo.lista = true; v.sienta(butaca(), { directo: true }); avisa();
  }).catch(falla);
}
export function sienta(i, directo) { if (actual?.visor && i >= 0 && actual.visor.butaca !== i) actual.visor.sienta(i, { directo }); }
export function centra(...marco) { if (!actual) return; actual.marco = marco; actual.visor?.centra(...marco); }
export function muestra(op) {
  if (!actual) return; const l = actual.lienzo, o = lista() ? op : 0;
  l.style.opacity = o.toFixed(3); l.style.visibility = o > 0 ? '' : 'hidden'; l.style.pointerEvents = o > .9 ? '' : 'none'; l.tabIndex = o > .9 ? 0 : -1;
  actual.velo.style.opacity = l.style.opacity; actual.velo.style.visibility = l.style.visibility;
}
export function suelta() { if (!actual) return; actual.visor?.destruye(); actual.lienzo.remove(); actual.velo.remove(); actual = null; }
