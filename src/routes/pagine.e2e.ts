import { expect, test } from '../test/e2e';

/** Pagine di base della fase F1.1: si aprono, hanno il titolo giusto e le intestazioni di sicurezza. */

test('la home mostra il titolo delle iscrizioni', async ({ page }) => {
	const risposta = await page.goto('/');
	expect(risposta?.status()).toBe(200);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Iscrizioni agli eventi');
	await expect(page).toHaveTitle('Iscrizioni – Amici del Beholder');
});

test('le risposte portano le intestazioni di sicurezza', async ({ request }) => {
	const risposta = await request.get('/');
	expect(risposta.headers()['x-frame-options']).toBe('DENY');
	expect(risposta.headers()['x-content-type-options']).toBe('nosniff');
	expect(risposta.headers()['content-security-policy']).toContain("default-src 'self'");
	expect(risposta.headers()['cache-control']).toBe('private, no-store');
});

test('il controllo di salute risponde ok', async ({ request }) => {
	const risposta = await request.get('/healthz');
	expect(risposta.status()).toBe(200);
	expect(await risposta.json()).toEqual({ status: 'ok' });
});

test('la pagina della privacy esiste', async ({ page }) => {
	await page.goto('/privacy');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Informativa sulla privacy');
});

test('il manifest e il robots.txt sono serviti', async ({ request }) => {
	const manifest = await request.get('/manifest.webmanifest');
	expect(manifest.status()).toBe(200);
	const contenuto = (await manifest.json()) as {
		short_name: string;
		start_url: string;
		display: string;
		icons: { src: string; sizes: string }[];
	};
	expect(contenuto.short_name).toBe('Beholder');
	// Installabile dal menu del browser (F3.5): si apre sugli eventi, a tutto schermo
	expect(contenuto.start_url).toBe('/organizzatori');
	expect(contenuto.display).toBe('standalone');
	expect(contenuto.icons.map((i) => i.sizes)).toEqual(
		expect.arrayContaining(['192x192', '512x512'])
	);
	for (const icona of contenuto.icons) {
		expect((await request.get(icona.src)).headers()['content-type']).toBe('image/png');
	}
	const robots = await request.get('/robots.txt');
	expect(await robots.text()).toContain('Disallow: /');
});
