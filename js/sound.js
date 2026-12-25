/* ===== Suoni del gioco =====
   Tutto è generato nel browser con la Web Audio API: nessun file audio da scaricare.
   - Ambienti: cantiere (vento, martelli, scalpelli, voci lontane), palazzo di Susa (brusio, bracieri),
     notte (grilli e vento), città (vento, uccelli, voci), tramonto al cantiere.
   - Passi diversi su terra, pietrisco e lastricato.
   - Corno di montone (shofar).
   - Musica del finale (Ne 12:27): coro senza parole, arpe, strumenti a corda e cembali.
     Invenzione del gioco: non sappiamo come suonasse la musica dell'epoca; è una ricostruzione libera.
   - Suono nello spazio: eco della sala grande, riverbero breve nelle stanze, piccola eco nei cortili;
     sorgenti attutite dietro i muri; voci, bambini e colpi di scalpello da punti precisi (HRTF con la grafica «alta»). */

let ctx=null,master=null,out=null,revIn=null,world=null,sendBig=null,sendSmall=null,PANM='equalpower';let OCC=[];
const MUSV=2;let ON=true,zoneKind=null,zonePts=[],timers=[],nodes=[],ambOut=null,pendingMusic=false,MUS=null;
let NZ={},PL={},ambBus=null;
const R=Math.random,rr=(a,b)=>a+R()*(b-a);
const now=()=>ctx.currentTime;
const live=()=>!(window.OfflineAudioContext&&ctx instanceof OfflineAudioContext);
const mtof=m=>440*Math.pow(2,(m-69)/12);

/* ---------- motore ---------- */
function setup(c){ctx=c;NZ={};PL={};
 out=ctx.createGain();out.gain.value=ON?1:0;
 const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=10;comp.ratio.value=4;comp.attack.value=.005;comp.release.value=.25;
 master=ctx.createGain();master.gain.value=.9;master.connect(comp).connect(out).connect(ctx.destination);
 const cv=ctx.createConvolver();cv.buffer=impulse(3.2,2.8);revIn=ctx.createGain();
 const damp=filt('lowpass',4200),rg=gain(.5);revIn.connect(cv).connect(damp).connect(rg).connect(master);
 /* acustica: i suoni del mondo passano dal bus «world»; due mandate di riverbero si aprono a seconda di dove si trova il giocatore */
 world=gain(1);world.connect(master);
 const cB=ctx.createConvolver();cB.buffer=impulse(3.4,2.4);sendBig=gain(0);world.connect(sendBig).connect(cB).connect(filt('lowpass',3800)).connect(master);
 const cS=ctx.createConvolver();cS.buffer=impulse(.75,3.2);sendSmall=gain(0);world.connect(sendSmall).connect(cS).connect(filt('lowpass',5200)).connect(master);
 if(ROOM)setRoom(ROOM,true);}
/* sala: eco lunga; stanza: riverbero breve; cortile: piccola eco dai muri; aperto: quasi asciutto */
const ROOMS={sala:[.95,.05],stanza:[0,.75],cortile:[.12,.32],aperto:[0,.07],notte:[0,.05]};let ROOM=null;
export function setRoom(k,force){if(k===ROOM&&!force)return;ROOM=k;if(!ctx||!sendBig)return;const [b,sm]=ROOMS[k]||ROOMS.aperto;sendBig.gain.setTargetAtTime(b,now(),.35);sendSmall.gain.setTargetAtTime(sm,now(),.35);}
export function setHQ(h){PANM=h?'HRTF':'equalpower';}
/* occlusione: per ogni sorgente posizionata il gioco dice quanto è coperta dai muri (0 libera, 1 dietro un muro spesso) */
export function occList(){return OCC;}
export function setOcc(o,k){if(!ctx||Math.abs(o.k-k)<.04)return;o.k=k;const t=now();o.lp.frequency.setTargetAtTime(16000*Math.pow(520/16000,k),t,.12);o.g.gain.setTargetAtTime(1-.6*k,t,.12);}
function impulse(sec,decay){const sr=ctx.sampleRate,n=sr*sec|0,b=ctx.createBuffer(2,n,sr);
 for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++){const t=i/n;d[i]=(R()*2-1)*Math.pow(1-t,decay)*Math.min(1,i/(sr*.015));}}return b;}
function noise(kind){if(NZ[kind])return NZ[kind];const sr=ctx.sampleRate,n=sr*3,b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);let last=0,b0=0,b1=0,b2=0;
 for(let i=0;i<n;i++){const w=R()*2-1;if(kind==='white')d[i]=w;else if(kind==='brown'){last=(last+.02*w)/1.02;d[i]=last*3.5;}else{b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;d[i]=(b0+b1+b2+w*.1848)*.16;}}
 return NZ[kind]=b;}
function src(kind,loop=true){const s=ctx.createBufferSource();s.buffer=noise(kind);s.loop=loop;return s;}
function filt(type,f,Q=1){const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=Q;return b;}
function gain(v){const g=ctx.createGain();g.gain.value=v;return g;}
function pan(p){if(ctx.createStereoPanner){const s=ctx.createStereoPanner();s.pan.value=Math.max(-1,Math.min(1,p));return s;}return gain(1);}
function shot(kind,t,dur){const s=src(kind,false);s.start(t,R()*2.5);s.stop(t+dur);return s;}
/* sorgente posizionata nel mondo 3D */
function at(x,y,z,bus,ref=3,roll=1.1){const inp=gain(1),lp=filt('lowpass',16000,.5),og=gain(1);OCC.push({x,z,lp,g:og,k:0});inp.connect(lp).connect(og);const p=ctx.createPanner();og.connect(p);p.panningModel=PANM;p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=roll;p.maxDistance=400;
 if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}else p.setPosition(x,y,z);p.connect(bus);return inp;}
