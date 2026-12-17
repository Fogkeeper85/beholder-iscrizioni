import { VERSIONE_APP } from '$app/env/private';
import { configurazioneMancante } from '#lib/server/configurazione.ts';
import { ultimaVerifica, verificaColonne } from '#lib/server/elenchi/verifica.ts';
import { quandoScade, statoSegretoConfigurato } from '#lib/server/segreto.ts';
import { SOGLIE } from '#lib/server/configurazione.ts';
import {
	attesaFinoAlGiro,
	eseguiGiro,
	ultimoGiro
} from '#lib/server/pianificatore/pianificatore.ts';
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const segreto = statoSegretoConfigurato();
	return {
		versione: VERSIONE_APP,
		mancanti: configurazioneMancante(),
		segreto: { ...segreto, quando: quandoScade(segreto), soglia: SOGLIE.avvisoSegretoGiorni },
		verifica: ultimaVerifica(),
		giro: ultimoGiro(),
		prossimoGiro: new Date(Date.now() + attesaFinoAlGiro())
	};
};

export const actions: Actions = {
	/** Ripete la verifica delle colonne senza riavviare l'app. */
	verifica: async ({ locals }) => {
		if (locals.organizzatore?.ruolo !== 'Amministratore') error(403);
		await verificaColonne();
		return { verificata: true };
	},

	/** Esegue subito un giro del pianificatore (utile nel collaudo, § 10 F2.9). */
	giro: async ({ locals }) => {
		if (locals.organizzatore?.ruolo !== 'Amministratore') error(403);
		await eseguiGiro();
		return { giroFatto: true };
	}
};
