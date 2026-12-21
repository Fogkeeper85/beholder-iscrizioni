# Istruzioni per Claude — repository beholder-iscrizioni

## Contesto

- App per le iscrizioni agli eventi di gioco di ruolo del gruppo informale "Amici del
  Beholder" (Cremona), di cui Manuel è organizzatore e amministratore del tenant Microsoft 365.
- Requisiti, decisioni e avanzamento stanno nel Progetto Claude "App Amici del Beholder"
  (`ISTRUZIONI_PROGETTO.md`, `CRUSCOTTO.md`): leggili a inizio sessione e riparti dalla
  "Prossima azione" del cruscotto. Questo file copre solo il lavoro sul codice.
- Modello di partenza: il repository `fogkeeper85/doposcuola` (stesso impianto SvelteKit,
  immagine Docker da GitHub Actions, container Tailscale con Funnel sul NAS). Da lì si copia
  l'impianto, non la logica: qui non c'è SQLite, i dati stanno negli elenchi SharePoint.
- Rispondi a Manuel sempre in italiano. Commenti, messaggi di commit e testi dell'interfaccia
  in italiano.

## Regole

- Mai segreti (auth key Tailscale, segreto client dell'app Entra, token) nel codice o nei file
  del repository: solo nel `.env` (Tailscale) e nell'`app.env` (app) sul NAS. Ogni nuova
  variabile va aggiunta a `app.env.example` senza valore segreto e a `src/env.ts`; quelle dei
  test unitari stanno in `.env.test` (valori finti, nel repository).
- **Nessun dato personale sul NAS**: niente database locale con dati delle persone, niente
  nomi, email, telefoni o date di nascita nei log, negli errori mostrati e negli avvisi. Nei
  log si scrivono solo codici iscrizione e id delle righe.
- I dati vivono negli elenchi SharePoint "Eventi", "Iscrizioni" e "Tavoli" del sito "Tana del
  Beholder", letti e scritti via Microsoft Graph con permesso `Sites.Selected`; le email
  partono da `info@amicidelbeholder.it` via Graph. Le colonne degli elenchi si creano a mano in
  SharePoint su indicazione di Claude: l'app, all'avvio, verifica che esistano e segnala le
  mancanti.
- I campi del modulo di iscrizione stanno in un solo file (`src/lib/modulo/campi.ts`): si
  cambiano lì, mai sparsi nelle pagine; ogni campo indica la colonna SharePoint di destinazione.
- Le soglie (3 giorni promemoria, 7 giorni scadenza, 30 giorni cancellazione, ora del
  pianificatore) stanno in un unico file di configurazione, non nel codice.
- Date salvate in UTC e mostrate nel fuso Europe/Rome; l'età si calcola alla data di inizio
  dell'evento.
- Il codice solo-server va in `src/lib/server/` (SvelteKit ne blocca l'import dal browser).
- SvelteKit 3: si importa con `#lib/...` (non `$lib`) indicando il file con estensione,
  ad esempio `#lib/server/graph/elenchi.ts`; le variabili d'ambiente si definiscono in
  `src/env.ts` e si leggono da `$app/env/private`.
- Nomi del dominio (elenchi, colonne, funzioni dell'app) in italiano.
- Nessuna pagina di errore 404 (richiesta di Manuel, 21/12/2026): quando quello che una pagina
  mostra non c'è più (evento, iscrizione, indirizzo vecchio) si usa un rimando con avviso di
  `#lib/server/rimandi.ts` (testi in `src/lib/rimandi.ts`), mai `error(404)`; gli indirizzi
  inesistenti li prende `src/routes/[...percorso]`. Il test `indietro.e2e.ts` lo controlla.
- Pagine riservate agli organizzatori: controllo del ruolo (letto dal token Microsoft) nel
  `+layout.server.ts` **e** in ogni azione del modulo (le azioni non passano dal layout). Link
  interni con `resolve()` di `$app/paths`.
- Testi dell'interfaccia e delle email: italiano semplice, frasi complete, niente maiuscolo per
  le etichette; un solo link per email, mai accorciato.
- Lavora su un ramo per fase (es. `fase-1`), con un commit per attività, e apri una pull request
  verso `main`: Manuel approva prima del merge. L'app sul NAS si aggiorna una volta per rilascio
  (tabella "Rilasci" del cruscotto), indicando la versione `sha-…` nel compose.
- Prima di ogni commit esegui `npm run verify` e `npm run test:e2e`: devono passare.
- Le versioni di librerie e runtime si verificano al momento dell'uso, non a memoria.
- Le procedure sul tenant Microsoft 365, su Tailscale e sul NAS si propongono a Manuel un passo
  alla volta, aspettando l'esito di ogni passo.

## Ambiente di sviluppo nel cloud

L'ambiente cloud di Claude può avere una versione di Node più vecchia di quella richiesta
(`.nvmrc`: 26). Per ottenere Node 26 senza installarlo globalmente:

```bash
npx -y -p node@26 node --version   # scarica Node 26 nella cache di npx
# poi metti in testa al PATH la cartella che contiene quel binario, ad esempio:
export PATH="$(dirname "$(npx -y -p node@26 node -p process.execPath)"):$PATH"
```

Le dipendenze si installano con `npm ci --ignore-scripts` seguito da `npx svelte-kit sync`.

Microsoft Graph non è raggiungibile dall'ambiente cloud: i test unitari e quelli end-to-end
usano il finto servizio Graph + Entra locale (`src/lib/server/graph/finto-graph.ts` e
`finto-entra.ts`, avviato da ogni file di test sulla porta 4811 e da `scripts/e2e-server.mjs`
sulla 4800); la prova vera si fa sul NAS. I test unitari girano un file alla volta
(`fileParallelism: false`) proprio per la porta condivisa.

TypeScript resta alla serie 6 (`^6`): la 7 (compilatore nativo) non è ancora provata con
svelte-check; verificare prima di aggiornare.

Docker: la CLI c'è e il demone si può avviare (`dockerd &`), ma i registri di immagini (Docker
Hub, ghcr.io) sono bloccati, quindi l'immagine non si compila qui. La prova vera la fa il
workflow `immagine.yml` su GitHub.

Se Chromium è preinstallato (ad esempio in `/opt/pw-browsers`), usalo per i test e2e con:

```bash
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium-<revisione>/chrome-linux64/chrome
```
