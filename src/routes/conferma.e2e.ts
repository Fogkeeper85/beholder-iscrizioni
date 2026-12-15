import {
	azzeraFinto,
	clicConCaricamento,
	creaRigaFinta,
	entraCome,
	eventoAperto,
	expect,
	statoFinto,
	test
} from '../test/e2e';

/** Pagina di conferma (F2.4): A, B, D, lista d'attesa e risalita, link non validi. */

test.beforeEach(async ({ request }) => {
	await azzeraFinto(request);
});

const GENITORE = {
	Stato: 'In attesa di conferma',
	Percorso: 'A genitore',
	NomePartecipante: 'Leo',
	CognomePartecipante: 'Rossi',
	DataNascita: '2016-05-10T12:00:00Z',
	Esperienza: 'Mai',
	NomeGenitore: 'Anna',
	CognomeGenitore: 'Rossi',
	EmailGenitore: 'anna@esempio.it',
	CellGenitore: '333 1234567',
	FotoVideo: 'Solo per l’archivio interno, senza pubblicazione',
	FineEvento: 'Lo ritiro io o la persona che indico sotto'
};

test('il genitore conferma dal link (percorso A) e riceve il riepilogo', async ({
	page,
	request
}) => {
	const id = await creaRigaFinta(
		request,
		'Eventi',
		eventoAperto('conferma-a', { CosaPortare: 'Matite e merenda' })
	);
	await creaRigaFinta(request, 'Iscrizioni', {
		...GENITORE,
		Title: 'AAAABBBB',
		EventoLookupId: id
	});

	await page.goto('/conferma/AAAABBBB');
	await expect(page.getByRole('heading', { name: "Conferma l'iscrizione" })).toBeVisible();
	await expect(page.getByText('Nome del partecipante', { exact: true })).toBeVisible();
	await expect(page.getByText('10/05/2016')).toBeVisible();

	await page.getByRole('button', { name: "Conferma l'iscrizione" }).click();
	await expect(page.getByRole('alert')).toContainText('Controlla i campi segnati in rosso.');
	await page.getByLabel("Confermo di aver fatto io l'iscrizione").check();
	await page.getByRole('button', { name: "Conferma l'iscrizione" }).click();

	await expect(page.getByText("L'iscrizione di Leo è confermata: il posto c'è.")).toBeVisible();
	// Dal collaudo del 14/12: spazio prima del luogo, verbo al plurale per le famiglie
	await expect(page.getByText(/\d · Palazzo Duemiglia/)).toBeVisible();
	await expect(page.getByText('Se non potete più venire scrivete a info@')).toBeVisible();
	const stato = await statoFinto(request);
	expect(stato.elenchi.Iscrizioni[0].fields).toMatchObject({
		Stato: 'Confermata',
		NomeConfermante: 'Anna Rossi'
	});
	expect(stato.posta).toHaveLength(1);
	expect(stato.posta[0].oggetto).toBe('Iscrizione confermata: Leo a Evento conferma-a');
	expect(stato.posta[0].html).toContain('Matite e merenda');

	// Riaprendo il link: nessun modulo, nessun dato personale oltre al nome
	await page.goto('/conferma/aaaabbbb');
	await expect(page.getByText("L'iscrizione di Leo è confermata")).toBeVisible();
	await expect(page.getByRole('button', { name: "Conferma l'iscrizione" })).toHaveCount(0);
	expect(await page.content()).not.toContain('anna@esempio.it');
});

