/* Textos y la frase del final. Recibe números y devuelve palabras; no toca la página. */
window.Textos = (() => {
  const T = {
    es: {
      titulo: 'Última vuelta', unidad: 'vueltas', record: 'Tu récord',
      inicio: 'Tira hacia atrás y suelta: cuenta las vueltas que da.',
      vuelo: { dedo: 'Toca una vez para empujarla.', mouse: 'Haz clic una vez para empujarla.', tecla: 'Espacio la empuja, una sola vez.' },
      tablero: 'Tablero de Última vuelta. Flechas izquierda y derecha: ángulo. Arriba y abajo: fuerza. Espacio: soltar la estrella y, en vuelo, empujarla una vez.',
      regalo: d => `El empujón te regaló ${d}.`, bota: s => `El empujón la botó al agujero: sin él daba ${s}.`, saca: s => `El empujón la sacó: sin él daba ${s}.`, igual: 'El empujón no cambió nada.',
      directo: 'Directo al agujero: apunta más al lado.', escapa: 'Se escapó.', fuerte: 'Se escapó: ibas muy fuerte.', cae: 'Cayó con el empujón sin usar.',
      primero: 'Ese es tu récord por ahora.', nuevo: d => `Récord nuevo, por ${d}.`, empate: 'Igualaste tu récord.', pelo: d => `Por un pelito: faltó ${d} para tu récord.`, lejos: d => `Quedaste a ${d} de tu récord.`,
    },
    en: {
      titulo: 'One more lap', unidad: 'laps', record: 'Your best',
      inicio: 'Pull back and let go: count the laps it makes.',
      vuelo: { dedo: 'Tap once to push it.', mouse: 'Click once to push it.', tecla: 'Space pushes it, just once.' },
      tablero: 'One more lap board. Left and right arrows: angle. Up and down: power. Space: release the star and, mid-flight, push it once.',
      regalo: d => `Your push added ${d}.`, bota: s => `Your push dropped it in: without it, ${s}.`, saca: s => `Your push threw it out: without it, ${s}.`, igual: 'Your push changed nothing.',
      directo: 'Straight into the hole: aim wider.', escapa: 'It got away.', fuerte: 'It got away: too much power.', cae: 'It fell with your push unused.',
      primero: 'That is your best so far.', nuevo: d => `New best, by ${d}.`, empate: 'You matched your best.', pelo: d => `So close: ${d} short of your best.`, lejos: d => `${d} short of your best.`,
    },
  };
  const num = (n, l) => n.toFixed(1).replace('.', l === 'es' ? ',' : '.');
  /* r: { puntos, fin, fuerza, impulso (true si quedó sin usar), sin (puntos que daba sin empujón), antes (récord previo) } */
  function frase(r, l) {
    const t = T[l], d = +(r.puntos - r.sin).toFixed(1), g = +(r.puntos - r.antes).toFixed(1);
    const que = !r.impulso ? (d > 0 ? t.regalo(num(d, l)) : d === 0 ? t.igual : r.fin === 'escapa' ? t.saca(num(r.sin, l)) : t.bota(num(r.sin, l)))
      : r.fin === 'escapa' ? (r.fuerza > .5 ? t.fuerte : t.escapa) : r.puntos < .8 ? t.directo : t.cae;
    const como = !r.antes ? t.primero : g > 0 ? t.nuevo(num(g, l)) : g === 0 ? t.empate : g >= -.3 ? t.pelo(num(-g, l)) : t.lejos(num(-g, l));
    return `${que} ${como}`;
  }
  return { T, num, frase };
})();
