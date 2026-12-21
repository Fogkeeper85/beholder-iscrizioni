import { conElenchi } from '#lib/server/errori.ts';
import { evento } from '#lib/server/eventi/eventi.ts';
import { iscrizioniEvento } from '#lib/server/iscrizioni/iscrizioni.ts';
import { segnaPresenza, vociPresenze } from '#lib/server/iscrizioni/presenze.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** Presenze il giorno dell'evento (F3.3). Il ruolo lo controlla il layout. */
export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const iscrizioni = await conElenchi(() => iscrizioniEvento(trovato.id), 'leggere le iscrizioni');
	return {
		evento: { id: trovato.id, nome: trovato.nome },
		voci: vociPresenze(trovato, iscrizioni)
	};
};

export const actions: Actions = {
	/** Segna o toglie la presenza; il ruolo si ricontrolla qui (le azioni non passano dal layout). */
	presenza: async ({ params, locals, request }) => {
		if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
		const dati = await request.formData();
		const id = dati.get('id');
		const valore = dati.get('presente');
		if (typeof id !== 'string' || (valore !== 'si' && valore !== 'no')) {
			return fail(400, { messaggio: 'Richiesta non valida.' });
		}
		const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
		if (!trovato) aEventiOrganizzatori('evento');
		const operatore = locals.organizzatore.nome;
		const esito = await conElenchi(
			() => segnaPresenza(trovato, id, valore === 'si', operatore),
			'segnare la presenza'
		);
		if (esito === 'non trovata') return fail(404, { messaggio: 'Iscrizione non trovata.' });
		if (esito === 'senza posto') {
			return fail(409, {
				messaggio: 'Questa iscrizione non ha più il posto: ricarica la pagina.'
			});
		}
		return { fatto: true };
	}
};
