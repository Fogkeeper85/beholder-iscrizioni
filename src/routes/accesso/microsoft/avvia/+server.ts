import { preparaAccesso } from '#lib/server/accesso/microsoft.ts';
import { baseEntra } from '#lib/server/graph/indirizzi.ts';
import { percorsoInterno, salvaAccessoInCorso } from '#lib/server/accesso/sessione.ts';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Avvio dell'accesso: prepara state, PKCE e nonce, li conserva in un cookie firmato per dieci
 * minuti e manda il browser alla pagina di accesso di Microsoft. È un GET da un link, non un
 * modulo, così la Content-Security-Policy (form-action 'self') non blocca il salto a Microsoft.
 */
export const GET: RequestHandler = ({ cookies, url }) => {
	const { indirizzo, state, verifier, nonce } = preparaAccesso(url.origin);
	salvaAccessoInCorso(cookies, {
		state,
		verifier,
		nonce,
		dopo: percorsoInterno(url.searchParams.get('dopo'))
	});
	// Salto verso Microsoft (o il finto Entra dei test): l'unica origine esterna ammessa
	redirect(303, indirizzo, { external: [new URL(baseEntra()).origin] });
};
