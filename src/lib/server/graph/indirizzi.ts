/**
 * Indirizzi di Microsoft Graph e di Entra ID. In sviluppo e nei test, se è impostata
 * GRAPH_SERVIZIO_DI_PROVA, tutte le chiamate vanno al finto servizio locale
 * (`finto-graph.ts`), che ne imita i percorsi.
 */
import { ENTRA_TENANT_ID, GRAPH_SERVIZIO_DI_PROVA } from '$app/env/private';

/** Base delle chiamate Graph, senza barra finale: ".../v1.0". */
export function baseGraph(): string {
	return GRAPH_SERVIZIO_DI_PROVA
		? `${GRAPH_SERVIZIO_DI_PROVA}/v1.0`
		: 'https://graph.microsoft.com/v1.0';
}

/** Base di Entra ID per il tenant, senza barra finale. */
export function baseEntra(): string {
	return GRAPH_SERVIZIO_DI_PROVA
		? `${GRAPH_SERVIZIO_DI_PROVA}/login/${ENTRA_TENANT_ID}`
		: `https://login.microsoftonline.com/${ENTRA_TENANT_ID}`;
}

export function indirizzoToken(): string {
	return `${baseEntra()}/oauth2/v2.0/token`;
}

export function indirizzoAutorizzazione(): string {
	return `${baseEntra()}/oauth2/v2.0/authorize`;
}

export function indirizzoChiavi(): string {
	return `${baseEntra()}/discovery/v2.0/keys`;
}

/** Emittente atteso nei token di accesso degli organizzatori. */
export function emittenteAtteso(): string {
	return `${baseEntra()}/v2.0`;
}

/** Vero quando l'app parla con il finto servizio locale. */
export function inProva(): boolean {
	return Boolean(GRAPH_SERVIZIO_DI_PROVA);
}
