import { SOGLIE } from '#lib/server/configurazione.ts';
import type { PageServerLoad } from './$types';

/** Solo la soglia di scadenza, che sta nel file di configurazione (§ 6.2). */
export const load: PageServerLoad = () => ({ giorni: SOGLIE.scadenzaDopoGiorni });
