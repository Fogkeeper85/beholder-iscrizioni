/**
 * Sessione degli organizzatori (§ 4.1 e § 7): dopo l'accesso con Microsoft l'app tiene nome,
 * email e ruolo in un cookie firmato (HMAC-SHA256 con SESSIONE_SEGRETO), senza stato sul
 * server e senza database. Dura al massimo SOGLIE.sessioneOre: chi viene tolto dai ruoli in
 * Entra non entra più dal giorno dopo. Lo stesso meccanismo firma il cookie temporaneo
 * dell'accesso in corso (state, PKCE, nonce).
 */
import { SESSIONE_SEGRETO } from '$app/env/private';
import type { Cookies } from '@sveltejs/kit';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { SOGLIE } from '../configurazione';
import { ErroreConfigurazione } from '../graph/token';

export const RUOLI = ['Amministratore', 'Organizzatore'] as const;
export type Ruolo = (typeof RUOLI)[number];

export interface Organizzatore {
	nome: string;
	email: string;
	ruolo: Ruolo;
}

export const NOME_COOKIE_SESSIONE = 'sessione';
export const NOME_COOKIE_ACCESSO = 'accesso';
const DURATA_ACCESSO_MS = 10 * 60 * 1000;

function segreto(): string {
	if (!SESSIONE_SEGRETO)
		throw new ErroreConfigurazione('Variabile SESSIONE_SEGRETO non impostata.');
	return SESSIONE_SEGRETO;
}

function firma(testo: string): string {
	return createHmac('sha256', segreto()).update(testo).digest('base64url');
}

/** "payload.firma", con il payload JSON in base64url. */
export function firmaValore(dati: unknown): string {
	const payload = Buffer.from(JSON.stringify(dati)).toString('base64url');
	return `${payload}.${firma(payload)}`;
}

/** Il payload se la firma è valida, altrimenti null. */
export function leggiValoreFirmato<T>(valore: string | undefined): T | null {
	if (!valore) return null;
	const [payload, firmaRicevuta, ...resto] = valore.split('.');
	if (!payload || !firmaRicevuta || resto.length > 0) return null;
	const attesa = Buffer.from(firma(payload));
	const ricevuta = Buffer.from(firmaRicevuta);
	if (attesa.length !== ricevuta.length || !timingSafeEqual(attesa, ricevuta)) return null;
	try {
		return JSON.parse(Buffer.from(payload, 'base64url').toString()) as T;
	} catch {
		return null;
	}
}

interface SessioneFirmata extends Organizzatore {
	/** Scadenza, millisecondi dall'epoca. */
	scade: number;
}

/** Scrive il cookie di sessione per l'organizzatore. */
export function apriSessione(
	cookies: Cookies,
	organizzatore: Organizzatore,
	adesso = Date.now()
): void {
	const scade = adesso + SOGLIE.sessioneOre * 60 * 60 * 1000;
	cookies.set(
		NOME_COOKIE_SESSIONE,
		firmaValore({ ...organizzatore, scade } satisfies SessioneFirmata),
		{
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			expires: new Date(scade)
		}
	);
}

/** L'organizzatore della sessione nel cookie, oppure null se manca, è manomessa o scaduta. */
export function leggiSessione(cookies: Cookies, adesso = Date.now()): Organizzatore | null {
	const dati = leggiValoreFirmato<SessioneFirmata>(cookies.get(NOME_COOKIE_SESSIONE));
	if (!dati || typeof dati.scade !== 'number' || dati.scade <= adesso) return null;
	if (!RUOLI.includes(dati.ruolo) || !dati.nome || !dati.email) return null;
	return { nome: dati.nome, email: dati.email, ruolo: dati.ruolo };
}

export function chiudiSessione(cookies: Cookies): void {
	cookies.delete(NOME_COOKIE_SESSIONE, { path: '/' });
}

export interface AccessoInCorso {
	state: string;
	verifier: string;
	nonce: string;
	/** Pagina da aprire dopo l'accesso. */
	dopo: string;
	scade: number;
}

/** Cookie temporaneo con i dati dell'accesso in corso (10 minuti). */
export function salvaAccessoInCorso(
	cookies: Cookies,
	dati: Omit<AccessoInCorso, 'scade'>,
	adesso = Date.now()
): void {
	const scade = adesso + DURATA_ACCESSO_MS;
	cookies.set(NOME_COOKIE_ACCESSO, firmaValore({ ...dati, scade } satisfies AccessoInCorso), {
		path: '/accesso',
		httpOnly: true,
		sameSite: 'lax',
		expires: new Date(scade)
	});
}

/** Legge e cancella il cookie dell'accesso in corso. */
export function prelevaAccessoInCorso(
	cookies: Cookies,
	adesso = Date.now()
): AccessoInCorso | null {
	const dati = leggiValoreFirmato<AccessoInCorso>(cookies.get(NOME_COOKIE_ACCESSO));
	cookies.delete(NOME_COOKIE_ACCESSO, { path: '/accesso' });
	if (!dati || dati.scade <= adesso) return null;
	return dati;
}

/** Pagina da aprire dopo l'accesso: solo percorsi interni, per non rimandare a siti esterni. */
export function percorsoInterno(valore: string | null): string {
	if (!valore || !valore.startsWith('/') || valore.startsWith('//')) return '/organizzatori';
	return valore;
}
