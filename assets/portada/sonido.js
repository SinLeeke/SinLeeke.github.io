/* cuatro acordes hechos en el navegador, que pasan por un ecualizador real de 10 bandas */
const SON=(()=>{
 const F=[31,62,125,250,500,1000,2000,4000,8000,16000],AC=[[57,60,64,67,71],[53,57,60,64,67],[48,55,60,64,71],[55,59,62,67,69]],PASO=60/88/4,LARGO=64;
 let ac=null,ent,fil,ana,sal,ruido,dat,sig=0,n=0,rel=0,due=null,avisa=[];
 const m=k=>440*2**((k-69)/12);
 const arma=()=>{ac=new(self.AudioContext||self.webkitAudioContext)();ent=ac.createGain();ent.gain.value=.55;let q=ent;
  fil=F.map(f=>{const b=ac.createBiquadFilter();b.type='peaking';b.frequency.value=f;b.Q.value=1.1;q.connect(b);q=b;return b});
  const c=ac.createDynamicsCompressor();q.connect(c);ana=ac.createAnalyser();ana.fftSize=2048;ana.smoothingTimeConstant=.72;c.connect(ana);sal=ac.createGain();sal.gain.value=0;c.connect(sal);sal.connect(ac.destination);dat=new Uint8Array(ana.frequencyBinCount);
  ruido=ac.createBuffer(1,ac.sampleRate*.2,ac.sampleRate);const d=ruido.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1};
 const voz=(t,k,dur,tipo,vol,fc,at=.01)=>{const o=ac.createOscillator(),l=ac.createBiquadFilter(),g=ac.createGain();o.type=tipo;o.frequency.value=m(k);l.type='lowpass';l.frequency.value=fc;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+at);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(l);l.connect(g);g.connect(ent);o.start(t);o.stop(t+dur+.05)};
 const golpe=t=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);g.gain.setValueAtTime(.8,t);g.gain.exponentialRampToValueAtTime(.001,t+.26);o.connect(g);g.connect(ent);o.start(t);o.stop(t+.3)};
 const plato=(t,v,d)=>{const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=ruido;f.type='highpass';f.frequency.value=6500;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);g.connect(ent);s.start(t);s.stop(t+d+.02)};
 const nota=(i,t)=>{const c=AC[Math.floor(i/16)%4],s=i%16;
  if(s===0)c.forEach((k,j)=>voz(t+j*.012,k,PASO*17,'sawtooth',.055,1500,.12));
  if(s===0||s===7||s===10)voz(t,c[0]-24+(c[0]>54?0:12),PASO*(s===0?6:3),'triangle',.5,420);
  if([0,3,6,8,11,14].includes(s))voz(t,c[(s*3+Math.floor(i/16))%5]+12,PASO*4,'triangle',.17,4200);
  if(s===0||s===8)golpe(t);if(s%2===0)plato(t,s%4===2?.16:.07,s%4===2?.09:.04);if(s===4||s===12)plato(t,.22,.15)};
 const agenda=()=>{while(sig<ac.currentTime+.16){nota(n%LARGO,sig);n++;sig+=PASO}};
 const eq=v=>{if(ac)v.forEach((d,b)=>fil[b].gain.setTargetAtTime(d,ac.currentTime,.03))};
 const dice=()=>avisa.forEach(f=>f(due));
 return{get due(){return due},alCambiar:f=>avisa.push(f),eq,
  tocar(q,v){try{if(!ac)arma();ac.resume();eq(v);if(!due){n=0;sig=ac.currentTime+.06;agenda();clearInterval(rel);rel=setInterval(agenda,40)}sal.gain.cancelScheduledValues(ac.currentTime);sal.gain.setTargetAtTime(.6,ac.currentTime,.05);due=q;dice();return true}catch{return false}},
  parar(q){if(!due||q&&q!==due)return;due=null;clearInterval(rel);sal.gain.cancelScheduledValues(ac.currentTime);sal.gain.setTargetAtTime(0,ac.currentTime,.06);dice()},
  lee(){if(due)ana.getByteFrequencyData(dat)},
  energia(b){if(!due)return 0;const k=ac.sampleRate/ana.fftSize,a=Math.max(1,Math.floor(F[b]*.75/k)),z=Math.max(a+1,Math.min(dat.length-1,Math.ceil(F[b]*1.35/k)));let s=0;for(let i=a;i<z;i++)s+=dat[i];return s/(z-a)/255},
  avance(){return due?((n*PASO-(sig-ac.currentTime))/(LARGO*PASO)%1+1)%1:0}}})();
document.addEventListener('visibilitychange',()=>{if(document.hidden)SON.parar()});
