// Comprueba el equilibrio con 3.000 tiros: node pruebas/balance-ultima-vuelta.mjs. Termina con código 1 si un número queda fuera de rango.
import '../juegos/ultima-vuelta/reglas.js';
const { K, tirar, vueltas, azar } = globalThis.Reglas;
const N = 3000, rnd = azar(7), falla = [];
const juega = o => { const s = tirar(o); return { angulo: o.angulo, fuerza: o.fuerza, v: vueltas(s), t: s.n * K.PASO, fin: s.fin }; };
const mediana = a => a.slice().sort((x, y) => x - y)[a.length >> 1], n1 = x => x.toFixed(2), pct = x => (x * 100).toFixed(1) + ' %';
const revisa = (nombre, valor, ok, rango) => { console.log(`${ok ? 'ok   ' : 'FUERA'} ${nombre}: ${valor}  (${rango})`); if (!ok) falla.push(nombre); };

/* al azar en todo lo que el juego deja hacer: 90 grados a cada lado y cualquier fuerza */
const tiros = Array.from({ length: N }, () => juega({ angulo: (rnd() * 2 - 1) * K.ABRE, fuerza: rnd() })), vs = tiros.map(t => t.v);
revisa('azar sin empujón, mediana', n1(mediana(vs)), mediana(vs) >= 1 && mediana(vs) <= 3, '1 a 3 vueltas');
const cortos = vs.filter(v => v < .5).length / N; revisa('azar, menos de media vuelta', pct(cortos), cortos < .36, 'menos de 36 %: uno de cada tres ángulos apunta directo al agujero, y el juego te lo dice');

/* el mejor tiro: los 12 mejores del azar, afinados por los dos lados */
const orden = tiros.slice().sort((a, b) => b.v - a.v);
const afina = t => { let m = t; for (let da = 2, df = .04; da > .08; da *= .6, df *= .6) for (let i = 0; i < 10; i++) { const c = juega({ angulo: Math.max(-90, Math.min(90, m.angulo + (rnd() * 2 - 1) * da)), fuerza: Math.max(0, Math.min(1, m.fuerza + (rnd() * 2 - 1) * df)) }); if (c.v > m.v) m = c; } return m; };
const mejor = orden.slice(0, 12).map(afina).sort((a, b) => b.v - a.v)[0];
console.log(`      mejor tiro: ${n1(mejor.angulo)} grados, fuerza ${n1(mejor.fuerza)}, ${n1(mejor.t)} s`);
revisa('mejor tiro sin empujón', n1(mejor.v), mejor.v >= 6 && mejor.v <= 10, '6 a 10 vueltas');

/* el empujón en cada momento del mejor tiro, y también en los 150 mejores tiros para que ninguno se dispare */
const conEmpujon = []; for (let n = 1; n < mejor.t / K.PASO; n += 6) conEmpujon.push(juega({ ...mejor, nImpulso: n }));
const cima = Math.max(...conEmpujon.map(t => t.v)); revisa('mejor tiro con el empujón en su mejor momento', n1(cima), cima >= 10 && cima <= 16, '10 a 16 vueltas');
const ayuda = conEmpujon.filter(t => t.v > mejor.v).length / conEmpujon.length; revisa('momentos en que el empujón ayuda', pct(ayuda), ayuda < .5, 'menos de 50 %');
let techo = 0, dura = Math.max(...tiros.map(t => t.t), ...conEmpujon.map(t => t.t));
for (const t of orden.slice(0, 150)) for (let u = .1; u < 1; u += .045) { const r = juega({ ...t, nImpulso: Math.round(t.t * u / K.PASO) }); techo = Math.max(techo, r.v); dura = Math.max(dura, r.t); }
revisa('lo máximo visto en los 150 mejores tiros con empujón', n1(techo), techo <= 16, 'hasta 16 vueltas');
revisa('tiro más largo', n1(dura) + ' s', dura <= 22.001, 'hasta 22 s');

/* precisión: cada paso de 1 grado entre 3 grados antes y 3 después del mejor tiro */
const cerca = [-3, -2, -1, 0, 1, 2, 3].map(d => juega({ ...mejor, angulo: mejor.angulo + d }).v), pasos = cerca.slice(1).map((v, i) => Math.abs(v - cerca[i])), medio = pasos.reduce((a, b) => a + b) / pasos.length;
console.log('      vueltas de -3 a +3 grados: ' + cerca.map(n1).join('  '));
revisa('1 grado cerca del mejor tiro, cambio medio', n1(medio), medio >= .2 && medio <= 2, '0,2 a 2 vueltas'); revisa('1 grado cerca del mejor tiro, cambio máximo', n1(Math.max(...pasos)), Math.max(...pasos) <= 2, 'hasta 2 vueltas');

/* la trampa obvia: todo a la derecha y a fondo */
const bruto = juega({ angulo: 90, fuerza: 1 }), puesto = vs.filter(v => v > bruto.v).length / N; revisa('fuerza máxima perpendicular', `${n1(bruto.v)} vueltas, la supera el ${pct(puesto)}`, puesto > .15, 'fuera del 15 % mejor');

console.log(falla.length ? `FALLA: ${falla.join(', ')}` : `OK balance: ${N} tiros`); process.exit(falla.length ? 1 : 0);
