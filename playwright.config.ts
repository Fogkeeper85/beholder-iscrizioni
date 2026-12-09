import { defineConfig, devices } from '@playwright/test';

// Se è impostata, usa un Chromium già installato invece di quello scaricato da
// `npm run test:e2e:install` (utile negli ambienti in cui i browser sono preinstallati).
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 4173,
		env: {
			// Nei test l'app non parla con Microsoft: le variabili del tenant restano vuote
			// e, dalla fase F1.2, le chiamate a Graph vanno a un finto servizio locale.
			ORIGIN: 'http://localhost:4173'
		}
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
