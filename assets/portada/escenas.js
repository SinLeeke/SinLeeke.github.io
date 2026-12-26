/* siete escenas en dos lienzos transparentes. Al bajar, una se va hacia ti y la otra llega desde el fondo, mientras el color de la página se funde */
{
const LZ=[$('c'),$('c2')].map(cv=>({cv,g:cv.getContext('2d'),i:-1,sigue:false}));let g=LZ[0].g;const ULT=FIG.length-1,E=FIG.map(()=>0);
let W=0,H=0,PH=1,VIA=0,ch=false,bajo=false,caja={},cajas=[],pieY=0,nula=false,vivo=true,act=-1,abierto=false,z=0,vz=0,pt=null,ahora=0;
const txt=(s,x,y,al='center',pe=500,tam=ch?13:15)=>{g.font=`${pe} ${tam}px ${LETRA}`;g.textAlign=al;g.fillText(s,x,y)};
const num=n=>String(Math.round(n));
/* dibuja una vez en un lienzo aparte y después solo se copia */
const estampa=(l,f)=>{const k=document.createElement('canvas'),z=Math.min(devicePixelRatio||1,2)*1.15,g0=g;k.width=k.height=Math.max(2,Math.ceil(l*z));g=k.getContext('2d');g.scale(z,z);g.translate(l/2,l/2);f();g=g0;return k};
const rotulo={t:'',x:0,y:0,v:0};
const rotula=(t,x,y)=>{rotulo.t=t;rotulo.x=x;rotulo.y=y;rotulo.v=1};

/* ---------- VoyBus: la ciudad completa y después la cámara sigue a la 102 ---------- */
const bus=(()=>{
 const co=Math.cos(23.63*Math.PI/180),la=PAR.map(p=>p[1]),lo=PAR.map(p=>p[2]*co),a0=Math.min(...la),a1=Math.max(...la),o0=Math.min(...lo),o1=Math.max(...lo),INI=2.2,DUR=22;
 let P=[],R=[],L=[],nom=[],zf=3,sel=-1,selT=0,pausa=0,cam={x:0,y:0,s:1},largo=[0],ejes=null;
 const en=s=>{const j=Math.min(R.length-2,Math.floor(s)),f=s-j;return{x:mez(R[j].x,R[j+1].x,f),y:mez(R[j].y,R[j+1].y,f),j}};
 /* avanza a velocidad pareja por distancia, no por punto */
 const s=e=>{const d=lim((e-INI)/DUR)*largo[largo.length-1];let j=0;while(j<largo.length-2&&largo[j+1]<d)j++;return j+lim((d-largo[j])/((largo[j+1]-largo[j])||1))};
 const traza=(l,n)=>{g.beginPath();const k=Math.floor(n);for(let i=0;i<=k&&i<l.length;i++)i?g.lineTo(l[i].x,l[i].y):g.moveTo(l[i].x,l[i].y);if(k<l.length-1){const f=n-k;g.lineTo(mez(l[k].x,l[k+1].x,f),mez(l[k].y,l[k+1].y,f))}g.stroke()};
 return{
  mide(){const{x,y,w,h}=caja,cx=x+w/2,cy=y+h/2,ac=w>h,k=(ac?Math.min(w/(a1-a0),h/(o1-o0)):Math.min(h/(a1-a0),w/(o1-o0)))*.96;zf=bajo?4.4:ac?3:2.9,kx=ac?k:Math.min(k*2.3,w*.94/(o1-o0));ejes=null;
   const geo=(a,o)=>{const u=(a-(a0+a1)/2)*k,v=(o*co-(o0+o1)/2)*k;return ac?{x:cx-u,y:cy-v}:{x:cx+v*kx/k,y:cy-u}};
   P=PAR.map(p=>({...geo(p[1],p[2]),q:p[0]}));R=RUTA.map(p=>geo(...p));L=LINEAS.map(l=>l.map(p=>geo(...p)));
   /* cada paradero cruza su línea con una marca corta; los de la 102 llevan letrero donde cabe */
   const cerca=(p,l)=>{let m=1e9,u=[1,0];for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],dx=b.x-a.x,dy=b.y-a.y,f=lim(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)),d=Math.hypot(p.x-a.x-dx*f,p.y-a.y-dy*f);if(d<m){m=d;const n=Math.hypot(dx,dy)||1;u=[-dy/n,dx/n]}}return[m,u]},puestos=[];
   P.forEach(p=>{let m=1e9;for(const l of L){const[d,u]=cerca(p,l);if(d<m){m=d;p.m=u}}p.u=cerca(p,R)[0]*zf<9&&puestos.every(o=>Math.hypot(o.x-p.x,o.y-p.y)*zf>(ch?27:32));if(p.u)puestos.push(p)});largo=[0];for(let i=1;i<R.length;i++)largo.push(largo[i-1]+Math.hypot(R[i].x-R[i-1].x,R[i].y-R[i-1].y));
   nom=R.map(q=>{let m=1e9,n='';for(const s of P){const d=(s.x-q.x)**2+(s.y-q.y)**2;if(d<m){m=d;n=s.q}}return n});cam={x:cx,y:cy,s:1};
   /* centro de la ciudad a cada altura: en vertical la cámara sigue ese eje y no solo al bus */
   if(!ac){const v=h/zf*.42;ejes=Array.from({length:41},(_,i)=>{const y0=y+h*i/40;let s=0,n=0;for(const p of P){const q=Math.exp(-(((p.y-y0)/v)**2));s+=p.x*q;n+=q}return n>.01?s/n:cx})}},
  entra(){sel=-1;pausa=0},
  toca(p){let m=1e9,j=-1;P.forEach((q,i)=>{const d=((q.x-cam.x)*cam.s-(p.x-caja.x-caja.w/2))**2+((q.y-cam.y)*cam.s-(p.y-caja.y-caja.h/2))**2;if(d<m){m=d;j=i}});if(m<48*48){sel=j;selT=ahora;pausa=2.8}else sel=-1},
  dib(e,dt){const C=FIG[0],q=e>=90,cx=caja.x+caja.w/2,cy=caja.y+caja.h/2;if(pausa>0){pausa-=dt;if(e>0&&!q)E[0]-=dt}
   const st=s(e),b=en(st),u=q?0:suave(lim((e-INI)/1.6))*(1-suave(lim((e-INI-DUR-.4)/1.4)));
   let ex=b.x;if(ejes){const j=lim((b.y-caja.y)/caja.h)*39.99,i=Math.floor(j);ex=mez(mez(ejes[i],ejes[i+1],j-i),b.x,.3)}
   cam={x:mez(cx,ex,u),y:mez(cy,b.y,u),s:mez(1,zf,u)};
   g.save();g.beginPath();g.rect(bajo?caja.x-24:0,caja.y-(ch?6:24),W,caja.h+(ch?22:40));g.clip();
   g.save();g.translate(cx,cy);g.scale(cam.s,cam.s);g.translate(-cam.x,-cam.y);g.lineJoin=g.lineCap='round';
   const a=1/cam.s;g.strokeStyle=C.t;g.globalAlpha=mez(ch?.46:.3,.2,u);g.lineWidth=mez(ch?1.7:2,ch?7:8,u)*a;L.forEach((l,n)=>{const v=e<.02?1:q?1:sale((e-.05-n*.08)/1.3);if(v>0)traza(l,v*(l.length-1))});
   g.globalAlpha=1;g.lineWidth=mez(ch?2.4:3,ch?5:6,u)*a;if(e>1.4||q){g.globalAlpha=lim((e-1.4)/.5);traza(R,R.length-1);g.globalAlpha=1;g.strokeStyle=C.a;if(e>INI)traza(R,st)}
   /* paraderos: marcas finas de lejos, letreros de cerca */
   const vx=W/2*a+9,vy=caja.h/2*a+30,ver=p=>Math.abs(p.x-cam.x)<vx&&Math.abs(p.y-cam.y)<vy,r=mez(ch?1.9:3.4,ch?6:7,u)*a;g.strokeStyle=C.t;g.lineCap='butt';g.lineWidth=mez(ch?1.1:1.4,2,u)*a;g.globalAlpha=(e<.02?1:lim((e-.5)/.6))*mez(1,.6,u);g.beginPath();for(const p of P)if(ver(p)&&!(p.u&&u>.3)){g.moveTo(p.x-p.m[0]*r,p.y-p.m[1]*r);g.lineTo(p.x+p.m[0]*r,p.y+p.m[1]*r)}g.stroke();g.globalAlpha=1;g.lineCap='round';
   if(u>.3){const k=(ch?7:8)*lim((u-.3)/.4)*a;g.fillStyle=C.f;g.strokeStyle=C.t;g.lineWidth=2*a;g.beginPath();for(const p of P)if(p.u&&ver(p))g.roundRect(p.x-k,p.y-k,k*2,k*2,k*.5);g.fill();g.stroke()}
   g.globalAlpha=1;g.restore();
   const pan=p=>({x:cx+(p.x-cam.x)*cam.s,y:cy+(p.y-cam.y)*cam.s});
   if(sel>=0){const p=pan(P[sel]),k=q?1:sale((ahora-selT)/260),al=(ch?34:42)*k;g.fillStyle=C.t;g.globalAlpha=.25;g.beginPath();g.ellipse(p.x,p.y+1,8,3,0,0,7);g.fill();g.globalAlpha=1;g.fillRect(p.x-1.5,p.y-al,3,al);g.fillStyle=C.a;g.beginPath();g.roundRect(p.x-11*k,p.y-al-18*k,22*k,22*k,6*k);g.fill();
    g.fillStyle=C.f;g.beginPath();g.roundRect(p.x-6*k,p.y-al-12.500*k,12*k,8*k,2);g.fill();g.beginPath();g.arc(p.x-3*k,p.y-al-3.500*k,1.6*k,0,7);g.arc(p.x+3*k,p.y-al-3.500*k,1.6*k,0,7);g.fill();rotula(P[sel].q,p.x,p.y-al-22)}
   if(e>INI-.3||q){const p=pan(b),k=q?1:sale((e-INI+.3)/.35),n=en(Math.min(R.length-1.01,st+2)),t=mez(ch?40:48,ch?62:74,u)*k;pega(g,IMG.bus,p.x,p.y-t*.2+(pausa>0||q?0:Math.sin(e*13)*.7),t,0,n.x<b.x-.01?-1:1)}
   /* el mapa se desvanece arriba y abajo: se borra, así sirve sobre cualquier color */
   g.globalCompositeOperation='destination-out';for(const[y0,y1]of[[caja.y-(ch?6:24),caja.y+(ch?26:14)],[caja.y+caja.h+16,caja.y+caja.h-22]]){const d=g.createLinearGradient(0,y0,0,y1);d.addColorStop(0,'#000');d.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=d;g.fillRect(0,Math.min(y0,y1),W,Math.abs(y1-y0))}
   if(bajo){const d=g.createLinearGradient(caja.x-24,0,caja.x+16,0);d.addColorStop(0,'#000');d.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=d;g.fillRect(caja.x-24,0,40,H)}g.globalCompositeOperation='source-over';
   if(u<.3&&e>.02){g.globalAlpha=(1-u/.3)*lim(e/.3);g.fillStyle=C.t;if(caja.w>caja.h){txt(idc('Norte','North'),caja.x,caja.y+caja.h-8,'left');txt(idc('Sur','South'),caja.x+caja.w,caja.y+12,'right')}else{txt(idc('Norte','North'),caja.x,caja.y+16,'left');txt(idc('Sur','South'),caja.x+caja.w,caja.y+caja.h-8,'right')}}
   g.restore();return e<INI+DUR+3||ahora-selT<400||pausa>0},
  dice(e){if(pausa>0)return idi('Parada pedida, la 102 te espera','Stop requested, the 102 is waiting');if(e<.9)return idi('746 paraderos','746 stops');if(e<INI)return idi('13 líneas','13 lines');const j=Math.floor(s(e));return j>=R.length-2?idi('Línea 102, llegó a El Huáscar','Line 102, arrived at El Huáscar'):idi('Línea 102: ','Line 102: ')+nom[j-j%4]}}})();

