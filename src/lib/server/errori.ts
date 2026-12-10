/**
 * Errori verso le pagine: le chiamate a SharePoint possono fallire (rete, token, colonne
 * mancanti); invece di una pagina bianca si mostra un messaggio in italiano, e il dettaglio
 * tecnico (senza dati personali) finisce nel log.
 */
import { error } from '@sveltejs/kit';
import { avvisa } from './avvisi';
import { ErroreGraph } from './graph/client';
import { ErroreConfigurazione } from './graph/token';

/** Esegue `operazione`; se fallisce per SharePoint/Graph, risponde 503 con un messaggio chiaro. */
export async function conElenchi<T>(operazione: () => Promise<T>, cosa: string): Promise<T> {
	try {
		return await operazione();
	} catch (errore) {
		if (errore instanceof ErroreGraph || errore instanceof ErroreConfigurazione) {
			await avvisa('elenchi', `Non riuscito: ${cosa} (${errore.message}).`);
			error(503, `Non riesco a ${cosa}: gli elenchi SharePoint non rispondono. Riprova tra poco.`);
		}
		throw errore;
	}
}
