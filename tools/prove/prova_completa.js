// Prova completa dei 12 enigmi: si gioca dall'inizio alla fine, come un giocatore.
// Ogni interazione avviene portando il giocatore vicino al punto e premendo "usa" (interact), poi rispondendo nei pannelli.
// Per ogni enigma si prova prima almeno una risposta sbagliata (deve dare un avviso e non andare avanti), poi quella giusta.
async ()=>{
const g=window.__g,ev=g.ev,S=g.S,sl=ms=>new Promise(r=>setTimeout(r,ms));
const log=[];let fails=0;const ok=(c,m)=>{const l=(c?'OK   ':'ERRORE ')+m;log.push(l);console.log('§ '+l);if(!c)fails++;return c;};const SEG=window.__SEG;
const $=s=>document.querySelector(s),open=()=>$('#ov').style.display==='flex';
const toastTxt=()=>{const t=$('#toast');return t&&t.style.display==='block'?t.textContent:'';};
const clearToast=()=>{const t=$('#toast');if(t)t.style.display='none';};
async function pump(maxIdle=8){let idle=0;for(let i=0;i<400;i++){await sl(120);const nx=$('#nx');if(open()&&nx){nx.click();idle=0;continue;}if(open())return 'pannello';if(++idle>=maxIdle)return 'chiuso';}return 'timeout';}
async function use(sub){const o=ev('inter').find(o=>o.name.includes(sub));if(!o){ok(false,'non trovo «'+sub+'»');return false;}
 ev(`P.x=${o.x}+.5;P.z=${o.z}+.5`);let k=0;for(;k<40;k++){await sl(120);if(ev('near')===o)break;}
 if(ev('near')===o)ev('interact()');else{console.log('§ nota  «'+o.name+'»');log.push('nota  «'+o.name+'»: il giocatore non arriva abbastanza vicino, uso diretto');o.fn();}await sl(250);return true;}
async function waitFor(fn,ms=4000){for(let t=0;t<ms;t+=120){if(fn())return true;await sl(120);}return fn();}
const sel=(q,v)=>{const e=typeof q==='string'?$(q):q;e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));};
const clickTxt=t=>{const b=[...document.querySelectorAll('#panel button')].find(b=>b.textContent.includes(t));if(b){b.click();return true;}return false;};
async function expectToast(m){await waitFor(()=>toastTxt(),2500);const t=toastTxt();ok(!!t,m+(t?' → «'+t+'»':' (nessun avviso)'));clearToast();}
const zone=()=>S.zone;