function every(a,b,fn){const T={};const go=()=>{try{fn();}catch(e){}T.id=setTimeout(go,rr(a,b));};T.id=setTimeout(go,rr(0,b));timers.push(T);return T;}
function loopT(){const T={};timers.push(T);return T;}

export function initAudio(){if(ctx){if(window.OfflineAudioContext&&ctx instanceof OfflineAudioContext)return;if(ctx.state!=='running'&&ON&&!document.hidden)ctx.resume();return;}
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;try{setup(new AC());}catch(e){ctx=null;return;}
 if(ctx.state!=='running')ctx.resume();if(zoneKind)buildZone();if(pendingMusic){pendingMusic=false;startMusic();}}
export function setEnabled(v){ON=!!v;if(!ctx)return;out.gain.setTargetAtTime(ON?1:0,now(),.15);if(ON&&ctx.state!=='running')ctx.resume();}
export function isEnabled(){return ON;}
/* voce registrata del narratore: suona fuori dalla compressione del mix, a volume pieno */
const CLIPS={};let clipSrc=null;
export async function playClip(url,onend){initAudio();if(!ctx||!ON)return false;stopClip();
 try{const buf=CLIPS[url]||(CLIPS[url]=await fetch(url).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)));
  const s=ctx.createBufferSource();s.buffer=buf;const g=gain(1.1);s.connect(g).connect(out);s.onended=()=>{if(clipSrc===s){clipSrc=null;onend&&onend();}};clipSrc=s;s.start();return true;}catch(e){return false;}}
export function stopClip(){if(clipSrc){const s=clipSrc;clipSrc=null;try{s.stop();}catch(e){}}}
/* abbassa ambiente e musica mentre parla la voce narrante */
export function duck(on){if(!ctx||!master)return;master.gain.setTargetAtTime(on?.42:.9,now(),on?.15:.6);}
export function suspend(h){if(!ctx)return;if(h)ctx.suspend();else if(ON)ctx.resume();}
export function listener(x,z,yaw){if(!ctx)return;const L=ctx.listener,fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 if(L.positionX){const t=now();L.positionX.setTargetAtTime(x,t,.03);L.positionY.setTargetAtTime(1.65,t,.03);L.positionZ.setTargetAtTime(z,t,.03);
  L.forwardX.setTargetAtTime(fx,t,.03);L.forwardY.setTargetAtTime(0,t,.03);L.forwardZ.setTargetAtTime(fz,t,.03);L.upX.value=0;L.upY.value=1;L.upZ.value=0;}
 else{L.setPosition(x,1.65,z);L.setOrientation(fx,0,fz,0,1,0);}}

/* ---------- ambienti ---------- */
export function zone(kind,pts){stopAmb();WB=[];stopMusic();zoneKind=kind;zonePts=pts||[];if(ctx)buildZone();}
function stopAmb(){timers.forEach(T=>clearTimeout(T.id));timers=[];OCC=[];if(!ctx)return;const old=nodes,o=ambOut;nodes=[];ambOut=null;ambBus=null;
 if(o){o.gain.cancelScheduledValues(now());o.gain.setTargetAtTime(0,now(),.4);}setTimeout(()=>{old.forEach(n=>{try{n.stop();}catch(e){}});try{o&&o.disconnect();}catch(e){}},2500);}
function buildZone(){const k=zoneKind;ambOut=gain(0);ambOut.connect(world);const bus=gain(1);bus.connect(ambOut);ambBus=bus;ambOut.gain.setTargetAtTime(1.7,now(),.9);
 const P=t=>zonePts.filter(p=>p.t===t);
 if(k==='susa'){roomTone(bus);crowd(bus,P('talk'));P('fire').forEach(p=>fire(bus,p,1));cups(bus);}
 else if(k==='notte'){wind(bus,.5);crickets(bus);P('fire').forEach(p=>fire(bus,p,.7));}
 else if(k==='cantiere'){wind(bus,.7);works(bus,P('work'),1);farWork(bus,.8);farVoices(bus,.6);talkAt(bus,P('talk'),1);P('fire').forEach(p=>fire(bus,p,.6));birds(bus,.4);}
 else if(k==='tramonto'){wind(bus,.6);works(bus,P('work').slice(0,2),.35);farVoices(bus,.45);talkAt(bus,P('talk'),.7);P('fire').forEach(p=>fire(bus,p,.6));birds(bus,.6);}
 else if(k==='citta'){wind(bus,.45);farVoices(bus,.45);birds(bus,1);farWork(bus,.3);works(bus,P('work'),.8);talkAt(bus,P('talk'),1);kidsAt(bus,P('kids'));P('fire').forEach(p=>fire(bus,p,.6));}}
