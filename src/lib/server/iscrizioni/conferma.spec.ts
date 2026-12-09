import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { riepilogoDi } from '#lib/modulo/campi.ts';
import { avvisiInAttesa, avvisa, azzeraAvvisi } from '../avvisi';
import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { creaRiga } from '../elenchi/elenchi';
import { ELENCHI } from '../elenchi/colonne';
import { daRiga as eventoDaRiga, type Evento } from '../eventi/eventi';
import { confermabile, confermaIscrizione, promuoviDallaListaDAttesa } from './conferma';
import { iscrizioniEvento } from './iscrizioni';
import { inSequenza } from './sequenza';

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

async function eventoDiProva(posti: number): Promise<Evento> {
	return eventoDaRiga(
		await creaRiga(ELENCHI.eventi, {
			Title: 'Duemiglia di Ruolo',
			Slug: 'duemiglia-2027',
			DataInizio: '2099-03-06T13:30:00Z',
			DataFine: '2099-03-06T17:30:00Z',
			Luogo: 'Palazzo Duemiglia',
			CosaPortare: 'Matite e merenda',
			TelefonoReferente: '333 0000000',
			PostiMax: posti,
			EtaMinima: 8,
			AdultiAmmessi: true,
			AperturaIscrizioni: '2026-12-01T08:00:00Z',
			ChiusuraIscrizioni: '2099-03-04T13:30:00Z',
			Stato: 'Aperto'
		})
	);
}

async function iscrizione(
	evento: Evento,
	codice: string,
	campi: Record<string, unknown> = {}
): Promise<void> {
	await creaRiga(ELENCHI.iscrizioni, {
		Title: codice,
		EventoLookupId: Number(evento.id),
		Stato: 'In attesa di conferma',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		NomeGenitore: 'Anna',
		CognomeGenitore: 'Rossi',
		EmailGenitore: 'anna@esempio.it',
		...campi
	});
}

function riga(codice: string) {
	return finto.stato.elenchi[ELENCHI.iscrizioni].righe.find((r) => r.fields.Title === codice)
		?.fields;
}

describe('conferma dal link', () => {
	it('percorso A: Confermata, chi conferma e riepilogo al genitore', async () => {
		const evento = await eventoDiProva(2);
		await iscrizione(evento, 'AAAAAAAA');
		const esito = await confermaIscrizione(
			evento,
			'AAAAAAAA',
			{},
			new Date('2099-01-10T10:00:00Z')
		);
		expect(esito).toEqual({ stato: 'Confermata', emailInviata: true });
		expect(riga('AAAAAAAA')).toMatchObject({
			Stato: 'Confermata',
			DataConferma: '2099-01-10T10:00:00.000Z',
			NomeConfermante: 'Anna Rossi',
			Autorizzato: true,
			OperatoreModifica: 'conferma dal link'
		});
		const [email] = finto.stato.posta;
		expect(email).toMatchObject({
			a: ['anna@esempio.it'],
			oggetto: 'Iscrizione confermata: Leo a Duemiglia di Ruolo',
			categorie: ['Beholder: duemiglia-2027']
		});
		expect(email.html).toContain('Cosa portare: Matite e merenda.');
		expect(email.html).toContain('333 0000000');
		expect(email.html).not.toContain('<a ');

		// Una seconda conferma non cambia nulla
		expect(await confermaIscrizione(evento, 'AAAAAAAA', {})).toBeNull();
		expect(finto.stato.posta).toHaveLength(1);
	});

	it('percorso B: il genitore autorizza; il riepilogo arriva anche al ragazzo', async () => {
		const evento = await eventoDiProva(2);
		await iscrizione(evento, 'BBBBBBBB', {
			Percorso: 'B ragazzo 14-17',
			NomePartecipante: 'Giulia',
			EmailRagazzo: 'giulia@esempio.it',
			NomeGenitore: 'Paolo',
			EmailGenitore: 'paolo@esempio.it'
		});
		await confermaIscrizione(evento, 'BBBBBBBB', {
			NomeConfermante: 'Paolo Verdi',
			FotoVideo: 'Solo per l’archivio interno, senza pubblicazione',
			FineEvento: 'Può tornare a casa da solo/a',
			Delegato: null
		});
		expect(riga('BBBBBBBB')).toMatchObject({
			Stato: 'Confermata',
			NomeConfermante: 'Paolo Verdi',
			FineEvento: 'Può tornare a casa da solo/a',
			Autorizzato: true
		});
		expect(finto.stato.posta[0].a).toEqual(['paolo@esempio.it', 'giulia@esempio.it']);
		expect(finto.stato.posta[0].html).toContain('Ciao Paolo e Giulia,');
	});

	it('posti finiti: lista d’attesa con la sua email', async () => {
		const evento = await eventoDiProva(1);
		await iscrizione(evento, 'CCCCCCCC', { Stato: 'Confermata' });
		await iscrizione(evento, 'DDDDDDDD', {
			Percorso: 'D adulto',
			NomePartecipante: 'Marco',
			EmailRagazzo: 'marco@esempio.it'
		});
		expect(await confermaIscrizione(evento, 'DDDDDDDD', {})).toEqual({
			stato: "Lista d'attesa",
			emailInviata: true
		});
		expect(riga('DDDDDDDD')).toMatchObject({ NomeConfermante: 'Marco Rossi' });
		expect(riga('DDDDDDDD')?.Autorizzato).toBeUndefined();
		expect(finto.stato.posta[0]).toMatchObject({
			a: ['marco@esempio.it'],
			oggetto: "Lista d'attesa: Duemiglia di Ruolo"
		});
	});

	it('due conferme nello stesso istante non superano i posti', async () => {
		const evento = await eventoDiProva(1);
		await iscrizione(evento, 'EEEEEEEE');
		await iscrizione(evento, 'FFFFFFFF', { NomePartecipante: 'Ada' });
		const esiti = await Promise.all([
			confermaIscrizione(evento, 'EEEEEEEE', {}),
			confermaIscrizione(evento, 'FFFFFFFF', {})
		]);
		expect(esiti.map((e) => e?.stato).sort()).toEqual(['Confermata', "Lista d'attesa"]);
		const tutte = await iscrizioniEvento(evento.id);
		expect(tutte.filter((i) => i.stato === 'Confermata')).toHaveLength(1);
	});

	it('se l’email non parte lo stato resta e lo si segnala', async () => {
		const evento = await eventoDiProva(2);
		await iscrizione(evento, 'GGGGGGGG');
		finto.stato.erroriInvio = [400];
		expect(await confermaIscrizione(evento, 'GGGGGGGG', {})).toEqual({
			stato: 'Confermata',
			emailInviata: false
		});
		expect(riga('GGGGGGGG')?.Stato).toBe('Confermata');
	});

	it('si conferma fino all’inizio dell’evento, non dopo né a evento concluso', async () => {
		const evento = await eventoDiProva(2);
		expect(confermabile(evento, new Date('2099-03-06T13:29:00Z'))).toBe(true);
		expect(confermabile(evento, new Date('2099-03-06T13:30:00Z'))).toBe(false);
		expect(confermabile({ ...evento, stato: 'Chiuso' }, new Date('2099-01-01'))).toBe(true);
		expect(confermabile({ ...evento, stato: 'Concluso' }, new Date('2099-01-01'))).toBe(false);
	});
});

