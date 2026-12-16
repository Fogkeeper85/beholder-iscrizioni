import {
	azzeraFinto,
	creaRigaFinta,
	entraCome,
	eventoAperto,
	expect,
	nascitaPerEta,
	statoFinto,
	test
} from '../test/e2e';
import { DA_SOLO, FOTO_MINORE, RITIRO } from '../lib/modulo/campi';

/** Registro delle iscrizioni e presenze per gli organizzatori (F3.1-F3.3). */

test.beforeEach(async ({ request }) => {
	await azzeraFinto(request);
});

test('il registro mostra, filtra e gestisce le iscrizioni', async ({ page, request }) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('registro', { PostiMax: 1 }));
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'LEOROSSI',
		EventoLookupId: id,
		Stato: 'Confermata',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		DataNascita: `${nascitaPerEta(10)}T12:00:00Z`,
		NomeGenitore: 'Anna',
		CognomeGenitore: 'Rossi',
		EmailGenitore: 'anna@esempio.it',
		CellGenitore: '333 1234567',
		DataIscrizione: '2026-12-10T10:00:00Z',
		DataConferma: '2026-12-10T11:00:00Z'
	});
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'MARCOBIA',
		EventoLookupId: id,
		Stato: "Lista d'attesa",
		Percorso: 'D adulto',
		NomePartecipante: 'Marco',
		CognomePartecipante: 'Bianchi',
		DataNascita: `${nascitaPerEta(30)}T12:00:00Z`,
		EmailRagazzo: 'marco@esempio.it',
		DataIscrizione: '2026-12-11T10:00:00Z',
		DataConferma: '2026-12-11T11:00:00Z'
	});
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'GIULIAVE',
		EventoLookupId: id,
		Stato: 'In attesa di conferma',
		Percorso: 'B ragazzo 14-17',
		NomePartecipante: 'Giulia',
		CognomePartecipante: 'Verdi',
		DataNascita: `${nascitaPerEta(15)}T12:00:00Z`,
		NomeGenitore: 'Paola',
		CognomeGenitore: 'Verdi',
		EmailGenitore: 'paola@esempio.it',
		DataIscrizione: '2026-12-12T10:00:00Z'
	});

	await entraCome(page, 'orga');
	await page.goto(`/organizzatori/eventi/${id}`);
	await expect(page.getByText("1 in lista d'attesa · 1 da confermare")).toBeVisible();
	await page.getByRole('link', { name: 'Apri il registro' }).click();

	// Elenco: confermate, poi lista d'attesa con la posizione, poi da confermare
	await expect(page.getByRole('heading', { name: 'Iscrizioni', level: 1 })).toBeVisible();
	await expect(page.getByText('posto occupato su 1')).toBeVisible();
	const nomi = page.locator('.registro .nome');
	await expect(nomi).toHaveText(['Leo Rossi', 'Marco Bianchi', 'Giulia Verdi']);
	await expect(page.getByText("Lista d'attesa n. 1")).toBeVisible();
	await expect(
		page.getByText('10 anni · iscritto da un genitore · genitore: Anna Rossi')
	).toBeVisible();

	// Filtro per stato e ricerca (anche per nome del genitore)
	await page.getByRole('link', { name: "Lista d'attesa (1)" }).click();
	await expect(nomi).toHaveText(['Marco Bianchi']);
	await page.getByRole('link', { name: 'Tutte (3)' }).click();
	await page.getByLabel('Cerca per nome, genitore o codice').fill('paola');
	await expect(nomi).toHaveText(['Giulia Verdi']);
	await page.getByLabel('Cerca per nome, genitore o codice').fill('');

	// Dettaglio: dati del modulo, contatti cliccabili, note
	await page.getByRole('link', { name: /Leo Rossi/ }).click();
	await expect(page.getByRole('heading', { name: 'Leo Rossi' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'anna@esempio.it' })).toHaveAttribute(
		'href',
		'mailto:anna@esempio.it'
	);
	await expect(page.getByRole('link', { name: '333 1234567' })).toHaveAttribute(
		'href',
		'tel:3331234567'
	);
	await page.getByLabel('Note per gli organizzatori').fill('Telefonato alla mamma.');
	await page.getByRole('button', { name: 'Salva le note' }).click();
	await expect(page.getByText('Note salvate.')).toBeVisible();
	await expect(page.getByLabel('Note per gli organizzatori')).toHaveValue('Telefonato alla mamma.');

	// Da verificare e ritorno: il posto resta suo
	await page.getByRole('button', { name: 'Segna da verificare' }).click();
	await expect(page.getByText('Iscrizione segnata da verificare.')).toBeVisible();
	await expect(page.locator('.stato')).toHaveText('Da verificare');
	await page.getByRole('button', { name: 'Verifica fatta' }).click();
	await expect(page.locator('.stato')).toHaveText('Confermata');

	// Annullare: serve il nome di chi annulla, che va nell'email alla famiglia
	await page.getByRole('button', { name: "Annulla l'iscrizione di Leo Rossi" }).click();
	await expect(page.locator('.stato')).toHaveText('Confermata');
	await page.getByLabel('Il tuo nome').fill('Mario');
	await page.getByRole('button', { name: "Annulla l'iscrizione di Leo Rossi" }).click();
	await expect(
		page.getByText(
			"Iscrizione annullata. Email di avviso inviata a anna@esempio.it. Dalla lista d'attesa è entrato: Marco Bianchi"
		)
	).toBeVisible();
	await expect(page.locator('.stato')).toHaveText('Annullata');
	await expect(page.getByRole('button', { name: /Annulla l'iscrizione/ })).toHaveCount(0);

	const stato = await statoFinto(request);
	const riga = (codice: string) =>
		stato.elenchi.Iscrizioni.find((r) => r.fields.Title === codice)?.fields;
	expect(riga('LEOROSSI')).toMatchObject({
		Stato: 'Annullata',
		Note: 'Telefonato alla mamma.',
		OperatoreModifica: 'Orga Finta'
	});
	expect(riga('MARCOBIA')).toMatchObject({ Stato: 'Confermata', OperatoreModifica: 'automatico' });
	expect(stato.posta.map((p) => p.a)).toEqual([['anna@esempio.it'], ['marco@esempio.it']]);
	expect(stato.posta[0].oggetto).toBe('Iscrizione annullata: Leo a Evento registro');
	expect(stato.posta[0].html).toContain('è stata annullata da Mario');
});

test('il registro è riservato agli organizzatori', async ({ request }) => {
	const risposta = await request.get('/organizzatori/eventi/1/iscrizioni', { maxRedirects: 0 });
	expect(risposta.status()).toBe(303);
	expect(risposta.headers()['location']).toContain('/accesso');
});

test('presenze: chi ha il posto, con uscita e foto, e il segno di presenza', async ({
	page,
	request
}) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('presenze', { PostiMax: 2 }));
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'LEOROSSI',
		EventoLookupId: id,
		Stato: 'Confermata',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		DataNascita: `${nascitaPerEta(10)}T12:00:00Z`,
		NomeGenitore: 'Anna',
		CognomeGenitore: 'Rossi',
		CellGenitore: '333 1234567',
		FineEvento: RITIRO,
		Delegato: 'Nonna Pina',
		FotoVideo: FOTO_MINORE[2],
		DataConferma: '2026-12-10T11:00:00Z'
	});
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'GIULIAVE',
		EventoLookupId: id,
		Stato: 'Confermata',
		Percorso: 'B ragazzo 14-17',
		NomePartecipante: 'Giulia',
		CognomePartecipante: 'Verdi',
		DataNascita: `${nascitaPerEta(15)}T12:00:00Z`,
		FineEvento: DA_SOLO,
		FotoVideo: FOTO_MINORE[0],
		DataConferma: '2026-12-11T11:00:00Z'
	});
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'MARCOBIA',
		EventoLookupId: id,
		Stato: "Lista d'attesa",
		Percorso: 'D adulto',
		NomePartecipante: 'Marco',
		CognomePartecipante: 'Bianchi',
		DataConferma: '2026-12-12T11:00:00Z'
	});

	await entraCome(page, 'orga');
	await page.goto(`/organizzatori/eventi/${id}`);
	await page.getByRole('link', { name: 'Presenze', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Presenze', level: 1 })).toBeVisible();
	await expect(page.locator('.conteggio')).toHaveText('Presenti 0 su 2');
	// Solo chi ha il posto, per cognome
	await expect(page.locator('.presenze .nome')).toHaveText(['Leo Rossi', 'Giulia Verdi']);
	await expect(page.getByText('Uscita: lo/la ritira Nonna Pina (delegato/a)')).toBeVisible();
	await expect(page.getByText('Uscita: torna a casa da solo/a')).toBeVisible();
	await expect(page.getByText('Foto e video: no', { exact: true })).toBeVisible();
	await expect(page.getByRole('link', { name: '333 1234567' })).toHaveAttribute(
		'href',
		'tel:3331234567'
	);

	const riga = async () =>
		(await statoFinto(request)).elenchi.Iscrizioni.find((r) => r.fields.Title === 'LEOROSSI')
			?.fields;

	// Un tocco: presente subito, salvato in SharePoint con chi l'ha segnato
	await page.getByRole('button', { name: 'Leo Rossi: non ancora arrivato' }).click();
	await expect(page.getByRole('button', { name: 'Leo Rossi: presente' })).toBeVisible();
	await expect(page.locator('.conteggio')).toHaveText('Presenti 1 su 2');
	await expect.poll(async () => (await riga())?.Presente).toBe(true);
	expect((await riga())?.OperatoreModifica).toBe('Orga Finta');

	// Ricaricando resta; un altro tocco la toglie
	await page.reload();
	await expect(page.locator('.conteggio')).toHaveText('Presenti 1 su 2');
	await page.getByRole('button', { name: 'Leo Rossi: presente' }).click();
	await expect(page.locator('.conteggio')).toHaveText('Presenti 0 su 2');
	await expect.poll(async () => (await riga())?.Presente).toBe(false);
});