/* conversazioni in punti precisi: due o tre voci che si alternano (bancarelle, famiglie, tende, invitati) */
function talkAt(bus,pts,lvl){pts.forEach(p=>{const d=at(p.x,1.55,p.z,bus,2.2,1.25);const v0=rr(95,135),v1=p.f?rr(185,235):rr(110,160);
 every(1800,5200,()=>{let t=now()+.05;const n=1+(R()*3|0);for(let i=0;i<n;i++){const du=rr(.6,1.8),f=i%2?v1:v0;voice(d,t,du,f,.11*lvl*(p.v||1));t+=du+rr(.15,.5);}});});}
/* bambini: voci più acute, richiami e risate brevi */
function kidsAt(bus,pts){pts.forEach(p=>{const d=at(p.x,1.1,p.z,bus,2,1.2);every(4000,11000,()=>{const t=now()+.05;R()<.5?voice(d,t,rr(.4,.9),rr(260,330),.09,true):voice(d,t,rr(.6,1.4),rr(250,320),.08);});});}

/* sorgente aggiunta mentre si gioca (per esempio i fuochi accesi al cantiere) */
export function addPoint(p){zonePts.push(p);if(ctx&&ambBus&&p.t==='fire')fire(ambBus,p,.6);}
/* vento: rumore filtrato con raffiche lente e un leggero sibilo */
/* il vento segue le raffiche del gioco (setWind) */
let WB=[];export function setWind(k){if(!ctx)return;const t=now();WB=WB.filter(w=>w.context===ctx);for(const w of WB)w.gain.setTargetAtTime(.45+k*1.05,t,.6);}
function wind(bus,lvl){const s=src('brown'),bp=filt('bandpass',380,.7),lp=filt('lowpass',1400),g=gain(lvl*.35),wb=gain(1);WB.push(wb);s.connect(bp).connect(lp).connect(g).connect(wb).connect(bus);s.start();nodes.push(s);
 every(2200,5200,()=>{const t=now();g.gain.setTargetAtTime(lvl*rr(.28,.5),t,rr(1,2.2));bp.frequency.setTargetAtTime(rr(200,700),t,1.6);});
 const s2=src('pink'),bp2=filt('bandpass',900,4),g2=gain(lvl*.03),p2=pan(rr(-.6,.6));s2.connect(bp2).connect(g2).connect(p2).connect(wb);s2.start();nodes.push(s2);
 every(3000,7000,()=>{const t=now();bp2.frequency.setTargetAtTime(rr(600,1500),t,2);g2.gain.setTargetAtTime(lvl*rr(.005,.06),t,1.5);});}

/* scalpello su pietra: colpo secco e un breve tintinnio metallico */
function chisel(dst,t,v){const n=shot('white',t,.07),bp=filt('bandpass',rr(3000,5000),1.2),g=gain(0);n.connect(bp).connect(g).connect(dst);
 g.gain.setValueAtTime(v*.9,t);g.gain.exponentialRampToValueAtTime(.001,t+.045);
 for(const f of [2400,3900,5700]){const o=ctx.createOscillator();o.frequency.value=f*rr(.94,1.06);const g2=gain(0);o.connect(g2).connect(dst);
  g2.gain.setValueAtTime(v*.07,t);g2.gain.exponentialRampToValueAtTime(.0005,t+rr(.08,.18));o.start(t);o.stop(t+.22);}
 const n2=shot('white',t,.06),bp2=filt('bandpass',rr(900,1500),2),g3=gain(0);n2.connect(bp2).connect(g3).connect(dst);g3.gain.setValueAtTime(v*.5,t);g3.gain.exponentialRampToValueAtTime(.001,t+.04);}
/* mazzuolo o martello: tonfo grave e schiocco */
function hammer(dst,t,v){const o=ctx.createOscillator(),g=gain(0);o.frequency.setValueAtTime(rr(140,180),t);o.frequency.exponentialRampToValueAtTime(65,t+.09);
 g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g).connect(dst);o.start(t);o.stop(t+.22);
 const n=shot('white',t,.09),bp=filt('bandpass',rr(900,1900),1.4),g2=gain(0);n.connect(bp).connect(g2).connect(dst);g2.gain.setValueAtTime(v*.8,t);g2.gain.exponentialRampToValueAtTime(.001,t+.06);}
/* pietra appoggiata sul muro: tonfo e pietrisco */
function stoneSet(dst,t,v){hammer(dst,t,v*.8);for(let i=0;i<7;i++)grain(dst,t+.03+R()*.25,v*rr(.05,.2),rr(1800,4500));}
function grain(dst,t,v,f){const n=shot('white',t,.04),bp=filt('bandpass',f,1.5),g=gain(0);n.connect(bp).connect(g).connect(dst);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+rr(.008,.025));}
function worker(dst,type,lvl){const T=loopT();const loop=()=>{const t0=now()+.05;let t=t0;
  if(type==='p'){stoneSet(dst,t,lvl*.8);t+=.4;}
  else{const n=type==='c'?rr(4,11)|0:rr(2,6)|0,iv=type==='c'?rr(.28,.45):rr(.65,.95);for(let i=0;i<n;i++){const v=lvl*rr(.6,1);type==='c'?chisel(dst,t,v):hammer(dst,t,v);t+=iv*rr(.92,1.08);}}
  T.id=setTimeout(loop,(t-t0)*1000+rr(type==='p'?5000:900,type==='p'?14000:4200));};
 T.id=setTimeout(loop,rr(200,3000));}
