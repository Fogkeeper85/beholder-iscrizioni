import type { Page } from '@playwright/test';
import {
	azzeraFinto,
	creaRigaFinta,
	entraCome,
	eventoAperto,
	expect,
	nascitaPerEta,
	pronto,
	test
} from '../test/e2e';

/**
 * "Indietro" e i link vecchi non portano mai a una pagina di errore (richiesta di Manuel del
 * 21/12/2026): quando quello che una pagina mostra non c'è più si arriva alla pagina più vicina,
 * con un avviso che spiega cosa è successo.
 */

test.beforeEach(async ({ request }) => {
	await azzeraFinto(request);
});

/** Nessuna pagina di errore: né il numero 404 né la pagina "Qualcosa non va". */
async function nessunErrore(page: Page) {
	await expect(page.getByRole('heading', { name: 'Qualcosa non va' })).toHaveCount(0);
	await expect(page.locator('body')).not.toContainText(/\b404\b|non trovat/i);
}

async function indietro(page: Page) {
	await page.goBack();
	await pronto(page);
}

test('indietro dopo aver cancellato un’iscrizione porta al registro, con un avviso', async ({
	page,
	request
}) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('indietro'));
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'ANNULLAT',
		EventoLookupId: id,
		Stato: 'Annullata',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi'
	});
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'CONFERMA',
		EventoLookupId: id,
		Stato: 'Confermata',
		Percorso: 'A genitore',
		NomePartecipante: 'Giulia',
		CognomePartecipante: 'Verdi',
		DataConferma: '2026-12-10T11:00:00Z'
	});

	await entraCome(page, 'admin');
	await page.goto(`/organizzatori/eventi/${id}`);
	await page.getByRole('link', { name: 'Apri il registro' }).click();
	await page.getByRole('link', { name: /Leo Rossi/ }).click();
	await page.getByLabel('Sì, cancella per sempre i dati di Leo Rossi').check();
	await page.getByRole('button', { name: 'Cancella i dati' }).click();
	await expect(page.getByText("Dati dell'iscrizione cancellati")).toBeVisible();

	// Indietro: la scheda di Leo non c'è più, si resta nel registro con l'avviso
	await indietro(page);
	await expect(page).toHaveURL(/\/organizzatori\/eventi\/\d+\/iscrizioni\?avviso=iscrizione$/);
	await expect(
		page.getByText("L'iscrizione che cercavi non c'è più: i suoi dati sono stati cancellati.")
	).toBeVisible();
	await expect(page.locator('.registro .nome')).toHaveText(['Giulia Verdi']);
	await nessunErrore(page);

	// Ancora indietro: il registro com'era prima, non di nuovo la scheda (nessun giro a vuoto)
	await indietro(page);
	await expect(page).toHaveURL(/\/organizzatori\/eventi\/\d+\/iscrizioni$/);
	await nessunErrore(page);
	await indietro(page);
	await expect(page).toHaveURL(/\/organizzatori\/eventi\/\d+$/);
	await nessunErrore(page);
});

test('il link di un evento che non c’è più porta alla pagina iniziale, con un avviso', async ({
	page,
	request
}) => {
	await creaRigaFinta(request, 'Eventi', eventoAperto('aperto'));
	await creaRigaFinta(request, 'Eventi', eventoAperto('archiviato', { Stato: 'Archiviato' }));
	await creaRigaFinta(request, 'Eventi', eventoAperto('bozza', { Stato: 'Bozza' }));

	for (const slug of ['archiviato', 'bozza', 'indirizzo-vecchio']) {
		await page.goto(`/e/${slug}`);
		await expect(page).toHaveURL('/?avviso=evento');
		await expect(page.getByText("L'evento che cercavi non è disponibile")).toBeVisible();
		// Con l'avviso la pagina non salta all'unico evento aperto: lo mostra sotto
		await expect(page.getByRole('heading', { name: 'Evento aperto' })).toBeVisible();
		await nessunErrore(page);
	}

	// Senza avviso, come sempre, dritti all'unico evento aperto
	await page.goto('/');
	await expect(page).toHaveURL('/e/aperto');
});

test('un indirizzo che non esiste non dà mai errore', async ({ page, request }) => {
	await page.goto('/pagina-che-non-esiste');
	await expect(page).toHaveURL('/?avviso=pagina');
	await expect(page.getByText("La pagina che cercavi non c'è")).toBeVisible();
	await nessunErrore(page);
	await page.goto('/e/aperto/altro/ancora');
	await expect(page).toHaveURL('/?avviso=pagina');

	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('esiste'));
	await entraCome(page, 'orga');
	await page.goto('/organizzatori/qualcosa');
	await expect(page).toHaveURL('/organizzatori?avviso=pagina');
	await nessunErrore(page);
	await page.goto('/organizzatori/eventi/999');
	await expect(page).toHaveURL('/organizzatori?avviso=evento');
	await expect(page.getByText("L'evento che cercavi non c'è più")).toBeVisible();
	await nessunErrore(page);
	await page.goto(`/organizzatori/eventi/999/tavoli`);
	await expect(page).toHaveURL('/organizzatori?avviso=evento');
	await page.goto(`/organizzatori/eventi/${id}/iscrizioni/999`);
	await expect(page).toHaveURL(`/organizzatori/eventi/${id}/iscrizioni?avviso=iscrizione`);
	await nessunErrore(page);

	// La pagina di stato è dell'amministratore: l'organizzatore torna agli eventi
	await page.goto('/amministrazione/stato');
	await expect(page).toHaveURL('/organizzatori?avviso=riservata');
	await expect(
		page.getByText("La pagina che cercavi è riservata all'amministratore.")
	).toBeVisible();
	await nessunErrore(page);
});

test('indietro dopo che un evento è stato archiviato', async ({ page, request }) => {
	const id = await creaRigaFinta(
		request,
		'Eventi',
		eventoAperto('da-archiviare', { Stato: 'Concluso' })
	);
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'PERSONA1',
		EventoLookupId: id,
		Stato: 'Confermata',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		DataNascita: `${nascitaPerEta(10)}T12:00:00Z`,
		DataConferma: '2026-12-10T11:00:00Z'
	});
	// La pagina pubblica vista prima, poi l'amministratore archivia
	await page.goto('/e/da-archiviare');
	await entraCome(page, 'admin');
	await page.goto(`/organizzatori/eventi/${id}`);
	await page.getByLabel('Sì, cancella adesso i dati di questo evento').check();
	await page.getByRole('button', { name: 'Archivia e cancella i dati' }).click();
	await expect(page.getByText('Stato: Archiviato')).toBeVisible();

	// Il link pubblico ora porta alla pagina iniziale con l'avviso, mai a un errore
	await page.goto('/e/da-archiviare');
	await expect(page).toHaveURL('/?avviso=evento');
	await nessunErrore(page);
	await indietro(page);
	await expect(page).toHaveURL(`/organizzatori/eventi/${id}`);
	await nessunErrore(page);
});
