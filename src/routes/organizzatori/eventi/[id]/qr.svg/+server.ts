import { conElenchi } from '#lib/server/errori.ts';
import { evento } from '#lib/server/eventi/eventi.ts';
import { linkEvento, nomeFileQr, qrSvg } from '#lib/server/qr.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** QR del link di iscrizione in SVG (le risorse +server.ts non passano dal layout: ruolo qui). */
export const GET: RequestHandler = async ({ params, locals, url }) => {
	if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const svg = await qrSvg(linkEvento(trovato.slug, url.origin));
	return new Response(svg, {
		headers: {
			'content-type': 'image/svg+xml; charset=utf-8',
			'content-disposition': `inline; filename="${nomeFileQr(trovato.slug, 'svg')}"`
		}
	});
};
