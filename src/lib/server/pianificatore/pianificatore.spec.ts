import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { creaRiga } from '../elenchi/elenchi';
import { COLONNE_DATI_PERSONALI, ELENCHI } from '../elenchi/colonne';
import { attesaFinoAlGiro, descriviGiro, giroGiornaliero } from './pianificatore';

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
});

const ORA = 60 * 60 * 1000;
const GIORNO = 24 * ORA;
/** "Adesso" dei test: mercoledì 9 dicembre 2026, 9:00 a Roma. */
const ADESSO = new Date('2026-12-09T08:00:00Z');
const prima = (ms: number) => new Date(ADESSO.getTime() - ms).toISOString();
const dopo = (ms: number) => new Date(ADESSO.getTime() + ms).toISOString();

const INDIRIZZI = { indirizzo: 'https://iscrizioni.esempio.it', hostApp: 'app.ts.net' };

async function evento(campi: Record<string, unknown>): Promise<string> {
	const riga = await creaRiga(ELENCHI.eventi, {
		Title: 'Duemiglia di Ruolo',
		Slug: 'duemiglia',
		DataInizio: dopo(30 * GIORNO),
		DataFine: dopo(30 * GIORNO + 4 * ORA),
		PostiMax: 10,
		EtaMinima: 8,
		AdultiAmmessi: true,
		AperturaIscrizioni: prima(20 * GIORNO),
		ChiusuraIscrizioni: dopo(28 * GIORNO),
		Stato: 'Aperto',
		...campi
	});
	return riga.id;
}

async function inAttesa(eventoId: string, codice: string, campi: Record<string, unknown> = {}) {
	await creaRiga(ELENCHI.iscrizioni, {
		Title: codice,
		EventoLookupId: Number(eventoId),
		Stato: 'In attesa di conferma',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		NomeGenitore: 'Anna',
		EmailGenitore: 'anna@esempio.it',
		...campi
	});
}

const righe = (elenco: string) => finto.stato.elenchi[elenco].righe.map((r) => r.fields);
const iscrizione = (codice: string) => righe(ELENCHI.iscrizioni).find((f) => f.Title === codice);

describe('ora del giro', () => {
	it('aspetta fino alle 9 italiane, anche con il cambio d’ora', () => {
		expect(attesaFinoAlGiro(new Date('2026-12-09T07:00:00Z'))).toBe(1 * ORA);
		expect(attesaFinoAlGiro(new Date('2026-12-09T08:00:00Z'))).toBe(24 * ORA);
		// Notte del 28 marzo 2027: si passa all'ora legale, dalle 20 alle 9 passano 12 ore
		expect(attesaFinoAlGiro(new Date('2027-03-27T19:00:00Z'))).toBe(12 * ORA);
	});
});

