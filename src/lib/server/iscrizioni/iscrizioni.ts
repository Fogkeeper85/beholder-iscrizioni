/**
 * Iscrizioni (§ 4.2, elenco "Iscrizioni"): codice, lettura, ricerca dei doppioni e creazione
 * dal modulo pubblico. Nei log solo codici e id delle righe, mai dati delle persone.
 */
import { FUSO_ORARIO } from '#lib/format.ts';
import { PERCORSO_IN_SHAREPOINT, type Percorso } from '#lib/modulo/campi.ts';
import { SOGLIE } from '../configurazione';
import {
	COLONNE_DATI_PERSONALI,
	ELENCHI,
	STATI_ISCRIZIONE,
	type StatoIscrizione
} from '../elenchi/colonne';
import {
	aggiornaRiga,
	apici,
	cancellaRiga,
	creaRiga,
	righe,
	type Campi,
	type Riga
} from '../elenchi/elenchi';

export interface Iscrizione {
	id: string;
	codice: string;
	eventoId: string | null;
	stato: StatoIscrizione;
	percorso: Percorso | null;
	nomePartecipante: string;
	cognomePartecipante: string;
	/** "AAAA-MM-GG", oppure null. */
	dataNascita: string | null;
	dataIscrizione: Date | null;
	dataPromemoria: Date | null;
	dataConferma: Date | null;
	/** Segnata presente il giorno dell'evento (colonna Presente, F3.3). */
	presente: boolean;
	/** Tavolo assegnato (colonna di ricerca "Tavolo", F4), o null. */
	tavoloId: string | null;
	/** Tutti i campi della riga, per il riepilogo (si leggono con le colonne di campi.ts). */
	campi: Campi;
}

/** Lettere e cifre senza quelle che si confondono (0/O, 1/I/L). */
export const ALFABETO_CODICE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Un codice casuale, es. "K7PX2MQA". */
export function nuovoCodice(lunghezza: number = SOGLIE.lunghezzaCodice): string {
	const n = ALFABETO_CODICE.length;
	// Si scartano i byte oltre il multiplo più alto di n, così ogni carattere è ugualmente probabile
	const limite = 256 - (256 % n);
	let codice = '';
	while (codice.length < lunghezza) {
		for (const byte of crypto.getRandomValues(new Uint8Array(lunghezza * 2))) {
			if (byte < limite && codice.length < lunghezza) codice += ALFABETO_CODICE[byte % n];
		}
	}
	return codice;
}

/** Il codice ha la forma giusta? (prima di chiedere a SharePoint) */
export function codiceValido(testo: string): boolean {
	return new RegExp(`^[${ALFABETO_CODICE}]{${SOGLIE.lunghezzaCodice}}$`).test(testo);
}

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore : '';
}

