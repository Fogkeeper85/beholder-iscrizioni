import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { creaRiga } from '../elenchi/elenchi';
import { ELENCHI } from '../elenchi/colonne';
import { daRiga as eventoDaRiga, type Evento } from '../eventi/eventi';
import { iscrizioniEvento } from '../iscrizioni/iscrizioni';
import {
	assegnaAutomaticamente,
	cancellaTavolo,
	creaTavolo,
	etaNellaFascia,
	proponiAssegnazione,
	sposta,
	tavoliEvento,
	togliTutti,
	validaTavolo,
	type DatiTavolo
} from './tavoli';

let finto: FintoGraph;

beforeAll(async () => {
	finto = await avviaFintoGraph(PORTA);
});

afterAll(async () => {
	await finto.chiudi();
});

beforeEach(() => {
	finto.stato.elenchi = statoIniziale().elenchi;
});

/** Evento il 6 marzo 2027: le età si contano a quella data. */
async function eventoDiProva(): Promise<Evento> {
	return eventoDaRiga(
		await creaRiga(ELENCHI.eventi, {
			Title: 'Duemiglia di Ruolo',
			Slug: 'duemiglia-2027',
			DataInizio: '2027-03-06T13:30:00Z',
			DataFine: '2027-03-06T17:30:00Z',
			PostiMax: 30,
			EtaMinima: 8,
			AdultiAmmessi: true,
			AperturaIscrizioni: '2026-12-01T08:00:00Z',
			ChiusuraIscrizioni: '2027-03-04T13:30:00Z',
			Stato: 'Aperto'
		})
	);
}

/** Partecipante con il posto e l'età indicata il giorno dell'evento. */
async function partecipante(
	evento: Evento,
	codice: string,
	eta: number,
	campi: Record<string, unknown> = {}
): Promise<string> {
	return (
		await creaRiga(ELENCHI.iscrizioni, {
			Title: codice,
			EventoLookupId: Number(evento.id),
			Stato: 'Confermata',
			DataConferma: '2026-12-10T10:00:00Z',
			Percorso: 'A genitore',
			NomePartecipante: codice,
			DataNascita: `${2027 - eta - 1}-06-01T12:00:00Z`,
			...campi
		})
	).id;
}

function tavolo(
	nome: string,
	posti: number,
	etaMinima: number | null,
	etaMassima: number | null
): DatiTavolo {
	return { nome, master: '', posti, etaMinima, etaMassima, note: '' };
}

/** Id del tavolo nella riga (Graph restituisce le ricerche come testo), o null. */
function tavoloDi(codice: string): string | null {
	const valore = finto.stato.elenchi[ELENCHI.iscrizioni].righe.find(
		(r) => r.fields.Title === codice
	)?.fields.TavoloLookupId;
	return typeof valore === 'string' || typeof valore === 'number' ? String(valore) : null;
}

describe('modulo del tavolo', () => {
	const valori = {
		nome: 'Draghi',
		master: 'Ugo',
		posti: '6',
		etaMinima: '8',
		etaMassima: '11',
		note: ''
	};

	it('valori giusti', () => {
		expect(validaTavolo(valori)).toEqual({
			ok: true,
			dati: { nome: 'Draghi', master: 'Ugo', posti: 6, etaMinima: 8, etaMassima: 11, note: '' }
		});
		expect(validaTavolo({ ...valori, etaMinima: '', etaMassima: '' })).toMatchObject({
			ok: true,
			dati: { etaMinima: null, etaMassima: null }
		});
	});

	it('errori per campo', () => {
		expect(validaTavolo({ ...valori, nome: '', posti: '0', etaMassima: '7' })).toEqual({
			ok: false,
			errori: {
				nome: 'Scrivi il nome del tavolo.',
				posti: 'Un numero da 1 a 50.',
				etaMassima: "Non può essere minore dell'età minima."
			}
		});
	});
});

