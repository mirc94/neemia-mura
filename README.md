# Neemia e le mura di Gerusalemme

Escape room 3D esplorabile nel browser. Il giocatore è uno scriba al servizio di Neemia e lo aiuta a ricostruire le mura di Gerusalemme, seguendo in ordine il racconto di Neemia 1:1–7:1 e l'inaugurazione di Neemia 12.

Nomi, luoghi, date e riferimenti seguono la Traduzione del Nuovo Mondo (edizione per lo studio) e le pubblicazioni di jw.org. Le battute bibliche nel gioco sono ancora segnaposto da sostituire con il testo della TNM.

## Giocare

- Online: https://mirc94.github.io/neemia-mura/ (dopo aver attivato GitHub Pages)
- Comandi: `W A S D` o frecce per muoversi, mouse per guardare, `E` per interagire, `J` diario e aiuti, `M` mappa, `Maiusc` per correre.
- Su telefono e tablet: levetta in basso a destra per camminare (spinta fino in fondo per correre), un secondo dito trascinato sulla scena per girarsi e guardare, pulsante «Usa» in basso a sinistra o tocco breve sulla scena per interagire.
- La partita si salva da sola sul dispositivo; nella schermata iniziale compare «Continua la partita».
- Il pulsante «Grafica» in alto a destra regola la qualità (alta, media, bassa).

## Struttura

| Percorso | Contenuto |
| --- | --- |
| `index.html` | Pagina, interfaccia e schermata iniziale |
| `css/style.css` | Stile dell'interfaccia |
| `js/game.js` | Motore, zone, personaggi, enigmi e testi |
| `assets/textures/` | Texture di pietra, pietrame, terra, intonaco, legno (fotografiche, Poly Haven, CC0: vedi `CREDITS.md`) e legno carbonizzato (generato) |
| `assets/models/` | Modelli 3D CC0 di Poly Haven (massi, arbusti, cesta, ciotola, melagrane, sgabello, tavolo) in `.glb` leggeri: vedi `CREDITS.md` |
| `assets/sky/` | Cieli fotografici HDRI di Poly Haven (CC0) per giorno, tramonto e notte, preparati da `tools/fetch_sky.py` |
| `tools/optimize_models.sh` | Semplifica i modelli e riduce le texture per il browser (usato dal workflow) |
| `tools/fetch_textures.py` | Scarica e adatta le texture Poly Haven; si avvia dal workflow «Scarica texture (Poly Haven)» in Actions |
| `tools/gen_textures.py` | Script che genera la texture del legno carbonizzato: `python3 tools/gen_textures.py` (richiede numpy, Pillow, scipy) |
| `vendor/three/` | Three.js r165 e solo i moduli usati: post-produzione, cielo, unione di geometrie (licenza MIT) |

## Provare in locale

Il gioco usa moduli JavaScript, quindi va aperto da un piccolo server, non con doppio clic sul file:

```
python3 -m http.server 8000
```

poi aprire http://localhost:8000.

## Pubblicazione

Ogni modifica sul ramo `main` viene pubblicata automaticamente su GitHub Pages dal workflow in `.github/workflows/pages.yml`.

## Suoni

Tutti i suoni sono generati nel browser con la Web Audio API (`js/sound.js`): nessun file audio.

- Ambienti: cantiere (vento, martelli, scalpelli, voci lontane), palazzo di Susa (brusio e bracieri), notte (grilli e vento), città (vento, uccelli, voci). Bracieri, fuochi e cantieri hanno una posizione nello spazio.
- Passi diversi su terra, pietrisco (macerie) e lastricato (pavimenti).
- Corno di montone (shofar) per l'enigma del segnale (Ne 4:18-20).
- Finale (Ne 12:27): coro senza parole, arpe, strumenti a corda e cembali. **Invenzione del gioco**: la musica dell'epoca non ci è nota; è una ricostruzione libera nel modo misolidio di re.
- Pulsante «Audio: sì/no» in alto a destra; la scelta viene ricordata.

## Regia e voce

- **Inquadrature d'apertura**: la prima volta che si entra in un atto, la camera sorvola la zona e finisce negli occhi del giocatore, con il titolo dell'atto e bande nere. Si salta con un tocco o un tasto. Tra una zona e l'altra c'è una dissolvenza in nero. Per i test automatici: `index.html?nocine`.
- **Tramonto nell'enigma 12**: il sole scende davvero in circa 9 minuti di gioco; luce, cielo e nebbia cambiano con lui. **Invenzione del gioco**, senza penalità: il sole si ferma sull'orizzonte finché la porta non è montata, poi tramonta durante l'inaugurazione.
- **Voce narrante**: legge le battute con la sintesi vocale del dispositivo (voci italiane del sistema o del browser; la qualità dipende dal dispositivo). Mentre parla, ambiente e musica si abbassano. Si spegne da «Opzioni → Voce».
- Grafica, Audio e Voce sono nel menu «Opzioni» in alto a destra.

## Citazioni bibliche, indizi e fonti

- **Testo della Traduzione del Nuovo Mondo**: il gioco non contiene il testo biblico. I 29 passi citati sono elencati in `js/tnm.js` (Ne 3:3 e l'inizio di Ne 2:20 sono già inseriti, verificati su jw.org, perché servono agli enigmi), ognuno con il link al versetto su jw.org: basta copiare il testo e incollarlo tra i due accenti gravi. Finché una voce è vuota, il riquadro blu mostra un riassunto dichiarato come tale e il pulsante «Leggi … su jw.org». Prima di pubblicare il gioco con il testo incollato, verifica le condizioni d'uso di jw.org.
- L'enigma 12 costruisce i pezzi dell'architrave dall'inizio di Ne 2:20 in `js/tnm.js`.
- **Riferimenti**: ogni riferimento come «Ne 2:11» nelle battute, negli indizi e negli enigmi diventa un link al versetto (TNM, edizione per lo studio) con il nome del libro per esteso.
- **Indizi negli enigmi**: in ogni enigma c'è il pulsante «Mostra un indizio»; il terzo è la soluzione. Gli indizi sono gli stessi del Diario.
- **Pubblicazioni**: elenco e link in `js/fonti.js`, visibili da «Fonti e pubblicazioni» (schermata iniziale e Diario), in «Approfondisci su jw.org» dentro ogni enigma e nella schermata finale. Titoli e link a wol.jw.org sono stati controllati sulla Biblioteca online il 28/11/2026 (solo la Guida alle ricerche non si è aperta durante il controllo).

## Introduzioni agli atti e velocità

- All'inizio di ogni atto, dopo l'inquadratura d'apertura, una scheda spiega **dove ti trovi**, **che cosa devi fare** e gli **enigmi dell'atto** in ordine, con i riferimenti biblici. Nell'Atto I c'è anche il percorso dell'intera avventura e i comandi. Dagli atti successivi la scheda ricorda cosa è successo finora. Si può rileggere dal Diario («Introduzione dell'atto»).
- Il personaggio cammina più piano: 2,8 m/s (prima 4,2) e corre a 4,6 m/s (prima 7).

## Modalità Facile e Studioso

- Si sceglie nella schermata iniziale e si cambia quando vuoi da «Opzioni → Modalità». La scelta viene ricordata.
- **Studioso**: il gioco com'era, senza aiuti visivi; gli indizi restano a richiesta nel Diario e dentro gli enigmi.
- **Facile**: una freccia dorata in alto indica la direzione e la distanza della meta successiva, con una scritta che dice cosa fare (per esempio «Parla con Hanàni · 12 m»); sopra la meta gira un segno dorato visibile anche attraverso i muri. La freccia porta al punto dell'enigma, non ne rivela la soluzione. Le mete di ogni obiettivo sono in `GUIDE` dentro `js/game.js`.

## Versetti negli enigmi

Ogni enigma (e il registro del coppiere) si apre con un riquadro: **Che cosa devi fare**, in una frase, e **il versetto dell'enigma** con il riferimento cliccabile. Se il testo TNM di quel versetto è incollato in `js/tnm.js` compare il testo; altrimenti un riassunto fedele, segnato come tale. In fondo a `js/tnm.js` ci sono le voci dei versetti degli enigmi (Ne 1:1, 2:1, 2:7, 2:13-15, Ne 3, 4:6, 6:2-8, 6:15, Nu 18:7) con il link a ciascuno. I versetti e i compiti sono in `VERSI` dentro `js/game.js`.

## Cortile regale e porta del re (Atto I)

Il cortile del palazzo di Susa segue Ester 1:5-6: colonne di marmo con anelli d'argento, tende bianche e azzurre su corde di porpora, pavimento a mosaico di porfido, marmo, madreperla e marmo nero. Le pareti hanno fregi di mattoni smaltati con leoni e arcieri e merli a gradini; la porta del re ha due torri, stipiti e cornice di pietra, battenti di cedro con borchie di bronzo, stendardi, un portico con colonne persiane, bracieri e guardie. Fonte per i materiali: Perspicacia, voce «Susa» (mattoni smaltati, capitelli di marmo, cedro, oro). Disposizione e forma della porta sono una ricostruzione del gioco. Tre punti da esaminare: la nota sul cortile (tavoletta sul piedistallo, con il link a Ester 1:5-6 su jw.org), le tende (Est 1:5-6) e la porta del re (Est 2:19, 21).

## Voce del narratore

