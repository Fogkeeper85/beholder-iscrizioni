import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

/**
 * Area degli organizzatori: serve una sessione (hooks.server.ts manda già alla pagina di
 * accesso chi non ce l'ha; qui si ricontrolla, come in ogni azione delle pagine, § 7).
 */
export const load: LayoutServerLoad = ({ locals }) => {
	if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
	return { organizzatore: locals.organizzatore };
};
