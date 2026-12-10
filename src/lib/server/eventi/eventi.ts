/**
 * Eventi (§ 4.2, elenco "Eventi"): lettura, creazione, modifica e cambio di stato, con la
 * traduzione tra i campi di SharePoint e gli oggetti dell'app e la validazione dei moduli.
 * Le date di inizio e fine arrivano dai moduli in ora italiana ("AAAA-MM-GGTHH:MM") e si
 * salvano in UTC.
 */
import { FUSO_ORARIO } from '#lib/format.ts';
import { ELENCHI, STATI_EVENTO, type StatoEvento } from '../elenchi/colonne';
import {
	aggiornaRiga,
	apici,
	creaRiga,
	riga,
	righe,
	type Campi,
	type Riga
} from '../elenchi/elenchi';

export interface Evento {
	id: string;
	nome: string;
	slug: string;
	dataInizio: Date;
	dataFine: Date;
	luogo: string;
	descrizione: string;
	cosaPortare: string;
	telefonoReferente: string;
	postiMax: number;
	etaMinima: number;
	/** null = nessun limite. */
	etaMassima: number | null;
	adultiAmmessi: boolean;
	aperturaIscrizioni: Date;
	chiusuraIscrizioni: Date;
	stato: StatoEvento;
	organizzatore: string;
	note: string;
}

/** Quello che le pagine pubbliche possono mostrare: niente note interne né nomi di organizzatori. */
export type EventoPubblico = Pick<
	Evento,
	| 'id'
	| 'nome'
	| 'slug'
	| 'dataInizio'
	| 'dataFine'
	| 'luogo'
	| 'descrizione'
	| 'postiMax'
	| 'etaMinima'
	| 'etaMassima'
	| 'adultiAmmessi'
	| 'chiusuraIscrizioni'
>;

/** Riduce un evento ai dati pubblici, prima di passarlo a una pagina pubblica. */
export function pubblico(evento: Evento): EventoPubblico {
	return {
		id: evento.id,
		nome: evento.nome,
		slug: evento.slug,
		dataInizio: evento.dataInizio,
		dataFine: evento.dataFine,
		luogo: evento.luogo,
		descrizione: evento.descrizione,
		postiMax: evento.postiMax,
		etaMinima: evento.etaMinima,
		etaMassima: evento.etaMassima,
		adultiAmmessi: evento.adultiAmmessi,
		chiusuraIscrizioni: evento.chiusuraIscrizioni
	};
}

/** Le iscrizioni sono aperte adesso? Stato Aperto e dentro la finestra di apertura. */
export function iscrizioniAperte(evento: Evento, adesso = new Date()): boolean {
	return (
		evento.stato === 'Aperto' &&
		evento.aperturaIscrizioni <= adesso &&
		adesso < evento.chiusuraIscrizioni
	);
}

/** Dati di un evento come arrivano dal modulo (stringhe), prima della validazione. */
export interface ModuloEvento {
	nome: string;
	slug: string;
	dataInizio: string;
	dataFine: string;
	luogo: string;
	descrizione: string;
	cosaPortare: string;
	telefonoReferente: string;
	postiMax: string;
	etaMinima: string;
	etaMassima: string;
	adultiAmmessi: boolean;
	aperturaIscrizioni: string;
	chiusuraIscrizioni: string;
	note: string;
}

export type ErroriModulo = Partial<Record<keyof ModuloEvento, string>>;

/** Valori validati, pronti per SharePoint. */
export type DatiEvento = Omit<Evento, 'id' | 'stato' | 'organizzatore'>;

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore : '';
}

function numero(valore: unknown): number | null {
	if (valore === null || valore === undefined || valore === '') return null;
	const n = Number(valore);
	return Number.isFinite(n) ? n : null;
}

function data(valore: unknown): Date {
	const d = new Date(testo(valore));
	return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

/** Traduce una riga di SharePoint in un evento. */
export function daRiga({ id, campi }: Riga): Evento {
	const stato = testo(campi.Stato);
	return {
		id,
		nome: testo(campi.Title),
		slug: testo(campi.Slug),
		dataInizio: data(campi.DataInizio),
		dataFine: data(campi.DataFine),
		luogo: testo(campi.Luogo),
		descrizione: testo(campi.Descrizione),
		cosaPortare: testo(campi.CosaPortare),
		telefonoReferente: testo(campi.TelefonoReferente),
		postiMax: numero(campi.PostiMax) ?? 0,
		etaMinima: numero(campi.EtaMinima) ?? 0,
		etaMassima: numero(campi.EtaMassima),
		adultiAmmessi: campi.AdultiAmmessi === true,
		aperturaIscrizioni: data(campi.AperturaIscrizioni),
		chiusuraIscrizioni: data(campi.ChiusuraIscrizioni),
		stato: (STATI_EVENTO as readonly string[]).includes(stato) ? (stato as StatoEvento) : 'Bozza',
		organizzatore: testo(campi.Organizzatore),
		note: testo(campi.Note)
	};
}

/** Traduce i dati validati nei campi di SharePoint. */
export function aCampi(dati: DatiEvento): Campi {
	return {
		Title: dati.nome,
		Slug: dati.slug,
		DataInizio: dati.dataInizio.toISOString(),
		DataFine: dati.dataFine.toISOString(),
		Luogo: dati.luogo,
		Descrizione: dati.descrizione,
		CosaPortare: dati.cosaPortare,
		TelefonoReferente: dati.telefonoReferente,
		PostiMax: dati.postiMax,
		EtaMinima: dati.etaMinima,
		EtaMassima: dati.etaMassima,
		AdultiAmmessi: dati.adultiAmmessi,
		AperturaIscrizioni: dati.aperturaIscrizioni.toISOString(),
		ChiusuraIscrizioni: dati.chiusuraIscrizioni.toISOString(),
		Note: dati.note
	};
}

/** "AAAA-MM-GGTHH:MM" in ora italiana → istante UTC; null se il testo non è una data. */
export function dataItaliana(valore: string): Date | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valore.trim());
	if (!m) return null;
	try {
		const locale = Temporal.PlainDateTime.from(valore.trim());
		return new Date(locale.toZonedDateTime(FUSO_ORARIO).epochMilliseconds);
	} catch {
		return null;
	}
}