- La voce legge **solo l'introduzione di ogni atto** (titolo, «Finora», dove ti trovi, cosa devi fare ed enigmi). Dialoghi, enigmi e note non vengono letti.
- È una voce maschile registrata, generata con **Kokoro**, voce «im_nicola», velocità 0,92 (modello con licenza Apache 2.0). I file sono in `assets/voice/narratore/`, uno per atto; se un file manca, legge la voce del dispositivo.
- Se cambi i testi delle introduzioni (`BRIEF` in `js/game.js`), rigenera la voce da GitHub: Actions → «Voce del narratore» → Run workflow con modo «tutto».
- La voce si spegne da «Opzioni → Voce» o con «Audio: no».

## Piantina dell'atto

Il pulsante «Mappa (M)» mostra la piantina della zona in cui ti trovi, con il titolo dell'atto. È disegnata dal gioco stesso, quindi corrisponde sempre al luogo: muri ed edifici, pavimenti, nomi dei luoghi, persone con cui parlare (arancio), punti da esaminare (blu), la tua posizione e direzione (freccia rossa), il nord e la scala in metri. In modalità Facile segna anche la meta successiva. Gli spostamenti tra le zone già visitate sono in «Vai in un'altra zona».

## Personaggi e vita in città

- **Personaggi**: sandali, orecchie, sopracciglia e bocca; gli israeliti portano un mantello con le frange e il cordone azzurro (Nu 15:38), i persiani no. Chi sta fermo respira, sposta il peso e si guarda intorno; chi parla nel dialogo gesticola, annuisce e muove la bocca. Chi cammina ha un passo vero (piedi alterni, braccia che oscillano) e si ferma a ogni capo del percorso come per posare il carico.
- **Cantiere (Atto III)**: muratori con il martello nei punti da cui vengono i colpi, portatori di ceste di pietre (Ne 4:10, 17), le figlie di Sallùm al lavoro (Ne 3:12, con un punto da osservare), un asino carico e uno condotto da un uomo, un gregge con il pastore fuori dalla Porta delle Pecore (Ne 3:1), fumo dai focolari delle case.
- **Residenza e tempio (Atto IV)**: un asino legato, persone che portano ceste, fumo dalle case.
- Con la grafica «bassa» gregge, asino in cammino, alcuni portatori e fumo sono spenti.

## Luce e interni del palazzo (Atto I)

- **Raggi di luce**: un passaggio di post-produzione sfoca verso la sorgente di luce le zone più chiare dell'immagine. Si vedono come fasci nelle sale di Susa (dalle finestre alte) e all'aperto contro il cielo; non agisce sulle fiamme e si spegne di notte e con la grafica «bassa». Nel cantiere i muratori sollevano nuvole di polvere.
- **Ombre più morbide**: le ombre del sole e delle finestre hanno i bordi sfumati (più sfumati con la grafica «alta»).
- **Sole dalle finestre**: nella sala del banchetto la luce entra dalle finestre alte e disegna chiazze sul pavimento; scriptorium e cancelleria hanno una finestra con grata, il fascio di luce e la sua ombra a griglia.
- **Arredi**: soffitti a cassettoni di cedro con rosette dorate, tappeti nello scriptorium e nella cancelleria, tessuti appesi (bianchi e azzurri come in Est 1:6), candelabri di bronzo e lucerne di terracotta, giare, brocche e ciotole.
- **Fregi**: leoni e arcieri dei mattoni smaltati ridisegnati, con criniera a ciocche, vesti ricamate e smalto screpolato.

Fonte per i materiali: Perspicacia, voce «Susa» (cedro, mattoni smaltati, oro). Forme, colori dei tessuti e dei tappeti e disposizione degli arredi sono una ricostruzione del gioco.

## Notte dell'Atto II e mura in rovina

- **Cielo notturno**: cielo dipinto con circa 7000 stelle di grandezze e colori diversi che brillano piano, la Via Lattea e la luna con il suo alone, bassa sopra la valle. La foto del cielo serve solo per la luce ambiente. La fase e la posizione della luna sono una scelta del gioco.
- **Lanterna**: luce calda più debole, tenuta in mano all'altezza del fianco, con una fiamma che oscilla e ombre morbide.
- **Foschia**: strati di nebbia che si muovono lentamente nelle valli di Hinnom e del Chidron, e un velo basso fuori dalle mura.
- **Brecce (Ne 1:3; 2:13)**: i bordi del muro sono spezzati a gradoni di conci squadrati, molti anneriti dal fuoco; nel varco restano i corsi più bassi e intorno ci sono conci caduti e fuliggine sulle pareti.
- **Macerie**: ogni cumulo ha un dosso di terra e calcinacci con pietre e conci spezzati; anche il blocco di macerie della Porta della Fonte è fatto così.
- **Porte bruciate (Ne 1:3; 2:13)**: della Porta dei Mucchi di Cenere restano cardini di ferro e mozziconi di assi carbonizzate, con un battente caduto a terra; la Porta della Fonte ha battenti carbonizzati, uno storto sul cardine; davanti alla Porta della Valle c'è una catasta di travi bruciate e cenere.

Forma delle brecce, numero dei conci e aspetto delle porte sono una ricostruzione del gioco.

## Acqua, vegetazione e interfaccia

- **Piscina del Re**: l'acqua è in parte trasparente: si vedono il fondo e sette pesci che nuotano lenti, e riflette di più il cielo (luna e stelle). I pesci sono un dettaglio del gioco.
- **Alberi**: accanto agli ulivi ci sono palme da dattero (alcune con i grappoli di datteri) e fichi dalle foglie lobate. Ne 8:15 nomina rami d'olivo e di palma; il fico è tra i frutti del paese in De 8:8. Due palme stanno vicino alla Fonte della Grossa Serpe e due vicino alla Piscina del Re.
- **Fiori secchi**: ciuffi di steli d'avena, cardi sbiaditi e ombrelle secche ai piedi delle mura e attorno ai cumuli di macerie.
- **Pergamena e sigilli**: le schede (enigmi, Diario, dialoghi, fonti) sono su pergamena con bordi bruniti; le schede degli enigmi hanno un sigillo di cera rossa con nastri, il Diario un sigillo bruno. Pergamena e sigilli sono disegnati dal codice, senza immagini esterne.
- **Icone dell'inventario**: ogni oggetto ha un'icona disegnata (lettere col sigillo, chiave, coppa, legname, mappa, regolo per le misure, sbarre, serratura, spada).

## Vento e gente di Gerusalemme

- **Vento**: un unico vento con raffiche lente muove l'erba, gli ulivi, le fronde delle palme, i fichi e i fiori secchi; le tende del cantiere, le bancarelle e i drappi del cortile di Susa sbattono di più durante le raffiche. All'aperto, di giorno e al tramonto, folate di polvere attraversano il terreno. Anche il suono del vento sale e scende con le raffiche. Dentro le sale di Susa il vento quasi non si sente.
- **Atto IV, la città al lavoro**:
  - due famiglie rifiniscono un tratto di muro davanti alle loro case (Ne 3:23, 28-30): il padre posa le pietre, la madre impasta la malta, un figlio porta le pietre;
  - tre bambini portano l'acqua in giare dal pozzo ai cantieri;
  - due donne macinano il grano con la macina a mano (De 24:6);
  - due bancarelle vendono fichi, datteri, melagrane, uva e pane (in Ne 13:15-16 a Gerusalemme si vendono fichi, uva, vino e pesce), con il venditore seduto e un cliente che tratta.

Persone, gesti, il pozzo e le bancarelle sono una ricostruzione del gioco.

## Animali e cantiere che avanza

- **Animali** (dettagli del gioco):
  - rondini che sfrecciano basse lungo le mura, nel cortile di Susa e sul tempio, più numerose al tramonto;
  - piccioni posati sulle mura e a terra, che beccano e ogni tanto volano su un altro posatoio;
  - un falco che plana in cerchi larghi sopra la valle;
  - gatti seduti o che passeggiano tra le case (anche di notte vicino alla Fonte), cani randagi che annusano o dormono vicino ai fuochi e alle bancarelle;
  - di notte restano i grilli già presenti nell'audio.
- **Cantiere che avanza**:
  - Atto II (notte): mura in rovina con brecce e porte bruciate (Ne 2:13);
  - Atto III: le mura sono a metà altezza (Ne 4:6), con l'ultimo corso di pietre ancora in posa sulla malta fresca, impalcature di pali legati con corde, scale, due carrucole con un cesto di pietre che sale e scende, mucchi di pietre e vasche di malta;
  - Enigma 12 (tramonto): le mura sono alte e merlate (Ne 6:1, 15); resta un'ultima impalcatura da smontare.

Altezze, impalcature e carrucole sono una ricostruzione del gioco.

## Superfici più ricche

- **Pietra delle mura e delle case**: crepe sottili, licheni gialli e grigio-verdi più fitti sui lati in ombra, croste chiare, muschio scuro e umidità alla base, sporco schizzato dal terreno. Vale anche per i conci delle brecce e dei cantieri.
- **Case di mattoni crudi intonacati di fango**: crepe da ritiro a rete, fili di paglia nell'impasto, chiazze di intonaco cadute che scoprono i mattoni crudi, colature della pioggia e sporco in basso.
- **Legno consumato**: soglie di legno lisciate e più chiare al centro dove si cammina, con sporco agli angoli, sulle porte delle case, nel palazzo di Susa, nella residenza e nella casa di Semaia; battenti delle case con le assi, le traverse, lo sporco in basso e il legno scurito dove la mano spinge.

I dettagli sono calcolati sulla scheda grafica a partire da un'unica texture di rumore, senza immagini nuove; con la grafica «bassa» sono spenti. Posizioni di crepe e licheni sono una ricostruzione del gioco.

## Ora del giorno per ogni atto

