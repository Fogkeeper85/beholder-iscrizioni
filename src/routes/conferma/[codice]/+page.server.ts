import { resolve } from '$app/paths';
import { campiDi, riepilogoDi, type Percorso, type VoceRiepilogo } from '#lib/modulo/campi.ts';
import {
	aColonne,
	leggiValori,
	validaValori,
	type Errori,
	type Valori
} from '#lib/modulo/validazione.ts';
import type { StatoIscrizione } from '#lib/server/elenchi/colonne.ts';
import { avvisa } from '#lib/server/avvisi.ts';
import { conElenchi } from '#lib/server/errori.ts';
import { evento, pubblico, type Evento, type EventoPubblico } from '#lib/server/eventi/eventi.ts';
import { confermabile, confermaIscrizione } from '#lib/server/iscrizioni/conferma.ts';
import {
	codiceValido,
	iscrizionePerCodice,
	type Iscrizione
} from '#lib/server/iscrizioni/iscrizioni.ts';
import { indirizzoClient, limiteCodici } from '#lib/server/limitazione.ts';
import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/**
 * Pagina di conferma dal link dell'email (§ 6.1): sostituisce il percorso C del modulo Forms.
 * A e D: una casella; B: le autorizzazioni del genitore. Chi prova molti codici inesistenti
 * dalla stessa connessione viene fermato per un quarto d'ora.
 */

interface Trovata {
	trovata: true;
	codice: string;
	stato: StatoIscrizione;
	percorso: Percorso;
	evento: EventoPubblico;
	/** Si può ancora confermare (in attesa, evento non iniziato). */
	confermabile: boolean;
	nomePartecipante: string;
	/** Dati inseriti nel modulo: solo finché l'iscrizione è da confermare. */
	riepilogo: VoceRiepilogo[];
}

type Dati = Trovata | { trovata: false };

function bloccaSeServe(event: RequestEvent) {
	const attesa = limiteCodici.bloccato(indirizzoClient(event));
	if (attesa !== null) {
		error(
			429,
			`Da questa connessione sono stati aperti troppi link non validi: riprova tra ${attesa} minuti.`
		);
	}
}

/** Iscrizione ed evento dal codice; null (e un tentativo contato) se il codice non porta a nulla. */
async function cerca(
	event: RequestEvent<{ codice: string }>
): Promise<{ iscrizione: Iscrizione & { percorso: Percorso }; evento: Evento } | null> {
	const codice = event.params.codice.toUpperCase();
	const nonTrovata = () => {
		limiteCodici.conta(indirizzoClient(event));
		return null;
	};
	if (!codiceValido(codice)) return nonTrovata();
	const iscrizione = await conElenchi(() => iscrizionePerCodice(codice), "leggere l'iscrizione");
	if (!iscrizione || !iscrizione.percorso || !iscrizione.eventoId) {
		await avvisa(
			'codice',
			`Aperto un link di conferma con il codice ${codice}, che non esiste (cancellato, scritto male o tentativi a caso).`
		);
		return nonTrovata();
	}
	const eventoId = iscrizione.eventoId;
	const trovato = await conElenchi(() => evento(eventoId), "leggere l'evento");
	if (!trovato) {
		await avvisa('codice', `Il codice ${codice} punta all'evento ${eventoId}, che non esiste più.`);
		return nonTrovata();
	}
	return { iscrizione: { ...iscrizione, percorso: iscrizione.percorso }, evento: trovato };
}

export const load: PageServerLoad = async (event): Promise<Dati> => {
	bloccaSeServe(event);
	const trovata = await cerca(event);
	if (!trovata) return { trovata: false };
	const { iscrizione } = trovata;
	const daConfermare = iscrizione.stato === 'In attesa di conferma';
	const riepilogo = daConfermare
		? [
				...riepilogoDi(iscrizione.percorso, ['iscrizione'], iscrizione.campi),
				...(iscrizione.dataNascita
					? [
							{
								etichetta: 'Data di nascita',
								valore: iscrizione.dataNascita.split('-').reverse().join('/')
							}
						]
					: [])
			]
		: [];
	return {
		trovata: true,
		codice: iscrizione.codice,
		stato: iscrizione.stato,
		percorso: iscrizione.percorso,
		evento: pubblico(trovata.evento),
		confermabile: daConfermare && confermabile(trovata.evento),
		nomePartecipante: iscrizione.nomePartecipante,
		riepilogo
	};
};

interface Risposta {
	messaggio: string;
	valori?: Valori;
	errori?: Errori;
}

const risposta = (r: Risposta): Risposta => r;

export const actions: Actions = {
	conferma: async (event) => {
		bloccaSeServe(event);
		const trovata = await cerca(event);
		if (!trovata) {
			return fail(404, risposta({ messaggio: 'Questo link non è valido.' }));
		}
		const { iscrizione } = trovata;
		const pagina = resolve('/conferma/[codice]', { codice: iscrizione.codice });
		// Già confermata, scaduta o annullata: la pagina spiega lo stato
		if (iscrizione.stato !== 'In attesa di conferma') {
			await avvisa(
				'codice',
				`Conferma inviata di nuovo per ${iscrizione.codice}, che è già "${iscrizione.stato}".`
			);
			redirect(303, pagina);
		}
		if (!confermabile(trovata.evento)) {
			return fail(
				409,
				risposta({
					messaggio: "Non si può più confermare: l'evento è già iniziato o concluso."
				})
			);
		}

		const campi = campiDi(iscrizione.percorso, 'conferma');
		const valori = leggiValori(await event.request.formData(), campi);
		const errori = validaValori(valori, campi);
		if (Object.keys(errori).length > 0) {
			return fail(
				400,
				risposta({
					messaggio: 'Controlla i campi segnati in rosso.',
					valori,
					errori
				})
			);
		}

		const esito = await conElenchi(
			() => confermaIscrizione(trovata.evento, iscrizione.codice, aColonne(valori, campi)),
			"confermare l'iscrizione"
		);
		redirect(303, esito && !esito.emailInviata ? `${pagina}?avviso=email` : pagina);
	}
};