/* ---------- Teatro: se abre el telón y la sala se llena de gente ---------- */
const sala=(()=>{
 let A=[],S=10,T={},sel=-1,selT=0,ord=[];const PEL=['#2B0610','#4A1A10','#1D0A14','#5A2A14','#3A0C1C'],ROP=['#A33A55','#8C2F6B','#C06A3A','#7B3550','#B4506A'];
 const butaca=(s,c,o)=>{g.fillStyle=o;g.beginPath();g.roundRect(-s*.43,-s*.2,s*.86,s*.62,s*.2);g.fill();g.fillStyle=c;g.beginPath();g.roundRect(-s*.33,-s*.4,s*.66,s*.56,s*.17);g.fill()};
 return{
  mide(){const{x,y,w,h}=caja,al=Math.min(h*.3,w*.34);let m={s:0};
   /* busca el abanico que deja las butacas más grandes en este espacio */
   for(let th=.22;th<1.25;th+=.06)for(let n0=8;n0<46;n0+=2){const r0=n0/(2*th);let q=0,r=r0,f=0;const fi=[];while(q<447){const c=Math.min(Math.floor(2*th*r),447-q);fi.push([r,c]);q+=c;r+=1.16;f++}
    const ult=fi[fi.length-1][0],an=2*Math.sin(th)*ult+1.2,a=ult-r0*Math.cos(th)+1.1,s=Math.min(w/an,(h-al-16)/a);if(s>m.s)m={s,fi,r0,th,a,an}}
   S=m.s;const oy=y+al+14+(h-al-16-m.a*S)/2-m.r0*Math.cos(m.th)*S+S*.55,cx=x+w/2;A=[];ord=mezcla(447,77);
   m.fi.forEach(([r,c],f)=>{for(let i=0;i<c;i++){const t=(i-(c-1)/2)/r;A.push({x:cx+Math.sin(t)*r*S,y:oy+Math.cos(t)*r*S,g:-t,f,n:A.length,oc:0,i,c:A.length%5})}});
   A.forEach(p=>p.oc=ord[p.n]<168?ord[p.n]+1:0);const aw=Math.min(w,Math.max(m.an*S*.72,al*2.6));T={x:cx-aw/2,y,w:aw,h:al,fin:y+h,an:m.an*S}},
  entra(){sel=-1},
  toca(p){let m=1e9,j=-1;for(const q of A){const d=(q.x-p.x)**2+(q.y-p.y)**2;if(d<m){m=d;j=q.n}}if(m<44*44){if(j!==sel){sel=j;selT=ahora}}else sel=-1},
  mueve(p){this.toca(p)},
  dib(e){const C=FIG[1],q=e>=90,{x,y,w,h}=T,cx=x+w/2,u=q?1:suave(lim((e-.45)/1.7)),luz=lim((e-1.2)/.9),pr=h*.13;
   /* boca del escenario */
   g.save();g.beginPath();g.roundRect(x,y,w,h,[10,10,3,3]);g.clip();const d=g.createLinearGradient(0,y,0,y+h);d.addColorStop(0,'#2A0510');d.addColorStop(1,'#5B1322');g.fillStyle=d;g.fillRect(x,y,w,h);
   if(luz>0){g.globalAlpha=luz;const f=g.createLinearGradient(0,y,0,y+h);f.addColorStop(0,'rgba(255,216,74,.05)');f.addColorStop(1,'rgba(255,216,74,.5)');g.fillStyle=f;g.beginPath();g.moveTo(cx-w*.03,y);g.lineTo(cx+w*.03,y);g.lineTo(cx+w*.17,y+h);g.lineTo(cx-w*.17,y+h);g.fill();g.globalAlpha=1}
   g.fillStyle='#9A5A2C';g.fillRect(x,y+h*.84,w,h*.16);g.fillStyle='#C27A3E';g.fillRect(x,y+h*.84,w,h*.035);
   if(luz>0){g.globalAlpha=luz;g.fillStyle='#FFE58A';g.beginPath();g.ellipse(cx,y+h*.92,w*.15,h*.045,0,0,7);g.fill();g.globalAlpha=1}
   /* un micrófono espera al artista */
   g.strokeStyle='#17060B';g.lineWidth=Math.max(2,h*.022);g.lineCap='round';g.beginPath();g.moveTo(cx,y+h*.9);g.lineTo(cx,y+h*.52);g.moveTo(cx-h*.07,y+h*.915);g.lineTo(cx+h*.07,y+h*.915);g.stroke();g.fillStyle='#F6C3CF';g.beginPath();g.roundRect(cx-h*.032,y+h*.4,h*.064,h*.12,h*.032);g.fill();
   /* telón: pliegues que se juntan a los lados */
   const an=mez(w/2+2,w*.13,u),n=ch?7:9;for(const s of[-1,1])for(let k=0;k<n;k++){const a=an/n,px=s<0?x+k*a:x+w-(k+1)*a,f=g.createLinearGradient(px,0,px+a,0);f.addColorStop(0,'#7A1024');f.addColorStop(.45,'#D8405F');f.addColorStop(1,'#8E1730');g.fillStyle=f;const ab=h*(.955+.02*Math.sin(k*2+e*(u>0&&u<1?5:.6)));g.beginPath();g.moveTo(px,y);g.lineTo(px+a+.6,y);g.lineTo(px+a+.6,y+ab);g.quadraticCurveTo(px+a/2,y+ab+h*.03,px,y+ab);g.fill()}
   if(u>.6){g.strokeStyle=C.a;g.lineWidth=Math.max(2,h*.022);for(const s of[-1,1]){const px=s<0?x:x+w-an;g.globalAlpha=(u-.6)/.4;g.beginPath();g.moveTo(px,y+h*.6);g.quadraticCurveTo(px+an/2,y+h*.68,px+an,y+h*.6);g.stroke()}g.globalAlpha=1}
   /* cenefa con flecos dorados */
   const nc=Math.round(w/(ch?38:58)),ac=w/nc;for(let k=0;k<nc;k++){const px=x+k*ac,f=g.createLinearGradient(px,0,px+ac,0);f.addColorStop(0,'#8E1730');f.addColorStop(.5,'#C9375A');f.addColorStop(1,'#7A1024');g.fillStyle=f;g.beginPath();g.moveTo(px,y);g.lineTo(px+ac+.5,y);g.lineTo(px+ac+.5,y+pr*.8);g.quadraticCurveTo(px+ac/2,y+pr*2,px,y+pr*.8);g.fill();g.strokeStyle=C.a;g.lineWidth=2.5;g.beginPath();g.moveTo(px,y+pr*.8);g.quadraticCurveTo(px+ac/2,y+pr*2,px+ac,y+pr*.8);g.stroke()}
   g.restore();g.strokeStyle='#E8B923';g.lineWidth=ch?3:4;g.beginPath();g.roundRect(x,y,w,h,[10,10,3,3]);g.stroke();
   /* la luz del escenario cae sobre las primeras filas */
   if(luz>0){const f=g.createLinearGradient(0,y+h,0,T.fin);f.addColorStop(0,'rgba(255,216,74,.26)');f.addColorStop(1,'rgba(255,216,74,0)');g.globalAlpha=luz;g.fillStyle=f;g.beginPath();g.moveTo(cx-w*.17,y+h+3);g.lineTo(cx+w*.17,y+h+3);g.lineTo(cx+T.an*.5,T.fin);g.lineTo(cx-T.an*.5,T.fin);g.fill();g.globalAlpha=1}
   const pa=sel>=0?A[sel]:null;if(pa&&!this.ocup(pa,e)){const k=q?1:sale((ahora-selT)/260);g.fillStyle='rgba(255,216,74,.34)';g.beginPath();g.moveTo(cx,y+h*.5);g.lineTo(mez(cx,pa.x-S*.9,k),mez(y+h*.5,pa.y,k));g.lineTo(mez(cx,pa.x+S*.9,k),mez(y+h*.5,pa.y,k));g.fill()}
   for(const p of A){const o=this.ocup(p,e),es=p.n===sel,lu=q?1:lim((e-.1-p.f*.05)/.3);g.save();g.translate(p.x,p.y);g.rotate(p.g);
    if(es&&!o){const k=1+.55*(q?1:sale((ahora-selT)/200));g.scale(k,k);butaca(S,'#FFE58A','#D9A512')}else{g.globalAlpha=mez(.35,1,Math.max(lu,o));butaca(S,o?'#8A2038':'#F6C3CF',o?'#54091A':'#C97B90')}
    if(o>0){g.globalAlpha=o;const s=S*mez(.6,1,sale(o));g.fillStyle=ROP[p.c];g.beginPath();g.roundRect(-s*.4,-s*.18,s*.8,s*.46,s*.22);g.fill();g.fillStyle=PEL[(p.n*7)%5];g.beginPath();g.ellipse(0,-s*.16,s*.25,s*.28,0,0,7);g.fill()}
    g.restore()}
   if(pa)rotula(idi('Fila ','Row ')+String.fromCharCode(65+pa.f)+idi(', butaca ',', seat ')+(pa.i+1)+(this.ocup(pa,e)>.5?idi(', vendida',', sold'):idi(', libre',', free')),pa.x,pa.y-S-2);
   return e<8||ahora-selT<400},
  ocup:(p,e)=>p.oc?(e>=90?1:lim((e-2.2-p.oc/168*4)/.3)):0,
  dice(e){if(e<.45)return idi('447 butacas','447 seats');if(e<2.2)return idi('Se abre el telón','The curtain goes up');const n=num(lim((e-2.2)/4)*168);return n+idi(' vendidas, ',' sold, ')+(447-n)+idi(' libres (simulado)',' free (simulated)')}}})();

