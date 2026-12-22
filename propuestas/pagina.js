const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], raiz = document.documentElement;
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };

/* {p} es el lugar de la práctica: se escribe arriba y cambia todas las frases */
const FRASES = [
  { id: 'corta', nota: 'La más corta. Oficio, ciudad y práctica en 3 segundos.', voto: true,
    es: ['Hago apps y modelos de datos en Antofagasta', ', hoy como practicante en {p}'], en: ['I build apps and data models in Antofagasta, Chile', ', and I\'m an intern at {p}'] },
  { id: 'estudiante', nota: 'La más completa: deja claro que todavía estudias.',
    es: ['Estudio Ingeniería en Computación en Antofagasta, hago apps web y móviles', ' y soy practicante en {p}'], en: ['I study Computer Engineering in Antofagasta, Chile, build web and mobile apps', ', and intern at {p}'] },
  { id: 'nombre', nota: 'Tu nombre gigante es el comienzo de la frase: “Juan José Gómez Vergara hace apps…”.',
    es: ['hace apps completas, de la base de datos a la pantalla', ', y es practicante en {p}'], en: ['builds complete apps, from the database to the screen', ', and is an intern at {p}'] },
  { id: 'medir', nota: 'Pone por delante los datos: entrenas y además compruebas.',
    es: ['Soy desarrollador en Antofagasta: hago apps, entreno modelos y mido si de verdad aciertan', ', hoy como practicante en {p}'], en: ['I\'m a developer in Antofagasta, Chile: I build apps, train models and measure whether they really get it right', ', now as an intern at {p}'] },
  { id: 'manana', nota: 'Sale de tu propio texto de Sobre mí. La más personal y la que menos dice el oficio.',
    es: ['Desde Antofagasta, hago software que alguien puede usar al día siguiente', ', hoy también como practicante en {p}'], en: ['From Antofagasta, Chile, I build software someone can use the next day', ', now also as an intern at {p}'] },
];
const MODELOS = [['fable', 'Claude Fable'], ['opus', 'Claude Opus (yo)'], ['neon', 'Gemini 4 Neon'], ['carbon', 'Gemini 4 Carbon']];
const VOTOS = window.VOTOS || {};
const CIFRAS = window.CIFRAS || [];
const PREGUNTAS = [
  ['practica', '¿Qué puedo decir de tu práctica: empresa, cargo, fechas y si ya empezó?'],
  ['correo', 'Si ya tienes práctica, ¿qué quieres que te escriban? El cierre hoy dice “¿Tienes una práctica? Escríbeme”.'],
  ['cv', 'Los dos CV se llaman “Practica”. ¿Los dejo así o me mandas versiones nuevas?'],
  ['divine', 'La Divine dice “equipo de 4”, pero en los commits aparecen 5 personas. ¿Cuántos eran?'],
  ['gusto', '¿Algún juego o sitio que te haya dado ganas de repetir? Me sirve para afinar el tuyo.'],
  ['otro', '¿Algo más que quieras cambiar?'],
];
const PIDE = [
  ['Una foto de frente, grande.', 'Mínimo 2.000 px, con luz pareja, fondo liso y el pelo completo dentro del cuadro. Sirve el celular en modo normal, sin filtro ni modo retrato.'],
  ['La misma foto con luz de un solo lado.', 'Una lámpara a la izquierda y otra toma con la lámpara a la derecha, sin moverte. Es lo que más mejora el Eclipse: la luz recorrería tu cara con sombras reales.'],
  ['Un video de 10 segundos, si te animas.', 'Gira la cabeza lento de un hombro al otro, con el celular fijo a la altura de los ojos. Con eso tu cara puede seguir el puntero con movimiento real tuyo.'],
  ['Cómo quieres salir.', 'Hoy estás de traje. Si prefieres algo más tú, mándala así.'],
];

let guardado = {}; try { guardado = JSON.parse(localStorage.getItem('jj-propuestas') || '{}'); } catch (e) {}
const E = Object.assign({ frase: null, lugar: '', sinlugar: false, juegos: [], sinCifra: [], muro: null, guardar: null, defensa: null, retrato: null, resp: {} }, guardado);
const guarda = () => { try { localStorage.setItem('jj-propuestas', JSON.stringify(E)); } catch (e) {} pinta(); };
let IDEAS = [];

