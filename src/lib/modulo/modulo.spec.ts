import { describe, expect, it } from 'vitest';
import { COLONNE_DATI_PERSONALI } from '../server/elenchi/colonne';
import {
	CAMPI,
	CHI_FIGLIO,
	CHI_ME,
	campiDi,
	PASSO_INIZIALE,
	SEZIONI,
	sezioniDi,
	type Percorso
} from './campi';
import { dataValida, scegliPercorso, type RegoleEta } from './percorso';
import { aColonne, leggiValori, validaValori } from './validazione';

describe('definizione dei campi', () => {
	it('ogni colonna del modulo si svuota prima della cancellazione', () => {
		const personali: readonly string[] = COLONNE_DATI_PERSONALI;
		for (const campo of CAMPI) {
			if (campo.colonna) expect(personali, campo.id).toContain(campo.colonna);
		}
		expect(personali).toContain(PASSO_INIZIALE.dataNascita.colonna);
	});

	it('ogni uso punta a una sezione esistente del suo percorso e momento', () => {
		for (const campo of CAMPI) {
			for (const [percorso, uso] of Object.entries(campo.usi)) {
				const sezioni = SEZIONI[percorso as Percorso][uso.momento].map((s) => s.id);
				expect(sezioni, `${campo.id} in ${percorso}`).toContain(uso.sezione);
			}
		}
	});

	it('scelte con opzioni e caselle con il loro testo', () => {
		for (const campo of CAMPI) {
			for (const uso of Object.values(campo.usi)) {
				if (campo.tipo === 'scelta') expect(uso.opzioni?.length, campo.id).toBeGreaterThan(1);
				if (campo.tipo === 'casella') expect(uso.testoCasella, campo.id).toBeTruthy();
			}
		}
	});

	it('id dei campi unici', () => {
		const id = CAMPI.map((c) => c.id);
		expect(new Set(id).size).toBe(id.length);
	});

	it('nessuna sezione resta vuota', () => {
		for (const percorso of ['A', 'B', 'D'] as const) {
			for (const momento of ['iscrizione', 'conferma'] as const) {
				for (const sezione of sezioniDi(percorso, momento)) {
					expect(sezione.campi.length, `${percorso} ${momento} ${sezione.id}`).toBeGreaterThan(0);
				}
			}
		}
	});

	it('percorso A: il genitore compila partecipante, genitore e autorizzazioni', () => {
		expect(campiDi('A', 'iscrizione').map((c) => c.id)).toEqual([
			'nomePartecipante',
			'cognomePartecipante',
			'esperienza',
			'nomeGenitore',
			'cognomeGenitore',
			'emailGenitore',
			'cellGenitore',
			'autorizzo',
			'fotoVideo',
			'fineEvento',
			'delegato',
			'privacy',
			'dichiarazione'
		]);
		expect(campiDi('A', 'conferma').map((c) => c.id)).toEqual(['conferma']);
	});

	it('percorso B: le autorizzazioni le dà il genitore nella conferma', () => {
		expect(campiDi('B', 'conferma').map((c) => c.id)).toEqual([
			'nomeConfermante',
			'autorizzo',
			'fotoVideo',
			'fineEvento',
			'delegato',
			'privacyGenitore',
			'dichiarazione'
		]);
	});

	it('percorso D: l’adulto dà email e cellulare propri e decide sulle sue foto', () => {
		const campi = campiDi('D', 'iscrizione');
		expect(campi.map((c) => c.id)).toEqual([
			'nomePartecipante',
			'cognomePartecipante',
			'emailPartecipante',
			'cellulare',
			'esperienza',
			'fotoVideo',
			'privacy'
		]);
		expect(campi.find((c) => c.id === 'emailPartecipante')?.obbligatorio).toBe(true);
		expect(campi.find((c) => c.id === 'fotoVideo')?.opzioni).toContain(
			'No, non pubblicate immagini in cui compaio'
		);
	});
});

