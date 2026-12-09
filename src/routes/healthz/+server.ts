import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Controllo di salute per Docker/Container Manager (healthcheck, F1.5).
 * Verifica solo che il processo risponda; non espone dettagli sull'app né sugli errori.
 * Lo stato dei collegamenti a Microsoft si vede nella pagina di stato (amministratore).
 */
export const GET: RequestHandler = () => {
	return json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
};