/** Istante → "AAAA-MM-GGTHH:MM" in ora italiana, per i campi datetime-local dei moduli. */
export function perModulo(istante: Date): string {
	if (istante.getTime() === 0) return '';
	const locale = Temporal.Instant.fromEpochMilliseconds(istante.getTime())
		.toZonedDateTimeISO(FUSO_ORARIO)
		.toPlainDateTime();
	return locale.toString({ smallestUnit: 'minute' });
}

/** Slug dal nome: minuscole, lettere e cifre, trattini. */
export function slugDaNome(nome: string): string {
	return nome
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60);
}

/** Legge i campi del modulo da un FormData. */
export function leggiModulo(form: FormData): ModuloEvento {
	const campo = (nome: string) => testo(form.get(nome)).trim();
	return {
		nome: campo('nome'),
		slug: campo('slug'),
		dataInizio: campo('dataInizio'),
		dataFine: campo('dataFine'),
		luogo: campo('luogo'),
		descrizione: campo('descrizione'),
		cosaPortare: campo('cosaPortare'),
		telefonoReferente: campo('telefonoReferente'),
		postiMax: campo('postiMax'),
		etaMinima: campo('etaMinima'),
		etaMassima: campo('etaMassima'),
		adultiAmmessi: form.get('adultiAmmessi') === 'on',
		aperturaIscrizioni: campo('aperturaIscrizioni'),
		chiusuraIscrizioni: campo('chiusuraIscrizioni'),
		note: campo('note')
	};
}

/** Valida il modulo: o i dati pronti per il salvataggio, o gli errori campo per campo. */
export function validaModulo(
	modulo: ModuloEvento
): { dati: DatiEvento; errori: null } | { dati: null; errori: ErroriModulo } {
	const errori: ErroriModulo = {};
	const nome = modulo.nome.trim();
	if (!nome) errori.nome = "Scrivi il nome dell'evento.";
	const slug = modulo.slug ? slugDaNome(modulo.slug) : slugDaNome(nome);
	if (!slug) errori.slug = "L'indirizzo deve contenere almeno una lettera o una cifra.";

	const dataInizio = dataItaliana(modulo.dataInizio);
	const dataFine = dataItaliana(modulo.dataFine);
	if (!dataInizio) errori.dataInizio = 'Indica giorno e ora di inizio.';
	if (!dataFine) errori.dataFine = 'Indica giorno e ora di fine.';
	if (dataInizio && dataFine && dataFine <= dataInizio) {
		errori.dataFine = "La fine deve venire dopo l'inizio.";
	}

	const apertura = dataItaliana(modulo.aperturaIscrizioni);
	const chiusura = dataItaliana(modulo.chiusuraIscrizioni);
	if (!apertura) errori.aperturaIscrizioni = 'Indica quando si aprono le iscrizioni.';
	if (!chiusura) errori.chiusuraIscrizioni = 'Indica quando si chiudono le iscrizioni.';
	if (apertura && chiusura && chiusura <= apertura) {
		errori.chiusuraIscrizioni = "La chiusura deve venire dopo l'apertura.";
	}
	if (chiusura && dataInizio && chiusura > dataInizio) {
		errori.chiusuraIscrizioni = "Le iscrizioni devono chiudersi prima dell'inizio dell'evento.";
	}

	const postiMax = numero(modulo.postiMax);
	if (postiMax === null || !Number.isInteger(postiMax) || postiMax < 1) {
		errori.postiMax = 'Indica il numero di posti (almeno 1).';
	}
	const etaMinima = numero(modulo.etaMinima);
	if (etaMinima === null || !Number.isInteger(etaMinima) || etaMinima < 0) {
		errori.etaMinima = "Indica l'età minima (0 se non c'è).";
	}
	const etaMassima = modulo.etaMassima === '' ? null : numero(modulo.etaMassima);
	if (modulo.etaMassima !== '' && (etaMassima === null || !Number.isInteger(etaMassima))) {
		errori.etaMassima = "L'età massima deve essere un numero intero, o vuota.";
	} else if (etaMassima !== null && etaMinima !== null && etaMassima < etaMinima) {
		errori.etaMassima = "L'età massima non può essere minore della minima.";
	}
	if (!modulo.adultiAmmessi && etaMinima !== null && etaMinima >= 18) {
		errori.adultiAmmessi = 'Con età minima 18 o più gli adulti devono essere ammessi.';
	}

	if (Object.keys(errori).length > 0) return { dati: null, errori };
	return {
		errori: null,
		dati: {
			nome,
			slug,
			dataInizio: dataInizio as Date,
			dataFine: dataFine as Date,
			luogo: modulo.luogo.trim(),
			descrizione: modulo.descrizione.trim(),
			cosaPortare: modulo.cosaPortare.trim(),
			telefonoReferente: modulo.telefonoReferente.trim(),
			postiMax: postiMax as number,
			etaMinima: etaMinima as number,
			etaMassima,
			adultiAmmessi: modulo.adultiAmmessi,
			aperturaIscrizioni: apertura as Date,
			chiusuraIscrizioni: chiusura as Date,
			note: modulo.note.trim()
		}
	};
}

