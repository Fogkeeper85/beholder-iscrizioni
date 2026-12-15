import type { Page } from '@playwright/test';
import {
	azzeraFinto,
	creaRigaFinta,
	eventoAperto,
	expect,
	nascitaPerEta,
	statoFinto,
	test
} from '../test/e2e';

/** Iscrizione pubblica (F2.2-F2.3): passo 1, percorsi A, B, D, stop, doppioni, posti esauriti. */

test.beforeEach(async ({ request }) => {
	await azzeraFinto(request);
});

async function passo1(page: Page, slug: string, chi: 'figlio' | 'me', nascita: string) {
	await page.goto(`/e/${slug}`);
	await page
		.getByLabel(chi === 'figlio' ? 'Mio figlio o mia figlia' : 'Me stesso o me stessa')
		.check();
	await page.getByLabel('Data di nascita di chi parteciperà').fill(nascita);
	await page.getByRole('button', { name: 'Continua' }).click();
}

test('un genitore iscrive il figlio (percorso A) e riceve l’email con il link', async ({
	page,
	request
}) => {
	await creaRigaFinta(request, 'Eventi', eventoAperto('prova-a', { Note: 'NOTA-RISERVATA' }));
	await page.goto('/e/prova-a');
	await expect(page.getByText('dagli 8 anni, aperto anche agli adulti')).toBeVisible();
	await passo1(page, 'prova-a', 'figlio', nascitaPerEta(10));

	await expect(page.getByText('Stai iscrivendo tuo figlio o tua figlia')).toBeVisible();
	await expect(page.getByText("(10 anni il giorno dell'evento)")).toBeVisible();
	// Le note per gli organizzatori non arrivano mai al browser
	expect(await page.content()).not.toContain('NOTA-RISERVATA');

	// Invio a vuoto: errori campo per campo, nessuna riga
	await page.getByRole('button', { name: "Invia l'iscrizione" }).click();
	await expect(page.getByRole('alert')).toContainText('Controlla i campi segnati in rosso.');
	await expect(page.getByText('Compila questo campo.').first()).toBeVisible();
	expect((await statoFinto(request)).elenchi.Iscrizioni).toHaveLength(0);

	await page.getByLabel('Nome del partecipante', { exact: true }).fill('Leo');
	await page.getByLabel('Cognome del partecipante', { exact: true }).fill('Rossi');
	await page.getByRole('radio', { name: 'Mai' }).check();
	await page.getByLabel('Nome del genitore', { exact: true }).fill('Anna');
	await page.getByLabel('Cognome del genitore', { exact: true }).fill('Rossi');
	await page.getByLabel('Email del genitore').fill('anna.rossi@esempio.it');
	await page.getByLabel('Cellulare del genitore').fill('333 1234567');
	await page.getByLabel('Sì, autorizzo').check();
	await page.getByLabel('Solo per l’archivio interno, senza pubblicazione').check();
	await page.getByLabel('Lo ritiro io o la persona che indico sotto').check();
	await page.getByLabel("Ho letto l'informativa e acconsento").check();
	await page.getByLabel('Dichiaro di esercitare la responsabilità genitoriale').check();
	await page.getByRole('button', { name: "Invia l'iscrizione" }).click();

	await expect(page).toHaveURL(/\/e\/prova-a\/inviata\?percorso=A$/);
	await expect(
		page.getByRole('heading', { name: 'Quasi fatto: ora controlla la posta' })
	).toBeVisible();

	const stato = await statoFinto(request);
	expect(stato.elenchi.Iscrizioni).toHaveLength(1);
	const riga = stato.elenchi.Iscrizioni[0].fields;
	expect(riga).toMatchObject({
		Stato: 'In attesa di conferma',
		Percorso: 'A genitore',
		NomePartecipante: 'Leo',
		EmailGenitore: 'anna.rossi@esempio.it',
		Delegato: null
	});
	expect(stato.posta).toHaveLength(1);
	expect(stato.posta[0]).toMatchObject({
		a: ['anna.rossi@esempio.it'],
		cartella: 'inviata',
		categorie: ['Beholder: prova-a']
	});
	expect(stato.posta[0].html).toContain(`http://localhost:4173/conferma/${String(riga.Title)}`);

	// La stessa persona una seconda volta: niente doppione
	await passo1(page, 'prova-a', 'figlio', nascitaPerEta(10));
	// Si legge il campo solo a passo 2 comparso: subito dopo l'invio il modulo del passo 1 è
	// già svuotato da enhance e non ancora sostituito
	await expect(page.getByText('Stai iscrivendo tuo figlio o tua figlia')).toBeVisible();
	await expect(page.locator('input[name="dataNascita"]')).toHaveValue(nascitaPerEta(10));
	await page.getByLabel('Nome del partecipante', { exact: true }).fill('leo');
	await page.getByLabel('Cognome del partecipante', { exact: true }).fill('ROSSI');
	await page.getByRole('radio', { name: 'Mai' }).check();
	await page.getByLabel('Nome del genitore', { exact: true }).fill('Anna');
	await page.getByLabel('Cognome del genitore', { exact: true }).fill('Rossi');
	await page.getByLabel('Email del genitore').fill('anna.rossi@esempio.it');
	await page.getByLabel('Cellulare del genitore').fill('333 1234567');
	await page.getByLabel('Sì, autorizzo').check();
	await page.getByLabel('Solo per l’archivio interno, senza pubblicazione').check();
	await page.getByLabel('Lo ritiro io o la persona che indico sotto').check();
	await page.getByLabel("Ho letto l'informativa e acconsento").check();
	await page.getByLabel('Dichiaro di esercitare la responsabilità genitoriale').check();
	await page.getByRole('button', { name: "Invia l'iscrizione" }).click();
	await expect(page.getByRole('alert')).toContainText("Per questa persona c'è già un'iscrizione");
	expect((await statoFinto(request)).posta).toHaveLength(1);
});

