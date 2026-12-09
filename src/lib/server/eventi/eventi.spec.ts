import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { avviaFintoGraph, type FintoGraph } from '../graph/finto-graph';
import {
	aggiornaEvento,
	cambiaStato,
	creaEvento,
	dataItaliana,
	elencoEventi,
	evento,
	eventiAperti,
	eventoPerSlug,
	perModulo,
	slugDaNome,
	slugOccupato,
	validaModulo,
	type ModuloEvento
} from './eventi';

const PORTA = 4811;
let finto: FintoGraph;

beforeAll(async () => {
	finto = await avviaFintoGraph(PORTA);
});

afterAll(async () => {
	await finto.chiudi();
});

const moduloValido: ModuloEvento = {
	nome: 'Duemiglia di Ruolo 2027',
	slug: '',
	dataInizio: '2027-03-06T14:30',
	dataFine: '2027-03-06T18:30',
	luogo: 'Palazzo Duemiglia, Cremona',
	descrizione: 'Pomeriggio di gioco di ruolo.',
	cosaPortare: 'Matita e fantasia',
	telefonoReferente: '333 1234567',
	postiMax: '15',
	etaMinima: '8',
	etaMassima: '',
	adultiAmmessi: true,
	aperturaIscrizioni: '2027-02-01T09:00',
	chiusuraIscrizioni: '2027-03-04T14:30',
	note: ''
};

describe('date e slug', () => {
	it('converte l’ora italiana in UTC e viceversa', () => {
		const inverno = dataItaliana('2027-01-03T14:30');
		expect(inverno?.toISOString()).toBe('2027-01-03T13:30:00.000Z');
		const estate = dataItaliana('2027-07-03T14:30');
		expect(estate?.toISOString()).toBe('2027-07-03T12:30:00.000Z');
		expect(perModulo(inverno as Date)).toBe('2027-01-03T14:30');
		expect(dataItaliana('ieri')).toBeNull();
		expect(dataItaliana('2027-13-40T14:30')).toBeNull();
	});

	it('ricava lo slug dal nome', () => {
		expect(slugDaNome('Duemiglia di Ruolo 2027')).toBe('duemiglia-di-ruolo-2027');
		expect(slugDaNome('  Città & Draghi!  ')).toBe('citta-draghi');
		expect(slugDaNome('***')).toBe('');
	});
});

describe('validazione del modulo', () => {
	it('accetta un modulo completo e completa lo slug', () => {
		const esito = validaModulo(moduloValido);
		expect(esito.errori).toBeNull();
		expect(esito.dati?.slug).toBe('duemiglia-di-ruolo-2027');
		expect(esito.dati?.etaMassima).toBeNull();
		expect(esito.dati?.dataInizio.toISOString()).toBe('2027-03-06T13:30:00.000Z');
	});

	it('segnala gli errori campo per campo', () => {
		const esito = validaModulo({
			...moduloValido,
			nome: '',
			dataFine: '2027-03-06T14:00',
			chiusuraIscrizioni: '2027-03-07T00:00',
			postiMax: '0',
			etaMinima: '20',
			etaMassima: '10',
			adultiAmmessi: false
		});
		expect(esito.dati).toBeNull();
		expect(esito.errori).toEqual({
			nome: "Scrivi il nome dell'evento.",
			slug: "L'indirizzo deve contenere almeno una lettera o una cifra.",
			dataFine: "La fine deve venire dopo l'inizio.",
			chiusuraIscrizioni: "Le iscrizioni devono chiudersi prima dell'inizio dell'evento.",
			postiMax: 'Indica il numero di posti (almeno 1).',
			etaMassima: "L'età massima non può essere minore della minima.",
			adultiAmmessi: 'Con età minima 18 o più gli adulti devono essere ammessi.'
		});
	});
});

describe('eventi in SharePoint', () => {
	it('crea, legge, modifica, apre e chiude', async () => {
		const dati = validaModulo(moduloValido).dati;
		if (!dati) throw new Error('modulo non valido');
		const creato = await creaEvento(dati, 'Orga Finta');
		expect(creato.stato).toBe('Bozza');
		expect(creato.organizzatore).toBe('Orga Finta');
		expect(creato.nome).toBe('Duemiglia di Ruolo 2027');
		expect(creato.dataInizio.toISOString()).toBe('2027-03-06T13:30:00.000Z');

		expect(await eventoPerSlug('duemiglia-di-ruolo-2027')).toMatchObject({ id: creato.id });
		expect(await slugOccupato('duemiglia-di-ruolo-2027')).toBe(true);
		expect(await slugOccupato('duemiglia-di-ruolo-2027', creato.id)).toBe(false);

		// In bozza non compare tra gli aperti
		expect(await eventiAperti(new Date('2027-02-10T10:00:00Z'))).toHaveLength(0);
		await cambiaStato(creato, 'Aperto');
		expect(await eventiAperti(new Date('2027-02-10T10:00:00Z'))).toHaveLength(1);
		// Prima dell'apertura o dopo la chiusura delle iscrizioni non compare
		expect(await eventiAperti(new Date('2027-01-10T10:00:00Z'))).toHaveLength(0);
		expect(await eventiAperti(new Date('2027-03-05T10:00:00Z'))).toHaveLength(0);

		await aggiornaEvento(creato.id, { ...dati, postiMax: 20, etaMassima: 99 });
		const aggiornato = await evento(creato.id);
		expect(aggiornato?.postiMax).toBe(20);
		expect(aggiornato?.etaMassima).toBe(99);
		expect(aggiornato?.stato).toBe('Aperto');

		await expect(cambiaStato(aggiornato as never, 'Archiviato')).rejects.toThrow(
			'Da "Aperto" non si può passare a "Archiviato".'
		);
		await cambiaStato(aggiornato as never, 'Chiuso');
		expect((await evento(creato.id))?.stato).toBe('Chiuso');
	});

	it('l’elenco nasconde gli archiviati', async () => {
		const dati = validaModulo({ ...moduloValido, nome: 'Vecchio evento', slug: 'vecchio' }).dati;
		if (!dati) throw new Error('modulo non valido');
		const vecchio = await creaEvento(dati, 'Orga Finta');
		await cambiaStato(vecchio, 'Aperto');
		await cambiaStato({ ...vecchio, stato: 'Aperto' }, 'Chiuso');
		await cambiaStato({ ...vecchio, stato: 'Chiuso' }, 'Concluso');
		await cambiaStato({ ...vecchio, stato: 'Concluso' }, 'Archiviato');
		expect((await elencoEventi()).map((e) => e.nome)).toEqual(['Duemiglia di Ruolo 2027']);
		expect((await elencoEventi({ archiviati: true })).map((e) => e.nome)).toEqual([
			'Duemiglia di Ruolo 2027',
			'Vecchio evento'
		]);
	});
});
