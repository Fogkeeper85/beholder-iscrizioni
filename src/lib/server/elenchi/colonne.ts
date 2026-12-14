/**
 * Colonne degli elenchi SharePoint che l'app usa (§ 4.2 delle istruzioni), con i nomi interni
 * esatti. All'avvio `verifica.ts` controlla che esistano tutte; se una manca, l'app lo scrive
 * nel log e nella pagina di stato invece di fallire alla prima scrittura.
 *
 * Le colonne del modulo di iscrizione (dati del partecipante e del genitore) stanno invece in
 * `src/lib/modulo/campi.ts` (F2.1), che indica per ciascuna la colonna di destinazione:
 * qui si elencano solo quelle usate dall'app stessa.
 *
 * Questo file non importa nulla di SvelteKit: lo usa anche il finto servizio Graph dei test.
 */

/** Nomi degli elenchi SharePoint. */
export const ELENCHI = {
	eventi: 'Eventi',
	iscrizioni: 'Iscrizioni',
	tavoli: 'Tavoli'
} as const;

export const COLONNE_EVENTI = [
	'Title',
	'Slug',
	'DataInizio',
	'DataFine',
	'Luogo',
	'Descrizione',
	'CosaPortare',
	'TelefonoReferente',
	'PostiMax',
	'EtaMinima',
	'EtaMassima',
	'AdultiAmmessi',
	'AperturaIscrizioni',
	'ChiusuraIscrizioni',
	'Stato',
	'Organizzatore',
	'Note'
] as const;

export const COLONNE_ISCRIZIONI = [
	'Title',
	'Evento',
	'Stato',
	'Percorso',
	'NomePartecipante',
	'CognomePartecipante',
	'DataNascita',
	'Esperienza',
	'EmailRagazzo',
	'NomeGenitore',
	'CognomeGenitore',
	'EmailGenitore',
	'CellGenitore',
	'Cellulare',
	'FotoVideo',
	'FineEvento',
	'Delegato',
	'Autorizzato',
	'DataIscrizione',
	'DataInvioEmail',
	'DataPromemoria',
	'DataConferma',
	'NomeConfermante',
	'Tavolo',
	'Presente',
	'OperatoreModifica',
	'Note'
] as const;

/**
 * Colonne di "Iscrizioni" con dati personali. Le righe cancellate via Graph finiscono nel
 * cestino del sito con tutto il contenuto (verificato sul tenant il 14/12/2026), e Graph non
 * permette di svuotare il cestino: per questo l'app svuota queste colonne prima di cancellare
 * la riga, e nel cestino resta solo codice, evento, stato e date. Serve anche la cronologia
 * delle versioni disattivata sull'elenco, altrimenti le versioni precedenti conservano i dati.
 * Un test controlla che ci siano tutte le colonne del modulo (`campi.ts`).
 */
export const COLONNE_DATI_PERSONALI = [
	'NomePartecipante',
	'CognomePartecipante',
	'DataNascita',
	'Esperienza',
	'EmailRagazzo',
	'NomeGenitore',
	'CognomeGenitore',
	'EmailGenitore',
	'CellGenitore',
	'Cellulare',
	'FotoVideo',
	'FineEvento',
	'Delegato',
	'NomeConfermante',
	'Note'
] as const;

export const COLONNE_TAVOLI = [
	'Title',
	'Evento',
	'Master',
	'Posti',
	'EtaMinima',
	'EtaMassima',
	'Note'
] as const;

/** Elenco → colonne attese. */
export const COLONNE_ATTESE: Record<string, readonly string[]> = {
	[ELENCHI.eventi]: COLONNE_EVENTI,
	[ELENCHI.iscrizioni]: COLONNE_ISCRIZIONI,
	[ELENCHI.tavoli]: COLONNE_TAVOLI
};

/** Valori ammessi delle colonne a scelta. */
export const STATI_EVENTO = ['Bozza', 'Aperto', 'Chiuso', 'Concluso', 'Archiviato'] as const;
export type StatoEvento = (typeof STATI_EVENTO)[number];

export const STATI_ISCRIZIONE = [
	'In attesa di conferma',
	'Confermata',
	"Lista d'attesa",
	'Da verificare',
	'Scaduta',
	'Annullata'
] as const;
export type StatoIscrizione = (typeof STATI_ISCRIZIONE)[number];

// I valori della colonna "Percorso" stanno in `PERCORSO_IN_SHAREPOINT` (src/lib/modulo/campi.ts).