test('il genitore autorizza l’iscrizione del ragazzo (percorso B)', async ({ page, request }) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('conferma-b'));
	await creaRigaFinta(request, 'Iscrizioni', {
		...GENITORE,
		Title: 'BBBBCCCC',
		EventoLookupId: id,
		Percorso: 'B ragazzo 14-17',
		NomePartecipante: 'Giulia',
		EmailRagazzo: 'giulia@esempio.it',
		FotoVideo: null,
		FineEvento: null
	});

	await page.goto('/conferma/BBBBCCCC');
	await expect(
		page.getByRole('heading', { name: "Autorizza l'iscrizione di Giulia" })
	).toBeVisible();
	await page.getByLabel('Il tuo nome e cognome (genitore)').fill('Anna Rossi');
	await page.getByLabel('Sì, autorizzo').check();
	await page.getByLabel("Sì, anche per i canali dell'associazione (sito, social)").check();
	await page.getByLabel('Può tornare a casa da solo/a').check();
	await page.getByLabel("Ho letto l'informativa e acconsento al trattamento dei dati").check();
	await page.getByLabel('Dichiaro di esercitare la responsabilità genitoriale').check();
	await page.getByRole('button', { name: "Autorizza l'iscrizione" }).click();

	await expect(page.getByText("L'iscrizione di Giulia è confermata")).toBeVisible();
	const stato = await statoFinto(request);
	expect(stato.elenchi.Iscrizioni[0].fields).toMatchObject({
		Stato: 'Confermata',
		NomeConfermante: 'Anna Rossi',
		FotoVideo: "Sì, anche per i canali dell'associazione (sito, social)",
		FineEvento: 'Può tornare a casa da solo/a',
		Autorizzato: true
	});
	expect(stato.posta[0].a).toEqual(['anna@esempio.it', 'giulia@esempio.it']);
});

test('posti finiti: lista d’attesa; con più posti risale da sola', async ({ page, request }) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('pieno', { PostiMax: 1 }));
	await creaRigaFinta(request, 'Iscrizioni', {
		...GENITORE,
		Title: 'CCCCDDDD',
		EventoLookupId: id,
		Stato: 'Confermata'
	});
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'DDDDEEEE',
		EventoLookupId: id,
		Stato: 'In attesa di conferma',
		Percorso: 'D adulto',
		NomePartecipante: 'Marco',
		CognomePartecipante: 'Bianchi',
		EmailRagazzo: 'marco@esempio.it'
	});

	await page.goto('/conferma/DDDDEEEE');
	await page.getByLabel('Confermo di essermi iscritto io').check();
	await page.getByRole('button', { name: "Conferma l'iscrizione" }).click();
	await expect(
		page.getByText("I posti sono già tutti presi: la tua iscrizione è in lista d'attesa.")
	).toBeVisible();

	// Un organizzatore porta i posti a 2: Marco passa a Confermata e riceve l'email
	await entraCome(page, 'orga');
	await page.goto(`/organizzatori/eventi/${id}/modifica`);
	await expect(page.getByLabel('Posti')).toHaveValue('1');
	await page.getByLabel('Posti').clear();
	await page.getByLabel('Posti').fill('2');
	await expect(page.getByLabel('Posti')).toHaveValue('2');
	await clicConCaricamento(page, page.getByRole('button', { name: 'Salva le modifiche' }));
	await expect(page.getByText('Posti: 2')).toBeVisible();

	await page.goto('/conferma/DDDDEEEE');
	await expect(page.getByText("La tua iscrizione è confermata: il posto c'è.")).toBeVisible();
	const stato = await statoFinto(request);
	expect(stato.posta.map((p) => p.oggetto)).toEqual([
		"Lista d'attesa: Evento pieno",
		'Si è liberato un posto: Evento pieno'
	]);

	// Con iscrizioni presenti l'indirizzo dell'evento non si cambia più
	await page.goto(`/organizzatori/eventi/${id}/modifica`);
	await page.getByLabel('Indirizzo della pagina').fill('altro-indirizzo');
	await clicConCaricamento(page, page.getByRole('button', { name: 'Salva le modifiche' }));
	await expect(page.getByText("L'indirizzo non si può più cambiare")).toBeVisible();
});

test('un codice inesistente mostra un messaggio e avvisa info@', async ({ page, request }) => {
	await page.goto('/conferma/ZZZZZZZZ');
	await expect(page.getByRole('heading', { name: 'Link non valido' })).toBeVisible();
	await page.goto('/conferma/non-valido');
	await expect(page.getByRole('heading', { name: 'Link non valido' })).toBeVisible();

	const { posta } = await statoFinto(request);
	expect(posta).toHaveLength(1);
	expect(posta[0]).toMatchObject({
		a: ['info@finto.test'],
		oggetto: '[App iscrizioni] Avviso: link di conferma non validi'
	});
	expect(posta[0].html).toContain('codice ZZZZZZZZ');
});