/* ---------- UFC: la reja del octágono, un rombo por pelea ---------- */
const reja=(()=>{
 let D=0,cx=0,cy=0,cel=[],nod=[],ari=[],oct=null,vert=[],golpes=[],GP=[],hechos=0,caen=[],quietas=null,foto=null,lb=1;const T0=.75,DT=.46,LANZA=.15;
 const octo=r=>{const p=new Path2D,v=[];for(let k=0;k<8;k++){const a=Math.PI/8+k*Math.PI/4;v.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);k?p.lineTo(...v[k]):p.moveTo(...v[k])}p.closePath();return[p,v]};
 const dentro=(x,y,m)=>{const a=Math.abs(x-cx),b=Math.abs(y-cy),r=D/2-m;return a<r&&b<r&&a+b<r*Math.SQRT2};
 const rompe=k=>{for(const c of cel)if(c.k===k&&!c.rota){c.rota=true;if(!quieto.matches)for(const s of[-1,1])caen.push({x:c.x+s*c.a/4,y:c.y,vx:(c.x-GP[k].x)*1.6+(c.r-.5)*160,vy:-120-c.r*190,r:c.r*6,v:(c.r-.5)*14,s,a:c.a,b:c.b})}quietas=null};
 const lanza=(x,y,izq,k=-1)=>golpes.push({x,y,izq,k,t:ahora,dio:false});
 return{
  mide(){const{x,y,w,h}=caja;D=ch?Math.min(h-10,w-14):bajo?Math.min(h-16,w-190):cajas[2].h>pieY-84?Math.min(h-16,w-24,620):Math.min(h-16,w-260,520);cx=x+w/2;cy=y+h/2;const gr=D*.05;let lo=4,hi=60;
   const arma=a=>{const b=a*1.12,o=[],m=Math.ceil(D/b)+1,n=Math.ceil(D/a/1)+1;for(let j=-m;j<=m;j++)for(let i=-n;i<=n;i++){const X=2*i+(j&1),px=cx+X*a/2,py=cy+j*b/2;if(dentro(px,py,gr*.55))o.push({X,j,x:px,y:py,a,b})}return o};
   for(let i=0;i<30;i++){const m=(lo+hi)/2;arma(m).length>=628?lo=m:hi=m}
   cel=arma(lo).sort((p,q)=>Math.hypot(p.x-cx,p.y-cy)-Math.hypot(q.x-cx,q.y-cy)).slice(0,628);const r=azar(41);cel.forEach(c=>{c.r=r();c.k=-1;c.rota=false});
   /* las 212 que falló dejan un boquete abajo; cada golpe abre su parte */
   const mal=[...cel].sort((p,q)=>(q.y+q.r*q.b*1.7)-(p.y+p.r*p.b*1.7)).slice(0,212),y0=Math.min(...mal.map(c=>c.y)),y1=Math.max(...mal.map(c=>c.y));
   GP=[-.2,.26,-.33,.05,.36,-.08,.18,-.27].map((f,i)=>({x:cx+f*D,y:mez(y0,y1,[.35,.3,.45,.6,.4,.3,.75,.8][i]),izq:i%2===0}));let quedan=mal;GP.forEach((p,k)=>{quedan.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));const n=Math.round(212*(k+1)/8)-Math.round(212*k/8);quedan.slice(0,n).forEach(c=>c.k=k);quedan=quedan.slice(n)});lb=y0;
   const N=new Map,A=new Map,no=(X,j)=>{const k=X+','+j;if(!N.has(k)){N.set(k,N.size);nod.push({x:cx+X*cel[0].a/2,y:cy+j*cel[0].b/2})}return N.get(k)};nod=[];
   for(const c of cel){const q=[no(c.X-1,c.j),no(c.X,c.j-1),no(c.X+1,c.j),no(c.X,c.j+1)];for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],k=Math.min(a,b)+'-'+Math.max(a,b);A.has(k)?A.get(k).c.push(c):A.set(k,{a,b,c:[c],d:i%2})}}
   ari=[...A.values()];[oct,vert]=octo(D/2/Math.cos(Math.PI/8));golpes=[];caen=[];quietas=null;for(let i=0;i<hechos;i++)rompe(i);caen=[]},
  entra(){hechos=0;golpes=[];caen=[];cel.forEach(c=>c.rota=false);quietas=null},
  toca(p){if(!dentro(p.x,p.y,0))return;if(quieto.matches){this.nota={x:p.x,y:p.y,t:ahora};return}if(E[2]<T0+DT*8.3)return;lanza(p.x,p.y,p.x<cx)},
  dib(e,dt){const C=FIG[2],q=e>=90;if(q&&hechos<8){while(hechos<8)rompe(hechos++);caen=[]}
   if(!q)while(hechos<8&&e>T0+DT*hechos-LANZA){lanza(GP[hechos].x,GP[hechos].y,GP[hechos].izq,hechos);hechos++}
   const sec=(ahora-0)/1000;for(const p of golpes){const t=(ahora-p.t)/1000;if(!p.dio&&t>=LANZA){p.dio=true;if(p.k>=0)rompe(p.k);else{let m=1e9,c=null;for(const o of cel){const d=(o.x-p.x)**2+(o.y-p.y)**2;if(d<m){m=d;c=o}}this.nota={x:p.x,y:p.y,t:ahora,c}}}}
   golpes=golpes.filter(p=>ahora-p.t<1500);
   /* lona */
   g.fillStyle='#EEF1EF';g.fill(oct);g.save();g.clip(oct);g.strokeStyle='rgba(23,24,28,.12)';g.lineWidth=D*.012;g.stroke(octo(D*.41)[0]);
   const dio=golpes.filter(p=>p.dio),con=lim(((q?99:e)-T0)/(DT*7)),fin=q?1:sale((e-T0-DT*7)/.35),yt=mez(cy-D/2,lb,.56);
   g.fillStyle=C.a;g.textBaseline='middle';if(fin>0){const k=mez(.9,1,fin);g.globalAlpha=fin;txt(idc('66 %','66%'),cx,yt,'center',600,D*.29*k);g.globalAlpha=1}else if(e>T0-.1)txt(num(con*628),cx,yt,'center',600,D*.29);
   if(fin>0){g.globalAlpha=fin;g.fillStyle=C.t;txt(idc('212 fallos','212 misses'),cx,cy+D*.31,'center',600,D*.062);g.globalAlpha=1}g.textBaseline='alphabetic';
   /* alambre: se deforma con cada golpe */
   const L=dio.map(p=>({...p,s:(ahora-p.t)/1000-LANZA})).filter(p=>p.s<1);let M=nod;
   if(L.length){M=nod.map(n=>{let x=n.x,y=n.y;for(const p of L){const dx=n.x-p.x,dy=n.y-p.y,d=Math.hypot(dx,dy)+1,a=D*.055*Math.exp(-d/(D*.17))*Math.exp(-p.s*4.2)*Math.cos(p.s*26-d*.035);x+=dx/d*a*2;y+=dy/d*a*2}return{x,y}});quietas=null}
   if(!quietas){quietas=[new Path2D,new Path2D];for(const a of ari)if(a.c.some(c=>!c.rota)){const p=quietas[a.d],m=M[a.a],n=M[a.b];p.moveTo(m.x,m.y);p.lineTo(n.x,n.y)}}
   const gr=Math.max(1.7,D*.0052),malla=()=>{g.lineCap='round';g.lineWidth=gr;g.strokeStyle='#17181C';g.stroke(quietas[0]);g.strokeStyle='#3C3F47';g.stroke(quietas[1]);g.translate(-gr*.3,-gr*.35);g.lineWidth=gr*.35;g.strokeStyle='rgba(255,255,255,.55)';g.stroke(quietas[1])};
   if(L.length)malla();else{if(foto?.de!==quietas){foto=estampa(D*1.02,()=>{g.translate(-cx,-cy);malla()});foto.de=quietas}g.drawImage(foto,cx-D*.51,cy-D*.51,D*1.02,D*1.02)}g.restore();
   /* marco acolchado, con postes */
   g.lineJoin='round';g.strokeStyle='#17181C';g.lineWidth=D*.052;g.stroke(oct);g.strokeStyle='#C8102E';g.lineWidth=D*.009;g.stroke(oct);g.fillStyle='#17181C';for(const[x,y]of vert){g.beginPath();g.arc(x,y,D*.043,0,7);g.fill()}g.fillStyle='#4A4D55';for(const[x,y]of vert){g.beginPath();g.arc(x-D*.008,y-D*.01,D*.016,0,7);g.fill()}
   /* pedazos de alambre que caen */
   if(caen.length){g.strokeStyle='#17181C';g.lineWidth=gr;for(const p of caen){p.vy+=1500*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.v*dt;const c=Math.cos(p.r),s=Math.sin(p.r),k=(x,y)=>[p.x+x*c-y*s,p.y+x*s+y*c];g.globalAlpha=mez(1,.12,lim((p.y-cy-D*.5)/(caja.y+caja.h+40-cy-D*.5)));g.beginPath();g.moveTo(...k(p.s*p.a/4,-p.b/2));g.lineTo(...k(-p.s*p.a/4,0));g.lineTo(...k(p.s*p.a/4,p.b/2));g.stroke()}g.globalAlpha=1;caen=caen.filter(p=>p.y<caja.y+caja.h*(abierto?.96:1)+(abierto?0:60))}
   /* guantes */
   const t=ch?Math.min(118,D*.36):D*.36;for(const izq of[true,false]){const s=izq?1:-1,rx=cx-s*(D/2+t*(ch?.18:.52)),ry=(ch||bajo?cy-D*(izq?.06:-.02):Math.min(cy-D*(izq?.1:.02),pieY-t*(izq?.62:.56)))+(q?0:Math.sin(ahora/520+(izq?0:2))*4),p=golpes.filter(o=>o.izq===izq).pop();let x=rx,y=ry,ro=0;
    if(p){const v=(ahora-p.t)/1000,k=v<LANZA?(v/LANZA)**2:1-sale((v-LANZA)/.42),tx=p.x-s*t*.36;x=mez(rx,tx,k);y=mez(ry,p.y,k);ro=Math.atan2(p.y-ry,Math.abs(tx-rx)+D*.3)*k}
    pega(g,izq?IMG.guante:IMG.azul,x,y,t,izq?Math.PI/2+ro:-Math.PI/2-ro,s)}
   for(const p of L)if(p.s<.17){const k=sale(p.s/.17),a=D*.075+k*D*.06;g.globalAlpha=1-k*.7;g.strokeStyle=C.a;g.lineWidth=D*.013;g.beginPath();for(let i=0;i<9;i++){const r=i/9*6.283+.3;g.moveTo(p.x+Math.cos(r)*a,p.y+Math.sin(r)*a);g.lineTo(p.x+Math.cos(r)*a*1.5,p.y+Math.sin(r)*a*1.5)}g.stroke();g.globalAlpha=1}
   const n=this.nota;if(n&&ahora-n.t<1900&&hechos>=8){if(!n.c){let m=1e9;for(const o of cel){const d=(o.x-n.x)**2+(o.y-n.y)**2;if(d<m){m=d;n.c=o}}}rotula(n.c.rota?idc('Una de las 212 que falló','One of the 212 it missed'):idc('Una de las 416 que acertó','One of the 416 it got right'),n.x,n.y-t*.34)}
   return!q&&(e<30||golpes.length>0)||caen.length>0||n&&ahora-n.t<2000},
  dice(e){if(e<T0)return idi('628 peleas','628 fights');if(e<T0+DT*7.6){const k=lim((e-T0)/(DT*7)),n=Math.floor(k*628);return idi('Pelea ','Fight ')+n+idi(' de 628: ',' of 628: ')+Math.round(k*416)+idi(' aciertos',' right')}return idi('Acertó 416 de 628, el 66 %','Right on 416 of 628, 66%')}}})();

