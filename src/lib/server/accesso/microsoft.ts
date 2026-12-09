/**
 * Accesso degli organizzatori con l'account Microsoft del tenant (§ 4.1): OpenID Connect con
 * codice di autorizzazione e PKCE. L'app manda il browser a Entra ID, riceve un codice,
 * lo scambia con un id_token, ne verifica firma, emittente, destinatario e nonce, e legge il
 * ruolo dal claim `roles` (i ruoli app assegnati in Entra). Solo chi ha un ruolo entra.
 */
import { ENTRA_CLIENT_ID, ENTRA_CLIENT_SECRET } from '$app/env/private';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { createHash, randomBytes } from 'node:crypto';
import {
	emittenteAtteso,
	indirizzoAutorizzazione,
	indirizzoChiavi,
	indirizzoToken
} from '../graph/indirizzi';
import { ErroreConfigurazione } from '../graph/token';
import { RUOLI, type Organizzatore, type Ruolo } from './sessione';

/** Percorso del ritorno da Microsoft: deve coincidere con l'URI registrato in Entra. */
export const PERCORSO_RITORNO = '/accesso/microsoft';

/** Motivi con cui un accesso può fallire; la pagina di accesso li traduce in frasi. */
export type MotivoRifiuto = 'annullato' | 'scaduto' | 'non-valido' | 'senza-ruolo' | 'errore';

export class AccessoRifiutato extends Error {
	constructor(public readonly motivo: MotivoRifiuto) {
		super(`Accesso rifiutato: ${motivo}`);
		this.name = 'AccessoRifiutato';
	}
}

function casuale(byte = 32): string {
	return randomBytes(byte).toString('base64url');
}

function controllaConfigurazione(): void {
	if (!ENTRA_CLIENT_ID || !ENTRA_CLIENT_SECRET) {
		throw new ErroreConfigurazione(
			'Variabili ENTRA_CLIENT_ID o ENTRA_CLIENT_SECRET non impostate.'
		);
	}
}

/** Indirizzo a cui mandare il browser, con i valori da conservare nel cookie dell'accesso. */
export function preparaAccesso(origine: string): {
	indirizzo: string;
	state: string;
	verifier: string;
	nonce: string;
} {
	controllaConfigurazione();
	const state = casuale(16);
	const verifier = casuale(32);
	const nonce = casuale(16);
	const challenge = createHash('sha256').update(verifier).digest('base64url');
	const parametri = new URLSearchParams({
		client_id: ENTRA_CLIENT_ID,
		response_type: 'code',
		redirect_uri: `${origine}${PERCORSO_RITORNO}`,
		response_mode: 'query',
		scope: 'openid profile email',
		state,
		nonce,
		code_challenge: challenge,
		code_challenge_method: 'S256'
	});
	return {
		indirizzo: `${indirizzoAutorizzazione()}?${parametri.toString()}`,
		state,
		verifier,
		nonce
	};
}

let chiavi: ReturnType<typeof createRemoteJWKSet> | null = null;

function chiaviPubbliche() {
	chiavi ??= createRemoteJWKSet(new URL(indirizzoChiavi()));
	return chiavi;
}

/** Dimentica le chiavi scaricate (nei test). */
export function azzeraChiavi(): void {
	chiavi = null;
}

interface ClaimEntra extends JWTPayload {
	name?: string;
	preferred_username?: string;
	email?: string;
	roles?: string[];
	nonce?: string;
}

/**
 * Scambia il codice ricevuto da Microsoft con l'id_token e ne ricava l'organizzatore.
 * Lancia AccessoRifiutato se il token non è valido o l'utente non ha un ruolo.
 */
export async function completaAccesso(
	origine: string,
	codice: string,
	verifier: string,
	nonce: string
): Promise<Organizzatore> {
	controllaConfigurazione();
	const risposta = await fetch(indirizzoToken(), {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			client_id: ENTRA_CLIENT_ID,
			client_secret: ENTRA_CLIENT_SECRET,
			grant_type: 'authorization_code',
			code: codice,
			redirect_uri: `${origine}${PERCORSO_RITORNO}`,
			code_verifier: verifier,
			scope: 'openid profile email'
		})
	});
	if (!risposta.ok) {
		await risposta.body?.cancel();
		throw new AccessoRifiutato('non-valido');
	}
	const dati = (await risposta.json()) as { id_token?: string };
	if (!dati.id_token) throw new AccessoRifiutato('non-valido');

	let claim: ClaimEntra;
	try {
		const verificato = await jwtVerify<ClaimEntra>(dati.id_token, chiaviPubbliche(), {
			issuer: emittenteAtteso(),
			audience: ENTRA_CLIENT_ID
		});
		claim = verificato.payload;
	} catch {
		throw new AccessoRifiutato('non-valido');
	}
	if (claim.nonce !== nonce) throw new AccessoRifiutato('non-valido');

	const ruolo = ruoloPrincipale(claim.roles);
	if (!ruolo) throw new AccessoRifiutato('senza-ruolo');
	const email = claim.preferred_username ?? claim.email ?? '';
	const nome = claim.name?.trim() || email;
	if (!nome) throw new AccessoRifiutato('non-valido');
	return { nome, email, ruolo };
}

/** Il ruolo più alto tra quelli nel token, oppure null. */
export function ruoloPrincipale(ruoli: string[] | undefined): Ruolo | null {
	if (!Array.isArray(ruoli)) return null;
	for (const ruolo of RUOLI) if (ruoli.includes(ruolo)) return ruolo;
	return null;
}
