/**
 * Genera le icone PNG dell'app a partire da static/icone/icona.svg, usando Chromium di Playwright.
 * Da eseguire solo quando cambia il disegno:  node scripts/genera-icone.mjs
 * (con PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH se Chromium è già installato altrove).
 *
 * Il disegno riempie tutto il quadrato e l'occhio sta entro il cerchio centrale
 * di raggio 40%: la stessa immagine vale quindi anche come icona "maskable".
 */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const cartella = join(import.meta.dirname, '..', 'static', 'icone');
const svg = readFileSync(join(cartella, 'icona.svg'), 'utf8');

const icone = [
	{ file: 'icona-192.png', lato: 192 },
	{ file: 'icona-512.png', lato: 512 },
	{ file: 'apple-touch-icon.png', lato: 180 }
];

const browser = await chromium.launch({
	executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined
});
const pagina = await browser.newPage({ deviceScaleFactor: 1 });

for (const { file, lato } of icone) {
	await pagina.setViewportSize({ width: lato, height: lato });
	await pagina.setContent(
		`<!doctype html><style>html,body{margin:0}svg{display:block;width:${lato}px;height:${lato}px}</style>${svg}`
	);
	await pagina.screenshot({ path: join(cartella, file) });
	console.log(`Creata ${file} (${lato}×${lato})`);
}

await browser.close();
