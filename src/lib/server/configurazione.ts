/**
 * Configurazione dell'app in un solo posto (§ 6.2 delle istruzioni): le soglie temporali e
 * la lettura delle variabili del tenant. Chi deve cambiare un numero lo cambia qui.
 */
import {
	CASELLA_MITTENTE,
	ENTRA_CLIENT_ID,
	ENTRA_CLIENT_SECRET,
	ENTRA_TENANT_ID,
	INDIRIZZO_FACCIATA,
	SESSIONE_SEGRETO,
	SHAREPOINT_SITO
} from '$app/env/private';

/**
 * Indirizzo da scrivere nelle email: la facciata (https://iscrizioni.amicidelbeholder.it,
 * F2.7) se impostata, altrimenti l'origine da cui l'app è raggiunta.
 */
export function indirizzoPubblico(origine: string): string {
	return INDIRIZZO_FACCIATA || origine;
}

/**
 * Origine dell'app per chi lavora senza una richiesta (il pianificatore): la variabile ORIGIN
 * di adapter-node, impostata nel docker-compose.yml. Vuota in sviluppo.
 */
export function origineApp(): string {
	return (process.env.ORIGIN ?? '').replace(/\/+$/, '');
}

/** Soglie in giorni e orari, usate dal pianificatore (F2.5) e dalle email. */
export const SOGLIE = {
	/** Giorni senza conferma dopo i quali parte il promemoria. */
	promemoriaDopoGiorni: 3,
	/** Giorni senza conferma dopo i quali l'iscrizione scade. */
	scadenzaDopoGiorni: 7,
	/** Giorni dopo la fine dell'evento oltre i quali righe ed email vengono cancellate. */
	cancellazioneDopoGiorni: 30,
	/** Ora italiana in cui gira il pianificatore ogni giorno. */
	oraPianificatore: 9,
	/** Durata massima della sessione di un organizzatore, in ore. */
	sessioneOre: 24,
	/** Lunghezza del codice iscrizione (lettere maiuscole e cifre). */
	lunghezzaCodice: 8,
	/** Giorni prima della scadenza del segreto client da cui partono gli avvisi (F5.2). */
	avvisoSegretoGiorni: 60
} as const;

export { ELENCHI } from './elenchi/colonne';

export const FUSO_ORARIO = 'Europe/Rome';

/** Variabili del tenant, con il loro nome, per i controlli all'avvio e nella pagina di stato. */
const VARIABILI_TENANT: Record<string, string> = {
	ENTRA_TENANT_ID,
	ENTRA_CLIENT_ID,
	ENTRA_CLIENT_SECRET,
	SESSIONE_SEGRETO,
	SHAREPOINT_SITO,
	CASELLA_MITTENTE
};

/** Nomi delle variabili del tenant lasciate vuote. */
export function configurazioneMancante(): string[] {
	return Object.entries(VARIABILI_TENANT)
		.filter(([, valore]) => !valore)
		.map(([nome]) => nome);
}

/** Vero quando tutte le variabili del tenant sono impostate. */
export function tenantConfigurato(): boolean {
	return configurazioneMancante().length === 0;
}
