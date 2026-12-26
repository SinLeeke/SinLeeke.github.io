/* idioma, los dos juegos del agujero negro, la ruta de Experiencia y las calcomanías de Habilidades */
{
/* idioma: se guarda en las mismas preferencias que leen las demos y los juegos */
const id=$('idioma');if(EN){id.textContent='ES';id.lang='es';id.setAttribute('aria-label','Cambiar a español')}
id.onclick=()=>{let s={};try{s=JSON.parse(localStorage.getItem('jj-prefs')||'{}');s.lang=EN?'es':'en';localStorage.setItem('jj-prefs',JSON.stringify(s))}catch{/* sin almacenamiento */}location.reload()};
document.title=idi(document.title,'Juan José Gómez Vergara · Portfolio');

/* juegos: el video se carga al llegar; si no puede partir queda la imagen. El récord sale si ya jugaste */
const mira=new IntersectionObserver(es=>es.forEach(({target:v,isIntersecting:ve})=>{let m=v.querySelector('video');if(!ve||quieto.matches||navigator.connection?.saveData){m?.pause();return}
 if(!m){m=Object.assign(document.createElement('video'),{muted:true,loop:true,playsInline:true,src:v.dataset.vista+'.mp4'});m.onplaying=()=>m.classList.add('ya');v.append(m)}m.play().catch(()=>{})}),{threshold:.25});
document.querySelectorAll('[data-vista]').forEach(v=>mira.observe(v));
const MARCA={'jj-juego-vuelta':[g=>g.puntos,n=>idi('Tu récord: '+n.toFixed(1).replace('.',',')+' vueltas','Your best: '+n.toFixed(1)+' laps')],'jj-juego-cuota':[g=>g.tareas,n=>idi('Tu récord: '+n+' rocas','Your best: '+n+' rocks')]};
const record=()=>document.querySelectorAll('[data-record]').forEach(e=>{const[lee,di]=MARCA[e.dataset.record];let n=0;try{n=+lee(JSON.parse(localStorage.getItem(e.dataset.record))||{})||0}catch{/* sin almacenamiento */}e.hidden=!(n>0);if(n>0)e.textContent=di(n)});
record();addEventListener('pageshow',record);

/* Experiencia es un recorrido: el bus avanza hasta la última parada cuando llegas */
const ruta=$('ruta'),bus=ruta.firstElementChild,ult=ruta.querySelector('ol>li:last-child');
const mide=()=>{ruta.style.setProperty('--x',ult.offsetLeft+'px');ruta.style.setProperty('--y',ult.offsetTop+'px')};new ResizeObserver(mide).observe(ruta);mide();
const llega=new IntersectionObserver(e=>{if(e[0].isIntersecting){bus.classList.add('va');llega.disconnect()}},{threshold:.45});llega.observe(ruta);

/* Habilidades: cada calcomanía lleva a la escena del proyecto */
document.querySelectorAll('[data-usos]').forEach(d=>d.dataset.usos.split(' ').forEach(i=>{const b=document.createElement('button');b.type='button';b.innerHTML=calco(FIG[i].k)+`<span>${FIG[i].n}</span>`;b.onclick=()=>irA(+i);d.append(b)}));
}
