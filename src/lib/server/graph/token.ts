/**
 * Token di accesso dell'app a Microsoft Graph (flusso "client credentials": l'app agisce
 * da sola, senza un utente). Il token vale circa un'ora: si tiene in memoria e si rinnova
 * qualche minuto prima della scadenza.
 */
import { ENTRA_CLIENT_ID, ENTRA_CLIENT_SECRET, ENTRA_TENANT_ID } from '$app/env/private';
import { indirizzoToken } from './indirizzi';

const ANTICIPO_RINNOVO_MS = 5 * 60 * 1000;

interface TokenInMemoria {
	valore: string;
	scadeIl: number;
}

let token: TokenInMemoria | null = null;
let inCorso: Promise<string> | null = null;

export class ErroreConfigurazione extends Error {}

function controllaConfigurazione(): void {
	if (!ENTRA_TENANT_ID || !ENTRA_CLIENT_ID || !ENTRA_CLIENT_SECRET) {
		throw new ErroreConfigurazione(
			'Variabili ENTRA_TENANT_ID, ENTRA_CLIENT_ID o ENTRA_CLIENT_SECRET non impostate.'
		);
	}
}

async function richiediToken(adesso: number): Promise<string> {
	controllaConfigurazione();
	const corpo = new URLSearchParams({
		client_id: ENTRA_CLIENT_ID,
		client_secret: ENTRA_CLIENT_SECRET,
		scope: 'https://graph.microsoft.com/.default',
		grant_type: 'client_credentials'
	});
	const risposta = await fetch(indirizzoToken(), {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: corpo
	});
	if (!risposta.ok) {
		// Il corpo dell'errore di Entra contiene solo codici, nessun dato personale
		const testo = await risposta.text().catch(() => '');
		throw new Error(`Token Graph rifiutato (${risposta.status}): ${testo.slice(0, 300)}`);
	}
	const dati = (await risposta.json()) as { access_token: string; expires_in: number };
	token = { valore: dati.access_token, scadeIl: adesso + dati.expires_in * 1000 };
	return token.valore;
}

/** Token valido, rinnovato se serve. Le richieste concorrenti aspettano lo stesso rinnovo. */
export async function tokenGraph(adesso = Date.now()): Promise<string> {
	if (token && token.scadeIl - ANTICIPO_RINNOVO_MS > adesso) return token.valore;
	if (!inCorso) {
		inCorso = richiediToken(adesso).finally(() => {
			inCorso = null;
		});
	}
	return inCorso;
}

/** Dimentica il token (dopo un 401, o nei test). */
export function azzeraToken(): void {
	token = null;
}
