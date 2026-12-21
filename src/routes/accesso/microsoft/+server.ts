import {
	AccessoRifiutato,
	completaAccesso,
	type MotivoRifiuto
} from '#lib/server/accesso/microsoft.ts';
import { apriSessione, prelevaAccessoInCorso } from '#lib/server/accesso/sessione.ts';
import { resolve } from '$app/paths';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Ritorno da Microsoft (l'URI di reindirizzamento registrato in Entra): controlla lo state,
 * scambia il codice con il token, apre la sessione e manda alla pagina richiesta.
 * In caso di problemi torna alla pagina di accesso con il motivo, senza dettagli tecnici.
 */
export const GET: RequestHandler = async ({ cookies, url, locals }) => {
	const rifiuta = (motivo: MotivoRifiuto): never => redirect(303, `/accesso?errore=${motivo}`);

	const inCorso = prelevaAccessoInCorso(cookies);
	// Con "indietro" dopo l'accesso il browser ripassa da Microsoft e torna qui con un accesso già
	// usato: chi ha la sessione va agli eventi invece che a "accesso scaduto"
	if (!inCorso && locals.organizzatore) redirect(303, resolve('/organizzatori'));
	if (!inCorso) return rifiuta('scaduto');

	// L'utente ha annullato, o Microsoft ha rifiutato: niente codice
	const erroreMicrosoft = url.searchParams.get('error');
	if (erroreMicrosoft)
		return rifiuta(erroreMicrosoft === 'access_denied' ? 'annullato' : 'non-valido');
	const codice = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	if (!codice || !state || state !== inCorso.state) return rifiuta('non-valido');

	try {
		const organizzatore = await completaAccesso(
			url.origin,
			codice,
			inCorso.verifier,
			inCorso.nonce
		);
		apriSessione(cookies, organizzatore);
		console.log(`[accesso] Accesso di un ${organizzatore.ruolo.toLowerCase()}.`);
	} catch (errore) {
		if (errore instanceof AccessoRifiutato) return rifiuta(errore.motivo);
		console.log(`[accesso] Errore durante l'accesso: ${String(errore)}`);
		return rifiuta('errore');
	}
	return redirect(303, inCorso.dopo);
};
