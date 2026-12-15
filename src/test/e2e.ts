import {
	test as base,
	expect,
	type APIRequestContext,
	type Locator,
	type Page
} from '@playwright/test';

export { expect };

/**
 * Pagina idratata: il layout mette `data-pronto` su <html> appena Svelte ha preso il controllo.
 * Riempire un campo prima significa vederlo rimesso al valore del server (test instabili).
 */
export async function pronto(page: Page) {
	await page.locator('html[data-pronto]').waitFor({ state: 'attached' });
}

/** Clic su un pulsante che carica una pagina nuova (modulo senza enhance): attende carico e idratazione. */
export async function clicConCaricamento(page: Page, bersaglio: Locator) {
	const caricata = page.waitForEvent('load');
	await bersaglio.click();
	await caricata;
	await pronto(page);
}

/** Il `test` di Playwright, con `page.goto` che aspetta anche l'idratazione della pagina. */
export const test = base.extend({
	page: async ({ page }, use) => {
		const vai = page.goto.bind(page);
		page.goto = async (...argomenti: Parameters<Page['goto']>) => {
			const risposta = await vai(...argomenti);
			await pronto(page);
			return risposta;
		};
		await use(page);
	}
});

/**
 * Aiuti per i test end-to-end: il finto Entra di scripts/e2e-server.mjs propone tre utenti di
 * prova (admin, orga, estraneo) e rimanda all'app con un codice.
 */

/** Dalla pagina di accesso dell'app fino al ritorno, scegliendo l'utente di prova. */
export async function entraCome(page: Page, utente: 'admin' | 'orga' | 'estraneo') {
	await page.goto('/accesso');
	await page.getByRole('link', { name: 'Entra con Microsoft' }).click();
	await expect(page.getByRole('heading', { name: 'Finto accesso Microsoft' })).toBeVisible();
	await page.locator(`button[name="utente"][value="${utente}"]`).click();
	// Fine dei rimandi: di nuovo sull'app (il finto Entra sta su un'altra porta), idratata
	await page.waitForURL((indirizzo) => indirizzo.port === '4173');
	await pronto(page);
}

/** Finto Graph avviato da scripts/e2e-server.mjs. */
const FINTO = 'http://127.0.0.1:4800';
const SITO = 'finto.sharepoint.com,sito-1,web-1';
const TOKEN = { authorization: 'Bearer token-finto' };

interface StatoFinto {
	elenchi: Record<string, { id: string; fields: Record<string, unknown> }[]>;
	posta: { a: string[]; oggetto: string; html: string; categorie: string[]; cartella: string }[];
}

/** Svuota elenchi e posta del finto Graph. */
export async function azzeraFinto(request: APIRequestContext) {
	expect((await request.post(`${FINTO}/_prova/azzera`)).ok()).toBe(true);
}

/** Lo stato del finto Graph: righe degli elenchi e posta. */
export async function statoFinto(request: APIRequestContext): Promise<StatoFinto> {
	return (await (await request.get(`${FINTO}/_prova/stato`)).json()) as StatoFinto;
}

/** Crea una riga in un elenco del finto Graph, come farebbe l'app; restituisce l'id. */
export async function creaRigaFinta(
	request: APIRequestContext,
	elenco: string,
	fields: Record<string, unknown>
): Promise<string> {
	const risposta = await request.post(`${FINTO}/v1.0/sites/${SITO}/lists/${elenco}/items`, {
		headers: TOKEN,
		data: { fields }
	});
	expect(risposta.ok()).toBe(true);
	return ((await risposta.json()) as { id: string }).id;
}

const GIORNO_MS = 24 * 60 * 60 * 1000;

/** Un evento con le iscrizioni aperte, che inizia tra 30 giorni, con i campi indicati in più. */
export function eventoAperto(slug: string, campi: Record<string, unknown> = {}) {
	const inizio = new Date(Date.now() + 30 * GIORNO_MS);
	return {
		Title: `Evento ${slug}`,
		Slug: slug,
		DataInizio: inizio.toISOString(),
		DataFine: new Date(inizio.getTime() + 4 * 60 * 60 * 1000).toISOString(),
		Luogo: 'Palazzo Duemiglia',
		PostiMax: 10,
		EtaMinima: 8,
		AdultiAmmessi: true,
		AperturaIscrizioni: '2020-01-01T08:00:00Z',
		ChiusuraIscrizioni: new Date(inizio.getTime() - 2 * GIORNO_MS).toISOString(),
		Stato: 'Aperto',
		...campi
	};
}

/**
 * Data di nascita "AAAA-MM-GG" di chi avrà `anni` anni all'evento di `eventoAperto`: il
 * compleanno è passato da due mesi, il prossimo arriva dopo l'evento.
 */
export function nascitaPerEta(anni: number): string {
	const data = new Date();
	data.setUTCDate(1);
	data.setUTCMonth(data.getUTCMonth() - 2);
	data.setUTCFullYear(data.getUTCFullYear() - anni);
	return data.toISOString().slice(0, 10);
}
