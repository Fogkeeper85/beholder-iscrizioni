import { defineConfig, devices } from '@playwright/test';

// Se è impostata, usa un Chromium già installato invece di quello scaricato da
// `npm run test:e2e:install` (utile negli ambienti in cui i browser sono preinstallati).
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

export default defineConfig({
	webServer: {
		// Nei test l'app non parla con Microsoft: scripts/e2e-server.mjs avvia il finto servizio
		// Graph + Entra locale e poi l'app con le variabili del tenant finte.
		command: 'npm run build && node scripts/e2e-server.mjs',
		port: 4173
	},
	testMatch: '**/*.e2e.{ts,js}',
	// I test condividono lo stesso server: uno alla volta, in ordine.
	workers: 1,
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } }
		}
	]
});