describe('proposta per età', () => {
	it('dal più giovane, al primo tavolo della sua fascia con posto; chi non entra resta fuori', async () => {
		const evento = await eventoDiProva();
		const piccoli = await creaTavolo(evento, tavolo('Piccoli', 2, 8, 10));
		const grandi = await creaTavolo(evento, tavolo('Grandi', 2, 11, 17));
		await partecipante(evento, 'OTTO0001', 8);
		await partecipante(evento, 'NOVE0001', 9);
		await partecipante(evento, 'DIECI001', 10); // i Piccoli sono pieni: resta fuori
		await partecipante(evento, 'DODICI01', 12);
		await partecipante(evento, 'ADULTO01', 30, { Percorso: 'D adulto' }); // nessun tavolo adulti
		await partecipante(evento, 'ATTESA01', 9, { Stato: "Lista d'attesa" }); // senza posto: non conta

		const tavoli = await tavoliEvento(evento.id);
		expect(tavoli.map((t) => t.nome)).toEqual(['Piccoli', 'Grandi']);
		const iscrizioni = await iscrizioniEvento(evento.id);
		const { assegnazioni, senzaPosto } = proponiAssegnazione(evento, tavoli, iscrizioni);
		const codice = (id: string) => iscrizioni.find((i) => i.id === id)?.codice;
		expect(Object.fromEntries([...assegnazioni].map(([i, t]) => [codice(i), t]))).toEqual({
			OTTO0001: piccoli.id,
			NOVE0001: piccoli.id,
			DODICI01: grandi.id
		});
		expect(senzaPosto.map(codice).sort()).toEqual(['ADULTO01', 'DIECI001']);
	});

	it('chi ha già un tavolo resta dov’è e occupa il posto', async () => {
		const evento = await eventoDiProva();
		const piccoli = await creaTavolo(evento, tavolo('Piccoli', 2, 8, 10));
		const grandi = await creaTavolo(evento, tavolo('Grandi', 4, null, null));
		await partecipante(evento, 'SPOSTATO', 9, { TavoloLookupId: Number(grandi.id) });
		await partecipante(evento, 'GIASEDUT', 10, { TavoloLookupId: Number(piccoli.id) });
		await partecipante(evento, 'NUOVO001', 8);
		await partecipante(evento, 'NUOVO002', 9);

		const esito = await assegnaAutomaticamente(evento, 'Orga Finta');
		expect(esito).toEqual({ assegnati: 2, senzaPosto: 0 });
		expect(tavoloDi('SPOSTATO')).toBe(grandi.id);
		expect(tavoloDi('GIASEDUT')).toBe(piccoli.id);
		// Piccoli ha un posto libero: va al più giovane (8 anni); l'altro va ai Grandi (senza limiti)
		expect(tavoloDi('NUOVO001')).toBe(piccoli.id);
		expect(tavoloDi('NUOVO002')).toBe(grandi.id);
	});

	it('fascia: estremi compresi, un estremo vuoto non limita', () => {
		const t = { id: '1', nome: '', master: '', posti: 1, note: '', etaMinima: 8, etaMassima: 10 };
		expect([7, 8, 10, 11].map((e) => etaNellaFascia(e, t))).toEqual([false, true, true, false]);
		expect(etaNellaFascia(40, { ...t, etaMassima: null })).toBe(true);
		expect(etaNellaFascia(null, t)).toBe(false);
		expect(etaNellaFascia(null, { ...t, etaMinima: null, etaMassima: null })).toBe(true);
	});
});

describe('correzioni a mano', () => {
	it('sposta, rifiuta un tavolo pieno, toglie; togli tutti', async () => {
		const evento = await eventoDiProva();
		const unico = await creaTavolo(evento, tavolo('Unico', 1, null, null));
		const primo = await partecipante(evento, 'PRIMO001', 9);
		const secondo = await partecipante(evento, 'SECONDO1', 9);
		const attesa = await partecipante(evento, 'ATTESA01', 9, { Stato: "Lista d'attesa" });

		expect(await sposta(evento, primo, unico.id, 'Orga Finta')).toBe('fatto');
		expect(tavoloDi('PRIMO001')).toBe(unico.id);
		expect(await sposta(evento, secondo, unico.id, 'Orga Finta')).toBe('tavolo pieno');
		expect(await sposta(evento, primo, unico.id, 'Orga Finta')).toBe('fatto'); // già lì: va bene
		expect(await sposta(evento, attesa, unico.id, 'Orga Finta')).toBe('senza posto');
		expect(await sposta(evento, secondo, '9999', 'Orga Finta')).toBe('tavolo non trovato');
		expect(await sposta(evento, primo, null, 'Orga Finta')).toBe('fatto');
		expect(tavoloDi('PRIMO001')).toBeNull();

		await sposta(evento, primo, unico.id, 'Orga Finta');
		expect(await togliTutti(evento, 'Orga Finta')).toBe(1);
		expect(tavoloDi('PRIMO001')).toBeNull();
	});

	it('cancellare un tavolo libera chi ci era seduto', async () => {
		const evento = await eventoDiProva();
		const t = await creaTavolo(evento, tavolo('Via', 4, null, null));
		await partecipante(evento, 'SEDUTO01', 9, { TavoloLookupId: Number(t.id) });
		expect(await cancellaTavolo(evento, t.id)).toBe(true);
		expect(await tavoliEvento(evento.id)).toEqual([]);
		expect(tavoloDi('SEDUTO01')).toBeNull();
		expect(await cancellaTavolo(evento, t.id)).toBe(false);
	});
});
