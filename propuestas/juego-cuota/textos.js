/* Textos de "Cuota al límite" y la frase del final. No toca la página. */
window.Textos = (() => {
  const T = {
    es: {
      titulo: 'Cuota al límite', agentes: ['Barato', 'Medio', 'Pesado'], unidad: n => n === 1 ? 'roca lista' : 'rocas listas', de: t => `de ${t} rocas`, tiempo: 'Segundos', record: 'Tu récord', otra: 'Otra partida',
      inicio: { mouse: 'Clawd te pasa las rocas. Mándalas a quien las aguante: con un clic, arrastrando o con 1, 2 y 3.', dedo: 'Clawd te pasa las rocas. Toca a quien las aguante.' },
      frio: 'Listo', calor: n => `Calor ${n} %`, funde: 'Se funde con esta', ceniza: s => `Vuelve en ${s} s`, cuota: n => `Cuota ${n}`, seco: 'Sin cuota',
      fundio: n => `${n} se fundió y devolvió la roca más grande.`, perdida: 'Se cayó una: no la hagas esperar.', sinCuota: 'Al pesado no le queda cuota.', fuera: n => `${n} todavía está en cenizas.`,
      fin: { casi: 'Casi perfecta. Repartiste mejor que nadie.', seco: 'El pesado se quedó sin cuota antes del final. Guárdalo para las grandes.', fundidos: n => `Se fundieron ${n} veces. Deja que se enfríen y rota entre los dos.`, sobra: c => `Te sobró ${c} de cuota: el pesado podía ayudarte más.`, bien: 'Buen reparto. Las grandes del final son las que cuestan.' },
      primero: 'Ese es tu récord por ahora.', nuevo: d => `Récord nuevo, por ${d}.`, igual: 'Igualaste tu récord.', lejos: d => `Te faltó${d === 1 ? '' : 'n'} ${d} para tu récord.`,
      foreman: 'Esto mismo hace foreman, mi herramienta, con modelos de IA.', aria: (n, k, e) => `${n}, tecla ${k}: ${e}`, resumen: (p, t, c, r) => `Terminó. ${p} de ${t} rocas listas. Sobró ${c} de cuota. Tu récord: ${r}.`,
    },
    en: {
      titulo: 'Quota at the limit', agentes: ['Cheap', 'Medium', 'Heavy'], unidad: n => n === 1 ? 'rock done' : 'rocks done', de: t => `of ${t} rocks`, tiempo: 'Seconds', record: 'Your best', otra: 'Play again',
      inicio: { mouse: 'Clawd hands you the rocks. Send each one to whoever can take it: click, drag, or press 1, 2 and 3.', dedo: 'Clawd hands you the rocks. Tap whoever can take each one.' },
      frio: 'Ready', calor: n => `Heat ${n}%`, funde: 'This one melts it', ceniza: s => `Back in ${s} s`, cuota: n => `Quota ${n}`, seco: 'No quota left',
      fundio: n => `${n} melted and sent the rock back, bigger.`, perdida: 'One fell: don’t keep them waiting.', sinCuota: 'Heavy has no quota left.', fuera: n => `${n} is still ashes.`,
      fin: { casi: 'Almost perfect. Nobody splits work like you.', seco: 'Heavy ran out of quota before the end. Save it for the big ones.', fundidos: n => `They melted ${n} times. Let them cool and take turns.`, sobra: c => `You had ${c} quota left: Heavy could have helped more.`, bien: 'Good split. The big ones at the end are the hard part.' },
      primero: 'That is your best so far.', nuevo: d => `New best, by ${d}.`, igual: 'You matched your best.', lejos: d => `${d} short of your best.`,
      foreman: 'This is what foreman, my tool, does with AI models.', aria: (n, k, e) => `${n}, key ${k}: ${e}`, resumen: (p, t, c, r) => `Finished. ${p} of ${t} rocks done. ${c} quota left. Your best: ${r}.`,
    },
  };
  /* r: { puntos, totales, cuota, fundidos, antes (récord previo) } */
  function frase(r, l) {
    const t = T[l], p = r.puntos / r.totales, d = r.puntos - r.antes;
    const que = p >= .9 ? t.fin.casi : r.fundidos >= 3 ? t.fin.fundidos(r.fundidos) : r.cuota < 10 && p < .8 ? t.fin.seco : r.cuota >= 25 ? t.fin.sobra(r.cuota) : t.fin.bien;
    return `${que} ${!r.antes ? t.primero : d > 0 ? t.nuevo(d) : d === 0 ? t.igual : t.lejos(-d)}`;
  }
  return { T, frase };
})();
