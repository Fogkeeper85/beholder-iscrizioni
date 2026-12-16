import { formatData, formatDataOra } from '#lib/format.ts';
import { schedaDi } from '#lib/modulo/campi.ts';
import { conElenchi } from '#lib/server/errori.ts';
import { evento } from '#lib/server/eventi/eventi.ts';
import { cancellaDatiIscrizione } from '#lib/server/iscrizioni/archiviazione.ts';
import { iscrizioniEvento, occupaPosto } from '#lib/server/iscrizioni/iscrizioni.ts';
import {
	azioniPer,
	eseguiAzione,
	etaAllEvento,
	MAX_NOME_ANNULLA,
	MAX_NOTE,
	PERCORSO_IN_PAROLE,
	posizioniInAttesa,
	salvaNote,
	type Azione
} from '#lib/server/iscrizioni/registro.ts';
import { resolve } from '$app/paths';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore.trim() : '';
}

/** Le colonne già mostrate nel titolo e nelle date: non si ripetono nella scheda. */
const GIA_MOSTRATE = new Set(['NomePartecipante', 'CognomePartecipante', 'NomeConfermante']);

/** Dettaglio di un'iscrizione (F3.1) con le azioni (F3.2). Il ruolo lo controlla il layout. */
export const load: PageServerLoad = async ({ params, locals }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) error(404, 'Evento non trovato.');
	const iscrizioni = await conElenchi(() => iscrizioniEvento(trovato.id), 'leggere le iscrizioni');
	const i = iscrizioni.find((x) => x.id === params.iscrizione);
	if (!i) error(404, 'Iscrizione non trovata.');
	return {
		evento: { id: trovato.id, nome: trovato.nome },
		iscrizione: {
			id: i.id,
			codice: i.codice,
			nome: `${i.nomePartecipante} ${i.cognomePartecipante}`.trim() || '(senza nome)',
			stato: i.stato,
			posizione: posizioniInAttesa(iscrizioni).get(i.id) ?? null,
			percorso: i.percorso ? PERCORSO_IN_PAROLE[i.percorso] : '',
			nascita: i.dataNascita
				? `${formatData(new Date(`${i.dataNascita}T12:00:00Z`))} (${etaAllEvento(i, trovato)} anni il giorno dell'evento)`
				: '',
			iscritta: i.dataIscrizione ? formatDataOra(i.dataIscrizione) : '',
			promemoria: i.dataPromemoria ? formatDataOra(i.dataPromemoria) : '',
			confermata: i.dataConferma ? formatDataOra(i.dataConferma) : '',
			confermante: testo(i.campi.NomeConfermante),
			operatore: testo(i.campi.OperatoreModifica),
			note: testo(i.campi.Note)
		},
		scheda: i.percorso
			? schedaDi(i.percorso, i.campi).filter((v) => !GIA_MOSTRATE.has(v.colonna))
			: [],
		azioni: azioniPer(i.stato),
		/** Cancellazione anticipata (F3.4): solo l'amministratore, solo senza posto. */
		cancellazione:
			locals.organizzatore?.ruolo !== 'Amministratore'
				? null
				: occupaPosto(i)
					? ('prima annulla' as const)
					: ('possibile' as const),
		maxNote: MAX_NOTE,
		maxNome: MAX_NOME_ANNULLA
	};
};

const MESSAGGI: Record<Azione, string> = {
	annulla: 'Iscrizione annullata.',
	daVerificare: 'Iscrizione segnata da verificare.',
	verificata: 'Verifica fatta: iscrizione rimessa com’era.'
};

