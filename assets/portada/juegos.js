/* tres minijuegos, cada uno con el dibujo de su proyecto */
{
document.querySelectorAll('[data-cal]').forEach(e=>{e.innerHTML=calco(e.dataset.cal);e.style.display='contents'});
/* un lienzo que se redibuja al cambiar de tamaño y avisa si está a la vista */
const lienzo=(c,dib)=>{const x=c.getContext('2d');c.ve=false;const ro=new ResizeObserver(()=>{const z=Math.min(devicePixelRatio||1,2);c.w=c.clientWidth;c.h=c.clientHeight;if(!c.w)return;c.width=c.w*z;c.height=c.h*z;x.setTransform(z,0,0,z,0,0);dib()});ro.observe(c);const io=new IntersectionObserver(e=>{c.ve=e[0].isIntersecting;if(c.ve)dib()});io.observe(c);return x};

/* ===== 1: pide la parada ===== */
{const c=$('c-bus'),bt=$('b-pedir'),dice=$('b-dice'),ron=$('b-ronda'),T='#0C3A44',F='#F3B79C',R='#B0123B';
 let x=0,v=0,fr=false,fin=true,meta=4,r=1,racha=0,mejor=0,ant=0,corr=false,giro=0,puerta=0,sube=0,falta=null,tF=0;
 const P=n=>c.w*(.07+.86*n/6),A=()=>c.w*.42,K=()=>c.w<500?.86:1.35,DP=()=>K()*24;/* DP: de la mitad del bus a la puerta */
 const persona=(px,py,k,sal,ropa)=>{g.save();g.translate(px,py);g.scale(k,k);g.fillStyle=T;g.beginPath();g.roundRect(-5,-15,4,15,2);g.roundRect(1,-15,4,15,2);g.fill();g.fillStyle=ropa;g.beginPath();g.roundRect(-7,-32,14,19,5);g.fill();g.strokeStyle=ropa;g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(5,-28);g.lineTo(sal?13:9,sal?-39:-18);g.stroke();g.fillStyle='#8A4B2F';g.beginPath();g.arc(0,-39,6,0,7);g.fill();g.fillStyle='#2A1410';g.beginPath();g.arc(0,-41,6,Math.PI,0);g.fill();g.restore()};
 const paradero=(px,y,mio,k)=>{const al=(mio?92:70)*k;g.fillStyle=mio?R:T;g.globalAlpha=mio?1:.55;g.fillRect(px-2*k,y-al,4*k,al);g.beginPath();g.roundRect(px-15*k,y-al-6*k,30*k,28*k,7*k);g.fill();g.fillStyle=F;g.beginPath();g.roundRect(px-9*k,y-al+1*k,18*k,11*k,3*k);g.fill();g.beginPath();g.arc(px-5*k,y-al+14*k,2.4*k,0,7);g.arc(px+5*k,y-al+14*k,2.4*k,0,7);g.fill();g.globalAlpha=1};
 const bus=(bx,y,k)=>{const cab=fr&&v>0?.035:0;g.save();g.translate(bx,y);g.scale(k,k);g.save();g.rotate(cab);g.fillStyle='#fff';g.beginPath();g.roundRect(-59,-63,118,60,15);g.fill();g.fillStyle=R;g.beginPath();g.roundRect(-55,-59,110,52,12);g.fill();g.fillStyle='#8A0C2D';g.beginPath();g.roundRect(-55,-24,110,17,[0,0,12,12]);g.fill();
  g.fillStyle='#FCE3D7';for(let i=0;i<3;i++){g.beginPath();g.roundRect(-48+i*20,-51,16,18,4);g.fill()}
  /* puerta: se abre al quedar detenido */g.fillStyle='#3A0614';g.beginPath();g.roundRect(14,-51,20,43,4);g.fill();g.fillStyle='#FCE3D7';const an=9.5*(1-puerta*.75);g.fillRect(14.5,-50,an,41);g.fillRect(33.5-an,-50,an,41);
  g.beginPath();g.moveTo(38,-51);g.lineTo(46,-51);g.quadraticCurveTo(53,-51,54,-40);g.lineTo(54.500,-33);g.lineTo(38,-33);g.fill();g.fillStyle='#FFD84A';g.beginPath();g.roundRect(50,-22,6,6,2);g.fill();if(fr){g.beginPath();g.roundRect(-57,-22,5,8,2);g.fillStyle='#FF6A4D';g.fill()}
  g.fillStyle='#FCE3D7';g.font=`600 11px ${LETRA}`;g.textAlign='left';g.fillText('102',-15,-12);g.restore();
  for(const q of[-34,42]){g.save();g.translate(q,-4);g.rotate(giro/12);g.fillStyle=T;g.beginPath();g.arc(0,0,12,0,7);g.fill();g.fillStyle=F;g.beginPath();g.arc(0,0,5,0,7);g.fill();g.fillStyle=T;g.fillRect(-1,-5,2,10);g.restore()}
  if(fr&&fin===false){g.fillStyle='#fff';g.beginPath();g.roundRect(-34,-90,68,22,8);g.fill();g.beginPath();g.moveTo(-6,-69);g.lineTo(6,-69);g.lineTo(0,-62);g.fill();g.fillStyle=R;g.font=`600 12px ${LETRA}`;g.textAlign='center';g.fillText(idi('¡Parada!','Stop!'),0,-75)}g.restore()};
 const cerro=(y,a,k,col,s)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,c.h);for(let i=0;i<=24;i++){const u=i/24*c.w;g.lineTo(u,y-a*(.5+.5*Math.sin(i*k+s))-a*.35*Math.sin(i*k*2.3+s))}g.lineTo(c.w,c.h);g.fill()};
 const dib=()=>{if(!c.w)return;const k=K(),y=c.h*.76;g.clearRect(0,0,c.w,c.h);
  g.fillStyle='#FAD9C6';g.fillRect(0,0,c.w,y);g.fillStyle='#FFF1E6';g.beginPath();g.arc(c.w*.8,c.h*.2,c.h*.1,0,7);g.fill();cerro(c.h*.46,c.h*.17,.42,'#EBA284',1);cerro(c.h*.6,c.h*.12,.63,'#DD8A6B',3.4);
  g.fillStyle='#F7CDB6';g.fillRect(0,y-16*k,c.w,16*k);g.fillStyle=T;g.fillRect(0,y,c.w,c.h-y);g.strokeStyle='#F3B79C';g.lineWidth=3;g.setLineDash([18,16]);g.beginPath();g.moveTo(0,y+(c.h-y)*.56);g.lineTo(c.w,y+(c.h-y)*.56);g.stroke();g.setLineDash([]);
  for(let i=0;i<7;i++)if(i!==meta)paradero(P(i),y-8*k,false,k);paradero(P(meta),y-8*k,true,k);
  if(!sube)persona(P(meta)-24*k,y-8*k,k,!fin,'#3A4FC4');
  bus(x,y+4*k,k);if(sube>0&&sube<1)persona(mez(P(meta)-24*k,x+DP(),sale(sube)),y-4*k-sube*6*k,k*(1-sube*.1),false,'#3A4FC4');
  g.font=`600 ${c.w<500?14:16}px ${LETRA}`;g.textAlign='center';g.fillStyle='#fff';g.fillText(idi('Tu parada','Your stop'),lim(P(meta),44,c.w-44),y+(c.h-y)*.36);
  if(fin&&falta!==null){const a=x+DP(),b=P(meta),yy=y+(c.h-y)*.8;g.strokeStyle='#FFD84A';g.fillStyle='#FFD84A';g.lineWidth=3;g.beginPath();g.moveTo(a,yy-6);g.lineTo(a,yy+6);g.moveTo(b,yy-6);g.lineTo(b,yy+6);g.moveTo(a,yy);g.lineTo(b,yy);g.stroke()}};
 const g=lienzo(c,()=>{if(fin&&falta===null)x=P(1);dib()});
 const nueva=()=>{meta=3+Math.floor(Math.random()*4);x=-60*K();v=c.w*(.2+.035*Math.min(r,9));fr=false;fin=false;puerta=0;sube=0;falta=null;bt.textContent=idi('Pedir parada','Request stop');ron.textContent=racha?idi('Racha de ','Streak: ')+racha:mejor?idi('Mejor racha: ','Best streak: ')+mejor:'';dice.textContent=idi('Ahí viene. Elige el momento.','Here it comes. Pick your moment.');anda()};
 const termina=m=>{fin=true;tF=performance.now();bt.textContent=racha?idi('Siguiente','Next'):idi('Otra vez','Again');dice.textContent=m;ron.textContent=racha?idi('Racha de ','Streak: ')+racha:mejor?idi('Mejor racha: ','Best streak: ')+mejor:''};
 const anda=()=>{if(!corr){corr=true;ant=0;requestAnimationFrame(paso)}};
 const paso=ms=>{if(!ant)ant=ms;const dt=Math.min(.04,(ms-ant)/1000);ant=ms;
  if(!fin){if(fr)v=Math.max(0,v-A()*dt);x+=v*dt;giro+=v*dt/K();
   if(fr&&v===0){const d=x+DP()-P(meta),a=Math.abs(d)/c.w,m=Math.max(1,Math.round(Math.abs(d)/c.w*60));falta=d;if(a<.035){racha++;mejor=Math.max(mejor,racha);r++;fr=false;termina(a<.013?idi('Justo en la puerta.','Right at the door.'):idi('Bien, a '+(m===1?'un paso':m+' pasos')+' de la puerta.','Good, '+(m===1?'one step':m+' steps')+' from the door.'))}else{racha=0;r=1;fr=false;termina(d>0?idi('Se pasó por '+m+(m===1?' metro':' metros')+'. Pídela un poco antes.','It overshot by '+m+(m===1?' metre':' metres')+'. Ask a little earlier.'):idi('Frenó '+m+(m===1?' metro':' metros')+' antes. Espera un poco más.','It stopped '+m+(m===1?' metre':' metres')+' short. Wait a little longer.'))}}
   if(x>c.w+70*K()){racha=0;r=1;falta=null;termina(idi('No pediste la parada y el bus siguió de largo.','You never asked for the stop and the bus drove past.'))}}
  const ok=fin&&racha>0&&falta!==null;if(ok){puerta=quieto.matches?1:Math.min(1,puerta+dt*4);if(puerta>=1)sube=quieto.matches?1:Math.min(1,sube+dt*1.9)}
  dib();if(!fin||ok&&sube<1)requestAnimationFrame(paso);else corr=false};
 const pide=()=>{if(!fin&&!fr){fr=true;dice.textContent=idi('Parada pedida. Frenando…','Stop requested. Braking…')}};
 /* durante la vuelta cuenta apenas tocas; para empezar otra hay que soltar, así al deslizar la página no parte sola */
 let uso=0;const baja=()=>{if(!fin){pide();uso=performance.now()}},click=()=>{if(performance.now()-uso<400||performance.now()-tF<350)return;fin?nueva():pide()};
 for(const e of[bt,c]){e.onpointerdown=baja;e.onclick=click}}