/* ---------- frases ---------- */
function frase(f, lang) {
  const [base, cola] = f[lang], n = el('span');
  if (E.sinlugar) { n.append(base + '.'); return n; }
  const [a, b] = cola.split('{p}'), lugar = E.lugar.trim();
  n.append(base + a, lugar || el('span', { className: 'hueco', textContent: lang === 'es' ? 'tu empresa' : 'your company' }), b + '.');
  return n;
}
function pintaFrases() {
  const caja = $('#frases'); caja.replaceChildren(...FRASES.map(f => {
    const r = el('input', { type: 'radio', name: 'frase', value: f.id, checked: (E.frase || 'corta') === f.id });
    r.onchange = () => { E.frase = f.id; guarda(); poneFrase(); };
    const t = frase(f, raiz.dataset.lang); t.className = 't';
    return el('label', {}, r, t, el('span', { className: 'n', textContent: f.nota + (f.voto ? ' Mi voto.' : '') }));
  }));
}
function poneFrase() {
  const d = $('.sitio iframe')?.contentDocument, l = d && $('.lede', d); if (!l) return;
  const f = FRASES.find(x => x.id === (E.frase || 'corta')), t = frase(f, raiz.dataset.lang), h = $('.hueco', t);
  if (h) h.style.cssText = 'border-bottom:2px dashed currentColor;opacity:.6';
  l.removeAttribute('data-en'); l.replaceChildren(d.importNode(t, true));
}

/* ---------- marcos con las propuestas en vivo ---------- */
const prefs = p => { let s = {}; try { s = JSON.parse(localStorage.getItem('jj-prefs') || '{}'); } catch (e) {} try { localStorage.setItem('jj-prefs', JSON.stringify(Object.assign(s, p))); } catch (e) {} };
const estado = () => ({ theme: raiz.dataset.theme, lang: raiz.dataset.lang, motion: raiz.dataset.motion });
function marco(m) {
  const sitio = m.classList.contains('sitio'), caja = el('div', { className: 'caja' }), f = el('iframe', { title: m.dataset.titulo, loading: 'eager' });
  const esc = el('button', { type: 'button', textContent: 'Escritorio' }), cel = el('button', { type: 'button', textContent: 'Celular' }), url = () => { const s = estado(); return m.dataset.src + (sitio ? '' : `?theme=${s.theme}&lang=${s.lang}${s.motion === 'reduce' ? '&motion=reduce' : ''}`); };
  const sola = el('a', { target: '_blank', rel: 'noopener', textContent: 'Abrir sola', href: m.dataset.src });
  let modo = innerWidth < 760 ? 'cel' : 'esc', cargado = false;
  const talla = () => {
    const ancho = m.clientWidth, celu = modo === 'cel'; m.classList.toggle('cel', celu && ancho > 420); esc.setAttribute('aria-pressed', !celu); cel.setAttribute('aria-pressed', celu);
    const w = celu ? Math.min(390, ancho) : sitio ? +m.dataset.w : ancho, h = celu ? 800 : +m.dataset.h, k = !celu && sitio ? ancho / w : 1;
    caja.style.width = w * k + 'px'; caja.style.height = h * k + 'px'; Object.assign(f.style, { width: w + 'px', height: h + 'px', transform: k === 1 ? 'none' : `scale(${k})` });
  };
  esc.onclick = () => { modo = 'esc'; talla(); }; cel.onclick = () => { modo = 'cel'; talla(); };
  f.onload = () => { if (!sitio || !cargado) return; const d = f.contentDocument; if (!$('.lede', d)) return;
    d.head.append(el('style', { textContent: 'html{overflow:hidden!important}.avail{display:none!important}.hero .lede{font-size:clamp(23px,2.5vw,36px)!important;line-height:1.28;font-weight:560;letter-spacing:-.015em;color:var(--text);max-width:25em;text-wrap:balance}' })); poneFrase(); };
  const carga = si => { if (si === cargado) return; cargado = si; if (si) { f.src = url(); sola.href = url(); } else f.src = 'about:blank'; };
  caja.append(f); m.append(el('div', { className: 'pie' }, el('span', { textContent: m.dataset.titulo }), el('div', {}, esc, cel, ...(sitio ? [] : [sola]))), caja); talla();
  new ResizeObserver(talla).observe(m);
  /* la portada trae el agujero en WebGL: se descarga al alejarse; las propuestas se quedan para no perder lo dibujado */
  new IntersectionObserver(([e]) => { if (e.isIntersecting) carga(true); else if (sitio) carga(false); }, { rootMargin: '600px' }).observe(m);
  return { avisa() { if (!cargado) return; sola.href = url(); if (sitio) f.src = m.dataset.src + '?' + Date.now(); else f.contentWindow.postMessage(estado(), '*'); } };
}
const marcos = $$('.marco').map(marco);

