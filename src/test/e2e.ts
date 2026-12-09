import { expect, type Page } from '@playwright/test';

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
}