| Atto | Ora | Come si vede |
|---|---|---|
| I – Susa | pomeriggio | sole basso da ovest-sud-ovest: entra dalle finestre a sud della sala e da quella ovest dello scriptorium; dalla finestra est della cancelleria entra solo la luce fredda del cielo; ombre lunghe nel cortile |
| II – Gerusalemme | notte | luna, stelle, lanterna |
| III – Cantiere nord | alba | sole appena sorto a est, luce rosata e ombre lunghe e morbide, aria fredda e azzurrina, banchi di foschia fuori dalle mura e un velo sul cantiere, raggi di luce nella foschia (Ne 4:21: si lavorava «dall'alba finché uscivano le stelle») |
| IV – Residenza e tempio | mezzogiorno | sole quasi a picco, luce dura, ombre corte e nette, l'aria che tremola per il calore vicino all'orizzonte |
| Enigma 12 | tramonto | come prima |

Il titolo dell'atto in alto mostra l'ora. Tranne l'alba dell'Atto III, le ore sono una scelta del gioco.

## Fiamme vere

- **Fiamme animate**: le fiamme di bracieri, lampade a muro, lucerne, candelabri e fuochi del cantiere non sono più coni fissi ma lingue di fuoco che ondeggiano, si sfrangiano e cambiano colore dal nucleo giallo ai bordi rosso-arancio; sono sempre rivolte verso chi guarda.
- **Scintille**: dai bracieri, dalle fiaccole e dai fuochi del cantiere (dopo l'enigma dei segnali) salgono scintille che il vento piega e che si spengono salendo.
- **Fumo**: i bracieri, le fiaccole e i fuochi fanno un filo di fumo.
- **Luce che tremola**: ogni fuoco cambia intensità in modo irregolare e la sua luce si sposta di qualche centimetro, così ombre e riflessi si muovono sulle pareti.
- **Fiaccole**: al tramonto dell'Enigma 12 sono accese le fiaccole alla Porta dei Pesci e sulle due torri (Ne 4:22 parla della guardia di notte). Nell'Atto II non ci sono fiaccole, perché Neemia ispeziona le mura di nascosto (Ne 2:12-16).

Forme delle fiaccole e loro posizione sono una ricostruzione del gioco.

## Suono nello spazio

- **Eco degli ambienti**: nella grande sala di Susa i passi, le voci e i bracieri hanno un'eco lunga; nello scriptorium, nella cantina, nella cancelleria e nelle stanze della residenza e della casa di Semaia il riverbero è breve; nei cortili c'è una piccola eco dai muri; all'aperto il suono è quasi asciutto. Il passaggio da un ambiente all'altro è graduale.
- **Suoni dietro i muri**: voci, fuochi e colpi di scalpello che stanno dietro un muro o una casa si sentono attutiti (più piano e senza acuti); dietro due muri ancora di più.
- **Da dove viene il suono**: le voci vengono da punti precisi (gli invitati nella sala di Susa, le persone alle tende del cantiere, i clienti alle bancarelle, le famiglie al lavoro, le donne alla macina, i bambini che giocano) e i colpi di martello e scalpello dai muratori. Con la grafica «alta» il suono usa l'ascolto in 3D (HRTF), che con le cuffie distingue anche davanti e dietro.
- Le voci restano senza parole, come prima.

## Oggetti in mano

- **Lanterna** (Atto II, di notte): si vede in basso a destra, appoggiata sul palmo, con la fiamma della lucerna dentro; oscilla mentre si cammina e si gira; la sua luce parte dalla fiamma. Vicino a un muro la mano si abbassa, così la lanterna non entra nella pietra.
- **Lettere del re** (dopo l'Atto I): con il tasto **L**, o toccando «Lettere del re» nell'inventario, Neemia apre il rotolo con il sigillo rosso e lo tiene davanti con le due mani; si ripone con L. Sono le lettere per i governatori e per Asaf, custode del parco del re (Ne 2:7-8).
- **Spada alla cintura** (dopo l'enigma «Il tratto aperto»): appesa al fianco sinistro, si vede guardando in basso, nel cantiere e in città (Ne 4:18: i costruttori lavoravano con la spada alla cintura).

Gli oggetti in mano sono disegnati in un passaggio separato, con una luce propria, dopo il mondo. La forma della lanterna e della spada è una ricostruzione del gioco.

## Personaggi 3D

Sedici tipi di personaggi ora sono modelli 3D (in `assets/characters/`):

| File | Personaggio | Dove |
|---|---|---|
| `re_artaserse.glb` | Re Artasèrse | Atto I, sala del trono |
| `regina.glb` | Regina (Ne 2:6) | Atto I, accanto al re |
| `neemia_coppiere.glb` | Neemia coppiere | Atto I, scriptorium |
| `hanani.glb` | Hanàni (Ne 1:2-3) | Atto I, scriptorium |
| `uomo_di_giuda.glb` | i due uomini di Giuda | Atto I, scriptorium |
| `neemia_governatore.glb` | Neemia governatore | Atto III, cantiere |
| `uomo_di_giuda_2.glb` | il secondo uomo di Giuda | Atto I, scriptorium |
| `scorta.glb` | i soldati di scorta (Ne 2:9) | Atto I, cortile di Susa |
| `scriba.glb` | lo scriba in piedi dell'archivio | Atto I, scriptorium |
| `tobia.glb` | Tobia l'ammonita (Ne 4:3) | Atto III, fuori dalle mura |
| `semaia.glb` | Semaia (Ne 6:10) | Atto IV, casa di Semaia |
| `suonatore_corno.glb` | il suonatore di corno (Ne 4:20) | Atto III ed Enigma 12 |
| `messaggero.glb` | i tre messaggeri | Atto III |
| `costruttore.glb` | i muratori (si piegano a ritmo come chi batte la pietra) | Atti III e IV |
| `portatore.glb` | i portatori di ceste (sobbalzano a ogni passo) | Atti III e IV |
| `guardia_mura.glb` | guardie dietro le mura (Ne 4:13) e in cima alle mura al tramonto (Ne 4:22) | Atto III ed Enigma 12 |
| `sanballat.glb` | Sanballat l'oronita, fuori dalle mura accanto a Tobia; deride i costruttori (Ne 4:1-2) | Atto III |
| `ghesem.glb` | Ghesem l'arabo, con Sanballat e Tobia (Ne 2:19) | Atto III |
| `giudei_poveri.glb` | un uomo e una donna davanti alla residenza: il grido del popolo (Ne 5:1-5) | Atto IV |
| `levita_cantore.glb` | quattro leviti cantori sulle mura vicino alla Porta dei Pesci (Ne 12:27, 31) | finale |

I file originali (circa 28 MB e 4,8 milioni di triangoli ciascuno) sono stati alleggeriti con glTF-Transform: circa 48.000 triangoli, texture 1024 px in WebP, compressione meshopt. Ogni personaggio pesa 0,5–0,85 MB e si carica solo quando entra in scena. Accanto a ciascuno c'è una versione leggera (`_lo.glb`, circa 6.000–12.000 triangoli, texture 512) usata quando il personaggio è a più di 14 m: così un atto affollato resta fluido anche su computer meno potenti. La decodifica dei modelli avviene fuori dal thread principale. I modelli non hanno scheletro: nel gioco respirano appena e si girano verso il giocatore quando ci parla. Se un file manca, resta la figura semplice di prima. I modelli sono in piedi: i personaggi seduti (i due scribi alla scrivania) restano figure semplici finché non c'è un modello seduto.

Per alleggerire un nuovo modello:

```
gltf-transform optimize originale.glb personaggio.glb --simplify-ratio 0.01 --simplify-error 0.01 --texture-compress webp --texture-size 1024 --compress meshopt
gltf-transform simplify personaggio.glb tmp.glb --ratio 0.13 --error 0.02
gltf-transform resize tmp.glb tmp2.glb --width 512 --height 512
gltf-transform meshopt tmp2.glb personaggio_lo.glb
```
(il rapporto di semplificazione del primo comando va scelto in modo da arrivare a circa 48.000 triangoli)

**Scelte di gioco (nuovi personaggi):** la posizione di Sanballat e Ghesem fuori dal fossato e quella dei Giudei poveri davanti alla residenza sono invenzioni di scena; i testi rimandano a Ne 2:19, 4:1-2 e 5:1-5. I leviti cantori compaiono sulle mura soltanto quando parte il finale: nel racconto biblico l'inaugurazione delle mura (Ne 12:27-43) avviene dopo il completamento (Ne 6:15), quindi il gioco li mostra come anticipazione di quella festa.

### Animazioni con scheletro (Meshy)

Tutti i personaggi in piedi hanno scheletro e movimenti veri, tranne il suonatore di corno (Meshy non riesce a stimarne la posa per via del corno alzato: resta il modello statico). Il **costruttore** è stato il primo personaggio con scheletro e movimenti veri, fatti con Meshy (rigging automatico più animazioni dal catalogo):

| Clip | Origine | Uso nel gioco |
|---|---|---|
| `idle` | catalogo Meshy «Idle» | personaggio fermo |
| `walk` | camminata inclusa nel rigging | personaggio in movimento |
| `work` | catalogo Meshy «Male Bend Over Pick Up» | costruttori al lavoro sulle mura |

Le tre clip stanno in un unico file, `assets/characters/costruttore_anim.glb` (circa 0,7 MB, 20.000 triangoli). Viene caricato con `SkeletonUtils.clone` e animato da un `AnimationMixer`; oltre 30 m dal giocatore l'animazione si aggiorna 10 volte al secondo invece che a ogni fotogramma. Se il file non si carica, il gioco torna al modello statico con il movimento simulato. Per aggiungere altri personaggi animati basta inserire il loro id in `ANIMGLB`.

Gli altri 17 personaggi (`<id>_anim.glb`, 0,45–0,86 MB ciascuno) hanno le clip `idle` (catalogo Meshy «Idle») e `walk` (inclusa nel rigging); i portatori passano dalla camminata alla posa ferma quando si fermano. La clip «Idle» di Meshy tiene il bacino ruotato di circa 43°: `uprightClip()` la riporta di fronte al caricamento. Per Hanàni, i due uomini di Giuda e Tobia, il cui modello originale non si lasciava semplificare, è stata usata la semplificazione «sloppy» di meshoptimizer (~23.000 triangoli). Giudei poveri (due persone nello stesso modello) restano statici.

Preparazione: modello originale ridotto a ~100.000 triangoli (limite Meshy per il rigging: 300.000), rigging, clip unite in un solo file con uno script `@gltf-transform/core`, poi `gltf-transform optimize --simplify-ratio 0.2 --texture-compress webp --texture-size 1024 --compress meshopt`.

Con la qualità grafica **bassa** il gioco usa i modelli statici (con il movimento simulato) invece di quelli con scheletro, per non appesantire i dispositivi più deboli.


### Oggetti tenuti in mano (lance, bastoni, coppa, rotolo, cesta, scudo, lira)

Meshy fonde gli oggetti con il corpo in un'unica maglia, così con lo scheletro automatico lance e bastoni si piegavano insieme alle gambe e al mantello. Ora ogni oggetto è legato in modo rigido a un solo osso (script `tools/personaggi/rigid.mjs`, configurazione `tools/personaggi/props.json`):

| Personaggio | Oggetto | Legato a |
|---|---|---|
| Re Artasèrse, Hanàni | bastone | osso `Prop_RightHand`: segue la mano ma resta dritto |
| Neemia governatore, Scorta | lancia | `Prop_RightHand` (dritta); spada alla cintura su `Hips` |
| Neemia coppiere | coppa | `RightHand` |
| Scriba | rotolo | metà `RightHand`, metà `LeftHand` |
| Semaia | ciotola | `RightHand` |
| Portatore | bastone; cesta sulla spalla | `RightHand`; `LeftHand` |
| Guardia sulle mura | lancia; scudo | `RightHand`; `LeftForeArm` |
| Levita cantore | lira | `LeftHand` |
| Costruttore | martello; pietra; coltello alla cintura | `RightHand`; `LeftHand`; `Hips` |

Come funziona: i vertici dell'oggetto si trovano con una retta adattata all'asta (riadattata più volte per seguirla fino in fondo) o con un riquadro; i triangoli che collegavano l'oggetto alle vesti vengono tolti, perché altrimenti si stirano come una membrana. Nel gioco `HOLD` toglie dalle clip le tracce di spalla, braccio e mano che reggono l'oggetto, così il braccio resta nella posa in cui tiene l'oggetto invece di dondolare; per i bastoni e le lance dritte l'osso `Prop_RightHand` viene spostato a ogni fotogramma sulla posizione della mano senza prenderne la rotazione.

Restano da sistemare l'arco di Ghesem e l'arco con la faretra della guardia, portati sulla schiena: nei personaggi fermi il movimento è minimo.

## Oggetti 3D modellati (Meshy)

17 oggetti generati con Meshy e ridotti per il web (`assets/props/`, 4,3 MB in tutto: saldatura dei vertici, semplificazione a 4.000–16.000 triangoli, texture WebP 512–1024 px, compressione meshopt). Lancia, spada e scala sono state anche raddrizzate in verticale (script `tools/props/align.mjs`: asse principale → +Y).

Il gioco li carica solo quando servono (`prop()` in `js/game.js`). Finché il modello non è arrivato, o se il caricamento non riesce, resta la forma semplice di prima.

| Modello | Dove | Riferimento |
|---|---|---|
| `battenti_porta_pesci` | Porta dei Pesci, dopo l'enigma 12 | Ne 3:3; 7:1 |
| `travi_bruciate` | rovine lungo le mura, Atto II | Ne 1:3; 2:13 |
| `cumuli_macerie` | tutti i cumuli di macerie | Ne 4:2, 10 |
| `conci_pietra` | pile di conci del cantiere | Ne 4:2-3 |
| `cesta_macerie` | ceste piene del cantiere | Ne 4:10 |
| `scala_pioli` | scale delle impalcature | — |
| `impalcature` | due tratti di muro in costruzione, Atto III | — |
| `attrezzi_muratore` | accanto ai trogoli della malta | Ne 4:17 |
| `corno_montone` | su uno sgabello accanto al suonatore | Ne 4:18-20 |
| `lancia`, `spada_fodero`, `scudo_rotondo`, `arco_faretra` | appoggiati al muro accanto alle guardie dell'Atto III; la spada anche alla cintura del giocatore | Ne 4:13, 16-18 |
| `trono_re` | sala del trono di Susa | Ne 2:1-6 |
| `colonna_persiana` | sala del trono (8) e portico (2) | — |
| `rotoli_archivio` | due pile davanti agli scaffali dell'archivio | Esd 6:1-2 |
| `rotolo_sigillo` | sul tavolo dello scriba | Ne 2:7-9 |

Scelte di gioco: la posizione delle armi accanto alle guardie, del corno sullo sgabello e degli attrezzi è un'invenzione di scena. Le colonne e i battenti sono stati allungati in altezza per adattarli alla sala e al vano della porta.

## Due versioni: telefono e PC

| Versione | Link | Modelli | Grafica iniziale |
|---|---|---|---|
| **Telefono** | `…/neemia-mura/telefono/` (oppure `?v=telefono`) | `assets/characters`, `assets/props`: personaggi ~20.000 triangoli, texture 1024 px; oggetti 4.000–16.000 triangoli, texture 512–1024 px | media |
| **PC** | `…/neemia-mura/pc/` (oppure `?v=pc`) | `assets/characters_hd`, `assets/props_hd`: personaggi animati ~60.000–70.000 triangoli, statici ~90.000, oggetti 15.000–50.000 triangoli, tutte le texture 1024–2048 px (46 MB in tutto) | alta |

La versione si sceglie nella schermata iniziale («Versione») o in Opzioni › Versione (ricarica la pagina; la partita salvata resta). Senza scelta il gioco usa «telefono» sui dispositivi touch e «PC» sugli altri; la scelta resta salvata nel browser (`neemiaVer`).

Nel codice: `HDSET` elenca i modelli che hanno una copia ad alta risoluzione; `hdLoad()` la carica nella versione PC e, se manca o non si carica, usa quella leggera. Le copie ad alta risoluzione partono dai file originali Meshy (oggetti, personaggi statici) o dai modelli con scheletro già corretti per gli oggetti in mano (personaggi animati); script in `tools/hd/`.

## Luce cotta in Blender (lightmap)

Negli interni del palazzo di Susa (sala del trono, archivio, cantina, cancelleria) e nella residenza di Neemia e nella casa di Semaia la luce indiretta è calcolata una volta con Blender (Cycles) e salvata in una lightmap: rimbalzi della luce dei bracieri e del sole sulle pareti, angoli e sottoscala più scuri, riflessi caldi sul pavimento. La luce diretta resta in tempo reale (ombre, fiamme che tremolano); la luce ambiente uniforme di queste zone è abbassata, perché la sostituisce quella calcolata.

| Zona | Superfici | Lightmap PC | Lightmap telefono |
|---|---|---|---|
| A · Susa | 561 | `assets/baked/zoneA.webp` 1024 px | `zoneA_lo.webp` 512 px |
| E · residenza e casa di Semaia | 144 | `zoneE.webp` 1024 px | `zoneE_lo.webp` 512 px |

Procedura (`tools/bake/`):
1. `esporta_zona.py <atto> <uscita>` apre il gioco con Playwright ed esegue `export.js`: triangoli delle superfici statiche in coordinate del mondo, colore medio di ogni materiale, luci della scena. Personaggi, oggetti modellati e superfici trasparenti sono esclusi (gli oggetti modellati restano come ostacoli).
2. `bake.py <prefisso> <risoluzione> <campioni> [cielo] [x0,x1,z0,z1]` (Blender 5.3 come modulo Python `bpy`): ricostruisce la scena, crea le UV della lightmap (proiezione intelligente, densità uniforme, un'unica tavola), ricrea le luci con le stesse unità fisiche di three.js e cuoce la luce diffusa **indiretta** con Cycles (1024 px, 96 campioni: circa 11 minuti per Susa su CPU).
3. `pack.py` riduce il rumore, codifica in sRGB, salva le due risoluzioni e le UV (uint16) con le chiavi delle superfici.

Nel gioco `applyBake()` riconosce ogni superficie dalla sua chiave (numero di vertici, centro e misure nel mondo), le dà la seconda UV (`uv1`) e una copia del materiale con `lightMap` (intensità π/k). In Opzioni › «Luce cotta» si può spegnere per confrontare.


## Ombre negli incavi cotte in Blender (AO) e personaggi più leggeri sul telefono

Tutti i modelli Meshy (18 personaggi animati, 2 statici, 17 oggetti) hanno ora una texture di **occlusione ambientale** cotta in Blender (Cycles, 24 campioni, 2048 px) sul modello pesante originale: pieghe delle vesti, barbe, cinture, fregi e fessure tra le pietre diventano più scuri e danno profondità. Il gioco la usa come `aoMap` (glTF `occlusionTexture`); vale su telefono (1024 o 512 px) e su PC (2048 o 1024 px).

Sul telefono i personaggi animati scendono da circa 20.000 a **12.000 triangoli**: con la normal map originale di Meshy e l'AO cotta dal modello pesante restano quasi uguali alla versione PC.

Perché solo l'AO e non una nuova normal map: i modelli Meshy hanno già una normal map dettagliata, che resta valida anche sul modello semplificato. Una normal map ricotta dal modello pesante (provata sulla scorta, script `tools/dettagli/nbake.py`) non migliorava il risultato e dava macchie dove il modello semplificato si discosta troppo da quello pesante.

Procedura (`tools/dettagli/`): `aobake.py` cuoce l'AO nelle UV del modello pesante, che sono le stesse del modello semplificato perché questo ne deriva; `apply.mjs` la aggiunge al materiale; `run_all.sh` (personaggi) e `run_props.sh` (oggetti e personaggi statici) rifanno tutte le versioni telefono e PC. I file Meshy compressi con meshopt vanno prima decompressi (`decomp.mjs`), perché l'importatore di Blender non li legge.

## Oggetti staccati dal corpo e vesti che si muovono meglio

**Oggetti staccati.** Lance, bastoni, spade, coppa, ciotola, rotolo, cesta, scudo, lira, martello, pietra e coltello non fanno più parte della maglia del corpo: `tools/vesti/split.mjs` ne fa mesh separate («Oggetto_<nome>») legate a un solo osso, e nel gioco `heldPrepare()` le trasforma in oggetti figli di quell'osso (mano, avambraccio, bacino o `Prop_RightHand` per le aste che restano dritte). Così non si deformano mai, e si possono posare e riprendere:

- `heldDrop(gruppo, nome, x, z)` posa l'oggetto a terra nel punto dato;
- `heldTake(gruppo, nome)` lo rimette nella mano.

Quando un personaggio posa ciò che teneva, il braccio torna libero (clip `idle_free`, `walk_free`, senza il blocco del braccio di `HOLD`). Prova nel gioco: nell'Atto III i portatori posano la cesta presso le mura, perché i costruttori prendano le pietre (Ne 4:10), e la riprendono prima di tornare indietro.

**Vesti.** `tools/vesti/smooth.mjs` fa ciò che in Blender fa lo «Smooth» del Weight Paint: smussa i pesi dello scheletro sulla parte bassa di tuniche e mantelli, anche attraverso le cuciture delle UV, e lega di più al bacino la parte alta della veste. Mani, braccia, piedi, testa e oggetti restano esclusi. Risultato: meno stiramenti scuri tra le gambe durante la camminata e meno rigonfiamenti (per esempio la veste del coppiere). Applicato con intensità piena a 13 personaggi con vesti lunghe e moderata al messaggero; scorta, guardia, portatore e costruttore (tuniche corte o calzoni) restano com'erano.

`tools/vesti/build.sh` rifà tutto (vesti, oggetti, AO, versioni telefono e PC) partendo dai modelli con scheletro di Meshy.

## Gesti legati al racconto

I personaggi non stanno solo fermi a respirare: alcuni gesti seguono il racconto. Sono fatti nel codice, sopra l'animazione di Meshy, perché il catalogo di Meshy non ha gesti di preghiera, scrittura o corno e i crediti sono finiti. `gestTick()` aggiunge piccole rotazioni alle ossa di busto, collo, testa e braccia, espresse nello spazio del personaggio (avanti, su, sinistra), e le fa entrare e uscire con dolcezza. Per dare un gesto di una volta: `gesture(gruppo, 'pray', secondi)`.

| Gesto | Chi | Quando | Riferimento |
|---|---|---|---|
| Preghiera silenziosa: capo chino, una mano sul petto | Neemia (Atto I) | quando si sceglie «Prega in silenzio l'Iddio dei cieli» | Ne 2:4 |
| Volto triste: capo e spalle un po' abbassati | Neemia (Atto I) | da quando sa delle mura in rovina finché il re non gli chiede che cosa vuole | Ne 1:4; 2:2 |
| Parlare: cenni del capo e una mano che accompagna le parole | ogni personaggio animato | mentre la sua battuta è sullo schermo | — |
| Scrutare l'orizzonte, con soste | guardie sulle mura | sempre | Ne 4:9, 22 |
| Chinarsi, posare la cesta, rialzarla sulla spalla | portatori (Atto III) | presso le mura | Ne 4:10 |
| Arma nell'altra mano: la lancia resta dritta anche quando si china | portatori | sempre | Ne 4:17 |
| Spada al fianco mentre si lavora | costruttori | sempre | Ne 4:18 |
| Si piega indietro mentre suona | suonatore di corno | quando si suona il segnale | Ne 4:18, 20 |
| Scrive con la penna, con pause per rileggere | scribi seduti a Susa | sempre | — |

Note:

- Nel testo, chi porta i carichi lavora con una mano e con l'altra tiene l'arma (Ne 4:17), mentre chi costruisce ha la spada legata al fianco (Ne 4:18). Per questo la lancia è in mano al portatore (prima aveva un bastone) e il costruttore ha la spada nel fodero alla cintura (prima un coltello). Sono oggetti 3D del gioco (`SWAP` in `game.js`), allineati alla mano o al fianco.
- Il portatore posa e riprende la cesta con un passaggio graduale: il braccio scende mentre si china, la cesta arriva a terra, poi sale di nuovo fino alla spalla.
- Il mantello di Neemia governatore è pesato sul braccio sinistro: muovendo quel braccio si deformerebbe, quindi per lui i gesti usano solo capo e busto.
- **Invenzioni del gioco**: la mano sul petto nella preghiera, le pause della guardia, il modo di chinarsi del portatore e il suonatore che si piega indietro. La Bibbia dice solo che Neemia pregò prima di rispondere al re, che c'erano guardie, che chi portava i carichi teneva l'arma e che il suonatore di corno stava accanto a Neemia.
- **Limiti**: i modelli di Meshy non hanno ossa del viso né forme per la bocca, quindi non ci sono espressioni del volto né labbra che si muovono con la voce. La tristezza di Neemia si vede dalla postura. Il suonatore di corno è un modello senza scheletro (Meshy non è riuscito a stimarne la posa): tiene già il corno alla bocca e può solo piegarsi. Gli scribi alla scrivania sono figure semplici, perché i modelli sono in piedi.

## Gerusalemme con la sua forma (Atto II)

L'ispezione notturna (Ne 2:13-15) ora si svolge su un terreno con il suo rilievo, non più su un piano. `heightC()` in `game.js` descrive la forma:

- dentro le mura la città sale verso nord e verso la collina dell'Ofel;
- fuori dalle mura c'è una scarpata, poi il pendio scende;
- lungo il percorso si parte dalla Porta della Valle, si scende alla Fonte della Grossa Serpe e alla Porta dei Mucchi di Cenere, fino alla Porta della Fonte e alla Piscina del Re, il punto più basso, dove le valli si incontrano;
- oltre le macerie si scende nella valle del Chidron e la si risale verso nord: le mura orientali restano in alto sul pendio, a sinistra. L'atto finisce in fondo a questo tratto (prima finiva appena entrati nella valle);
- intorno a sud e a est ci sono la valle di Innom e il Monte degli Ulivi.

Le quote sono ridotte rispetto al vero (in tutto circa 8 m di dislivello), perché il percorso resti camminabile. Lo spiazzo della Fonte e il fondo della Piscina del Re sono piani. La vista del giocatore, la lanterna, le etichette, gli animali, il segnale della modalità Facile e le inquadrature seguono il terreno. Gli oggetti costruiti per un suolo piano vengono posati sul rilievo da `grounded()`: i pezzi piccoli si abbassano fino al punto più basso del suolo sotto di loro, quelli lunghi o fusi si adagiano vertice per vertice.

**Kit di mura fatto in Blender.** `tools/kit/mura_kit.py` (Blender come modulo Python) costruisce pezzi riutilizzabili fatti di conci sbozzati, con gli spigoli smussati e le creste diroccate:

| Pezzo | Misure | Uso |
|---|---|---|
| `dritto_a`, `dritto_b`, `dritto_c` | 4 m, alti 4–5 m | tratti dritti, scelti a caso e girati |
| `breccia` | 5 m | muro franato fino a poco più di un metro (Ne 2:13) |
| `porta` | 5,2 m, varco di 2 m | Porta della Valle, dei Mucchi di Cenere, della Fonte |
| `torre` | 4,6 × 4,6 m, alta 7 m | agli angoli e lungo le mura orientali |
| `roccia_a`, `roccia_b`, `roccia_c` | 2–6 m | rocce affioranti di calcare sui pendi |

Il colore è dipinto con un materiale procedurale e cotto in una texture insieme alle ombre negli incavi (AO): ogni concio ha un tono suo, ci sono colature scure sotto le creste, terra alla base, muschio sulle facce rivolte in alto e nei corsi bassi, e fuliggine dove passò il fuoco, forte intorno alle porte bruciate (Ne 1:3; 2:13). Versione telefono con texture 512 (`assets/kit`), versione PC con texture 1024 (`assets/kit_hd`).

Nel gioco `kitRun()` posa i pezzi lungo ogni tratto e li piega perché la base segua il terreno, salendo e scendendo. Sotto il livello del suolo c'è una fondazione di 1,4 m, così il muro non resta mai sospeso sul lato in discesa. Ai piedi delle mura orientali ci sono pietre rotolate giù dal pendio.

Invenzioni del gioco: la forma esatta del terreno, la posizione delle torri, le rocce e il percorso nel Chidron. La Bibbia dice da quali porte passò Neemia, che l'animale non poteva passare presso la Porta della Fonte e la Piscina del Re, e che risalì la valle del torrente di notte (Ne 2:13-15).

## Scene d'intermezzo girate in Blender

Le scene che aprono e chiudono gli atti sono dirette in Blender e riprodotte dal gioco, senza testo in più: sotto c'è solo la riga con luogo e versetto.

| Scena | Quando | Che cosa si vede | Riferimento |
|---|---|---|---|
| `alba_arrivo` | inizio dell'Atto II | all'alba Neemia e due uomini della scorta salgono a piedi verso la città; la camera li segue e scopre le mura in rovina sulla collina | Ne 2:9, 11 |
| `brecce_notte` | subito dopo, di notte | carrellata bassa lungo le mura, davanti alle brecce, poi la camera sale oltre il muro e arriva negli occhi del giocatore alla Porta della Valle | Ne 2:12-13 |
| `porta_chiude` | quando si risolve l'enigma della Porta dei Pesci | i battenti girano sui cardini e si chiudono, poi la sbarra scende nei suoi alloggiamenti | Ne 3:3; 6:15 |
| `leviti_mura` | nel finale | un coro di leviti cammina sulle mura al tramonto, oltre la Porta dei Pesci verso la Torre di Ananèl, e Neemia lo segue | Ne 12:31, 38-39 |

Come si fanno:

1. `tools/bake/esporta_zona.py` esporta la geometria della zona dal gioco; per l'Atto II si campionano anche le quote del suolo (`tools/cine/suolo_zoneC.json`).
2. `tools/cine/inquadrature.json` dà per ogni scena i fotogrammi chiave della camera, del punto guardato e della focale (le quote «g+N» sono N metri sopra il terreno).
3. `tools/cine/regia.py` (Blender come modulo Python) importa la zona, mette la camera su curve di Bézier, così ogni movimento parte e arriva dolcemente, le fa seguire il bersaglio (vincolo Track To) e anima la focale. Con l'opzione `provini` fa anche sei provini a bassa risoluzione per controllare le inquadrature. Poi registra la camera fotogramma per fotogramma (30 al secondo: posizione, rotazione, campo visivo) in `assets/cine/<scena>.json`.
4. Nel gioco `playCut()` riproduce la camera e intanto muove le figure (`cutWalkers`), cambia il cielo (alba, poi notte) e fa accadere le cose della scena (i battenti divisi in due ante da `gateLeaves`, la sbarra). Tra due parti c'è una breve dissolvenza in nero. L'ultima scena di un'apertura finisce negli occhi del giocatore. Un tasto o un tocco salta la scena e lascia tutto com'è alla fine (porta chiusa, coro sulle mura).

Invenzioni del gioco: le inquadrature, i due uomini della scorta a piedi (Ne 2:9 parla di capi dell'esercito e cavalieri), l'alba dell'arrivo, la sbarra che scende e il tratto di mura percorso dal coro. Con `?nocine` le scene non partono.

## Dettagli che danno vita

**Stoffe con il movimento calcolato.** `tools/stoffe/stoffe.py` (Blender) simula le stoffe come tessuto: gravità, vento a raffiche con un po' di turbolenza, il bordo superiore fissato. Prende un tratto della simulazione e lo fa ripetere senza salti, con una dissolvenza tra la fine e l'inizio. Poi ne ricava i movimenti principali (analisi delle componenti principali): da 4 a 6 «modi» salvati come forme del modello (morph target) e, per ogni fotogramma, quanto conta ciascun modo. Il gioco riproduce questi pesi in ciclo (`clothPlay`), un po' più forte quando il vento soffia. Così la stoffa si muove come nella simulazione con pochi dati.

- Le tende bianche e azzurre del cortile del palazzo di Susa (Est 1:6): prima ondeggiavano con una formula, ora con la simulazione.
- Due stendardi porpora con bordo d'oro e una fila di rosette, ai lati del trono. Sono un'invenzione del gioco: le rosette sono un motivo dei palazzi persiani.
- Il velo della regina: è simulato come tessuto sul modello stesso, fissato in alto e mosso appena dall'aria della sala.

**Particelle.**

- Cenere che il vento solleva dalle travi carbonizzate delle porte (Atto II).
- Fumo dei focolari che sale da alcune case dentro la città, di notte.
- Polvere del cantiere: a ogni colpo dei costruttori sulla pietra e quando un portatore posa la cesta.
- Insetti attorno alle lucerne accese, alle torce e alla lanterna di Neemia.

*Nota sulla fedeltà:* le porte di Gerusalemme non fumano. Erano state bruciate molto tempo prima (Ne 1:3; 2:13: Neemia trova le porte già distrutte dal fuoco, non un incendio in corso), quindi dalle travi si alza solo cenere. Il fumo viene dai focolari delle case.

**Versioni leggere fatte bene.** Hanàni, i due uomini di Giuda e Tobia avevano macchie e crepe nella texture, e la regina una macchia sul viso. Erano i segni della semplificazione automatica: quando unisce i vertici lungo i bordi delle UV, la texture si strappa. `tools/lod/riduci.py` (Blender) rifà il corpo così:

- lo riduce con il Decimate di Blender, che collassa gli spigoli e non apre buchi: 12 000 triangoli per il telefono, 60 000 per il PC;
- gli dà UV nuove e una texture nuova cotta dal modello pesante, con colore e ombre negli incavi;
- dove i raggi della cottura non trovano il modello pesante, prende il colore dal punto più vicino della sua superficie;
- per la regina sceglie, tra il velo e la veste sotto, lo strato rivolto dalla stessa parte, e riduce meno il velo, perché non si schiacci sulla veste;
- i pesi dello scheletro passano al modello leggero.

`tools/lod/trapianta.mjs` mette poi il corpo nuovo al posto di quello vecchio, con lo stesso scheletro, le stesse animazioni e gli stessi oggetti in mano. `tools/lod/build_lod.sh` rifà i cinque personaggi.

## Il cantiere che cresce (Atti III e IV)

Le mura del cantiere sono fatte con un secondo kit modellato in Blender, `tools/kit/cantiere_kit.py`, con gli stessi strumenti del kit dell'Atto II. Lo stesso tratto di 4 m (spessore 1,4 m) esiste in tre stadi:

| Stadio | Pezzi | Quando |
|---|---|---|
| fondamenta (circa 1,4 m) | `c_fond_a`, `c_fond_b`: i corsi bassi e, sopra, il pietrame di riempimento tra le due facce | Atto III, finché il tratto aperto non è completato |
| metà altezza (circa 2,8 m) | `c_meta_a`, `c_meta_b`: l'ultimo corso posato solo in parte, a gradini | dopo l'enigma del tratto aperto (Ne 4:6) |
| complete (5 m) | `c_fine_a`, `c_fine_b`: cresta pareggiata, con i merli del gioco | Atto IV |

- In basso ci sono le pietre vecchie, scure e annerite dal fuoco; in alto quelle nuove, chiare. Ne 4:2 parla delle pietre bruciate tirate fuori dai mucchi di macerie.
- Quando risolvi l'enigma del tratto aperto, lo schermo si oscura un momento e le mura passano dal primo al secondo stadio (`growWallD`): il muro diventa alto la metà, il tratto aperto si chiude e le pietre pronte a terra spariscono. I pezzi del secondo stadio si caricano già all'inizio dell'atto, così il muro nuovo compare tutto insieme.
- I ponteggi sono pezzi del kit (`ponteggio_3`, `ponteggio_5`): pali con la corteccia, traversi legati con le corde, assi di camminamento.
- C'è anche una rampa di terra battuta con una passerella di assi (`rampa`), vicino alla Porta dei Pesci.

**Il terreno del cantiere** (`heightD()`). Lungo le mura del nord il terreno sale verso est: la Porta dei Pesci è più in basso, verso la valle centrale, e la Porta delle Pecore più in alto. Dentro le mura si scende piano verso sud, fuori c'è il fossato dove stanno Tobia, Sanballat e Ghesem. Lungo le mura il terreno resta in piano per tutto lo spessore. Il tratto tra la Porta dei Pesci e la Torre di Ananèl è in piano, perché ci passano le scene della porta che si chiude e del coro. Persone, animali, ceste, fuochi, uccelli posati sulla cresta e guardie sulle mura seguono il terreno.

Invenzioni del gioco: la forma esatta del terreno, la rampa, il modo in cui il muro cresce tra un enigma e l'altro.

## Materiali veri cotti in Blender

Le superfici che prima usavano texture disegnate nel codice (intonaco del palazzo, gradini e lastre, travi e mobili, tessuti di vesti e tende) ora usano materiali ripetibili fatti in Blender con `tools/materiali/materiali.py`. Ognuno ha tre mappe: colore, rilievo (normal map) e lucidità (roughness), così da vicino la luce della lanterna e delle torce scivola sulle fughe, sulle venature e sulla trama.

| Materiale | Dove si usa | Cosa si vede da vicino |
|---|---|---|
| `calce` (intonaco di calce) | pareti del palazzo di Susa | stesure morbide, piccoli crateri, rare crepe sottili |
| `lastre` (pietra lavorata) | gradini, pedane, pavimenti in lastre | lastre sfalsate, fughe di malta, superficie scalpellata |
| `cedro` (legno di cedro) | travi, tavoli, porte, manici | venature lunghe e ondulate, legno rossiccio |
| `mattoni` (mattoni crudi) | una parte delle case di Gerusalemme | mattoni di fango e paglia, fughe intonacate di fango |
| `tessuto` | vesti, mantelli, tende | trama e ordito tessuti a mano (il gioco tinge il grigio) |

- I materiali sono nodi procedurali di Blender cotti su un quadrato: il rumore usa coordinate "a toro" (rumore in 4 dimensioni), quindi ogni riquadro si ripete senza cuciture.
- La normal map si ricava dall'altezza cotta; la cavità scurisce un poco il fondo delle fughe.
- Versione PC: `assets/materiali_hd` (1024 px). Versione telefono: `assets/materiali` (512 px).
- Rifare i materiali: `python3 tools/materiali/materiali.py assets/materiali_hd 1024` e `python3 tools/materiali/materiali.py assets/materiali 512` (si può indicare un solo materiale, per esempio `calce`).
- Invenzione di gioco: l'aspetto preciso di intonaci, lastre e tessuti è ricostruito in modo plausibile, non copiato da reperti.

## Fuoco e acqua simulati

**Fuoco.** Torce, lucerne, bracieri e fuochi del campo usano una simulazione vera di fiamme registrata come piccola animazione a fotogrammi.
- `tools/fuoco/fuoco.c` simula il gas in 3D: il combustibile brucia e diventa calore, il calore sale, i vortici strappano le lingue di fuoco, la pressione tiene il fluido coerente. Poi rende la fiamma come un volume che emette luce, vista di fianco.
- `tools/fuoco/atlante.py` colora la fiamma come un corpo nero (rosso scuro ai bordi, arancio, giallo chiaro nel nucleo). Chiude il giro di 32 fotogrammi con una dissolvenza, così non si vede il salto, e li mette in un atlante 8 x 4.
- Due fiamme: `torcia` (alta e stretta, anche per le lucerne) e `braciere` (larga, anche per i fuochi del campo). Ogni fiamma del gioco parte da un fotogramma diverso e alcune sono specchiate, così due fiaccole vicine non si muovono mai insieme.
- Rifarle: `sh tools/fuoco/fai.sh` (PC in `assets/fuoco_hd`, telefono in `assets/fuoco`).
- Nota: il simulatore di fluidi di Blender (Mantaflow) nella versione di Blender usata qui come modulo Python non funziona, per questo la simulazione è scritta a parte con la stessa fisica di base.

**Acqua.** La Fonte della Grossa Serpe e la Piscina del Re (Ne 2:13, 14).
- Onde piccole: le calcola il modificatore Ocean di Blender su un riquadro che si ripete (`tools/acqua/acqua.py`). Il gioco ne fa scorrere due strati in direzioni diverse, così il disegno non si ripete a vista.
- Fonte: un filo d'acqua cade dal beccuccio e qualche goccia cade altrove. Le increspature sono calcolate con l'equazione delle onde e rimbalzano sul bordo rotondo della vasca: 24 fotogrammi di un giro completo, che si ripete senza scatti.
- La normal map piega il riflesso di cielo, mura e fiaccole, regola quanto l'acqua specchia secondo l'angolo di vista e fa brillare sulle creste la luna (o il sole) e la lanterna del giocatore.
- Con la qualità «bassa» resta un'acqua semplice con le onde che scorrono, senza riflesso.
- Rifarla: `python3 tools/acqua/acqua.py assets/acqua_hd 1024 384` e `python3 tools/acqua/acqua.py assets/acqua 512 192`.
- Invenzione di gioco: la vasca rotonda in pietra della Fonte, il beccuccio e il filo d'acqua. Il testo biblico nomina la fonte, non come era fatta.

## Raggi di luce negli interni

Nel palazzo di Susa (scriptorium, sala del banchetto, cancelleria) la luce delle finestre si vede come un fascio dentro l'aria polverosa.
- In Blender (`tools/raggi/raggi.py`, Cycles) una luce grande come la finestra manda raggi quasi paralleli dentro un volume d'aria con pulviscolo a chiazze. Nella versione con la grata le sbarre lasciano righe d'ombra nel fascio. La camera di fianco registra solo la luce diffusa dal pulviscolo.
- Nel gioco il fascio è fatto di tre piani incrociati lungo il suo asse. Ognuno sparisce quando lo si guarda di taglio e quando ci si avvicina troppo, così il fascio sembra un volume e non una lastra. Dentro la luce l'aria si muove piano.
- Il pulviscolo è quasi invisibile all'ombra e brilla quando attraversa un fascio, come accade davvero in una stanza buia con una finestra al sole.
- Fasci: scriptorium (sole del pomeriggio dalla grata), sala del banchetto (sole dalle finestre alte), cancelleria (luce fredda del cielo dalla grata, debole).
- Rifarli: `python3 tools/raggi/raggi.py assets/raggi_hd 1024` (la versione per telefono, in `assets/raggi`, è la stessa immagine ridotta a 512 px).

## Folla senza cloni

Muratori, portatori, guardie, leviti cantori, scorte e scribi usano pochi modelli ripetuti. Ora ogni copia è una persona diversa:
- la veste è tinta in un colore naturale diverso (robbia, guado, mallo di noce, ocra, oliva, lana grezza, lino), spesso quello che il gioco aveva già scelto per quella persona, con piccole differenze di tono. I leviti cantori restano in lino bianco (1Cr 15:27);
- l'incarnato cambia un poco; circa una persona su quattro ha capelli e barba grigi;
- corporatura e statura cambiano (più robusto o più magro, più alto o più basso);
- il ritmo dei gesti cambia, e chi cammina più svelto fa anche il passo più svelto, così due portatori non vanno mai a tempo.

Come funziona: nel gioco una piccola aggiunta al materiale distingue nella texture le vesti (colori poco saturi), la pelle e i capelli (questi solo sulla testa) e li ritinge. Non servono modelli o texture in più: la folla non pesa di più neanche sul telefono. Blender qui non serve. I personaggi con un nome (Neemia, Hanàni, Tobia...) restano come sono.

## Crolli e macerie simulati

Tre azioni hanno ora un peso visibile. Le simula Blender con i corpi rigidi (`tools/crolli/crolli.py`): ogni fotogramma registra posizione e rotazione di ogni pezzo, e il gioco le riproduce.
- **Travi bruciate alla Porta della Valle (Ne 2:13).** La catasta è fatta di travi a incastro: due di base, due di traverso, una in cima. Nella simulazione le travi cadono una alla volta e si fermano dove le mette la fisica: quella è la catasta del gioco. Se nell'enigma si fa troppo rumore, la base sinistra scivola via, i traversi si inclinano e la trave in cima rotola giù. Poi, nel buio, la catasta torna com'era e si ricomincia.
- **Macerie della Porta della Fonte (Ne 2:14).** Tre cumuli di terra coperti di pietre e conci, nella posa in cui si sono fermati cadendo. Quando si apre il varco, le pietre vengono gettate di lato una dopo l'altra (da sud verso nord) e rotolano giù dai cumuli, mentre la terra dei cumuli si abbassa.
- **Terra dalla cesta (Atti III e IV).** Quando un portatore si china presso le mura e inclina la cesta, zolle e sassi scivolano fuori davanti a lui. Restano a terra qualche secondo, poi si confondono col suolo.
- Dai fotogrammi il gioco ricava gli urti, cioè il momento in cui un pezzo smette di cadere. Ogni urto ha il suo suono (tonfo di legno carbonizzato, colpo di pietra, fruscio di terra) e, per travi e macerie, la sua nuvola di polvere.
- Rifarli: `python3 tools/crolli/crolli.py assets/crolli` (oppure solo `travi`, `macerie` o `cesta`).
- Invenzione di gioco: la forma della catasta e il modo in cui cede, e i portatori che svuotano la cesta presso le mura.

## Il plastico di Gerusalemme (piantina e introduzioni)

In Blender (`tools/plastico/plastico.py`) c'è un plastico della città ai giorni di Neemia, come un modellino in gesso dipinto su un tavolo di legno:
- le mura circondano la Città di Davide e il monte del tempio, con porte e torri nell'ordine di Neemia 3: Porta delle Pecore, Torre di Mea, Torre di Ananèl, Porta dei Pesci, Porta della Città Vecchia, Muro Largo, Torre dei Forni, Porta della Valle, Porta dei Mucchi di Cenere, Porta della Fonte, Scalinata della Città di Davide, Contrafforte, Porta delle Acque, Òfel, Porta dei Cavalli, Porta Orientale, Porta dell'Ispezione, Stanza in terrazza;
- fuori dalle mura ci sono la valle del Chidron, il monte degli Ulivi, la valle di Hinnom e la collina occidentale con rovine, la Fonte della Grossa Serpe (Ne 2:13) e la Piscina del Re (Ne 2:14);
- sul monte c'è il tempio ricostruito, con i cortili. Dentro le mura ci sono poche case e molte rovine, perché la città era grande ma con poca gente e le case non erano state ricostruite (Ne 7:4).

**Piantina (M).** Sopra la piantina della zona c'è il plastico: si gira trascinando e si avvicina con la rotella. Una linea luminosa e una freccia segnano il tratto di mura dove si svolge l'atto, e le porte hanno il loro nome. Da Susa il plastico mostra la città che Neemia ricostruirà.

**Introduzioni.** La prima volta che si entra in un atto a Gerusalemme (Atti II, III e IV, e l'enigma della Porta dei Pesci) la camera vola sul plastico verso il tratto di mura dell'atto, poi comincia la scena d'apertura. Le riprese sono dirette nello stesso script di Blender. Si saltano toccando o con un tasto. Il plastico si carica in anticipo; se non arriva in tempo, l'introduzione si salta da sola. È disegnato con il renderer del gioco, senza un secondo contesto grafico.

- Versione PC: `assets/plastico/plastico_hd.glb` (terreno più fitto); versione telefono: `assets/plastico/plastico.glb`; `plastico.json` contiene porte, luoghi, tratti delle zone e riprese.
- Rifarlo: `python3 tools/plastico/plastico.py <cartella> 220` (PC) e `... 130` (telefono), poi `gltf-transform optimize` con meshopt.
- Invenzione di gioco: la posizione esatta di porte e torri lungo le mura (l'ordine è quello di Neemia 3), la forma del terreno, le case e le rovine. Che la collina occidentale restasse fuori dalle mura di Neemia è l'ipotesi più seguita, non un dato biblico.

## Prove complete dei 12 enigmi

In `tools/prove` c'è una prova che gioca tutta la storia come un giocatore, un atto alla volta, sulla versione PC e su quella per telefono.
- Per ogni interazione porta il giocatore vicino al punto e preme «usa», così controlla anche che il punto si possa raggiungere. Poi risponde nei pannelli e manda avanti i dialoghi.
- Per ogni enigma prova prima almeno una risposta sbagliata: deve comparire l'avviso giusto e il gioco non deve andare avanti. Poi dà la risposta giusta e controlla che cosa cambia: porte che si aprono, fuochi accesi, muro che cresce, simulazioni di crolli e macerie, passaggio all'atto seguente, schermata finale.
- La soluzione dell'enigma delle macerie (Porta della Fonte) non è scritta nella prova: la prova la cerca da sola sulla stessa griglia del gioco, poi la gioca con i pulsanti.
- Durante la prova la scena non si disegna (`window.__norender`), così un atto dura pochi secondi.

Come si usa:
1. `python3 tools/prove/prepara.py` (crea una copia in `/tmp/neemia-prova` con l'accesso alle funzioni del gioco);
2. `python3 -m http.server 8790 -d /tmp/neemia-prova`;
3. `python3 tools/prove/prova.py pc` e `python3 tools/prove/prova.py telefono` (oppure solo alcuni atti: `A C D E F`).

Serve Playwright (`pip install playwright`, poi `playwright install chromium`); con `CHROME=<percorso>` si usa un altro browser, con `PORTA=<numero>` un'altra porta.

Ultimo risultato: 88 controlli per versione, nessun errore su PC e su telefono.

## La portatrice (le figlie di Sallùm, Ne 3:12)

Le figlie di Sallùm che lavorano alle mura con il padre (Ne 3:12) erano figure semplici fatte di forme geometriche. Ora hanno un modello vero, preparato in Blender con `tools/personaggi/portatrice.py`:
- parte dalla donna già modellata per il gioco: stesso scheletro, stessa camminata, stesso velo che si muove con il vento;
- dalla texture spariscono gli ori (diadema, orecchini, bracciali), riempiti con i colori vicini;
- la veste rossa diventa di lana grezza chiara, e nel gioco ogni portatrice la ha tinta di un colore naturale diverso; il velo resta bianco;
- le pantofole dorate diventano sandali di cuoio;
- nella mano sinistra c'è la cesta delle macerie dei portatori (dalla cesta si tolgono i pezzi della mano del portatore). Presso le mura la posa e la riprende come gli altri (Ne 4:10).

File: `assets/characters_hd/portatrice_anim.glb` (PC), `assets/characters/portatrice_anim.glb` (telefono), `portatrice.glb` e `portatrice_lo.glb` (qualità bassa, senza animazione).

Invenzione di gioco: l'aspetto della veste e del velo. La Bibbia dice solo che le figlie lavoravano con il padre.

## Comparse con i modelli 3D (riuso dei personaggi esistenti)

Le figure semplici che restavano sono state sostituite con i modelli animati già presenti, ricolorati dalla «folla senza cloni» così che nessuno sia identico all'altro:

- **Guardie del palazzo di Susa** → modello della *scorta* (soldato persiano con lancia).
- **Operai sulle mura** (Atto III) → modello del *costruttore* che cammina con la pietra in mano e la spada al fianco, come in Neemia 4:17, 18.
- **Donne che impastano la malta** → modello della *portatrice* senza cesta, con un bastone nella mano destra che gira nell'impasto.
- **Bancarelle**: il venditore è ora in piedi dietro il banco (modello del *messaggero*); chi compra è una donna (modello della *portatrice*) o un operaio (*costruttore*).

*Invenzione del gioco:* l'aspetto delle comparse, i loro gesti e la presenza di un mercato nel cantiere sono ricostruzioni d'ambiente, non descrizioni bibliche.

## Nuovi personaggi fatti in Blender dai modelli esistenti

Script in `tools/personaggi/` (Blender come modulo Python; funzioni comuni in `comune.py`, compressione con `comprimi.sh`). Ogni personaggio parte da un modello già nel gioco: si ridipinge la texture per zone del corpo, si aggiungono oggetti legati alle ossa, e dove serve si costruisce una clip di animazione nuova.

- **Eliasìb, il sommo sacerdote, e i sacerdoti** alla Porta delle Pecore (Ne 3:1), Atto III, accanto al gregge. Corpo con veste lunga e copricapo avvolto (lo stesso di Semaia, senza la ciotola). I sacerdoti hanno veste e copricapo di lino bianco, la cintura a righe blu, porpora e scarlatto e un martello in mano. Eliasìb porta le vesti descritte in Esodo 28: mantello blu senza maniche con l'orlo a melagrane e campanelli d'oro, efod d'oro e colori con le onici sulle spalle, pettorale con dodici pietre in quattro file, lamina d'oro sul turbante. Ha barba e capelli grigi e un rotolo in mano. Avvicinandosi: «Osserva i sacerdoti».
- **Esdra, il copista** (Ne 12:36): dallo scriba, con capelli e barba grigi e il mantello blu scuro. Cammina davanti al primo coro sulle mura nella scena dell'inaugurazione e sta davanti ai leviti nel finale.
- **I nobili**: dal corpo di un uomo ricco, con il mantello tinto di verde scuro e ogni nobile ricolorato in modo diverso. Tre stanno davanti ai Giudei poveri nell'Atto IV (Ne 5:7). Due nobili di Tecoa stanno in disparte, voltati, vicino alla Porta dei Pesci nell'Atto III (Ne 3:5), con «Osserva i nobili di Tecoa».
- **Le donne alla macina**: dalla portatrice, senza cesta, con una clip nuova costruita in Blender. Stanno in ginocchio, il busto si piega a ogni spinta e le braccia restano tese sulla pietra, che nel gioco segue le mani.
- **I bambini del cantiere** (Atto IV): vedi la sezione seguente.

*Invenzioni del gioco:* l'aspetto di tutti questi personaggi, i colori, i gesti e gli oggetti in mano. La Bibbia non descrive Eliasìb mentre lavora: le vesti sacre servono a riconoscerlo, e il loro aspetto viene da Esodo 28, non da Neemia 3. Non descrive nemmeno l'aspetto di Esdra. La macina e i bambini sono dettagli della vita in città, non episodi di Neemia.

## I bambini del cantiere (Atto IV)

Tre modelli 3D caricati dall'autore del gioco, alleggeriti da circa 2 milioni a circa 43.000 triangoli e animati in Blender con `tools/personaggi/bimbi.py`:

- **il bambino delle pietre**: il modello era senza tunica, quindi la sua testa è stata messa sul corpo vestito dell'altro bambino, con la tunica ritinta in lana beige; porta una pietra con le due mani;
- **il bambino con il copricapo**: porta una giara d'acqua con le due mani;
- **la bambina con le trecce**: tiene una giara per il manico.

Lo scheletro ha gli stessi nomi delle ossa degli altri personaggi; attesa e camminata si ricavano dalle clip degli adulti. Pietra e giare sono rigide, legate a un solo osso: non si deformano, e sono le mani a seguirle. La velocità della camminata si adatta a quella vera, così i piedi non scivolano.

*Invenzione del gioco:* Neemia 3 parla di famiglie al lavoro (Ne 3:12) ma non descrive bambini che portano pietre o acqua.

## Gli ultimi personaggi

Con questi non restano più figure semplici tra le persone del gioco. Script: `tools/personaggi/altri.py` (Blender), dai modelli già presenti.

- **Neemia in groppa all'unico animale, con due uomini** (Atto II, Ne 2:12): seguono il giocatore passo per passo e gli si mettono accanto quando si ferma, senza bloccare il cammino. Vicino alla Piscina del Re l'animale non passa più (Ne 2:14): Neemia smonta e prosegue a piedi, e compare «Osserva l'animale». Codice: `nightParty()`; posa in sella: `tools/personaggi/cavalca.py` e `cavalca_json.mjs` → `assets/characters/neemia_cavalca.json`. Nella qualità bassa Neemia resta a piedi accanto all'animale.
- **L'asino**: modellato da zero in Blender (`tools/personaggi/asino.py`), con passo a quattro tempi, coperta e cavezza. Sostituisce tutti gli asini del gioco, che erano fatti di forme semplici.
- **I due scribi seduti** della cancelleria di Susa (Atto I): posa seduta e movimento di scrittura costruiti in Blender.
- **Il pastore** (dal modello di Hanàni) e **l'uomo che guida l'asino** (dall'uomo di Giuda), ricolorati.
- **Un orefice e un profumiere** alle mura (Atto III, Ne 3:8), con grembiule di cuoio e un martelletto o un vasetto di alabastro.
- **Il servitore di Sanballat** con la lettera non sigillata in mano (Atto IV, Ne 6:5), nello studio di Neemia.
- **I sacerdoti con le trombe** all'inaugurazione delle mura (Ne 12:35, 41): due, dopo Esdra. Le trombe sono d'argento e diritte, come quelle di Numeri 10:2.

*Invenzioni del gioco:* aspetto, vesti, gesti e oggetti in mano. Che gli uomini di Neemia siano due (la Bibbia dice «pochi»), che l'animale sia un asino (la Bibbia dice solo «animale»), il gesto di smontare vicino alla Piscina del Re, il punto del cantiere dove lavorano l'orefice e il profumiere, il materiale delle trombe in Neemia 12, e che il servitore aspetti nello studio.
