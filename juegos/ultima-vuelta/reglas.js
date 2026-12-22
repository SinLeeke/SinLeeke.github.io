/* Reglas de "Última vuelta": la simulación pura, sin dibujo ni DOM. Sirve como <script> y con import en Node.
   Unidades del tablero: el agujero está en (0,0) y su horizonte mide 1. La y crece hacia abajo, como en la pantalla.
   El paso es fijo y el movimiento usa solo sumas, productos y raíces, así que un tiro igual da lo mismo en cualquier equipo.
   No hay azar en el vuelo: la semilla solo reparte las estrellas del fondo y los tiros de balance.mjs. */
(() => {
  const K = {
    PASO: 1 / 240, DURA: 22, BORDE: 7, ESTRELLA: { x: 0, y: 4.773 },
    ABRE: 90,        // se tira siempre hacia el lado del agujero: a lo más 90 grados a cada lado
    GM: 261.9, PRECESION: .617, // parte de la atracción que baja con 1/r y no con 1/r²: la elipse no cierra y se vuelve rosetón
    ROCE: 1.719, N: 4, // freno del disco: ROCE en el horizonte, y cae con 1/r^(2N)
    CANSANCIO: 19.375, PISO: .836, // con los segundos el gas frena más, y al final frena en todo el tablero
    VMIN: 6.538, VMAX: 8.768,
    EMPUJON: .34, CARGA: 9, ALIVIO: .5, // cuánto acelera (parte de la velocidad que lleva: cerca del agujero pesa más) y cuánto cansancio queda
  };
  const tope = (v, a, b) => Math.max(a, Math.min(b, v));

  /* angulo: grados, 0 apunta al agujero y crece hacia la derecha. fuerza: 0 a 1 */
  const normal = ({ angulo, fuerza }) => ({ angulo: Math.round(tope(angulo, -K.ABRE, K.ABRE) * 10) / 10, fuerza: Math.round(tope(fuerza, 0, 1) * 1000) / 1000 });
  function lanzar(tiro) {
    const { angulo, fuerza } = normal(tiro), a = angulo * Math.PI / 180, v = K.VMIN + (K.VMAX - K.VMIN) * fuerza;
    return { x: K.ESTRELLA.x, y: K.ESTRELLA.y, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, n: 0, cansa: 0, giro: 0, roce: 0, impulso: true, nImpulso: -1, fin: null };
  }

  function paso(s) {
    if (s.fin) return s;
    const h = K.PASO, r2 = s.x * s.x + s.y * s.y, r = Math.sqrt(r2), c = s.cansa / K.CANSANCIO;
    const g = K.GM * ((1 - K.PRECESION) / r + K.PRECESION / 4) / r2;
    let cerca = 1; for (let i = 0; i < K.N; i++) cerca /= r2;
    s.roce = K.ROCE * cerca * (1 + c * c) + K.PISO * c * c * c * c * c * c;
    const k = 1 - Math.min(.5, s.roce * h);
    s.vx = (s.vx - s.x * g * h) * k; s.vy = (s.vy - s.y * g * h) * k;
    const x = s.x + s.vx * h, y = s.y + s.vy * h, q = x * x + y * y;
    s.giro += Math.atan2(s.x * y - s.y * x, s.x * x + s.y * y);
    s.x = x; s.y = y; s.n++; s.cansa += h;
    if (q <= 1) s.fin = 'cae'; else if (q >= K.BORDE * K.BORDE) s.fin = 'escapa'; else if (s.n * h >= K.DURA) s.fin = 'cae';
    return s;
  }

  /* el empujón se carga en vuelo: parte en un cuarto y llega entero a los CARGA segundos */
  const carga = s => .25 + .75 * Math.min(1, s.n * K.PASO / K.CARGA);
  function empujar(s) {
    if (!s.impulso || s.fin) return false;
    const e = 1 + K.EMPUJON * carga(s); s.vx *= e; s.vy *= e; s.cansa *= K.ALIVIO; s.impulso = false; s.nImpulso = s.n;
    return true;
  }

  const vueltas = s => Math.abs(s.giro) / (2 * Math.PI);
  const puntos = v => Math.floor(v * 10 + 1e-9) / 10; // hacia abajo: 7,96 todavía no son 8

  /* un tiro completo. nImpulso: paso en que se empuja, -1 si no se usa. cada: función opcional que mira cada paso */
  function tirar({ angulo, fuerza, nImpulso = -1 }, cada) {
    const s = lanzar({ angulo, fuerza });
    while (!s.fin) { if (s.n === nImpulso) empujar(s); paso(s); if (cada) cada(s); }
    return s;
  }

  const azar = semilla => { let a = semilla >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  globalThis.Reglas = { K, normal, lanzar, paso, carga, empujar, vueltas, puntos, tirar, azar };
})();