/* ---------- mandos ---------- */
function mandos() {
  const s = estado(); $('#tema').textContent = s.theme === 'dark' ? 'Claro' : 'Oscuro';
  $('#idioma').textContent = s.lang === 'es' ? 'Inglés' : 'Español'; $('#idioma').setAttribute('aria-pressed', s.lang === 'en'); $('#mov').setAttribute('aria-pressed', s.motion === 'reduce');
}
const cambia = p => { Object.assign(raiz.dataset, p); prefs(p); mandos(); pintaFrases(); marcos.forEach(m => m.avisa()); };
$('#tema').onclick = () => cambia({ theme: raiz.dataset.theme === 'dark' ? 'light' : 'dark' });
$('#idioma').onclick = () => cambia({ lang: raiz.dataset.lang === 'es' ? 'en' : 'es' });
$('#mov').onclick = () => cambia({ motion: raiz.dataset.motion === 'reduce' ? 'normal' : 'reduce' });

/* ---------- práctica ---------- */
$('#lugar').value = E.lugar; $('#sinlugar').checked = E.sinlugar;
$('#lugar').oninput = e => { E.lugar = e.target.value; if (E.lugar) { E.sinlugar = false; $('#sinlugar').checked = false; } guarda(); pintaFrases(); poneFrase(); };
$('#sinlugar').onchange = e => { E.sinlugar = e.target.checked; guarda(); pintaFrases(); poneFrase(); };

