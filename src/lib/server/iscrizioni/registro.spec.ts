import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { schedaDi } from '#lib/modulo/campi.ts';
import { azzeraAvvisi } from '../avvisi';
import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { creaRiga } from '../elenchi/elenchi';
import { ELENCHI } from '../elenchi/colonne';
import { daRiga as eventoDaRiga, type Evento } from '../eventi/eventi';
import { confermaIscrizione } from './conferma';
import { iscrizioniEvento, postiOccupati } from './iscrizioni';
import {
	azioniPer,
	contatori,
	eseguiAzione,
	MAX_NOTE,
	ordinaRegistro,
	posizioniInAttesa,
	salvaNote
} from './registro';

let finto: FintoGraph;

beforeAll(async () => {
	finto = await avviaFintoGraph(PORTA);
});

afterAll(async () => {
	await finto.chiudi();
});

beforeEach(() => {
	finto.stato.elenchi = statoIniziale().elenchi;
	finto.stato.posta = [];
	finto.stato.erroriInvio = [];
	azzeraAvvisi();
});

/** Chi annulla scrive il proprio nome: va nell'email. */
const MARIO = { annullataDa: 'Mario' };

async function eventoDiProva(posti: number, inizio = '2099-03-06T13:30:00Z'): Promise<Evento> {
	return eventoDaRiga(
		await creaRiga(ELENCHI.eventi, {
			Title: 'Duemiglia di Ruolo',
			Slug: 'duemiglia-2027',
			DataInizio: inizio,
			DataFine: '2099-03-06T17:30:00Z',
			Luogo: 'Palazzo Duemiglia',
			PostiMax: posti,
			EtaMinima: 8,
			AdultiAmmessi: true,
			AperturaIscrizioni: '2026-12-01T08:00:00Z',
			ChiusuraIscrizioni: '2099-03-04T13:30:00Z',
			Stato: 'Aperto'
		})
	);
}

/** Crea un'iscrizione e ne restituisce l'id. */
async function iscrizione(
	evento: Evento,
	codice: string,
	campi: Record<string, unknown> = {}
): Promise<string> {
	const creata = await creaRiga(ELENCHI.iscrizioni, {
		Title: codice,
		EventoLookupId: Number(evento.id),
		Stato: 'In attesa di conferma',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		NomeGenitore: 'Anna',
		CognomeGenitore: 'Rossi',
		EmailGenitore: 'anna@esempio.it',
		DataIscrizione: '2026-12-10T10:00:00Z',
		...campi
	});
	return creata.id;
}

function riga(codice: string) {
	return finto.stato.elenchi[ELENCHI.iscrizioni].righe.find((r) => r.fields.Title === codice)
		?.fields;
}

const CONFERMATA = { Stato: 'Confermata', DataConferma: '2026-12-11T10:00:00Z' };

describe('ordine e contatori', () => {
	it('confermate, da verificare, lista d’attesa in ordine di conferma, poi le altre', async () => {
		const evento = await eventoDiProva(2);
		await iscrizione(evento, 'ANNULLAT', { Stato: 'Annullata' });
		await iscrizione(evento, 'ATTESA02', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T11:00:00Z'
		});
		await iscrizione(evento, 'ATTESA01', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T10:00:00Z'
		});
		await iscrizione(evento, 'INATTESA');
		await iscrizione(evento, 'CONFERMA', CONFERMATA);
		await iscrizione(evento, 'VERIFICA', { ...CONFERMATA, Stato: 'Da verificare' });
		const tutte = await iscrizioniEvento(evento.id);

		expect(ordinaRegistro(tutte).map((i) => i.codice)).toEqual([
			'CONFERMA',
			'VERIFICA',
			'ATTESA01',
			'ATTESA02',
			'INATTESA',
			'ANNULLAT'
		]);
		const posizioni = posizioniInAttesa(tutte);
		const id = (codice: string) => tutte.find((i) => i.codice === codice)!.id;
		expect(posizioni.get(id('ATTESA01'))).toBe(1);
		expect(posizioni.get(id('ATTESA02'))).toBe(2);
		expect(contatori(tutte)).toEqual({
			occupati: 2,
			confermate: 1,
			daVerificare: 1,
			listaAttesa: 2,
			inAttesa: 1,
			chiuse: 1
		});
	});

	it('"Da verificare" tiene il posto solo se era già confermata', async () => {
		const evento = await eventoDiProva(5);
		await iscrizione(evento, 'GIACONF1', { ...CONFERMATA, Stato: 'Da verificare' });
		await iscrizione(evento, 'MAICONF1', { Stato: 'Da verificare' });
		expect(postiOccupati(await iscrizioniEvento(evento.id))).toBe(1);
	});

	it('azioni ammesse per stato', () => {
		expect(azioniPer('Confermata')).toEqual(['daVerificare', 'annulla']);
		expect(azioniPer('In attesa di conferma')).toEqual(['daVerificare', 'annulla']);
		expect(azioniPer('Da verificare')).toEqual(['verificata', 'annulla']);
		expect(azioniPer("Lista d'attesa")).toEqual(['annulla']);
		expect(azioniPer('Annullata')).toEqual([]);
		expect(azioniPer('Scaduta')).toEqual([]);
	});
});