describe('giro giornaliero', () => {
	it('promemoria dopo 3 giorni, una volta sola, con il link e i giorni che restano', async () => {
		const id = await evento({});
		await inAttesa(id, 'AAAAAAAA', { DataIscrizione: prima(3 * GIORNO + ORA) });
		await inAttesa(id, 'BBBBBBBB', { DataIscrizione: prima(2 * GIORNO) });

		const esito = await giroGiornaliero(ADESSO, INDIRIZZI);
		expect(esito).toMatchObject({ promemoria: 1, scadute: 0, errori: [] });
		expect(iscrizione('AAAAAAAA')?.DataPromemoria).toBe(ADESSO.toISOString());
		expect(iscrizione('BBBBBBBB')?.DataPromemoria).toBeUndefined();
		const [email] = finto.stato.posta;
		expect(email.oggetto).toBe("Promemoria: conferma l'iscrizione di Leo a Duemiglia di Ruolo");
		expect(email.html).toContain('https://iscrizioni.esempio.it/conferma/AAAAAAAA');
		expect(email.html).toContain('restano 4 giorni');
		expect(email.categorie).toEqual(['Beholder: duemiglia']);

		expect((await giroGiornaliero(ADESSO, INDIRIZZI)).promemoria).toBe(0);
		expect(finto.stato.posta).toHaveLength(1);
	});

	it('dopo 7 giorni l’iscrizione scade e arriva il link per rifarla', async () => {
		const id = await evento({});
		await inAttesa(id, 'CCCCCCCC', { DataIscrizione: prima(7 * GIORNO + ORA) });
		await inAttesa(id, 'DDDDDDDD', {
			DataIscrizione: prima(8 * GIORNO),
			Stato: 'Confermata'
		});
		const esito = await giroGiornaliero(ADESSO, INDIRIZZI);
		expect(esito).toMatchObject({ scadute: 1, promemoria: 0 });
		expect(iscrizione('CCCCCCCC')).toMatchObject({
			Stato: 'Scaduta',
			OperatoreModifica: 'automatico'
		});
		expect(iscrizione('DDDDDDDD')?.Stato).toBe('Confermata');
		const [email] = finto.stato.posta;
		expect(email.oggetto).toBe('Iscrizione scaduta: Leo a Duemiglia di Ruolo');
		expect(email.html).toContain('href="https://iscrizioni.esempio.it/e/duemiglia"');
	});

	it('chiude gli eventi alla chiusura delle iscrizioni e li conclude alla fine', async () => {
		const daChiudere = await evento({ Slug: 'a', ChiusuraIscrizioni: prima(ORA) });
		const finito = await evento({
			Slug: 'b',
			Stato: 'Chiuso',
			DataInizio: prima(2 * GIORNO),
			DataFine: prima(2 * GIORNO - 4 * ORA),
			ChiusuraIscrizioni: prima(4 * GIORNO)
		});
		// A evento iniziato le iscrizioni non confermate scadono senza email
		await inAttesa(finito, 'EEEEEEEE', { DataIscrizione: prima(5 * GIORNO) });
		const bozza = await evento({ Slug: 'c', Stato: 'Bozza', ChiusuraIscrizioni: prima(ORA) });

		const esito = await giroGiornaliero(ADESSO, INDIRIZZI);
		expect(esito).toMatchObject({ chiusi: 1, conclusi: 1, scadute: 1 });
		const stato = (id: string) =>
			finto.stato.elenchi[ELENCHI.eventi].righe.find((r) => r.id === id)?.fields.Stato;
		expect(stato(daChiudere)).toBe('Chiuso');
		expect(stato(finito)).toBe('Concluso');
		expect(stato(bozza)).toBe('Bozza');
		expect(iscrizione('EEEEEEEE')?.Stato).toBe('Scaduta');
		expect(finto.stato.posta).toHaveLength(0);
	});

	it('30 giorni dopo la fine cancella righe ed email dell’evento e lo archivia', async () => {
		const vecchio = await evento({
			Slug: 'vecchio',
			Stato: 'Concluso',
			DataInizio: prima(31 * GIORNO),
			DataFine: prima(31 * GIORNO - 4 * ORA),
			ChiusuraIscrizioni: prima(33 * GIORNO)
		});
		const recente = await evento({
			Slug: 'recente',
			Stato: 'Concluso',
			DataInizio: prima(20 * GIORNO),
			DataFine: prima(20 * GIORNO - 4 * ORA),
			ChiusuraIscrizioni: prima(22 * GIORNO)
		});
		await inAttesa(vecchio, 'FFFFFFFF', {
			Stato: 'Confermata',
			DataNascita: '2016-05-10T12:00:00Z',
			CellGenitore: '3330000000',
			NomeConfermante: 'Anna Rossi',
			Note: 'Allergico alle arachidi'
		});
		await inAttesa(vecchio, 'GGGGGGGG', { Stato: 'Scaduta' });
		await inAttesa(recente, 'HHHHHHHH', { Stato: 'Confermata' });
		const messaggio = (id: string, categoria: string) => ({
			id,
			casella: 'info@finto.test',
			oggetto: 'x',
			html: '',
			a: [],
			categorie: [categoria],
			cartella: 'inviata' as const
		});
		finto.stato.posta.push(
			messaggio('m1', 'Beholder: vecchio'),
			messaggio('m2', 'Beholder: vecchio'),
			messaggio('m3', 'Beholder: recente')
		);

		const esito = await giroGiornaliero(ADESSO, INDIRIZZI);
		expect(esito).toMatchObject({
			archiviati: 1,
			righeCancellate: 2,
			emailCancellate: 2,
			errori: []
		});
		expect(righe(ELENCHI.iscrizioni).map((f) => f.Title)).toEqual(['HHHHHHHH']);
		// Nel cestino del sito restano le due righe, ma senza dati personali
		const cestinate = finto.stato.cestino.filter((c) => c.elenco === ELENCHI.iscrizioni);
		expect(cestinate.map((c) => c.fields.Title)).toEqual(['FFFFFFFF', 'GGGGGGGG']);
		for (const { fields } of cestinate) {
			for (const colonna of COLONNE_DATI_PERSONALI) expect(fields[colonna] ?? null).toBeNull();
			expect(JSON.stringify(fields)).not.toMatch(/Leo|Rossi|Anna|anna@|333|arachidi/);
		}
		expect(finto.stato.posta.map((p) => p.id)).toEqual(['m3']);
		expect(
			finto.stato.elenchi[ELENCHI.eventi].righe.find((r) => r.id === vecchio)?.fields.Stato
		).toBe('Archiviato');
		expect(descriviGiro(esito)).toBe(
			'[pianificatore] Giro fatto: 0 promemoria, 0 scadute, 0 eventi chiusi, 0 conclusi, 1 archiviati (2 righe e 2 email cancellate). Nessun problema.'
		);
	});

	it('un evento già archiviato con iscrizioni rimaste viene ripulito', async () => {
		// Fino a F3.4 "Archivia" cambiava solo lo stato: righe ed email restavano
		const archiviato = await evento({
			Slug: 'archiviato',
			Stato: 'Archiviato',
			DataInizio: prima(10 * GIORNO),
			DataFine: prima(10 * GIORNO - 4 * ORA),
			ChiusuraIscrizioni: prima(12 * GIORNO)
		});
		await inAttesa(archiviato, 'JJJJJJJJ', { Stato: 'Confermata' });
		finto.stato.posta.push({
			id: 'm9',
			casella: 'info@finto.test',
			oggetto: 'x',
			html: '',
			a: [],
			categorie: ['Beholder: archiviato'],
			cartella: 'inviata'
		});
		const esito = await giroGiornaliero(ADESSO, INDIRIZZI);
		expect(esito).toMatchObject({
			archiviati: 0,
			righeCancellate: 1,
			emailCancellate: 1,
			errori: []
		});
		expect(righe(ELENCHI.iscrizioni)).toEqual([]);
		expect(finto.stato.posta).toEqual([]);
		// Al giro dopo non c'è più niente da fare
		expect(await giroGiornaliero(ADESSO, INDIRIZZI)).toMatchObject({ righeCancellate: 0 });
	});

	it('un errore su un evento non ferma gli altri e finisce nell’esito', async () => {
		const id = await evento({});
		await inAttesa(id, 'JJJJJJJJ', { DataIscrizione: prima(4 * GIORNO) });
		finto.stato.erroriInvio = [400];
		const esito = await giroGiornaliero(ADESSO, INDIRIZZI);
		expect(esito.promemoria).toBe(0);
		expect(esito.errori).toEqual([expect.stringContaining('promemoria per JJJJJJJJ')]);
		// Il promemoria non risulta inviato: si riprova al giro dopo
		expect(iscrizione('JJJJJJJJ')?.DataPromemoria).toBeUndefined();
	});
});
