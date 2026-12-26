/* La hoja de texto de un proyecto abierto: la misma para todos. Los textos están en textos.js, en <id>.p. */
import { t } from './textos.js';
export const fuera = '<svg class="fuera" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';
const enlace = (url, clave, clase = '') => `<a${clase} href="${url}" target="_blank" rel="noopener noreferrer"><span data-t="${clave}"></span>${fuera}</a>`;
/* capturas: nombres de sitio/img/<id>-<nombre>.webp; dato: enlace de la fuente; repo: enlace al código; extra: [[clave, url]] más botones */
export function hojaDe(id, { capturas, ancho = 600, alto = 926, dato, repo, extra = [] }) {
  const p = `${id}.p.`, parte = (h, c, mas = '') => `<section><h2 data-t="${p + h}"></h2><div><p data-t="${p + c}"></p>${mas}</div></section>`;
  return `<header><h1 data-t="${id}.nombre"></h1><p class="t3" data-t="${id}.frase"></p><p class="t5" data-t="${p}contexto"></p></header>
    <div class="cuerpo">${parte('problemaT', 'problema')}${parte('hiceT', 'hice')}${parte('usaT', 'usa')}${parte('faltaT', 'falta')}</div>
    <section class="capturas${ancho > alto ? ' anchas' : ''}"><h2 data-t="${p}capturasT"></h2><p class="t5" data-t="${p}capturasNota"></p><ul tabindex="0" role="group" data-t-aria="${p}capturasT">${capturas.map(c => { const [n, a = alto] = [c].flat(); return `<li><figure><img src="sitio/img/${id}-${n}.webp" width="${ancho}" height="${a}" loading="lazy" decoding="async" data-t-alt="${p}capturas.${n}"><figcaption data-t="${p}capturas.${n}"></figcaption></figure></li>`; }).join('')}</ul></section>
    <div class="cuerpo">${parte('tecT', 'tec')}${parte('datoT', 'dato', dato ? `<p>${enlace(dato, p + 'datoVer')}</p>` : '')}${repo ? '' : parte('repoT', 'privado')}</div>
    ${repo ? `<p class="repo">${enlace(repo, p + 'repo', ' class="boton"')}${extra.map(([c, u]) => enlace(u, p + c, ' class="enlace"')).join('')}</p>` : ''}`;
}
/* Una frase de estado, la misma en la portada y en el proyecto abierto. Se recuerda para volver a decirla al cambiar de idioma. */
const dicho = {};
export const repite = () => { for (const id in dicho) dice(id, ...dicho[id]); };
export const dice = (id, clave, datos) => (dicho[id] = [clave, datos], document.querySelectorAll(`[data-estado=${id}]`).forEach(e => { e.textContent = t(`${id}.${clave}`, datos); }));
