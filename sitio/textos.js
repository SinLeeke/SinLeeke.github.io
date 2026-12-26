/* Todos los textos del sitio, juntos, en español y en inglés. El HTML trae el español para que se lea sin esperar al código. */
export const TEXTOS = {
  es: {
    titulo: 'Juan José Gómez Vergara · Portafolio',
    saltar: 'Saltar al contenido',
    quien: 'Estudio Ingeniería en Computación en la UCN, en Antofagasta.',
    menu: { nombre: 'Menú', proyectos: 'Proyectos', sobre: 'Sobre mí', cv: 'CV', contacto: 'Contacto', ajustes: 'Ajustes', idioma: 'English', idiomaVoz: 'Cambiar a inglés', oscuro: 'Pasar a oscuro', claro: 'Pasar a claro', acceso: 'Accesibilidad', escenas: 'Ir a', falta: 'Todavía no está' },
    cv: { titulo: 'Mi CV', desarrollo: 'Desarrollo', datos: 'Datos e IA', ver: 'Ver', bajar: 'Descargar', verVoz: 'Ver el CV de {cual} en otra pestaña', bajarVoz: 'Descargar el CV de {cual} en PDF' },
    contacto: {
      titulo: 'Escríbeme', frase: 'Apunta la cámara al código y se abre mi WhatsApp.', fraseCel: 'Toca el código y se abre mi WhatsApp.',
      qr: 'Código QR que abre un chat conmigo en WhatsApp', copiar: 'Copiar', copiado: 'Copiado', copiarVoz: 'Copiar mi correo', nocopia: 'No pude copiarlo. Está escrito al lado.',
    },
    ajustes: { titulo: 'Accesibilidad', tema: 'Tema', idioma: 'Idioma', tamano: 'Tamaño del texto', contraste: 'Alto contraste', enlaces: 'Subrayar los enlaces', espacio: 'Más espacio entre líneas', quieto: 'Reducir movimiento', volver: 'Dejar como estaba', nota: 'Si no cambias nada, el sitio usa los ajustes de tu equipo.' },
    cerrar: 'Cerrar', volver: 'Volver', otraVez: 'Ver de nuevo', faltan: { rocas: 'Rocas' },
    voybus: {
      nombre: 'VoyBus', abrir: 'Abrir VoyBus',
      frase: 'Las micros de Antofagasta en una app. Pides la parada desde el teléfono y al conductor le llega el aviso.',
      simulada: 'La micro es simulada.', osm: '© OpenStreetMap',
      e: {
        paraderos: '746 paraderos de Antofagasta.', lineas: '13 líneas, cada una con su color.', parte: 'La 102 parte en {p}.',
        pide: 'Pediste la parada en {p}.', llega: 'Al conductor le llegó el aviso.', para: 'La 102 se detuvo en {p}.',
        atras: 'La 102 ya pasó por ahí. Elige un paradero más adelante.', repetida: 'Esa parada ya está pedida.', avanza: 'La 102 va a {p}.', quedo: 'La 102 llegó a {p}.', linea: 'Línea {l}: {n}.', toca: 'Toca un paradero de la 102 para pedir la parada.',
      },
      mapa: 'Mapa de Antofagasta hecho con sus 746 paraderos y las 13 líneas de micro. La 102 recorre la ciudad y se detiene donde pediste la parada.',
      tel: { rol: 'Teléfono del conductor', micro: '102 · Ida', titulo: 'Solicitudes de parada', vacio: 'Aún no hay solicitudes', vacioNota: 'Las de tus pasajeros aparecen aquí.', pendiente: 'Pendiente', reconocida: 'Reconocida', atendida: 'Atendida', reconocer: 'Reconocer', atender: 'Marcar atendida', actual: 'Paradero actual: {p}', avanzar: 'Avanzar a {p}', fin: 'Llegaste al último paradero.' },
      pasajero: { donde: '¿Dónde quieres bajar?', pedir: 'Pedir la parada', pedirCel: 'Pedir', acercar: 'Acercar el mapa', alejar: 'Alejar el mapa', seguir: 'Volver a la micro', lineas: 'Líneas de micro', reiniciar: 'Partir de nuevo' },
      p: {
        contexto: 'Lo hicimos en equipo para un ramo de la UCN, en 2026.',
        problemaT: 'Qué problema resuelve',
        problema: 'Para bajarte de una micro hay que tocar el timbre. Con VoyBus eliges el paradero en el teléfono y la solicitud le aparece al conductor. También ves las líneas, los recorridos y por dónde va cada micro.',
        hiceT: 'Qué hice yo',
        hice: 'Programé el mapa, la pantalla donde pides la parada, la bandeja del conductor y la API que las conecta. También convertí los datos de la red de Antofagasta al formato que usa la app.',
        usaT: 'Cómo se usa',
        usa: 'Te subes a la micro en la app con un código, un QR o por cercanía. Eliges dónde te bajas y mandas la solicitud. El conductor la reconoce y la marca como atendida cuando se detiene.',
        faltaT: 'Qué le falta',
        falta: 'Las micros que se ven en la app son simuladas. Todavía no está conectada al GPS de la flota real.',
        capturasT: 'La app por dentro', capturasNota: 'Capturas de la app con datos de demostración.',
        capturas: { mapa: 'El mapa del pasajero', lineas: 'Las líneas', vincular: 'Subirse a una micro', conductor: 'La bandeja del conductor', qr: 'El QR de la micro', monitoreo: 'El monitoreo del administrador' },
        tecT: 'Tecnologías', tec: 'React Native, Expo, TypeScript y MapLibre en la app. Node.js, Express y SQLite en la API. Playwright para las pruebas.',
        datoT: 'De dónde salen los datos', dato: 'Los 746 paraderos y las 13 líneas vienen de los datos GTFS de Antofagasta del 7 de marzo de 2025.', datoVer: 'Ver el archivo',
        repo: 'Ver el código en GitHub',
      },
    },
  },
  en: {
    titulo: 'Juan José Gómez Vergara · Portfolio',
    saltar: 'Skip to content',
    quien: 'I study Computer Engineering at UCN, in Antofagasta, Chile.',
    menu: { nombre: 'Menu', proyectos: 'Projects', sobre: 'About me', cv: 'CV', contacto: 'Contact', ajustes: 'Settings', idioma: 'Español', idiomaVoz: 'Switch to Spanish', oscuro: 'Switch to dark', claro: 'Switch to light', acceso: 'Accessibility', escenas: 'Go to', falta: 'Not here yet' },
    cv: { titulo: 'My CV', desarrollo: 'Development', datos: 'Data and AI', ver: 'View', bajar: 'Download', verVoz: 'View the {cual} CV in a new tab', bajarVoz: 'Download the {cual} CV as a PDF' },
    contacto: {
      titulo: 'Write to me', frase: 'Point your camera at the code and it opens my WhatsApp.', fraseCel: 'Tap the code and it opens my WhatsApp.',
      qr: 'QR code that opens a WhatsApp chat with me', copiar: 'Copy', copiado: 'Copied', copiarVoz: 'Copy my email', nocopia: 'I could not copy it. It is written right there.',
    },
    ajustes: { titulo: 'Accessibility', tema: 'Theme', idioma: 'Language', tamano: 'Text size', contraste: 'High contrast', enlaces: 'Underline links', espacio: 'More line spacing', quieto: 'Reduce motion', volver: 'Put it back', nota: 'If you change nothing, the site follows your device settings.' },
    cerrar: 'Close', volver: 'Back', otraVez: 'Play again', faltan: { rocas: 'Rocks' },
    voybus: {
      nombre: 'VoyBus', abrir: 'Open VoyBus',
      frase: 'The buses of Antofagasta in an app. You request your stop from your phone and the driver gets the alert.',
      simulada: 'The bus is simulated.', osm: '© OpenStreetMap',
      e: {
        paraderos: '746 bus stops in Antofagasta.', lineas: '13 lines, each in its own color.', parte: 'The 102 sets off from {p}.',
        pide: 'You requested a stop at {p}.', llega: 'The driver got the alert.', para: 'The 102 stopped at {p}.',
        atras: 'The 102 already went past there. Pick a stop further ahead.', repetida: 'That stop is already requested.', avanza: 'The 102 is heading to {p}.', quedo: 'The 102 reached {p}.', linea: 'Line {l}: {n}.', toca: 'Tap a stop on the 102 to request it.',
      },
      mapa: 'Map of Antofagasta drawn with its 746 bus stops and 13 lines. The 102 crosses the city and stops where you requested it.',
      tel: { rol: 'Driver\'s phone', micro: '102 · Outbound', titulo: 'Stop requests', vacio: 'No requests yet', vacioNota: 'Passenger requests show up here.', pendiente: 'Pending', reconocida: 'Acknowledged', atendida: 'Completed', reconocer: 'Acknowledge', atender: 'Mark complete', actual: 'Current stop: {p}', avanzar: 'Advance to {p}', fin: 'You reached the last stop.' },
      pasajero: { donde: 'Where do you want to get off?', pedir: 'Request the stop', pedirCel: 'Request', acercar: 'Zoom in', alejar: 'Zoom out', seguir: 'Back to the bus', lineas: 'Bus lines', reiniciar: 'Start over' },
      p: {
        contexto: 'We built it as a team for a UCN course, in 2026.',
        problemaT: 'What it solves',
        problema: 'To get off a bus here you have to ring the bell. With VoyBus you pick the stop on your phone and the request shows up for the driver. You can also see the lines, their routes and where each bus is.',
        hiceT: 'What I did',
        hice: 'I wrote the map, the screen where you request a stop, the driver\'s inbox and the API that connects them. I also converted Antofagasta\'s network data into the format the app uses.',
        usaT: 'How you use it',
        usa: 'You board the bus in the app with a code, a QR or by being close to it. You choose where to get off and send the request. The driver acknowledges it and marks it as done after stopping.',
        faltaT: 'What is missing',
        falta: 'The buses you see in the app are simulated. It is not connected to the real fleet\'s GPS yet.',
        capturasT: 'Inside the app', capturasNota: 'Screenshots of the app with demo data, in Spanish.',
        capturas: { mapa: 'The passenger\'s map', lineas: 'The lines', vincular: 'Boarding a bus', conductor: 'The driver\'s inbox', qr: 'The bus QR', monitoreo: 'The admin\'s monitoring' },
        tecT: 'Technologies', tec: 'React Native, Expo, TypeScript and MapLibre in the app. Node.js, Express and SQLite in the API. Playwright for the tests.',
        datoT: 'Where the data comes from', dato: 'The 746 stops and 13 lines come from Antofagasta\'s GTFS data of March 7, 2025.', datoVer: 'See the file',
        repo: 'See the code on GitHub',
      },
    },
  },
};
const raiz = document.documentElement;
export const idioma = () => raiz.dataset.lang === 'en' ? 'en' : 'es';
/* t('voybus.e.pide', { p: 'Maipú' }) */
export const t = (clave, datos) => { let v = clave.split('.').reduce((o, k) => o?.[k], TEXTOS[idioma()]); if (v === undefined) { console.warn('Falta el texto', clave); return ''; } if (datos) for (const k in datos) v = v.replace(`{${k}}`, datos[k]); return v; };
/* data-t llena el texto; data-t-aria y data-t-alt llenan la etiqueta y el texto alternativo */
export const traduce = (base = document) => {
  base.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  base.querySelectorAll('[data-t-aria]').forEach(e => { const c = e.dataset.tCual; e.setAttribute('aria-label', t(e.dataset.tAria, c ? { cual: t(c) } : null)); });
  base.querySelectorAll('[data-t-alt]').forEach(e => { e.alt = t(e.dataset.tAlt); });
};
