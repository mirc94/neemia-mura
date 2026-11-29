/* ===== Fonti: riferimenti biblici e pubblicazioni di jw.org =====
   - I riferimenti come «Ne 2:11» diventano link al versetto nella Traduzione del Nuovo Mondo (edizione per lo studio) su jw.org.
   - Le pubblicazioni hanno il link alla Biblioteca online Watchtower (wol.jw.org). I numeri dei documenti sono gli stessi
     in tutte le lingue; titoli e numeri sono stati controllati sulla Biblioteca online (28/11/2026).
     Solo la Guida alle ricerche (1204405) non si è aperta durante il controllo. */

export const BOOKS={Ne:['Neemia',16,'neemia'],Est:['Ester',17,'ester'],De:['Deuteronomio',5,'deuteronomio'],Nu:['Numeri',4,'numeri']};
export function verseUrl(b,ch,v){const B=BOOKS[b];return `https://www.jw.org/it/biblioteca-digitale/bibbia/bibbia-per-lo-studio/libri/${B[2]}/${ch}/#v${B[1]}${String(ch).padStart(3,'0')}${String(v).padStart(3,'0')}`;}

const WOL=id=>`https://wol.jw.org/it/wol/d/r6/lp-i/${id}`;
const CERCA=q=>`https://wol.jw.org/it/wol/s/r6/lp-i?q=${encodeURIComponent(q)}`;
export const PUB={
 neemia:  {t:'Perspicacia nello studio delle Scritture, vol. 2, voce «Neemia»',u:WOL(1200003212)},
 libro:   {t:'Perspicacia nello studio delle Scritture, vol. 2, voce «Neemia, Libro di»',u:WOL(1200003213)},
 w06:     {t:'La Torre di Guardia, 1° febbraio 2006, pp. 8-11, «Punti notevoli del libro di Neemia»',u:WOL(2006082)},
 w86:     {t:'La Torre di Guardia, 15 febbraio 1986, pp. 25-26, «La vera adorazione trionfa» (Neemia 1:1–13:31)',u:WOL(1986127)},
 si:      {t:'«Tutta la Scrittura è ispirata da Dio e utile», pp. 88-91, «Libro biblico numero 16: Neemia»',u:WOL(1101990077)},
 guida:   {t:'Guida alle ricerche per i Testimoni di Geova (edizione 2019), Neemia',u:WOL(1204405)},
 coppiere:{t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Coppiere»',u:WOL(1200001087)},
 w10:     {t:'La Torre di Guardia, 1° luglio 2010, p. 9, «Lo sapevate?» (il coppiere del re)',u:WOL(2010485)},
 porta:   {t:'Perspicacia nello studio delle Scritture, vol. 2, voce «Porta» (anche la Porta dei Pesci)',u:WOL(1200001617)},
 casa:    {t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Casa» (tetti piani con parapetto, De 22:8)',u:WOL(1200002095)},
 musica:  {t:'Perspicacia nello studio delle Scritture, vol. 2, voce «Musica»',u:WOL(1200003137)},
 corno:   {t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Corno»',u:WOL(1200002080)},
 artaserse:{t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Artaserse»',u:WOL(1200000389)},
 corona:  {t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Corona»',u:WOL(1200001078)},
 sacerdote:{t:'Perspicacia nello studio delle Scritture, vol. 2, voce «Sacerdote»',u:WOL(1200003553)},
 elul:    {t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Elul»',u:WOL(1200001343)},
 chislev: {t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Chislev»',u:WOL(1200000960)},
 susa:     {t:'Perspicacia nello studio delle Scritture, vol. 2, voce «Susa»',u:WOL(1200004102)},
 calendario:{t:'Perspicacia nello studio delle Scritture, vol. 1, voce «Calendario»',u:WOL(1200000866)}};

/* pubblicazioni da approfondire per ogni obiettivo del gioco */
export const SRC={
 o1:['libro','chislev','calendario'],o2:['coppiere','w10'],o2b:['coppiere','w10','w86'],o3b:['susa','neemia'],o3:['neemia','artaserse'],
 o4:['porta','neemia'],o5:['porta','w06'],o6:['porta'],o6b:['porta'],
 o7:['porta','w06'],o8:['w06','neemia'],o9:['corno','w06'],
 o10:['neemia','w06'],o11:['neemia','w06'],o11b:['sacerdote','neemia'],o11c:['porta'],
 o12:['porta','elul','calendario'],finale:['musica','w06']};
/* fonti dell'ambientazione (case, abiti, strumenti) */
export const AMBIENTE=['susa','casa','corona','corno','musica'];
export const GENERALI=['neemia','libro','w06','w86','si','guida'];

const ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function pubLink(k){const p=PUB[k];return p?`<a href="${p.u}" target="_blank" rel="noopener">${ESC(p.t)}</a>`:'';}
export function pubList(keys){return `<ul class="fonti">${keys.filter(k=>PUB[k]).map(k=>`<li>${pubLink(k)}</li>`).join('')}</ul>`;}

/* trasforma nel testo di un elemento i riferimenti biblici (Ne 1:3; 2:4-5, 8) in link con il nome del libro per esteso */
const SEG=String.raw`\d+(?::\d+)?(?:[-–]\d+(?::\d+)?)?`;
const RX=new RegExp(String.raw`\b(Ne|Est|De|Nu) (${SEG}(?:[;,] ?${SEG})*)`,'g');
function chapUrl(b,ch){const B=BOOKS[b];return `https://www.jw.org/it/biblioteca-digitale/bibbia/bibbia-per-lo-studio/libri/${B[2]}/${ch}/`;}
function refNodes(text){const out=[];let last=0,m;RX.lastIndex=0;
 while((m=RX.exec(text))){if(m.index>last)out.push(document.createTextNode(text.slice(last,m.index)));
  const b=m[1],full=BOOKS[b][0];let ch=null,hasVerse=false;const parts=m[2].split(/([;,] ?)/);
  parts.forEach((seg,i)=>{if(i%2){out.push(document.createTextNode(seg));return;}
   const mm=seg.match(/^(\d+)(?::(\d+))?/);let url,lab;
   if(mm[2]){ch=+mm[1];hasVerse=true;url=verseUrl(b,ch,+mm[2]);lab=seg;}
   else if(hasVerse&&parts[i-1]&&parts[i-1].startsWith(',')){url=verseUrl(b,ch,+mm[1]);lab=seg;}   // «2:4, 8» → versetto 8 dello stesso capitolo
   else{ch=+mm[1];hasVerse=false;url=chapUrl(b,ch);lab=seg;}
   const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.className='ref-link';a.textContent=(i===0?full+' ':'')+lab;a.title='Leggi su jw.org';out.push(a);});
  last=RX.lastIndex;}
 if(last<text.length)out.push(document.createTextNode(text.slice(last)));return out;}
export function linkRefs(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;if(!p||p.closest('a,button,select,option,label,script,style'))return NodeFilter.FILTER_REJECT;RX.lastIndex=0;return RX.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
 const list=[];while(w.nextNode())list.push(w.currentNode);for(const n of list){const f=document.createDocumentFragment();refNodes(n.nodeValue).forEach(x=>f.appendChild(x));n.parentNode.replaceChild(f,n);}}
/* primo versetto di un riferimento come «Ne 1:3 (prima parte)» */
export function firstVerse(ref){const m=String(ref).match(/(Ne|Est|De|Nu) (\d+):(\d+)/);return m?{b:m[1],ch:+m[2],v:+m[3],name:BOOKS[m[1]][0],url:verseUrl(m[1],+m[2],+m[3])}:null;}
export function fullRef(ref){return String(ref).replace(/\b(Ne|Est|De|Nu) /g,(m,b)=>BOOKS[b][0]+' ');}
