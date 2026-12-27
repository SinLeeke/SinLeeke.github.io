/* Guarda las tarjetas del cielo en D1. Nadie ve una tarjeta hasta que se aprueba en /revisar.
   GET  /tarjetas                  las aprobadas, de la más antigua a la más nueva
   POST /tarjetas                  deja una pendiente (freno a robots, límite por visita y validación)
   GET  /revisar                   la página para aprobar; pide la clave una vez y la recuerda 90 días
   No se guarda la IP ni ningún dato de quien visita: solo lo que escribió y dibujó. */
import '../../cielo/tarjeta.js';
import PAGINA from './revisar.html';

const { validar } = globalThis.Tarjeta, MUESTRA = 120, COLA = 300, DIAS_SESION = 90, DIAS_RECHAZO = 7, CAMPOS = 'id, mensaje, autor, dibujo, color, estado, creada';
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
const error = (codigo, status, h) => json({ error: codigo }, status, h), tarjeta = f => ({ ...f, dibujo: f.dibujo ? JSON.parse(f.dibujo) : null });
const ip = q => q.headers.get('cf-connecting-ip') || 'local', cabe = async (limite, clave) => !limite || (await limite.limit({ key: clave })).success;

async function cuerpo(q, max) {
  if (+q.headers.get('content-length') > max) throw 'GRANDE'; const t = await q.text(); if (t.length > max) throw 'GRANDE';
  try { return JSON.parse(t); } catch { throw 'MAL'; }
}

/* ---------- público ---------- */
/* Desde dónde se puede firmar: el sitio y, si está OTROS (direcciones separadas por espacio), la de prueba y el dominio propio */
const permitido = (origen, env) => !!origen && [env.SITIO, ...(env.OTROS || '').split(/\s+/)].includes(origen);
async function esPersona(token, q, env) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const f = new FormData(); f.set('secret', env.ROBOT_SECRETA); f.set('response', token); f.set('remoteip', ip(q));
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f }).then(x => x.json()).catch(() => ({}));
  // el token tiene que venir de la misma dirección que firma, no de cualquiera de las permitidas
  return r.success === true && (env.PRUEBA === '1' || r.hostname === new URL(q.headers.get('origin')).hostname);
}
async function lee(env, h) {
  const { results } = await env.CIELO.prepare(`SELECT ${CAMPOS} FROM tarjetas WHERE estado = 'aprobada' ORDER BY creada DESC LIMIT ${MUESTRA}`).all();
  return json(results.reverse().map(tarjeta), 200, { ...h, 'cache-control': 'public, max-age=30' });
}
async function crea(q, env, h) {
  if (!permitido(q.headers.get('origin'), env)) return error('ORIGEN', 403, h);
  if (!await cabe(env.FIRMAR, ip(q))) return error('MUCHAS', 429, h);
  let d, t; try { d = await cuerpo(q, 12000); t = validar(d); } catch (e) { return error(e.code || (typeof e === 'string' ? e : 'MAL'), 400, h); }
  if (!await esPersona(d.token, q, env)) return error('ROBOT', 403, h);
  const { n } = await env.CIELO.prepare("SELECT COUNT(*) AS n FROM tarjetas WHERE estado = 'pendiente'").first(); if (n >= COLA) return error('LLENO', 503, h);
  const f = { id: crypto.randomUUID(), ...t, estado: 'pendiente', creada: new Date().toISOString() };
  await env.CIELO.prepare('INSERT INTO tarjetas (id, mensaje, autor, dibujo, color, estado, creada) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(f.id, f.mensaje, f.autor, f.dibujo ? JSON.stringify(f.dibujo) : null, f.color, f.estado, f.creada).run();
  return json(f, 201, h);
}

/* ---------- revisar: una clave y una galleta firmada que dura 90 días ---------- */
const enc = new TextEncoder(), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const huella = t => crypto.subtle.digest('SHA-256', enc.encode(t)), iguales = async (a, b) => crypto.subtle.timingSafeEqual(await huella(a), await huella(b));
const firma = async (env, vence) => b64(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(env.CLAVE), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode('cielo:' + vence)));
async function entro(q, env) {
  const [vence, f] = (/(?:^|;\s*)revisa=([^;]+)/.exec(q.headers.get('cookie') || '')?.[1] || '').split('.');
  return !!f && +vence > Date.now() && iguales(f, await firma(env, vence));
}
const galleta = (v, seg) => ({ 'set-cookie': `revisa=${v}; Path=/revisar; Max-Age=${seg}; HttpOnly; Secure; SameSite=Strict` });