function works(bus,pts,lvl){const ty=['c','h','c','p','h','c'];pts.forEach((p,i)=>{const d=at(p.x,1,p.z,bus,4,1);worker(d,ty[i%ty.length],lvl*.5);if(i%2===0)worker(d,'c',lvl*.35);});}
/* lavoro lontano lungo tutte le mura (Ne 4:6) */
function farWork(bus,lvl){const lp=filt('lowpass',1600),g=gain(lvl*.18);lp.connect(g).connect(bus);
 every(350,1400,()=>{const p=pan(rr(-.9,.9));p.connect(lp);const t=now()+.05,k=R();k<.55?chisel(p,t,rr(.3,1)):k<.9?hammer(p,t,rr(.3,1)):stoneSet(p,t,.6);});}

/* voce senza parole: sillabe indistinte, filtrate come voci lontane */
const VF=[[730,1090],[530,1840],[570,840],[300,870],[270,2290],[660,1720],[490,1350]];
function voice(dst,t0,dur,f0,v,call=false){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f0;
 const vib=ctx.createOscillator();vib.frequency.value=rr(4.5,6.5);const vg=gain(f0*.01);vib.connect(vg).connect(o.frequency);
 const f1=filt('bandpass',600,5),f2=filt('bandpass',1200,7),env=gain(0),lp=filt('lowpass',call?2400:1700);
 o.connect(f1).connect(gain(2.2)).connect(env);o.connect(f2).connect(gain(1.3)).connect(env);env.connect(lp).connect(dst);
 let t=t0;
 if(call){const [a,b]=VF[R()*3|0];f1.frequency.setValueAtTime(a,t);f2.frequency.setValueAtTime(b,t);o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*1.35,t+dur*.3);o.frequency.linearRampToValueAtTime(f0*1.1,t+dur);
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(v,t+.08);env.gain.setValueAtTime(v,t+dur*.8);env.gain.linearRampToValueAtTime(0,t+dur);t+=dur;}
 else while(t<t0+dur){const sl=rr(.1,.28),[a,b]=VF[R()*VF.length|0];f1.frequency.setTargetAtTime(a,t,.03);f2.frequency.setTargetAtTime(b,t,.03);
  o.frequency.setTargetAtTime(f0*rr(.88,1.15),t,.06);env.gain.setTargetAtTime(v*rr(.45,1),t,.025);env.gain.setTargetAtTime(0,t+sl*.75,.035);t+=sl+(R()<.15?rr(.25,.6):.02);}
 o.start(t0);vib.start(t0);o.stop(t+.3);vib.stop(t+.3);}
function farVoices(bus,lvl){const lp=filt('lowpass',1300),g=gain(lvl);lp.connect(g).connect(bus);
 every(1500,4500,()=>{const p=pan(rr(-.85,.85));p.connect(lp);voice(p,now()+.05,rr(.7,2.4),rr(95,200),.05);});
 every(6000,16000,()=>{const p=pan(rr(-.9,.9));p.connect(lp);voice(p,now()+.05,rr(.6,1.1),rr(150,230),.05,true);});}
/* palazzo: brusio di molte persone nella sala */
function crowd(bus,pts=[]){const lp=filt('lowpass',2200),g=gain(1);lp.connect(g).connect(bus);const D=pts.map(p=>at(p.x,1.5,p.z,lp,2.5,1.1));
 every(220,650,()=>{const p=D.length&&R()<.75?D[R()*D.length|0]:pan(rr(-.8,.8));if(!D.includes(p))p.connect(lp);voice(p,now()+.05,rr(1,3.2),rr(90,235),rr(.025,.05)*(D.includes(p)?2.2:1));});}
function roomTone(bus){const s=src('pink'),bp=filt('bandpass',420,.6),g=gain(.05);s.connect(bp).connect(g).connect(bus);s.start();nodes.push(s);}
function cups(bus){every(5000,14000,()=>{const t=now()+.05,p=pan(rr(-.7,.7));p.connect(bus);for(const f of [rr(1800,2600),rr(3300,4200)]){const o=ctx.createOscillator();o.frequency.value=f;const g=gain(0);o.connect(g).connect(p);g.gain.setValueAtTime(.025,t);g.gain.exponentialRampToValueAtTime(.0005,t+rr(.3,.6));o.start(t);o.stop(t+.7);}});}
/* braciere: fruscio della fiamma e scoppiettio della brace */
function fire(bus,p,lvl){const d=at(p.x,p.y||1.1,p.z,bus,1.6,1.3);const s=src('brown'),lp=filt('lowpass',450),g=gain(lvl*.3);s.connect(lp).connect(g).connect(d);s.start();nodes.push(s);
 every(1200,3000,()=>g.gain.setTargetAtTime(lvl*rr(.18,.38),now(),.5));
 every(200,260,()=>{const base=now()+.04,n=R()*5|0;for(let i=0;i<n;i++){const t=base+R()*.24,a=lvl*Math.pow(R(),2.5)*.9;
  const s2=shot('white',t,.03),hp=filt('highpass',rr(1500,4500)),g2=gain(0);s2.connect(hp).connect(g2).connect(d);g2.gain.setValueAtTime(a,t);g2.gain.exponentialRampToValueAtTime(.0004,t+rr(.003,.02));
  if(R()<.15){const s3=shot('white',t,.06),bp=filt('bandpass',rr(300,700),2),g3=gain(0);s3.connect(bp).connect(g3).connect(d);g3.gain.setValueAtTime(a*.8,t);g3.gain.exponentialRampToValueAtTime(.0005,t+.05);}}});}
