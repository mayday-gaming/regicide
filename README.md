# Regicide — browser edition

**Gioca ora:** https://mayday-gaming.github.io/regicide/

Il gioco di carte cooperativo **Regicide** in versione solitario, giocabile da browser.
Vanilla JavaScript (ES modules), nessuna dipendenza, nessun build step. Grafica interamente in SVG generato da codice, animazioni con Web Animations API e canvas, audio e musica sintetizzati con WebAudio. Installabile come app e giocabile offline. Tipografia medievale da Google Fonts: UnifrakturCook (titoli gotici), Pirata One (etichette e pulsanti), MedievalSharp (numeri e ranghi delle carte), IM Fell English (testi).

Su telefono si gioca **solo in orizzontale**: al tocco su "Inizia" il gioco chiede schermo intero e blocca l'orientamento; dove il browser non lo consente (es. iOS Safari) un overlay chiede di ruotare il dispositivo finché non si è in landscape.

## Avvio

```bash
npm start          # oppure: python3 -m http.server
npm test           # motore: 3000 partite simulate + test unitari
npm run test:e2e   # browser reale: layout a 7 misure, partita completa, ripresa, annali
npm run tune       # taratura dei pesi del Consiglio giocando contro sé stesso
```

Per l'end-to-end serve Chromium per Playwright: `npm ci && npx playwright install chromium`.

Gli ES modules richiedono un server HTTP: aprire `index.html` da `file://` non funziona.

### Come app (PWA)

Il gioco è installabile: su Android (Chrome) compare **Installa come app** nella schermata iniziale; su iPhone si usa Condividi → **Aggiungi alla schermata Home**. Installato si apre a tutto schermo, senza barre del browser, e funziona **offline**. Su Android il manifest blocca l'orientamento in orizzontale; iOS ignora il blocco, quindi lì resta la schermata «Volgi il telefono».

- `manifest.webmanifest`: nome, icone (anche *maskable*), `display: fullscreen`, `orientation: landscape`.
- `sw.js`: il service worker mette in cache tutti i file del gioco all'installazione e serve la rete per prima (così ricevi sempre l'ultima versione) con la cache come riserva quando sei offline.
- `fonts/`: i quattro caratteri medievali sono ospitati nel sito (licenza SIL OFL, testo in `fonts/OFL.txt`), nessuna dipendenza da Google Fonts.

## Regole (solitario)

| | |
|---|---|
| **La tua vita** | Non ci sono punti vita: la tua vita è il valore delle carte in mano, cioè ciò con cui pari i colpi. Il pannello in basso a sinistra la mostra come barra, con un segno ⚔ sul valore del prossimo fendente. |
| **Obiettivo** | Sconfiggere i 12 sovrani del castello, in ordine: 4 Fanti (20 vita, 10 attacco), 4 Regine (30, 15), 4 Re (40, 20). |
| **Mazzo taverna** | A–10 dei quattro semi (40 carte). Mano massima 8 carte. |
| **Turno** | Gioca una carta, oppure una **combo** di 2–4 carte dello stesso valore con totale ≤ 10, oppure un **Asso** insieme a un'altra carta. In alternativa passa. |
| **♥ Cuori** | Cura: rimischia gli scarti e rimette in fondo al mazzo tante carte quanto il valore giocato. |
| **♦ Quadri** | Pesca tante carte quanto il valore giocato (fino a 8 in mano). |
| **♣ Fiori** | Il danno è doppio. |
| **♠ Picche** | Scudo: riduce l'attacco del sovrano per tutto lo scontro. |
| **Immunità** | Ogni sovrano ignora il potere del proprio seme. |
| **Ordine** | ♥ si risolve prima di ♦; in una combo ogni seme presente attiva il proprio potere con il valore totale. |
| **Contrattacco** | Se il sovrano sopravvive attacca: bisogna scartare carte con valore totale ≥ attacco (meno lo scudo), altrimenti si perde. In mano J = 10, Q = 15, K = 20. |
| **Danno esatto** | Se il danno porta la vita esattamente a 0, il sovrano passa dalla tua parte e finisce in cima al mazzo. |
| **Giullare (Jolly)** | Due volte a partita, nel proprio turno o quando ci si deve difendere: scarta la mano nel cimitero e pesca 8 carte. |
| **Vittoria** | Oro senza Giullare, argento con uno, bronzo con due. |
| **Modalità apprendista** | Variante **non ufficiale** per imparare: 3 Giullari invece di 2. La vittoria vale una medaglia verde «da apprendista» e le statistiche restano separate. |

Comandi da tastiera: `Invio` colpisce o para, `P` cede il passo, `J` chiama il Giullare.

## Interfaccia

Lo schermo è diviso in tre zone, sempre nello stesso ordine di lettura:

1. **In alto**: i 12 sovrani del castello (quello attuale brilla, quelli deposti sono sigilli rossi), il mazzo della Taverna e il Cimitero con i loro conteggi, il Giullare, musica e regole.
2. **Al centro**: a sinistra la carta del sovrano, con infilzate le carte che gli hai giocato contro; a destra la sua **targa** (nome, vita, fendente ⚔, seme a cui è immune) e sotto l'**azione**: un titolo che dice cosa fare, una riga che prevede l'esito e i pulsanti.
3. **In basso**: il pannello **La tua vita** e la tua mano.

- **La tua vita** è il valore delle carte in mano: barra verde, segno bianco sul prossimo fendente, rossa quando non reggeresti il colpo. Le carte selezionate appaiono come tratto azzurro, cioè la vita che stai per spendere.
- **Previsione**: prima di colpire vedi il danno, i poteri attivati (o annullati dall'immunità) e come risponderà il sovrano, con l'avviso se non potrai parare.
- **Legenda dei semi** (il pulsante ♥♦♣♠ in alto): una pergamena con i quattro poteri, i valori delle carte e la regola delle combo. È viva: il seme a cui il sovrano è immune è barrato e i semi delle carte che hai scelto si illuminano. Resta aperta mentre scegli le carte e si chiude toccando altrove.
- **Assi e figure** in mano mostrano il proprio valore (1, 10, 15, 20).
- Il **Giullare** pulsa quando è l'unica salvezza.
- **Proposta di parata**: quando il sovrano colpisce, le carte che ti fanno perdere meno valore (a parità, meno carte) sono già selezionate. Basta toccare «Para il colpo», oppure cambiare scelta e tornare alla proposta con il pulsante **Proposta**.
- **Consiglio** (✦): sceglie per te la giocata migliore del turno e spiega il perché in una riga («Colpo esatto: il Fante di Cuori passa dalla tua parte», «♠ riduci il suo colpo a 3, e reggi la risposta»). Se nessuna giocata ti salva, ti indica il Giullare. Scorciatoia da tastiera: `C`.
- **Annali**: partite concluse, vittorie per medaglia, record di sovrani deposti, colpi esatti, migliore serie di vittorie e il sovrano che ti ha battuto più spesso, separati tra regole ufficiali e modalità apprendista. A fine partita compare il nuovo record o la serie in corso.
- **Salvataggio automatico**: la battaglia è salvata a ogni mossa sul dispositivo. Se chiudi o ricarichi, la schermata iniziale offre **Riprendi la battaglia** con il sovrano a cui eri arrivato.
- **Suoni** (♪): volume separato per musica ed effetti e interruttore della vibrazione, ricordati sul dispositivo.
- **Vibrazione** (Android): leggera quando tocchi una carta e quando colpisci, forte quando vieni colpito, un ritmo trionfale quando abbatti un sovrano e uno saltellante per il Giullare. I browser su iPhone non supportano la vibrazione.
- **Guida alla prima partita**: sei riflettori spiegano sovrano, carte, legenda dei semi, previsione, vita e Giullare. Si può rivedere dal Codice («Rivedi la guida»). Il fatto di averla già vista resta salvato nel browser.

## Musica

Tre temi originali in 6/8, 16 battute ciascuno, generati in tempo reale (`js/ui/audio.js`). Il tema cambia con il rango del sovrano, sempre su una battuta intera così la musica non inciampa:

| Sovrani | Tema | Carattere |
|---|---|---|
| Fanti | re dorico | flauto dolce, liuto arpeggiato, bordone, tamburo a cornice |
| Regine | la minore, più lento | voce cantata (sinusoide con vibrato largo), cadenza con la sensibile sol♯ |
| Re | re misolidio, più veloce | ottone (dente di sega con filtro che si apre all'attacco), tamburi di guerra |

- **Bordone** di tre seghe filtrate con un filtro che respira lentamente; al cambio di tema sfuma nel nuovo.
- Quando il sovrano ti attacca il tamburo si fa più fitto (umore `tense`) e torna calmo dopo la parata.
- **Vittoria**: fanfara di ottoni su un rullo di tamburo. **Sconfitta**: un lamento discendente del flauto.
- Musica ed effetti passano da due bus separati, ciascuno con il suo volume. Le note sono programmate in anticipo sull'orologio audio (lookahead scheduler), così il ritmo resta preciso anche durante le animazioni.

## Architettura

```
regicide/
├── index.html            markup, defs SVG condivise (gradienti, simboli dei semi)
├── css/style.css         scena, layout landscape, overlay
├── js/
│   ├── main.js           composition root: crea gli oggetti e li collega
│   ├── core/             dominio puro: nessun accesso al DOM
│   │   ├── cards.js      Factory di carte, mazzi e nemici
│   │   ├── rules.js      valori e validazione delle giocate (funzioni pure)
│   │   ├── powers.js     Strategy: un oggetto per potere di seme
│   │   ├── forecast.js   previsione pura di una giocata (danno, poteri, risposta)
│   │   ├── advisor.js    Consiglio: valuta ogni giocata lecita e spiega la migliore
│   │   ├── stats.js      Annali: reducer puro degli eventi in statistiche
│   │   ├── game.js       macchina a stati + comandi, emette eventi
│   │   └── events.js     EventBus (Observer)
│   └── ui/               presentazione
│       ├── sequencer.js  coda di animazioni asincrone
│       ├── director.js   uno script di animazione per evento
│       ├── view.js       render di uno snapshot nel DOM
│       ├── fx.js         Facade per FLIP, particelle, fendenti, sigilli, testi
│       ├── audio.js      bus musica/effetti, effetti sonori, tre temi, fanfara, lamento
│       ├── haptics.js    pattern di vibrazione
│       ├── coach.js      guida a riflettori della prima partita
│       └── art.js        illustrazioni SVG delle carte
├── test/
│   ├── simulate.js       motore: 3000 partite + unità (previsione, consiglio, annali, modalità)
│   ├── e2e.mjs           browser reale con Playwright
│   └── tune.mjs          taratura dei pesi del Consiglio
├── .github/workflows/    CI: test e pubblicazione su Pages
├── manifest.webmanifest  PWA: installazione, tutto schermo, orizzontale
├── sw.js                 service worker: gioco offline
├── fonts/                caratteri medievali (OFL) ospitati nel sito
└── icons/                icona dell'app (SVG + PNG 180/192/512, maskable)
```

### Flusso

```mermaid
flowchart LR
  I[Input: tocco / tastiera] --> C[Command]
  C --> G[Game<br/>macchina a stati]
  G -- evento + snapshot --> B[EventBus]
  B --> S[Sequencer]
  S --> D[Director]
  D --> V[View]
  D --> F[FX: FLIP, particelle]
  D --> A[Audio: effetti + musica]
```

1. L'input diventa un **comando** (`play`, `yield`, `defend`, `jester`).
2. Il **Game** valida il comando rispetto alla fase corrente, aggiorna lo stato in modo sincrono ed emette uno o più eventi di dominio (`play`, `attack`, `defeat`, `reveal`, …), ciascuno con uno **snapshot immutabile** (`structuredClone`) dello stato in quell'istante.
3. Il **Sequencer** mette in coda gli eventi: il motore risolve un intero turno in un microsecondo, la UI lo racconta un passo alla volta.
4. Il **Director** associa a ogni evento uno script di animazione: renderizza lo snapshot, lancia gli effetti e attende la fine del "battito" prima del successivo.
5. Durante la riproduzione l'input è bloccato; quando la coda è vuota la View si aggiorna sullo stato live.

Il motore non conosce il DOM e la UI non modifica mai il motore: lo stesso `Game` gira identico nel browser e nel test Node.

### Design pattern

| Pattern | Dove | Perché |
|---|---|---|
| **State machine** | `game.js` — tabella `ALLOWED` fase → comandi | Le fasi `play / defend / won / lost` decidono quali azioni sono lecite, senza if sparsi. |
| **Command** | `main.js` — mappa `commands` + `execute()` | Ogni intento del giocatore è un'azione nominata e protetta; la selezione viene ripristinata se il comando viene rifiutato. |
| **Strategy** | `powers.js` (poteri dei semi), `director.js` (animazione per evento) | Aggiungere un potere o un effetto significa aggiungere una voce, non modificare un `switch`. |
| **Observer** | `events.js` | Il dominio pubblica eventi, la presentazione si iscrive: accoppiamento zero. |
| **Reducer** | `stats.js` | Gli Annali sono una funzione pura `(statistiche, evento) → statistiche`: facile da testare, nessuno stato nascosto. |
| **Memento** | `game.js` — `restore()` | Lo snapshot emesso a ogni evento è anche il salvataggio: `restore()` lo valida (52 carte, fase coerente) e riprende la partita. |
| **Factory** | `cards.js` | Creazione centralizzata di carte, mazzi (taverna, castello per rango) e nemici. |
| **Facade** | `fx.js`, `audio.js` | Un'interfaccia semplice davanti a Web Animations, canvas e WebAudio. |
| **Composition root** | `main.js` | Le dipendenze sono costruite e iniettate in un solo punto (la View riceve una porta `ui` con `selection`, `busy`, `preview`). |

### Animazioni

- **FLIP** (First, Last, Invert, Play): prima di ogni render la View misura ogni carta con `data-k`; dopo il render le carte spostate scivolano dalla posizione precedente, quelle nuove volano dalla Taverna con uno stagger, quelle rimosse diventano "fantasmi" che volano nel Cimitero. Con l'opzione `via` le carte giocate attraversano il sovrano (l'impatto) prima di posarsi sul tavolo. Un unico meccanismo copre pesca, colpo, parata, Giullare e riordino della mano.
- **Web Animations API** per gli effetti one-shot: ingresso del sovrano con rotazione 3D e polvere, fendenti che si disegnano sulla carta (`stroke-dashoffset`), affondo e artigliate sulla tua mano quando attacca, sigillo di ceralacca "Deposto" o "Fedele" alla sconfitta, scudo di picche che si alza, banner gotici, numeri di danno fluttuanti.
- Le animazioni a più fasi usano una timeline lineare con una curva per ogni segmento, così ogni fase (caricamento, impatto, assestamento) dura esattamente quanto previsto.
- **Sovrani vivi**: il ritratto è diviso in parti animabili (aureola, corpo, testa, occhi, corona). A riposo respira; colpito subisce un contraccolpo 3D proporzionale al danno, la testa scatta, la corona oscilla e la carta lampeggia di rosso; le **crepe** si disegnano sulla carta man mano che perde vita; sotto il 40% gli occhi covano brace; quando attacca gli occhi si accendono, si carica all'indietro e si scaglia verso la tua mano; deposto, china il capo e la corona rotola giù dalla carta.
- **Carica**: prima di volare, le carte che giochi si sollevano e si illuminano del colore del loro seme.
- **Il Giullare**: una carta col buffone dal cappello a sonagli entra roteando tra i coriandoli, inghiotte la tua mano, gira su se stessa due volte, distribuisce le 8 carte nuove, fa l'inchino e sparisce; campanelli sintetizzati accompagnano entrata e uscita.
- **Firma visiva dei poteri**: ♥ scia di scintille dal Cimitero alla Taverna, ♦ scintille verso la mano, ♠ scudo, ♣ scritta "Furia ×2".
- **Barra vita a due strati**: la barra rossa scatta subito con una molla, quella dorata "fantasma" la segue in ritardo, così si legge quanto danno è stato inflitto.
- **Canvas** per le braci di sfondo, le esplosioni di particelle nei colori dei semi e le scie che inseguono un bersaglio.
- **Riflesso dorato** che attraversa periodicamente la carta del sovrano (solo CSS).
- Tutto rispetta `prefers-reduced-motion`: le attese si accorciano e gli effetti vengono saltati.

### Il Consiglio

Il consigliere (`advisor.js`) genera tutte le giocate lecite della mano (fino a 255 combinazioni), ne calcola la previsione con la stessa funzione usata dall'interfaccia e assegna un punteggio trasparente: abbattere il sovrano (molto di più con il colpo esatto, meno se sprechi danno), avanzare verso la sua sconfitta, restare con carte sufficienti a parare la risposta (una giocata che ti condanna è scartata), lo scudo guadagnato, le carte pescate e quelle recuperate dal cimitero, meno il valore che spendi.

I pesi sono stati tarati facendo giocare il consigliere contro sé stesso (`npm run tune`, ricerca locale con seme fisso). Su 3000 partite mai viste:

| Giocatore automatico | Sovrani deposti in media | Vittorie |
|---|---|---|
| gioca sempre la carta più alta | 4,0 | 0 |
| segue il Consiglio, pesi iniziali | 8,0 | 31 (1,0%) |
| segue il Consiglio, pesi tarati | 8,1 | 53 (1,8%) |

Il solitario ufficiale resta molto difficile: il Consiglio è un aiuto per imparare, non una garanzia.

### Test e pubblicazione

`test/simulate.js` gioca 3000 partite con un bot (che para usando la stessa proposta mostrata al giocatore) e, dopo ogni evento, verifica che le 52 carte siano sempre tutte presenti tra mazzo, castello, mano, tavolo, scarti e nemico in campo. Controlla inoltre i casi limite delle combo, la scelta della parata più economica e che un salvataggio si ripristini identico mentre uno corrotto venga rifiutato.

Ogni push su `main` avvia la pipeline di GitHub Actions (`.github/workflows/ci.yml`): test del motore, installazione di Chromium e test end-to-end. Il test end-to-end verifica in un browser reale l'assenza di sovrapposizioni a 7 misure di schermo, gioca una partita intera premendo il Consiglio a ogni turno, ricarica a metà per provare «Riprendi la battaglia» e controlla gli Annali alla fine; gli screenshot vengono allegati all'esecuzione. Solo se tutto passa, il branch `gh-pages` viene aggiornato da `main` e GitHub Pages pubblica la nuova versione.

---

Regicide è un gioco di Badgers From Mars. Questa è una reimplementazione amatoriale delle regole con grafica originale.