function istante(valore: unknown): Date | null {
	if (typeof valore !== 'string' || !valore) return null;
	const d = new Date(valore);
	return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Data di nascita da SharePoint: un istante UTC che, nel fuso di Roma, cade nel giorno giusto
 * (sia se SharePoint conserva le 12:00 UTC scritte dall'app, sia se le porta alla mezzanotte
 * italiana, cioè alle 23:00 UTC del giorno prima).
 */
export function dataNascitaDaSharePoint(valore: unknown): string | null {
	if (typeof valore !== 'string' || !valore) return null;
	try {
		return Temporal.Instant.from(valore).toZonedDateTimeISO(FUSO_ORARIO).toPlainDate().toString();
	} catch {
		return null;
	}
}

/** "AAAA-MM-GG" → valore da scrivere in SharePoint: mezzogiorno UTC, lontano dal cambio di giorno. */
export function dataNascitaPerSharePoint(data: string): string {
	return `${data}T12:00:00Z`;
}

/** Percorso dal valore della colonna: conta la lettera iniziale (vale anche "A genitore sotto 14"). */
function percorsoDa(valore: unknown): Percorso | null {
	const lettera = testo(valore).charAt(0);
	return lettera === 'A' || lettera === 'B' || lettera === 'D' ? lettera : null;
}

export function daRiga({ id, campi }: Riga): Iscrizione {
	const stato = testo(campi.Stato);
	const evento = campi.EventoLookupId;
	return {
		id,
		codice: testo(campi.Title),
		eventoId: typeof evento === 'string' || typeof evento === 'number' ? String(evento) : null,
		stato: (STATI_ISCRIZIONE as readonly string[]).includes(stato)
			? (stato as StatoIscrizione)
			: 'Da verificare',
		percorso: percorsoDa(campi.Percorso),
		nomePartecipante: testo(campi.NomePartecipante),
		cognomePartecipante: testo(campi.CognomePartecipante),
		dataNascita: dataNascitaDaSharePoint(campi.DataNascita),
		dataIscrizione: istante(campi.DataIscrizione),
		dataPromemoria: istante(campi.DataPromemoria),
		dataConferma: istante(campi.DataConferma),
		presente: campi.Presente === true,
		tavoloId:
			typeof campi.TavoloLookupId === 'string' || typeof campi.TavoloLookupId === 'number'
				? String(campi.TavoloLookupId)
				: null,
		campi
	};
}

export async function iscrizionePerCodice(codice: string): Promise<Iscrizione | null> {
	const trovate = await righe(ELENCHI.iscrizioni, {
		filtro: `fields/Title eq ${apici(codice)}`,
		massimo: 1
	});
	return trovate.length > 0 ? daRiga(trovate[0]) : null;
}

/** Le iscrizioni di un evento (filtro sull'id della colonna di ricerca "Evento"). */
export async function iscrizioniEvento(eventoId: string): Promise<Iscrizione[]> {
	const trovate = await righe(ELENCHI.iscrizioni, {
		filtro: `fields/EventoLookupId eq ${Number(eventoId)}`
	});
	return trovate.map(daRiga);
}

/** Stati che tengono "occupato" il nome di una persona per un evento. */
const STATI_ATTIVI: readonly StatoIscrizione[] = [
	'In attesa di conferma',
	'Confermata',
	"Lista d'attesa",
	'Da verificare'
];

/** Nome per i confronti: minuscolo, senza accenti né spazi doppi. */
export function normalizza(nome: string): string {
	return nome
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

/** Una iscrizione per persona (§ 2): c'è già, per questo evento, la stessa persona? */
export function trovaDoppione(
	iscrizioni: readonly Iscrizione[],
	persona: { nome: string; cognome: string; dataNascita: string }
): Iscrizione | null {
	const nome = normalizza(persona.nome);
	const cognome = normalizza(persona.cognome);
	return (
		iscrizioni.find(
			(i) =>
				STATI_ATTIVI.includes(i.stato) &&
				i.dataNascita === persona.dataNascita &&
				normalizza(i.nomePartecipante) === nome &&
				normalizza(i.cognomePartecipante) === cognome
		) ?? null
	);
}

/**
 * Tiene un posto: le confermate e quelle "Da verificare" che erano già confermate (hanno la data
 * di conferma). Così mentre un organizzatore controlla un'iscrizione il suo posto non va ad
 * altri; "Da verificare" si può segnare solo da "Confermata" o "In attesa di conferma" (vedi
 * registro.ts), quindi la data di conferma basta a distinguere i due casi.
 */
export function occupaPosto(iscrizione: Iscrizione): boolean {
	return (
		iscrizione.stato === 'Confermata' ||
		(iscrizione.stato === 'Da verificare' && iscrizione.dataConferma !== null)
	);
}

/** Posti occupati (vedi `occupaPosto`). */
export function postiOccupati(iscrizioni: readonly Iscrizione[]): number {
	return iscrizioni.filter(occupaPosto).length;
}

export interface NuovaIscrizione {
	eventoId: string;
	percorso: Percorso;
	/** "AAAA-MM-GG". */
	dataNascita: string;
	/** Valori dei campi del modulo già tradotti nelle colonne (vedi `aColonne`). */
	colonne: Campi;
}

/** Crea la riga "In attesa di conferma" con un codice nuovo. */
export async function creaIscrizione(
	nuova: NuovaIscrizione,
	adesso = new Date()
): Promise<Iscrizione> {
	let codice = nuovoCodice();
	// Con 31^8 codici possibili un doppione è quasi impossibile, ma costa poco controllare
	for (let tentativo = 0; (await iscrizionePerCodice(codice)) && tentativo < 5; tentativo++) {
		codice = nuovoCodice();
	}
	const creata = await creaRiga(ELENCHI.iscrizioni, {
		...nuova.colonne,
		Title: codice,
		EventoLookupId: Number(nuova.eventoId),
		Stato: 'In attesa di conferma' satisfies StatoIscrizione,
		Percorso: PERCORSO_IN_SHAREPOINT[nuova.percorso],
		DataNascita: dataNascitaPerSharePoint(nuova.dataNascita),
		DataIscrizione: adesso.toISOString(),
		DataInvioEmail: adesso.toISOString(),
		OperatoreModifica: 'modulo di iscrizione'
	});
	return daRiga(creata);
}

/** Chi riceve il link di conferma: il genitore (A, B) o l'adulto (D), con il nome per il saluto. */
export function destinatarioLink(iscrizione: Iscrizione): { email: string; nome: string } {
	const { campi } = iscrizione;
	return iscrizione.percorso === 'D'
		? { email: testo(campi.EmailRagazzo), nome: iscrizione.nomePartecipante }
		: { email: testo(campi.EmailGenitore), nome: testo(campi.NomeGenitore) };
}

/**
 * Cancella una iscrizione senza lasciare dati personali nel cestino del sito: prima svuota le
 * colonne con dati personali, poi cancella la riga (vedi `COLONNE_DATI_PERSONALI`).
 */
export async function cancellaIscrizione(id: string): Promise<void> {
	const vuote = Object.fromEntries(COLONNE_DATI_PERSONALI.map((colonna) => [colonna, null]));
	await aggiornaRiga(ELENCHI.iscrizioni, id, vuote);
	await cancellaRiga(ELENCHI.iscrizioni, id);
}

/** Toglie una iscrizione appena creata (per esempio se l'email non è partita). */
export async function annullaCreazione(iscrizione: Iscrizione): Promise<void> {
	await cancellaIscrizione(iscrizione.id);
}