test('un ragazzo di 15 anni si iscrive da solo (percorso B): il link va al genitore', async ({
	page,
	request
}) => {
	await creaRigaFinta(request, 'Eventi', eventoAperto('prova-b'));
	await passo1(page, 'prova-b', 'me', nascitaPerEta(15));
	await expect(page.getByText('Stai iscrivendo te stesso o te stessa')).toBeVisible();

	await page.getByLabel('Il tuo nome', { exact: true }).fill('Giulia');
	await page.getByLabel('Il tuo cognome', { exact: true }).fill('Verdi');
	await page.getByLabel('La tua email').fill('giulia@esempio.it');
	await page.getByLabel('Qualche volta').check();
	await page.getByLabel('Nome del tuo genitore', { exact: true }).fill('Paolo');
	await page.getByLabel('Cognome del tuo genitore', { exact: true }).fill('Verdi');
	await page.getByLabel('Email del tuo genitore').fill('giulia@esempio.it');
	await page.getByLabel('Cellulare del tuo genitore').fill('+39 340 7654321');
	await page.getByLabel("Ho letto l'informativa e acconsento").check();
	await page
		.getByLabel("I dati del genitore sono veri e lo avviso io dell'email in arrivo")
		.check();
	await page.getByRole('button', { name: "Invia l'iscrizione" }).click();
	await expect(
		page.getByText('Questa è la tua email: serve quella del tuo genitore.')
	).toBeVisible();
	// I valori scritti restano nel modulo
	await expect(page.getByLabel('Il tuo nome', { exact: true })).toHaveValue('Giulia');

	await page.getByLabel('Email del tuo genitore').fill('paolo.verdi@esempio.it');
	await page.getByRole('button', { name: "Invia l'iscrizione" }).click();
	await expect(page).toHaveURL(/\/e\/prova-b\/inviata\?percorso=B$/);
	await expect(page.getByText('Avvisalo tu')).toBeVisible();

	const stato = await statoFinto(request);
	expect(stato.elenchi.Iscrizioni[0].fields).toMatchObject({
		Percorso: 'B ragazzo 14-17',
		EmailRagazzo: 'giulia@esempio.it',
		EmailGenitore: 'paolo.verdi@esempio.it'
	});
	expect(stato.posta[0].a).toEqual(['paolo.verdi@esempio.it']);
	expect(stato.posta[0].oggetto).toContain('serve la tua autorizzazione');
});

test('un adulto si iscrive (percorso D) e conferma la propria email', async ({ page, request }) => {
	await creaRigaFinta(request, 'Eventi', eventoAperto('prova-d'));
	await passo1(page, 'prova-d', 'me', nascitaPerEta(40));

	await page.getByLabel('Il tuo nome', { exact: true }).fill('Marco');
	await page.getByLabel('Il tuo cognome', { exact: true }).fill('Bianchi');
	await page.getByLabel('La tua email').fill('marco@esempio.it');
	await page.getByLabel('Il tuo cellulare').fill('3331234567');
	await page.getByLabel('Spesso').check();
	await page.getByLabel('No, non pubblicate immagini in cui compaio').check();
	await page.getByLabel("Ho letto l'informativa e acconsento").check();
	await page.getByRole('button', { name: "Invia l'iscrizione" }).click();
	await expect(page).toHaveURL(/\/e\/prova-d\/inviata\?percorso=D$/);

	const stato = await statoFinto(request);
	expect(stato.elenchi.Iscrizioni[0].fields).toMatchObject({
		Percorso: 'D adulto',
		Cellulare: '3331234567',
		FotoVideo: 'No, non pubblicate immagini in cui compaio'
	});
	expect(stato.posta[0].a).toEqual(['marco@esempio.it']);
});

test('il passo 1 ferma chi non può iscriversi, con il motivo', async ({ page, request }) => {
	await creaRigaFinta(request, 'Eventi', eventoAperto('solo-ragazzi', { AdultiAmmessi: false }));

	await passo1(page, 'solo-ragazzi', 'figlio', nascitaPerEta(6));
	await expect(page.getByRole('alert')).toContainText(
		"Questo evento è per partecipanti dagli 8 anni in su: il giorno dell'evento avrà 6 anni."
	);

	await passo1(page, 'solo-ragazzi', 'me', nascitaPerEta(12));
	await expect(page.getByRole('alert')).toContainText(
		'Sotto i 14 anni deve iscriverti un genitore'
	);

	await passo1(page, 'solo-ragazzi', 'me', nascitaPerEta(30));
	await expect(page.getByRole('alert')).toContainText('fino a 17 anni compiuti');
	// I valori del passo 1 restano
	await expect(page.getByLabel('Me stesso o me stessa')).toBeChecked();
});

test('con i posti esauriti avvisa della lista d’attesa', async ({ page, request }) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('pieno', { PostiMax: 1 }));
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'ABCDEFGH',
		EventoLookupId: id,
		Stato: 'Confermata'
	});
	await page.goto('/e/pieno');
	await expect(
		page.getByText("I posti sono esauriti: chi si iscrive ora va in lista d'attesa")
	).toBeVisible();
});

test('la pagina iniziale porta dritti all’unico evento aperto', async ({ page, request }) => {
	await creaRigaFinta(request, 'Eventi', eventoAperto('unico'));
	await page.goto('/');
	await expect(page).toHaveURL(/\/e\/unico$/);

	await creaRigaFinta(request, 'Eventi', eventoAperto('secondo'));
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Evento unico' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Evento secondo' })).toBeVisible();
	await expect(page.getByText('Per partecipanti dagli 8 anni').first()).toBeVisible();
});
