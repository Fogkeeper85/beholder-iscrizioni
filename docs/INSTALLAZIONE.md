# Installazione sul NAS (DSM 7 · Container Manager)

Guida di riferimento per installare e aggiornare l'app sul Synology DS423. Durante
l'installazione vera (attività F1.6) Claude la propone **un passo alla volta**, aspettando
l'esito di ogni passo prima del successivo. Impianto identico a quello dell'app doposcuola.

> I nomi delle voci di menu di DSM, GitHub e Tailscale sono quelli delle rispettive guide
> ufficiali e possono differire leggermente nell'interfaccia in italiano: se una voce non
> corrisponde, fermati e chiedi.

## Come è fatta

```
Internet ──► Tailscale Funnel  https://iscrizioni.mora-deneb.ts.net
                │
                ▼
   [container tailscale]  nodo "iscrizioni", tag "tag:beholder"
                │  rete interna del progetto: Serve inoltra ad "app:3000"
                ▼
   [container app]  Node.js sulla porta 3000, nessuna porta aperta sul NAS
                │
                ├──► Microsoft Graph (elenchi SharePoint, email da info@)
                └──► Entra ID (accesso degli organizzatori)
```

- L'immagine dell'app (`ghcr.io/fogkeeper85/beholder-iscrizioni`) la compila GitHub Actions a
  ogni merge in `main` ed è **pubblica**: il NAS la scarica senza token. Contiene solo il
  codice dell'app, mai dati o segreti.
- **Nessun dato sul NAS**: non c'è una cartella `data`. I dati stanno negli elenchi SharePoint
  del tenant; sul NAS restano i due file dei segreti, lo stato di Tailscale e i log.
- L'app gira con l'utente `node` dell'immagine, mai come root.

## Cartella del progetto sul NAS

Tutto sta in `/volume1/docker/beholder` (creata in F0.6):

| Elemento             | Da dove arriva                             | Contenuto                                      |
| -------------------- | ------------------------------------------ | ---------------------------------------------- |
| `docker-compose.yml` | `deploy/docker-compose.yml` del repository | i due container                                |
| `config/serve.json`  | `deploy/serve.json` del repository         | Tailscale Serve + Funnel sulla porta 443       |
| `.env`               | creato a mano, **solo sul NAS**            | `TS_AUTHKEY=...` (vedi `.env.example`)         |
| `app.env`            | creato a mano, **solo sul NAS**            | tenant, app Entra, segreto, chiave di sessione |
| `tailscale/`         | creata in F0.6                             | stato del nodo Tailscale                       |

## Prima installazione

### 1. File del progetto

1. In File Station, dentro `docker/beholder`, carica `serve.json` nella cartella `config`.
2. Carica `docker-compose.yml` dentro `docker/beholder`, dopo aver scritto nella riga `image:`
   dell'app la versione `sha-…` del rilascio (tabella "Rilasci" del cruscotto).

**Verifica**: in `docker/beholder` vedi `config`, `tailscale` e `docker-compose.yml`; in
`config` vedi `serve.json`.

### 2. File `app.env`

Con il pacchetto Text Editor di DSM (o con Blocco note sul PC, salvando con il nome tra
virgolette `"app.env"`, tipo "Tutti i file"), crea `app.env` in `docker/beholder` con le
cinque righe di `app.env.example` compilate:

- `ENTRA_TENANT_ID` e `ENTRA_CLIENT_ID`: dal cruscotto ("Dati di configurazione");
- `ENTRA_CLIENT_SECRET`: il segreto "NAS beholder" dal gestore di password;
- `ENTRA_SEGRETO_SCADENZA`: la scadenza di quel segreto come la mostra Entra, scritta
  AAAA-MM-GG (per "NAS beholder": `2028-12-08`);
- `SESSIONE_SEGRETO`: una stringa casuale lunga, nuova, generata dal gestore di password.

Se il file è stato scritto sul PC, cancellane la copia dal PC dopo il caricamento.

**Verifica**: in `docker/beholder` compare `app.env` (se File Station non lo mostra, chiedi
prima di continuare).

### 3. Auth key di Tailscale

