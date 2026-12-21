import { conElenchi } from '#lib/server/errori.ts';
import { evento } from '#lib/server/eventi/eventi.ts';
import { iscrizioniEvento } from '#lib/server/iscrizioni/iscrizioni.ts';
import { contatori, vociRegistro } from '#lib/server/iscrizioni/registro.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import type { PageServerLoad } from './$types';

/** Registro delle iscrizioni di un evento (F3.1). Il ruolo lo controlla il layout. */
export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const iscrizioni = await conElenchi(() => iscrizioniEvento(trovato.id), 'leggere le iscrizioni');
	return {
		evento: { id: trovato.id, nome: trovato.nome, postiMax: trovato.postiMax },
		contatori: contatori(iscrizioni),
		voci: vociRegistro(trovato, iscrizioni)
	};
};
