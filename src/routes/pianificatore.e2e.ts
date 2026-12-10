import { expect, test } from '@playwright/test';
import { azzeraFinto, creaRigaFinta, entraCome, eventoAperto, statoFinto } from '../test/e2e';

/** Pianificatore (F2.5): l'amministratore lo esegue dalla pagina di stato, come nel collaudo. */

test('dalla pagina di stato si esegue un giro: parte il promemoria', async ({ page, request }) => {
	await azzeraFinto(request);
	const id = await creaRigaFinta(request, 'Eventi', eventoAperto('giro'));
	await creaRigaFinta(request, 'Iscrizioni', {
		Title: 'PPPPQQQQ',
		EventoLookupId: id,
		Stato: 'In attesa di conferma',
		Percorso: 'D adulto',
		NomePartecipante: 'Marco',
		CognomePartecipante: 'Bianchi',
		EmailRagazzo: 'marco@esempio.it',
		DataIscrizione: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()
	});

	await entraCome(page, 'admin');
	await page.goto('/amministrazione/stato');
	await expect(page.getByText("Nessun giro dall'ultimo avvio dell'app.")).toBeVisible();
	await page.getByRole('button', { name: 'Esegui adesso un giro' }).click();
	await expect(page.getByText('Giro eseguito adesso.')).toBeVisible();
	await expect(page.getByText('1 promemoria inviati, 0 iscrizioni scadute')).toBeVisible();

	const stato = await statoFinto(request);
	expect(stato.posta).toHaveLength(1);
	expect(stato.posta[0].oggetto).toBe('Promemoria: conferma la tua iscrizione a Evento giro');
	expect(stato.posta[0].html).toContain('http://localhost:4173/conferma/PPPPQQQQ');
});

test('un organizzatore non può eseguire il giro', async ({ page }) => {
	await entraCome(page, 'orga');
	const risposta = await page.request.post('/amministrazione/stato?/giro', {
		form: {},
		headers: { origin: 'http://localhost:4173' }
	});
	expect(risposta.status()).toBe(403);
});
