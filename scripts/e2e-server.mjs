// Server per i test end-to-end (playwright.config.ts): avvia il finto servizio Graph + Entra
// sulla porta 4800 e poi l'app compilata (`npm run preview`) con le variabili del tenant finte.
// Node esegue direttamente il file TypeScript del finto servizio (solo sintassi cancellabile).
//
// Lo stato del finto servizio si può leggere e azzerare dai test tramite i percorsi /_prova/…
// (vedi finto-graph.ts).

import { spawn } from 'node:child_process';
import { avviaFintoGraph } from '../src/lib/server/graph/finto-graph.ts';

const PORTA_FINTO = 4800;

const finto = await avviaFintoGraph(PORTA_FINTO);
console.log(`[e2e] Finto Graph in ascolto su ${finto.origine}`);

const app = spawn('npm', ['run', 'preview'], {
	stdio: 'inherit',
	env: {
		...process.env,
		ORIGIN: 'http://localhost:4173',
		GRAPH_SERVIZIO_DI_PROVA: finto.origine,
		ENTRA_TENANT_ID: 'tenant-finto',
		ENTRA_CLIENT_ID: 'client-finto',
		ENTRA_CLIENT_SECRET: 'segreto-finto',
		ENTRA_SEGRETO_SCADENZA: '2099-12-31',
		SESSIONE_SEGRETO: 'sessione-finta-solo-per-i-test',
		SHAREPOINT_SITO: 'finto.sharepoint.com:/sites/TanadelBeholder',
		CASELLA_MITTENTE: 'info@finto.test'
	}
});

const chiudi = () => {
	app.kill('SIGTERM');
	void finto.chiudi().then(() => process.exit(0));
};
process.on('SIGTERM', chiudi);
process.on('SIGINT', chiudi);
app.on('exit', (codice) => {
	void finto.chiudi().then(() => process.exit(codice ?? 0));
});
