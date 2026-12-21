import { resolve } from '$app/paths';
import { FUSO_ORARIO } from '#lib/format.ts';
import { campiDi, type Percorso } from '#lib/modulo/campi.ts';
import { scegliPercorso } from '#lib/modulo/percorso.ts';
import {
	aColonne,
	leggiValori,
	validaValori,
	type Errori,
	type Valori
} from '#lib/modulo/validazione.ts';
import { indirizzoPubblico } from '#lib/server/configurazione.ts';
import { conElenchi } from '#lib/server/errori.ts';
import {
	eventoPerSlug,
	iscrizioniAperte,
	pubblico,
	type Evento
} from '#lib/server/eventi/eventi.ts';
import { iscrizioniEvento, postiOccupati } from '#lib/server/iscrizioni/iscrizioni.ts';
import { registraIscrizione } from '#lib/server/iscrizioni/nuova.ts';
import { indirizzoClient, limiteIscrizioni } from '#lib/server/limitazione.ts';
import { aPaginaIniziale } from '#lib/server/rimandi.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/**
 * Pagina pubblica dell'evento con il modulo di iscrizione in due passi (§ 6.1-6.2):
 * 1. chi si iscrive e data di nascita → l'app sceglie il percorso (A, B, D) o spiega lo stop;
 * 2. i campi del percorso (da campi.ts) → riga in SharePoint ed email con il link.
 * Il percorso non arriva mai dal browser: al passo 2 si ricalcola dai dati del passo 1.
 */

/**
 * L'evento dell'indirizzo; se non c'è (indirizzo cambiato, evento cancellato), è ancora in bozza
 * o è archiviato, si torna alla pagina iniziale con un avviso invece di un errore 404.
 */
async function caricaEvento(slug: string): Promise<Evento> {
	const trovato = await conElenchi(() => eventoPerSlug(slug), "leggere l'evento");
	if (!trovato || trovato.stato === 'Bozza' || trovato.stato === 'Archiviato') {
		aPaginaIniziale('evento');
	}
	return trovato;
}

/** Oggi a Roma, "AAAA-MM-GG": limite massimo del campo data di nascita. */
function oggi(): string {
	return Temporal.Now.plainDateISO(FUSO_ORARIO).toString();
}

export const load: PageServerLoad = async ({ params }) => {
	const evento = await caricaEvento(params.slug);
	const aperto = iscrizioniAperte(evento);
	let esauriti = false;
	if (aperto) {
		const iscrizioni = await conElenchi(() => iscrizioniEvento(evento.id), 'contare i posti');
		esauriti = postiOccupati(iscrizioni) >= evento.postiMax;
	}
	return { evento: pubblico(evento), aperto, esauriti, oggi: oggi() };
};

/** Quello che le azioni restituiscono alla pagina: sempre la stessa forma, per i due passi. */
interface Risposta {
	passo: 1 | 2;
	messaggio?: string;
	chi?: string;
	dataNascita?: string;
	/** Campo del passo 1 con il problema. */
	campo?: 'chi' | 'dataNascita';
	percorso?: Percorso;
	eta?: number;
	valori?: Valori;
	errori?: Errori;
}

const risposta = (r: Risposta): Risposta => r;

const CHIUSE = 'Le iscrizioni a questo evento non sono aperte, o si sono appena chiuse.';

function testo(form: FormData, nome: string): string {
	const valore = form.get(nome);
	return typeof valore === 'string' ? valore.trim() : '';
}

export const actions: Actions = {
	passo1: async ({ params, request }) => {
		const evento = await caricaEvento(params.slug);
		if (!iscrizioniAperte(evento)) return fail(409, risposta({ passo: 1, messaggio: CHIUSE }));

		const form = await request.formData();
		const chi = testo(form, 'chi');
		const dataNascita = testo(form, 'dataNascita');
		const esito = scegliPercorso(chi, dataNascita, evento);
		if (!esito.ok) {
			return fail(
				400,
				risposta({
					passo: 1,
					chi,
					dataNascita,
					campo: esito.campo,
					messaggio: esito.messaggio
				})
			);
		}
		return risposta({ passo: 2, chi, dataNascita, percorso: esito.percorso, eta: esito.eta });
	},

	iscrivi: async (event) => {
		const { params, request, url } = event;
		const ip = indirizzoClient(event);
		const attesa = limiteIscrizioni.bloccato(ip);
		if (attesa !== null) {
			return fail(
				429,
				risposta({
					passo: 1,
					messaggio: `Da questa connessione sono arrivate molte iscrizioni: riprova tra ${attesa} minuti o scrivi a info@amicidelbeholder.it.`
				})
			);
		}

		const evento = await caricaEvento(params.slug);
		if (!iscrizioniAperte(evento)) return fail(409, risposta({ passo: 1, messaggio: CHIUSE }));

		const form = await request.formData();
		const chi = testo(form, 'chi');
		const dataNascita = testo(form, 'dataNascita');
		const scelta = scegliPercorso(chi, dataNascita, evento);
		if (!scelta.ok) {
			return fail(
				400,
				risposta({
					passo: 1,
					chi,
					dataNascita,
					campo: scelta.campo,
					messaggio: scelta.messaggio
				})
			);
		}
		const { percorso, eta } = scelta;

		const campi = campiDi(percorso, 'iscrizione');
		const valori = leggiValori(form, campi);
		const errori = validaValori(valori, campi);
		// Nel percorso B il link deve arrivare al genitore, non al ragazzo
		if (
			percorso === 'B' &&
			!errori.emailGenitore &&
			valori.emailPartecipante &&
			String(valori.emailPartecipante).toLowerCase() === String(valori.emailGenitore).toLowerCase()
		) {
			errori.emailGenitore = 'Questa è la tua email: serve quella del tuo genitore.';
		}
		const ripresenta: Risposta = { passo: 2, chi, dataNascita, percorso, eta, valori };
		if (Object.keys(errori).length > 0) {
			return fail(
				400,
				risposta({ ...ripresenta, errori, messaggio: 'Controlla i campi segnati in rosso.' })
			);
		}

		limiteIscrizioni.conta(ip);
		const esito = await conElenchi(
			() =>
				registraIscrizione({
					evento,
					percorso,
					dataNascita,
					colonne: aColonne(valori, campi),
					indirizzo: indirizzoPubblico(url.origin),
					hostApp: url.host
				}),
			"registrare l'iscrizione"
		);

		if (esito.esito === 'doppione') {
			return fail(
				409,
				risposta({
					...ripresenta,
					messaggio:
						"Per questa persona c'è già un'iscrizione a questo evento. Se non trovi l'email con il link (guarda anche nello spam) o vuoi correggere qualcosa, scrivi a info@amicidelbeholder.it."
				})
			);
		}
		if (esito.esito === 'email-fallita') {
			return fail(
				503,
				risposta({
					...ripresenta,
					messaggio:
						"Non siamo riusciti a mandare l'email con il link, quindi l'iscrizione non è stata registrata. Riprova tra qualche minuto; se succede ancora scrivi a info@amicidelbeholder.it."
				})
			);
		}

		redirect(303, `${resolve('/e/[slug]/inviata', { slug: evento.slug })}?percorso=${percorso}`);
	}
};