/* ===== 2: tres butacas juntas ===== */
{const sala=$('s-sala'),ir=$('s-ir'),res=$('s-res'),rel=$('s-reloj'),boca=$('s-boca'),dice=$('s-dice'),FI=6,CO=10,PA=5,FL='ABCDEF',DUR=12;let est=[],mia=[],jug=false,fin=0,tv=0,tr=0,mejor=-1;
 const DIB='<svg viewBox="0 0 38 36" aria-hidden="true"><rect class="b" x="2" y="11" width="34" height="22" rx="8"/><rect class="r" x="6" y="3" width="26" height="22" rx="7"/><g class="p"><path d="M7 31c0-9 5-13 12-13s12 4 12 13z" fill="var(--rp)"/><circle cx="19" cy="12" r="8" fill="var(--pl)"/></g></svg>',RP=['#A33A55','#8C2F6B','#C06A3A','#4F5FB8','#B4506A'],PL=['#2B0610','#4A1A10','#1D0A14','#5A2A14'];
 sala.innerHTML=Array.from({length:FI},(_,f)=>`<div class="fila"><b aria-hidden="true">${FL[f]}</b>${Array.from({length:CO},(_,k)=>(k===PA?'<span></span>':'')+`<button class="but" data-i="${f*CO+k}" style="--rp:${RP[(f*3+k*7)%5]};--pl:${PL[(f*5+k*3)%4]}">${DIB}</button>`).join('')}</div>`).join('');
 const B=[...sala.querySelectorAll('.but')],nom=i=>idi('fila ','row ')+FL[Math.floor(i/CO)]+idi(', butaca ',', seat ')+(i%CO+1);
 const pinta=()=>B.forEach((b,i)=>{const v=est[i]===1,m=mia.includes(i);b.className='but'+(v?' ven':'')+(m?' mia':'');b.disabled=v;b.setAttribute('aria-label',nom(i)+(v?idi(', vendida',', sold'):m?idi(', elegida',', picked'):idi(', libre',', free')));b.setAttribute('aria-pressed',m)});
 const seguidas=s=>s.length===3&&Math.floor(s[0]/CO)===Math.floor(s[2]/CO)&&s[1]===s[0]+1&&s[2]===s[1]+1&&(s[0]%CO<PA)===(s[2]%CO<PA),orden=()=>[...mia].sort((a,b)=>a-b);
 const prep=()=>{est=Array(FI*CO).fill(0);for(let i=0;i<FI*CO;i++)if(Math.random()<.28)est[i]=1;/* siempre parte con al menos un trío libre */const a=Math.floor(Math.random()*FI)*CO+(Math.random()<.5?0:PA)+Math.floor(Math.random()*3);est[a]=est[a+1]=est[a+2]=0;mia=[];pinta()};
 const telon=k=>boca.style.setProperty('--k',k);
 const para=(m,k)=>{jug=false;clearInterval(tv);clearInterval(tr);ir.textContent=idi('Otra vez','Again');ir.disabled=false;res.disabled=true;dice.textContent=m;telon(k);pinta()};
 const vende=()=>{const l=est.map((v,i)=>v?-1:i).filter(i=>i>=0);if(!l.length)return;const q=mia.length&&Math.random()<.2?mia[Math.floor(Math.random()*mia.length)]:l[Math.floor(Math.random()*l.length)];est[q]=1;if(mia.includes(q)){mia=mia.filter(i=>i!==q);dice.textContent=idi('Te ganaron la ','Someone took ')+nom(q)+'.'}res.disabled=mia.length!==3;pinta()};
 const empieza=()=>{prep();jug=true;ir.disabled=true;fin=performance.now()+DUR*1000;rel.textContent=DUR;telon(1);dice.textContent=idi('Ya empezó. Elige tres seguidas.','Go. Pick three in a row.');tv=setInterval(vende,420);
  tr=setInterval(()=>{const q=(fin-performance.now())/1000,s=Math.max(0,Math.ceil(q));rel.textContent=s;telon(mez(.14,1,lim(q/DUR)));if(q<=0){rel.textContent='';para(idi('Se abrió el telón y te quedaste sin butacas. Prueba con la próxima función.','The curtain went up and you have no seats. Try the next show.'),.14)}},200)};
 ir.onclick=empieza;
 sala.onclick=e=>{const b=e.target.closest('.but');if(!b)return;const i=+b.dataset.i;if(!jug){dice.textContent=idi('Primero toca Empezar.','Press Start first.');return}if(est[i])return;mia=mia.includes(i)?mia.filter(j=>j!==i):[...mia,i].slice(-3);const s=orden();res.disabled=mia.length!==3;if(mia.length===3)dice.textContent=seguidas(s)?idi('Están juntas. Resérvalas.','They are together. Book them.'):idi('Todavía no están juntas.','They are not together yet.');pinta()};
 res.onclick=()=>{if(!jug)return;const s=orden();if(!seguidas(s)){dice.textContent=idi('Tienen que ser tres seguidas, en la misma fila y del mismo lado del pasillo.','It has to be three in a row, same row and same side of the aisle.');return}
  const q=Math.max(0,Math.ceil((fin-performance.now())/1000));mejor=Math.max(mejor,q);rel.textContent='';const fi=FL[Math.floor(s[0]/CO)],a=s[0]%CO+1,b=s[2]%CO+1,m=idi('Reservadas: fila '+fi+', butacas '+a+' a '+b+'. Te '+(q===1?'sobró 1 segundo':'sobraron '+q+' segundos')+(mejor>q?', tu mejor marca es '+mejor:'')+'.','Booked: row '+fi+', seats '+a+' to '+b+', with '+q+(q===1?' second':' seconds')+' left'+(mejor>q?'. Your best is '+mejor:'')+'.');para(m,.14)};
 prep();telon(.14);document.addEventListener('visibilitychange',()=>{if(document.hidden&&jug)para(idi('Pausé el juego porque saliste de la página.','I stopped the game because you left the page.'),.14)})}