describe('annullare', () => {
	it('una confermata: il primo in lista d’attesa entra e riceve l’email', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'CONFERMA', CONFERMATA);
		await iscrizione(evento, 'ATTESA02', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T11:00:00Z',
			EmailGenitore: 'due@esempio.it'
		});
		await iscrizione(evento, 'ATTESA01', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T10:00:00Z',
			EmailGenitore: 'uno@esempio.it'
		});

		const esito = await eseguiAzione(evento, id, 'annulla', 'Orga Finta', MARIO);

		expect(esito).toMatchObject({
			esito: 'fatto',
			promosse: ['ATTESA01'],
			avvisati: ['anna@esempio.it']
		});
		expect(riga('CONFERMA')).toMatchObject({ Stato: 'Annullata', OperatoreModifica: 'Orga Finta' });
		expect(riga('ATTESA01')).toMatchObject({
			Stato: 'Confermata',
			OperatoreModifica: 'automatico'
		});
		expect(riga('ATTESA02')?.Stato).toBe("Lista d'attesa");
		// Prima l'avviso a chi è stato annullato, poi l'email a chi entra
		expect(finto.stato.posta.map((p) => p.a)).toEqual([['anna@esempio.it'], ['uno@esempio.it']]);
	});

	it('una in lista d’attesa: nessuno si muove, parte solo l’avviso', async () => {
		const evento = await eventoDiProva(1);
		await iscrizione(evento, 'CONFERMA', CONFERMATA);
		const id = await iscrizione(evento, 'ATTESA01', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T10:00:00Z'
		});
		expect(await eseguiAzione(evento, id, 'annulla', 'Orga Finta', MARIO)).toMatchObject({
			esito: 'fatto',
			promosse: []
		});
		expect(riga('ATTESA01')?.Stato).toBe('Annullata');
		expect(finto.stato.posta.map((p) => p.oggetto)).toEqual([
			'Iscrizione annullata: Leo a Duemiglia di Ruolo'
		]);
	});

	it('l’email dice da chi è stata annullata; percorso B anche al ragazzo', async () => {
		const evento = await eventoDiProva(2);
		const id = await iscrizione(evento, 'GIULIAVE', {
			...CONFERMATA,
			Percorso: 'B ragazzo 14-17',
			NomePartecipante: 'Giulia',
			CognomePartecipante: 'Verdi',
			NomeGenitore: 'Paola',
			EmailGenitore: 'paola@esempio.it',
			EmailRagazzo: 'giulia@esempio.it'
		});
		await eseguiAzione(evento, id, 'annulla', 'Orga Finta', { annullataDa: '  Mario   Rossi ' });
		const [email] = finto.stato.posta;
		expect(email.a).toEqual(['paola@esempio.it', 'giulia@esempio.it']);
		expect(email.oggetto).toBe('Iscrizione annullata: Giulia a Duemiglia di Ruolo');
		expect(email.html).toContain('Ciao Paola e Giulia,');
		expect(email.html).toContain("l'iscrizione di Giulia Verdi a «Duemiglia di Ruolo»");
		expect(email.html).toContain('è stata annullata da Mario Rossi, a nome degli organizzatori');
		expect(email.html).toContain('GIULIAVE');
		expect(email.categorie).toEqual(['Beholder: duemiglia-2027']);
		// Nella riga resta l'account di chi ha annullato
		expect(riga('GIULIAVE')?.OperatoreModifica).toBe('Orga Finta');
	});

	it('senza il nome di chi annulla non si annulla', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'CONFERMA', CONFERMATA);
		await expect(
			eseguiAzione(evento, id, 'annulla', 'Orga Finta', { annullataDa: '   ' })
		).rejects.toThrow('serve il nome');
		expect(riga('CONFERMA')?.Stato).toBe('Confermata');
	});

	it('se l’email non parte, l’iscrizione resta annullata e arriva l’avviso a info@', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'CONFERMA', CONFERMATA);
		finto.stato.erroriInvio = [400];
		expect(await eseguiAzione(evento, id, 'annulla', 'Orga Finta', MARIO)).toMatchObject({
			esito: 'fatto',
			avvisati: []
		});
		expect(riga('CONFERMA')?.Stato).toBe('Annullata');
		expect(finto.stato.posta.map((p) => p.a)).toEqual([['info@finto.test']]);
		expect(finto.stato.posta[0].html).toContain('Email di annullamento per CONFERMA');
	});

	it('a evento iniziato non fa risalire nessuno', async () => {
		const evento = await eventoDiProva(1, '2026-12-01T13:30:00Z');
		const id = await iscrizione(evento, 'CONFERMA', CONFERMATA);
		await iscrizione(evento, 'ATTESA01', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T10:00:00Z'
		});
		expect(await eseguiAzione(evento, id, 'annulla', 'Orga Finta', MARIO)).toMatchObject({
			esito: 'fatto',
			promosse: []
		});
		expect(riga('ATTESA01')?.Stato).toBe("Lista d'attesa");
	});

	it('già annullata o di un altro evento: non si tocca', async () => {
		const evento = await eventoDiProva(1);
		const altro = await eventoDiProva(1);
		const annullata = await iscrizione(evento, 'ANNULLAT', { Stato: 'Annullata' });
		const diAltro = await iscrizione(altro, 'ALTROEVE', CONFERMATA);
		expect(await eseguiAzione(evento, annullata, 'annulla', 'Orga Finta', MARIO)).toEqual({
			esito: 'non ammessa',
			stato: 'Annullata'
		});
		expect(await eseguiAzione(evento, diAltro, 'annulla', 'Orga Finta', MARIO)).toEqual({
			esito: 'non trovata'
		});
		expect(riga('ALTROEVE')?.Stato).toBe('Confermata');
	});
});