1. Console di Tailscale → **Settings** → **Keys** → **Generate auth key**.
2. Impostazioni: **Reusable** spento; **Expiration** 1 giorno (basta per l'installazione);
   **Ephemeral** spento; **Tags** acceso con `tag:beholder`; **Pre-approved** acceso se
   compare.
3. **Generate key** e copia la chiave (inizia con `tskey-auth-`).

**Verifica**: la chiave compare nell'elenco con il tag `tag:beholder`.

### 4. File `.env`

Una sola riga: `TS_AUTHKEY=` seguito dalla chiave, nel file `.env` in `docker/beholder`
(stesso modo del passo 2).

**Verifica**: in `docker/beholder` compare `.env`.

### 5. Progetto in Container Manager

1. Container Manager → **Progetto** → **Crea**.
2. Nome: `beholder`; percorso: `/volume1/docker/beholder`; origine: il `docker-compose.yml`
   già presente nella cartella.
3. Salta le impostazioni del portale web e conferma: Container Manager scarica le immagini e
   avvia i due container.

**Verifica**:

- il progetto `beholder` ha il pallino verde e due container in esecuzione;
- nella console di Tailscale, pagina **Machines**, compare `iscrizioni` con il tag
  `tag:beholder`;
- nel log del container dell'app ci sono `[avvio] Iscrizioni Beholder, versione sha-…` e
  `[elenchi] Colonne degli elenchi SharePoint verificate: tutto a posto.` (se invece elenca
  colonne mancanti, vanno create prima di andare avanti).

### 6. Primo accesso

1. Dal telefono **con il Wi‑Fi spento** (rete mobile), apri
   `https://iscrizioni.mora-deneb.ts.net/organizzatori`.
2. **Entra con Microsoft** con l'account amministratore del tenant: si entra nell'area degli
   organizzatori con il ruolo Amministratore; la voce **Stato** mostra versione e verifica
   delle colonne.

**Verifica**: la pagina Eventi si apre con il tuo nome in alto; creando un evento di prova,
compare come riga nell'elenco SharePoint "Eventi".

### 7. Pulizia

- Togli il valore dopo `TS_AUTHKEY=` dal `.env` sul NAS: serve solo alla prima registrazione
  (`TS_AUTH_ONCE=true`) ed è monouso.
- Nella console di Tailscale, sulla macchina `iscrizioni`, controlla che la scadenza della
  chiave (key expiry) risulti disattivata: per i dispositivi con tag è l'impostazione
  predefinita.
- Cancella l'evento di prova da SharePoint (riga e cestino) o archivialo.

## Aggiornare l'app

Container Manager **non riscarica** un'immagine che ha già con lo stesso nome: con `latest`,
"Arresta → Crea" riavvia la versione vecchia. Per questo sul NAS la riga `image:` dell'app
indica la versione precisa, `sha-` seguito dalle prime 7 cifre del commit (per esempio
`sha-1888425`): un nome nuovo obbliga Container Manager a scaricarlo, si vede sempre quale
versione è installata e si può tornare a quella precedente.

Dopo il merge di una pull request, GitHub Actions pubblica la nuova immagine (workflow
"Immagine Docker", circa 2 minuti) con l'etichetta `latest` e con quella della versione. Claude
indica la versione da usare nella tabella "Rilasci" del cruscotto; si trova anche su GitHub,
scheda **Actions** → ultima esecuzione di "Immagine Docker" su `main` → riquadro "Versione da
indicare sul NAS". Poi:

1. Con Text Editor apri `docker/beholder/docker-compose.yml` e nella riga
   `image: ghcr.io/fogkeeper85/beholder-iscrizioni:...` sostituisci la parte dopo i due punti con
   la nuova versione; salva.
2. Container Manager → **Progetto** → `beholder` → **Arresta**, poi **Crea** (in inglese
   _Build_): scarica la versione indicata e riavvia.

**Verifica**: pallino verde; nel log dell'app la riga `[avvio]` riporta la nuova versione; la
pagina **Stato** dell'app la mostra.

Se un aggiornamento cambia anche altre righe del `docker-compose.yml` (per esempio nuove
variabili), Claude fornisce il file completo, già con la versione giusta: si carica al posto di
quello vecchio con File Station prima di "Arresta → Crea". Per tornare indietro si rimette la
versione precedente e si ripete il passo 2: non c'è un database da migrare.

## Rinnovare il segreto client (F5.2)

Il segreto "NAS beholder" scade l'08/12/2028. Quando scade, l'app non legge più gli elenchi, non
manda email e gli organizzatori non entrano. Da 60 giorni prima la pagina **Stato** lo segnala e
arriva un avviso a info@ (il primo giorno, poi ogni settimana, poi ogni giorno nell'ultima
settimana), purché `ENTRA_SEGRETO_SCADENZA` sia impostata nell'`app.env`. Per rinnovarlo:

1. Interfaccia di amministrazione di Entra → **Registrazioni app** → **Iscrizioni Beholder** →
   **Certificati e segreti** → **Nuovo segreto client**, scadenza 24 mesi. Copia subito il valore
   nel gestore di password: Entra lo mostra solo al momento della creazione.
2. Con Text Editor apri `docker/beholder/app.env`: il valore nuovo in `ENTRA_CLIENT_SECRET`, la
   sua scadenza in `ENTRA_SEGRETO_SCADENZA`; salva.
3. Container Manager → **Progetto** → `beholder` → **Arresta**, poi **Crea**.
4. **Verifica**: nella pagina Stato la nuova data, e un'operazione che legge gli elenchi (per
   esempio il registro di un evento) funziona.
