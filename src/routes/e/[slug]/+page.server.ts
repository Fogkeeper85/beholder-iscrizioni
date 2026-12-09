import { conElenchi } from '#lib/server/errori.ts';
import { eventoPerSlug } from '#lib/server/eventi/eventi.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Pagina pubblica dell'evento (F2.2 aggiunge il modulo di iscrizione). */
export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => eventoPerSlug(params.slug), "leggere l'evento");
	if (!trovato || trovato.stato === 'Bozza' || trovato.stato === 'Archiviato') {
		error(404, 'Evento non trovato.');
	}
	const adesso = new Date();
	const aperto =
		trovato.stato === 'Aperto' &&
		trovato.aperturaIscrizioni <= adesso &&
		adesso < trovato.chiusuraIscrizioni;
	return { evento: trovato, aperto };
};
