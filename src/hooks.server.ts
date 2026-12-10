import { building, dev } from '$app/env';
import { VERSIONE_APP } from '$app/env/private';
import { configurazioneMancante } from '#lib/server/configurazione.ts';
import { leggiSessione } from '#lib/server/accesso/sessione.ts';
import { avvisa } from '#lib/server/avvisi.ts';
import { descriviVerifica, verificaColonne } from '#lib/server/elenchi/verifica.ts';
import { inProva } from '#lib/server/graph/indirizzi.ts';
import { avviaPianificatore } from '#lib/server/pianificatore/pianificatore.ts';
import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';

/**
 * All'avvio del server: scrive nel log la versione e le variabili del tenant che mancano;
 * se il tenant è configurato, verifica le colonne degli elenchi SharePoint (§ 4.2) senza
 * bloccare l'avvio, e avvia il pianificatore (F2.5). In sviluppo e con il finto Graph dei
 * test il pianificatore non parte da solo: si prova dalla pagina di stato o nei test.
 */
export const init: ServerInit = () => {
	if (building) return;
	console.log(`[avvio] Iscrizioni Beholder, versione ${VERSIONE_APP}.`);
	const mancanti = configurazioneMancante();
	if (mancanti.length > 0) {
		console.log(
			`[avvio] Variabili del tenant non impostate: ${mancanti.join(', ')}. ` +
				`L'accesso con Microsoft e gli elenchi SharePoint non funzioneranno finché mancano.`
		);
		return;
	}
	void verificaColonne()
		.then(async (esito) => {
			const righe = descriviVerifica(esito);
			righe.forEach((riga) => console.log(riga));
			if (!esito.ok) {
				await avvisa('elenchi', righe.map((r) => r.replace('[elenchi] ', '')).join(' '));
			}
		})
		.catch((errore: unknown) =>
			console.log(`[elenchi] Verifica delle colonne non riuscita: ${String(errore)}`)
		);
	if (!dev && !inProva()) avviaPianificatore();
};

/** Intestazioni di sicurezza (§ 9). La Content-Security-Policy la aggiunge SvelteKit (vite.config.ts). */
function aggiungiIntestazioni(response: Response): Response {
	const intestazioni: Record<string, string> = {
		'x-content-type-options': 'nosniff',
		'x-frame-options': 'DENY',
		'referrer-policy': 'same-origin',
		'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
		'cross-origin-opener-policy': 'same-origin',
		'x-robots-tag': 'noindex, nofollow'
	};
	// HSTS: i browser lo considerano solo su HTTPS, cioè dietro Tailscale Funnel.
	if (!dev) intestazioni['strict-transport-security'] = 'max-age=31536000';

	try {
		for (const [nome, valore] of Object.entries(intestazioni)) response.headers.set(nome, valore);
		// Pagine con dati personali: il browser non deve conservarne copie.
		if (!response.headers.has('cache-control')) {
			response.headers.set('cache-control', 'private, no-store');
		}
		return response;
	} catch {
		// Alcune risposte hanno intestazioni non modificabili: se ne crea una copia.
		const copia = new Response(response.body, response);
		for (const [nome, valore] of Object.entries(intestazioni)) copia.headers.set(nome, valore);
		return copia;
	}
}

/** Prefissi riservati: senza sessione si va alla pagina di accesso. */
const RISERVATI = ['/organizzatori', '/amministrazione'];

export const handle: Handle = async ({ event, resolve }) => {
	// 1. Sessione dal cookie firmato
	event.locals.organizzatore = leggiSessione(event.cookies);

	// 2. Area riservata: accesso obbligatorio. Il ruolo lo controllano i +layout.server.ts
	//    e le azioni delle pagine (§ 7), così anche la pagina d'errore ha le intestazioni.
	const percorso = event.url.pathname;
	if (
		!event.locals.organizzatore &&
		RISERVATI.some((p) => percorso === p || percorso.startsWith(`${p}/`))
	) {
		const dopo = encodeURIComponent(percorso + event.url.search);
		redirect(303, `/accesso?dopo=${dopo}`);
	}

	return aggiungiIntestazioni(await resolve(event));
};