describe('da verificare', () => {
	it('una confermata tiene il posto, poi torna confermata', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'CONFERMA', CONFERMATA);
		await iscrizione(evento, 'INATTESA');

		await eseguiAzione(evento, id, 'daVerificare', 'Orga Finta');
		expect(riga('CONFERMA')).toMatchObject({
			Stato: 'Da verificare',
			OperatoreModifica: 'Orga Finta'
		});
		// Mentre si verifica, chi conferma dal link finisce in lista d'attesa: il posto è tenuto
		expect(await confermaIscrizione(evento, 'INATTESA', {})).toMatchObject({
			stato: "Lista d'attesa"
		});

		await eseguiAzione(evento, id, 'verificata', 'Admin Finto');
		expect(riga('CONFERMA')).toMatchObject({
			Stato: 'Confermata',
			OperatoreModifica: 'Admin Finto'
		});
	});

	it('una mai confermata torna in attesa di conferma', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'INATTESA');
		await eseguiAzione(evento, id, 'daVerificare', 'Orga Finta');
		expect(riga('INATTESA')?.Stato).toBe('Da verificare');
		await eseguiAzione(evento, id, 'verificata', 'Orga Finta');
		expect(riga('INATTESA')?.Stato).toBe('In attesa di conferma');
	});

	it('dalla lista d’attesa non si può', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'ATTESA01', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T10:00:00Z'
		});
		expect(await eseguiAzione(evento, id, 'daVerificare', 'Orga Finta')).toEqual({
			esito: 'non ammessa',
			stato: "Lista d'attesa"
		});
	});

	it('annullare una "Da verificare" già confermata libera il posto', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'VERIFICA', { ...CONFERMATA, Stato: 'Da verificare' });
		await iscrizione(evento, 'ATTESA01', {
			Stato: "Lista d'attesa",
			DataConferma: '2026-12-12T10:00:00Z'
		});
		expect(await eseguiAzione(evento, id, 'annulla', 'Orga Finta', MARIO)).toMatchObject({
			promosse: ['ATTESA01']
		});
	});
});

describe('note e scheda', () => {
	it('le note si salvano con chi le ha scritte, al massimo 255 caratteri', async () => {
		const evento = await eventoDiProva(1);
		const id = await iscrizione(evento, 'CONFERMA', CONFERMATA);
		expect(await salvaNote(evento, id, '  Telefonato alla mamma.  ', 'Orga Finta')).toBe(true);
		expect(riga('CONFERMA')).toMatchObject({
			Note: 'Telefonato alla mamma.',
			OperatoreModifica: 'Orga Finta'
		});
		await salvaNote(evento, id, 'x'.repeat(400), 'Orga Finta');
		expect(String(riga('CONFERMA')?.Note).length).toBe(MAX_NOTE);
		expect(await salvaNote(evento, '9999', 'niente', 'Orga Finta')).toBe(false);
	});

	it('la scheda mostra i campi salvati del percorso, con il tipo', () => {
		const scheda = schedaDi('A', {
			NomePartecipante: 'Leo',
			EmailGenitore: 'anna@esempio.it',
			CellGenitore: '333 1234567',
			FotoVideo: '',
			NomeConfermante: 'Anna Rossi'
		});
		expect(scheda).toContainEqual({
			etichetta: 'Email del genitore',
			valore: 'anna@esempio.it',
			colonna: 'EmailGenitore',
			tipo: 'email'
		});
		expect(scheda).toContainEqual({
			etichetta: 'Cellulare del genitore',
			valore: '333 1234567',
			colonna: 'CellGenitore',
			tipo: 'telefono'
		});
		expect(scheda.map((v) => v.etichetta)).not.toContain('Foto e video');
	});
});
