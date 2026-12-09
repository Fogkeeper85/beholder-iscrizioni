import { tenantConfigurato } from '#lib/server/configurazione.ts';
import { eventiAperti } from '#lib/server/eventi/eventi.ts';
import type { PageServerLoad } from './$types';

/**
 * Pagina pubblica: gli eventi con le iscrizioni aperte. Se gli elenchi non rispondono si
 * mostra un avviso invece di un errore: la pagina è per le famiglie.
 */
export const load: PageServerLoad = async () => {
	if (!tenantConfigurato()) return { eventi: [], avviso: true };
	try {
		return { eventi: await eventiAperti(), avviso: false };
	} catch (errore) {
		console.log(`[pubblico] Eventi aperti non leggibili: ${String(errore)}`);
		return { eventi: [], avviso: true };
	}
};