if(SEG==='A'){
ok(zone()==='A','Atto I: si parte nella Fortezza di Susa');
await use('ruota del calendario');await expectToast('Enigma 1, prima di ascoltare: la ruota non si usa');if(open())await pump();
for(const n of ['Parla con Neemia','Parla con Hanàni','Parla con Uomo di Giuda','Parla con Altro uomo di Giuda']){await use(n);await pump();}
ok(S.f.h0&&S.f.h1&&S.f.h2&&S.f.h3,'Atto I: ascoltati Neemia, Hanàni e i due uomini di Giuda');clearToast();
await use('ruota del calendario');ok(open()&&$('#m'),'Enigma 1: si apre la ruota del calendario');
sel('#m','nisàn');sel('#y','20');$('#ok').click();await expectToast('Enigma 1, data sbagliata');ok(!S.f.e1,'Enigma 1: con la data sbagliata non si va avanti');
sel('#m','chislèv');sel('#y','20');$('#ok').click();ok(S.f.e1,'Enigma 1 risolto (chislèv, 20° anno)');await pump();
ok(!ev('Z.d1')||!ev('Z.d1').parent,'Enigma 1: la porta della cantina è aperta');
await use('Parla con Re Artasèrse');await expectToast('Il re senza coppa: chiede il vino');if(open())await pump();
await use('Anfora del melograno');clickTxt('Versa comunque');await expectToast('Anfora del melograno (sigillo spezzato)');ok(!S.f.coppa,'Il vino sbagliato non va nella coppa');
const gr=ev('inter').filter(o=>o.name.includes('Anfora del grappolo'));ok(gr.length===2,'Ci sono due anfore con il grappolo');
gr[0].fn();await sl(300);clickTxt('Versa comunque');await expectToast('Grappolo con sigillo bruno');gr[1].fn();await sl(300);clickTxt('Versa il vino');ok(S.f.coppa,'Coppa di vino presa dall\'anfora giusta (sigillo rosso intatto)');
await use('Parla con Re Artasèrse');await pump();ok(open()&&clickTxt('Rispondi subito'),'Enigma 2: scelta davanti al re');await expectToast('Enigma 2, rispondere subito');
await waitFor(()=>open(),2000);ok(clickTxt('Prega in silenzio'),'Enigma 2: Neemia prega prima di rispondere');await pump();ok(S.f.e2,'Enigma 2 risolto');
await use('Parla con Re Artasèrse');await pump();ok(open()&&!!$('[data-d]'),'Il re chiede quando tornerai');$('[data-d="2"]').click();await pump();ok(S.f.k2,'Neemia indica un tempo e chiede le lettere');
await use('bozze delle lettere');ok(open(),'Enigma 3: si aprono le bozze');
for(const v of ['A','D'])document.querySelector(`#panel input[value="${v}"]`).checked=true;$('#ok').click();await expectToast('Enigma 3, lettere sbagliate (A e D)');ok(!S.f.e3,'Enigma 3: con le lettere sbagliate non si va avanti');
document.querySelector('#panel input[value="D"]').checked=false;document.querySelector('#panel input[value="B"]').checked=true;$('#ok').click();ok(S.f.e3,'Enigma 3 risolto (bozze A e B)');await pump();
ev('P.x=21.5;P.z=5');await waitFor(()=>open(),6000);await pump();await waitFor(()=>zone()==='C',8000);ok(zone()==='C','Fine Atto I: si arriva alle mura sud (Atto II)');await pump();

}
if(SEG==='C'){
await use('travi bruciate');ok(open(),'Enigma 4: si apre la catasta di travi');
for(let i=0;i<3;i++){const b=document.querySelector('#panel [data-b="bd"]');b&&b.click();await sl(200);}
await expectToast('Enigma 4, tre errori: la catasta crolla');ok(!S.f.e4,'Enigma 4: dopo il crollo si ricomincia');
const sim=ev('Z.beams&&Z.beams.userData.sim');ok(sim&&sim.run,'Enigma 4: parte la simulazione del crollo delle travi');
await waitFor(()=>!ev('Z.beams.userData.sim.run'),60000);ok(!ev('Z.beams.userData.sim.run'),'Enigma 4: la catasta torna com\'era');await sl(1500);
await use('travi bruciate');for(const k of ['as','ad','c','bs','bd']){const b=document.querySelector(`#panel [data-b="${k}"]`);ok(!!b,'Enigma 4: trave «'+k+'» da togliere');b&&b.click();await sl(250);}
ok(S.f.e4,'Enigma 4 risolto');await pump();
await use('mappa delle brecce');await expectToast('Enigma 5, prima di esaminare i punti');if(open())await pump();
for(let n=1;n<=4;n++){await use('Esamina il punto '+n);await pump();}ok(S.f.p1&&S.f.p2&&S.f.p3&&S.f.p4,'Atto II: esaminati i quattro punti');
await use('mappa delle brecce');ok(open(),'Enigma 5: si apre la mappa');const s5=[...document.querySelectorAll('#panel select')];
['m','m','m','p'].forEach((v,i)=>sel(s5[i],v));$('#ok').click();await expectToast('Enigma 5, risposta sbagliata');ok(!S.f.e5,'Enigma 5: con la risposta sbagliata non si va avanti');
['p','m','m','p'].forEach((v,i)=>sel(s5[i],v));$('#ok').click();ok(S.f.e5,'Enigma 5 risolto');await pump();
await use('Esamina le macerie');ok(open()&&$('#rh'),'Enigma 6: si apre il gioco delle macerie');
/* soluzione cercata qui (ricerca in ampiezza) sulla stessa griglia del gioco, poi giocata con i pulsanti */
const P0={an:{r:2,c:0,l:2,h:1},p1:{r:1,c:3,l:2,h:0},p2:{r:2,c:4,l:3,h:0},p3:{r:5,c:3,l:2,h:1},p4:{r:0,c:0,l:2,h:1},p5:{r:3,c:1,l:2,h:0}};
const K=Object.keys(P0),key=s=>K.map(k=>s[k].r+','+s[k].c).join('|');
const fits=(s,k,r,c)=>{const p=s[k];for(let i=0;i<p.l;i++){const rr=r+(p.h?0:i),cc=c+(p.h?i:0);if(rr<0||rr>5||cc<0||cc>5)return false;for(const o of K){if(o===k)continue;const q=s[o];for(let j=0;j<q.l;j++)if(q.r+(q.h?0:j)===rr&&q.c+(q.h?j:0)===cc)return false;}}return true;};
let Q=[[P0,[]]],seen=new Set([key(P0)]),sol=null;
while(Q.length&&!sol){const [s,path]=Q.shift();for(const k of K)for(const d of [-1,1]){const p=s[k],r=p.r+(p.h?0:d),c=p.c+(p.h?d:0);if(!fits(s,k,r,c))continue;const n=JSON.parse(JSON.stringify(s));n[k].r=r;n[k].c=c;const np=path.concat([[k,d]]);if(n.an.c===4){sol=np;break;}const kk=key(n);if(!seen.has(kk)){seen.add(kk);Q.push([n,np]);}}}
ok(!!sol,'Enigma 6: la griglia ha una soluzione ('+(sol?sol.length:0)+' mosse)');
for(const [k,d] of sol||[]){const e=document.querySelector(`#panel [data-p="${k}"]`);if(!e)break;e.click();await sl(120);(d<0?$('#mL'):$('#mR')).click();await sl(120);}
ok(S.f.e6,'Enigma 6 risolto: l\'animale passa');ok(ev('Z.rubV&&Z.rubV.userData.sim')?true:false,'Enigma 6: le macerie vengono gettate di lato (simulazione)');
ev('P.x=40;P.z=0');await sl(1200);await pump();ok(S.f.kid,'Atto II: si scende nella valle del Chidron');
ev('P.x=40;P.z=-25');await waitFor(()=>open(),6000);await pump();await waitFor(()=>zone()==='D',8000);ok(zone()==='D'&&S.f.act2,'Fine Atto II: si arriva al cantiere nord (Atto III)');await pump();

}
if(SEG==='D'){
await use('tratto aperto');await expectToast('Enigma 8 prima di organizzare i lavori');if(open())await pump();
await use('plastico delle mura');ok(open(),'Enigma 7: si apre il plastico delle mura');let s7=[...document.querySelectorAll('#panel select')];
s7.forEach((s,i)=>sel(s,String((i+1)%8)));$('#ok').click();await expectToast('Enigma 7, gettoni sbagliati');ok(!S.f.e7,'Enigma 7: con i gettoni sbagliati non si va avanti');
s7.forEach(s=>sel(s,s.dataset.t));$('#ok').click();ok(S.f.e7,'Enigma 7 risolto (8 gettoni su 8)');await pump();
ok(ev('Z.fires.some(f=>f.visible)'),'Enigma 7: lungo le mura si accendono i fuochi');
await use('tratto aperto');await pump();ok(open()&&document.querySelectorAll('#panel select[data-h]').length===3,'Enigma 8: si apre il tratto aperto');
let s8=[...document.querySelectorAll('#panel select[data-h]')];s8.forEach(s=>sel(s,'A'));$('#ok').click();await expectToast('Enigma 8, pietre sbagliate');ok(!S.f.e8,'Enigma 8: con le pietre sbagliate il muro non regge');
const M8={L:'B',O:'E',I:'C'};s8.forEach(s=>sel(s,M8[s.dataset.h]));$('#ok').click();ok(S.f.e8,'Enigma 8 risolto');await pump();
await waitFor(()=>ev('Z.wallsD')&&ev('DSTAGE()')===2,20000);ok(ev('DSTAGE()')===2,'Enigma 8: il muro cresce a metà altezza');
await use('Parla con Neemia');await pump();ok(S.f.e9a,'Atto III: Neemia organizza le guardie');
for(const n of ['Primo messaggero','Secondo messaggero','Terzo messaggero']){await use('Parla con '+n);await pump();}
await use('Suonatore di corno');ok(open()&&$('#b'),'Enigma 9: si apre il corno');$('#l').click();await sl(150);$('#l').click();await sl(150);$('#ok').click();
await expectToast('Enigma 9, segnale sbagliato');ok(!S.f.e9,'Enigma 9: con il segnale sbagliato non si va avanti');
if(!open()){await use('Suonatore di corno');}$('#x').click();await sl(150);$('#b').click();await sl(150);$('#l').click();await sl(150);$('#ok').click();
await waitFor(()=>S.f.e9,8000);ok(S.f.e9,'Enigma 9 risolto (breve · lungo)');await pump();await waitFor(()=>zone()==='E',8000);ok(zone()==='E'&&S.f.act3,'Fine Atto III: si arriva alla residenza (Atto IV)');await pump();

}
if(SEG==='E'){
await use('Parla con Semaia');await expectToast('Semaia è chiuso in casa prima delle lettere');
await use('Esamina le lettere');await pump();ok(open()&&$('#lux'),'Enigma 10: le cinque lettere');$('#lux').click();await sl(200);
ok(!!$('#panel .sheet b'),'Enigma 10: controluce appaiono le lettere scure');const hidden=[...document.querySelectorAll('#panel .sheet b')].map(b=>b.textContent).join('');ok(hidden==='VOGLIONOFARTIDELMALE','Enigma 10: il messaggio nascosto è «'+hidden+'»');
$('#go').click();await sl(200);$('#panel [data-r="B"]').click();await expectToast('Enigma 10, risposta sbagliata (andare a Ono)');ok(!S.f.e10,'Enigma 10: Neemia non va a Ono');
$('#panel [data-r="A"]').click();ok(S.f.e10,'Enigma 10 risolto');await pump();
await use('Ingresso del cortile interno');await pump();ok(!S.f.e11,'Enigma 11: prima di Semaia il cortile interno è chiuso');
await use('Parla con Semaia');await pump();ok(S.f.sem,'Atto IV: Semaia invita Neemia nel tempio');
await use('Ingresso del cortile interno');ok(open(),'Enigma 11: si aprono i gettoni del tempio');let s11=[...document.querySelectorAll('#panel select')];
sel(s11[0],'Cortile esterno');sel(s11[1],'Tempio');sel(s11[2],'Tempio');$('#ok').click();await expectToast('Enigma 11, Neemia nel tempio');
sel(s11[2],'Cortile esterno');$('#ok').click();await sl(300);ok(open()&&clickTxt('Entra nel tempio'),'Enigma 11: la scelta davanti a Semaia');await expectToast('Enigma 11, entrare nel tempio');
await waitFor(()=>open(),2000);ok(clickTxt('Rifiuta'),'Enigma 11: Neemia rifiuta');await pump();ok(S.f.e11,'Enigma 11 risolto');
await use('Apri la cassa');await pump();await waitFor(()=>S.f.act4&&zone()==='D',8000);ok(S.f.sbarre&&S.f.act4&&zone()==='D','Fine Atto IV: si torna alla Porta dei Pesci al tramonto');await pump();

}
if(SEG==='F'){
await use('Monta la porta dei Pesci');await pump();ok(open()&&!!$('#panel [data-p]'),'Enigma 12: si apre la porta da montare');
const AR=ev('architrave()');
for(const p of ['Battenti','Intelaiatura','Serrature','Sbarre']){$(`#panel [data-p="${p}"]`).click();await sl(120);}
sel('#m','elul');sel('#g','25');
let rest=AR.answer;for(let i=0;i<10&&rest;i++){const w=AR.chips.find(w=>rest.startsWith(w));if(!w)break;[...document.querySelectorAll('#panel [data-w]')].find(b=>b.dataset.w===w).click();await sl(120);sel('#m','elul');sel('#g','25');rest=rest.slice(w.length).trim();}
$('#ok').click();await expectToast('Enigma 12, parti nell\'ordine sbagliato');ok(!S.f.e12,'Enigma 12: con le parti in disordine la porta non si chiude');
$('#rp').click();await sl(120);for(const p of ['Intelaiatura','Battenti','Serrature','Sbarre']){$(`#panel [data-p="${p}"]`).click();await sl(120);}
sel('#m','elul');sel('#g','24');$('#ok').click();await expectToast('Enigma 12, data sbagliata');sel('#m','elul');sel('#g','25');$('#ok').click();
ok(S.f.e12,'Enigma 12 risolto (intelaiatura, battenti, serrature, sbarre; 25 elul; architrave «'+AR.answer+'»)');
await pump();ok(open()&&!!$('#again'),'Finale: le mura sono complete, compare la schermata finale');
ok(ev('S.f.e12')&&S.zone==='D','Finale: si resta alla Porta dei Pesci per l\'inaugurazione');
}
return JSON.stringify({fails,log});}
