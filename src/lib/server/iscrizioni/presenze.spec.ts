import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { DA_SOLO, FOTO_ADULTO, FOTO_MINORE, RITIRO } from '#lib/modulo/campi.ts';
import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { creaRiga } from '../elenchi/elenchi';
import { ELENCHI } from '../elenchi/colonne';
import { daRiga as eventoDaRiga, type Evento } from '../eventi/eventi';
import { iscrizioniEvento } from './iscrizioni';
import { fotoInBreve, segnaPresenza, vociPresenze } from './presenze';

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
});

async function eventoDiProva(): Promise<Evento> {
	return eventoDaRiga(
		await creaRiga(ELENCHI.eventi, {
			Title: 'Duemiglia di Ruolo',
			Slug: 'duemiglia-2027',
			DataInizio: '2027-03-06T13:30:00Z',
			DataFine: '2027-03-06T17:30:00Z',
			PostiMax: 10,
			EtaMinima: 8,
			AdultiAmmessi: true,
			AperturaIscrizioni: '2026-12-01T08:00:00Z',
			ChiusuraIscrizioni: '2027-03-04T13:30:00Z',
			Stato: 'Aperto'
		})
	);
}

async function iscrizione(evento: Evento, campi: Record<string, unknown>): Promise<string> {
	return (
		await creaRiga(ELENCHI.iscrizioni, {
			EventoLookupId: Number(evento.id),
			Stato: 'Confermata',
			Percorso: 'A genitore',
			DataConferma: '2026-12-11T10:00:00Z',
			...campi
		})
	).id;
}

describe('elenco delle presenze', () => {
	it('solo chi ha il posto, in ordine di cognome, con uscita, telefono e foto', async () => {
		const evento = await eventoDiProva();
		await iscrizione(evento, {
			Title: 'ZANIGIUL',
			NomePartecipante: 'Giulia',
			CognomePartecipante: 'Zani',
			Percorso: 'B ragazzo 14-17',
			DataNascita: '2011-05-01T12:00:00Z',
			FineEvento: DA_SOLO,
			CellGenitore: '333 1111111',
			FotoVideo: FOTO_MINORE[0]
		});
		await iscrizione(evento, {
			Title: 'ROSSILEO',
			NomePartecipante: 'Leo',
			CognomePartecipante: 'Rossi',
			DataNascita: '2016-04-15T12:00:00Z',
			NomeGenitore: 'Anna',
			CognomeGenitore: 'Rossi',
			FineEvento: RITIRO,
			CellGenitore: '333 2222222',
			FotoVideo: FOTO_MINORE[2],
			Presente: true
		});
		await iscrizione(evento, {
			Title: 'ROSSIDEL',
			NomePartecipante: 'Ada',
			CognomePartecipante: 'Rossi',
			NomeGenitore: 'Ugo',
			CognomeGenitore: 'Rossi',
			FineEvento: RITIRO,
			Delegato: 'Nonna Pina',
			FotoVideo: FOTO_MINORE[1],
			Stato: 'Da verificare'
		});
		await iscrizione(evento, {
			Title: 'BIANCHIM',
			NomePartecipante: 'Marco',
			CognomePartecipante: 'Bianchi',
			Percorso: 'D adulto',
			Cellulare: '347 3333333',
			FotoVideo: FOTO_ADULTO[2]
		});
		// Senza posto: non compaiono
		await iscrizione(evento, {
			Title: 'ATTESA01',
			CognomePartecipante: 'Attesa',
			Stato: "Lista d'attesa"
		});
		await iscrizione(evento, {
			Title: 'MAICONF1',
			CognomePartecipante: 'Mai',
			Stato: 'Da verificare',
			DataConferma: null
		});
		await iscrizione(evento, {
			Title: 'ANNULLAT',
			CognomePartecipante: 'Annullata',
			Stato: 'Annullata'
		});

		const voci = vociPresenze(evento, await iscrizioniEvento(evento.id));
		expect(voci.map((v) => v.nome)).toEqual([
			'Marco Bianchi',
			'Ada Rossi',
			'Leo Rossi',
			'Giulia Zani'
		]);
		const [marco, ada, leo, giulia] = voci;
		expect(marco).toMatchObject({
			uscita: '',
			telefono: '347 3333333',
			foto: { testo: 'no', no: true }
		});
		expect(ada).toMatchObject({
			uscita: 'lo/la ritira Nonna Pina (delegato/a)',
			daVerificare: true,
			presente: false,
			foto: { testo: 'solo archivio interno', no: false }
		});
		expect(leo).toMatchObject({
			eta: 10,
			uscita: 'lo/la ritira il genitore, Anna Rossi',
			telefono: '333 2222222',
			presente: true,
			foto: { testo: 'no', no: true }
		});
		expect(giulia).toMatchObject({
			eta: 15,
			uscita: 'torna a casa da solo/a',
			foto: { testo: 'sì, anche sito e social', no: false }
		});
	});

	it('foto: un valore sconosciuto si mostra com’è', () => {
		expect(fotoInBreve('')).toEqual({ testo: 'non indicato', no: false });
		expect(fotoInBreve('Altro')).toEqual({ testo: 'Altro', no: false });
	});
});

describe('segnare la presenza', () => {
	it('scrive Presente e chi l’ha segnata; si può togliere', async () => {
		const evento = await eventoDiProva();
		const id = await iscrizione(evento, { Title: 'ROSSILEO' });
		expect(await segnaPresenza(evento, id, true, 'Orga Finta')).toBe('fatto');
		const riga = () =>
			finto.stato.elenchi[ELENCHI.iscrizioni].righe.find((r) => r.id === id)?.fields;
		expect(riga()).toMatchObject({ Presente: true, OperatoreModifica: 'Orga Finta' });
		expect(await segnaPresenza(evento, id, false, 'Admin Finto')).toBe('fatto');
		expect(riga()).toMatchObject({ Presente: false, OperatoreModifica: 'Admin Finto' });
	});

	it('non per chi non ha il posto, né per un’iscrizione di un altro evento', async () => {
		const evento = await eventoDiProva();
		const altro = await eventoDiProva();
		const inAttesa = await iscrizione(evento, { Title: 'ATTESA01', Stato: "Lista d'attesa" });
		const diAltro = await iscrizione(altro, { Title: 'ALTROEVE' });
		expect(await segnaPresenza(evento, inAttesa, true, 'Orga Finta')).toBe('senza posto');
		expect(await segnaPresenza(evento, diAltro, true, 'Orga Finta')).toBe('non trovata');
	});
});
