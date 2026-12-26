/* el cambio de idioma: los textos quedan de inmediato en el otro idioma y, encima, cada letra pasa por garabatos
   hasta que aparece la definitiva. La onda parte en el botón. */
{
const bt=$('idioma'),SUELTO='li,a,button';let vivas=[],reloj=0,callado=0;
/* cada letra se cambia por signos de un ancho parecido: así las palabras no bailan */
const ancho={},filas={},cx=document.createElement('canvas').getContext('2d'),mira=(c,f)=>{cx.font=f;return cx.measureText(c).width};
const orden=f=>filas[f]??=[...SIGNOS].map(s=>[mira(s,f),s]).sort((a,b)=>a[0]-b[0]);
const parecidos=(c,f)=>ancho[f+c]??=(()=>{const m=mira(c,f),o=orden(f);let i=0;while(i<o.length-1&&o[i][0]<m)i++;return o.slice(lim(i-5,0,o.length-11),lim(i-5,0,o.length-11)+11).map(p=>p[1])})();
(self.requestIdleCallback||(f=>setTimeout(f,1500)))(()=>document.fonts.ready.then(()=>[400,500,600].forEach(p=>orden(`${p} 20px ${LETRA}`))));
const corta=()=>{for(const v of vivas)v.caja.replaceWith(v.nodo);vivas=[];cancelAnimationFrame(reloj)};
const fin=()=>{corta();CANJE=null;callado=setTimeout(()=>document.querySelectorAll('[data-vivo]').forEach(e=>{e.setAttribute('aria-live',e.dataset.vivo);e.removeAttribute('data-vivo')}),150)};
/* lo que se ve en pantalla: cada texto con su elemento */
const aLaVista=()=>{const R=[],t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(t.nextNode()){const n=t.currentNode,e=n.parentElement;if(!n.data.trim()||e.closest('script,noscript,svg,#intro,#estado,#rot,textarea'))continue;const b=e.getBoundingClientRect();if(b.bottom<0||b.top>innerHeight||b.right<0||b.left>innerWidth||!b.width||e.checkVisibility&&!e.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;R.push(n)}return R};
const bloque=e=>{while(getComputedStyle(e).display==='inline')e=e.parentElement;return e};
const mide=l=>new Map(l.map(e=>[e,[e.offsetWidth,e.offsetHeight]]));

function paso(ms){
 let queda=false;for(const v of vivas){const s=ms-v.t0;let todo=true;for(const p of v.palabras){if(p.lista)continue;let x='',ya=true;for(const c of p.letras){if(s>=c.b)x+=c.n;else{ya=false;x+=s<c.a?c.v:c.p[Math.floor((s+c.f)/55*7.3+c.f)%c.p.length]}}if(p.x!==x)p.e.textContent=p.x=x;if(ya){p.lista=true;p.e.style.opacity=''}else todo=false}if(!todo)queda=true}
 if(CANJE){CANJE.ms=ms;CANJE.k=(ms-CANJE.t0)/900}
 if(queda||CANJE&&CANJE.k<1)reloj=requestAnimationFrame(paso);else fin()}

function cambia(){
 const lento=!quieto.matches,antes=[],sueltos=new Set,altos=new Set,estado=$('estado').textContent;
 /* 1: qué se lee ahora, aunque todavía se esté garabateando */
 if(lento){const vistos=new Set;for(const n of aLaVista()){const g=n.parentElement.closest('.gar'),e=(g||n).parentElement;if(vistos.has(e))continue;vistos.add(e);antes.push([e,e.textContent]);const b=bloque(e),s=e.closest(SUELTO);if(s)sueltos.add(s.parentElement.matches('li')?s.parentElement:s);else altos.add(b)}}
 const w0=mide([...sueltos]),h0=mide([...altos]);
 corta();clearTimeout(callado);for(const e of[...sueltos,...altos])e.getAnimations().forEach(a=>a.id==='idioma'&&a.cancel());
 document.querySelectorAll('[aria-live]').forEach(e=>{if(!e.dataset.vivo){e.dataset.vivo=e.getAttribute('aria-live');e.setAttribute('aria-live','off')}});
 /* 2: todo pasa al otro idioma */
 EN=!EN;document.documentElement.lang=EN?'en':'es';try{const s=JSON.parse(localStorage.getItem('jj-prefs')||'{}');s.lang=EN?'en':'es';localStorage.setItem('jj-prefs',JSON.stringify(s))}catch{/* sin almacenamiento */}
 VOZ.forEach((v,e)=>{if(!e.isConnected){VOZ.delete(e);return}const h=idi(...v);if(e.innerHTML!==h)e.innerHTML=h});
 ETIQ.forEach(([e,k,es,en])=>e.setAttribute(k,idi(es,en)));CANJE=lento?{t0:performance.now(),k:0,ms:0,estado}:null;alIdioma.todos();
 if(!lento){fin();return}
 /* 3: los botones y párrafos que cambian de tamaño lo hacen de a poco */
 const w1=mide([...sueltos].filter(e=>e.isConnected)),h1=mide([...altos].filter(e=>e.isConnected)),des={duration:420,easing:'cubic-bezier(.23,1,.32,1)',id:'idioma'};
 w1.forEach(([w],e)=>{if(Math.abs(w-w0.get(e)[0])>1)e.animate([{width:w0.get(e)[0]+'px'},{width:w+'px'}],des)});h1.forEach(([,h],e)=>{if(Math.abs(h-h0.get(e)[1])>1)e.animate([{height:h0.get(e)[1]+'px'},{height:h+'px'}],des)});
 /* 4: cada palabra queda en una caja del ancho final y adentro se garabatea */
 const o=bt.getBoundingClientRect(),ox=o.left+o.width/2,oy=o.top+o.height/2,t0=performance.now(),nuevas=[];
 for(const[e,viejo]of antes){if(!e.isConnected||e.textContent===viejo)continue;const b=e.getBoundingClientRect(),T=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),nodos=[];while(T.nextNode())if(T.currentNode.data.trim())nodos.push(T.currentNode);
  const f=getComputedStyle(e),letra=`${f.fontWeight} 20px ${LETRA}`,largo=e.textContent.length,d=Math.min(260,Math.hypot(lim(ox,b.left,b.right)-ox,lim(oy,b.top,b.bottom)-oy)*.42),abre=lim(largo*9,300,620);let i=0;
  for(const nodo of nodos){const caja=document.createElement('span');caja.className='gar';const palabras=[];for(const s of nodo.data.split(/(\s+)/)){if(!s)continue;if(!s.trim()){caja.append(s);i+=s.length;continue}const p=document.createElement('span');p.textContent=s;caja.append(p);palabras.push({e:p,x:s,letras:[...s].map(n=>{const a=d+i/largo*110+Math.random()*70,c={n,v:viejo[i]?.trim()?viejo[i]:n,p:parecidos(n,letra),f:Math.random()*97,a,b:a+170+Math.random()*210+i/largo*abre};i++;return c})})}
   nodo.replaceWith(caja);nuevas.push({caja,nodo,palabras,t0})}}
 const todas=nuevas.flatMap(v=>v.palabras),an=todas.map(p=>p.e.getBoundingClientRect().width);todas.forEach((p,j)=>{p.e.style.width=an[j].toFixed(2)+'px';p.e.style.opacity='.78'});
 vivas=nuevas;paso(t0)}

alIdioma(()=>{bt.textContent=EN?'ES':'EN';bt.lang=EN?'es':'en';bt.setAttribute('aria-label',EN?'Cambiar a español':'Switch to English');document.title='Juan José Gómez Vergara · '+idi('Portafolio','Portfolio')});
if(EN){bt.textContent='ES';bt.lang='es';bt.setAttribute('aria-label','Cambiar a español');document.title='Juan José Gómez Vergara · Portfolio'}
bt.onclick=cambia;
}
