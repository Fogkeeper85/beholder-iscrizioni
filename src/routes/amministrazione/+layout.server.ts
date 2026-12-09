import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

/** Area di amministrazione: solo il ruolo Amministratore (§ 7). */
export const load: LayoutServerLoad = ({ locals }) => {
	if (locals.organizzatore?.ruolo !== 'Amministratore') {
		error(403, "Pagina riservata all'amministratore.");
	}
	return { organizzatore: locals.organizzatore };
};
