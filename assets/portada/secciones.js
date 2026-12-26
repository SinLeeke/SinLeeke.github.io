/* el color y la entrada de cada sección, los dos juegos del agujero negro, la ruta de Experiencia y las calcomanías de Habilidades */
{
/* un solo color de página: cuando la sección que viene pasa la mitad de la pantalla, todo se funde a sus colores */
const hojas=$('hojas'),bandas=[...hojas.querySelectorAll('.banda')],tema=new Map(bandas.map(b=>[b,['--f','--t','--a'].map(k=>[k,b.style.getPropertyValue(k)]).filter(p=>p[1])])),barra=document.querySelector('meta[name=theme-color]');
const cerca=new Set,piezas=new Map(bandas.map(b=>[b,b.querySelector('.jgo')?[...b.querySelectorAll('.tx,.mando')]:[b]]));let puesta=bandas[0];
const pinta=(b,v=puesta)=>piezas.get(b).forEach(e=>tema.get(v).forEach(([k,c])=>e.style.setProperty(k,c)));
const viste=b=>{puesta=b;const f=tema.get(b)[0][1];hojas.style.backgroundColor=f;cerca.forEach(x=>pinta(x));if(scrollY>$('via').offsetHeight-innerHeight*.98){document.body.style.backgroundColor=f;if(barra)barra.content=f}};
bandas.forEach(b=>pinta(b));hojas.style.backgroundColor=tema.get(puesta)[0][1];
/* una sección toma el color vigente antes de asomar, y de ahí en adelante se funde junto con el resto */
const asoma=new IntersectionObserver(l=>l.forEach(e=>{const b=e.target;if(e.isIntersecting){pinta(b);cerca.add(b);b.offsetWidth}else cerca.delete(b);piezas.get(b).forEach(p=>p.classList.toggle('funde',e.isIntersecting))}),{rootMargin:'12% 0px'});
const linea=new IntersectionObserver(l=>l.forEach(e=>e.isIntersecting&&viste(e.target)),{rootMargin:'-50% 0px -49.9% 0px'});bandas.forEach(b=>{asoma.observe(b);linea.observe(b)});
/* lo que hay en cada sección sube a su lugar la primera vez que aparece; si vienes de abajo ya está puesto */
const PASO={'.sabe>div':3,'.ruta ol>li':3,'.mios article':2,'.jgo>*':3},llegan=new IntersectionObserver(l=>l.forEach(e=>{const t=e.target;if(!e.isIntersecting){if(e.boundingClientRect.bottom<0){t.classList.remove('sube');llegan.unobserve(t)}return}llegan.unobserve(t);if(e.boundingClientRect.top<0){t.classList.remove('sube');return}t.classList.add('ya');setTimeout(()=>t.classList.remove('sube','ya'),1500)}),{rootMargin:'0px 0px -9% 0px'});
hojas.querySelectorAll('.banda h2,.sub,.jgo>*,.mios article,.ruta ol>li,.sabe>div,.hoja>*,#v-lista,.correo,.lnk,.pie2 small').forEach(e=>{const k=Object.keys(PASO).find(k=>e.matches(k)),i=k?[...e.parentElement.children].indexOf(e)%PASO[k]:e.matches('.sub')?1:0;e.style.setProperty('--d',i*80+'ms');e.classList.add('sube');llegan.observe(e)});

/* juegos: el video se carga al llegar; si no puede partir queda la imagen. El récord sale si ya jugaste */
const mira=new IntersectionObserver(es=>es.forEach(({target:v,isIntersecting:ve})=>{let m=v.querySelector('video');if(!ve||quieto.matches||navigator.connection?.saveData){m?.pause();return}
 if(!m){m=Object.assign(document.createElement('video'),{muted:true,loop:true,playsInline:true,src:v.dataset.vista+'.mp4'});m.onplaying=()=>m.classList.add('ya');v.append(m)}m.play().catch(()=>{})}),{threshold:.25});
document.querySelectorAll('[data-vista]').forEach(v=>mira.observe(v));
const MARCA={'jj-juego-vuelta':[g=>g.puntos,n=>['Tu récord: '+n.toFixed(1).replace('.',',')+' vueltas','Your best: '+n.toFixed(1)+' laps']],'jj-juego-cuota':[g=>g.tareas,n=>['Tu récord: '+n+' rocas','Your best: '+n+' rocks']]};
const record=()=>document.querySelectorAll('[data-record]').forEach(e=>{const[lee,dos]=MARCA[e.dataset.record];let n=0;try{n=+lee(JSON.parse(localStorage.getItem(e.dataset.record))||{})||0}catch{/* sin almacenamiento */}e.hidden=!(n>0);if(n>0)di(e,...dos(n))});
record();addEventListener('pageshow',record);

/* Experiencia es un recorrido: el bus avanza hasta la última parada cuando llegas */
const ruta=$('ruta'),bus=ruta.firstElementChild,ult=ruta.querySelector('ol>li:last-child');
const mide=()=>{ruta.style.setProperty('--x',ult.offsetLeft+'px');ruta.style.setProperty('--y',ult.offsetTop+'px')};new ResizeObserver(mide).observe(ruta);mide();
const llega=new IntersectionObserver(e=>{if(e[0].isIntersecting){bus.classList.add('va');llega.disconnect()}},{threshold:.45});llega.observe(ruta);

/* Habilidades: cada calcomanía lleva a la escena del proyecto */
document.querySelectorAll('[data-usos]').forEach(d=>d.dataset.usos.split(' ').forEach(i=>{const b=document.createElement('button');b.type='button';b.innerHTML=pegatina(FIG[i].k)+`<span>${FIG[i].n}</span>`;b.onclick=()=>irA(+i);d.append(b);alIdioma(()=>b.lastElementChild.textContent=FIG[i].n)}));
}
