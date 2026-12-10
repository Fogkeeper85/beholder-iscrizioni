import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { azzeraAvvisi } from '../avvisi';
import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { aggiornaRiga, creaRiga } from '../elenchi/elenchi';
import { ELENCHI } from '../elenchi/colonne';
import { daRiga as eventoDaRiga, type Evento } from '../eventi/eventi';
import { LimitatoreIp } from '../limitazione';
import {
	ALFABETO_CODICE,
	codiceValido,
	dataNascitaDaSharePoint,
	iscrizioniEvento,
	normalizza,
	nuovoCodice,
	postiOccupati
} from './iscrizioni';
import { emailLinkConferma } from '../email/testi';
import { linkConferma, registraIscrizione } from './nuova';

let finto: FintoGraph;

beforeAll(async () => {
	finto = await avviaFintoGraph(PORTA);
});

afterAll(async () => {
	await finto.chiudi();
});

beforeEach(() => {
	const nuovo = statoIniziale();
	finto.stato.elenchi = nuovo.elenchi;
	finto.stato.posta = [];
	finto.stato.erroriInvio = [];
	finto.stato.errori = [];
	azzeraAvvisi();
});

async function eventoDiProva(): Promise<Evento> {
	const riga = await creaRiga(ELENCHI.eventi, {
		Title: 'Duemiglia di Ruolo',
		Slug: 'duemiglia-2027',
		DataInizio: '2027-03-06T13:30:00Z',
		DataFine: '2027-03-06T17:30:00Z',
		Luogo: 'Palazzo Duemiglia',
		PostiMax: 2,
		EtaMinima: 8,
		AdultiAmmessi: true,
		AperturaIscrizioni: '2026-12-01T08:00:00Z',
		ChiusuraIscrizioni: '2027-03-04T13:30:00Z',
		Stato: 'Aperto'
	});
	return eventoDaRiga(riga);
}

const GENITORE = {
	NomePartecipante: 'Leo',
	CognomePartecipante: 'Rossi',
	Esperienza: 'Mai',
	NomeGenitore: 'Anna',
	CognomeGenitore: 'Rossi',
	EmailGenitore: 'anna.rossi@esempio.it',
	CellGenitore: '+39 333 1234567',
	FotoVideo: 'Solo per l’archivio interno, senza pubblicazione',
	FineEvento: 'Lo ritiro io o la persona che indico sotto',
	Delegato: null
};

const comune = {
	indirizzo: 'https://iscrizioni.esempio.it',
	hostApp: 'iscrizioni.mora-deneb.ts.net'
};

describe('codice e date', () => {
	it('genera codici di 8 caratteri senza lettere ambigue', () => {
		for (let i = 0; i < 200; i++) {
			const codice = nuovoCodice();
			expect(codice).toHaveLength(8);
			expect(codiceValido(codice)).toBe(true);
			expect(codice).not.toMatch(/[01ILO]/);
		}
		expect(ALFABETO_CODICE).toHaveLength(31);
		expect(codiceValido('ABCDEFG0')).toBe(false);
		expect(codiceValido('abcdefgh')).toBe(false);
	});

	it('legge la data di nascita nel giorno giusto, comunque SharePoint la conservi', () => {
		expect(dataNascitaDaSharePoint('2015-03-01T12:00:00Z')).toBe('2015-03-01');
		expect(dataNascitaDaSharePoint('2015-02-28T23:00:00Z')).toBe('2015-03-01');
		expect(dataNascitaDaSharePoint('2015-07-31T22:00:00Z')).toBe('2015-08-01');
		expect(dataNascitaDaSharePoint('')).toBeNull();
	});

	it('normalizza i nomi per i confronti', () => {
		expect(normalizza('  Nicolò  De Rossi ')).toBe('nicolo de rossi');
		expect(normalizza("D'Angelo")).toBe('d angelo');
	});

	it('limita i tentativi per indirizzo', () => {
		const limite = new LimitatoreIp(2, 60_000);
		expect(limite.bloccato('1.2.3.4', 0)).toBeNull();
		limite.conta('1.2.3.4', 0);
		limite.conta('1.2.3.4', 1000);
		expect(limite.bloccato('1.2.3.4', 2000)).toBe(1);
		expect(limite.bloccato('5.6.7.8', 2000)).toBeNull();
		expect(limite.bloccato('1.2.3.4', 61_000)).toBeNull();
		expect(limite.bloccato(null)).toBeNull();
	});
});