test('l’amministratore cancella in anticipo i dati di un’iscrizione senza posto', async ({
	page,
	request
}) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('cancella'));
	const annullata = await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'ANNULLAT',
		EventoLookupId: id,
		Stato: 'Annullata',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		CognomePartecipante: 'Rossi',
		EmailGenitore: 'anna@esempio.it'
	});
	const confermata = await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'CONFERMA',
		EventoLookupId: id,
		Stato: 'Confermata',
		Percorso: 'A genitore',
		NomePartecipante: 'Giulia',
		CognomePartecipante: 'Verdi',
		DataConferma: '2026-12-10T11:00:00Z'
	});

	// L'organizzatore non vede la cancellazione
	await entraCome(page, 'orga');
	await page.goto(`/organizzatori/eventi/${id}/iscrizioni/${annullata}`);
	await expect(page.getByRole('heading', { name: 'Cancellare i dati' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Esci' }).click();

	// L'amministratore sì, ma non per chi ha il posto
	await entraCome(page, 'admin');
	await page.goto(`/organizzatori/eventi/${id}/iscrizioni/${confermata}`);
	await expect(page.getByText('prima annullala')).toBeVisible();
	await page.goto(`/organizzatori/eventi/${id}/iscrizioni/${annullata}`);
	await page.getByLabel('Sì, cancella per sempre i dati di Leo Rossi').check();
	await page.getByRole('button', { name: 'Cancella i dati' }).click();
	await expect(page).toHaveURL(/\/iscrizioni\?cancellata=0$/);
	await expect(page.getByText("Dati dell'iscrizione cancellati")).toBeVisible();
	await expect(page.locator('.registro .nome')).toHaveText(['Giulia Verdi']);

	const stato = await statoFinto(request);
	expect(stato.elenchi.Iscrizioni.map((r) => r.fields.Title)).toEqual(['CONFERMA']);
});

test('la guida per gli organizzatori è nell’app', async ({ page }) => {
	await entraCome(page, 'orga');
	await page.getByRole('link', { name: 'Guida per gli organizzatori' }).click();
	await expect(page.getByRole('heading', { name: 'Guida', level: 1 })).toBeVisible();
	await expect(page.getByRole('heading', { name: "L'app sul telefono" })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Gestire le iscrizioni' })).toBeVisible();
});
