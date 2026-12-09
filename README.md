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

Fase F0 (preparazione): repository creato il 09/12/2026, nessun codice ancora. Il codice
arriva con la fase F1.

## Tecnologie previste

- [SvelteKit](https://svelte.dev/docs/kit) con TypeScript e `adapter-node` (un solo processo Node)
- Node.js 26 (LTS)
- Microsoft Graph per gli elenchi SharePoint, l'invio delle email e l'accesso con Microsoft
- Vitest per i test unitari, Playwright per i test end-to-end
- ESLint e Prettier per lo stile del codice

Modello di partenza per l'impianto: [`fogkeeper85/doposcuola`](https://github.com/fogkeeper85/doposcuola).