5. Solo dopo la verifica, in Entra cancella il segreto vecchio e aggiorna la data nel cruscotto.

## Indirizzo di facciata (F2.7)

Tailscale Funnel accetta solo nomi `*.ts.net`. Per scrivere `https://iscrizioni.amicidelbeholder.it`
nelle email e nei QR, quell'indirizzo è una pagina statica su GitHub Pages (cartella
`facciata/`, pubblicata dal workflow `facciata.yml`) che rimanda all'app conservando percorso e
parametri: `…amicidelbeholder.it/conferma/K7PX2MQA` porta a `…mora-deneb.ts.net/conferma/K7PX2MQA`.
Da fare una volta, nell'ordine (Claude li propone in chat uno alla volta):

1. **Verifica del dominio su GitHub** (protegge `amicidelbeholder.it` e i suoi sottodomini da
   chi volesse usarli su GitHub): foto del profilo → Settings → Pages → Add a domain →
   `amicidelbeholder.it`. GitHub mostra un record TXT (`_github-pages-challenge-…`): si crea
   nel pannello DNS di Aruba, poi si torna su GitHub e si preme Verify.
2. **Pages nel repository**: `beholder-iscrizioni` → Settings → Pages → Source: **GitHub
   Actions**.
3. **Prima pubblicazione**: Actions → "Facciata" → Run workflow (parte da solo anche quando
   cambia la cartella `facciata/` su `main`).
4. **Dominio nel repository, prima del DNS**: Settings → Pages → Custom domain →
   `iscrizioni.amicidelbeholder.it` → Save. Con un workflow il file `CNAME` non serve.
5. **Record DNS su Aruba**: CNAME con nome `iscrizioni` e valore `fogkeeper85.github.io`
   (senza il nome del repository).
6. **HTTPS**: quando GitHub ha verificato il DNS, spuntare "Enforce HTTPS" (può servire fino a
   24 ore).
7. **Prova** dal telefono, su rete mobile: `https://iscrizioni.amicidelbeholder.it/` deve
   portare all'app; un link `/e/<evento>` alla pagina di quell'evento.
8. **App**: nel `docker-compose.yml` del NAS `INDIRIZZO_FACCIATA:
https://iscrizioni.amicidelbeholder.it`, poi "Arresta → Crea". `ORIGIN` resta l'indirizzo
   `ts.net`: è quello su cui l'app riceve i moduli.

Senza JavaScript la pagina porta solo alla pagina iniziale dell'app, dopo 5 secondi.

## Dati cancellati e cestino di SharePoint (dal 14/12/2026)

Le righe cancellate via Microsoft Graph finiscono nel cestino del sito con tutto il contenuto
(verificato sul tenant il 14/12/2026), e Graph non permette di svuotare il cestino di un sito.
Per questo l'app, prima di cancellare un'iscrizione, svuota le colonne con dati personali
(`COLONNE_DATI_PERSONALI` in `src/lib/server/elenchi/colonne.ts`): nel cestino resta solo una
riga con codice, evento, stato e date.

Perché funzioni, l'elenco **Iscrizioni** deve avere la cronologia delle versioni spenta,
altrimenti le versioni precedenti della riga conservano i dati: Impostazioni elenco →
Impostazioni controllo versioni → "Crea una versione ogni volta che si modifica un elemento" =
**No** (impostato il 14/12/2026). Se si ricrea l'elenco, va rimesso a **No**.

## Rete separata tra Tailscale e app (dal 14/12/2026)

