/* Capa de datos en memoria para El muro de la obra.
   Separa crearTarjeta(datos) y leerTarjetas() para conectar un servidor después sin tocar la vista. */
(function (global) {
  'use strict';

  const GRILLA_N = 12;
  const MAX_MENSAJE = 90;
  const MAX_AUTOR = 24;
  const MAX_JSON_BYTES = 4096;

  // 6 colores del mundo del sitio (tinta, rojo, brasa, casco, arcilla, ceniza)
  // Cada color se adapta al tema oscuro y al tema claro para que el muro se vea de la misma mano.
  const PALETA_OBRA = [
    { id: 1, key: 'tinta',   dark: '#F3F0EC', light: '#17191C', es: 'Tinta',   en: 'Ink' },
    { id: 2, key: 'rojo',    dark: '#FF4A52', light: '#B8141C', es: 'Rojo',    en: 'Red' },
    { id: 3, key: 'brasa',   dark: '#FF7529', light: '#DF5310', es: 'Brasa',   en: 'Ember' },
    { id: 4, key: 'casco',   dark: '#F2C14E', light: '#C88B12', es: 'Casco',   en: 'Gold' },
    { id: 5, key: 'arcilla', dark: '#D97757', light: '#B55234', es: 'Arcilla', en: 'Clay' },
    { id: 6, key: 'ceniza',  dark: '#8B757B', light: '#7A656B', es: 'Ceniza',  en: 'Stone' }
  ];

  function parseDibujo(filas) {
    const celdas = [];
    for (let y = 0; y < filas.length && y < GRILLA_N; y++) {
      const row = filas[y];
      for (let x = 0; x < row.length && x < GRILLA_N; x++) {
        const c = Number(row[x]);
        if (c >= 1 && c <= 6) celdas.push([x, y, c]);
      }
    }
    return { w: GRILLA_N, h: GRILLA_N, celdas };
  }

  const DIBUJOS_MUESTRA = {
    agujero: parseDibujo([
      '....3443....',
      '..34111143..',
      '..4......4..',
      '.24......42.',
      '231144441132',
      '341111111143',
      '234433334432',
      '.24......42.',
      '..4......4..',
      '..34111143..',
      '....3443....',
      '............'
    ]),
    cafe: parseDibujo([
      '....6..6....',
      '...6..6.....',
      '....6..6....',
      '............',
      '..1111111...',
      '..13333311..',
      '..1555551.1.',
      '..1555551.1.',
      '..15555511..',
      '..1111111...',
      '.666666666..',
      '............'
    ]),
    clawd: parseDibujo([
      '....4444....',
      '...414444...',
      '..33333333..',
      '..55555555..',
      '..51555155.5',
      '..555555555.',
      '.555555555..',
      '..55555555..',
      '..5.5..5.5..',
      '..5.5..5.5..',
      '.6666666666.',
      '............'
    ]),
    desierto: parseDibujo([
      '........22..',
      '.......2332.',
      '........22..',
      '.....1......',
      '..1..1..1...',
      '..1..1..1...',
      '..1111..1...',
      '.....1111...',
      '.....1......',
      '....5555....',
      '.5555555555.',
      '666666666666'
    ]),
    terminal: parseDibujo([
      '............',
      '.6666666666.',
      '.62.3.4...6.',
      '.6666666666.',
      '.6........6.',
      '.6.1......6.',
      '.6..1.....6.',
      '.6.1..222.6.',
      '.6........6.',
      '.6666666666.',
      '....6666....',
      '..66666666..'
    ]),
    michi: parseDibujo([
      '............',
      '..1......1..',
      '..11....11..',
      '..12111121..',
      '..11111111..',
      '..1.1111.1..',
      '.6111221116.',
      '..11111111..',
      '.6.111111.6.',
      '....1111....',
      '............',
      '............'
    ]),
    cohete: parseDibujo([
      '.....2......',
      '....222.....',
      '....111.....',
      '...11211....',
      '...11111....',
      '...11111....',
      '..2111112...',
      '..2211122...',
      '....343.....',
      '...34443....',
      '....232.....',
      '.....2......'
    ]),
    corazon: parseDibujo([
      '............',
      '..222..222..',
      '.2242222222.',
      '.2412222222.',
      '.2222222222.',
      '..22222222..',
      '...222222...',
      '....2222....',
      '.....22.....',
      '............',
      '............',
      '............'
    ]),
    luna: parseDibujo([
      '.........1..',
      '....444.....',
      '..4433......',
      '.443........',
      '.443....3...',
      '.443........',
      '.443.....4..',
      '..4433......',
      '...4444.....',
      '.....44.....',
      '..1.........',
      '............'
    ]),
    martillo: parseDibujo([
      '...111111...',
      '..16666612..',
      '..11111112..',
      '....55......',
      '....55......',
      '....55......',
      '....55......',
      '............',
      '.22222.2222.',
      '.25552.2552.',
      '.22222.2222.',
      '............'
    ])
  };

  // 14 tarjetas de ejemplo variadas (sin nombres de personas reales).
  // Ordenadas de la base (hilada 1) hacia la hilada activa superior para armar un aparejo real.
  const MUESTRAS = [
    {
      id: 'ej-01',
      mensaje: { es: 'Me quedé pegado mirando el agujero negro', en: 'Got stuck staring at the black hole' },
      autor: { es: 'turno de noche', en: 'night shift' },
      dibujo: DIBUJOS_MUESTRA.agujero,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-05',
      mensaje: { es: 'Probé el predictor de UFC y me ganó dos peleas seguidas', en: 'Tried the UFC predictor and it beat me twice in a row' },
      autor: { es: 'pasando por aquí', en: 'passing by' },
      dibujo: null,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-03',
      mensaje: { es: 'Café listo, buen código', en: 'Coffee ready, clean code' },
      autor: { es: 'desde el norte', en: 'from up north' },
      dibujo: DIBUJOS_MUESTRA.cafe,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-04',
      mensaje: { es: '', en: '' },
      autor: { es: '', en: '' },
      dibujo: DIBUJOS_MUESTRA.clawd,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-02',
      mensaje: { es: 'Qué buen detalle lo de Clawd con casco', en: 'Love the hard-hat Clawd detail' },
      autor: { es: '', en: '' },
      dibujo: null,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-07',
      mensaje: { es: 'Entré a ver el CV y terminé recorriendo todo el sitio', en: 'Came for the resume, stayed exploring the whole site' },
      autor: { es: 'equipo dev', en: 'dev team' },
      dibujo: DIBUJOS_MUESTRA.terminal,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-11',
      mensaje: { es: 'Buen pulso en el movimiento, nada sobra', en: 'Great restraint in the motion, nothing extra' },
      autor: { es: 'ojo de diseño', en: 'design eye' },
      dibujo: DIBUJOS_MUESTRA.corazon,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-06',
      mensaje: { es: 'Saludos desde el desierto', en: 'Greetings from the desert' },
      autor: { es: '', en: '' },
      dibujo: DIBUJOS_MUESTRA.desierto,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-08',
      mensaje: { es: '', en: '' },
      autor: { es: 'michi', en: 'cat fan' },
      dibujo: DIBUJOS_MUESTRA.michi,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-09',
      mensaje: { es: 'El modo claro sobre mármol se ve impecable', en: 'The marble light mode looks sharp' },
      autor: { es: '', en: '' },
      dibujo: null,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-10',
      mensaje: { es: 'Mucho éxito en lo que viene', en: 'Best of luck with what comes next' },
      autor: { es: '', en: '' },
      dibujo: DIBUJOS_MUESTRA.cohete,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-12',
      mensaje: { es: '', en: '' },
      autor: { es: '', en: '' },
      dibujo: DIBUJOS_MUESTRA.luna,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-13',
      mensaje: { es: 'Rápido en el celular, sin nada que estorbe', en: 'Snappy on mobile, nothing gets in the way' },
      autor: { es: 'en el metro', en: 'on the train' },
      dibujo: null,
      estado: 'aprobada',
      ejemplo: true
    },
    {
      id: 'ej-14',
      mensaje: { es: 'Dejo mi ladrillo en la obra', en: 'Leaving my brick on the wall' },
      autor: { es: 'obrero anónimo', en: 'anonymous builder' },
      dibujo: DIBUJOS_MUESTRA.martillo,
      estado: 'aprobada',
      ejemplo: true
    }
  ];

  // Almacenamiento solo en memoria (sin servidor ni localStorage)
  let seq = 15;
  let mostrarEjemplos = true;
  const propias = [];

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function sanitizarDibujo(dibujo) {
    if (!dibujo || !Array.isArray(dibujo.celdas)) return null;
    const mapa = new Map();
    for (const item of dibujo.celdas) {
      if (!Array.isArray(item) || item.length < 3) continue;
      const x = Math.trunc(item[0]);
      const y = Math.trunc(item[1]);
      const c = Math.trunc(item[2]);
      if (x >= 0 && x < GRILLA_N && y >= 0 && y < GRILLA_N && c >= 1 && c <= 6) {
        mapa.set(y * GRILLA_N + x, [x, y, c]);
      }
    }
    if (!mapa.size) return null;
    return { w: GRILLA_N, h: GRILLA_N, celdas: Array.from(mapa.values()) };
  }

  function bytesUtf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str).length;
    return unescape(encodeURIComponent(str)).length;
  }

  /**
   * Lee las tarjetas actuales desde memoria.
   * Para conectar un servidor: reemplazar por fetch('/api/tarjetas').
   */
  async function leerTarjetas() {
    const lista = mostrarEjemplos ? MUESTRAS.concat(propias) : propias.slice();
    return clonar(lista);
  }

  /**
   * Crea y guarda una tarjeta nueva en memoria con estado pendiente de aprobación.
   * Valida contenido no vacío, largos máximos y JSON < 4 KB.
   * Para conectar un servidor: reemplazar el push en memoria por POST /api/tarjetas.
   */
  async function crearTarjeta(datos) {
    const mensaje = typeof datos?.mensaje === 'string'
      ? datos.mensaje.replace(/\s+/g, ' ').trim().slice(0, MAX_MENSAJE)
      : '';
    const autor = typeof datos?.autor === 'string'
      ? datos.autor.replace(/\s+/g, ' ').trim().slice(0, MAX_AUTOR)
      : '';
    const dibujo = sanitizarDibujo(datos?.dibujo);

    if (!mensaje && !dibujo) {
      const err = new Error('EMPTY_CARD');
      err.code = 'EMPTY_CARD';
      throw err;
    }

    const tarjeta = {
      id: 'usr-' + String(seq++).padStart(2, '0'),
      mensaje,
      autor,
      dibujo,
      estado: 'pendiente',
      ejemplo: false,
      creada: new Date().toISOString()
    };

    const json = JSON.stringify(tarjeta);
    const bytes = bytesUtf8(json);
    if (bytes >= MAX_JSON_BYTES) {
      const err = new Error('CARD_TOO_LARGE');
      err.code = 'CARD_TOO_LARGE';
      throw err;
    }

    propias.push(tarjeta);
    return { tarjeta: clonar(tarjeta), bytes };
  }

  function alternarEjemplos(activo) {
    mostrarEjemplos = Boolean(activo);
    return mostrarEjemplos;
  }

  function usaEjemplos() {
    return mostrarEjemplos;
  }

  global.leerTarjetas = leerTarjetas;
  global.crearTarjeta = crearTarjeta;
  global.MuroDatos = {
    GRILLA_N,
    MAX_MENSAJE,
    MAX_AUTOR,
    MAX_JSON_BYTES,
    PALETA_OBRA,
    leerTarjetas,
    crearTarjeta,
    alternarEjemplos,
    usaEjemplos,
    bytesUtf8
  };
})(window);
