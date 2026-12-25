/* Neemia e le mura di Gerusalemme · motore e contenuti del gioco */
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as skClone} from 'three/addons/utils/SkeletonUtils.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import * as SND from './sound.js';
import {TNM} from './tnm.js';
import {PUB,SRC,AMBIENTE,GENERALI,pubList,linkRefs,firstVerse,fullRef} from './fonti.js';
/* modelli 3D Poly Haven (CC0), ridotti con tools/optimize_models.sh */
const MDL={};const MODEL_IDS=['namaqualand_boulder_02','namaqualand_boulder_03','namaqualand_boulder_05','wild_rooibos_bush','wicker_basket_02','wooden_bowl_01','food_pomegranate_01','wooden_stool_02','wooden_table_02'];
/* massi sudafricani rossastri -> calcare grigio-beige della Giudea */
function stoneTone(m){m.customProgramCacheKey=()=>'stonetone';m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114))),diffuseColor.rgb,.3)*vec3(1.32,1.24,1.08);');};}
let MODELS_OK=false;const MODELS_READY=(()=>{const L=new GLTFLoader();return Promise.all(MODEL_IDS.map(id=>new Promise(res=>L.load(`assets/models/${id}.glb`,g=>{g.scene.updateMatrixWorld(true);const parts=[];g.scene.traverse(o=>{if(o.isMesh){const geo=o.geometry.clone();geo.applyMatrix4(o.matrixWorld);const mat=o.material;if(mat.transparent){mat.transparent=false;mat.alphaTest=.5;mat.depthWrite=true;}if(id.startsWith('namaqualand'))stoneTone(mat);if(id==='wild_rooibos_bush'){mat.color.setRGB(4.4,4.5,3.6);mat.side=THREE.DoubleSide;noFlip(mat);}parts.push({geo,mat});}});MDL[id]=parts;res();},undefined,()=>res())))).then(()=>{MODELS_OK=true;});})();
window.__neemiaOK=true;
{
const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- stato ---------- */
const S={f:{},inv:[],obj:null,hl:0,zone:null,ui:false,visited:{},started:false};
/* comandi touch: levetta (J) e trascinamento per guardare */
let TOUCH=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0||'ontouchstart' in window;
const J={on:false,x:0,y:0,m:0,id:null};let lastTouch=0;
function enableTouch(){TOUCH=true;document.body.classList.add('touch');const d=document.getElementById('bDiary'),m=document.getElementById('bMap');if(d)d.textContent='Diario';if(m)m.textContent='Mappa';}
if(TOUCH)document.body.classList.add('touch');
/* se il dispositivo non si era dichiarato touch, i comandi compaiono al primo tocco */
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!document.body.classList.contains('touch'))enableTouch();},true);
const MONTHS=["nisàn","iyyàr","sivàn","tammùz","ab","elul","tishrì","heshvàn","chislèv","tevèt","shevàt","adàr"];

/* ---------- testi ---------- */
const N=(t,ref)=>({who:"Narratore",t,ref});
const T=(who,ref,t)=>({who,tnm:ref,t});
const G=(who,t,ref)=>({who,t,ref});
const OBJ={
 o1:{t:"Ascolta i visitatori arrivati da Giuda e annota la data sulla ruota del calendario.",h:["Hanàni non ha portato la notizia da solo: ascolta anche gli uomini venuti con lui.","Neemia scrive la data all'inizio del suo racconto. (Ne 1:1)","Imposta la ruota su chislèv, 20° anno."]},
 o2:{t:"Trova in cantina l'anfora sicura e porta il vino al re.",h:["Il registro dice quale cera usa il coppiere.","Una delle due anfore del grappolo ha il sigillo di un altro colore.","Servi il vino dell'anfora del grappolo con la cera rossa."]},
 o2b:{t:"Porta il vino al re nella sala del banchetto.",h:["Il re è sul trono, in fondo alla sala.","Avvicinati al re e premi E.","Prima di rispondere al re, scegli di pregare."]},
 o3:{t:"Parla di nuovo con il re, poi scegli le lettere in cancelleria.",h:["Neemia ha chiesto solo ciò che gli serviva per il viaggio e per costruire.","Rileggi le richieste di Neemia. (Ne 2:7-8)","Le lettere giuste sono quella per i governatori dell'Oltrefiume e quella per Àsaf."]},
 o3b:{t:"Esci dalla porta del cortile: ti aspetta il viaggio verso Gerusalemme.",h:["La cancelleria si apre sul cortile.","L'uscita è sul lato est del cortile.","Cammina oltre la porta del cortile."]},
 o4:{t:"Esci dalla Porta della Valle senza farti scoprire.",h:["Togli prima le travi che non reggono nulla.","Comincia dall'alto: le travi di base reggono tutte le altre.","Ordine: in alto a sinistra, in alto a destra, quella centrale, poi le due di base."]},
 o5:{t:"Esamina con la lanterna i quattro punti segnati e completa la mappa delle brecce.",h:["Il versetto distingue due danni: le mura diroccate e le porte consumate dal fuoco. (Ne 2:13)","Dove restano travi o cardini anneriti c'era una porta.","Porta della Valle e Porta dei Mucchi di Cenere: porte consumate dal fuoco. Gli altri due punti: muro diroccato."]},
 o6:{t:"Apri un varco tra le macerie vicino alla Piscina del Re, oppure prosegui a piedi.",h:["Seleziona una pietra e spostala con le frecce: quelle orizzontali scorrono a destra e a sinistra, quelle verticali in su e in giù.","Sposta prima la pietra orizzontale in basso, poi quella verticale lunga.","Se il varco non si apre, scendi dall'animale e prosegui a piedi lungo la valle."]},
 o6b:{t:"Scendi nella valle del Chidron e risalila verso nord, sotto le mura.",h:["Il varco nelle macerie porta alla valle.","Oltre le macerie scendi a est, nella valle del torrente.","Cammina verso nord lungo il fondo della valle, con le mura in alto alla tua sinistra."]},
 o7:{t:"Nella tenda dei capomastri, metti ogni gettone sulla porta giusta. Gli indizi sono sui cartelli del cantiere.",h:["Comincia dai gettoni di cui sei sicuro: alcune di queste porte le hai già viste di notte.","Leggi bene il cartello 5: la porta di Malchìa si trova 1.000 cubiti dopo quella di Anùn. (Ne 3:13-14)","Pecore: Eliasìb · Pesci: Assenàa · Città Vecchia: Iòiada e Mesullàm · Valle: Anùn · Mucchi di Cenere: Malchìa · Fonte: Sallùn · Cavalli: i sacerdoti · Orientale: Semaìa."]},
 o8:{t:"Completa il tratto aperto vicino alla Torre di Ananèl senza lasciare vuoti.",h:["Confronta la forma di ogni vuoto con quella delle pietre.","Il vuoto a forma di L vuole la pietra a L; quello quadrato, la pietra quadrata.","Vuoto 1: pietra B · Vuoto 2: pietra E · Vuoto 3: pietra C."]},
 o9:{t:"Parla con Neemia, ascolta i messaggeri e suona il segnale del tratto minacciato.",h:["I messaggeri parlano di una torre: restano due possibilità.","Partendo dalla Porta delle Pecore si incontra prima la Torre di Mea, poi quella di Ananèl. (Ne 3:1)","Suona il segnale della Torre di Ananèl: breve · lungo."]},
 o10:{t:"Nello studio di Neemia, esamina gli inviti arrivati da Ono.",h:["Guarda le lettere con la lampada dietro.","Contano solo le lettere segnate in tutti e cinque i fogli.","Le lettere segnate dicono: VOGLIONO FARTI DEL MALE. Neemia risponde che le accuse sono inventate."]},
 o11:{t:"Va' a casa di Semaia, di fronte al tempio.",h:["La casa di Semaia è a sud del recinto del tempio.","Esci dal cortile della residenza e attraversa la strada.","La porta della casa si è aperta dopo la risposta a Sanballat."]},
 o11b:{t:"All'ingresso del cortile dei sacerdoti, metti ogni gettone dove può entrare, poi decidi.",h:["Neemia era governatore, non sacerdote. (Ne 5:14)","Secondo la Legge, solo i sacerdoti svolgevano il servizio nel santuario. (Nu 18:7)","Neemia può stare solo nel cortile con il popolo."]},
 o11c:{t:"Prendi le sbarre alla Porta Orientale.",h:["La Porta Orientale è sul lato est del recinto del tempio.","C'è una cassa appena fuori dalla porta.","Avvicinati alla cassa e premi E."]},
 o12:{t:"Alla Porta dei Pesci, monta la porta prima del tramonto.",h:["L'iscrizione sullo stipite dice in che ordine montare le parti.","La data è in Ne 6:15. La frase dell'architrave è la risposta di Neemia agli oppositori.","Ordine: intelaiatura, battenti, serrature, sbarre. Ruota: 25 di elul. Architrave: inizio di Ne 2:20."]}
};
const ACTS={A:"Atto I · Fortezza di Susa · pomeriggio",C:"Atto II · Mura sud · notte",D:"Atto III · Cantiere nord · alba",E:"Atto IV · Residenza e tempio · mezzogiorno",D2:"Enigma 12 · Porta dei Pesci · tramonto"};

/* ---------- modalità Facile: freccia verso l'enigma successivo ----------
   Per ogni obiettivo, i passi in ordine: il primo non ancora fatto è la meta.
   n = nome del punto di interazione; p = posizione fissa; d = condizione «fatto». */
let MODE='studioso';try{MODE=localStorage.getItem('neemiaMode')==='facile'?'facile':'studioso';}catch(e){}
const used=k=>!!S.f['u_'+k];
const GUIDE={
 o1:[{n:'Parla con Neemia',d:()=>S.f.h0},{n:'Parla con Hanàni',d:()=>S.f.h1},{n:'Parla con Uomo di Giuda',d:()=>S.f.h2},{n:'Parla con Altro uomo di Giuda',d:()=>S.f.h3},{n:'Usa la ruota del calendario'}],
 o2:[{n:'Leggi il registro di cantina',d:()=>used('Leggi il registro di cantina')},{p:[-13.5,8.2],l:'Esamina le anfore della cantina'}],
 o2b:[{n:'Parla con Re Artasèrse'}],
 o3:[{n:'Parla con Re Artasèrse',d:()=>S.f.k2},{n:'Leggi le bozze delle lettere'}],
 o3b:[{p:[21,5],l:'Uscita verso Gerusalemme'}],
 o4:[{n:'Esamina le travi bruciate'}],
 o5:[1,2,3,4].map(i=>({n:'Esamina il punto '+i,d:()=>S.f['p'+i]})).concat([{n:'Completa la mappa delle brecce'}]),
 o6:[{n:'Esamina le macerie'}],
 o6b:[{p:[41,1],l:'Valle del Chidron',d:()=>S.f.kid},{p:[41.5,-25],l:'Risali la valle'}],
 o7:[{n:'Esamina il plastico delle mura'}],
 o8:[{n:'Esamina il tratto aperto'}],
 o9:[{n:'Parla con Neemia',d:()=>S.f.e9a},{n:'Parla con Primo messaggero',d:()=>S.f.mP},{n:'Parla con Secondo messaggero',d:()=>S.f.mS},{n:'Parla con Terzo messaggero',d:()=>S.f.mT},{n:'Parla con Suonatore di corno'}],
 o10:[{n:'Esamina le lettere'}],o11:[{n:'Parla con Semaia'}],o11b:[{n:'Ingresso del cortile interno e del tempio'}],o11c:[{n:'Apri la cassa'}],o12:[{n:'Monta la porta dei Pesci'}]};
function guideTarget(){const steps=GUIDE[S.obj];if(!steps)return null;
 for(const st of steps){if(st.d&&st.d())continue;if(st.p)return{x:st.p[0],z:st.p[1],l:st.l};const o=inter.find(o=>o.name===st.n);if(o)return{x:o.x,z:o.z,l:st.n};}return null;}
const guideMark=new THREE.Group();{const m=new THREE.MeshBasicMaterial({color:0xffc24a,fog:false,transparent:true,opacity:.92,depthTest:false});
 const c=new THREE.Mesh(new THREE.ConeGeometry(.26,.5,4),m);c.rotation.x=Math.PI;c.userData.noAO=true;c.renderOrder=10;guideMark.add(c);
 const r=new THREE.Mesh(new THREE.TorusGeometry(.42,.035,6,28),m);r.rotation.x=Math.PI/2;r.position.y=-.55;r.userData.noAO=true;r.renderOrder=10;guideMark.add(r);}
guideMark.visible=false;
let guideT=0;
function guideTick(dt){guideT+=dt;const show=MODE==='facile'&&S.started&&!CINE&&S.zone;const tg=show?guideTarget():null;const box=$('#guide');
 if(!guideMark.parent)scene.add(guideMark);
 if(!tg){guideMark.visible=false;if(!box.hidden)box.hidden=true;return;}
 const dx=tg.x-P.x,dz=tg.z-P.z,d=Math.hypot(dx,dz);
 guideMark.visible=d>1.2;guideMark.position.set(tg.x,2.45+GY(tg.x,tg.z)+Math.sin(guideT*2.6)*.12,tg.z);guideMark.rotation.y+=dt*1.6;guideMark.scale.setScalar(Math.min(3,Math.max(1,d/7)));
 const a=Math.atan2(-dx,-dz);let rel=a-P.yaw;rel=Math.atan2(Math.sin(rel),Math.cos(rel));
 box.hidden=S.ui;box.querySelector('svg').style.transform=`rotate(${(-rel*180/Math.PI).toFixed(1)}deg)`;
 const txt=d<2?tg.l+' · sei arrivato':tg.l+' · '+Math.round(d)+' m';if($('#guideT').textContent!==txt)$('#guideT').textContent=txt;}
function setMode(m){MODE=m==='facile'?'facile':'studioso';try{localStorage.setItem('neemiaMode',MODE);}catch(e){}
 document.querySelectorAll('.mode:not(.ver)').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.mode===MODE)));
 const b=document.getElementById('bMode');if(b)b.textContent='Modalità: '+(MODE==='facile'?'Facile':'Studioso');}

/* ---------- introduzioni agli atti ---------- */
const BRIEF={
 A:{dove:'Susa, la fortezza del re Artasèrse di Persia. È il mese di chislèv, nel 20° anno del re (Ne 1:1). Tu sei uno scriba al servizio di Neemia, il coppiere del re (Ne 1:11).',
  cosa:'Sono arrivati uomini da Giuda con notizie di Gerusalemme. Aiuta Neemia a preparare il momento in cui parlerà al re.',
  passi:[['Enigma 1','Ascolta Neemia, Hanàni e gli uomini di Giuda, poi segna la data sulla ruota del calendario.'],
   ['Enigma 2','Mesi dopo, nel mese di nisan (Ne 2:1): trova in cantina l\'anfora sicura e porta il vino al re.'],
   ['Enigma 3','Ascolta la richiesta di Neemia al re e scegli in cancelleria le lettere giuste (Ne 2:7-8).'],
   ['Partenza','Esci dalla porta del cortile: si parte per Gerusalemme.']],
  giro:[['Atto I','Susa: la notizia e il permesso del re (Ne 1:1–2:8)'],['Atto II','Gerusalemme di notte: l\'ispezione segreta delle mura (Ne 2:11-20)'],
   ['Atto III','Il cantiere: la costruzione e la difesa delle mura (Ne 3–4)'],['Atto IV','La residenza e il tempio: le trappole contro Neemia (Ne 5–6)'],
   ['Finale','La Porta dei Pesci e l\'inaugurazione delle mura (Ne 6:15; 7:1; 12:27-43)']]},
 C:{dove:'Gerusalemme, lungo le mura a sud, di notte. Neemia è arrivato con le lettere del re e dopo tre giorni esce con pochi uomini, senza dire a nessuno cosa vuole fare (Ne 2:11-12).',
  cosa:'Accompagna Neemia nell\'ispezione segreta e scopri in che stato sono le mura e le porte.',
  passi:[['Enigma 4','Alla Porta della Valle sposta le travi bruciate nell\'ordine giusto ed esci senza farti scoprire (Ne 2:13).'],
   ['Enigma 5','Con la lanterna esamina i quattro punti segnati e completa la mappa delle brecce.'],
   ['Enigma 6','Vicino alla Piscina del Re le macerie bloccano il passaggio (Ne 2:14): apri un varco oppure prosegui a piedi.'],
   ['Ritorno','Risali la valle verso est e rientra in città (Ne 2:15).']],
  prima:'Nell\'Atto I il re ha concesso a Neemia il permesso e le lettere per il viaggio.'},
 D:{dove:'Gerusalemme, il cantiere a nord, di giorno. Ogni famiglia costruisce il suo tratto di mura e le sue porte (Ne 3).',
  cosa:'Aiuta a organizzare il lavoro e a difendere il cantiere dagli oppositori.',
  passi:[['Enigma 7','Nella tenda dei capomastri metti ogni gettone sulla porta giusta: gli indizi sono sui cartelli del cantiere.'],
   ['Enigma 8','Vicino alla Torre di Ananèl completa il tratto aperto senza lasciare vuoti.'],
   ['Enigma 9','Gli oppositori minacciano di attaccare (Ne 4:8): parla con Neemia, ascolta i messaggeri e suona il segnale del corno (Ne 4:20).']],
  prima:'Nell\'Atto II Neemia ha visto le mura in rovina e ha detto: «Mettiamoci a ricostruire» (Ne 2:17-18).'},
 E:{dove:'Gerusalemme, la residenza del governatore e il tempio, di giorno. Le mura sono quasi finite (Ne 6:1).',
  cosa:'Gli oppositori non riescono a fermare il lavoro e provano a colpire Neemia. Aiutalo a riconoscere le trappole.',
  passi:[['Enigma 10','Nello studio di Neemia esamina gli inviti arrivati da Ono (Ne 6:2-4).'],
   ['Enigma 11','Va\' a casa di Semaia, poi all\'ingresso del cortile dei sacerdoti decidi chi può entrare nel tempio (Ne 6:10-13).'],
   ['Ultima parte','Prendi le sbarre alla Porta Orientale: servono per montare l\'ultima porta.']],
  prima:'Nell\'Atto III il popolo ha continuato a costruire, metà con le armi e metà al lavoro (Ne 4:16).'},
 D2:{dove:'Gerusalemme, la Porta dei Pesci, verso sera. Il sole sta scendendo a ovest.',
  cosa:'Hai tutte e quattro le parti della porta. Montala, segna la data in cui le mura sono finite e completa l\'architrave.',
  passi:[['Enigma 12','Monta intelaiatura, battenti, serrature e sbarre nell\'ordine di Ne 3:3, segna la data di Ne 6:15 e componi l\'inizio di Ne 2:20 sull\'architrave.'],
   ['Inaugurazione','Quando la porta è montata comincia l\'inaugurazione delle mura, con canti e strumenti (Ne 12:27).']],
  prima:'Nell\'Atto IV Neemia non è caduto nelle trappole dei suoi oppositori (Ne 6:13).',
  nota:'Il tramonto è un\'invenzione del gioco: il sole si ferma sull\'orizzonte finché la porta non è montata.'}};
function briefing(key,then){const b=BRIEF[key];if(!b){then&&then();return;}const touch=document.body.classList.contains('touch');
 openPanel(`<p class="who">Introduzione</p><h2>${esc(ACTS[key])}</h2>
  ${b.prima?`<p class="small"><b>Finora</b> · ${esc(b.prima)}</p>`:''}
  <h3>Dove ti trovi</h3><p>${esc(b.dove)}</p><h3>Che cosa devi fare</h3><p>${esc(b.cosa)}</p>
  <ol class="passi">${b.passi.map(([k,t])=>`<li><b>${esc(k)}</b> · ${esc(t)}</li>`).join('')}</ol>
  ${b.giro?`<h3>Come si svolge l'avventura</h3><ol class="passi giro">${b.giro.map(([k,t])=>`<li><b>${esc(k)}</b> · ${esc(t)}</li>`).join('')}</ol>
  <p class="small">In tutto ci sono 12 enigmi. Gli oggetti raccolti finiscono nella barra in basso. Se sei bloccato, dentro ogni enigma e nel Diario trovi gli indizi. La partita si salva da sola.${MODE==='facile'?' In modalità Facile segui la freccia dorata in alto e il segno dorato sopra la meta.':''}</p>
  <h3>Comandi</h3><p class="small">${touch?'Muoviti con il joystick in basso a destra; trascina con un altro dito per guardarti intorno; tocca «Usa» per parlare o esaminare.':'Muoviti con W A S D o le frecce, guarda con il mouse, tieni premuto Maiusc per correre. Premi E per parlare o esaminare, J per il Diario, M per la mappa.'}</p>`:''}
  ${b.nota?`<p class="small">${esc(b.nota)}</p>`:''}
  <div class="row"><button id="nx">${then?'Inizia':'Chiudi'}</button></div>`);
 speak({who:'Narratore',t:briefSpeech(key),brief:true});$('#nx').onclick=()=>{closePanel();then&&then();};}
/* testo letto dalla voce del narratore nell'introduzione (lo stesso usato da tools/voice_lines.mjs per generare i file audio) */
function briefSpeech(key){const b=BRIEF[key];return ACTS[key]+'. '+(b.prima?'Finora. '+b.prima+' ':'')+b.dove+' '+b.cosa+' '+b.passi.map(([k,t])=>k+'. '+t).join(' ');}
const curKey=()=>S.zone==='D'&&S.f.act4?'D2':S.zone;

/* ---------- regia: dissolvenze e inquadrature d'apertura ---------- */
/* ===== Scene d'intermezzo girate in Blender =====
   tools/cine/regia.py anima la camera in Blender (fotogrammi chiave su curve di Bézier, bersaglio seguito, focale)
   e la registra fotogramma per fotogramma in assets/cine/<scena>.json; qui la si riproduce, con le figure e gli eventi della scena. */
const TRK={};const trackJ=id=>TRK[id]||(TRK[id]=fetch('assets/cine/'+id+'.json').then(r=>{if(!r.ok)throw 0;return r.json();}));
const _cq2=new THREE.Quaternion(),_cqp=new THREE.Quaternion(),_cvp=new THREE.Vector3(),_cep=new THREE.Euler(0,0,0,'YXZ');
function trackPose(tr,t,pos,q){const n=tr.f.length,f=Math.max(0,Math.min(n-1.0001,t*tr.fps)),i=Math.floor(f),u=f-i,a=tr.f[i],b=tr.f[i+1];
 pos.set(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u);q.set(a[3],a[4],a[5],a[6]);_cq2.set(b[3],b[4],b[5],b[6]);q.slerp(_cq2,u);return a[7]+(b[7]-a[7])*u;}
/* parti: [{id, sub, setup(), ev(t,T), end(), toPlayer, hold}]; tra una parte e l'altra una breve dissolvenza in nero */
function playCut(parts,done,title=''){S.ui=true;const fov0=cam.fov;let k=-1,el=0,tr=null,part=null,busy=true;
 const ease=x=>x*x*(3-2*x);
 const start=()=>{if(!CINE||CINE.tag!==tag)return;part=parts[k];trackJ(part.id).then(t=>{if(!CINE||CINE.tag!==tag)return;tr=t;el=0;part.setup&&part.setup();$('#cineS').textContent=part.sub||'';busy=false;if(k>0)fade(0,550);})
  .catch(()=>{if(!CINE||CINE.tag!==tag)return;part.setup&&part.setup();part.ev&&part.ev(1e9,1);part.end&&part.end();part=null;next();});};
 const next=()=>{busy=true;tr=null;k++;if(k>=parts.length){part=null;endCine();return;}
  if(k>0)fade(1,450,start);else start();};
 const tag={};
 CINE={tag,done,tick:dt=>{if(busy||!tr)return;el+=Math.min(dt,1/20);const T=(tr.f.length-1)/tr.fps;let fov=trackPose(tr,Math.min(el,T),cam.position,cam.quaternion);
   if(part.toPlayer){const b=1.5,w=ease(Math.max(0,Math.min(1,(el-(T-b))/b)));if(w>0){_cvp.set(P.x,1.65+GY(P.x,P.z),P.z);_cep.set(P.pitch,P.yaw,0,'YXZ');_cqp.setFromEuler(_cep);cam.position.lerp(_cvp,w);cam.quaternion.slerp(_cqp,w);fov+=(fov0-fov)*w;}}
   cam.fov=fov;cam.updateProjectionMatrix();part.ev&&part.ev(el,T);
   if(el>=T+(part.hold||0)){const p=part;if(k<parts.length-1){busy=true;fade(1,450,()=>{if(!CINE||CINE.tag!==tag)return;p.end&&p.end();part=null;k++;start();});}else{p.end&&p.end();part=null;endCine();}}},
  fin:()=>{/* saltata: si porta la scena allo stato finale */const from=part?k:k+1;for(let j=Math.max(0,from);j<parts.length;j++){const p=parts[j];if(j>k||!tr)p.setup&&p.setup();p.ev&&p.ev(1e9,1);p.end&&p.end();}k=parts.length;part=null;cam.fov=fov0;cam.updateProjectionMatrix();}};
 $('#cineT').textContent=title;$('#cineS').textContent='';document.body.classList.add('cine');SND.cine&&SND.cine(true);next();}
/* figure che si muovono lungo un percorso durante una scena: [{cm, robe}], percorso [[x,z],...], velocità, distanza tra l'uno e l'altro */
function cutWalkers(list,path,speed,gap,y0=null,t0=0){const segs=[];let L=0;for(let i=1;i<path.length;i++){const d=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);segs.push([L,d]);L+=d;}
 const at=s=>{s=Math.max(0,Math.min(L,s));let i=0;while(i<segs.length-1&&s>segs[i][0]+segs[i][1])i++;const [a,d]=segs[i],u=(s-a)/d,p=path[i],q=path[i+1];return [p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,Math.atan2(q[0]-p[0],q[1]-p[1])];};
 const gs=list.map(c=>{const g=person({robe:c.robe||'#8a7a5a',sash:c.sash||'#5a4030',hat:'cloth',hatC:c.hatC||'#e8e0cc',beard:'#2a1c12'});world.add(g);attachModel(g,c.cm,'walk');return g;});
 const s0=(gs.length-1)*gap;// all'inizio l'ultimo è all'inizio del percorso; il primo si ferma alla fine
 const put=t=>{const sl=Math.min(L,s0+Math.max(0,t-t0)*speed);gs.forEach((g,i)=>{const [x,z,r]=at(sl-i*gap);g.position.set(x,y0===null?GY(x,z):y0,z);g.rotation.y=r;});};
 put(0);return {gs,put,len:L,rm:()=>gs.forEach(g=>world.remove(g))};}
/* battenti della Porta dei Pesci divisi in due ante, ognuna con il suo cardine, per vederle chiudersi */
function gateLeaves(){const G=Z.gd;if(!G||G.userData.leaves)return G&&G.userData.leaves;G.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(G);if(b.isEmpty())return null;
 const cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2,L=new THREE.Group(),Rr=new THREE.Group();L.position.set(b.min.x,0,cz);Rr.position.set(b.max.x,0,cz);world.add(L,Rr);
 const ms=[];G.traverse(o=>{if(o.isMesh)ms.push(o);});
 for(const m of ms){let ge=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();for(const n of Object.keys(ge.attributes)){const at=ge.attributes[n];if(!(at.array instanceof Float32Array)){const f=new Float32Array(at.count*at.itemSize);for(let i=0;i<at.count;i++)for(let c=0;c<at.itemSize;c++)f[i*at.itemSize+c]=at.getComponent(i,c);ge.setAttribute(n,new THREE.BufferAttribute(f,at.itemSize));}}
  ge.applyMatrix4(m.matrixWorld);const pa=ge.attributes.position,keepL=[],keepR=[];for(let t=0;t<pa.count;t+=3){const x=(pa.getX(t)+pa.getX(t+1)+pa.getX(t+2))/3;(x<cx?keepL:keepR).push(t);}
  for(const [arr,piv] of [[keepL,L],[keepR,Rr]]){if(!arr.length)continue;const g2=new THREE.BufferGeometry();for(const n of Object.keys(ge.attributes)){const at=ge.attributes[n],sz=at.itemSize,f=new Float32Array(arr.length*3*sz);arr.forEach((t,j)=>{for(let v=0;v<3;v++)for(let c=0;c<sz;c++)f[(j*3+v)*sz+c]=at.getComponent(t+v,c);});g2.setAttribute(n,new THREE.BufferAttribute(f,sz));}
   g2.translate(-piv.position.x,0,-piv.position.z);const mm=new THREE.Mesh(g2,m.material);mm.castShadow=mm.receiveShadow=true;piv.add(mm);}}
 G.visible=false;const lv={L,R:Rr,set:a=>{L.rotation.y=-a;Rr.rotation.y=a;}};G.userData.leaves=lv;return lv;}
/* le scene */
const CUTS={
 /* Atto II: l'arrivo all'alba (Ne 2:11), poi la notte dell'ispezione lungo le brecce (Ne 2:12-13) */
 C:()=>{let grp=null,fl=[];return [
  {id:'alba_arrivo',sub:'Gerusalemme · Neemia arriva e vi resta tre giorni (Ne 2:11)',
   setup:()=>{fl=flick.slice();sky('#0d1220','dawn');grp=cutWalkers([{cm:['neemia_governatore',1.77],robe:'#2f5d9e'},{cm:['scorta',1.78]},{cm:['scorta',1.75]}],[[0,27],[3,21],[6,15.5],[8,9.5]],1.3,1.6,null,.3);},
   ev:t=>grp&&grp.put(t),end:()=>{grp&&grp.rm();grp=null;sky('#0d1220','night');flick.push(...fl);}},// sky() azzera le luci che tremolano: si rimettono
  {id:'brecce_notte',sub:'Di notte, alla luce della luna, Neemia esce a esaminare le mura (Ne 2:12-13)',toPlayer:true}];},
 /* Atto IV: la porta si chiude, le mura sono complete (Ne 6:15) */
 porta:()=>{let lv=null,bar=null;return [{id:'porta_chiude',sub:'Porta dei Pesci · 25 di elul: le mura sono complete (Ne 6:15)',hold:.4,
  setup:()=>{if(Z.gp)Z.gp.visible=false;if(Z.gd)Z.gd.visible=true;lv=gateLeaves();if(lv)lv.set(1.35);
   bar=new THREE.Mesh(new THREE.BoxGeometry(2.5,.17,.17),mPBR('planks','#6a4a2a'));bar.castShadow=true;bar.position.set(-30,3.9,-19.62);world.add(bar);Z.bar=bar;},
  ev:t=>{const e=x=>x*x*(3-2*x),c=e(Math.max(0,Math.min(1,(t-1.2)/3.8)));if(lv)lv.set(1.35*(1-c));// i battenti girano sui cardini e si chiudono
   if(bar){const d=e(Math.max(0,Math.min(1,(t-5.6)/1)));bar.position.y=3.9-1.75*d;}}}];},// la sbarra scende nei suoi alloggiamenti (Ne 3:3)
 /* l'inaugurazione: il coro cammina sulle mura, Neemia lo segue (Ne 12:31, 38) */
 leviti:()=>{let grp=null;const L=[{cm:['esdra',1.7],robe:'#3a4a6a'}];/* davanti al coro cammina Esdra, il copista (Ne 12:36) */for(let i=0;i<2;i++)L.push({cm:['sacerdote_tromba',1.72-i*.02],robe:'#ece6d8',sash:'#3a4a7a',hatC:'#efe9dc'});/* sacerdoti con le trombe (Ne 12:35, 41) */for(let i=0;i<5;i++)L.push({cm:['levita_cantore',1.72-(i%3)*.02],robe:'#e9e2d0',sash:'#2e5a8a',hatC:'#f0ead8'});L.push({cm:['neemia_governatore',1.77],robe:'#2f5d9e'});
  return [{id:'leviti_mura',sub:'Inaugurazione delle mura · un coro cammina sulle mura, con le trombe e gli strumenti (Ne 12:31, 35, 38)',hold:.3,
   setup:()=>{grp=cutWalkers(L,[[-27,-19.75],[-10.5,-19.75]],.65,1.35,5.02);Z.choir=grp;},ev:t=>grp&&grp.put(Math.min(t,1e3))}];}};

const NOCINE=new URLSearchParams(location.search).has('nocine');
let CINE=null,DUSK=null;
function fade(to,ms,cb){const f=document.getElementById('fade');f.style.transition=`opacity ${ms}ms ease`;f.style.opacity=to;setTimeout(()=>cb&&cb(),ms+20);}
/* per ogni atto: punti della camera [posizione, punto guardato]; l'ultimo tratto finisce negli occhi del giocatore */
const SHOTS={
 A:{d:8,sub:'Susa, la fortezza · mese di chislèv (Ne 1:1)',k:[[[13,4.6,-10],[-6,2.2,6]],[[2,4.4,-10.8],[-12,2,4]],[[-8,3,-10.8],[-13,1.9,2]]]},
 D:{d:9,sub:'Gerusalemme · ogni famiglia lavora al suo tratto di mura (Ne 3)',k:[[[44,30,40],[4,3,-16]],[[18,16,14],[-10,3,-18]],[[-14,7,2],[-30,2.5,-18]]]},
 D2:{d:9,sub:'Porta dei Pesci · il sole cala verso ovest',k:[[[-4,7,-34],[-70,6,2]],[[-14,9,-26],[-60,4,10]],[[-24,5,-2],[-30,3,-20]]]},
 E:{d:9,sub:'Gerusalemme · la residenza del governatore e il tempio (Ne 5–6)',k:[[[48,26,-36],[24,4,-11]],[[22,16,6],[-6,3,-2]],[[-14,6,8],[-24,2,0]]]}};
function playCine(key,done){if(CUTS[key])return playCut(CUTS[key](),done,ACTS[key]);const sh=SHOTS[key];if(!sh){S.ui=false;done&&done();return;}S.ui=true;
 const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),V=a=>new THREE.Vector3(a[0],a[1],a[2]);
 const gy0=GY(P.x,P.z),pc=new THREE.CatmullRomCurve3([...sh.k.map(k=>V(k[0])),new THREE.Vector3(P.x,1.65+gy0,P.z)],false,'centripetal');
 const lc=new THREE.CatmullRomCurve3([...sh.k.map(k=>V(k[1])),new THREE.Vector3(P.x+fx*12,1.65+gy0,P.z+fz*12)],false,'centripetal');
 CINE={pc,lc,el:0,d:sh.d,done,tmp:new THREE.Vector3()};
 $('#cineT').textContent=ACTS[key];$('#cineS').textContent=sh.sub;document.body.classList.add('cine');SND.cine&&SND.cine(true);}
function cineCam(dt){if(CINE.tick)return CINE.tick(dt);CINE.el+=Math.min(dt,1/30);const k=Math.min(1,CINE.el/CINE.d),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
 CINE.pc.getPointAt(e,cam.position);CINE.lc.getPointAt(e,CINE.tmp);cam.lookAt(CINE.tmp);if(k>=1)endCine();}
function endCine(){if(!CINE)return;if(CINE.fin)CINE.fin();const d=CINE.done;CINE=null;document.body.classList.remove('cine');cam.position.set(P.x,1.65+GY(P.x,P.z),P.z);cam.rotation.set(P.pitch,P.yaw,0);S.ui=false;d&&d();}
function skipCine(){if(!CINE)return;const f=document.getElementById('fade');f.style.transition='opacity 180ms';f.style.opacity=1;setTimeout(()=>{endCine();fade(0,350);},190);}
addEventListener('keydown',e=>{if(CINE){e.preventDefault();skipCine();}},true);addEventListener('pointerdown',()=>{if(CINE)skipCine();},true);

/* ---------- enigma 12: il sole scende davvero mentre si gioca ----------
   Invenzione del gioco: il racconto biblico non parla di un tramonto. Nessuna penalità:
   il sole si ferma sull'orizzonte finché la porta non è montata, poi tramonta durante l'inaugurazione. */
const DUSK_MIN=9;              // minuti di gioco perché il sole arrivi all'orizzonte
const DK=[ // elevazione del sole (gradi) → luce e cielo
 {e:9, sun:0xffb070,sunI:2.6,hs:0xffc8a0,hg:0x6a4a30,hi:.42,env:.32,exp:.5, fog:0xc8946a,fd:.003, tu:9,ra:3,  mie:.007},
 {e:2, sun:0xff7a3a,sunI:1.8,hs:0xf0a080,hg:0x4a3226,hi:.36,env:.26,exp:.6, fog:0xb06a4a,fd:.0038,tu:12,ra:3.6,mie:.012},
 {e:-1,sun:0xd05a40,sunI:.55,hs:0x8a7aa0,hg:0x2a2230,hi:.32,env:.16,exp:.85,fog:0x6a4a54,fd:.0045,tu:12,ra:4,  mie:.012},
 {e:-5,sun:0x6a5a90,sunI:.12,hs:0x5a6088,hg:0x1a1822,hi:.3, env:.1, exp:1.1,fog:0x2c2a3e,fd:.0055,tu:12,ra:4,  mie:.012}];
function startDusk(){DUSK={p:S.f.sunT||0,after:!!S.f.e12,el:null,envEl:99,envT:0,said:{}};DUSK.el=S.f.e12?-5:9-8.4*DUSK.p;applyDusk(true);}
function dusk(dt){const D=DUSK;if(!D.after){if(!S.ui||CINE)D.p=Math.min(1,D.p+dt/(DUSK_MIN*60));S.f.sunT=D.p;D.el=9-8.4*D.p;
  if(D.p>.5&&!D.said.a){D.said.a=1;toast('Il sole si abbassa sulle colline a ovest.');}
  if(D.p>.85&&!D.said.b){D.said.b=1;toast('Il sole sta per tramontare: monta la porta finché c\'è luce.');}}
 else D.el=Math.max(-5,D.el-dt*.45);applyDusk(false);}
function applyDusk(force){const D=DUSK,e=D.el;let i=0;while(i<DK.length-2&&e<DK[i+1].e)i++;const a=DK[i],b=DK[i+1],t=Math.min(1,Math.max(0,(a.e-e)/(a.e-b.e))),L=(x,y)=>x+(y-x)*t;
 const C=(x,y)=>new THREE.Color(x).lerp(new THREE.Color(y),t);
 sunDir.setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-e),THREE.MathUtils.degToRad(286));
 const u=skyMesh.material.uniforms;u.turbidity.value=L(a.tu,b.tu);u.rayleigh.value=L(a.ra,b.ra);u.mieCoefficient.value=L(a.mie,b.mie);u.mieDirectionalG.value=.88;u.sunPosition.value.copy(sunDir);
 sun.color.copy(C(a.sun,b.sun));sun.intensity=L(a.sunI,b.sunI);hemi.color.copy(C(a.hs,b.hs));hemi.groundColor.copy(C(a.hg,b.hg));hemi.intensity=L(a.hi,b.hi);
 R.toneMappingExposure=L(a.exp,b.exp);if(scene.fog){scene.fog.color.copy(C(a.fog,b.fog));scene.fog.density=L(a.fd,b.fd);}
 const night=e<-1.5;if(lantern.visible!==night){lantern.visible=night;if(night&&!flick.some(f=>f.l===lantern))flick.push({l:lantern,b:40});}
 const now=performance.now();if(force||(Math.abs(D.envEl-e)>.35&&now-D.envT>1500)){D.envEl=e;D.envT=now;const v=skyEnv.material.uniforms;v.turbidity.value=u.turbidity.value;v.rayleigh.value=u.rayleigh.value;v.mieCoefficient.value=u.mieCoefficient.value;v.sunPosition.value.copy(sunDir);
  if(envRT)envRT.dispose();envRT=pmrem.fromScene(envScene);scene.environment=envRT.texture;scene.environmentIntensity=L(a.env,b.env);}}

/* ---------- voce narrante: sintesi vocale del dispositivo, nessun file audio ---------- */
const VO={ok:'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window,on:true,nar:null,alt:null};
function pickVoices(){if(!VO.ok)return;const vs=speechSynthesis.getVoices().filter(v=>/^it([-_]|$)/i.test(v.lang));
 const sc=v=>(/natural|neural|premium|enhanced|online/i.test(v.name)?10:0)+(/google/i.test(v.name)?6:0)+(/isabella|elsa|diego|giuseppe|alice|federica|luca|paola|cosimo/i.test(v.name)?2:0);
 vs.sort((a,b)=>sc(b)-sc(a));VO.nar=vs[0]||null;VO.alt=vs.find(v=>v!==VO.nar&&sc(v)>=sc(VO.nar)-4)||null;}
if(VO.ok){pickVoices();speechSynthesis.addEventListener&&speechSynthesis.addEventListener('voiceschanged',pickVoices);}
const ORD=['','primo','secondo','terzo','quarto','quinto','sesto','settimo','ottavo','nono','decimo','undicesimo','dodicesimo','tredicesimo','quattordicesimo','quindicesimo','sedicesimo','diciassettesimo','diciottesimo','diciannovesimo','ventesimo'];
function spoken(t){return String(t).replace(/\s*\((?:Ne|Est|De|Nu) [^)]*\)/g,'').replace(/[\[\]]/g,'').replace(/\b(\d+)°/g,(m,n)=>ORD[+n]||m).replace(/\s*·\s*/g,'. ').replace(/–/g,' ').trim();}
/* voce registrata del narratore: file in assets/voice/narratore, nominati con l'impronta del testo (vedi tools/voice_build.py) */
const VOX={idx:null,a:null};fetch('assets/voice/narratore/index.json').then(r=>r.ok?r.json():null).then(j=>{VOX.idx=j&&j.battute||null;}).catch(()=>{});
function voiceKey(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h.toString(16).padStart(8,'0');}
function stopVox(){SND.stopClip();}
function playVox(text){if(!VOX.idx||!SND.isEnabled())return false;const k=voiceKey(spoken(text));if(!VOX.idx[k])return false;
 SND.duck(true);SND.playClip('assets/voice/narratore/'+k+'.mp3',()=>SND.duck(false)).then(ok=>{if(!ok){SND.duck(false);speakTTS({who:'Narratore',t:text});}});return true;}
function speak(l){if(!VO.on||!l||!l.t||!l.brief)return;stopVox();const nar0=!l.who||l.who==='Narratore';if(nar0&&!(l.tnm&&tnmText(l.tnm))){if(VO.ok)try{speechSynthesis.cancel();}catch(e){}if(playVox(l.t))return;}speakTTS(l);}
function speakTTS(l){if(!VO.ok)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(spoken(l.tnm&&tnmText(l.tnm)?tnmText(l.tnm):l.t));u.lang='it-IT';
  const nar=!l.who||l.who==='Narratore';let h=0;for(const ch of String(l.who||''))h=(h*31+ch.charCodeAt(0))>>>0;
  u.voice=(nar?VO.nar:(VO.alt||VO.nar))||null;u.rate=nar?.96:1.02;u.pitch=nar?1:(VO.alt?[.95,1,1.05][h%3]:[.8,.88,1.12][h%3]);
  u.onstart=()=>SND.duck(true);u.onend=u.onerror=()=>SND.duck(false);speechSynthesis.speak(u);}catch(e){}}
function hush(){stopVox();if(VO.ok)try{speechSynthesis.cancel();}catch(e){}SND.duck(false);}
/* su iPhone e iPad la voce si sblocca solo dopo un gesto */
addEventListener('pointerdown',function unlock(){if(VO.ok){try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}catch(e){}}removeEventListener('pointerdown',unlock);},{passive:true});

/* ---------- citazioni della Traduzione del Nuovo Mondo ---------- */
const tnmText=k=>(TNM[k]||'').trim();
function tnmBox(k,summary){const t=tnmText(k),fv=firstVerse(k),ref=fullRef(k),go=fv?`<a class="jw" href="${fv.url}" target="_blank" rel="noopener">Leggi ${esc(fv.name+' '+fv.ch+':'+fv.v)} su jw.org</a>`:'';
 return t?`<div class="tnm full"><span>${esc(ref)} · Traduzione del Nuovo Mondo</span><p>${esc(t)}</p>${go}</div>`
  :`<div class="tnm"><span>${esc(ref)} · riassunto, non è il testo biblico</span><p>${esc(summary)}</p>${go}</div>`;}
/* indizi dentro gli enigmi e fonti da approfondire */
const PUZ=new Set(['Il re aspetta una data','Ruota del calendario','Bozze della cancelleria','Travi bruciate','Mappa delle brecce','Le macerie della Porta della Fonte','Il plastico delle mura','Il tratto aperto','Il suono del corno','La Porta dei Pesci','Le cinque lettere','La risposta di Neemia','Chi può entrare']);
function hintBlock(){const o=OBJ[S.obj];if(!o)return '';const n=Math.min(S.hl,o.h.length);
 return `<div class="hintbox"><div class="hint-list">${o.h.slice(0,n).map((h,i)=>`<p><b>${i===o.h.length-1?'Soluzione':'Indizio '+(i+1)}</b> · ${esc(h)}</p>`).join('')}</div>
  ${n<o.h.length?`<button class="sec hint-btn" type="button">${n===o.h.length-1?'Mostra la soluzione':'Mostra un indizio'} (${o.h.length-n} rimast${o.h.length-n===1?'o':'i'})</button>`:''}</div>`;}
function srcBlock(key){const ks=SRC[key];return ks&&ks.length?`<details class="srcbox"><summary>Approfondisci su jw.org</summary>${pubList(ks)}</details>`:'';}
/* versetti alla base di ogni enigma: riferimento, testo TNM (se incollato in js/tnm.js) o riassunto, e il compito */
const VERSI={
 'Registro del coppiere':{v:[['Ne 2:1','Nel mese di nisan, nel 20° anno del re Artasèrse, davanti al re c\'è il vino: Neemia, il coppiere, lo prende e glielo serve.']],
  f:'Leggi il registro, poi in cantina scegli l\'anfora che il coppiere ha controllato e sigillato.'},
 'Ruota del calendario':{v:[['Ne 1:1','Neemia racconta che le notizie da Gerusalemme arrivarono nel mese di chislèv, nel 20° anno, mentre lui era a Susa, la fortezza.']],
  f:'Imposta sulla ruota il mese e l\'anno di regno indicati dal versetto.'},
 'Il re aspetta una data':{v:[['Ne 2:6','Il re, con la regina seduta accanto, chiede quanto durerà il viaggio e quando Neemia tornerà; Neemia gli indica un tempo.']],
  f:'Scegli quando tornerai: la Bibbia non dice quale tempo indicò Neemia, quindi va bene qualunque scelta.'},
 'Bozze della cancelleria':{v:[['Ne 2:7','Neemia chiede al re lettere per i governatori della regione al di là del fiume Eufrate, perché lo lascino passare fino a Giuda.'],
   ['Ne 2:8','Chiede anche una lettera per Asaf, il custode del parco del re, perché gli dia il legname per le porte della fortezza del tempio, per le mura e per la casa in cui abiterà.']],
  f:'Tra le bozze, scegli le due lettere che corrispondono a ciò che Neemia chiese.'},
 'Travi bruciate':{v:[['Ne 2:13','Di notte Neemia esce dalla Porta della Valle ed esamina le mura abbattute di Gerusalemme e le sue porte consumate dal fuoco.']],
  f:'Togli le travi bruciate senza farle crollare, così puoi uscire senza rumore: prima quelle che non reggono nessun\'altra trave. (Il modo di uscire è un\'invenzione del gioco.)'},
 'Mappa delle brecce':{v:[['Ne 2:13','Neemia vede due tipi di danni: mura abbattute e porte consumate dal fuoco.']],
  f:'Per ogni punto esaminato, indica che cosa hai visto: un muro diroccato o una porta bruciata.'},
 'Le macerie della Porta della Fonte':{v:[['Ne 2:14','Alla Porta della Fonte e alla Piscina del Re non c\'è spazio perché passi l\'animale su cui Neemia è montato.'],
   ['Ne 2:15','Allora Neemia sale di notte lungo la valle, continuando a esaminare le mura, e poi rientra.']],
  f:'Sposta le pietre per far uscire la pietra blu a destra, oppure lascia l\'animale e prosegui a piedi, come fece Neemia.'},
 'Il plastico delle mura':{v:[['Ne 3:1','Il sommo sacerdote Eliasìb e i sacerdoti costruiscono la Porta delle Pecore.'],['Ne 3:3','I figli di Assenàa costruiscono la Porta dei Pesci.'],
   ['Ne 3:6','Iòiada e Mesullàm riparano la Porta della Città Vecchia.'],['Ne 3:13','Anùn e gli abitanti di Zanòa riparano la Porta della Valle.'],
   ['Ne 3:14','Malchìa, figlio di Rècab, ripara la Porta dei Mucchi di Cenere.'],['Ne 3:15','Sallùn, figlio di Colòze, ripara la Porta della Fonte.'],
   ['Ne 3:28','I sacerdoti riparano il tratto sopra la Porta dei Cavalli.'],['Ne 3:29','Semaìa, figlio di Secanìa, custode della Porta Orientale, ripara il suo tratto.']],
  f:'Metti ogni gettone sulla porta che quel gruppo costruì o riparò, secondo Neemia 3.'},
 'Il tratto aperto':{v:[['Ne 4:3','Tobia deride i costruttori: se una volpe salisse sul loro muro di pietre, lo abbatterebbe.'],
   ['Ne 4:6','Il popolo continua a lavorare con tutto il cuore e il muro viene completato, senza vuoti, fino a metà della sua altezza.']],
  f:'Riempi ogni vuoto con la pietra della stessa forma, poi fai passare la volpe sul muro.'},
 'Il suono del corno':{v:[['Ne 3:1','Partendo dalla Porta delle Pecore si incontrano la Torre di Mea e poi la Torre di Ananèl.'],
   ['Ne 4:19-20','Il lavoro è esteso e gli uomini sono sparsi sulle mura: dove sentono il suono del corno devono radunarsi, e Dio combatterà per loro.']],
  f:'Dai messaggeri scopri quale torre è minacciata, poi suona il segnale di quel tratto. I segnali sono scritti sui pali del cantiere (invenzione del gioco).'},
 'Le cinque lettere':{v:[['Ne 6:2-4','Sanballat e Ghesem invitano Neemia a incontrarsi nella pianura di Ono, ma vogliono fargli del male. Lo invitano quattro volte e lui risponde sempre allo stesso modo.'],
   ['Ne 6:5-7','La quinta volta Sanballat manda il suo servitore con una lettera aperta, che accusa Neemia di voler diventare re.']],
  f:'Metti i cinque fogli controluce: le lettere segnate in tutti i fogli rivelano lo scopo degli inviti. (Il messaggio nascosto è un\'invenzione del gioco.)'},
 'La risposta di Neemia':{v:[['Ne 6:8','Neemia risponde alla lettera aperta: niente di ciò che dicono è accaduto, se lo stanno inventando.']],
  f:'Scegli la risposta che Neemia diede davvero.'},
 'Chi può entrare':{v:[['Ne 6:10','Semaia propone a Neemia di nascondersi con lui dentro il tempio e di chiudere le porte, perché verranno a ucciderlo.'],
   ['Ne 6:11','Neemia rifiuta: un uomo come lui non fugge, e non entra nel tempio per salvarsi la vita.'],
   ['Nu 18:7','Secondo la Legge, solo i sacerdoti svolgevano il servizio nel santuario; un estraneo che si avvicinava doveva essere messo a morte.']],
  f:'Metti ogni gettone nello spazio in cui quella persona può entrare. Ricorda che Neemia era governatore, non sacerdote (Ne 5:14).'},
 'La Porta dei Pesci':{v:[['Ne 6:15','Le mura vengono completate il 25° giorno del mese di elul, in 52 giorni.'],['Ne 2:20 (inizio)','Neemia risponde agli oppositori che il Dio dei cieli darà loro successo.']],
  f:'1) Monta le parti nell\'ordine dell\'iscrizione (Ne 3:3). 2) Sulla ruota segna la data di Ne 6:15. 3) Componi sull\'architrave l\'inizio di Ne 2:20.'}};
function versiBlock(title){const V=VERSI[title];if(!V)return '';
 const item=([k,sum])=>{const fv=firstVerse(k),t=tnmText(k);return `<li><a class="ref-link" href="${fv.url}" target="_blank" rel="noopener">${esc(fullRef(k))}</a> · ${t?`<q>${esc(t)}</q>`:`${esc(sum)} <span class="small">(riassunto)</span>`}</li>`;};
 return `<div class="versi"><p class="compito"><b>Che cosa devi fare</b> · ${esc(V.f)}</p><p class="who">${V.v.length>1?'I versetti dell\'enigma':'Il versetto dell\'enigma'}</p>
  ${V.v.length>2?`<ul class="vlist">${V.v.map(item).join('')}</ul>`:V.v.map(([k,sum])=>tnmBox(k,sum)).join('')}</div>`;}
function decoratePanel(){const h=panel.querySelector('h2');if(h&&VERSI[h.textContent.trim()]&&!panel.querySelector('.versi')){const d=document.createElement('div');d.innerHTML=versiBlock(h.textContent.trim());h.after(d.firstElementChild);}
 if(h&&PUZ.has(h.textContent.trim())&&!panel.querySelector('.hintbox')){
  const box=document.createElement('div');box.className='puzextra';box.innerHTML=hintBlock()+srcBlock(S.obj);panel.appendChild(box);
  const wire=()=>{const b=box.querySelector('.hint-btn');if(b)b.onclick=()=>{S.hl++;box.innerHTML=hintBlock()+srcBlock(S.obj);linkRefs(box);wire();const l=box.querySelector('.hint-list p:last-child');if(l)speak({who:'Narratore',t:l.textContent});};};wire();}
 linkRefs(panel);}
function fontiPanel(){if($('#start').style.display!=='none')ov.style.zIndex=8;openPanel(`<h2>Fonti e pubblicazioni</h2><p>Tutte le citazioni bibliche sono tratte dalla <a href="https://www.jw.org/it/biblioteca-digitale/bibbia/bibbia-per-lo-studio/libri/neemia/" target="_blank" rel="noopener">Traduzione del Nuovo Mondo delle Sacre Scritture (edizione per lo studio)</a>, su jw.org. Tocca un riferimento come Ne 2:20 per leggere il versetto.</p>
 <h3>Sul libro di Neemia</h3>${pubList(GENERALI)}<h3>Per gli enigmi</h3>${pubList(['coppiere','w10','porta','corno','sacerdote','calendario','elul','chislev','artaserse'])}<h3>Per l'ambientazione</h3>${pubList(AMBIENTE)}
 <p class="small">Le scelte non indicate nella Bibbia (dialoghi secondari, enigmi, tramonto dell'enigma 12, musica) sono invenzioni del gioco e lo dicono.</p><div class="row"><button id="cl">Chiudi</button></div>`);$('#cl').onclick=closePanel;}

/* ---------- UI ---------- */
const ov=$('#ov'),panel=$('#panel');
function openPanel(html){panel.innerHTML=html;decoratePanel();sealPanel();ov.style.display='flex';S.ui=true;try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}for(const k in keys)keys[k]=false;J.on=false;J.x=J.y=J.m=0;J.id=null;const jk=document.getElementById('joyK');if(jk)jk.style.transform='';const b=panel.querySelector('button');b&&b.focus({preventScroll:true});panel.scrollTop=0;}
let SPEAK=null;
/* ===== Pergamena, sigilli e icone dell'inventario (disegnati in canvas/SVG, nessuna immagine esterna) ===== */
const UIART=(()=>{const r=rng(404);
 const parch=(()=>{const [c,g]=cv(512,512);g.fillStyle='#ead9b0';g.fillRect(0,0,512,512);
  for(let k=0;k<90;k++){const x=r()*512,y=r()*512,rr=20+r()*90,gr=g.createRadialGradient(x,y,0,x,y,rr);const d=r()<.5;gr.addColorStop(0,d?'rgba(150,110,55,.10)':'rgba(255,248,225,.14)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-rr,y-rr,2*rr,2*rr);}
  for(let k=0;k<1400;k++){const x=r()*512,y=r()*512,l=4+r()*22,a=(r()-.5)*.5;g.strokeStyle=`rgba(${r()<.5?'120,85,40':'255,245,220'},${.05+r()*.08})`;g.lineWidth=.6+r()*.8;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
  for(let k=0;k<5;k++){const x=r()*512,y=r()*512,rr=8+r()*26;g.strokeStyle='rgba(130,85,30,.12)';g.lineWidth=2;g.beginPath();g.arc(x,y,rr,0,7);g.stroke();g.fillStyle='rgba(150,100,40,.05)';g.fill();}
  const id=g.getImageData(0,0,512,512),d=id.data;for(let i=0;i<d.length;i+=4){const v=(r()-.5)*14;d[i]+=v;d[i+1]+=v;d[i+2]+=v*.8;}g.putImageData(id,0,0);return c.toDataURL('image/jpeg',.85);})();
 const seal=(wax,dark)=>{const [c,g]=cv(160,190);const cx=80,cy=74;
  // nastri sotto il sigillo
  for(const [dx,col] of [[-14,'#7a1e14'],[12,'#a33a22']]){g.fillStyle=col;g.beginPath();g.moveTo(cx+dx-8,cy+20);g.lineTo(cx+dx*2.4-10,186);g.lineTo(cx+dx*2.4,176);g.lineTo(cx+dx*2.4+10,186);g.lineTo(cx+dx+8,cy+20);g.closePath();g.fill();g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;g.stroke();}
  // cera irregolare
  g.save();g.shadowColor='rgba(40,10,0,.55)';g.shadowBlur=10;g.shadowOffsetY=4;g.beginPath();for(let i=0;i<=40;i++){const a=i/40*Math.PI*2,rr=58+Math.sin(a*5+1)*4+Math.sin(a*11)*2.5+(r()-.5)*3;const x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();
  const gr=g.createRadialGradient(cx-18,cy-20,6,cx,cy,64);gr.addColorStop(0,wax[0]);gr.addColorStop(.6,wax[1]);gr.addColorStop(1,wax[2]);g.fillStyle=gr;g.fill();g.restore();
  // bordo rialzato e impronta: rosetta a dodici petali con un cerchio di perline
  g.lineWidth=5;g.strokeStyle=dark;g.beginPath();g.arc(cx,cy,42,0,7);g.stroke();g.lineWidth=2;g.strokeStyle='rgba(255,220,200,.35)';g.beginPath();g.arc(cx-1,cy-1.5,44.5,Math.PI*.9,Math.PI*1.7);g.stroke();
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2;g.fillStyle=dark;g.beginPath();g.arc(cx+Math.cos(a)*35,cy+Math.sin(a)*35,2.4,0,7);g.fill();g.fillStyle='rgba(255,215,195,.3)';g.beginPath();g.arc(cx+Math.cos(a)*35-.8,cy+Math.sin(a)*35-.8,1.1,0,7);g.fill();}
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;g.save();g.translate(cx,cy);g.rotate(a);g.fillStyle=dark;g.beginPath();g.ellipse(0,-16,5,12,0,0,7);g.fill();g.strokeStyle='rgba(255,215,195,.28)';g.lineWidth=1.2;g.beginPath();g.ellipse(-1,-17,4,10,0,Math.PI*.8,Math.PI*1.6);g.stroke();g.restore();}
  g.fillStyle=dark;g.beginPath();g.arc(cx,cy,6,0,7);g.fill();g.fillStyle=wax[0];g.beginPath();g.arc(cx-1,cy-1,3,0,7);g.fill();
  return c.toDataURL();};
 return {parch,red:seal(['#d45a3c','#a8281a','#6e140c'],'rgba(70,8,4,.55)'),brown:seal(['#b07a4a','#7a4a24','#4a2a12'],'rgba(40,20,6,.55)')};})();
document.documentElement.style.setProperty('--parch',`url(${UIART.parch})`);
function sealPanel(){const h=panel.querySelector('h2');const t=h?h.textContent.trim():'';panel.classList.add('parch');panel.classList.toggle('sealed',PUZ.has(t)||t==='Diario dello scriba');
 if(panel.classList.contains('sealed')&&!panel.querySelector('.seal')){const d=document.createElement('div');d.className='seal';d.style.backgroundImage=`url(${t==='Diario dello scriba'?UIART.brown:UIART.red})`;d.setAttribute('aria-hidden','true');panel.prepend(d);}}
/* icone disegnate per gli oggetti dell'inventario */
const ICONS={
 lettere:'<path d="M5 6h14v12H5z" fill="#efe2c4"/><path d="M5 6c-2 0-2 3 0 3M19 15c2 0 2 3 0 3" fill="none" stroke="#8a6a3a" stroke-width="1.4"/><path d="M8 10h8M8 12.5h8M8 15h5" stroke="#6a5436" stroke-width="1"/><circle cx="16.5" cy="16.5" r="2.6" fill="#b02a1a" stroke="#6e140c"/>',
 chiave:'<circle cx="7.5" cy="12" r="3.6" fill="none" stroke="#d0a650" stroke-width="2"/><path d="M11 12h9M17 12v3M19.5 12v2.4" stroke="#d0a650" stroke-width="2" stroke-linecap="round"/>',
 coppa:'<path d="M6 5h12c0 5-2.6 8-6 8s-6-3-6-8z" fill="#d6aa48" stroke="#8a6420"/><path d="M12 13v4M8.5 19h7" stroke="#d6aa48" stroke-width="2" stroke-linecap="round"/><path d="M7.3 7h9.4c-.3 2.4-2 4-4.7 4s-4.4-1.6-4.7-4z" fill="#7a1a2a"/>',
 legname:'<rect x="3" y="12" width="18" height="4.5" rx="2.2" fill="#9a6a3c" stroke="#5a3a1e"/><rect x="5" y="7" width="15" height="4.5" rx="2.2" fill="#b07a46" stroke="#5a3a1e"/><circle cx="20" cy="9.2" r="1.6" fill="#e0b880"/><circle cx="21" cy="14.2" r="1.6" fill="#e0b880"/>',
 mappa:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="#e8d6aa" stroke="#8a6a3a"/><path d="M9 4v14M15 6v14" stroke="#b09a70"/><path d="M5 14c3-1 4-5 7-4s4 3 7 1" fill="none" stroke="#b02a1a" stroke-width="1.4" stroke-dasharray="2 1.5"/>',
 misure:'<path d="M3 17L17 3l4 4L7 21z" fill="#d8b878" stroke="#6a4a20"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2M16 4l1.5 1.5" stroke="#6a4a20" stroke-width="1.2"/>',
 sbarre:'<path d="M5 4v16M10 4v16M15 4v16M20 4v16" stroke="#8c8c90" stroke-width="2.2" stroke-linecap="round"/><path d="M3 8h19M3 16h19" stroke="#5a5a60" stroke-width="2" stroke-linecap="round"/>',
 serrature:'<rect x="4.5" y="10" width="15" height="11" rx="2" fill="#a6743a" stroke="#5a3a1a"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="#7a7a80" stroke-width="2.2"/><circle cx="12" cy="14.5" r="1.6" fill="#2a1a0a"/><path d="M12 15.5v3" stroke="#2a1a0a" stroke-width="1.6"/>',
 spada:'<path d="M18.5 3.5L9 13l2 2 9.5-9.5.5-2.5z" fill="#c8ccd2" stroke="#5a5e66"/><path d="M6 13.5l4.5 4.5M8.2 15.8l-4 4" stroke="#7a4a22" stroke-width="2.4" stroke-linecap="round"/><circle cx="4" cy="20" r="1.3" fill="#d0a650"/>'};
function invIcon(n){const l=n.toLowerCase();const k=l.startsWith('lettere')?'lettere':l.startsWith('chiave')?'chiave':l.startsWith('coppa')?'coppa':l.startsWith('legname')?'legname':l.startsWith('mappa')?'mappa':l.startsWith('misure')?'misure':l.startsWith('sbarre')?'sbarre':l.startsWith('serrature')?'serrature':l.startsWith('spada')?'spada':null;
 return k?`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`:'';}
function closePanel(){if(PV&&!$('#plIntro').offsetParent){PV.dispose();PV=null;}SPEAK=null;ov.style.display='none';ov.style.zIndex='';S.ui=false;hush();}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',3800);}
function renderLine(l){if(l.tnm)return `<p class="who">${esc(l.who)}</p>${tnmBox(l.tnm,l.t)}`;return `<p class="who">${esc(l.who||'Narratore')}</p><p class="line">${esc(l.t)}</p>${l.ref?`<p class="ref">${esc(l.ref)}</p>`:''}`;}
function say(lines,done){let i=0;const step=()=>{if(i>=lines.length){closePanel();done&&done();return;}const l=lines[i++];SPEAK=l.who||null;openPanel(renderLine(l)+`<div class="row"><button id="nx">${i<lines.length?'Avanti':'Continua'}</button></div>`);speak(l);$('#nx').onclick=step;};step();}
function choose(intro,opts){setTimeout(()=>speak(intro),0);openPanel(`${intro?renderLine(intro):''}<div class="row" style="flex-direction:column;align-items:stretch">${opts.map((o,i)=>`<button class="${i?'sec':'sec'}" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>`);panel.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{closePanel();opts[+b.dataset.i].fn();});}
function card(title,lines,done){openPanel(`<h2>${esc(title)}</h2>${lines.map(l=>`<p class="line" style="font-size:17px;margin:8px 0">${esc(l.t)}</p>${l.ref?`<p class="ref" style="margin-top:0">${esc(l.ref)}</p>`:''}`).join('')}<div class="row"><button id="nx">Continua</button></div>`);speak({who:'Narratore',t:title+'. '+lines.map(l=>l.t).join(' ')});$('#nx').onclick=()=>{closePanel();done&&done();};}
function setObj(k){S.obj=k;S.hl=0;$('#obj').textContent=OBJ[k]?OBJ[k].t:k;}
function addInv(n){if(!S.inv.includes(n))S.inv.push(n);$('#inv').innerHTML=S.inv.map(i=>`<span${/^Lettere/.test(i)?' class="use" data-use="lettere" title="Leggi le lettere (L)"':''}>${invIcon(i)}${esc(i)}</span>`).join('');}
function diary(){const o=OBJ[S.obj];const hs=o?o.h.slice(0,S.hl):[];openPanel(`<h2>Diario dello scriba</h2><p class="who">Obiettivo</p><p class="line" style="font-size:17px">${esc(o?o.t:'')}</p>${hs.map((h,i)=>`<p class="who" style="margin-top:12px">Aiuto ${i+1}</p><p style="margin:0">${esc(h)}</p>`).join('')}${srcBlock(S.obj)}<p class="who" style="margin-top:14px">Oggetti</p><p style="margin:0">${S.inv.length?esc(S.inv.join(' · ')):'Nessuno'}</p><div class="row"><button id="hint" ${!o||S.hl>=3?'disabled':''}>Mostra un aiuto (${o?3-S.hl:0} rimasti)</button><button class="sec" id="brief">Introduzione dell'atto</button><button class="sec" id="fonti">Fonti e pubblicazioni</button><button class="sec" id="cl">Chiudi</button></div>`);$('#cl').onclick=closePanel;$('#fonti').onclick=fontiPanel;$('#brief').onclick=()=>briefing(curKey(),null);$('#hint').onclick=()=>{S.hl++;diary();};}
/* ---------- piantina dell'atto in corso: disegnata dai muri, pavimenti, persone e punti della zona ---------- */
function planSVG(){const npcCols=new Set(NPCS.map(n=>n.g.userData.col).filter(Boolean));const W=cols.filter(c=>!npcCols.has(c)&&(c.x1-c.x0)*(c.z1-c.z0)<4000);
 const FL=(typeof FLOORS!=='undefined'?FLOORS:[]);
 const pts=[...inter.map(o=>[o.x,o.z]),...labels.filter(l=>!l.npc).map(l=>[l.x,l.z]),...FL.flatMap(([a,b,c,d])=>[[a,c],[b,d]]),[P.x,P.z]];
 let x0=Math.min(...pts.map(p=>p[0]))-6,x1=Math.max(...pts.map(p=>p[0]))+6,z0=Math.min(...pts.map(p=>p[1]))-6,z1=Math.max(...pts.map(p=>p[1]))+6;
 if(x1-x0<30){const m=(x0+x1)/2;x0=m-15;x1=m+15;}if(z1-z0<24){const m=(z0+z1)/2;z0=m-12;z1=m+12;}const VW=640,VH=Math.round(Math.min(640,Math.max(300,VW*(z1-z0)/(x1-x0))));
 const k=Math.min((VW-40)/(x1-x0),(VH-40)/(z1-z0)),ox=(VW-(x1-x0)*k)/2,oz=(VH-(z1-z0)*k)/2,X=x=>((x-x0)*k+ox).toFixed(1),Z=z=>((z-z0)*k+oz).toFixed(1),f=v=>(v*k).toFixed(1);
 const fl=FL.map(([a,b,c,d,t])=>`<rect x="${X(a)}" y="${Z(c)}" width="${f(b-a)}" height="${f(d-c)}" class="pf ${t==='pavement'?'pav':''}"/>`).join('');
 const inB=c=>c.x1>x0&&c.x0<x1&&c.z1>z0&&c.z0<z1;
 const wl=W.filter(inB).map(c=>(c.x1-c.x0)*(c.z1-c.z0)<1.6?`<circle cx="${X((c.x0+c.x1)/2)}" cy="${Z((c.z0+c.z1)/2)}" r="2.2" class="pt"/>`:`<rect x="${X(c.x0)}" y="${Z(c.z0)}" width="${f(Math.max(.25,c.x1-c.x0))}" height="${f(Math.max(.25,c.z1-c.z0))}" class="pw"/>`).join('');
 /* scritte senza sovrapposizioni: si tiene la prima, si salta chi la coprirebbe */
 const boxes=[],free=(x,y,t,fs)=>{const w=t.length*fs*.52+6,h=fs+4,b=[x-w/2,y-h,x+w/2,y+2];if(b[0]<4||b[2]>VW-4||b[1]<4)return false;if(boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]))return false;boxes.push(b);return true;};
 const tg=MODE==='facile'?guideTarget():null;const seen=new Set();const lab=labels.filter(l=>!l.npc&&!seen.has(l.el.textContent)&&seen.add(l.el.textContent))
const lab2=lab.filter(l=>free(+X(l.x),+Z(l.z),l.el.textContent,12)).map(l=>`<text x="${X(l.x)}" y="${Z(l.z)}" class="pl">${esc(l.el.textContent)}</text>`).join('');;
 const pnt=inter.filter(o=>!o.name.startsWith('Parla con ')).map(o=>`<circle cx="${X(o.x)}" cy="${Z(o.z)}" r="4.5" class="pi"><title>${esc(o.name)}</title></circle>`).join('');
 const ppl=NPCS.map(n=>{const it=inter.find(o=>o.name.startsWith('Parla con ')&&Math.abs(o.x-n.x)<.1&&Math.abs(o.z-n.z)<.1);const nm=it?it.name.slice(10):'',ty=+Z(n.z)-8;return `<circle cx="${X(n.x)}" cy="${Z(n.z)}" r="${it?5:3.5}" class="${it?'pp':'pp dim'}"><title>${esc(nm)}</title></circle>`+(it&&free(+X(n.x),ty,nm,10)?`<text x="${X(n.x)}" y="${ty.toFixed(1)}" class="pn">${esc(nm)}</text>`:'');}).join('');
 const a=P.yaw,dx=-Math.sin(a),dz=-Math.cos(a),px=+X(P.x),pz=+Z(P.z),s=11;
 const me=`<g class="me"><circle cx="${px}" cy="${pz}" r="13" class="mehalo"/><path d="M${(px+dx*s).toFixed(1)} ${(pz+dz*s).toFixed(1)} L${(px-dx*s*.6-dz*s*.55).toFixed(1)} ${(pz-dz*s*.6+dx*s*.55).toFixed(1)} L${(px-dx*s*.25).toFixed(1)} ${(pz-dz*s*.25).toFixed(1)} L${(px-dx*s*.6+dz*s*.55).toFixed(1)} ${(pz-dz*s*.6-dx*s*.55).toFixed(1)} Z"/></g>`;
 const goal=tg?`<g class="goal"><circle cx="${X(tg.x)}" cy="${Z(tg.z)}" r="10"/><text x="${X(tg.x)}" y="${(+Z(tg.z)+22).toFixed(1)}">${esc(tg.l)}</text></g>`:'';
 const sc=Math.pow(10,Math.floor(Math.log10(30/k*4)))||10,bar=[5,10,20,50].find(v=>v*k>60)||sc;
 return `<svg class="plan" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Piantina della zona"><rect width="${VW}" height="${VH}" class="pbg" rx="10"/>${fl}${wl}${pnt}${ppl}${lab2}${goal}${me}
  <g class="pnorth" transform="translate(${VW-30},34)"><path d="M0 -16 L7 6 L0 1 L-7 6 Z"/><text y="22">N</text></g>
  <g class="pscale" transform="translate(20,${VH-16})"><line x1="0" x2="${(bar*k).toFixed(1)}"/><text x="${(bar*k/2).toFixed(1)}" y="-5">${bar} m</text></g></svg>`;}
/* ===== il plastico di Gerusalemme (tools/plastico, Blender): la città ai giorni di Neemia come un modellino in gesso dipinto.
   Serve per la piantina (si gira trascinando, le porte hanno il nome) e per l'introduzione di ogni atto a Gerusalemme:
   la camera vola sul plastico e una linea luminosa segna il tratto di mura dove si svolge l'atto */
let PLA=null,PV=null;
function plasticoLoad(){return PLA||(PLA=Promise.all([new Promise((ok,err)=>CHL.load(`assets/plastico/plastico${HD?'_hd':''}.glb`,ok,undefined,err)),fetch('assets/plastico/plastico.json').then(r=>r.json())]).then(([g,j])=>{g.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;}});return {g:g.scene,j};}));}
let PLX=null;/* introduzione: il plastico si disegna con il renderer del gioco (nessun contesto WebGL in più) */
function plasticoView(cv,lbl,key,opt={}){let alive=true,raf=0;const shared=!!opt.shared;const r=shared?R:new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:false});if(!shared){r.setPixelRatio(Math.min(devicePixelRatio,HD?2:1.5));r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.shadowMap.enabled=Q!=='bassa';r.shadowMap.type=THREE.PCFSoftShadowMap;}
 const sc=new THREE.Scene();sc.background=new THREE.Color('#1c1712');sc.fog=new THREE.Fog('#1c1712',14,26);const cm=new THREE.PerspectiveCamera(40,1,.05,60);
 sc.add(new THREE.HemisphereLight('#fff3e0','#2a1e14',1.15));const L=new THREE.DirectionalLight('#ffe2bc',3.2);L.position.set(-4,9,2.5);L.castShadow=true;L.shadow.mapSize.set(2048,2048);Object.assign(L.shadow.camera,{left:-6,right:6,top:7,bottom:-7,near:1,far:25});L.shadow.bias=-.0004;sc.add(L);
 const fill=new THREE.PointLight('#ffd7a0',6,14,1.6);fill.position.set(3,4,6);sc.add(fill);/* le lampade sul tavolo del plastico */
 let pins=[],line=null,mark=null,t0=performance.now(),tgt=new THREE.Vector3(0,1.2,1),yaw=.35,pit=.62,dist=9.5;const tr=opt.track||null;
 plasticoLoad().then(({g,j})=>{if(!alive)return;sc.add(g.clone());const z=j.zones[key];
  if(z&&z.line.length>1){const pts=z.line.map(p=>new THREE.Vector3(p[0],p[1],p[2]));const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,false,'catmullrom',.05),pts.length*16,.045,6,false);
   line=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:'#ffcf6a',transparent:true,opacity:.9,depthTest:false,fog:false,toneMapped:false}));line.renderOrder=5;sc.add(line);}
  if(z){mark=new THREE.Mesh(new THREE.ConeGeometry(.1,.3,12),new THREE.MeshBasicMaterial({color:'#ffe9a8',depthTest:false,fog:false,toneMapped:false}));mark.rotation.x=Math.PI;mark.renderOrder=6;mark.position.set(z.at[0],z.at[1]+.25,z.at[2]);sc.add(mark);tgt.set(z.at[0]*.7,1.4,z.at[2]*.7+.4);yaw={C:-.45,D:Math.PI-.35,D2:Math.PI+.5,E:1.25}[key]??yaw;dist=7.5;}
  const few=opt.few||innerWidth<700,KEEP=new Set(['Tempio','Fonte della Grossa Serpe','Piscina del Re','Valle del Chidron','Città di Davide']);pins=j.pins.filter(p=>p.k==='porta'||KEEP.has(p.n)||(!few&&p.k==='torre')||(key==='D'&&p.k==='torre')).map(p=>{const e=document.createElement('span');e.className='plpin '+p.k;e.textContent=p.n;if(p.ref)e.title=p.ref;lbl.appendChild(e);return {e,v:new THREE.Vector3(...p.p)};});
  if(opt.onReady)opt.onReady(j);});
 /* trascinando si gira il plastico; rotella o due dita per avvicinarsi */
 let drag=null;const pd=e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);},pm=e=>{if(!drag||tr)return;yaw-=(e.clientX-drag.x)*.006;pit=THREE.MathUtils.clamp(pit+(e.clientY-drag.y)*.004,.22,1.35);drag={x:e.clientX,y:e.clientY};},pu=()=>drag=null;
 const wh=e=>{if(tr)return;e.preventDefault();dist=THREE.MathUtils.clamp(dist*(1+Math.sign(e.deltaY)*.1),4,14);};
 if(!tr){cv.addEventListener('pointerdown',pd);cv.addEventListener('pointermove',pm);addEventListener('pointerup',pu);cv.addEventListener('wheel',wh,{passive:false});}
 const v=new THREE.Vector3(),q=new THREE.Quaternion();
 const loop=()=>{if(!alive)return;if(!shared)raf=requestAnimationFrame(loop);const w=shared?innerWidth:cv.clientWidth,h=shared?innerHeight:cv.clientHeight;if(shared){if(Math.abs(cm.aspect-w/h)>1e-3){cm.aspect=w/h;cm.updateProjectionMatrix();}}else if(cv.width!==Math.round(w*r.getPixelRatio())||cv.height!==Math.round(h*r.getPixelRatio())){r.setSize(w,h,false);cm.aspect=w/h;cm.updateProjectionMatrix();}
  const t=(performance.now()-t0)/1000;
  if(tr){const fov=trackPose(tr,Math.min(t,(tr.f.length-1)/tr.fps),cm.position,cm.quaternion);if(fov&&Math.abs(cm.fov-fov)>.01){cm.fov=fov;cm.updateProjectionMatrix();}}
  else{cm.position.set(tgt.x+Math.sin(yaw)*Math.cos(pit)*dist,tgt.y+Math.sin(pit)*dist,tgt.z+Math.cos(yaw)*Math.cos(pit)*dist);cm.lookAt(tgt);}
  if(line)line.material.opacity=.55+.35*Math.sin(t*3);if(mark){mark.position.y+=Math.sin(t*3)*.002;}
  r.render(sc,cm);for(const p of pins){v.copy(p.v).project(cm);const vis=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;p.e.style.display=vis?'':'none';if(vis)p.e.style.transform=`translate(${(v.x+1)/2*w}px,${(1-v.y)/2*h}px)`;}};if(shared)PLX=loop;else loop();
 return {sc,cm,dispose:()=>{alive=false;cancelAnimationFrame(raf);if(shared&&PLX===loop)PLX=null;removeEventListener('pointerup',pu);lbl.innerHTML='';sc.traverse(o=>{if(o.isMesh&&o.geometry&&(o===line||o===mark))o.geometry.dispose();});if(!shared)r.dispose();}};}
/* introduzione: volo sul plastico prima di entrare nell'atto (solo la prima volta). Si salta toccando o con un tasto */
const PLINTRO=new Set(['C','D','E','D2']);
function plasticoIntro(key,done){const el=$('#plIntro');let fin=false;const end=()=>{if(fin)return;fin=true;removeEventListener('keydown',end,true);el.removeEventListener('pointerdown',end);fade(1,450,()=>{if(PV){PV.dispose();PV=null;}el.style.display='none';document.body.classList.remove('cine');done();});};
 const to=setTimeout(()=>{if(!PV)end();},10000);/* se il plastico non arriva, si va avanti */
 plasticoLoad().then(({j})=>{clearTimeout(to);if(fin)return;const tr=j.cams[key];el.style.display='block';PV=plasticoView(null,$('#plLb'),key,{track:tr,few:true,shared:true});
  $('#cineT').textContent='Gerusalemme';$('#cineS').textContent=j.zones[key]?j.zones[key].t:'';document.body.classList.add('cine');fade(0,700);
  addEventListener('keydown',end,true);el.addEventListener('pointerdown',end);setTimeout(end,(tr.f.length/tr.fps)*1000+400);}).catch(()=>{clearTimeout(to);end();});}
function mapPanel(){const z=[['A','Fortezza di Susa (Atto I)'],['C','Mura sud (Atto II)'],['D','Cantiere nord (Atto III)'],['E','Residenza e tempio (Atto IV)']];const key=curKey();
 openPanel(`<p class="who">Piantina</p><h2>${esc(ACTS[key]||'')}</h2><div class="plwrap"><canvas id="plMap"></canvas><div class="pllbl" id="plMapL"></div><p class="plcap">${S.zone==='A'?'Gerusalemme: la città che Neemia ricostruirà. Ora sei a Susa, in Persia.':'Il plastico di Gerusalemme · la linea luminosa segna dove sei. Trascina per girarlo.'}</p></div>${planSVG()}
  <p class="plegend"><span class="lg me"></span>Tu <span class="lg pp"></span>Persone con cui parlare <span class="lg pi"></span>Punti da esaminare <span class="lg pw"></span>Muri ed edifici${MODE==='facile'?' <span class="lg goal"></span>Meta successiva':''}</p>
  <details class="srcbox"><summary>Vai in un'altra zona</summary><p class="small">Le zone già visitate restano raggiungibili per ritrovare indizi. Susa resta fuori dopo la partenza.</p>${z.map(([id,n])=>`<div class="row" style="margin-top:6px"><button class="sec" data-z="${id}" ${S.visited[id]&&id!==S.zone&&id!=='A'?'':'disabled'}>${esc(n)}${id===S.zone?' · sei qui':''}</button></div>`).join('')}</details>
  <div class="row"><button id="cl">Chiudi</button></div>`);PV&&PV.dispose();PV=plasticoView($('#plMap'),$('#plMapL'),S.zone==='D'&&S.f.act4?'D2':S.zone);$('#cl').onclick=closePanel;panel.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{closePanel();loadZone(b.dataset.z);});}
$('#bDiary').onclick=()=>{if(!S.ui)diary();};$('#bMap').onclick=()=>{if(!S.ui)mapPanel();};

/* ---------- 3D ---------- */
const canvas=$('#c');const R=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(70,1,.1,1200);cam.rotation.order='YXZ';
/* luci persistenti: sole (o luna), cielo, lanterna */
const sun=new THREE.DirectionalLight(0xfff1da,3);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);const sc=sun.shadow.camera;sc.left=-42;sc.right=42;sc.top=42;sc.bottom=-42;sc.near=1;sc.far=240;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
const hemi=new THREE.HemisphereLight(0xcfe3ff,0x8a6a44,.35);scene.add(hemi);
const lantern=new THREE.PointLight(0xffa64a,16,16,2);lantern.castShadow=true;lantern.shadow.radius=4;lantern.shadow.mapSize.set(512,512);lantern.shadow.bias=-.0006;lantern.shadow.normalBias=.03;lantern.visible=false;scene.add(lantern);
const skyMesh=new Sky();skyMesh.scale.setScalar(900);scene.add(skyMesh);const skyEnv=new Sky();skyEnv.scale.setScalar(80);const envScene=new THREE.Scene();envScene.add(skyEnv);
const pmrem=new THREE.PMREMGenerator(R);let envRT=null;const sunDir=new THREE.Vector3(0,1,0);
/* cielo notturno: stelle di grandezze e colori diversi, la Via Lattea, la luna con il suo alone */
const STAR_T={value:0};
const nightDome=(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(800,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{hz:{value:new THREE.Color('#0a1020')},md:{value:new THREE.Vector3(0,1,0)}},
 vertexShader:'varying vec3 vd;void main(){vd=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 hz,md;varying vec3 vd;void main(){float y=max(vd.y,0.);vec3 zen=vec3(.0012,.0022,.0065);vec3 c=mix(hz*1.25,zen,pow(y,.45));float mg=max(dot(vd,md),0.);c+=vec3(.03,.038,.06)*pow(mg,8.)+vec3(.012,.015,.025)*pow(mg,2.);if(vd.y<0.)c=hz;gl_FragColor=vec4(c,1.);}'}));
 m.renderOrder=-5;m.frustumCulled=false;m.visible=false;scene.add(m);return m;})();
const stars=(()=>{const g=new THREE.BufferGeometry(),p=[],sz=[],cl=[],ph=[];const n=new THREE.Vector3(.35,.55,.76).normalize(),v=new THREE.Vector3();let i=0;
 while(i<7000){v.set(Math.random()*2-1,Math.random()*2-1,Math.random()*2-1);if(v.lengthSq()>1||v.lengthSq()<.01)continue;v.normalize();
  if(i<2600){const k=(Math.random()+Math.random()+Math.random()-1.5)*.16;v.addScaledVector(n,-v.dot(n)+k).normalize();}if(v.y<.02)continue;
  p.push(v.x*700,v.y*700,v.z*700);const m=Math.random();sz.push(i<2600?.7+m**4*1.6:.8+m**7*3.4);const t=Math.random();cl.push(t<.2?.8:1,t<.2?.86:t>.85?.9:.97,t<.2?1:t>.85?.78:.95);ph.push(Math.random()*40);i++;}
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('sz',new THREE.Float32BufferAttribute(sz,1));g.setAttribute('cl',new THREE.Float32BufferAttribute(cl,3));g.setAttribute('ph',new THREE.Float32BufferAttribute(ph,1));
 const st=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:STAR_T},
  vertexShader:'attribute float sz,ph;attribute vec3 cl;uniform float t;varying vec3 vc;varying float va;void main(){vc=cl;float h=clamp(position.y/700.,0.,1.);va=(.55+.45*sin(t*(1.3+fract(ph)*2.)+ph))*smoothstep(0.,.18,h)*min(1.,sz*.75);gl_PointSize=sz*1.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 vc;varying float va;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,d)*va;gl_FragColor=vec4(vc*1.4*a,a);}'}));
 st.renderOrder=-3;st.frustumCulled=false;st.visible=false;scene.add(st);return st;})();
function moonTex(){const [c,g]=cv(256,256);const r=rng(77);const gr=g.createRadialGradient(118,112,10,128,128,118);gr.addColorStop(0,'#fbf8ee');gr.addColorStop(.8,'#e8e4d6');gr.addColorStop(1,'#b8b4a8');
 g.fillStyle=gr;g.beginPath();g.arc(128,128,118,0,7);g.fill();g.save();g.beginPath();g.arc(128,128,118,0,7);g.clip();
 for(const [x,y,rr] of [[100,90,38],[150,80,26],[160,130,30],[90,150,24],[130,170,20],[70,110,18]]){g.fillStyle='rgba(120,118,112,.38)';g.beginPath();g.ellipse(x,y,rr,rr*.8,r()*3,0,7);g.fill();}
 for(let k=0;k<70;k++){const x=20+r()*216,y=20+r()*216,rr=1+r()**3*9;g.fillStyle='rgba(90,88,84,.3)';g.beginPath();g.arc(x,y,rr,0,7);g.fill();g.fillStyle='rgba(255,255,250,.25)';g.beginPath();g.arc(x-rr*.25,y-rr*.25,rr*.6,0,7);g.fill();}
 g.restore();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const moon=(()=>{const gg=new THREE.Group();const m=new THREE.Sprite(new THREE.SpriteMaterial({map:moonTex(),fog:false,toneMapped:false,depthWrite:false,color:new THREE.Color(1.05,1.05,1.02)}));m.scale.setScalar(22);m.renderOrder=-1;
 const [c,g]=cv(128,128);const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(190,205,240,.55)');gr.addColorStop(.2,'rgba(150,170,220,.22)');gr.addColorStop(1,'rgba(120,140,200,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
 const h=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),fog:false,toneMapped:false,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending}));h.scale.setScalar(170);h.renderOrder=-2;gg.add(h,m);gg.visible=false;scene.add(gg);return gg;})();
/* post-produzione */
const composer=new EffectComposer(R);composer.addPass(new RenderPass(scene,cam));
const gtao=new GTAOPass(scene,cam,innerWidth,innerHeight);gtao.blendIntensity=.85;gtao.updateGtaoMaterial({radius:.6,distanceExponent:1.5,thickness:1.2,scale:1});composer.addPass(gtao);
/* raggi di luce: sfocatura radiale delle zone più luminose verso la sorgente (sole o finestre);
   si vedono come fasci nella polvere del cantiere e nelle sale di Susa */
const godrays=new ShaderPass({uniforms:{tDiffuse:{value:null},sun:{value:new THREE.Vector2(.5,.5)},str:{value:0},thr:{value:.9},ch:{value:new THREE.Vector2(.45,.8)}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform sampler2D tDiffuse;uniform vec2 sun,ch;uniform float str,thr;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'+
 'void main(){vec4 b=texture2D(tDiffuse,vUv);if(str<.001){gl_FragColor=b;return;}vec2 d=(vUv-sun)*(.6/32.);vec2 uv=vUv-d*h(vUv*773.);float w=1.;vec3 acc=vec3(0.);'+
 'for(int i=0;i<32;i++){uv-=d;vec3 c=texture2D(tDiffuse,clamp(uv,0.,1.)).rgb;acc+=max(c-vec3(thr),vec3(0.))*w*smoothstep(ch.x,ch.y,c.b/max(c.r,.001));w*=.94;}gl_FragColor=vec4(b.rgb+acc*str*.06,b.a);}'});
composer.addPass(godrays);
/* calore che fa tremolare l'aria: lieve distorsione animata vicino alla linea dell'orizzonte, solo a mezzogiorno */
const heat=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0},str:{value:0},hy:{value:.5}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform sampler2D tDiffuse;uniform float t,str,hy;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'+
 'void main(){if(str<.001){gl_FragColor=texture2D(tDiffuse,vUv);return;}float d=vUv.y-hy;float m=exp(-d*d/.0035)+smoothstep(0.,-.3,d)*.25*smoothstep(-.45,-.1,d);vec2 q=vec2(vUv.x*55.,vUv.y*170.-t*2.2);'+
 'vec2 o=vec2(n(q)-.5,n(q+17.3)-.5)*vec2(.0032,.0018)*m*str;gl_FragColor=texture2D(tDiffuse,vUv+o);}'});
composer.insertPass(heat,composer.passes.indexOf(godrays));const _hv=new THREE.Vector3();
function heatTick(){const on=SKYMODE==='noon'&&Q!=='bassa'&&!S.ui;heat.uniforms.str.value+=((on?1:0)-heat.uniforms.str.value)*.05;heat.enabled=heat.uniforms.str.value>.01;if(!heat.enabled)return;
 heat.uniforms.t.value=performance.now()/1000;cam.getWorldDirection(_hv);_hv.y=0;_hv.normalize();_hv.multiplyScalar(800).add(cam.position);_hv.project(cam);heat.uniforms.hy.value=THREE.MathUtils.clamp(_hv.y*.5+.5,-1,2);}
const GR={day:.55,sunset:1.1,interior:1.6,night:0,dawn:1.25,noon:.3};let RAYSRC=null;const _gv=new THREE.Vector3(),_gf=new THREE.Vector3();
function godTick(){let s=GR[SKYMODE]||0;if(DUSK)s=GR.sunset;if(!s||!godrays.enabled){godrays.uniforms.str.value=0;return;}const src=RAYSRC||sunDir;
 _gv.copy(cam.position).addScaledVector(src,500).project(cam);cam.getWorldDirection(_gf);const f=_gf.dot(src);
 godrays.uniforms.sun.value.set(_gv.x*.5+.5,_gv.y*.5+.5);const sn=SKYMODE==="sunset"||!!DUSK;godrays.uniforms.ch.value.set(sn?.12:.45,sn?.4:.8);godrays.uniforms.str.value=s*THREE.MathUtils.smoothstep(f,-.1,.45);}
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.35,.5,.95);composer.addPass(bloom);
composer.addPass(new OutputPass());const smaa=new SMAAPass(innerWidth,innerHeight);composer.addPass(smaa);
/* due versioni: «telefono» (modelli leggeri) e «pc» (modelli ad alta risoluzione in assets/*_hd). Si sceglie con ?v=pc / ?v=telefono, dalla schermata iniziale o dalle Opzioni */
let BAKE_ON=true;try{BAKE_ON=localStorage.getItem('neemiaBake')!=='0'}catch(e){}
let VER=(()=>{let v=new URLSearchParams(location.search).get('v');if(v==='pc'||v==='telefono'){try{localStorage.setItem('neemiaVer',v)}catch(e){}return v;}try{v=localStorage.getItem('neemiaVer')}catch(e){}return v==='pc'||v==='telefono'?v:(TOUCH?'telefono':'pc');})();
let HD=VER==='pc';
let Q=HD?'alta':'media';try{Q=localStorage.getItem('neemiaQ')||Q}catch(e){}
function resize(){R.setSize(innerWidth,innerHeight,false);composer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();}
function applyQ(){SND.setHQ&&SND.setHQ(Q==='alta');const pr=Q==='bassa'?1:Math.min(devicePixelRatio,Q==='alta'?1.5:1.2);R.setPixelRatio(pr);composer.setPixelRatio(pr);gtao.enabled=Q==='alta';bloom.enabled=Q!=='bassa';smaa.enabled=Q!=='bassa';
 const sh=Q!=='bassa';if(R.shadowMap.enabled!==sh){R.shadowMap.enabled=sh;scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true);});}
 sun.shadow.radius=(Q==='alta'?3.5:2.2)*(sun.userData.shk||1);godrays.enabled=Q!=='bassa';
 const ms=Q==='alta'?4096:2048;if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 resize();$('#bQ').textContent='Grafica: '+Q;try{localStorage.setItem('neemiaQ',Q)}catch(e){}}
$('#bQ').onclick=()=>{Q={alta:'media',media:'bassa',bassa:'alta'}[Q];applyQ();};
{const b=document.getElementById('bBake');if(b){b.textContent='Luce cotta: '+(BAKE_ON?'sì':'no');b.onclick=()=>{try{localStorage.setItem('neemiaBake',BAKE_ON?'0':'1')}catch(e){}location.reload();};}}
function verLabel(){const b=document.getElementById('bVer');if(b)b.textContent='Versione: '+(HD?'PC (alta risoluzione)':'telefono (leggera)');document.querySelectorAll('.ver').forEach(x=>x.setAttribute('aria-checked',String(x.dataset.ver===VER)));}
function setVer(v,reload){VER=v;HD=v==='pc';try{localStorage.setItem('neemiaVer',v);localStorage.removeItem('neemiaQ');}catch(e){}Q=HD?'alta':'media';applyQ();verLabel();if(reload){const u=new URL(location.href);u.searchParams.set('v',v);location.href=u.href;}}
document.querySelectorAll('.ver').forEach(b=>b.onclick=()=>setVer(b.dataset.ver,false));
{const b=document.getElementById('bVer');if(b)b.onclick=()=>setVer(HD?'telefono':'pc',true);}
verLabel();
addEventListener('resize',resize);applyQ();
const flick=[];
let world=new THREE.Group();scene.add(world);let cols=[],inter=[],triggers=[];
/* ===== Oggetti in mano (prima persona) =====
   lanterna: in mano di notte (Atto II); lettere del re: si tirano fuori e si leggono (tasto L o tocco sull'oggetto);
   spada: alla cintura, si vede guardando in basso (Ne 4:18). Forme degli oggetti: ricostruzione del gioco. */
const SKIN=()=>mStd('vmskin',{color:'#b5835c',roughness:.7}),SLEEVE=()=>mStd('vmsleeve',{color:'#6c5440',roughness:.95,map:clothTex()});
function vmHand(curl=.6,sln=.36){const g=new THREE.Group();const sl=new THREE.Mesh(new THREE.CylinderGeometry(.045,.062,sln,16),SLEEVE());sl.rotation.x=Math.PI/2;sl.position.z=.02+sln/2;g.add(sl);
 const wr=new THREE.Mesh(new THREE.CylinderGeometry(.03,.035,.07,8),SKIN());wr.rotation.x=Math.PI/2;wr.position.z=.03;g.add(wr);
 const pm=new THREE.Mesh(new THREE.BoxGeometry(.07,.028,.08),SKIN());pm.position.z=-.03;g.add(pm);
 for(let i=0;i<4;i++){const f=new THREE.Mesh(new THREE.CapsuleGeometry(.0105,.04,3,6),SKIN());f.position.set(-.026+i*.0175,-.005,-.085);f.rotation.x=Math.PI/2+curl;g.add(f);}
 const th=new THREE.Mesh(new THREE.CapsuleGeometry(.012,.035,3,6),SKIN());th.position.set(.042,.0,-.045);th.rotation.set(Math.PI/2,0,-.7);g.add(th);return g;}
function vmLantern(){const g=new THREE.Group(),B=mStd('vmbronze',{color:'#8a6a3a',metalness:.6,roughness:.45}),C=mStd('vmclay',{color:'#a8683c',roughness:.8});
 const base=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,.025,14),B);g.add(base);const top=new THREE.Mesh(new THREE.ConeGeometry(.075,.06,14),B);top.position.y=.17;g.add(top);
 for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.15,5),B);const a=i*Math.PI/2+.4;p.position.set(Math.cos(a)*.058,.085,Math.sin(a)*.058);g.add(p);}
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.025,.005,6,12),B);ring.position.y=.225;g.add(ring);
 const lamp=new THREE.Mesh(GEO.olb||(GEO.olb=new THREE.LatheGeometry([[0,0],[.045,0],[.07,.015],[.085,.04],[.09,.05],[.08,.045],[.06,.025],[0,.02]].map(p=>new THREE.Vector2(p[0],p[1])),16)),C);lamp.scale.setScalar(.55);lamp.position.y=.015;g.add(lamp);
 const fl=flameQ(.06,.1);fl.position.set(.03,.05,0);g.add(fl);const h=vmHand(.35,.3);h.position.set(.0,-.035,.035);h.rotation.set(.45,.4,0);g.add(h);g.scale.setScalar(1.3);
 g.traverse(o=>{o.castShadow=false;o.userData.noAO=true;});return {g,fl};}
function letterTex(){if(TX.vmlet)return TX.vmlet;const [c,g]=cv(512,256);g.fillStyle='#e9dcb8';g.fillRect(0,0,512,256);const r=rng(14);
 for(let k=0;k<900;k++){g.fillStyle=`rgba(${r()<.5?'140,105,60':'255,250,230'},${.05+r()*.06})`;g.fillRect(r()*512,r()*256,1+r()*3,1);}
 g.fillStyle='rgba(60,40,20,.85)';for(let y=34;y<220;y+=19){let x=40+r()*10;while(x<470-r()*40){const w=8+r()*26;g.fillRect(x,y,w,3+r()*1.5);if(r()<.3)g.fillRect(x+w*.3,y-5,2,5);x+=w+6+r()*6;}}
 const e=g.createLinearGradient(0,0,512,0);e.addColorStop(0,'rgba(120,80,30,.35)');e.addColorStop(.06,'rgba(0,0,0,0)');e.addColorStop(.94,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(120,80,30,.35)');g.fillStyle=e;g.fillRect(0,0,512,256);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return TX.vmlet=t;}
function vmScroll(){const g=new THREE.Group(),W=mWood();const sheet=new THREE.Mesh(new THREE.PlaneGeometry(.36,.18,12,1),new THREE.MeshStandardMaterial({map:letterTex(),roughness:.9,side:THREE.DoubleSide}));
 const p=sheet.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,-Math.pow(Math.abs(x)/.18,4)*.025);}sheet.geometry.computeVertexNormals();g.add(sheet);
 for(const sx of [-1,1]){const rl=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.2,10),new THREE.MeshStandardMaterial({map:letterTex(),roughness:.9}));rl.position.set(sx*.185,0,-.028);g.add(rl);
  const kn=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.24,6),W);kn.position.copy(rl.position);g.add(kn);}
 const seal=new THREE.Mesh(new THREE.CylinderGeometry(.018,.02,.006,14),mStd('vmseal',{color:'#9a2418',roughness:.5}));seal.rotation.x=Math.PI/2;seal.position.set(.12,-.06,.004);g.add(seal);
 const hl=vmHand(.9),hr=vmHand(.9);hl.position.set(-.19,-.07,.02);hl.rotation.set(.95,.35,-.25);hr.position.set(.19,-.07,.02);hr.rotation.set(.95,-.35,.25);g.add(hl,hr);
 g.traverse(o=>{o.castShadow=false;o.userData.noAO=true;});return g;}
function vmSword(){const g=new THREE.Group();const sh=new THREE.Mesh(new THREE.CylinderGeometry(.022,.03,.62,8),mStd('vmsheath',{color:'#4a3220',roughness:.7}));sh.scale.z=.45;sh.position.y=-.31;g.add(sh);
 const tip=new THREE.Mesh(new THREE.ConeGeometry(.026,.05,8),mStd('vmbronze',{}));tip.scale.z=.45;tip.rotation.x=Math.PI;tip.position.y=-.64;g.add(tip);
 const gd=new THREE.Mesh(new THREE.BoxGeometry(.11,.02,.035),mStd('vmbronze',{}));g.add(gd);const hi=new THREE.Mesh(new THREE.CylinderGeometry(.014,.016,.11,8),mStd('vmgrip',{color:'#3a2616',roughness:.8}));hi.position.y=.065;g.add(hi);
 const pm=new THREE.Mesh(new THREE.SphereGeometry(.022,10,8),mStd('vmbronze',{}));pm.position.y=.13;g.add(pm);
 const st=new THREE.Mesh(new THREE.BoxGeometry(.03,.09,.012),mStd('vmbelt',{color:'#5a3e26',roughness:.8}));st.position.set(.0,-.04,.02);g.add(st);
 g.traverse(o=>{o.castShadow=false;o.userData.noAO=true;});return g;}
let VM=null,VMI=null;
const VMS=new THREE.Scene();const vmHemi=new THREE.HemisphereLight(0xcfe3ff,0x8a6a44,.6),vmKey=new THREE.DirectionalLight(0xffffff,1.2),vmLamp=new THREE.PointLight(0xffa64a,0,.9,0),vmFill=new THREE.PointLight(0xffb070,0,1.6,0);VMS.add(vmHemi,vmKey,vmKey.target,vmLamp,vmFill);
function vmRender(){if(!VM||!(VMI.lant.visible||VMI.scroll.visible))return;VM.matrix.copy(cam.matrixWorld);VM.matrixWorldNeedsUpdate=true;
 const night=lantern.visible;vmHemi.color.copy(hemi.color);vmHemi.groundColor.copy(hemi.groundColor);vmHemi.intensity=night?.4:Math.max(.45,hemi.intensity*1.4);
 vmKey.color.copy(sun.color);vmKey.intensity=night?.12:Math.min(1.8,sun.intensity*.45);vmKey.position.copy(cam.position).addScaledVector(sunDir,10);vmKey.target.position.copy(cam.position);
 vmLamp.intensity=night?lantern.intensity*.14:0;VMI.flame.getWorldPosition(vmLamp.position);vmLamp.position.y+=.05;vmFill.intensity=night?lantern.intensity*.09:0;vmFill.position.copy(cam.position).add(_vf.set(.1,.05,0).applyQuaternion(cam.quaternion));
 const ac=R.autoClear;R.autoClear=false;R.clearDepth();R.render(VMS,cam);R.autoClear=ac;}
function vmInit(){VM=new THREE.Group();VM.matrixAutoUpdate=false;VMS.add(VM);return (()=>{const L=vmLantern(),sc=vmScroll(),sw=vmSword();VM.add(L.g,sc);L.g.visible=sc.visible=false;const belt=new THREE.Group();belt.add(sw);prop('spada_fodero',{parent:sw,y:-.66,h:.8,shadow:false,hide:sw.children.slice(),onload:g=>g.traverse(o=>{o.userData.noAO=true;})});sw.position.set(-.25,.97,-.16);sw.rotation.set(-.3,0,-.14);scene.add(belt);belt.visible=false;return {lant:L.g,flame:L.fl,scroll:sc,belt};})();}
let VMhold=null,VMk=0,VMbob=0,VMlast={x:0,z:0,yaw:0},VMsway=0,VMlow=0;const _vf=new THREE.Vector3();
function useItem(k){if(k==='lettere'){if(!S.inv.some(i=>/^Lettere/.test(i)))return;VMhold=VMhold==='lettere'?null:'lettere';if(VMhold&&!S.f.vmTip){S.f.vmTip=1;toast('Le lettere del re per i governatori e per Asaf, custode del parco (Ne 2:7-8). Premi L per riporle.');}}}
setTimeout(()=>document.getElementById('inv').addEventListener('click',e=>{const t=e.target.closest('[data-use]');if(t)useItem(t.dataset.use);}),0);
function vmTick(dt){if(!VMI)VMI=vmInit();const tt=performance.now()/1000;const mv=Math.hypot(P.x-VMlast.x,P.z-VMlast.z)/Math.max(dt,1e-3);let dy=P.yaw-VMlast.yaw;if(dy>Math.PI)dy-=Math.PI*2;if(dy<-Math.PI)dy+=Math.PI*2;VMlast={x:P.x,z:P.z,yaw:P.yaw};
 const run=Math.min(1,mv/3);VMbob+=dt*(4+mv*2.2);VMsway+=(THREE.MathUtils.clamp(-dy/Math.max(dt,1e-3)*.02,-.06,.06)-VMsway)*Math.min(1,dt*6);
 const bx=Math.sin(VMbob)*.012*run,by=-Math.abs(Math.cos(VMbob))*.014*run+Math.sin(tt*1.6)*.003;
 // davanti a un muro vicino la mano si abbassa, così l'oggetto non entra nella pietra
 const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);let near=false;for(const c of cols){if(segBox(P.x,P.z,P.x+fx*.75,P.z+fz*.75,c)){near=true;break;}}VMlow+=((near?1:0)-VMlow)*Math.min(1,dt*5);
 const hide=!!CINE||!S.started;const L=VMI.lant;L.visible=lantern.visible&&!hide;
 if(L.visible){L.position.set(.2+bx+VMsway,-.27+by-VMlow*.2,-.5+VMlow*.12);L.rotation.set(Math.sin(VMbob*.5)*.05*run-VMlow*.2,0,Math.sin(tt*1.3)*.035+VMsway*1.5+bx*2);}
 VMk+=((VMhold==='lettere'&&!hide&&!S.ui?1:0)-VMk)*Math.min(1,dt*7);const sc=VMI.scroll;sc.visible=VMk>.02;
 if(sc.visible){const e=VMk*VMk*(3-2*VMk);sc.position.set(-.04+bx*.5,-.36+e*.25+by*.6-VMlow*.1,-.42);sc.rotation.set(-.35+e*.0,0,(1-e)*.6);sc.scale.set(.25+.75*e,1,1);}
 if(L.visible&&sc.visible)L.position.x+=.05;
 const hasSw=S.inv.some(i=>/^Spada/.test(i))&&(S.zone==='D'||S.zone==='E');VMI.belt.visible=hasSw&&!hide;if(VMI.belt.visible){VMI.belt.position.set(P.x,0,P.z);VMI.belt.rotation.y=P.yaw;}}
/* ===== Suono nello spazio =====
   - acustica: sala grande del palazzo con eco lunga, stanze con riverbero breve, cortili con una piccola eco, aperto quasi asciutto;
   - occlusione: una sorgente dietro un muro si sente attutita (meno acuti e più piano);
   - le voci e i colpi di scalpello vengono da punti precisi (persone e muratori). */
function roomAt(x,z){const id=S.zone;
 if(id==='A'){if(x>-6&&x<10&&z>-12&&z<12)return 'sala';if(x>-20&&x<-6&&z>-12&&z<12)return 'stanza';if(x>10&&x<20&&z>-12&&z<0)return 'stanza';return 'cortile';}
 if(id==='E'){if(x>-32&&x<-16&&z>-16&&z<4)return 'stanza';if(x>0&&x<10&&z>8&&z<16)return 'stanza';if(x>-32&&x<-16&&z>4&&z<14)return 'cortile';return 'aperto';}
 if(id==='C')return 'notte';return 'aperto';}
let audT=0;const WALLC=()=>cols.filter(c=>Math.max(c.x1-c.x0,c.z1-c.z0)>=1.6);let WC=null,WCn=0;
function segBox(ax,az,bx,bz,c){let t0=0,t1=1;const dx=bx-ax,dz=bz-az;for(const [p,q] of [[-dx,ax-c.x0],[dx,c.x1-ax],[-dz,az-c.z0],[dz,c.z1-az]]){if(p===0){if(q<0)return false;}else{const r=q/p;if(p<0){if(r>t1)return false;if(r>t0)t0=r;}else{if(r<t0)return false;if(r<t1)t1=r;}}}return t1>t0;}
function audioTick(dt){if((audT-=dt)>0)return;audT=.15;SND.setRoom&&SND.setRoom(roomAt(P.x,P.z));if(!SND.occList)return;
 if(!WC||WCn!==cols.length){WC=WALLC();WCn=cols.length;}const L=SND.occList();
 for(const o of L){const d=Math.hypot(o.x-P.x,o.z-P.z);if(d>60){SND.setOcc(o,0);continue;}let n=0;for(const c of WC){if(o.x>=c.x0&&o.x<=c.x1&&o.z>=c.z0&&o.z<=c.z1)continue;if(segBox(P.x,P.z,o.x,o.z,c)){n++;if(n>1)break;}}SND.setOcc(o,n===0?0:n===1?.75:1);}}
const mats={};
const TEXMAP={'#bfa577':['ashlar','#ffffff'],'#b39a6c':['ashlar','#f0e8da'],'#a8916a':['ashlar','#ece2d0'],'#8c8270':['ashlar','#d4cec4'],'#5e5548':['rubble','#cfc8b8'],'#6a6052':['rubble','#d8d0c0'],'#5a5146':['mudplaster','#bfb39c'],'#2a2420':['charred','#ffffff'],'#2a2018':['charred','#ffffff'],'#3a2a1a':['charred','#ffffff'],'#7a4a2a':['wood','#d8c0a8'],'#8a6a44':['wood','#ffffff'],'#6a5030':['wood','#c8b098'],'#d9c79e':['wood','#fff0d8'],'#7a5a3a':['wood','#e0c8b0'],'#d3bf98':['mudplaster','#ffffff'],'#d9cfb8':['ashlar','#ffffff'],'#e5dcc6':['ashlar','#fffaf0'],'#9a8a6a':['ashlar','#ddd4c4'],'#7a7266':['ashlar','#c8c2b8'],'#8a6a2a':['wood','#e8d0a0'],'#e8d9b5':['cloth','#e8d9b5']};
const M=c=>{if(mats[c])return mats[c];const t=TEXMAP[c];if(t&&t[0]==='cloth')return mats[c]=mPBR('tessuto',t[1]);return mats[c]=t?mPBR(t[0],t[1]):new THREE.MeshStandardMaterial({color:c,roughness:.9,metalness:0});};
const MF=c=>{if(mats['f'+c])return mats['f'+c];const m=new THREE.MeshBasicMaterial({color:c,toneMapped:false,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});m.color.multiplyScalar(2.4);return mats['f'+c]=m;};
const MB=c=>{if(mats['b'+c])return mats['b'+c];const m=new THREE.MeshBasicMaterial({color:c,toneMapped:false});m.color.multiplyScalar(3.2);return mats['b'+c]=m;};
const WATER=new THREE.MeshStandardMaterial({color:'#1f3b52',roughness:.05,metalness:0});
function addCol(x0,x1,z0,z1){const c={x0,x1,z0,z1};cols.push(c);return c;}
function box(x,y,z,w,h,d,c,solid=true){const m=new THREE.Mesh(uvBox(w,h,d,2),M(c));m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);world.add(m);if(solid)m.userData.col=addCol(x-w/2,x+w/2,z-d/2,z+d/2);return m;}
function rm(m){if(!m)return;world.remove(m);const i=cols.indexOf(m.userData.col);if(i>=0)cols.splice(i,1);}
/* ===== Invecchiamento delle mura: decalcomanie unite per tipo e merli irregolari ===== */
let DEC={};
function decTex(kind){const k='dec'+kind;if(PTX[k])return PTX[k];const W=256,H=kind==='streak'?512:256,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');const r=rng(kind.length*977+13);
 if(kind==='grime'){for(let i=0;i<2600;i++){const px=r()*W,py=H*(1-Math.pow(r(),1.8)),a=.05+.08*Math.pow(py/H,2);x.fillStyle=`rgba(${42+r()*20|0},${34+r()*14|0},${26+r()*10|0},${a})`;const rr=2+r()*9;x.beginPath();x.arc(px,py,rr,0,7);x.fill();}
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(40,32,24,0)');g.addColorStop(.55,'rgba(40,32,24,.12)');g.addColorStop(1,'rgba(36,28,20,.55)');x.fillStyle=g;x.fillRect(0,0,W,H);}
 if(kind==='streak'){for(let i=0;i<22;i++){const px=r()*W,w=2+r()*12,len=H*(.25+r()*.75),a=.12+r()*.22;const g=x.createLinearGradient(0,0,0,len);g.addColorStop(0,`rgba(38,32,26,${a})`);g.addColorStop(1,'rgba(38,32,26,0)');x.fillStyle=g;
   x.beginPath();x.moveTo(px-w/2,0);for(let y=0;y<=len;y+=16)x.lineTo(px-w/2*(1-y/len*.6)+Math.sin(y*.05+i)*1.5,y);for(let y=len;y>=0;y-=16)x.lineTo(px+w/2*(1-y/len*.6)+Math.sin(y*.05+i)*1.5,y);x.fill();}
  const g=x.createLinearGradient(0,0,0,H*.12);g.addColorStop(0,'rgba(40,34,28,.22)');g.addColorStop(1,'rgba(40,34,28,0)');x.fillStyle=g;x.fillRect(0,0,W,H*.12);}
 if(kind==='soot'){for(let i=0;i<1400;i++){const t=Math.pow(r(),.8),py=H*(1-t),spread=(.18+.42*t)*W,px=W/2+(r()-.5)*spread*(r()<.5?1:.6);const a=.05+.12*(1-t*.7);x.fillStyle=`rgba(${14+r()*14|0},${12+r()*10|0},${10+r()*8|0},${a})`;x.beginPath();x.arc(px,py,3+r()*14*(1-t*.5),0,7);x.fill();}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;return PTX[k]=t;}
function decMat(kind){return MX['dm'+kind]||(MX['dm'+kind]=new THREE.MeshStandardMaterial({map:decTex(kind),transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));}
/* quadrato verticale: centro (cx,cy,cz), larghezza w lungo la parete, altezza h, normale (nx,nz); u0..u1 = porzione di texture */
function decal(kind,cx,cy,cz,w,h,nx,nz,u0=0,u1=1){if(Q==='bassa')return;const g=new THREE.PlaneGeometry(w,h);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,u0+uv.getX(i)*(u1-u0));g.rotateY(Math.atan2(nx,nz));g.translate(cx+nx*.014,cy+GY(cx,cz),cz+nz*.014);(DEC[kind]||(DEC[kind]=[])).push(g);}
function flushDecals(){for(const k in DEC){if(!DEC[k].length)continue;const m=new THREE.Mesh(mergeGeometries(DEC[k]),decMat(k));m.receiveShadow=true;m.renderOrder=2;world.add(m);DEC[k].forEach(g=>g.dispose());}DEC={};}
/* sporco alla base e colature dall'alto, su entrambe le facce di un tratto di muro */
function weatherWall(x0,z0,x1,z1,h,t){const alongX=z0===z1,L=alongX?Math.abs(x1-x0):Math.abs(z1-z0);if(L<1.5)return;const cx=(x0+x1)/2,cz=(z0+z1)/2,plinth=t>=1.2,seed=Math.abs(cx*7.3+cz*3.1);
 for(const sg of [-1,1]){const nx=alongX?0:sg,nz=alongX?sg:0;const off=(d)=>[cx+nx*d,cz+nz*d];const u0=(seed*.37+sg)%1;
  if(plinth){const [px,pz]=off((t+.7)/2);decal('grime',px,.6,pz,L,1.2,nx,nz,u0,u0+L/4);const [wx,wz]=off(t/2);decal('grime',wx,1.7,wz,L,1.0,nx,nz,u0+.3,u0+.3+L/5);}
  else{const [wx,wz]=off(t/2);decal('grime',wx,.8,wz,L,1.6,nx,nz,u0,u0+L/4);}
  const top=h,H=Math.min(h-(plinth?1.3:.6),3.4);const [wx,wz]=off(t/2);decal('streak',wx,top-H/2,wz,L,H,nx,nz,u0*3,u0*3+L/5.5);}}
/* fuliggine attorno a una porta bruciata: tratti di muro ai due lati del varco (a..b) sulle due facce */
function sootGate(a,b,z,t,h=4.8,side=1.8){const W=b-a+side*2,x0=a-side;for(const sg of [-1,1]){for(const [p0,p1] of [[x0,a],[b,b+side]]){decal('soot',(p0+p1)/2,h/2,z+sg*t/2,p1-p0,h,0,sg,(p0-x0)/W,(p1-x0)/W);}}}
/* merli irregolari sul lato esterno delle mura finite */
function merlons(x0,x1,z,y,seed,outer=-1){const r=rng(seed),list=[];let x=x0+.3+r()*.4;while(x<x1-.8){const w=.78+r()*.32,hh=.72+r()*.24-(r()<.12?.3:0);list.push([x+w/2,hh,w]);x+=w+.55+r()*.25;}
 if(!list.length)return;const geo=GEO.merl||(GEO.merl=uvBox(1,1,1,1));const M2=new THREE.InstancedMesh(geo,mPBR('ashlar','#f2eadc'),list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
 list.forEach(([mx,hh,w],i)=>{e.set((r()-.5)*.02,(r()-.5)*.05,(r()-.5)*.03);q.setFromEuler(e);m.compose(new THREE.Vector3(mx,y+hh/2,z+outer*.25),q,new THREE.Vector3(w,hh,.5+r()*.08));M2.setMatrixAt(i,m);});M2.castShadow=M2.receiveShadow=true;world.add(M2);}
function wall(x0,z0,x1,z1,h=4,c='#c2a878',t=.4){if(S.zone&&S.zone!=='A'&&h>=4)weatherWall(x0,z0,x1,z1,h,t);if(z0===z1)return box((x0+x1)/2,h/2,z0,Math.abs(x1-x0),h,t,c);return box(x0,h/2,(z0+z1)/2,t,h,Math.abs(z1-z0),c);}
function bound(x0,z0,x1,z1){addCol(Math.min(x0,x1)-.2,Math.max(x0,x1)+.2,Math.min(z0,z1)-.2,Math.max(z0,z1)+.2);}
function cyl(x,y,z,r,h,c,solid=true,basic=false){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),basic?MB(c):M(c));if(!basic)m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);world.add(m);if(solid)m.userData.col=addCol(x-r,x+r,z-r,z+r);return m;}
function ground(cx,cz,w,d,c,tex='earth'){const mk=(W,D,y)=>{const g=new THREE.PlaneGeometry(W,D);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/4,uv.getY(i)*D/4);const m=new THREE.Mesh(g,mPBR(tex,'#e8dcc8'));m.rotation.x=-Math.PI/2;m.position.set(cx,y,cz);m.receiveShadow=true;world.add(m);};mk(w,d,0);mk(900,900,-.02);}
/* Fonte della Grossa Serpe (Ne 2:13): vasca rotonda in pietra; dal beccuccio a est cade un filo d'acqua (vasca e beccuccio: invenzione di gioco) */
function water(x,z,r){const g=new THREE.Group();g.position.set(x,0,z);NOGROW.push({x,z,r:r+.8});world.add(g);const st=mPBR('ashlar','#d6ccba');
 const ring=new THREE.Mesh(new THREE.LatheGeometry([[r*.96,0],[r+.32,0],[r+.34,.42],[r+.18,.5],[r*.96,.46],[r*.96,.05]].map(p=>new THREE.Vector2(p[0],p[1])),48),st);ring.castShadow=ring.receiveShadow=true;g.add(ring);
 const bot=new THREE.Mesh(new THREE.CircleGeometry(r,40),mStd('fondo',{color:'#2a3a34',roughness:1}));bot.rotation.x=-Math.PI/2;bot.position.y=.06;g.add(bot);
 const sp=new THREE.Mesh(uvBox(.5,.95,.42,1),st);sp.position.set(r+.26,.47,0);sp.castShadow=true;g.add(sp);
 const lip=new THREE.Mesh(uvBox(.34,.1,.14,1),st);lip.position.set(r-.02,.86,0);g.add(lip);
 const fall=new THREE.Mesh(new THREE.CylinderGeometry(.022,.03,.5,8,1,true),mStd('filo',{color:'#d8eef2',roughness:.05,transparent:true,opacity:.42,depthWrite:false}));fall.position.set(r*.775,.6,0);g.add(fall);
 const ws=waterSurface(new THREE.CircleGeometry(r,64),0,.34,0,true);world.remove(ws);g.add(ws);
 SNDPTS.push({t:'water',x:x+r*.78,z,y:.5});addCol(x-r-.4,x+r+.6,z-r-.4,z+r+.4);return ws;}
function lamp(x,y,z,i=7){const l=new THREE.PointLight(0xffa850,i,11,2);l.position.set(x,y,z);world.add(l);flick.push({l,b:i});const f=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),MB('#ffc27a'));f.position.set(x,y-.05,z);world.add(f);const c=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,.08,12),M('#6a4a2a'));c.position.set(x,y-.16,z);world.add(c);return l;}
let labels=[];const LB=$('#labels');function label(text,x,y,z,s=1){y+=GY(x,z);const el=document.createElement('div');el.className='lb';el.textContent=text;LB.appendChild(el);const o={el,x,y,z,s,v:new THREE.Vector3(x,y,z)};labels.push(o);return o;}
function segHit(ax,az,bx,bz){for(const c of cols){if(bx>c.x0-.6&&bx<c.x1+.6&&bz>c.z0-.6&&bz<c.z1+.6)continue;let t0=0,t1=1;const dx=bx-ax,dz=bz-az;let ok=true;for(const [p,q,lo,hi] of [[ax,dx,c.x0,c.x1],[az,dz,c.z0,c.z1]]){if(Math.abs(q)<1e-9){if(p<lo||p>hi){ok=false;break;}}else{let u=(lo-p)/q,w=(hi-p)/q;if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1){ok=false;break;}}}if(ok)return true;}return false;}
function drawLabels(){const W=innerWidth,H=innerHeight;for(const o of labels){const d=Math.hypot(o.x-P.x,o.z-P.z);let show=d<30&&!S.ui;if(show){const v=o.v.clone().project(cam);show=v.z<1&&Math.abs(v.x)<1.1&&Math.abs(v.y)<1.1&&!segHit(P.x,P.z,o.x,o.z);if(show){o.el.style.transform=`translate(${(v.x*.5+.5)*W}px,${(-v.y*.5+.5)*H}px) translate(-50%,-100%)`;o.el.style.fontSize=Math.max(11,Math.min(17,15*o.s*7/Math.max(d,1)))+'px';o.el.style.opacity=d>22?(30-d)/8:1;}}o.el.style.display=show?'block':'none';}}
function act(x,z,name,fn){const o={x,z,name,fn};inter.push(o);return o;}
const ATM={
 day:{ps:1,penv:1.0,pfog:.95,el:50,az:30,tu:3,ra:1,mie:.003,sunC:0xfff0d8,sunI:2.8,hemiS:0xffefd6,hemiG:0x9a7a50,hemiI:.45,env:.18,exp:.45,fog:'#c8c6bd',fd:.0018},
 sunset:{ps:.45,penv:.5,pfog:.9,el:6,az:290,tu:6,ra:2,mie:.006,sunC:0xff9a58,sunI:2.8,hemiS:0xffc090,hemiG:0x5a3a22,hemiI:.4,env:.3,exp:.6,fog:'#c08a66',fd:.004},
 interior:{ps:.5,penv:.22,pfog:0,el:32,az:300,tu:4,ra:1.4,mie:.004,sunC:0xffdcae,sunI:3.4,hemiS:0xffe2c0,hemiG:0x5a4030,hemiI:.16,env:.08,exp:1.05,fog:'#3a3024',fd:.004},
 /* alba fredda con foschia (Atto III, Ne 4:21), mezzogiorno con luce dura (Atto IV) */
 dawn:{ps:.4,penv:.5,pfog:.9,el:5,az:80,tu:5,ra:2.6,mie:.007,sunC:0xffb488,sunI:1.7,hemiS:0xa8b8d8,hemiG:0x4a443e,hemiI:.62,env:.32,exp:.72,fog:'#b6bfcc',fd:.0085},
 noon:{ps:1.05,penv:1,pfog:.95,el:74,az:15,tu:2.2,ra:1.6,mie:.0025,sunC:0xfffaf0,sunI:3.9,hemiS:0xffefd6,hemiG:0xb08a5c,hemiI:.5,env:.2,exp:.47,fog:'#c8c6bd',fd:.0013},
 night:{ps:.035,penv:.05,pfog:.8,el:-8,az:60,sunC:0xa8bcff,sunI:1.45,hemiS:0x4a5c88,hemiG:0x15120e,hemiI:.5,env:0,exp:1.25,fog:'#0a1020',fd:.03}};
function setSky(o,u){u.turbidity.value=o.tu;u.rayleigh.value=o.ra;u.mieCoefficient.value=o.mie;u.mieDirectionalG.value=.8;u.sunPosition.value.copy(sunDir);}
let SKYMODE='day';
/* dove c'è la luce cotta (interni di Susa) la luce ambiente uniforme si abbassa: la sostituisce quella calcolata in Blender, che lascia in ombra angoli e sottoscala */
try{if(localStorage.getItem('neemiaBake')!=='0'){const a=ATM.interior;a.hemiI*=.45;a.penv*=.45;a.env*=.45;const b=ATM.noon;b.hemiI*=.6;b.penv*=.6;b.env*=.6;}}catch(e){}
function sky(bg,mode,proc=false){SKYMODE=mode;RAYSRC=null;const o=ATM[mode];const phi=THREE.MathUtils.degToRad(90-o.el),th=THREE.MathUtils.degToRad(o.az);sunDir.setFromSphericalCoords(1,phi,th);
 if(mode==='night'){sunDir.set(-.42,.46,.78).normalize();skyMesh.visible=false;stars.visible=true;moon.visible=true;nightDome.visible=true;nightDome.material.uniforms.hz.value.set(o.fog);nightDome.material.uniforms.md.value.copy(sunDir);scene.background=new THREE.Color(o.fog);scene.environment=null;}
 else{skyMesh.visible=true;stars.visible=false;moon.visible=false;nightDome.visible=false;scene.background=null;setSky(o,skyMesh.material.uniforms);setSky(o,skyEnv.material.uniforms);if(envRT)envRT.dispose();envRT=pmrem.fromScene(envScene);scene.environment=envRT.texture;scene.environmentIntensity=o.env;}
 sun.color.setHex(o.sunC);sun.intensity=o.sunI;sun.userData.shk=mode==='noon'?.45:mode==='dawn'?1.6:1;sun.shadow.radius=(Q==='alta'?3.5:2.2)*sun.userData.shk;hemi.color.setHex(o.hemiS);hemi.groundColor.setHex(o.hemiG);hemi.intensity=o.hemiI;R.toneMappingExposure=o.exp;scene.fog=new THREE.FogExp2(o.fog,o.fd);lantern.visible=mode==='night';flick.length=0;if(proc)++skyToken;else photoSky(mode);}
/* cielo fotografico: HDRI Poly Haven (CC0) codificati in JPG da tools/fetch_sky.py; fa da sfondo e da luce ambiente,
   e la posizione del sole (o della luna) nella foto decide la direzione della luce */
let SKYMETA=null;const SKYJ=fetch('assets/sky/sky.json').then(r=>r.json()).then(j=>{SKYMETA=j;}).catch(()=>{});
const SKYTEX={};let skyToken=0;
function photoSky(mode){const file=mode==='interior'||mode==='noon'?'day':mode,tok=++skyToken;
 SKYJ.then(()=>{if(!SKYMETA||!SKYMETA[file])return;
  (SKYTEX[file]||(SKYTEX[file]=new Promise(res=>TLD.load(`assets/sky/${file}.jpg`,t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;res({t,env:pmrem.fromEquirectangular(t).texture});},undefined,()=>res(null))))).then(sk=>{
   if(!sk||tok!==skyToken)return;const m=SKYMETA[file],o=ATM[mode],k=m.K*o.ps;
   if(mode==='night'){scene.environment=sk.env;scene.environmentIntensity=o.penv;return;}// di notte: cielo disegnato (stelle e luna), la foto serve solo per la luce ambiente
   if(mode!=='noon'){const az=(m.sun[0]-.5)*Math.PI*2,el=(m.sun[1]-.5)*Math.PI;sunDir.set(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az));}// a mezzogiorno il sole resta alto
   skyMesh.visible=false;stars.visible=false;scene.background=sk.t;scene.backgroundIntensity=k;scene.environment=sk.env;scene.environmentIntensity=o.penv;
   if(o.pfog&&scene.fog)scene.fog.color.setRGB(m.horizon[0]*k*o.pfog,m.horizon[1]*k*o.pfog,m.horizon[2]*k*o.pfog);});});}

/* ---------- giocatore ---------- */
const P={x:0,z:0,yaw:0,pitch:0};const keys={};
addEventListener('keydown',e=>{if(!S.started)return;if(S.ui){if(e.code==='Escape'){}return;}keys[e.code]=true;if(e.code==='KeyE')interact();if(e.code==='KeyJ')diary();if(e.code==='KeyM')mapPanel();if(e.code==='KeyL')useItem('lettere');});
addEventListener('keyup',e=>{keys[e.code]=false;});
let drag=false;
canvas.addEventListener('mousedown',e=>{if(S.ui||performance.now()-lastTouch<900)return;drag=true;if(document.pointerLockElement===canvas){interact();return;}try{const p=canvas.requestPointerLock&&canvas.requestPointerLock();p&&p.catch&&p.catch(()=>{});}catch(err){}});
addEventListener('mouseup',()=>drag=false);
addEventListener('mousemove',e=>{if(S.ui)return;if(document.pointerLockElement===canvas||drag){P.yaw-=e.movementX*.0025;P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-e.movementY*.0025));}});
function hit(x,z){const r=.38;for(const c of cols)if(x+r>c.x0&&x-r<c.x1&&z+r>c.z0&&z-r<c.z1)return true;return false;}
/* touch: levetta in basso a sinistra, dito sulla scena per guardare, tocco breve = usa */
{const joy=document.getElementById('joy'),knob=document.getElementById('joyK');const R=50;
 const setJ=e=>{const r=joy.getBoundingClientRect();let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);const d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d;}J.x=dx/R;J.y=dy/R;J.m=Math.min(1,d/R);knob.style.transform=`translate(${dx}px,${dy}px)`;};
 joy.addEventListener('pointerdown',e=>{if(S.ui)return;e.preventDefault();lastTouch=performance.now();J.on=true;J.id=e.pointerId;try{joy.setPointerCapture(e.pointerId)}catch(_){}setJ(e);});
 joy.addEventListener('pointermove',e=>{if(J.on&&e.pointerId===J.id)setJ(e);});
 const endJ=e=>{if(e.pointerId!==J.id)return;J.on=false;J.x=J.y=J.m=0;J.id=null;knob.style.transform='';};
 joy.addEventListener('pointerup',endJ);joy.addEventListener('pointercancel',endJ);
 const look={id:null,x:0,y:0,sx:0,sy:0,t:0};
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||S.ui||look.id!==null)return;lastTouch=performance.now();look.id=e.pointerId;look.x=look.sx=e.clientX;look.y=look.sy=e.clientY;look.t=performance.now();});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==look.id||S.ui)return;P.yaw-=(e.clientX-look.x)*.0055;P.pitch=Math.max(-1.2,Math.min(1.2,P.pitch-(e.clientY-look.y)*.0055));look.x=e.clientX;look.y=e.clientY;});
 const endL=e=>{if(e.pointerId!==look.id)return;lastTouch=performance.now();const tap=performance.now()-look.t<280&&Math.hypot(e.clientX-look.sx,e.clientY-look.sy)<12;look.id=null;if(tap&&e.type==='pointerup')interact();};
 canvas.addEventListener('pointerup',endL);canvas.addEventListener('pointercancel',endL);
 document.getElementById('bUse').addEventListener('pointerdown',e=>{e.preventDefault();lastTouch=performance.now();interact();});
 if(TOUCH){$('#bDiary').textContent='Diario';$('#bMap').textContent='Mappa';}}
let near=null;
function interact(){if(near&&!S.ui){S.f['u_'+near.name]=1;near.fn();}}
/* superficie sotto i piedi: lastricato (pavimenti), pietrisco (macerie), altrimenti terra */
function surfaceAt(x,z){for(const f of FLOORS)if(x>=f[0]&&x<=f[1]&&z>=f[2]&&z<=f[3])return f[4]==='pavement'||f[4]==='column'?'lastricato':f[4]==='rubble'?'pietra':'lastricato';for(const r of RUBBLE)if(Math.hypot(x-r[0],(z-r[1])/.7)<r[2])return 'pietra';return 'terra';}
/* personaggi fermi: respiro, spostamento del peso, sguardo; chi parla gesticola e annuisce */
function animPerson(n,u,t){const talk=SPEAK&&SPEAK===n.name;
 u.head.rotation.y=talk?Math.sin(t*1.1+n.ph)*.1:Math.sin(t*.4+n.ph)*.15;u.head.rotation.x=talk?.03+Math.sin(t*4.6+n.ph)*.045:Math.sin(t*.27+n.ph)*.03;
 if(u.head.userData.mouth)u.head.userData.mouth.scale.y=talk?1+Math.abs(Math.sin(t*11+n.ph))*2.4:1;
 if(!u.sit)n.g.rotation.z=Math.sin(t*.33+n.ph)*.012;
 if(u.sit&&!talk&&u.arms&&u.arms[1]){const a=u.arms[1],wr=Math.max(0,Math.sin(t*.45+n.ph)*1.6-.3);// lo scriba seduto scrive: piccoli tratti della penna, con pause per rileggere
  a.rotation.x=-1.45+Math.sin(t*8.5+n.ph)*.035*Math.min(1,wr);a.rotation.z=.05+(((t*.9+n.ph)%1)-.5)*.16*Math.min(1,wr);u.head.rotation.x=.32+Math.sin(t*.27+n.ph)*.03;u.head.rotation.y*=.3;}
 if(!u.armBase||u.sit)return;
 for(let i=0;i<2;i++){if(u.busy&&u.busy[i])continue;const a=u.arms[i],b=u.armBase[i],sx=i?1:-1;let tx=b.x+Math.sin(t*.8+n.ph+i)*.03,tz=b.z;
  if(talk){if(i===1){tx=b.x-.7-Math.sin(t*2.2+n.ph)*.28;tz=b.z-.25+Math.sin(t*1.5+n.ph)*.1;}else{tx=b.x-.25-Math.sin(t*1.6+n.ph+2)*.12;tz=b.z+.12;}}
  a.rotation.x+=(tx-a.rotation.x)*.08;a.rotation.z+=(tz-a.rotation.z)*.08;}}
/* passo: piedi alterni, braccia che oscillano, busto che sale e scende */
function gait(g,ph,amt,free=[0,1]){const u=g.userData;if(u.feet){u.feet[0].position.z=.15+Math.sin(ph)*.17*amt;u.feet[0].position.y=Math.max(0,Math.cos(ph))*.045*amt;u.feet[1].position.z=.15-Math.sin(ph)*.17*amt;u.feet[1].position.y=Math.max(0,-Math.cos(ph))*.045*amt;}
 for(const i of free){const a=u.arms[i],b=u.armBase[i];a.rotation.x=b.x+(i?1:-1)*Math.sin(ph)*.38*amt;}
 if(u.body)u.body.rotation.z=Math.sin(ph)*.025*amt;u.head.rotation.z=-Math.sin(ph)*.02*amt;}
function update(dt){if(DUSK)dusk(dt);if(!S.ui&&S.started){let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);let s=(keys.KeyD?1:0)-(keys.KeyA?1:0);if(J.on){f=Math.max(-1,Math.min(1,f-J.y));s=Math.max(-1,Math.min(1,s+J.x));}if(keys.ArrowLeft)P.yaw+=1.8*dt;if(keys.ArrowRight)P.yaw-=1.8*dt;const sp=(keys.ShiftLeft||keys.ShiftRight||J.m>.94?4.6:2.8)*dt;const dx=(-Math.sin(P.yaw)*f+Math.cos(P.yaw)*s)*sp,dz=(-Math.cos(P.yaw)*f-Math.sin(P.yaw)*s)*sp;const ox=P.x,oz=P.z;if(!hit(P.x+dx,P.z))P.x+=dx;if(!hit(P.x,P.z+dz))P.z+=dz;const run=sp>3.6*dt;STEPD+=Math.hypot(P.x-ox,P.z-oz);if(STEPD>(run?1.9:1.45)){STEPD=0;SND.step(surfaceAt(P.x,P.z),run);}
 for(const t of triggers)if(t.test(P.x,P.z)&&!t.busy){t.busy=true;t.fn(()=>{t.busy=false;});}}
 SND.listener(P.x,P.z,P.yaw);audioTick(dt);vmTick(dt);guideTick(dt);{const gy=GY(P.x,P.z);P.gy=P.gy===undefined?gy:P.gy+(gy-P.gy)*Math.min(1,dt*9);}if(CINE)cineCam(dt);else{cam.position.set(P.x,1.65+P.gy,P.z);cam.rotation.set(P.pitch,P.yaw,0);}{const tt=performance.now()/1000,sw=Math.sin(tt*1.7)*.03;if(VMI&&VMI.lant.visible){VMI.flame.getWorldPosition(lantern.position);lantern.position.y+=.06;}else lantern.position.set(P.x-Math.sin(P.yaw)*.45+Math.cos(P.yaw)*(.32+sw),1.3+(P.gy||0)+Math.sin(tt*2.3)*.015,P.z-Math.cos(P.yaw)*.45-Math.sin(P.yaw)*(.32+sw));if(lantern.visible)lantern.intensity=16*(.9+.05*Math.sin(tt*7.3)+.03*Math.sin(tt*13.1+1)+.025*Math.sin(tt*31.7+2));}sun.position.set(P.x+sunDir.x*120,Math.max(sunDir.y,DUSK?.035:.15)*120,P.z+sunDir.z*120);sun.target.position.set(P.x,0,P.z);
 near=null;let best=2.7;const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);for(const o of inter){const dx=o.x-P.x,dz=o.z-P.z,d=Math.hypot(dx,dz);if(d<best&&(d<1.1||(dx*fx+dz*fz)/d>.35)){best=d;near=o;}}
 const pr=$('#prompt');if(near&&!S.ui){pr.innerHTML=`<b>${TOUCH?'Usa':'E'}</b> · ${esc(near.name)}`;pr.style.display='block';}else pr.style.display='none';document.body.classList.toggle('near',!!(near&&!S.ui));}
let last=performance.now();function loop(t){const dt=Math.min(.05,(t-last)/1000);last=t;update(dt);const tt=t/1000;animAtmo(dt,tt);FIRE_T.value=tt;emberTick(dt);flick.forEach((f,i)=>{const k=.84+.07*Math.sin(tt*7.3+i*1.7)+.05*Math.sin(tt*13.9+i*2.3)+.035*Math.sin(tt*23.7+i*.7)+.04*Math.sin(tt*2.3+i*3.1);f.l.intensity=f.b*k;if(!f.p0)f.p0=f.l.position.clone();f.l.position.set(f.p0.x+Math.sin(tt*5.1+i)*.035,f.p0.y+Math.sin(tt*6.7+i*2)*.03,f.p0.z+Math.cos(tt*4.3+i)*.035);});animNPC(tt);animWalkers(dt,tt);FLAMES.forEach((f,i)=>{if(!f.userData.q)f.scale.y=1+.15*Math.sin(tt*14+i*2.1)+.08*Math.sin(tt*31+i);});if(DUST)DUST.position.y=Math.sin(tt*.25)*.2;if(PLX)PLX();else{if(Q==='bassa')R.render(scene,cam);else{godTick();heatTick();composer.render(dt);}vmRender();}drawLabels();requestAnimationFrame(loop);}requestAnimationFrame(loop);

/* ---------- zone ---------- */
let Z={};
let SNDPTS=[],FLOORS=[],RUBBLE=[],STEPD=0;
function clearWorld(){DUSK=null;PIGS=[];SNDPTS=[];FLOORS=[];RUBBLE=[];DEC={};PSYS=[];BIRDS=[];HOUSES=[];PATHS=[];WATERS=[];NOGROW.length=0;BEAMS.length=0;DUMPS=0;labels.forEach(o=>o.el.remove());labels=[];NPCS=[];WALKERS=[];MASONS=[];ACTORS=[];EMBERS.length=0;SPARK.S.forEach(o=>o.l=0);FISH.length=0;GUSTS.forEach(G=>scene.remove(G.sp));GUSTS.length=0;ANIMALS=[];FLAMES=[];DUST=null;scene.remove(world);world=new THREE.Group();scene.add(world);cols=[];inter=[];triggers=[];Z={};}
function buildZone(id){clearWorld();S.zone=id;GY=()=>0;P.gy=undefined;S.visited[id]=true;({A:zoneA,C:zoneC,D:zoneD,E:zoneE})[id]();flushDecals();applyBake(id);
 if(id==='D')[[-24,-16],[-12,-16],[2,-18],[18,-15],[35,-15]].forEach(([x,z])=>SNDPTS.push({t:'work',x,z}));
 if(id==='A')[[-2,-6],[6,-4],[-3,5],[7,6],[2,10]].forEach(([x,z],i)=>SNDPTS.push({t:'talk',x,z,f:i%2}));
 if(id==='D')[[-12,10],[0,12],[12,10],[-20,4],[18,6]].forEach(([x,z],i)=>SNDPTS.push({t:'talk',x,z,f:i===3,v:S.f.act4?.7:1}));
 SND.zone({A:'susa',C:'notte',D:S.f.act4?'tramonto':'cantiere',E:'citta'}[id],SNDPTS);$('#act').textContent=ACTS[id==='D'&&S.f.act4?'D2':id];}
/* cambio di zona: dissolvenza in nero, costruzione della zona, inquadratura d'apertura la prima volta, poi il controllo al giocatore */
function loadZone(id,intro,after){if(id!=='A')plasticoLoad().catch(()=>{});else setTimeout(()=>plasticoLoad().catch(()=>{}),4000);/* il plastico si carica in anticipo */
if(NOCINE||!S.started){buildZone(id);after&&after();if(intro)setTimeout(intro,60);return;}
 hush();S.ui=true;closePanel();S.ui=true;fade(1,450,()=>{buildZone(id);after&&after();const key=id==='D'&&S.f.act4?'D2':id,first=!S.f['cine'+key];S.f['cine'+key]=1;
  const go=()=>{if(first&&BRIEF[key])setTimeout(()=>briefing(key,intro||(()=>{})),80);else if(intro)setTimeout(intro,80);};
  const run=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{if(first)playCine(key,go);else{S.ui=false;go();}fade(0,first?1100:650);}));
  if(first&&PLINTRO.has(key))plasticoIntro(key,run);else run();});}
function place(x,z,yaw){P.x=x;P.z=z;P.yaw=yaw;P.pitch=0;}

/* ===== Texture procedurali ===== */
const TX={};
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];}
const ANISO=Math.min(8,R.capabilities.getMaxAnisotropy());
function ctex(c,srgb=true){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t;}
function normalTex(hc,str=3){const w=hc.width,h=hc.height,src=hc.getContext('2d').getImageData(0,0,w,h).data;const [c,g]=cv(w,h);const img=g.createImageData(w,h),d=img.data;const H=(x,y)=>src[((((y%h)+h)%h)*w+(((x%w)+w)%w))*4]/255;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(H(x-1,y)-H(x+1,y))*str,dy=(H(x,y+1)-H(x,y-1))*str;const l=Math.hypot(dx,dy,1),i=(y*w+x)*4;d[i]=(dx/l*.5+.5)*255;d[i+1]=(dy/l*.5+.5)*255;d[i+2]=(1/l*.5+.5)*255;d[i+3]=255;}g.putImageData(img,0,0);return ctex(c,false);}
function speckle(g,w,h,n,r,dark=.08,light=.06){for(let i=0;i<n;i++){const s=r()<.5;g.fillStyle=s?`rgba(0,0,0,${r()*dark})`:`rgba(255,255,255,${r()*light})`;const z=1+r()*3;g.fillRect(r()*w,r()*h,z,z);}}
function blotch(g,w,h,n,r,col,a){for(let i=0;i<n;i++){const x=r()*w,y=r()*h,rad=20+r()*120;const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,`rgba(${col},${a*r()})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;for(const ox of [-w,0,w])for(const oy of [-h,0,h]){g.save();g.translate(ox,oy);g.fillRect(x-rad,y-rad,rad*2,rad*2);g.restore();}}}
function stoneFloor(){if(TX.floor)return TX.floor;const N=1024,r=rng(11);const [c,g]=cv(N,N),[hc,hg]=cv(N,N);g.fillStyle='#5e5446';g.fillRect(0,0,N,N);hg.fillStyle='#202020';hg.fillRect(0,0,N,N);
 const rows=4,rh=N/rows;for(let k=0;k<rows;k++){let x=-r()*150;const y=k*rh;while(x<N){const w=140+r()*200,t=118+r()*44|0,warm=r()*14|0;for(const ox of [0,N,-N]){g.fillStyle=`rgb(${t+18+warm},${t+8+warm/2|0},${t-10})`;g.fillRect(x+ox+4,y+4,w-8,rh-8);const v=150+r()*70|0;hg.fillStyle=`rgb(${v},${v},${v})`;hg.fillRect(x+ox+5,y+5,w-10,rh-10);}x+=w;}}
 blotch(g,N,N,60,r,'60,45,30',.25);blotch(g,N,N,40,r,'255,240,210',.12);speckle(g,N,N,40000,r,.18,.1);speckle(hg,N,N,30000,r,.25,.2);
 g.filter='none';const img=document.createElement('canvas');img.width=N;img.height=N;const ig=img.getContext('2d');ig.filter='blur(1.5px)';ig.drawImage(hc,0,0);
 return TX.floor={map:ctex(c),normal:normalTex(img,4)};}
function plasterTex(){if(TX.plaster)return TX.plaster;const N=512,r=rng(23);const [c,g]=cv(N,N),[hc,hg]=cv(N,N);g.fillStyle='#cdb996';g.fillRect(0,0,N,N);blotch(g,N,N,60,r,'150,120,85',.1);blotch(g,N,N,50,r,'255,245,225',.1);speckle(g,N,N,20000,r,.07,.05);
 hg.fillStyle='#808080';hg.fillRect(0,0,N,N);blotch(hg,N,N,90,r,'0,0,0',.35);blotch(hg,N,N,90,r,'255,255,255',.35);speckle(hg,N,N,15000,r,.3,.3);return TX.plaster={map:ctex(c),normal:normalTex(hc,1.5)};}
function woodTex(){if(TX.wood)return TX.wood;const N=512,r=rng(5);const [c,g]=cv(N,N),[hc,hg]=cv(N,N);g.fillStyle='#5b3b22';g.fillRect(0,0,N,N);hg.fillStyle='#808080';hg.fillRect(0,0,N,N);
 for(let i=0;i<260;i++){const y=r()*N,a=r()*.35,dark=r()<.6,amp=2+r()*6,f=1+r()*3;g.strokeStyle=dark?`rgba(30,15,5,${a})`:`rgba(200,150,95,${a*.5})`;g.lineWidth=1+r()*3;g.beginPath();for(let x=0;x<=N;x+=8){const yy=y+Math.sin(x/N*Math.PI*2*f)*amp;x?g.lineTo(x,yy):g.moveTo(x,yy);}g.stroke();hg.strokeStyle=dark?'rgba(0,0,0,.25)':'rgba(255,255,255,.15)';hg.lineWidth=1.5;hg.stroke();}
 speckle(g,N,N,8000,r,.15,.05);return TX.wood={map:ctex(c),normal:normalTex(hc,1.2)};}
function clothTex(){if(TX.cloth)return TX.cloth;const N=256,r=rng(9);const [c,g]=cv(N,N);const img=g.createImageData(N,N);for(let x=0;x<N;x++){const v=.82+.12*Math.sin(x/N*Math.PI*2*14)+.06*Math.sin(x/N*Math.PI*2*37);for(let y=0;y<N;y++){const n=v+(r()-.5)*.06,i=(y*N+x)*4,b=Math.max(0,Math.min(255,n*255));img.data[i]=img.data[i+1]=img.data[i+2]=b;img.data[i+3]=255;}}g.putImageData(img,0,0);return TX.cloth=ctex(c);}
function carpetTex(){if(TX.carpet)return TX.carpet;const W=256,H=1024,r=rng(3);const [c,g]=cv(W,H);g.fillStyle='#7a1e1a';g.fillRect(0,0,W,H);g.fillStyle='#1f2f5a';g.fillRect(0,0,34,H);g.fillRect(W-34,0,34,H);g.fillStyle='#c8a04a';g.fillRect(34,0,6,H);g.fillRect(W-40,0,6,H);
 for(let y=0;y<H;y+=128){g.save();g.translate(W/2,y+64);g.rotate(Math.PI/4);g.strokeStyle='#d9b45a';g.lineWidth=5;g.strokeRect(-34,-34,68,68);g.fillStyle='#1f2f5a';g.fillRect(-16,-16,32,32);g.restore();for(let i=0;i<6;i++){g.fillStyle='#d9b45a';g.beginPath();g.arc(17,y+i*22+8,4,0,7);g.arc(W-17,y+i*22+8,4,0,7);g.fill();}}
 speckle(g,W,H,12000,r,.2,.08);const t=ctex(c);return TX.carpet=t;}
/* fregi in mattoni smaltati (Susa): arcieri, leoni, bordi a rosette */
function bricks(g,hg,W,H,bw,bh,r){for(let y=0,row=0;y<H;y+=bh,row++){const off=row%2?bw/2:0;for(let x=-off;x<W;x+=bw){
  const a=r()*.16,warm=r()<.5;g.fillStyle=warm?`rgba(60,30,0,${a})`:`rgba(255,255,240,${a*.6})`;g.fillRect(x,y,bw,bh);
  const eg=g.createLinearGradient(x,y,x,y+bh);eg.addColorStop(0,'rgba(255,255,255,.07)');eg.addColorStop(.2,'rgba(255,255,255,0)');eg.addColorStop(.8,'rgba(0,0,0,0)');eg.addColorStop(1,'rgba(0,0,0,.16)');g.fillStyle=eg;g.fillRect(x,y,bw,bh);
  hg.fillStyle=`rgba(255,255,255,${.04+r()*.06})`;hg.fillRect(x+4,y+4,bw-8,bh-8);
  g.strokeStyle='rgba(255,255,255,.10)';g.lineWidth=1;for(let k=0;k<3;k++){let px=x+r()*bw,py=y+r()*bh;g.beginPath();g.moveTo(px,py);for(let s2=0;s2<4;s2++){px+=(r()-.5)*bw*.4;py+=(r()-.5)*bh*.5;g.lineTo(px,py);}g.stroke();}
  if(r()<.12){const cx=x+(r()<.5?6:bw-6)+(r()-.5)*10,cy=y+(r()<.5?5:bh-5);g.fillStyle='rgba(166,120,78,.85)';g.beginPath();for(let k=0;k<7;k++){const an=k/7*6.28,rr=4+r()*9;g.lineTo(cx+Math.cos(an)*rr,cy+Math.sin(an)*rr*.7);}g.fill();hg.fillStyle='#202020';hg.beginPath();hg.arc(cx,cy,8,0,7);hg.fill();}}}
 g.strokeStyle='rgba(58,46,32,.85)';g.lineWidth=4;hg.strokeStyle='#000';hg.lineWidth=6;for(let y=0,row=0;y<=H;y+=bh,row++){for(const k of [g,hg]){k.beginPath();k.moveTo(0,y);k.lineTo(W,y);k.stroke();}const off=row%2?bw/2:0;for(let x=-off;x<W;x+=bw){for(const k of [g,hg]){k.beginPath();k.moveTo(x,y);k.lineTo(x,y+bh);k.stroke();}}}}
function glazeShine(g,W,H,r){for(let i=0;i<180;i++){const x=r()*W,y=r()*H;const gr=g.createRadialGradient(x,y,0,x,y,30+r()*60);gr.addColorStop(0,'rgba(255,255,255,.05)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-90,y-90,180,180);}}
function archer(g,x,yb,v,hgt){const s=hgt/950;g.save();g.translate(x,yb);g.scale(s,s);const robe=v?'#e9dfbf':'#d7a33c',robe2=v?'#6a3a1c':'#2a3f7a',skin='#5b3520';
 const P=(pts,f)=>{g.beginPath();pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.fillStyle=f;g.fill();};
 g.strokeStyle='#e8d6a0';g.lineWidth=14;g.beginPath();g.moveTo(78,-30);g.lineTo(78,-1010);g.stroke();P([[60,-1010],[96,-1010],[78,-1070]],'#d8dde0');g.fillStyle='#d8dde0';g.beginPath();g.arc(78,-20,24,0,7);g.fill();
 P([[-112,-770],[-50,-780],[-40,-420],[-100,-410]],'#c79a3a');for(let i=0;i<5;i++){g.fillStyle='#6a3a1c';g.fillRect(-108+i*2,-740+i*70,64,14);}
 g.strokeStyle='#3a2414';g.lineWidth=11;g.beginPath();g.moveTo(-60,-800);g.quadraticCurveTo(-170,-560,-80,-330);g.stroke();
 P([[-78,-770],[62,-775],[58,-540],[100,-40],[-98,-40],[-74,-540]],robe);
 g.save();g.beginPath();g.moveTo(-78,-770);g.lineTo(62,-775);g.lineTo(58,-540);g.lineTo(100,-40);g.lineTo(-98,-40);g.lineTo(-74,-540);g.closePath();g.clip();for(let yy=-740;yy<-60;yy+=64)for(let xx=-96;xx<110;xx+=64){const cx=xx+((yy+740)/64%2?32:0),cy=yy;g.fillStyle=robe2;g.fillRect(cx-11,cy-11,22,22);g.fillStyle=robe;g.fillRect(cx-5,cy-5,10,10);g.fillStyle=robe2;for(const [ax,ay] of [[-11,-15],[3,-15],[-11,11],[3,11]])g.fillRect(cx+ax,cy+ay,8,4);}g.fillStyle='#c8a04a';g.fillRect(-8,-540,16,500);g.strokeStyle='rgba(60,40,10,.5)';g.lineWidth=2;for(let k=0;k<4;k++){g.beginPath();g.moveTo(-8+k*5,-540);g.lineTo(-8+k*5,-42);g.stroke();}g.restore();
 P([[-80,-552],[62,-556],[62,-526],[-80,-522]],'#c8a04a');
 P([[20,-765],[64,-770],[96,-640],[90,-560],[60,-560],[60,-640]],robe);g.fillStyle=skin;g.beginPath();g.arc(78,-640,20,0,7);g.arc(78,-560,20,0,7);g.fill();
 P([[10,-40],[118,-40],[120,-4],[10,0]],'#d9b34a');P([[-92,-40],[0,-40],[0,0],[-96,-4]],'#d9b34a');
 g.fillStyle='#16100c';g.beginPath();g.arc(-40,-840,44,0,7);g.fill();g.fillStyle=skin;g.beginPath();g.ellipse(6,-855,52,62,0,0,7);g.fill();P([[-10,-830],[56,-830],[48,-772],[0,-760],[-24,-790]],'#16100c');P([[44,-870],[66,-850],[46,-842]],skin);
 g.fillStyle='#fff';g.beginPath();g.ellipse(30,-868,10,6,0,0,7);g.fill();g.fillStyle='#000';g.beginPath();g.arc(33,-868,4,0,7);g.fill();g.strokeStyle='#d9b34a';g.lineWidth=10;g.beginPath();g.arc(0,-858,58,Math.PI*1.08,Math.PI*1.92);g.stroke();g.restore();}
/* dettagli degli arcieri: pieghe e ombre della veste, barba a riccioli, faretra, fascia attorcigliata, scarpe */
function archerDetail(g,x,yb,hgt){const s=hgt/950;g.save();g.translate(x,yb);g.scale(s,s);
 const clip=()=>{g.beginPath();g.moveTo(-78,-770);g.lineTo(62,-775);g.lineTo(58,-540);g.lineTo(100,-40);g.lineTo(-98,-40);g.lineTo(-74,-540);g.closePath();};
 g.save();clip();g.clip();const sh=g.createLinearGradient(-100,0,100,0);sh.addColorStop(0,'rgba(0,0,0,.28)');sh.addColorStop(.35,'rgba(0,0,0,0)');sh.addColorStop(.7,'rgba(255,255,255,.12)');sh.addColorStop(1,'rgba(0,0,0,.25)');g.fillStyle=sh;g.fillRect(-110,-780,220,750);
 g.strokeStyle='rgba(40,25,10,.35)';g.lineWidth=5;for(const fx of [-60,-30,30,62]){g.beginPath();g.moveTo(fx*.6,-520);g.quadraticCurveTo(fx*.9,-300,fx,-44);g.stroke();}
 g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=3;for(const fx of [-45,45]){g.beginPath();g.moveTo(fx*.6,-515);g.quadraticCurveTo(fx*.9,-300,fx+4,-46);g.stroke();}g.restore();
 g.fillStyle='#e9d6a0';for(let k=0;k<11;k++){g.fillRect(-96+k*19,-48,9,8);}
 // faretra con coperchio e nappe
 g.fillStyle='rgba(0,0,0,.25)';g.fillRect(-108,-770,14,360);g.fillStyle='#e6c56a';g.beginPath();g.ellipse(-78,-790,40,16,-.1,0,7);g.fill();g.strokeStyle='#3a2414';g.lineWidth=4;g.stroke();
 for(const tx of [-104,-56]){g.strokeStyle='#8a2a1a';g.lineWidth=5;g.beginPath();g.moveTo(tx,-420);g.lineTo(tx-4,-370);g.stroke();g.fillStyle='#b0402a';g.beginPath();g.ellipse(tx-4,-362,8,12,0,0,7);g.fill();}
 // barba a riccioli e capelli raccolti
 g.fillStyle='#2a1a10';for(let row=0;row<4;row++)for(let k=0;k<4-row%2;k++){g.beginPath();g.arc(-6+k*16+(row%2)*8,-818+row*14,7,0,7);g.fill();}
 g.fillStyle='rgba(255,255,255,.18)';for(let row=0;row<4;row++)for(let k=0;k<3;k++){g.beginPath();g.arc(-8+k*16+(row%2)*8,-821+row*14,2.5,0,7);g.fill();}
 g.fillStyle='#1c120a';for(let k=0;k<5;k++){g.beginPath();g.arc(-52+((k%2)*10),-860+k*14,9,0,7);g.fill();}
 // fascia attorcigliata
 g.strokeStyle='#efe2b8';g.lineWidth=6;for(let k=0;k<7;k++){const an=Math.PI*1.12+k*.11;g.beginPath();g.arc(0,-858,58,an,an+.07);g.stroke();}
 // volto: ombra sotto lo zigomo e orecchio
 g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(14,-835,22,14,0,0,7);g.fill();g.fillStyle='#4a2a16';g.beginPath();g.ellipse(-10,-856,9,14,0,0,7);g.fill();
 // scarpe gialle con laccio
 g.strokeStyle='#7a5a1a';g.lineWidth=4;for(const fx of [40,-50]){g.beginPath();g.moveTo(fx-30,-22);g.lineTo(fx+30,-22);g.stroke();}
 g.restore();}
function archerSil(hg,x,yb,hgt){const s=hgt/950;hg.save();hg.translate(x,yb);hg.scale(s,s);hg.fillStyle='rgba(255,255,255,.42)';hg.beginPath();hg.moveTo(-112,-780);hg.lineTo(100,-790);hg.lineTo(120,-30);hg.lineTo(-100,-30);hg.closePath();hg.fill();hg.beginPath();hg.ellipse(0,-855,64,70,0,0,7);hg.fill();hg.restore();}
function archersTex(){if(TX.arch)return TX.arch;const W=1792,H=1024,r=rng(31);const [c,g]=cv(W,H),[hc,hg]=cv(W,H);g.fillStyle='#1d3a7e';g.fillRect(0,0,W,H);hg.fillStyle='#b4b4b4';hg.fillRect(0,0,W,H);
 for(let i=0;i<4;i++){archer(g,224+i*448,H-34,i%2,930);archerDetail(g,224+i*448,H-34,930);archerSil(hg,224+i*448,H-34,930);}bricks(g,hg,W,H,168,42,r);glazeShine(g,W,H,r);speckle(g,W,H,15000,r,.12,.06);
 const b=document.createElement('canvas');b.width=W;b.height=H;const bg=b.getContext('2d');bg.filter='blur(2px)';bg.drawImage(hc,0,0);const t={map:ctex(c),normal:normalTex(b,3.5),w:3.5,h:2};t.map.wrapT=t.normal.wrapT=THREE.ClampToEdgeWrapping;return TX.arch=t;}
/* leone di mattoni smaltati, come il fregio di Susa: corpo chiaro in rilievo, criniera a ciuffi, coda alzata.
   Il rilievo va anche nella mappa delle altezze (hg) per la normal map. */
function lion(g,x,y,hg){const ol='#3a2610',LW=6;
 const body=(c)=>{c.beginPath();c.moveTo(-395,-10);c.bezierCurveTo(-385,-95,-250,-118,-70,-112);c.bezierCurveTo(60,-108,170,-118,236,-70);c.bezierCurveTo(268,-20,262,70,214,108);
  c.bezierCurveTo(120,132,-40,128,-190,120);c.bezierCurveTo(-300,116,-400,90,-395,-10);c.closePath();};
 const leg=(c,x0,top,len,fw,k)=>{c.beginPath();c.moveTo(x0-40,top);c.quadraticCurveTo(x0-58+k*.3,top+len*.45,x0-30+k,top+len*.62);c.lineTo(x0-26+k*.6,top+len*.9);c.lineTo(x0-30+k*.4,top+len);c.lineTo(x0+44+fw,top+len);
  c.quadraticCurveTo(x0+50+fw,top+len*.93,x0+18+k*.4,top+len*.88);c.lineTo(x0+14+k,top+len*.6);c.quadraticCurveTo(x0+38,top+len*.35,x0+44,top);c.closePath();};
 const head=(c)=>{c.beginPath();c.moveTo(250,-150);c.bezierCurveTo(300,-185,372,-172,402,-128);c.lineTo(462,-104);c.bezierCurveTo(478,-90,474,-64,456,-58);c.lineTo(420,-52);c.lineTo(452,-30);c.bezierCurveTo(440,-8,400,-8,372,-22);c.bezierCurveTo(330,-10,280,-40,262,-80);c.closePath();};
 const tail=(c,w)=>{c.beginPath();c.moveTo(-385,-30);c.bezierCurveTo(-470,-40,-520,-140,-470,-215);c.lineWidth=w;c.stroke();};
 const LG=[[-330,40,215,10,-14],[-215,52,200,6,16],[95,60,195,14,22],[190,48,206,10,-10]];
 for(const [c,isH] of [[g,0],[hg,1]]){if(!c)continue;c.save();c.translate(x,y);c.lineJoin=c.lineCap='round';
  if(isH){c.fillStyle='rgba(255,255,255,.32)';c.strokeStyle='rgba(255,255,255,.32)';tail(c,30);for(const l of LG){leg(c,...l);c.fill();}body(c);c.fill();head(c);c.fill();c.beginPath();c.ellipse(205,-70,150,150,-.25,0,7);c.fill();
   const rg=c.createRadialGradient(-80,0,10,-80,0,330);rg.addColorStop(0,'rgba(255,255,255,.35)');rg.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=rg;body(c);c.fill();c.restore();continue;}
  // coda
  c.strokeStyle=ol;tail(c,22);c.strokeStyle='#e8d7a6';tail(c,12);c.fillStyle='#3f7d8f';c.beginPath();c.ellipse(-466,-226,24,40,.35,0,7);c.fill();c.lineWidth=LW;c.strokeStyle=ol;c.stroke();
  // zampe lontane più scure
  for(const [i,l] of LG.entries()){leg(c,...l);const lg=c.createLinearGradient(0,l[1],0,l[1]+l[2]);const far=i===1||i===3;lg.addColorStop(0,far?'#cdb57c':'#ead9a6');lg.addColorStop(1,far?'#a88f5a':'#cdb37a');c.fillStyle=lg;c.fill();c.lineWidth=LW;c.strokeStyle=ol;c.stroke();
   c.fillStyle=ol;for(let k=0;k<3;k++){c.beginPath();c.arc(l[0]+28+l[3]-k*16,l[1]+l[2]-6,3,0,7);c.fill();}}
  // corpo con volume
  body(c);const bg=c.createLinearGradient(0,-120,0,130);bg.addColorStop(0,'#f4e7bf');bg.addColorStop(.55,'#e3cf98');bg.addColorStop(1,'#c4a96c');c.fillStyle=bg;c.fill();
  c.save();body(c);c.clip();for(const [cx,cy,rr] of [[-270,10,170],[110,-10,150]]){const rg=c.createRadialGradient(cx-30,cy-50,10,cx,cy,rr);rg.addColorStop(0,'rgba(255,250,230,.55)');rg.addColorStop(1,'rgba(255,250,230,0)');c.fillStyle=rg;c.fillRect(cx-rr,cy-rr,rr*2,rr*2);}
  c.strokeStyle='rgba(90,60,25,.55)';c.lineWidth=4;for(const pth of [[[-330,-30],[-270,-70],[-200,-40]],[[-300,60],[-250,20],[-180,40]],[[60,-40],[110,0],[90,70]],[[-120,95],[-40,110],[40,100]]]){c.beginPath();c.moveTo(...pth[0]);c.quadraticCurveTo(...pth[1],...pth[2]);c.stroke();}
  c.strokeStyle='rgba(90,60,25,.35)';c.lineWidth=3;for(let k=0;k<6;k++){c.beginPath();c.moveTo(-120+k*34,70);c.quadraticCurveTo(-110+k*34,92,-128+k*34,112);c.stroke();}c.restore();
  body(c);c.lineWidth=LW;c.strokeStyle=ol;c.stroke();
  // criniera a ciuffi: giallo con bordi verde-azzurro
  const mane=(cc)=>{cc.beginPath();cc.moveTo(262,-150);cc.bezierCurveTo(200,-168,120,-140,98,-80);cc.bezierCurveTo(80,-20,96,60,150,112);cc.bezierCurveTo(200,118,238,90,254,40);cc.bezierCurveTo(268,-10,280,-80,262,-150);cc.closePath();};
  mane(c);const mg=c.createLinearGradient(100,-150,260,110);mg.addColorStop(0,'#b88a34');mg.addColorStop(1,'#8a6424');c.fillStyle=mg;c.fill();c.lineWidth=LW;c.strokeStyle=ol;c.stroke();
  c.save();mane(c);c.clip();for(let row=0;row<9;row++)for(let k=0;k<6;k++){const tx=262-k*30-(row%2)*15,ty=-150+row*30;c.save();c.translate(tx,ty);c.rotate(.55);
   c.beginPath();c.moveTo(-14,-18);c.quadraticCurveTo(-20,14,8,34);c.quadraticCurveTo(22,6,14,-18);c.closePath();const tg=c.createLinearGradient(0,-18,0,34);tg.addColorStop(0,'#f0d27a');tg.addColorStop(.7,'#c99a3e');tg.addColorStop(1,'#3e7f8c');c.fillStyle=tg;c.fill();c.lineWidth=3;c.strokeStyle='rgba(58,38,16,.85)';c.stroke();c.restore();}c.restore();
  // testa
  head(c);const hg2=c.createLinearGradient(250,-180,460,-20);hg2.addColorStop(0,'#f2e4bb');hg2.addColorStop(1,'#cfb67e');c.fillStyle=hg2;c.fill();c.lineWidth=LW;c.strokeStyle=ol;c.stroke();
  c.fillStyle='#7a1d14';c.beginPath();c.moveTo(420,-52);c.lineTo(456,-58);c.lineTo(452,-32);c.closePath();c.fill();c.fillStyle='#f6f1e0';for(const [a,b] of [[428,-54],[444,-56]]){c.beginPath();c.moveTo(a,b);c.lineTo(a+6,b+12);c.lineTo(a+12,b-1);c.fill();}
  c.fillStyle='#e9dcb2';c.beginPath();c.ellipse(300,-162,22,16,-.5,0,7);c.fill();c.lineWidth=4;c.strokeStyle=ol;c.stroke();
  c.fillStyle='#fff8e0';c.beginPath();c.ellipse(372,-128,15,9,-.25,0,7);c.fill();c.fillStyle='#2a1a0c';c.beginPath();c.arc(376,-128,6,0,7);c.fill();c.strokeStyle=ol;c.lineWidth=4;c.beginPath();c.moveTo(352,-142);c.quadraticCurveTo(375,-150,396,-138);c.stroke();
  c.beginPath();c.moveTo(452,-102);c.quadraticCurveTo(430,-92,420,-80);c.stroke();for(let k=0;k<3;k++){c.fillStyle=ol;c.beginPath();c.arc(410+k*12,-92+k*4,2.5,0,7);c.fill();}
  c.restore();}}
function lionsTex(){if(TX.lion)return TX.lion;const W=1280,H=640,r=rng(41);const [c,g]=cv(W,H),[hc,hg]=cv(W,H);g.fillStyle='#2a8784';g.fillRect(0,0,W,H);hg.fillStyle='#b0b0b0';hg.fillRect(0,0,W,H);
 lion(g,690,330,hg);bricks(g,hg,W,H,160,40,r);glazeShine(g,W,H,r);speckle(g,W,H,9000,r,.12,.06);
 const b=document.createElement('canvas');b.width=W;b.height=H;const bg=b.getContext('2d');bg.filter='blur(2px)';bg.drawImage(hc,0,0);const t={map:ctex(c),normal:normalTex(b,3.5),w:2.5,h:1.2};t.map.wrapT=t.normal.wrapT=THREE.ClampToEdgeWrapping;return TX.lion=t;}
function borderTex(){if(TX.bord)return TX.bord;const W=512,H=128,r=rng(53);const [c,g]=cv(W,H),[hc,hg]=cv(W,H);g.fillStyle='#1d3a7e';g.fillRect(0,0,W,H);hg.fillStyle='#a0a0a0';hg.fillRect(0,0,W,H);
 g.fillStyle='#c8a04a';g.fillRect(0,0,W,10);g.fillRect(0,H-10,W,10);for(let i=0;i<4;i++){const cx=64+i*128,cy=H/2;for(let k=0;k<8;k++){const a=k*Math.PI/4;g.fillStyle='#efe6cc';g.beginPath();g.ellipse(cx+Math.cos(a)*24,cy+Math.sin(a)*24,16,9,a,0,7);g.fill();}g.fillStyle='#d9a33a';g.beginPath();g.arc(cx,cy,13,0,7);g.fill();g.fillStyle='#2a8784';g.beginPath();g.moveTo(cx+52,cy);g.lineTo(cx+64,cy-22);g.lineTo(cx+76,cy);g.lineTo(cx+64,cy+22);g.fill();hg.fillStyle='rgba(255,255,255,.4)';hg.beginPath();hg.arc(cx,cy,44,0,7);hg.fill();}
 bricks(g,hg,W,H,128,32,r);speckle(g,W,H,4000,r,.12,.06);const t={map:ctex(c),normal:normalTex(hc,2.5),w:1,h:.25};t.map.wrapT=t.normal.wrapT=THREE.ClampToEdgeWrapping;return TX.bord=t;}
function dadoTex(){if(TX.dado)return TX.dado;const N=512,r=rng(61);const [c,g]=cv(N,N),[hc,hg]=cv(N,N);g.fillStyle='#3d3a35';g.fillRect(0,0,N,N);hg.fillStyle='#909090';hg.fillRect(0,0,N,N);for(let x=0;x<N;x+=128){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,0,4,N);hg.fillStyle='#202020';hg.fillRect(x,0,5,N);}g.fillStyle='rgba(0,0,0,.4)';g.fillRect(0,N-6,N,6);blotch(g,N,N,40,r,'90,85,75',.3);speckle(g,N,N,16000,r,.2,.08);return TX.dado={map:ctex(c),normal:normalTex(hc,2),w:2,h:1};}
/* materiali */
const MX={};
function mStd(key,o){return MX[key]||(MX[key]=new THREE.MeshStandardMaterial(o));}
const mPlaster=()=>mPBR('calce');
const mStone=()=>mPBR('lastre','#f2e8d6');
const mFloor=()=>mPBR('lastre','#c8bca8');
const mWood=()=>mPBR('cedro');
const mGold=()=>mStd('gold',{color:'#caa04a',metalness:.9,roughness:.32});
const mBronze=()=>mStd('bronze',{color:'#7a5230',metalness:.75,roughness:.42});
const mClay=()=>mStd('clay',{color:'#a65f36',roughness:.85});
const mCloth=c=>mPBR('tessuto',c);
function mBand(t,key){return mStd('band'+key,{map:t.map,normalMap:t.normal,roughness:.38,metalness:0});}
/* geometria con UV in metri */
function uvBox(w,h,d,tm=2){const g=new THREE.BoxGeometry(w,h,d);const uv=g.attributes.uv;const dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let k=0;k<4;k++){const i=f*4+k;uv.setXY(i,uv.getX(i)*dims[f][0]/tm,uv.getY(i)*dims[f][1]/tm);}return g;}
function boxM(x,y,z,w,h,d,mat,solid=true,tm=2){const m=new THREE.Mesh(uvBox(w,h,d,tm),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;world.add(m);if(solid)m.userData.col=addCol(x-w/2,x+w/2,z-d/2,z+d/2);return m;}
function wallM(x0,z0,x1,z1,h,mat,y0=0,t=.5,solid=true){if(z0===z1)return boxM((x0+x1)/2,y0+h/2,z0,Math.abs(x1-x0),h,t,mat,solid&&y0===0);return boxM(x0,y0+h/2,(z0+z1)/2,t,h,Math.abs(z1-z0),mat,solid&&y0===0);}
function floorM(x0,z0,x1,z1,y=0,tex='pavement'){FLOORS.push([Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),tex]);const w=x1-x0,d=z1-z0;const g=new THREE.PlaneGeometry(w,d);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/4,uv.getY(i)*d/4);const m=new THREE.Mesh(g,mPBR(tex,tex==='pavement'?'#ece4d8':'#ffffff'));m.rotation.x=-Math.PI/2;m.position.set((x0+x1)/2,y+.005,(z0+z1)/2);m.receiveShadow=true;world.add(m);return m;}
/* fregio su una parete: rot 0 = faccia verso +z */
const BANDS=()=>[[dadoTex(),0,1,'dado'],[borderTex(),1,.25,'b'],[lionsTex(),1.25,1.2,'lion'],[borderTex(),2.45,.25,'b'],[archersTex(),2.7,2,'arch'],[borderTex(),4.7,.25,'b']];
function frieze(cx,cz,L,rot){for(const [t,y0,h,k] of BANDS()){const g=new THREE.PlaneGeometry(L,h);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*L/t.w);const m=new THREE.Mesh(g,mBand(t,k));m.position.set(cx,y0+h/2,cz);m.rotation.y=rot;m.receiveShadow=true;world.add(m);}}
/* ===== Personaggi ===== */
const CHAR={
 'Neemia':{robe:'#2c4a78',sash:'#c8a04a',hat:'turban',hatC:'#e9dfc6',beard:'#2a1c12'},
 'Hanàni':{robe:'#6b7a44',sash:'#8a5a2a',hat:'cloth',hatC:'#d8ccb0',beard:'#3a2a1a'},
 'Uomo di Giuda':{robe:'#8a6a48',sash:'#5a3a22',hat:'cloth',hatC:'#cfc2a4',beard:'#2a1c12'},
 'Altro uomo di Giuda':{robe:'#5e5578',sash:'#8a6a3a',hat:'cloth',hatC:'#e0d6bc',beard:'#4a3624'},
 'Re Artasèrse':{robe:'#5a1e4a',sash:'#caa04a',hat:'kingcap',beard:'#1a120c',sleeves:1,tall:1.06},
 'Regina':{robe:'#7a3a5a',sash:'#caa04a',hat:'veil',hatC:'#d9c6a0',beard:null,sleeves:1},
 'Scorta':{robe:'#6a5a38',sash:'#3a2a1a',hat:'persian',beard:'#1a120c',sleeves:1,spear:1},
 'Guardia':{robe:'#5f6a3e',sash:'#c8a04a',hat:'fillet',hatC:'#e2d6b8',beard:'#1a120c',sleeves:1,spear:1,bow:1},
 'Tobia':{robe:'#7a3020',sash:'#3a2414',hat:'cloth',hatC:'#a88a6a',beard:'#2a1a10'},
 'Semaia':{robe:'#4a3a5e',sash:'#a08050',hat:'cloth',hatC:'#cbbf9f',beard:'#3a2a1a'},
 'Suonatore di corno':{robe:'#8a6a2a',sash:'#4a3018',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12',horn:1,sword:1}
};
const GEO={};
function person(o){const g=new THREE.Group();g.userData.look=o;const sk=mStd('skin',{color:'#c08a60',roughness:.6}),tall=o.tall||1,dy=o.sit?-.5:0;
 const prof=[[0,0],[.37,0],[.35,.2],[.31,.55],[.25,.9],[.23,.99],[.26,1.1],[.28,1.22],[.25,1.34],[.13,1.42],[.06,1.46],[0,1.46]];
 const body=o.sit?new THREE.Mesh(GEO.bodyS||(GEO.bodyS=new THREE.LatheGeometry([[0,.9],[.27,.9],[.26,1.1],[.28,1.22],[.25,1.34],[.13,1.42],[.06,1.46],[0,1.46]].map(p=>new THREE.Vector2(p[0],p[1])),32)),mCloth(o.robe)):new THREE.Mesh(GEO.body||(GEO.body=new THREE.LatheGeometry(prof.map(p=>new THREE.Vector2(p[0],p[1])),32)),mCloth(o.robe));body.scale.set(1,tall,.78);body.position.y=dy;g.add(body);
 if(o.sit){const C=mCloth(o.robe);const lap=new THREE.Mesh(GEO.lap||(GEO.lap=new THREE.BoxGeometry(.54,.22,.6)),C);lap.position.set(0,.5,.2);g.add(lap);const sh=new THREE.Mesh(GEO.shin||(GEO.shin=new THREE.BoxGeometry(.48,.48,.18)),C);sh.position.set(0,.25,.46);g.add(sh);for(const sx of [-1,1]){const f=new THREE.Mesh(GEO.foot||(GEO.foot=new THREE.BoxGeometry(.1,.06,.22)),mStd('leather',{color:'#4a3220'}));f.position.set(sx*.11,.03,.56);g.add(f);}}
 const sash=new THREE.Mesh(GEO.sash||(GEO.sash=new THREE.TorusGeometry(.235,.035,8,32)),mStd('sa'+o.sash,{color:o.sash,roughness:.6,metalness:o.sash==='#caa04a'||o.sash==='#c8a04a'?.6:0}));sash.rotation.x=Math.PI/2;sash.position.y=1.0*tall+dy;sash.scale.set(1,.78,1);g.add(sash);
 const neck=new THREE.Mesh(GEO.neck||(GEO.neck=new THREE.CylinderGeometry(.05,.06,.12,12)),sk);neck.position.y=1.5*tall+dy;g.add(neck);
 const head=new THREE.Group();head.position.y=1.63*tall+dy;g.add(head);
 const sk2=new THREE.Mesh(GEO.head||(GEO.head=new THREE.SphereGeometry(.115,24,18)),sk);sk2.scale.set(.95,1.12,1.02);head.add(sk2);
 const nose=new THREE.Mesh(GEO.nose||(GEO.nose=new THREE.ConeGeometry(.022,.06,8)),sk);nose.rotation.x=Math.PI/2;nose.position.set(0,-.005,.115);head.add(nose);
 for(const sx of [-1,1]){const e=new THREE.Mesh(GEO.eye||(GEO.eye=new THREE.SphereGeometry(.014,8,6)),mStd('eye',{color:'#1a120c',roughness:.3}));e.position.set(sx*.04,.025,.098);head.add(e);}
 {const LB=mStd('lips',{color:'#8a4a3a',roughness:.6}),BR=mStd('brow',{color:o.beard||'#2a1c12',roughness:.9});
  for(const sx of [-1,1]){const ear=new THREE.Mesh(GEO.ear||(GEO.ear=new THREE.SphereGeometry(.028,8,6)),sk);ear.scale.set(.45,1,.8);ear.position.set(sx*.108,.0,-.005);head.add(ear);
   const br=new THREE.Mesh(GEO.brow||(GEO.brow=new THREE.BoxGeometry(.042,.009,.012)),BR);br.position.set(sx*.041,.052,.103);br.rotation.z=-sx*.12;head.add(br);}
  const mo=new THREE.Mesh(GEO.mouth||(GEO.mouth=new THREE.BoxGeometry(.04,.009,.01)),LB);mo.position.set(0,-.052,.106);head.add(mo);head.userData.mouth=mo;}
 if(o.beard){const b=new THREE.Mesh(GEO.beard||(GEO.beard=new THREE.SphereGeometry(.1,16,12)),mStd('bd'+o.beard,{color:o.beard,roughness:.95}));b.scale.set(.95,1.25,.75);b.position.set(0,-.1,.05);head.add(b);const hr=new THREE.Mesh(GEO.head,mStd('bd'+o.beard,{color:o.beard,roughness:.95}));hr.scale.set(1,1.05,1.02);hr.position.set(0,.02,-.03);head.add(hr);}
 const hatM=mStd('h'+(o.hatC||o.hat),{color:o.hatC||'#5a4632',roughness:.85,map:clothTex()});
 if(o.hat==='turban'){const t=new THREE.Mesh(GEO.tur||(GEO.tur=new THREE.TorusGeometry(.1,.05,10,24)),hatM);t.rotation.x=Math.PI/2;t.position.y=.08;head.add(t);const c=new THREE.Mesh(GEO.cap||(GEO.cap=new THREE.SphereGeometry(.105,16,10,0,Math.PI*2,0,Math.PI/2)),hatM);c.position.y=.1;head.add(c);}
 if(o.hat==='cloth'){const c=new THREE.Mesh(GEO.cap||(GEO.cap=new THREE.SphereGeometry(.105,16,10,0,Math.PI*2,0,Math.PI/2)),hatM);c.scale.set(1.15,1.1,1.15);c.position.y=.04;head.add(c);const d=new THREE.Mesh(GEO.drape||(GEO.drape=new THREE.BoxGeometry(.24,.3,.04)),hatM);d.position.set(0,-.1,-.11);head.add(d);const band=new THREE.Mesh(GEO.band||(GEO.band=new THREE.TorusGeometry(.118,.014,6,24)),mStd('band',{color:'#3a2a1a'}));band.rotation.x=Math.PI/2;band.position.y=.06;head.add(band);}
 if(o.hat==='veil'){const c=new THREE.Mesh(GEO.cap||(GEO.cap=new THREE.SphereGeometry(.105,16,10,0,Math.PI*2,0,Math.PI/2)),hatM);c.scale.set(1.2,1.15,1.2);c.position.y=.03;head.add(c);const d=new THREE.Mesh(GEO.veil||(GEO.veil=new THREE.CylinderGeometry(.13,.24,.62,18,1,true,Math.PI*.55,Math.PI*1.9)),mStd('velo'+(o.hatC||''),{color:o.hatC||'#d8ccb0',roughness:.9,map:clothTex(),side:THREE.DoubleSide}));d.position.set(0,-.24,-.02);head.add(d);}
 if(o.hat==='persian'){const h=new THREE.Mesh(GEO.ph||(GEO.ph=new THREE.CylinderGeometry(.115,.105,.3,20)),mStd('ph',{color:'#4a3a28',roughness:.8,map:clothTex()}));h.position.y=.2;head.add(h);}
 if(o.hat==='crown'){const h=new THREE.Mesh(GEO.cr||(GEO.cr=new THREE.CylinderGeometry(.12,.11,.24,24)),mGold());h.position.y=.18;head.add(h);for(let i=0;i<8;i++){const k=new THREE.Mesh(GEO.crk||(GEO.crk=new THREE.BoxGeometry(.05,.06,.03)),mGold());const a=i/8*Math.PI*2;k.position.set(Math.sin(a)*.115,.32,Math.cos(a)*.115);k.rotation.y=a;head.add(k);}}
 /* re persiano: cappello rigido di feltro con fascia blu e bianca (Perspicacia, «Corona») */
 if(o.hat==='kingcap'){const h=new THREE.Mesh(GEO.kc||(GEO.kc=new THREE.CylinderGeometry(.128,.112,.3,28)),mStd('kingfelt',{color:'#ece2cc',roughness:.95,map:clothTex()}));h.position.y=.2;head.add(h);
  const top=new THREE.Mesh(GEO.kct||(GEO.kct=new THREE.CylinderGeometry(.1,.128,.025,28)),mStd('kingfelt',{}));top.position.y=.36;head.add(top);
  const bl=new THREE.Mesh(GEO.kb||(GEO.kb=new THREE.CylinderGeometry(.118,.118,.045,28,1,true)),mStd('diaBlue',{color:'#2a4f9e',roughness:.6,side:THREE.DoubleSide}));bl.scale.setScalar(1.06);bl.position.y=.085;head.add(bl);
  const wh=new THREE.Mesh(GEO.kb,mStd('diaWhite',{color:'#f4f1ea',roughness:.6,side:THREE.DoubleSide}));wh.scale.setScalar(1.065);wh.position.y=.13;head.add(wh);
  for(const sx of [-1,1]){const t=new THREE.Mesh(GEO.kbt||(GEO.kbt=new THREE.BoxGeometry(.03,.22,.008)),mStd(sx<0?'diaBlue':'diaWhite',{}));t.position.set(sx*.025,-.04,-.125);t.rotation.z=sx*.08;head.add(t);}}
 /* guardie di Susa: fascia attorcigliata sui capelli (fregio degli arcieri) */
 if(o.hat==='fillet'){const hr=new THREE.Mesh(GEO.cap||(GEO.cap=new THREE.SphereGeometry(.105,16,10,0,Math.PI*2,0,Math.PI/2)),mStd('bd'+o.beard,{color:o.beard,roughness:.95}));hr.scale.set(1.12,1.05,1.12);hr.position.y=.03;head.add(hr);
  for(const [dy2,rz] of [[.07,.12],[.085,-.12]]){const f=new THREE.Mesh(GEO.fil||(GEO.fil=new THREE.TorusGeometry(.12,.013,6,32)),mStd('fil'+o.hatC,{color:o.hatC,roughness:.8}));f.rotation.set(Math.PI/2,rz*.25,0);f.position.y=dy2;head.add(f);}
  const knot=new THREE.Mesh(GEO.filk||(GEO.filk=new THREE.BoxGeometry(.03,.14,.01)),mStd('fil'+o.hatC,{}));knot.position.set(0,-.01,-.125);head.add(knot);}
 if(o.hat==='veil'){const v=new THREE.Mesh(GEO.veil||(GEO.veil=new THREE.LatheGeometry([[0,.2],[.12,.17],[.15,.05],[.16,-.15],[.2,-.35],[.24,-.5]].map(p=>new THREE.Vector2(p[0],p[1])),24,Math.PI*.6,Math.PI*1.8)),mStd('veil',{color:o.hatC,roughness:.9,side:THREE.DoubleSide,map:clothTex()}));head.add(v);const c=new THREE.Mesh(GEO.cr||(GEO.cr=new THREE.CylinderGeometry(.12,.11,.24,24)),mGold());c.scale.set(.95,.18,.95);c.position.y=.1;head.add(c);}
 const arms=[];for(const sx of [-1,1]){const a=new THREE.Group();a.position.set(sx*.3,1.33*tall+dy,0);g.add(a);const sl=new THREE.Mesh(o.sleeves?(GEO.sl2||(GEO.sl2=new THREE.CylinderGeometry(.07,.14,.56,14))):(GEO.sl||(GEO.sl=new THREE.CylinderGeometry(.065,.08,.56,12))),mCloth(o.robe));sl.position.y=-.28;a.add(sl);const hd=new THREE.Mesh(GEO.hand||(GEO.hand=new THREE.SphereGeometry(.05,10,8)),sk);hd.position.y=-.6;a.add(hd);a.rotation.z=sx*.1;if(o.sit){a.rotation.x=-1.45;a.rotation.z=sx*.05;}if(o.read){a.rotation.x=-1.2;a.rotation.z=-sx*.18;}arms.push(a);}
 if(o.sit){const pen=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.25,6),mStd('reed',{color:'#9a8a5a'}));pen.position.set(.08,-.62,.05);pen.rotation.x=.5;arms[1].add(pen);}
 if(o.read){const sc=new THREE.Mesh(new THREE.PlaneGeometry(.46,.62),mStd('writ2',{map:writtenTex(),roughness:.85,side:THREE.DoubleSide}));sc.position.set(0,1.22,.6);sc.rotation.x=-.35;g.add(sc);for(const sy of [-1,1]){const rl=new THREE.Mesh(GEO.scr,mStd('papyrus',{color:'#d9c69a',roughness:.8}));rl.scale.set(1.1,1.25,1.1);rl.rotation.z=Math.PI/2;rl.position.set(0,1.22+sy*.29*Math.cos(.35),.6+sy*.29*Math.sin(.35)*.95);g.add(rl);}}
 if(o.spear||o.spearL){const R=o.spearL?0:1,sx=o.spearL?-1:1;arms[R].rotation.x=-.35;const sp=new THREE.Group();sp.position.set(sx*.34,0,.22);g.add(sp);const s=new THREE.Mesh(GEO.sp||(GEO.sp=new THREE.CylinderGeometry(.015,.015,2.5,8)),mWood());s.position.y=1.25;sp.add(s);const tip=new THREE.Mesh(GEO.tip||(GEO.tip=new THREE.ConeGeometry(.035,.18,8)),mStd('steel',{color:'#b8bcc0',metalness:.9,roughness:.3}));tip.position.y=2.58;sp.add(tip);const ball=new THREE.Mesh(GEO.ball||(GEO.ball=new THREE.SphereGeometry(.05,10,8)),mStd('steel',{}));ball.position.y=.05;sp.add(ball);}
 /* spada corta nel fodero, legata al fianco sinistro (Ne 4:18) */
 if(o.sword){const sw=new THREE.Group();sw.position.set(-.16,.99*tall+dy,.2);sw.rotation.set(.18,0,-.6);g.add(sw);
  const sc=new THREE.Mesh(GEO.scab||(GEO.scab=new THREE.BoxGeometry(.06,.5,.025)),mStd('leather',{color:'#4a3220'}));sc.position.y=-.25;sw.add(sc);
  const tipc=new THREE.Mesh(GEO.scabt||(GEO.scabt=new THREE.ConeGeometry(.032,.06,4)),mStd('leather',{}));tipc.rotation.set(Math.PI,Math.PI/4,0);tipc.scale.set(1,1,.45);tipc.position.y=-.53;sw.add(tipc);
  const gd=new THREE.Mesh(GEO.guard||(GEO.guard=new THREE.BoxGeometry(.12,.025,.04)),mStd('bronze',{color:'#9a7a44',metalness:.8,roughness:.4}));gd.position.y=.01;sw.add(gd);
  const gr=new THREE.Mesh(GEO.grip||(GEO.grip=new THREE.CylinderGeometry(.018,.018,.11,8)),mWood());gr.position.y=.07;sw.add(gr);
  const pm=new THREE.Mesh(GEO.pomm||(GEO.pomm=new THREE.SphereGeometry(.026,8,6)),mStd('bronze',{}));pm.position.y=.135;sw.add(pm);}
 /* arco composito sulla spalla e faretra sulla schiena (arcieri di Susa) */
 if(o.bow){const bw=new THREE.Group();bw.position.set(0,1.18*tall+dy,-.2);bw.rotation.set(0,0,.55);g.add(bw);
  const arc=new THREE.Mesh(GEO.bowA||(GEO.bowA=new THREE.TorusGeometry(.5,.016,6,32,2.1)),mStd('bowwood',{color:'#5a3a1e',roughness:.6}));arc.rotation.z=Math.PI/2-1.05;bw.add(arc);
  const str=new THREE.Mesh(GEO.bowS||(GEO.bowS=new THREE.CylinderGeometry(.003,.003,.87,4)),mStd('linen',{color:'#e8dfc8'}));str.position.x=.43;bw.add(str);
  const qv=new THREE.Group();qv.position.set(.13,1.0*tall+dy,-.21);qv.rotation.set(-.12,0,-.35);g.add(qv);
  const q=new THREE.Mesh(GEO.quiv||(GEO.quiv=new THREE.CylinderGeometry(.055,.045,.62,12)),mStd('quiver',{color:'#7a5230',roughness:.7}));qv.add(q);
  for(let i=0;i<5;i++){const a=new THREE.Mesh(GEO.arrow||(GEO.arrow=new THREE.CylinderGeometry(.006,.006,.2,4)),mStd('fletch',{color:i%2?'#e2d8c0':'#9a3a2a'}));a.position.set(Math.sin(i*1.3)*.025,.4,Math.cos(i*1.3)*.025);qv.add(a);}}
 if(o.horn){const h=new THREE.Mesh(GEO.horn||(GEO.horn=new THREE.TorusGeometry(.18,.03,8,16,Math.PI)),mStd('horn',{color:'#d9c89a',roughness:.5}));h.position.set(.36,1.05,.08);h.rotation.set(0,Math.PI/2,.4);g.add(h);}
 /* sandali e mantello: il mantello degli israeliti ha le frange con il cordone azzurro (Nu 15:38) */
 let feet=null;if(!o.sit){feet=[];const LE=mStd('leather',{color:'#4a3220'});for(const sx of [-1,1]){const f=new THREE.Group();f.position.set(sx*.1,0,.15);
  const so=new THREE.Mesh(GEO.sole||(GEO.sole=new THREE.BoxGeometry(.1,.022,.25)),LE);so.position.set(0,.011,.03);f.add(so);
  const ft=new THREE.Mesh(GEO.ft||(GEO.ft=new THREE.BoxGeometry(.08,.05,.19)),sk);ft.position.set(0,.045,.04);f.add(ft);
  const st=new THREE.Mesh(GEO.strap||(GEO.strap=new THREE.BoxGeometry(.088,.018,.028)),LE);st.position.set(0,.068,.08);f.add(st);g.add(f);feet.push(f);}}
 const persian=['persian','kingcap','fillet','crown'].includes(o.hat);
 if(!o.sit&&!persian&&o.mantle!==false){const mc=o.mantle||('#'+new THREE.Color(o.robe).multiplyScalar(.72).getHexString());
  const ml=new THREE.Mesh(GEO.mant||(GEO.mant=new THREE.LatheGeometry([[.3,.36],[.31,.6],[.3,.9],[.305,1.15],[.31,1.3],[.21,1.41]].map(p=>new THREE.Vector2(p[0],p[1])),28,Math.PI-2.15,4.3)),mCloth(mc));
  ml.material=ml.material.clone();ml.material.side=THREE.DoubleSide;ml.scale.set(1.04,tall,.8);ml.position.y=dy;g.add(ml);
  if(!o.noTassel){const W=mStd('frangia',{color:'#efe8d8',roughness:.9}),B=mStd('cordoneAzzurro',{color:'#2c5aa0',roughness:.6});
   for(const ph of [Math.PI-2.15,Math.PI+2.15]){const x=Math.sin(ph)*.31*1.04,z=Math.cos(ph)*.31*.8;const t=new THREE.Mesh(GEO.tas||(GEO.tas=new THREE.CylinderGeometry(.012,.02,.13,6)),W);t.position.set(x,.3*tall+dy,z);g.add(t);
    const bl=new THREE.Mesh(GEO.tasb||(GEO.tasb=new THREE.CylinderGeometry(.016,.016,.025,6)),B);bl.position.set(x,.35*tall+dy,z);g.add(bl);}}}
 g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});
 const busy=[!!(o.sit||o.read||o.spearL||o.basket),!!(o.sit||o.read||(o.spear&&!o.spearL)||o.basket)];
 g.userData={body,head,arms,tall,feet,sit:!!o.sit,busy,armBase:arms.map(a=>({x:a.rotation.x,z:a.rotation.z}))};return g;}
let NPCS=[];
/* ===== Personaggi 3D (modelli generati e alleggeriti: ~48.000 triangoli, texture 1024 WebP, compressione meshopt) =====
   Finché il modello non è caricato resta la figura semplice; se il file manca, resta quella. */
const CHARGLB={'Guardia':['scorta',1.78],/* le guardie del palazzo di Susa: soldati persiani come la scorta */'Re Artasèrse':['re_artaserse',1.8],'Regina':['regina',1.66],'Hanàni':['hanani',1.72],'Uomo di Giuda':['uomo_di_giuda',1.7],'Altro uomo di Giuda':['uomo_di_giuda_2',1.68],'Scorta':['scorta',1.78],'Scriba':['scriba',1.7],'Tobia':['tobia',1.74],'Semaia':['semaia',1.72],'Suonatore di corno':['suonatore_corno',1.74],
 'Sanballat':['sanballat',1.74],'Ghesem':['ghesem',1.76],'Giudei poveri':['giudei_poveri',1.7],'Levita cantore':['levita_cantore',1.72],
 'Primo messaggero':['messaggero',1.72],'Secondo messaggero':['messaggero',1.7],'Terzo messaggero':['messaggero',1.74]};
function charFor(name){if(name==='Neemia')return S.zone==='A'?['neemia_coppiere',1.76]:['neemia_governatore',1.77];return CHARGLB[name];}
try{MeshoptDecoder.useWorkers&&MeshoptDecoder.useWorkers(2);}catch(e){}// decodifica fuori dal thread principale
const CHL=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),CHCACHE={};
/* versione PC: i modelli con una copia ad alta risoluzione (HDSET) si caricano da assets/<cartella>_hd; se manca o non si carica, si usa quella leggera */
const HDSET=new Set(["kit/c_fond_a","kit/c_fond_b","kit/c_meta_a","kit/c_meta_b","kit/c_fine_a","kit/c_fine_b","kit/ponteggio_3","kit/ponteggio_5","kit/rampa","kit/dritto_a","kit/dritto_b","kit/dritto_c","kit/breccia","kit/porta","kit/torre","kit/roccia_a","kit/roccia_b","kit/roccia_c","characters/costruttore_anim","characters/eliasib_anim","characters/sacerdote_anim","characters/esdra_anim","characters/nobile_anim","characters/macinatrice_anim","characters/bambina_anim","characters/scriba_seduto_anim","characters/sacerdote_tromba_anim","characters/servitore_anim","characters/artigiano_anim","characters/bambino_pietre_anim","characters/bambino_giara_anim","characters/ghesem_anim","characters/giudei_poveri","characters/giudei_poveri_lo","characters/guardia_mura_anim","characters/hanani_anim","characters/levita_cantore_anim","characters/messaggero_anim","characters/neemia_coppiere_anim","characters/neemia_governatore_anim","characters/portatore_anim","characters/portatrice_anim","characters/re_artaserse_anim","characters/regina_anim","characters/sanballat_anim","characters/scorta_anim","characters/scriba_anim","characters/semaia_anim","characters/suonatore_corno","characters/suonatore_corno_lo","characters/tobia_anim","characters/uomo_di_giuda_2_anim","characters/uomo_di_giuda_anim","props/arco_faretra","props/attrezzi_muratore","props/battenti_porta_pesci","props/cesta_macerie","props/colonna_persiana","props/conci_pietra","props/corno_montone","props/cumuli_macerie","props/impalcature","props/lancia","props/rotoli_archivio","props/rotolo_sigillo","props/scala_pioli","props/scudo_rotondo","props/spada_fodero","props/travi_bruciate","props/trono_re"]);
function hdLoad(dir,id,ok,prog,err){const n=`assets/${dir}/${id}.glb`;if(!HD||!HDSET.has(dir+'/'+id))return CHL.load(n,ok,prog,err);CHL.load(`assets/${dir}_hd/${id}.glb`,ok,prog,()=>CHL.load(n,ok,prog,err));}
function charModel(id){return CHCACHE[id]||(CHCACHE[id]=new Promise((res,rej)=>hdLoad('characters',id,g=>{g.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=8;}});
 g.scene.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});const b=new THREE.Box3().setFromObject(g.scene),c=b.getCenter(new THREE.Vector3());g.scene.userData.fit={h:b.max.y-b.min.y,y0:b.min.y,cx:c.x,cz:c.z};const ph=POSED[id.replace('_lo','')];if(ph)g.scene.userData.fit={h:ph,y0:0,cx:0,cz:0};g.scene.userData.clips=g.animations;res(g.scene);},undefined,rej)));}
const POSED={scriba_seduto:1.7,macinatrice:1.64};/* versioni statiche sedute o in ginocchio: la misura è quella da in piedi */
function attachChar(g,name,opt={}){const cm=charFor(name);if(name==='Scriba'&&opt.sit)return attachModel(g,['scriba_seduto',1.7],'work');if(!cm||opt.sit)return;attachModel(g,cm);}// i modelli sono in piedi: chi è seduto resta la figura semplice
/* mette un modello dentro il gruppo g (appoggiato a terra, all'altezza giusta) e lo anima:
   idle = respira; work = si piega a ritmo come chi batte la pietra; walk = sobbalza a ogni passo quando si muove */
/* due livelli di dettaglio: versione leggera (~6.000 triangoli, texture 512) oltre i 14 m, completa da vicino */
function fitClone(src,shadow){const f=src.userData.fit,o=src.clone(true);o.position.set(-f.cx,-f.y0,-f.cz);if(!shadow)o.traverse(c=>{if(c.isMesh)c.castShadow=false;});return o;}
/* personaggi con scheletro e movimenti veri (rigging e animazioni Meshy): un solo file <id>_anim.glb con le clip idle, walk, work */
const ANIMGLB=new Set(['costruttore','re_artaserse','regina','neemia_coppiere','neemia_governatore','hanani','uomo_di_giuda','uomo_di_giuda_2','scorta','scriba','tobia','semaia','messaggero','portatore','portatrice','guardia_mura','sanballat','ghesem','levita_cantore','eliasib','sacerdote','esdra','nobile','macinatrice','bambina','bambino_pietre','bambino_giara','scriba_seduto','sacerdote_tromba','servitore','artigiano']);// suonatore_corno: Meshy non riesce a stimarne la posa, resta statico
/* la clip «Idle» di Meshy tiene il bacino girato di ~43°: lo riportiamo di fronte (ruotando rotazione e posizione di Hips attorno alla verticale) */
/* chi tiene un oggetto in mano non dondola quel braccio: le clip non muovono la spalla, il braccio e la mano che reggono l'oggetto */
const HOLD={re_artaserse:['Right'],neemia_coppiere:['Right'],neemia_governatore:['Right'],hanani:['Right'],scorta:['Right'],scriba:['Right','Left'],semaia:['Right'],portatore:['Left','Right'],portatrice:['Left'],guardia_mura:['Right','Left'],levita_cantore:['Left'],esdra:['Right','Left']};
/* ===== Gesti legati al racconto =====
   rotazioni aggiunte sopra l'animazione, nello spazio del personaggio (x = sua sinistra, y = su, z = avanti):
   [osso, beccheggio (+ = in avanti), imbardata (+ = verso la sua sinistra), rollio (+ = braccio verso la sua sinistra)] */
const GBONES=['Hips','Spine02','Spine01','Spine','neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand'];
const gSide=(held,pref='Right')=>!held.includes(pref)?pref:(!held.includes(pref==='Right'?'Left':'Right')?(pref==='Right'?'Left':'Right'):null);
const gArm=(s,b,x,y,z)=>[s+b,x,s==='Left'?-y:y,s==='Left'?-z:z];// i valori sono scritti per il braccio destro; per il sinistro si specchiano
const GEST={
 /* Ne 2:4: preghiera breve e silenziosa davanti al re: capo chino, occhi bassi, una mano sul petto */
 pray:(t,ph,held)=>{const s=gSide(held,'Left');const L=[['Spine',.04,0,0],['neck',.14,0,0],['Head',.24,0,0]];if(s)L.push(gArm(s,'Arm',-.2,0,.15),gArm(s,'ForeArm',-2.0,1.4,0));return L;},
 /* Ne 2:2: il re nota la faccia triste del coppiere */
 sad:(t,ph)=>[['Spine',.06,0,0],['neck',.14,0,0],['Head',.2+Math.sin(t*.5+ph)*.03,0,0],['LeftShoulder',.1,0,-.05],['RightShoulder',.1,0,.05]],
 /* Ne 4:9, 22: la guardia scruta l'orizzonte, con soste */
 scan:(t,ph)=>{const s=Math.sin(t*.32+ph),y=Math.sign(s)*Math.pow(Math.abs(s),.45)*.6;return [['Spine',0,y*.25,0],['neck',-.04,y*.35,0],['Head',-.06+Math.max(0,Math.sin(t*.13+ph))*.05,y*.4,0]];},
 /* chi parla: cenni del capo e una mano che accompagna le parole */
 talk:(t,ph,held)=>{const s=gSide(held);const L=[['Head',.04+Math.sin(t*4.3+ph)*.05,Math.sin(t*1.1+ph)*.12,0]];if(s)L.push(gArm(s,'Arm',-.32-Math.sin(t*2.1+ph)*.12,0,0),gArm(s,'ForeArm',-.75-Math.sin(t*2.7+ph)*.28,.35,0));return L;},
 /* il portatore si china per posare e riprendere la cesta (Ne 4:10) */
 stoop:()=>[['Spine02',.36,0,0],['Spine01',.3,0,0],['Spine',.2,0,0],['neck',-.2,0,0],['LeftArm',.2,0,-.05],['RightArm',-.86,0,0]]};// il braccio con l'arma compensa l'inchino
const GNOARM=new Set(['neemia_governatore','bambina','bambino_pietre','bambino_giara','scriba_seduto','sacerdote_tromba','servitore']);/* i bambini, lo scriba, chi suona la tromba e chi porta la lettera hanno le mani occupate */// il mantello è pesato sul braccio: muovendolo si deformerebbe
const _gq=new THREE.Quaternion(),_gr=new THREE.Quaternion(),_gp=new THREE.Quaternion(),_ge=new THREE.Euler();
function gestApply(g,gb,off){g.getWorldQuaternion(_gq);
 for(const n of GBONES){const b=gb[n];if(!b)continue;const u=b.userData;if(u.gw&&b.quaternion.equals(u.gw))b.quaternion.copy(u.gp);// un osso senza tracce non viene riscritto dal mixer: si torna al valore di prima
  const a=off[n];if(!a||Math.abs(a[0])+Math.abs(a[1])+Math.abs(a[2])<1e-4){u.gw=null;continue;}
  (u.gp||(u.gp=new THREE.Quaternion())).copy(b.quaternion);_ge.set(a[0],a[1],a[2],'YXZ');_gr.setFromEuler(_ge).premultiply(_gq).multiply(_gp.copy(_gq).invert());
  b.parent.getWorldQuaternion(_gp);b.quaternion.premultiply(_gp).premultiply(_gr).premultiply(_gp.invert());(u.gw||(u.gw=new THREE.Quaternion())).copy(b.quaternion);}}
function gestTick(g,gb,gw,dt,t,held){const u=g.userData,on={};const pose=u.poseFn?u.poseFn():u.gpose;if(pose)on[pose]=1;
 const go=u.gonce;if(go){go.left-=dt;if(go.left<=0)u.gonce=null;else on[go.n]=1;}if(u.nm&&SPEAK===u.nm&&!on.pray)on.talk=1;
 const off={};let any=false;for(const n of new Set([...Object.keys(gw),...Object.keys(on)])){if(!GEST[n])continue;const tg=on[n]?1:0;let w=gw[n]||0;w+=(tg-w)*Math.min(1,dt*(tg?2.6:2));
  if(w<.003&&!tg){delete gw[n];continue;}gw[n]=w;const ww=w*w*(3-2*w);for(const [b,x,y,z] of GEST[n](t,u.gph||0,held)){const a=off[b]||(off[b]=[0,0,0]);a[0]+=x*ww;a[1]+=y*ww;a[2]+=z*ww;}any=true;}
 if(any||u._gl)gestApply(g,gb,off);u._gl=any;}
/* gesto di una volta: gesture(g,'pray',4) */
function gesture(g,n,dur=3){if(g)g.userData.gonce={n,left:dur};}
function npcG(name){const n=NPCS.find(q=>q.name===name);return n&&n.g;}
/* oggetti staccati dal corpo: ogni mesh «Oggetto_<nome>» legata a un solo osso diventa una mesh normale figlia di quell'osso */
function heldPrepare(src){src.updateMatrixWorld(true);const L=[];src.traverse(o=>{if(o.isSkinnedMesh&&/^Oggetto_/.test(o.name))L.push(o);});
 for(const o of L){const sk=o.skeleton,j=o.geometry.attributes.skinIndex.getX(0),bone=sk.bones[j];if(!bone)continue;
  const M=new THREE.Matrix4().multiplyMatrices(sk.boneInverses[j],o.bindMatrix);const ge=o.geometry.clone();ge.deleteAttribute('skinIndex');ge.deleteAttribute('skinWeight');
  for(const n of ['position','normal','tangent']){const at=ge.attributes[n];if(at&&!(at.array instanceof Float32Array)){const f=new Float32Array(at.count*at.itemSize);for(let i=0;i<at.count;i++)for(let c=0;c<at.itemSize;c++)f[i*at.itemSize+c]=at.getComponent(i,c);ge.setAttribute(n,new THREE.BufferAttribute(f,at.itemSize));}}// i modelli compressi hanno posizioni intere normalizzate: prima di trasformarle vanno in virgola mobile
  ge.applyMatrix4(M);ge.computeBoundingSphere();
  const m=new THREE.Mesh(ge,o.material);m.name=o.name;m.castShadow=true;m.receiveShadow=true;m.userData.held=o.name.slice(8);bone.add(m);o.parent.remove(o);}}
/* posare: l'oggetto scende a terra sotto la mano (o in x,z se indicati); riprendere: sale fino alla mano e torna figlio dell'osso */
function heldDrop(g,name,x,z){const h=g.userData.held&&g.userData.held[name];if(!h||h.down)return false;const o=h.obj;h.rise=null;world.attach(o);o.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(o);if(x!==undefined){o.position.x+=x-(b.min.x+b.max.x)/2;o.position.z+=z-(b.min.z+b.max.z)/2;}const dy=-(b.min.y-.01-GY(o.position.x,o.position.z));h.fall={y0:o.position.y,dy,t:0};if(x!==undefined){o.position.y+=dy;h.fall=null;}h.down=true;g.userData.free=true;return true;}
function heldTake(g,name){const h=g.userData.held&&g.userData.held[name];if(!h||!h.down)return false;const o=h.obj;if(h.fall){o.position.y=h.fall.y0+h.fall.dy;h.fall=null;}
 h.down=false;h.rise={t:0,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()};g.userData.free=Object.values(g.userData.held).some(v=>v.down);return true;}
const _hm=new THREE.Matrix4(),_hp=new THREE.Vector3(),_hq=new THREE.Quaternion(),_hs=new THREE.Vector3();
const _hu=new THREE.Quaternion();
function heldTick(g,dt){for(const h of Object.values(g.userData.held||{})){const o=h.obj;
 if(o.userData.up&&!h.down&&!h.rise&&g.userData.glb){g.userData.glb.getWorldQuaternion(_hu);o.parent.getWorldQuaternion(_hq);o.quaternion.copy(_hq.invert().multiply(_hu));}// l'arma resta dritta anche quando il corpo si piega
 if(h.fall){h.fall.t=Math.min(1,h.fall.t+dt/.4);o.position.y=h.fall.y0+h.fall.dy*h.fall.t*h.fall.t*(3-2*h.fall.t);if(h.fall.t>=1){h.fall=null;puff(o.position.x,o.position.y+.05,o.position.z,12,.9);}}/* la cesta posata solleva un po' di polvere */
 if(h.rise){const r=h.rise;r.t=Math.min(1,r.t+dt/.42);const k=r.t*r.t*(3-2*r.t);h.bone.updateWorldMatrix(true,false);_hm.compose(h.p,h.q,h.s).premultiply(h.bone.matrixWorld).decompose(_hp,_hq,_hs);
  o.position.lerpVectors(r.p,_hp,k);o.quaternion.slerpQuaternions(r.q,_hq,k);o.scale.lerpVectors(r.s,_hs,k);if(r.t>=1){h.bone.add(o);o.position.copy(h.p);o.quaternion.copy(h.q);o.scale.copy(h.s);h.rise=null;}}}}
const FREE={portatore:['Left'],portatrice:['Left']};// le mani che possono posare l'oggetto: nelle clip «_free» solo queste si muovono
/* oggetti sostituiti con un oggetto 3D migliore, allineato a quello di prima: il portatore tiene l'arma nell'altra mano (Ne 4:17), il costruttore ha la spada al fianco (Ne 4:18) */
const SWAP={portatore:[['bastone','lancia',2.05,.5,.42,1]],costruttore:[['coltello','spada_fodero',.82,1,1]]};
function heldSwap(src,id,cmh){const L=SWAP[id];if(!L)return Promise.resolve();const f=src.userData.fit,u=f.h/cmh;
 return Promise.all(L.map(([name,pid,len,fo,fn,up])=>propModel(pid).then(ps=>{let old=null;src.traverse(q=>{if(q.userData.held===name)old=q;});if(!old)return;src.updateMatrixWorld(true);
  const pa=old.geometry.attributes.position,v=new THREE.Vector3(),pts=[],mu=new THREE.Vector3();for(let i=0;i<pa.count;i+=Math.max(1,pa.count>>9)){v.fromBufferAttribute(pa,i).applyMatrix4(old.matrixWorld);pts.push(v.clone());mu.add(v);}mu.divideScalar(pts.length);
  let ax=new THREE.Vector3(.3,1,.2).normalize();for(let k=0;k<24;k++){const n=new THREE.Vector3();for(const q of pts){const d=q.clone().sub(mu);n.addScaledVector(d,d.dot(ax));}ax=n.normalize();}if(ax.y<0)ax.negate();
  let lo=1e9,hi=-1e9;for(const q of pts){const d=q.clone().sub(mu).dot(ax);lo=Math.min(lo,d);hi=Math.max(hi,d);}let ref=mu.clone().addScaledVector(ax,lo+(hi-lo)*fo);
  if(up){const hp=old.parent.getWorldPosition(new THREE.Vector3());ref=mu.clone().addScaledVector(ax,hp.clone().sub(mu).dot(ax));ax=new THREE.Vector3(0,1,0);}// arma tenuta dritta: passa per la mano, in verticale
  const bx=ps.userData.box,sz=bx.getSize(new THREE.Vector3()),L2=len*u,k=L2/sz.y;const inner=ps.clone();inner.position.set(-(bx.min.x+bx.max.x)/2*k,-bx.min.y*k-L2*fn,-(bx.min.z+bx.max.z)/2*k);inner.scale.setScalar(k);// l'origine è il punto di presa
  const W=new THREE.Group();W.add(inner);W.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),ax);W.position.copy(ref);W.name='Oggetto_'+name;W.userData.held=name;if(up)W.userData.up=1;
  W.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});W.updateMatrixWorld(true);old.parent.attach(W);old.parent.remove(old);})))
 .catch(()=>{});}
function holdClip(c,sides){const re=new RegExp('^('+sides.join('|')+')(Shoulder|Arm|ForeArm|Hand)\\.');c.tracks=c.tracks.filter(t=>!re.test(t.name));}
function uprightClip(c){const qt=c.tracks.find(t=>/Hips\.quaternion$/.test(t.name));if(!qt)return;const v=qt.values,q0=new THREE.Quaternion(v[0],v[1],v[2],v[3]);
 const e=new THREE.Euler().setFromQuaternion(q0,'YXZ');if(Math.abs(e.y)<.15)return;const cq=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-e.y),q=new THREE.Quaternion();
 for(let i=0;i<v.length;i+=4){q.set(v[i],v[i+1],v[i+2],v[i+3]).premultiply(cq);v[i]=q.x;v[i+1]=q.y;v[i+2]=q.z;v[i+3]=q.w;}
 const pt=c.tracks.find(t=>/Hips\.position$/.test(t.name));if(pt){const p=pt.values,cs=Math.cos(-e.y),sn=Math.sin(-e.y),x0=p[0],z0=p[2];for(let i=0;i<p.length;i+=3){const x=p[i]-x0,z=p[i+2]-z0;p[i]=x0+x*cs+z*sn;p[i+2]=z0-x*sn+z*cs;}}}
function animPrep(src,id,cmh){return src.userData.prepP||(src.userData.prepP=(()=>{heldPrepare(src);const cl=src.userData.clips||[];for(const c of [...cl]){uprightClip(c);if(HOLD[id]){const fr=c.clone();fr.name=c.name+'_free';const keep=HOLD[id].filter(s2=>!(FREE[id]||[]).includes(s2));if(FREE[id]&&keep.length)holdClip(fr,keep);cl.push(fr);holdClip(c,HOLD[id]);}}return heldSwap(src,id,cmh);})());}
/* folla senza cloni: le persone qualunque (muratori, portatori, guardie, leviti, scorte, scribi) usano lo stesso modello,
   ma ognuna ha la veste tinta in un altro colore naturale (quello scelto per lei nel gioco, con piccole differenze),
   un incarnato un po' diverso, a volte capelli e barba grigi, un'altra corporatura e un altro passo */
const VARY=new Set(['artigiano','nobile','macinatrice','costruttore','portatore','portatrice','guardia_mura','levita_cantore','scorta','scriba','giudei_poveri','messaggero']);
const DYES=['#7a3a2c','#43607e','#6a4a30','#9a7a3a','#5e6640','#7a6a58','#5a4a5e','#a8987a'];/* robbia, guado, mallo di noce, ocra, oliva, lana grezza, porpora povera, lino */
let VARYN=0;
function varyChar(g,m,id,root){if(!VARY.has(id)&&!g.userData.vary)return 1;const look=g.userData.look||{};let sd=(Math.sin(g.position.x*12.9898+g.position.z*78.233+(VARYN++)*37.719)*43758.5453)%1;sd=Math.abs(sd);const rr=k=>{const v=Math.abs(Math.sin(sd*9301+k*49297)*233280)%1;return v;};
 const base=new THREE.Color(look.robe&&rr(1)<.4?look.robe:DYES[Math.floor(rr(2)*DYES.length)]);const hsl={};base.getHSL(hsl);base.setHSL((hsl.h+(rr(3)-.5)*.06+1)%1,THREE.MathUtils.clamp(hsl.s*(.8+rr(4)*.5),0,.7),THREE.MathUtils.clamp(hsl.l*(.85+rr(5)*.35),.12,.85));
 const white=id==='levita_cantore';/* i leviti cantori in lino bianco (1Cr 15:27) */const U={uDye:{value:base},uAmt:{value:white?.12:.7+rr(6)*.28},uSkin:{value:.86+rr(7)*.24},uGrey:{value:rr(8)<.28?.85:0},uKeep:{value:['portatrice','macinatrice'].includes(id)?1:0},/* il velo bianco della portatrice resta bianco */uY0:{value:0},uY1:{value:1}};
 root.traverse(q=>{if(!q.isMesh||/^Oggetto_/.test(q.name)||q.userData.held)return;const mt=q.material;if(!mt||!mt.map)return;q.geometry.boundingBox||q.geometry.computeBoundingBox();const bb=q.geometry.boundingBox;
  const n=mt.clone();n.userData.vary=U;const u={...U,uY0:{value:bb.min.y},uY1:{value:bb.max.y}};n.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
   sh.vertexShader='uniform float uY0,uY1;varying float vVy;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvVy=(position.y-uY0)/max(uY1-uY0,1e-4);');
   sh.fragmentShader='uniform vec3 uDye;uniform float uAmt,uSkin,uGrey,uKeep;varying float vVy;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    {vec3 c=diffuseColor.rgb;vec3 s=sqrt(max(c,0.));float mx=max(s.r,max(s.g,s.b)),mn=min(s.r,min(s.g,s.b));float sat=(mx-mn)/max(mx,1e-3);
     float skin=smoothstep(.2,.34,sat)*step(s.b,s.g)*step(s.g,s.r)*smoothstep(.3,.45,mx);
     float cloth=smoothstep(.24,.12,sat)*smoothstep(.22,.38,mx)*(1.-uKeep*smoothstep(.7,.82,mx));float lum=dot(c,vec3(.3,.59,.11));
     vec3 dy=uDye*uDye;vec3 dyed=dy*lum/max(dot(dy,vec3(.3,.59,.11)),.02);c=mix(c,dyed,cloth*uAmt);c*=mix(1.,uSkin,skin);
     float hair=smoothstep(.86,.9,vVy)*smoothstep(.3,.18,mx)*(1.-skin);c=mix(c,vec3(.2,.19,.18)*(.6+mx*1.6),hair*uGrey);diffuseColor.rgb=c;}`);};
  n.customProgramCacheKey=()=>'vary1';q.material=n;});
 /* corporatura: un po' più alto o basso, più robusto o più magro */const hk=.95+rr(9)*.09,wk=.92+rr(10)*.17;m.scale.set(m.scale.x*wk,m.scale.y*hk,m.scale.z*wk);
 return .88+rr(11)*.24;}
function attachAnimated(g,cm,anim){charModel(cm[0]+'_anim').then(src=>animPrep(src,cm[0],cm[1]).then(()=>src)).then(src=>{if(!g.parent)return;const f=src.userData.fit,k=cm[1]/f.h;
 const o=skClone(src);o.traverse(q=>{if(q.isMesh&&q.userData.cloth&&q.geometry.morphAttributes.position)clothPlay(q,JSON.parse(q.userData.cloth),Math.random()*5,1);});/* il velo della regina: movimento simulato in Blender */o.position.set(-f.cx,-f.y0,-f.cz);const m=new THREE.Group();m.add(o);m.scale.setScalar(k);g.children.forEach(c=>c.visible=false);g.add(m);g.userData.glb=m;let pace=varyChar(g,m,cm[0],o);if(anim==='walk')pace=1+(pace-1)*.5;g.userData.pace=pace;/* chi cammina più svelto fa anche il passo più svelto */
 const mx=new THREE.AnimationMixer(o);mx.timeScale=pace;const clip=n=>(src.userData.clips||[]).find(c=>c.name===n),act={};
 for(const n of ['idle','walk','work','idle_free','walk_free','work_free']){const c=clip(n);if(c){act[n]=mx.clipAction(c);act[n].play();act[n].setEffectiveWeight(0);}}
 if(g.userData.rideClip){act.ride=mx.clipAction(g.userData.rideClip);act.ride.play();act.ride.setEffectiveWeight(0);}/* in groppa all'asino */
 /* oggetti tenuti in mano (staccati dal corpo in tools/vesti): si possono posare e riprendere con heldDrop / heldTake */
 const HD_={};o.traverse(q=>{if(q.userData.held)HD_[q.userData.held]={obj:q,bone:q.parent,p:q.position.clone(),q:q.quaternion.clone(),s:q.scale.clone(),down:false};});for(const n of g.userData.hideHeld||[])if(HD_[n]){HD_[n].obj.visible=false;delete HD_[n];}/* oggetti che questa comparsa non porta */g.userData.held=HD_;if(g.userData.onGlb)g.userData.onGlb(o);g.userData.free=false;g.userData.fw=0;
 const base=act[anim]?anim:'idle';const setW=(n,w)=>{const fr=act[n+'_free']?g.userData.fw:0;if(act[n])act[n].setEffectiveWeight(w*(1-fr));if(act[n+'_free'])act[n+'_free'].setEffectiveWeight(w*fr);};// fw: quanto le braccia sono libere (passaggio graduale: il braccio scende o solleva la cesta)
 const weights=m=>{setW('idle',base==='walk'?1-m:base==='idle'?1:0);setW('walk',base==='walk'?m:0);setW('work',base==='work'?1:0);};weights(0);
 /* lance e bastoni: l'osso Prop_<mano> segue la posizione della mano ma non ne prende la rotazione, così l'oggetto resta dritto */
 const props=[];o.traverse(b=>{if(b.isBone&&/^Prop_/.test(b.name)){const h=o.getObjectByName(b.name.slice(5));if(h&&h.isBone)props.push([b,h]);}});const pv=new THREE.Vector3();
 const propTick=()=>{for(const [b,h] of props){h.updateWorldMatrix(true,false);h.getWorldPosition(pv);b.parent.updateWorldMatrix(true,false);b.parent.worldToLocal(pv);b.position.copy(pv);}};
 const gb={};o.traverse(b=>{if(b.isBone&&GBONES.includes(b.name)&&!gb[b.name])gb[b.name]=b;});const gw={},hs=GNOARM.has(cm[0])?['Left','Right']:HOLD[cm[0]]||[];g.userData.gph=Math.random()*6;
 mx.setTime(Math.random()*7);propTick();let lx=g.position.x,lz=g.position.z,mv=0,acc=0,wr=1;const wp=new THREE.Vector3();
 ACTORS.push((tt,dt)=>{dt=dt||.016;acc+=dt;
  if(anim==='walk'&&act.walk){const d=Math.hypot(g.position.x-lx,g.position.z-lz);lx=g.position.x;lz=g.position.z;mv+=((d>.001?1:0)-mv)*Math.min(1,dt*8);if(g.userData.stride){const r=d>.001?Math.max(.45,Math.min(1.7,d/dt/g.userData.stride)):1;wr+=(r-wr)*Math.min(1,dt*6);}}
  const u=g.userData,ft=(u.freeT!==undefined?u.freeT:u.free)?1:0;u.fw+=(ft-u.fw)*Math.min(1,dt*3.2);
  if(act.idle_free||anim==='walk')weights(mv);if(act.ride){const r=u.rideW||0;act.ride.setEffectiveWeight(r);for(const n in act)if(n!=='ride')act[n].setEffectiveWeight(act[n].getEffectiveWeight()*(1-r));if(r>.5&&mv<.3)wr+=(.12-wr)*Math.min(1,dt*6);}
  g.getWorldPosition(wp);const far=wp.distanceTo(cam.position)>30;if(far&&acc<.1)return;mx.update(acc*wr);gestTick(g,gb,gw,acc,tt,hs);heldTick(g,acc);acc=0;if(props.length)propTick();});}).catch(()=>attachModel(g,cm,anim,true));}
function attachModel(g,cm,anim='idle',noAnim){if(!noAnim&&Q!=='bassa'&&ANIMGLB.has(cm[0]))return attachAnimated(g,cm,anim);Promise.any([charModel(cm[0]+'_lo'),charModel(cm[0])]).then(()=>Promise.allSettled([charModel(cm[0]+'_lo'),charModel(cm[0])])).then(rs=>{if(!g.parent)return;const lo=rs[0].status==='fulfilled'?rs[0].value:null,hi=rs[1].status==='fulfilled'?rs[1].value:null;const src=hi||lo;if(!src)return;
 const f=src.userData.fit,k=cm[1]/f.h;const m=new THREE.Group(),inner=new THREE.LOD();if(hi)inner.addLevel(fitClone(hi,true),0);if(lo)inner.addLevel(fitClone(lo,false),hi?14:0);m.add(inner);m.scale.setScalar(k);g.children.forEach(c=>c.visible=false);g.add(m);g.userData.glb=m;varyChar(g,m,cm[0],inner);inner.traverse(q=>{if(q.isMesh&&(g.userData.hideHeld||[]).some(n=>q.name==='Oggetto_'+n))q.visible=false;});if(g.userData.onGlb)g.userData.onGlb(inner);const ph=Math.random()*6;let lx=g.position.x,lz=g.position.z,mv=0;
 ACTORS.push((tt,dt)=>{if(anim==='work'){const h=Math.max(0,Math.sin(tt*3.1+ph));m.rotation.x=.04+h*h*.1;m.position.y=-h*.015;}
  else if(anim==='walk'){const d=Math.hypot(g.position.x-lx,g.position.z-lz);lx=g.position.x;lz=g.position.z;mv+=((d>.001?1:0)-mv)*Math.min(1,(dt||.016)*8);const st=tt*5.6+ph;m.position.y=Math.abs(Math.sin(st))*.035*mv;m.rotation.z=Math.sin(st)*.025*mv;m.rotation.x=.03*mv;}
  else{m.scale.y=k*(1+.005*Math.sin(tt*1.7+ph));m.rotation.z=Math.sin(tt*.6+ph)*.006;const u=g.userData;if(u.blow!==undefined){u.blow=Math.max(0,u.blow-(dt||.016));const bw=u.blowW=(u.blowW||0)+((u.blow>0?1:0)-(u.blowW||0))*Math.min(1,(dt||.016)*5);m.rotation.x=-.09*bw;m.position.y=bw*.01;}}});}).catch(()=>{});}
function npc(name,x,z,c,fn,opt={}){const o=Object.assign({robe:c,sash:'#6a4a2a',hat:'cloth',hatC:'#d8ccb0',beard:'#2a1c12'},CHAR[name]||{},opt);const g=person(o);g.userData.nm=name;if(name==='Neemia')g.userData.poseFn=()=>S.zone==='A'&&S.f.e1&&!S.f.e2?'sad':null;// Ne 1:4; 2:2: è triste finché il re non gli chiede che cosa desidera
const y=opt.y||0;g.position.set(x,y,z);g.rotation.y=opt.face!==undefined?opt.face:Math.random()*Math.PI*2;world.add(g);g.userData.col=addCol(x-.42,x+.42,z-.42,z+.42);if(!opt.nolabel)label(name,x,2.3+y,z,.75).npc=1;if(fn)act(x,z,'Parla con '+name,fn);NPCS.push({g,x,z,name,ph:Math.random()*6,turn:!!fn,base:g.rotation.y});attachChar(g,name,opt);return g;}
function animNPC(t){for(const n of NPCS){const u=n.g.userData;u.body.scale.y=(n.g.userData.tall||1)*(1+Math.sin(t*1.7+n.ph)*.006);animPerson(n,u,t);if(n.turn){const d=Math.hypot(P.x-n.x,P.z-n.z);const target=d<6?Math.atan2(P.x-n.x,P.z-n.z):n.base;let df=target-n.g.rotation.y;df=Math.atan2(Math.sin(df),Math.cos(df));n.g.rotation.y+=df*.06;}}}
/* ===== Oggetti di scena ===== */
function amphora(x,z,seal,s=1){const pr=[[0,0],[.06,0],[.12,.08],[.24,.35],[.27,.6],[.22,.85],[.1,.98],[.07,1.12],[.09,1.18],[0,1.18]];const g=new THREE.Group();const m=new THREE.Mesh(GEO.amph||(GEO.amph=new THREE.LatheGeometry(pr.map(p=>new THREE.Vector2(p[0],p[1])),28)),mClay());g.add(m);for(const sx of [-1,1]){const h=new THREE.Mesh(GEO.ah||(GEO.ah=new THREE.TorusGeometry(.09,.018,6,12,Math.PI)),mClay());h.position.set(sx*.12,1.0,0);h.rotation.set(0,sx>0?0:Math.PI,-Math.PI/2);g.add(h);}if(seal){const s2=new THREE.Mesh(GEO.seal||(GEO.seal=new THREE.SphereGeometry(.07,12,8)),mStd('wax'+seal,{color:seal,roughness:.4}));s2.position.y=1.2;s2.scale.y=.6;g.add(s2);}g.scale.setScalar(s);g.position.set(x,0,z);g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});world.add(g);addCol(x-.3,x+.3,z-.3,z+.3);return g;}
function brazier(x,z,y=0){SNDPTS.push({t:'fire',x,z,y:y+1.1});const g=new THREE.Group();g.position.set(x,y,z);for(let i=0;i<3;i++){const l=new THREE.Mesh(GEO.leg||(GEO.leg=new THREE.CylinderGeometry(.02,.025,1.1,8)),mBronze());const a=i/3*Math.PI*2;l.position.set(Math.cos(a)*.16,.52,Math.sin(a)*.16);l.rotation.set(Math.sin(a)*.18,0,-Math.cos(a)*.18);g.add(l);}
 const bowl=new THREE.Mesh(GEO.bowl||(GEO.bowl=new THREE.LatheGeometry([[0,0],[.12,0],[.28,.12],[.34,.22],[.32,.24]].map(p=>new THREE.Vector2(p[0],p[1])),28)),mBronze());bowl.position.y=1.02;g.add(bowl);
 const coal=new THREE.Mesh(GEO.coal||(GEO.coal=new THREE.CylinderGeometry(.28,.2,.06,20)),MB('#ff5a1a'));coal.position.y=1.22;g.add(coal);const f=flameQ(.62,.95);f.position.y=1.27;g.add(f);const f2=flameQ(.38,.6);f2.position.set(.07,1.26,-.05);g.add(f2);
 g.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)o.castShadow=true;});world.add(g);const l=new THREE.PointLight(0xff9440,16,13,2);l.position.set(x,y+1.8,z);world.add(l);flick.push({l,b:16});FLAMES.push(f,f2);embers(x,y+1.45,z,6,.3);smoke(x,y+1.7,z,18,.14,'#7a746c');addCol(x-.35,x+.35,z-.35,z+.35);return g;}
let FLAMES=[];
/* ===== Fiamme vere: lingue animate nello shader (sempre rivolte alla camera), scintille, fumo, luce che tremola ===== */
const FIRE_T={value:0};
/* fiamme simulate (tools/fuoco): 32 fotogrammi di una simulazione di fluido, registrati in un atlante 8 x 4 e ripetuti senza scatti.
   Ogni fiamma parte da un fotogramma diverso, alcune sono specchiate: nessuna è il clone della vicina */
const FLAME_TX=k=>{const t=new THREE.TextureLoader().load(`assets/fuoco${HD?'_hd':''}/${k}.jpg`);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
const flameMat=k=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,uniforms:{t:FIRE_T,map:{value:FLAME_TX(k)}},
 vertexShader:'varying vec2 vUv;varying float vS;void main(){vUv=uv;vec3 c=modelMatrix[3].xyz;float sx=length(modelMatrix[0].xyz),sy=length(modelMatrix[1].xyz);vS=fract(c.x*.37+c.z*.71+c.y*.13)*10.;'+
  'vec3 rt=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));vec3 w=c+rt*position.x*sx+vec3(0.,position.y*sy,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
 fragmentShader:'uniform float t;uniform sampler2D map;varying vec2 vUv;varying float vS;'+
  'vec3 fr(float f,vec2 uv){f=mod(f,32.);vec2 cell=vec2(mod(f,8.),3.-floor(f/8.));return texture2D(map,(cell+uv)/vec2(8.,4.)).rgb;}'+
  'void main(){vec2 uv=vUv;if(fract(vS*.5)>.5)uv.x=1.-uv.x;uv=clamp(uv,vec2(.004),vec2(.996));float f=t*(20.+fract(vS*3.7)*6.)+floor(vS*3.2);float i=floor(f),k=f-i;'+
  'vec3 c=mix(fr(i,uv),fr(i+1.,uv),k);c=c*1.3+c*c*1.5;float a=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c,min(a,1.));}'});
const FLAMEMAT=flameMat('torcia'),FLAMEMATB=flameMat('braciere');
function flameQ(w,h){const g=GEO.flq||(GEO.flq=new THREE.PlaneGeometry(1,1).translate(0,.46,0));const B=w/h>=.6;const m=new THREE.Mesh(g,B?FLAMEMATB:FLAMEMAT);m.scale.set(w*(B?1.55:1.7),h*(B?1.5:1.35),1); /* l'atlante ha margini neri attorno alla fiamma */m.userData.q=1;m.renderOrder=5;return m;}
/* scintille: un unico sistema di particelle riempito dai fuochi registrati */
const EMBERS=[];const SPARK=(()=>{const N=360,g=new THREE.BufferGeometry(),pos=new Float32Array(N*3),lf=new Float32Array(N);g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('lf',new THREE.BufferAttribute(lf,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,uniforms:{px:{value:1}},
  vertexShader:'attribute float lf;varying float vL;uniform float px;void main(){vL=lf;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=lf>0.?px*(1.5+lf*2.5)*(14./max(1.,-mv.z)):0.;gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying float vL;void main(){if(vL<=0.)discard;float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d)*min(1.,vL*2.);vec3 c=mix(vec3(1.,.3,.05),vec3(1.,.85,.45),vL);gl_FragColor=vec4(c*a*3.,a);}'});
 const P=new THREE.Points(g,m);P.frustumCulled=false;P.renderOrder=6;scene.add(P);const S=[];for(let i=0;i<N;i++)S.push({x:0,y:0,z:0,vx:0,vy:0,vz:0,l:0,L:1});return {P,g,pos,lf,S,N,acc:0};})();
function embers(x,y,z,rate=5,spread=.15){if(Q==='bassa')return;EMBERS.push({x,y,z,rate,spread,acc:Math.random()});}
function emberTick(dt){const E=SPARK;let alive=0;
 for(const e of EMBERS){e.acc+=dt*e.rate;while(e.acc>=1){e.acc-=1;const s=E.S.find(o=>o.l<=0);if(!s)break;s.x=e.x+(Math.random()-.5)*e.spread;s.y=e.y;s.z=e.z+(Math.random()-.5)*e.spread;s.vx=(Math.random()-.5)*.5;s.vz=(Math.random()-.5)*.5;s.vy=1.1+Math.random()*1.4;s.L=.7+Math.random()*1.3;s.l=1;}}
 const w=WIND.d.value,g=WIND.g.value;for(let i=0;i<E.N;i++){const s=E.S[i];if(s.l>0){s.l-=dt/s.L;s.vx+=(w.x*g*.9+(Math.random()-.5)*2.5)*dt;s.vz+=(w.y*g*.9+(Math.random()-.5)*2.5)*dt;s.vy-=.35*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;alive++;}
  E.pos[i*3]=s.x;E.pos[i*3+1]=s.y;E.pos[i*3+2]=s.z;E.lf[i]=Math.max(0,s.l)*(.6+.4*Math.random());}
 E.g.attributes.position.needsUpdate=E.g.attributes.lf.needsUpdate=true;E.P.visible=alive>0;E.P.material.uniforms.px.value=R.getPixelRatio();}
/* fiaccola a muro: staffa di ferro, bastone, testa avvolta di stoffa impregnata, fiamma, luce, scintille e fumo */
function torch(x,y,z,rot,light=9){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;world.add(g);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.06,.015,6,12),mStd('iron',{color:'#2b2724',metalness:.55,roughness:.75}));ring.rotation.x=Math.PI/2;ring.position.set(0,0,.14);g.add(ring);const br=new THREE.Mesh(new THREE.BoxGeometry(.03,.03,.16),ring.material);br.position.set(0,0,.07);g.add(br);
 const st=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,.75,7),mWood());st.position.set(0,.18,.17);st.rotation.x=.28;g.add(st);
 const hd=new THREE.Mesh(new THREE.CylinderGeometry(.055,.045,.18,9),mStd('pece',{color:'#2a1e16',roughness:.95}));hd.position.set(0,.52,.27);hd.rotation.x=.28;g.add(hd);
 const tip=new THREE.Vector3(0,.62,.3).applyAxisAngle(new THREE.Vector3(0,1,0),rot).add(new THREE.Vector3(x,y,z));const f=flameQ(.34,.62);f.position.copy(tip);world.add(f);
 if(light&&Q!=='bassa'){moths(tip.clone().add(new THREE.Vector3(0,.3,0)),6,.32);const l=new THREE.PointLight(0xff9a48,light,11,2);l.position.copy(tip).add(new THREE.Vector3(0,.25,0));world.add(l);flick.push({l,b:light});}
 embers(tip.x,tip.y+.15,tip.z,3,.08);smoke(tip.x,tip.y+.4,tip.z,10,.12,'#5a544c');SNDPTS.push({t:'fire',x:tip.x,z:tip.z,y:tip.y});return g;}
function wallLamp(x,y,z,rot){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;const br=new THREE.Mesh(GEO.br||(GEO.br=new THREE.BoxGeometry(.08,.08,.3)),mBronze());br.position.z=.15;g.add(br);const bowl=new THREE.Mesh(GEO.lb||(GEO.lb=new THREE.LatheGeometry([[0,0],[.08,.01],[.12,.05],[.1,.06]].map(p=>new THREE.Vector2(p[0],p[1])),16)),mClay());bowl.position.set(0,.04,.3);g.add(bowl);const f=flameQ(.12,.2);f.position.set(0,.1,.3);g.add(f);FLAMES.push(f);world.add(g);const l=new THREE.PointLight(0xffa850,7,9,2);const wp=new THREE.Vector3(0,.3,.42).applyAxisAngle(new THREE.Vector3(0,1,0),rot);l.position.set(x+wp.x,y+wp.y,z+wp.z);world.add(l);flick.push({l,b:7});}
function shaft(px,py,pz,L=12){const mat=MX.shaft||(MX.shaft=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{L:{value:L}},vertexShader:'varying float vz;varying vec3 vp;void main(){vz=position.z;vp=position.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform float L;varying float vz;varying vec3 vp;void main(){float a=smoothstep(-L*.5,-L*.5+1.2,vz)*(1.0-smoothstep(L*.1,L*.5,vz));float e=1.0-smoothstep(.35,.62,max(abs(vp.x),abs(vp.y)));gl_FragColor=vec4(vec3(1.0,.82,.55)*a*e*.07,1.0);}'}));
 const m=new THREE.Mesh(GEO['sh'+L]||(GEO['sh'+L]=new THREE.BoxGeometry(1.25,1.25,L)),mat);const c=new THREE.Vector3(px,py,pz).addScaledVector(sunDir,-L/2);m.position.copy(c);m.lookAt(new THREE.Vector3(px,py,pz).addScaledVector(sunDir,-L));world.add(m);}
function dust(x0,x1,z0,z1,h,n=500){const g=new THREE.BufferGeometry(),p=[],sd=[];const r=rng(77);for(let i=0;i<n;i++){p.push(x0+r()*(x1-x0),.3+r()*h,z0+r()*(z1-z0));sd.push(r());}
 /* pulviscolo: quasi invisibile all'ombra, brilla quando attraversa un fascio di luce */
 if(Q!=='bassa')for(let i=0;i<Math.min(BEAMS.length,6)*90;i++){const B=BEAMS[i%BEAMS.length],s2=r()*B.L*.8,u=(r()-.5)*B.S,v=(r()-.5)*B.S;const up=Math.abs(B.d.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);const e1=new THREE.Vector3().crossVectors(B.d,up).normalize(),e2=new THREE.Vector3().crossVectors(B.d,e1);
  const q=B.o.clone().addScaledVector(B.d,s2).addScaledVector(e1,u).addScaledVector(e2,v);p.push(q.x,q.y,q.z);sd.push(r());}
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('sd',new THREE.Float32BufferAttribute(sd,1));const nb=Math.min(BEAMS.length,6),BO=[],BD=[],BL=[];
 for(let k=0;k<6;k++){const B=BEAMS[k]||{o:new THREE.Vector3(),d:new THREE.Vector3(1,0,0),L:0,S:1};BO.push(B.o);BD.push(B.d);BL.push(new THREE.Vector2(B.L,B.S));}
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:FIRE_T,nb:{value:nb},bo:{value:BO},bd:{value:BD},bl:{value:BL},px:{value:R.getPixelRatio()}},
  vertexShader:'attribute float sd;uniform float t,px;uniform int nb;uniform vec3 bo[6],bd[6];uniform vec2 bl[6];varying float vB;void main(){vec3 p=position+vec3(sin(t*.21+sd*40.)*.25,sin(t*.13+sd*17.)*.18,cos(t*.17+sd*29.)*.25);'+
   'vec4 w=modelMatrix*vec4(p,1.);float b=0.;for(int k=0;k<6;k++){if(k>=nb)break;vec3 r=w.xyz-bo[k];float s=dot(r,bd[k]);vec3 pr=r-bd[k]*s;float e=max(0.,1.-length(pr)/(bl[k].y*.55));b=max(b,e*step(0.,s)*(1.-smoothstep(bl[k].x*.4,bl[k].x*.85,s)));}'+
   'vB=b*(.55+.45*sin(t*2.+sd*60.));vec4 mv=viewMatrix*w;gl_PointSize=px*(1.2+2.2*b)*(6./max(1.,-mv.z));gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying float vB;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d);gl_FragColor=vec4(vec3(1.,.9,.72)*a*(.06+vB*1.6),1.);}'});
 const pts=new THREE.Points(g,mat);pts.frustumCulled=false;world.add(pts);DUST=pts;}
let DUST=null;
/* ===== Atmosfera: fumo, polvere nel vento, uccelli ===== */
let PSYS=[],BIRDS=[];
function softTex(){if(PTX.soft)return PTX.soft;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return PTX.soft=new THREE.CanvasTexture(c);}
/* sistema di particelle: o={n,life,size,grow,color,op,spawn(p,vel,rnd),drift(p,vel,dt,tt)} */
function particles(o){const n=o.n,pos=new Float32Array(n*3),life=new Float32Array(n),vel=new Float32Array(n*3),dur=new Float32Array(n),r=rng(o.seed||5);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('life',new THREE.BufferAttribute(life,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:softTex()},color:{value:new THREE.Color(o.color)},op:{value:o.op},sz:{value:o.size},grow:{value:o.grow||0},scale:{value:400}},
  vertexShader:'attribute float life;uniform float sz,grow,scale;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=sz*(1.+grow*life)*scale/max(.5,-mv.z);vA=smoothstep(0.,.15,life)*(1.-smoothstep(.55,1.,life));}',
  fragmentShader:'uniform sampler2D map;uniform vec3 color;uniform float op;varying float vA;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(color,t.a*vA*op);}'});
 const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=3;world.add(pts);
 const spawn=i=>{const P3=new THREE.Vector3(),V=new THREE.Vector3();o.spawn(P3,V,r);pos.set([P3.x,P3.y,P3.z],i*3);vel.set([V.x,V.y,V.z],i*3);dur[i]=o.life*(.7+r()*.6);};
 for(let i=0;i<n;i++){spawn(i);life[i]=r();}
 const sys={pts,update(dt,tt){m.uniforms.scale.value=innerHeight*.5;for(let i=0;i<n;i++){life[i]+=dt/dur[i];if(life[i]>=1){spawn(i);life[i]=0;}const k=i*3;if(o.drift)o.drift(vel,k,dt,tt,life[i]);pos[k]+=vel[k]*dt;pos[k+1]+=vel[k+1]*dt;pos[k+2]+=vel[k+2]*dt;}g.attributes.position.needsUpdate=true;g.attributes.life.needsUpdate=true;}};
 PSYS.push(sys);return sys;}
/* fumo che sale da bracieri e fuochi, piegato dal vento */
function smoke(x,y,z,n=22,op=.32,color='#8d8780'){if(Q==='bassa')return null;return particles({n,life:5,size:.5,grow:3.2,color,op,seed:Math.abs(x*31+z*17)|0,
 spawn:(P3,V,r)=>{P3.set(x+(r()-.5)*.2,y,z+(r()-.5)*.2);V.set((r()-.5)*.12+.12,.45+r()*.25,(r()-.5)*.12+.05);},
 drift:(v,k,dt)=>{v[k]+=.06*dt;v[k+1]*=1-.12*dt;}});}
/* polvere sollevata dal vento attorno al giocatore */
function windDust(color='#d2bd98',op=.2){if(Q==='bassa')return;const n=Q==='alta'?220:110;particles({n,life:7,size:.35,grow:1.4,color,op,seed:91,
 spawn:(P3,V,r)=>{const a=r()*6.28,d=4+r()*26;P3.set(P.x+Math.cos(a)*d,.15+r()*r()*2.6+TH(P.x,P.z),P.z+Math.sin(a)*d);V.set(1.1+r()*.9,.05+r()*.12,.25+(r()-.5)*.5);},
 drift:(v,k,dt,tt)=>{v[k+1]+=Math.sin(tt*1.3+k)*.04*dt;}});}
/* uccelli che volteggiano alti sulla città */
function birds(cx,cz,n=8){if(Q==='bassa')return;const mat=MX.bird||(MX.bird=new THREE.MeshStandardMaterial({color:'#2a2622',roughness:.9,side:THREE.DoubleSide}));
 const wg=GEO.wing||(GEO.wing=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.12,0,0,.14,.55,.02,-.02],3));g.computeVertexNormals();return g;})());
 const r=rng(Math.abs(cx*7+cz)|0||3);for(let i=0;i<n;i++){const b=new THREE.Group();const L=new THREE.Mesh(wg,mat),Rw=new THREE.Mesh(wg,mat);Rw.scale.x=-1;b.add(L,Rw);const body=new THREE.Mesh(GEO.bbody||(GEO.bbody=new THREE.ConeGeometry(.06,.34,5)),mat);body.rotation.x=Math.PI/2;b.add(body);b.scale.setScalar(1.6);world.add(b);
  BIRDS.push({b,L,Rw,cx:cx+(r()-.5)*20,cz:cz+(r()-.5)*20,rad:18+r()*30,h:24+r()*16,sp:(.12+r()*.1)*(r()<.5?1:-1),ph:r()*6.28,fl:7+r()*3});}}
function animAtmo(dt,tt){OLV_T.value=tt;windTick(tt,dt);if(FISH.length)fishTick(tt);STAR_T.value=tt;if(moon.visible){moon.position.copy(cam.position).addScaledVector(sunDir,600);nightDome.position.copy(cam.position);stars.position.copy(cam.position);}waterTick(tt);for(const s2 of PSYS)s2.update(dt,tt);for(const B of BIRDS){const a=B.ph+tt*B.sp;const x=B.cx+Math.cos(a)*B.rad,z=B.cz+Math.sin(a)*B.rad,y=B.h+Math.sin(tt*.4+B.ph)*2;B.b.position.set(x,y,z);B.b.rotation.y=-a+(B.sp>0?Math.PI:0);
 const f=Math.sin(tt*B.fl+B.ph),glide=Math.sin(tt*.5+B.ph)>.3;const w=glide?.08:f*.55;B.L.rotation.z=w;B.Rw.rotation.z=-w;}}
/* ===== Scriptorium / archivio di Susa ===== */
const mOld=()=>mPBR('finewood','#b8977a');
function papyrusTex(){if(TX.pap)return TX.pap;const W=512,H=256,r=rng(91);const [c,g]=cv(W,H);g.fillStyle='#c6ad79';g.fillRect(0,0,W,H);
 for(let i=0;i<2200;i++){const y=r()*H,x=r()*W,l=10+r()*120,a=r()*.18;g.strokeStyle=r()<.6?`rgba(95,65,30,${a})`:`rgba(255,240,200,${a*.8})`;g.lineWidth=.6+r()*1.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y+(r()-.5)*3);g.stroke();}
 blotch(g,W,H,35,r,'110,75,35',.3);blotch(g,W,H,20,r,'60,40,20',.25);const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'rgba(60,38,16,.55)');gr.addColorStop(.1,'rgba(60,38,16,0)');gr.addColorStop(.9,'rgba(60,38,16,0)');gr.addColorStop(1,'rgba(60,38,16,.55)');g.fillStyle=gr;g.fillRect(0,0,W,H);speckle(g,W,H,9000,r,.2,.08);return TX.pap=ctex(c);}
function scrollEndTex(){if(TX.send)return TX.send;const N=256,r=rng(93);const [c,g]=cv(N,N);g.fillStyle='#b0925e';g.fillRect(0,0,N,N);const cx=N/2,cy=N/2;
 g.strokeStyle='rgba(70,45,20,.75)';g.lineWidth=3;g.beginPath();for(let t=0;t<Math.PI*2*7;t+=.08){const rr=6+t*2.8+(r()-.5)*2;const x=cx+Math.cos(t)*rr,y=cy+Math.sin(t)*rr;t?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();
 g.strokeStyle='rgba(240,220,170,.35)';g.lineWidth=1.5;g.beginPath();for(let t=.6;t<Math.PI*2*7;t+=.08){const rr=8+t*2.8;g.lineTo(cx+Math.cos(t)*rr,cy+Math.sin(t)*rr);}g.stroke();
 g.strokeStyle='rgba(50,30,12,.8)';g.lineWidth=10;g.beginPath();g.arc(cx,cy,N/2-5,0,7);g.stroke();blotch(g,N,N,10,r,'60,40,20',.3);speckle(g,N,N,3000,r,.25,.1);return TX.send=ctex(c);}
function writtenTex(){if(TX.writ)return TX.writ;const W=512,H=384,r=rng(97);const [c,g]=cv(W,H);g.drawImage(papyrusTex().image,0,0,W,H);g.strokeStyle='rgba(30,18,8,.8)';g.lineCap='round';
 for(let col=0;col<2;col++)for(let y=40;y<H-30;y+=22){let x=W/2*col+W/2-30;while(x>W/2*col+30){const w=4+r()*9;g.lineWidth=1.6+r();g.beginPath();g.moveTo(x,y-r()*8);g.lineTo(x-w*.6,y-r()*8);if(r()<.5)g.lineTo(x-w,y+2);g.stroke();x-=w+3+(r()<.15?10:0);}}
 return TX.writ=ctex(c);}
function guardsTex(){if(TX.guard)return TX.guard;const W=1792,H=1024,r=rng(37);const [c,g]=cv(W,H),[hc,hg]=cv(W,H);g.fillStyle='#2e6b68';g.fillRect(0,0,W,H);hg.fillStyle='#b4b4b4';hg.fillRect(0,0,W,H);
 for(let i=0;i<4;i++){const x=224+i*448;archer(g,x,H-30,i%2,920);archerSil(hg,x,H-30,920);g.save();g.translate(x,H-30);g.scale(920/950,920/950);g.fillStyle='#c8922e';g.fillRect(-58,-990,116,92);g.fillStyle='#8a5a1e';for(let k=0;k<5;k++)g.fillRect(-54+k*24,-990,10,92);g.restore();}
 bricks(g,hg,W,H,168,42,r);g.fillStyle='rgba(40,70,60,.18)';g.fillRect(0,0,W,H);glazeShine(g,W,H,r);speckle(g,W,H,15000,r,.14,.06);
 const b=document.createElement('canvas');b.width=W;b.height=H;const bg=b.getContext('2d');bg.filter='blur(2px)';bg.drawImage(hc,0,0);const t={map:ctex(c),normal:normalTex(b,3.5),w:3.5,h:2.2};t.map.wrapT=t.normal.wrapT=THREE.ClampToEdgeWrapping;return TX.guard=t;}
function instScrolls(list){const geo=GEO.scrollI||(GEO.scrollI=new THREE.CylinderGeometry(1,1,1,14,1).rotateX(Math.PI/2));const side=mStd('scrSide',{map:papyrusTex(),roughness:.92}),cap=mStd('scrCap',{map:scrollEndTex(),roughness:.95});
 const im=new THREE.InstancedMesh(geo,[side,cap,cap],list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3(),c=new THREE.Color();
 list.forEach((o,i)=>{e.set(o.rx,o.ry,o.rz);q.setFromEuler(e);p.set(o.x,o.y,o.z);s.set(o.r,o.r*o.sq,o.len);m.compose(p,q,s);im.setMatrixAt(i,m);c.setRGB(o.t*1.15,o.t*1.1,o.t*1.0);im.setColorAt(i,c);});im.castShadow=im.receiveShadow=true;world.add(im);return im;}
function instBoxes(list,w,h,d,mat){const im=new THREE.InstancedMesh(new THREE.BoxGeometry(w,h,d),mat,list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(1,1,1),p=new THREE.Vector3();list.forEach((o,i)=>{e.set(0,0,o.rz||0);q.setFromEuler(e);p.set(o.x,o.y,o.z);m.compose(p,q,s);im.setMatrixAt(i,m);});im.castShadow=true;world.add(im);return im;}
function deskLamp(x,y,z){const b=new THREE.Mesh(GEO.lb2||(GEO.lb2=new THREE.LatheGeometry([[0,0],[.05,0],[.07,.03],[.11,.06],[.12,.09],[.1,.1],[.03,.06]].map(p=>new THREE.Vector2(p[0],p[1])),18)),mStd('darkclay',{color:'#3a2a20',roughness:.6}));b.position.set(x,y,z);b.castShadow=true;world.add(b);const f=flameQ(.1,.17);f.position.set(x+.08,y+.11,z);world.add(f);FLAMES.push(f);const l=new THREE.PointLight(0xffa850,5,7,2);l.position.set(x+.08,y+.35,z);world.add(l);flick.push({l,b:5});}
function writingDesk(x,z,rot=0){const WD=mPBR('finewood','#c4a080');const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;
 const B=(w,h,d,px,py,pz,m)=>{const b=new THREE.Mesh(uvBox(w,h,d,1.5),m);b.position.set(px,py,pz);b.castShadow=b.receiveShadow=true;g.add(b);return b;};
 B(1.7,.07,.85,0,.8,0,WD);for(const sx of [-1,1])for(const sz of [-1,1])B(.08,.77,.08,sx*.75,.385,sz*.35,WD);B(1.5,.05,.06,0,.25,.35,WD);B(1.5,.05,.06,0,.25,-.35,WD);
 const sc=new THREE.Mesh(new THREE.PlaneGeometry(.75,.52),mStd('writ',{map:writtenTex(),roughness:.85}));sc.rotation.x=-Math.PI/2;sc.position.set(.1,.841,.05);g.add(sc);for(const sx of [-1,1]){const rl=new THREE.Mesh(GEO.scr,mStd('papyrus',{color:'#d9c69a',roughness:.8}));rl.scale.set(1.3,1.35,1.3);rl.rotation.x=Math.PI/2;rl.position.set(.1+sx*.4,.88,.05);g.add(rl);}
 const ink=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,.08,12),mStd('ink',{color:'#1a1410',roughness:.4}));ink.position.set(-.45,.87,-.15);g.add(ink);const pen=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.28,6),mStd('reed',{color:'#9a8a5a'}));pen.rotation.set(0,0,1.3);pen.position.set(-.38,.85,.1);g.add(pen);
 world.add(g);const wp=new THREE.Vector3(-.6,0,-.1).applyAxisAngle(new THREE.Vector3(0,1,0),rot);deskLamp(x+wp.x,.835,z+wp.z);const hw=Math.abs(Math.cos(rot))*.85+Math.abs(Math.sin(rot))*.43,hd=Math.abs(Math.sin(rot))*.85+Math.abs(Math.cos(rot))*.43;addCol(x-hw,x+hw,z-hd,z+hd);}
function stool(x,z){if(mdlMesh('wooden_stool_02',.46,'y',x,0,z,(x*7.3)%6.28))return;const WD=mOld();const g=new THREE.Group();g.position.set(x,0,z);const t=new THREE.Mesh(new THREE.BoxGeometry(.5,.06,.4),WD);t.position.y=.46;g.add(t);for(const sx of [-1,1])for(const sz of [-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(.05,.45,.05),WD);l.position.set(sx*.2,.225,sz*.15);g.add(l);}g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});world.add(g);}
function archiveShelves(x0,x1,zBack){const WD=mPBR('finewood','#a8845e');const r=rng(131);const units=Math.round((x1-x0)/1.5),uw=(x1-x0)/units,depth=.58,zf=zBack+depth,top=4.75,nS=6,gap=(top-.2)/nS;
 const scrolls=[],tags=[],strings=[];
 for(let u=0;u<=units;u++)boxM(x0+u*uw,top/2,zBack+depth/2,.09,top,depth,WD,false,1.5);addCol(x0,x1,zBack,zf);
 for(let u=0;u<units;u++){const ux=x0+u*uw+uw/2;boxM(ux,top/2,zBack+.02,uw,top,.03,WD,false,1.5);
  for(let k=0;k<=nS;k++){const y=.1+k*gap;boxM(ux,y,zBack+depth/2,uw-.08,.04,depth,WD,false,1.5);boxM(ux,y-.04,zf-.02,uw-.08,.05,.04,WD,false,1.5);
   if(k===nS)break;const base=y+.02,inner=uw-.14;let rr=.048+r()*.014;let layers=2+(r()<.65?1:0);const n0=Math.floor(inner/(2*rr));
   for(let L=0;L<layers;L++){const n=n0-L;for(let i=0;i<n;i++){if(r()<.06)continue;const sx=ux-inner/2+rr+L*rr+i*2*rr+(r()-.5)*.012;const ry=(r()-.5)*.22,len=.34+r()*.14;scrolls.push({x:sx,y:base+rr+L*rr*1.72+(r()-.5)*.008,z:zf-len/2-.02+(r()-.5)*.05,r:rr*(.9+r()*.18),sq:.88+r()*.16,len,rx:(r()-.5)*.08,ry,rz:r()*6.28,t:.72+r()*.38});}}
   if(r()<.45)for(let j=0;j<1+(r()*2|0);j++){const tx=ux-inner/2+.1+r()*(inner-.2);tags.push({x:tx,y:y+gap-.09-.02,z:zf+.012,rz:(r()-.5)*.25});strings.push({x:tx,y:y+gap-.03,z:zf+.012});}}}
 instScrolls(scrolls);instBoxes(tags,.05,.075,.006,mStd('tag',{color:'#b89a68',roughness:.9}));instBoxes(strings,.004,.07,.004,mStd('string',{color:'#5a4630'}));}
function scriptorium(){const PL=mPlaster();GEO.scr=GEO.scr||new THREE.CylinderGeometry(.05,.05,.38,10);
 archiveShelves(-19.75,-6.25,-11.75);
 prop('rotoli_archivio',{x:-18.9,z:-10.75,ry:.3,w:.75});prop('rotoli_archivio',{x:-7.1,z:-10.8,ry:-.4,w:.7});
 prop('rotolo_sigillo',{x:-8.72,y:.842,z:-9.58,ry:.35,w:.3,small:1});
 if(mdlMesh('wooden_table_02',1.2,'max',-12.6,0,-5.4,.05)){const tb=mdlGeos('wooden_table_02',1.2,'max');const ty=new THREE.Box3().setFromBufferAttribute(tb[0].geo.attributes.position).max.y;mdlMesh('wooden_bowl_01',.36,'max',-12.75,ty,-5.4,.4);for(const [dx,dz,r] of [[0,0,0],[.07,.05,1],[-.06,.06,2],[.02,-.07,3]])mdlMesh('food_pomegranate_01',.095,'max',-12.75+dx,ty+.045+(dx===0&&dz===0?.04:0),-5.4+dz,r,false);mdlMesh('food_pomegranate_01',.095,'max',-12.3,ty,-5.25,1.2,false);addCol(-13.2,-12,-5.8,-5);}
 // fascia in mattoni smaltati con guardie sulla parete ovest
 const gt=guardsTex();const gp=new THREE.Mesh((()=>{const g=new THREE.PlaneGeometry(11.5,2.2);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*11.5/gt.w);return g;})(),mBand(gt,'guard'));gp.position.set(-19.73,1.1,-5.95);gp.rotation.y=Math.PI/2;gp.receiveShadow=true;world.add(gp);
 const bt=borderTex();const bp=new THREE.Mesh((()=>{const g=new THREE.PlaneGeometry(11.5,.25);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*11.5/bt.w);return g;})(),mBand(bt,'b'));bp.position.set(-19.73,2.325,-5.95);bp.rotation.y=Math.PI/2;world.add(bp);
 // finestra con grata e luce del giorno
 const WD=mOld();for(let k=-2;k<=2;k++){boxM(-20,3.75,-6+k*.22,.06,1.1,.03,WD,false,1);}for(let k=-2;k<=2;k++){boxM(-20,3.75+k*.22,-6,.06,.03,1.1,WD,false,1);}boxM(-19.8,3.18,-6,.4,.06,1.3,mStone(),false,1);
 const spot=new THREE.SpotLight(0xffe2b8,420,26,.42,.75,2);spot.position.set(-24.5,6.6,-6);spot.target.position.set(-14.5,0,-4.6);spot.castShadow=true;spot.shadow.radius=4;spot.shadow.mapSize.set(1024,1024);spot.shadow.bias=-.0006;world.add(spot,spot.target);
 const dir=new THREE.Vector3().subVectors(spot.target.position,spot.position).normalize();shaftDir(-20,3.75,-6,dir,11,'grata');dust(-19.5,-12,-9,-2,4,160);
 writingDesk(-16.6,-7.6,0);stool(-16.6,-6.85);npc('Scriba',-16.6,-6.95,'#cdb68a',null,{sit:1,face:Math.PI,hat:'none',nolabel:1,beard:'#1e140c'});
 writingDesk(-9.3,-9.35,0);stool(-9.3,-8.6);npc('Scriba',-9.3,-8.7,'#c9b088',null,{sit:1,face:Math.PI,hat:'none',nolabel:1,beard:'#2a1a10'});
 npc('Scriba',-14,-10.55,'#d2bc92',null,{read:1,face:Math.PI-.5,hat:'none',nolabel:1,beard:'#1e140c'});
 const wt=new THREE.Mesh(uvBox(2,.9,1.2,1.5),mOld());wt.position.set(-17,.45,-3.6);wt.castShadow=wt.receiveShadow=true;world.add(wt);addCol(-18,-16,-4.2,-3);
 const w=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.07,48),mGold());w.rotation.x=Math.PI/2.4;w.position.set(-17,1.22,-3.6);w.castShadow=true;world.add(w);act(-17,-3.6,'Usa la ruota del calendario',e1Wheel);
 wallLamp(-13,2.4,-.3,Math.PI);for(const x of [-17,-12.5,-8]){const ch=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,1.4,4),mBronze());ch.position.set(x,4.3,-9.6);world.add(ch);const lb=new THREE.Mesh(GEO.lb2,mStd('darkclay',{}));lb.position.set(x,3.5,-9.6);world.add(lb);const f=flameQ(.12,.2);f.position.set(x+.08,3.6,-9.6);world.add(f);FLAMES.push(f);const l=new THREE.PointLight(0xffb060,14,11,2);l.position.set(x,3.3,-9.8);world.add(l);flick.push({l,b:14});}}
/* fasci di luce delle finestre, resi in Blender (tools/raggi): luce del sole diffusa dal pulviscolo, con le righe d'ombra della grata.
   Tre piani incrociati lungo l'asse del fascio; ognuno sparisce quando lo si guarda di taglio e vicino alla camera,
   così il fascio sembra un volume. Il pulviscolo si muove piano dentro la luce */
const BEAMS=[];const BEAMTX={};
function beamTex(k){return BEAMTX[k]||(BEAMTX[k]=(()=>{const t=new THREE.TextureLoader().load(`assets/raggi${HD?'_hd':''}/fascio_${k}.jpg`);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;})());}
function shaftDir(px,py,pz,d,L,kind='aperta',o={}){const S=o.S||1.1,col=new THREE.Color(o.col||0xffe0b0),I=o.I==null?1:o.I;
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:true,
  uniforms:{map:{value:beamTex(kind)},col:{value:col.multiplyScalar(I*.32)},t:FIRE_T},
  vertexShader:'varying vec2 vUv;varying vec3 vW,vN;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'uniform sampler2D map;uniform vec3 col;uniform float t;varying vec2 vUv;varying vec3 vW,vN;'+
   'float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);'+
   'return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}'+
   'void main(){vec3 V=cameraPosition-vW;float dc=length(V);V/=dc;float a=abs(dot(V,vN));a=smoothstep(.08,.55,a);'+
   'float near=smoothstep(.25,1.6,dc);vec3 q=vW*1.4+vec3(t*.035,t*.02,-t*.03);float m=.62+.55*(n3(q)*.65+n3(q*2.3)*.35);'+
   'vec3 c=texture2D(map,vUv).rgb;c*=c;gl_FragColor=vec4(col*c*a*near*m,1.);}'});
 const g=new THREE.Group();g.position.set(px,py,pz);g.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),d.clone().normalize());world.add(g);
 const geo=new THREE.PlaneGeometry(L,S*2).translate(L/2,0,0);for(let k=0;k<3;k++){const m=new THREE.Mesh(geo,mat);m.rotation.x=k*Math.PI/3;m.renderOrder=4;m.frustumCulled=false;g.add(m);}
 BEAMS.push({o:new THREE.Vector3(px,py,pz),d:d.clone().normalize(),L,S});return g;}

/* ===== Interni del palazzo di Susa =====
   Soffitti a cassettoni di cedro, tappeti, tessuti, lampade a olio e vasellame. Perspicacia, «Susa», ricorda il legno
   di cedro e le decorazioni del palazzo; Est 1:6 i tessuti bianchi e azzurri. Disegni e disposizione sono del gioco. */
const mCedar=()=>{const t=woodTex();return mStd('cedar',{map:t.map,normalMap:t.normal,color:'#d6956a',roughness:.55});};
function coffers(x0,z0,x1,z1,y,cell=1.6){const nx=Math.max(1,Math.round((x1-x0)/cell)),nz=Math.max(1,Math.round((z1-z0)/cell)),cx=(x1-x0)/nx,cz=(z1-z0)/nz;
 const W=[],P=[],G=[];const bx=(arr,x,yy,z,w,h,d)=>{const g=uvBox(w,h,d,1.5);g.translate(x,yy,z);arr.push(g);};
 bx(P,(x0+x1)/2,y+.1,(z0+z1)/2,x1-x0,.2,z1-z0);
 for(let i=0;i<=nx;i++)bx(W,x0+i*cx,y-.17,(z0+z1)/2,.24,.34,z1-z0);
 for(let j=0;j<=nz;j++)bx(W,(x0+x1)/2,y-.17,z0+j*cz,x1-x0,.34,.24);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const mx=x0+(i+.5)*cx,mz=z0+(j+.5)*cz,iw=cx-.24-.16,id=cz-.24-.16;
  bx(W,mx,y-.06,mz-id/2,iw,.12,.08);bx(W,mx,y-.06,mz+id/2,iw,.12,.08);bx(W,mx-iw/2,y-.06,mz,.08,.12,id);bx(W,mx+iw/2,y-.06,mz,.08,.12,id);
  const r=new THREE.CylinderGeometry(Math.min(cx,cz)*.11,Math.min(cx,cz)*.13,.06,12);r.translate(mx,y-.03,mz);G.push(r);
  const k=new THREE.SphereGeometry(Math.min(cx,cz)*.05,8,6);k.translate(mx,y-.07,mz);G.push(k);}
 const add=(arr,mat)=>{const m=new THREE.Mesh(mergeGeometries(arr.map(g=>g.index?g.toNonIndexed():g)),mat);m.castShadow=m.receiveShadow=true;world.add(m);};
 add(P,mStd('cedarPanel',{map:woodTex().map,color:'#8a5236',roughness:.6}));add(W,mCedar());add(G,mGold());}
function rugTex(k){const key='rug'+k;if(TX[key])return TX[key];const W=512,H=768,r=rng(11+k);const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const P=[['#7a1f1c','#1f2f5a','#d9c59a','#b0802e','#3d1410'],['#1e3354','#8a2a20','#e2d4b0','#c09040','#0f1a30']][k%2];const [field,bord,ivory,gold,dark]=P;
 g.clearRect(0,0,W,H);const F=22;g.fillStyle=field;g.fillRect(0,F,W,H-2*F);
 // frange
 g.strokeStyle=ivory;g.lineWidth=2;for(let x=4;x<W;x+=6){g.beginPath();g.moveTo(x,F);g.lineTo(x+(r()-.5)*4,2+r()*6);g.stroke();g.beginPath();g.moveTo(x,H-F);g.lineTo(x+(r()-.5)*4,H-2-r()*6);g.stroke();}
 // bordure
 const band=(i,w,col)=>{g.fillStyle=col;g.fillRect(i,F+i,W-2*i,w);g.fillRect(i,H-F-i-w,W-2*i,w);g.fillRect(i,F+i,w,H-2*F-2*i);g.fillRect(W-i-w,F+i,w,H-2*F-2*i);};
 band(0,10,dark);band(10,6,ivory);band(16,44,bord);band(60,6,ivory);band(66,8,dark);
 g.fillStyle=gold;for(let y=F+40;y<H-F-40;y+=36){for(const x of [38,W-38]){g.beginPath();g.moveTo(x,y-12);g.lineTo(x+12,y);g.lineTo(x,y+12);g.lineTo(x-12,y);g.closePath();g.fill();}}
 for(let x=60;x<W-50;x+=36){for(const y of [F+38,H-F-38]){g.beginPath();g.moveTo(x,y-12);g.lineTo(x+12,y);g.lineTo(x,y+12);g.lineTo(x-12,y);g.closePath();g.fill();}}
 g.fillStyle=ivory;for(let y=F+40;y<H-F-40;y+=36)for(const x of [38,W-38]){g.beginPath();g.arc(x,y,3,0,7);g.fill();}
 // campo con piccoli motivi
 for(let y=F+100;y<H-F-90;y+=40)for(let x=100;x<W-90;x+=40){g.fillStyle=((x+y)/40)%2?gold:ivory;g.globalAlpha=.55;g.beginPath();g.moveTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);g.lineTo(x-7,y);g.closePath();g.fill();}
 g.globalAlpha=1;
 // medaglione centrale
 const mx=W/2,my=H/2;g.fillStyle=bord;g.beginPath();g.moveTo(mx,my-200);g.lineTo(mx+130,my);g.lineTo(mx,my+200);g.lineTo(mx-130,my);g.closePath();g.fill();
 g.strokeStyle=ivory;g.lineWidth=6;g.stroke();g.fillStyle=gold;g.beginPath();g.arc(mx,my,60,0,7);g.fill();g.fillStyle=field;g.beginPath();g.arc(mx,my,44,0,7);g.fill();
 g.fillStyle=ivory;for(let a=0;a<12;a++){const an=a*Math.PI/6;g.beginPath();g.ellipse(mx+Math.cos(an)*28,my+Math.sin(an)*28,10,4,an,0,7);g.fill();}
 g.fillStyle=gold;g.beginPath();g.arc(mx,my,9,0,7);g.fill();
 for(const [sx,sy] of [[1,1],[1,-1],[-1,1],[-1,-1]]){g.fillStyle=bord;g.beginPath();g.moveTo(mx+sx*150,my+sy*300);g.lineTo(mx+sx*150,my+sy*230);g.lineTo(mx+sx*90,my+sy*300);g.closePath();g.fill();}
 // usura e trama
 const id=g.getImageData(0,0,W,H),d=id.data;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const y=(i/4/W)|0,x=(i/4)%W,v=(r()-.5)*26+((x+y)%3===0?-8:0);d[i]+=v;d[i+1]+=v;d[i+2]+=v;}g.putImageData(id,0,0);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return TX[key]=t;}
function rug(x,z,w,l,rot=0,k=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l),mStd('rug'+k,{map:rugTex(k),roughness:.97,alphaTest:.5,side:THREE.DoubleSide}));m.rotation.set(-Math.PI/2,0,rot);m.position.set(x,.014,z);m.receiveShadow=true;world.add(m);}
function tapTex(k){const key='tap'+k;if(TX[key])return TX[key];const W=256,H=512,r=rng(31+k);const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const P=[['#e9e2d0','#2e5a8a','#c9a24a','#7a2e2a'],['#2e4f7e','#e6dcc4','#c9a24a','#5a2240'],['#8a2a24','#e3d6b4','#c9a24a','#1f2f5a']][k%3];const [base,a,gold,b]=P;
 g.clearRect(0,0,W,H);g.fillStyle=base;g.fillRect(0,0,W,H-30);
 g.fillStyle=a;g.fillRect(0,0,W,26);g.fillRect(0,H-70,W,40);g.fillRect(0,0,20,H-30);g.fillRect(W-20,0,20,H-30);
 g.fillStyle=gold;for(let x=0;x<W;x+=24){g.beginPath();g.moveTo(x,26);g.lineTo(x+12,40);g.lineTo(x+24,26);g.closePath();g.fill();g.beginPath();g.moveTo(x,H-70);g.lineTo(x+12,H-84);g.lineTo(x+24,H-70);g.closePath();g.fill();}
 // file di rosette (motivo del palazzo)
 for(let y=90;y<H-110;y+=70){g.fillStyle=b;g.fillRect(30,y-2,W-60,4);for(let x=56;x<W-30;x+=48){g.fillStyle=a;g.beginPath();g.arc(x,y+30,15,0,7);g.fill();g.fillStyle=gold;for(let q=0;q<8;q++){const an=q*Math.PI/4;g.beginPath();g.ellipse(x+Math.cos(an)*8,y+30+Math.sin(an)*8,5,2.4,an,0,7);g.fill();}g.fillStyle=base;g.beginPath();g.arc(x,y+30,3,0,7);g.fill();}}
 // nappe
 for(let x=10;x<W;x+=20){g.fillStyle=gold;g.fillRect(x-2,H-30,4,10);g.fillStyle=b;g.beginPath();g.moveTo(x-5,H-20);g.lineTo(x+5,H-20);g.lineTo(x+2,H-2);g.lineTo(x-2,H-2);g.closePath();g.fill();}
 const id=g.getImageData(0,0,W,H),d=id.data;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const y=(i/4/W)|0,v=(r()-.5)*18+(y%2?-5:4);d[i]+=v;d[i+1]+=v;d[i+2]+=v;}g.putImageData(id,0,0);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return TX[key]=t;}
/* tessuto appeso a un'asta: (x,z) sulla parete, rot = direzione in cui guarda il tessuto */
function tapestry(x,y,z,w,h,rot,k=0){const g=new THREE.PlaneGeometry(w,h,14,6);const p=g.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)/w,v=(p.getY(i)/h+.5);p.setZ(i,Math.sin(u*Math.PI*5+k)*.035*(1.2-v)+.03);}g.computeVertexNormals();
 const m=new THREE.Mesh(g,mStd('tap'+k,{map:tapTex(k),roughness:.92,alphaTest:.5,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.y=rot;m.receiveShadow=true;m.castShadow=true;world.add(m);
 const rod=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,w+.3,8),mBronze());rod.rotation.z=Math.PI/2;rod.position.set(0,h/2+.02,.06);m.add(rod);
 for(const s of [-1,1]){const kn=new THREE.Mesh(GEO.knob||(GEO.knob=new THREE.SphereGeometry(.055,10,8)),mGold());kn.position.set(s*(w/2+.17),h/2+.02,.06);m.add(kn);}}
/* lucerna di terracotta a piattino con beccuccio pizzicato (tipo dell'epoca persiana) */
function oilLamp(x,y,z,rot=0,light=0){if(light)moths(new THREE.Vector3(x,y+.22,z),5,.22);const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;
 const b=new THREE.Mesh(GEO.olb||(GEO.olb=new THREE.LatheGeometry([[0,0],[.045,0],[.07,.015],[.085,.04],[.09,.05],[.08,.045],[.06,.025],[0,.02]].map(p=>new THREE.Vector2(p[0],p[1])),16)),mStd('lampclay',{color:'#b0703e',roughness:.8}));b.castShadow=true;g.add(b);
 const sp=new THREE.Mesh(GEO.ols||(GEO.ols=(()=>{const c=new THREE.ConeGeometry(.03,.07,8,1,true);c.rotateZ(Math.PI/2);c.translate(.1,.045,0);return c;})()),mStd('lampclay',{}));g.add(sp);
 const f=flameQ(.09,.15);f.position.set(.125,.07,0);g.add(f);FLAMES.push(f);world.add(g);
 if(light&&Q!=='bassa'){const l=new THREE.PointLight(0xffa850,light,6,2);const w=new THREE.Vector3(.13,.2,0).applyAxisAngle(new THREE.Vector3(0,1,0),rot);l.position.set(x+w.x,y+w.y,z+w.z);world.add(l);flick.push({l,b:light});}
}
function lampstand(x,z,light=0){const B=mBronze();const g=new THREE.Group();g.position.set(x,0,z);
 const rod=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,1.45,8),B);rod.position.y=.78;g.add(rod);
 for(let i=0;i<3;i++){const l=new THREE.Mesh(GEO.lsl||(GEO.lsl=new THREE.CylinderGeometry(.018,.012,.34,6)),B);const a=i*Math.PI*2/3;l.position.set(Math.cos(a)*.12,.12,Math.sin(a)*.12);l.rotation.set(Math.sin(a)*.8,0,-Math.cos(a)*.8);g.add(l);}
 for(const yy of [.5,1.0]){const k=new THREE.Mesh(GEO.knob||(GEO.knob=new THREE.SphereGeometry(.055,10,8)),B);k.position.y=yy;g.add(k);}
 const pl=new THREE.Mesh(new THREE.CylinderGeometry(.14,.06,.05,14),B);pl.position.y=1.52;g.add(pl);g.traverse(o=>{o.castShadow=true;});world.add(g);addCol(x-.2,x+.2,z-.2,z+.2);
 oilLamp(x,1.545,z,0,light);}
/* vasellame: giara, brocca, ciotola, pithos */
const POTS={jar:[[0,0],[.1,0],[.18,.06],[.27,.28],[.29,.5],[.25,.72],[.14,.86],[.1,.92],[.12,.97],[.1,1],[0,1]],
 jug:[[0,0],[.08,0],[.13,.05],[.17,.2],[.16,.32],[.09,.42],[.06,.5],[.08,.6],[.06,.6],[0,.6]],
 bowl:[[0,0],[.06,0],[.12,.03],[.18,.09],[.21,.14],[.2,.15],[.16,.1],[.05,.04],[0,.04]],
 pithos:[[0,0],[.14,0],[.3,.12],[.42,.45],[.44,.75],[.36,1.05],[.2,1.22],[.17,1.3],[.21,1.35],[.18,1.38],[0,1.38]]};
function pot(x,z,kind='jar',s=1,y=0,c='#a8643a'){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=(x*7+z*3)%6;
 const geo=GEO['pot'+kind]||(GEO['pot'+kind]=new THREE.LatheGeometry(POTS[kind].map(p=>new THREE.Vector2(p[0],p[1])),20));
 const m=new THREE.Mesh(geo,mStd('pot'+c,{color:c,roughness:.82}));m.scale.setScalar(s);m.castShadow=m.receiveShadow=true;g.add(m);
 if(kind!=='bowl'){const top=POTS[kind][POTS[kind].length-3][1]*s,bnd=new THREE.Mesh(new THREE.CylinderGeometry(POTS[kind][4][0]*s*1.01,POTS[kind][4][0]*s*1.01,.05*s,20,1,true),mStd('potband',{color:'#3a2418',roughness:.8}));bnd.position.y=POTS[kind][4][1]*s;g.add(bnd);
  if(kind==='jug'){const h=new THREE.Mesh(new THREE.TorusGeometry(.09*s,.017*s,6,12,Math.PI*1.2),mStd('pot'+c,{}));h.position.set(.13*s,.4*s,0);h.rotation.z=-Math.PI/2.4;g.add(h);}
  if(kind==='jar'||kind==='pithos'){for(const sd of [-1,1]){const h=new THREE.Mesh(new THREE.TorusGeometry(.07*s,.02*s,6,10,Math.PI),mStd('pot'+c,{}));h.position.set(sd*.24*s*(kind==='pithos'?1.5:1),.72*s*(kind==='pithos'?1.4:1),0);h.rotation.z=sd>0?-Math.PI/2:Math.PI/2;g.add(h);}}}
 world.add(g);if(kind!=='bowl'&&y===0){const rr=(kind==='pithos'?.44:.28)*s;addCol(x-rr,x+rr,z-rr,z+rr);}}
/* finestra alta: fascio di sole e chiazza di luce sul pavimento proiettata lungo la direzione d */
function patchTex(bars=0){const key='patch'+bars;if(TX[key])return TX[key];const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 const gr=g.createImageData(128,128),d=gr.data;for(let y=0;y<128;y++)for(let x=0;x<128;x++){const e=Math.min(x,127-x,y,127-y)/14;const v=Math.max(0,Math.min(1,e));const i=(y*128+x)*4;d[i]=d[i+1]=d[i+2]=255*v*v*(3-2*v);d[i+3]=255;}g.putImageData(gr,0,0);
 if(bars){g.filter='blur(2px)';g.fillStyle='#000';for(let k=1;k<=bars;k++){const q=k*128/(bars+1);g.fillRect(q-3,0,6,128);g.fillRect(0,q-3,128,6);}}
 const t=new THREE.CanvasTexture(c);return TX[key]=t;}
function sunPatch(corners,d,I=1,bars=0){const pts=corners.map(([x,y,z])=>{const t=y/-d.y;return [x+d.x*t,.022,z+d.z*t];});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...pts[0],...pts[1],...pts[2],...pts[0],...pts[2],...pts[3]],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
 const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:patchTex(bars),color:new THREE.Color(1,.78,.5).multiplyScalar(.85*I),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));world.add(m);
 const c=pts.reduce((a,p)=>[a[0]+p[0]/4,0,a[2]+p[2]/4],[0,0,0]);return c;}

/* ===== Texture fotografiche (assets/textures, generate da tools/gen_textures.py) ===== */
const TLD=new THREE.TextureLoader();const PTX={};
/* scala delle texture Poly Haven rispetto alle UV metriche del gioco (1 unità UV = 2 m sulle pareti, 4 m sul terreno) */
const TEXREP={tessuto:[2,2],ashlar:[.6,1],earth:[2,2],column:[1,3],pavement:[2,2],dirtfloor:[2,2],dryearth:[2,2]};
/* materiali ripetibili cotti in Blender (tools/materiali): 1024 px per il PC, 512 per il telefono */
const MATB=new Set(['calce','lastre','cedro','mattoni','tessuto']);
function ptex(name){if(PTX[name])return PTX[name];const rp=TEXREP[name]||[1,1];const dir=MATB.has(name)?(HD?'materiali_hd':'materiali'):'textures';const L=(f,srgb)=>{const t=TLD.load(`assets/${dir}/${name}_${f}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rp[0],rp[1]);t.anisotropy=ANISO;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;};return PTX[name]={map:L('col',true),normalMap:L('nrm'),roughnessMap:L('rgh')};}
/* anti-ripetizione: due campionamenti (ruotato e scalato) mescolati con rumore a bassa frequenza */
const ANTITILE=new Set(['earth','dryearth','dirtfloor']);
function antiTile(m){m.customProgramCacheKey=()=>'antitile';m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
 vec2 uvB=mat2(.8,-.6,.6,.8)*vMapUv*.71+vec2(.37,.71);
 float nz=.5+.5*sin(vMapUv.x*.53+sin(vMapUv.y*.41)*2.)*cos(vMapUv.y*.47+sin(vMapUv.x*.29)*2.);
 vec4 sampledDiffuseColor=mix(texture2D(map,vMapUv),texture2D(map,uvB),smoothstep(.3,.7,nz));
 diffuseColor*=sampledDiffuseColor;
#endif`).replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;
#ifdef USE_ROUGHNESSMAP
 vec2 uvR=mat2(.8,-.6,.6,.8)*vRoughnessMapUv*.71+vec2(.37,.71);
 float nr=.5+.5*sin(vRoughnessMapUv.x*.53+sin(vRoughnessMapUv.y*.41)*2.)*cos(vRoughnessMapUv.y*.47+sin(vRoughnessMapUv.x*.29)*2.);
 roughnessFactor*=mix(texture2D(roughnessMap,vRoughnessMapUv).g,texture2D(roughnessMap,uvR).g,smoothstep(.3,.7,nr));
#endif`);};return m;}
function mPBR(name,tint='#ffffff',vc=false){const k='p'+name+tint+(vc?'v':'');if(MX[k])return MX[k];const m=new THREE.MeshStandardMaterial(Object.assign({color:tint,roughness:1,metalness:0,vertexColors:vc},ptex(name)));const mm=ANTITILE.has(name)?antiTile(m):m;const sk=SURFK[name];return MX[k]=sk?surfDetail(mm,sk):mm;}
/* ===== Legno consumato: soglie lisce al centro dove si cammina, porte con lo sporco in basso e lucide dove si spingono ===== */
function sillTex(){if(TX.sill)return TX.sill;const W=512,H=128,r=rng(61);const [c,g]=cv(W,H),[hc,hg]=cv(W,H);
 const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#5a3e26');gr.addColorStop(.5,'#7a5a3a');gr.addColorStop(1,'#5a3e26');g.fillStyle=gr;g.fillRect(0,0,W,H);hg.fillStyle='#808080';hg.fillRect(0,0,W,H);
 for(let k=0;k<70;k++){const y=r()*H,a=.04+r()*.1;g.strokeStyle=`rgba(${r()<.5?'40,25,12':'150,115,75'},${a})`;g.lineWidth=.7+r()*1.6;g.beginPath();g.moveTo(0,y);for(let x=0;x<=W;x+=32)g.lineTo(x,y+Math.sin(x*.01+k)*3+(r()-.5)*1.5);g.stroke();
  hg.strokeStyle=`rgba(0,0,0,${a*1.6})`;hg.lineWidth=1;hg.beginPath();hg.moveTo(0,y);for(let x=0;x<=W;x+=32)hg.lineTo(x,y+Math.sin(x*.01+k)*3);hg.stroke();}
 // conca consumata al centro: legno più chiaro, liscio e lucido
 const wr=g.createRadialGradient(W/2,H/2,8,W/2,H/2,W*.36);wr.addColorStop(0,'rgba(196,160,112,.55)');wr.addColorStop(.6,'rgba(170,130,85,.25)');wr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=wr;g.fillRect(0,0,W,H);
 const hw=hg.createRadialGradient(W/2,H/2,8,W/2,H/2,W*.36);hw.addColorStop(0,'rgba(0,0,0,.45)');hw.addColorStop(1,'rgba(0,0,0,0)');hg.fillStyle=hw;hg.fillRect(0,0,W,H);
 // sporco e polvere negli angoli e alle estremità, bordi smussati
 for(const x of [0,W]){const d=g.createRadialGradient(x,H/2,0,x,H/2,W*.22);d.addColorStop(0,'rgba(40,28,16,.6)');d.addColorStop(1,'rgba(40,28,16,0)');g.fillStyle=d;g.fillRect(0,0,W,H);}
 for(let e=0;e<10;e++){g.strokeStyle=`rgba(30,20,10,${(1-e/10)*.25})`;g.strokeRect(e,e,W-2*e,H-2*e);hg.strokeStyle=`rgba(0,0,0,${(1-e/10)*.6})`;hg.strokeRect(e,e,W-2*e,H-2*e);}
 for(let k=0;k<26;k++){const x=W*.25+r()*W*.5,y=r()*H;g.strokeStyle='rgba(230,200,160,.18)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*40,y+(r()-.5)*6);g.stroke();}
 const t={map:ctex(c),normal:normalTex(hc,2.5)};t.map.wrapS=t.map.wrapT=THREE.ClampToEdgeWrapping;return TX.sill=t;}
function mSill(){if(MX.sill)return MX.sill;const t=sillTex();return MX.sill=new THREE.MeshStandardMaterial({map:t.map,normalMap:t.normal,roughness:.62});}
function doorTex(){if(TX.doorw)return TX.doorw;const W=256,H=512,r=rng(62);const [c,g]=cv(W,H),[hc,hg]=cv(W,H);hg.fillStyle='#808080';hg.fillRect(0,0,W,H);const n=5,pw=W/n;
 for(let i=0;i<n;i++){const tone=95+r()*25;g.fillStyle=`rgb(${tone+20},${tone-5},${tone-35})`;g.fillRect(i*pw,0,pw,H);
  for(let k=0;k<18;k++){const x=i*pw+4+r()*(pw-8);g.strokeStyle=`rgba(${r()<.5?'45,30,15':'170,140,100'},${.08+r()*.1})`;g.lineWidth=.8+r()*1.4;g.beginPath();g.moveTo(x,0);for(let y=0;y<=H;y+=40)g.lineTo(x+Math.sin(y*.02+k)*2,y);g.stroke();}
  g.fillStyle='rgba(20,12,6,.75)';g.fillRect(i*pw,0,2,H);hg.fillStyle='#000';hg.fillRect(i*pw,0,3,H);
  if(r()<.6){const y=60+r()*380;g.fillStyle='rgba(40,25,10,.6)';g.beginPath();g.ellipse(i*pw+pw/2,y,5,9,0,0,7);g.fill();}}
 // traverse
 for(const y of [70,H-90]){g.fillStyle='rgba(70,45,25,.85)';g.fillRect(0,y,W,30);hg.fillStyle='#c8c8c8';hg.fillRect(0,y,W,30);g.fillStyle='rgba(20,12,6,.5)';g.fillRect(0,y+28,W,3);}
 // sporco e acqua schizzati in basso, zona lucida dove la mano spinge
 const d=g.createLinearGradient(0,H,0,H-110);d.addColorStop(0,'rgba(60,45,30,.85)');d.addColorStop(1,'rgba(60,45,30,0)');g.fillStyle=d;g.fillRect(0,H-110,W,110);
 const hd=g.createRadialGradient(W*.75,H*.5,4,W*.75,H*.5,70);hd.addColorStop(0,'rgba(40,24,12,.55)');hd.addColorStop(.5,'rgba(70,45,25,.25)');hd.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=hd;g.fillRect(0,0,W,H);
 g.fillStyle='#3a2616';g.beginPath();g.arc(W*.78,H*.5,8,0,7);g.fill();g.fillStyle='rgba(200,160,110,.4)';g.beginPath();g.arc(W*.77,H*.495,3,0,7);g.fill();hg.fillStyle='#fff';hg.beginPath();hg.arc(W*.78,H*.5,8,0,7);hg.fill();
 for(let k=0;k<30;k++){const x=r()*W,y=H*.3+r()*H*.6;g.strokeStyle='rgba(30,18,8,.25)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*24,y+(r()-.5)*24);g.stroke();}
 const t={map:ctex(c),normal:normalTex(hc,2)};for(const k of ['map','normal']){t[k].wrapS=t[k].wrapT=THREE.ClampToEdgeWrapping;t[k].repeat.set(1/.86,1/1.85);}return TX.doorw=t;}
function mDoor(){if(MX.doorw)return MX.doorw;const t=doorTex();return MX.doorw=new THREE.MeshStandardMaterial({map:t.map,normalMap:t.normal,roughness:.85});}
/* soglia di legno consumato in un vano di porta: lungo x (dir='x') o lungo z */
function sill(x,z,len,dir='x',t=.5){const g=new THREE.BoxGeometry(len,.07,t);if(dir!=='x')g.rotateY(Math.PI/2);const m=new THREE.Mesh(g,mSill());m.position.set(x,.035,z);m.receiveShadow=true;world.add(m);}
/* ===== Superfici più ricche (calcolate nello shader, in coordinate del mondo) =====
   pietra: crepe sottili, licheni gialli e grigio-verdi sui lati in ombra, muschio e umidità alla base, sporco schizzato dal terreno;
   intonaco di fango: crepe da ritiro a rete, paglia nell'impasto, chiazze cadute che scoprono i mattoni crudi, colature della pioggia. */
const SURFK={calce:'plaster',lastre:'floor',mattoni:'mud',ashlar:'stone',stonehouse:'stone',rubble:'stone',pavement:'floor',mudplaster:'mud',yplaster:'plaster'};
/* rumore precalcolato e ripetibile (R: macchie grandi, G: medie, B: fini, A: rete di crepe) */
function surfNoise(){if(TX.surfN)return TX.surfN;const N=256,r=rng(808),d=new Uint8Array(N*N*4);
 const lat=p=>{const a=new Float32Array(p*p);for(let i=0;i<a.length;i++)a[i]=r();return a;};const L={};for(const p of [4,8,16,32,64,128])L[p]=lat(p);
 const vn=(x,y,p)=>{const a=L[p],fx=x*p/N,fy=y*p/N,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);const g=(i,j)=>a[((j%p+p)%p)*p+((i%p+p)%p)];return (g(ix,iy)*(1-sx)+g(ix+1,iy)*sx)*(1-sy)+(g(ix,iy+1)*(1-sx)+g(ix+1,iy+1)*sx)*sy;};
 const fbm=(x,y,ps)=>{let v=0,a=.5,t=0;for(const p of ps){v+=a*vn(x,y,p);t+=a;a*=.5;}return v/t;};
 const pts=[];for(let k=0;k<26;k++)pts.push([r()*N,r()*N]);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let d1=1e9,d2=1e9;for(const [px,py] of pts)for(let ox=-N;ox<=N;ox+=N)for(let oy=-N;oy<=N;oy+=N){const dd=Math.hypot(x-px-ox,y-py-oy);if(dd<d1){d2=d1;d1=dd;}else if(dd<d2)d2=dd;}
  const i=(y*N+x)*4;d[i]=fbm(x,y,[4,8,16,32])*255;d[i+1]=fbm(x,y,[8,16,32,64])*255;d[i+2]=fbm(x,y,[32,64,128])*255;d[i+3]=Math.max(0,1-(d2-d1)/5)*255;}
 const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return TX.surfN=t;}
function surfDetail(m,kind){if(m.userData.surf||Q==='bassa')return m;m.userData.surf=kind;const pk=m.customProgramCacheKey?m.customProgramCacheKey():'';m.customProgramCacheKey=()=>pk+'surf'+kind;const prev=m.onBeforeCompile;
 m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);sh.uniforms.uSunD={value:sunDir};sh.uniforms.uSurfN={value:surfNoise()};
  sh.vertexShader='varying vec3 vSWP;varying vec3 vSWN;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vec4 sdw=vec4(transformed,1.);vec3 sdn=objectNormal;
#ifdef USE_INSTANCING
 sdw=instanceMatrix*sdw;sdn=mat3(instanceMatrix)*sdn;
#endif
 vSWP=(modelMatrix*sdw).xyz;vSWN=normalize(mat3(modelMatrix)*sdn);`);
  sh.fragmentShader='varying vec3 vSWP;varying vec3 vSWN;uniform vec3 uSunD;uniform sampler2D uSurfN;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 P=vSWP,Nw=normalize(vSWN),aN=abs(Nw);vec2 fp=aN.y>.7?P.xz:(aN.x>aN.z?P.zy:P.xy);float up=Nw.y,wall=1.-step(.7,up);
  float shade=smoothstep(.25,-.45,dot(Nw,normalize(vec3(uSunD.x,0.,uSunD.z)+vec3(1e-4))));float low=1.-smoothstep(.05,1.1,P.y);
  vec4 nA=texture2D(uSurfN,fp*.07),nB=texture2D(uSurfN,fp*.33+.37),nC=texture2D(uSurfN,fp*1.9+.11);
  vec3 c=diffuseColor.rgb;
  ${kind==='stone'?`
  float zone=smoothstep(.5,.6,nA.r);float r1=abs(texture2D(uSurfN,fp*.21+.53).g-.5);float crack=(1.-smoothstep(.004,.014,r1))*zone*wall;c*=1.-crack*.5;
  float lich=smoothstep(.56,.68,nB.g)*smoothstep(.35,.62,nC.b)*(.3+.7*shade)*(1.-low*.5)*(1.-step(.75,up)*.6);
  c=mix(c,mix(vec3(.66,.52,.18),vec3(.48,.54,.4),step(.5,nA.g)),lich*.72);
  c=mix(c,vec3(.74,.73,.68),smoothstep(.62,.78,texture2D(uSurfN,fp*.6+.2).b)*smoothstep(.5,.7,nB.r)*.22*wall);
  float moss=low*(.3+.7*shade)*smoothstep(.45,.62,nA.g+nC.b*.25)*wall;c=mix(c,vec3(.2,.25,.1),moss*.6);
  c*=1.-low*smoothstep(.35,.65,nB.r)*.22;c=mix(c,c*vec3(.92,.86,.78),low*.35);`:''}
  ${kind==='floor'?`
  float zone=smoothstep(.45,.6,nA.r);float r1=abs(texture2D(uSurfN,fp*.25+.2).g-.5);c*=1.-(1.-smoothstep(.004,.013,r1))*zone*.5;
  c=mix(c,c*vec3(.86,.82,.76),smoothstep(.5,.75,nA.g)*.45);`:''}
  ${kind==='mud'||kind==='plaster'?`
  float net=smoothstep(.72,.95,texture2D(uSurfN,fp*.3+.6).a);float zone=smoothstep(.48,.6,nA.b+nA.r*.5-.25);c*=1.-net*zone*.42*wall;
  vec2 sc=fp*38.;vec2 ci=floor(sc);float hs=fract(sin(dot(ci,vec2(12.9898,78.233)))*43758.5453);float sa=hs*6.28;vec2 sf=fract(sc)-.5;vec2 sd=vec2(cos(sa),sin(sa));
  float st=(1.-smoothstep(.03,.08,abs(dot(sf,vec2(-sd.y,sd.x)))))*step(abs(dot(sf,sd)),.42)*step(.55,fract(hs*7.13));c=mix(c,vec3(.78,.66,.38),st*.5*wall);
  ${kind==='mud'?`
  float bv=texture2D(uSurfN,fp*.09+.8).r;float bare=smoothstep(.64,.67,bv)*wall;vec2 bp=vec2(fp.x+step(1.,mod(floor(fp.y/.11),2.))*.2,fp.y);vec2 bc=fract(vec2(bp.x/.4,bp.y/.11));
  float mortar=1.-step(.06,bc.x)*step(bc.x,.97)*step(.1,bc.y)*step(bc.y,.92);float bh=fract(sin(dot(floor(vec2(bp.x/.4,bp.y/.11)),vec2(41.3,17.7)))*43758.5);
  vec3 brick=mix(vec3(.5,.39,.28)*(.8+.25*bh)*(.85+.3*nC.b),vec3(.46,.4,.32),mortar)*diffuseColor.rgb/max(dot(diffuseColor.rgb,vec3(.33)),.05)*.33;c=mix(c,brick*1.8,bare*.85);c*=1.-smoothstep(.6,.64,bv)*(1.-bare)*.25*wall;`:''}
  float streak=smoothstep(.62,.85,texture2D(uSurfN,vec2(fp.x*.5,fp.y*.03)).g)*wall*(.4+.6*(1.-low));c*=1.-streak*.08;
  c*=1.-low*smoothstep(.35,.65,nB.r)*.25;`:''}
  diffuseColor.rgb=c;}`);};
 return m;}
/* modelli: tutte le parti con la stessa normalizzazione (centro in x/z, base a y=0, dimensione `size`) */
function mdlGeos(id,size,axis='max',only){const key=id+'|'+size+axis+(only??'');if(GEO[key])return GEO[key];let parts=MDL[id];if(!parts)return null;if(only!=null)parts=[parts[only]];const box=new THREE.Box3();parts.forEach(p=>{p.geo.computeBoundingBox();box.union(p.geo.boundingBox);});const c=new THREE.Vector3(),d=new THREE.Vector3();box.getCenter(c);box.getSize(d);const k=size/(axis==='y'?d.y:Math.max(d.x,d.z));return GEO[key]=parts.map(p=>{const g=p.geo.clone();g.translate(-c.x,-box.min.y,-c.z);g.scale(k,k,k);return {geo:g,mat:p.mat};});}
function mdlMesh(id,size,axis,x,y,z,ry=0,shadow=true){const parts=mdlGeos(id,size,axis);if(!parts)return null;const g=new THREE.Group();parts.forEach(p=>{const m=new THREE.Mesh(p.geo,p.mat);m.castShadow=shadow;m.receiveShadow=true;g.add(m);});g.position.set(x,y,z);g.rotation.y=ry;world.add(g);return g;}
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const gauss=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
const hill=(x,z,cx,cz,r,h)=>h*Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r));
function rectDist(x,z,r){const dx=Math.max(r[0]-x,0,x-r[1]),dz=Math.max(r[2]-z,0,z-r[3]);return Math.hypot(dx,dz);}
const wob=(x,z)=>Math.sin(x*.045+1.3)*Math.cos(z*.038-.7)*2.2+Math.sin(x*.11+z*.07)*.9+Math.sin(z*.13-x*.05)*.6;
let TH=()=>0,GY=()=>0;/* GY: quota del suolo dove il gioco ha un rilievo (0 altrove) */let HOUSES=[],PATHS=[];
function lumpy(detail,amp,f,seed){let g=new THREE.IcosahedronGeometry(1,detail);g.deleteAttribute('normal');g.deleteAttribute('uv');g=mergeVertices(g);const p=g.attributes.position;const v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=Math.sin(v.x*f+seed)*Math.cos(v.y*f*1.3+seed*.7)+Math.sin(v.z*f*1.7-seed)*.6+Math.sin((v.x+v.z)*f*2.6)*.35;v.multiplyScalar(1+amp*n);p.setXYZ(i,v.x,v.y,v.z);}const uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=p.getX(i)*.5+p.getZ(i)*.5;uv[i*2+1]=p.getY(i)*.5;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();return g;}
/* terreno con rilievi fuori dall'area di gioco (che resta piana) */
/* distanza dal sentiero più vicino (polilinee in PATHS) */
function pathDist(x,z){let best=1e9;for(const L of PATHS)for(let i=0;i<L.length-1;i++){const [ax,az]=L[i],[bx,bz]=L[i+1];const vx=bx-ax,vz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz)));best=Math.min(best,Math.hypot(x-ax-vx*t,z-az-vz*t));}return best;}
function terrain(cx,cz,tint,hf,paths=[]){TH=hf;PATHS=paths;const S2=440,seg=220;const g=new THREE.PlaneGeometry(S2,S2,seg,seg);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){const x=p.getX(i)+cx,z=p.getZ(i)+cz;p.setY(i,hf(x,z));uv.setXY(i,x/4,z/4);}g.computeVertexNormals();
 const n=g.attributes.normal,col=new Float32Array(p.count*3);const rock=new THREE.Color('#e4dccb'),grass=new THREE.Color('#b9bf8c'),base=new THREE.Color('#ffffff'),c=new THREE.Color();
 const trail=new THREE.Color('#e2cfac');for(let i=0;i<p.count;i++){const sl=1-n.getY(i),h=p.getY(i);c.copy(base).lerp(rock,sstep(.08,.3,sl)).lerp(grass,sstep(-2,-10,h)*.6+sstep(6,20,h)*.25);if(PATHS.length){const pd=pathDist(p.getX(i)+cx,p.getZ(i)+cz);if(pd<2.6)c.lerp(trail,(1-sstep(1.1,2.6,pd))*.85);}col.set([c.r,c.g,c.b],i*3);}
 g.setAttribute('color',new THREE.BufferAttribute(col,3));const m=new THREE.Mesh(g,mPBR('earth',tint,true));m.position.set(cx,-.01,cz);m.receiveShadow=true;world.add(m);}
/* ulivi, rocce e cespugli (istanziati) */
function rng2(seed){return rng(seed);}
function scatter(n,seed,area,avoid,minH=-99){const r=rng(seed),out=[];let k=0;while(out.length<n&&k<n*30){k++;const x=area[0]+r()*(area[1]-area[0]),z=area[2]+r()*(area[3]-area[2]);if(avoid&&rectDist(x,z,avoid)<2)continue;const y=TH(x,z);if(y<minH)continue;out.push({x,z,y,r:r(),r2:r(),r3:r()});}return out;}
/* fogliame a doppia faccia: il retro non va al buio (niente inversione della normale) */
const NOFLIP_CHUNK=THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection = 1.0;');
function noFlip(m){const prev=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',NOFLIP_CHUNK);};const pk=m.customProgramCacheKey;m.customProgramCacheKey=()=>(pk?pk.call(m):'')+'|noflip';return m;}
/* ===== Sentieri battuti: strisce di terra compattata che seguono il terreno, con bordi sfumati ===== */
function trailAlpha(){if(PTX.trail)return PTX.trail;const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');const r=rng(515);
 for(let yy=0;yy<256;yy+=2){const wob2=Math.sin(yy*.09)*5+Math.sin(yy*.031)*7;const g=x.createLinearGradient(0,0,64,0);const e1=.18+r()*.06,e2=.82-r()*.06;g.addColorStop(0,'#000');g.addColorStop(Math.max(.02,e1+wob2/64*.5),'#000');g.addColorStop(.42,'#fff');g.addColorStop(.58,'#fff');g.addColorStop(Math.min(.98,e2+wob2/64*.5),'#000');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,yy,64,2);}
 for(let i=0;i<500;i++){x.fillStyle=`rgba(0,0,0,${.15+r()*.3})`;x.beginPath();x.arc(r()*64,r()*256,1+r()*2.5,0,7);x.fill();}
 const t=new THREE.CanvasTexture(c);t.wrapT=THREE.RepeatWrapping;return PTX.trail=t;}
function trails(){if(!PATHS.length)return;const parts=[];const W=3;
 for(const L of PATHS){const pts=[];for(let i=0;i<L.length-1;i++){const [ax,az]=L[i],[bx,bz]=L[i+1];const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.6));for(let k=0;k<n;k++)pts.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n]);}pts.push(L[L.length-1]);
  const pos=[],uv=[],idx=[];let acc=0;for(let i=0;i<pts.length;i++){const [x,z]=pts[i],[px,pz]=pts[Math.max(0,i-1)],[nx,nz]=pts[Math.min(pts.length-1,i+1)];let dx=nx-px,dz=nz-pz;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;if(i>0)acc+=Math.hypot(x-px,z-pz);
   for(const sd of [-1,1]){const vx=x-dz*sd*W/2,vz=z+dx*sd*W/2;pos.push(vx,Math.max(TH(vx,vz),TH(x,z))+.16,vz);uv.push(sd<0?0:1,acc/9);}if(i<pts.length-1){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t;}g.setIndex(idx);g.computeVertexNormals();}parts.push(g);}
 const pd=ptex('dirtfloor');const m=MX.trail||(MX.trail=new THREE.MeshStandardMaterial({map:pd.map,normalMap:pd.normalMap,color:'#fff0d8',side:THREE.DoubleSide,alphaMap:trailAlpha(),transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
 const mesh=new THREE.Mesh(mergeGeometries(parts),m);mesh.receiveShadow=true;mesh.renderOrder=1;world.add(mesh);}
/* ===== Terreno: ciuffi d'erba secca e sassolini ===== */
function grassTex(){if(PTX.grass)return PTX.grass;const c=document.createElement('canvas');c.width=128;c.height=128;const x=c.getContext('2d');const r=rng(808);
 for(let i=0;i<46;i++){const bx=10+r()*108,len=50+r()*72,lean=(r()-.5)*40,w=1.4+r()*2.2;const t=r();const col=t<.5?`rgb(${196+r()*30|0},${170+r()*30|0},${110+r()*30|0})`:t<.8?`rgb(${150+r()*30|0},${140+r()*24|0},${92+r()*20|0})`:`rgb(${120+r()*20|0},${124+r()*20|0},${82+r()*16|0})`;
  x.strokeStyle=col;x.lineWidth=w;x.lineCap='round';x.beginPath();x.moveTo(bx,128);x.quadraticCurveTo(bx+lean*.3,128-len*.6,bx+lean,128-len);x.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;return PTX.grass=t;}
function grassGeo(){if(GEO.tuft)return GEO.tuft;const parts=[];for(let k=0;k<3;k++){const g=new THREE.PlaneGeometry(.75,.5);g.translate(0,.25,0);g.rotateY(k*Math.PI/3);const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);parts.push(g);}return GEO.tuft=mergeGeometries(parts);}
function grassMat(){if(MX.grass)return MX.grass;const m=new THREE.MeshStandardMaterial({map:grassTex(),alphaTest:.5,side:THREE.DoubleSide,roughness:1});
 windMat(m,'grass','position.y*position.y*.55',.5);return MX.grass=noFlip(m);}
/* aree: [[x0,x1,z0,z1,peso],...]; evita il nucleo della città (avoid), le case e i sentieri */
const NOGROW=[]; /* cerchi senza erba né sassi (vasche, fonti) */
function groundDetail(areas,avoid,seed){trails();if(Q==='bassa')return;const nG=Q==='alta'?2400:1100,nP=Q==='alta'?900:420;const r=rng(seed),tot=areas.reduce((a,b)=>a+(b[4]||1),0);
 const pick=()=>{let u=r()*tot;for(const A of areas){u-=(A[4]||1);if(u<=0)return A;}return areas[0];};
 const ok=(x,z)=>!(avoid&&rectDist(x,z,avoid)<1.5)&&!NOGROW.some(o=>Math.hypot(o.x-x,o.z-z)<o.r)&&pathDist(x,z)>1.6&&!HOUSES.some(o=>Math.abs(o.x-x)<o.w/2+1.4&&Math.abs(o.z-z)<o.d/2+1.4);
 const G=new THREE.InstancedMesh(grassGeo(),grassMat(),nG);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),ps=new THREE.Vector3(),c=new THREE.Color();let k=0,tries=0;
 while(k<nG&&tries<nG*6){tries++;const A=pick(),x=A[0]+r()*(A[1]-A[0]),z=A[2]+r()*(A[3]-A[2]);if(!ok(x,z))continue;const s1=.6+r()*.9;e.set(0,r()*6.28,0);q.setFromEuler(e);ps.set(x,TH(x,z)-.04,z);sc.set(s1,s1*(.7+r()*.6),s1);m.compose(ps,q,sc);G.setMatrixAt(k,m);c.setHSL(.11+r()*.05,.25+r()*.2,.62+r()*.22);G.setColorAt(k,c);k++;}
 G.count=k;G.receiveShadow=true;G.userData.noAO=true;world.add(G);
 const pg=GEO.pebble||(GEO.pebble=lumpy(1,.3,4.1,2.3));const Pm=new THREE.InstancedMesh(pg,mPBR('rubble','#e2dacb'),nP);k=0;tries=0;
 while(k<nP&&tries<nP*6){tries++;const A=pick(),x=A[0]+r()*(A[1]-A[0]),z=A[2]+r()*(A[3]-A[2]);if(avoid&&rectDist(x,z,avoid)<1)continue;const s1=.04+r()*r()*.16;e.set(r()*3,r()*6.28,r()*3);q.setFromEuler(e);ps.set(x,TH(x,z)-s1*.3,z);sc.set(s1*(1+r()*.6),s1*(.6+r()*.4),s1);m.compose(ps,q,sc);Pm.setMatrixAt(k,m);k++;}
 Pm.count=k;Pm.receiveShadow=true;Pm.castShadow=Q==='alta';world.add(Pm);}

/* ===== Paesaggio lontano: anello di alture oltre il terreno, con foschia più leggera ===== */
const ang=(a,b)=>{let d=a-b;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;return d;};
/* alture attorno a Gerusalemme (est = +x, nord = -z): Monte degli Ulivi a est, Scopus a nord-est, colline a sud e a ovest */
const JERU_PEAKS=[[0,440,78,.42,170,1],[-.78,560,70,.3,160,0],[1.45,470,52,.5,170,0],[3.14,650,60,1.1,260,0],[-1.75,720,55,.8,260,0],[2.3,560,40,.5,200,0],[.05,1080,210,.95,130,0]];
function farLand(cx,cz,peaks){if(Q==='bassa')return;const NA=Q==='alta'?200:120,NR=Q==='alta'?30:20,r0=200,r1=1150;const pos=[],col=[],uv=[],idx=[];
 const base=new THREE.Color('#ffffff'),olive=new THREE.Color('#c9cba6'),bare=new THREE.Color('#efe2c8'),cc=new THREE.Color();
 for(let ri=0;ri<=NR;ri++){const t=ri/NR,r=r0+(r1-r0)*Math.pow(t,1.7);for(let ai=0;ai<=NA;ai++){const a=ai/NA*Math.PI*2,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
  let prof=6+(12+9*Math.sin(a*5+r*.004)+6*Math.sin(a*11-r*.009)+4*Math.sin(a*23+r*.02))*sstep(r0,r0+260,r);let greenness=0;
  for(const [pa,pr,ph,aw,rw,gr] of peaks){const g=Math.exp(-((ang(a,pa)/aw)**2)-((r-pr)/rw)**2);prof+=ph*g;greenness=Math.max(greenness,gr*g);}
  const ex=Math.max(cx-219,Math.min(cx+219,x)),ez=Math.max(cz-219,Math.min(cz+219,z));const edge=TH(ex,ez)-1.2;const bl=sstep(r0,r0+130,r);const y=edge*(1-bl)+Math.max(prof,edge*.6)*bl;
  pos.push(x,y,z);uv.push(x/14,z/14);cc.copy(base).lerp(bare,.35+.3*Math.sin(a*7+r*.01)).lerp(olive,Math.min(1,greenness*1.4));col.push(cc.r,cc.g,cc.b);}}
 for(let ri=0;ri<NR;ri++)for(let ai=0;ai<NA;ai++){const a1=ri*(NA+1)+ai,b1=a1+NA+1;idx.push(a1,a1+1,b1,b1,a1+1,b1+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
 const m=MX.far||(MX.far=(()=>{const M2=new THREE.MeshStandardMaterial({map:ptex('earth').map,normalMap:ptex('earth').normalMap,color:'#e8dcc8',vertexColors:true,roughness:1});M2.customProgramCacheKey=()=>'farland';
  M2.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',`#ifdef USE_FOG
 #ifdef FOG_EXP2
  float fogF=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*.16);
 #else
  float fogF=smoothstep(fogNear,fogFar,vFogDepth);
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogF);
#endif`);};return M2;})());
 const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=false;world.add(mesh);}

/* ===== Acqua con riflessi: specchio con increspature (Reflector) ===== */
let WATERS=[];
/* acqua: onde piccole calcolate in Blender (modificatore Ocean, tools/acqua) in due strati che scorrono in direzioni diverse;
   nella Fonte anche le increspature del filo d'acqua e delle gocce (24 fotogrammi simulati, ripetuti senza scatti).
   La normal map piega il riflesso (cielo, mura, fiaccole), regola il Fresnel e fa brillare il sole o la luna sulle creste */
const WTEX=(()=>{const L=new THREE.TextureLoader(),d=`assets/acqua${HD?'_hd':''}/`;const o=L.load(d+'onde_nrm.jpg');o.wrapS=o.wrapT=THREE.RepeatWrapping;o.anisotropy=4;const r=L.load(d+'fonte_nrm.jpg');return {onde:o,fonte:r};})();
const WSHADER={uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},time:{value:0},deep:{value:new THREE.Color('#0b1612')},
  tN:{value:null},tR:{value:null},rip:{value:0},ldir:{value:new THREE.Vector3(0,1,0)},lcol:{value:new THREE.Color(1,1,1)},ppos:{value:new THREE.Vector3()},pcol:{value:new THREE.Color(0,0,0)}},
 vertexShader:`uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;varying vec2 vL;void main(){vL=uv;vUv=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 color,deep,ldir,lcol,ppos,pcol;uniform sampler2D tDiffuse,tN,tR;uniform float time,rip;varying vec4 vUv;varying vec3 vW;varying vec2 vL;
 vec3 nt(sampler2D t,vec2 p){return texture2D(t,p).xyz*2.-1.;}
 vec3 rf(float f){f=mod(f,24.);vec2 c=vec2(mod(f,6.),3.-floor(f/6.));return nt(tR,(c+clamp(vL,.003,.997))/vec2(6.,4.));}
 void main(){vec2 p=vW.xz;vec3 a=nt(tN,p*.31+time*vec2(.021,.013)),b=nt(tN,p*.53+vec2(.37,.11)-time*vec2(.012,-.025));vec2 g=(a.xy+b.xy)*.55;
  if(rip>0.){float f=time*10.,i=floor(f);vec3 r=mix(rf(i),rf(i+1.),f-i);g+=r.xy*2.4*rip;}
  vec3 N=normalize(vec3(g.x,1.,-g.y));
  vec4 uv=vUv;uv.xy+=N.xz*.045*uv.w;vec3 refl=texture2DProj(tDiffuse,uv).rgb;vec3 V=normalize(cameraPosition-vW);float f=.02+.98*pow(1.-max(dot(V,N),0.),5.);
  float k=clamp(f*1.1+.34,0.,1.);vec3 c=mix(deep,refl*color,k);
  vec3 H=normalize(V+normalize(ldir));float sp=pow(max(dot(N,H),0.),160.)*1.6+pow(max(dot(N,H),0.),30.)*.1;c+=lcol*sp;vec3 Lp=ppos-vW;float dl=length(Lp);vec3 H2=normalize(V+Lp/dl);c+=pcol*(pow(max(dot(N,H2),0.),90.)*2.5+pow(max(dot(N,H2),0.),12.)*.06)/(1.+dl*dl*.12);
  gl_FragColor=vec4(c,mix(.6,1.,k*k));}`};
function waterSurface(geo,x,y,z,ripple=false){let m;if(Q==='bassa'){const n=new THREE.TextureLoader().load(`assets/acqua${HD?'_hd':''}/onde_nrm.jpg`);n.wrapS=n.wrapT=THREE.RepeatWrapping;n.repeat.set(1.5,1.5);WTEX.low=WTEX.low||[];WTEX.low.push(n);m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:'#1f3b52',roughness:.06,metalness:0,normalMap:n,normalScale:new THREE.Vector2(.6,.6)}));}
 else{const k=Q==='alta'?.5:.32;m=new Reflector(geo,{textureWidth:Math.round(innerWidth*devicePixelRatio*k),textureHeight:Math.round(innerHeight*devicePixelRatio*k),clipBias:.003,color:0xb4c2bc,shader:WSHADER});m.material.transparent=true;m.renderOrder=3;
  const u=m.material.uniforms;u.tN.value=WTEX.onde;u.tR.value=WTEX.fonte;u.rip.value=ripple?1:0;WATERS.push(m);}
 m.rotation.x=-Math.PI/2;m.position.set(x,y,z);world.add(m);return m;}
/* luce che brilla sull'acqua: la stessa del sole (o della luna, di notte) */
function waterTick(tt){if(WTEX.low)for(const n of WTEX.low)n.offset.set(tt*.012,tt*.008);if(!WATERS.length)return;const d=sun.position.clone().sub(sun.target.position).normalize(),c=sun.color.clone().multiplyScalar(Math.min(1.4,sun.intensity*.35));
 const lp=new THREE.Vector3();lantern.getWorldPosition(lp);const lc=lantern.color.clone().multiplyScalar(lantern.visible&&lantern.parent?Math.min(2,lantern.intensity*.08):0);
 for(const w of WATERS){const u=w.material.uniforms;u.time.value=tt;u.ldir.value.copy(d);u.lcol.value.copy(c);u.ppos.value.copy(lp);u.pcol.value.copy(lc);}}
/* vasca in pietra con gradini (Piscina del Re, presso la Porta della Fonte: Ne 2:14; 3:15) */
/* pesci nella vasca (dettaglio del gioco): nuotano lenti in cerchi sotto la superficie */
const FISH=[];
function fish(g,w,d,wl){const r=rng(17);const body=GEO.fishB||(GEO.fishB=(()=>{const b=new THREE.SphereGeometry(1,12,8);b.scale(.15,.042,.05);const t=new THREE.ConeGeometry(.045,.09,4);t.rotateZ(Math.PI/2);t.scale(1,1,.25);t.translate(-.18,0,0);const f=new THREE.ConeGeometry(.02,.05,3);f.translate(0,.05,0);f.scale(1,1,.2);return mergeGeometries([b.toNonIndexed(),t.toNonIndexed(),f.toNonIndexed()]);})());
 for(let i=0;i<7;i++){const m=new THREE.Mesh(body,mStd(i%3?'fish':'fish2',{color:i%3?'#7d847a':'#9a7a52',roughness:.35,metalness:.35}));m.scale.setScalar(.8+r()*.6);g.add(m);
  FISH.push({m,cx:w*.12,cz:d*.08,rx:w*.28*(.6+r()*.4),rz:d*.22*(.6+r()*.4),sp:(.18+r()*.2)*(r()<.5?-1:1),ph:r()*6.3,y:wl-.16-r()*.22});}}
function fishTick(tt){for(const f of FISH){if(!f.m.parent)continue;const a=f.ph+tt*f.sp,x=f.cx+Math.cos(a)*f.rx+Math.sin(a*2.3)*.12,z=f.cz+Math.sin(a)*f.rz;
 const dx=-Math.sin(a)*f.rx*f.sp,dz=Math.cos(a)*f.rz*f.sp;f.m.position.set(x,f.y+Math.sin(tt*1.3+f.ph)*.02,z);f.m.rotation.set(0,Math.atan2(-dz,dx)+Math.sin(tt*9+f.ph)*.18,0);}}
function pool(x,z,w,d,ry=0){const g=new THREE.Group();g.position.set(x,0,z);NOGROW.push({x,z,r:Math.max(w,d)/2+.8});g.rotation.y=ry;world.add(g);const st=mPBR('ashlar','#e8dfcf'),H=.95,T=.55,wl=.62;
 const bx=(W,Hh,D,px,py,pz)=>{const m=new THREE.Mesh(uvBox(W,Hh,D,1.5),st);m.position.set(px,py,pz);m.castShadow=m.receiveShadow=true;g.add(m);};
 bx(w+2*T,H,T,0,H/2,-d/2-T/2);bx(w+2*T,H,T,0,H/2,d/2+T/2);bx(T,H,d,-w/2-T/2,H/2,0);bx(T,H,d,w/2+T/2,H/2,0);
 bx(w,.1,d,0,.02,0);for(let i=0;i<4;i++){const s2=new THREE.Mesh(uvBox(w*.5,H-.25*(i+1)+.12,.38,1.5),st);s2.position.set(-w*.15,(H-.25*(i+1)+.12)/2,-d/2+.19+i*.38);s2.castShadow=s2.receiveShadow=true;g.add(s2);}
 for(let i=0;i<3;i++)bx(w*.5,.25*(i+1),.4,-w*.15,.25*(i+1)/2,-d/2-T-.2-(2-i)*.4);
 const ws=waterSurface(new THREE.PlaneGeometry(w,d),0,wl,0);world.remove(ws);g.add(ws);if(Q!=='bassa')fish(g,w,d,wl);
 const c2=Math.cos(ry),s3=Math.sin(ry),hw=w/2+T,hd=d/2+T;addCol(x-Math.abs(hw*c2)-Math.abs(hd*s3),x+Math.abs(hw*c2)+Math.abs(hd*s3),z-Math.abs(hw*s3)-Math.abs(hd*c2),z+Math.abs(hw*s3)+Math.abs(hd*c2));return g;}

/* ===== Ulivi procedurali: tronco basso e contorto, spesso a più fusti, rami curvi, chioma rada di foglie strette verde-argento ===== */
const OLV_T={value:0};
/* ===== Vento: raffiche lente condivise da erba, alberi, tessuti, polvere e suono ===== */
const WIND={g:{value:.5},d:{value:new THREE.Vector2(.82,.57)},base:.8,sndT:0};
function windTick(tt,dt){WIND.base=SKYMODE==='interior'?.12:SKYMODE==='night'?.5:SKYMODE==='dawn'?.35:SKYMODE==='sunset'?.7:.85;
 const n=.52+.3*Math.sin(tt*.17)+.22*Math.sin(tt*.41+1.1)+.12*Math.sin(tt*1.07+2.3);const g=WIND.base*THREE.MathUtils.clamp(n,.08,1.15);WIND.g.value+=(g-WIND.g.value)*Math.min(1,dt*2);
 const a=.6+Math.sin(tt*.023)*.25;WIND.d.value.set(Math.cos(a),Math.sin(a));
 if((WIND.sndT-=dt)<0){WIND.sndT=.3;SND.setWind&&SND.setWind(WIND.g.value/Math.max(.3,WIND.base));}gustTick(tt,dt);}
/* materiale che si piega al vento: h = espressione GLSL dell'ampiezza (dipende da position) */
function windMat(m,key,h,flut=.3){m.customProgramCacheKey=()=>'wind'+key;const prev=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);sh.uniforms.uTime=OLV_T;sh.uniforms.uGust=WIND.g;sh.uniforms.uWind=WIND.d;
 sh.vertexShader='uniform float uTime,uGust;uniform vec2 uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 float wph=instanceMatrix[3].x*.37+instanceMatrix[3].z*.29;
#else
 float wph=0.;
#endif
 float wa=${h};`).replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;
#endif
 mvPosition=modelMatrix*mvPosition;float wv=sin(uTime*1.3+wph+mvPosition.x*.11)*.5+.5;
 mvPosition.xz+=uWind*wa*uGust*(1.1+wv*.9)+vec2(sin(uTime*3.3+wph+position.x*2.1),cos(uTime*2.9+wph+position.z*2.3))*wa*(.12+uGust*${flut});
 mvPosition=viewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);};return m;}
/* tessuto che sbatte: onde lungo la normale; top/h = bordo fisso (y locale) e altezza del telo */
/* ===== Stoffe con il movimento calcolato in Blender (tools/stoffe/stoffe.py) =====
   ogni stoffa ha pochi modi di movimento (morph target) e, per ogni fotogramma della simulazione, il peso di ciascuno */
const STF={};
function stoffa(id){return STF[id]||(STF[id]=new Promise((res,rej)=>CHL.load('assets/stoffe/'+id+'.glb',g=>{let me=null;g.scene.traverse(o=>{if(o.isMesh&&!me)me=o;});
 const c=me.userData.cloth?JSON.parse(me.userData.cloth):null;g.scene.updateMatrixWorld(true);res({me,M:me.matrixWorld.clone(),c});},undefined,rej)));}/* la geometria è compressa (quantizzata): si tiene la trasformazione del nodo */
function clothPlay(m,c,ph,amp=1){if(!c)return;m.morphTargetInfluences=new Array(c.k).fill(0);const F=c.w.length;
 ACTORS.push((tt)=>{const g=WIND&&WIND.g?WIND.g.value:.5,a=amp*(.75+g*.5),f0=(tt+ph)*c.fps;if(!isFinite(f0))return;const f=((f0%F)+F)%F,i=Math.floor(f)%F,u=f-Math.floor(f),A=c.w[i],B=c.w[(i+1)%F];if(!A||!B)return;/* tempo negativo o non valido: nessun fotogramma */
  for(let k=0;k<c.k;k++)m.morphTargetInfluences[k]=(A[k]+(B[k]-A[k])*u)*a;});}
function clothMesh(id,mat,place,ph,amp){stoffa(id).then(S2=>{if(!place.parent&&place!==world)return;const m=new THREE.Mesh(S2.me.geometry,mat);S2.M.decompose(m.position,m.quaternion,m.scale);m.castShadow=true;m.receiveShadow=true;place.add(m);clothPlay(m,S2.c,ph,amp);}).catch(()=>{});}
/* drappo dello stendardo: porpora con bordo d'oro e una fila di rosette (motivo dei palazzi persiani) */
function bannerTex(c){const k='ban'+c;if(TX[k])return TX[k];const [cv2,x]=cv(128,512);x.fillStyle=c;x.fillRect(0,0,128,512);
 x.fillStyle='#c9a14a';x.fillRect(0,0,128,10);x.fillRect(0,0,8,512);x.fillRect(120,0,8,512);x.fillRect(0,490,128,22);
 for(let y=70;y<470;y+=78){x.strokeStyle='#d8b35a';x.lineWidth=3;x.beginPath();x.arc(64,y,20,0,7);x.stroke();for(let p=0;p<12;p++){const a=p*Math.PI/6;x.beginPath();x.ellipse(64+Math.cos(a)*11,y+Math.sin(a)*11,6,2.6,a,0,7);x.fillStyle='#d8b35a';x.fill();}x.beginPath();x.arc(64,y,4,0,7);x.fill();}
 for(let i=0;i<16;i++){x.fillStyle='#b88f3e';x.fillRect(4+i*8,496,4,16);}
 const t=new THREE.CanvasTexture(cv2);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;return TX[k]=t;}
function banner(x,z,yTop,ry,c){const g=new THREE.Group();g.position.set(x,yTop,z);g.rotation.y=ry;world.add(g);
 const rod=new THREE.Mesh(GEO.banr||(GEO.banr=new THREE.CylinderGeometry(.03,.03,1.15,10)),mStd('oro',{color:'#c9a14a',metalness:.8,roughness:.35}));rod.rotation.z=Math.PI/2;rod.position.y=.02;g.add(rod);
 for(const s of [-1,1]){const k=new THREE.Mesh(GEO.bank||(GEO.bank=new THREE.SphereGeometry(.05,10,8)),rod.material);k.position.set(s*.6,.02,0);g.add(k);}
 clothMesh('stendardo',MX['ban'+c]||(MX['ban'+c]=new THREE.MeshStandardMaterial({map:bannerTex(c),roughness:.9,side:THREE.DoubleSide})),g,x*1.7+z,1);}
/* ===== Particelle: cenere, fumo dei focolari, polvere del cantiere, insetti attorno alle luci ===== */
function ptsMat(color,op,size,add){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{map:{value:softTex()},color:{value:new THREE.Color(color)},op:{value:op},sz:{value:size},scale:{value:400}},
 vertexShader:'attribute float life;uniform float sz,scale;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=sz*(1.+life*1.6)*scale/max(.3,-mv.z);vA=life<0.?0.:smoothstep(0.,.08,life)*(1.-smoothstep(.45,1.,life));}',
 fragmentShader:'uniform sampler2D map;uniform vec3 color;uniform float op;varying float vA;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(color,t.a*vA*op);}'});}
/* nuvolette di polvere: un serbatoio di granelli che si accendono quando qualcosa batte o cade */
let PUFF=null;
function puffSys(){if(PUFF&&PUFF.pts.parent)return PUFF;const n=140,pos=new Float32Array(n*3),life=new Float32Array(n).fill(-1),vel=new Float32Array(n*3);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('life',new THREE.BufferAttribute(life,1));
 const m=ptsMat(SKYMODE==='sunset'?'#c8a27c':'#d9c7a3',.42,.32);const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=3;world.add(pts);let nx=0;
 PUFF={pts,emit(x,y,z,k=9,s=1){for(let j=0;j<k;j++){const i=nx;nx=(nx+1)%n;pos.set([x+(Math.random()-.5)*.25*s,y+Math.random()*.15,z+(Math.random()-.5)*.25*s],i*3);const a=Math.random()*6.28,v=(.25+Math.random()*.5)*s;vel.set([Math.cos(a)*v,.15+Math.random()*.35,Math.sin(a)*v],i*3);life[i]=0;}},
  update(dt){m.uniforms.scale.value=innerHeight*.5;const w=WIND&&WIND.d?WIND.d.value:{x:1,y:0};for(let i=0;i<n;i++){if(life[i]<0)continue;life[i]+=dt/2.2;if(life[i]>=1){life[i]=-1;continue;}const k=i*3;vel[k]+=(w.x*.35-vel[k])*dt*.8;vel[k+2]+=(w.y*.35-vel[k+2])*dt*.8;vel[k+1]*=1-dt*.9;pos[k]+=vel[k]*dt;pos[k+1]+=vel[k+1]*dt;pos[k+2]+=vel[k+2]*dt;}g.attributes.position.needsUpdate=g.attributes.life.needsUpdate=true;}};
 PSYS.push(PUFF);return PUFF;}
function puff(x,y,z,k,s){if(Q==='bassa')return;puffSys().emit(x,y,z,k,s);}
/* cenere che il vento solleva dalle travi carbonizzate (le porte furono bruciate molto tempo prima: niente fumo, Ne 1:3) */
function ash(x,y,z){if(Q==='bassa')return;return particles({n:14,life:6,size:.05,grow:0,color:'#3b3631',op:.75,seed:Math.abs(x*13+z*7)|0,
 spawn:(P3,V,r)=>{P3.set(x+(r()-.5)*1.6,y+r()*.4,z+(r()-.5)*1.2);V.set(.25+r()*.3,.05+r()*.18,(r()-.5)*.2);},drift:(v,k,dt,tt)=>{v[k+1]+=Math.sin(tt*2.1+k)*.18*dt-.03*dt;v[k+2]+=Math.cos(tt*1.7+k)*.12*dt;}});}
/* insetti attorno a una luce: piccoli punti chiari che girano e cambiano rotta (c: posizione fissa o funzione) */
function moths(c,n=7,r0=.35){if(Q==='bassa')return;const pos=new Float32Array(n*3),life=new Float32Array(n).fill(.3),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('life',new THREE.BufferAttribute(life,1));
 const m=ptsMat('#fff1c8',.7,.015,true);const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=4;world.add(pts);
 const M=[...Array(n)].map((_,i)=>({a:Math.random()*6.28,w:(1.6+Math.random()*2.4)*(Math.random()<.5?-1:1),r:r0*(.5+Math.random()),h:(Math.random()-.3)*.4,p:Math.random()*6.28}));const C=new THREE.Vector3();
 PSYS.push({pts,update(dt,tt){m.uniforms.scale.value=innerHeight*.5;if(typeof c==='function')c(C);else C.copy(c);
  M.forEach((q,i)=>{q.a+=q.w*dt+Math.sin(tt*7.3+q.p)*dt*3;q.r+=(Math.sin(tt*1.9+q.p*3)*.5)*dt*.4;q.r=Math.max(r0*.3,Math.min(r0*1.6,q.r));if(Math.random()<dt*.6)q.w*=-1;// cambiano rotta all'improvviso
   pos[i*3]=C.x+Math.cos(q.a)*q.r;pos[i*3+1]=C.y+q.h+Math.sin(tt*5+q.p)*.07;pos[i*3+2]=C.z+Math.sin(q.a)*q.r;life[i]=.3+.05*Math.sin(tt*20+q.p);});g.attributes.position.needsUpdate=g.attributes.life.needsUpdate=true;}});}
function clothMat(m,key,top=1e3,H=1,amp=.06){m.customProgramCacheKey=()=>'cloth'+key;const prev=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);sh.uniforms.uTime=OLV_T;sh.uniforms.uGust=WIND.g;
 sh.vertexShader='uniform float uTime,uGust;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 float cm=${top<900?`clamp((${top.toFixed(3)}-position.y)/${H.toFixed(3)},0.,1.)`:'1.'};
 transformed+=objectNormal*cm*${amp.toFixed(3)}*(.35+uGust*1.6)*(sin(position.x*3.1-uTime*(4.+uGust*3.))*.7+sin(position.x*7.3+position.y*5.-uTime*7.)*.3);`);};return m;}
/* folate di polvere che attraversano il terreno durante le raffiche (all'aperto, di giorno) */
const GUSTS=[];function gustTex(){if(TX.gust)return TX.gust;const [c,g]=cv(256,128);const r=rng(9);for(let k=0;k<40;k++){const x=40+r()*176,y=40+r()*50,rr=14+r()*34,gr=g.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,'rgba(255,255,255,.22)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,128);}return TX.gust=new THREE.CanvasTexture(c);}
function gustTick(tt,dt){const out=(SKYMODE==='day'||SKYMODE==='sunset'||SKYMODE==='noon')&&Q!=='bassa';
 if(out&&GUSTS.length<4&&WIND.g.value>WIND.base*.75&&Math.random()<dt*.8){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:gustTex(),color:SKYMODE==='sunset'?'#c9a27a':'#d8c6a2',transparent:true,depthWrite:false,opacity:0,fog:true}));
  const d=WIND.d.value,side=(Math.random()-.5)*24,back=14+Math.random()*10;sp.position.set(P.x-d.x*back-d.y*side,.9+Math.random()*.6,P.z-d.y*back+d.x*side);sp.scale.set(7+Math.random()*5,2+Math.random()*1.2,1);sp.renderOrder=4;scene.add(sp);GUSTS.push({sp,t:0,life:4+Math.random()*2.5});}
 for(let i=GUSTS.length-1;i>=0;i--){const G=GUSTS[i];G.t+=dt;const k=G.t/G.life;const v=(5+WIND.g.value*5)*dt;G.sp.position.x+=WIND.d.value.x*v;G.sp.position.z+=WIND.d.value.y*v;G.sp.material.opacity=Math.sin(Math.PI*Math.min(1,k))*.38*(out?1:0);G.sp.scale.x*=1+dt*.08;
  if(k>=1){scene.remove(G.sp);G.sp.material.dispose();GUSTS.splice(i,1);}}}
function oliveLeafTex(){if(PTX.olvleaf)return PTX.olvleaf;const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');const r=rng(404);
 x.strokeStyle='rgba(92,78,58,1)';x.lineWidth=2;for(let i=0;i<7;i++){x.beginPath();const sx=40+r()*176,sy=40+r()*176;x.moveTo(sx,sy);x.lineTo(sx+(r()-.5)*120,sy+(r()-.5)*120);x.stroke();}
 for(let i=0;i<120;i++){const px=22+r()*212,py=22+r()*212,a=r()*Math.PI*2,len=24+r()*20,w=3.2+r()*2.6,under=r()<.38;
  x.save();x.translate(px,py);x.rotate(a);x.beginPath();x.ellipse(len/2,0,len/2,w,0,0,Math.PI*2);
  const g=under?[196+r()*22,204+r()*18,188+r()*16]:[118+r()*30,134+r()*26,100+r()*18];x.fillStyle=`rgb(${g[0]|0},${g[1]|0},${g[2]|0})`;x.fill();
  x.strokeStyle=under?'rgba(200,205,190,.6)':'rgba(120,130,100,.5)';x.lineWidth=.7;x.beginPath();x.moveTo(1,0);x.lineTo(len-2,0);x.stroke();x.restore();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;return PTX.olvleaf=t;}
/* tubo nodoso: raggio che si assottiglia e "lobi" lungo la circonferenza, come i tronchi d'ulivo */
function gnarlTube(pts,r0,r1,segs,radial,ph,lump){const curve=new THREE.CatmullRomCurve3(pts);const fr=curve.computeFrenetFrames(segs,false);const len=curve.getLength();const pos=[],uv=[],idx=[];const P=new THREE.Vector3(),v=new THREE.Vector3();
 for(let j=0;j<=segs;j++){const t=j/segs;curve.getPointAt(t,P);const N=fr.normals[j],B=fr.binormals[j],rad=r0+(r1-r0)*Math.pow(t,.8);
  for(let i=0;i<=radial;i++){const a=i/radial*Math.PI*2;const k=1+lump*(.26*Math.sin(3*a+ph)+.14*Math.sin(5*a+ph*1.7+t*5)+.08*Math.sin(9*a+t*11));
   v.copy(P).addScaledVector(N,Math.cos(a)*rad*k).addScaledVector(B,Math.sin(a)*rad*k);pos.push(v.x,v.y,v.z);uv.push(i/radial*Math.max(1,rad*6.3),t*len);}}
 for(let j=0;j<segs;j++)for(let i=0;i<radial;i++){const a1=j*(radial+1)+i,b1=a1+radial+1;idx.push(a1,b1,a1+1,b1,b1+1,a1+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return {g,curve};}
function oliveVariant(seed,leafMul=1){const r=rng(seed),trunks=[],cards=[],tips=[];const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 const nS=r()<.35?1:(r()<.6?2:3),base=r()*6.28;
 for(let si=0;si<nS;si++){const a=base+si*(6.28/nS)+(r()-.5)*.6,lean=nS===1?.25:.45+r()*.35,H=1.25+r()*.6,o0=nS===1?0:.14;
  const pts=[V(Math.cos(a)*o0,-.25,Math.sin(a)*o0),V(Math.cos(a)*(o0+lean*.25)+(r()-.5)*.15,H*.35,Math.sin(a)*(o0+lean*.25)+(r()-.5)*.15),V(Math.cos(a)*(o0+lean*.6)+(r()-.5)*.2,H*.7,Math.sin(a)*(o0+lean*.6)+(r()-.5)*.2),V(Math.cos(a)*(o0+lean),H,Math.sin(a)*(o0+lean))];
  const R0=nS===1?.34:.24-si*.02;const st=gnarlTube(pts,R0,R0*.45,14,9,r()*6,1);trunks.push(st.g);
  const nB=3+(r()*3|0);for(let bi=0;bi<nB;bi++){const t0=.62+r()*.38,s0=st.curve.getPointAt(Math.min(t0,1));const ba=a+(r()-.5)*2.2,L=1.2+r()*1.3,up=.35+r()*.5;
   const p1=V(s0.x+Math.cos(ba)*L*.45,s0.y+up*L*.45+.1,s0.z+Math.sin(ba)*L*.45),p2=V(s0.x+Math.cos(ba)*L,s0.y+up*L+(r()-.3)*.4,s0.z+Math.sin(ba)*L);
   const br=gnarlTube([s0.clone(),p1,p2],R0*.42,.025,8,6,r()*6,.5);trunks.push(br.g);for(const t of [.5,.78,1])tips.push(br.curve.getPointAt(t));}}
 const cen=new THREE.Vector3();tips.forEach(t=>cen.add(t));cen.divideScalar(tips.length);cen.y-=.35;
 const LG=['#e2e8d6','#f2f4ea','#d6dec8','#ffffff','#e8ecdc'];const col=new THREE.Color(),nrm=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler();
 for(const tp of tips){const n=Math.round((7+r()*5)*leafMul);for(let k=0;k<n;k++){const sz=.55+r()*.4;const g=new THREE.PlaneGeometry(sz,sz);e.set(r()*6.28,r()*6.28,r()*6.28);q.setFromEuler(e);g.applyQuaternion(q);
   const off=V((r()-.5)*1.1,(r()-.35)*.8,(r()-.5)*1.1);g.translate(tp.x+off.x,tp.y+off.y,tp.z+off.z);
   const pa=g.attributes.position,cn=[];col.set(LG[(r()*LG.length)|0]);for(let i=0;i<pa.count;i++){nrm.set(pa.getX(i),pa.getY(i),pa.getZ(i)).sub(cen).normalize();nrm.y=nrm.y*.6+.45;nrm.normalize();g.attributes.normal.setXYZ(i,nrm.x,nrm.y,nrm.z);cn.push(col.r,col.g,col.b);}
   g.setAttribute('color',new THREE.Float32BufferAttribute(cn,3));cards.push(g);}}
 const trunk=mergeGeometries(trunks),leaves=mergeGeometries(cards);trunks.forEach(g=>g.dispose());cards.forEach(g=>g.dispose());return {trunk,leaves};}
function oliveLeafMat(){if(MX.olvleaf)return MX.olvleaf;const m=new THREE.MeshStandardMaterial({map:oliveLeafTex(),alphaTest:.45,side:THREE.DoubleSide,vertexColors:true,roughness:.82});
 windMat(m,'olv','max(0.,position.y-1.)*.045',.35);return MX.olvleaf=noFlip(m);}
function olives(list){if(!list.length)return;const NV=Q==='bassa'?2:4,lm=Q==='bassa'?.6:1;GEO.olv=GEO.olv||{};
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
 for(let v=0;v<NV;v++){const sub=list.filter((o,i)=>i%NV===v);if(!sub.length)continue;const key=v+'|'+lm;const vg=GEO.olv[key]||(GEO.olv[key]=oliveVariant(1009+v*77,lm));
  const T=new THREE.InstancedMesh(vg.trunk,mPBR('bark','#b4a894'),sub.length),F=new THREE.InstancedMesh(vg.leaves,oliveLeafMat(),sub.length);
  sub.forEach((o,i)=>{const sc=.82+o.r*.5;e.set((o.r2-.5)*.08,o.r3*6.3,(o.r-.5)*.08);q.setFromEuler(e);p.set(o.x,o.y-.05,o.z);s.set(sc*(.92+o.r2*.16),sc,sc*(.92+o.r*.16));m.compose(p,q,s);T.setMatrixAt(i,m);F.setMatrixAt(i,m);});
  F.userData.noAO=true;T.castShadow=F.castShadow=true;T.receiveShadow=F.receiveShadow=true;world.add(T,F);}
 list.forEach(o=>addCol(o.x-.4,o.x+.4,o.z-.4,o.z+.4));}
/* ===== Palme da dattero e fichi (Ne 8:15 nomina olivo e palma; il fico è comune nel paese, De 8:8) ===== */
function frondTex(){if(TX.frond)return TX.frond;const [c,g]=cv(128,512);g.clearRect(0,0,128,512);g.strokeStyle='#6e7a3e';g.lineWidth=5;g.beginPath();g.moveTo(64,512);g.lineTo(64,0);g.stroke();
 for(let y=490;y>10;y-=9){const L=(.35+.65*Math.sin(Math.PI*(1-y/512)*.95))*58;for(const s of [-1,1]){const gr=g.createLinearGradient(64,y,64+s*L,y-L*.55);gr.addColorStop(0,'#5d6e34');gr.addColorStop(1,y%2?'#93a05a':'#7f8f4a');g.strokeStyle=gr;g.lineWidth=3.2;g.beginPath();g.moveTo(64,y);g.quadraticCurveTo(64+s*L*.5,y-L*.15,64+s*L,y-L*.55);g.stroke();}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return TX.frond=t;}
function palmGeo(seed){const r=rng(seed),H=6.5+r()*2.2,lean=(r()-.5)*.3,trunk=[],fr=[],dates=[];
 const tp=new THREE.CylinderGeometry(.2,.3,H,10,24,true);const p=tp.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)+H/2,k=1+Math.sin(y*11)*.07;p.setXYZ(i,p.getX(i)*k+lean*(y/H)**2*1.6,y,p.getZ(i)*k);}tp.computeVertexNormals();trunk.push(tp);
 const top=new THREE.Vector3(lean*1.6,H,0);const n=22;
 for(let i=0;i<n;i++){const a=i/n*Math.PI*2+r()*.3,up=i<5?.9:i<11?.25:-.35+r()*.2,L=2.6+r()*.9;const g=new THREE.PlaneGeometry(1.2,L,2,8);const q=g.attributes.position;
  for(let j=0;j<q.count;j++){const t=(q.getY(j)+L/2)/L,dist=t*L;const droop=-dist*dist*.09,xl=q.getX(j)*(1-t*.45);q.setXYZ(j,xl,dist*Math.sin(up)+droop+Math.abs(xl)*.75,dist*Math.cos(up));}
  g.rotateY(a);g.translate(top.x,top.y-.1,top.z);fr.push(g);}
 for(let k=0;k<3;k++)if(r()<.7){const a=r()*6.3;for(let j=0;j<14;j++){const d=new THREE.SphereGeometry(.05,6,4);d.scale(1,1.4,1);d.translate(top.x+Math.cos(a)*(.4+r()*.15),top.y-.5-r()*.55,top.z+Math.sin(a)*(.4+r()*.15));dates.push(d);}}
 const nb=a=>mergeGeometries(a.map(g=>g.index?g.toNonIndexed():g));return {trunk:nb(trunk),fronds:nb(fr),dates:dates.length?nb(dates):null};}
function palms(list){if(!list.length)return;const NV=3;GEO.palm=GEO.palm||{};const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),p=new THREE.Vector3();
 const TM=mStd('palmtrunk',{map:mPBR('bark').map,normalMap:mPBR('bark').normalMap,color:'#c2ae8e',roughness:1}),FM=MX.frondW||(MX.frondW=windMat(mStd('frond',{map:frondTex(),alphaTest:.45,side:THREE.DoubleSide,roughness:.8}),'frond','max(0.,position.y-5.)*.11',.5)),DM=mStd('dates',{color:'#9a4a1e',roughness:.5});
 for(let v=0;v<NV;v++){const sub=list.filter((o,i)=>i%NV===v);if(!sub.length)continue;const G=GEO.palm[v]||(GEO.palm[v]=palmGeo(300+v*41));
  for(const [geo,mat] of [[G.trunk,TM],[G.fronds,FM],[G.dates,DM]]){if(!geo)continue;const IM=new THREE.InstancedMesh(geo,mat,sub.length);sub.forEach((o,i)=>{e.set(0,o.r3*6.3,0);q.setFromEuler(e);p.set(o.x,o.y-.1,o.z);const k=.85+o.r*.3;sc.set(k,k,k);m.compose(p,q,sc);IM.setMatrixAt(i,m);});IM.castShadow=IM.receiveShadow=true;if(mat===FM)IM.userData.noAO=true;world.add(IM);}}
 list.forEach(o=>addCol(o.x-.3,o.x+.3,o.z-.3,o.z+.3));}
function figTex(){if(TX.figl)return TX.figl;const [c,g]=cv(256,256);const r=rng(8);g.clearRect(0,0,256,256);
 const leaf=(x,y,s,a)=>{g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);const col=['#4d6e2c','#5a7e32','#668c3a'][Math.floor(r()*3)];g.fillStyle=col;
  for(const [ang,len,wid] of [[0,46,17],[-.75,36,14],[.75,36,14],[-1.5,22,10],[1.5,22,10]]){g.save();g.rotate(ang);g.beginPath();g.ellipse(0,-len*.55,wid,len*.6,0,0,7);g.fill();g.restore();}
  g.strokeStyle='rgba(200,220,150,.55)';g.lineWidth=1.6;for(const ang of [0,-.75,.75,-1.5,1.5]){g.beginPath();g.moveTo(0,0);g.lineTo(Math.sin(ang)*40*(ang?0.8:1),-Math.cos(ang)*40*(ang?0.8:1));g.stroke();}
  g.strokeStyle='#5a6a30';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(0,14);g.stroke();g.restore();};
 for(let k=0;k<7;k++)leaf(50+r()*156,70+r()*130,.75+r()*.45,(r()-.5)*2.2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return TX.figl=t;}
function figGeo(seed){const r=rng(seed),wood=[],cards=[];const tops=[];
 for(let i=0;i<5;i++){const a=i/5*6.3+r()*.6,len=2.1+r()*.9,tilt=.4+r()*.35;const b=new THREE.CylinderGeometry(.07,.13,len,7);b.translate(0,len/2,0);b.rotateZ(tilt);b.rotateY(a);b.translate(0,.9,0);wood.push(b);tops.push(new THREE.Vector3(-Math.sin(tilt)*len*Math.cos(a),Math.cos(tilt)*len+.9,Math.sin(tilt)*len*Math.sin(a)));}
 const tr=new THREE.CylinderGeometry(.16,.24,1.2,8);tr.translate(0,.5,0);wood.push(tr);
 for(let k=0;k<110;k++){const c0=tops[k%5],u=r()*6.3,v=Math.acos(1-r()*1.3),R=1.1+r()*.5;const pos=new THREE.Vector3(c0.x*1.05+Math.sin(v)*Math.cos(u)*R,c0.y+.5+Math.cos(v)*R*.7,c0.z*1.05+Math.sin(v)*Math.sin(u)*R);
  const pl=new THREE.PlaneGeometry(1.15,1.15);pl.rotateX(-Math.PI/2+(r()-.5)*1.2);pl.rotateY(r()*6.3);pl.rotateZ((r()-.5)*.8);pl.translate(pos.x,pos.y,pos.z);cards.push(pl);}
 const nb=a=>mergeGeometries(a.map(g=>g.index?g.toNonIndexed():g));return {wood:nb(wood),leaves:nb(cards)};}
function figs(list){if(!list.length)return;GEO.fig=GEO.fig||{};const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),p=new THREE.Vector3();
 const WM=mStd('figbark',{color:'#9a968a',roughness:.85}),LM=MX.figW||(MX.figW=windMat(mStd('figleaf',{map:figTex(),alphaTest:.45,side:THREE.DoubleSide,roughness:.75}),'fig','max(0.,position.y-1.3)*.05',.4));
 for(let v=0;v<2;v++){const sub=list.filter((o,i)=>i%2===v);if(!sub.length)continue;const G=GEO.fig[v]||(GEO.fig[v]=figGeo(500+v*13));
  for(const [geo,mat] of [[G.wood,WM],[G.leaves,LM]]){const IM=new THREE.InstancedMesh(geo,mat,sub.length);sub.forEach((o,i)=>{e.set(0,o.r3*6.3,0);q.setFromEuler(e);p.set(o.x,o.y-.05,o.z);const k=1+o.r*.35;sc.set(k,k,k);m.compose(p,q,sc);IM.setMatrixAt(i,m);});IM.castShadow=IM.receiveShadow=true;if(mat===LM)IM.userData.noAO=true;world.add(IM);}}
 list.forEach(o=>addCol(o.x-.35,o.x+.35,o.z-.35,o.z+.35));}
/* fiori secchi tra le pietre: steli d'avena selvatica, cardi sbiaditi, ombrelle di finocchio selvatico */
function dryTex(){if(TX.dry)return TX.dry;const [c,g]=cv(256,256);const r=rng(23);g.clearRect(0,0,256,256);
 for(let k=0;k<26;k++){const x=40+r()*176,top=40+r()*120,bend=(r()-.5)*40;const col=['#b8a06a','#a88c58','#c9b27c','#8f7a4e'][k%4];g.strokeStyle=col;g.lineWidth=1.6+r();g.beginPath();g.moveTo(x,256);g.quadraticCurveTo(x+bend*.4,(256+top)/2,x+bend,top);g.stroke();
  const tx=x+bend,ty=top,kind=k%5;
  if(kind===0){g.fillStyle='#7a5a6a';g.beginPath();g.arc(tx,ty,7,0,7);g.fill();g.strokeStyle='#9a7a8a';g.lineWidth=1.2;for(let a=0;a<12;a++){g.beginPath();g.moveTo(tx,ty);g.lineTo(tx+Math.cos(a*.52-1.57)*12,ty+Math.sin(a*.52-1.57)*12-3);g.stroke();}g.fillStyle='#8a7a50';g.beginPath();g.arc(tx,ty+7,5,0,Math.PI);g.fill();}
  else if(kind===1){g.strokeStyle='#b89a58';g.lineWidth=1;for(let a=0;a<9;a++){const ax=tx+(a-4)*3.2;g.beginPath();g.moveTo(tx,ty+8);g.lineTo(ax,ty-4);g.stroke();g.fillStyle='#a07e3e';g.beginPath();g.arc(ax,ty-5,1.8,0,7);g.fill();}}
  else if(kind===2){g.fillStyle='#c4ac70';for(let j=0;j<6;j++){g.beginPath();g.ellipse(tx+(j%2?3:-3),ty+j*6,2.2,5,(j%2?.5:-.5),0,7);g.fill();}}
  else {g.strokeStyle=col;g.lineWidth=1.2;for(let j=0;j<4;j++){g.beginPath();g.moveTo(tx,ty+j*10);g.lineTo(tx+(j%2?14:-14),ty+j*10-10);g.stroke();}}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return TX.dry=t;}
function dryFlowers(list){if(!list.length)return;const g=GEO.dryf||(GEO.dryf=(()=>{const a=new THREE.PlaneGeometry(.7,.6);a.translate(0,.3,0);const b=a.clone();b.rotateY(Math.PI/2);const c=a.clone();c.rotateY(Math.PI/4);return mergeGeometries([a,b,c]);})());
 const IM=new THREE.InstancedMesh(g,(MX.dryW||(MX.dryW=windMat(mStd('dryf',{map:dryTex(),alphaTest:.4,side:THREE.DoubleSide,roughness:1}),'dry','position.y*position.y*.9',.6))),list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),p=new THREE.Vector3();
 list.forEach((o,i)=>{e.set(0,(o.r3||Math.random())*6.3,0);q.setFromEuler(e);p.set(o.x,(o.y||0)-.02,o.z);const k=.6+(o.r||.5)*.8;sc.set(k,k*(.8+(o.r2||.5)*.5),k);m.compose(p,q,sc);IM.setMatrixAt(i,m);});IM.userData.noAO=true;IM.receiveShadow=true;(TGT||world).add(IM);}
function wallFlowers(segs,seed){const r=rng(seed),L=[];for(const [x0,x1,z] of segs)for(let x=x0;x<x1;x+=.6+r()*2.2)if(r()<.6){const sz=z+(r()<.5?-1:1)*(.75+r()*.5);L.push({x,z:sz,y:TH(x,sz),r:r(),r2:r(),r3:r()});}dryFlowers(L);}
function rocks(list,tint='#ffffff'){if(!list.length)return;const BL=tint==='#ffffff'?['namaqualand_boulder_02','namaqualand_boulder_03','namaqualand_boulder_05'].filter(id=>MDL[id]):[];
 if(BL.length){const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
  BL.forEach((id,bi)=>{const sub=list.filter((o,i)=>i%BL.length===bi);if(!sub.length)return;const part=mdlGeos(id,2)[0];const R=new THREE.InstancedMesh(part.geo,part.mat,sub.length);
   sub.forEach((o,i)=>{const sc=o.s||(.25+o.r**3*1.6);e.set(0,o.r3*6.3,0);q.setFromEuler(e);p.set(o.x,o.y-sc*.3,o.z);s.set(sc*(.8+o.r2*.4),sc*(.75+o.r*.4),sc*(.8+o.r3*.4));m.compose(p,q,s);R.setMatrixAt(i,m);});
   R.castShadow=R.receiveShadow=true;(TGT||world).add(R);});return;}const g=GEO.rock||(GEO.rock=lumpy(2,.28,2.2,4.1));
 const R2=new THREE.InstancedMesh(g,mPBR('rubble',tint),list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
 list.forEach((o,i)=>{const sc=o.s||(.25+o.r**3*1.6);e.set(o.r2*3,o.r3*6,o.r*2);q.setFromEuler(e);p.set(o.x,o.y+sc*.15,o.z);s.set(sc*(1+o.r2*.6),sc*(.55+o.r3*.4),sc);m.compose(p,q,s);R2.setMatrixAt(i,m);});R2.castShadow=R2.receiveShadow=true;(TGT||world).add(R2);}
function shrubs(list){if(!list.length)return;const NV=MDL.wild_rooibos_bush?MDL.wild_rooibos_bush.length:0;
 if(NV&&Q==='alta'){const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
  for(let v=0;v<NV;v++){const sub=list.filter((o,i)=>i%NV===v);if(!sub.length)continue;const part=mdlGeos('wild_rooibos_bush',1,'y',v)[0];const B=new THREE.InstancedMesh(part.geo,part.mat,sub.length);
   sub.forEach((o,i)=>{const sc=(.22+o.r*.38)*2.2;e.set(0,o.r*6.3,0);q.setFromEuler(e);p.set(o.x,o.y-.05,o.z);s.set(sc,sc*(.85+o.r2*.3),sc);m.compose(p,q,s);B.setMatrixAt(i,m);});
   B.userData.noAO=true;B.castShadow=true;B.receiveShadow=true;world.add(B);}return;}const B=new THREE.InstancedMesh(GEO.shrub||(GEO.shrub=lumpy(3,.32,4.3,2.9)),mStd('shrub',{color:'#ffffff',roughness:.97}),list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3(),c=new THREE.Color();
 list.forEach((o,i)=>{const sc=.22+o.r*.38;p.set(o.x,o.y+sc*.25,o.z);s.set(sc*1.3,sc*.8,sc*1.2);m.compose(p,q,s);B.setMatrixAt(i,m);c.set(['#5e6440','#6b6a44','#4f5638','#77724c'][i%4]);B.setColorAt(i,c);});B.castShadow=true;world.add(B);}
/* case in mattoni crudi e intonaco: geometrie unite per ridurre i disegni */
/* case: tetto piano con parapetto (De 22:8), travi del tetto sporgenti, porta di tavole con architrave,
   finestrelle alte, scala esterna verso il tetto; di notte alcune finestre illuminate dalle lucerne */
function houses(list){if(!list.length)return;const bM=[],bA=[],bB=[],bC=[],tops=[],dark=[],lit=[],doors=[],beams=[],sills=[];const tmp=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(1,1,1),p=new THREE.Vector3();const night=SKYMODE==='night';
 const add=(arr,w,h,d,x,y,z,ry,cx,cz,tm=2)=>{const g=uvBox(w,h,d,tm);const lp=new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),ry);e.set(0,ry,0);q.setFromEuler(e);p.set(cx+lp.x,lp.y,cz+lp.z);tmp.compose(p,q,s);g.applyMatrix4(tmp);arr.push(g);};
 const parapet=(w,d,top,lx0,lz0,ry,o,ph)=>{for(const [lx,lz,lw,ld] of [[0,d/2-.1,w,.2],[0,-d/2+.1,w,.2],[w/2-.1,0,.2,d-.4],[-w/2+.1,0,.2,d-.4]])add(tops,lw,ph,ld,lx0+lx,top+ph/2,lz0+lz,ry,o.x,o.z,1);};
 for(const o of list){const bodies=o.r<.22?bM:o.r<.5?bA:o.r<.78?bB:bC;const base=o.y-1.2,w=o.w,d=o.d,h=o.h+1.2,ry=o.ry,top=base+h,ph=.72+((o.r*17)%1)*.22,win=(k)=>night&&((o.r*31+k*.37)%1)<.45?lit:dark;
  add(bodies,w,h,d,0,base+h/2,0,ry,o.x,o.z);add(tops,w-.3,.12,d-.3,0,top+.02,0,ry,o.x,o.z);parapet(w,d,top,0,0,ry,o,ph);
  /* travi del tetto che sporgono dalle facciate */
  for(let bx=-w/2+.45;bx<w/2-.3;bx+=.62+((o.r*7)%1)*.2)for(const sz of [1,-1])add(beams,.13,.13,.3,bx,top-.22,sz*(d/2+.1),ry,o.x,o.z,1);
  /* porta di tavole con architrave e soglia */
  const dx=(o.r-.5)*w*.5,gy=o.y;add(doors,.86,1.85,.08,dx,gy+.93,d/2+.03,ry,o.x,o.z,1);add(beams,1.18,.16,.2,dx,gy+1.93,d/2+.07,ry,o.x,o.z,1);add(sills,1.1,.08,.35,dx,gy+.02,d/2+.14,ry,o.x,o.z,1);
  /* finestrelle alte */
  if(o.h>3.2)for(const sx of [-1,1])add(win(sx),.42,.42,.06,sx*w*.3,top-1.1,d/2+.02,ry,o.x,o.z,1);
  add(win(3),.06,.38,.38,w/2+.02,top-1.2,(o.r-.5)*d*.4,ry,o.x,o.z,1);
  /* stanza superiore con il suo parapetto */
  if(o.up){const uw=w*.55,ud=d*.6,uh=2.4,ux=-w*.2,uz=-d*.15;add(bodies,uw,uh,ud,ux,top+uh/2,uz,ry,o.x,o.z);add(tops,uw-.3,.12,ud-.3,ux,top+uh+.02,uz,ry,o.x,o.z);parapet(uw,ud,top+uh,ux,uz,ry,o,.6);add(win(5),.4,.4,.06,ux,top+1.3,uz+ud/2+.02,ry,o.x,o.z,1);add(doors,.7,1.6,.06,ux+uw*.25,top+.8,uz+ud/2+.03,ry,o.x,o.z,1);}
  /* scala esterna in muratura lungo un fianco, dal terreno al tetto */
  if(((o.r*13)%1)<.55){const side=((o.r*29)%1)<.5?1:-1,rise=top-gy,n=Math.max(6,Math.ceil(rise/.3)),run=Math.min(.3,(d-.5)/n);
   for(let k=0;k<n;k++){const hk=(k+1)*rise/n;add(bodies,.85,hk+.3,run,side*(w/2+.43),gy-.3+(hk+.3)/2,d/2-.3-k*run-run/2,ry,o.x,o.z,1);}}}
 const mk=(arr,mat,shadow=true)=>{if(!arr.length)return;const g=mergeGeometries(arr);const m=new THREE.Mesh(g,mat);m.castShadow=shadow;m.receiveShadow=true;world.add(m);arr.forEach(x=>x.dispose());};
 mk(bM,mPBR('mattoni','#e8dcc8'));mk(bA,mPBR('mudplaster'));mk(bB,mPBR('stonehouse','#f2ebe0'));mk(bC,mPBR('yplaster','#f4ead8'));mk(tops,mPBR('mudplaster','#d9cdb6'));
 mk(doors,mDoor());mk(sills,mSill());mk(beams,mPBR('wood2','#9a8470'));mk(dark,mStd('doorway',{color:'#1a140f',roughness:1}),false);
 mk(lit,MX.litwin||(MX.litwin=new THREE.MeshStandardMaterial({color:'#2a1a0c',emissive:'#ffa04a',emissiveIntensity:3.2,roughness:1})),false);
 list.forEach(o=>HOUSES.push(o));}
function townBlock(seed,area,n,avoid,opt={}){const r=rng(seed),out=[];let k=0;while(out.length<n&&k<n*40){k++;const x=area[0]+r()*(area[1]-area[0]),z=area[2]+r()*(area[3]-area[2]);const w=4+r()*4,d=4+r()*3.5;if(avoid&&rectDist(x,z,avoid)<Math.max(w,d)*.8)continue;if(out.some(o=>Math.abs(o.x-x)<(o.w+w)/2+1.2&&Math.abs(o.z-z)<(o.d+d)/2+1.2))continue;out.push({x,z,w,d,h:2.8+r()*2.4,ry:(opt.ry||0)+(r()<.5?0:Math.PI/2)+(r()-.5)*.12,y:TH(x,z),r:r(),up:r()<.35});}houses(out);return out;}
/* mura: zoccolo a scarpa in pietrame, coronamento, macerie */
function wallTrim(x0,x1,z,h,t,ruin=false,seed=1){const L=x1-x0,cx=(x0+x1)/2;boxM(cx,.6,z,L,1.2,t+.7,mPBR('rubble','#e8e0d0'),false,2);
 if(!ruin)boxM(cx,h+.15,z,L+.1,.3,t+.3,mPBR('ashlar','#f4ecde'),false,2);
 else{const r=rng(seed);let x=x0;while(x<x1-.3){const w=.6+r()*1.6,hh=r()*1.3;if(hh>.25)boxM(Math.min(x+w/2,x1-.3),h+hh/2,z+(r()-.5)*.2,Math.min(w,x1-x),hh,t*(.6+r()*.4),mPBR('ashlar','#e8e0d2'),false,2);x+=w;}}}
function wallTrimZ(z0,z1,x,h,t){const L=z1-z0,cz=(z0+z1)/2;boxM(x,.6,cz,t+.7,1.2,L,mPBR('rubble','#e8e0d0'),false,2);boxM(x,h+.15,cz,t+.3,.3,L+.1,mPBR('ashlar','#f4ecde'),false,2);}
let TGT=null;

/* ===== luce cotta in Blender (tools/bake): la luce indiretta (rimbalzi, angoli in ombra, riflessi caldi dei bracieri)
   è calcolata una volta con Cycles e salvata in una lightmap; qui si applica come seconda UV (uv1) alle superfici statiche.
   La luce diretta resta in tempo reale (ombre, fiamme che tremolano). */
const BAKED={A:'assets/baked/zoneA',E:'assets/baked/zoneE'};
function applyBake(zone){const base=BAKED[zone];if(!base||!BAKE_ON)return;const w0=world;
 Promise.all([fetch(base+'.json').then(r=>r.json()),fetch(base+'.bin').then(r=>r.arrayBuffer()),new Promise((res,rej)=>new THREE.TextureLoader().load(base+(HD?'':'_lo')+'.webp',res,undefined,rej))]).then(([J,buf,tex])=>{
  if(S.zone!==zone||world!==w0)return;tex.channel=1;tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=true;tex.anisotropy=4;tex.needsUpdate=true;
  const q=new Uint16Array(buf),idx=new Map();let o=0;J.keys.forEach((k,i)=>{const n=J.counts[i];if(!idx.has(k))idx.set(k,[]);idx.get(k).push([o,n]);o+=n*2;});
  const K=Math.PI/J.k*1.25,mc=new Map(),bb=new THREE.Box3(),c=new THREE.Vector3(),sz=new THREE.Vector3();world.updateMatrixWorld(true);let hit=0;
  const lm=m=>{let r=mc.get(m);if(!r){r=m.clone();r.onBeforeCompile=m.onBeforeCompile;r.customProgramCacheKey=m.customProgramCacheKey;r.lightMap=tex;r.lightMapIntensity=K;mc.set(m,r);}return r;};
  world.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||!m.geometry||!m.geometry.attributes.position)return;const ge=m.geometry;
   const cnt=ge.index?ge.index.count:ge.attributes.position.count;ge.computeBoundingBox();bb.copy(ge.boundingBox).applyMatrix4(m.matrixWorld);bb.getCenter(c);bb.getSize(sz);
   const key=cnt+'|'+[c.x,c.y,c.z,sz.x,sz.y,sz.z].map(x=>x.toFixed(2)).join(',');const L=idx.get(key);if(!L||!L.length)return;const [off,n]=L.shift();
   const g2=ge.index?ge.toNonIndexed():ge.clone();if(g2.attributes.position.count!==n)return;const uv=new Float32Array(n*2);for(let i=0;i<n*2;i++)uv[i]=q[off+i]/65535;g2.setAttribute('uv1',new THREE.BufferAttribute(uv,2));
   m.geometry=g2;m.material=Array.isArray(m.material)?m.material.map(lm):lm(m.material);hit++;});
  console.log('luce cotta',zone,hit,'superfici');}).catch(e=>console.warn('luce cotta non caricata',e));}
/* ===== oggetti 3D modellati (assets/props, ridotti con gltf-transform): sostituiscono le forme semplici quando sono caricati ===== */
const PROPC={};
function propModel(id){return PROPC[id]||(PROPC[id]=new Promise((res,rej)=>hdLoad('props',id,g=>{const sc=g.scene;sc.updateMatrixWorld(true);sc.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});sc.userData.box=new THREE.Box3().setFromObject(sc,true);res(sc);},undefined,rej)));}
/* prop(id,{x,y,z,rx,ry,rz, w|h|d (misure volute: con più misure la scala non è uniforme), max, center, parent, hide:[oggetti procedurali da nascondere], onload}) */
function prop(id,o={}){const g=new THREE.Group();g.userData.prop=1;g.position.set(o.x||0,o.y||0,o.z||0);g.rotation.set(o.rx||0,o.ry||0,o.rz||0);(o.parent||TGT||world).add(g);
 propModel(id).then(src=>{const b=src.userData.box,sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
  const u=o.h?o.h/sz.y:o.w?o.w/sz.x:o.d?o.d/sz.z:(o.max||1)/Math.max(sz.x,sz.y,sz.z),kx=o.w?o.w/sz.x:u,ky=o.h?o.h/sz.y:u,kz=o.d?o.d/sz.z:u;
  const m=src.clone();m.scale.set(kx,ky,kz);m.position.set(-c.x*kx,-(o.center?c.y:b.min.y)*ky,-c.z*kz);if(o.shadow===false||Q==='bassa')m.traverse(q=>{if(q.isMesh)q.castShadow=o.shadow!==false&&!o.small;});g.add(m);
  (o.hide||[]).forEach(q=>{if(q)q.visible=false;});if(o.onload)o.onload(g);}).catch(()=>{});return g;}
/* cumulo di macerie: un dosso di terra e calcinacci, pietre, conci squadrati spezzati (alcuni anneriti) */
function rubbleHeap(x,z,n,spread,seed,soot=.25){RUBBLE.push([x,z,spread+.7]);const r=rng(seed),list=[];const H=.35+spread*.12,RX=spread+.5,RZ=(spread+.5)*.72;
 const mg=new THREE.SphereGeometry(1,22,9,0,Math.PI*2,0,Math.PI/2);const mp=mg.attributes.position;for(let i=0;i<mp.count;i++){const vx=mp.getX(i),vy=mp.getY(i),vz=mp.getZ(i);const k=1+(r()-.5)*.22*(vy>.05?1:.4);mp.setXYZ(i,vx*RX*k,vy*H*(1+(r()-.5)*.35)-.04,vz*RZ*k);}mg.computeVertexNormals();
 const mound=new THREE.Mesh(mg,mPBR('dirtfloor','#bcae96'));mound.position.set(x,0,z);mound.rotation.y=r()*6;mound.receiveShadow=true;(TGT||world).add(mound);
 prop('cumuli_macerie',{x,y:H*.35,z,ry:r()*6.3,w:RX*1.9,d:RZ*1.9,h:Math.max(.45,H*1.25)});const RK=[],BK=[];
 const hAt=(px,pz)=>{const dx=(px-x)/RX,dz=(pz-z)/RZ,q=1-dx*dx-dz*dz;return q>0?H*Math.sqrt(q):0;};
 for(let i=0;i<Math.round(n*.3);i++){const a=r()*6.28,d=(.85+r()*.3)*spread;const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d*.7;list.push({x:px,z:pz,y:hAt(px,pz)*.85,r:r(),r2:r(),r3:r(),s:.1+r()**2*.25});}rocks(list,'#ece4d4');
 const nb=Math.round(n*.12),B=[];for(let i=0;i<nb;i++){const a=r()*6.28,d=(.9+r()*.35)*(spread+.3);const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d*.72,w=.3+r()*.55,h=.22+r()*.28,dd=.28+r()*.4;
  B.push({x:px,y:hAt(px,pz)+h*.25,z:pz,w,h,d:dd,rx:(r()-.5)*.9,ry:r()*6.3,rz:(r()-.5)*.9,soot:r()<soot});}blocks(B);
 const F=[];for(let i=0;i<Math.round(3+spread*1.5);i++){const a=r()*6.28,px=x+Math.cos(a)*RX*(.75+r()*.35),pz=z+Math.sin(a)*RZ*(.75+r()*.35);F.push({x:px,z:pz,y:hAt(px,pz),r:r(),r2:r(),r3:r()});}dryFlowers(F);}
/* conci squadrati (InstancedMesh): pietra calcarea con spigoli consumati; soot = annerito dal fuoco */
function blockTex(){if(TX.block)return TX.block;const N=256,r=rng(5);const [c,g]=cv(N,N),[hc,hg]=cv(N,N);
 g.fillStyle='#b3a990';g.fillRect(0,0,N,N);hg.fillStyle='#808080';hg.fillRect(0,0,N,N);
 for(let k=0;k<900;k++){const x=r()*N,y=r()*N,rr=1+r()*6,v=r();g.fillStyle=`rgba(${v<.5?70:240},${v<.5?62:232},${v<.5?50:215},${.05+r()*.08})`;g.beginPath();g.arc(x,y,rr,0,7);g.fill();hg.fillStyle=`rgba(${v<.5?0:255},${v<.5?0:255},${v<.5?0:255},.08)`;hg.beginPath();hg.arc(x,y,rr,0,7);hg.fill();}
 hg.strokeStyle='rgba(0,0,0,.12)';hg.lineWidth=2;for(let k=0;k<60;k++){const x=r()*N,y=r()*N,a=.6+r()*.3;hg.beginPath();hg.moveTo(x,y);hg.lineTo(x+Math.cos(a)*14,y+Math.sin(a)*14);hg.stroke();}
 for(let e=0;e<22;e++){const a=(1-e/22)*.5;g.strokeStyle=`rgba(40,34,26,${a*.55})`;g.lineWidth=1;g.strokeRect(e,e,N-2*e,N-2*e);hg.strokeStyle=`rgba(0,0,0,${a})`;hg.strokeRect(e,e,N-2*e,N-2*e);}
 const map=ctex(c),normal=normalTex(hc,2.2);return TX.block={map,normal};}
function blockMat(){if(MX.blockS)return MX.blockS;const t=blockTex();return MX.blockS=surfDetail(mStd('block',{map:t.map,normalMap:t.normal,roughness:.92}),'stone');}
function blocks(list){if(!list.length)return;const IM=new THREE.InstancedMesh(GEO.blk||(GEO.blk=new THREE.BoxGeometry(1,1,1)),blockMat(),list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),p=new THREE.Vector3(),c=new THREE.Color();
 list.forEach((o,i)=>{e.set(o.rx||0,o.ry||0,o.rz||0);q.setFromEuler(e);p.set(o.x,o.y,o.z);sc.set(o.w,o.h,o.d);m.compose(p,q,sc);IM.setMatrixAt(i,m);
  const v=o.tone||(.66+((o.x*13.1+o.y*7.7+o.z*3.3)%1+1)%1*.2);if(o.soot){const k=typeof o.soot==='number'?o.soot:.75;c.setRGB(v*(1-k)+.14*k,v*(1-k)+.12*k,v*(1-k)+.1*k);}else c.setRGB(v,v*.98,v*.94);IM.setColorAt(i,c);});
 IM.castShadow=IM.receiveShadow=true;(TGT||world).add(IM);return IM;}
/* breccia nelle mura (Ne 1:3; 2:13): bordi spezzati a gradoni di conci, resti bassi nel varco, conci caduti, fuliggine */
function breach(gx,z,gw,t,h,seed){const r=rng(seed),B=[],ex=1.1;
 for(const sd of [-1,1]){const x0=gx+sd*(gw+ex);for(let k=0;k<h/.5;k++){const y=k*.5+.25;let E=(ex+.35)*(1-Math.pow(k/(h/.5),1.25))+(r()-.5)*.4;if(E<.05)continue;let u=0,row=k%2?.3:0;
  while(u<E){const L=Math.min(E-u,.45+r()*.5+(u===0?row:0));const last=u+L>=E-.01;const cx=x0-sd*(u+L/2);
   B.push({x:cx,y:y+(last?-.03*r():0),z:z+(last?(r()-.5)*.18:(r()-.5)*.04),w:L-.03,h:.47,d:t-.04-r()*.08,ry:last?(r()-.5)*.14:(r()-.5)*.02,rz:last?(r()-.5)*.08:0,soot:(r()<.45+.4*(k/(h/.5)))?.55+r()*.35:0});u+=L;}}
  addCol(Math.min(x0,x0-sd*ex),Math.max(x0,x0-sd*ex),z-t/2,z+t/2);
  if(Q!=='bassa')for(const sg of [-1,1])decal('soot',x0+sd*1.4,h/2,z+sg*(t/2+.01),2.8,h,0,sg);}
 // resti bassi nel varco
 for(let k=0;k<2;k++){let x=gx-gw-.2;while(x<gx+gw+.2){const L=.5+r()*.5;if(r()<(k?.45:.85))B.push({x:x+L/2,y:k*.5+.25,z:z+(r()-.5)*.12,w:L-.04,h:.47,d:t-.1-r()*.15,ry:(r()-.5)*.1,soot:r()<.5?.6:0});x+=L;}}
 // conci caduti ai due lati del muro
 for(let i=0;i<16;i++){const sg=r()<.5?-1:1,w=.55+r()*.4,hh=.42+r()*.1,dd=.5+r()*.35,tilt=r()<.4;
  B.push({x:gx+(r()-.5)*(2*gw+2.4),y:tilt?hh*.5+.12:hh/2-.04,z:z+sg*(t/2+.5+r()*2.6),w,h:hh,d:dd,ry:r()*6.3,rx:tilt?(r()-.5)*.7:0,rz:tilt?(r()-.5)*.7:(r()-.5)*.06,soot:r()<.55?.5+r()*.4:0});}
 blocks(B);}
/* legno carbonizzato: assi con bordi bruciati a punta, traverse e bandelle di ferro annerite */
const mIron=()=>mStd('iron',{color:'#2b2724',metalness:.55,roughness:.75});
function burntLeaf(par,x,w,hgt,jag,seed,hinge=-1,ang=0,tilt=0){const r=rng(seed),g=new THREE.Group();g.position.set(x,0,0);g.rotation.set(tilt,ang,0);par.add(g);const CH=mPBR('charred','#ffffff');const n=Math.max(2,Math.round(w/.22)),pw=w/n;
 for(let i=0;i<n;i++){const hh=Math.max(.2,hgt-r()*jag-(r()<.25?jag*.8:0));const px=-hinge*(i+.5)*pw;const b=new THREE.Mesh(uvBox(pw-.015,hh,.09,1),CH);b.position.set(px,hh/2,0);b.castShadow=b.receiveShadow=true;g.add(b);
  const tip=new THREE.Mesh(GEO.tip||(GEO.tip=new THREE.ConeGeometry(.08,.22,4)),CH);tip.scale.set(pw/.17,.6+r()*.9,.6);tip.position.set(px+(r()-.5)*.04,hh+.05,0);tip.rotation.y=Math.PI/4;g.add(tip);}
 for(const yy of [.45,hgt*.72])if(yy<hgt-jag*.5){const tb=new THREE.Mesh(uvBox(w*.92,.16,.07,1),CH);tb.position.set(-hinge*w/2,yy,-.075);tb.castShadow=true;g.add(tb);
  const st=new THREE.Mesh(new THREE.BoxGeometry(w*.55,.07,.02),mIron());st.position.set(-hinge*w*.27,yy,.055);g.add(st);}
 return g;}
/* foschia: strati di nebbia animati e sfumati ai bordi */
const MISTM={};function mistMat(op,col,sc){const k=op+col+sc;if(MISTM[k])return MISTM[k];return MISTM[k]=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:OLV_T,op:{value:op},col:{value:new THREE.Color(col)},sc:{value:sc}},
 vertexShader:'varying vec2 vUv;varying vec3 wp;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:'uniform float t,op,sc;uniform vec3 col;varying vec2 vUv;varying vec3 wp;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'+
 'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}void main(){vec2 p=wp.xz*sc+vec2(t*.035,t*.014);float f=fbm(p+1.7*fbm(p*.45-t*.01));float e=smoothstep(0.,.22,vUv.x)*smoothstep(1.,.78,vUv.x)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.75,vUv.y);'+
 'float d=length(wp-cameraPosition);float a=op*smoothstep(.3,.8,f)*e*smoothstep(1.5,9.,d);gl_FragColor=vec4(col,a);}'});}
function mist(x,z,w,d,y,op=.3,col='#8796b4',sc=.06,layers=3){if(Q==='bassa')layers=1;for(let k=0;k<layers;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mistMat(op*(1-k*.22),col,sc*(1+k*.35)));m.rotation.x=-Math.PI/2;m.position.set(x,y+k*.55,z);m.renderOrder=2;m.frustumCulled=true;world.add(m);}}
function burntBeams(x,z,n,seed){const r=rng(seed);const hb=[];prop('travi_bruciate',{x,z,ry:r()*6.3,w:2.2+n*.25,hide:hb});for(let i=0;i<n;i++){const b=new THREE.Mesh(uvBox(.22,.22,1.6+r()*1.8,1),mPBR('charred'));b.position.set(x+(r()-.5)*2.4,.12+r()*.25,z+(r()-.5)*1.6);b.rotation.set((r()-.5)*.3,r()*6.3,(r()-.5)*.25);b.castShadow=b.receiveShadow=true;world.add(b);hb.push(b);}}
/* cantiere: impalcature, cataste, scale, ceste, tende, operai */
function scaffold(x0,x1,zw,h){const W=mPBR('wood2','#e2d6c6'),poles=[];for(let x=x0;x<=x1+.01;x+=1.6)for(const dz of [.35,1.35]){const p=new THREE.Mesh(GEO.pole||(GEO.pole=new THREE.CylinderGeometry(.05,.06,1,8)),W);p.scale.y=h+.6;p.position.set(x,(h+.6)/2,zw+dz);p.castShadow=true;world.add(p);}
 for(let y=1.6;y<h;y+=1.6){for(const dz of [.35,1.35]){const b=new THREE.Mesh(uvBox(x1-x0+.3,.07,.07,1),W);b.position.set((x0+x1)/2,y,zw+dz);world.add(b);}const pl=new THREE.Mesh(uvBox(x1-x0+.2,.05,1.1,2),W);pl.position.set((x0+x1)/2,y+.06,zw+.85);pl.castShadow=pl.receiveShadow=true;world.add(pl);}
 for(let x=x0;x<x1;x+=3.2){const br=new THREE.Mesh(uvBox(.05,Math.hypot(1.6,h*.6),.05,1),W);br.position.set(x+.8,h*.35,zw+1.36);br.rotation.z=Math.atan2(1.6,h*.6);world.add(br);}
 addCol(x0-.1,x1+.1,zw+.2,zw+1.5);}
function ladder(x,z,h,lean=.25){const W=mPBR('wood2','#e6dacb'),g=new THREE.Group();for(const sx of [-.22,.22]){const r=new THREE.Mesh(uvBox(.06,h,.06,1),W);r.position.set(sx,h/2,0);g.add(r);}for(let y=.3;y<h;y+=.35){const k=new THREE.Mesh(uvBox(.44,.04,.04,1),W);k.position.set(0,y,0);g.add(k);}g.rotation.x=-lean;g.position.set(x,0,z+Math.sin(lean)*h*.5);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});world.add(g);prop('scala_pioli',{parent:g,h,hide:g.children.slice()});}
function stoneStack(x,z,nx,ny,nz,seed){const r=rng(seed),list=[];for(let i=0;i<nx;i++)for(let j=0;j<ny-(i%2);j++)for(let k=0;k<nz;k++)list.push({x:x+i*.82+(r()-.5)*.06,y:.22+j*.45,z:z+k*.5+(r()-.5)*.05,rz:(r()-.5)*.04});const im=new THREE.InstancedMesh(GEO.blk||(GEO.blk=uvBox(.78,.42,.46,1)),mPBR('ashlar','#fbf5ea'),list.length);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(1,1,1),p=new THREE.Vector3();list.forEach((o,i)=>{e.set(0,o.rz,0);q.setFromEuler(e);p.set(o.x,o.y,o.z);m.compose(p,q,s);im.setMatrixAt(i,m);});im.castShadow=im.receiveShadow=true;world.add(im);addCol(x-.45,x+nx*.82,z-.3,z+nz*.5);
 prop('conci_pietra',{x:x+(nx-1)*.41,z:z+(nz-1)*.25,w:nx*.82,h:ny*.45,d:nz*.5,hide:[im]});}
function basket(x,z,full=true){if(full){prop('cesta_macerie',{x,z,ry:(x*3.1)%6.28,h:.6,small:1});return;}if(MDL.wicker_basket_02){mdlMesh('wicker_basket_02',.62,'max',x,0,z,(x*3.1)%6.28);if(full){const f=new THREE.Mesh(GEO.shrub||(GEO.shrub=lumpy(3,.32,4.3,2.9)),mPBR('rubble','#e8e0d0'));f.scale.set(.22,.09,.16);f.position.set(x,.3,z);world.add(f);}return;}const b=new THREE.Mesh(GEO.bask||(GEO.bask=new THREE.LatheGeometry([[0,0],[.2,0],[.27,.08],[.3,.32],[.31,.36]].map(p=>new THREE.Vector2(p[0],p[1])),18)),mPBR('wood','#d8b888'));b.position.set(x,0,z);b.castShadow=true;world.add(b);if(full){const f=new THREE.Mesh(GEO.shrub||(GEO.shrub=lumpy(3,.32,4.3,2.9)),mPBR('earth'));f.scale.set(.28,.12,.28);f.position.set(x,.33,z);world.add(f);}}
function tent(x,z,ry,c='#d9c9a6'){const g=new THREE.CylinderGeometry(1.7,1.7,3.6,3,1,true);g.rotateZ(Math.PI/2);const t=new THREE.Mesh(g,MX['tentW'+c]||(MX['tentW'+c]=clothMat(mStd('tent'+c,{color:c,roughness:.95,map:clothTex(),side:THREE.DoubleSide}),'tent'+c,1e3,1,.035)));t.position.set(x,.85,z);t.rotation.y=ry;t.scale.y=1;t.castShadow=t.receiveShadow=true;world.add(t);const a=Math.abs(Math.cos(ry))*1.9+Math.abs(Math.sin(ry))*1.5,b=Math.abs(Math.sin(ry))*1.9+Math.abs(Math.cos(ry))*1.5;addCol(x-a,x+a,z-b,z+b);}
let WALKERS=[],ACTORS=[];
/* ===== Animali: rondini, piccioni, un falco, gatti e cani randagi (dettagli del gioco) ===== */
const BIRDK={swallow:{c:'#1e2538',b:'#e9e1d2',L:.17,S:.2,fork:1},pigeon:{c:'#8c8e96',b:'#a6a8b0',L:.2,S:.24},hawk:{c:'#6a4a30',b:'#c8b08a',L:.32,S:.62}};
function birdMesh(k){const K=BIRDK[k],g=new THREE.Group(),M=mStd('bird'+k,{color:K.c,roughness:.8,side:THREE.DoubleSide}),B=mStd('birdB'+k,{color:K.b,roughness:.8});
 const body=new THREE.Mesh(GEO.bdy||(GEO.bdy=new THREE.SphereGeometry(1,10,7)),M);body.scale.set(K.L*.32,K.L*.3,K.L*.75);g.add(body);const bel=new THREE.Mesh(GEO.bdy,B);bel.scale.set(K.L*.27,K.L*.24,K.L*.6);bel.position.y=-K.L*.08;g.add(bel);
 const hd=new THREE.Mesh(GEO.bdy,M);hd.scale.setScalar(K.L*.24);hd.position.set(0,K.L*.12,K.L*.66);g.add(hd);const bk=new THREE.Mesh(GEO.bbk||(GEO.bbk=new THREE.ConeGeometry(.2,1,4)),mStd('becco',{color:k==='hawk'?'#c8a040':'#3a3430',roughness:.6}));bk.scale.setScalar(K.L*.18);bk.rotation.x=Math.PI/2;bk.position.set(0,K.L*.1,K.L*.9);g.add(bk);
 const wg=new THREE.BufferGeometry();const sp=K.S;wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,K.L*.3,0,0,-K.L*.25,sp,0,-K.L*.15, 0,0,K.L*.3,sp,0,-K.L*.15,sp*.75,0,K.L*(k==='swallow'?.05:.18)],3));wg.computeVertexNormals();
 const L=new THREE.Mesh(wg,M),Rw=new THREE.Mesh(wg,M);Rw.scale.x=-1;L.position.y=Rw.position.y=K.L*.08;g.add(L,Rw);
 const tg=new THREE.BufferGeometry();const f=K.fork?.12:0;tg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-K.L*.5,-K.L*.25,0,-K.L*(1.25+f*3),0,0,-K.L*(1.0-f*2), 0,0,-K.L*.5,0,0,-K.L*(1.0-f*2),K.L*.25,0,-K.L*(1.25+f*3)],3));tg.computeVertexNormals();g.add(new THREE.Mesh(tg,M));
 g.userData={L,Rw,hd};return g;}
const _bv=new THREE.Vector3();
/* stormo di rondini che sfreccia basso lungo le mura */
function swallows(cx,cy,cz,n,rx,rz){if(Q==='bassa')n=Math.ceil(n/2);for(let i=0;i<n;i++){const b=birdMesh('swallow');world.add(b);const ph=Math.random()*20,w=.35+Math.random()*.25,a=rx*(.6+Math.random()*.4),c=rz*(.6+Math.random()*.4),h=cy+Math.random()*2;
 const pos=t=>_bv.set(cx+Math.sin(w*t+ph)*a+Math.sin(w*2.7*t+ph*3)*a*.15,h+Math.sin(w*2.3*t+ph)*1.2,cz+Math.sin(w*1.6*t+ph*.7)*c);
 ACTORS.push(tt=>{const p=pos(tt).clone();b.position.copy(p);b.lookAt(pos(tt+.05));const fl=Math.sin(tt*2+ph)>-.2?Math.sin(tt*26+ph)*.8:.15;b.userData.L.rotation.z=fl;b.userData.Rw.rotation.z=-fl;});}}
/* piccioni posati sulle mura o a terra: beccano, ogni tanto volano su un altro posatoio */
let PIGS=[];function pigeons(perch,n){if(Q==='bassa')n=Math.ceil(n/2);for(let i=0;i<n;i++){const b=birdMesh('pigeon');world.add(b);const st={c:Math.floor(Math.random()*perch.length),fly:null,ph:Math.random()*9,ry:Math.random()*6.3};PIGS.push({b,st,perch});
 const at=j=>perch[j];const p0=at(st.c);b.position.set(p0[0]+(Math.random()-.5)*.6,p0[1],p0[2]+(Math.random()-.5)*.3);b.rotation.y=st.ry;
 ACTORS.push((tt,dt)=>{const u=b.userData;if(!st.fly){const k=(tt*.6+st.ph)%3;u.hd.position.y=BIRDK.pigeon.L*(.12-(k<.4?Math.sin(k/.4*Math.PI)*.35:0));u.hd.position.z=BIRDK.pigeon.L*(.66+(k<.4?Math.sin(k/.4*Math.PI)*.15:0));u.L.rotation.z=u.Rw.rotation.z=0;
   if(Math.random()<dt/(18+st.ph*3)){const j=(st.c+1+Math.floor(Math.random()*(perch.length-1)))%perch.length,q=at(j);st.fly={a:b.position.clone(),b:new THREE.Vector3(q[0]+(Math.random()-.5)*.8,q[1],q[2]+(Math.random()-.5)*.3),t:0};st.fly.d=Math.max(1.2,st.fly.a.distanceTo(st.fly.b)/6);st.c=j;}}
  else{const F=st.fly;F.t+=dt/F.d;const k=Math.min(1,F.t),hh=Math.max(1.5,F.a.distanceTo(F.b)*.25);const p=F.a.clone().lerp(F.b,k);p.y+=Math.sin(Math.PI*k)*hh;const q=F.a.clone().lerp(F.b,Math.min(1,k+.02));q.y+=Math.sin(Math.PI*Math.min(1,k+.02))*hh;b.position.copy(p);if(k<.99){b.lookAt(q);b.rotation.x=0;b.rotation.z=0;}
   const fl=Math.sin(tt*30)*.9;u.L.rotation.z=fl;u.Rw.rotation.z=-fl;if(k>=1){st.fly=null;b.rotation.set(0,b.rotation.y,0);}}});}}
/* falco che plana in cerchi larghi sopra la valle */
function hawk(cx,cy,cz,rad){const b=birdMesh('hawk');b.scale.setScalar(1.4);world.add(b);const ph=Math.random()*6,sp=.09;
 ACTORS.push(tt=>{const a=ph+tt*sp,p=new THREE.Vector3(cx+Math.cos(a)*rad,cy+Math.sin(tt*.2)*3,cz+Math.sin(a)*rad);b.position.copy(p);b.lookAt(cx+Math.cos(a+.05)*rad,p.y,cz+Math.sin(a+.05)*rad);b.rotateZ(-.32);const fl=Math.sin(tt*.31+ph)>.85?Math.sin(tt*9)*.5:.05+Math.sin(tt*1.3)*.04;b.userData.L.rotation.z=fl;b.userData.Rw.rotation.z=-fl;});}
/* quadrupede piccolo: gatto o cane randagio, rivolto verso +z */
function beast(k){const C=k==='cat'?{c:['#8a6a48','#5e5a56','#c49a62'][Math.floor(Math.random()*3)],s:.55}:{c:['#b89a6a','#c8b08a','#8a7050'][Math.floor(Math.random()*3)],s:1};const M=mStd(k+C.c,{color:C.c,roughness:.95}),g=new THREE.Group(),s=C.s;
 const body=new THREE.Group();body.position.y=.42*s;g.add(body);const tr=new THREE.Mesh(GEO.bdy||(GEO.bdy=new THREE.SphereGeometry(1,10,7)),M);tr.scale.set(.13*s,.14*s,.36*s);body.add(tr);
 const head=new THREE.Group();head.position.set(0,.12*s,.38*s);body.add(head);const hm=new THREE.Mesh(GEO.bdy,M);hm.scale.set(.1*s,.1*s,.11*s);head.add(hm);
 if(k==='dog'){const sn=new THREE.Mesh(GEO.bdy,M);sn.scale.set(.05,.05,.1);sn.position.set(0,-.03,.12);head.add(sn);const no=new THREE.Mesh(GEO.bdy,mStd('naso',{color:'#1a1614'}));no.scale.setScalar(.018);no.position.set(0,-.01,.22);head.add(no);}
 for(const sx of [-1,1]){const e=new THREE.Mesh(GEO.ear2||(GEO.ear2=new THREE.ConeGeometry(.5,1,4)),M);e.scale.set(.045*s,.09*s*(k==='cat'?1.1:1.3),.03*s);e.position.set(sx*.055*s,.1*s,0);e.rotation.z=-sx*.25;head.add(e);
  const ey=new THREE.Mesh(GEO.eye||(GEO.eye=new THREE.SphereGeometry(.014,8,6)),mStd(k==='cat'?'occhioGatto':'eye',{color:k==='cat'?'#9aa030':'#1a120c',roughness:.3}));ey.scale.setScalar(s*(k==='cat'?1.4:1.2));ey.position.set(sx*.045*s,.03*s,.09*s);head.add(ey);}
 const legs=[];for(const [lx,lz] of [[-.07,.24],[.07,.24],[-.07,-.24],[.07,-.24]]){const lg=new THREE.Group();lg.position.set(lx*s,.36*s,lz*s);const m=new THREE.Mesh(GEO.leg2||(GEO.leg2=new THREE.CylinderGeometry(.5,.4,1,6)),M);m.scale.set(.06*s,.36*s,.06*s);m.position.y=-.18*s;lg.add(m);g.add(lg);legs.push(lg);}
 const tail=new THREE.Group();tail.position.set(0,.06*s,-.34*s);body.add(tail);const tm=new THREE.Mesh(GEO.leg2,M);tm.scale.set(.035*s,.34*s,.035*s);tm.position.y=.15*s;tail.add(tm);tail.rotation.x=k==='cat'?-.5:-1.0;
 g.traverse(o=>o.castShadow=true);g.userData={body,head,legs,tail,s,k};return g;}
/* va avanti e indietro, si ferma ad annusare o a guardarsi intorno */
function strayWalk(k,path,speed=.6){if(Q==='bassa')return;const g=beast(k),u=g.userData;world.add(g);const len=Math.hypot(path[2]-path[0],path[3]-path[1]);let t=Math.random()*2.8,ph=0;
 ACTORS.push((tt,dt)=>{t+=dt*speed/len*.5;const c=t%2.8;let f,dir,mv=true;if(c<1){f=c;dir=1;}else if(c<1.4){f=1;dir=1;mv=false;}else if(c<2.4){f=1-(c-1.4);dir=-1;}else{f=0;dir=-1;mv=false;}
  const sm=f*f*(3-2*f);{const px=path[0]+(path[2]-path[0])*sm,pz=path[1]+(path[3]-path[1])*sm;g.position.set(px,GY(px,pz),pz);}if(mv){g.rotation.y=Math.atan2((path[2]-path[0])*dir,(path[3]-path[1])*dir);ph+=dt*9*speed;}
  u.legs.forEach((l,i)=>{l.rotation.x=mv?Math.sin(ph+(i===0||i===3?0:Math.PI))*.5:0;});u.head.rotation.x=mv?(k==='dog'?.35+Math.sin(tt*3)*.1:0):Math.sin(tt*.8)*.15;u.head.rotation.y=mv?0:Math.sin(tt*.5)*.6;u.tail.rotation.z=Math.sin(tt*(k==='dog'?5:1.6))*.4;});}
/* fermo: gatto seduto o cane sdraiato; muove la testa e la coda */
function strayRest(k,x,z,ry,y=0){const g=beast(k),u=g.userData,s=u.s;g.position.set(x,y,z);g.rotation.y=ry;world.add(g);
 if(k==='cat'){u.body.rotation.x=-.75;u.body.position.y=.3*s;u.body.position.z=-.1*s;u.legs[2].position.y=u.legs[3].position.y=.18*s;u.legs[2].scale.y=u.legs[3].scale.y=.5;u.head.rotation.x=.7;u.tail.rotation.x=.9;}
 else{u.body.position.y=.18;u.legs.forEach(l=>{l.rotation.x=1.45;l.position.y=.12;});u.head.position.y=.02;}
 const ph=Math.random()*6;ACTORS.push(tt=>{u.head.rotation.y=Math.sin(tt*.35+ph)*.5;u.tail.rotation.z=Math.sin(tt*(k==='cat'?.9:2)+ph)*(k==='cat'?.5:.25);if(k==='dog')u.head.rotation.x=Math.sin(tt*.2+ph)>.6?-.3:.15;});addCol(x-.3*s,x+.3*s,z-.3*s,z+.3*s);}
/* ===== Il cantiere che avanza (Ne 4:6; 6:1, 15) =====
   Atto III: le mura arrivano a metà altezza, con l'ultimo corso ancora in posa, malta fresca, impalcature, scale e carrucole.
   Enigma 12 (tramonto): mura alte e merlate, resta solo un'impalcatura da smontare. Forme e posizioni sono del gioco. */
function scaf(x0,x1,z,h,seed){const r=rng(seed),W=[],K=[];const pole=(x,zz,H)=>{const g=new THREE.CylinderGeometry(.055,.065,H,6);g.translate(x+(r()-.5)*.05,H/2,zz);W.push(g);};
 const zs=[z+.45,z+1.45];const xs=[];for(let x=x0;x<=x1+.01;x+=2.1)xs.push(x);
 for(const x of xs)for(const zz of zs){pole(x,zz,h+1.3+r()*.3);addCol(x-.1,x+.1,zz-.1,zz+.1);}
 const levels=[];for(let y=1.25;y<h+.4;y+=1.25)levels.push(y);
 for(const y of levels){for(const zz of zs){const g=new THREE.CylinderGeometry(.04,.04,x1-x0+.3,6);g.rotateZ(Math.PI/2);g.translate((x0+x1)/2,y,zz);W.push(g);for(const x of xs){const k=new THREE.TorusGeometry(.07,.022,5,8);k.rotateX(Math.PI/2);k.translate(x,y,zz);K.push(k);}}
  for(const x of xs){const g=new THREE.CylinderGeometry(.035,.035,1.7,6);g.rotateX(Math.PI/2);g.translate(x,y+.04,z+.75);W.push(g);}
  for(let x=x0;x<x1-.1;x+=.9+r()*.25){if(r()<.12)continue;const L=Math.min(1.0+r()*.2,x1-x);const g=new THREE.BoxGeometry(L,.05,.3);g.rotateY((r()-.5)*.04);g.translate(x+L/2,y+.1,z+.8+(r()-.5)*.2);W.push(g);const g2=g.clone();g2.translate(0,0,.32);W.push(g2);}}
 for(let i=0;i<xs.length-1;i++)if(i%2===0){const a=new THREE.Vector3(xs[i],.2,zs[1]),b=new THREE.Vector3(xs[i+1],levels[levels.length-1],zs[1]);const L=a.distanceTo(b);const g=new THREE.CylinderGeometry(.03,.03,L,5);g.rotateZ(-Math.atan2(b.x-a.x,b.y-a.y));g.translate((a.x+b.x)/2,(a.y+b.y)/2,zs[1]);W.push(g);}
 const nb=a=>mergeGeometries(a.map(g=>g.index?g.toNonIndexed():g));const m=new THREE.Mesh(nb(W),mPBR('planks','#c8b090'));m.castShadow=m.receiveShadow=true;world.add(m);const mk=new THREE.Mesh(nb(K),mStd('corda',{color:'#8a7450',roughness:1}));world.add(mk);}
function ladder2(x,z,h,ry=0){const g=new THREE.Group(),W=mPBR('planks','#c8b090');for(const sx of [-.22,.22]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.035,.04,h,6),W);p.position.set(sx,h/2,0);g.add(p);}for(let y=.3;y<h-.1;y+=.32){const rg=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.46,5),W);rg.rotation.z=Math.PI/2;rg.position.y=y;g.add(rg);}
 g.position.set(x,0,z);g.rotation.set(-.26,ry,0);g.traverse(o=>o.castShadow=true);world.add(g);addCol(x-.3,x+.3,z-.2,z+.6);prop('scala_pioli',{parent:g,h,hide:g.children.slice()});}
/* carrucola su due pali divaricati: un cesto di pietre sale e scende */
function hoist(x,z,h){const W=mPBR('planks','#c8b090');const top=h+1.6;
 for(const sx of [-.9,.9]){const L=Math.hypot(sx,top);const p=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,L,7),W);p.position.set(x+sx/2,top/2,z+1.6);p.rotation.z=Math.atan2(sx,top);p.castShadow=true;world.add(p);addCol(x+sx-.12,x+sx+.12,z+1.48,z+1.72);}
 const wh=new THREE.Mesh(new THREE.TorusGeometry(.16,.04,6,14),W);wh.position.set(x,top-.15,z+1.6);world.add(wh);
 const rope=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,5),mStd('corda',{color:'#8a7450',roughness:1}));world.add(rope);
 const bk=new THREE.Group();const b=new THREE.Mesh(GEO.bask||(GEO.bask=new THREE.CylinderGeometry(.3,.22,.24,14,1,true)),mStd('vimini',{color:'#a07a44',roughness:.95,map:clothTex(),side:THREE.DoubleSide}));bk.add(b);
 const f=new THREE.Mesh(GEO.baskf||(GEO.baskf=new THREE.SphereGeometry(.27,10,6,0,Math.PI*2,0,Math.PI/2)),mPBR('ashlar','#e6dccb'));f.scale.y=.45;f.position.y=.08;bk.add(f);world.add(bk);
 const tr=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,5),mStd('corda',{}));tr.position.set(x+.35,.6,z+1.75);tr.rotation.z=.6;world.add(tr);const ph=Math.random()*10;
 ACTORS.push(tt=>{const k=((tt+ph)%14)/14;const u=k<.4?k/.4:k<.55?1:k<.9?1-(k-.55)/.35:0;const yb=.15+u*(h-.2);bk.position.set(x,yb,z+1.6);bk.rotation.y=Math.sin(tt*.7)*.2;const L=top-.3-yb-.15;rope.scale.y=Math.max(.05,L);rope.position.set(x,yb+.15+L/2,z+1.6);wh.rotation.z=-u*12;});}
/* ultimo corso ancora in posa sopra il muro, con il letto di malta fresca */
function topCourse(x0,x1,z,h,t,seed){const r=rng(seed),B=[];let x=x0+.05;while(x<x1-.2){const L=.55+r()*.45;if(r()<.62)B.push({x:x+L/2,y:h+.2,z:z+(r()-.5)*.04,w:Math.min(L,x1-x)-.04,h:.38,d:t-.08,ry:(r()-.5)*.02,tone:.7+r()*.15});x+=L;}blocks(B);
 const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.035,t-.1),mStd('maltaFresca',{color:'#ddd6c6',roughness:1}));m.position.set((x0+x1)/2,h+.018,z);m.receiveShadow=true;world.add(m);}
function siteWorks(fin){const z=-20,T=1.4;
 if(fin){scafK(33,39.3,z+.7,5);ladder2(32.6,z+2.4,3.4,0);prop('attrezzi_muratore',{x:31.4,z:z+2.2,ry:.5,w:.62,small:1});basket(30.6,z+2.6);return;}
 for(const [a,b] of [[-26,-13.4],[1,9.4],[15,27.6],[33,39.3]])scafK(a,b,z+.7,WH);/* l'ultimo corso ora fa parte del kit */
 ladder2(-12.6,z+2.4,3.4,.1);ladder2(9.8,z+2.4,3.4,-.1);ladder2(28.2,z+2.4,3.4,0);
 hoist(5.2,z+.7,WH);hoist(21.3,z+.7,WH);
 const r=rng(55),P=[];for(const [cx,cz] of [[-20,-14.6],[4,-15],[19,-14.8],[36,-15]])for(let i=0;i<8;i++)P.push({x:cx+(r()-.5)*1.6,y:.13+Math.floor(i/4)*.26,z:cz+(r()-.5)*.8,w:.5+r()*.2,h:.25,d:.34,ry:r()*.4,tone:.72+r()*.14});blocks(P);
 for(const [cx,cz] of [[-20,-14.6],[4,-15],[19,-14.8],[36,-15]])addCol(cx-1,cx+1,cz-.6,cz+.6);
 for(const [cx,cz] of [[-16.4,-15.2],[8,-15.3],[25,-15.2]])prop('attrezzi_muratore',{x:cx+1,z:cz+.1,ry:cx*.7,w:.62,small:1});
 for(const [x,w] of [[-40,3.6],[-5.5,4]]){prop('impalcature',{x,z:-18.7,w,d:1.1});addCol(x-w/2,x+w/2,-19.3,-18.1);}
 for(const [cx,cz] of [[-16.4,-15.2],[8,-15.3],[25,-15.2]]){const tr=new THREE.Mesh(uvBox(1.2,.3,.7,1),mWood());tr.position.set(cx,.15,cz);tr.castShadow=true;world.add(tr);const mo=new THREE.Mesh(new THREE.BoxGeometry(1.08,.04,.58),mStd('malta',{color:'#cfc7b6',roughness:1}));mo.position.set(cx,.27,cz);world.add(mo);addCol(cx-.6,cx+.6,cz-.35,cz+.35);}}
/* ===== Vita in città =====
   Muratori al lavoro, portatori di ceste (Ne 4:10, 17), le figlie di Sallùm (Ne 3:12), asini e un gregge vicino alla Porta delle Pecore (Ne 3:1).
   Le figure e i loro percorsi sono una ricostruzione del gioco. */
let MASONS=[],ANIMALS=[];
function mason(x,z,face,c){const g=person({robe:c,sash:'#6a4a2a',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12',sleeves:0});g.position.set(x,0,z);g.rotation.y=face;
 const hm=new THREE.Group();const hd=new THREE.Mesh(GEO.hmh||(GEO.hmh=new THREE.CylinderGeometry(.018,.018,.34,6)),mWood());hd.position.y=-.17;hm.add(hd);
 const hh=new THREE.Mesh(GEO.hmk||(GEO.hmk=new THREE.BoxGeometry(.16,.07,.07)),mStd('ferro',{color:'#6d6a66',metalness:.8,roughness:.45}));hh.position.y=-.34;hm.add(hh);hm.position.y=-.6;hm.rotation.x=1.5;g.userData.arms[1].add(hm);
 const la=g.userData.arms[0];la.rotation.x=-1.0;la.rotation.z=-.35;g.userData.busy=[true,true];
 world.add(g);g.userData.col=addCol(x-.35,x+.35,z-.35,z+.35);MASONS.push({g,ph:Math.random(),sp:.75+Math.random()*.35});attachModel(g,['costruttore',1.72],'work');
 let nxt=1+Math.random()*2;ACTORS.push((tt,dt)=>{nxt-=dt||.016;if(nxt>0)return;nxt=1.3+Math.random()*1.4;if(g.position.distanceTo(cam.position)<28)puff(x+Math.sin(face)*.6,GY(x,z)+.2,z+Math.cos(face)*.6,6,.7);});}/* polvere dei colpi sulla pietra */
function carrier(path,c,opt={}){const o=Object.assign({robe:c,sash:'#6a4a2a',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12',basket:1},opt);const g=person(o);
 const bk=new THREE.Mesh(GEO.bask||(GEO.bask=new THREE.CylinderGeometry(.3,.22,.24,14,1,true)),mStd('vimini',{color:'#a07a44',roughness:.95,map:clothTex(),side:THREE.DoubleSide}));bk.position.y=2.0*(o.tall||1);g.add(bk);
 const fill=new THREE.Mesh(GEO.baskf||(GEO.baskf=new THREE.SphereGeometry(.27,10,6,0,Math.PI*2,0,Math.PI/2)),mPBR('ashlar','#e6dccb'));fill.scale.y=.45;fill.position.y=2.1*(o.tall||1);g.add(fill);
 for(const a of g.userData.arms){a.rotation.x=0;a.rotation.z=a.position.x<0?-2.75:2.75;}g.userData.armBase=g.userData.arms.map(a=>({x:a.rotation.x,z:a.rotation.z}));
 world.add(g);WALKERS.push({g,path,t:Math.random()*2.8,speed:opt.speed||.55,len:Math.hypot(path[2]-path[0],path[3]-path[1]),free:[]});attachModel(g,o.hat==='veil'?['portatrice',1.6]:['portatore',1.72],'walk');return g;}/* le figlie di Sallùm (Ne 3:12): modello della portatrice */
/* guardia armata ferma: dietro le mura nei punti bassi (Ne 4:13) o in cima alle mura di notte (Ne 4:22) */
/* leviti cantori sulle mura per l'inaugurazione (Ne 12:27, 31): compaiono con il finale */
function levites(){{const g=person({robe:'#3a4a6a',sash:'#6a4a2a',hat:'cloth',hatC:'#e8e0cc',beard:'#c8c4bc'});g.position.set(-17.4,5.02,-20);world.add(g);attachModel(g,['esdra',1.7],'idle');}/* Esdra davanti al coro (Ne 12:36) */for(const x of [-15.3,-13.4]){const g=person({robe:'#ece6d8',sash:'#3a4a7a',hat:'cloth',hatC:'#efe9dc',beard:'#2a1c12'});g.position.set(x,5.02,-20);world.add(g);attachModel(g,['sacerdote_tromba',1.72],'idle');}/* sacerdoti con le trombe (Ne 12:35, 41) */for(const [x,i] of [[-25.5,0],[-23.5,1],[-21.5,2],[-19.5,3]]){const g=person({robe:'#e9e2d0',sash:'#2e5a8a',hat:'cloth',hatC:'#f0ead8',beard:'#2a1c12'});g.position.set(x,5.02,-20);g.rotation.y=0;world.add(g);attachModel(g,['levita_cantore',1.72-i*.02],'idle');}}
/* armi appoggiate al muro accanto alle guardie: spade, lance e archi (Ne 4:13); scudi (Ne 4:16) */
function armsRest(x,z){const zw=-19.15,s=x>30?-1:1;x+=s*(Math.abs(x-12)<1?2.6:0);
 prop('lancia',{x:x+s*.9,z:zw+.12,h:2.3,rx:-.1,ry:.2});prop('lancia',{x:x+s*1.15,z:zw+.1,h:2.25,rx:-.09,ry:-.4});
 prop('scudo_rotondo',{x:x+s*1.6,z:zw+.22,h:.78,rx:-.22,small:1});prop('arco_faretra',{x:x+s*2.25,z:zw+.15,h:1.05,rx:-.12,ry:.1});
 prop('spada_fodero',{x:x+s*2.8,z:zw+.12,h:.82,rx:-.2,small:1});addCol(x+Math.min(s*.6,s*3.1),x+Math.max(s*.6,s*3.1),zw-.1,zw+.55);}
function wallGuard(x,y,z,face){const g=person({robe:'#5a5a3e',sash:'#3a2a1a',hat:'cloth',hatC:'#cfc2a4',beard:'#2a1c12',spear:1});g.position.set(x,y,z);g.rotation.y=face;world.add(g);if(y<.5)addCol(x-.35,x+.35,z-.35,z+.35);NPCS.push({g,x,z,name:'Guardia sulle mura',ph:Math.random()*6,turn:false,base:face});g.userData.gpose='scan';attachModel(g,['guardia_mura',1.76],'idle');return g;}
function donkey(x,z,face,load=true){const g=new THREE.Group(),C=mStd('asino',{color:'#7d736a',roughness:.95,map:clothTex()}),D=mStd('asinoScuro',{color:'#4a433d',roughness:.95});
 const body=new THREE.Mesh(GEO.dkb||(GEO.dkb=new THREE.CapsuleGeometry(.24,.62,6,12)),C);body.rotation.z=Math.PI/2;body.position.y=.72;g.add(body);
 const neck=new THREE.Mesh(GEO.dkn||(GEO.dkn=new THREE.CylinderGeometry(.1,.15,.45,10)),C);neck.position.set(.45,.95,0);neck.rotation.z=-.75;g.add(neck);
 const head=new THREE.Group();head.position.set(.64,1.1,0);g.add(head);const hm=new THREE.Mesh(GEO.dkh||(GEO.dkh=new THREE.CapsuleGeometry(.09,.26,4,10)),C);hm.rotation.z=Math.PI/2-.5;hm.position.set(.1,-.06,0);head.add(hm);
 const mz=new THREE.Mesh(GEO.dkm||(GEO.dkm=new THREE.SphereGeometry(.085,10,8)),mStd('muso',{color:'#cfc6ba',roughness:.9}));mz.position.set(.25,-.17,0);head.add(mz);
 for(const sz of [-1,1]){const e=new THREE.Mesh(GEO.dke||(GEO.dke=new THREE.ConeGeometry(.04,.26,6)),C);e.position.set(-.02,.17,sz*.06);e.rotation.x=sz*.3;head.add(e);}
 const legs=[];for(const [lx,lz] of [[.33,.13],[.33,-.13],[-.33,.13],[-.33,-.13]]){const l=new THREE.Group();l.position.set(lx,.52,lz);const m=new THREE.Mesh(GEO.dkl||(GEO.dkl=new THREE.CylinderGeometry(.065,.05,.52,8)),C);m.position.y=-.26;l.add(m);const h=new THREE.Mesh(GEO.dkf||(GEO.dkf=new THREE.CylinderGeometry(.052,.058,.06,8)),D);h.position.y=-.5;l.add(h);g.add(l);legs.push(l);}
 const mane=new THREE.Mesh(GEO.dkmn||(GEO.dkmn=new THREE.BoxGeometry(.05,.42,.04)),D);mane.position.set(.4,1.08,0);mane.rotation.z=-.75;g.add(mane);
 const tail=new THREE.Group();tail.position.set(-.55,.85,0);const tm=new THREE.Mesh(GEO.dkt||(GEO.dkt=new THREE.CylinderGeometry(.015,.025,.45,6)),D);tm.position.y=-.22;tail.add(tm);g.add(tail);
 if(load){const S=mStd('sacco',{color:'#b8a07a',roughness:1,map:clothTex()});for(const sz of [-1,1]){const sk=new THREE.Mesh(GEO.dks||(GEO.dks=new THREE.CapsuleGeometry(.14,.22,4,8)),S);sk.position.set(0,.78,sz*.3);g.add(sk);}const bl=new THREE.Mesh(GEO.dkbl||(GEO.dkbl=new THREE.BoxGeometry(.6,.04,.5)),mStd('coperta',{color:'#7a3a2a',roughness:.9,map:clothTex()}));bl.position.y=.96;g.add(bl);}
 g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});g.userData={head,tail,legs,body};g.position.set(x,0,z);g.rotation.y=face;world.add(g);
 /* modello fatto in Blender (tools/personaggi/asino.py); se non si carica resta la figura semplice. Come le altre bestie, guarda verso +x */
 const u=g.userData;charModel('asino_anim').then(src=>{if(!g.parent)return;const o=skClone(src),mx=new THREE.AnimationMixer(o),A={};for(const n of ['idle','walk']){const c=(src.userData.clips||[]).find(c=>c.name===n);A[n]=mx.clipAction(c);A[n].play();}
  for(const c of g.children)if(!(load&&c.geometry===GEO.dks))c.visible=false;/* restano i sacchi del carico */o.rotation.y=Math.PI/2;g.add(o);let w=0,it=Math.random()*4;u.don={ph:0,amt:0,o};
  ACTORS.push((tt,dt)=>{dt=Math.min(dt||.016,.1);w+=(u.don.amt-w)*Math.min(1,dt*7);u.don.amt=0;it+=dt;A.walk.setEffectiveWeight(w);A.idle.setEffectiveWeight(1-w);A.walk.time=(((u.don.ph/(Math.PI*2))%1)+1)%1*A.walk.getClip().duration;A.idle.time=it%A.idle.getClip().duration;mx.update(0);});}).catch(()=>{});
 return g;}
function sheep(x,z){const g=new THREE.Group(),W=mStd('lana',{color:'#ddd4c2',roughness:1,flatShading:true}),D=mStd('pecoraScura',{color:'#2c2622',roughness:.9});
 if(!GEO.shb){const gg=new THREE.IcosahedronGeometry(.32,3),p=gg.attributes.position,r=rng(77);for(let i=0;i<p.count;i++){const k=1+(r()-.5)*.16;p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k);}gg.computeVertexNormals();GEO.shb=gg;}
 const b=new THREE.Mesh(GEO.shb,W);b.scale.set(1.35,.95,1);b.position.y=.55;g.add(b);
 const head=new THREE.Group();head.position.set(.42,.62,0);g.add(head);const h=new THREE.Mesh(GEO.shh||(GEO.shh=new THREE.CapsuleGeometry(.07,.14,4,8)),D);h.rotation.z=Math.PI/2-.6;h.position.set(.05,-.04,0);head.add(h);
 const legs=[];for(const [lx,lz] of [[.22,.12],[.22,-.12],[-.22,.12],[-.22,-.12]]){const l=new THREE.Group();l.position.set(lx,.36,lz);const m=new THREE.Mesh(GEO.shl||(GEO.shl=new THREE.CylinderGeometry(.03,.025,.36,6)),D);m.position.y=-.18;l.add(m);g.add(l);legs.push(l);}
 g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});g.userData={head,legs,body:b};g.position.set(x,0,z);g.rotation.y=Math.random()*6.28;world.add(g);return g;}
function animalGait(g,ph,amt,t){const u=g.userData;if(u.don){u.don.ph=ph;u.don.amt=amt;return;}if(!u.legs)return;u.legs.forEach((l,i)=>{l.rotation.z=Math.sin(ph+(i===0||i===3?0:Math.PI))*.42*amt;});if(u.body)u.body.position.y=(u.body.userData.y0??(u.body.userData.y0=u.body.position.y))+Math.abs(Math.sin(ph))*.02*amt;}
function lifeD(){const lo=Q==='bassa';
 // muratori dove si sentono i colpi del cantiere
 [[-24,-15.6,Math.PI],[-12,-15.6,Math.PI],[2,-16.4,Math.PI],[18,-15,Math.PI],[35,-15,Math.PI]].forEach(([x,z,f],i)=>{if(!lo)smoke(x,.35,z+.5,9,.16,'#cdb894');mason(x,z,f,['#7a6448','#5e5a48','#8a6a50','#6a5a6a','#7a5a40'][i]);});
 carrier([-20,-6,-21,-14.6],'#6e5a44');carrier([6,-4,5,-15.2],'#5c6a58',{speed:.45});if(!lo)carrier([26,-2,25,-14.6],'#80664a',{speed:.5});
 // le figlie di Sallùm lavorano alle mura (Ne 3:12)
 const fem={beard:null,hat:'veil',hatC:'#cdb89a',mantle:'#7a5a6a',sash:'#9a6a3a'};
 carrier([-2,-5,-3.6,-14.8],'#8a5a5a',Object.assign({},fem,{speed:.5}));carrier([1.4,-4,0,-15],'#6a5a7a',Object.assign({},fem,{hatC:'#e0d4bc',speed:.45}));
 act(-1,-9,'Osserva le figlie di Sallùm',()=>say([N('Sallùm, capo di metà del distretto di Gerusalemme, ripara il suo tratto di mura insieme alle sue figlie.','Ne 3:12'),N('Chi porta i carichi lavora con una mano e con l\'altra tiene un\'arma.','Ne 4:17')]));
 // asini
 const d1=donkey(-6,6,0);ANIMALS.push({g:d1,ph:1});addCol(-6.7,-5.3,5.6,6.4);
 if(!lo){const d2=donkey(14,4,0);WALKERS.push({g:d2,path:[14,4,14,-10],t:1.2,speed:.5,len:14,animal:true});
  const h=person({robe:'#5a4a38',sash:'#6a4a2a',hat:'cloth',hatC:'#cbbd9c',beard:'#2a1c12'});h.userData.vary=1;h.userData.stride=1.1;world.add(h);WALKERS.push({g:h,path:[14.9,4.8,14.9,-9.2],t:1.2,speed:.5,len:14,free:[0,1]});attachModel(h,['uomo_di_giuda',1.7],'walk');}
 // il sommo sacerdote Eliasìb e i sacerdoti costruiscono la Porta delle Pecore (Ne 3:1), dalla parte del gregge
 {const e=person({robe:'#2a4a8a',sash:'#8a6a2a',hat:'cloth',hatC:'#efe9dc',beard:'#bdb8ae'});e.position.set(30.6,0,-12.8);e.rotation.y=Math.PI*.92;world.add(e);addCol(30.2,31,-13.2,-12.4);attachModel(e,['eliasib',1.74],'idle');
  for(const [x,z,r] of [[28.8,-15.5,Math.PI*.97],[32.4,-15.7,Math.PI*1.04]]){const p=person({robe:'#ece6d8',sash:'#3a4a7a',hat:'cloth',hatC:'#efe9dc',beard:'#2a1c12'});p.position.set(x,0,z);p.rotation.y=r;world.add(p);addCol(x-.35,x+.35,z-.35,z+.35);attachModel(p,['sacerdote',1.72],'idle');}
  act(30.6,-11.4,'Osserva i sacerdoti',()=>say([N('Il sommo sacerdote Eliasìb e i suoi fratelli sacerdoti costruiscono la Porta delle Pecore: la santificano e ne mettono a posto i battenti.','Ne 3:1'),N('Le vesti di Eliasìb sono quelle descritte per il sommo sacerdote: efod, pettorale con dodici pietre, mantello blu, turbante con la lamina d\'oro.','Esodo 28:4-39')]));}
 // un orefice e un profumiere riparano le mura (Ne 3:8)
 for(const [x,z,r,nh] of [[9.3,-15.4,1.05,'vasetto'],[10.9,-15.1,-1.0,'martello']]){const a=person({robe:'#8a7048',sash:'#6a4a2a',hat:'cloth',hatC:'#a89878',beard:'#2a1c12'});a.position.set(x,0,z);a.rotation.y=r;a.userData.hideHeld=[nh];world.add(a);addCol(x-.35,x+.35,z-.35,z+.35);attachModel(a,['artigiano',1.7],'idle');}
 act(10.1,-13.7,'Osserva gli orefici e i profumieri',()=>say([N('Alle mura lavora gente di ogni mestiere. Uzzièl, uno degli orefici, e Hananìa, uno dei profumieri, riparano il tratto fino al Muro Largo.','Ne 3:8')]));
 // i nobili di Tecoa stanno in disparte: non si sottomettono al lavoro (Ne 3:5)
 for(const [x,z,r] of [[-27.6,-9.4,.35],[-26.3,-8.7,-.25]]){const n=person({robe:'#3e5a48',sash:'#8a6a3a',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12'});n.position.set(x,0,z);n.rotation.y=r;world.add(n);addCol(x-.35,x+.35,z-.35,z+.35);attachModel(n,['nobile',1.74],'idle');}
 act(-27,-7.6,'Osserva i nobili di Tecoa',()=>say([N('Accanto a loro lavorano gli uomini di Tecoa. I loro nobili, invece, si rifiutano di mettersi al lavoro sotto chi lo dirige.','Ne 3:5')]));
 // gregge fuori dalla Porta delle Pecore (Ne 3:1)
 if(!lo){for(let i=0;i<9;i++){const x=30+(Math.random()-.5)*9,z=-30+(Math.random()-.5)*5;ANIMALS.push({g:sheep(x,z),ph:Math.random()*6,wander:true,cx:30,cz:-30,r:5,t:Math.random()*4,tx:x,tz:z,graze:true});}
  const sh=person({robe:'#6a5a3e',sash:'#5a3a22',hat:'cloth',hatC:'#bfae8a',beard:'#3a2a1a',spearL:1});sh.position.set(26,0,-28);sh.rotation.y=1.2;world.add(sh);sh.userData.vary=1;attachModel(sh,['hanani',1.72],'idle');/* il pastore con il bastone */}
 // fumo dai focolari delle case
 HOUSES.filter(h=>h.z>26&&h.z<60&&Math.abs(h.x)<30).slice(0,lo?0:4).forEach(h=>smoke(h.x,(h.y||0)+4.2,h.z,14,.18,'#8a847c'));}
function lifeE(){const lo=Q==='bassa';
 const d=donkey(-30,9,Math.PI/2);ANIMALS.push({g:d,ph:2});addCol(-30.7,-29.3,8.6,9.4);
 const fem={beard:null,hat:'veil',hatC:'#d8ccb0',mantle:'#6a5a4a',sash:'#8a6a3a'};
 if(!lo){carrier([-4,4,10,4],'#7a6050',Object.assign({},fem,{speed:.4}));carrier([0,10,0,-2],'#6a5a48',{speed:.45});}
 HOUSES.filter(h=>Math.hypot(h.x,h.z)<70).slice(0,lo?0:3).forEach(h=>smoke(h.x,(h.y||0)+4.2,h.z,14,.18,'#8a847c'));
 crowdE(lo);
 // davanti alla residenza: il grido del popolo e delle loro mogli (Ne 5:1-5)
 npc('Giudei poveri',-12.4,6.2,'#6a5a48',()=>say([N('Si leva un grande grido del popolo e delle loro mogli contro i loro fratelli giudei.','Ne 5:1'),N('Alcuni, per avere grano, hanno dato in pegno i loro campi, le vigne e le case; altri hanno preso denaro in prestito per pagare il tributo al re.','Ne 5:3-4'),N('Neemia si adira molto e chiede ai nobili di restituire campi, vigne, uliveti e case.','Ne 5:6, 11')]),{face:-Math.PI/2});addCol(-12.9,-11.9,5.1,7.3);
// i nobili e i governatori delegati che Neemia rimprovera (Ne 5:7), di fronte ai Giudei poveri
 for(const [x,z] of [[-14.3,5.0],[-14.5,7.4],[-15.1,6.2]]){const n=person({robe:'#4a3a5a',sash:'#8a6a3a',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12'});n.position.set(x,0,z);n.rotation.y=Math.PI/2;world.add(n);addCol(x-.35,x+.35,z-.35,z+.35);attachModel(n,['nobile',1.74],'idle');}
 for(const [x,z,f] of [[-6.6,14.4,1],[28,12.2,0],[-28.4,12.2,1],[-13.2,15.2,1],[-5,-22.5,0],[20,16.6,1],[-10,3,0]])SNDPTS.push({t:'talk',x,z,f});
 for(const [x,z] of [[-9.5,-10],[-10,2.6],[27,17.4]])SNDPTS.push({t:'kids',x,z});
 for(const [x,z] of [[-8.4,-24.5],[19.2,17.9]])SNDPTS.push({t:'work',x,z});sill(-16,9,2,'z',.5);sill(-24,-6,2,'x',.5);sill(-24,4,2,'x',.5);sill(0,12,2,'z',.5);
 pigeons([[-30,4.1,-16],[-24,4.1,-16],[-18,4.1,-16],[-31.9,4.1,-2],[6,4.1,8],[3,4.1,16],[20,1.75,-24],[28,1.75,-24],[-5,0,12.6],[-8,0,-21]],8);swallows(10,4,-10,10,22,12);hawk(70,34,-10,30);
 strayRest('cat',9.4,4,-2.6,1.6);strayRest('cat',-15.4,-17,1.2);strayWalk('cat',[-2,-16,-2,-6],.35);strayRest('dog',-3.6,17.6,3.6);strayWalk('dog',[14,-26.6,32,-26.6],.65);}
/* ===== La gente di Gerusalemme (Atto IV) =====
   Famiglie che rifiniscono il muro davanti alle proprie case (Ne 3:23, 28-30), bambini che portano l'acqua,
   donne alla macina a mano (De 24:6), venditori (in Ne 13:15-16 si vendono fichi, uva, vino e pesce a Gerusalemme).
   Persone, gesti e posizioni sono una ricostruzione del gioco. */
const FEM=c=>({robe:c,beard:null,hat:'veil',hatC:'#d8ccb0',mantle:'#6a5a4a',sash:'#8a6a3a'});
function stoneAt(x,y,z,w=.42,h=.26,d=.3){const m=new THREE.Mesh(GEO.blk||(GEO.blk=new THREE.BoxGeometry(1,1,1)),blockMat());m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=true;return m;}
/* tratto di muro in costruzione lungo x, alla profondità z: corsi pieni in basso, l'ultimo a metà */
function wipWall(x0,x1,z,seed,sd=1){const r=rng(seed),B=[];for(let k=0;k<4;k++){let x=x0+(k%2?.3:0);while(x<x1){const L=.5+r()*.4;if(k<3||x<x0+(x1-x0)*.55)B.push({x:x+L/2,y:k*.42+.21,z:z+(r()-.5)*.03,w:L-.035,h:.39,d:.9,ry:(r()-.5)*.02,tone:.62+r()*.16});x+=L;}}blocks(B);addCol(x0,x1,z-.45,z+.45);
 const pile=[];for(let i=0;i<9;i++)pile.push({x:x0-1.4+r()*1.1,y:.13+Math.floor(i/4)*.26,z:z+sd*(1.2+r()*1.2),w:.45+r()*.2,h:.25,d:.32,ry:r()*6.3,tone:.66+r()*.12});blocks(pile);addCol(x0-1.6,x0-.2,Math.min(z+sd,z+sd*2.6),Math.max(z+sd,z+sd*2.6));
 const tr=new THREE.Mesh(uvBox(1.2,.3,.7,1),mWood());tr.position.set(x1+.9,.15,z+sd*1.4);tr.castShadow=true;world.add(tr);const mo=new THREE.Mesh(new THREE.BoxGeometry(1.08,.04,.58),mStd('malta',{color:'#cfc7b6',roughness:1}));mo.position.set(x1+.9,.27,z+sd*1.4);world.add(mo);addCol(x1+.3,x1+1.5,z+sd*1.4-.35,z+sd*1.4+.35);
 return {pile:[x0-.85,z+sd*1.8],top:[x0+(x1-x0)*.45,z+sd*.75],trough:[x1+.9,z+sd*1.4]};}
/* bambino o ragazzo che fa la spola (WALKERS): con una giara sulla testa o una pietra tra le mani */
function kid(path,o,load='jar',speed=.5){const g=person(Object.assign({sash:'#6a4a2a',beard:null},o));g.scale.setScalar(.7);
 if(load==='jar'){const j=new THREE.Mesh(GEO.potjug||(GEO.potjug=new THREE.LatheGeometry(POTS.jug.map(p=>new THREE.Vector2(p[0],p[1])),20)),mStd('pot#b5784a',{color:'#b5784a',roughness:.82}));j.scale.setScalar(.75);j.position.y=1.78;j.rotation.z=.08;g.add(j);const a=g.userData.arms[1];a.rotation.x=0;a.rotation.z=2.75;}
 else{g.add(stoneAt(0,1.0,.36,.42,.24,.3));for(const a of g.userData.arms){a.rotation.x=-1.15;a.rotation.z=a.position.x<0?-.18:.18;}}
 g.userData.armBase=g.userData.arms.map(a=>({x:a.rotation.x,z:a.rotation.z}));world.add(g);WALKERS.push({g,path,t:Math.random()*2.8,speed,len:Math.hypot(path[2]-path[0],path[3]-path[1]),free:load==='jar'?[0]:[]});g.userData.stride=.8;attachModel(g,load==='stone'?['bambino_pietre',1.76]:o.hat==='veil'?['bambina',1.78]:['bambino_giara',1.74],'walk');/* i modelli dei bambini; stride = metri al secondo della clip, così i piedi non scivolano */return g;}
/* madre che impasta la malta con un bastone */
function stirrer(x,z,face,c){const g=person(FEM(c));g.position.set(x,0,z);g.rotation.y=face;const st=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,1.1,6),mWood());st.position.y=-.55;const ra=g.userData.arms[1];ra.add(st);world.add(g);addCol(x-.3,x+.3,z-.3,z+.3);const ph=Math.random()*6;
 ACTORS.push(tt=>{const s=Math.sin(tt*2.2+ph);ra.rotation.x=-.85+s*.25;ra.rotation.z=.25+Math.cos(tt*2.2+ph)*.18;g.userData.arms[0].rotation.x=-.7+s*.2;g.userData.body.rotation.x=.18+s*.05;});
 /* modello della donna (come le portatrici), senza cesta: il bastone nella mano destra gira nella malta */
 g.userData.hideHeld=['cesta'];g.userData.onGlb=root=>{let h=null;root.traverse(b=>{if(b.isBone&&b.name==='RightHand'&&!h)h=b;});if(!h)return;const piv=new THREE.Group(),sk=new THREE.Mesh(GEO.stir||(GEO.stir=new THREE.CylinderGeometry(.018,.022,1.15,6).translate(0,-.45,0)),mWood());sk.castShadow=true;piv.add(sk);
  const sc=1/h.getWorldScale(new THREE.Vector3()).x;piv.scale.setScalar(sc);h.add(piv);ACTORS.push(tt=>{const a=tt*2.2+ph;piv.rotation.set(-.35+Math.sin(a)*.25,0,.3+Math.cos(a)*.25);});};
 attachModel(g,['portatrice',1.6],'idle');}
/* donna alla macina a mano: spinge la pietra avanti e indietro sulla macina */
function quern(x,z,face,c){const G=new THREE.Group();G.position.set(x,0,z);G.rotation.y=face;world.add(G);
 const lo=new THREE.Mesh(new THREE.BoxGeometry(.5,.16,.95),mPBR('ashlar','#9a9286'));lo.position.set(0,.08,.75);lo.rotation.x=-.08;lo.castShadow=true;G.add(lo);
 const hs=new THREE.Mesh(new THREE.CapsuleGeometry(.07,.3,4,8),mPBR('ashlar','#8a8276'));hs.rotation.z=Math.PI/2;hs.position.set(0,.22,.6);G.add(hs);
 const fl=new THREE.Mesh(new THREE.CylinderGeometry(.16,.12,.08,14),mStd('farina',{color:'#efe8da',roughness:1}));fl.position.set(0,.04,1.32);G.add(fl);
 const bk=new THREE.Mesh(GEO.bask||(GEO.bask=new THREE.CylinderGeometry(.3,.22,.24,14,1,true)),mStd('vimini',{color:'#a07a44',roughness:.95,map:clothTex(),side:THREE.DoubleSide}));bk.scale.setScalar(.8);bk.position.set(.55,.1,.45);G.add(bk);const gr=new THREE.Mesh(GEO.baskf||(GEO.baskf=new THREE.SphereGeometry(.27,10,6,0,Math.PI*2,0,Math.PI/2)),mStd('grano',{color:'#c8a45c',roughness:1}));gr.scale.set(.75,.3,.75);gr.position.set(.55,.18,.45);G.add(gr);
 const w=person(Object.assign(FEM(c),{sit:1}));G.add(w);addCol(x-.7,x+.7,z-.7,z+.7);const ph=Math.random()*6,u=w.userData;let hands=null;const hp=new THREE.Vector3(),hq=new THREE.Vector3();
 w.userData.onGlb=root=>{const L=root.getObjectByName('LeftHand'),Rr=root.getObjectByName('RightHand');if(L&&Rr)hands=[L,Rr];};
 ACTORS.push(tt=>{if(hands){/* modello inginocchiato (clip «work» fatta in Blender): la pietra va dove sono le mani */hands[0].getWorldPosition(hp);hands[1].getWorldPosition(hq);hp.add(hq).multiplyScalar(.5);G.worldToLocal(hp);hs.position.set(hp.x,Math.max(.2,hp.y-.07),hp.z);return;}
  const s=Math.sin(tt*2.6+ph);hs.position.z=.62+s*.2;u.body.rotation.x=.42+s*.16;for(const a of u.arms){a.rotation.x=-1.25-s*.28;}});
 attachModel(w,['macinatrice',1.6],'work');}
/* bancarella con tenda al vento, ceste di frutta e pane, venditore seduto e un cliente che tratta */
function stall(x,z,face,seed){const r=rng(seed),G=new THREE.Group();G.position.set(x,0,z);G.rotation.y=face;world.add(G);const W=mWood();
 for(const [px,pz,h] of [[-1.3,-.9,2.1],[1.3,-.9,2.1],[-1.3,.9,2.4],[1.3,.9,2.4]]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,h,6),W);p.position.set(px,h/2,pz);p.castShadow=true;G.add(p);}
 const cl=['#b8462e','#d9cba4','#3e5f8a'][seed%3];const ag=new THREE.PlaneGeometry(2.9,2.1,16,6);ag.rotateX(-Math.PI/2+.16);
 const aw=new THREE.Mesh(ag,MX['awn'+cl]||(MX['awn'+cl]=clothMat(mStd('awn'+cl,{color:cl,roughness:.95,map:clothTex(),side:THREE.DoubleSide}),'awn'+cl,1e3,1,.05)));aw.position.set(0,2.28,0);aw.castShadow=true;G.add(aw);
 const tb=new THREE.Mesh(uvBox(2.4,.08,1.0,1),W);tb.position.set(0,.78,-.45);tb.castShadow=true;G.add(tb);for(const sx of [-1.1,1.1]){const l=new THREE.Mesh(uvBox(.08,.78,.9,1),W);l.position.set(sx,.39,-.45);G.add(l);}
 const goods=[['fichi','#5a3550',.05],['datteri','#7a3a1a',.045],['melagrane','#a8322a',.09],['pane','#c89a5a',0],['uva','#4a4060',.04]];
 for(let i=0;i<4;i++){const [k,c,rs]=goods[(seed+i)%5];const bx=-.85+i*.57;const b=new THREE.Mesh(GEO.bowlB||(GEO.bowlB=new THREE.CylinderGeometry(.24,.17,.14,14,1,true)),mStd('vimini',{color:'#a07a44',roughness:.95,map:clothTex(),side:THREE.DoubleSide}));b.position.set(bx,.89,-.45);G.add(b);
  if(k==='pane'){for(let j=0;j<3;j++){const p=new THREE.Mesh(GEO.loaf||(GEO.loaf=new THREE.CylinderGeometry(.13,.14,.05,14)),mStd('pane',{color:'#c89a5a',roughness:.85}));p.position.set(bx+(j-1)*.05,.92+j*.045,-.45+(j-1)*.04);p.rotation.z=(j-1)*.1;G.add(p);}}
  else{const IM=new THREE.InstancedMesh(GEO.fruit||(GEO.fruit=new THREE.SphereGeometry(1,8,6)),mStd('fr'+k,{color:c,roughness:.55}),14);const m=new THREE.Matrix4();for(let j=0;j<14;j++){const a=r()*6.3,d=r()*.17;m.compose(new THREE.Vector3(bx+Math.cos(a)*d,.92+r()*.05+(.17-d)*.3,-.45+Math.sin(a)*d),new THREE.Quaternion(),new THREE.Vector3(rs,rs*(k==='datteri'?1.5:1),rs));IM.setMatrixAt(j,m);}G.add(IM);}}
 const jar=new THREE.Mesh(GEO.potjar||(GEO.potjar=new THREE.LatheGeometry(POTS.jar.map(p=>new THREE.Vector2(p[0],p[1])),20)),mStd('pot#a8643a',{color:'#a8643a',roughness:.82}));jar.scale.setScalar(.8);jar.position.set(1.55,0,.3);jar.castShadow=true;G.add(jar);
 const v=person({robe:['#6a5a3a','#5a4a5a','#7a5a3a'][seed%3],sash:'#8a6a3a',hat:'cloth',hatC:'#d6c9a8',beard:'#3a2a1a'});v.position.set(-.4,0,.45);v.rotation.y=Math.PI;G.add(v);attachModel(v,['messaggero',1.7],'idle');/* il venditore, in piedi dietro il banco */
 const cu=person(seed%2?FEM('#7a5a48'):{robe:'#5e5a48',sash:'#6a4a2a',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12'});cu.position.set(.35,0,-1.55);G.add(cu);attachModel(cu,seed%2?['portatrice',1.6]:['costruttore',1.72],'idle');/* chi compra: la donna con la cesta per la spesa, o un operaio */
 const wp=new THREE.Vector3(x,0,z),c0=new THREE.Vector3(.35,0,-1.55).applyAxisAngle(new THREE.Vector3(0,1,0),face).add(wp);addCol(c0.x-.3,c0.x+.3,c0.z-.3,c0.z+.3);
 const a=Math.abs(Math.cos(face))*1.45+Math.abs(Math.sin(face))*1.0,b=Math.abs(Math.sin(face))*1.45+Math.abs(Math.cos(face))*1.0;addCol(x-a,x+a,z-b,z+b);const ph=r()*6;
 ACTORS.push(tt=>{const k=(tt*.25+ph)%2;const talkV=k<1,talkC=!talkV;const s=Math.sin(tt*5+ph);
  v.userData.arms[1].rotation.x=talkV?-.9+s*.35:-.4;v.userData.head.rotation&&(v.userData.head.rotation.y=Math.sin(tt*.7+ph)*.2);
  cu.userData.arms[1].rotation.x=talkC?-.8+s*.35:-.15;cu.userData.arms[1].rotation.z=talkC?.3:.1;cu.userData.body.rotation.x=Math.sin(tt*.9+ph)*.04;});}
/* pozzo di pietra con carrucola, secchio e corda */
function well(x,z){const g=new THREE.Group();g.position.set(x,0,z);world.add(g);const ring=new THREE.Mesh(new THREE.CylinderGeometry(.75,.8,.75,18,1,true),mPBR('stonehouse','#d8ccb6'));ring.position.y=.375;ring.material.side=THREE.DoubleSide;g.add(ring);
 const lip=new THREE.Mesh(new THREE.TorusGeometry(.76,.09,8,22),mPBR('ashlar','#e0d6c4'));lip.rotation.x=Math.PI/2;lip.position.y=.76;g.add(lip);const wat=new THREE.Mesh(new THREE.CircleGeometry(.72,18),mStd('acquaPozzo',{color:'#0e1a18',roughness:.1,metalness:.3}));wat.rotation.x=-Math.PI/2;wat.position.y=.15;g.add(wat);
 for(const sx of [-.85,.85]){const p=new THREE.Mesh(uvBox(.14,1.9,.14,1),mWood());p.position.set(sx,.95,0);g.add(p);}const bm=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.9,8),mWood());bm.rotation.z=Math.PI/2;bm.position.y=1.8;g.add(bm);
 const rp=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1.0,5),mStd('corda',{color:'#8a7450',roughness:1}));rp.position.set(0,1.3,0);g.add(rp);const bu=new THREE.Mesh(new THREE.CylinderGeometry(.13,.1,.2,10),mWood());bu.position.set(0,.75,0);g.add(bu);
 g.traverse(o=>{o.castShadow=true;});addCol(x-.95,x+.95,z-.95,z+.95);}
function crowdE(lo){
 const w1=wipWall(-12,-4,-25.4,71),w2=wipWall(15,23,18.8,72,-1);
 // prima famiglia: il padre posa le pietre, la madre impasta la malta, il figlio porta le pietre
 mason(-8.4,-24.5,Math.PI,'#6a5a48');stirrer(w1.trough[0]+.75,w1.trough[1]+.2,-Math.PI/2,'#7a5a4a');
 if(!lo)kid([w1.pile[0]+1.25,w1.pile[1]+.9,-9.6,-24.1],{robe:'#8a7a5a',hat:'cloth',hatC:'#d6c9a8'},'stone',.55);
 // seconda famiglia: padre, figlia con la malta, nonno che sbozza
 mason(19.2,17.9,0,'#5a4a3a');stirrer(w2.trough[0]+.75,w2.trough[1]-.2,-Math.PI/2,'#6a5a6a');
 if(!lo)kid([w2.pile[0]+1.25,w2.pile[1]-.9,17.4,17.5],{robe:'#7a6a50',hat:'cloth',hatC:'#d6c9a8'},'stone',.5);
 // bambini con le giare tra il pozzo e i cantieri
 well(-10,1.2);if(!lo){kid([-10,2.4,-8.6,-22.3],Object.assign(FEM('#8a6a5a'),{mantle:false}),'jar',.6);kid([-9.2,2.3,-4.4,-22.6],{robe:'#6a7a5a',hat:'cloth',hatC:'#e0d6c0'},'jar',.66);kid([29.2,17.3,24.6,17.4],Object.assign(FEM('#7a5a6a'),{mantle:false}),'jar',.55);}
 pot(30.6,17.6,'pithos',1);pot(31.3,16.9,'jar',.8,0,'#b5784a');
 // donne alla macina
 quern(-28.4,11.2,0,'#6a5a4a');quern(-13.2,16.4,Math.PI*.9,'#7a6a5a');
 // bancarelle
 stall(-6.8,16.2,0,1);stall(28,10.4,Math.PI*1.05,2);}

function worker(path,c,load=true,speed=1.1){const o={robe:c,sash:'#6a4a2a',hat:'cloth',hatC:'#d6c9a8',beard:'#2a1c12'};if(load)o.spearL=1;else o.sword=1;const g=person(o);if(load){const st=new THREE.Mesh(GEO.blk||(GEO.blk=uvBox(.78,.42,.46,1)),mPBR('ashlar','#fbf5ea'));st.scale.setScalar(.5);st.position.set(.12,1.9,0);st.rotation.z=-.06;g.add(st);const ra=g.userData.arms[1];ra.rotation.x=0;ra.rotation.z=3.0;}world.add(g);WALKERS.push({g,path,t:Math.random()*2.8,speed,len:Math.hypot(path[2]-path[0],path[3]-path[1]),free:load?[0]:[0,1]});attachModel(g,['costruttore',1.72],'walk');}/* operai con la pietra in mano e la spada al fianco (Ne 4:17-18): modello del costruttore */
/* Neemia in groppa: rotazioni delle ossa preparate in Blender (tools/personaggi/cavalca.py), da mescolare alle sue clip */
let RIDEC=null;const rideClip=()=>RIDEC||(RIDEC=fetch('assets/characters/neemia_cavalca.json').then(r=>{if(!r.ok)throw 0;return r.json();}).then(j=>{const t=Float32Array.from({length:j.n},(_,i)=>i/j.fps);
 return new THREE.AnimationClip('ride',-1,Object.entries(j.tracks).map(([n,v])=>new (/quaternion$/.test(n)?THREE.QuaternionKeyframeTrack:THREE.VectorKeyframeTrack)(n,t,v)));}));
/* Atto II: Neemia sull'unico animale e pochi uomini (Ne 2:12) seguono il giocatore passo per passo; quando si ferma gli si mettono accanto.
   Vicino alla Piscina del Re l'animale non passa più (Ne 2:14): Neemia smonta e prosegue a piedi. Nessuno blocca il cammino. */
function nightParty(){const T=[],M=[];let len=0,lx=P.x,lz=P.z,still=0;
 const reset=()=>{T.length=0;const bx=Math.sin(P.yaw),bz=Math.cos(P.yaw);let n=0;while(n<8&&!hit(P.x+bx*(n+1)*.6,P.z+bz*(n+1)*.6))n++;for(let i=n;i>=0;i--)T.push([P.x+bx*i*.6,P.z+bz*i*.6,(n-i)*.6]);len=n*.6;for(const m of M)if(!m.stop)m.s=Math.max(0,len-m.d);lx=P.x;lz=P.z;};
 const at=s=>{s=Math.max(0,Math.min(len,s));let i=T.length-1;while(i>0&&T[i-1][2]>=s)i--;const b=T[i],a=T[Math.max(0,i-1)],k=b[2]>a[2]?(s-a[2])/(b[2]-a[2]):0;return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];};
 const add=(cm,d,side,w,o)=>{const g=person(Object.assign({sash:'#5a4030',hat:'cloth',hatC:'#cfc2a4',beard:'#2a1c12'},o));g.userData.vary=cm[0]==='neemia_governatore'?0:1;g.userData.stride=1.25;world.add(g);const m={g,d,side,w,s:0};M.push(m);return m;};
 const dk={g:donkey(P.x,P.z,0,false),d:2.3,side:1,w:1.9,s:0,animal:true,ph:0};M.push(dk);
 const ne=add(['neemia_governatore'],2,1,1.6,{robe:'#2f5d9e'}),NC=['neemia_governatore',1.77],ug=ne.g.userData;
 if(Q!=='bassa'&&!S.f.e6){ne.ride=1;ug.rideW=1;ug.stride=.95;ne.g.visible=false;ug.onGlb=()=>{ne.g.visible=true;};rideClip().then(c=>{ug.rideClip=c;}).catch(()=>{ne.ride=0;ug.rideW=0;ug.stride=1.25;ne.g.visible=true;}).then(()=>attachModel(ne.g,NC,'walk'));}
 else attachModel(ne.g,NC,'walk');// qualità bassa: modelli senza scheletro, Neemia resta a piedi accanto all'animale
 attachModel(add(['uomo_di_giuda_2'],3.6,-1,1.6,{robe:'#5a4a38'}).g,['uomo_di_giuda_2',1.7],'walk');attachModel(add(['messaggero'],4.5,-1,2.2,{robe:'#4a4436'}).g,['messaggero',1.7],'walk');
 const rein=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,1,5).translate(0,.5,0),mStd('corda',{color:'#8a7450',roughness:1}));rein.visible=false;world.add(rein);const ra=new THREE.Vector3(),rb=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);let rh=null,rm2=null;
 reset();for(const m of M){const [x,z]=at(m.s);m.g.position.set(x,GY(x,z),z);}
 ACTORS.push((tt,dt)=>{dt=Math.min(dt||.016,.1);const mv=Math.hypot(P.x-lx,P.z-lz);if(mv>3)reset();else if(mv>.12){len+=mv;T.push([P.x,P.z,len]);lx=P.x;lz=P.z;still=0;}else still+=dt;
  const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw);
  for(const m of M){const q=m.g.position;let x=q.x,z=q.z;
   if(m===dk&&!m.stop&&(q.x>26||S.f.e6)){m.stop=true;if(ne.ride){ne.ride=0;ne.off=1;ne.s=m.s;ug.stride=1.25;const h=m.g.rotation.y+Math.PI/2,c=Math.cos(h),n=-Math.sin(h),k=hit(q.x+c*.95,q.z+n*.95)?-1:1;ne.p0=[q.x,q.z];ne.p1=[q.x+c*.95*k,q.z+n*.95*k];}
    act(q.x,q.z,'Osserva l\'animale',()=>say([N('Vicino alla Piscina del Re non c\'è abbastanza spazio perché passi l\'animale che Neemia cavalca.','Ne 2:14')]));}
   if(m===ne&&m.ride){q.copy(dk.g.position);m.g.rotation.y=dk.g.rotation.y+Math.PI/2;continue;}/* in groppa */
   if(m===ne&&m.off){m.off=Math.max(0,m.off-dt/1.3);const k=m.off,e=k*k*(3-2*k);ug.rideW=e;q.x=m.p1[0]+(m.p0[0]-m.p1[0])*e;q.z=m.p1[1]+(m.p0[1]-m.p1[1])*e;q.y=GY(q.x,q.z)+.16*Math.sin(Math.PI*k);continue;}/* smonta di lato */
   if(!m.stop){const goal=len-m.d;m.s+=Math.max(0,Math.min(goal-m.s,dt*(goal-m.s>3?6:3.4)));[x,z]=at(m.s);
    const fw=m.animal?3.3:2.6-m.d*.32,a=still>1.2;if(a&&m.alo===undefined){const k0=[P.x-fz*m.side*m.w+fx*fw,P.z+fx*m.side*m.w+fz*fw];m.alo=!hit(k0[0],k0[1])&&!hit((k0[0]+P.x)/2,(k0[1]+P.z)/2)?k0:null;}if(!a)m.alo=undefined;if(m.alo){x=m.alo[0];z=m.alo[1];}}
   const dx=x-q.x,dz=z-q.z,d=Math.hypot(dx,dz),st=Math.min(d,dt*(d>4?7:m.alo?1.5:3.6));if(d>.02){q.x+=dx/d*st;q.z+=dz/d*st;}q.y=GY(q.x,q.z);
   const go=st>dt*.25,off=m.animal?Math.PI/2:0,r=go?Math.atan2(dx,dz)-off:m.stop?m.g.rotation.y:(m.animal?P.yaw+Math.PI:Math.atan2(P.x+fx*3-q.x,P.z+fz*3-q.z))-off;let e=r-m.g.rotation.y;e=Math.atan2(Math.sin(e),Math.cos(e));m.g.rotation.y+=e*Math.min(1,dt*(m.animal?3:6));
   if(m.animal){m.ph+=st/.62*Math.PI*1.3;animalGait(m.g,m.ph,go?1:0,tt);}}
  /* la corda, dalla cavezza alla mano */
  const dn=dk.g.userData.don;if(ne.ride&&dn&&ug.glb&&ne.g.visible){rh=rh||ug.glb.getObjectByName('LeftHand');rm2=rm2||dn.o.getObjectByName('Testa');if(rh&&rm2){rm2.updateWorldMatrix(true,false);rh.updateWorldMatrix(true,false);ra.set(.07,.2,0).applyMatrix4(rm2.matrixWorld);rh.getWorldPosition(rb);rein.position.copy(ra);rb.sub(ra);rein.scale.set(1,rb.length(),1);rein.quaternion.setFromUnitVectors(UP,rb.normalize());rein.visible=true;}}else rein.visible=false;});}
function animWalkers(dt,tt){for(const a of ACTORS)a(tt,dt);for(const w of WALKERS){w.t+=dt*w.speed*(w.g.userData.pace||1)/w.len*.5;const c=w.t%2.8;let f,dir,moving=true;if(c<1){f=c;dir=1;}else if(c<1.4){f=1;dir=1;moving=false;}else if(c<2.4){f=1-(c-1.4);dir=-1;}else{f=0;dir=-1;moving=false;}
 const sm=f*f*(3-2*f),x=w.path[0]+(w.path[2]-w.path[0])*sm,z=w.path[1]+(w.path[3]-w.path[1])*sm,gy=GY(x,z);
 const hc=w.g.userData.held&&w.g.userData.held.cesta;if(hc){const u=w.g.userData,stop=c>=1&&c<1.4,s=(c-1)/.4;// presso le mura si china, posa la cesta perché i costruttori prendano le pietre (Ne 4:10), poi la solleva di nuovo sulla spalla
  u.gpose=stop&&((s>.1&&s<.42)||(s>.56&&s<.8))?'stoop':null;if(stop&&s>.12&&!w.dumped){w.dumped=true;basketDump(w.g);}else if(!stop)w.dumped=false;u.freeT=hc.down||(stop&&s>.1&&s<.72);
  if(stop&&s>.3&&s<.56&&!hc.down&&u.fw>.85)heldDrop(w.g,'cesta');else if(hc.down&&(!stop||s>=.68))heldTake(w.g,'cesta');}const step=Math.hypot(x-(w.px??x),z-(w.pz??z));w.px=x;w.pz=z;
 w.ph=(w.ph||0)+step/.62*Math.PI*(w.animal?1.3:1);const amt=Math.min(1,step/(dt*.35+1e-4));w.amt=(w.amt||0)+(amt-(w.amt||0))*.15;
 const bob=Math.abs(Math.sin(w.ph))*.035*w.amt;w.g.position.set(x,gy+(w.y0||0)+bob,z);
 if(moving)w.g.rotation.y=Math.atan2((w.path[2]-w.path[0])*dir,(w.path[3]-w.path[1])*dir)-(w.animal?Math.PI/2:0);/* le bestie guardano verso +x */
 if(w.animal)animalGait(w.g,w.ph,w.amt,tt);else{gait(w.g,w.ph,w.amt,w.free||[0,1]);const u=w.g.userData;if(u.body)u.body.rotation.x=moving?0:Math.min(.22,(u.body.rotation.x||0)+dt*.4);if(moving&&u.body)u.body.rotation.x*=.9;}}
 for(const m of MASONS){const k=(tt*m.sp+m.ph)%1,hit=k<.18?k/.18:1-(k-.18)/.82,a=m.g.userData.arms[1];a.rotation.x=-1.9+Math.pow(hit,2)*1.2;m.g.userData.body.rotation.x=.12+hit*.05;}
 for(const a of ANIMALS){const u=a.g.userData;if(u.head)u.head.rotation.x=a.graze?(.55+Math.sin(tt*.7+a.ph)*.35):Math.sin(tt*.6+a.ph)*.08;if(u.tail)u.tail.rotation.z=Math.sin(tt*2.3+a.ph)*.35;
  if(a.wander){a.t-=1/60;if(a.t<0){a.t=4+Math.random()*7;a.tx=a.cx+(Math.random()-.5)*a.r*2;a.tz=a.cz+(Math.random()-.5)*a.r;a.graze=Math.random()<.6;}
   const dx=a.tx-a.g.position.x,dz=a.tz-a.g.position.z,d=Math.hypot(dx,dz);if(d>.3&&!a.graze){const v=Math.min(d,.012);a.g.position.x+=dx/d*v;a.g.position.z+=dz/d*v;a.g.position.y=GY(a.g.position.x,a.g.position.z);a.g.rotation.y=Math.atan2(dx,dz)-Math.PI/2;a.ph2=(a.ph2||0)+.09;animalGait(a.g,a.ph2,1,tt);}else animalGait(a.g,a.ph2||0,0,tt);}}}
/* ===== Arredo delle zone esterne ===== */
function dressC(){const core=[-46,49,-12,33];
 terrain(2,0,'#b9ad98',heightCF,
  [[[-30,1],[-30,7],[-24,16],[-14,22],[0,27],[20,28]],[[9,1],[9,8],[6,16],[0,27]],[[25,1],[25,6],[22,10],[20,16]],[[-40,-5],[-30,-4.5],[0,-5],[30,-5]],[[20,28],[40,26],[60,30]],[[34,4],[39,3],[42,-4],[42,-16],[41.5,-28]]]);
 farLand(2,0,JERU_PEAKS);
 grounded(()=>{for(const [x,n,s] of [[-20.5,26,2.6],[-6.5,24,2.4],[20.5,26,2.6],[9,12,1.6],[25,12,1.6]])rubbleHeap(x,1.6,n,s,x*13+5);rubbleHeap(33,6,30,3.5,41);rubbleHeap(32,12,22,3,43);
  for(const [z,sd] of [[-6,1],[-11,2],[-24,3],[-31,4]])rubbleHeap(37.6,z,14,1.8,sd*19+7);// pietre rotolate giù dalle mura orientali
  burntBeams(9,1.6,4,3);burntBeams(25,1.8,3,4);burntBeams(-30,1.7,3,5);});
 /* rocce affioranti sui pendii fuori dalle mura e lungo il Chidron */
 const okR=o=>pathDist(o.x,o.z)>2.4&&rectDist(o.x,o.z,[-15,-9,9,15])>2&&rectDist(o.x,o.z,[24,34,10,19])>1.5&&rectDist(o.x,o.z,[-33,-27,-1,7])>2&&rectDist(o.x,o.z,[28,35,0,8])>1&&o.z>2.2;
 outcrops(scatter(26,61,[-44,34,4,30],null).filter(okR).concat(scatter(12,62,[37,40.5,-44,0],null).filter(o=>pathDist(o.x,o.z)>1.8)).concat(scatter(22,63,[48,90,-60,40],null).map(o=>Object.assign(o,{s:1+o.r*1.6}))).concat(scatter(18,64,[-60,90,34,80],null).map(o=>Object.assign(o,{s:1+o.r*1.4}))));
 townBlock(7,[-44,34,-70,-14],46,null);groundDetail([[-60,90,2,90,3],[-42,34,-11,-1,.6],[40,120,-60,60,2]],[24,32,12,17],71);
 olives(scatter(60,11,[-60,90,36,140],core).concat(scatter(40,12,[50,150,-80,80],core)).concat(scatter(16,13,[-44,30,6,30],[-46,32,-1,5]).filter(o=>rectDist(o.x,o.z,[-4,9,9,35])>1.5/* il sentiero dell'arrivo all'alba (scena d'apertura) */&&rectDist(o.x,o.z,[-15,-9,9,15])>2&&rectDist(o.x,o.z,[8,16,0,7])>2&&rectDist(o.x,o.z,[24,32,10,18])>1.5&&rectDist(o.x,o.z,[-33,-27,-1,7])>2)));
 // palme accanto alla Fonte e alla Piscina del Re, fichi tra gli ulivi, fiori secchi ai piedi delle mura
 const okC=o=>rectDist(o.x,o.z,[-4,9,9,35])>1.5&&rectDist(o.x,o.z,[-15,-9,9,15])>2&&rectDist(o.x,o.z,[8,16,0,7])>2&&rectDist(o.x,o.z,[13,15,0,30])>1.5&&rectDist(o.x,o.z,[24,34,8,31])>1.5&&rectDist(o.x,o.z,[-33,-27,-1,7])>2;
 palms([{x:-15.8,z:14.4},{x:-8.3,z:9.4},{x:22.8,z:19.4},{x:30.4,z:9.2}].map((o,i)=>Object.assign(o,{y:TH(o.x,o.z),r:i*.27%1,r2:.5,r3:i*.61%1})).concat(scatter(14,17,[-60,90,36,140],core)));
 figs(scatter(14,18,[-60,90,36,140],core).concat(scatter(6,19,[-44,30,8,30],[-46,32,-1,6]).filter(okC)));
 wallFlowers([[-42,-31,0],[-29,-23.1,0],[-17.9,-9.1,0],[-3.9,8,0],[10,18.9,0],[26,36,0]],29);dryFlowers(scatter(60,28,[-44,46,4,30],[-46,48,-1,3]).filter(okC));
 rocks(scatter(160,14,[-80,140,-40,160],core));shrubs(scatter(220,15,[-80,140,-40,160],core).concat(scatter(40,16,[-44,32,8,30],[-46,32,-1,6])));
 // foschia nelle valli (Hinnom a sud, Chidron a est) e un velo basso fuori dalle mura
 for(let x=-60;x<=100;x+=20)mist(x,54,26,22,Math.max(TH(x,54)+1.2,-3.3),.3,'#76849f',.05);
 for(let z=-50;z<=40;z+=20)mist(64,z,20,26,Math.max(TH(64,z)+1.2,-3.3),.3,'#76849f',.05);
 for(let x=-36;x<=36;x+=24)mist(x,17,26,22,Math.max(TH(x,12),TH(x,22))+.2,.13,'#7d8aa6',.08,2);}
function dressD(){const core=[-46,46,-24,32];
 terrain(0,0,'#ffffff',heightDF, /* lo stesso rilievo su cui poggiano mura, case, fuochi e persone */
  [[[-30,-21],[-30,-27],[-34,-45],[-38,-80],[-46,-130]],[[30,-21],[30,-28],[36,-50],[46,-90]],[[-30,-19],[-24,-10],[-10,-4],[10,-4],[24,-10],[30,-19]],[[0,-4],[0,12],[2,30],[0,40]]]);
 farLand(0,0,JERU_PEAKS);
 grounded(()=>{for(const tx of [-8,12])for(const [dx,dz] of [[-1.2,-1.2],[0,-1.2],[1.2,-1.2],[-1.2,1.2],[0,1.2],[1.2,1.2],[-1.2,0],[1.2,0]])boxM(tx+dx,7.25,-20+dz,.6,.5,.6,mPBR('ashlar','#f2eadc'),false,1);
 });townBlock(21,[-50,50,34,90],40,null);townBlock(22,[-90,-50,-10,60],18,null);groundDetail([[-110,160,-150,-26,4],[-44,44,-18,32,.5],[50,160,-60,60,1.5]],[-40,40,-19,30],72);
 grounded(lifeD);
 olives(scatter(70,31,[-110,110,-140,-36],null).concat(scatter(40,32,[52,160,-90,40],null)));palms(scatter(10,35,[-110,110,-140,-40],null));figs(scatter(16,36,[-110,110,-140,-36],null).concat(scatter(8,37,[52,160,-90,40],null)));
 wallFlowers([[-42,-31.6,-20],[-28.3,-9.5,-20],[-1.5,10.5,-20],[13.5,29,-20],[31,42,-20]],39);rocks(scatter(150,33,[-110,160,-140,-26],null));shrubs(scatter(240,34,[-110,160,-150,-25],null));
 // cantiere
 grounded(()=>{
 stoneStack(-12.5,-15.5,4,3,2,1);stoneStack(17,-15.4,5,3,2,2);stoneStack(34,-15,3,2,2,3);stoneStack(-26,-14.5,3,2,2,4);
 for(const [x,z] of [[-10.6,-16.4],[-9.9,-16.2],[19.5,-16.3],[22.4,-16],[36,-16.2]])basket(x,z);
 const tr=new THREE.Mesh(uvBox(1.6,.4,.8,1),mPBR('wood','#c8b8a0'));tr.position.set(-7.8,.2,-14.6);tr.castShadow=true;world.add(tr);const mo=new THREE.Mesh(new THREE.BoxGeometry(1.45,.05,.65),mStd('mortar',{color:'#cfc6b4',roughness:.95}));mo.position.set(-7.8,.38,-14.6);world.add(mo);
 tent(-18,18,0,'#d8c8a2');tent(-6,20,0.2,'#cdb894');tent(8,19,-.15,'#d9cdb0');tent(20,20,.1,'#c9b796');
 rubbleHeap(-4,-17.8,18,1.6,61);
 if(!S.f.act4){worker([-12.2,-13.9,-17.5,-17.2],'#8a6a48',true,.7);worker([18.2,-14,18.8,-17.3],'#6b5a3e',true,.5);worker([34.6,-13.7,35.6,-17.3],'#7a6a50',true,.5);worker([-24.6,-13.2,-20.4,-17.2],'#5e5578',true,.6);worker([-8.6,-13.4,-3.4,-16.4],'#8f7a5a',false,.6);}});}
function dressE(){const core=[-36,44,-30,22];
 terrain(4,-4,'#fbf3e4',(x,z)=>{const m=sstep(0,12,rectDist(x,z,core));return m*(-12*gauss(x,74,12)+hill(x,z,150,-20,60,46)+sstep(-30,-80,z)*5+wob(x,z)*1.3);},
  [[[34,-11],[44,-11],[60,-14],[90,-20],[130,-30]],[[-16,9],[-6,9],[2,6]],[[2,-11],[-12,-11],[-16,-11]]]);
 farLand(4,-4,JERU_PEAKS);
 floorM(2,-24,34,4);floorM(-32,-16,-16,14,0,'dirtfloor');
 townBlock(51,[-90,-38,-60,60],26,null);townBlock(52,[-36,44,24,70],22,null);townBlock(53,[-36,40,-80,-32],20,null);
 lifeE();
 olives(scatter(50,61,[50,170,-100,90],null));palms(scatter(8,64,[50,170,-100,90],null));figs(scatter(12,65,[50,170,-100,90],null));dryFlowers(scatter(40,66,[-36,44,-30,22],[-34,42,-28,20]).filter(o=>rectDist(o.x,o.z,[-34,36,-26,18])>1.5));rocks(scatter(80,62,[50,170,-100,90],null));groundDetail([[46,170,-100,90,3],[-36,44,-30,22,.4]],[-34,40,-28,20],73);shrubs(scatter(70,63,[-36,44,-30,22],[-34,42,-28,20]).filter(o=>rectDist(o.x,o.z,[-34,36,-26,18])>1.5));}

/* ===== Zona A · fortezza di Susa ===== */
function zoneA(){sky('#e6d1a6','interior',true);ground(0,0,70,50,'#b89a6c','dryearth');
 const PL=mPlaster(),ST=mStone(),WD=mWood();const H1=5,H2=9;
 for(const [a,b,c,d] of [[-20,-12,-6,0],[-20,0,-6,12],[-6,-12,10,12],[10,-12,20,0],[10,0,20,12]])floorM(a,b,c,d);
 // mura perimetrali
 wallM(-20.25,-12,-6,-12,H1,PL);wallM(-6,-12,10,-12,H2,PL);wallM(10,-12,20.25,-12,H1,PL);
 wallM(-20.25,12,-6,12,H1,PL);wallM(-6,12,10,12,H1,PL);wallM(10,12,20.25,12,H1,PL);
 wallM(-20,-12,-20,-6.6,H1,PL);wallM(-20,-5.4,-20,12,H1,PL);wallM(-20,-6.6,-20,-5.4,3.2,PL);wallM(-20,-6.6,-20,-5.4,.7,PL,4.3);wallM(20,-12,20,-3.6,H1,PL);wallM(20,-2.4,20,4,H1,PL);wallM(20,-3.6,20,-2.4,2.6,PL);wallM(20,-3.6,20,-2.4,H1-3.8,PL,3.8);wallM(20,6,20,12,H1,PL);wallM(20,4,24,4,H1,PL);wallM(20,6,24,6,H1,PL);bound(24,4,24,6);
 // parete sala ovest (x=-6) con porta verso la cantina
 wallM(-6,-12,-6,4,H2,PL);wallM(-6,6,-6,12,H2,PL);wallM(-6,4,-6,6,H2-3,PL,3);
 // scriptorium | cantina
 wallM(-20,0,-9,0,H1,PL);wallM(-7,0,-6,0,H1,PL);wallM(-9,0,-7,0,H1-3,PL,3);
 // parete est della sala (x=10): parte bassa con porta, parte alta con finestre
 wallM(10,-12,10,-8,H1,PL);wallM(10,-6,10,12,H1,PL);wallM(10,-8,10,-6,H1-3,PL,3);
 wallM(10,-12,10,12,2.2,PL,H1);wallM(10,-12,10,12,.8,PL,8.2);const WZ=[-9,-4,1,6];let zz=-12;for(const w of WZ){wallM(10,zz,10,w-.6,1,PL,7.2);zz=w+.6;}wallM(10,zz,10,12,1,PL,7.2);
 // parete sud della sala sopra i 5 m con finestre
 wallM(-6,12,10,12,2.2,PL,H1);wallM(-6,12,10,12,.8,PL,8.2);const WX=[-3,2,7];let xx=-6;for(const w of WX){wallM(xx,12,w-.6,12,1,PL,7.2);xx=w+.6;}wallM(xx,12,10,12,1,PL,7.2);
 // cancelleria | cortile
 wallM(10,0,16,0,H1,PL);wallM(18,0,20,0,H1,PL);wallM(16,0,18,0,H1-3,PL,3);
 // soffitti
 // soffitti a cassettoni di cedro (ricostruzione del gioco)
 coffers(-20,-12,-6,0,H1,1.45);coffers(-20,0,-6,12,H1,1.45);coffers(10,-12,20,0,H1,1.45);
 coffers(-6.2,-12.2,10.2,12.2,H2,2.05);for(const x of [-3,7])boxM(x,H2-.62,0,.6,.6,24.4,mCedar(),false,2);
 Z.d1=S.f.e1?null:boxM(-8,1.5,0,2,3,.2,WD);Z.d2=S.f.e2?null:boxM(10,1.5,-7,.2,3,2,WD);
 // fregi della sala
 frieze(2,-11.73,16,0);frieze(-5.73,-4,16,Math.PI/2);frieze(-5.73,9,6,Math.PI/2);frieze(9.73,-10,4,-Math.PI/2);frieze(9.73,3,18,-Math.PI/2);frieze(2,11.73,16,Math.PI);
 // colonne persiane
 const colG=columnGeo(),colH=colHeight();for(const x of [-3,7])for(const z of [-6,-1,4,9]){const cm=[];for(const [geo,mat] of colG){const m=new THREE.Mesh(geo,mat);m.position.set(x,0,z);m.castShadow=m.receiveShadow=true;world.add(m);cm.push(m);}prop('colonna_persiana',{x,z,h:colH,w:1.3,d:1.3,hide:cm});addCol(x-.5,x+.5,z-.5,z+.5);}
 // podio, trono, baldacchino
 const DS=mStone();boxM(2,.15,-10.1,9,.3,3.8,DS,false,2);boxM(2,.45,-10.35,8.2,.3,3.3,DS,false,2);boxM(2,.75,-10.6,7.4,.3,2.8,DS,false,2);addCol(-2.5,6.5,-12,-8.2);
 throne(2,.9,-11.1);
 const cm=new THREE.Mesh(new THREE.PlaneGeometry(2.6,19.6),mStd('carpet',{map:carpetTex(),roughness:.95}));const cuv=cm.geometry.attributes.uv;for(let i=0;i<cuv.count;i++)cuv.setY(i,cuv.getY(i)*19.6/2.6/4*1);cm.rotation.x=-Math.PI/2;cm.position.set(2,.012,1.6);cm.receiveShadow=true;world.add(cm);
 brazier(-1.4,-7.6);brazier(5.4,-7.6);brazier(-4.6,10.2);brazier(8.6,10.2);
 boxM(-.6,1.25,-10.2,.9,.06,.6,mGold(),false);for(const [x,s] of [[-.8,1],[-.45,.7]]){const cup=new THREE.Mesh(GEO.cup||(GEO.cup=new THREE.LatheGeometry([[0,0],[.06,0],[.02,.02],[.02,.1],[.09,.14],[.1,.2],[0,.2]].map(p=>new THREE.Vector2(p[0],p[1])),20)),mGold());cup.scale.setScalar(s);cup.position.set(x,1.28,-10.2);cup.castShadow=true;world.add(cup);}
 for(const z of [-.6,.6])boxM(-.6,.82+.0,-10.2+z*.45,.06,.8,.06,mGold(),false);
 // personaggi della sala
 npc('Re Artasèrse',2,-9.7,'#5a1e4a',king,{y:.9,face:0});npc('Regina',4.1,-9.7,'#7a3a5a',()=>say([N('Accanto al re siede la regina.','Ne 2:6')]),{y:.9,face:0});
 for(const [x,z,f] of [[-1.6,-9.2,.3],[5.6,-9.2,-.3],[-4.9,-3,Math.PI/2],[-4.9,2,Math.PI/2],[8.9,-3,-Math.PI/2],[8.9,2,-Math.PI/2]])npc('Guardia',x,z,'#5f6a3e',null,{face:f,y:z<-8?.9:0});
 // finestre: raggi di sole e pulviscolo
 // la luce del sole entra dalle finestre alte (da sud-est) e disegna chiazze sul pavimento
 const LD=new THREE.Vector3(.45,-.75,-.48).normalize();RAYSRC=LD.clone().negate();const inHall=c=>c[0]>-5.6&&c[0]<9.6&&c[2]>-11.6&&c[2]<11.6;const PC=[];
 for(const w of WX){const C=sunPatch([[w-.6,7.2,12],[w+.6,7.2,12],[w+.6,8.2,12],[w-.6,8.2,12]],LD,1.7);if(inHall(C)){PC.push(C);shaftDir(w,7.7,12,LD,10.6,'aperta',{S:1.15});}}
 if(Q!=='bassa')for(const grp of [PC.filter(c=>c[2]<4),PC.filter(c=>c[2]>=4)])if(grp.length){const c=grp.reduce((a,p)=>[a[0]+p[0]/grp.length,0,a[2]+p[2]/grp.length],[0,0,0]);const l=new THREE.PointLight(0xffd2a0,14,11,2);l.position.set(c[0],1.2,c[2]);world.add(l);}
 dust(-6,10,-12,12,8,420);
 // tessuti bianchi e azzurri sopra i fregi (Est 1:6), lampade su candelabri, vasellame
 for(const z of [-8,-2,4,10])tapestry(-5.72,6.25,z,1.5,2.3,Math.PI/2,0);for(const z of [-10.5,3.5])tapestry(9.72,6.25,z,1.5,2.3,-Math.PI/2,1);
 tapestry(2,6.6,-11.72,6,2.6,0,2);for(const x of [-3.6,7.6])tapestry(x,6.4,-11.72,1.6,2.2,0,1);
 lampstand(-5.3,6.6,5);lampstand(9.3,6.6,5);lampstand(-5.3,-8.8);lampstand(9.3,-9.4);
 pot(-5.35,-11.35,'pithos',.9);pot(-4.6,-11.45,'jar',.75,0,'#b5784a');pot(9.3,-11.35,'pithos',.9,0,'#9a5a34');pot(8.6,-11.5,'jug',1,0,'#b5784a');
 scriptorium();
 sill(-6,5,2,'z',.55);sill(-8,0,2,'x',.55);sill(10,-7,2,'z',.55);sill(17,0,2,'x',.55);sill(20,5,2,'z',.55);
 rug(-12.9,-7.7,3.4,4.8,Math.PI/2,0);tapestry(-14.6,2.3,-.28,2.4,3,Math.PI,0);tapestry(-19.72,3.4,-1.6,1.4,1.9,Math.PI/2,2);
 oilLamp(-16.3,.9,-3.25,0,3);pot(-19.3,-.55,'pithos',.85);pot(-18.55,-.45,'jar',.7,0,'#b5784a');pot(-19.35,-1.25,'bowl',1.2,0,'#9a5a34');
 // cantina: lucerne e vasellame
 for(const [x,z] of [[-19.4,1.2],[-6.6,11.4]])pot(x,z,'pithos',1);pot(-18.7,.6,'jug',1);pot(-7.3,11.5,'jar',.8,0,'#b5784a');
 // cancelleria: tappeto, tessuto, lucerna, vasellame e la luce della finestra est
 rug(15,-6,3.6,4.8,Math.PI/2,1);tapestry(13,2.5,-11.72,2.2,2.8,0,1);tapestry(10.28,2.5,-3.2,1.6,2.4,Math.PI/2,0);
 oilLamp(16.1,.9,-6.35,0,3);pot(10.65,-11.35,'pithos',.85);pot(19.35,-11.35,'jar',.85,0,'#b5784a');pot(19.4,-.7,'jug',1);pot(18.8,-.6,'bowl',1.1,0,'#9a5a34');
 {const WW=mOld();for(let k=-2;k<=2;k++)boxM(20,3.2,-3+k*.22,.06,1.2,.03,WW,false,1);for(let k=-2;k<=2;k++)boxM(20,3.2+k*.22,-3,.06,.03,1.2,WW,false,1);boxM(19.8,2.58,-3,.4,.06,1.3,mStone(),false,1);
  // di pomeriggio il sole è dall'altra parte: dalla finestra est entra solo la luce fredda del cielo
  const sp=new THREE.SpotLight(0xcfe0ff,90,10,.55,1,2);sp.position.set(21.2,3.4,-3);sp.target.position.set(16,0,-3.6);world.add(sp,sp.target);shaftDir(20,3.2,-3,new THREE.Vector3(-5.2,-3.4,-.6).normalize(),6.5,'grata',{col:0xcfe0ff,I:.45,S:1.2});dust(12,19.6,-9,-1,3.6,140);}
 wallLamp(-19.7,2.4,6,Math.PI/2);wallLamp(-13,2.4,11.7,Math.PI);wallLamp(15,2.4,-11.7,0);wallLamp(19.7,2.4,-6,-Math.PI/2);
 npc('Neemia',-12,-8,'#2c4a78',()=>talkH('h0',[T('Neemia','Ne 1:2 (seconda parte)','Neemia chiede notizie dei giudei rimasti e di Gerusalemme')]),{face:Math.PI});
 npc('Hanàni',-9,-5,'#6b7a44',()=>talkH('h1',[T('Hanàni','Ne 1:3 (prima parte; versetto diviso tra tre personaggi)','chi è rimasto nella provincia è in grande difficoltà')]));
 npc('Uomo di Giuda',-11,-2.6,'#8a6a48',()=>talkH('h2',[T('Primo uomo di Giuda','Ne 1:3 (parte centrale)','le mura di Gerusalemme sono diroccate')]));
 npc('Altro uomo di Giuda',-14.5,-2.4,'#5e5578',()=>talkH('h3',[T('Secondo uomo di Giuda','Ne 1:3 (ultima parte)','le porte sono state date alle fiamme')]));
 // cantina
 boxM(-17,.45,3,2,.9,1.2,WD,true,2);const scroll=new THREE.Mesh(new THREE.PlaneGeometry(.8,.5),mStd('papyrus2',{color:'#e2d1a8',roughness:.85,side:THREE.DoubleSide}));scroll.rotation.x=-Math.PI/2;scroll.position.set(-17,.91,3);world.add(scroll);act(-17,3,'Leggi il registro di cantina',registro);
 const AN=[['mel','Anfora del melograno','#a33a2a',-18.5],['spi','Anfora della spiga','#b02020',-16],['gr1','Anfora del grappolo','#5a3a1e',-13.5],['gr2','Anfora del grappolo','#b02020',-11],['bro','Anfora della brocca',null,-8.5]];
 for(const [id,n,seal,x] of AN){amphora(x,9,seal,1.05);label(n,x,1.9,9,.6);act(x,9,'Esamina: '+n,()=>anfora(id,n));}
 for(let i=0;i<7;i++)amphora(-19.3+i*.55,11.4,null,.8);
 // cancelleria
 boxM(15,.45,-6,3,.9,1.4,WD,true,2);for(let k=0;k<4;k++){const sc=new THREE.Mesh(GEO.scr,mStd('papyrus',{}));sc.rotation.z=Math.PI/2;sc.position.set(14+k*.6,.96,-6.3+k%2*.4);world.add(sc);}act(15,-6,'Leggi le bozze delle lettere',bozze);
 // cortile regale e porta del re
 royalCourt(colG);swallows(15,6.5,6,6,4,4);pigeons([[11,5.45,.1],[13.5,5.45,.1],[17,5.45,.1],[19,5.45,12],[12,0,9],[14.5,0,10.2],[17.5,0,8.6]],6);
 npc('Scorta',14,8,'#6a5a38',null,{face:-Math.PI/2});npc('Scorta',16,9,'#6a5a38',null,{face:-Math.PI/2});
 label('Scriptorium',-13,3.5,-11.4);label('Cantina reale',-13,3.5,11.4);label('Sala del banchetto',2,3.2,11.4);label('Cancelleria',15,3.5,-11.4);label('Cortile e porta',15,3.5,11.4);label('Uscita verso Gerusalemme',21,3.2,5,.8);
 triggers.push({test:(x,z)=>x>20.6,fn:done=>{if(S.f.e3){endAct1();}else{toast('Non puoi partire senza le lettere del re.');P.x=19.5;done();}}});
 place(-13,-9,Math.PI);setObj(!S.f.e1?'o1':!S.f.coppa?'o2':!S.f.e2?'o2b':!S.f.e3?'o3':'o3b');}
/* ===== Cortile regale e porta del re (Susa) =====
   Basato su Est 1:5-6 (tende bianche e azzurre, corde di lino fine e di porpora, anelli d'argento, colonne di marmo,
   pavimento di porfido, marmo, madreperla e marmo nero) e su Perspicacia, «Susa» (mattoni smaltati, capitelli, cedro, oro).
   Disposizione, proporzioni e fregi sono una ricostruzione del gioco. */
function mosaicTex(){if(TX.mosaic)return TX.mosaic;const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');
 const C={por:'#7a2e2a',mar:'#e9e3d6',mad:'#d9dfe0',ner:'#26221f',sab:'#c9b79a'};const n=16,s=1024/n;
 g.fillStyle=C.mar;g.fillRect(0,0,1024,1024);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=i*s,y=j*s,k=(i+j)%2;g.fillStyle=k?C.mar:C.sab;g.fillRect(x,y,s,s);
  g.fillStyle=(i%4===0||j%4===0)?C.ner:(k?C.por:C.mad);g.beginPath();g.moveTo(x+s/2,y+6);g.lineTo(x+s-6,y+s/2);g.lineTo(x+s/2,y+s-6);g.lineTo(x+6,y+s/2);g.closePath();g.fill();
  g.fillStyle=(i+j)%3?C.mad:C.por;g.beginPath();g.arc(x+s/2,y+s/2,s*.12,0,7);g.fill();}
 g.strokeStyle='rgba(40,30,20,.35)';g.lineWidth=2;for(let i=0;i<=n;i++){g.beginPath();g.moveTo(i*s,0);g.lineTo(i*s,1024);g.stroke();g.beginPath();g.moveTo(0,i*s);g.lineTo(1024,i*s);g.stroke();}
 const id=g.getImageData(0,0,1024,1024),d=id.data;for(let i=0;i<d.length;i+=4){const v=(Math.random()-.5)*14;d[i]+=v;d[i+1]+=v;d[i+2]+=v;}g.putImageData(id,0,0);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return TX.mosaic=t;}
function stepMerlons(x0,z0,x1,z1,y,step=.9){const parts=[];const L=Math.hypot(x1-x0,z1-z0),n=Math.floor(L/step),ux=(x1-x0)/L,uz=(z1-z0)/L,rot=Math.atan2(-uz,ux);
 for(let i=0;i<n;i++){const t=(i+.5)*L/n,cx=x0+ux*t,cz=z0+uz*t;[[.56,.22],[.4,.22],[.24,.22]].forEach(([w,h],k)=>{const b=new THREE.BoxGeometry(w,h,.5);b.translate(0,y+h/2+k*.22,0);b.rotateY(rot);b.translate(cx,0,cz);parts.push(b);});}
 const m=new THREE.Mesh(mergeGeometries(parts),mPlaster());m.castShadow=m.receiveShadow=true;world.add(m);}
function hanging(x0,x1,z,yTop,sag,color){/* tenda simulata in Blender (2,3 m, con la sua curva): qui la si adatta alla larghezza tra le colonne */
 const gT=new THREE.Group();gT.position.set((x0+x1)/2,yTop,z);gT.scale.set((x1-x0)/2.3,1,1);world.add(gT);
 clothMesh('tenda',MX['hangS'+color]||(MX['hangS'+color]=mStd('hangS'+color,{color,roughness:.95,side:THREE.DoubleSide,map:clothTex()})),gT,x0*.9+z*.37,1);
 const cord=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,x1-x0,6),mStd('cordaPorpora',{color:'#5a1f63',roughness:.8}));cord.rotation.z=Math.PI/2;cord.position.set((x0+x1)/2,yTop+.02,z);world.add(cord);}
function courtNote(){const fv=firstVerse('Est 1:5');
 openPanel(`<p class="who">Nota sul cortile</p><h2>Il cortile del palazzo di Susa</h2>
  <p>Lo stile di questo cortile segue la descrizione di Est 1:5-6, che parla del cortile del giardino del palazzo del re a Susa, la stessa fortezza in cui Neemia serviva il re Artasèrse (Ne 1:1).</p>
  <ul class="passi"><li><b>Tende</b> · di lino bianco e di stoffa azzurra.</li><li><b>Corde</b> · di lino fine e di porpora, legate ad anelli d'argento.</li><li><b>Colonne</b> · di marmo.</li><li><b>Pavimento</b> · a mosaico di porfido, marmo, madreperla e marmo nero.</li></ul>
  <p><a class="jw" href="${fv.url}" target="_blank" rel="noopener">Leggi Ester 1:5-6 su jw.org</a></p>
  <p class="small">I mattoni smaltati con leoni e arcieri, i capitelli e il cedro della porta ricordano lo splendore del palazzo descritto in <a href="${PUB.susa.u}" target="_blank" rel="noopener">Perspicacia, voce «Susa»</a>. La disposizione del cortile e la forma della porta sono una ricostruzione del gioco.</p>
  <div class="row"><button id="cl">Chiudi</button></div>`);$('#cl').onclick=closePanel;
 speak({who:'Narratore',t:'Lo stile di questo cortile segue la descrizione di Ester capitolo 1, versetti 5 e 6: tende bianche e azzurre, corde di lino e di porpora con anelli d\'argento, colonne di marmo e un pavimento a mosaico.'});}
function royalCourt(colG){const PL=mPlaster(),WD=mWood(),GD=mGold();
 const MAR=mStd('marmoBianco',{color:'#f2efe8',roughness:.32,metalness:0}),SIL=mStd('argento',{color:'#d9dde2',roughness:.25,metalness:1});
 const BR=mStd('bronzo',{color:'#9a6a32',roughness:.35,metalness:1}),CED=mStd('cedro',{color:'#7a4a2a',roughness:.6,map:(mWood().map||null)});
 // pavimento a mosaico (Est 1:6)
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(9.5,11.5),mStd('mosaico',{map:mosaicTex(),roughness:.45,polygonOffset:true,polygonOffsetFactor:-2}));const fuv=fl.geometry.attributes.uv;for(let i=0;i<fuv.count;i++){fuv.setX(i,fuv.getX(i)*9.5/6.5);fuv.setY(i,fuv.getY(i)*11.5/6.5);}
 fl.rotation.x=-Math.PI/2;fl.position.set(15,.02,6);fl.receiveShadow=true;world.add(fl);
 // mattoni smaltati con leoni e arcieri sulle pareti del cortile
 frieze(13.1,.27,5.7,0);frieze(18.9,.27,1.7,0);frieze(15,11.73,9.5,Math.PI);frieze(10.27,6,11.5,Math.PI/2);frieze(19.73,1.1,1.7,-Math.PI/2);frieze(19.73,9.9,3.7,-Math.PI/2);
 // merli a gradini sulle mura
 stepMerlons(10,0,20,0,5);stepMerlons(10,12,20,12,5);stepMerlons(20,0,20,2,5);stepMerlons(20,8,20,12,5);
 // colonne di marmo con anelli d'argento e tende bianche e azzurre (Est 1:6)
 const PIL=[[11,1.5],[13.5,1.5],[15.6,1.5],[11,10.5],[13.5,10.5],[16,10.5],[18.5,10.5]];
 for(const [x,z] of PIL){const c=new THREE.Mesh(GEO.pil||(GEO.pil=new THREE.CylinderGeometry(.17,.21,4.3,20)),MAR);c.position.set(x,2.15,z);c.castShadow=c.receiveShadow=true;world.add(c);
  const b=new THREE.Mesh(GEO.pilb||(GEO.pilb=new THREE.CylinderGeometry(.3,.34,.24,20)),MAR);b.position.set(x,.12,z);world.add(b);
  const cap=new THREE.Mesh(GEO.pilc||(GEO.pilc=new THREE.CylinderGeometry(.3,.2,.3,20)),MAR);cap.position.set(x,4.45,z);world.add(cap);
  const ring=new THREE.Mesh(GEO.ring||(GEO.ring=new THREE.TorusGeometry(.2,.035,8,20)),SIL);ring.rotation.x=Math.PI/2;ring.position.set(x,4.0,z);world.add(ring);addCol(x-.25,x+.25,z-.25,z+.25);}
 banner(-1.1,-11.3,7.7,0,'#5a1e4a');banner(7.1,-11.3,7.7,0,'#5a1e4a');/* stendardi ai lati del trono (invenzione del gioco) */
 const row=(pts,z)=>{for(let i=0;i<pts.length-1;i++)hanging(pts[i]+.2,pts[i+1]-.2,z,4.0,.45,i%2?'#3d6fa8':'#f3efe6');};
 row([11,13.5,15.6],1.5);row([11,13.5,16,18.5],10.5);
 act(13.5,9.6,'Esamina le tende del cortile',()=>say([N('Nel cortile del palazzo di Susa pendono tende di lino bianco e di stoffa azzurra, fissate con corde di lino fine e di porpora ad anelli d\'argento e a colonne di marmo. Il pavimento è un mosaico di porfido, marmo, madreperla e marmo nero.','Est 1:5-6'),N('Qui regnò Assuero, il re del libro di Ester; Artasèrse, il re di Neemia, abitava nella stessa fortezza.','Ne 1:1; Est 1:2')]));
 // nota sullo stile del cortile: una tavoletta su un piedistallo, con il link a Ester 1:5-6
 {const ST2=mStone();boxM(11.1,.55,5,.5,1.1,.7,ST2,true);const tab=new THREE.Mesh(new THREE.BoxGeometry(.08,.7,.9),mStd('tavolettaBronzo',{color:'#b08a4a',metalness:.7,roughness:.35}));tab.position.set(11.4,1.35,5);tab.rotation.z=-.35;tab.castShadow=true;world.add(tab);}
 act(11.6,5,'Leggi la nota sul cortile',courtNote);
 // --- porta del re: due torri, stipiti di pietra, cornice a gola, battenti di cedro con borchie di bronzo
 for(const z of [3,7]){boxM(20,4.25,z,1.6,8.5,2,PL,false,2);frieze(19.19,z,2,-Math.PI/2);stepMerlons(20,z-1,20,z+1,8.5,.66);
  const ban=new THREE.Mesh(new THREE.PlaneGeometry(1.2,2.8),mStd('stendardo',{color:'#7a3590',roughness:.9,map:clothTex(),side:THREE.DoubleSide}));ban.rotation.y=-Math.PI/2;ban.position.set(19.17,6.6,z);world.add(ban);
  for(const y of [5.2,8.0])boxM(19.16,y,z,.04,.08,1.24,GD,false);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(.32,24),mStd('oroLuce',{color:'#e0b050',emissive:'#6a4410',emissiveIntensity:.6,metalness:.8,roughness:.3}));disc.rotation.y=-Math.PI/2;disc.position.set(19.15,6.8,z);world.add(disc);}
 const ST=mStone();
 for(const z of [3.9,6.1])boxM(19.05,2.4,z,.55,4.8,.3,ST,false);
 boxM(19.05,5.05,5,.6,.5,2.6,ST,false);[[5.4,.7,2.8],[5.58,.86,3.0],[5.76,1.0,3.2]].forEach(([y,d,w])=>boxM(19.3-d/2+.25,y,5,d,.18,w,ST,false));
 boxM(20,7.2,5,1.2,2.6,2,PL,false);const lp=new THREE.Mesh(new THREE.PlaneGeometry(2,1.2),mBand(lionsTex(),'lion'));lp.rotation.y=-Math.PI/2;lp.position.set(19.38,6.95,5);world.add(lp);
 const bp=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.25),mBand(borderTex(),'b'));bp.rotation.y=-Math.PI/2;bp.position.set(18.74,5.05,5);world.add(bp);
 stepMerlons(20,4,20,6,8.5,.66);
 // battenti aperti verso il cortile, addossati alle torri
 for(const [z0,dir] of [[4.05,-1],[5.95,1]]){const g=new THREE.Group();g.position.set(19.08,0,z0);
  const leaf=new THREE.Mesh(new THREE.BoxGeometry(.1,4.6,.95),CED);leaf.position.set(0,2.3,dir*.475);leaf.castShadow=true;g.add(leaf);
  for(const y of [.6,2.3,4.0]){const band=new THREE.Mesh(new THREE.BoxGeometry(.12,.1,.95),BR);band.position.set(0,y,dir*.475);g.add(band);}
  const st=new THREE.InstancedMesh(GEO.stud||(GEO.stud=new THREE.SphereGeometry(.035,8,6)),BR,36);let k=0;const M=new THREE.Matrix4();
  for(let i=0;i<4;i++)for(let j=0;j<9;j++){M.makeTranslation(-.065,.35+j*.48,dir*(.15+i*.22));st.setMatrixAt(k++,M);}g.add(st);world.add(g);}
 // portico con due colonne persiane e travi di cedro
 for(const z of [2.4,7.6]){const cm=[];for(const [geo,mat] of colG){const m=new THREE.Mesh(geo,mat);m.position.set(17.3,0,z);m.castShadow=m.receiveShadow=true;world.add(m);cm.push(m);}prop('colonna_persiana',{x:17.3,z,h:colHeight(),w:1.3,d:1.3,hide:cm});addCol(16.8,17.8,z-.5,z+.5);}
 boxM(17.3,8.36,5,1.0,.42,6.6,WD,false,2);for(const z of [2.4,5,7.6])boxM(18.4,8.36,z,2.2,.42,.42,WD,false,2);for(let z=2.6;z<=7.4;z+=.6)boxM(18.3,8.66,z,2.5,.14,.16,WD,false,2);
 boxM(17.3,8.12,5,1.04,.08,6.64,GD,false);
 // passaggio coperto oltre la porta
 boxM(22,5.15,5,4,.3,2.4,WD,false,2);
 brazier(16.1,3.5);brazier(16.1,6.5);
 npc('Guardia',18.6,3.2,'#5f6a3e',null,{face:-Math.PI/2});npc('Guardia',18.6,6.8,'#5f6a3e',null,{face:-Math.PI/2});
 act(18.2,5,'Esamina la porta del re',()=>say([N('È la porta del re: qui sedevano i funzionari del palazzo e passava chi entrava o usciva dalla fortezza.','Est 2:19, 21'),N('I mattoni smaltati, i capitelli e il cedro ricordano lo splendore del palazzo di Susa descritto in Perspicacia, alla voce «Susa». La forma della porta è una ricostruzione del gioco.')]));}

function colHeight(){return columnGeo().reduce((h,[geo])=>{geo.computeBoundingBox();return Math.max(h,geo.boundingBox.max.y);},0);}
function columnGeo(){if(GEO.col)return GEO.col;const ST=mPBR('column','#f6eee0');
 const lathe=(pts,seg=48)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);
 const plinth=new THREE.BoxGeometry(1.3,.2,1.3);plinth.translate(0,.1,0);
 const base=lathe([[.6,0],[.6,.06],[.55,.1],[.5,.22],[.44,.34],[.38,.44],[.34,.5]]);base.translate(0,.2,0);
 const shaftH=5.5,sh=new THREE.CylinderGeometry(.3,.33,shaftH,96,8,true);const p=sh.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),r=Math.hypot(x,z);const k=1-.06*Math.pow(Math.abs(Math.sin(a*12)),.6);p.setX(i,Math.cos(a)*r*k);p.setZ(i,Math.sin(a)*r*k);}sh.computeVertexNormals();sh.translate(0,.7+shaftH/2,0);
 const capB=.7+shaftH;const cap=lathe([[.32,0],[.36,.08],[.47,.32],[.56,.52],[.6,.62],[.5,.68],[.38,.72],[.36,.8],[.44,.98],[.5,1.12],[.44,1.2]],64);const cp=cap.attributes.position;for(let i=0;i<cp.count;i++){const x=cp.getX(i),z=cp.getZ(i),y=cp.getY(i),a=Math.atan2(z,x),r=Math.hypot(x,z);const k=1+((y>.1&&y<.62)||(y>.8&&y<1.15)?.07*Math.pow(Math.abs(Math.cos(a*8)),3):0);cp.setX(i,Math.cos(a)*r*k);cp.setZ(i,Math.sin(a)*r*k);}cap.computeVertexNormals();cap.translate(0,capB,0);
 const vol=new THREE.BoxGeometry(1.05,.55,.62);vol.translate(0,capB+1.47,0);const ab=new THREE.BoxGeometry(1.35,.22,1.35);ab.translate(0,capB+1.85,0);
 const sc1=new THREE.TorusGeometry(.2,.07,10,20);sc1.rotateY(Math.PI/2);const s1=sc1.clone().translate(.55,capB+1.47,0),s2=sc1.clone().translate(-.55,capB+1.47,0);
 return GEO.col=[[plinth,ST],[base,ST],[sh,ST],[cap,ST],[vol,ST],[ab,ST],[s1,ST],[s2,ST]];}
function throne(x,y,z){const G=mGold(),W=mWood(),g=new THREE.Group();g.position.set(x,y,z);const B=(w,h,d,px,py,pz,m)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(px,py,pz);b.castShadow=b.receiveShadow=true;g.add(b);};
 B(1,.12,.8,0,.55,0,W);B(1,.1,.82,0,.5,0,G);B(1.05,1.6,.1,0,1.3,-.38,W);B(1.1,.08,.14,0,2.12,-.38,G);for(const sx of [-1,1]){B(.08,.4,.7,sx*.5,.8,0,G);for(const sz of [-1,1]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.5,12),G);l.position.set(sx*.42,.25,sz*.32);g.add(l);const paw=new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),G);paw.scale.y=.6;paw.position.set(sx*.42,.03,sz*.32+.03);g.add(paw);}}
 B(.9,.12,.6,0,.66,.03,mStd('cushion',{color:'#7a1e1a',roughness:.9,map:clothTex()}));B(.7,.2,.4,0,.1,.6,G);
 prop('trono_re',{x,y,z:z+.2,h:1.75,hide:g.children.slice()});
 for(const sx of [-1,1])for(const sz of [-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,3.2,10),G);p.position.set(sx*1.3,1.6,-.5+sz*1.05);p.castShadow=true;g.add(p);}
 const top=new THREE.Mesh(new THREE.BoxGeometry(2.8,.18,2.3),mStd('canopy',{color:'#6a1a3a',roughness:.9,map:clothTex()}));top.position.set(0,3.25,-.5);top.castShadow=true;g.add(top);const fr=new THREE.Mesh(new THREE.BoxGeometry(2.85,.08,2.35),G);fr.position.set(0,3.13,-.5);g.add(fr);
 for(let i=0;i<14;i++){const tas=new THREE.Mesh(GEO.tas||(GEO.tas=new THREE.ConeGeometry(.03,.14,6)),G);tas.rotation.x=Math.PI;tas.position.set(-1.35+i*.208,3.02,.66);g.add(tas);}
 world.add(g);}

function talkH(k,lines){say(lines,()=>{S.f[k]=true;if(S.f.h0&&S.f.h1&&S.f.h2&&S.f.h3&&!S.f.e1)toast('Ora annota la data sulla ruota del calendario.');});}
function e1Wheel(){if(S.f.e1)return toast('Hai già annotato la data.');if(!(S.f.h0&&S.f.h1&&S.f.h2&&S.f.h3))return toast('Prima ascolta Neemia, Hanàni e i due uomini venuti da Giuda.');
 openPanel(`<h2>Ruota del calendario</h2><p>I mesi sono incisi sul bordo; al centro, gli anni di regno del re.</p><div class="row"><label>Mese<select id="m">${MONTHS.map(m=>`<option>${m}</option>`).join('')}</select></label><label>Anno di regno<select id="y">${Array.from({length:30},(_,i)=>`<option>${i+1}</option>`).join('')}</select></label></div><p class="small">Nomi dei mesi provvisori: da verificare con la tabella del calendario ebraico in appendice alla TNM.</p><div class="row"><button id="ok">Conferma</button><button class="sec" id="cl">Chiudi</button></div>`);
 $('#cl').onclick=closePanel;$('#ok').onclick=()=>{if($('#m').value==='chislèv'&&$('#y').value==='20'){S.f.e1=true;closePanel();say([N('Neemia si siede e piange. Per giorni fa cordoglio, digiuna e prega l\'Iddio dei cieli.','Ne 1:4'),T('Neemia','Ne 1:5-11 (intera, oppure 1:5-6 e 1:11)','preghiera a Geova, Dio dei cieli: confessione dei peccati e richiesta di successo davanti al re'),N('Neemia è il coppiere del re. Passano alcuni mesi: è nisàn, nel 20° anno del re Artasèrse.','Ne 1:11; 2:1')],()=>{rm(Z.d1);addInv('Chiave della cantina');setObj('o2');toast('La porta della cantina è aperta.');});}else toast('La data non corrisponde al racconto.');};}
function registro(){openPanel(`<h2>Registro del coppiere</h2><p class="line" style="font-size:17px">Ogni anfora controllata viene chiusa con il sigillo del coppiere, in cera rossa.</p><ul class="line" style="font-size:17px;padding-left:20px"><li>Anfora del melograno: arrivata ieri. Il sigillo era spezzato.</li><li>Anfora della spiga: controllata e sigillata. Il vino era inacidito; da non servire.</li><li>Anfora del grappolo: controllata e sigillata.</li><li>Anfora della brocca: portata da un servitore che nessuno conosce. Non controllata.</li></ul><p class="ref">Nota a margine: attenzione, in cantina ci sono due anfore con il grappolo.</p><div class="row"><button id="cl">Chiudi</button></div>`);$('#cl').onclick=closePanel;}
function anfora(id,n){if(S.f.coppa)return toast('Hai già la coppa per il re.');const msg={mel:'Il sigillo è spezzato.',spi:'Sigillo rosso, ma il registro dice che questo vino è inacidito.',gr1:'Il sigillo è di cera bruna, non rossa: non è quello del coppiere.',bro:'Nessun sigillo: nessuno l\'ha controllata.'};
 if(id==='gr2'){choose(G(n,'Sigillo di cera rossa, intatto.'),[{label:'Versa il vino nella coppa del re',fn:()=>{S.f.coppa=true;addInv('Coppa di vino');setObj('o2b');toast('Porta la coppa al re.');}},{label:'Lascia stare',fn:()=>{}}]);}
 else choose(G(n,msg[id]),[{label:'Versa comunque il vino',fn:()=>toast('Il coppiere non servirebbe questo vino al re. Controlla il registro.')},{label:'Lascia stare',fn:()=>{}}]);}
function king(){if(!S.f.e1)return say([N('Il re è a tavola. Non è ancora il momento di presentarsi.')]);
 if(!S.f.coppa)return toast('Il re aspetta il vino. Va\' in cantina.');
 if(!S.f.e2){say([N('Tocca al coppiere servire il vino al re, ed essere sicuro che nessuno lo abbia avvelenato.','Ne 2:1; Il mio libro di racconti biblici, storia 83'),T('Re Artasèrse','Ne 2:2','il re chiede perché il coppiere ha la faccia triste, se non è malato'),N('Neemia ha molta paura.','Ne 2:2'),T('Neemia','Ne 2:3','la città dei suoi antenati è in rovina e le sue porte sono state bruciate'),T('Re Artasèrse','Ne 2:4 (prima parte)','che cosa vuoi chiedere?')],()=>prayChoice());return;}
 if(!S.f.k2){say([N('Accanto al re siede la regina.','Ne 2:6'),T('Re Artasèrse','Ne 2:6','quanto durerà il viaggio e quando tornerai?')],()=>{openPanel(`<h2>Il re aspetta una data</h2><p>Scegli quando tornerai. Qualunque scelta va bene: la Bibbia dice solo che Neemia indicò un tempo.</p><div class="row"><button data-d="1">Dopo un anno</button><button class="sec" data-d="2">Dopo tre anni</button><button class="sec" data-d="3">Dopo cinque anni</button></div>`);panel.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{closePanel();say([T('Neemia','Ne 2:7-8 (fino alla richiesta di legname per la sua casa)','chiede lettere per i governatori dell\'Oltrefiume e per Àsaf, custode del Parco Reale')],()=>{S.f.k2=true;toast('In cancelleria ci sono le bozze delle lettere.');});});});return;}
 say([N('Il re ha già concesso ciò che Neemia ha chiesto.','Ne 2:8')]);}
function prayChoice(){choose(G('Scegli','Il re aspetta la tua risposta.'),[{label:'Rispondi subito al re',fn:()=>{toast('Prima di rispondere al re, Neemia pregò. Riprova. (Ne 2:4)');setTimeout(prayChoice,400);}},{label:'Prega in silenzio l\'Iddio dei cieli',fn:()=>(gesture(npcG('Neemia'),'pray',5),say([N('Neemia prega subito l\'Iddio dei cieli, poi risponde.','Ne 2:4'),T('Neemia','Ne 2:5','chiede di essere mandato in Giuda a ricostruire la città')],()=>{S.f.e2=true;rm(Z.d2);setObj('o3');toast('Parla di nuovo con il re.');}))}]);}
function bozze(){if(!S.f.k2)return toast('Il re non ha ancora concesso nulla. Parla con il re.');if(S.f.e3)return toast('Hai già le lettere.');
 const B=[['A','Ai governatori dell\'Oltrefiume: lasciate passare Neemia fino a Giuda.'],['B','Ad Àsaf, custode del Parco Reale: date a Neemia il legname per le porte della fortezza del tempio, per le mura della città e per la casa in cui abiterà.'],['C','Al tesoriere del re: consegnate a Neemia argento per pagare gli operai.'],['D','Ai governatori dell\'Oltrefiume: date a Neemia soldati per combattere i nemici di Gerusalemme.'],['E','Ad Àsaf: date a Neemia cedri per costruirsi un palazzo.'],['F','Agli anziani di Giuda: Neemia viene a regnare su di voi.']];
 openPanel(`<h2>Bozze della cancelleria</h2><p>Scegli le due lettere che Neemia ha chiesto.</p>${B.map(([k,t])=>`<label class="opt"><input type="checkbox" value="${k}"><span><b>Bozza ${k}.</b> ${esc(t)}</span></label>`).join('')}<div class="row"><button id="ok">Sigilla le lettere</button><button class="sec" id="cl">Chiudi</button></div>`);
 $('#cl').onclick=closePanel;$('#ok').onclick=()=>{const v=[...panel.querySelectorAll('input:checked')].map(i=>i.value).sort().join('');if(v==='AB'){S.f.e3=true;closePanel();say([T('Narratore','Ne 2:8 (ultima parte)','il re concede le lettere, perché la mano buona di Dio è su Neemia'),N('Il re manda con Neemia capi dell\'esercito e cavalieri.','Ne 2:9')],()=>{addInv('Lettere del re');addInv('Legname per l\'intelaiatura (1/4)');setObj('o3b');});}else toast(v.length!==2?'Scegli esattamente due lettere.':'Non sono le lettere che Neemia ha chiesto. Rileggi Ne 2:7-8.');};}
function endAct1(){card('Atto I concluso',[N('Neemia arriva dai governatori dell\'Oltrefiume e consegna le lettere del re.','Ne 2:9'),N('Sanballat l\'oronita e Tobia, il funzionario ammonita, sono molto contrariati: è arrivato qualcuno a occuparsi del bene degli israeliti.','Ne 2:10')],()=>{S.f.act1=true;loadZone('C',introC);});}

/* ===== Zona C · mura sud, notte ===== */
function zoneC(){sky('#0d1220','night');GY=heightCF;TH=heightCF;const rb='#5e5548';
 /* mura del kit: torri, porte, brecce e tratti dritti che salgono e scendono con il terreno */
 const KW=[{id:'torre',x0:-46.3,z0:0,x1:-41.7,z1:0},...kitWall(-41.7,0,-32.6,0,1),{id:'porta',x0:-32.6,z0:0,x1:-27.4,z1:0},...kitWall(-27.4,0,-23,0,2),{id:'breccia',x0:-23,z0:0,x1:-18,z1:0},
  ...kitWall(-18,0,-9,0,3),{id:'breccia',x0:-9,z0:0,x1:-4,z1:0},...kitWall(-4,0,6.4,0,4),{id:'porta',x0:6.4,z0:0,x1:11.6,z1:0},...kitWall(11.6,0,18.6,0,5),{id:'breccia',x0:18.6,z0:0,x1:22.4,z1:0},
  {id:'porta',x0:22.4,z0:0,x1:27.6,z1:0},...kitWall(27.6,0,33.7,0,6),{id:'torre',x0:33.7,z0:0,x1:38.3,z1:0},...kitWall(36,-2.3,36,-14,7),{id:'torre',x0:36,z0:-14,x1:36,z1:-18.6},...kitWall(36,-18.6,36,-46,8)];
 kitRun(KW);for(const [a,b] of [[-32.6,-31],[-29,-27.4],[6.4,8],[10,11.6],[22.4,24],[26,27.6]])addCol(a,b,-.95,.95);for(const [a,b] of [[-23,-18],[-9,-4],[18.6,22.4]])addCol(a,b,-.62,.62);
 addCol(-46.3,-41.7,-2.3,2.3);addCol(33.7,38.3,-2.3,2.3);addCol(33.7,38.3,-18.6,-14);
 grounded(()=>{strayRest('cat',-6.2,11.4,2.2);strayWalk('cat',[-38,11,-33,13],.35);
 ghost(box(-20.5,.7,0,3,1.4,1.2,rb));ghost(box(-6.5,.7,0,3,1.4,1.2,rb));const G9=ghost(box(9,2,0,2,4,.6,'#2a2420'));ghost(box(20.5,.7,0,3,1.4,1.2,rb));const G25=ghost(box(25,2,0,2,4,.6,'#2a2420'));
 breach(-20.5,0,1.5,1.2,5,11);breach(-6.5,0,1.5,1.2,5,12);breach(20.5,0,1.5,1.2,5,13);burntGates(G9,G25);
 Z.beams=S.f.e4?null:beamPile(ghost(box(-30,1.4,0,2,2.8,1,'#2a2018')));
 box(-36,2,-6,8,4,5,'#5a5146');box(-24,2,-7,8,4,4,'#5a5146');bound(-42,-9.5,-18,-9.5);bound(-18,-9.5,-18,0);bound(-42,-9.5,-42,30);bound(-42,30,47,30);bound(47,-32,47,30);bound(36,-32,47,-32);
 label('Porta della Valle',-30,5.8,.9);label('Porta dei Mucchi di Cenere',9,5.8,.9);label('Porta della Fonte',25,5.8,.9);
 act(-30,-.9,'Esamina le travi bruciate',beams);
 const PT=[[1,-30,'Porta della Valle','Della porta restano travi carbonizzate.'],[2,-20.5,'primo tratto','Il muro è crollato: le pietre sono sparse fino a terra.'],[3,-6.5,'secondo tratto','Un pezzo di muro è franato e lascia un varco.'],[4,9,'Porta dei Mucchi di Cenere','Della porta restano solo i cardini anneriti.']];
 for(const [n,x,w,t] of PT){box(x,.4,1.9,.3,.8,.3,'#c8a04a',false);label('Punto '+n,x,1.4,1.9,.55);act(x,1.9,'Esamina il punto '+n,()=>say([G('Punto '+n+' · '+w,t,'Gioco + rif. Ne 2:13')],()=>{S.f['p'+n]=true;}));}
 water(-12,12,2);label('Fonte della Grossa Serpe',-12,1.4,12);
 box(12,.5,3,1.2,1,.8,'#7a7266');label('Mappa delle brecce',12,1.6,3,.6);act(12,3,'Completa la mappa delle brecce',e5);
 Z.bar=S.f.e5?null:box(14,1,15,.8,2,30,'#33402a');
 pool(28,14.5,6.4,4.4,.08);label('Piscina del Re',28,1.9,14.5);
 Z.rub=S.f.e6?null:ghost(box(33,1,4,2,2,7,'#5e5548'));ghost(box(33,1,18.5,2,2,23,'#5e5548'));
 Z.rubV=rubbleSim(S.f.e6);
 for(let zz=9;zz<30;zz+=3.6)rubbleHeap(33+Math.sin(zz)*.3,zz,14,1.4,zz*17,.3);
 {const r=rng(97),B=[];for(let i=0;i<10;i++){const w=.5+r()*.4,h=.42+r()*.1;B.push({x:29.6+r()*2.4,y:h/2-.03,z:1.5+r()*5,w,h,d:.5+r()*.3,ry:r()*6.3,rz:(r()-.5)*.08,soot:r()<.5?.6:0});}blocks(B);}
 act(31.4,4,'Esamina le macerie',e6);});label('Valle del Chidron',42.5,3.2,-6);
 /* oltre le macerie si scende nella valle del Chidron e la si risale verso nord, sotto le mura orientali (Ne 2:15) */
 triggers.push({test:x=>x>38.5,fn:()=>{if(S.f.kid)return;S.f.kid=1;say([N('Neemia scende nella valle del torrente e la risale di notte, esaminando le mura.','Ne 2:15')]);}});
 triggers.push({test:(x,z)=>x>39&&z<-23,fn:()=>endAct2()});
 for(const [x,z] of [[9,1.6],[25,1.8],[-30,1.7]])ash(x,GY(x,z)+.15,z);/* cenere sollevata dalle travi bruciate */
 for(const [x,z,h] of [[-36,-6,4.3],[-22,-26,6.5],[4,-31,6.5],[20,-22,6.5]])smoke(x,GY(x,z)+h,z,14,.2,'#77767c');/* fumo dei focolari nelle case */
 moths(C=>C.copy(lantern.position),6,.3);/* insetti attorno alla lanterna */
 dressC();place(-30,-5,Math.PI);nightParty();setObj(!S.f.e4?'o4':!S.f.e5?'o5':!S.f.e6?'o6':'o6b');}
function ghost(m){m.material=m.material.clone();m.material.visible=false;m.castShadow=false;return m;}
/* ===== Gerusalemme con la sua forma (Atto II, ispezione notturna di Ne 2:13-15) =====
   rilievo: la città sta sulla collina (l'Ofel sale verso nord), fuori dalle mura il terreno scende;
   lungo il percorso la Porta della Valle è più in alto, la Porta dei Mucchi di Cenere e la Porta della Fonte più in basso,
   fino alla Piscina del Re dove le valli si incontrano; poi si risale la valle del Chidron sotto le mura orientali.
   Le quote sono ridotte rispetto al vero, perché il percorso resti camminabile. */
const pl=(P2,x)=>{if(x<=P2[0][0])return P2[0][1];for(let i=1;i<P2.length;i++)if(x<=P2[i][0]){const [a,ya]=P2[i-1],[b,yb]=P2[i];const t=(x-a)/(b-a),s=t*t*(3-2*t);return ya+(yb-ya)*s;}return P2[P2.length-1][1];};
const WBASE=[[-70,2],[-42,1.3],[-30,0],[-12,-1.3],[9,-3],[25,-4.3],[36,-4.9],[70,-5.4]];
const wallBaseS=x=>pl(WBASE,x),wallBaseE=z=>-4.9+Math.max(0,-z)*.22,kidron=z=>z>0?-7-z*.04:-7+(-z)*.08;
function hC0(x,z){const W=wallBaseS(Math.min(x,36));let h;
 if(z<=0&&x<=36){const k=.14+.1*sstep(8,36,x);h=W+(-z)*k+3.2*Math.exp(-((x-20)**2+(z+20)**2)/260)*sstep(0,6,-z);}// dentro: sale verso l'Ofel
 else{const hs=W-1.9*sstep(0,9,z)-.05*Math.max(0,z-9)+.35*Math.sin(x*.17+z*.11)*sstep(4,12,z);// fuori: scarpata sotto le mura, poi il pendio
  const hk=pl([[36.4,z>0?W-.6:wallBaseE(z)-.5],[43,kidron(z)],[48,kidron(z)+.3],[95,kidron(z)+19]],x);// valle del Chidron e Monte degli Ulivi
  const we=z<=0?sstep(35.5,37,x):sstep(31,40,x);h=hs+(hk-hs)*we;}
  if(z>34)h+=(-10*gauss(z,52,10)+18*sstep(60,120,z))*sstep(34,44,z);// valle di Innom e colline a sud
 if(x<-46)h+=(x+46)*-.08;return h;}
const FONTE_Y=hC0(-12,12),POOL_Y=-6.55;
function heightC(x,z){let h=hC0(x,z);h+=(POOL_Y-h)*(1-sstep(.7,2.7,rectDist(x,z,[24.6,31.4,12.1,16.9])));// fondo piano per la Piscina del Re
 h+=(FONTE_Y-h)*(1-sstep(2.7,4.8,Math.hypot(x+12,z-12)));return h;}// spiazzo della Fonte della Grossa Serpe
const CORE_C=[-46,49,-12,33],heightCF=(x,z)=>heightC(x,z)+sstep(0,14,rectDist(x,z,CORE_C))*(hill(x,z,150,-10,60,55)+hill(x,z,-110,60,70,22)+wob(x,z)*1.5);// con le colline lontane
function groundObj(o,minC=true){if(o.userData.onGround)return;o.updateMatrixWorld(true);const g=GY;
 if(o.isInstancedMesh){const m=new THREE.Matrix4(),p=new THREE.Vector3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);p.setFromMatrixPosition(m);m.elements[13]+=g(p.x+o.position.x,p.z+o.position.z);o.setMatrixAt(i,m);}o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere&&o.computeBoundingSphere();return;}
 if(o.isMesh&&o.geometry){const ge=o.geometry;ge.computeBoundingBox();const b=ge.boundingBox.clone().applyMatrix4(o.matrixWorld);
  if(Math.max(b.max.x-b.min.x,b.max.z-b.min.z)>6){// lungo o fuso in coordinate del mondo: si adagia sul terreno vertice per vertice
   const ng=ge.clone();ng.applyMatrix4(o.matrixWorld);const pa=ng.attributes.position;for(let i=0;i<pa.count;i++)pa.setY(i,pa.getY(i)+g(pa.getX(i),pa.getZ(i)));pa.needsUpdate=true;ng.computeVertexNormals&&ng.attributes.normal&&ng.computeVertexNormals();ng.computeBoundingSphere();ng.computeBoundingBox();
   o.geometry=ng;o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);o.updateMatrix();return;}
  o.position.y+=minC?Math.min(g(b.min.x,b.min.z),g(b.max.x,b.min.z),g(b.min.x,b.max.z),g(b.max.x,b.max.z),g((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2)):g((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2);return;}
 if(o.isGroup&&Math.abs(o.position.x)<1e-6&&Math.abs(o.position.z)<1e-6&&o.children.length){for(const c of [...o.children])groundObj(c,minC);return;}
 if(o.isGroup||o.isLight||o.isPoints||o.isObject3D){const b=new THREE.Box3().setFromObject(o);if(!b.isEmpty()&&!o.isLight){o.position.y+=Math.min(g(b.min.x,b.min.z),g(b.max.x,b.min.z),g(b.min.x,b.max.z),g(b.max.x,b.max.z));}else o.position.y+=g(o.position.x,o.position.z);}}
/* ciò che fn aggiunge al mondo, costruito su un suolo piano, viene posato sul rilievo */
function grounded(fn){const n0=world.children.length;const r=fn();for(const o of world.children.slice(n0))groundObj(o);return r;}
/* ===== Il cantiere sul suo terreno (Atti III e IV) =====
   le mura del nord: la Porta dei Pesci più in basso, verso la valle centrale; il terreno sale verso est, verso la Porta delle Pecore;
   dentro le mura si scende piano verso sud; fuori c'è il fossato. Lungo le mura il terreno è in piano per tutto lo spessore. */
const DBASE=[[-70,-1.4],[-42,-.8],[-34,0],[-6,0],[6,.5],[20,1.3],[34,2],[70,2.5]];
const wallBaseD=x=>pl(DBASE,x);
function heightD(x,z){const dz=z+20;let h=wallBaseD(x);
 if(dz>1.5)h-=.032*(dz-1.5)+.22*Math.sin(x*.11+z*.07)*sstep(4,12,dz);
 else if(dz<-1.5)h-=1.9*gauss(z,-27,2.6)*sstep(1.5,3.5,-dz)-.06*Math.max(0,-dz-9);
 return h;}
const CORE_D=[-46,46,-24,32],heightDF=(x,z)=>heightD(x,z)+sstep(0,12,rectDist(x,z,CORE_D))*(sstep(-34,-70,z)*6-14*gauss(x,72,14)+hill(x,z,150,-30,55,48)+hill(x,z,-120,-20,70,20)+wob(x,z)*1.4);
/* mura in costruzione: tre stadi dello stesso tratto (tools/kit/cantiere_kit.py) */
const DSTAGE=()=>S.f.act4?3:S.f.e8?2:1,DSTIDS={1:['c_fond_a','c_fond_b'],2:['c_meta_a','c_meta_b'],3:['c_fine_a','c_fine_b']},DSTOP={1:1.45,2:2.78,3:5};
const DSEG=[[-42,-31.6],[-28.3,-9.5],[-1.5,10.5],[13.5,29],[31,42]];
function wallsD(st){const g=new THREE.Group();world.add(g);const L=[];DSEG.forEach(([a,b],i)=>L.push(...kitWall(a,-20,b,-20,i*11+st,false,DSTIDS[st])));
 if(st>=2)L.push(...kitWall(-6.5,-20,-1.5,-20,77+st,false,DSTIDS[st]));kitRun(L,g);return g;}
/* ponteggio del kit: pali legati con le corde lungo il muro, dalla parte della città */
function scafK(x0,x1,z,h){const n=Math.max(1,Math.round((x1-x0)/4)),L=[];for(let i=0;i<n;i++){const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n;L.push({id:h>3.5?'ponteggio_5':'ponteggio_3',x0:a,z0:z,x1:b,z1:z,flip:true});for(const x of [a,(a+b)/2])for(const dz of [.45,1.45])addCol(x-.1,x+.1,z+dz-.1,z+dz+.1);}
 for(const dz of [.45,1.45])addCol(x1-.1,x1+.1,z+dz-.1,z+dz+.1);kitRun(L);}
/* ===== Kit di mura modellato in Blender (tools/kit/mura_kit.py) ===== */
const KIT={};
function kitPiece(id){return KIT[id]||(KIT[id]=new Promise((res,rej)=>hdLoad('kit',id,g=>{let me=null;g.scene.traverse(o=>{if(o.isMesh&&!me)me=o;});g.scene.updateMatrixWorld(true);const ge=me.geometry.clone();
 for(const n of ['position','normal','uv']){const at=ge.attributes[n];if(at&&!(at.array instanceof Float32Array)){const f=new Float32Array(at.count*at.itemSize);for(let i=0;i<at.count;i++)for(let c=0;c<at.itemSize;c++)f[i*at.itemSize+c]=at.getComponent(i,c);ge.setAttribute(n,new THREE.BufferAttribute(f,at.itemSize));}}
 ge.applyMatrix4(me.matrixWorld);// prima in virgola mobile, poi la trasformazione (i valori compressi si saturerebbero)
 ge.computeBoundingBox();const m=me.material;m.roughness=.93;m.metalness=0;m.color.setScalar(/^roccia/.test(id)?.62:/^(dritto|breccia|porta|torre)/.test(id)?.8:1);/* di notte la luna sbiancherebbe il calcare */res({ge,m,box:ge.boundingBox});},undefined,rej)));}
/* posa i pezzi lungo un tratto: ogni pezzo si piega per seguire il terreno (la base segue il punto più basso tra le due facce) */
function kitRun(list,grp=world){// list: [{id,x0,z0,x1,z1,flip?}]; grp: dove mettere i pezzi
 const zone=S.zone,by={};for(const p of list)(by[p.id]||(by[p.id]=[])).push(p);
 for(const id in by)kitPiece(id).then(K=>{if(S.zone!==zone||(grp!==world&&!grp.parent))return;const gs=[];const L=K.box.max.x-K.box.min.x;
  for(const p of by[id]){const dx=p.x1-p.x0,dz=p.z1-p.z0,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,nx=-uz,nz=ux;const g=K.ge.clone(),pa=g.attributes.position,na=g.attributes.normal;
   const k=len/L,flip=p.flip?-1:1;
   for(let i=0;i<pa.count;i++){const lx=(pa.getX(i)-K.box.min.x)*k,lz=pa.getZ(i)*flip,ly=pa.getY(i);const wx=p.x0+ux*lx+nx*lz,wz=p.z0+uz*lx+nz*lz;
    const bx=p.x0+ux*lx,bz=p.z0+uz*lx,th=.75,b=Math.min(GY(bx+nx*th,bz+nz*th),GY(bx-nx*th,bz-nz*th));pa.setXYZ(i,wx,ly+b,wz);
    if(na){const ax=na.getX(i)/k,az=na.getZ(i)*flip,ay=na.getY(i);const vx=ux*ax+nx*az,vz=uz*ax+nz*az,q=Math.hypot(vx,ay,vz)||1;na.setXYZ(i,vx/q,ay/q,vz/q);}}
   if(p.flip){if(g.index){const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}g.index.needsUpdate=true;}// specchiato: si inverte l'ordine dei vertici, altrimenti si vedrebbero le facce di dietro
    else for(const n of Object.keys(g.attributes)){const at=g.attributes[n],sz=at.itemSize,A=at.array;for(let t=0;t<at.count;t+=3)for(let c=0;c<sz;c++){const q=A[(t+1)*sz+c];A[(t+1)*sz+c]=A[(t+2)*sz+c];A[(t+2)*sz+c]=q;}at.needsUpdate=true;}}
   gs.push(g);}
  const mesh=new THREE.Mesh(gs.length>1?mergeGeometries(gs):gs[0],K.m);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.onGround=1;grp.add(mesh);gs.forEach(g=>g!==mesh.geometry&&g.dispose());}).catch(()=>{});}
/* tratto di mura fatto di pezzi dritti scelti a caso, con lunghezza adattata */
function kitWall(x0,z0,x1,z1,seed,col=true,ids=['dritto_a','dritto_b','dritto_c']){const r=rng(seed),len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(len/4)),out=[];
 for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;out.push({id:ids[Math.floor(r()*ids.length)],x0:x0+(x1-x0)*a,z0:z0+(z1-z0)*a,x1:x0+(x1-x0)*b,z1:z0+(z1-z0)*b,flip:r()<.5});}
 if(col){if(z0===z1)addCol(Math.min(x0,x1),Math.max(x0,x1),z0-.62,z0+.62);else addCol(x0-.62,x0+.62,Math.min(z0,z1),Math.max(z0,z1));}return out;}
/* rocce affioranti: tre forme, sparse sui pendii, in parte sepolte */
function outcrops(pts){if(!pts.length)return;const by=[[],[],[]];pts.forEach((p,i)=>by[i%3].push(p));
 ['roccia_a','roccia_b','roccia_c'].forEach((id,k)=>kitPiece(id).then(K=>{if(S.zone!=='C'||!by[k].length)return;const im=new THREE.InstancedMesh(K.ge,K.m,by[k].length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),v=new THREE.Vector3();
  by[k].forEach((p,i)=>{const sc=p.s||(.6+p.r*.9);e.set((p.r2-.5)*.3,p.r3*6.28,(p.r-.5)*.25);q.setFromEuler(e);s.set(sc,sc*(.8+p.r2*.5),sc);v.set(p.x,GY(p.x,p.z)-K.box.max.y*sc*.32,p.z);m.compose(v,q,s);im.setMatrixAt(i,m);});
  im.castShadow=im.receiveShadow=true;im.userData.onGround=1;world.add(im);}).catch(()=>{}));}
/* catasta di travi carbonizzate davanti alla Porta della Valle (enigma delle travi) */
/* ===== crolli e macerie simulati in Blender (tools/crolli, corpi rigidi): ogni fotogramma registra posizione e rotazione di ogni corpo.
   Il gioco li riproduce: i corpi sono veri pezzi della scena, fermi alla prima posa finché un'azione non fa partire la simulazione.
   Dai fotogrammi si ricavano anche gli urti (quando un corpo smette di cadere), e ogni urto ha il suo suono e la sua polvere */
const SIMS={};
function simLoad(n){return SIMS[n]||(SIMS[n]=Promise.all([fetch(`assets/crolli/${n}.json`).then(r=>r.json()),fetch(`assets/crolli/${n}.bin`).then(r=>r.arrayBuffer())]).then(([j,b])=>{j.d=new Int16Array(b);
 const B=j.bodies,at=(f,i,c)=>j.d[(f*B+i)*7+c];j.hits=[];/* urti: velocità verticale da forte verso il basso a quasi ferma */
 for(let i=0;i<B;i++){let last=-99;for(let f=2;f<j.frames;f++){const v1=(at(f-1,i,1)-at(f-2,i,1))/1000*j.fps,v2=(at(f,i,1)-at(f-1,i,1))/1000*j.fps;if(v1<-1.1&&v2>v1*.45&&f-last>4){j.hits.push([f,i,Math.min(1,-v1/5)]);last=f;}}}
 j.hits.sort((a,b)=>a[0]-b[0]);if(j.rocks)j.rgeo=j.rocks.v.map((v,k)=>{const pos=[];for(const fc of j.rocks.f[k])for(let t=1;t<fc.length-1;t++)for(const q of [fc[0],fc[t],fc[t+1]])pos.push(...v[q]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos.map((x,ii)=>ii%3===1?x:x),3));/* da Blender (z in alto) al gioco (y in alto) */
  const a=g.attributes.position;for(let ii=0;ii<a.count;ii++){const x=a.getX(ii),y=a.getY(ii),z=a.getZ(ii);a.setXYZ(ii,x,z,-y);}g.computeVertexNormals();return g;});return j;}));}
function simBodies(j,grp,mk){const out=[];j.shapes.forEach((sh,i)=>{const m=mk(sh,i);m.castShadow=m.receiveShadow=true;grp.add(m);out.push(m);});return out;}
function simPose(j,ms,f){f=THREE.MathUtils.clamp(f,0,j.frames-1);const f0=Math.floor(f),f1=Math.min(j.frames-1,f0+1),k=f-f0,B=j.bodies,d=j.d,o=j.origin||[0,0,0],qa=new THREE.Quaternion(),qb=new THREE.Quaternion();
 for(let i=0;i<B;i++){const a=(f0*B+i)*7,b=(f1*B+i)*7,m=ms[i];m.position.set(o[0]+(d[a]+(d[b]-d[a])*k)/1000,o[1]+(d[a+1]+(d[b+1]-d[a+1])*k)/1000,o[2]+(d[a+2]+(d[b+2]-d[a+2])*k)/1000);
  qa.set(d[a+3],d[a+4],d[a+5],d[a+6]).normalize();qb.set(d[b+3],d[b+4],d[b+5],d[b+6]).normalize();m.quaternion.slerpQuaternions(qa,qb,k);}}
/* fa partire una simulazione: suoni e polvere agli urti; done alla fine */
function simRun(j,ms,grp,kind,opt={}){let f=0,h=0;const zone=S.zone,wp=new THREE.Vector3(),sp=opt.speed||1;
 const tick=(tt,dt)=>{if(S.zone!==zone||!grp.parent){ACTORS.splice(ACTORS.indexOf(tick),1);return;}f+=(dt||.016)*j.fps*sp;simPose(j,ms,f);
  while(h<j.hits.length&&j.hits[h][0]<=f){const [hf,i,v]=j.hits[h++];ms[i].getWorldPosition(wp);const dc=wp.distanceTo(cam.position);if(dc<30){SND.impact(typeof kind==='function'?kind(i):kind,v*Math.min(1,6/(dc+1)));if(opt.dust)puff(wp.x,wp.y,wp.z,Math.round(2+v*6),.4+v*.5);}}
  if(f>=j.frames-1){ACTORS.splice(ACTORS.indexOf(tick),1);opt.done&&opt.done();}};ACTORS.push(tick);return tick;}
function rockMesh(j,sh,mat){const m=new THREE.Mesh(j.rgeo[sh.f],mat);m.scale.setScalar(sh.s);return m;}
function beamPile(col){const CH=mPBR('charred','#ffffff');const r=rng(21);
 const L=[[0,-1.25,0,2.6,0,1.45,.05],[0,-1.0,.1,2.4,.3,1.5,-.08],[-.35,-.5,0,2.8,.9,1.2,.35],[.4,-.5,-.05,2.7,-.9,1.7,-.3],[0,-.05,.05,2.3,0,1.62,.12]];
 for(const [x,y,z,len,rz,ry,rx] of L){const b=new THREE.Mesh(uvBox(.28,.28,len,1),CH);b.position.set(x,y,z);b.rotation.set(rx,ry,rz);b.castShadow=b.receiveShadow=true;col.add(b);
  const e=new THREE.Mesh(GEO.tip||(GEO.tip=new THREE.ConeGeometry(.08,.22,4)),CH);e.scale.set(1.6,1.2,1.6);e.rotation.x=Math.PI/2;e.position.z=len/2;b.add(e);}
 for(let i=0;i<10;i++){const a=new THREE.Mesh(GEO.ash||(GEO.ash=new THREE.SphereGeometry(.2,7,5)),mStd('ash',{color:'#6d6862',roughness:1}));a.scale.set(1+r(),.25,1+r());a.position.set((r()-.5)*2.2,-1.38,(r()-.5)*1.4);col.add(a);}
 /* la catasta vera: le stesse travi, nella posa in cui si sono fermate cadendo l'una sull'altra (simulazione) */
 const stat=col.children.slice(0,L.length);simLoad('travi').then(j=>{if(!col.parent)return;for(const b of stat)col.remove(b);
  const ms=simBodies(j,col,sh=>{const b=new THREE.Mesh(uvBox(sh.w,sh.h,sh.l,1),CH);const e=new THREE.Mesh(GEO.tip,CH);e.scale.set(1.6,1.2,1.6);e.rotation.x=Math.PI/2;e.position.z=sh.l/2;b.add(e);return b;});simPose(j,ms,0);
  col.userData.sim={j,ms,run:false};});
 return col;}
/* le macerie della Porta della Fonte (Ne 2:14): tre cumuli di terra coperti di pietre e conci, fermi nella posa trovata dalla simulazione.
   Quando si apre il varco, le pietre vengono gettate di lato una dopo l'altra e rotolano giù; la terra dei cumuli si abbassa */
function rubbleSim(done){const g=new THREE.Group();world.add(g);RUBBLE.push([33,4,4]);
 simLoad('macerie').then(j=>{if(!g.parent)return;const M=j.mound,dirt=mPBR('dirtfloor','#bcae96'),RK=mPBR('rubble','#e8dfcf'),BM=blockMat(),BS=BM.clone();BS.color=new THREE.Color('#5a5048');
  const mg=new THREE.SphereGeometry(1,28,10,0,Math.PI*2,0,Math.PI/2);const mounds=M.z.map(zz=>{const m=new THREE.Mesh(mg,dirt);m.scale.set(M.rx,M.h,M.rz);m.position.set(33,-.04,zz);m.receiveShadow=true;g.add(m);return m;});
  const ms=simBodies(j,g,sh=>sh.k==='sasso'?rockMesh(j,sh,RK):(()=>{const b=new THREE.Mesh(GEO.blk||(GEO.blk=new THREE.BoxGeometry(1,1,1)),sh.soot?BS:BM);b.scale.set(sh.w,sh.h,sh.d);return b;})());
  const sink=f=>{const [a,b,dy]=M.sink,k=THREE.MathUtils.clamp((f-a)/(b-a),0,1);for(const m of mounds){m.position.y=-.04-dy*k;}};
  g.userData.sim={j,ms,sink};simPose(j,ms,done?j.frames-1:0);sink(done?j.frames:0);});return g;}
function rubbleClear(g){const sd=g&&g.userData.sim;if(!sd)return;let f=0;const kind=i=>sd.j.shapes[i].k==='sasso'?'pietra':'pietra';
 simRun(sd.j,sd.ms,g,kind,{dust:true});ACTORS.push(function t(tt,dt){f+=(dt||.016)*sd.j.fps;sd.sink(f);if(f>sd.j.frames)ACTORS.splice(ACTORS.indexOf(t),1);});
 for(const zz of sd.j.mound.z)puff(33,.4,zz,14,1.2);}
/* terra e sassi che scivolano dalla cesta quando il portatore la inclina presso le mura (simulazione): restano a terra qualche secondo, poi si confondono col suolo */
let DUMPS=0;function basketDump(g){if(Q==='bassa'||DUMPS>=4||g.position.distanceTo(cam.position)>24)return;DUMPS++;
 simLoad('cesta').then(j=>{const grp=new THREE.Group();grp.position.copy(g.position);grp.rotation.y=g.rotation.y;world.add(grp);
  const E=mPBR('dryearth','#8a7458'),RK=mPBR('rubble','#d8cebc');const ms=simBodies(j,grp,sh=>rockMesh(j,sh,sh.k==='zolla'?E:RK));simPose(j,ms,0);
  simRun(j,ms,grp,i=>j.shapes[i].k==='zolla'?'terra':'pietra',{dust:false,done:()=>{let k=1;const zone=S.zone;ACTORS.push(function t(tt,dt){if(S.zone!==zone){ACTORS.splice(ACTORS.indexOf(t),1);DUMPS--;return;}k-=(dt||.016)/7;
   if(k<=0){world.remove(grp);ACTORS.splice(ACTORS.indexOf(t),1);DUMPS--;return;}if(k<.4)for(const m of ms)m.position.y-=(dt||.016)*.02;});}});
  puff(g.position.x+Math.sin(g.rotation.y)*.4,GY(g.position.x,g.position.z)+.1,g.position.z+Math.cos(g.rotation.y)*.4,5,.5);}).catch(()=>DUMPS--);}
/* la catasta cede (troppo rumore nell'enigma delle travi): le travi scivolano e cadono, poi nel buio la catasta torna com'era */
function beamsCollapse(done){const c=Z.beams,sd=c&&c.userData.sim;if(!sd||sd.run){done&&done();return;}sd.run=true;
 simRun(sd.j,sd.ms,c,'legno',{dust:true,done:()=>setTimeout(()=>fade(1,500,()=>{simPose(sd.j,sd.ms,0);sd.run=false;fade(0,700);done&&done();}),1300)});}
/* porte bruciate: della Porta dei Mucchi di Cenere restano cardini e mozziconi; la Porta della Fonte ha i battenti carbonizzati */
function burntGates(g9,g25){
 const a=new THREE.Group();a.position.y=-2;g9.add(a);burntLeaf(a,-1,1,1.1,.85,3,-1,.08);burntLeaf(a,1,1,.75,.55,4,1,-.12);
 const f=new THREE.Group();f.position.set(-.6,.05,.55);a.add(f);burntLeaf(f,0,1,2.3,.9,5,-1,.25,1.5);
 for(const sx of [-1,1])for(const yy of [.35,3.1]){const pin=new THREE.Mesh(GEO.pin||(GEO.pin=new THREE.CylinderGeometry(.05,.05,.3,8)),mIron());pin.position.set(sx*1.02,yy,0);a.add(pin);const st=new THREE.Mesh(new THREE.BoxGeometry(.32,.08,.03),mIron());st.position.set(sx*.86,yy,.07);st.rotation.z=sx*.25;a.add(st);}
 const b=new THREE.Group();b.position.y=-2;g25.add(b);burntLeaf(b,-1,1,3.7,1.1,6,-1,.04);burntLeaf(b,1,1,3.3,1.6,7,1,-.38,.06);
 for(const sx of [-1,1])for(const yy of [.35,3.1]){const pin=new THREE.Mesh(GEO.pin,mIron());pin.position.set(sx*1.02,yy,0);b.add(pin);}}
function beams(){if(S.f.e4)return;const ord=['as','ad','c','bs','bd'],nm={as:'in alto a sinistra',ad:'in alto a destra',c:'centrale',bs:'di base a sinistra',bd:'di base a destra'};let step=0,noise=0;
 const draw=()=>{const vis=id=>ord.indexOf(id)>=step;openPanel(`<h2>Travi bruciate</h2><p>Travi annerite dal fuoco, appoggiate l'una sull'altra. Toglile senza far rumore.</p><svg viewBox="0 0 320 170" style="width:100%;max-width:420px;background:#14110e;border-radius:8px">${vis('bs')?'<rect x="20" y="140" width="130" height="16" rx="3" fill="#4a3a2a"/>':''}${vis('bd')?'<rect x="170" y="140" width="130" height="16" rx="3" fill="#4a3a2a"/>':''}${vis('c')?'<rect x="60" y="112" width="200" height="16" rx="3" fill="#5a4630"/>':''}${vis('as')?'<rect x="50" y="60" width="16" height="56" rx="3" fill="#5a4630" transform="rotate(-25 58 88)"/>':''}${vis('ad')?'<rect x="254" y="60" width="16" height="56" rx="3" fill="#5a4630" transform="rotate(25 262 88)"/>':''}</svg><div class="chips">${ord.map(id=>vis(id)?`<button class="sec" data-b="${id}">Trave ${nm[id]}</button>`:'').join('')}</div><p class="small">Rumore: ${'● '.repeat(noise)}${'○ '.repeat(3-noise)}</p><div class="row"><button class="sec" id="cl">Chiudi</button></div>`);
  $('#cl').onclick=closePanel;panel.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{if(b.dataset.b===ord[step]){step++;if(step===5){S.f.e4=true;closePanel();rm(Z.beams);say([N('Di notte Neemia esce dalla Porta della Valle.','Ne 2:13')],()=>{addInv('Mappa delle brecce (da completare)');setObj('o5');});return;}}else{noise++;if(noise>=3){step=0;noise=0;closePanel();toast('Le travi crollano con un gran rumore. Ricomincia prima che arrivi qualcuno.');beamsCollapse();return;}else toast('La catasta scricchiola. Qualcuno potrebbe sentire.');}draw();});};draw();}
function e5(){if(S.f.e5)return toast('La mappa è già completa per questo tratto.');if(!S.f.e4)return;if(!(S.f.p1&&S.f.p2&&S.f.p3&&S.f.p4))return toast('Prima esamina con la lanterna tutti e quattro i punti segnati.');
 const PT=['Punto 1 · Porta della Valle','Punto 2 · primo tratto','Punto 3 · secondo tratto','Punto 4 · Porta dei Mucchi di Cenere'],OK=['p','m','m','p'];
 openPanel(`<h2>Mappa delle brecce</h2><p>Per ogni punto scegli che cosa hai visto.</p><div class="grid2">${PT.map((p,i)=>`<span>${esc(p)}</span><select data-i="${i}"><option value="">—</option><option value="m">Muro diroccato</option><option value="p">Porta consumata dal fuoco</option></select>`).join('')}</div><div class="row"><button id="ok">Annota</button><button class="sec" id="cl">Chiudi</button></div>`);
 $('#cl').onclick=closePanel;$('#ok').onclick=()=>{const v=[...panel.querySelectorAll('select')].map(x=>x.value);if(v.every((x,i)=>x===OK[i])){S.f.e5=true;closePanel();say([N('Neemia passa davanti alla Fonte della Grossa Serpe, verso la Porta dei Mucchi di Cenere, ed esamina le mura diroccate e le porte consumate dal fuoco.','Ne 2:13'),N('Le sterpaglie davanti alla Porta dei Mucchi di Cenere si aprono: prosegui verso la Porta della Fonte.')],()=>{rm(Z.bar);addInv('Mappa delle brecce (prima metà)');setObj('o6');});}else toast('La mappa non corrisponde a ciò che hai visto. Ripassa dai punti con la lanterna.');};}
function e6(){if(S.f.e6)return;const pcs={an:{r:2,c:0,l:2,h:1},p1:{r:1,c:3,l:2,h:0},p2:{r:2,c:4,l:3,h:0},p3:{r:5,c:3,l:2,h:1},p4:{r:0,c:0,l:2,h:1},p5:{r:3,c:1,l:2,h:0}};let sel='an';
 const occ=(skip)=>{const g={};for(const k in pcs){if(k===skip)continue;const p=pcs[k];for(let i=0;i<p.l;i++)g[(p.r+(p.h?0:i))+','+(p.c+(p.h?i:0))]=1;}return g;};
 const mv=d=>{const p=pcs[sel],g=occ(sel);const nr=p.r+(p.h?0:d),nc=p.c+(p.h?d:0);for(let i=0;i<p.l;i++){const r=nr+(p.h?0:i),c=nc+(p.h?i:0);if(r<0||r>5||c<0||c>5||g[r+','+c])return;}p.r=nr;p.c=nc;if(pcs.an.c===4){win();return;}draw();};
 const win=()=>{closePanel();S.f.e6=true;rm(Z.rub);rubbleClear(Z.rubV);setObj('o6b');toast('Il varco è aperto: prosegui verso la valle.');};
 const draw=()=>{openPanel(`<h2>Le macerie della Porta della Fonte</h2><p>Per l'animale non c'è abbastanza spazio per passare (Ne 2:14). Porta la pietra blu fino all'uscita a destra.</p><div style="overflow-x:auto"><div id="rh">${Array.from({length:36},(_,i)=>`<div class="cell" style="grid-row:${(i/6|0)+1};grid-column:${i%6+1}"></div>`).join('')}${Object.entries(pcs).map(([k,p])=>`<div class="pc ${k==='an'?'an':''} ${k===sel?'sel':''}" data-p="${k}" style="grid-row:${p.r+1}/span ${p.h?1:p.l};grid-column:${p.c+1}/span ${p.h?p.l:1}" title="${k==='an'?'Animale':'Pietra'}"></div>`).join('')}<div class="exit" style="top:${6+2*49}px"></div></div></div><div class="row">${pcs[sel].h?'<button class="sec" id="mL">← Sinistra</button><button class="sec" id="mR">Destra →</button>':'<button class="sec" id="mL">↑ Su</button><button class="sec" id="mR">Giù ↓</button>'}</div><div class="row"><button class="sec" id="foot">Scendi e prosegui a piedi</button><button class="sec" id="cl">Chiudi</button></div>`);
  panel.querySelectorAll('[data-p]').forEach(e=>e.onclick=()=>{sel=e.dataset.p;draw();});$("#mL").onclick=()=>mv(-1);$("#mR").onclick=()=>mv(1);$('#cl').onclick=closePanel;$('#foot').onclick=()=>{closePanel();say([N('Neemia lascia l\'animale e prosegue a piedi lungo la valle.','Ne 2:15')],()=>{S.f.e6=true;rm(Z.rub);rm(Z.rubV);setObj('o6b');});};};draw();}
function endAct2(){say([N('Di notte Neemia risale la valle ed esamina le mura; poi torna indietro e rientra dalla Porta della Valle.','Ne 2:15'),N('I governatori delegati non sanno dove è andato né che cosa ha fatto: Neemia non ha ancora detto niente a nessuno.','Ne 2:16'),T('Neemia','Ne 2:17','invita i giudei a ricostruire le mura per non restare nell\'umiliazione'),T('Neemia','Ne 2:18 (prima parte)','racconta che la mano di Dio è stata buona con lui e riferisce le parole del re'),T('Popolo','Ne 2:18 (seconda parte)','rispondono che si metteranno a costruire'),T('Sanballat, Tobia e Ghesem','Ne 2:19','si fanno beffe e chiedono se si stanno ribellando al re'),T('Neemia','Ne 2:20','l\'Iddio dei cieli darà successo; i suoi servitori costruiranno; gli oppositori non hanno parte a Gerusalemme')],()=>{addInv('Mappa delle brecce completa');addInv('Misure per i battenti (2/4)');card('Atto II concluso',[N('Il lavoro sta per cominciare.')],()=>{S.f.act2=true;loadZone('D',introD);});});}

/* ===== Zona D · cantiere nord ===== */
const GATES=['Porta delle Pecore','Porta dei Pesci','Porta della Città Vecchia','Porta della Valle','Porta dei Mucchi di Cenere','Porta della Fonte','Porta dei Cavalli','Porta Orientale'];
const TOK=['Eliasìb e i sacerdoti','Figli di Assenàa','Iòiada e Mesullàm','Anùn e gli abitanti di Zanòa','Malchìa, figlio di Rècab','Sallùn, figlio di Colòze','I sacerdoti','Semaìa, figlio di Secanìa'];
const CLUE=['Il sommo sacerdote comincia dalla porta da cui entrano le greggi.','I figli di Assenàa costruiscono la porta che porta il nome di ciò che vendono i pescatori.','Iòiada e Mesullàm riparano la porta che nel nome è la più antica.','Anùn e gli abitanti di Zanòa lavorano alla porta da cui Neemia uscì di notte.','Malchìa, figlio di Rècab, ripara la porta che si trova 1.000 cubiti dopo quella di Anùn.','Sallùn ripara la porta vicina alla piscina dove l\'animale non passava.','I sacerdoti riparano davanti alle loro case, sopra la porta che porta il nome di un animale da cavalcare.','Il custode lavora vicino alla porta da cui si vede sorgere il sole.'];
const CREF=['Ne 3:1','Ne 3:3','Ne 3:6','Ne 2:13; 3:13','Ne 3:13-14','Ne 2:14; 3:15','Ne 3:28','Ne 3:29'];
let WH=5;
function zoneD(){const fin=S.f.act4;WH=fin?5:2.7;sky(fin?'#e29a62':'#cfe0ea',fin?'sunset':'dawn',true);if(fin)startDusk();const wc='#bfa577';GY=heightDF;TH=heightDF;
 /* le mura del kit, nello stadio a cui è arrivato il lavoro: fondamenta, metà altezza (Ne 4:6), complete */
 const st=DSTAGE();Z.wallsD=wallsD(st);if(st===1)DSTIDS[2].forEach(id=>kitPiece(id).catch(()=>{}));/* il secondo stadio si carica subito, per quando servirà */Z.dst=st;for(const [a,b] of DSEG)addCol(a,b,-20.7,-19.3);if(st>=2)addCol(-6.5,-1.5,-20.7,-19.3);
 if(!fin){kitRun([{id:'rampa',x0:-39,z0:-11.8,x1:-39,z1:-18.8}]);addCol(-40.2,-37.8,-18.8,-12.4);}/* rampa di terra per portare su i conci */
 const PIG=[];
 grounded(()=>{box(-31.3,3,-20,.9,6,1.9,'#a8916a');box(-28.7,3,-20,.9,6,1.9,'#a8916a');box(-30,6.2,-20,3.6,.5,2,'#a8916a');Z.gp=box(-30,2.2,-20,1.8,4.4,.4,S.f.e12?'#7a4a2a':'#3a2a1a');if(S.f.e12)Z.gp.material=mPBR('planks','#eadcc6');
 Z.gd=prop('battenti_porta_pesci',{x:-30,y:-.02,z:-20,w:1.86,h:4.5,d:.62,onload:g=>{g.visible=!!S.f.e12;if(S.f.e12)Z.gp.visible=false;}});Z.gd.visible=!!S.f.e12;
 box(-8,3.5,-20,3,7,3,'#b39a6c');Z.tr=S.f.e8?null:box(-4,.4,-20,5,.8,1.4,wc);Z.trs=[];if(!S.f.e8){for(let i=0;i<5;i++)Z.trs.push(box(-6+i,.3,-17.6+(i%2)*.5,.8,.6,.7,'#a8946c',false));}/* il tratto aperto: ancora quasi a terra */
 box(12,3.5,-20,3,7,3,'#b39a6c');box(30,2.2,-20,2,4.4,.5,'#3a2a1a');
 sootGate(29,31,-20,1.4,fin?4.8:WH-.1);siteWorks(fin);
 // al tramonto si accendono le fiaccole alla Porta dei Pesci e sulle torri (Ne 4:22: guardia di notte)
 if(fin){torch(-31.3,2.3,-19.05,0);torch(-28.7,2.3,-19.05,0);torch(-8,2.6,-18.5,0,7);torch(12,2.6,-18.5,0,7);}
 if(fin)for(const x of [-20,4,22])wallGuard(x,5.02,-20,Math.PI);else for(const [x,z] of [[-36,-17.6],[12,-17.4],[40.8,-17.2]]){wallGuard(x,0,z,Math.PI);armsRest(x,z);}
 strayRest('dog',13.6,9.7,-1.2);strayWalk('dog',[-36,14,-26,16],.7);strayRest('cat',36.5,13.5,2.4);strayWalk('cat',[30,15.5,38,15.5],.4);if(!S.f.e12){for(const sg of [-1,1]){decal('soot',-31.3,3,-20+sg*.95,.9,6,0,sg,0,.26);decal('soot',-28.7,3,-20+sg*.95,.9,6,0,sg,.74,1);decal('soot',-30,6.2,-20+sg*1,3.6,.5,0,sg,0,1);}}
 if(fin)for(const [a,b] of [[-42,-31.8],[-28.2,-9.6],[-1.4,10.4],[13.6,28.9],[31.1,42]])merlons(a,b,-20,5.3,a*13+7);
 bound(-42,-20,-42,30);bound(42,-20,42,30);bound(-42,30,42,30);
 label('Porta dei Pesci',-30,6.6,-19);label('Torre di Ananèl',-8,7.8,-18.4);label('Torre di Mea',12,7.8,-18.4);label('Porta delle Pecore',30,5.4,-19);
 npc('Tobia',-4,-25,'#7a3020');label('esterno, fossato',-4,1,-24,.6);
 // con Tobia, fuori dalle mura, Sanballat e Ghesem guardano i costruttori e li deridono (Ne 2:19; 4:1-3)
 npc('Sanballat',-6.2,-25.6,'#5a2a40',()=>say([N('Sanballat si adira e deride i giudei davanti ai suoi fratelli e all\'esercito di Samaria: «Che cosa fanno questi deboli giudei?»','Ne 4:1-2')]),{face:0});npc('Ghesem',-1.8,-25.7,'#6a5a3a',()=>say([N('Ghesem l\'arabo, con Sanballat e Tobia, si fa beffe dei costruttori e chiede se si stanno ribellando al re.','Ne 2:19')]),{face:0});
 box(24,1.5,-6,6,3,4,'#e8d9b5');label('Tenda dei capomastri',24,3.6,-3.9);act(24,-3.4,'Esamina il plastico delle mura',e7);
 box(30,1.5,8,4,3,3,'#8a6a44');label('Deposito',30,3.6,9.6);act(30,10,'Apri il deposito',()=>toast(S.f.e7?'Nel deposito ci sono legname e attrezzi. Le serrature arriveranno dopo il segnale del corno.':'Il deposito è chiuso: si apre dopo l\'assegnazione dei lavori.'));
 Z.fires=[];for(const [x,z] of [[-12,8],[0,10],[12,8]]){for(let k=0;k<5;k++){const lg=box(x+Math.cos(k*1.26)*.45,.12,z+Math.sin(k*1.26)*.45,.9,.16,.16,'#3a2a1a',false);lg.rotation.y=k*1.26;}const f=flameQ(1.1,1.45);f.position.set(x,.18,z);world.add(f);const ef={x,y:.7+GY(x,z),z,rate:S.f.e7?12:0,spread:.6,acc:0};if(Q!=='bassa')EMBERS.push(ef);f.userData.ember=ef;const l=new THREE.PointLight(0xff8a3a,14,14,2);l.position.set(x,1.4,z);world.add(l);f.visible=l.visible=!!S.f.e7;Z.fires.push(f,l);if(S.f.e7)SNDPTS.push({t:'fire',x,z,y:.8});if(S.f.e7)flick.push({l,b:14});const sm=smoke(x,1.25,z,26,.36);if(sm){sm.pts.visible=!!S.f.e7;Z.fires.push(sm.pts);}}
 const CP=[[-34,-10],[-24,-6],[-17,-13],[-14,4],[-1,-12],[6,4],[17,-12],[36,-10]];CP.forEach(([x,z],i)=>{box(x,.8,z,.15,1.6,.15,'#6a5030');box(x,1.6,z,1,.6,.1,'#d9c79e',false);label('Cartello '+(i+1),x,2.3,z,.6);act(x,z,'Leggi il cartello '+(i+1),()=>say([G('Cartello '+(i+1),CLUE[i],'Gioco + rif. '+CREF[i])]));});
 const PL=[[-26,'Porta dei Pesci','lungo · breve · breve'],[-8,'Torre di Ananèl','breve · lungo'],[12,'Torre di Mea','lungo · lungo'],[26,'Porta delle Pecore','breve · breve · lungo']];
 for(const [x,n,s] of PL){box(x,1.2,-16,.2,2.4,.2,'#6a5030');cyl(x,2.5,-16,.18,.2,'#d0a030',false);label('Segnale · '+n,x,3,-16,.6);act(x,-16,'Leggi il palo: '+n,()=>say([G('Palo · '+n,s)]));}
 npc('Neemia',3,-14,'#2f5d9e',neemiaD);npc('Suonatore di corno',6,-14,'#8a6a2a',horn);
 // il corno di montone pronto per il segnale (Ne 4:18, 20)
 stool(7.1,-14.7);prop('corno_montone',{x:7.1,y:.5,z:-14.7,rz:Math.PI/2,ry:.4,h:.5,center:1,small:1});
 const MS=[[-20,4,'Primo messaggero','Non verranno dalla parte della Porta dei Pesci: lì il fossato è troppo profondo.'],[0,6,'Secondo messaggero','Ho visto uomini armati nascosti vicino a una delle torri.'],[18,6,'Terzo messaggero','Non è la torre più vicina alla Porta delle Pecore.']];
 for(const [x,z,n,t] of MS)npc(n,x,z,'#6a7a5a',()=>{if(!S.f.e9a)return say([N('Il messaggero non ha ancora notizie.')]);S.f['m'+n[0]]=true;say([G(n,t)]);});
 act(-6,-18.2,'Esamina il tratto aperto',e8);act(-30,-18.6,'Monta la porta dei Pesci',e12);
 });dressD();if(fin)place(-30,-10,0);else place(0,14,0);
 // foschia dell'alba: banchi bassi fuori dalle mura e un velo leggero sul cantiere
 if(!fin){for(let x=-60;x<=60;x+=24)for(const z of [-34,-56])mist(x,z,26,22,TH(x,z)+.35,.3,'#dfe4ec',.045);for(let x=-36;x<=36;x+=24)mist(x,-4,26,30,.2,.12,'#e4e8ee',.07,2);}
 setObj(fin?'o12':!S.f.e7?'o7':!S.f.e8?'o8':'o9');
 /* uccelli: in aria o posati sulla cresta, alla quota del muro in quel punto */
 const pY=DSTOP[st]+(fin?.55:.42),per=[[-38,-20],[-34,-20.2],[-20,-20],[-14,-19.9],[2,-20],[7,-20.1],[20,-20],[38,-20]].map(([x,z])=>[x,pY+GY(x,z),z]).concat([[-2,-13.5],[4.5,-12.2]].map(([x,z])=>[x,GY(x,z),z]));Z.perch=per;pigeons(per,fin?8:7);
 swallows(0,fin?3.2:2.8,-14,fin?14:9,26,5);hawk(-10,32,-62,34);windDust(fin?'#d8b48a':'#d2bd98',fin?.16:.2);birds(0,5,9);}
function e7(){if(S.f.e7)return toast('I lavori sono già assegnati.');openPanel(`<h2>Il plastico delle mura</h2><p>Metti ogni gettone sulla porta giusta. Gli indizi sono sui cartelli del cantiere.</p><div class="grid2">${TOK.map((t,i)=>`<span>${esc(t)}</span><select data-t="${i}"><option value="">—</option>${GATES.map((g,j)=>`<option value="${j}">${esc(g)}</option>`).join('')}</select>`).join('')}</div><div class="row"><button id="ok">Controlla</button><button class="sec" id="cl">Chiudi</button></div>`);
 $('#cl').onclick=closePanel;$('#ok').onclick=()=>{const s=[...panel.querySelectorAll('select')];const ok=s.filter(e=>e.value===e.dataset.t).length;if(ok===8){S.f.e7=true;closePanel();say([N('Ogni famiglia lavora al proprio tratto di muro. Lungo le mura si accendono i fuochi.','Ne 3')],()=>{[[-12,8],[0,10],[12,8]].forEach(([x,z])=>SND.addPoint({t:'fire',x,z,y:.8}));Z.fires.forEach(f=>{f.visible=true;if(f.userData&&f.userData.ember)f.userData.ember.rate=12;if(f.isLight)flick.push({l:f,b:14});});addInv('Chiave del deposito');setObj('o8');});}else toast(`${ok} gettoni su 8 sono al posto giusto.`);};}
const SH={L:[[0,0],[0,1],[0,2],[1,2]],O:[[0,0],[1,0],[0,1],[1,1]],I:[[0,0],[1,0],[2,0],[3,0]],T:[[0,0],[1,0],[2,0],[1,1]],S:[[1,0],[2,0],[0,1],[1,1]]};
const poly=(k,fill)=>`<svg viewBox="-2 -2 84 64" width="84" height="64">${SH[k].map(([x,y])=>`<rect x="${x*20}" y="${y*20}" width="19" height="19" rx="2" fill="${fill}"/>`).join('')}</svg>`;
function e8(){if(!S.f.e7)return toast('Prima organizza i lavori nella tenda dei capomastri.');if(S.f.e8)return toast('Il tratto è completato.');
 say([N('Quando Sanballat sente che le mura vengono ricostruite, si arrabbia e deride i giudei davanti ai suoi fratelli e all\'esercito di Samaria.','Ne 4:1-2'),T('Sanballat','Ne 4:2','domande sprezzanti: cosa stanno facendo questi giudei deboli, riusciranno a finire, faranno rivivere le pietre bruciate?'),T('Tobia','Ne 4:3','persino una volpe farebbe crollare il loro muro di pietre'),T('Neemia','Ne 4:4-5','prega Dio di ascoltare, perché sono disprezzati')],()=>{
 const ST=[['A','T'],['B','L'],['C','I'],['D','S'],['E','O']],HO=[['1','L'],['2','O'],['3','I']];
 openPanel(`<h2>Il tratto aperto</h2><p>Completa il muro senza lasciare vuoti. Poi la volpe ci correrà sopra.</p><div class="row" style="align-items:flex-start">${HO.map(([n,k])=>`<label>Vuoto ${n}${poly(k,'#0b0907')}<select data-h="${k}"><option value="">—</option>${ST.map(([l])=>`<option>${l}</option>`).join('')}</select></label>`).join('')}</div><h3>Pietre</h3><div class="row">${ST.map(([l,k])=>`<div style="text-align:center"><b>${l}</b><br>${poly(k,'#b39a6c')}</div>`).join('')}</div><div class="row"><button id="ok">Fai passare la volpe</button><button class="sec" id="cl">Chiudi</button></div>`);
 $('#cl').onclick=closePanel;$('#ok').onclick=()=>{const map={A:'T',B:'L',C:'I',D:'S',E:'O'};const good=[...panel.querySelectorAll('select')].every(s=>map[s.value]===s.dataset.h);if(good){S.f.e8=true;closePanel();growWallD();toast('La volpe attraversa il muro. Il tratto regge.');say([N('Il muro viene completato fino a metà altezza, e il popolo lavora con tutto il cuore.','Ne 4:6')],()=>{addInv('Spada da portare alla cintura');setObj('o9');});}else toast('C\'è un vuoto: il tratto cede. Riprova.');};});}
/* le mura crescono fino a metà altezza (Ne 4:6): nel buio di una dissolvenza si passa al secondo stadio del kit */
function growWallD(){Promise.all(DSTIDS[2].map(kitPiece)).catch(()=>{}).then(()=>fade(1,500,()=>{if(Z.tr){rm(Z.tr);Z.tr=null;}(Z.trs||[]).forEach(rm);Z.trs=[];/* le pietre pronte ora sono nel muro */addCol(-6.5,-1.5,-20.7,-19.3);if(Z.wallsD)rm(Z.wallsD);Z.wallsD=wallsD(2);const d=DSTOP[2]-DSTOP[1];
 if(Z.perch)for(const p of Z.perch)if(Math.abs(p[2]+20)<.5)p[1]+=d;for(const q of PIGS)if(!q.st.fly&&q.perch===Z.perch&&Math.abs(q.b.position.z+20)<.6)q.b.position.y+=d;
 setTimeout(()=>fade(0,900),700);}));}/* i pezzi sono già caricati: il muro nuovo compare tutto insieme, nel buio */
function neemiaD(){if(!S.f.e8)return say([N('Neemia segue i lavori lungo le mura.','Ne 3')]);if(S.f.e9)return say([N('Neemia e i suoi uomini non si tolgono mai le vesti, e ognuno tiene l\'arma in mano.','Ne 4:23')]);
 say([N('Sanballat, Tobia, gli arabi, gli ammoniti e gli asdoditi si accordano per venire a combattere contro Gerusalemme.','Ne 4:7-8'),N('I giudei pregano Dio e mettono guardie giorno e notte.','Ne 4:9'),T('Giudei che abitano vicino ai nemici','Ne 4:12','ogni volta che arrivano, ripetono che i nemici attaccheranno da ogni direzione'),T('Neemia','Ne 4:14','non abbiate paura; ricordate Geova, grande e tremendo, e combattete per le vostre famiglie'),N('Da quel giorno metà degli uomini lavora e metà tiene lance, scudi, archi e corazze. Chi porta i pesi lavora con una mano e con l\'altra tiene un\'arma.','Ne 4:16-17'),T('Neemia','Ne 4:19-20','il lavoro è grande e siamo sparsi sulle mura: dove sentite il corno, radunatevi; il nostro Dio combatterà per noi')],()=>{S.f.e9a=true;toast('Ascolta i tre messaggeri e leggi i pali dei segnali.');});}
function tone(ms){SND.shofar(ms/1000);}
function horn(){if(!S.f.e9a)return say([N('Il suonatore di corno sta accanto a Neemia.','Ne 4:18')]);if(S.f.e9)return toast('La notte è passata senza attacchi.');let seq=[];
 const draw=()=>{openPanel(`<h2>Il suono del corno</h2><p>Componi il segnale del tratto minacciato e suonalo.</p><p class="line">${seq.length?esc(seq.map(s=>s==='B'?'breve':'lungo').join(' · ')):'—'}</p><div class="row"><button class="sec" id="b">Breve</button><button class="sec" id="l">Lungo</button><button class="sec" id="x">Cancella</button></div><div class="row"><button id="ok">Suona il corno</button><button class="sec" id="cl">Chiudi</button></div>`);
  $('#b').onclick=()=>{seq.push('B');tone(260);draw();};$('#l').onclick=()=>{seq.push('L');tone(900);draw();};$('#x').onclick=()=>{seq=[];draw();};$('#cl').onclick=closePanel;
  $('#ok').onclick=()=>{let t=0;seq.forEach(s=>{setTimeout(()=>tone(s==='B'?260:900),t);t+=s==='B'?420:1100;});const sg=npcG('Suonatore di corno');if(sg)sg.userData.blow=t/1000+.5;/* il suonatore porta il corno alla bocca e si piega indietro mentre suona (Ne 4:18, 20) */if(seq.join('')==='BL'){setTimeout(()=>{S.f.e9=true;closePanel();say([N('I nemici capiscono che il loro piano è stato scoperto e che Dio lo ha reso vano. Tutti tornano a lavorare alle mura.','Ne 4:15'),N('Neemia e i suoi uomini non si tolgono mai le vesti, e ognuno tiene l\'arma in mano.','Ne 4:23')],()=>{addInv('Serrature (3/4)');card('Atto III concluso',[N('Le mura crescono, ma gli oppositori cambiano strategia.')],()=>{S.f.act3=true;loadZone('E',introE);});});},t+200);}else setTimeout(()=>toast('I lavoratori corrono al tratto sbagliato. Ascolta di nuovo i messaggeri.'),t);};};draw();}
function e12(){if(!S.f.act4)return toast(S.f.act3?'La porta si monterà alla fine.':'Qui lavorano i figli di Assenàa.');if(S.f.e12)return;
 say([N('Le mura sono completate il 25 di elul, in 52 giorni.','Ne 6:15'),N('Quando i nemici e le nazioni vicine lo vengono a sapere, si sentono umiliati: capiscono che quest\'opera è stata compiuta con l\'aiuto di Dio.','Ne 6:16'),N('Ora restano da montare i battenti nelle porte.','Ne 7:1')],()=>{
 const parts=['Sbarre','Intelaiatura','Serrature','Battenti'],AR=architrave(),W=AR.chips;let po=[],wo=[];
 const draw=()=>{openPanel(`<h2>La Porta dei Pesci</h2><p class="small" style="margin:0 0 4px">Iscrizione sullo stipite</p>${tnmBox('Ne 3:3','i figli di Assenàa costruirono la Porta dei Pesci: intelaiatura, battenti, serrature e sbarre')}<h3>1. Monta le parti</h3><div class="slot">${esc(po.join(' → ')||'—')}</div><div class="chips">${parts.filter(p=>!po.includes(p)).map(p=>`<button class="sec" data-p="${p}">${p}</button>`).join('')}<button class="sec" id="rp">Ricomincia</button></div><h3>2. Ruota del calendario</h3><div class="row" style="margin-top:6px"><label>Mese<select id="m">${MONTHS.map(m=>`<option>${m}</option>`).join('')}</select></label><label>Giorno<select id="g">${Array.from({length:30},(_,i)=>`<option>${i+1}</option>`).join('')}</select></label></div><h3>3. Architrave</h3><div class="slot">${esc(wo.join(' ')||'—')}</div><div class="chips">${W.filter(w=>!wo.includes(w)).map(w=>`<button class="sec" data-w="${esc(w)}">${esc(w)}</button>`).join('')}<button class="sec" id="rw">Ricomincia</button></div>${AR.real?'':'<p class="small">Parole provvisorie: incolla in js/tnm.js l\'inizio di Ne 2:20 e i pezzi diventeranno quelli della Traduzione del Nuovo Mondo.</p>'}<div class="row"><button id="ok">Chiudi la porta</button><button class="sec" id="cl">Chiudi</button></div>`);
  const mv=$('#m'),gv=$('#g');mv.value=S.tm||'nisàn';gv.value=S.tg||'1';mv.onchange=()=>S.tm=mv.value;gv.onchange=()=>S.tg=gv.value;
  panel.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{po.push(b.dataset.p);draw();});panel.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{wo.push(b.dataset.w);draw();});$('#rp').onclick=()=>{po=[];draw();};$('#rw').onclick=()=>{wo=[];draw();};$('#cl').onclick=closePanel;
  $('#ok').onclick=()=>{const a=po.join()==='Intelaiatura,Battenti,Serrature,Sbarre',b=mv.value==='elul'&&gv.value==='25',c=wo.join(' ')===AR.answer;if(a&&b&&c){S.f.e12=true;if(DUSK)DUSK.after=true;closePanel();Z.gp.material=mPBR('planks','#eadcc6');if(Z.gd&&Z.gd.children.length){Z.gd.visible=true;Z.gp.visible=false;}if(NOCINE)finale();else playCut(CUTS.porta(),finale);}else toast(!a?'Le parti non sono nell\'ordine dell\'iscrizione.':!b?'La data non è quella di Ne 6:15.':'La frase dell\'architrave non è completa.');};};draw();});}
/* architrave dell'enigma 12: i pezzi vengono dall'inizio di Ne 2:20 incollata in js/tnm.js */
function architrave(){let t=tnmText('Ne 2:20 (inizio)').replace(/^[«“"']+|[»”"'.;:,!]+$/g,'').trim();
 if(!t)return{real:false,answer:"L'Iddio dei cieli è colui che ci concederà successo",chips:['successo',"L'Iddio",'concederà','dei cieli','che ci','è colui']};
 const w=t.split(/\s+/),n=Math.min(6,w.length),size=Math.ceil(w.length/n),ch=[];for(let i=0;i<w.length;i+=size)ch.push(w.slice(i,i+size).join(' '));
 const r=rng(1220),mix=ch.slice();for(let i=mix.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[mix[i],mix[j]]=[mix[j],mix[i]];}
 if(mix.join(' ')===ch.join(' ')&&mix.length>1)mix.push(mix.shift());return{real:true,answer:ch.join(' '),chips:mix};}
function finale(){SND.music();say([N('La porta è montata. Le mura di Gerusalemme sono di nuovo complete.','Ne 6:15; 7:1')],()=>{const rest=()=>say([N('Per l\'inaugurazione delle mura vengono cercati i leviti in tutti i luoghi dove abitano, per celebrare con gioia, canti di ringraziamento e strumenti musicali.','Ne 12:27'),N('I sacerdoti e i leviti si purificano, e purificano il popolo, le porte e le mura.','Ne 12:30'),N('Neemia fa salire sulle mura i principi di Giuda e organizza due grandi cori di ringraziamento.','Ne 12:31'),N('Il primo coro cammina sulle mura verso la Porta dei Mucchi di Cenere; davanti a loro c\'è Esdra, il copista.','Ne 12:31, 36'),N('Il secondo coro va nella direzione opposta, seguito da Neemia e da metà del popolo, oltre la Porta dei Pesci e la Porta delle Pecore, fino alla Porta della Guardia.','Ne 12:38-39'),N('In entrambi i cori ci sono sacerdoti con le trombe.','Ne 12:35, 41'),N('I due cori si fermano davanti alla casa del vero Dio.','Ne 12:40'),N('Quel giorno il popolo si rallegra grandemente, perché è Dio a farlo rallegrare; la gioia di Gerusalemme si sente da lontano.','Ne 12:43')],()=>{openPanel(`<h2>Hai aiutato Neemia a ricostruire le mura di Gerusalemme</h2>${tnmBox('Ne 2:20 (inizio)','Neemia risponde che il Dio dei cieli darà loro successo')}<p class="small" style="margin-top:16px">Il racconto completo è nel libro biblico di Neemia, capitoli 1–7 e 12.<br>Citazioni bibliche dalla Traduzione del Nuovo Mondo delle Sacre Scritture (edizione per lo studio), © Watch Tower Bible and Tract Society of Pennsylvania, su jw.org.<br>Ideazione e sviluppo: [nomi]</p><details class="srcbox" open><summary>Per approfondire</summary>${pubList([...SRC.finale,...GENERALI.filter(k=>!SRC.finale.includes(k))])}</details><div class="row"><button id="again">Ricomincia</button></div>`);$('#again').onclick=()=>location.reload();});if(S.zone!=='D')rest();else if(NOCINE){levites();rest();}else playCut(CUTS.leviti(),rest);});}

/* ===== Zona E · residenza e tempio ===== */
function zoneE(){sky('#d9e6ee','noon');birds(14,-10,6);const wc='#d3bf98',lw='#d9cfb8';
 wall(-32,-16,-16,-16,4,wc);wall(-32,14,-16,14,4,wc);wall(-32,-16,-32,14,4,wc);wall(-16,-16,-16,8,4,wc);wall(-16,10,-16,14,4,wc);wall(-32,-6,-25,-6,4,wc);wall(-23,-6,-16,-6,4,wc);wall(-32,4,-25,4,4,wc);wall(-23,4,-16,4,4,wc);
 label('Studio di Neemia',-24,3.5,-15.6);label('Sala dei pasti',-24,3.5,-5.5);label('Cortile della residenza',-24,3.5,13.6);
 box(-24,.45,-11,3,.9,1.4,'#8a6a44');act(-24,-11,'Esamina le lettere',e10);
 {const x=-21,z=-8,g=person({robe:'#7a5a40',sash:'#4a3a2a',hat:'cloth',hatC:'#a89c80',beard:'#2a1c12'});g.position.set(x,0,z);g.rotation.y=Math.atan2(-24-x,-11-z);world.add(g);addCol(x-.35,x+.35,z-.35,z+.35);attachModel(g,['servitore',1.7],'idle');
  act(-21.4,-7,'Osserva il servitore di Sanballat',()=>say([N('È la quinta volta che Sanballat manda lo stesso messaggio. Ora il suo servitore ha in mano una lettera non sigillata.','Ne 6:5')]));}
 box(-24,.45,-1,8,.9,1.6,'#8a6a44');act(-24,-1,'Osserva la tavola',()=>say([N('Alla tavola di Neemia mangiano 150 persone, tra giudei e governatori delegati, oltre a chi arriva dalle nazioni vicine.','Ne 5:17')]));
 wall(0,8,10,8,4,wc);wall(0,16,10,16,4,wc);wall(10,8,10,16,4,wc);wall(0,8,0,11,4,wc);wall(0,13,0,16,4,wc);Z.dE=S.f.e10?null:box(0,2,12,.3,4,2,'#7a4a2a');label('Casa di Semaia',5,4.4,16.4);
 npc('Semaia',6,12,'#5a3a6a',semaia);
 wall(2,-24,34,-24,1.6,lw);wall(2,4,34,4,1.6,lw);wall(2,-24,2,-6,1.6,lw);wall(2,-2,2,4,1.6,lw);wall(34,-24,34,-12,1.6,lw);wall(34,-10,34,4,1.6,lw);
 wall(14,-20,32,-20,1.6,lw);wall(14,0,32,0,1.6,lw);wall(32,-20,32,0,1.6,lw);wall(14,-20,14,-12,1.6,lw);wall(14,-8,14,0,1.6,lw);box(14,.5,-10,.4,1,4,'#9a8a6a');
 box(24,3.5,-11,8,7,12,'#e5dcc6');box(19.95,1.8,-11,.15,3.6,2.2,'#8a6a2a',false);label('Tempio',24,8,-11);label('Cortile esterno',8,2.6,-20);label('Cortile interno',23,2.6,-1);label('Porta Orientale',34,3,-11);
 box(34,1.6,-12.4,.6,3.2,.6,'#b39a6c');box(34,1.6,-9.6,.6,3.2,.6,'#b39a6c');
 act(13.2,-10,'Ingresso del cortile interno e del tempio',e11);
 box(37,.5,-11,1.2,1,.8,'#7a5a3a');act(37,-11,'Apri la cassa',cassa);
 bound(-34,-28,42,-28);bound(-34,20,42,20);bound(-34,-28,-34,20);bound(42,-28,42,20);
 dressE();place(-24,1.5,0);setObj(!S.f.e10?'o10':!S.f.e11?(S.f.sem?'o11b':'o11'):'o11c');}
function e10(){if(S.f.e10)return toast('Hai già risposto a Sanballat.');
 say([N('Sanballat e Ghesem mandano a dire a Neemia di incontrarli in uno dei villaggi della Piana di Ono.','Ne 6:2'),T('Lettere 1–4 (identiche)','Ne 6:2 (parole dell\'invito)','l\'invito di Sanballat e Ghesem a incontrarsi nella Piana di Ono'),T('Neemia','Ne 6:3','la risposta a ogni invito: è impegnato in una grande opera e non può scendere'),N('Per quattro volte arriva lo stesso invito, e per quattro volte Neemia dà la stessa risposta.','Ne 6:4'),T('Lettera 5 (non sigillata)','Ne 6:6-7','l\'accusa: Neemia e i giudei vogliono ribellarsi e Neemia vuole diventare re')],()=>{
 const msg='VOGLIONOFARTIDELMALE';const L='ABCDEFGHILMNOPQRSTUVZ';let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
 const sheets=[0,1,2,3,4].map(()=>Array.from({length:40},(_,i)=>i%2?msg[(i-1)/2]:L[Math.floor(rnd()*L.length)]));let lit=false;
 const draw=()=>{openPanel(`<h2>Le cinque lettere</h2><p>Quattro inviti identici e una lettera aperta. Mettile controluce, una sopra l'altra.</p>${lit?`<div class="sheet">${sheets[0].map((c,i)=>i%2?`<b>${c}</b>`:`<i>${c}</i>`).join('')}</div><p class="small">Le lettere segnate su tutti e cinque i fogli restano scure.</p>`:sheets.map((s,k)=>`<p class="who" style="margin-top:8px">Foglio ${k+1}</p><div class="sheet">${s.join('')}</div>`).join('')}<div class="row">${lit?'<button id="go">Scegli la risposta</button>':'<button id="lux">Metti controluce</button>'}<button class="sec" id="cl">Chiudi</button></div>`);
  $('#cl').onclick=closePanel;if(lit)$('#go').onclick=reply;else $('#lux').onclick=()=>{lit=true;draw();};};
 const reply=()=>{openPanel(`<h2>La risposta di Neemia</h2><p>Scegli la risposta alla lettera aperta.</p><button class="sec opt" data-r="A" style="width:100%;text-align:left">A) <span class="tnm" style="display:block;margin-top:6px"><span>Neemia 6:8 · ${tnmText('Ne 6:8')?'Traduzione del Nuovo Mondo':'riassunto'}</span><p>${esc(tnmText('Ne 6:8')||'non è successo niente di ciò che dici: te lo stai inventando')}</p></span></button><button class="sec opt" data-r="B" style="width:100%;text-align:left">B) Verrò a Ono per chiarire ogni cosa.</button><button class="sec opt" data-r="C" style="width:100%;text-align:left">C) Verrò, se mi mandate una scorta.</button>`);
  panel.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{if(b.dataset.r==='A'){S.f.e10=true;closePanel();say([N('Tutti cercano di spaventarli, pensando che si stancheranno e smetteranno di lavorare.','Ne 6:9'),T('Neemia','Ne 6:9 (ultima parte)','chiede a Dio di rafforzare le sue mani')],()=>{rm(Z.dE);setObj('o11');toast('La porta della casa di Semaia è aperta.');});}else toast('Neemia non scese mai a Ono. Rileggi Ne 6:3 e 6:8.');});};draw();});}
function semaia(){if(!S.f.e10)return toast('Semaia si è chiuso in casa.');if(S.f.e11)return say([N('Neemia ha capito che Semaia era stato assoldato.','Ne 6:12')]);
 say([N('Neemia va a casa di Semaia, figlio di Delaia, figlio di Meetabèl, che si è chiuso in casa.','Ne 6:10'),T('Semaia','Ne 6:10','incontriamoci nella casa del vero Dio, dentro il tempio, e chiudiamo le porte, perché vengono a ucciderti di notte')],()=>{S.f.sem=true;setObj('o11b');toast('Va\' all\'ingresso del cortile interno.');});}
function e11(){if(!S.f.sem)return say([N('Il cortile interno è riservato ai sacerdoti.','Nu 18:7')]);if(S.f.e11)return toast('Neemia non entra nel tempio.');
 const A=['Cortile esterno','Cortile interno','Tempio'],TK=['Il popolo','I sacerdoti','Neemia'];
 openPanel(`<h2>Chi può entrare</h2><p>Prima di decidere, metti ogni gettone nello spazio del tempio in cui può entrare.</p><div class="grid2">${TK.map((t,i)=>`<span>${t}</span><select data-k="${i}"><option value="">—</option>${A.map(a=>`<option>${a}</option>`).join('')}</select>`).join('')}</div><div class="row"><button id="ok">Controlla</button><button class="sec" id="cl">Chiudi</button></div>`);
 $('#cl').onclick=closePanel;$('#ok').onclick=()=>{const v=[...panel.querySelectorAll('select')].map(s=>s.value);if(v[0]==='Cortile esterno'&&(v[1]==='Tempio'||v[1]==='Cortile interno')&&v[2]==='Cortile esterno'){closePanel();decide();}else toast('Non tutti i gettoni sono al posto giusto. Neemia era governatore, non sacerdote.');};}
function decide(){choose(G('Scegli','Semaia ti aspetta per entrare nel tempio.'),[{label:'Entra nel tempio con Semaia e chiudi le porte',fn:()=>{toast('Neemia non entrò nel tempio. Riprova. (Ne 6:11)');setTimeout(decide,400);}},{label:'Rifiuta',fn:()=>say([T('Neemia','Ne 6:11','un uomo come me dovrebbe fuggire? Chi come me potrebbe entrare nel tempio e restare in vita? Non ci entrerò!'),N('Neemia capisce che non è stato Dio a mandare Semaia: Tobia e Sanballat lo hanno pagato perché Neemia avesse paura, commettesse un peccato e perdesse il suo buon nome.','Ne 6:12-13'),T('Neemia','Ne 6:14','prega Dio di ricordarsi di Tobia, di Sanballat, della profetessa Noadia e degli altri profeti che cercavano di spaventarlo')],()=>{S.f.e11=true;setObj('o11c');})}]);}
function cassa(){if(!S.f.e11)return toast('La cassa è chiusa.');if(S.f.sbarre)return;say([G('Cassa alla Porta Orientale','Etichetta: Sbarre per la porta, preparate dal custode della Porta Orientale.','Gioco + rif. Ne 3:29 (invenzione: la Bibbia non dice chi preparò le sbarre)')],()=>{S.f.sbarre=true;addInv('Sbarre (4/4)');card('Atto IV concluso',[N('Hai tutte e quattro le parti della porta. Il sole sta calando: torna alla Porta dei Pesci.')],()=>{S.f.act4=true;loadZone('D');});});}

/* ---------- avvio ---------- */
function introC(){say([N('Neemia arriva a Gerusalemme e vi resta tre giorni.','Ne 2:11'),N('Di notte si alza con pochi uomini. Non ha detto a nessuno ciò che Dio gli ha messo nel cuore di fare per Gerusalemme. L\'unico animale è quello su cui cavalca.','Ne 2:12')]);}
function introD(){say([N('Il lavoro comincia. Il sommo sacerdote Eliasìb e i suoi fratelli sacerdoti costruiscono la Porta delle Pecore.','Ne 3:1')]);}
function introE(){say([N('Alcuni giudei protestano: per avere grano hanno impegnato campi, vigne e case, e hanno preso denaro in prestito per pagare il tributo del re.','Ne 5:1-4'),T('Giudei','Ne 5:5','i loro figli e le loro figlie sono ridotti in schiavitù e non possono farci nulla'),N('Neemia si arrabbia molto, ci riflette, poi rimprovera i nobili e i governatori delegati perché prestano a interesse ai propri fratelli.','Ne 5:6-7'),T('Neemia','Ne 5:11','chiede di restituire subito campi, vigne, oliveti e case, e l\'interesse preteso'),T('Nobili e governatori delegati','Ne 5:12','promettono di restituire e di non chiedere più nulla'),N('Neemia è governatore, ma non chiede il cibo dovuto al governatore, perché il popolo è già molto gravato.','Ne 5:14-15, 18'),N('Le mura sono ricostruite e non è rimasta nessuna breccia, ma i battenti non sono ancora stati montati nelle porte.','Ne 6:1')]);}
function preset(n){const F=S.f;if(n>=2){Object.assign(F,{h0:1,h1:1,h2:1,h3:1,e1:1,coppa:1,e2:1,k2:1,e3:1,act1:1});['Lettere del re','Legname per l\'intelaiatura (1/4)'].forEach(addInv);S.visited.A=1;}
 if(n>=3){Object.assign(F,{e4:1,e5:1,e6:1,act2:1});['Mappa delle brecce completa','Misure per i battenti (2/4)'].forEach(addInv);S.visited.C=1;}
 if(n>=4){Object.assign(F,{e7:1,e8:1,e9a:1,e9:1,act3:1});['Spada da portare alla cintura','Serrature (3/4)'].forEach(addInv);S.visited.D=1;}
 if(n>=5){Object.assign(F,{e10:1,sem:1,e11:1,sbarre:1,act4:1});addInv('Sbarre (4/4)');S.visited.E=1;}}
function begin(n){if(!MODELS_OK){document.body.style.cursor='progress';MODELS_READY.then(()=>{document.body.style.cursor='';begin(n);});return;}$('#start').style.display='none';S.started=true;preset(n);
 if(n===1)loadZone('A',()=>say([G('','Neemia e le mura di Gerusalemme · Un racconto dal libro di Neemia, capitoli 1–7 e 12'),N('Susa, la fortezza del re Artasèrse. È il mese di chislèv, nel 20° anno. Sei uno scriba al servizio di Neemia.','Ne 1:1'),N('Oggi sono arrivati alcuni uomini da Giuda. Con loro c\'è Hanàni, fratello di Neemia.','Ne 1:2')]));
 else if(n===5)loadZone('D');else loadZone({2:'C',3:'D',4:'E'}[n],{2:introC,3:introD,4:introE}[n]);}
/* ---------- salvataggio automatico sul dispositivo ---------- */
const SAVE_KEY='neemiaSave1';
function saveGame(){if(!S.started||!S.zone)return;try{localStorage.setItem(SAVE_KEY,JSON.stringify({v:1,t:Date.now(),f:S.f,inv:S.inv,visited:S.visited,zone:S.zone,obj:S.obj,x:P.x,z:P.z,yaw:P.yaw}));}catch(e){}}
function readSave(){try{const sv=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');return sv&&sv.v===1&&sv.zone?sv:null;}catch(e){return null;}}
setInterval(()=>{if(!S.ui)saveGame();},4000);
['pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,()=>SND.initAudio(),{passive:true}));document.addEventListener('visibilitychange',()=>SND.suspend(document.hidden));
{const b=$('#bAu');const set=v=>{SND.setEnabled(v);b.textContent='Audio: '+(v?'sì':'no');try{localStorage.setItem('neemiaA',v?'1':'0')}catch(e){}};let v=true;try{v=localStorage.getItem('neemiaA')!=='0'}catch(e){}set(v);b.onclick=()=>set(!SND.isEnabled());}
{const b=$('#bVo');const set=v=>{VO.on=!!v;b.textContent='Voce: '+(VO.on?'sì':'no');if(!VO.on)hush();try{localStorage.setItem('neemiaV',v?'1':'0')}catch(e){}};let v=true;try{v=localStorage.getItem('neemiaV')!=='0'}catch(e){}set(v);b.onclick=()=>set(!VO.on);}
{const b=$('#bOpt'),m=$('#optMenu');b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden));};m.onclick=e=>e.stopPropagation();addEventListener('pointerdown',e=>{if(!m.hidden&&!m.contains(e.target)&&e.target!==b){m.hidden=true;b.setAttribute('aria-expanded','false');}});}
addEventListener('pagehide',()=>{hush();});addEventListener('pagehide',saveGame);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame();});
function continueGame(sv){if(!MODELS_OK){document.body.style.cursor='progress';MODELS_READY.then(()=>{document.body.style.cursor='';continueGame(sv);});return;}
 $('#start').style.display='none';S.started=true;Object.assign(S.f,sv.f);(sv.inv||[]).forEach(addInv);Object.assign(S.visited,sv.visited||{});
 loadZone(sv.zone,null,()=>{if(sv.obj)setObj(sv.obj);if(typeof sv.x==='number'&&!hit(sv.x,sv.z))place(sv.x,sv.z,sv.yaw||0);toast('Partita ripresa da dove l\'avevi lasciata.');});}
{const sv=readSave();if(sv){const n=['e1','e2','e3','e4','e5','e6','e7','e8','e9','e10','e11','e12'].filter(k=>sv.f&&sv.f[k]).length;
 const act=ACTS[sv.zone==='D'&&sv.f&&sv.f.act4?'D2':sv.zone]||'';const d=new Date(sv.t);
 $('#contInfo').textContent=`${act} · enigmi risolti: ${n} di 12 · salvata il ${d.toLocaleDateString('it-IT')} alle ${d.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}`;
 $('#contRow').style.display='';$('#bCont').onclick=()=>continueGame(sv);
 $('#bReset').onclick=()=>{try{localStorage.removeItem(SAVE_KEY)}catch(e){}$('#contRow').style.display='none';};}}
document.querySelectorAll('.mode:not(.ver)').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));$('#bMode').onclick=()=>{setMode(MODE==='facile'?'studioso':'facile');toast(MODE==='facile'?'Modalità Facile: segui la freccia dorata.':'Modalità Studioso: niente freccia, esplori da solo.');};setMode(MODE);
$('#bFonti').onclick=fontiPanel;$('#bStart').onclick=()=>begin(1);document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>begin(+b.dataset.a));
}