/** Esegue un'azione sullo stato; il ruolo si ricontrolla qui, perché le azioni non passano dal layout. */
async function azione(
	{ params, locals }: { params: { id: string; iscrizione: string }; locals: App.Locals },
	tipo: Azione,
	annullataDa = ''
) {
	if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) error(404, 'Evento non trovato.');
	const operatore = locals.organizzatore.nome;
	const esito = await conElenchi(
		() => eseguiAzione(trovato, params.iscrizione, tipo, operatore, { annullataDa }),
		"aggiornare l'iscrizione"
	);
	if (esito.esito === 'non trovata') error(404, 'Iscrizione non trovata.');
	if (esito.esito === 'non ammessa') {
		return fail(409, {
			messaggio: `L'iscrizione ora è "${esito.stato}": l'azione non si può più fare. La pagina mostra lo stato aggiornato.`,
			errore: true
		});
	}
	let messaggio = MESSAGGI[tipo];
	if (tipo === 'annulla') {
		messaggio +=
			esito.avvisati.length > 0
				? ` Email di avviso inviata a ${esito.avvisati.join(' e ')}.`
				: " L'email di avviso non è partita: avvisa tu la famiglia.";
	}
	if (esito.promosse.length > 0) {
		const nomi = (await conElenchi(() => iscrizioniEvento(trovato.id), 'leggere le iscrizioni'))
			.filter((i) => esito.promosse.includes(i.codice))
			.map((i) => `${i.nomePartecipante} ${i.cognomePartecipante}`.trim());
		messaggio += ` Dalla lista d'attesa è entrato: ${nomi.join(', ')} (con l'email di conferma).`;
	}
	return { messaggio, errore: false };
}

export const actions: Actions = {
	annulla: async (evento) => {
		const nome = (await evento.request.formData()).get('nome');
		const pulito = typeof nome === 'string' ? nome.replace(/\s+/g, ' ').trim() : '';
		if (pulito.length < 2) {
			return fail(400, {
				messaggio: "Per annullare scrivi il tuo nome: compare nell'email che avvisa la famiglia.",
				errore: true
			});
		}
		if (pulito.length > MAX_NOME_ANNULLA) {
			return fail(400, {
				messaggio: `Il nome può avere al massimo ${MAX_NOME_ANNULLA} caratteri.`,
				errore: true
			});
		}
		return azione(evento, 'annulla', pulito);
	},
	daVerificare: (evento) => azione(evento, 'daVerificare'),
	verificata: (evento) => azione(evento, 'verificata'),
	/** Cancellazione anticipata dei dati di una sola iscrizione senza posto (F3.4). */
	cancellaDati: async ({ params, locals, request }) => {
		if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
		if (locals.organizzatore.ruolo !== 'Amministratore') {
			return fail(403, {
				messaggio: "Solo l'amministratore può cancellare i dati in anticipo.",
				errore: true
			});
		}
		if ((await request.formData()).get('sicuro') !== 'si') {
			return fail(400, { messaggio: 'Per cancellare spunta la casella.', errore: true });
		}
		const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
		if (!trovato) error(404, 'Evento non trovato.');
		const esito = await conElenchi(
			() => cancellaDatiIscrizione(trovato, params.iscrizione),
			"cancellare i dati dell'iscrizione"
		);
		if (esito.esito === 'non trovata') error(404, 'Iscrizione non trovata.');
		if (esito.esito === 'ha il posto') {
			return fail(409, {
				messaggio: 'Questa iscrizione ha il posto: prima annullala, poi puoi cancellarne i dati.',
				errore: true
			});
		}
		// Nell'indirizzo solo numeri, nessun dato della persona
		redirect(
			303,
			`${resolve('/organizzatori/eventi/[id]/iscrizioni', { id: trovato.id })}?cancellata=${esito.email}`
		);
	},
	note: async ({ params, locals, request }) => {
		if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
		const operatore = locals.organizzatore.nome;
		const note = (await request.formData()).get('note');
		if (typeof note !== 'string') return fail(400, { messaggio: 'Note non valide.', errore: true });
		if (note.trim().length > MAX_NOTE) {
			return fail(400, {
				messaggio: `Le note possono avere al massimo ${MAX_NOTE} caratteri.`,
				errore: true
			});
		}
		const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
		if (!trovato) error(404, 'Evento non trovato.');
		const salvate = await conElenchi(
			() => salvaNote(trovato, params.iscrizione, note, operatore),
			'salvare le note'
		);
		if (!salvate) error(404, 'Iscrizione non trovata.');
		return { messaggio: 'Note salvate.', errore: false };
	}
};
