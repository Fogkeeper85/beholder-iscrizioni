import { conElenchi } from '#lib/server/errori.ts';
import { evento, type Evento } from '#lib/server/eventi/eventi.ts';
import { iscrizioniEvento } from '#lib/server/iscrizioni/iscrizioni.ts';
import { etaAllEvento } from '#lib/server/iscrizioni/registro.ts';
import {
	assegnaAutomaticamente,
	aggiornaTavolo,
	cancellaTavolo,
	creaTavolo,
	partecipanti,
	sposta,
	tavoliEvento,
	togliTutti,
	validaTavolo,
	valoriDa
} from '#lib/server/tavoli/tavoli.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** Tavoli di un evento (F4.1-F4.3). Il ruolo lo controlla il layout. */
export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const [tavoli, iscrizioni] = await conElenchi(
		() => Promise.all([tavoliEvento(trovato.id), iscrizioniEvento(trovato.id)]),
		'leggere tavoli e iscrizioni'
	);
	const chi = partecipanti(iscrizioni)
		.map((i) => ({
			id: i.id,
			nome: `${i.nomePartecipante} ${i.cognomePartecipante}`.trim() || '(senza nome)',
			eta: etaAllEvento(i, trovato),
			tavoloId: i.tavoloId,
			nascita: i.dataNascita ?? ''
		}))
		// Dal più giovane, come la proposta automatica
		.sort((a, b) => b.nascita.localeCompare(a.nascita));
	const ids = new Set(tavoli.map((t) => t.id));
	return {
		evento: { id: trovato.id, nome: trovato.nome },
		tavoli: tavoli.map((t) => ({ ...t, seduti: chi.filter((p) => p.tavoloId === t.id) })),
		senzaTavolo: chi.filter((p) => !p.tavoloId || !ids.has(p.tavoloId)),
		totale: chi.length
	};
};

/** Evento e operatore per un'azione; il ruolo si ricontrolla qui (le azioni non passano dal layout). */
async function contesto(
	params: { id: string },
	locals: App.Locals
): Promise<{ trovato: Evento; operatore: string }> {
	if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	return { trovato, operatore: locals.organizzatore.nome };
}

function campo(dati: FormData, nome: string): string {
	const valore = dati.get(nome);
	return typeof valore === 'string' ? valore.trim() : '';
}

const MESSAGGI_SPOSTA = {
	'non trovata': 'Iscrizione non trovata: ricarica la pagina.',
	'tavolo non trovato': 'Tavolo non trovato: ricarica la pagina.',
	'tavolo pieno': 'Quel tavolo è pieno: aumenta i posti o scegline un altro.',
	'senza posto': 'Questa iscrizione non ha più il posto: ricarica la pagina.'
} as const;

export const actions: Actions = {
	crea: async ({ params, locals, request }) => {
		const { trovato } = await contesto(params, locals);
		const valori = valoriDa(await request.formData());
		const esito = validaTavolo(valori);
		if (!esito.ok) return fail(400, { nuovo: { valori, errori: esito.errori } });
		await conElenchi(() => creaTavolo(trovato, esito.dati), 'creare il tavolo');
		return { messaggio: `Tavolo "${esito.dati.nome}" creato.` };
	},
	modifica: async ({ params, locals, request }) => {
		const { trovato } = await contesto(params, locals);
		const dati = await request.formData();
		const id = campo(dati, 'id');
		const valori = valoriDa(dati);
		const esito = validaTavolo(valori);
		if (!esito.ok) return fail(400, { modifica: { id, valori, errori: esito.errori } });
		const fatto = await conElenchi(
			() => aggiornaTavolo(trovato, id, esito.dati),
			'salvare il tavolo'
		);
		if (!fatto)
			return fail(404, { messaggio: 'Tavolo non trovato: ricarica la pagina.', errore: true });
		return { messaggio: `Tavolo "${esito.dati.nome}" salvato.` };
	},
	cancella: async ({ params, locals, request }) => {
		const { trovato } = await contesto(params, locals);
		const id = campo(await request.formData(), 'id');
		const fatto = await conElenchi(() => cancellaTavolo(trovato, id), 'cancellare il tavolo');
		if (!fatto)
			return fail(404, { messaggio: 'Tavolo non trovato: ricarica la pagina.', errore: true });
		return { messaggio: 'Tavolo cancellato: chi ci era seduto ora è senza tavolo.' };
	},
	assegna: async ({ params, locals }) => {
		const { trovato, operatore } = await contesto(params, locals);
		const { assegnati, senzaPosto } = await conElenchi(
			() => assegnaAutomaticamente(trovato, operatore),
			'assegnare i tavoli'
		);
		return {
			messaggio:
				(assegnati === 0 ? 'Nessuno da assegnare.' : `Assegnati ${assegnati}.`) +
				(senzaPosto === 1
					? ' 1 resta senza tavolo: nessun tavolo della sua età ha posti liberi.'
					: senzaPosto > 1
						? ` ${senzaPosto} restano senza tavolo: nessun tavolo della loro età ha posti liberi.`
						: '')
		};
	},
	togliTutti: async ({ params, locals, request }) => {
		const { trovato, operatore } = await contesto(params, locals);
		if (campo(await request.formData(), 'sicuro') !== 'si') {
			return fail(400, {
				messaggio: 'Per togliere tutti dai tavoli spunta la casella.',
				errore: true
			});
		}
		const tolti = await conElenchi(() => togliTutti(trovato, operatore), 'togliere i tavoli');
		return { messaggio: `Tolti dai tavoli: ${tolti}.` };
	},
	sposta: async ({ params, locals, request }) => {
		const { trovato, operatore } = await contesto(params, locals);
		const dati = await request.formData();
		const iscrizione = campo(dati, 'iscrizione');
		const tavolo = campo(dati, 'tavolo');
		const esito = await conElenchi(
			() => sposta(trovato, iscrizione, tavolo || null, operatore),
			'spostare il partecipante'
		);
		if (esito !== 'fatto') return fail(409, { messaggio: MESSAGGI_SPOSTA[esito], errore: true });
		return { messaggio: tavolo ? 'Spostato.' : 'Tolto dal tavolo.' };
	}
};