describe('nuova iscrizione', () => {
	it('percorso A: riga in attesa di conferma ed email al genitore con il link', async () => {
		const evento = await eventoDiProva();
		const esito = await registraIscrizione({
			evento,
			percorso: 'A',
			dataNascita: '2016-05-10',
			colonne: GENITORE,
			...comune
		});
		expect(esito.esito).toBe('registrata');
		if (esito.esito !== 'registrata') return;
		const { iscrizione } = esito;
		expect(codiceValido(iscrizione.codice)).toBe(true);

		const [riga] = finto.stato.elenchi[ELENCHI.iscrizioni].righe;
		expect(riga.fields).toMatchObject({
			Title: iscrizione.codice,
			EventoLookupId: evento.id,
			Evento: 'Duemiglia di Ruolo',
			Stato: 'In attesa di conferma',
			Percorso: 'A genitore',
			DataNascita: '2016-05-10T12:00:00Z',
			NomePartecipante: 'Leo',
			EmailGenitore: 'anna.rossi@esempio.it',
			OperatoreModifica: 'modulo di iscrizione'
		});
		expect(riga.fields.DataIscrizione).toEqual(expect.any(String));
		expect(riga.fields.DataInvioEmail).toEqual(expect.any(String));

		expect(finto.stato.posta).toHaveLength(1);
		const [email] = finto.stato.posta;
		expect(email).toMatchObject({
			casella: 'info@finto.test',
			cartella: 'inviata',
			a: ['anna.rossi@esempio.it'],
			categorie: ['Beholder: duemiglia-2027'],
			oggetto: "Conferma l'iscrizione di Leo a Duemiglia di Ruolo"
		});
		const link = linkConferma(comune.indirizzo, iscrizione.codice);
		expect(email.html).toContain(`href="${link}"`);
		// Un solo link nell'email
		expect(email.html.match(/<a /g)).toHaveLength(1);
		expect(email.html).toContain('iscrizioni.mora-deneb.ts.net: è normale');
		expect(email.html).toContain('sabato 06/03/2027, 14:30–18:30, a Palazzo Duemiglia');

		// La riga si ritrova filtrando per evento
		const dellEvento = await iscrizioniEvento(evento.id);
		expect(dellEvento.map((i) => i.codice)).toEqual([iscrizione.codice]);
		expect(dellEvento[0]).toMatchObject({ percorso: 'A', dataNascita: '2016-05-10' });
		expect(postiOccupati(dellEvento)).toBe(0);
	});

	it('percorso B: l’email chiede l’autorizzazione al genitore', async () => {
		const evento = await eventoDiProva();
		const esito = await registraIscrizione({
			evento,
			percorso: 'B',
			dataNascita: '2011-01-01',
			colonne: { ...GENITORE, NomePartecipante: 'Giulia', EmailRagazzo: 'giulia@esempio.it' },
			...comune
		});
		expect(esito.esito).toBe('registrata');
		const [email] = finto.stato.posta;
		expect(email.a).toEqual(['anna.rossi@esempio.it']);
		expect(email.oggetto).toBe(
			'Giulia si è iscritto/a a Duemiglia di Ruolo: serve la tua autorizzazione'
		);
		expect(finto.stato.elenchi[ELENCHI.iscrizioni].righe[0].fields.Percorso).toBe(
			'B ragazzo 14-17'
		);
	});

	it('percorso D: l’email va all’adulto; i nomi sono messi al sicuro nell’HTML', async () => {
		const evento = await eventoDiProva();
		await registraIscrizione({
			evento,
			percorso: 'D',
			dataNascita: '1985-06-01',
			colonne: {
				NomePartecipante: 'Marco <b>',
				CognomePartecipante: 'Bianchi',
				EmailRagazzo: 'marco@esempio.it',
				Cellulare: '3331234567',
				Esperienza: 'Spesso',
				FotoVideo: 'No, non pubblicate immagini in cui compaio'
			},
			indirizzo: 'https://iscrizioni.mora-deneb.ts.net',
			hostApp: 'iscrizioni.mora-deneb.ts.net'
		});
		const [email] = finto.stato.posta;
		expect(email.a).toEqual(['marco@esempio.it']);
		expect(email.html).toContain('Ciao Marco &lt;b&gt;,');
		expect(email.html).not.toContain('<b>,');
		// Link e app sullo stesso indirizzo: nessun avviso sulla barra del browser
		expect(email.html).not.toContain('è normale');
	});

	it('una iscrizione per persona, salvo quelle scadute o annullate', async () => {
		const evento = await eventoDiProva();
		const dati = { evento, percorso: 'A' as const, dataNascita: '2016-05-10', ...comune };
		expect((await registraIscrizione({ ...dati, colonne: GENITORE })).esito).toBe('registrata');
		// Stessa persona scritta in modo un po' diverso
		const variante = { ...GENITORE, NomePartecipante: ' leo ', CognomePartecipante: 'ROSSI' };
		expect((await registraIscrizione({ ...dati, colonne: variante })).esito).toBe('doppione');
		// Un fratello (altra data di nascita) passa
		expect(
			(await registraIscrizione({ ...dati, dataNascita: '2014-02-02', colonne: GENITORE })).esito
		).toBe('registrata');

		const prima = finto.stato.elenchi[ELENCHI.iscrizioni].righe[0];
		await aggiornaRiga(ELENCHI.iscrizioni, prima.id, { Stato: 'Scaduta' });
		expect((await registraIscrizione({ ...dati, colonne: variante })).esito).toBe('registrata');
	});

	it('se l’email non parte toglie la riga e la bozza, e avvisa info@', async () => {
		const evento = await eventoDiProva();
		finto.stato.erroriInvio = [400];
		const esito = await registraIscrizione({
			evento,
			percorso: 'A',
			dataNascita: '2016-05-10',
			colonne: GENITORE,
			...comune
		});
		expect(esito.esito).toBe('email-fallita');
		expect(finto.stato.elenchi[ELENCHI.iscrizioni].righe).toHaveLength(0);
		// Resta solo l'avviso interno, con il codice e senza dati personali
		expect(finto.stato.posta).toHaveLength(1);
		const [avviso] = finto.stato.posta;
		expect(avviso).toMatchObject({
			a: ['info@finto.test'],
			oggetto: '[App iscrizioni] Avviso: email non partite',
			categorie: ['Beholder: avvisi']
		});
		expect(avviso.html).toMatch(/Email con il link per [A-Z2-9]{8} non inviata/);
		expect(avviso.html).not.toContain('Rossi');
		expect(avviso.html).not.toContain('anna.rossi');
	});
});

