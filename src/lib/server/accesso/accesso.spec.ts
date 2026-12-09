import type { Cookies } from '@sveltejs/kit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { avviaFintoGraph, type FintoGraph } from '../graph/finto-graph';
import {
	AccessoRifiutato,
	azzeraChiavi,
	completaAccesso,
	preparaAccesso,
	ruoloPrincipale
} from './microsoft';
import {
	apriSessione,
	chiudiSessione,
	firmaValore,
	leggiSessione,
	leggiValoreFirmato,
	prelevaAccessoInCorso,
	salvaAccessoInCorso
} from './sessione';

// Finto Graph sulla porta di `.env.test`
const PORTA = 4811;
let finto: FintoGraph;

beforeAll(async () => {
	finto = await avviaFintoGraph(PORTA);
	azzeraChiavi();
});

afterAll(async () => {
	await finto.chiudi();
});

/** Cookie in memoria, con la stessa interfaccia di SvelteKit. */
function cookieFinti(): Cookies {
	const valori = new Map<string, string>();
	return {
		get: (nome) => valori.get(nome),
		getAll: () => [...valori].map(([name, value]) => ({ name, value })),
		set: (nome, valore) => void valori.set(nome, valore),
		delete: (nome) => void valori.delete(nome),
		serialize: () => '',
		parse: () => ({ name: '', value: '' })
	};
}

describe('valori firmati', () => {
	it('rilegge ciò che ha firmato e rifiuta le manomissioni', () => {
		const firmato = firmaValore({ a: 1 });
		expect(leggiValoreFirmato(firmato)).toEqual({ a: 1 });
		const [payload] = firmato.split('.');
		expect(leggiValoreFirmato(`${payload}.firmafalsa`)).toBeNull();
		expect(leggiValoreFirmato(`${payload}x.${firmato.split('.')[1]}`)).toBeNull();
		expect(leggiValoreFirmato(undefined)).toBeNull();
		expect(leggiValoreFirmato('senza-punto')).toBeNull();
	});
});

describe('sessione', () => {
	const organizzatore = { nome: 'Orga', email: 'orga@finto.test', ruolo: 'Organizzatore' as const };

	it('apre, legge e chiude', () => {
		const cookies = cookieFinti();
		apriSessione(cookies, organizzatore);
		expect(leggiSessione(cookies)).toEqual(organizzatore);
		chiudiSessione(cookies);
		expect(leggiSessione(cookies)).toBeNull();
	});

	it('scade dopo la durata massima', () => {
		const cookies = cookieFinti();
		apriSessione(cookies, organizzatore, 0);
		expect(leggiSessione(cookies, 23 * 3600 * 1000)).toEqual(organizzatore);
		expect(leggiSessione(cookies, 25 * 3600 * 1000)).toBeNull();
	});

	it('il cookie dell’accesso in corso si legge una volta sola', () => {
		const cookies = cookieFinti();
		salvaAccessoInCorso(cookies, { state: 's', verifier: 'v', nonce: 'n', dopo: '/organizzatori' });
		expect(prelevaAccessoInCorso(cookies)).toMatchObject({ state: 's', dopo: '/organizzatori' });
		expect(prelevaAccessoInCorso(cookies)).toBeNull();
	});
});

describe('accesso con Microsoft', () => {
	it('prepara un indirizzo di autorizzazione con PKCE', () => {
		const { indirizzo, state, verifier, nonce } = preparaAccesso('http://app.test');
		const url = new URL(indirizzo);
		expect(url.pathname).toContain('/oauth2/v2.0/authorize');
		expect(url.searchParams.get('client_id')).toBe('client-finto');
		expect(url.searchParams.get('redirect_uri')).toBe('http://app.test/accesso/microsoft');
		expect(url.searchParams.get('state')).toBe(state);
		expect(url.searchParams.get('nonce')).toBe(nonce);
		expect(url.searchParams.get('code_challenge_method')).toBe('S256');
		expect(verifier.length).toBeGreaterThan(40);
	});

	/** Simula la scelta dell'utente sulla pagina finta e restituisce il codice. */
	async function codicePer(
		utente: string,
		origine: string,
		state: string,
		nonce: string,
		challenge: string
	) {
		const scelta = new URL(`${finto.origine}/login/tenant-finto/finto-scelta`);
		scelta.searchParams.set('client_id', 'client-finto');
		scelta.searchParams.set('redirect_uri', `${origine}/accesso/microsoft`);
		scelta.searchParams.set('state', state);
		scelta.searchParams.set('nonce', nonce);
		scelta.searchParams.set('code_challenge', challenge);
		scelta.searchParams.set('utente', utente);
		const risposta = await fetch(scelta, { redirect: 'manual' });
		const ritorno = new URL(risposta.headers.get('location') ?? '');
		return ritorno.searchParams.get('code') ?? '';
	}

	it('completa l’accesso di un amministratore con token firmato', async () => {
		const { indirizzo, verifier, state, nonce } = preparaAccesso('http://app.test');
		const challenge = new URL(indirizzo).searchParams.get('code_challenge') ?? '';
		const codice = await codicePer('admin', 'http://app.test', state, nonce, challenge);
		const organizzatore = await completaAccesso('http://app.test', codice, verifier, nonce);
		expect(organizzatore).toEqual({
			nome: 'Manuel Finto',
			email: 'manuel@finto.test',
			ruolo: 'Amministratore'
		});
	});

	it('rifiuta chi non ha un ruolo', async () => {
		const { indirizzo, verifier, state, nonce } = preparaAccesso('http://app.test');
		const challenge = new URL(indirizzo).searchParams.get('code_challenge') ?? '';
		const codice = await codicePer('estraneo', 'http://app.test', state, nonce, challenge);
		await expect(completaAccesso('http://app.test', codice, verifier, nonce)).rejects.toMatchObject(
			{
				motivo: 'senza-ruolo'
			}
		);
	});

	it('rifiuta un verifier sbagliato (PKCE) e un nonce diverso', async () => {
		const { indirizzo, verifier, state, nonce } = preparaAccesso('http://app.test');
		const challenge = new URL(indirizzo).searchParams.get('code_challenge') ?? '';
		const codice = await codicePer('orga', 'http://app.test', state, nonce, challenge);
		await expect(
			completaAccesso('http://app.test', codice, 'verifier-sbagliato', nonce)
		).rejects.toBeInstanceOf(AccessoRifiutato);
		const codice2 = await codicePer('orga', 'http://app.test', state, nonce, challenge);
		await expect(
			completaAccesso('http://app.test', codice2, verifier, 'altro-nonce')
		).rejects.toMatchObject({
			motivo: 'non-valido'
		});
	});

	it('sceglie il ruolo più alto', () => {
		expect(ruoloPrincipale(['Organizzatore', 'Amministratore'])).toBe('Amministratore');
		expect(ruoloPrincipale(['Organizzatore'])).toBe('Organizzatore');
		expect(ruoloPrincipale(['Altro'])).toBeNull();
		expect(ruoloPrincipale(undefined)).toBeNull();
	});
});