/* ---------- Velo: una tela colgada del ecualizador ---------- */
const velo=(()=>{
 const val=[.72,.66,.55,.48,.42,.46,.56,.62,.55,.5],vis=val.map(v=>v),en=val.map(()=>0);let x0=0,pb=1,yt=0,yb=1,arr=-1,poner,Y=[];
 const db=v=>(v-.5)*24,y=b=>mez(yb-(yb-yt)*.2,yt,val[b]);
 return{val,
  mide(){const{x,y:cy,w,h}=caja,r=$('rep').offsetHeight||48,an=Math.min(w+(ch?16:0),980);x0=x+w/2-an/2;pb=an/10;yt=cy+(ch?26:30);yb=cy+h-r-(ch?26:30);$('rep').style.top=cy+h-r+'px';$('rep').style.left=x0+(ch?8:0)+'px';$('rep').style.width=an-(ch?16:0)+'px';
   poner??=controles($('ctrls'),{lee:b=>val[b],y,deY:p=>(yb-(yb-yt)*.2-p)/((yb-yt)*.8),txt:b=>{const d=Math.round(db(val[b]));return(d>0?'+':'')+d+' dB'},paso:1/24,max:1,pon(b,v){val[b]=lim(v);SON.eq(val.map(db));vivo=true;E[3]=Math.max(E[3],1);if(quieto.matches)vis[b]=val[b];arr=b;clearTimeout(this.tm);this.tm=setTimeout(()=>{if(!this.dedo){arr=-1;vivo=true}},900)},toma(b){this.dedo=true;arr=b;vivo=true},suelta(){this.dedo=false;arr=-1;vivo=true}})},
  entra(){},va(){SON.parar('velo')},
  toca(){},
  dib(e,dt){const C=FIG[3],q=e>=90||quieto.matches;SON.lee();const so=SON.due==='velo';
   Y=val.map((v,b)=>{vis[b]+=(v-vis[b])*(q?1:1-Math.exp(-dt*16));const m=so?SON.energia(b):0;en[b]+=(m-en[b])*(1-Math.exp(-dt*(m>en[b]?26:9)));return mez(yb-(yb-yt)*.2,yt,vis[b])-en[b]*(yb-yt)*.17});
   const fu=en.reduce((a,b)=>a+b,0)/10;g.save();if(bajo){g.beginPath();g.rect(x0-10,0,W,H);g.clip()}tela(g,{W,x0,pb,Y,yb,t:q&&!so?3:ahora/1000*(so?1.5:.8),aire:(ch?9:14)*(1+fu*1.5),paso:ch?3:5,mas:z>.001&&!bajo?W*.4:0});g.restore();
   g.strokeStyle=C.t;g.lineWidth=2;for(let b=0;b<10;b++){g.fillStyle=arr===b?C.a:C.t;g.globalAlpha=1;txt(HZ[b],x0+pb*(b+.5),yb+(ch?20:24),'center',arr===b?600:500,ch?12:14);
    /* el hilo une el control con la tela cuando la música la mueve */
    const yc=y(b);if(Math.abs(yc-Y[b])>14){g.globalAlpha=.4;g.beginPath();g.moveTo(x0+pb*(b+.5),yc);g.lineTo(x0+pb*(b+.5),Y[b]);g.stroke()}}
   g.globalAlpha=1;poner(x0,pb);if(so)$('rep-l').style.transform=`scaleX(${SON.avance()})`;
   return so||arr>=0||!q&&e<40},
  dice(){return arr>=0?hz(arr)+', '+(Math.round(db(val[arr]))>0?'+':'')+Math.round(db(val[arr]))+' dB':SON.due==='velo'?idi('Sonando','Playing'):idi('En pausa','Paused')},
  suena(){SON.due==='velo'?SON.parar('velo'):SON.tocar('velo',val.map(db));vivo=true}}})();

