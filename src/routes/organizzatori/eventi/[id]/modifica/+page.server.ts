import { conElenchi } from '#lib/server/errori.ts';
import {
	aggiornaEvento,
	aModulo,
	evento,
	leggiModulo,
	slugOccupato,
	validaModulo
} from '#lib/server/eventi/eventi.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) error(404, 'Evento non trovato.');
	return { nome: trovato.nome, valori: aModulo(trovato), errori: {} };
};

export const actions: Actions = {
	default: async ({ params, request, locals }) => {
		if (!locals.organizzatore) error(403);
		const valori = leggiModulo(await request.formData());
		const esito = validaModulo(valori);
		if (esito.errori) return fail(400, { valori, errori: esito.errori });
		if (
			await conElenchi(() => slugOccupato(esito.dati.slug, params.id), 'controllare gli eventi')
		) {
			return fail(400, {
				valori,
				errori: { slug: 'Questo indirizzo è già usato da un altro evento.' }
			});
		}
		await conElenchi(() => aggiornaEvento(params.id, esito.dati), "salvare l'evento");
		redirect(303, `/organizzatori/eventi/${params.id}`);
	}
};
