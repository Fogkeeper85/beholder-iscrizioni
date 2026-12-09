import { tenantConfigurato } from '#lib/server/configurazione.ts';
import type { MotivoRifiuto } from '#lib/server/accesso/microsoft.ts';
import { percorsoInterno } from '#lib/server/accesso/sessione.ts';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

const MOTIVI: Record<MotivoRifiuto, string> = {
	annullato: "L'accesso è stato annullato.",
	scaduto: "L'accesso ha impiegato troppo tempo: riprova.",
	'non-valido': 'Microsoft non ha confermato l’accesso: riprova.',
	'senza-ruolo':
		'Il tuo account non ha un ruolo in questa app. Chiedi a Manuel di aggiungerti tra gli organizzatori.',
	errore: 'Qualcosa non ha funzionato durante l’accesso: riprova tra poco.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.organizzatore) redirect(303, percorsoInterno(url.searchParams.get('dopo')));
	const motivo = url.searchParams.get('errore') as MotivoRifiuto | null;
	return {
		configurato: tenantConfigurato(),
		errore: motivo && motivo in MOTIVI ? MOTIVI[motivo] : null,
		dopo: percorsoInterno(url.searchParams.get('dopo'))
	};
};
