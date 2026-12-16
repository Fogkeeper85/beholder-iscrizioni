/**
 * Registro delle iscrizioni per gli organizzatori (F3.1-F3.2, § 7 delle istruzioni).
 *
 * - Elenco ordinato per stato, contatori, posizione in lista d'attesa.
 * - Azioni: annulla (chi viene annullato riceve un'email con il nome scritto da chi annulla; se
 *   si libera un posto, la risalita dalla lista d'attesa è automatica, con email), segna "Da
 *   verificare" e togli il segno, note. Le modifiche avvengono nella stessa fila
 *   per evento delle conferme (`inSequenza`), così non si incrociano con una conferma dal link.
 * - Ogni modifica scrive chi l'ha fatta in OperatoreModifica. Nei log solo codici e id.
 */
import { etaAllaData, formatDataOra } from '#lib/format.ts';
import type { Percorso } from '#lib/modulo/campi.ts';
import { avvisa } from '../avvisi';
import { ELENCHI, type StatoIscrizione } from '../elenchi/colonne';
import { aggiornaRiga } from '../elenchi/elenchi';
import { categoriaEvento, inviaEmail } from '../email/invio';
import { emailAnnullata } from '../email/testi';
import type { Evento } from '../eventi/eventi';
import { confermabile, destinatari, promuoviDallaListaDAttesa } from './conferma';
import { iscrizioniEvento, occupaPosto, type Iscrizione } from './iscrizioni';
import { inSequenza } from './sequenza';

/** Ordine dei gruppi nel registro. */
const ORDINE: readonly StatoIscrizione[] = [
	'Confermata',
	'Da verificare',
	"Lista d'attesa",
	'In attesa di conferma',
	'Scaduta',
	'Annullata'
];

function tempo(data: Date | null): number {
	return data?.getTime() ?? Number.POSITIVE_INFINITY;
}

/**
 * Iscrizioni nell'ordine del registro: per stato (vedi ORDINE), poi per data di conferma
 * (l'ordine della lista d'attesa) e di iscrizione.
 */
export function ordinaRegistro(iscrizioni: readonly Iscrizione[]): Iscrizione[] {
	return [...iscrizioni].sort(
		(a, b) =>
			ORDINE.indexOf(a.stato) - ORDINE.indexOf(b.stato) ||
			tempo(a.dataConferma) - tempo(b.dataConferma) ||
			tempo(a.dataIscrizione) - tempo(b.dataIscrizione)
	);
}

/** Posizione in lista d'attesa (1 = la prossima a entrare), per id. */
export function posizioniInAttesa(iscrizioni: readonly Iscrizione[]): Map<string, number> {
	const inLista = iscrizioni
		.filter((i) => i.stato === "Lista d'attesa")
		.sort((a, b) => tempo(a.dataConferma) - tempo(b.dataConferma));
	return new Map(inLista.map((i, indice) => [i.id, indice + 1]));
}

export interface Contatori {
	/** Posti occupati (confermate e "Da verificare" già confermate). */
	occupati: number;
	confermate: number;
	daVerificare: number;
	listaAttesa: number;
	inAttesa: number;
	/** Scadute e annullate. */
	chiuse: number;
}

export function contatori(iscrizioni: readonly Iscrizione[]): Contatori {
	const quante = (stato: StatoIscrizione) => iscrizioni.filter((i) => i.stato === stato).length;
	return {
		occupati: iscrizioni.filter(occupaPosto).length,
		confermate: quante('Confermata'),
		daVerificare: quante('Da verificare'),
		listaAttesa: quante("Lista d'attesa"),
		inAttesa: quante('In attesa di conferma'),
		chiuse: quante('Scaduta') + quante('Annullata')
	};
}

export type Azione = 'annulla' | 'daVerificare' | 'verificata';

/** Le azioni possibili per stato. "Da verificare" solo da confermata o in attesa (vedi `occupaPosto`). */
export function azioniPer(stato: StatoIscrizione): Azione[] {
	switch (stato) {
		case 'Confermata':
		case 'In attesa di conferma':
			return ['daVerificare', 'annulla'];
		case 'Da verificare':
			return ['verificata', 'annulla'];
		case "Lista d'attesa":
			return ['annulla'];
		default:
			return [];
	}
}

