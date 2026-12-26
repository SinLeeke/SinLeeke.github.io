/* La canción que carga quien visita la página. Nunca sale de su navegador: se abre desde la memoria, no se guarda y no se lee nada más que el sonido.
   Se revisa por lo que el archivo es por dentro, no por cómo se llama, y se abre con el tipo de audio que corresponde. */
export const LIMITE = { peso: 25 * 1048576, dura: 600, espera: 8000 }; // 25 MB, 10 minutos y 8 segundos para abrirla
export const ACEPTA = '.mp3,.m4a,.wav,.ogg,.oga,.opus,.flac';
const letras = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
const tipo = b => {
  if (letras(b, 0, 3) === 'ID3' || (b[0] === 0xFF && (b[1] & 0xE6) === 0xE2)) return 'audio/mpeg'; // con etiqueta o directo en el primer cuadro de capa III
  if (letras(b, 0, 4) === 'RIFF' && letras(b, 8, 4) === 'WAVE') return 'audio/wav';
  if (letras(b, 0, 4) === 'OggS') return 'audio/ogg';
  if (letras(b, 0, 4) === 'fLaC') return 'audio/flac';
  if (letras(b, 4, 4) === 'ftyp' && /^(M4A |M4B |mp42|isom|iso2|dash)$/.test(letras(b, 8, 4))) return 'audio/mp4';
  return null;
};
/* El nombre se muestra siempre con textContent. Aquí se le quitan la extensión y los caracteres invisibles o que invierten el texto. */
const limpio = n => [...String(n).replace(/\.[^.]{1,5}$/, '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 60).join('');
const no = clave => Object.assign(new Error(clave), { clave });
/* Entrega { el, url, nombre, dura } o falla con .clave: 'tipo', 'peso', 'dura' o 'abre' */
export async function revisa(archivo) {
  if (!(archivo instanceof Blob) || !archivo.size) throw no('tipo');
  if (archivo.size > LIMITE.peso) throw no('peso');
  const t = tipo(new Uint8Array(await archivo.slice(0, 16).arrayBuffer().catch(() => { throw no('abre'); }))); if (!t) throw no('tipo');
  const url = URL.createObjectURL(archivo.slice(0, archivo.size, t)), el = new Audio(); el.preload = 'metadata';
  try {
    await new Promise((ok, mal) => { const reloj = setTimeout(() => mal(no('abre')), LIMITE.espera); el.onloadedmetadata = () => { clearTimeout(reloj); ok(); }; el.onerror = () => { clearTimeout(reloj); mal(no('abre')); }; el.src = url; });
    if (!(el.duration > 0)) throw no('abre'); if (el.duration > LIMITE.dura) throw no('dura');
  } catch (e) { suelta({ el, url }); throw e; }
  el.onloadedmetadata = el.onerror = null; return { el, url, nombre: limpio(archivo.name), dura: el.duration };
}
export function suelta({ el, url }) { el.onloadedmetadata = el.onerror = el.onended = null; el.pause(); el.removeAttribute('src'); el.load(); URL.revokeObjectURL(url); }
