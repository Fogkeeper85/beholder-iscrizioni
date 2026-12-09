import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Modalità "runes" per tutto il progetto, non per le librerie. Da togliere con Svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Content-Security-Policy (§ 9 delle istruzioni): solo risorse dell'app stessa. In
			// modalità "auto" SvelteKit aggiunge hash o nonce per i propri script in linea.
			// L'accesso con Microsoft parte da un link (GET), non da un modulo, così
			// form-action può restare 'self'.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// Svelte può applicare stili in linea (es. transizioni): rischio basso, nessuno script.
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'font-src': ['self'],
					'connect-src': ['self'],
					'manifest-src': ['self'],
					'worker-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					// I test avviano il finto Graph sulla porta di `.env.test`: un file alla volta
					fileParallelism: false
				}
			}
		]
	}
});
