import { clicConCaricamento, entraCome, expect, test } from '../test/e2e';

/** Eventi (F1.4): creazione, modifica, cambio di stato e pagina pubblica, con il finto Graph. */

test('un organizzatore crea un evento, lo apre e le famiglie lo vedono', async ({ page }) => {
	await entraCome(page, 'orga');
	await expect(page.getByText('Nessun evento in corso.')).toBeVisible();

	await page.getByRole('link', { name: 'Nuovo evento' }).click();
	await page.getByLabel("Nome dell'evento").fill('Duemiglia di Ruolo 2027');
	await page.getByLabel('Inizio').fill('2099-03-06T14:30');
	await page.getByLabel('Fine').fill('2099-03-06T18:30');
	await page.getByLabel('Luogo').fill('Palazzo Duemiglia');
	await page.getByLabel('Descrizione').fill('Un pomeriggio di avventure.');
	await page.getByLabel('Posti').fill('15');
	await page.getByLabel('Età minima').fill('8');
	await page.getByLabel('Apertura delle iscrizioni').fill('2020-01-01T09:00');
	await page.getByLabel('Chiusura delle iscrizioni').fill('2099-03-04T14:30');
	await clicConCaricamento(page, page.getByRole('button', { name: "Crea l'evento" }));

	await expect(page).toHaveURL(/\/organizzatori\/eventi\/\d+$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Duemiglia di Ruolo 2027');
	await expect(page.getByText('Stato: Bozza')).toBeVisible();
	await expect(page.getByText('/e/duemiglia-di-ruolo-2027')).toBeVisible();

	// QR per il volantino: immagine nella pagina e file da scaricare
	await expect(page.getByAltText('QR code del link di iscrizione a questo evento')).toBeVisible();
	const pagina = page.url();
	const png = await page.request.get(`${pagina}/qr.png`);
	expect(png.status()).toBe(200);
	expect(png.headers()['content-type']).toBe('image/png');
	expect(png.headers()['content-disposition']).toContain('qr-duemiglia-di-ruolo-2027.png');
	const svg = await page.request.get(`${pagina}/qr.svg`);
	expect(svg.headers()['content-type']).toContain('image/svg+xml');
	expect(await svg.text()).toContain('<svg');

	// In bozza non è pubblico: si torna alla pagina iniziale con un avviso, mai a un 404
	const risposta = await page.request.get('/e/duemiglia-di-ruolo-2027', { maxRedirects: 0 });
	expect(risposta.status()).toBe(303);
	const verso = new URL(risposta.headers()['location'], risposta.url());
	expect(verso.pathname + verso.search).toBe('/?avviso=evento');

	await page.getByRole('button', { name: 'Apri le iscrizioni' }).click();
	await expect(page.getByText('Evento ora in stato "Aperto".')).toBeVisible();
	await expect(page.getByText('Stato: Aperto')).toBeVisible();

	// L'elenco degli organizzatori e la pagina pubblica lo mostrano
	await page.goto('/organizzatori');
	await expect(page.getByRole('link', { name: 'Duemiglia di Ruolo 2027' })).toBeVisible();
	// Con un solo evento aperto la pagina iniziale porta dritti al suo modulo
	await page.goto('/');
	await expect(page).toHaveURL(/\/e\/duemiglia-di-ruolo-2027$/);
	await expect(page.getByRole('heading', { name: 'Duemiglia di Ruolo 2027' })).toBeVisible();
	await expect(page.getByText('Iscrizioni aperte')).toBeVisible();
});

test('il modulo segnala gli errori e la modifica salva', async ({ page }) => {
	await entraCome(page, 'orga');
	await page.goto('/organizzatori/eventi/nuovo');
	await page.getByLabel("Nome dell'evento").fill('Evento sbagliato');
	await page.getByLabel('Inizio').fill('2099-05-01T10:00');
	await page.getByLabel('Fine').fill('2099-05-01T09:00');
	await page.getByLabel('Apertura delle iscrizioni').fill('2099-04-01T09:00');
	await page.getByLabel('Chiusura delle iscrizioni').fill('2099-04-02T09:00');
	await clicConCaricamento(page, page.getByRole('button', { name: "Crea l'evento" }));
	await expect(page.getByRole('alert')).toContainText('Controlla i campi segnati in rosso.');
	await expect(page.getByText("La fine deve venire dopo l'inizio.")).toBeVisible();
	// I valori scritti restano nel modulo
	await expect(page.getByLabel("Nome dell'evento")).toHaveValue('Evento sbagliato');

	await page.getByLabel('Fine').fill('2099-05-01T13:00');
	await clicConCaricamento(page, page.getByRole('button', { name: "Crea l'evento" }));
	await expect(page).toHaveURL(/\/organizzatori\/eventi\/\d+$/);

	await page.getByRole('link', { name: 'Modifica' }).click();
	await expect(page.getByLabel("Nome dell'evento")).toHaveValue('Evento sbagliato');
	await page.getByLabel("Nome dell'evento").fill('Evento corretto');
	await page.getByLabel('Posti').fill('20');
	await clicConCaricamento(page, page.getByRole('button', { name: 'Salva le modifiche' }));
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Evento corretto');
	await expect(page.getByText('Posti: 20')).toBeVisible();
});

test('uno slug già usato viene rifiutato e solo l’amministratore archivia', async ({ page }) => {
	await entraCome(page, 'orga');
	await page.goto('/organizzatori/eventi/nuovo');
	await page.getByLabel("Nome dell'evento").fill('Doppione');
	await page.getByLabel('Indirizzo della pagina').fill('duemiglia-di-ruolo-2027');
	await page.getByLabel('Inizio').fill('2099-06-01T10:00');
	await page.getByLabel('Fine').fill('2099-06-01T13:00');
	await page.getByLabel('Apertura delle iscrizioni').fill('2099-05-01T09:00');
	await page.getByLabel('Chiusura delle iscrizioni').fill('2099-05-30T09:00');
	await clicConCaricamento(page, page.getByRole('button', { name: "Crea l'evento" }));
	await expect(page.getByText('Questo indirizzo è già usato da un altro evento.')).toBeVisible();

	// Chiude il primo evento, lo conclude e prova ad archiviarlo da organizzatore
	await page.goto('/organizzatori');
	await page.getByRole('link', { name: 'Duemiglia di Ruolo 2027' }).click();
	await page.getByRole('button', { name: 'Chiudi le iscrizioni' }).click();
	await expect(page.getByText('Stato: Chiuso')).toBeVisible();
	await page.getByRole('button', { name: 'Segna come concluso' }).click();
	await expect(page.getByText('Stato: Concluso')).toBeVisible();
	// Archiviare (cancellando i dati) è solo dell'amministratore
	await expect(page.getByRole('button', { name: /Archivia/ })).toHaveCount(0);
	await expect(page.getByText("spetta all'amministratore")).toBeVisible();
	await page.getByRole('button', { name: 'Esci' }).click();

	await entraCome(page, 'admin');
	await page.getByRole('link', { name: 'Duemiglia di Ruolo 2027' }).click();
	await page.getByLabel('Sì, cancella adesso i dati di questo evento').check();
	await page.getByRole('button', { name: 'Archivia e cancella i dati' }).click();
	await expect(
		page.getByText('Evento archiviato: cancellate 0 iscrizioni e 0 email.')
	).toBeVisible();
	await expect(page.getByText('Stato: Archiviato')).toBeVisible();
	await page.goto('/organizzatori');
	await expect(page.getByRole('link', { name: 'Duemiglia di Ruolo 2027' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Mostra anche gli eventi archiviati' }).click();
	await expect(page.getByRole('link', { name: 'Duemiglia di Ruolo 2027' })).toBeVisible();
});

test('il QR code è riservato agli organizzatori', async ({ request }) => {
	const risposta = await request.get('/organizzatori/eventi/1/qr.png', { maxRedirects: 0 });
	expect(risposta.status()).toBe(303);
	expect(risposta.headers()['location']).toContain('/accesso');
});
