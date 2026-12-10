import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

// Le variabili d'ambiente dei test (finto Graph sulla porta 4811) stanno in `.env.test`,
// che Vitest carica da solo in modalità "test".
const PORTA = 4811;

import { ErroreGraph, graph } from './client';
import { avviaFintoGraph, type FintoGraph } from './finto-graph';
import { azzeraToken, tokenGraph } from './token';
import {
	aggiornaRiga,
	azzeraSito,
	cancellaRiga,
	colonne,
	creaRiga,
	riga,
	righe,
	sito,
	apici
} from '../elenchi/elenchi';
import { ELENCHI } from '../elenchi/colonne';
import { descriviVerifica, verificaColonne } from '../elenchi/verifica';

let finto: FintoGraph;

beforeAll(async () => {
	finto = await avviaFintoGraph(PORTA);
});

afterAll(async () => {
	await finto.chiudi();
});

afterEach(() => {
	finto.stato.errori = [];
	finto.stato.richieste = [];
});

describe('token dell’app', () => {
	it('chiede il token una volta e lo riusa', async () => {
		azzeraToken();
		expect(await tokenGraph()).toBe('token-finto');
		expect(await tokenGraph()).toBe('token-finto');
		const richieste = finto.stato.richieste.filter((r) => r.percorso.endsWith('/token'));
		expect(richieste).toHaveLength(1);
	});

	it('rinnova il token quando sta per scadere', async () => {
		azzeraToken();
		await tokenGraph(0);
		await tokenGraph(3600 * 1000);
		const richieste = finto.stato.richieste.filter((r) => r.percorso.endsWith('/token'));
		expect(richieste).toHaveLength(2);
	});
});

describe('chiamate a Graph', () => {
	it('risolve il sito una volta sola', async () => {
		azzeraSito();
		expect(await sito()).toBe(finto.stato.idSito);
		expect(await sito()).toBe(finto.stato.idSito);
		expect(finto.stato.richieste.filter((r) => r.percorso.includes('/sites/finto'))).toHaveLength(
			1
		);
	});

	it('riprova sugli errori temporanei e poi riesce', async () => {
		finto.stato.errori = [503, 429];
		expect((await colonne(ELENCHI.tavoli)).map((c) => c.nome)).toContain('Master');
	});

	it('dopo troppi errori temporanei segnala un ErroreGraph con stato e codice', async () => {
		finto.stato.errori = [503, 503, 503];
		await expect(colonne(ELENCHI.tavoli)).rejects.toMatchObject({ stato: 503, codice: 'forzato' });
	});

	it('un 404 è un errore con stato', async () => {
		await expect(graph('GET', '/sites/x/lists/y/columns')).rejects.toBeInstanceOf(ErroreGraph);
	});
});

describe('righe degli elenchi', () => {
	it('crea, legge, filtra, aggiorna e cancella', async () => {
		const evento = await creaRiga(ELENCHI.eventi, {
			Title: 'Prova di ruolo',
			Slug: 'prova',
			Stato: 'Aperto',
			PostiMax: 15
		});
		expect(evento.id).toBe('1');
		expect(evento.campi.Title).toBe('Prova di ruolo');

		const tavolo = await creaRiga(ELENCHI.tavoli, {
			Title: 'Tavolo 1',
			EventoLookupId: evento.id,
			Posti: 5
		});
		// La colonna di ricerca copia il titolo dell'evento, come fa Graph
		expect(tavolo.campi.Evento).toBe('Prova di ruolo');

		const aperti = await righe(ELENCHI.eventi, { filtro: `fields/Stato eq ${apici('Aperto')}` });
		expect(aperti).toHaveLength(1);
		const chiusi = await righe(ELENCHI.eventi, { filtro: `fields/Stato eq ${apici('Chiuso')}` });
		expect(chiusi).toHaveLength(0);

		await aggiornaRiga(ELENCHI.eventi, evento.id, { Stato: 'Chiuso' });
		expect((await riga(ELENCHI.eventi, evento.id))?.campi.Stato).toBe('Chiuso');

		await cancellaRiga(ELENCHI.tavoli, tavolo.id);
		expect(await riga(ELENCHI.tavoli, tavolo.id)).toBeNull();
	});

	it('ordina e limita', async () => {
		await creaRiga(ELENCHI.eventi, { Title: 'B', Slug: 'b', PostiMax: 2 });
		await creaRiga(ELENCHI.eventi, { Title: 'A', Slug: 'a', PostiMax: 1 });
		const ordinati = await righe(ELENCHI.eventi, { ordina: 'fields/PostiMax desc', massimo: 2 });
		expect(ordinati.map((r) => r.campi.Title)).toEqual(['Prova di ruolo', 'B']);
	});

	it('rifiuta una colonna inesistente', async () => {
		await expect(creaRiga(ELENCHI.eventi, { Inventata: 1 })).rejects.toMatchObject({ stato: 400 });
	});

	it('mette gli apici al sicuro nei filtri', () => {
		expect(apici("Lista d'attesa")).toBe("'Lista d''attesa'");
	});
});

describe('verifica delle colonne', () => {
	it('è tutto a posto quando le colonne ci sono', async () => {
		const esito = await verificaColonne();
		expect(esito.ok).toBe(true);
		expect(descriviVerifica(esito)).toEqual([
			'[elenchi] Colonne degli elenchi SharePoint verificate: tutto a posto.'
		]);
	});

	it('elenca le colonne mancanti', async () => {
		const tavoli = finto.stato.elenchi[ELENCHI.tavoli];
		const originali = tavoli.colonne;
		tavoli.colonne = originali.filter((c) => c !== 'Master' && c !== 'Posti');
		const esito = await verificaColonne();
		tavoli.colonne = originali;
		expect(esito.ok).toBe(false);
		expect(esito.mancanti).toEqual({ Tavoli: ['Master', 'Posti'] });
		expect(descriviVerifica(esito)[0]).toBe(
			'[elenchi] In "Tavoli" mancano le colonne: Master, Posti.'
		);
	});

	it('segnala i valori che mancano nelle colonne a scelta', async () => {
		const iscrizioni = finto.stato.elenchi[ELENCHI.iscrizioni];
		iscrizioni.scelte = {
			Percorso: ['A genitore sotto 14', 'B ragazzo 14-17', 'D adulto'],
			Esperienza: ['Mai', 'Qualche volta', 'Spesso']
		};
		const esito = await verificaColonne();
		iscrizioni.scelte = {};
		expect(esito.ok).toBe(false);
		expect(esito.scelteMancanti).toEqual({ Iscrizioni: { Percorso: ['A genitore'] } });
		expect(descriviVerifica(esito)[0]).toBe(
			'[elenchi] In "Iscrizioni" la colonna a scelta "Percorso" non ha i valori: «A genitore».'
		);
	});
});
