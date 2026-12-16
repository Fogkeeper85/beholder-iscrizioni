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
import type { Page } from '@playwright/test';

/** Tavoli (F4): creazione, proposta per età, correzioni a mano, liste. */

test.beforeEach(async ({ request }) => {
	await azzeraFinto(request);
});

async function nuovoTavolo(page: Page, nome: string, posti: string, da: string, a: string) {
	const modulo = page.locator('form[action="?/crea"]');
	await modulo.getByLabel('Nome del tavolo').fill(nome);
	await modulo.getByLabel('Posti').fill(posti);
	await modulo.getByLabel('Età da').fill(da);
	await modulo.getByLabel('Età fino a').fill(a);
	await modulo.getByRole('button', { name: 'Aggiungi il tavolo' }).click();
	await expect(page.getByText(`Tavolo "${nome}" creato.`)).toBeVisible();
}

const riga = (page: Page, nome: string) => page.locator('.persone li').filter({ hasText: nome });

test('tavoli: proposta per età, correzioni a mano e liste', async ({ page, request }) => {
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('tavoli'));
	const persone: [string, string, number][] = [
		['Otto', 'Bassi', 8],
		['Nove', 'Corti', 9],
		['Dodici', 'Alti', 12],
		['Tredici', 'Lunghi', 13]
	];
	for (const [nome, cognome, eta] of persone) {
		await creaRigaFinta(request, 'Iscrizioni', {
			Title: `${nome.toUpperCase().padEnd(8, 'X').slice(0, 8)}`,
			EventoLookupId: id,
			Stato: 'Confermata',
			Percorso: 'A genitore',
			NomePartecipante: nome,
			CognomePartecipante: cognome,
			DataNascita: `${nascitaPerEta(eta)}T12:00:00Z`,
			FineEvento: 'Può tornare a casa da solo/a',
			DataConferma: '2026-12-10T11:00:00Z'
		});
	}
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'ATTESA01',
		EventoLookupId: id,
		Stato: "Lista d'attesa",
		NomePartecipante: 'In',
		CognomePartecipante: 'Attesa',
		DataConferma: '2026-12-11T11:00:00Z'
	});

	await entraCome(page, 'orga');
	await page.goto(`/organizzatori/eventi/${id}`);
	await page.getByRole('link', { name: 'Tavoli', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Tavoli', level: 1 })).toBeVisible();
	await expect(page.getByText('0 seduti su 4 con il posto · 4 senza tavolo')).toBeVisible();

	await nuovoTavolo(page, 'Piccoli', '2', '8', '10');
	await nuovoTavolo(page, 'Grandi', '2', '11', '17');

	// Proposta: ognuno al tavolo della sua età
	await page.getByRole('button', { name: 'Assegna per età chi non ha un tavolo' }).click();
	await expect(page.getByText('Assegnati 4.')).toBeVisible();
	const piccoli = page
		.locator('.tavolo')
		.filter({ has: page.getByRole('heading', { name: 'Piccoli' }) });
	const grandi = page
		.locator('.tavolo')
		.filter({ has: page.getByRole('heading', { name: 'Grandi' }) });
	await expect(piccoli.locator('.persona')).toHaveText([
		'Otto Bassi, 8 anni',
		'Nove Corti, 9 anni'
	]);
	await expect(grandi.locator('.persona')).toHaveText([
		'Dodici Alti, 12 anni',
		'Tredici Lunghi, 13 anni'
	]);

	// A mano: Nove senza tavolo; Dodici ai Piccoli; Tredici no, i Piccoli sono pieni
	await riga(page, 'Nove Corti').getByRole('combobox').selectOption({ label: 'Nessun tavolo' });
	await riga(page, 'Nove Corti').getByRole('button', { name: 'Sposta' }).click();
	await expect(page.getByText('Tolto dal tavolo.')).toBeVisible();
	await expect(page.getByText('3 seduti su 4 con il posto · 1 senza tavolo')).toBeVisible();
	await riga(page, 'Dodici Alti').getByRole('combobox').selectOption({ index: 0 });
	await riga(page, 'Dodici Alti').getByRole('button', { name: 'Sposta' }).click();
	await expect(page.getByText('Spostato.')).toBeVisible();
	await riga(page, 'Tredici Lunghi').getByRole('combobox').selectOption({ index: 0 });
	await riga(page, 'Tredici Lunghi').getByRole('button', { name: 'Sposta' }).click();
	await expect(page.getByText('Quel tavolo è pieno')).toBeVisible();

	// Modifica del tavolo
	await grandi.getByText('Modifica o cancella il tavolo').click();
	await grandi.getByLabel('Posti').fill('5');
	await grandi.getByRole('button', { name: 'Salva il tavolo' }).click();
	await expect(page.getByText('Tavolo "Grandi" salvato.')).toBeVisible();
	await expect(grandi.getByText('1 su 5 posti')).toBeVisible();

	// Liste per tavolo
	await page.getByRole('link', { name: 'Liste per tavolo' }).click();
	await expect(page.getByRole('heading', { name: 'Liste per tavolo' })).toBeVisible();
	await expect(page.getByRole('heading', { level: 2 })).toHaveText([
		'Piccoli',
		'Grandi',
		'Senza tavolo'
	]);
	await expect(page.getByRole('cell', { name: 'Nove Corti' })).toBeVisible();
	await expect(page.getByRole('cell', { name: 'torna a casa da solo/a' }).first()).toBeVisible();
	await page.getByRole('link', { name: '← Tavoli' }).click();

	// Ricominciare
	await page.getByLabel('Sì, togli tutti dai tavoli').check();
	await page.getByRole('button', { name: 'Togli tutti dai tavoli' }).click();
	await expect(page.getByText('Tolti dai tavoli: 3.')).toBeVisible();

	const stato = await statoFinto(request);
	expect(stato.elenchi.Tavoli.map((r) => r.fields.Title)).toEqual(['Piccoli', 'Grandi']);
	expect(stato.elenchi.Iscrizioni.every((r) => !r.fields.TavoloLookupId)).toBe(true);
});

test('le pagine dei tavoli sono riservate agli organizzatori', async ({ request }) => {
	for (const pagina of ['/organizzatori/eventi/1/tavoli', '/organizzatori/eventi/1/tavoli/liste']) {
		const risposta = await request.get(pagina, { maxRedirects: 0 });
		expect(risposta.status()).toBe(303);
	}
});
