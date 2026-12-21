import { conElenchi } from '#lib/server/errori.ts';
import { cambiaStato, evento, PASSAGGI } from '#lib/server/eventi/eventi.ts';
import { STATI_EVENTO, type StatoEvento } from '#lib/server/elenchi/colonne.ts';
import { archiviaEvento } from '#lib/server/iscrizioni/archiviazione.ts';
import { iscrizioniEvento } from '#lib/server/iscrizioni/iscrizioni.ts';
import { contatori } from '#lib/server/iscrizioni/registro.ts';
import { linkEvento } from '#lib/server/qr.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const iscrizioni = await conElenchi(() => iscrizioniEvento(trovato.id), 'leggere le iscrizioni');
	return {
		evento: trovato,
		passaggi: PASSAGGI[trovato.stato],
		link: linkEvento(trovato.slug, url.origin),
		contatori: contatori(iscrizioni)
	};
};

/** Lo stato richiesto dal modulo, se è uno di quelli ammessi. */
function statoRichiesto(form: FormData): StatoEvento | null {
	const valore = form.get('nuovo');
	if (typeof valore !== 'string') return null;
	return STATI_EVENTO.find((stato) => stato === valore) ?? null;
}

export const actions: Actions = {
	/**
	 * Cambio di stato (apri, chiudi, concludi, archivia). Archiviare è dell'amministratore e
	 * cancella subito iscrizioni ed email dell'evento (F3.4), quindi chiede la conferma.
	 */
	stato: async ({ params, request, locals }) => {
		if (!locals.organizzatore) error(403);
		const dati = await request.formData();
		const nuovo = statoRichiesto(dati);
		if (!nuovo) return fail(400, { messaggio: 'Stato non valido.' });
		if (nuovo === 'Archiviato' && locals.organizzatore.ruolo !== 'Amministratore') {
			return fail(403, { messaggio: "Solo l'amministratore può archiviare un evento." });
		}
		const attuale = await conElenchi(() => evento(params.id), "leggere l'evento");
		if (!attuale) aEventiOrganizzatori('evento');
		if (!PASSAGGI[attuale.stato].includes(nuovo)) {
			return fail(400, { messaggio: `Da "${attuale.stato}" non si può passare a "${nuovo}".` });
		}
		if (nuovo === 'Archiviato') {
			if (dati.get('sicuro') !== 'si') {
				return fail(400, {
					messaggio: 'Per archiviare spunta la casella: i dati si cancellano per sempre.'
				});
			}
			const { righe, email } = await conElenchi(
				() => archiviaEvento(attuale),
				"archiviare l'evento"
			);
			return {
				messaggio: `Evento archiviato: cancellate ${righe} iscrizioni e ${email} email.`,
				ok: true
			};
		}
		await conElenchi(() => cambiaStato(attuale, nuovo), "cambiare lo stato dell'evento");
		return { messaggio: `Evento ora in stato "${nuovo}".`, ok: true };
	}
};
