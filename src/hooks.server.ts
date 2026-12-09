import { building, dev } from '$app/env';
import { VERSIONE_APP } from '$app/env/private';
import { configurazioneMancante } from '#lib/server/configurazione.ts';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';

/**
 * All'avvio del server: scrive nel log la versione e le variabili del tenant che mancano.
 * Dalle fasi successive qui si avviano anche la verifica delle colonne SharePoint (F1.2)
 * e il pianificatore (F2.5).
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
	}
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

export const handle: Handle = async ({ event, resolve }) => {
	// La sessione degli organizzatori arriva con la fase F1.3.
	event.locals.organizzatore = null;
	return aggiungiIntestazioni(await resolve(event));
};