/* ---------- Rocas: foto real, malla de escaneo y colección ---------- */
const roca=(()=>{
 let i=0,col=[],V={},B={},S=40,ran=[],sol=0;const A0=.7,A1=2.9,VU=3.5;
 ROCAS.forEach(r=>{r.im=new Image;r.im.onload=()=>{const k=document.createElement('canvas');k.width=20;k.height=Math.round(20*r.h/r.w);const x=k.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(r.im,1,1,k.width-2,k.height-2);r.bo=k;vivo=true};r.im.src=r.s});
 const caben=()=>{const r=ROCAS[i],k=Math.min(V.w*.84/r.w,V.h*.8/r.h);B={w:r.w*k,h:r.h*k,x:V.x+V.w/2-r.w*k/2,y:V.y+V.h/2-r.h*k/2}};
 return{
  mide(){const{x,y,w,h}=caja;S=ch?46:54;const al=h-S-(ch?14:18),an=Math.min(w,al*1.32);V={x:x+w/2-an/2,y,w:an,h:al};ran=ROCAS.map((_,k)=>({x:x+w/2+(k-1.5)*(S+12),y:y+h-S/2}));caben()},
  entra(){sol=0;if(col.length===4){col=[];i=0;caben()}},
  toca(p){const k=ran.findIndex(r=>Math.abs(r.x-p.x)<S/2+6&&Math.abs(r.y-p.y)<S/2+6);if(k>=0&&col.includes(k))i=k;else if(p.y<V.y+V.h+8&&Math.abs(p.x-V.x-V.w/2)<V.w/2+10){if(!col.includes(i)&&E[4]<A1)return;i=(i+1)%4}else return;if(quieto.matches)col.includes(i)||col.push(i);else E[4]=0;sol=1;caben()},
  dib(e){const C=FIG[4],r=ROCAS[i],q=e>=90,f=q?1:suave(lim(e/A0)),s=q?1:suave(lim((e-A0)/(A1-A0))),ys=mez(V.y+6,V.y+V.h-6,s),bar=!q&&e>A0&&e<A1;
   if(q&&!col.includes(i))col.push(i);
   /* sombra en el suelo */
   g.fillStyle='rgba(4,38,31,.5)';g.beginPath();g.ellipse(B.x+B.w*.52,B.y+B.h*.965,B.w*.46,B.h*.075,0,0,7);g.fill();
   if(r.bo&&f<1){g.globalAlpha=1-f;g.imageSmoothingQuality='high';g.drawImage(r.bo,B.x-B.w*.04,B.y-B.h*.04,B.w*1.08,B.h*1.08)}
   if(r.im.complete&&r.im.naturalWidth){g.globalAlpha=f;g.imageSmoothingQuality='high';g.drawImage(r.im,B.x,B.y,B.w,B.h)}g.globalAlpha=1;
   if(bar||!q&&e<A1+.6){/* la malla se enciende donde pasa la luz */const ap=e>A1?1-(e-A1)/.6:1;g.strokeStyle=C.a;g.lineWidth=ch?1.4:1.6;for(const[a,b,c,d]of r.e){const x0=B.x+a*B.w,y0=B.y+b*B.h,x1=B.x+c*B.w,y1=B.y+d*B.h,m=(y0+y1)/2,k=e<=A0?0:m<ys?mez(.3,1,lim(1-(ys-m)/70)):lim(1-(m-ys)/16);if(k<=0)continue;g.globalAlpha=k*ap*.9;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()}g.globalAlpha=1}
   if(s>0){const n=r.c.length,k=q?n:Math.ceil(s*n);g.strokeStyle=e>A1?C.t:C.a;g.lineWidth=ch?2.6:3;g.lineJoin='round';g.globalAlpha=q?.9:e>A1?mez(1,.9,lim(e-A1)):1;g.beginPath();for(let j=0;j<=k;j++){const p=r.c[j%n];g.lineTo(B.x+p[0]*B.w,B.y+p[1]*B.h)}g.stroke();g.globalAlpha=1}
   if(bar){const d=g.createLinearGradient(0,ys-46,0,ys);d.addColorStop(0,'rgba(255,176,124,0)');d.addColorStop(1,'rgba(255,176,124,.34)');g.fillStyle=d;g.fillRect(V.x,Math.max(V.y,ys-46),V.w,Math.min(46,ys-V.y));g.fillStyle=C.a;g.fillRect(V.x,ys-1.5,V.w,3)}
   /* visor */
   const l=ch?24:32,o=mez(ch?12:20,0,f);g.strokeStyle=bar?C.a:C.t;g.lineWidth=3.5;g.lineCap='round';g.lineJoin='round';g.beginPath();for(const a of[0,1])for(const b of[0,1]){const x=a?V.x+V.w+o:V.x-o,y=b?V.y+V.h+o*.4:V.y-o*.4,dx=a?-1:1,dy=b?-1:1;g.moveTo(x+dx*l,y);g.lineTo(x,y);g.lineTo(x,y+dy*l)}g.stroke();
   if(e>A1){const k=q?1:sale((e-A1)/.25);g.font=`600 ${ch?17:20}px ${LETRA}`;const w=g.measureText(idi(r.es,r.en)).width+26,x=V.x+V.w/2-w/2,y=V.y+V.h-(ch?20:24)-8*(1-k)*0;g.globalAlpha=k;g.fillStyle=C.a;g.beginPath();g.roundRect(x,y-(ch?4:6),w,ch?32:38,10);g.fill();g.fillStyle='#0B3A30';g.textAlign='center';g.fillText(idc(r.es,r.en),V.x+V.w/2,y+(ch?18:20));g.globalAlpha=1}
   /* colección */
   const mini=(k,x,y,t,al=1)=>{const m=ROCAS[k],s=t*.8/Math.max(m.w,m.h);if(!m.im.complete)return;g.globalAlpha=al;g.drawImage(m.im,x-m.w*s/2,y-m.h*s/2,m.w*s,m.h*s);g.globalAlpha=1};
   ran.forEach((p,k)=>{const si=col.includes(k);g.strokeStyle=C.t;g.lineWidth=k===i&&si?2.5:1.5;g.globalAlpha=si?1:.5;if(!si)g.setLineDash([4,5]);g.fillStyle='#0D4A3D';g.beginPath();g.roundRect(p.x-S/2,p.y-S/2,S,S,12);if(si)g.fill();g.stroke();g.setLineDash([]);g.globalAlpha=1;if(si)mini(k,p.x,p.y,S)});
   if(!q&&!col.includes(i)&&e>VU){const k=suave(lim((e-VU)/.55)),p=ran[i],t=mez(Math.max(B.w,B.h)/.8,S,k);mini(i,mez(V.x+V.w/2,p.x,k),mez(V.y+V.h/2,p.y,k)-Math.sin(k*Math.PI)*24,t,mez(.55,1,k));if(k>=1)col.push(i)}
   if(!q&&!sol&&e>6.4&&col.length<4){i=[0,1,2,3].find(k=>!col.includes(k));caben();E[4]=0}
   return!q&&(e<4.4||!sol&&col.length<4)},
  dice(e){return e<A0?idi('Enfocando','Focusing'):e<A1?idi('Analizando','Analyzing'):idi(ROCAS[i].es,ROCAS[i].en)+', '+(col.length||1)+idi(' de 4 en la colección',' of 4 in the collection')}}})();