describe('validazione', () => {
	const campi = campiDi('A', 'iscrizione');

	function modulo(valori: Record<string, string>): FormData {
		const form = new FormData();
		for (const [nome, valore] of Object.entries(valori)) form.set(nome, valore);
		return form;
	}

	const completo = {
		nomePartecipante: '  Leo  ',
		cognomePartecipante: 'Rossi',
		esperienza: 'Mai',
		nomeGenitore: 'Anna',
		cognomeGenitore: 'Rossi',
		emailGenitore: 'Anna.Rossi@Esempio.IT',
		cellGenitore: '+39 333 123 4567',
		autorizzo: 'on',
		fotoVideo: 'Solo per l’archivio interno, senza pubblicazione',
		fineEvento: 'Lo ritiro io o la persona che indico sotto',
		delegato: '',
		privacy: 'on',
		dichiarazione: 'on'
	};

	it('accetta un modulo completo e lo traduce nelle colonne', () => {
		const valori = leggiValori(modulo(completo), campi);
		expect(validaValori(valori, campi)).toEqual({});
		expect(aColonne(valori, campi)).toEqual({
			NomePartecipante: 'Leo',
			CognomePartecipante: 'Rossi',
			Esperienza: 'Mai',
			NomeGenitore: 'Anna',
			CognomeGenitore: 'Rossi',
			EmailGenitore: 'anna.rossi@esempio.it',
			CellGenitore: '+39 333 123 4567',
			FotoVideo: 'Solo per l’archivio interno, senza pubblicazione',
			FineEvento: 'Lo ritiro io o la persona che indico sotto',
			Delegato: null
		});
	});

	it('segnala i campi mancanti o sbagliati', () => {
		const valori = leggiValori(
			modulo({
				...completo,
				nomePartecipante: '',
				emailGenitore: 'anna.esempio.it',
				cellGenitore: '12345',
				fotoVideo: 'Forse',
				privacy: ''
			}),
			campi
		);
		expect(validaValori(valori, campi)).toEqual({
			nomePartecipante: 'Compila questo campo.',
			emailGenitore: "L'indirizzo email non sembra scritto bene.",
			cellGenitore: 'Il numero non sembra giusto: scrivi solo cifre, spazi ed eventualmente il +.',
			fotoVideo: 'Scegli una delle risposte proposte.',
			privacy: 'Per continuare serve la spunta.'
		});
	});

	it('rifiuta i testi troppo lunghi', () => {
		const valori = leggiValori(modulo({ ...completo, nomePartecipante: 'x'.repeat(81) }), campi);
		expect(validaValori(valori, campi).nomePartecipante).toBe(
			'Testo troppo lungo: al massimo 80 caratteri.'
		);
	});
});

describe('scelta del percorso', () => {
	const evento: RegoleEta = {
		dataInizio: new Date('2027-03-06T13:30:00Z'),
		etaMinima: 8,
		etaMassima: null,
		adultiAmmessi: true
	};
	const oggi = new Date('2026-12-09T12:00:00Z');

	it('controlla la data di nascita', () => {
		expect(dataValida('2015-02-29')).toBeNull();
		expect(dataValida('2016-02-29')).toBe('2016-02-29');
		expect(scegliPercorso(CHI_ME, '31/12/2010', evento, oggi)).toMatchObject({
			ok: false,
			campo: 'dataNascita'
		});
		expect(scegliPercorso(CHI_ME, '2030-01-01', evento, oggi)).toMatchObject({
			ok: false,
			campo: 'dataNascita'
		});
	});

	it('un genitore iscrive un minore: percorso A, anche tra 14 e 17 anni', () => {
		expect(scegliPercorso(CHI_FIGLIO, '2017-01-01', evento, oggi)).toEqual({
			ok: true,
			percorso: 'A',
			eta: 10
		});
		expect(scegliPercorso(CHI_FIGLIO, '2011-01-01', evento, oggi)).toEqual({
			ok: true,
			percorso: 'A',
			eta: 16
		});
	});

	it('un 14-17enne da solo: percorso B; sotto i 14 serve un genitore', () => {
		expect(scegliPercorso(CHI_ME, '2011-01-01', evento, oggi)).toEqual({
			ok: true,
			percorso: 'B',
			eta: 16
		});
		expect(scegliPercorso(CHI_ME, '2015-01-01', evento, oggi)).toMatchObject({
			ok: false,
			campo: 'chi',
			messaggio: expect.stringContaining('Sotto i 14 anni deve iscriverti un genitore') as string
		});
	});

	it('l’età conta al giorno dell’evento, non a oggi', () => {
		// Compie 14 anni il 1° marzo 2027, prima dell'evento del 6 marzo
		expect(scegliPercorso(CHI_ME, '2013-03-01', evento, oggi)).toMatchObject({
			ok: true,
			percorso: 'B',
			eta: 14
		});
		// Compie 8 anni dopo l'evento: troppo piccolo
		expect(scegliPercorso(CHI_FIGLIO, '2019-03-07', evento, oggi)).toMatchObject({
			ok: false,
			messaggio:
				"Questo evento è per partecipanti dagli 8 anni in su: il giorno dell'evento avrà 7 anni."
		});
	});

	it('gli adulti: percorso D se ammessi, altrimenti stop; un genitore non iscrive un maggiorenne', () => {
		expect(scegliPercorso(CHI_ME, '1985-06-01', evento, oggi)).toEqual({
			ok: true,
			percorso: 'D',
			eta: 41
		});
		expect(scegliPercorso(CHI_FIGLIO, '2005-06-01', evento, oggi)).toMatchObject({
			ok: false,
			campo: 'chi'
		});
		expect(
			scegliPercorso(CHI_ME, '1985-06-01', { ...evento, adultiAmmessi: false }, oggi)
		).toMatchObject({
			ok: false,
			messaggio: expect.stringContaining('fino a 17 anni compiuti') as string
		});
	});

	it('rispetta l’età massima dell’evento', () => {
		expect(scegliPercorso(CHI_ME, '2011-01-01', { ...evento, etaMassima: 15 }, oggi)).toMatchObject(
			{
				ok: false,
				messaggio:
					"Questo evento è per partecipanti fino a 15 anni: il giorno dell'evento avrai 16 anni."
			}
		);
	});

	it('chi non sceglie non va avanti', () => {
		expect(scegliPercorso('', '2011-01-01', evento, oggi)).toMatchObject({
			ok: false,
			campo: 'chi'
		});
	});
});
