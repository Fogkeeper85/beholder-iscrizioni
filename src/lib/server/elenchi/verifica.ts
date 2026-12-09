/**
 * Verifica all'avvio che gli elenchi SharePoint abbiano tutte le colonne che l'app usa
 * (§ 4.2). L'esito resta in memoria per la pagina di stato (F3.5) e si può ripetere a mano.
 */
import { ErroreGraph } from '../graph/client';
import { ErroreConfigurazione } from '../graph/token';
import { colonne } from './elenchi';
import { COLONNE_ATTESE } from './colonne';

export interface EsitoVerifica {
	/** Quando è stata fatta. */
	quando: Date;
	/** Elenco → colonne mancanti (solo gli elenchi con problemi). */
	mancanti: Record<string, string[]>;
	/** Elenchi non raggiungibili, con il motivo (senza dati personali). */
	errori: Record<string, string>;
	/** Vero se tutto è a posto. */
	ok: boolean;
}

let ultimoEsito: EsitoVerifica | null = null;

function descriviErrore(errore: unknown): string {
	if (errore instanceof ErroreGraph) return `${errore.stato} ${errore.codice}`;
	if (errore instanceof ErroreConfigurazione) return errore.message;
	return errore instanceof Error ? errore.message : String(errore);
}

/** Confronta le colonne attese con quelle presenti. */
export async function verificaColonne(): Promise<EsitoVerifica> {
	const esito: EsitoVerifica = { quando: new Date(), mancanti: {}, errori: {}, ok: true };
	for (const [elenco, attese] of Object.entries(COLONNE_ATTESE)) {
		try {
			const presenti = new Set(await colonne(elenco));
			const mancanti = attese.filter((nome) => !presenti.has(nome));
			if (mancanti.length > 0) {
				esito.mancanti[elenco] = mancanti;
				esito.ok = false;
			}
		} catch (errore) {
			esito.errori[elenco] = descriviErrore(errore);
			esito.ok = false;
		}
	}
	ultimoEsito = esito;
	return esito;
}

/** L'esito dell'ultima verifica, per la pagina di stato. */
export function ultimaVerifica(): EsitoVerifica | null {
	return ultimoEsito;
}

/** Righe di log per un esito, senza dati personali. */
export function descriviVerifica(esito: EsitoVerifica): string[] {
	const righe: string[] = [];
	for (const [elenco, mancanti] of Object.entries(esito.mancanti)) {
		righe.push(`[elenchi] In "${elenco}" mancano le colonne: ${mancanti.join(', ')}.`);
	}
	for (const [elenco, errore] of Object.entries(esito.errori)) {
		righe.push(`[elenchi] Elenco "${elenco}" non raggiungibile: ${errore}.`);
	}
	if (esito.ok) righe.push('[elenchi] Colonne degli elenchi SharePoint verificate: tutto a posto.');
	return righe;
}
