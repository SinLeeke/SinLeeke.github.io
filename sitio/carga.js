/* Pantalla de carga: el nombre, escrito con los mismos 746 puntos que después forman cada proyecto. Se imprime de izquierda a derecha al ritmo de lo que va llegando.
   Los puntos vienen en el HTML (los escribe sitio/datos/generar-nombre.mjs), así que se ven chicos desde el primer instante, sin esperar el código.
   Al terminar no hay otra animación: sitio/intro.js recibe esos puntos donde están y los lleva a la figura de la pantalla pedida. */
import { t } from './textos.js';
import { precarga as precargaTeatro } from './teatro/vista.js';
import { trae as traeMapa } from './escenas/voybus-mapa.js';
import { TECLA, soloCorta } from './intro.js';

const raiz = document.documentElement, N = 746;
const NOMBRE = { voybus: 'voybus.nombre', divine: 'divine.nombre', ufc: 'ufc.nombre', velo: 'velo.nombre', rocas: 'rocas.nombre' };
const RITMO = 1 / .72, FRENTE = .2; // el nombre entero en 0,72 s si ya llegó todo; el frente que va imprimiendo ocupa un quinto del nombre
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const limita = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mete = (a, b, k) => a + (b - a) * k, suave = k => k * k * (3 - 2 * k);

