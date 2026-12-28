/* Los dibujos de las visitas: traer los aprobados y mandar uno nuevo. Se guardan en Cloudflare (nube/) y ninguno se ve hasta que Juan lo aprueba.
   Un trazo es { c, g, p }: color '#rrggbb', grosor de 2 a 44 y puntos [x, y] en una hoja de 256 × 192. tarjeta.js es la misma revisión que hace el servidor. */
import '../../cielo/tarjeta.js';
const { ANCHO, ALTO, TOPE, MAX_MENSAJE, MAX_AUTOR, bytes, codificar, decodificar, validar } = globalThis.Tarjeta, AQUI = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = AQUI ? '/__visitas' : 'https://cielo.sinleeke.workers.dev', LLAVE = AQUI ? '1x00000000000000000000AA' : '0x4AAAAAAG9A_BXya9WghTyL'; // públicas; en este computador, pruebas/servidor.mjs hace de servidor y no se guarda nada
const MIAS = 'jj-visitas', DIAS = 30 * 864e5, PROPIO = 0x1000000, VIEJOS = ['#17191c', '#c87a00', '#de5510', '#c2131b', '#d3357c', '#6a48d6', '#0b7dbb', '#1c8a4c'];
export { ANCHO, ALTO, MAX_MENSAJE, MAX_AUTOR };
const falla = clave => Object.assign(new Error(clave), { clave }), numero = c => PROPIO + parseInt(c.slice(1), 16), color = n => n >= PROPIO ? '#' + (n - PROPIO).toString(16).padStart(6, '0') : VIEJOS[n] || VIEJOS[0];
const abre = d => ({ id: d.id, mensaje: d.mensaje, autor: d.autor, creada: d.creada, espera: d.estado === 'pendiente', trazos: decodificar(d.dibujo).map(t => ({ ...t, c: color(t.c) })) });

/* Quita puntos que no se notan (Ramer-Douglas-Peucker), sin dejar tramos más largos que `paso`, para que la curva no se coma las esquinas */
function simplifica(p, eps, paso) {
  if (p.length < 3) return p; const deja = new Uint8Array(p.length), pila = [[0, p.length - 1]]; deja[0] = deja[p.length - 1] = 1;
  while (pila.length) { const [a, b] = pila.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const ex = p[i][0] - p[a][0], ey = p[i][1] - p[a][1], d = l ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey); if (d > m) { m = d; k = i; } } if (k > 0 && m > eps) { deja[k] = 1; pila.push([a, k], [k, b]); } }
  const r = [p[0]]; let ult = p[0], prev = p[0]; for (let i = 1; i < p.length; i++) { if (!deja[i] && Math.hypot(p[i][0] - ult[0], p[i][1] - ult[1]) > paso && prev !== ult) { r.push(prev); ult = prev; } if (deja[i]) { r.push(p[i]); ult = p[i]; } prev = p[i]; } return r;
}
function aprieta(trazos) { for (let eps = .7, paso = 14; eps < 5; eps *= 1.35, paso *= 1.25) { const d = { w: ANCHO, h: ALTO, trazos: trazos.map(t => codificar({ c: numero(t.c), g: Math.round(t.g), p: simplifica(t.p, eps, paso) })) }; if (bytes(d) < TOPE - 640) return d; } return null; }
/* ¿Cabe este dibujo en una tarjeta? Se pregunta después de cada trazo */
export const cabe = trazos => !trazos.length || !!aprieta(trazos);

/* El freno a los robots (Turnstile) se pide recién cuando alguien empieza a dibujar */
let robot, puesto;
const traeRobot = () => robot ||= new Promise((ok, mal) => { window.alVisitasRobot = () => ok(window.turnstile); const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=alVisitasRobot'; s.async = true; s.onerror = () => { robot = null; s.remove(); mal(falla('ROBOT')); }; document.head.append(s); });
export const prepara = () => traeRobot().catch(() => {});
async function ficha(caja) { const T = await traeRobot(), d = document.documentElement.dataset; return new Promise((ok, mal) => { if (puesto !== undefined) T.remove(puesto); puesto = T.render(caja, { sitekey: LLAVE, action: 'firmar', appearance: 'interaction-only', theme: d.theme, language: d.lang, size: 'flexible', callback: ok, 'error-callback': () => { mal(falla('ROBOT')); return true; }, 'timeout-callback': () => mal(falla('ROBOT')) }); }); }

/* Los que mandaste desde este navegador se recuerdan 30 días, para que los veas mientras esperan */
const mias = () => { try { return JSON.parse(localStorage.getItem(MIAS) || '[]').filter(t => t?.id && Date.now() - Date.parse(t.creada) < DIAS); } catch { return []; } }, recuerda = l => { try { localStorage.setItem(MIAS, JSON.stringify(l.slice(-6))); } catch { /* sin permiso para guardar */ } };
async function pide(o) { let r; try { r = await fetch(`${API}/tarjetas`, { ...o, signal: AbortSignal.timeout(15000) }); } catch { throw falla('RED'); } const j = await r.json().catch(() => null); if (!r.ok || !j) throw falla(['MUCHAS', 'ROBOT', 'LLENO'].includes(j?.error) ? j.error : 'RED'); return j; }
/* Los dibujos, del más nuevo al más antiguo, con los tuyos que esperan primero. Falla con .clave 'RED' */
export async function lee() { const l = await pide(mias().length ? { cache: 'no-cache' } : {}), ya = new Set(l.map(t => t.id)), faltan = mias().filter(t => !ya.has(t.id)); recuerda(faltan); return [...l, ...faltan].reverse().map(abre).filter(t => t.trazos.length); }
/* Manda un dibujo. `caja` es donde aparece el freno a los robots si hay que tocar algo. Falla con .clave: 'RED', 'MUCHAS', 'ROBOT' o 'LLENO' */
export async function envia({ trazos, mensaje = '', autor = '' }, caja) { const t = validar({ mensaje, autor, dibujo: aprieta(trazos) }), token = await ficha(caja), n = await pide({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...t, token }) }); recuerda([...mias(), n]); return abre(n); }
