import { tenantConfigurato } from '#lib/server/configurazione.ts';
import { AVVISI_PUBBLICI, testoAvviso } from '#lib/rimandi.ts';
import { resolve } from '$app/paths';
import { eventiAperti, pubblico } from '#lib/server/eventi/eventi.ts';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/**
 * Pagina pubblica: gli eventi con le iscrizioni aperte; se ce n'è uno solo si va diretti al
 * suo modulo (§ 6.1). Se gli elenchi non rispondono si mostra un avviso invece di un errore:
 * la pagina è per le famiglie. Chi arriva da un rimando (`?avviso=…`, vedi `#lib/rimandi.ts`)
 * resta qui a leggere l'avviso, con l'elenco degli eventi aperti sotto.
 */
export const load: PageServerLoad = async ({ url }) => {
	const daRimando = testoAvviso(AVVISI_PUBBLICI, url.searchParams.get('avviso')) !== null;
	if (!tenantConfigurato()) return { eventi: [], avviso: true };
	let eventi;
	try {
		eventi = await eventiAperti();
	} catch (errore) {
		console.log(`[pubblico] Eventi aperti non leggibili: ${String(errore)}`);
		return { eventi: [], avviso: true };
	}
	if (eventi.length === 1 && !daRimando)
		redirect(303, resolve('/e/[slug]', { slug: eventi[0].slug }));
	return { eventi: eventi.map(pubblico), avviso: false };
};