export function iniciaCarga({ destino = '', esAbrir = false, baseLista = Promise.resolve(), alTerminar = () => {}, alCerrar = () => {} } = {}) {
  const capa = document.getElementById('carga'), cv = document.getElementById('carga-lienzo'), esDivine = destino === 'divine', ahorraDatos = !!navigator.connection?.saveData;
  if (window.__cargaFin) { clearTimeout(window.__cargaFin); window.__cargaFin = 0; }
  const cierra = () => { clearTimeout(window.__cargaLenta); raiz.classList.remove('cargando', 'carga-viva', 'carga-lenta', 'breve'); if (capa) capa.hidden = true; alCerrar(); };

  /* Con movimiento reducido, o al volver con «atrás», no hay pantalla de carga. El teatro igual se va bajando */
  if (!capa || !cv || !raiz.classList.contains('cargando') || raiz.dataset.motion === 'reduce') {
    alTerminar(); cierra(); if (!ahorraDatos || esDivine) (window.requestIdleCallback || setTimeout)(() => precargaTeatro().catch(() => {}), { timeout: 1200 }); return;
  }
  const estado = capa.querySelector('.cg-estado'), dice = (clave, datos) => { estado.textContent = t(clave, datos); };
  if (esDivine) dice('carga.teatro'); else if (esAbrir && NOMBRE[destino]) dice('carga.proyecto', { p: t(NOMBRE[destino]) }); else dice('carga.pagina');

  /* Dónde va cada punto, tal como lo dejó el CSS. u: su turno, en el orden en que se lee */
  const F = () => new Float32Array(N), X = F(), Y = F(), R = F(), U = F(), C = new Uint8Array(N), ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, chico = 1, grande = 4, color = [];
  function mide() {
    const svg = [...capa.querySelectorAll('.cg-n')].find(e => e.getClientRects().length); if (!svg) return; const r = svg.getBoundingClientRect(), { width: ancho, height: alto } = svg.viewBox.baseVal, z = r.width / ancho, dos = alto > ancho / 2; let i = 0; // z: media celda
    for (const [, x, y, h] of svg.querySelector('path').getAttribute('d').matchAll(/M(\d+) (\d+)h([\d.]+)/g)) for (let q = 0; q <= Math.round(h / 2) && i < N; q++, i++) { const a = +x + 2 * q; X[i] = r.left + a * z; Y[i] = r.top + y * z; U[i] = dos ? (a / ancho + (y > alto / 2 ? 1 : 0)) / 2 : a / ancho; }
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); chico = z * .33; grande = z * .82;
    const s = getComputedStyle(raiz); color = [getComputedStyle(svg).stroke, s.getPropertyValue('--toque').trim(), s.getPropertyValue('--tinta').trim()];
  }
  mide(); addEventListener('resize', mide, { passive: true });

  let p = 0, v = 0, llego = 0, listo = false, baseHecha = false, fin = false, antes = 0, cuadro = 0, reloj = 0, calma = 0, escribe = false;
  const callada = () => raiz.classList.contains('breve') && !raiz.classList.contains('carga-lenta'); // al recargar en la misma pestaña el nombre solo aparece si la página se demora
  function pinta(ahora) {
    cuadro = 0; if (fin) return; const real = antes ? (ahora - antes) / 1000 : 1 / 60, dt = Math.min(real, 1 / 30); antes = ahora; if (callada()) { if (listo) return entrega(); cuadro = requestAnimationFrame(pinta); return; }
    /* Va hasta donde llegó la carga, con velocidad pareja y sin frenar en seco. Mientras falta algo sigue avanzando un poco */
    reloj += real; calma = real < .045 ? calma + real : 0; escribe ||= (baseHecha && calma > .07) || reloj > .9; // la primera vez que el navegador pinta la página se traba un momento: se deja pasar con el nombre tenue a la vista, y no a media letra
    const meta = !escribe ? 0 : listo ? 9 : Math.min(.9, Math.max(llego, p + .03)); v += (limita((meta - p) * 6, 0, RITMO) - v) * (1 - Math.exp(-dt * 14)); p = Math.min(1, p + v * dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < N; i++) { const e = suave(limita((p * (1 + FRENTE) - U[i]) / FRENTE)); R[i] = mete(chico, grande, e) + grande * .3 * Math.sin(Math.PI * e); C[i] = e < .03 ? 0 : e < .86 ? 1 : 2; } // el frente es una ola del color que destaca: al pasar deja el punto entintado
    for (let c = 0; c < 3; c++) { ctx.fillStyle = color[c]; ctx.beginPath(); for (let i = 0; i < N; i++) if (C[i] === c) { ctx.moveTo(X[i] + R[i], Y[i]); ctx.arc(X[i], Y[i], R[i], 0, 6.2832); } ctx.fill(); }
    raiz.classList.add('carga-viva'); if (listo && p >= 1) return entrega(); cuadro = requestAnimationFrame(pinta);
  }
  /* Entrega los puntos donde están. El motor los dibuja iguales en el cuadro siguiente y recién ahí se va esta pantalla: no se nota el cambio */
  function entrega(ya = false) {
    if (fin) return; fin = true; clearTimeout(tope); escucha(false); removeEventListener('resize', mide); cancelAnimationFrame(cuadro); if (callada()) { alTerminar(); cierra(); return; }
    raiz.classList.add('intro'); alTerminar({ x: X, y: Y, r: R, c: C, u: U }, ya); requestAnimationFrame(() => requestAnimationFrame(() => { cierra(); cv.width = cv.height = 0; }));
  }
  /* Si alguien hace clic, baja o usa el teclado y la página ya sirve, no se le hace esperar. La tecla y el scroll siguen su camino; el toque solo corta, porque debajo todavía no se ve nada */
  const corta = e => { if (!baseHecha || e.type === 'keydown' && TECLA.has(e.key)) return; soloCorta(e); entrega(true); }, escucha = si => { const f = si ? addEventListener : removeEventListener, op = { capture: true, passive: true }; f('pointerdown', corta, op); f('wheel', corta, op); f('touchmove', corta, op); f('keydown', corta, op); };
  escucha(true); cuadro = requestAnimationFrame(pinta); const tope = setTimeout(entrega, 6000);

  /* Lo que se espera: la letra, la escena pedida y el mapa si toca. El teatro también se baja desde ya, pero solo se espera entero si la dirección es la suya */
  let partes = 0, teatro = 0; const suma = () => { llego = (++partes) / 3 * (esDivine ? .4 : .8) + teatro * (esDivine ? .6 : .2); }, conTeatro = !ahorraDatos || esDivine;
  const letra = Promise.race([document.fonts.load('600 15px "Hanken Grotesk"').then(() => document.fonts.ready), espera(1100)]).catch(() => {}), mapa = !destino || destino === 'voybus' ? Promise.race([traeMapa().catch(() => {}), espera(1400)]) : Promise.resolve();
  const base = Promise.all([Promise.resolve(baseLista).catch(() => {}), letra, mapa].map(q => q.then(suma))).then(() => { baseHecha = true; });
  const sala = conTeatro ? Promise.race([precargaTeatro(q => { teatro = q; }).catch(() => {}), espera(esDivine ? 4000 : raiz.classList.contains('breve') ? 0 : 1100)]) : Promise.resolve();
  Promise.all([base, sala]).then(() => { listo = true; });
}
