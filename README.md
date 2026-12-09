# Iscrizioni — Amici del Beholder

Web app installabile (PWA) per le iscrizioni agli eventi di gioco di ruolo del gruppo
**Amici del Beholder** (Cremona): modulo pubblico con conferma via email, registro per gli
organizzatori, eventi con regole proprie (posti, età, adulti), tavoli per età.

Gira sul NAS Synology di casa ed è raggiungibile da Internet tramite Tailscale Funnel
all'indirizzo `https://iscrizioni.mora-deneb.ts.net` (indirizzo di facciata
`https://iscrizioni.amicidelbeholder.it`). I dati stanno negli elenchi SharePoint del tenant
Microsoft 365 del gruppo, non sul NAS.

> Requisiti, decisioni e avanzamento stanno nel Progetto Claude "App Amici del Beholder"
> (`ISTRUZIONI_PROGETTO.md` e `CRUSCOTTO.md`). Questo repository contiene solo il codice.

## Stato

Fase F1 (scheletro, accesso degli organizzatori, eventi): accesso con l'account Microsoft del
tenant e ruoli Amministratore/Organizzatore, eventi con regole proprie (posti, età, adulti,
finestra delle iscrizioni) e passaggi di stato, pagina pubblica con gli eventi aperti, pagina di
stato per l'amministratore, immagine Docker e guida di installazione. Il modulo di iscrizione
pubblico arriva con la fase F2.

## Installazione sul NAS

L'immagine `ghcr.io/fogkeeper85/beholder-iscrizioni` (linux/arm64) è compilata e pubblicata da
GitHub Actions a ogni merge in `main`. Sul NAS gira con Container Manager insieme a un
container Tailscale che la pubblica con Funnel: file in [`deploy/`](deploy/), procedura in
[`docs/INSTALLAZIONE.md`](docs/INSTALLAZIONE.md). Nessun dato personale resta sul NAS.

## Comandi

Servono Node.js 26 o successivo (`.nvmrc`).

| Comando                    | Cosa fa                                                             |
| -------------------------- | ------------------------------------------------------------------- |
| `npm ci --ignore-scripts`  | Installa le dipendenze esattamente come in `package-lock.json`      |
| `npm run dev`              | Avvia l'app in sviluppo su `http://localhost:5173`                  |
| `npm run verify`           | Stile, controllo dei tipi, test unitari e compilazione, in sequenza |
| `npm run test:unit`        | Test unitari (`-- --run` per una sola volta); usano il finto Graph  |
| `npm run test:e2e:install` | Scarica Chromium per i test end-to-end (una volta sola)             |
| `npm run test:e2e`         | Compila l'app e la prova nel browser con il finto Graph + Entra     |
| `npm run format`           | Riformatta il codice con Prettier                                   |
| `npm run build`            | Compila l'app per la produzione in `build/`                         |
| `npm run icone`            | Rigenera le icone PNG da `static/icone/icona.svg`                   |

In sviluppo locale, per non parlare con Microsoft, si avvia il finto servizio
(`node scripts/e2e-server.mjs` lo fa insieme all'app compilata) e si imposta
`GRAPH_SERVIZIO_DI_PROVA` con le variabili di `.env.test`.

## Tecnologie

- [SvelteKit](https://svelte.dev/docs/kit) con TypeScript e `adapter-node` (un solo processo Node)
- Node.js 26 (LTS)
- Microsoft Graph per gli elenchi SharePoint, l'invio delle email e l'accesso con Microsoft
- Vitest per i test unitari, Playwright per i test end-to-end
- ESLint e Prettier per lo stile del codice

Modello di partenza per l'impianto: [`fogkeeper85/doposcuola`](https://github.com/fogkeeper85/doposcuola).