/* grilli: ogni grillo ha il suo ritmo e la sua nota */
function cricket(dst,f,v){const o=ctx.createOscillator();o.frequency.value=f;const o2=ctx.createOscillator();o2.frequency.value=f*2.01;const am=gain(0);o.connect(am);o2.connect(gain(.12)).connect(am);am.connect(dst);o.start();o2.start();nodes.push(o,o2);
 const per=rr(.42,.9),pulses=2+(R()*3|0),pr=rr(.032,.05);let next=now()+rr(.1,1);const T=loopT();
 const sched=()=>{let t=Math.max(next,now()+.05);const end=t+2;while(t<end){for(let i=0;i<pulses;i++){const s=t+i*pr;am.gain.setValueAtTime(0,s);am.gain.linearRampToValueAtTime(v,s+.004);am.gain.setValueAtTime(v,s+pr*.45);am.gain.linearRampToValueAtTime(0,s+pr*.62);}t+=per*rr(.97,1.03)+(R()<.07?rr(.6,2.5):0);}next=t;T.id=setTimeout(sched,Math.max(200,(t-now()-.5)*1000));};sched();}
function crickets(bus){for(let i=0;i<10;i++){const a=R()*6.28,d=rr(6,40);cricket(at(Math.cos(a)*d,.2,Math.sin(a)*d,bus,5,1),rr(3900,4900),.05);}
 for(let i=0;i<4;i++){const p=pan(rr(-.9,.9));p.connect(bus);cricket(p,rr(4200,5300),.008);}}
/* uccelli: brevi cinguettii */
function birds(bus,lvl){every(2500,8000,()=>{const p=pan(rr(-.9,.9));p.connect(bus);let t=now()+.05;const n=2+(R()*5|0),base=rr(2600,4200);
 for(let i=0;i<n;i++){const o=ctx.createOscillator(),g=gain(0),d=rr(.05,.12);o.frequency.setValueAtTime(base*rr(.85,1.1),t);o.frequency.exponentialRampToValueAtTime(base*rr(.7,1.4),t+d);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(lvl*.02,t+.01);g.gain.exponentialRampToValueAtTime(.0004,t+d);o.connect(g).connect(p);o.start(t);o.stop(t+d+.02);t+=d+rr(.03,.12);}});}

/* ---------- passi ---------- */
export function step(kind,run,at0){if(!ctx||!ON||(live()&&ctx.state!=='running'))return;const t=at0??now()+.005,v=(run?1:.75)*rr(.8,1.1),o=gain(.5);o.connect(world||master);
 if(kind==='terra'){const n=shot('brown',t,.17),lp=filt('lowpass',rr(350,560)),g=gain(0);n.connect(lp).connect(g).connect(o);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.9,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.14);
  const n2=shot('white',t,.2),bp=filt('bandpass',rr(1600,2600),.8),g2=gain(0);n2.connect(bp).connect(g2).connect(o);g2.gain.setValueAtTime(0,t+.01);g2.gain.linearRampToValueAtTime(v*.09,t+.035);g2.gain.exponentialRampToValueAtTime(.001,t+.17);}
 else if(kind==='pietra'){const n=shot('brown',t,.12),lp=filt('lowpass',300),g=gain(0);n.connect(lp).connect(g).connect(o);g.gain.setValueAtTime(v*.6,t);g.gain.exponentialRampToValueAtTime(.001,t+.1);
  for(let i=0;i<10;i++)grain(o,t+R()*.13,v*rr(.1,.4),rr(2200,5800));}
 else{const os=ctx.createOscillator(),g=gain(0);os.frequency.setValueAtTime(rr(105,125),t);os.frequency.exponentialRampToValueAtTime(60,t+.05);g.gain.setValueAtTime(v*.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.08);os.connect(g).connect(o);os.start(t);os.stop(t+.1);
  const n=shot('white',t,.06),hp=filt('highpass',2600),g2=gain(0);n.connect(hp).connect(g2).connect(o);g2.gain.setValueAtTime(v*.12,t);g2.gain.exponentialRampToValueAtTime(.0005,t+.02);
  const n2=shot('pink',t+.012,.08),bp=filt('bandpass',rr(800,1100),1.5),g3=gain(0);n2.connect(bp).connect(g3).connect(o);g3.gain.setValueAtTime(v*.35,t+.012);g3.gain.exponentialRampToValueAtTime(.0005,t+.06);
  o.connect(gain(.25)).connect(revIn);}}

/* ---------- corno di montone (shofar) ----------
   Suono rauco e nasale; l'attacco sale di intonazione, e nel suono lungo salta alla parziale superiore. */
