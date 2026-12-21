import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import type { LayoutServerLoad } from './$types';

/**
 * Area di amministrazione: solo il ruolo Amministratore (§ 7). Un organizzatore che ci arriva
 * (per esempio con "indietro") torna all'elenco degli eventi con un avviso, non a un errore.
 */
export const load: LayoutServerLoad = ({ locals }) => {
	if (locals.organizzatore?.ruolo !== 'Amministratore') aEventiOrganizzatori('riservata');
	return { organizzatore: locals.organizzatore };
};
