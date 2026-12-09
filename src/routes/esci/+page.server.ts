import { chiudiSessione } from '#lib/server/accesso/sessione.ts';
import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** L'uscita è un'azione POST (dal pulsante "Esci"): un link non deve bastare a far uscire. */
export const load: PageServerLoad = () => {
	redirect(303, '/');
};

export const actions: Actions = {
	default: ({ cookies }) => {
		chiudiSessione(cookies);
		redirect(303, '/');
	}
};