function distCurve(k){const n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(k*x)/Math.tanh(k);}return c;}
export function shofar(sec,at0){initAudio();if(!ctx)return;const t=at0??now()+.03,d=Math.max(.15,sec),long=d>.45,f0=rr(318,338);
 const o1=ctx.createOscillator(),o2=ctx.createOscillator();o1.type='sawtooth';o2.type='square';o2.detune.value=9;
 for(const o of [o1,o2]){o.frequency.setValueAtTime(f0*.74,t);o.frequency.exponentialRampToValueAtTime(f0*1.02,t+.06);o.frequency.exponentialRampToValueAtTime(f0,t+.12);
  if(long){o.frequency.setValueAtTime(f0,t+d*.6);o.frequency.exponentialRampToValueAtTime(f0*1.49,t+d*.67);o.frequency.setValueAtTime(f0*1.49,t+d*.95);o.frequency.exponentialRampToValueAtTime(f0*1.43,t+d);}}
 const lfo=ctx.createOscillator();lfo.frequency.value=rr(5,7);const lg=gain(f0*.006);lfo.connect(lg);lg.connect(o1.frequency);lg.connect(o2.frequency);
 const jit=src('brown'),jg=gain(f0*.02);jit.connect(jg);jg.connect(o1.frequency);jg.connect(o2.frequency);
 const mix=gain(.5);o1.connect(mix);o2.connect(gain(.3)).connect(mix);const ws=ctx.createWaveShaper();ws.curve=distCurve(3);mix.connect(ws);
 const sum=gain(1);for(const [f,q,a] of [[640,4,1],[1250,5,.75],[2500,6,.35],[3600,7,.15]]){ws.connect(filt('bandpass',f,q)).connect(gain(a*2.4)).connect(sum);}
 const env=gain(0),hp=filt('highpass',200),lp=filt('lowpass',4200,.5);sum.connect(hp).connect(lp).connect(env);
 const br=src('white',false),bb=filt('bandpass',2000,.7);br.connect(bb).connect(gain(.035)).connect(env);
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(.42,t+.035);env.gain.linearRampToValueAtTime(.3,t+.14);
 if(long){env.gain.linearRampToValueAtTime(.34,t+d*.6);env.gain.linearRampToValueAtTime(.44,t+d*.75);}
 env.gain.setValueAtTime(long?.42:.3,t+d-.04);env.gain.exponentialRampToValueAtTime(.001,t+d+.09);
 env.connect(master);env.connect(gain(.55)).connect(revIn);
 const e=t+d+.15;[o1,o2,lfo,jit,br].forEach(s=>{s.start(t);s.stop(e);});}

/* ---------- musica del finale (Ne 12:27) ---------- */
export function music(){if(!ctx){pendingMusic=true;return;}if(!MUS)startMusic();}
export function stopMusic(){pendingMusic=false;if(!MUS)return;clearTimeout(MUS.T.id);const t=now(),m=MUS;MUS=null;m.bus.gain.cancelScheduledValues(t);m.bus.gain.setTargetAtTime(0,t,.7);setTimeout(()=>m.parts.forEach(p=>p.stop()),5000);}
/* coro senza parole: più voci leggermente stonate tra loro, con vibrato, filtrate sulle formanti di una vocale */
const VOW={a:[[800,1,80],[1150,.5,90],[2900,.2,120]],o:[[450,1,70],[800,.45,80],[2830,.12,100]]};
function choirPart(bus,n,vowel,level){const env=gain(0),fb=gain(1);for(const [f,a,bw] of VOW[vowel])fb.connect(filt('bandpass',f,f/bw)).connect(gain(a*4)).connect(env);
 fb.connect(filt('lowpass',900)).connect(gain(.15)).connect(env);env.connect(filt('lowpass',3400,.6)).connect(bus);const os=[],all=[];
 for(let i=0;i<n;i++){const o=ctx.createOscillator();o.type='sawtooth';o.detune.value=(i-(n-1)/2)*8+rr(-3,3);const lfo=ctx.createOscillator();lfo.frequency.value=rr(4.6,5.8);
  lfo.connect(gain(rr(12,20))).connect(o.detune);o.connect(gain(1/n)).connect(fb);o.start();lfo.start();os.push(o);all.push(o,lfo);}
 return{note(t,m,dur,vel=1){const f=mtof(m);os.forEach(o=>o.frequency.setTargetAtTime(f,t,.03));env.gain.setTargetAtTime(level*vel,t,.08);env.gain.setTargetAtTime(level*vel*.6,t+Math.max(.1,dur-.12),.04);},
  off(t){env.gain.setTargetAtTime(0,t,.3);},stop(){all.forEach(o=>{try{o.stop();}catch(e){}});}};}
/* corde pizzicate (algoritmo di Karplus-Strong): arpa più calda, lira più brillante */
function pluckBuf(m,bright,dec){const key=m+'|'+bright;if(PL[key])return PL[key];const sr=ctx.sampleRate,f=mtof(m),n=sr*dec|0,b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);
 const N=Math.max(2,Math.round(sr/f)),q=new Float32Array(N);let pv=0,mx=0;for(let i=0;i<N;i++){pv=pv*(1-bright)+(R()*2-1)*bright;q[i]=pv;}let mean=0;for(const v of q)mean+=v/N;for(let i=0;i<N;i++){q[i]-=mean;mx=Math.max(mx,Math.abs(q[i]));}for(let i=0;i<N;i++)q[i]/=mx||1;
 const loss=Math.pow(.001,1/(dec*f));let p=0;for(let i=0;i<n;i++){const a=q[p],c=q[(p+1)%N];d[i]=a;q[p]=(a+c)*.5*loss;p=(p+1)%N;}
 const fade=Math.min(n,sr*.05|0);for(let i=0;i<fade;i++)d[n-1-i]*=i/fade;return PL[key]=b;}