/** Lo stato a cui torna un'iscrizione "Da verificare": confermata se lo era già, altrimenti in attesa. */
export function statoDopoVerifica(iscrizione: Iscrizione): StatoIscrizione {
	return iscrizione.dataConferma ? 'Confermata' : 'In attesa di conferma';
}

export type EsitoAzione =
	| {
			esito: 'fatto';
			iscrizione: Iscrizione;
			promosse: string[];
			/** Solo per "annulla": a chi è partita l'email di annullamento (vuoto se non è partita). */
			avvisati: string[];
	  }
	| { esito: 'non trovata' }
	| { esito: 'non ammessa'; stato: StatoIscrizione };

/**
 * Cambia lo stato di un'iscrizione dentro la fila dell'evento, dopo averla riletta: l'azione
 * deve essere ammessa per lo stato di questo istante (un altro organizzatore, o la persona dal
 * link, può averla appena cambiata).
 */
async function cambiaStato(
	evento: Evento,
	id: string,
	azione: Azione,
	operatore: string
): Promise<{ esito: EsitoAzione; liberato: boolean }> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const iscrizione = (await iscrizioniEvento(evento.id)).find((i) => i.id === id);
		if (!iscrizione) return { esito: { esito: 'non trovata' }, liberato: false };
		if (!azioniPer(iscrizione.stato).includes(azione)) {
			return { esito: { esito: 'non ammessa', stato: iscrizione.stato }, liberato: false };
		}
		const stato: StatoIscrizione =
			azione === 'annulla'
				? 'Annullata'
				: azione === 'daVerificare'
					? 'Da verificare'
					: statoDopoVerifica(iscrizione);
		const campi = { Stato: stato, OperatoreModifica: operatore };
		await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, campi);
		console.log(`[registro] ${iscrizione.codice} (riga ${iscrizione.id}): ${stato}.`);
		const aggiornata: Iscrizione = {
			...iscrizione,
			stato,
			campi: { ...iscrizione.campi, ...campi }
		};
		return {
			esito: { esito: 'fatto', iscrizione: aggiornata, promosse: [], avvisati: [] },
			liberato: occupaPosto(iscrizione) && !occupaPosto(aggiornata)
		};
	});
}

/** Lunghezza massima del nome di chi annulla, scritto nell'email. */
export const MAX_NOME_ANNULLA = 80;

/**
 * Email a chi viene annullato, con il nome scritto da chi annulla. Se non parte, lo stato resta
 * "Annullata" e l'avviso a info@ dice di scrivere a mano (solo il codice, niente dati personali).
 */
async function avvisaAnnullamento(
	evento: Evento,
	iscrizione: Iscrizione,
	annullataDa: string
): Promise<string[]> {
	const { a, nome } = destinatari(iscrizione);
	const indirizzi = a.filter(Boolean);
	if (indirizzi.length === 0 || !iscrizione.percorso) {
		await avvisa(
			'email',
			`Iscrizione ${iscrizione.codice} annullata senza un indirizzo email a cui avvisare: va avvisata a mano.`
		);
		return [];
	}
	const { oggetto, html } = emailAnnullata({
		percorso: iscrizione.percorso,
		evento,
		codice: iscrizione.codice,
		nomePartecipante: iscrizione.nomePartecipante,
		cognomePartecipante: iscrizione.cognomePartecipante,
		nomeDestinatario: nome,
		annullataDa
	});
	try {
		await inviaEmail({ a: indirizzi, oggetto, html, categoria: categoriaEvento(evento.slug) });
		return indirizzi;
	} catch (errore) {
		await avvisa(
			'email',
			`Email di annullamento per ${iscrizione.codice} non inviata (${errore instanceof Error ? errore.message : String(errore)}): l'iscrizione è annullata, la persona va avvisata a mano.`
		);
		return [];
	}
}

export interface OpzioniAzione {
	/** Per "annulla": il nome scritto da chi annulla, che compare nell'email. Obbligatorio. */
	annullataDa?: string;
	adesso?: Date;
}