/* ---------- Lo que viene: una grúa sigue apilando sobre los cinco proyectos ---------- */
const BOCETO=(()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','path');return[
 'M34 62C24 54 22 28 50 24S76 54 66 62V70H34ZM38 78H62M42 86H58M42 44L50 54L58 44',
 'M50 16C66 28 68 50 62 66H38C32 50 34 28 50 16ZM38 52L24 68V78L38 68M62 52L76 68V78L62 68M44 76L50 88L56 76M43 40A7 7 0 1 0 57 40A7 7 0 1 0 43 40',
 'M30 30H70V70H30ZM42 42H58V58H42ZM40 30V18M50 30V18M60 30V18M40 70V82M50 70V82M60 70V82M30 40H18M30 50H18M30 60H18M70 40H82M70 50H82M70 60H82',
 'M44 20H56L58 31L67 35L76 29L82 41L73 48V53L82 60L76 71L67 66L58 70L56 81H44L42 70L33 66L24 71L18 60L27 53V48L18 41L24 29L33 35L42 31ZM40 50A10 10 0 1 0 60 50A10 10 0 1 0 40 50'
].map(d=>{let l=0;for(const p of d.match(/M[^M]+/g)){s.setAttribute('d',p);l=Math.max(l,s.getTotalLength())}return{p:new Path2D(d),l}})})();
const boceto=(k,x,y,t,v)=>{const b=BOCETO[k%4];g.save();g.translate(x-t/2,y-t/2);g.scale(t/100,t/100);g.strokeStyle='#1D1A33';g.lineWidth=3.4;g.lineCap=g.lineJoin='round';if(v<1)g.setLineDash([b.l*v,b.l*2]);g.stroke(b.p);g.restore()};
const mas=(()=>{
 let t=80,X0=0,suelo=0,by=0,L0=0,casa=0,mx=0,pues=[],f=0,tf=0,tx=0,vx=0,L=0,vL=0,an=0,va=0,pide=false,n=0,saca=[],sT=0;const S=1.05,GIRO=[-.02,.025,-.015,.02,-.025,.015,-.02,.02,-.015],SOLO=2;
 const lugar=k=>({x:X0+(k%3)*t*S+t/2,y:suelo-Math.floor(k/3)*t*S-t/2});
 const ficha=(k,x,y,r,ap=1,al=1,v=1)=>{g.save();g.globalAlpha=al;g.translate(x,y+t*(1-ap)/2);g.rotate(r);g.scale(1+(1-ap)*.6,ap);const m=t/2-1,ra=t*.17;g.fillStyle='rgba(29,26,51,.22)';g.beginPath();g.roundRect(-m,-m+t*.05,m*2,m*2,ra);g.fill();
  if(k<5){g.fillStyle='#fff';g.beginPath();g.roundRect(-m,-m,m*2,m*2,ra);g.fill();const b=Math.max(2.5,t*.035);g.fillStyle=FIG[k].f;g.beginPath();g.roundRect(-m+b,-m+b,m*2-b*2,m*2-b*2,ra-b);g.fill();pega(g,[IMG.bus,IMG.butaca,IMG.guante,IMG.velo,IMG.roca][k],0,0,t*.76,0)}
  else{g.fillStyle='#FFF8E4';g.beginPath();g.roundRect(-m,-m,m*2,m*2,ra);g.fill();g.strokeStyle='#1D1A33';g.lineWidth=2;g.setLineDash([t*.075,t*.06]);g.beginPath();g.roundRect(-m+4,-m+4,m*2-8,m*2-8,ra-3);g.stroke();g.setLineDash([]);boceto(k-5,0,0,t*.74,v)}g.restore()};
 return{
  mide(){const{x,y,w,h}=caja;t=Math.min(h/5.72,w/4.5);const an0=t*4.4;X0=x+(w-an0)/2;suelo=y+h-(ch?6:10);by=suelo-t*5.05;L0=t*.42;casa=X0+t*S*2.5-t*.02;mx=X0+t*3.52;if(!f)tx=casa;L=L0},
  entra(){pues=[];f=0;tf=0;tx=casa;vx=vL=an=va=0;L=L0;pide=false;n=0;saca=[]},
  toca(p){for(let k=0;k<5;k++){const q=lugar(k);if(Math.abs(p.x-q.x)<t/2&&Math.abs(p.y-q.y)<t/2){ir(k);return}}
   if(quieto.matches){if(n>=4)n=0;else n++;return}if(pues.length>=4){saca=pues;sT=ahora;pues=[];n=0;tf=0;return}pide=true},
  dib(e,dt){const C=FIG[5],q=e>=90;g.lineCap='round';g.lineJoin='round';
   const lle=pues.length>=4;
   if(!q&&e>.9){tf+=dt;const k=5+pues.length,de=lugar(Math.min(k,8)),mt=f===1||f===2?de.x:casa,lt=f===2?de.y-t/2-by:L0,ax=(mt-tx)*26-vx*8.500;vx+=ax*dt;tx+=vx*dt;vL+=((lt-L)*40-vL*12)*dt;L+=vL*dt;va+=(-an*22-va*(f===2?9:1.5)-ax/(L+t)*.55)*dt;an+=va*dt;
    if(f===0&&tf>1.15&&!lle&&(pide||n<SOLO)){f=1;tf=0;pide=false}
    else if(f===1&&tf>.5&&Math.abs(tx-de.x)<1.5&&Math.abs(an)<.035){f=2;tf=0}
    else if(f===2&&Math.abs(L-lt)<1.2){pues.push({k,t:ahora});n++;f=3;tf=0}
    else if(f===3&&Math.abs(L-L0)<2&&Math.abs(tx-casa)<2){f=0;tf=0}}
   if(q){while(pues.length<Math.max(n,2)&&pues.length<4)pues.push({k:5+pues.length,t:-9e3});if(!n)n=2;pues.length=Math.min(pues.length,n);tx=casa;L=L0;an=0;f=0;tf=9}
   /* suelo */
   g.strokeStyle=C.t;g.lineWidth=ch?4:5;g.beginPath();g.moveTo(X0-t*.12,suelo+2);g.lineTo(X0+t*4.42,suelo+2);g.stroke();
   /* torre y brazo */
   const gr=Math.max(3,t*.045),mw=t*.17;g.lineWidth=gr;g.beginPath();for(const s of[-1,1]){g.moveTo(mx+s*mw,suelo);g.lineTo(mx+s*mw,by)}const nz=9;for(let i=0;i<nz;i++){const y0=mez(suelo,by,i/nz),y1=mez(suelo,by,(i+1)/nz),s=i%2?1:-1;g.moveTo(mx+s*mw,y0);g.lineTo(mx-s*mw,y1)}
   const ax0=X0+t*.05,ax1=mx+t*.78,al=t*.2;g.moveTo(ax0,by);g.lineTo(ax1,by);g.moveTo(ax0+t*.1,by-al);g.lineTo(mx,by-al);const nb=8;for(let i=0;i<nb;i++){const a=mez(ax0,mx,i/nb),b=mez(ax0,mx,(i+1)/nb);g.moveTo(a,by);g.lineTo((a+b)/2,by-al);g.lineTo(b,by)}g.moveTo(mx,by-t*.5);g.lineTo(ax0+t*.7,by-al);g.moveTo(mx,by-t*.5);g.lineTo(ax1-t*.1,by);g.moveTo(mx-mw,by);g.lineTo(mx,by-t*.5);g.lineTo(mx+mw,by);g.stroke();
   g.fillStyle=C.t;g.beginPath();g.roundRect(ax1-t*.3,by-t*.02,t*.32,t*.36,t*.05);g.fill();
   /* cabina con alguien trabajando */
   const cw=t*.56,cy=by+t*.06;g.fillStyle='#fff';g.beginPath();g.roundRect(mx-cw/2-2,cy-2,cw+4,t*.62+4,t*.1);g.fill();g.fillStyle=C.a;g.beginPath();g.roundRect(mx-cw/2+1.5,cy+1.5,cw-3,t*.62-3,t*.08);g.fill();g.save();g.beginPath();g.roundRect(mx-cw*.36,cy+t*.09,cw*.72,t*.3,t*.05);g.clip();g.fillStyle='#FFF1D0';g.fillRect(mx-cw,cy,cw*2,t);const mi=lim((tx-casa)/t,-1,0)*t*.03+Math.sin(ahora/900)*t*.008*(q?0:1);g.fillStyle='#3A4FC4';g.beginPath();g.roundRect(mx-t*.12+mi,cy+t*.29,t*.24,t*.2,t*.06);g.fill();g.fillStyle='#8A4B2F';g.beginPath();g.arc(mx+mi,cy+t*.23,t*.075,0,7);g.fill();g.fillStyle='#FFD84A';g.beginPath();g.arc(mx+mi,cy+t*.21,t*.085,Math.PI,0);g.fill();g.fillRect(mx+mi-t*.11,cy+t*.2,t*.2,t*.02);g.restore();
   /* bloques puestos */
   for(let k=0;k<5;k++){const p=lugar(k);ficha(k,p.x,p.y,GIRO[k])}
   for(const b of pues){const p=lugar(b.k),s=(ahora-b.t)/1000,ap=q||s>.32?1:1-.1*Math.sin(s/.32*Math.PI);ficha(b.k,p.x,p.y,GIRO[b.k],ap);if(!q&&s<.3){const k=sale(s/.3);g.strokeStyle=C.t;g.lineWidth=Math.max(2,t*.03);g.globalAlpha=1-k;g.beginPath();for(const d of[-1,1])for(const j of[0,1]){const x=p.x+d*(t*.52+k*t*.14),y=p.y+t*.42-j*t*.16;g.moveTo(x,y);g.lineTo(x+d*t*.12,y-t*.03-j*t*.05)}g.stroke();g.globalAlpha=1}}
   if(saca.length){const k=sale((ahora-sT)/240);for(const b of saca){const p=lugar(b.k);ficha(b.k,p.x,p.y-k*t*.12,GIRO[b.k],1,1-k)}if(k>=1)saca=[]}
   /* carro, cable y el bloque que viene */
   const en=q?1:lim((e-.5)/.35),hx=tx+Math.sin(an)*L,hy=by+Math.cos(an)*L;g.fillStyle=C.t;g.beginPath();g.roundRect(tx-t*.13,by-t*.03,t*.26,t*.11,t*.03);g.fill();g.strokeStyle=C.t;g.lineWidth=Math.max(2,t*.025);g.beginPath();g.moveTo(tx,by);g.lineTo(hx,hy-t*.12);g.stroke();
   g.lineWidth=Math.max(2.5,t*.035);g.beginPath();g.arc(hx,hy-t*.07,t*.055,-Math.PI/2,Math.PI*.9);g.stroke();
   if(f!==3&&!lle&&en>0){const k=5+pues.length,a=f===0&&!q?lim(tf/.22)*en:1;g.save();g.translate(hx,hy);g.rotate(-an*.9);g.lineWidth=Math.max(2,t*.025);g.globalAlpha=a;g.beginPath();g.moveTo(-t*.3,t*.02);g.lineTo(0,-t*.04);g.lineTo(t*.3,t*.02);g.stroke();g.globalAlpha=1;ficha(k,0,t/2,0,1,a,f===0&&!q?suave(lim((tf-.1)/1.05)):1);g.restore()}
   return!q},
  dice(e){const k=e>=90?n||2:pues.length;return k?idi('Ideas en borrador: ','Draft ideas: ')+k:idi('Cinco proyectos y contando','Five projects and counting')}}})();