function pluck(dst,t,m,v,inst){const harp=inst==='arpa',s=ctx.createBufferSource();s.buffer=pluckBuf(m,harp?.22:.5,harp?3.2:2);
 const body=filt('peaking',harp?280:1100,1);body.gain.value=harp?4:5;const hp=filt('highpass',harp?60:140),tl=filt('lowpass',harp?2600:4800,.6),g=gain(v),p=pan(harp?rr(-.5,-.2):rr(.2,.5));
 s.connect(body).connect(hp).connect(tl).connect(g).connect(p).connect(dst);s.start(t);}
/* cembali: rumore metallico; colpo pieno o tocco leggero */
function cymbal(dst,t,v,long){const d=long?2.6:.4,g=gain(0),mix=gain(1);mix.connect(g).connect(dst);
 const n=shot('white',t,d+.1),hp=filt('highpass',long?4000:6500);n.connect(hp).connect(mix);
 const bp=filt('bandpass',8500,.7);bp.connect(gain(1.5)).connect(mix);
 for(const f of [263,400,421,604,739,1050]){const o=ctx.createOscillator();o.type='square';o.frequency.value=f*2.3*rr(.99,1.01);o.connect(gain(.1)).connect(bp);o.start(t);o.stop(t+d+.1);}
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.003);g.gain.exponentialRampToValueAtTime(v*.22,t+.12);g.gain.exponentialRampToValueAtTime(.0005,t+d);}
/* partitura: modo misolidio di re, 80 battiti al minuto, in ciclo */
function score(){const E=[],add=(b,f)=>E.push({b,f});
 const A=[[69,2],[71,1],[69,1],[67,2],[66,2],[64,1],[66,1],[67,2],[69,4],[74,2],[72,1],[71,1],[69,2],[67,2],[66,1],[67,1],[64,2],[62,4]];
 const B=[[74,1],[76,1],[74,1],[72,1],[71,2],[69,2],[71,1],[72,1],[74,2],[69,4],[67,1],[69,1],[71,1],[72,1],[74,2],[72,1],[71,1],[69,2],[66,2],[62,4]];
 const SC=[55,57,59,60,62,64,66,67,69,71,72,74,76],third=m=>SC[Math.max(0,SC.indexOf(m)-2)];
 const CH={D:[38,50,57,62,66,69],C:[36,48,55,60,64,67],G:[43,50,55,59,62,67]};
 const hA=['D','D','C','C','G','G','D','D'],hB=['D','D','C','D','G','C','D','D'],hI=['D','D','C','D'];
 const arps=(b0,bars,v=1)=>bars.forEach((c,i)=>{const n=CH[c];add(b0+i*4,(t,bd,P)=>P.pl(t,n[0],.16*v,'arpa'));[1,2,3,4,5,4,3,2].forEach((k,j)=>add(b0+i*4+j*.5,(t,bd,P)=>P.pl(t,n[k],(j%2?.07:.1)*v,'arpa')));});
 const mel=(b0,seq,fn)=>{let b=b0;for(const [m,d] of seq){const bb=b,dd=d;add(bb,(t,bd,P)=>fn(P,t,m,dd*bd));b+=d;}return b;};
 const lyre=(P,t,m,d)=>{P.pl(t,m,.13,'lira');if(d>1.6)P.pl(t+d/2,m,.07,'lira');};
 const cymBars=(b0,n,beats)=>{for(let i=0;i<n;i++)beats.forEach(k=>add(b0+i*4+k,(t,bd,P)=>P.cy(t,k===0?.075:.045,false)));};
 add(0,(t,bd,P)=>{P.cy(t,.16,true);P.dr.note(t,50,16*bd,.8);});arps(0,hI,.8);
 add(16,(t,bd,P)=>P.dr.note(t,50,32*bd));arps(16,hA);mel(16,A,lyre);
 add(48,(t,bd,P)=>P.dr.note(t,50,32*bd));arps(48,hA);mel(48,A,(P,t,m,d)=>{P.hi.note(t,m,d);P.pl(t,m,.07,'lira');});cymBars(48,8,[0]);
 add(80,(t,bd,P)=>{P.cy(t,.22,true);P.dr.note(t,50,32*bd);});arps(80,hB,1.1);mel(80,B,(P,t,m,d)=>{P.hi.note(t,m,d);P.lo.note(t,third(m),d,.9);P.pl(t,m,.08,'lira');});cymBars(80,8,[0,2]);
 add(112,(t,bd,P)=>P.dr.note(t,50,32*bd));arps(112,hA,1.1);mel(112,A,(P,t,m,d)=>{P.hi.note(t,m,d);P.lo.note(t,third(m),d,.9);lyre(P,t,m,d);});cymBars(112,8,[0,2]);
 add(144,(t,bd,P)=>{P.cy(t,.26,true);P.hi.note(t,66,8*bd);P.lo.note(t,62,8*bd);P.dr.note(t,50,8*bd);[38,50,57,62,66,69,74].forEach((m,i)=>P.pl(t+i*.07,m,.12,i<4?'arpa':'lira'));});
 add(152,(t,bd,P)=>{P.hi.off(t);P.lo.off(t);P.dr.off(t);});
 E.sort((a,b)=>a.b-b.b);return{list:E,len:160};}
