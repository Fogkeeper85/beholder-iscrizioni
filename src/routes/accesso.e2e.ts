import { entraCome, expect, test } from '../test/e2e';

/**
 * Accesso degli organizzatori (F1.3) con il finto Entra di scripts/e2e-server.mjs: la pagina
 * finta di Microsoft propone tre utenti di prova e rimanda all'app con un codice.
 */

test('senza sessione l’area degli organizzatori manda all’accesso', async ({ page }) => {
	await page.goto('/organizzatori');
	await expect(page).toHaveURL(/\/accesso\?dopo=%2Forganizzatori$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accesso degli organizzatori');
});

test('un organizzatore entra, vede il suo nome e poi esce', async ({ page }) => {
	await entraCome(page, 'orga');
	await expect(page).toHaveURL(/\/organizzatori$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eventi');
	await expect(page.getByText('Orga Finta')).toBeVisible();
	// L'organizzatore non vede la voce Stato dell'amministratore
	await expect(page.getByRole('link', { name: 'Stato' })).toHaveCount(0);
	await page.goto('/amministrazione/stato');
	await expect(page).toHaveURL('/organizzatori?avviso=riservata');
	await expect(
		page.getByText("La pagina che cercavi è riservata all'amministratore.")
	).toBeVisible();

	await page.getByRole('button', { name: 'Esci' }).click();
	await expect(page).toHaveURL(/\/$/);
	await page.goto('/organizzatori');
	await expect(page).toHaveURL(/\/accesso/);
});

test('l’amministratore vede la pagina di stato con le colonne verificate', async ({ page }) => {
	await entraCome(page, 'admin');
	await page.getByRole('link', { name: 'Stato' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText("Stato dell'app");
	await expect(page.getByText('Tutte le variabili del tenant sono impostate.')).toBeVisible();
	await expect(page.getByText(/Il segreto scade il 31\/12\/2099, tra \d+ giorni\./)).toBeVisible();
	await page.getByRole('button', { name: 'Ripeti la verifica' }).click();
	await expect(page.getByText('Tutte le colonne e le scelte ci sono')).toBeVisible();
});

test('chi non ha un ruolo viene rifiutato con una spiegazione', async ({ page }) => {
	await entraCome(page, 'estraneo');
	await expect(page).toHaveURL(/\/accesso\?errore=senza-ruolo$/);
	await expect(page.getByRole('alert')).toContainText('non ha un ruolo in questa app');
});

test('annullare su Microsoft riporta all’accesso', async ({ page }) => {
	await page.goto('/accesso');
	await page.getByRole('link', { name: 'Entra con Microsoft' }).click();
	await page.getByRole('button', { name: 'Annulla' }).click();
	await expect(page).toHaveURL(/\/accesso\?errore=annullato$/);
});

test('un ritorno senza accesso in corso non apre nessuna sessione', async ({ page }) => {
	await page.goto('/accesso/microsoft?code=x&state=y');
	await expect(page).toHaveURL(/\/accesso\?errore=scaduto$/);
});

test('un ritorno da Microsoft già usato, con la sessione aperta, porta agli eventi', async ({
	page
}) => {
	// Succede con "indietro" dopo l'accesso: il browser ripassa da Microsoft e torna qui
	await entraCome(page, 'orga');
	await page.goto('/accesso/microsoft?code=x&state=y');
	await expect(page).toHaveURL('/organizzatori');
});