/* ---------- juegos: se leen de los .md que escribió cada modelo ---------- */
async function juegos() {
  const grupos = await Promise.all(MODELOS.map(async ([id, nombre]) => {
    const r = await fetch(`juegos/${id}.md`); if (!r.ok) return null; const txt = await r.text();
    const ideas = txt.split(/^## /m).slice(1).map((b, i) => { const [t, ...l] = b.trim().split('\n').map(x => x.trim()).filter(Boolean); return { id: `${id}-${i + 1}`, t: t.replace(/^\d+[.)]\s*/, ''), l: l.map(x => x.replace(/^(\(?\d+[.)]|[-*])\s*/, '').replace(/\*\*/g, '').replace(/`/g, '')), modelo: nombre }; });
    IDEAS.push(...ideas); return { nombre, ideas };
  }));
  $('#juegos').replaceChildren(...grupos.filter(Boolean).map(g => el('div', {}, el('h4', { textContent: g.nombre }), el('div', { className: 'fila' }, ...g.ideas.map(i => {
    const c = el('input', { type: 'checkbox', checked: E.juegos.includes(i.id) });
    c.onchange = () => { E.juegos = c.checked ? [...E.juegos, i.id] : E.juegos.filter(x => x !== i.id); if (E.juegos.length > 2) { const fuera = E.juegos.shift(); $(`[data-idea="${fuera}"] input`).checked = false; } guarda(); };
    const n = el('label', { className: 'idea' }, el('span', { className: 'tit' }, c, i.t), ...i.l.map(x => el('p', { textContent: x })), ...(VOTOS[i.id] ? [el('span', { className: 'voto', textContent: 'Mi voto. ' + VOTOS[i.id] })] : []));
    n.dataset.idea = i.id; return n;
  })))));
}

/* ---------- cifras ---------- */
$('#cifras').replaceChildren(...CIFRAS.map(c => {
  const k = el('input', { type: 'checkbox', checked: !E.sinCifra.includes(c.p) });
  k.onchange = () => { E.sinCifra = k.checked ? E.sinCifra.filter(x => x !== c.p) : [...E.sinCifra, c.p]; guarda(); };
  const de = el('div', { className: 'de' + (c.publico ? '' : ' ojo') }, el('strong', { textContent: c.publico ? 'Cualquiera lo puede comprobar' : 'Hoy no se puede comprobar desde afuera' }), c.de + ' ');
  if (c.url) de.append(el('a', { href: c.url, target: '_blank', rel: 'noopener', textContent: 'Ver la fuente' }));
  return el('div', { className: 'cifra' }, el('div', {}, el('p', { className: 'p', textContent: c.p }), el('p', { className: 'num', textContent: c.es })), de, el('label', { className: 'chk' }, k, ' Usarlo'));
}));

/* ---------- muro y retrato ---------- */
$$('.opciones').forEach(g => $$('article', g).forEach(a => {
  const id = $('.marco', a).dataset.id, r = el('input', { type: 'radio', name: g.dataset.grupo, checked: E[g.dataset.grupo] === id });
  r.onchange = () => { E[g.dataset.grupo] = id; guarda(); }; $('.cab', a).append(el('label', { className: 'chk' }, r, ' Quiero este'));
  const nota = (window.NOTAS || {})[id]; if (nota) a.append(el('p', { className: 'nota', textContent: nota }));
}));
$$('[name=guardar]').forEach(r => { r.checked = E.guardar === r.value; r.onchange = () => { E.guardar = r.value; guarda(); }; });
$$('[name=defensa]').forEach(r => { if (E.defensa) r.checked = E.defensa.includes(r.value); r.onchange = () => { E.defensa = $$('[name=defensa]:checked').map(x => x.value); guarda(); }; });

$('#pide').replaceChildren(...PIDE.map(([t, d]) => el('li', {}, el('strong', { textContent: t }), ' ' + d)));
$('#lista-preguntas').replaceChildren(...PREGUNTAS.map(([id, t]) => {
  const a = el('textarea', { id: 'q-' + id, value: E.resp[id] || '' }); a.oninput = () => { E.resp[id] = a.value; guarda(); };
  return el('div', {}, el('label', { htmlFor: a.id, textContent: t }), a);
}));

/* ---------- resumen ---------- */
const TIT = { 'muro-cielo': 'El cielo', 'muro-obra': 'La obra', 'retrato-orbitas': 'Órbitas', 'retrato-estrellas': 'Constelación', 'retrato-eclipse': 'Eclipse' };
function resumen() {
  const f = FRASES.find(x => x.id === E.frase), j = E.juegos.map(id => { const i = IDEAS.find(x => x.id === id); return i ? `${i.t} (${i.modelo})` : id; });
  const si = CIFRAS.filter(c => !E.sinCifra.includes(c.p)).map(c => c.p), no = 'sin elegir', resp = PREGUNTAS.filter(([id]) => (E.resp[id] || '').trim()).map(([id, t]) => `- ${t}\n  ${E.resp[id].trim()}`);
  return ['Mis elecciones', `Frase: ${f ? frase(f, 'es').textContent : no}`, `Juegos para prototipar: ${j.join(' y ') || no}`, `Con número: ${si.join(', ') || 'ninguno'}`,
    `Muro: ${TIT[E.muro] || no}`, `Dónde se guarda: ${E.guardar || no}`, `Defensas: ${(E.defensa || $$('[name=defensa]:checked').map(x => x.value)).join(', ') || 'ninguna'}`, `Retrato: ${TIT[E.retrato] || no}`,
    ...(resp.length ? ['', 'Respuestas', ...resp] : [])].join('\n');
}
function pinta() {
  $('#resumen').textContent = resumen();
  const n = [E.frase, E.juegos.length === 2, E.muro, E.guardar, E.retrato].filter(Boolean).length; $('#cuenta').textContent = `${n} de 5 elegidas`;
}
$('#copiar').onclick = async () => {
  try { await navigator.clipboard.writeText(resumen()); $('#aviso').textContent = 'Copiado. Pégalo en el chat.'; }
  catch (e) { getSelection().selectAllChildren($('#resumen')); $('#aviso').textContent = 'No pude copiar solo: el texto quedó seleccionado, cópialo con Ctrl+C.'; }
};
mandos(); pintaFrases(); pinta(); juegos().then(pinta);
