/**
 * Genera le icone PNG dell'app: il logo (src/lib/assets/tema/logo.webp, il Beholder nel bollino
 * con il bordo oro) su fondo di legno scuro con la luce calda della locanda, usando Chromium di
 * Playwright. Da eseguire solo quando cambia il logo:  node scripts/genera-icone.mjs
 * (con PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH se Chromium è già installato altrove).
 *
 * Il logo occupa il 76% del lato ed è centrato: sta dentro il cerchio centrale di raggio 40%,
 * quindi la stessa immagine vale anche come icona "maskable".
 */
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const radice = join(import.meta.dirname, '..');
const cartella = join(radice, 'static', 'icone');
const logo = readFileSync(join(radice, 'src', 'lib', 'assets', 'tema', 'logo.webp')).toString(
	'base64'
);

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
		`<!doctype html><style>
			html,body{margin:0}
			div{width:${lato}px;height:${lato}px;display:grid;place-items:center;
				background:radial-gradient(circle at 50% 40%,#6b4426,#2a180d 72%)}
			img{width:76%;height:76%}
		</style><div><img src="data:image/webp;base64,${logo}" alt=""></div>`
	);
	await pagina.waitForFunction(() => document.querySelector('img')?.complete);
	await pagina.screenshot({ path: join(cartella, file) });
	console.log(`Creata ${file} (${lato}×${lato})`);
}

await browser.close();
