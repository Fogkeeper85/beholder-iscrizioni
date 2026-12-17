/**
 * Variabili d'ambiente dell'app, validate da SvelteKit all'avvio
 * e importabili da `$app/env/private` (solo lato server).
 *
 * Ogni variabile aggiunta qui va riportata in `.env.example`.
 * Le variabili di adapter-node (ORIGIN, PORT, HOST, ...) non vanno qui: le legge l'adapter.
 *
 * Le variabili del tenant Microsoft possono restare vuote in sviluppo e nei test: l'app si
 * avvia lo stesso e segnala l'assenza nel log e nella pagina di stato; le funzioni che ne
 * hanno bisogno (Graph, accesso con Microsoft) falliscono con un messaggio chiaro.
 */
import { defineEnvVars } from '@sveltejs/kit/env';

/** Testo ripulito, oppure stringa vuota. */
const testo = (value: string | undefined) => value?.trim() ?? '';

/** Indirizzo https:// senza barra finale, oppure stringa vuota. */
const indirizzo = (nome: string) => (value: string | undefined) => {
	const valore = testo(value);
	if (!valore) return '';
	let url: URL;
	try {
		url = new URL(valore);
	} catch {
		throw new Error(`${nome} non è un indirizzo valido.`);
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') {
		throw new Error(`${nome} deve iniziare con https://.`);
	}
	return url.origin;
};

export const variables = defineEnvVars({
	/** Versione dell'immagine Docker ("sha-…"), impostata durante la compilazione su GitHub. */
	VERSIONE_APP: {
		schema: (value) => testo(value) || 'sviluppo'
	},
	/** Tenant Entra ID degli Amici del Beholder (ID directory). */
	ENTRA_TENANT_ID: { schema: testo },
	/** App registrata "Iscrizioni Beholder": ID applicazione (client). */
	ENTRA_CLIENT_ID: { schema: testo },
	/** Segreto client dell'app registrata: solo nel `.env` sul NAS. */
	ENTRA_CLIENT_SECRET: { schema: testo },
	/**
	 * Data di scadenza del segreto client, "AAAA-MM-GG" (F5.2): sta nell'`app.env` accanto al
	 * segreto e si aggiorna a ogni rinnovo. Non è segreta. Una data scritta male non blocca
	 * l'avvio: la pagina di stato la segnala.
	 */
	ENTRA_SEGRETO_SCADENZA: { schema: testo },
	/** Chiave con cui l'app firma il cookie di sessione degli organizzatori. */
	SESSIONE_SEGRETO: { schema: testo },
	/**
	 * Sito SharePoint degli elenchi, nella forma accettata da Graph:
	 * "energiamocremona.sharepoint.com:/sites/TanadelBeholder".
	 */
	SHAREPOINT_SITO: { schema: testo },
	/** Casella condivisa da cui partono le email e a cui arrivano gli avvisi. */
	CASELLA_MITTENTE: { schema: testo },
	/**
	 * Indirizzo scritto nelle email e nei QR (la "facciata" https://iscrizioni.amicidelbeholder.it),
	 * che reindirizza all'indirizzo Funnel dell'app. Se manca si usa ORIGIN.
	 */
	INDIRIZZO_FACCIATA: { schema: indirizzo('INDIRIZZO_FACCIATA') },
	/**
	 * Solo per sviluppo e test: origine di un finto servizio Graph sul computer stesso
	 * (es. "http://127.0.0.1:4800") usato al posto di https://graph.microsoft.com.
	 * Valgono solo indirizzi 127.0.0.1 o localhost; sul NAS resta vuota.
	 */
	GRAPH_SERVIZIO_DI_PROVA: {
		schema: (value) => {
			const valore = testo(value);
			if (!valore) return '';
			const url = new URL(valore);
			if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)) {
				throw new Error(
					'GRAPH_SERVIZIO_DI_PROVA accetta solo http://127.0.0.1 o http://localhost.'
				);
			}
			return url.origin;
		}
	}
});