async function revisar(q, env, ruta) {
  if (!env.CLAVE || env.CLAVE.length < 10) return error('FALTA_CLAVE', 503); // sin clave, o con una muy corta, la puerta queda cerrada
  if (ruta === '/revisar' && q.method === 'GET') {
    const n = b64(crypto.getRandomValues(new Uint8Array(16)));
    return new Response(PAGINA.replaceAll('{{SITIO}}', env.SITIO).replaceAll('{{NONCE}}', n), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': `default-src 'none'; script-src 'nonce-${n}' ${env.SITIO}/cielo/; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: ${env.SITIO}/assets/; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` } });
  }
  if (q.method !== 'GET' && q.headers.get('origin') !== new URL(q.url).origin) return error('ORIGEN', 403);
  if (ruta === '/revisar/entrar' && q.method === 'POST') {
    if (!await cabe(env.ENTRAR, ip(q))) return error('MUCHAS', 429);
    let d; try { d = await cuerpo(q, 600); } catch { return error('MAL', 400); }
    if (typeof d?.clave !== 'string' || !await iguales(d.clave, env.CLAVE)) return error('CLAVE', 401);
    const vence = Date.now() + DIAS_SESION * 864e5; return json({ ok: true }, 200, galleta(`${vence}.${await firma(env, vence)}`, DIAS_SESION * 86400));
  }
  if (!await entro(q, env)) return error('CLAVE', 401);
  if (ruta === '/revisar/salir' && q.method === 'POST') return json({ ok: true }, 200, galleta('', 0));
  if (ruta === '/revisar/tarjetas' && q.method === 'GET') {
    await env.CIELO.prepare("DELETE FROM tarjetas WHERE estado = 'rechazada' AND revisada < ?").bind(new Date(Date.now() - DIAS_RECHAZO * 864e5).toISOString()).run();
    const [p, a] = await env.CIELO.batch([`SELECT ${CAMPOS} FROM tarjetas WHERE estado = 'pendiente' ORDER BY creada LIMIT 60`, `SELECT ${CAMPOS} FROM tarjetas WHERE estado = 'aprobada' ORDER BY creada DESC LIMIT ${MUESTRA}`].map(s => env.CIELO.prepare(s)));
    const { n } = await env.CIELO.prepare("SELECT COUNT(*) AS n FROM tarjetas WHERE estado = 'pendiente'").first();
    return json({ pendientes: p.results.map(tarjeta), total: n, aprobadas: a.results.map(tarjeta) });
  }
  const id = /^\/revisar\/tarjetas\/([\w-]{36})$/.exec(ruta)?.[1];
  if (id && q.method === 'POST') {
    let d; try { d = await cuerpo(q, 200); } catch { return error('MAL', 400); }
    if (!['pendiente', 'aprobada', 'rechazada'].includes(d?.estado)) return error('MAL', 400);
    const r = await env.CIELO.prepare('UPDATE tarjetas SET estado = ?, revisada = ? WHERE id = ?').bind(d.estado, new Date().toISOString(), id).run();
    return r.meta.changes ? json({ id, estado: d.estado }) : error('NO_ESTA', 404);
  }
  return error('NO_ESTA', 404);
}

export default {
  async fetch(q, env) {
    const ruta = new URL(q.url).pathname.replace(/\/+$/, '') || '/', origen = q.headers.get('origin'), h = { 'access-control-allow-origin': permitido(origen, env) ? origen : env.SITIO, vary: 'Origin' };
    try {
      if (ruta === '/tarjetas') {
        if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
        if (q.method === 'GET') return await lee(env, h);
        if (q.method === 'POST') return await crea(q, env, h);
        return error('METODO', 405, h);
      }
      if (ruta === '/') return Response.redirect(env.SITIO + '/cielo/', 302);
      return ruta === '/revisar' || ruta.startsWith('/revisar/') ? await revisar(q, env, ruta) : error('NO_ESTA', 404);
    } catch (e) { console.error(e); return error('FALLA', 500, h); }
  },
};
