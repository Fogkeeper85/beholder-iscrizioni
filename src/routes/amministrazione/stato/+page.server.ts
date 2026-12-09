import { VERSIONE_APP } from '$app/env/private';
import { configurazioneMancante } from '#lib/server/configurazione.ts';
import { ultimaVerifica, verificaColonne } from '#lib/server/elenchi/verifica.ts';
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return {
		versione: VERSIONE_APP,
		mancanti: configurazioneMancante(),
		verifica: ultimaVerifica()
	};
};

export const actions: Actions = {
	/** Ripete la verifica delle colonne senza riavviare l'app. */
	verifica: async ({ locals }) => {
		if (locals.organizzatore?.ruolo !== 'Amministratore') error(403);
		await verificaColonne();
		return { verificata: true };
	}
};
