/* libro de visitas: cada saludo es una tarjeta con el color y la calcomanía de un proyecto */
{
const COL=FIG.slice(0,5),fs=$('v-color'),lista=$('v-lista'),est=$('v-estado'),fm=$('libro'),nm=$('v-nombre'),ms=$('v-msj'),pre=$('v-previa'),cta=$('v-cuenta');
fs.innerHTML=COL.map((q,i)=>`<label class="sello" style="--c:${q.f}"><input type="radio" name="vc" value="${i}" ${i?'':'checked'} aria-label="${q.n}">${pegatina(q.k)}</label>`).join('');
const elegida=()=>+(fs.querySelector('input:checked')?.value||0);
const fecha=n=>{const d=new Date(Number(n));return isNaN(d)?'':d.toLocaleDateString(idi('es-CL','en-US'),{day:'numeric',month:'long',year:'numeric'})};
/* lo que escribe la gente entra siempre como texto, nunca como HTML */
const carta=(el,v)=>{const q=COL[(Math.abs(v.c|0))%5],n=String(v.n||idi('Alguien','Someone')).slice(0,40),m=String(v.m||'').slice(0,280);el.classList.add('carta');el.style.setProperty('--f',q.f);el.style.setProperty('--t',q.t);el.style.setProperty('--g',(([...n+m].reduce((a,x)=>a+x.codePointAt(0),0)%21)-10)+'deg');el.innerHTML=pegatina(q.k);
 const s=document.createElement('strong'),f=document.createElement('small'),p=document.createElement('p');s.textContent=n;f.textContent=fecha(v.t);p.textContent=m;el.append(s,f,p);return el};
const previa=()=>{carta(pre,{n:nm.value.trim()||idi('Tu nombre','Your name'),m:ms.value.trim()||idi('Tu mensaje va aquí.','Your message goes here.'),c:elegida(),t:Date.now()});cta.textContent=ms.value.length+idi(' de 280',' of 280')};
fm.addEventListener('input',e=>{if(e.target.value?.trim())e.target.removeAttribute('aria-invalid');previa()});previa();
/* Los saludos son issues de este repo con la etiqueta "visita". La etiqueta la pone Juan, así nada aparece sin que él lo lea. */
const REPO='SinLeeke/SinLeeke.github.io',COLOR=/<!--\s*tarjeta\s*(\d)\s*-->/,TIT=()=>idi('Saludo de ','Hello from ');
const aviso=(es,en,dib)=>{lista.textContent='';const li=document.createElement('li');li.className='vacio';if(dib){const s=document.createElement('span');s.innerHTML=COL.map(q=>pegatina(q.k)).join('');li.append(s)}const p=document.createElement('p');di(p,es,en);li.append(p);lista.append(li)};
const lee=i=>({n:String(i.title||'').replace(/^(Saludo de|Hello from)\s+/,''),m:String(i.body||'').replace(/<!--[\s\S]*?-->/g,'').trim(),c:+(COLOR.exec(i.body||'')?.[1]||0),t:Date.parse(i.created_at)});
let pedido=false,tarjetas=[];const cuelga=()=>lista.replaceChildren(...tarjetas.map(x=>carta(document.createElement('li'),x)));
alIdioma(()=>{previa();if(tarjetas.length)cuelga();fs.querySelectorAll('input').forEach((e,i)=>e.setAttribute('aria-label',COL[i].n))});
const trae=async()=>{if(pedido)return;pedido=true;aviso('Cargando los saludos…','Loading the cards…');
 try{const r=await fetch(`https://api.github.com/repos/${REPO}/issues?labels=visita&state=all&per_page=100`,{headers:{accept:'application/vnd.github+json'},signal:AbortSignal.timeout?.(10000)});if(!r.ok)throw r.status;
  const v=(await r.json()).filter(i=>!i.pull_request).map(lee).filter(x=>x.m);
  if(!v.length){aviso('Todavía no hay saludos. Puedes ser el primero.','No cards yet. Yours can be the first.',true);return}
  tarjetas=v;cuelga()}
 catch{aviso('No pude cargar los saludos. Prueba de nuevo en un rato.','I could not load the cards. Try again in a while.')}};
/* se piden recién cuando la sección se acerca */
{const o=new IntersectionObserver(e=>{if(e[0].isIntersecting){o.disconnect();trae()}},{rootMargin:'600px'});o.observe($('visitas'))}
const datos=()=>{const n=nm.value.trim().slice(0,40),m=ms.value.trim().slice(0,280);if(n&&m)return{n,m};const f=n?ms:nm;f.setAttribute('aria-invalid','true');f.focus();di(est,...(n?['Falta el mensaje.','The message is missing.']:['Falta tu nombre.','Your name is missing.']))};
fm.onsubmit=e=>{e.preventDefault();const v=datos();if(!v)return;
 open(`https://github.com/${REPO}/issues/new?title=${encodeURIComponent(TIT()+v.n)}&body=${encodeURIComponent(v.m+`\n\n<!-- tarjeta ${elegida()} -->`)}`,'_blank','noopener');
 di(est,'Se abrió GitHub con tu tarjeta escrita. Envíala ahí y aparece aquí cuando la lea.','GitHub opened with your card filled in. Send it there and it shows up here once I read it.')};
$('v-correo').onclick=()=>{const v=datos();if(!v)return;location.href=`mailto:${$('correo').textContent}?subject=${encodeURIComponent(TIT()+v.n)}&body=${encodeURIComponent(v.m)}`;di(est,'Se abrió tu correo con la tarjeta escrita.','Your email opened with the card filled in.')};
/* copiar el correo */
$('copiar').onclick=async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText($('correo').textContent);di(b,'Copiado','Copied')}catch{const r=document.createRange();r.selectNodeContents($('correo'));const s=getSelection();s.removeAllRanges();s.addRange(r);di(b,'Seleccionado','Selected')}setTimeout(()=>di(b,'Copiar correo','Copy email'),1800)};
}