function musicParts(bus){const hi=choirPart(bus,4,'a',.2),lo=choirPart(bus,4,'o',.15),dr=choirPart(bus,3,'o',.09);return{hi,lo,dr,pl:(t,m,v,i)=>pluck(bus,t,m,v,i),cy:(t,v,l)=>cymbal(bus,t,v,l)};}
function startMusic(){const bus=gain(0);bus.connect(master);bus.connect(gain(.65)).connect(revIn);bus.gain.setTargetAtTime(MUSV,now(),1.2);
 const P=musicParts(bus),{hi,lo,dr}=P;
 const sc=score(),bd=60/80;let t0=now()+.4,idx=0;const T={};
 const tick=()=>{const ahead=now()+.7;for(;;){const e=sc.list[idx],t=t0+e.b*bd;if(t>ahead)break;try{e.f(t,bd,P);}catch(err){}idx++;if(idx>=sc.list.length){idx=0;t0+=sc.len*bd;}}T.id=setTimeout(tick,150);};
 tick();MUS={bus,T,parts:[hi,lo,dr]};}

/* solo per i test automatici */
export async function _offline(sec,fn){const save={ctx,master,out,revIn,NZ,PL,world,sendBig,sendSmall,OCC};const off=new OfflineAudioContext(2,44100*sec|0,44100);setup(off);
 const api={musicAll:(from,sec)=>{const bus=gain(MUSV);bus.connect(master);bus.connect(gain(.65)).connect(revIn);const P=musicParts(bus),bd=.75;score().list.forEach(e=>{const t=e.b*bd-from;if(t>=0&&t<sec)e.f(t,bd,P);});},step,shofar,pluck:(t,m,v,i)=>pluck(master,t,m,v,i),cymbal:(t,v,l)=>cymbal(master,t,v,l),score,choirPart:(n,v,l)=>choirPart(master,n,v,l),hammer:(t,v)=>hammer(master,t,v),chisel:(t,v)=>chisel(master,t,v),setRoom:k=>setRoom(k,true)};
 fn(api,off);const buf=await off.startRendering();({ctx,master,out,revIn,NZ,PL,world,sendBig,sendSmall,OCC}=save);return [buf.getChannelData(0),buf.getChannelData(1)];}
export function _probe(){if(!ctx)return null;const a=ctx.createAnalyser();a.fftSize=2048;master.connect(a);const rec=ctx.createMediaStreamDestination?ctx.createMediaStreamDestination():null;if(rec)master.connect(rec);return{a,rec,ctx};}

/* ---------- urti dei corpi simulati (crolli, macerie, terra dalla cesta) ----------
   kind: 'legno' tonfo sordo di trave carbonizzata; 'pietra' colpo secco con schegge; 'terra' fruscio di zolle. v: forza 0-1 */
export function impact(kind,v,at0){if(!ctx||!ON||(live()&&ctx.state!=='running'))return;const t=at0??now()+.005,o=gain(Math.min(1,v)*.8);o.connect(world||master);
 if(kind==='legno'){const os=ctx.createOscillator(),g=gain(0);os.frequency.setValueAtTime(rr(70,95),t);os.frequency.exponentialRampToValueAtTime(42,t+.25);g.gain.setValueAtTime(.9,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);os.connect(g).connect(o);os.start(t);os.stop(t+.34);
  const n=shot('brown',t,.3),lp=filt('lowpass',rr(380,520)),g2=gain(0);n.connect(lp).connect(g2).connect(o);g2.gain.setValueAtTime(.8,t);g2.gain.exponentialRampToValueAtTime(.001,t+.26);
  const n3=shot('white',t,.12),bp=filt('bandpass',rr(1800,2600),1.2),g3=gain(0);n3.connect(bp).connect(g3).connect(o);g3.gain.setValueAtTime(.12,t);g3.gain.exponentialRampToValueAtTime(.001,t+.1);/* carbone che si sbriciola */
  o.connect(gain(.35)).connect(revIn);}
 else if(kind==='pietra'){const n=shot('brown',t,.14),lp=filt('lowpass',rr(260,420)),g=gain(0);n.connect(lp).connect(g).connect(o);g.gain.setValueAtTime(.9,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);
  const os=ctx.createOscillator(),g1=gain(0);os.frequency.setValueAtTime(rr(160,260),t);os.frequency.exponentialRampToValueAtTime(90,t+.06);g1.gain.setValueAtTime(.35,t);g1.gain.exponentialRampToValueAtTime(.001,t+.08);os.connect(g1).connect(o);os.start(t);os.stop(t+.1);
  for(let i=0;i<7;i++)grain(o,t+R()*.09,rr(.08,.3),rr(2400,6000));o.connect(gain(.2)).connect(revIn);}
 else{const n=shot('pink',t,.35),bp=filt('bandpass',rr(900,1500),.6),g=gain(0);n.connect(bp).connect(g).connect(o);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.35,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.3);
  const n2=shot('brown',t,.15),lp=filt('lowpass',300),g2=gain(0);n2.connect(lp).connect(g2).connect(o);g2.gain.setValueAtTime(.4,t);g2.gain.exponentialRampToValueAtTime(.001,t+.12);}}
