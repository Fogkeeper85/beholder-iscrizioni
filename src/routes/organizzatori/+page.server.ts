import { conElenchi } from '#lib/server/errori.ts';
import { elencoEventi } from '#lib/server/eventi/eventi.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const archiviati = url.searchParams.get('archiviati') === '1';
	const eventi = await conElenchi(() => elencoEventi({ archiviati }), 'leggere gli eventi');
	return { eventi, archiviati };
};
