import { conElenchi } from '#lib/server/errori.ts';
import {
	creaEvento,
	leggiModulo,
	slugOccupato,
	validaModulo,
	type ModuloEvento
} from '#lib/server/eventi/eventi.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

const VUOTO: ModuloEvento = {
	nome: '',
	slug: '',
	dataInizio: '',
	dataFine: '',
	luogo: '',
	descrizione: '',
	cosaPortare: '',
	telefonoReferente: '',
	postiMax: '15',
	etaMinima: '8',
	etaMassima: '',
	adultiAmmessi: true,
	aperturaIscrizioni: '',
	chiusuraIscrizioni: '',
	note: ''
};

export const load: PageServerLoad = () => {
	return { valori: VUOTO, errori: {} };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.organizzatore) error(403);
		const valori = leggiModulo(await request.formData());
		const esito = validaModulo(valori);
		if (esito.errori) return fail(400, { valori, errori: esito.errori });
		if (await conElenchi(() => slugOccupato(esito.dati.slug), 'controllare gli eventi')) {
			return fail(400, {
				valori,
				errori: { slug: 'Questo indirizzo è già usato da un altro evento.' }
			});
		}
		const organizzatore = locals.organizzatore.nome;
		const creato = await conElenchi(
			() => creaEvento(esito.dati, organizzatore),
			"salvare l'evento"
		);
		redirect(303, `/organizzatori/eventi/${creato.id}`);
	}
};
