/* Lógica pura y estado explícito del retrato-eclipse (sin DOM de render ni WebGL).
   Estados de UI en data-estado: cargando · descubriendo · reposo · guiado · quieto · fallback */
(function (global) {
  'use strict';

  var REST_ANGLE = 2.48; // ~142°: luz editorial 3/4 arriba-izquierda (Rembrandt suave)
  var REST_RAD = 0.76;   // distancia radial en unidades del retrato (cara bien iluminada y reconocible)

  var TEXTOS = {
    es: {
      title: 'Juan José Gómez · Eclipse',
      stageLabel: 'Retrato de Juan José Gómez delante de un eclipse. Usa las flechas para mover la luz alrededor de su rostro, o Inicio para volver al reposo.',
      roleDesc: 'retrato interactivo',
      alt: 'Retrato de Juan José Gómez Vergara iluminado a contraluz por un eclipse',
      sectors: [
        'Luz a la derecha, perfil derecho encendido',
        'Luz arriba a la derecha, borde en pelo y sien derecha',
        'Luz cenital sobre la coronilla',
        'Luz arriba a la izquierda, rostro iluminado en tres cuartos',
        'Luz a la izquierda, perfil izquierdo encendido',
        'Luz abajo a la izquierda, contraluz en hombro izquierdo',
        'Luz baja bajo el mentón, borde en ambos hombros',
        'Luz abajo a la derecha, contraluz en hombro derecho'
      ],
      center: 'Eclipse central detrás de la cabeza, cara en penumbra y borde encendido en pelo y hombros',
      rest: 'En reposo: luz de brasa arriba a la izquierda, rostro bien iluminado'
    },
    en: {
      title: 'Juan José Gómez · Eclipse',
      stageLabel: 'Portrait of Juan José Gómez in front of an eclipse. Use arrow keys to move the light around his face, or Home to return to rest.',
      roleDesc: 'interactive portrait',
      alt: 'Portrait of Juan José Gómez Vergara backlit by an eclipse',
      sectors: [
        'Light on the right, right profile lit',
        'Light upper right, rim light on hair and right temple',
        'Overhead corona light above the crown',
        'Light upper left, three-quarter lit face',
        'Light on the left, left profile lit',
        'Light lower left, rim light on left shoulder',
        'Low light beneath chin, rim on both shoulders',
        'Light lower right, rim light on right shoulder'
      ],
      center: 'Central eclipse behind the head, face in deep penumbra with lit hair and shoulder rim',
      rest: 'At rest: ember light upper left, face clearly illuminated'
    }
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function easeOutQuint(x) {
    var t = clamp(x, 0, 1);
    return 1 - Math.pow(1 - t, 4.2);
  }

  function polarToVec(angle, rad) {
    return { x: Math.cos(angle) * rad, y: Math.sin(angle) * rad };
  }

  function crearEstadoInicial(preferencias) {
    var reduce = preferencias.motion === 'reduce';
    var rest = polarToVec(REST_ANGLE, REST_RAD);
    return {
      ui: 'cargando',
      theme: preferencias.theme === 'light' ? 'light' : 'dark',
      lang: preferencias.lang === 'en' ? 'en' : 'es',
      motion: reduce ? 'reduce' : 'normal',
      ready: false,
      fallback: false,
      active: false,
      kbdMode: false,
      angle: REST_ANGLE,
      rad: REST_RAD,
      // En normal parte detrás de la cabeza (casi en sombra) y descubre la cara hacia rest
      lx: reduce ? rest.x : 0.0,
      ly: reduce ? rest.y + 0.16 : 0.30,
      tx: rest.x,
      ty: rest.y + 0.16,
      reveal: reduce ? 1 : 0,
      elapsed: reduce ? 3.4 : 0
    };
  }

  function calcularUi(s) {
    if (s.fallback) return 'fallback';
    if (!s.ready) return 'cargando';
    if (s.motion === 'reduce') return 'quieto';
    if (s.active || s.kbdMode) return 'guiado';
    if (s.reveal < 0.985) return 'descubriendo';
    return 'reposo';
  }

  function transicion(estado, evento) {
    var s = Object.assign({}, estado);
    var rest = polarToVec(REST_ANGLE, REST_RAD);

    switch (evento.tipo) {
      case 'LISTO':
        s.ready = true;
        s.fallback = !!evento.fallback;
        if (s.motion === 'reduce') {
          s.reveal = 1;
          s.lx = s.tx;
          s.ly = s.ty;
        }
        break;

      case 'PREFS':
        if (evento.theme === 'dark' || evento.theme === 'light') s.theme = evento.theme;
        if (evento.lang === 'es' || evento.lang === 'en') s.lang = evento.lang;
        if (evento.motion === 'reduce' || evento.motion === 'normal') {
          s.motion = evento.motion;
          if (s.motion === 'reduce') {
            s.reveal = 1;
            s.active = false;
            s.tx = s.kbdMode ? s.tx : rest.x;
            s.ty = s.kbdMode ? s.ty : rest.y + 0.16;
            s.lx = s.tx;
            s.ly = s.ty;
            s.elapsed = 3.4;
          }
        }
        break;

      case 'PUNTERO':
        s.active = true;
        s.kbdMode = false;
        // Coordenadas normalizadas p (-1.35..1.35) alrededor del centro óptico de la cabeza (0, 0.18)
        var dx = clamp(evento.px, -1.35, 1.35);
        var dy = clamp(evento.py - 0.18, -1.15, 1.15);
        var r = Math.hypot(dx, dy);
        if (r > 1.28) { dx *= 1.28 / r; dy *= 1.28 / r; r = 1.28; }
        s.angle = Math.atan2(dy, dx);
        s.rad = r;
        s.tx = dx;
        s.ty = dy + 0.18;
        // Si el usuario interactúa durante la entrada, aceleramos el descubrimiento
        if (s.reveal < 0.75) s.reveal = Math.max(s.reveal, 0.75);
        if (s.motion === 'reduce') {
          s.lx = s.tx;
          s.ly = s.ty;
          s.reveal = 1;
        }
        break;

      case 'SALIR':
        s.active = false;
        if (!s.kbdMode) {
          s.angle = REST_ANGLE;
          s.rad = REST_RAD;
          s.tx = rest.x;
          s.ty = rest.y + 0.16;
          if (s.motion === 'reduce') {
            s.lx = s.tx;
            s.ly = s.ty;
          }
        }
        break;

      case 'TECLA':
        s.kbdMode = true;
        s.active = false;
        if (evento.accion === 'reset') {
          s.kbdMode = false;
          s.angle = REST_ANGLE;
          s.rad = REST_RAD;
        } else if (evento.accion === 'izq') {
          s.angle += Math.PI / 8;
        } else if (evento.accion === 'der') {
          s.angle -= Math.PI / 8;
        } else if (evento.accion === 'mas') {
          s.rad = clamp(s.rad + 0.22, 0.08, 1.18);
        } else if (evento.accion === 'menos') {
          s.rad = clamp(s.rad - 0.22, 0.08, 1.18);
        }
        var pv = polarToVec(s.angle, s.rad);
        s.tx = pv.x;
        s.ty = pv.y + 0.18;
        s.reveal = 1;
        if (s.motion === 'reduce') {
          s.lx = s.tx;
          s.ly = s.ty;
        }
        break;

      case 'TICK':
        if (s.motion === 'reduce' || !s.ready) break;
        var dt = clamp(evento.dt || 0.016, 0.001, 0.06);
        s.elapsed += dt;
        // Entrada de 2.35s: parte casi en sombra y la luz descubre la cara
        if (s.reveal < 1) {
          var prog = clamp((s.elapsed - 0.08) / 2.35, 0, 1);
          s.reveal = Math.max(s.reveal, easeOutQuint(prog));
        }
        var targetX = s.tx;
        var targetY = s.ty;
        // En reposo, ligerísima respiración viva de la brasa (±3.5°), manteniendo siempre la cara bien iluminada
        if (!s.active && !s.kbdMode && s.reveal > 0.4) {
          var breathA = REST_ANGLE + Math.sin(s.elapsed * 0.55) * 0.065;
          var breathR = REST_RAD + Math.cos(s.elapsed * 0.41) * 0.035;
          var bv = polarToVec(breathA, breathR);
          targetX = bv.x * s.reveal;
          targetY = 0.26 * (1 - s.reveal) + (bv.y + 0.16) * s.reveal;
        }
        var k = 1 - Math.exp(-dt * (s.active ? 11.5 : 5.2));
        s.lx += (targetX - s.lx) * k;
        s.ly += (targetY - s.ly) * k;
        break;
    }

    s.ui = calcularUi(s);
    return s;
  }

  function describirLuz(s) {
    var t = TEXTOS[s.lang] || TEXTOS.es;
    if (!s.active && !s.kbdMode) return t.rest;
    if (s.rad < 0.22) return t.center;
    var norm = ((s.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    var idx = Math.round(norm / (Math.PI / 4)) % 8;
    return t.sectors[idx];
  }

  global.EclipseEstado = {
    TEXTOS: TEXTOS,
    REST_ANGLE: REST_ANGLE,
    REST_RAD: REST_RAD,
    crearEstadoInicial: crearEstadoInicial,
    transicion: transicion,
    describirLuz: describirLuz
  };
})(window);