/** Un evento come modulo, per la pagina di modifica. */
export function aModulo(evento: Evento): ModuloEvento {
	return {
		nome: evento.nome,
		slug: evento.slug,
		dataInizio: perModulo(evento.dataInizio),
		dataFine: perModulo(evento.dataFine),
		luogo: evento.luogo,
		descrizione: evento.descrizione,
		cosaPortare: evento.cosaPortare,
		telefonoReferente: evento.telefonoReferente,
		postiMax: String(evento.postiMax),
		etaMinima: String(evento.etaMinima),
		etaMassima: evento.etaMassima === null ? '' : String(evento.etaMassima),
		adultiAmmessi: evento.adultiAmmessi,
		aperturaIscrizioni: perModulo(evento.aperturaIscrizioni),
		chiusuraIscrizioni: perModulo(evento.chiusuraIscrizioni),
		note: evento.note
	};
}

/** Tutti gli eventi, dal più recente; senza gli archiviati se non richiesto. */
export async function elencoEventi({ archiviati = false } = {}): Promise<Evento[]> {
	const tutte = await righe(ELENCHI.eventi, { ordina: 'fields/DataInizio desc' });
	const eventi = tutte.map(daRiga);
	return archiviati ? eventi : eventi.filter((e) => e.stato !== 'Archiviato');
}

/** Eventi con le iscrizioni aperte adesso: stato Aperto e dentro la finestra di apertura. */
export async function eventiAperti(adesso = new Date()): Promise<Evento[]> {
	const aperti = await righe(ELENCHI.eventi, {
		filtro: `fields/Stato eq ${apici('Aperto')}`,
		ordina: 'fields/DataInizio asc'
	});
	return aperti.map(daRiga).filter((e) => iscrizioniAperte(e, adesso));
}

export async function evento(id: string): Promise<Evento | null> {
	const trovata = await riga(ELENCHI.eventi, id);
	return trovata ? daRiga(trovata) : null;
}

export async function eventoPerSlug(slug: string): Promise<Evento | null> {
	const trovate = await righe(ELENCHI.eventi, {
		filtro: `fields/Slug eq ${apici(slug)}`,
		massimo: 1
	});
	return trovate.length > 0 ? daRiga(trovate[0]) : null;
}

/** Lo slug è già usato da un altro evento? */
export async function slugOccupato(slug: string, eccettoId?: string): Promise<boolean> {
	const esistente = await eventoPerSlug(slug);
	return Boolean(esistente && esistente.id !== eccettoId);
}

export async function creaEvento(dati: DatiEvento, organizzatore: string): Promise<Evento> {
	const creata = await creaRiga(ELENCHI.eventi, {
		...aCampi(dati),
		Stato: 'Bozza',
		Organizzatore: organizzatore
	});
	return daRiga(creata);
}

export async function aggiornaEvento(id: string, dati: DatiEvento): Promise<void> {
	await aggiornaRiga(ELENCHI.eventi, id, aCampi(dati));
}

/** Passaggi di stato consentiti (§ 4.2): avanti, e indietro solo da Chiuso ad Aperto. */
export const PASSAGGI: Record<StatoEvento, StatoEvento[]> = {
	Bozza: ['Aperto'],
	Aperto: ['Chiuso'],
	Chiuso: ['Aperto', 'Concluso'],
	Concluso: ['Archiviato'],
	Archiviato: []
};

export async function cambiaStato(evento: Evento, nuovo: StatoEvento): Promise<void> {
	if (!PASSAGGI[evento.stato].includes(nuovo)) {
		throw new Error(`Da "${evento.stato}" non si può passare a "${nuovo}".`);
	}
	await aggiornaRiga(ELENCHI.eventi, evento.id, { Stato: nuovo });
}
