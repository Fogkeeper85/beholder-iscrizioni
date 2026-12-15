# Grafica dell'app: la locanda

Versione "4c · Locanda dipinta", scelta da Manuel il 15/12/2026 sulla tela di progetto
(https://claude.ai/artifact/RuBPKMi7H4vmeXHuiuwLXt).

## Com'è fatta

- **Parete** di assi di legno (sfondo di `html`): sul telefono un pannello largo quanto lo
  schermo, ripetuto in verticale; sugli schermi larghi pannelli da 780 px con i montanti, e la
  colonna dei contenuti (720 px) sta tra due montanti.
- **Insegna** appesa con le catene (`+layout.svelte`): sulla tavola il logo e il nome, con misure
  in `cqw`, così crescono con l'insegna. È anche il link alla pagina iniziale.
- **Un solo asse**: tavola dell'insegna, menu, titolo della pagina (`h1`), link `.indietro` e
  pergamene stanno tutti al centro della colonna dei contenuti, cioè del pannello centrale.
- **Menu** sotto l'insegna e sopra il titolo: una fila centrata di targhe di legno tutte uguali
  (`.targa`); la pagina in cui si è ha il bordo dorato e la sottolineatura. Per gli organizzatori,
  sotto le targhe, la riga "Hai fatto l'accesso come …"; per il pubblico la sola targa
  "Organizzatori".
- **`.foglio`**: pergamena lunga, per moduli e testi.
- **`.avviso`** (da usare insieme a `.foglio`): pergamena bruciata appesa con due puntine, per le
  informazioni di un evento (home, pagina dell'evento, conferma).
- **`.messaggio`**: lavagnetta con la scritta in gesso; `.errore` e `.ok` aggiungono una riga di
  gesso rosso o verde.
- **Pulsanti** e `a.pulsante`: assi di legno.
- **Email** (`src/lib/server/email/testi.ts`): stessi colori senza immagini, che molti programmi
  di posta bloccano: testata scura con il nome del gruppo in oro, corpo color pergamena,
  inchiostro scuro e link rosso bruno.
- **QR code** di ogni evento (`src/lib/server/qr.ts`): nero su bianco, con il margine bianco,
  così si legge anche stampato piccolo; nella pagina dell'evento sta in una cornice bianca.
- Caratteri: Almendra SC (titoli, insegna) e Atkinson Hyperlegible Next (tutto il resto), entrambi
  serviti dall'app (la CSP ammette solo caratteri `'self'`).
- I colori cambiano per contesto: le variabili (`--testo`, `--inchiostro`, …) sono ridefinite
  dentro `.foglio`/`.avviso` (inchiostro scuro) e `.messaggio` (gesso chiaro), così gli stili delle
  pagine continuano a usare le stesse variabili.

## Le immagini

In `src/lib/assets/tema/`, ognuna in due misure: la normale per il telefono e `-pc` per gli schermi
da 48 rem in su (circa il doppio dei pixel mostrati, per gli schermi ad alta densità).

| File                           | Cos'è                           | Note                                                     |
| ------------------------------ | ------------------------------- | -------------------------------------------------------- |
| `parete(-pc).webp`             | parete di assi con due montanti | luce angolata tolta, si ripete senza stacchi             |
| `insegna(-pc).webp`            | insegna vuota con staffa/catene | la tavola occupa x 9,9–90,8 %, y 48–99,5 % dell'immagine |
| `pergamena-lunga(-pc).webp`    | `.foglio`                       | border-image-slice `8.19% 5% 2.93% 13.125%`              |
| `pergamena-bruciata(-pc).webp` | `.avviso`                       | border-image-slice `5.01% 17% 13.61% 7%`                 |
| `lavagna(-pc).webp`            | `.messaggio`                    | border-image-slice `10.27% 5.11%`                        |
| `asse.webp`                    | sfondo dei pulsanti             | ritagliata dalla tavola dell'insegna                     |
| `logo.webp`                    | il Beholder nel bollino         | dall'immagine di ottobre, scontornata                    |

Le parti dipinte sono state generate con Canva (team CSV Lombardia Sud), scontornate e preparate
con gli script Python che stanno, con gli originali, nella cartella del progetto sul PC di Manuel
(`Documenti Claude\App Amici del Beholder\grafica\`). Le percentuali di `border-image-slice`
valgono per entrambe le misure: se si sostituisce un'immagine con un'altra di proporzioni diverse
vanno ricalcolate (angoli e bordi che non si devono deformare).

Le icone dell'app (`static/icone/`) si rigenerano dal logo con `npm run icone`.