describe('testi delle email con il link', () => {
	const base = {
		evento: {
			nome: 'Duemiglia',
			dataInizio: new Date('2027-03-06T13:30:00Z'),
			dataFine: new Date('2027-03-06T17:30:00Z'),
			luogo: ''
		},
		codice: 'K7PX2MQA',
		link: 'https://iscrizioni.esempio.it/conferma/K7PX2MQA',
		hostApp: 'app.ts.net',
		nomePartecipante: 'Giulia',
		cognomePartecipante: 'Verdi',
		nomeDestinatario: 'Paolo'
	};

	it('il promemoria non ripete il primo messaggio e tiene il nome maiuscolo', () => {
		const email = emailLinkConferma({ ...base, percorso: 'B', promemoria: { giorniRimasti: 1 } });
		expect(email.oggetto).toBe('Promemoria: serve la tua autorizzazione per Giulia a Duemiglia');
		expect(email.html).toContain(
			"ti ricordiamo che Giulia Verdi si è iscritto/a da solo/a a «Duemiglia», sabato 06/03/2027, 14:30–18:30 e ha indicato te come genitore: non abbiamo ancora ricevuto l'autorizzazione e resta un giorno, poi l'iscrizione scade."
		);
		expect(email.html).toContain('aprilo entro un giorno');
		expect(email.html).not.toContain('abbiamo ricevuto');
	});
});
