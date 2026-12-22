/* Datos del cielo: leer las tarjetas aprobadas y mandar una nueva. Tu tarjeta pendiente se recuerda en este navegador, para que la sigas viendo. */
window.CieloDatos = (() => {
  'use strict';
  const { ANCHO, ALTO, TOPE, bytes, codificar, validar } = Tarjeta, C = window.CIELO, MIAS = 'jj-cielo-mias', DIAS = 30 * 864e5;
  const falla = code => Object.assign(new Error(code), { code });

  /* ---------- el dibujo, apretado hasta que quepa ---------- */
  // Ramer-Douglas-Peucker, pero sin dejar tramos más largos que `paso`: así la curva suavizada no se come las esquinas
  function simplificar(p, eps, paso) {
    if (p.length < 3) return p;
    const deja = new Uint8Array(p.length), pila = [[0, p.length - 1]]; deja[0] = deja[p.length - 1] = 1;
    while (pila.length) {
      const [a, b] = pila.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy); let m = 0, k = -1;
      for (let i = a + 1; i < b; i++) {
        const ex = p[i][0] - p[a][0], ey = p[i][1] - p[a][1], d = l ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey);
        if (d > m) { m = d; k = i; }
      }
      if (k > 0 && m > eps) { deja[k] = 1; pila.push([a, k], [k, b]); }
    }
    const r = [p[0]]; let ult = p[0], prev = p[0];
    for (let i = 1; i < p.length; i++) {
      if (!deja[i] && Math.hypot(p[i][0] - ult[0], p[i][1] - ult[1]) > paso && prev !== ult) { r.push(prev); ult = prev; }
      if (deja[i]) { r.push(p[i]); ult = p[i]; }
      prev = p[i];
    }
    return r;
  }
  function comprimir(trazos) {
    if (!trazos.length) return null;
    for (let eps = .7, paso = 14; eps < 5; eps *= 1.35, paso *= 1.25) {
      const d = { w: ANCHO, h: ALTO, trazos: trazos.map(t => codificar({ ...t, p: simplificar(t.p, eps, paso) })) };
      if (bytes(d) < TOPE - 640) return d; // 640: mensaje y nombre con tildes
    }
    return null;
  }

  /* ---------- freno a los robots: se pide recién cuando alguien empieza una tarjeta ---------- */
  let robot, puesto;
  const traeRobot = () => robot ||= new Promise((ok, mal) => {
    window.alCieloRobot = () => ok(window.turnstile);
    const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=alCieloRobot'; s.async = true; s.onerror = () => { robot = null; s.remove(); mal(falla('ROBOT')); }; document.head.append(s);
  });
  async function ficha() {
    const T = await traeRobot(), d = document.documentElement.dataset;
    return new Promise((ok, mal) => {
      if (puesto !== undefined) T.remove(puesto);
      puesto = T.render('#robot', { sitekey: C.llave, action: 'firmar', appearance: 'interaction-only', theme: d.theme, language: d.lang, size: 'flexible', callback: ok, 'error-callback': () => { mal(falla('ROBOT')); return true; }, 'timeout-callback': () => mal(falla('ROBOT')) });
    });
  }

  /* ---------- las mías ---------- */
  const mias = () => { try { return JSON.parse(localStorage.getItem(MIAS) || '[]').filter(t => t && t.id && Date.now() - Date.parse(t.creada) < DIAS); } catch (_) { return []; } };
  const recuerda = l => { try { localStorage.setItem(MIAS, JSON.stringify(l.slice(-6))); } catch (_) { /* sin almacenamiento, dura lo que dure la visita */ } };

  /* ---------- servidor ---------- */
  const pide = async (ruta, o) => { let r; try { r = await fetch(C.api + ruta, { ...o, signal: AbortSignal.timeout(15000) }); } catch (_) { throw falla('RED'); } const j = await r.json().catch(() => ({})); if (!r.ok) throw falla(j.error || 'RED'); return j; };
  let guardadas;
  // de la más antigua a la más nueva; las mías que siguen pendientes van al final
  async function leerTarjetas() {
    guardadas ||= pide('/tarjetas', mias().length ? { cache: 'no-cache' } : {}).catch(e => { guardadas = null; throw e; });
    const l = await guardadas, ya = new Set(l.map(t => t.id)), m = mias(), faltan = m.filter(t => !ya.has(t.id)); if (faltan.length !== m.length) recuerda(faltan);
    return structuredClone([...l, ...faltan]);
  }
  async function crearTarjeta(datos) {
    const t = validar(datos), token = await ficha(), n = await pide('/tarjetas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...t, token }) });
    recuerda([...mias(), n]); return structuredClone(n);
  }
  return { comprimir, leerTarjetas, crearTarjeta, prepara: () => traeRobot().catch(() => {}) };
})();
