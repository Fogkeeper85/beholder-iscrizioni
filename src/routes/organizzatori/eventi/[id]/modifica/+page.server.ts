import { conElenchi } from '#lib/server/errori.ts';
import {
	aggiornaEvento,
	aModulo,
	evento,
	leggiModulo,
	slugOccupato,
	validaModulo
} from '#lib/server/eventi/eventi.ts';
import { promuoviDallaListaDAttesa } from '#lib/server/iscrizioni/conferma.ts';
import { iscrizioniEvento } from '#lib/server/iscrizioni/iscrizioni.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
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
		const prima = await conElenchi(() => evento(params.id), "leggere l'evento");
		if (!prima) aEventiOrganizzatori('evento');
		// Lo slug è nella categoria delle email inviate (pulizia a 30 giorni) e nei link già diffusi
		if (esito.dati.slug !== prima.slug) {
			const iscrizioni = await conElenchi(
				() => iscrizioniEvento(prima.id),
				'contare le iscrizioni'
			);
			if (iscrizioni.length > 0) {
				return fail(400, {
					valori,
					errori: {
						slug: "L'indirizzo non si può più cambiare: ci sono già iscrizioni e i link sono stati diffusi."
					}
				});
			}
		}
		await conElenchi(() => aggiornaEvento(params.id, esito.dati), "salvare l'evento");
		// Più posti: la lista d'attesa risale da sola (§ 6.2, punto 3)
		if (esito.dati.postiMax > prima.postiMax) {
			await conElenchi(
				() => promuoviDallaListaDAttesa({ ...prima, ...esito.dati }),
				"aggiornare la lista d'attesa"
			);
		}
		redirect(303, `/organizzatori/eventi/${params.id}`);
	}
};
