/**
 * Accesso agli elenchi SharePoint del sito "Tana del Beholder" tramite Graph: lettura con
 * filtro e ordinamento, creazione, aggiornamento e cancellazione delle righe, elenco delle
 * colonne. Le funzioni lavorano sui campi grezzi (`fields` di Graph); la traduzione in
 * oggetti dell'app sta nei moduli di dominio (eventi, iscrizioni, tavoli).
 */
import { SHAREPOINT_SITO } from '$app/env/private';
import { graph, graphTutti } from '../graph/client';
import { ErroreConfigurazione } from '../graph/token';

/** Campi di una riga così come li restituisce Graph. */
export type Campi = Record<string, unknown>;

export interface Riga {
	id: string;
	campi: Campi;
}

interface ElementoGraph {
	id: string;
	fields: Campi;
}

let idSito: string | null = null;

/** Id Graph del sito (es. "host,guid,guid"), risolto una volta dal nome in SHAREPOINT_SITO. */
export async function sito(): Promise<string> {
	if (idSito) return idSito;
	if (!SHAREPOINT_SITO) {
		throw new ErroreConfigurazione('Variabile SHAREPOINT_SITO non impostata.');
	}
	const dati = await graph<{ id: string }>('GET', `/sites/${SHAREPOINT_SITO}?$select=id`);
	idSito = dati.id;
	return idSito;
}

/** Dimentica il sito risolto (nei test). */
export function azzeraSito(): void {
	idSito = null;
}

/** Testo per un filtro OData: apici raddoppiati. */
export function apici(testo: string): string {
	return `'${testo.replace(/'/g, "''")}'`;
}

export interface OpzioniLettura {
	/** Filtro OData sui campi, es. `fields/Stato eq 'Aperto'`. */
	filtro?: string;
	/** Colonne da leggere (predefinito: tutte). */
	colonne?: readonly string[];
	/** Ordinamento, es. `fields/DataInizio asc`. */
	ordina?: string;
	/** Numero massimo di righe (predefinito: tutte, a pagine). */
	massimo?: number;
}

/**
 * Intestazione richiesta da Graph per filtrare e ordinare su colonne non indicizzate:
 * gli elenchi restano piccoli (poche centinaia di righe), quindi è sicuro.
 */
const PREFER_NON_INDICIZZATE = { prefer: 'HonorNonIndexedQueriesWarningMayFailRandomly' };

function percorsoElementi(idSito: string, elenco: string): string {
	return `/sites/${idSito}/lists/${encodeURIComponent(elenco)}/items`;
}

function daElemento(elemento: ElementoGraph): Riga {
	return { id: elemento.id, campi: elemento.fields };
}

/** Righe di un elenco. */
export async function righe(elenco: string, opzioni: OpzioniLettura = {}): Promise<Riga[]> {
	const parametri = new URLSearchParams();
	parametri.set(
		'$expand',
		opzioni.colonne ? `fields($select=${opzioni.colonne.join(',')})` : 'fields'
	);
	if (opzioni.filtro) parametri.set('$filter', opzioni.filtro);
	if (opzioni.ordina) parametri.set('$orderby', opzioni.ordina);
	if (opzioni.massimo) parametri.set('$top', String(opzioni.massimo));
	const percorso = `${percorsoElementi(await sito(), elenco)}?${parametri.toString()}`;
	const elementi = await graphTutti<ElementoGraph>(percorso, {
		intestazioni: PREFER_NON_INDICIZZATE
	});
	const risultato = elementi.map(daElemento);
	return opzioni.massimo ? risultato.slice(0, opzioni.massimo) : risultato;
}

/** Una riga per id, oppure null se non esiste. */
export async function riga(elenco: string, id: string): Promise<Riga | null> {
	try {
		const elemento = await graph<ElementoGraph>(
			'GET',
			`${percorsoElementi(await sito(), elenco)}/${encodeURIComponent(id)}?$expand=fields`
		);
		return daElemento(elemento);
	} catch (errore) {
		if (errore instanceof Error && 'stato' in errore && errore.stato === 404) return null;
		throw errore;
	}
}

/** Crea una riga e la restituisce con il suo id. */
export async function creaRiga(elenco: string, campi: Campi): Promise<Riga> {
	const elemento = await graph<ElementoGraph>('POST', percorsoElementi(await sito(), elenco), {
		corpo: { fields: campi }
	});
	return daElemento(elemento);
}

/** Aggiorna alcuni campi di una riga. */
export async function aggiornaRiga(elenco: string, id: string, campi: Campi): Promise<void> {
	await graph(
		'PATCH',
		`${percorsoElementi(await sito(), elenco)}/${encodeURIComponent(id)}/fields`,
		{
			corpo: campi
		}
	);
}

/**
 * Cancella una riga. Graph la sposta nel cestino del sito con tutto il contenuto: per le
 * iscrizioni si usa `cancellaIscrizione`, che prima svuota i dati personali.
 */
export async function cancellaRiga(elenco: string, id: string): Promise<void> {
	await graph('DELETE', `${percorsoElementi(await sito(), elenco)}/${encodeURIComponent(id)}`);
}

export interface Colonna {
	/** Nome interno. */
	nome: string;
	/** Per le colonne a scelta: i valori ammessi. */
	scelte?: string[];
}

/** Colonne di un elenco, con i valori ammessi di quelle a scelta. */
export async function colonne(elenco: string): Promise<Colonna[]> {
	const dati = await graphTutti<{ name: string; choice?: { choices?: string[] } }>(
		`/sites/${await sito()}/lists/${encodeURIComponent(elenco)}/columns?$select=name,choice`
	);
	return dati.map((colonna) =>
		colonna.choice
			? { nome: colonna.name, scelte: colonna.choice.choices ?? [] }
			: { nome: colonna.name }
	);
}
