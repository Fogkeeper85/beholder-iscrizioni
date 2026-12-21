import { resolve } from '$app/paths';
import { redirect } from '@sveltejs/kit';
import type { AvvisoOrganizzatori, AvvisoPubblico } from '#lib/rimandi.ts';

/**
 * Rimandi al posto delle pagine di errore 404 (vedi `#lib/rimandi.ts`). Il rimando 303 prende il
 * posto della pagina che non c'è anche nella cronologia del browser (con "indietro" SvelteKit
 * sostituisce la voce): un altro "indietro" porta alla pagina precedente, non di nuovo qui.
 */

/** Alla pagina iniziale, con l'avviso per le famiglie. */
export function aPaginaIniziale(avviso: AvvisoPubblico): never {
	redirect(303, `${resolve('/')}?avviso=${avviso}`);
}

/** All'elenco degli eventi degli organizzatori, con l'avviso. */
export function aEventiOrganizzatori(avviso: AvvisoOrganizzatori): never {
	redirect(303, `${resolve('/organizzatori')}?avviso=${avviso}`);
}

/** Al registro dell'evento, quando l'iscrizione cercata non c'è più. */
export function aRegistro(eventoId: string): never {
	redirect(
		303,
		`${resolve('/organizzatori/eventi/[id]/iscrizioni', { id: eventoId })}?avviso=iscrizione`
	);
}