Fino al 14/12/2026 l'app usava la rete del container Tailscale (`network_mode: service:tailscale`)
e ascoltava su `127.0.0.1`. Dopo un'interruzione di corrente il NAS ha ricreato il container
Tailscale; l'app, rimasta legata a quello vecchio, non ripartiva più ("deve essere associato ad
almeno una rete") e Funnel rispondeva 502. Ora i due container stanno sulla rete interna del
progetto e Tailscale Serve inoltra le richieste ad `app:3000`: ognuno riparte per conto suo.
Nessuna porta è aperta sul NAS; l'app è raggiungibile solo da Tailscale e dal NAS stesso.

Per passare un'installazione esistente (una volta sola, insieme all'aggiornamento di versione):

1. In `config/serve.json` sul NAS: `"Proxy": "http://127.0.0.1:3000"` diventa
   `"Proxy": "http://app:3000"`.
2. Nel `docker-compose.yml` sul NAS, servizio `app`: togliere le righe `network_mode:` e
   `depends_on:` (con `- tailscale`) e scrivere `HOST: 0.0.0.0` al posto di `HOST: 127.0.0.1`.
3. Container Manager → Progetto → `beholder` → **Arresta**, poi **Crea**.
4. Prova dal telefono su rete mobile, come dopo ogni aggiornamento.

## Se qualcosa non va

| Messaggio nel log dell'app                                                          | Cosa fare                                                                                                            |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Variabili del tenant non impostate: …`                                             | Controlla `app.env`: le righe del tenant devono avere un valore                                                      |
| `In "Eventi" mancano le colonne: …`                                                 | Crea le colonne in SharePoint (vedi § 4.2 delle istruzioni) e usa "Ripeti la verifica" in Stato                      |
| `Elenco "…" non raggiungibile: 401 …` o `403 …`                                     | Segreto scaduto o permesso `Sites.Selected` mancante sul sito: vedi F0.3 e F0.4 nel cruscotto                        |
| `Token Graph rifiutato (…)`                                                         | `ENTRA_CLIENT_SECRET` sbagliato o scaduto (scadenza 08/12/2028): vedi "Rinnovare il segreto client"                  |
| Accesso: "Microsoft non ha confermato l'accesso"                                    | URI di reindirizzamento diverso da quello registrato in Entra, oppure segreto errato                                 |
| Accesso: "Il tuo account non ha un ruolo in questa app"                             | Assegnare l'utente a un ruolo nell'applicazione aziendale "Iscrizioni Beholder" (Utenti e gruppi)                    |
| Accesso: pagina Microsoft "non hai accesso" con un account diverso da quello atteso | Il telefono usa da solo l'account Microsoft già collegato: assegnare il ruolo a quell'account (09/12/2026)           |
| Date degli eventi sfasate in SharePoint (es. 9 ore indietro), giuste nell'app       | Fuso del sito: Impostazioni internazionali (`/_layouts/15/regionalsetng.aspx`) → `(UTC+01:00) … Roma …` (09/12/2026) |
| Browser: "502 Bad Gateway" da `…mora-deneb.ts.net`                                  | Tailscale risponde ma l'app no: in Container Manager guardare lo stato e il log del container dell'app               |
| Container Manager: l'app "deve essere associata ad almeno una rete"                 | Versione con `network_mode` dopo un riavvio del NAS: Arresta → Crea, poi passare alla rete separata (sezione sopra)  |

## Fonti

- Tailscale in Docker, parametri (`TS_AUTH_ONCE`, `TS_SERVE_CONFIG` montato come cartella,
  `TS_USERSPACE` attivo di default): https://tailscale.com/docs/features/containers/docker/docker-params
- Tailscale, esempio di container affiancato con Serve/Funnel e `${TS_CERT_DOMAIN}`:
  https://tailscale.com/blog/docker-tailscale-guide
- Tailscale, auth key: https://tailscale.com/docs/features/access-control/auth-keys.md
- Tailscale, scadenza delle chiavi disattivata per i dispositivi con tag:
  https://tailscale.com/docs/features/access-control/key-expiry
- GitHub Pages, dominio personalizzato (CNAME verso `<utente>.github.io`, dominio da aggiungere
  in GitHub prima del DNS, file `CNAME` ignorato con un workflow):
  https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- GitHub Pages, verifica del dominio (record TXT `_github-pages-challenge-…`):
  https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages
- Tailscale Serve si collega all'app con il dialer di sistema (`SystemDial`), quindi un nome
  Docker come `app:3000` funziona anche in modalità userspace: sorgente di Tailscale 1.104.7,
  `ipn/ipnlocal/serve.go` (`getTransport`) e `net/tsdial/tsdial.go`.
- Impianto di riferimento: repository `fogkeeper85/doposcuola`, `docs/INSTALLAZIONE.md`
