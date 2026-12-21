import { aEventiOrganizzatori, aPaginaIniziale } from '#lib/server/rimandi.ts';
import type { PageServerLoad } from './$types';

/**
 * Ogni indirizzo che non corrisponde a nessuna pagina (link vecchio, scritto male, tagliato)
 * arriva qui invece che a un errore 404: l'area degli organizzatori torna all'elenco degli
 * eventi, tutto il resto alla pagina iniziale, con un avviso (vedi `#lib/rimandi.ts`).
 * I file dell'app (`/_app/…`) non passano di qui: SvelteKit risponde prima.
 */
export const load: PageServerLoad = ({ params }) => {
	const primo = params.percorso.split('/')[0];
	if (primo === 'organizzatori' || primo === 'amministrazione') aEventiOrganizzatori('pagina');
	aPaginaIniziale('pagina');
};