describe('risalita dalla lista d’attesa', () => {
	it('con più posti le prime in lista, in ordine di conferma, diventano confermate', async () => {
		const evento = await eventoDiProva(1);
		await iscrizione(evento, 'HHHHHHHH', { Stato: 'Confermata' });
		await iscrizione(evento, 'JJJJJJJJ', {
			Stato: "Lista d'attesa",
			DataConferma: '2099-01-03T10:00:00Z',
			NomePartecipante: 'Seconda'
		});
		await iscrizione(evento, 'KKKKKKKK', {
			Stato: "Lista d'attesa",
			DataConferma: '2099-01-02T10:00:00Z',
			NomePartecipante: 'Prima'
		});
		expect(await promuoviDallaListaDAttesa(evento)).toEqual([]);

		expect(await promuoviDallaListaDAttesa({ ...evento, postiMax: 2 })).toEqual(['KKKKKKKK']);
		expect(riga('KKKKKKKK')).toMatchObject({
			Stato: 'Confermata',
			OperatoreModifica: 'automatico'
		});
		expect(riga('JJJJJJJJ')?.Stato).toBe("Lista d'attesa");
		expect(finto.stato.posta).toHaveLength(1);
		expect(finto.stato.posta[0].oggetto).toBe('Si è liberato un posto: Prima a Duemiglia di Ruolo');
	});
});

describe('fila per evento e riepilogo', () => {
	it('esegue una operazione alla volta, anche se una fallisce', async () => {
		const ordine: string[] = [];
		const attesa = (ms: number) => new Promise((r) => setTimeout(r, ms));
		const prima = inSequenza('x', async () => {
			ordine.push('inizio 1');
			await attesa(20);
			ordine.push('fine 1');
			throw new Error('fallita');
		});
		const seconda = inSequenza('x', () => {
			ordine.push('inizio 2');
			return Promise.resolve(2);
		});
		await expect(prima).rejects.toThrow('fallita');
		expect(await seconda).toBe(2);
		expect(ordine).toEqual(['inizio 1', 'fine 1', 'inizio 2']);
	});

	it('il riepilogo usa etichette neutre e salta le voci vuote', () => {
		expect(
			riepilogoDi('B', ['iscrizione'], {
				NomePartecipante: 'Giulia',
				CognomePartecipante: 'Verdi',
				EmailRagazzo: '',
				Esperienza: 'Mai',
				NomeGenitore: 'Paolo'
			})
		).toEqual([
			{ etichetta: 'Nome del partecipante', valore: 'Giulia' },
			{ etichetta: 'Cognome del partecipante', valore: 'Verdi' },
			{ etichetta: 'Ha già giocato di ruolo', valore: 'Mai' },
			{ etichetta: 'Nome del genitore', valore: 'Paolo' }
		]);
	});
});

describe('avvisi interni', () => {
	it('il primo parte subito, gli altri dello stesso tipo aspettano la fine della finestra', async () => {
		const t0 = Date.now();
		await avvisa('codice', 'Primo avviso', t0);
		await avvisa('codice', 'Secondo avviso', t0 + 1000);
		await avvisa('email', 'Altro tipo', t0 + 2000);
		expect(finto.stato.posta.map((p) => p.oggetto)).toEqual([
			'[App iscrizioni] Avviso: link di conferma non validi',
			'[App iscrizioni] Avviso: email non partite'
		]);
		expect(finto.stato.posta[0].html).toContain('<li>Primo avviso</li>');
		expect(avvisiInAttesa()).toEqual({ codice: 1, email: 0 });
	});

	it('se l’email di riepilogo non parte, info@ lo sa', async () => {
		const evento = await eventoDiProva(2);
		await iscrizione(evento, 'MMMMMMMM');
		finto.stato.erroriInvio = [400];
		await confermaIscrizione(evento, 'MMMMMMMM', {});
		expect(finto.stato.posta).toHaveLength(1);
		expect(finto.stato.posta[0].a).toEqual(['info@finto.test']);
		expect(finto.stato.posta[0].html).toContain('Email &quot;confermata&quot; per MMMMMMMM');
	});
});