/* ===== 3: iguala el sonido ===== */
{const c=$('c-velo'),dice=$('v-dice'),mi=$('v-mio'),su=$('v-suyo'),N=12,R='#B3260B',F='#AFC2F4',T='#141F5C',db=v=>(v-N/2)*2.2;let u=Array(10).fill(N/2),vis=[...u],en=Array(10).fill(0),o=[],mov=0,listo=false,oye='mio',ant=0,corr=false,arr=-1,G={};
 const geo=()=>{const an=c.w-(c.w<500?8:32),pb=an/10;G={x0:(c.w-an)/2,pb,yt:32,yb:c.h-44};G.pa=(G.yb-(G.yb-G.yt)*.16-G.yt)/N},y=v=>G.yt+(N-v)*G.pa;
 const parecido=()=>Math.round(100*lim(1-u.reduce((s,v,b)=>s+Math.abs(v-o[b]),0)/50));
 const cuenta=()=>{const p=parecido();if(p===100&&!listo){listo=true;dice.textContent=idi('Suenan igual. Lo lograste en '+mov+' movimientos.','They sound the same. You did it in '+mov+' moves.')}else if(p<100){listo=false;dice.textContent=idi('Parecido: '+p+' %','Match: '+p+'%')}};
 const nuevo=()=>{const f=.5+Math.random()*.6,ph=Math.random()*6;o=Array.from({length:10},(_,b)=>Math.round(lim(6+4.4*Math.sin(b*f+ph)+(Math.random()-.5)*2,1,N-1)));u=Array(10).fill(N/2);mov=0;listo=false;cuenta();if(SON.due==='juego')SON.eq((oye==='mio'?u:o).map(db));anda()};
 const dib=dt=>{if(!c.w)return;geo();g.clearRect(0,0,c.w,c.h);const so=SON.due==='juego';SON.lee();let mueve=so||arr>=0;
  const Y=u.map((v,b)=>{vis[b]+=(v-vis[b])*(quieto.matches?1:1-Math.exp(-dt*18));if(Math.abs(v-vis[b])>.01)mueve=true;const m=so?SON.energia(b):0;en[b]+=(m-en[b])*(1-Math.exp(-dt*(m>en[b]?26:9)));if(en[b]>.01)mueve=true;return y(vis[b])-en[b]*G.pa*1.6});
  tela(g,{W:c.w,x0:G.x0,pb:G.pb,Y,yb:G.yb,t:performance.now()/1000*(so?1.5:.6),aire:c.w<500?8:12,fondo:F,paso:c.w<500?3:4});
  /* la curva que hay que seguir */
  const S=o.map(y);g.lineJoin=g.lineCap='round';for(const[w,s]of[[7,'rgba(255,255,255,.75)'],[3.5,R]]){g.strokeStyle=s;g.lineWidth=w;g.beginPath();for(let i=0;i<=90;i++){const q=i/10;g[i?'lineTo':'moveTo'](G.x0+G.pb*(q+.5),borde(S,q,0))}g.stroke()}
  g.textAlign='center';for(let b=0;b<10;b++){const x=G.x0+G.pb*(b+.5),ok=u[b]===o[b];if(ok){g.fillStyle=T;g.beginPath();g.arc(x,G.yb+33,3.2,0,7);g.fill()}g.fillStyle=T;g.font=`${ok?600:500} ${c.w<500?12:14}px ${LETRA}`;g.fillText(HZ[b],x,G.yb+23)}
  pon(G.x0,G.pb);return mueve};
 const paso=ms=>{const dt=Math.min(.04,(ms-ant)/1000||.016);ant=ms;if(dib(dt)&&c.ve)requestAnimationFrame(paso);else corr=false},anda=()=>{if(!corr){corr=true;ant=performance.now();requestAnimationFrame(paso)}};
 const pon=controles($('v-ctrls'),{lee:b=>u[b],y:b=>y(u[b]),deY:p=>N-(p-G.yt)/G.pa,txt:b=>u[b]+idi(' de ',' of ')+N,paso:1,max:N,pon(b,v){v=Math.round(lim(v,0,N));if(u[b]!==v){u[b]=v;mov++;cuenta();if(SON.due==='juego'&&oye==='mio')SON.eq(u.map(db));anda()}},toma(b){arr=b;anda()},suelta(){arr=-1}});
 geo.lista=true;const g=lienzo(c,()=>{geo();corr||anda()});
 const oir=q=>{if(SON.due==='juego'&&oye===q){SON.parar('juego');return}oye=q;SON.tocar('juego',(q==='mio'?u:o).map(db));anda()};mi.onclick=()=>oir('mio');su.onclick=()=>oir('suyo');
 SON.alCambiar(d=>{const s=d==='juego';mi.setAttribute('aria-pressed',s&&oye==='mio');su.setAttribute('aria-pressed',s&&oye==='suyo');anda()});
 new IntersectionObserver(e=>{if(!e[0].isIntersecting)SON.parar('juego')}).observe($('j-velo'));
 $('v-otro').onclick=nuevo;nuevo()}
}
