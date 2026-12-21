import { conElenchi } from '#lib/server/errori.ts';
import { evento } from '#lib/server/eventi/eventi.ts';
import { linkEvento, nomeFileQr, qrPng } from '#lib/server/qr.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** QR del link di iscrizione in PNG (le risorse +server.ts non passano dal layout: ruolo qui). */
export const GET: RequestHandler = async ({ params, locals, url }) => {
	if (!locals.organizzatore) error(403, 'Accesso riservato agli organizzatori.');
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const png = await qrPng(linkEvento(trovato.slug, url.origin));
	return new Response(new Uint8Array(png), {
		headers: {
			'content-type': 'image/png',
			'content-disposition': `inline; filename="${nomeFileQr(trovato.slug, 'png')}"`
		}
	});
};