/* ---------- Sobre mí: la foto y una calcomanía de cada proyecto ---------- */
const yo=(()=>{
 const foto=new Image;foto.src='assets/img/juan.jpg';foto.onload=()=>vivo=true;let F={},K=[],toc=-1,tT=0;
 return{
  mide(){const{x,y,w,h}=caja,l=Math.min(h-(ch?26:20),w-(ch?84:bajo?90:110),500);F={x:x+w/2-l/2,y:y+(h-l)/2-(ch?4:0),l};const t=Math.min(l*.34,150),q=[[.0,.86,-.16],[1.02,.14,.14],[1.03,.66,.2],[-.02,.3,-.1],[.66,1,.08]];K=q.map((p,i)=>({x:F.x+p[0]*l,y:F.y+p[1]*l,r:p[2],t,i}))},
  toca(p){const k=K.find(k=>Math.hypot(k.x-p.x,k.y-p.y)<k.t*.45);if(k){toc=k.i;tT=ahora;setTimeout(()=>ir(k.i),quieto.matches?0:160)}},
  mueve(p){const k=K.find(k=>Math.hypot(k.x-p.x,k.y-p.y)<k.t*.45);tq.style.cursor=k?'pointer':'default';if(k)rotula2=k;else rotula2=null},
  dib(e){const q=e>=90;g.save();g.beginPath();g.roundRect(F.x,F.y,F.l,F.l,F.l*.075);g.fillStyle='#D8E0E0';g.fill();g.clip();if(foto.complete&&foto.naturalWidth){g.imageSmoothingQuality='high';g.drawImage(foto,F.x,F.y,F.l,F.l)}g.restore();
   const ims=[IMG.bus,IMG.butaca,IMG.guante,IMG.velo,IMG.roca];K.forEach((k,i)=>{const v=q?1:lim((e-.12-[0,.07,.13,.18,.22][i])/.42);if(v<=0)return;const c=1.70158,b=1+(c+1)*(v-1)**3+c*(v-1)**2,p=toc===i&&ahora-tT<160?.94:1;g.globalAlpha=lim(v*3);pega(g,ims[i],k.x,k.y,k.t*mez(.72,1,b)*p*(rotula2===k?1.06:1),k.r+(1-b)*.35);g.globalAlpha=1});
   if(rotula2)rotula(FIG[rotula2.i].n,rotula2.x,rotula2.y-rotula2.t*.42);return e<1.2||ahora-tT<300},
  dice:()=>idi('Hola, soy Juan','Hi, I’m Juan')}})();
let rotula2=null;
const ESC=[bus,sala,reja,velo,roca,mas,yo];

function medir(ev,solo){const antes=cajas,e=$('escena').getBoundingClientRect(),z=Math.min(devicePixelRatio||1,2);if(e.width<80||e.height<80){W=0;nula=true;return}nula=false;W=e.width;H=e.height;PH=H*1.3;VIA=$('via').offsetHeight;if(!solo)for(const l of LZ){l.cv.width=W*z;l.cv.height=H*z;l.g.setTransform(z,0,0,z,0,0);l.i=-1}
 bajo=H<500&&W>H;ch=W<=760&&!bajo;const m=ch?20:Math.max(40,W*.05);
 /* cada escena usa el alto que le deja su propio texto */
 const ti=$('titulo'),fr=$('frase'),q0=FIG[Math.max(0,act)],pies=FIG.map(q=>{ti.textContent=q.n;fr.textContent=q.p;return $('pie').offsetHeight});ti.textContent=q0.n;fr.textContent=q0.p;pieY=H-Math.max(...pies);
 const ancha=i=>bajo?{x:W*.43,y:54,w:W*.57-28,h:H-70}:{x:m,y:ch?84:88,w:W-2*m,h:Math.max(150,H-pies[i]-(ch?98:114))};cajas=ESC.map((_,i)=>ancha(i));
 /* en escritorio, lo que cabe entre el texto y el índice usa el alto completo */
 if(!ch&&!bajo){const tam=parseFloat(getComputedStyle(ti).fontSize),iz=52+Math.max(400,tam*7.5),de=W-68-$('lista').offsetWidth;if(de-iz>380&&H>520)[2,4,5,6].forEach(i=>cajas[i]={x:iz,y:84,w:de-iz,h:H-84-36})}
 ESC.forEach((s,i)=>{const a=antes[i];caja=cajas[i];if(solo&&a&&['x','y','w','h'].every(k=>a[k]===caja[k]))return;s.mide();for(const l of LZ)if(l.i===i)l.i=-1});const alto=Math.max(...cajas.map(c=>c.h));Object.assign($('toque').style,{left:0,width:W+'px',top:cajas[0].y-6+'px',height:alto+12+'px'});vivo=true}

/* ===== navegación ===== */
$('lista').insertAdjacentHTML('afterbegin',FIG.map((q,i)=>`<li><button data-i="${i}">${q.c||q.n}</button></li>`).join(''));
const color=document.querySelector('meta[name=theme-color]'),bot=[...$('lista').querySelectorAll('button')],ir=i=>scrollTo({top:lim(i,0,ULT)*PH,behavior:quieto.matches?'auto':'smooth'});
bot.forEach((b,i)=>b.onclick=()=>ir(i));
function enlaces(q){const e=$('enlaces');e.textContent='';[...(q.demo?[[idi('Probar la demo','Try the demo'),'demos.html#'+q.demo]]:[]),...(q.l||[])].forEach(([t,u])=>{const a=document.createElement('a');a.href=u;if(!q.demo||!u.startsWith('demos')){a.target='_blank';a.rel='noopener'}a.textContent=t;e.append(a)});if(q.nota){const s=document.createElement('span');s.textContent=q.nota;e.append(s)}}
function rellena(i){const q=FIG[i];$('titulo').textContent=q.n;$('titulo').lang=q.en||EN?'en':'es';$('frase').textContent=q.p;$('abrir').setAttribute('aria-label',i===ULT?idi('Más sobre mí','More about me'):idi('Abrir ','Open ')+(q.c||q.n));$('abrir').textContent=i===ULT?idi('Más','More'):idi('Abrir','Open');$('detalle').textContent=q.d;$('pila').textContent=q.s||'';enlaces(q)}
const centra=()=>{if(ch&&act>=0)$('lista').scrollTo({left:bot[act].offsetLeft-20,behavior:quieto.matches?'auto':'smooth'})};
function cambia(i){ESC[act]?.va?.();act=i;rotula2=null;rotulo.v=0;rellena(i);
 bot.forEach((b,j)=>b.setAttribute('aria-current',j===i));centra()
 tq.style.cursor=i===3?'default':'pointer'}
function abre(v){if(v===abierto)return;abierto=v;vivo=true;$('ficha').style.visibility=v?'visible':'hidden';$('pie').style.visibility=v?'hidden':'visible';(v?$('volver'):$('abrir')).focus({preventScroll:true})}
$('abrir').onclick=()=>abre(true);$('volver').onclick=()=>abre(false);$('rep-b').onclick=()=>velo.suena();
SON.alCambiar(d=>{const s=d==='velo';$('rep').classList.toggle('suena',s);$('rep-b').setAttribute('aria-pressed',s);di($('rep-t'),...(s?['Pausar','Pause']:['Escuchar','Listen']));vivo=true});
const enVia=e=>scrollY<VIA-innerHeight*.6&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!e.target.closest?.('.banda,.pie2,[role=slider]');
addEventListener('keydown',e=>{const k=e.key;
 if(k==='Escape')abre(false);
 else if(!enVia(e)||e.metaKey||e.ctrlKey||e.altKey)return;
 else if(/^Arrow(Down|Right)$/.test(k)){if(Math.round(scrollY/PH)<ULT){e.preventDefault();ir(Math.round(scrollY/PH)+1)}}
 else if(/^Arrow(Up|Left)$/.test(k)){e.preventDefault();ir(Math.round(scrollY/PH)-1)}
 else if(k==='Enter'&&!e.repeat&&e.target===document.body){e.preventDefault();abre(true)}});
addEventListener('scroll',()=>{if(abierto&&Math.abs(scrollY/PH-act)>.25)abre(false);if(scrollY>VIA-innerHeight*.5)SON.parar('velo')},{passive:true});

/* tocar: un toque corto actúa; si el dedo se mueve, la página se desplaza */
const tq=$('toque'),pos=e=>{const r=$('escena').getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};let ini=null;
tq.onpointerdown=e=>{ini={...pos(e),t:e.timeStamp}};
tq.onclick=e=>{if(abierto||act<0)return;const p=pos(e);if(ini&&Math.hypot(p.x-ini.x,p.y-ini.y)>14)return;caja=cajas[act];ESC[act].toca(p);vivo=true};
tq.onpointermove=e=>{if(e.pointerType==='mouse'&&!abierto&&ESC[act]?.mueve){caja=cajas[act];ESC[act].mueve(pos(e));vivo=true}};
tq.onpointerleave=e=>{if(e.pointerType==='mouse'&&rotula2){rotula2=null;vivo=true}};