/**
 * Esegue un'azione del registro. Dopo un annullamento parte l'email a chi è stato annullato; se
 * si è liberato un posto e l'evento non è ancora iniziato, le prime in lista d'attesa entrano e
 * ricevono l'email (fuori dalla fila: la risalita ne usa una sua).
 */
export async function eseguiAzione(
	evento: Evento,
	id: string,
	azione: Azione,
	operatore: string,
	{ annullataDa = '', adesso = new Date() }: OpzioniAzione = {}
): Promise<EsitoAzione> {
	const nome = annullataDa.replace(/\s+/g, ' ').trim();
	if (azione === 'annulla' && !nome) {
		throw new Error("Per annullare serve il nome di chi annulla (va nell'email).");
	}
	const { esito, liberato } = await cambiaStato(evento, id, azione, operatore);
	if (esito.esito !== 'fatto') return esito;
	const avvisati =
		azione === 'annulla'
			? await avvisaAnnullamento(evento, esito.iscrizione, nome.slice(0, MAX_NOME_ANNULLA))
			: [];
	const promosse =
		liberato && confermabile(evento, adesso) ? await promuoviDallaListaDAttesa(evento) : [];
	return { ...esito, avvisati, promosse };
}

/**
 * Lunghezza massima delle note: 255 caratteri, il limite delle colonne di testo su una riga.
 * La colonna Note viene dall'elenco di ottobre e il suo tipo non è stato verificato.
 */
export const MAX_NOTE = 255;

/** Scrive le note di un'iscrizione. Restituisce false se l'iscrizione non c'è. */
export async function salvaNote(
	evento: Evento,
	id: string,
	note: string,
	operatore: string
): Promise<boolean> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const iscrizione = (await iscrizioniEvento(evento.id)).find((i) => i.id === id);
		if (!iscrizione) return false;
		await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, {
			Note: note.trim().slice(0, MAX_NOTE),
			OperatoreModifica: operatore
		});
		console.log(`[registro] ${iscrizione.codice} (riga ${iscrizione.id}): note aggiornate.`);
		return true;
	});
}

/** Come si è iscritta la persona, in parole. */
export const PERCORSO_IN_PAROLE: Record<Percorso, string> = {
	A: 'iscritto da un genitore',
	B: 'si è iscritto da solo (14-17 anni)',
	D: 'adulto'
};

/** Una riga del registro: solo quello che serve all'elenco (il dettaglio ha la sua pagina). */
export interface VoceRegistro {
	id: string;
	codice: string;
	nome: string;
	stato: StatoIscrizione;
	/** Età il giorno dell'evento, se la data di nascita c'è. */
	eta: number | null;
	percorso: string;
	/** Nome e cognome del genitore (A e B), per la ricerca. */
	genitore: string;
	/** Posizione in lista d'attesa. */
	posizione: number | null;
	/** "Confermata il …" oppure "Iscritta il …", già in parole. */
	quando: string;
}

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore.trim() : '';
}

/** Età il giorno dell'evento, o null se la data di nascita manca. */
export function etaAllEvento(iscrizione: Iscrizione, evento: Evento): number | null {
	return iscrizione.dataNascita ? etaAllaData(iscrizione.dataNascita, evento.dataInizio) : null;
}

export function vociRegistro(evento: Evento, iscrizioni: readonly Iscrizione[]): VoceRegistro[] {
	const posizioni = posizioniInAttesa(iscrizioni);
	return ordinaRegistro(iscrizioni).map((i) => ({
		id: i.id,
		codice: i.codice,
		nome: `${i.nomePartecipante} ${i.cognomePartecipante}`.trim() || '(senza nome)',
		stato: i.stato,
		eta: etaAllEvento(i, evento),
		percorso: i.percorso ? PERCORSO_IN_PAROLE[i.percorso] : '',
		genitore: `${testo(i.campi.NomeGenitore)} ${testo(i.campi.CognomeGenitore)}`.trim(),
		posizione: posizioni.get(i.id) ?? null,
		quando: i.dataConferma
			? `confermata il ${formatDataOra(i.dataConferma)}`
			: i.dataIscrizione
				? `iscritta il ${formatDataOra(i.dataIscrizione)}`
				: ''
	}));
}
