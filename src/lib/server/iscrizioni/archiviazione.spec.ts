import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Finto Graph sulla porta 4811 (variabili in `.env.test`), un file di test alla volta.
const PORTA = 4811;

import { avviaFintoGraph, statoIniziale, type FintoGraph } from '../graph/finto-graph';
import { creaRiga } from '../elenchi/elenchi';
import { COLONNE_DATI_PERSONALI, ELENCHI } from '../elenchi/colonne';
import { daRiga as eventoDaRiga, type Evento } from '../eventi/eventi';
import { archiviaEvento, cancellaDatiIscrizione, ripulisciArchiviato } from './archiviazione';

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
	finto.stato.cestino = [];
});

async function eventoDiProva(slug: string, stato = 'Concluso'): Promise<Evento> {
	return eventoDaRiga(
		await creaRiga(ELENCHI.eventi, {
			Title: 'Duemiglia di Ruolo',
			Slug: slug,
			DataInizio: '2026-12-06T13:30:00Z',
			DataFine: '2026-12-06T17:30:00Z',
			PostiMax: 10,
			EtaMinima: 8,
			AdultiAmmessi: true,
			AperturaIscrizioni: '2026-11-01T08:00:00Z',
			ChiusuraIscrizioni: '2026-12-04T13:30:00Z',
			Stato: stato
		})
	);
}

async function iscrizione(evento: Evento, codice: string, stato: string): Promise<string> {
	return (
		await creaRiga(ELENCHI.iscrizioni, {
			Title: codice,
			EventoLookupId: Number(evento.id),
			Stato: stato,
			Percorso: 'A genitore',
			NomePartecipante: 'Leo',
			CognomePartecipante: 'Rossi',
			EmailGenitore: 'anna@esempio.it',
			DataConferma: stato === 'Confermata' ? '2026-11-10T10:00:00Z' : null
		})
	).id;
}

function email(id: string, slug: string, codice: string) {
	finto.stato.posta.push({
		id,
		casella: 'info@finto.test',
		oggetto: 'x',
		html: `<p>Codice dell'iscrizione: <strong>${codice}</strong>.</p>`,
		a: ['anna@esempio.it'],
		categorie: [`Beholder: ${slug}`],
		cartella: 'inviata'
	});
}

const righe = () => finto.stato.elenchi[ELENCHI.iscrizioni].righe.map((r) => r.fields.Title);
const statoEvento = (evento: Evento) =>
	finto.stato.elenchi[ELENCHI.eventi].righe.find((r) => r.id === evento.id)?.fields.Stato;

describe('archiviare un evento', () => {
	it('cancella iscrizioni (senza dati nel cestino) ed email, poi archivia', async () => {
		const evento = await eventoDiProva('duemiglia');
		const altro = await eventoDiProva('altro');
		await iscrizione(evento, 'AAAAAAAA', 'Confermata');
		await iscrizione(evento, 'BBBBBBBB', 'Annullata');
		await iscrizione(altro, 'CCCCCCCC', 'Confermata');
		email('m1', 'duemiglia', 'AAAAAAAA');
		email('m2', 'altro', 'CCCCCCCC');

		expect(await archiviaEvento(evento)).toEqual({ righe: 2, email: 1 });
		expect(righe()).toEqual(['CCCCCCCC']);
		expect(finto.stato.posta.map((p) => p.id)).toEqual(['m2']);
		expect(statoEvento(evento)).toBe('Archiviato');
		for (const { fields } of finto.stato.cestino) {
			for (const colonna of COLONNE_DATI_PERSONALI) expect(fields[colonna] ?? null).toBeNull();
		}
	});

	it('un archiviato con iscrizioni rimaste si ripulisce; se è pulito non fa nulla', async () => {
		const evento = await eventoDiProva('duemiglia', 'Archiviato');
		await iscrizione(evento, 'AAAAAAAA', 'Confermata');
		email('m1', 'duemiglia', 'AAAAAAAA');
		expect(await ripulisciArchiviato(evento)).toEqual({ righe: 1, email: 1 });
		expect(await ripulisciArchiviato(evento)).toBeNull();
		expect(righe()).toEqual([]);
	});
});

describe('cancellare in anticipo una iscrizione', () => {
	it('solo la riga e le email con il suo codice', async () => {
		const evento = await eventoDiProva('duemiglia', 'Aperto');
		const id = await iscrizione(evento, 'AAAAAAAA', 'Annullata');
		await iscrizione(evento, 'BBBBBBBB', 'Confermata');
		email('m1', 'duemiglia', 'AAAAAAAA');
		email('m2', 'duemiglia', 'AAAAAAAA');
		email('m3', 'duemiglia', 'BBBBBBBB');

		expect(await cancellaDatiIscrizione(evento, id)).toEqual({ esito: 'fatto', email: 2 });
		expect(righe()).toEqual(['BBBBBBBB']);
		expect(finto.stato.posta.map((p) => p.id)).toEqual(['m3']);
		expect(JSON.stringify(finto.stato.cestino)).not.toMatch(/Leo|Rossi|anna@/);
	});

	it('non per chi ha il posto, né per un’iscrizione di un altro evento', async () => {
		const evento = await eventoDiProva('duemiglia', 'Aperto');
		const altro = await eventoDiProva('altro', 'Aperto');
		const confermata = await iscrizione(evento, 'AAAAAAAA', 'Confermata');
		const diAltro = await iscrizione(altro, 'BBBBBBBB', 'Annullata');
		expect(await cancellaDatiIscrizione(evento, confermata)).toEqual({ esito: 'ha il posto' });
		expect(await cancellaDatiIscrizione(evento, diAltro)).toEqual({ esito: 'non trovata' });
		expect(righe()).toEqual(['AAAAAAAA', 'BBBBBBBB']);
	});
});