/* luz de un color, para que el nombre y el índice se lean siempre sobre el fondo que va cambiando */
const luz=h=>[.2126,.7152,.0722].reduce((s,k,i)=>{const v=parseInt(h.substr(1+i*2,2),16)/255;return s+k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0),luzDe=FIG.map(q=>luz(q.t)),con=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const es=$('escena'),ti=$('titulo'),fra=$('frase'),abr=$('abrir'),ANDA=[0,0,1,1,0,1,0]; /* las que se siguen moviendo mientras pasas a otra */
let vista=0,ant=0,ult='',lt='',fon='',ton='',tCol=0,zA=-1,salto=null;
const pon=(e,k,v)=>{if(e['_'+k]!==v){e['_'+k]=v;e.style[k]=v}};
/* el color de la página, de la barra del navegador y del rebote al llegar al borde es uno solo */
const tinta=(f,ms,fin)=>{if(f!==fon){fon=f;es.style.backgroundColor=f;if(scrollY<VIA-H)document.body.style.backgroundColor=f}if((fin||ms-tCol>90)&&color&&scrollY<VIA-H&&color.content!==f){tCol=ms;color.content=f}};
function cuadro(ms){
 requestAnimationFrame(cuadro);const dt=Math.min(.033,(ms-ant)/1000);ant=ms;ahora=ms;if(!W||scrollY>VIA-2&&act>=0)return;
 const q=quieto.matches,p=lim(scrollY/PH,0,ULT);vista=Math.abs(p-vista)<.0004?p:q?p:vista+(p-vista)*(1-Math.exp(-dt*12));
 const a=Math.min(ULT-1,Math.floor(vista)),fr=vista-a,t=lim((fr-.12)/.76),i0=a+(t<.5?0:1);if(i0!==act)cambia(i0);
 const listo=t<.02||t>.98;/* al irte, la escena queda como estaba; se reinicia recién cuando ya no se ve */
 if(listo){E.forEach((v,j)=>{if(j!==act&&v){E[j]=0;ESC[j].entra?.();for(const l of LZ)if(l.i===j)l.i=-1}});if(q)E[act]=99;else if(!$('intro'))E[act]+=dt}
 const meta=abierto?1:0;if(q){z=meta;vz=0}else{const w=13;vz+=(w*w*(meta-z)-2*w*vz)*dt;z+=vz*dt;if(Math.abs(meta-z)<.0005&&Math.abs(vz)<.01){z=meta;vz=0}}
 if(CANJE)vivo=true;const zeta=z!==zA;zA=z;
 const van=t<=0?[a]:t>=1?[a+1]:[a,a+1];
 if(!vivo&&!zeta&&!salto&&vista===p&&!van.some(i=>LZ[i%2].i!==i||LZ[i%2].sigue&&(listo||ANDA[i])))return;
 /* color: se funde de un proyecto al otro con el avance de la página */
 const CA=FIG[a],CB=FIG[a+1],m=suave(lim((t-.1)/.8)),f=funde(CA.f,CB.f,m);tinta(f,ms,listo);
 const lf=luz(f),ca=con(luzDe[a],lf),cb=con(luzDe[a+1],lf),tn=listo?(t<.5?CA:CB).t:ton===CB.t?(ca>cb*1.15?CA.t:CB.t):cb>ca*1.15?CB.t:CA.t;if(tn!==ton){ton=tn;es.style.setProperty('--t',tn)}
 const fb=(t<.5?CA:CB).f;if(es._f!==fb){es._f=fb;es.style.setProperty('--f',fb)}
 /* textos: salen hacia arriba y llegan desde abajo, primero el título */
 const lado=t<.5?-1:1;[ti,fra,abr].forEach((e,j)=>{const k=lado<0?suave(lim((t-j*.03)/.26)):1-suave(lim((t-.62-j*.05)/.26));pon(e,'opacity',k>.001?(1-k).toFixed(3):'');pon(e,'transform',k>.001&&!q?`translateY(${(lado*k*(j?26:38)).toFixed(1)}px)`:'');if(j<2)pon(e,'filter',k>.02&&!q?`blur(${(k*(j?4:8)).toFixed(1)}px)`:'')});
 pon(abr,'pointerEvents',listo?'':'none');pon($('ficha'),'opacity',z);pon($('pie'),'opacity',1-z);
 const s0=listo?ESC[act].dice(E[act]):'',s1=CANJE&&listo?garab(CANJE.estado,s0,CANJE.k,ms):s0;if(s1!==ult)$('estado').textContent=ult=s1;
 /* dibujos: con la ficha abierta la escena se acomoda en el espacio que queda libre */
 const alto=$('ficha').offsetHeight;g.lineCap='butt';g.lineJoin='miter';
 LZ.forEach((l,n)=>{const i=van.find(i=>i%2===n),c=l.cv;if(i===undefined){pon(c,'visibility','hidden');return}
  caja=cajas[i];const cx=caja.x+caja.w/2,cy=caja.y+caja.h/2;
  if(vivo||zeta||l.i!==i||l.sigue&&(listo||ANDA[i])){if(i===act)rotulo.v=0;l.i=i;g=l.g;g.clearRect(0,0,W,H);g.lineCap='butt';g.lineJoin='miter';const li=bajo?caja.h:H-alto-caja.y-10,ez=mez(1,Math.min(lim(li/caja.h,.55,1.14),(W-(ch?16:40))/caja.w),z),cz=mez(cy,bajo?cy:caja.y+Math.min(li,caja.h*1.14)/2,z);
   g.save();g.translate(cx,cz);g.scale(ez,ez);g.translate(-cx,-cy);l.sigue=!!ESC[i].dib(q?99:E[i],listo?dt:ANDA[i]?dt:0);g.restore()}
  /* la que sale crece y se desvanece; la que llega viene de más lejos */
  const sale1=i===a,o=sale1?1-suave(lim((t-.04)/.58)):suave(lim((t-.34)/.52));let ty=0,k=1;
  if(!q){if(sale1){ty=-H*.07*t;k=1+.16*t*t}else{const v=1-sale((t-.3)/.7);ty=H*.1*v;k=1-.2*v}}
  if(salto&&i===act){const v=1-suave(lim((ms-salto.t)/420));ty+=salto.y*v;k*=mez(1,salto.s,v);if(v<=0)salto=null}
  pon(c,'visibility',o>.002?'visible':'hidden');pon(c,'opacity',o>.998?'1':o.toFixed(3));pon(c,'transformOrigin',`${cx.toFixed(0)}px ${cy.toFixed(0)}px`);pon(c,'transform',ty||k!==1?`translate3d(0,${ty.toFixed(1)}px,0) scale(${k.toFixed(4)})`:'')});
 /* controles de Velo y rótulo */
 const vv=act===3&&listo&&z<.02;$('ctrls').classList.toggle('ve',vv);$('rep').classList.toggle('ve',vv);
 const l=$('rot');if(rotulo.v&&listo&&z<.02){if(rotulo.t!==lt)l.textContent=lt=rotulo.t;const w=l.offsetWidth;l.style.transform=`translate(${lim(rotulo.x-w/2,12,W-w-12)}px,${Math.max(8,rotulo.y-34)}px)`;l.style.opacity=1}else l.style.opacity=0;
 vivo=false}
/* cambio de idioma: textos nuevos, medidas nuevas, y el dibujo se desliza a su lugar en vez de saltar */
alIdioma(()=>{bot.forEach((b,i)=>b.textContent=FIG[i].c||FIG[i].n);if(act<0)return;const v=cajas[act];rellena(act);medir(0,true);centra();const n=cajas[act];if(!quieto.matches&&(Math.abs(v.h-n.h)>1||Math.abs(v.y-n.y)>1))salto={t:performance.now(),y:v.y+v.h/2-n.y-n.h/2,s:v.h/n.h};vivo=true});
medir();addEventListener('resize',medir);document.fonts?.ready.then(medir);
Object.values(IMG).forEach(i=>i.addEventListener('load',()=>vivo=true));requestAnimationFrame(cuadro);

/* ===== intro de una línea ===== */
{const it=$('intro');let vista=false;try{vista=sessionStorage.getItem('jj-hola');sessionStorage.setItem('jj-hola',1)}catch{/* sin almacenamiento */}if(quieto.matches||scrollY>40||vista||location.hash)it.remove();else{let fuera=false;const sal=()=>{if(fuera)return;fuera=true;it.classList.add('fuera');vivo=true;setTimeout(()=>{it.remove();vivo=true},450)};setTimeout(sal,2700);addEventListener('wheel',sal,{once:true,passive:true});addEventListener('touchmove',sal,{once:true,passive:true});it.onclick=sal;addEventListener('keydown',sal,{once:true})}}
self.irA=i=>scrollTo({top:i*PH,behavior:'instant'}); /* desde las calcomanías de Habilidades */
/* enlaces viejos del sitio */
{const v={'#sobre-mi':6,'#proyectos':0,'#ufc':2}[location.hash];if(v!==undefined)irA(v)}
self.__esc={E,ESC,medir,LZ,cajas:()=>cajas}; /* para las pruebas */
}
